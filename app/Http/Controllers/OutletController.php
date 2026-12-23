<?php

namespace App\Http\Controllers;

use App\Exports\GenericExport;
use App\Models\MarketingArea;
use App\Models\Outlet;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Maatwebsite\Excel\Facades\Excel;

class OutletController extends Controller
{
    private function getOrderedAreas()
    {
        MarketingArea::ensureCatalogSeeded();

        $catalogOrder = [];
        $orderIndex = 0;
        foreach (MarketingArea::PROVINCE_CATALOG as $prov => $cities) {
            foreach ($cities as $city) {
                $catalogOrder[$prov . '|' . strtoupper(trim($city))] = $orderIndex++;
            }
        }

        return MarketingArea::all()
            ->sortBy(function (MarketingArea $a) use ($catalogOrder) {
                $key = ($a->province ?? '') . '|' . strtoupper(trim((string) $a->name));
                return $catalogOrder[$key] ?? (100000 + $a->id);
            })
            ->values();
    }

    private function applyExportFilters($query, Request $request)
    {
        $query->where(function ($q) {
            $q->whereNull('is_pending')->orWhere('is_pending', false);
        });

        if ($request->filled('type')) {
            $query->where('type', trim((string) $request->input('type')));
        }

        if ($request->filled('province')) {
            $prov = trim((string) $request->input('province'));
            $query->whereHas('marketingArea', fn ($aq) => $aq->where('province', $prov));
        }

        if ($request->filled('city')) {
            $city = trim((string) $request->input('city'));
            $query->where(function ($q) use ($city) {
                $q->whereRaw('UPPER(TRIM(city)) = ?', [strtoupper($city)])
                    ->orWhereHas('marketingArea', fn ($aq) => $aq->whereRaw('UPPER(TRIM(name)) = ?', [strtoupper($city)]));
            });
        }

        if ($request->boolean('pareto')) {
            $query->where('is_pareto', true);
        }

        if ($request->filled('search')) {
            $search = trim((string) $request->input('search'));
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                    ->orWhere('city', 'like', "%{$search}%")
                    ->orWhere('pic_name', 'like', "%{$search}%")
                    ->orWhere('phone', 'like', "%{$search}%")
                    ->orWhereHas('marketingArea', fn ($aq) => $aq->where('name', 'like', "%{$search}%")->orWhere('province', 'like', "%{$search}%"));
            });
        }

        return $query;
    }

    public function index(Request $request)
    {
        $areas = $this->getOrderedAreas();

        $query = Outlet::with(['marketingArea', 'mappings'])
            ->where(function ($q) {
                $q->whereNull('is_pending')->orWhere('is_pending', false);
            })
            ->orderBy('id', 'desc');

        if ($request->filled('type')) {
            $query->where('type', $request->type);
        }

        if ($request->filled('city')) {
            $query->where('city', $request->city);
        }

        if ($request->filled('search')) {
            $query->where('name', 'like', '%' . $request->search . '%');
        }

        $outlets = $query->get();

        $types = Outlet::whereNotNull('type')
            ->where('type', '!=', '')
            ->select('type')
            ->distinct()
            ->orderBy('type')
            ->pluck('type');

        $cities = Outlet::whereNotNull('city')
            ->where('city', '!=', '')
            ->select('city')
            ->distinct()
            ->orderBy('city')
            ->pluck('city');

        return Inertia::render('Outlets/Index', [
            'outlets' => $outlets,
            'areas' => $areas,
            'areaProvinces' => array_keys(MarketingArea::PROVINCE_CATALOG),
            'types' => $types,
            'cities' => $cities,
            'filters' => $request->only(['type', 'city', 'search']),
        ]);
    }

    public function store(Request $request)
    {
        MarketingArea::ensureCatalogSeeded();

        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'type' => 'required|string|max:100',
            'marketing_area_id' => 'required|exists:marketing_areas,id',
            'pic_name' => 'nullable|string|max:255',
            'pic_position' => 'nullable|string|max:255',
            'phone' => 'nullable|string|max:255',
            'coordinates' => 'nullable|string|max:255',
            'is_pareto' => 'nullable|boolean',
        ], [
            'name.required' => 'Nama outlet wajib diisi.',
            'type.required' => 'Jenis outlet wajib dipilih.',
            'marketing_area_id.required' => 'Kota / Kabupaten wajib dipilih.',
        ]);

        $area = MarketingArea::find($validated['marketing_area_id']);
        $validated['name'] = trim($validated['name']);
        $validated['city'] = $area ? $area->name : null;
        $validated['is_pareto'] = (bool) ($validated['is_pareto'] ?? false);

        Outlet::create($validated);

        return redirect()->back()->with('success', 'Data outlet berhasil ditambahkan.');
    }

    public function update(Request $request, Outlet $outlet)
    {
        MarketingArea::ensureCatalogSeeded();

        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'type' => 'required|string|max:100',
            'marketing_area_id' => 'required|exists:marketing_areas,id',
            'pic_name' => 'nullable|string|max:255',
            'pic_position' => 'nullable|string|max:255',
            'phone' => 'nullable|string|max:255',
            'coordinates' => 'nullable|string|max:255',
            'is_pareto' => 'nullable|boolean',
        ], [
            'name.required' => 'Nama outlet wajib diisi.',
            'type.required' => 'Jenis outlet wajib dipilih.',
            'marketing_area_id.required' => 'Kota / Kabupaten wajib dipilih.',
        ]);

        $area = MarketingArea::find($validated['marketing_area_id']);
        $validated['name'] = trim($validated['name']);
        $validated['city'] = $area ? $area->name : $outlet->city;
        $validated['is_pareto'] = (bool) ($validated['is_pareto'] ?? false);

        $outlet->update($validated);

        return redirect()->back()->with('success', 'Data outlet berhasil diperbarui.');
    }

    public function destroy(Outlet $outlet)
    {
        $outlet->delete();
        return redirect()->back()->with('success', 'Data outlet berhasil dihapus.');
    }

    public function bulkDestroy(Request $request)
    {
        $request->validate([
            'ids' => 'required|array',
            'ids.*' => 'exists:outlets,id',
        ]);

        Outlet::whereIn('id', $request->ids)->delete();

        return redirect()->back()->with('success', 'Data outlet yang dipilih berhasil dihapus.');
    }

    private function prepareExportRows(Request $request): array
    {
        MarketingArea::ensureCatalogSeeded();

        $items = $this->applyExportFilters(Outlet::with('marketingArea'), $request)
            ->orderBy('id', 'desc')
            ->get();

        $headings = ['No', 'Nama Outlet', 'Jenis', 'Provinsi', 'Kota/Kabupaten', 'Nama PIC', 'No. HP', 'Pareto'];

        $rows = $items->values()->map(function (Outlet $item, int $idx) {
            return [
                $idx + 1,
                $item->name ?: '-',
                $item->type ?: '-',
                $item->marketingArea?->province ?: '-',
                $item->marketingArea?->name ?: ($item->city ?: '-'),
                $item->pic_name ?: '-',
                $item->phone ?: '-',
                $item->is_pareto ? 'Ya' : 'Tidak',
            ];
        });

        return [$headings, $rows];
    }

    public function exportPdf(Request $request)
    {
        [$headings, $rows] = $this->prepareExportRows($request);

        $pdf = Pdf::loadView('pdf.generic_table', [
            'title' => 'Data Outlet',
            'headings' => $headings,
            'rows' => $rows,
        ])->setPaper(
            $request->query('paper') === 'f4' ? [0, 0, 609.4488, 935.433] : $request->query('paper', 'a4'),
            $request->query('orientation', 'landscape')
        );

        return $request->has('preview')
            ? $pdf->stream('Data_Outlet.pdf')
            : $pdf->download('Data_Outlet.pdf');
    }

    public function exportExcel(Request $request)
    {
        [$headings, $rows] = $this->prepareExportRows($request);

        return $request->has('preview')
            ? response(\App\Helpers\ExcelPreviewHelper::render(new GenericExport($rows, $headings)))
                ->header('Content-Type', 'text/html')
            : Excel::download(new GenericExport($rows, $headings), 'Data_Outlet.xlsx');
    }
}
