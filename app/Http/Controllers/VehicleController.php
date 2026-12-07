<?php

namespace App\Http\Controllers;

use App\Services\ImageUploadService;


use App\Exports\GenericExport;
use Maatwebsite\Excel\Facades\Excel;
use Barryvdh\DomPDF\Facade\Pdf;
use App\Models\Vehicle;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;
use Inertia\Inertia;
use Illuminate\Support\Facades\Storage;

class VehicleController extends Controller
{
    private function storeVehiclePhoto($file, $folder = 'vehicles')
    {
        return ImageUploadService::uploadImage($file, $folder);
    }

    public function photo(Vehicle $vehicle)
    {
        $rawPath = trim((string) ($vehicle->photo ?? ''));
        if ($rawPath === '') {
            abort(404, 'Foto kendaraan tidak ditemukan.');
        }

        if (str_starts_with($rawPath, 'http://') || str_starts_with($rawPath, 'https://')) {
            $cdnUrl = str_replace('://i.ibb.co/', '://i.ibb.co.com/', $rawPath);
            $parsedPath = parse_url($cdnUrl, PHP_URL_PATH) ?: '';
            $filename = basename($parsedPath) ?: ('vehicle-' . $vehicle->id . '.jpg');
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

        abort(404, 'File foto kendaraan tidak ditemukan.');
    }

    /**
     * Display a listing of the resource.
     */
    public function index()
    {
        $vehicles = Vehicle::with(['vehicleUsages' => function($q) {
            $q->orderBy('created_at', 'desc');
        }, 'vehicleUsages.user'])->latest()->paginate(10);
        
        return Inertia::render('Vehicles/Index', [
            'vehicles' => $vehicles
        ]);
    }

    /**
     * Show the form for creating a new resource.
     */
    public function create()
    {
        return Inertia::render('Vehicles/Form');
    }

    /**
     * Store a newly created resource in storage.
     */
    public function store(Request $request)
    {
        $validated = $request->validate([
            'license_plate' => 'required|string|max:255|unique:vehicles',
            'chassis_number' => 'nullable|string|max:255',
            'brand_type' => 'nullable|string|max:255',
            'manufacture_year' => 'nullable|integer',
            'color' => 'nullable|string|max:255',
            'capacity' => 'nullable|string|max:255',
            'photo' => 'nullable|file|mimes:jpeg,png,jpg,webp|max:5120',
            'annual_tax_date' => 'nullable|date',
            'five_year_tax_date' => 'nullable|date',
            'plate_replacement_date' => 'nullable|date',
            'stnk_expiry_date' => 'nullable|date',
            'kir_expiry_date' => 'nullable|date',
            'insurance_policy' => 'nullable|string|max:255',
            'insurance_expiry_date' => 'nullable|date',
            'scheduled_service_date' => 'nullable|date',
            'repair_history' => 'nullable|string',
            'last_odometer' => 'nullable|integer',
            'current_odometer' => 'nullable|integer',
            'oil_change_schedule' => 'nullable|date',
            'engine_oil_target_km' => 'nullable|integer',
            'oil_filter_target_km' => 'nullable|integer',
            'air_filter_target_km' => 'nullable|integer',
            'ac_filter_target_km' => 'nullable|integer',
            'transmission_oil_target_km' => 'nullable|integer',
            'spark_plug_target_km' => 'nullable|integer',
            'brake_pad_target_km' => 'nullable|integer',
            'battery_target_date' => 'nullable|date',
            'tire_target_date' => 'nullable|date',
        ]);

        if ($request->hasFile('photo')) {
            $validated['photo'] = $this->storeVehiclePhoto($request->file('photo'), 'vehicles');
        }

        Vehicle::create($validated);

        return redirect()->route('vehicles.index')->with('success', 'Data armada berhasil ditambahkan.');
    }

    /**
     * Display the specified resource.
     */
    public function show(Vehicle $vehicle)
    {
        //
    }

    /**
     * Show the form for editing the specified resource.
     */
    public function edit(Vehicle $vehicle)
    {
        return Inertia::render('Vehicles/Form', [
            'vehicle' => $vehicle
        ]);
    }

    /**
     * Update the specified resource in storage.
     */
    public function update(Request $request, Vehicle $vehicle)
    {
        $validated = $request->validate([
            'license_plate' => 'required|string|max:255|unique:vehicles,license_plate,' . $vehicle->id,
            'chassis_number' => 'nullable|string|max:255',
            'brand_type' => 'nullable|string|max:255',
            'manufacture_year' => 'nullable|integer',
            'color' => 'nullable|string|max:255',
            'capacity' => 'nullable|string|max:255',
            'photo' => 'nullable|file|mimes:jpeg,png,jpg,webp|max:5120',
            'annual_tax_date' => 'nullable|date',
            'five_year_tax_date' => 'nullable|date',
            'plate_replacement_date' => 'nullable|date',
            'stnk_expiry_date' => 'nullable|date',
            'kir_expiry_date' => 'nullable|date',
            'insurance_policy' => 'nullable|string|max:255',
            'insurance_expiry_date' => 'nullable|date',
            'scheduled_service_date' => 'nullable|date',
            'repair_history' => 'nullable|string',
            'last_odometer' => 'nullable|integer',
            'current_odometer' => 'nullable|integer',
            'oil_change_schedule' => 'nullable|date',
            'engine_oil_target_km' => 'nullable|integer',
            'oil_filter_target_km' => 'nullable|integer',
            'air_filter_target_km' => 'nullable|integer',
            'ac_filter_target_km' => 'nullable|integer',
            'transmission_oil_target_km' => 'nullable|integer',
            'spark_plug_target_km' => 'nullable|integer',
            'brake_pad_target_km' => 'nullable|integer',
            'battery_target_date' => 'nullable|date',
            'tire_target_date' => 'nullable|date',
        ]);

        if ($request->hasFile('photo')) {
            if ($vehicle->photo && !str_starts_with($vehicle->photo, 'http')) {
                Storage::disk('public')->delete($vehicle->photo);
            }
            $validated['photo'] = $this->storeVehiclePhoto($request->file('photo'), 'vehicles');
        } else {
            unset($validated['photo']);
        }

        $vehicle->update($validated);

        return redirect()->route('vehicles.index')->with('success', 'Data armada berhasil diperbarui.');
    }

    /**
     * Remove the specified resource from storage.
     */
    public function destroy(Vehicle $vehicle)
    {
        $photoPath = $vehicle->photo;
        $vehicle->delete();
        if ($photoPath && !str_starts_with($photoPath, 'http')) {
            Storage::disk('public')->delete($photoPath);
        }

        return redirect()->route('vehicles.index')->with('success', 'Data armada berhasil dihapus.');
    }

    public function exportPdf()
    {
        $items = \App\Models\Vehicle::orderBy('id', 'desc')->get();
        if ($items->isEmpty()) {
            $headings = [];
            $rows = collect([]);
        } else {
            $allowed = ['license_plate', 'brand_type', 'manufacture_year', 'capacity', 'annual_tax_date'];
            $headings = array_map(function($h) { return ucwords(str_replace('_', ' ', $h)); }, $allowed);
            array_unshift($headings, 'No');

            $rows = $items->map(function($item, $key) use ($allowed) {
                $row = [$key + 1];
                foreach ($allowed as $col) {
                    $row[] = $item->$col;
                }
                return $row;
            });
        }
        
        $pdf = Pdf::loadView('pdf.generic_table', ['title' => 'Data Armada', 'headings' => $headings, 'rows' => $rows])->setPaper(request()->query('paper') === 'f4' ? [0, 0, 609.4488, 935.433] : request()->query('paper', 'a4'), request()->query('orientation', 'landscape'));
        return request()->has('preview') ? $pdf->stream(str_replace(' ', '_', 'Data Armada') . '.pdf') : $pdf->download(str_replace(' ', '_', 'Data Armada') . '.pdf');
    }

    public function exportExcel()
    {
        $items = \App\Models\Vehicle::orderBy('id', 'desc')->get();
        if ($items->isEmpty()) {
            $headings = [];
            $rows = collect([]);
        } else {
            $allowed = ['license_plate', 'brand_type', 'manufacture_year', 'capacity', 'annual_tax_date'];
            $headings = array_map(function($h) { return ucwords(str_replace('_', ' ', $h)); }, $allowed);
            array_unshift($headings, 'No');

            $rows = $items->map(function($item, $key) use ($allowed) {
                $row = [$key + 1];
                foreach ($allowed as $col) {
                    $row[] = $item->$col;
                }
                return $row;
            });
        }
        
        return request()->has('preview') ? response(\App\Helpers\ExcelPreviewHelper::render(new GenericExport($rows, $headings)))->header('Content-Type', 'text/html') : Excel::download(new GenericExport($rows, $headings), str_replace(' ', '_', 'Data Armada') . '.xlsx');
    }
}
