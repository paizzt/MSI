<?php

namespace App\Http\Controllers;

use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Log;

class DeployMigrateController extends Controller
{
    public function __invoke(Request $request): JsonResponse
    {
        $provided = trim((string) $request->header('X-Deploy-Token', ''));
        if ($provided === '' || strlen($provided) < 32) {
            return response()->json(['ok' => false, 'error' => 'Unauthorized.'], 403);
        }

        $authorized = false;
        $usedStampPath = null;

        // Mode 1: Optional static DEPLOY_TOKEN from server .env
        $staticToken = trim((string) env('DEPLOY_TOKEN', ''));
        if ($staticToken !== '' && strlen($staticToken) >= 32 && hash_equals($staticToken, $provided)) {
            $authorized = true;
        }

        // Mode 2: Ephemeral single-use SHA-256 stamp uploaded by GitHub Actions FTP deploy
        if (! $authorized) {
            $stampPath = storage_path('app/deploy-migrate.json');
            if (! is_file($stampPath)) {
                return response()->json(['ok' => false, 'error' => 'No active deploy token.'], 403);
            }

            $raw = @file_get_contents($stampPath);
            $meta = is_string($raw) ? json_decode($raw, true) : null;
            if (! is_array($meta) || empty($meta['hash']) || empty($meta['expires_at'])) {
                @unlink($stampPath);
                return response()->json(['ok' => false, 'error' => 'Invalid deploy token metadata.'], 403);
            }

            if (time() > (int) $meta['expires_at']) {
                @unlink($stampPath);
                return response()->json(['ok' => false, 'error' => 'Deploy token expired.'], 403);
            }

            $expectedHash = strtolower((string) $meta['hash']);
            $actualHash = hash('sha256', $provided);
            if (! preg_match('/^[a-f0-9]{64}$/', $expectedHash) || ! hash_equals($expectedHash, $actualHash)) {
                return response()->json(['ok' => false, 'error' => 'Forbidden.'], 403);
            }

            $authorized = true;
            $usedStampPath = $stampPath;
        }

        if ($usedStampPath !== null) {
            // Burn-after-read so the one-time token cannot be replayed
            @unlink($usedStampPath);
        }

        if (function_exists('set_time_limit')) {
            @set_time_limit(120);
        }

        try {
            $outputs = [];

            Artisan::call('config:clear');
            $outputs['config_clear'] = trim(Artisan::output());

            Artisan::call('view:clear');
            $outputs['view_clear'] = trim(Artisan::output());

            Artisan::call('migrate', ['--force' => true]);
            $outputs['migrate'] = trim(Artisan::output());

            Artisan::call('permission:cache-reset');
            $outputs['permission_cache_reset'] = trim(Artisan::output());

            return response()->json([
                'ok' => true,
                'ran_at' => now()->toIso8601String(),
                'outputs' => $outputs,
            ]);
        } catch (\Throwable $e) {
            Log::error('Auto-migrate failed: ' . $e->getMessage());

            return response()->json([
                'ok' => false,
                'error' => $e->getMessage(),
            ], 500);
        }
    }
}
