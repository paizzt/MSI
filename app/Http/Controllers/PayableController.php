<?php

namespace App\Http\Controllers;

use App\Exports\GenericExport;
use App\Models\DireksiComparison;
use App\Models\Provider;
use Barryvdh\DomPDF\Facade\Pdf;
use Carbon\Carbon;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Maatwebsite\Excel\Facades\Excel;

class PayableController extends Controller
{
    private function ensureComparisonsTable(): void
    {
        try {
            if (!Schema::hasTable('direksi_comparisons')) {
                Schema::create('direksi_comparisons', function (Blueprint $table) {
                    $table->id();
                    $table->string('category', 20)->default(DireksiComparison::CATEGORY_HUTANG);
                    $table->string('nama_penyedia', 255);
                    $table->date('tanggal')->nullable();
                    $table->string('no_inv', 120)->nullable();
                    $table->decimal('nilai_inv', 20, 2)->default(0);
                    $table->decimal('nilai', 20, 2)->default(0);
                    $table->unsignedBigInteger('created_by')->nullable();
                    $table->timestamps();
                    $table->index(['category', 'nama_penyedia']);
                    $table->index('tanggal');
                });
            } elseif (!Schema::hasColumn('direksi_comparisons', 'nilai_inv')) {
                Schema::table('direksi_comparisons', function (Blueprint $table) {
                    $table->decimal('nilai_inv', 20, 2)->default(0)->after('no_inv');
                });
            }
        } catch (\Throwable $e) {
            // Best-effort auto-check for shared hosting environments
        }
    }

    private function parseAmount($value): float
    {
        if ($value === null || $value === '') {
            return 0.0;
        }

        if (is_int($value) || is_float($value)) {
            return max(0.0, round((float) $value, 2));
        }

        $str = trim((string) $value);
        if (preg_match('/^\d+(\.\d{1,2})?$/', $str)) {
            return max(0.0, round((float) $str, 2));
        }

        $clean = preg_replace('/[^0-9,]/', '', $str);
        if ($clean === '' || $clean === null) {
            return 0.0;
        }

        $parts = explode(',', $clean, 2);
        $normalized = ($parts[0] !== '' ? $parts[0] : '0')
            . (isset($parts[1]) ? '.' . substr(str_replace(',', '', $parts[1]), 0, 2) : '');

        return max(0.0, round((float) $normalized, 2));
    }

    private function normalizeDateOrNull($value): ?string
    {
        $str = trim((string) ($value ?? ''));
        if ($str === '') {
            return null;
        }

        if (preg_match('/^\d{4}-\d{2}-\d{2}$/', $str)) {
            return $str;
        }

        try {
            return Carbon::parse($str)->format('Y-m-d');
        } catch (\Throwable $e) {
            return null;
        }
    }

    private function formatRupiahPlain(float $amount): string
    {
        $rounded = round($amount, 2);
        $abs = abs($rounded);
        $decimals = ($abs - floor($abs)) > 0.0001 ? 2 : 0;
        $prefix = $rounded < 0 ? '-Rp ' : 'Rp ';

        return $prefix . number_format($abs, $decimals, ',', '.');
    }

    private function parseMultiValue($raw): array
    {
        if (is_array($raw)) {
            $items = $raw;
        } elseif (is_string($raw) && trim($raw) !== '') {
            $items = explode(',', $raw);
        } else {
            return [];
        }

        return array_values(array_unique(array_filter(
            array_map(fn ($v) => trim((string) $v), $items),
            fn ($v) => $v !== ''
        )));
    }

    private function loadVendorSuggestions(): array
    {
        $names = [];
        try {
            if (Schema::hasTable('direksi_comparisons')) {
                $names = array_merge(
                    $names,
                    DireksiComparison::where('category', DireksiComparison::CATEGORY_HUTANG)
                        ->distinct()
                        ->pluck('nama_penyedia')
                        ->all()
                );
            }
        } catch (\Throwable $e) {
        }

        try {
            if (Schema::hasTable('providers')) {
                $names = array_merge($names, Provider::pluck('name')->all());
            }
        } catch (\Throwable $e) {
        }

        $unique = [];
        foreach ($names as $n) {
            $trimmed = trim((string) $n);
            if ($trimmed === '') {
                continue;
            }
            $key = mb_strtolower($trimmed);
            if (!isset($unique[$key])) {
                $unique[$key] = $trimmed;
            }
        }

        $values = array_values($unique);
        natcasesort($values);

        return array_values($values);
    }

    private function buildFilteredQuery(Request $request): array
    {
        $search = trim((string) $request->input('search', ''));
        $vendor = trim((string) $request->input('vendor', ''));
        $years = $this->parseMultiValue($request->input('year'));
        $sort = in_array($request->input('sort'), ['terbesar', 'terkecil'], true)
            ? (string) $request->input('sort')
            : '';

        $query = DireksiComparison::query()
            ->where('category', DireksiComparison::CATEGORY_HUTANG);

        if ($search !== '') {
            $query->where(function ($q) use ($search) {
                $q->where('nama_penyedia', 'like', "%{$search}%")
                    ->orWhere('no_inv', 'like', "%{$search}%");
            });
        }

        if ($vendor !== '') {
            $query->where('nama_penyedia', $vendor);
        }

        if (!empty($years)) {
            $numericYears = array_values(array_filter($years, fn ($y) => ctype_digit($y)));
            $includeNull = in_array('tanpa_tahun', $years, true);

            $query->where(function ($q) use ($numericYears, $includeNull) {
                if (!empty($numericYears)) {
                    $q->whereIn(DB::raw('YEAR(tanggal)'), array_map('intval', $numericYears));
                }
                if ($includeNull) {
                    if (!empty($numericYears)) {
                        $q->orWhereNull('tanggal');
                    } else {
                        $q->whereNull('tanggal');
                    }
                }
            });
        }

        return [$query, [
            'search' => $search,
            'vendor' => $vendor,
            'years' => $years,
            'sort' => $sort,
        ]];
    }

    public function index(Request $request)
    {
        $this->ensureComparisonsTable();

        [$query, $meta] = $this->buildFilteredQuery($request);

        $rows = $query
            ->orderBy('nama_penyedia')
            ->orderByDesc('tanggal')
            ->orderByDesc('id')
            ->get(['id', 'category', 'nama_penyedia', 'tanggal', 'no_inv', 'nilai', 'updated_at']);

        $comparisons = [];
        $summaryByYear = [];
        $vendorSet = [];
        $totalAll = 0.0;

        foreach ($rows as $row) {
            $tanggalStr = $row->tanggal ? $row->tanggal->format('Y-m-d') : null;
            $tahunStr = $row->tanggal ? $row->tanggal->format('Y') : '';
            $nilai = round((float) $row->nilai, 2);
            $nama = trim((string) $row->nama_penyedia) ?: '-';

            $comparisons[] = [
                'id' => $row->id,
                'nama_penyedia' => $nama,
                'tanggal' => $tanggalStr,
                'tahun' => $tahunStr,
                'no_inv' => (string) ($row->no_inv ?? ''),
                'nilai' => $nilai,
            ];

            $totalAll = round($totalAll + $nilai, 2);
            $vendorSet[mb_strtolower($nama)] = true;

            $yearKey = $tahunStr !== '' ? $tahunStr : 'Tanpa Tahun';
            $summaryByYear[$yearKey] = round(($summaryByYear[$yearKey] ?? 0.0) + $nilai, 2);
        }

        uksort($summaryByYear, function ($a, $b) {
            if ($a === 'Tanpa Tahun') {
                return 1;
            }
            if ($b === 'Tanpa Tahun') {
                return -1;
            }
            return (int) $b <=> (int) $a;
        });

        $baseQuery = DireksiComparison::query()
            ->where('category', DireksiComparison::CATEGORY_HUTANG);

        $vendorOptions = (clone $baseQuery)
            ->distinct()
            ->orderBy('nama_penyedia')
            ->pluck('nama_penyedia')
            ->filter(fn ($v) => trim((string) $v) !== '')
            ->values()
            ->all();

        $dbYears = (clone $baseQuery)
            ->whereNotNull('tanggal')
            ->selectRaw('DISTINCT YEAR(tanggal) as yr')
            ->orderByDesc('yr')
            ->pluck('yr')
            ->filter()
            ->map(fn ($y) => (string) $y)
            ->values()
            ->all();

        $hasNullYear = (clone $baseQuery)->whereNull('tanggal')->exists();
        $lastUpdated = (clone $baseQuery)->max('updated_at');

        return Inertia::render('Payables/Index', [
            'comparisons' => $comparisons,
            'summaryByYear' => $summaryByYear,
            'totalAll' => $totalAll,
            'totalVendors' => count($vendorSet),
            'totalInvoices' => count($comparisons),
            'lastUpdated' => $lastUpdated,
            'vendorOptions' => $vendorOptions,
            'vendorSuggestions' => $this->loadVendorSuggestions(),
            'availableYears' => $dbYears,
            'hasNullYear' => $hasNullYear,
            'filters' => [
                'search' => $meta['search'],
                'vendor' => $meta['vendor'],
                'year' => implode(',', $meta['years']),
                'sort' => $meta['sort'],
            ],
        ]);
    }

    public function store(Request $request)
    {
        $this->ensureComparisonsTable();

        $validated = $request->validate([
            'items' => 'required|array|min:1|max:200',
        ]);

        $hasNilaiInv = Schema::hasColumn('direksi_comparisons', 'nilai_inv');
        $toInsert = [];
        $now = now();
        $userId = Auth::id();

        foreach ($validated['items'] as $idx => $row) {
            if (!is_array($row)) {
                continue;
            }

            $nama = trim((string) ($row['nama_penyedia'] ?? ''));
            $tanggalRaw = trim((string) ($row['tanggal'] ?? ''));
            $noInv = trim((string) ($row['no_inv'] ?? ''));
            $rawNilai = $row['nilai'] ?? '';

            if (preg_match('/^\s*-/', (string) $rawNilai)) {
                throw ValidationException::withMessages([
                    "items.{$idx}.nilai" => 'Nilai pada baris ' . ($idx + 1) . ' tidak boleh negatif.',
                ]);
            }

            $nilai = $this->parseAmount($rawNilai);
            $hasContent = ($nama !== '' || $tanggalRaw !== '' || $noInv !== '' || $nilai > 0);
            if (!$hasContent) {
                continue;
            }

            if ($nama === '') {
                throw ValidationException::withMessages([
                    "items.{$idx}.nama_penyedia" => 'Nama penyedia wajib diisi pada baris ' . ($idx + 1) . '.',
                ]);
            }

            $entry = [
                'category' => DireksiComparison::CATEGORY_HUTANG,
                'nama_penyedia' => mb_substr($nama, 0, 255),
                'tanggal' => $this->normalizeDateOrNull($tanggalRaw),
                'no_inv' => $noInv !== '' ? mb_substr($noInv, 0, 120) : null,
                'nilai' => $nilai,
                'created_by' => $userId,
                'created_at' => $now,
                'updated_at' => $now,
            ];
            if ($hasNilaiInv) {
                $entry['nilai_inv'] = 0.0;
            }
            $toInsert[] = $entry;
        }

        if (empty($toInsert)) {
            throw ValidationException::withMessages([
                'items' => 'Isi minimal 1 baris data hutang.',
            ]);
        }

        DB::transaction(function () use ($toInsert) {
            DireksiComparison::insert($toInsert);
        });

        return redirect()->back()->with('success', count($toInsert) . ' data hutang berhasil disimpan.');
    }

    public function update(Request $request, $payable)
    {
        $this->ensureComparisonsTable();

        $record = DireksiComparison::where('category', DireksiComparison::CATEGORY_HUTANG)
            ->findOrFail($payable);

        $validated = $request->validate([
            'nama_penyedia' => 'required|string|max:255',
            'tanggal' => 'nullable|date',
            'no_inv' => 'nullable|string|max:120',
            'nilai' => 'nullable',
        ], [
            'nama_penyedia.required' => 'Nama penyedia wajib diisi.',
        ]);

        $rawNilai = $request->input('nilai', 0);
        if (preg_match('/^\s*-/', (string) $rawNilai)) {
            throw ValidationException::withMessages([
                'nilai' => 'Nilai tidak boleh negatif.',
            ]);
        }

        $record->update([
            'nama_penyedia' => trim($validated['nama_penyedia']),
            'tanggal' => $this->normalizeDateOrNull($validated['tanggal'] ?? null),
            'no_inv' => trim((string) ($validated['no_inv'] ?? '')) ?: null,
            'nilai' => $this->parseAmount($rawNilai),
        ]);

        return redirect()->back()->with('success', 'Data hutang berhasil diperbarui.');
    }

    public function destroy($payable)
    {
        $this->ensureComparisonsTable();

        $record = DireksiComparison::where('category', DireksiComparison::CATEGORY_HUTANG)
            ->findOrFail($payable);
        $record->delete();

        return redirect()->back()->with('success', 'Data hutang berhasil dihapus.');
    }

    private function prepareExportPayload(Request $request): array
    {
        $this->ensureComparisonsTable();

        [$query, $meta] = $this->buildFilteredQuery($request);

        $items = $query
            ->orderBy('nama_penyedia')
            ->orderByDesc('tanggal')
            ->orderByDesc('id')
            ->get(['id', 'nama_penyedia', 'tanggal', 'no_inv', 'nilai']);

        $vendorTotals = [];
        $revenuePerYear = [];
        $totalAll = 0.0;

        foreach ($items as $item) {
            $vendorName = trim((string) $item->nama_penyedia) ?: '-';
            $nilai = round((float) $item->nilai, 2);
            $yearKey = $item->tanggal ? $item->tanggal->format('Y') : 'Tanpa Tahun';

            $vendorTotals[$vendorName] = round(($vendorTotals[$vendorName] ?? 0.0) + $nilai, 2);
            $revenuePerYear[$yearKey] = round(($revenuePerYear[$yearKey] ?? 0.0) + $nilai, 2);
            $totalAll = round($totalAll + $nilai, 2);
        }

        uksort($revenuePerYear, function ($a, $b) {
            if ($a === 'Tanpa Tahun') {
                return 1;
            }
            if ($b === 'Tanpa Tahun') {
                return -1;
            }
            return (int) $b <=> (int) $a;
        });

        if ($meta['sort'] === 'terbesar') {
            $items = $items->sort(function ($a, $b) use ($vendorTotals) {
                $va = $vendorTotals[trim((string) $a->nama_penyedia) ?: '-'] ?? 0;
                $vb = $vendorTotals[trim((string) $b->nama_penyedia) ?: '-'] ?? 0;
                if ($va !== $vb) {
                    return $vb <=> $va;
                }
                return (float) $b->nilai <=> (float) $a->nilai;
            })->values();
        } elseif ($meta['sort'] === 'terkecil') {
            $items = $items->sort(function ($a, $b) use ($vendorTotals) {
                $va = $vendorTotals[trim((string) $a->nama_penyedia) ?: '-'] ?? 0;
                $vb = $vendorTotals[trim((string) $b->nama_penyedia) ?: '-'] ?? 0;
                if ($va !== $vb) {
                    return $va <=> $vb;
                }
                return (float) $a->nilai <=> (float) $b->nilai;
            })->values();
        }

        $headings = ['No', 'Nama Penyedia', 'Tahun', 'Tanggal', 'No. Inv', 'Nilai'];

        $rows = $items->map(function ($item, $index) {
            return [
                $index + 1,
                trim((string) $item->nama_penyedia) ?: '-',
                $item->tanggal ? $item->tanggal->format('Y') : '-',
                $item->tanggal ? $item->tanggal->format('d/m/Y') : '-',
                trim((string) ($item->no_inv ?? '')) ?: '-',
                $this->formatRupiahPlain((float) $item->nilai),
            ];
        });

        $topVendors = $vendorTotals;
        arsort($topVendors);
        $topVendors = array_slice($topVendors, 0, 5, true);

        $activeFilters = [];
        if ($meta['search'] !== '') {
            $activeFilters['Pencarian'] = $meta['search'];
        }
        if ($meta['vendor'] !== '') {
            $activeFilters['Penyedia'] = $meta['vendor'];
        }
        if (!empty($meta['years'])) {
            $activeFilters['Tahun'] = implode(', ', array_map(
                fn ($y) => $y === 'tanpa_tahun' ? 'Tanpa Tahun' : $y,
                $meta['years']
            ));
        }
        if ($meta['sort'] === 'terbesar') {
            $activeFilters['Urutan'] = 'Nominal Terbesar';
        } elseif ($meta['sort'] === 'terkecil') {
            $activeFilters['Urutan'] = 'Nominal Terkecil';
        }

        return [
            'headings' => $headings,
            'rows' => $rows,
            'activeFilters' => $activeFilters,
            'summaryCards' => [
                'total_title' => 'Total Semua Hutang',
                'total_amount' => $totalAll,
                'year_title' => 'Hutang Berdasarkan Tahun',
                'year_data' => $revenuePerYear,
                'pt_title' => 'Top 5 Penyedia',
                'pt_data' => $topVendors,
                'count_title' => 'Total Penyedia',
                'count_value' => count($vendorTotals),
                'count_label' => 'Penyedia (' . $items->count() . ' inv)',
            ],
        ];
    }

    public function exportPdf(Request $request)
    {
        $payload = $this->prepareExportPayload($request);

        $pdf = Pdf::loadView('pdf.generic_table', [
            'title' => 'Data Hutang',
            'headings' => $payload['headings'],
            'rows' => $payload['rows'],
            'summaryCards' => $payload['summaryCards'],
            'activeFilters' => $payload['activeFilters'],
        ])->setPaper(
            request()->query('paper') === 'f4'
                ? [0, 0, 609.4488, 935.433]
                : request()->query('paper', 'a4'),
            request()->query('orientation', 'landscape')
        );

        return request()->has('preview')
            ? $pdf->stream('Data_Hutang.pdf')
            : $pdf->download('Data_Hutang.pdf');
    }

    public function exportExcel(Request $request)
    {
        $payload = $this->prepareExportPayload($request);

        return request()->has('preview')
            ? response(\App\Helpers\ExcelPreviewHelper::render(new GenericExport($payload['rows'], $payload['headings'])))
                ->header('Content-Type', 'text/html')
            : Excel::download(new GenericExport($payload['rows'], $payload['headings']), 'Data_Hutang.xlsx');
    }
}
