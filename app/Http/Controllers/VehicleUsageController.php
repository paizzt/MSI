<?php

namespace App\Http\Controllers;

use App\Services\ImageUploadService;

use Illuminate\Http\Request;
use App\Models\VehicleUsage;
use App\Models\Vehicle;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;

class VehicleUsageController extends Controller
{
    private function storeUsagePhoto($file, $folder = 'vehicle_usages')
    {
        return ImageUploadService::uploadImage($file, $folder);
    }

    public function photo($id, $type, $index = 0)
    {
        $usage = VehicleUsage::findOrFail($id);

        $rawPath = '';
        if ($type === 'usage') {
            $rawPath = trim((string) ($usage->usage_photo ?? ''));
        } elseif ($type === 'receipt') {
            $receipts = $usage->receipt_photo;
            if (is_array($receipts)) {
                $list = array_values(array_filter($receipts));
                $rawPath = trim((string) ($list[(int) $index] ?? ''));
            } else {
                $rawPath = trim((string) ($receipts ?? ''));
            }
        }

        if ($rawPath === '') {
            abort(404, 'Foto tidak ditemukan.');
        }

        if (str_starts_with($rawPath, 'http://') || str_starts_with($rawPath, 'https://')) {
            $cdnUrl = str_replace('://i.ibb.co/', '://i.ibb.co.com/', $rawPath);
            $parsedPath = parse_url($cdnUrl, PHP_URL_PATH) ?: '';
            $filename = basename($parsedPath) ?: ('usage-' . $usage->id . '.jpg');
            $proxyCdn = 'https://wsrv.nl/?url=' . urlencode($cdnUrl);
            $proxyRaw = 'https://wsrv.nl/?url=' . urlencode($rawPath);

            foreach (array_unique([$cdnUrl, $proxyCdn, $proxyRaw]) as $targetUrl) {
                try {
                    $res = Http::withoutVerifying()
                        ->withHeaders(['User-Agent' => 'Mozilla/5.0'])
                        ->timeout(5)
                        ->get($targetUrl);

                    $body = $res->body();
                    $ct = strtolower((string) $res->header('Content-Type'));
                    $prefix = strtolower(substr(ltrim($body), 0, 15));
                    $isHtml = str_contains($ct, 'text/html')
                        || str_starts_with($prefix, '<!doctype')
                        || str_starts_with($prefix, '<html');

                    if ($res->successful() && strlen($body) > 0 && !$isHtml) {
                        $contentType = $res->header('Content-Type');
                        if (!$contentType || str_contains(strtolower($contentType), 'text/html')) {
                            $ext = strtolower(pathinfo($filename, PATHINFO_EXTENSION));
                            $contentType = match ($ext) {
                                'png' => 'image/png',
                                'webp' => 'image/webp',
                                'gif' => 'image/gif',
                                default => 'image/jpeg',
                            };
                        }

                        return response($body, 200)
                            ->header('Content-Type', $contentType)
                            ->header('Cache-Control', 'private, max-age=86400');
                    }
                } catch (\Throwable $e) {
                    continue;
                }
            }

            return redirect($proxyCdn);
        }

        if (Storage::disk('public')->exists($rawPath)) {
            return response()->file(Storage::disk('public')->path($rawPath), [
                'Cache-Control' => 'private, max-age=86400',
            ]);
        }

        $fallbackPath = public_path('storage/' . ltrim($rawPath, '/'));
        if (file_exists($fallbackPath)) {
            return response()->file($fallbackPath, [
                'Cache-Control' => 'private, max-age=86400',
            ]);
        }

        abort(404, 'File foto tidak ditemukan.');
    }

    public function index(Request $request)
    {
        $query = VehicleUsage::with(['vehicle', 'user'])->orderBy('created_at', 'desc');

        if ($request->filled('vehicle_id')) {
            $query->where('vehicle_id', $request->vehicle_id);
        }

        $usages = $query->paginate(50);
        $vehicles = Vehicle::orderBy('license_plate')->get();

        return Inertia::render('Vehicles/Usages', [
            'usages' => $usages,
            'vehicles' => $vehicles,
            'filters' => $request->only(['vehicle_id'])
        ]);
    }

    public function store(Request $request)
    {
        $request->validate([
            'vehicle_id' => 'required|exists:vehicles,id',
            'last_odometer' => 'required|numeric|min:0',
            'destination' => 'nullable|string|max:255',
            'usage_photo' => 'nullable|image|max:5120',
        ]);

        $data = $request->only(['vehicle_id', 'last_odometer', 'destination']);
        $data['user_id'] = auth()->id();
        $data['status'] = 'in_use';

        if ($request->hasFile('usage_photo')) {
            $data['usage_photo'] = $this->storeUsagePhoto($request->file('usage_photo'), 'vehicle_usages');
        }

        VehicleUsage::create($data);

        $vehicle = Vehicle::find($request->vehicle_id);
        if ($vehicle && $request->last_odometer > $vehicle->current_odometer) {
            $vehicle->update(['current_odometer' => $request->last_odometer]);
        }

        return redirect()->back()->with('success', 'Keberangkatan armada berhasil dicatat.');
    }

    public function update(Request $request, $id)
    {
        $usage = VehicleUsage::findOrFail($id);
        
        $request->validate([
            'final_odometer' => 'required|numeric|min:' . ($usage->last_odometer ?: 0),
            'gas_expense' => 'nullable|numeric|min:0',
            'receipt_photo' => 'nullable|array',
            'receipt_photo.*' => 'image|max:5120',
        ]);

        $data = $request->only(['final_odometer', 'gas_expense']);
        $data['status'] = 'completed';

        if ($request->hasFile('receipt_photo')) {
            $receiptPhotos = is_array($usage->receipt_photo) ? $usage->receipt_photo : [];
            foreach ($request->file('receipt_photo') as $photo) {
                $receiptPhotos[] = $this->storeUsagePhoto($photo, 'vehicle_usages');
            }
            $data['receipt_photo'] = $receiptPhotos;
        }

        $usage->update($data);

        $vehicle = Vehicle::find($usage->vehicle_id);
        if ($vehicle) {
            $vehicle->update(['current_odometer' => $request->final_odometer]);
        }

        return redirect()->back()->with('success', 'Kepulangan armada berhasil dicatat.');
    }

    public function destroy($id)
    {
        $usage = VehicleUsage::findOrFail($id);
        
        if ($usage->usage_photo && !str_starts_with($usage->usage_photo, 'http')) {
            Storage::disk('public')->delete($usage->usage_photo);
        }
        
        if ($usage->receipt_photo && is_array($usage->receipt_photo)) {
            foreach ($usage->receipt_photo as $photo) {
                if (!str_starts_with($photo, 'http')) {
                    Storage::disk('public')->delete($photo);
                }
            }
        } elseif ($usage->receipt_photo && !str_starts_with($usage->receipt_photo, 'http')) {
            Storage::disk('public')->delete($usage->receipt_photo);
        }
        
        $usage->delete();

        return redirect()->back()->with('success', 'Catatan penggunaan berhasil dihapus.');
    }
}
