<?php

namespace App\Services;

use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class ImageUploadService
{
    private const ALLOWED_MIME_EXT = [
        'image/jpeg' => 'jpg',
        'image/jpg' => 'jpg',
        'image/png' => 'png',
        'image/webp' => 'webp',
        'image/gif' => 'gif',
        'image/bmp' => 'bmp',
    ];

    /**
     * Per-request circuit breaker so multi-file uploads skip a failing provider within the same request.
     */
    private static array $runtimeCircuit = [];

    /**
     * Upload an image file with automatic failover:
     * Provider 1 (ImgBB, short timeout) -> Provider 2 (Google Drive via Apps Script) -> Fallback (Local public storage).
     */
    public static function uploadImage(UploadedFile $file, string $subFolder = 'uploads'): string
    {
        $bytes = @file_get_contents($file->getRealPath());
        $originalName = $file->getClientOriginalName() ?: ('image_' . Str::random(8) . '.jpg');
        $mimeType = $file->getMimeType() ?: $file->getClientMimeType() ?: 'image/jpeg';

        if (is_string($bytes) && $bytes !== '') {
            $remoteUrl = self::tryRemoteProviders($bytes, $originalName, $mimeType, $subFolder);
            if ($remoteUrl !== null) {
                return $remoteUrl;
            }
        }

        return $file->store($subFolder, 'public');
    }

    /**
     * Upload a base64 data URI image with the same automatic failover chain.
     */
    public static function uploadBase64Image(string $dataUri, string $subFolder = 'uploads', string $prefix = 'img_'): ?string
    {
        if (!preg_match('#^data:image/([\w+-]+);base64,(.+)$#is', trim($dataUri), $matches)) {
            return null;
        }

        $subType = strtolower($matches[1]);
        $mimeType = 'image/' . ($subType === 'jpg' ? 'jpeg' : $subType);
        $ext = self::ALLOWED_MIME_EXT[$mimeType] ?? null;
        if ($ext === null) {
            return null;
        }

        $bytes = base64_decode(preg_replace('/\s+/', '', $matches[2]), true);
        if ($bytes === false || $bytes === '') {
            return null;
        }

        $fileName = $prefix . Str::uuid() . '.' . $ext;
        $remoteUrl = self::tryRemoteProviders($bytes, $fileName, $mimeType, $subFolder);
        if ($remoteUrl !== null) {
            return $remoteUrl;
        }

        $relativePath = trim($subFolder, '/') . '/' . $fileName;
        Storage::disk('public')->put($relativePath, $bytes);

        return $relativePath;
    }

    private static function tryRemoteProviders(string $bytes, string $fileName, string $mimeType, string $subFolder): ?string
    {
        $order = self::getProviderOrder();

        foreach ($order as $provider) {
            if ($provider === 'local') {
                return null;
            }

            if (self::isCircuitOpen($provider)) {
                continue;
            }

            $url = match ($provider) {
                'imgbb' => self::uploadToImgbb($bytes, $fileName),
                'gdrive' => self::uploadToGoogleDrive($bytes, $fileName, $mimeType, $subFolder),
                default => null,
            };

            if ($url !== null) {
                return $url;
            }
        }

        return null;
    }

    /**
     * @return array<int, string>
     */
    private static function getProviderOrder(): array
    {
        $primary = strtolower((string) config('services.image_upload.primary', 'imgbb'));

        if ($primary === 'local') {
            return ['local'];
        }

        if ($primary === 'gdrive') {
            return ['gdrive', 'imgbb', 'local'];
        }

        return ['imgbb', 'gdrive', 'local'];
    }

    private static function uploadToImgbb(string $bytes, string $fileName): ?string
    {
        $apiKey = trim((string) config('services.image_upload.imgbb_key', ''));
        if ($apiKey === '') {
            return null;
        }

        $timeout = max(2, (int) config('services.image_upload.imgbb_timeout', 4));

        try {
            $response = Http::withoutVerifying()
                ->connectTimeout(min(3, $timeout))
                ->timeout($timeout)
                ->attach('image', $bytes, $fileName)
                ->post('https://api.imgbb.com/1/upload', [
                    'key' => $apiKey,
                ]);

            if ($response->successful()) {
                $url = $response->json('data.url');
                if (is_string($url) && $url !== '') {
                    return str_replace('://i.ibb.co/', '://i.ibb.co.com/', $url);
                }
            }

            Log::warning('ImgBB upload gagal (status ' . $response->status() . '), beralih ke Google Drive.');
            self::openCircuit('imgbb', 180);
        } catch (\Throwable $e) {
            Log::warning('ImgBB upload error, beralih ke Google Drive: ' . $e->getMessage());
            self::openCircuit('imgbb', 180);
        }

        return null;
    }

    private static function uploadToGoogleDrive(string $bytes, string $fileName, string $mimeType, string $subFolder): ?string
    {
        $webhookUrl = trim((string) config('services.image_upload.gdrive_webhook_url', ''));
        if ($webhookUrl === '') {
            return null;
        }

        $timeout = max(5, (int) config('services.image_upload.gdrive_timeout', 15));

        try {
            $response = Http::withoutVerifying()
                ->withOptions(['allow_redirects' => true])
                ->connectTimeout(5)
                ->timeout($timeout)
                ->asJson()
                ->post($webhookUrl, [
                    'base64' => base64_encode($bytes),
                    'mimeType' => $mimeType,
                    'fileName' => $fileName,
                    'subFolder' => trim($subFolder, '/'),
                ]);

            $json = $response->json();
            if ($response->successful() && is_array($json) && !empty($json['success']) && !empty($json['url'])) {
                return (string) $json['url'];
            }

            $errMsg = is_array($json) ? ($json['error'] ?? ('HTTP ' . $response->status())) : ('HTTP ' . $response->status());
            Log::warning('Google Drive upload gagal, beralih ke storage lokal: ' . $errMsg);
            self::openCircuit('gdrive', 30);
        } catch (\Throwable $e) {
            Log::warning('Google Drive upload error, beralih ke storage lokal: ' . $e->getMessage());
            self::openCircuit('gdrive', 30);
        }

        return null;
    }

    private static function isCircuitOpen(string $provider): bool
    {
        if (!empty(self::$runtimeCircuit[$provider])) {
            return true;
        }

        try {
            return (bool) Cache::get('image_upload_cb_' . $provider, false);
        } catch (\Throwable $e) {
            return false;
        }
    }

    private static function openCircuit(string $provider, int $seconds): void
    {
        self::$runtimeCircuit[$provider] = true;

        try {
            Cache::put('image_upload_cb_' . $provider, true, now()->addSeconds($seconds));
        } catch (\Throwable $e) {
            // Ignore cache backend issues; per-request circuit still applies
        }
    }

    public static function resetCircuits(): void
    {
        self::$runtimeCircuit = [];
        try {
            Cache::forget('image_upload_cb_imgbb');
            Cache::forget('image_upload_cb_gdrive');
        } catch (\Throwable $e) {
        }
    }
}
