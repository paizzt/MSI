<?php

namespace App\Http\Controllers;

use App\Exports\GenericExport;
use App\Models\FeatureToggle;
use App\Models\Provider;
use App\Models\ProviderMapping;
use App\Models\WarehouseStock;
use App\Models\WarehouseStockIn;
use Barryvdh\DomPDF\Facade\Pdf;
use Carbon\Carbon;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Inertia\Inertia;
use Maatwebsite\Excel\Facades\Excel;

class WarehouseStockInController extends Controller
{
    public static function ensureSchema(): void
    {
        try {
            WarehouseStock::ensureColumnsExist();
            if (!Schema::hasTable('warehouse_stock_ins')) {
                Schema::create('warehouse_stock_ins', function (Blueprint $table) {
                    $table->id();
                    $table->unsignedBigInteger('warehouse_stock_id')->nullable()->index();
                    $table->date('incoming_date')->index();
                    $table->string('item_name', 255);
                    $table->unsignedBigInteger('provider_id')->nullable()->index();
                    $table->string('provider_name', 255)->nullable();
                    $table->integer('quantity')->default(0);
                    $table->string('unit', 100)->nullable();
                    $table->text('notes')->nullable();
                    $table->unsignedBigInteger('created_by')->nullable();
                    $table->timestamps();
                });
            }
            FeatureToggle::ensureAllFeaturesExist();
        } catch (\Throwable $e) {
            // Best-effort schema guard for shared hosting
        }
    }

    private function resolveProvider(?string $rawName): array
    {
        $name = trim((string) ($rawName ?? ''));
        if ($name === '') {
            return [null, null];
        }

        $mapping = ProviderMapping::where('raw_name', $name)->with('provider')->first();
        if ($mapping && $mapping->provider) {
            return [$mapping->provider->id, $mapping->provider->name];
        }

        $provider = Provider::firstOrCreate(['name' => $name]);
        return [$provider->id, $provider->name];
    }

    private function applyFilters($query, Request $request)
    {
        $search = trim((string) $request->input('search', ''));
        if ($search !== '') {
            $query->where(function ($q) use ($search) {
                $q->where('item_name', 'like', "%{$search}%")
                    ->orWhere('provider_name', 'like', "%{$search}%")
                    ->orWhere('notes', 'like', "%{$search}%")
                    ->orWhere('unit', 'like', "%{$search}%");
            });
        }

        $bulan = trim((string) $request->input('bulan', ''));
        if ($bulan !== '' && ctype_digit($bulan)) {
            $query->whereMonth('incoming_date', (int) $bulan);
        }

        $tahun = trim((string) $request->input('tahun', ''));
        if ($tahun !== '' && ctype_digit($tahun)) {
            $query->whereYear('incoming_date', (int) $tahun);
        }

        $provider = trim((string) $request->input('provider', ''));
        if ($provider !== '') {
            $query->where('provider_name', $provider);
        }

        return $query;
    }

    public function index(Request $request)
    {
        self::ensureSchema();

        $query = $this->applyFilters(
            WarehouseStockIn::with(['warehouseStock', 'provider', 'creator']),
            $request
        );

        $items = $query
            ->orderByDesc('incoming_date')
            ->orderByDesc('id')
            ->get();

        $nowMonth = (int) date('n');
        $nowYear = (int) date('Y');

        $summary = [
            'total_transaksi' => $items->count(),
            'total_qty' => (int) $items->sum('quantity'),
            'total_barang_unik' => $items->map(fn ($i) => mb_strtolower(trim((string) $i->item_name)))->filter()->unique()->count(),
            'bulan_ini_qty' => (int) WarehouseStockIn::whereMonth('incoming_date', $nowMonth)
                ->whereYear('incoming_date', $nowYear)
                ->sum('quantity'),
        ];

        $warehouseStocks = WarehouseStock::with('provider')
            ->orderBy('name')
            ->get()
            ->map(function (WarehouseStock $stock) {
                return [
                    'id' => $stock->id,
                    'name' => $stock->name,
                    'code' => $stock->code,
                    'category' => $stock->category,
                    'quantity' => (int) ($stock->quantity ?? 0),
                    'unit' => $stock->unit,
                    'provider_id' => $stock->provider_id ?? null,
                    'provider' => $stock->provider ? ['id' => $stock->provider->id, 'name' => $stock->provider->name] : null,
                    'price' => $stock->price ?? null,
                ];
            })
            ->values();

        $providers = Provider::orderBy('name')->pluck('name')->filter()->values();

        $providerFilterOptions = WarehouseStockIn::query()
            ->whereNotNull('provider_name')
            ->where('provider_name', '!=', '')
            ->distinct()
            ->orderBy('provider_name')
            ->pluck('provider_name')
            ->values();

        $dbYears = WarehouseStockIn::query()
            ->selectRaw('DISTINCT YEAR(incoming_date) as y')
            ->whereNotNull('incoming_date')
            ->pluck('y')
            ->map(fn ($y) => (int) $y)
            ->filter(fn ($y) => $y > 2000);

        $availableYears = collect(range($nowYear, $nowYear - 4))
            ->concat($dbYears)
            ->unique()
            ->sortDesc()
            ->values();

        return Inertia::render('WarehouseStockIns/Index', [
            'items' => $items,
            'summary' => $summary,
            'warehouseStocks' => $warehouseStocks,
            'providers' => $providers,
            'providerFilterOptions' => $providerFilterOptions,
            'availableYears' => $availableYears,
            'filters' => [
                'search' => trim((string) $request->input('search', '')),
                'bulan' => trim((string) $request->input('bulan', '')),
                'tahun' => trim((string) $request->input('tahun', '')),
                'provider' => trim((string) $request->input('provider', '')),
            ],
        ]);
    }

    public function store(Request $request)
    {
        self::ensureSchema();

        $validated = $request->validate([
            'incoming_date' => 'required|date',
            'warehouse_stock_id' => 'nullable|exists:warehouse_stocks,id',
            'item_name' => 'required|string|max:255',
            'provider_name' => 'nullable|string|max:255',
            'quantity' => 'required|integer|min:1',
            'unit' => 'nullable|string|max:100',
            'notes' => 'nullable|string',
        ], [
            'incoming_date.required' => 'Tanggal masuk wajib diisi.',
            'item_name.required' => 'Nama barang wajib diisi.',
            'quantity.required' => 'Qty wajib diisi.',
            'quantity.min' => 'Qty minimal 1.',
        ]);

        $itemName = trim($validated['item_name']);
        $qty = (int) $validated['quantity'];
        $unit = trim((string) ($validated['unit'] ?? '')) ?: null;
        $notes = trim((string) ($validated['notes'] ?? '')) ?: null;
        [$providerId, $providerName] = $this->resolveProvider($validated['provider_name'] ?? null);

        DB::transaction(function () use ($validated, $itemName, $qty, $unit, $notes, $providerId, $providerName) {
            $stock = null;
            if (!empty($validated['warehouse_stock_id'])) {
                $stock = WarehouseStock::where('id', $validated['warehouse_stock_id'])
                    ->lockForUpdate()
                    ->first();
            }

            if (!$stock) {
                $stock = WarehouseStock::whereRaw('LOWER(TRIM(name)) = ?', [mb_strtolower($itemName)])
                    ->lockForUpdate()
                    ->first();
            }

            if ($stock) {
                $stock->quantity = max(0, (int) $stock->quantity) + $qty;
                $existingIncoming = $stock->incoming_date
                    ? Carbon::parse($stock->incoming_date)->format('Y-m-d')
                    : null;
                if (!$existingIncoming || $validated['incoming_date'] >= $existingIncoming) {
                    $stock->incoming_date = $validated['incoming_date'];
                }
                if (!$stock->unit && $unit) {
                    $stock->unit = $unit;
                }
                if (!$stock->provider_id && $providerId) {
                    $stock->provider_id = $providerId;
                }
                $stock->save();
            } else {
                $stock = WarehouseStock::create([
                    'name' => $itemName,
                    'quantity' => $qty,
                    'unit' => $unit,
                    'minimum_stock' => 0,
                    'incoming_date' => $validated['incoming_date'],
                    'provider_id' => $providerId,
                    'notes' => $notes,
                ]);
            }

            WarehouseStockIn::create([
                'warehouse_stock_id' => $stock->id,
                'incoming_date' => $validated['incoming_date'],
                'item_name' => $stock->name,
                'provider_id' => $providerId,
                'provider_name' => $providerName,
                'quantity' => $qty,
                'unit' => $unit ?: $stock->unit,
                'notes' => $notes,
                'created_by' => Auth::id(),
            ]);
        });

        return redirect()->back()->with('success', 'Barang masuk berhasil dicatat dan stok gudang otomatis bertambah.');
    }

    public function update(Request $request, $id)
    {
        self::ensureSchema();

        $validated = $request->validate([
            'incoming_date' => 'required|date',
            'warehouse_stock_id' => 'nullable|exists:warehouse_stocks,id',
            'item_name' => 'required|string|max:255',
            'provider_name' => 'nullable|string|max:255',
            'quantity' => 'required|integer|min:1',
            'unit' => 'nullable|string|max:100',
            'notes' => 'nullable|string',
        ], [
            'incoming_date.required' => 'Tanggal masuk wajib diisi.',
            'item_name.required' => 'Nama barang wajib diisi.',
            'quantity.required' => 'Qty wajib diisi.',
            'quantity.min' => 'Qty minimal 1.',
        ]);

        $itemName = trim($validated['item_name']);
        $newQty = (int) $validated['quantity'];
        $unit = trim((string) ($validated['unit'] ?? '')) ?: null;
        $notes = trim((string) ($validated['notes'] ?? '')) ?: null;
        [$providerId, $providerName] = $this->resolveProvider($validated['provider_name'] ?? null);

        DB::transaction(function () use ($id, $validated, $itemName, $newQty, $unit, $notes, $providerId, $providerName) {
            $record = WarehouseStockIn::where('id', $id)->lockForUpdate()->firstOrFail();
            $oldStockId = $record->warehouse_stock_id;
            $oldQty = (int) $record->quantity;

            // Reverse old stock addition first
            if ($oldStockId) {
                $oldStock = WarehouseStock::where('id', $oldStockId)->lockForUpdate()->first();
                if ($oldStock) {
                    $oldStock->quantity = max(0, (int) $oldStock->quantity - $oldQty);
                    $oldStock->save();
                }
            }

            // Apply new stock addition
            $targetStock = null;
            if (!empty($validated['warehouse_stock_id'])) {
                $targetStock = WarehouseStock::where('id', $validated['warehouse_stock_id'])
                    ->lockForUpdate()
                    ->first();
            }
            if (!$targetStock) {
                $targetStock = WarehouseStock::whereRaw('LOWER(TRIM(name)) = ?', [mb_strtolower($itemName)])
                    ->lockForUpdate()
                    ->first();
            }

            if ($targetStock) {
                $targetStock->quantity = max(0, (int) $targetStock->quantity) + $newQty;
                if (!$targetStock->unit && $unit) {
                    $targetStock->unit = $unit;
                }
                if (!$targetStock->provider_id && $providerId) {
                    $targetStock->provider_id = $providerId;
                }
                $targetStock->save();
            } else {
                $targetStock = WarehouseStock::create([
                    'name' => $itemName,
                    'quantity' => $newQty,
                    'unit' => $unit,
                    'minimum_stock' => 0,
                    'incoming_date' => $validated['incoming_date'],
                    'provider_id' => $providerId,
                    'notes' => $notes,
                ]);
            }

            $record->update([
                'warehouse_stock_id' => $targetStock->id,
                'incoming_date' => $validated['incoming_date'],
                'item_name' => $targetStock->name,
                'provider_id' => $providerId,
                'provider_name' => $providerName,
                'quantity' => $newQty,
                'unit' => $unit ?: $targetStock->unit,
                'notes' => $notes,
            ]);
        });

        return redirect()->back()->with('success', 'Data barang masuk diperbarui dan stok gudang telah disesuaikan.');
    }

    public function destroy($id)
    {
        self::ensureSchema();

        DB::transaction(function () use ($id) {
            $record = WarehouseStockIn::where('id', $id)->lockForUpdate()->firstOrFail();

            if ($record->warehouse_stock_id) {
                $stock = WarehouseStock::where('id', $record->warehouse_stock_id)
                    ->lockForUpdate()
                    ->first();
                if ($stock) {
                    $stock->quantity = max(0, (int) $stock->quantity - (int) $record->quantity);
                    $stock->save();
                }
            }

            $record->delete();
        });

        return redirect()->back()->with('success', 'Data barang masuk dihapus dan stok gudang telah disesuaikan.');
    }

    private function prepareExportRows(Request $request): array
    {
        self::ensureSchema();

        $items = $this->applyFilters(WarehouseStockIn::query(), $request)
            ->orderByDesc('incoming_date')
            ->orderByDesc('id')
            ->get();

        $headings = ['No', 'Tanggal Masuk', 'Nama Barang', 'Penyedia', 'Qty', 'Satuan', 'Catatan'];

        $rows = $items->map(function ($item, $index) {
            return [
                $index + 1,
                $item->incoming_date ? Carbon::parse($item->incoming_date)->format('d/m/Y') : '-',
                $item->item_name ?: '-',
                $item->provider_name ?: '-',
                (int) $item->quantity,
                $item->unit ?: '-',
                $item->notes ?: '-',
            ];
        });

        $activeFilters = [];
        if ($request->filled('search')) {
            $activeFilters['Pencarian'] = trim((string) $request->input('search'));
        }
        if ($request->filled('bulan')) {
            $months = [
                1 => 'Januari', 2 => 'Februari', 3 => 'Maret', 4 => 'April',
                5 => 'Mei', 6 => 'Juni', 7 => 'Juli', 8 => 'Agustus',
                9 => 'September', 10 => 'Oktober', 11 => 'November', 12 => 'Desember',
            ];
            $m = (int) $request->input('bulan');
            $activeFilters['Bulan'] = $months[$m] ?? (string) $m;
        }
        if ($request->filled('tahun')) {
            $activeFilters['Tahun'] = trim((string) $request->input('tahun'));
        }
        if ($request->filled('provider')) {
            $activeFilters['Penyedia'] = trim((string) $request->input('provider'));
        }

        return [$headings, $rows, $activeFilters];
    }

    public function exportPdf(Request $request)
    {
        [$headings, $rows, $activeFilters] = $this->prepareExportRows($request);

        $pdf = Pdf::loadView('pdf.generic_table', [
            'title' => 'Data Barang Masuk',
            'headings' => $headings,
            'rows' => $rows,
            'activeFilters' => $activeFilters,
        ])->setPaper(
            request()->query('paper') === 'f4'
                ? [0, 0, 609.4488, 935.433]
                : request()->query('paper', 'a4'),
            request()->query('orientation', 'landscape')
        );

        return request()->has('preview')
            ? $pdf->stream('Data_Barang_Masuk.pdf')
            : $pdf->download('Data_Barang_Masuk.pdf');
    }

    public function exportExcel(Request $request)
    {
        [$headings, $rows] = $this->prepareExportRows($request);

        return request()->has('preview')
            ? response(\App\Helpers\ExcelPreviewHelper::render(new GenericExport($rows, $headings)))
                ->header('Content-Type', 'text/html')
            : Excel::download(new GenericExport($rows, $headings), 'Data_Barang_Masuk.xlsx');
    }
}
