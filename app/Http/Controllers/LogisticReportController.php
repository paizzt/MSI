<?php

namespace App\Http\Controllers;

use App\Exports\GenericExport;
use App\Models\Company;
use App\Models\CompanyTarget;
use App\Models\LogisticReport;
use App\Models\Outlet;
use App\Models\OutletMapping;
use App\Models\User;
use App\Models\WarehouseStock;
use Barryvdh\DomPDF\Facade\Pdf;
use Carbon\Carbon;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Http\Request;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Pagination\Paginator;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Inertia\Inertia;
use Maatwebsite\Excel\Facades\Excel;

class LogisticReportController extends Controller
{
    private const MONTHS_INDO = [
        1 => 'Januari',
        2 => 'Februari',
        3 => 'Maret',
        4 => 'April',
        5 => 'Mei',
        6 => 'Juni',
        7 => 'Juli',
        8 => 'Agustus',
        9 => 'September',
        10 => 'Oktober',
        11 => 'November',
        12 => 'Desember',
    ];

    private function normalizeList($raw): array
    {
        if ($raw === null || $raw === '') {
            return [];
        }
        $items = is_array($raw) ? $raw : explode(',', (string) $raw);
        $clean = [];
        foreach ($items as $item) {
            $trimmed = trim((string) $item);
            if ($trimmed !== '') {
                $clean[] = $trimmed;
            }
        }
        return array_values(array_unique($clean));
    }

    private function applyFilters($query, Request $request, ?array $allowedCompanyIds, bool $includeMonth = true, ?User $authUser = null)
    {
        $user = $authUser ?? auth()->user();

        if ($includeMonth) {
            $bulans = $this->normalizeList($request->input('bulan'));
            if (!empty($bulans)) {
                $query->where(function ($q) use ($bulans) {
                    foreach ($bulans as $bulan) {
                        if (is_numeric($bulan)) {
                            $q->orWhereMonth('tanggal', (int) $bulan);
                        }
                    }
                });
            }
        }

        if ($request->filled('tahun')) {
            $query->whereYear('tanggal', (int) $request->input('tahun'));
        }

        if ($allowedCompanyIds !== null) {
            $query->whereIn('company_id', $allowedCompanyIds);
        }

        $selectedCompanyIds = $this->normalizeList($request->input('company_id'));
        if (!empty($selectedCompanyIds)) {
            $query->whereIn('company_id', $selectedCompanyIds);
        }

        if ($user && $user->isMarketingScopedUser()) {
            $user->applySalesScope($query, 'nama_sales');
        } elseif ($request->filled('nama_sales')) {
            $query->where('nama_sales', $request->input('nama_sales'));
        }

        if ($request->filled('jenis_barang')) {
            $query->where('jenis_barang', $request->input('jenis_barang'));
        }

        if ($request->filled('metode_pembayaran')) {
            $query->whereRaw('UPPER(TRIM(metode_pembayaran)) = ?', [strtoupper(trim((string) $request->input('metode_pembayaran')))]);
        }

        if ($request->filled('outlet_id')) {
            $query->where('outlet_id', $request->input('outlet_id'));
        }

        $search = trim((string) $request->input('search', ''));
        if ($search !== '') {
            $query->where(function ($q) use ($search) {
                $q->where('nama_produk', 'like', "%{$search}%")
                    ->orWhere('brand', 'like', "%{$search}%")
                    ->orWhere('nama_sales', 'like', "%{$search}%")
                    ->orWhere('no_faktur', 'like', "%{$search}%")
                    ->orWhere('id_paket', 'like', "%{$search}%")
                    ->orWhere('jenis_pelanggan', 'like', "%{$search}%")
                    ->orWhere('metode_pembayaran', 'like', "%{$search}%")
                    ->orWhere('tanggal', 'like', "%{$search}%")
                    ->orWhereHas('outlet', fn ($oq) => $oq->where('name', 'like', "%{$search}%"))
                    ->orWhereHas('company', fn ($cq) => $cq->where('name', 'like', "%{$search}%"));
            });
        }

        return $query;
    }

    private function attachGrandTotals($items)
    {
        $totalsByFaktur = [];
        foreach ($items as $item) {
            if (!empty($item->no_faktur)) {
                if (!isset($totalsByFaktur[$item->no_faktur])) {
                    $totalsByFaktur[$item->no_faktur] = 0;
                }
                $totalsByFaktur[$item->no_faktur] += (float) $item->total;
            }
        }

        return $items->map(function ($item) use ($totalsByFaktur) {
            if (!empty($item->no_faktur) && isset($totalsByFaktur[$item->no_faktur])) {
                $item->grand_total = round($totalsByFaktur[$item->no_faktur], 2);
            } else {
                $item->grand_total = round((float) $item->total, 2);
            }
            return $item;
        });
    }

    private function formatRp(float $value): string
    {
        $rounded = round($value, 2);
        $decimals = abs($rounded - round($rounded)) > 0.00001 ? 2 : 0;
        return 'Rp ' . number_format($rounded, $decimals, ',', '.');
    }

    private function resolveSalesLabel($row, string $ptName): string
    {
        $sales = strtoupper(trim((string) ($row->nama_sales ?? '')));
        if ($sales !== '') {
            return $sales;
        }
        if (stripos($ptName, 'MSI') !== false || stripos($ptName, 'MEDICAL SOLUTION') !== false) {
            return 'KANTOR MSI';
        }
        if (stripos($ptName, 'BUMA') !== false) {
            return 'KANTOR BUMA';
        }
        if (stripos($ptName, 'SANZAYA') !== false) {
            return 'KANTOR SANZAYA';
        }
        return 'KANTOR ' . strtoupper($ptName !== '' && $ptName !== '-' ? $ptName : 'PUSAT');
    }

    private function buildDashboardAnalytics($items, $annualItems, Request $request, $companies, array $selectedCompanyIds, ?User $authUser = null): array
    {
        $selectedBulans = array_values(array_filter(
            array_map('intval', $this->normalizeList($request->input('bulan'))),
            fn ($m) => $m >= 1 && $m <= 12
        ));
        $selectedYear = $request->filled('tahun') ? (int) $request->input('tahun') : null;
        $isMarketingScoped = $authUser && $authUser->isMarketingScopedUser();
        $selectedSales = $isMarketingScoped
            ? $authUser->getPrimarySalesLabel()
            : trim((string) $request->input('nama_sales', ''));

        $monthOrder = [];
        foreach (self::MONTHS_INDO as $num => $name) {
            $monthOrder[$name] = $num;
        }
        $monthOrder['Lainnya'] = 13;

        $totalPenjualan = 0.0;
        $salesBreakdown = [];
        $ptBreakdown = [];
        $monthBreakdown = [];
        $brandBreakdown = [];
        $outletDetailsMap = [];
        $produkDetailsMap = [];

        foreach ($items as $row) {
            $val = (float) ($row->total ?? 0);
            $totalPenjualan += $val;

            $ptName = trim((string) ($row->company?->name ?? ''));
            if ($ptName === '' || $ptName === '-') {
                $ptName = 'Lainnya';
            }

            $mName = 'Lainnya';
            if (!empty($row->tanggal)) {
                try {
                    $mNum = (int) Carbon::parse($row->tanggal)->format('n');
                    $mName = self::MONTHS_INDO[$mNum] ?? 'Lainnya';
                } catch (\Throwable $e) {
                    $mName = 'Lainnya';
                }
            }
            $monthBreakdown[$mName] = ($monthBreakdown[$mName] ?? 0.0) + $val;

            $outletName = trim((string) ($row->outlet?->name ?? ''));
            if ($outletName !== '' && !in_array(strtolower($outletName), ['-', '0', 'null', 'none', 'lainnya'])) {
                if (!isset($outletDetailsMap[$outletName])) {
                    $outletDetailsMap[$outletName] = ['total' => 0.0, 'count' => 0, 'pt' => [], 'bulan' => []];
                }
                $outletDetailsMap[$outletName]['total'] += $val;
                $outletDetailsMap[$outletName]['count'] += 1;
                $outletDetailsMap[$outletName]['pt'][$ptName] = ($outletDetailsMap[$outletName]['pt'][$ptName] ?? 0.0) + $val;
                $outletDetailsMap[$outletName]['bulan'][$mName] = ($outletDetailsMap[$outletName]['bulan'][$mName] ?? 0.0) + $val;
            }

            $brandName = trim((string) ($row->brand ?? ''));
            if ($brandName !== '' && $brandName !== '-') {
                $brandBreakdown[$brandName] = ($brandBreakdown[$brandName] ?? 0.0) + $val;
            }

            $prodName = trim((string) ($row->nama_produk ?? ''));
            if ($prodName === '' || $prodName === '-') {
                $prodName = !empty($row->no_faktur) ? 'Faktur ' . trim((string) $row->no_faktur) : '';
            }
            if ($prodName !== '') {
                $qtyVal = $this->parseFlexibleNumber($row->qty ?? 0);
                if (!isset($produkDetailsMap[$prodName])) {
                    $produkDetailsMap[$prodName] = [
                        'total' => 0.0,
                        'count' => 0,
                        'qty' => 0.0,
                        'satuan' => trim((string) ($row->satuan ?? '')) ?: 'Pcs',
                        'pt' => [],
                        'bulan' => [],
                    ];
                }
                $produkDetailsMap[$prodName]['total'] += $val;
                $produkDetailsMap[$prodName]['count'] += 1;
                $produkDetailsMap[$prodName]['qty'] += $qtyVal;
                $produkDetailsMap[$prodName]['pt'][$ptName] = ($produkDetailsMap[$prodName]['pt'][$ptName] ?? 0.0) + $val;
                $produkDetailsMap[$prodName]['bulan'][$mName] = ($produkDetailsMap[$prodName]['bulan'][$mName] ?? 0.0) + $val;
            }

            $salesLabel = $this->resolveSalesLabel($row, $ptName);
            $salesBreakdown[$salesLabel] = ($salesBreakdown[$salesLabel] ?? 0.0) + $val;
            $ptBreakdown[$ptName] = ($ptBreakdown[$ptName] ?? 0.0) + $val;
        }

        arsort($salesBreakdown);
        arsort($ptBreakdown);
        arsort($brandBreakdown);
        uasort($outletDetailsMap, fn ($a, $b) => $b['total'] <=> $a['total']);
        uasort($produkDetailsMap, fn ($a, $b) => $b['total'] != $a['total'] ? ($b['total'] <=> $a['total']) : ($b['count'] <=> $a['count']));

        $outletDetailFormatted = [];
        $totalOutletNominal = 0.0;
        foreach ($outletDetailsMap as $od) {
            $totalOutletNominal += $od['total'];
        }
        foreach (array_slice($outletDetailsMap, 0, 15, true) as $outlet => $od) {
            $ptFmt = [];
            arsort($od['pt']);
            foreach ($od['pt'] as $pt => $v) {
                $ptFmt[$pt] = $this->formatRp($v);
            }
            $blnFmt = [];
            uksort($od['bulan'], fn ($a, $b) => ($monthOrder[$a] ?? 99) <=> ($monthOrder[$b] ?? 99));
            foreach ($od['bulan'] as $b => $v) {
                $blnFmt[$b] = $this->formatRp($v);
            }
            $outletDetailFormatted[$outlet] = [
                'total_formatted' => $this->formatRp($od['total']),
                'count' => $od['count'],
                'pt' => $ptFmt,
                'bulan' => $blnFmt,
            ];
        }

        $produkDetailFormatted = [];
        $totalProdukNominal = 0.0;
        foreach ($produkDetailsMap as $pd) {
            $totalProdukNominal += $pd['total'];
        }
        foreach (array_slice($produkDetailsMap, 0, 15, true) as $prod => $pd) {
            $ptFmt = [];
            arsort($pd['pt']);
            foreach ($pd['pt'] as $pt => $v) {
                $ptFmt[$pt] = $this->formatRp($v);
            }
            $blnFmt = [];
            uksort($pd['bulan'], fn ($a, $b) => ($monthOrder[$a] ?? 99) <=> ($monthOrder[$b] ?? 99));
            foreach ($pd['bulan'] as $b => $v) {
                $blnFmt[$b] = $this->formatRp($v);
            }
            $produkDetailFormatted[$prod] = [
                'total_formatted' => $this->formatRp($pd['total']),
                'total_num' => $pd['total'],
                'count' => $pd['count'],
                'qty' => round($pd['qty'], 2),
                'satuan' => $pd['satuan'],
                'pt' => $ptFmt,
                'bulan' => $blnFmt,
            ];
        }

        $salesBreakdownFormatted = [];
        foreach ($salesBreakdown as $s => $v) {
            $salesBreakdownFormatted[$s] = $this->formatRp($v);
        }

        $ptBreakdownFormatted = [];
        foreach ($ptBreakdown as $p => $v) {
            $ptBreakdownFormatted[$p] = $this->formatRp($v);
        }

        $brandBreakdownFormatted = [];
        foreach ($brandBreakdown as $b => $v) {
            $brandBreakdownFormatted[$b] = $this->formatRp($v);
        }

        uksort($monthBreakdown, fn ($a, $b) => ($monthOrder[$a] ?? 99) <=> ($monthOrder[$b] ?? 99));
        $monthBreakdownFormatted = [];
        foreach ($monthBreakdown as $m => $v) {
            $monthBreakdownFormatted[$m] = $this->formatRp($v);
        }

        // Monthly reference (selected months OR current month)
        $refTotalPenjualan = 0.0;
        $refPtBreakdown = [];
        $refSalesBreakdown = [];
        $monthlyPeriodLabel = '';

        if (!empty($selectedBulans)) {
            $refTotalPenjualan = $totalPenjualan;
            $refPtBreakdown = $ptBreakdown;
            $refSalesBreakdown = $salesBreakdown;
            $labels = array_map(fn ($m) => self::MONTHS_INDO[$m] ?? (string) $m, $selectedBulans);
            $monthlyPeriodLabel = implode(', ', $labels);
        } else {
            $currentMonthNum = (int) date('n');
            $monthlyPeriodLabel = (self::MONTHS_INDO[$currentMonthNum] ?? 'Bulan Ini') . ($selectedYear ? ' ' . $selectedYear : '');
            foreach ($items as $row) {
                if (empty($row->tanggal)) {
                    continue;
                }
                try {
                    $parsed = Carbon::parse($row->tanggal);
                    $sameMonth = (int) $parsed->format('n') === $currentMonthNum;
                    $sameYear = $selectedYear ? ((int) $parsed->format('Y') === $selectedYear) : ((int) $parsed->format('Y') === (int) date('Y'));
                    if (!$sameMonth || !$sameYear) {
                        continue;
                    }
                } catch (\Throwable $e) {
                    continue;
                }
                $val = (float) ($row->total ?? 0);
                $ptName = trim((string) ($row->company?->name ?? '')) ?: 'Lainnya';
                $salesLabel = $this->resolveSalesLabel($row, $ptName);
                $refTotalPenjualan += $val;
                $refPtBreakdown[$ptName] = ($refPtBreakdown[$ptName] ?? 0.0) + $val;
                $refSalesBreakdown[$salesLabel] = ($refSalesBreakdown[$salesLabel] ?? 0.0) + $val;
            }
        }

        arsort($refPtBreakdown);
        arsort($refSalesBreakdown);
        $refPtBreakdownFormatted = [];
        foreach ($refPtBreakdown as $p => $v) {
            $refPtBreakdownFormatted[$p] = $this->formatRp($v);
        }
        $refSalesBreakdownFormatted = [];
        foreach ($refSalesBreakdown as $s => $v) {
            $refSalesBreakdownFormatted[$s] = $this->formatRp($v);
        }

        // Annual reference (all months within active year/PT/sales/jenis/outlet/search)
        $totalPenjualanAnnual = 0.0;
        $ptBreakdownAnnual = [];
        $salesBreakdownAnnual = [];
        foreach ($annualItems as $row) {
            $val = (float) ($row->total ?? 0);
            $ptName = trim((string) ($row->company?->name ?? '')) ?: 'Lainnya';
            $salesLabel = $this->resolveSalesLabel($row, $ptName);
            $totalPenjualanAnnual += $val;
            $ptBreakdownAnnual[$ptName] = ($ptBreakdownAnnual[$ptName] ?? 0.0) + $val;
            $salesBreakdownAnnual[$salesLabel] = ($salesBreakdownAnnual[$salesLabel] ?? 0.0) + $val;
        }
        arsort($ptBreakdownAnnual);
        arsort($salesBreakdownAnnual);
        $ptBreakdownAnnualFormatted = [];
        foreach ($ptBreakdownAnnual as $p => $v) {
            $ptBreakdownAnnualFormatted[$p] = $this->formatRp($v);
        }
        $salesBreakdownAnnualFormatted = [];
        foreach ($salesBreakdownAnnual as $s => $v) {
            $salesBreakdownAnnualFormatted[$s] = $this->formatRp($v);
        }

        // Resolve Company Targets for selected / allowed companies
        $targetPtNames = [];
        if (!empty($selectedCompanyIds)) {
            $targetPtNames = $companies
                ->whereIn('id', array_map('intval', $selectedCompanyIds))
                ->pluck('name')
                ->filter()
                ->values()
                ->all();
        } else {
            $targetPtNames = $companies->pluck('name')->filter()->values()->all();
        }

        $companyTargets = collect([]);
        try {
            if (Schema::hasTable('company_targets')) {
                $companyTargets = ReportController::getCompanyTargetsForPt($targetPtNames);
            }
        } catch (\Throwable $e) {
            $companyTargets = collect([]);
        }

        $monthMultiplier = !empty($selectedBulans) ? count($selectedBulans) : 1;
        $targetBulanan = 0.0;
        $targetDetail = [];
        $capaianDetail = [];

        $formatCapaian = function (float $salesVal, float $targetVal): array {
            if ($targetVal <= 0) {
                return ['sales' => $salesVal, 'percent' => '0%'];
            }
            $pct = ($salesVal / $targetVal) * 100;
            return ['sales' => $salesVal, 'percent' => number_format($pct, 1, ',', '.') . '%'];
        };

        if ($isMarketingScoped) {
            if ((float) ($authUser->monthly_target ?? 0) > 0) {
                $targetBulanan = (float) $authUser->monthly_target * $monthMultiplier;
                $targetDetail[$authUser->name] = $this->formatRp($targetBulanan);
                $capaianDetail[$authUser->name] = $formatCapaian($refTotalPenjualan, $targetBulanan);
            }
        } elseif ($companyTargets->count() > 0 && $selectedSales === '') {
            foreach ($companyTargets as $ct) {
                $baseMonthly = ($ct->monthly_target > 0)
                    ? (float) $ct->monthly_target
                    : (($ct->annual_target > 0) ? round((float) $ct->annual_target / 12) : 0.0);
                $ctMonthlyTarget = $baseMonthly * $monthMultiplier;
                $targetBulanan += $ctMonthlyTarget;

                $ptPenjualan = 0.0;
                foreach ($refPtBreakdown as $nPt => $val) {
                    if (ReportController::matchesPtRow($nPt, '', [$ct->name])) {
                        $ptPenjualan += $val;
                    }
                }
                if ($ptPenjualan == 0.0 && isset($refPtBreakdown[$ct->name])) {
                    $ptPenjualan = $refPtBreakdown[$ct->name];
                }

                $targetDetail[$ct->name] = $ctMonthlyTarget > 0 ? $this->formatRp($ctMonthlyTarget) : 'Tanpa Target';
                $capaianDetail[$ct->name] = $formatCapaian($ptPenjualan, $ctMonthlyTarget);
            }
        } elseif ($selectedSales !== '') {
            $userWithTarget = User::where('name', $selectedSales)
                ->orWhere('spreadsheet_sales_name', $selectedSales)
                ->first();
            if ($userWithTarget && (float) ($userWithTarget->monthly_target ?? 0) > 0) {
                $targetBulanan = (float) $userWithTarget->monthly_target * $monthMultiplier;
                $targetDetail[$userWithTarget->name] = $this->formatRp($targetBulanan);
                $capaianDetail[$userWithTarget->name] = $formatCapaian($refTotalPenjualan, $targetBulanan);
            }
        } else {
            $usersWithTarget = User::whereNotNull('monthly_target')
                ->where('monthly_target', '>', 0)
                ->orderByDesc('monthly_target')
                ->get();
            foreach ($usersWithTarget as $u) {
                $uTarget = (float) $u->monthly_target * $monthMultiplier;
                $targetBulanan += $uTarget;
                $salesKey = $u->spreadsheet_sales_name ?: $u->name;
                $userPenjualan = 0.0;
                foreach ($refSalesBreakdown as $key => $val) {
                    if (strcasecmp(trim((string) $key), trim((string) $salesKey)) === 0 || strcasecmp(trim((string) $key), trim((string) $u->name)) === 0) {
                        $userPenjualan += $val;
                    }
                }
                $targetDetail[$u->name] = $this->formatRp($uTarget);
                $capaianDetail[$u->name] = $formatCapaian($userPenjualan, $uTarget);
            }
        }

        foreach ($targetDetail as $key => $val) {
            if (isset($capaianDetail[$key])) {
                $salesVal = (float) ($capaianDetail[$key]['sales'] ?? 0);
                $percentStr = $capaianDetail[$key]['percent'] ?? '0%';
                if ($val === 'Tanpa Target' || $percentStr === 'Tanpa Target' || $percentStr === '-') {
                    $targetDetail[$key] = $this->formatRp($salesVal) . ' (Tanpa Target)';
                } else {
                    $targetDetail[$key] = $this->formatRp($salesVal) . ' (' . $percentStr . ')';
                }
            }
        }

        $capaianTarget = $targetBulanan > 0
            ? number_format(($refTotalPenjualan / $targetBulanan) * 100, 1, ',', '.') . '%'
            : null;

        $targetTahunan = null;
        $capaianTahunan = null;
        $targetTahunanDetail = [];
        $capaianTahunanDetail = [];

        $targetTahunanVal = (float) $companyTargets->sum('annual_target');
        if ($isMarketingScoped) {
            $userAnnualTarget = (float) ($authUser->monthly_target ?? 0) * 12;
            if ($userAnnualTarget > 0) {
                $targetTahunan = $this->formatRp($userAnnualTarget);
                $capPct = ($totalPenjualanAnnual / $userAnnualTarget) * 100;
                $targetTahunanDetail[$authUser->name] = $this->formatRp($totalPenjualanAnnual) . ' (' . number_format($capPct, 1, ',', '.') . '%)';
                $capaianTahunanDetail[$authUser->name] = number_format($capPct, 1, ',', '.') . '%';
                $capaianTahunan = number_format($capPct, 1, ',', '.') . '%';
            } else {
                $targetTahunan = 'Tanpa Target';
                $capaianTahunan = '-';
                $targetTahunanDetail[$authUser->name] = $this->formatRp($totalPenjualanAnnual) . ' (Tanpa Target)';
                $capaianTahunanDetail[$authUser->name] = '-';
            }
        } elseif ($targetTahunanVal > 0 && $selectedSales === '') {
            $targetTahunan = $this->formatRp($targetTahunanVal);
            foreach ($companyTargets as $ct) {
                $ptPenjualanAnn = 0.0;
                foreach ($ptBreakdownAnnual as $nPt => $val) {
                    if (ReportController::matchesPtRow($nPt, '', [$ct->name])) {
                        $ptPenjualanAnn += $val;
                    }
                }
                if ($ptPenjualanAnn == 0.0 && isset($ptBreakdownAnnual[$ct->name])) {
                    $ptPenjualanAnn = $ptBreakdownAnnual[$ct->name];
                }
                $capPct = ($ct->annual_target > 0) ? ($ptPenjualanAnn / (float) $ct->annual_target) * 100 : 0.0;
                $targetTahunanDetail[$ct->name] = $this->formatRp($ptPenjualanAnn) . ' (' . number_format($capPct, 1, ',', '.') . '%)';
                $capaianTahunanDetail[$ct->name] = number_format($capPct, 1, ',', '.') . '%';
            }
            $capaianTahunan = number_format(($totalPenjualanAnnual / $targetTahunanVal) * 100, 1, ',', '.') . '%';
        } else {
            $targetTahunan = 'Tanpa Target';
            $capaianTahunan = '-';
            $scopeLabel = !empty($targetPtNames) && !empty($selectedCompanyIds) ? implode(', ', $targetPtNames) : 'Semua PT';
            $targetTahunanDetail[$scopeLabel] = $this->formatRp($totalPenjualanAnnual) . ' (Tanpa Target)';
            $capaianTahunanDetail[$scopeLabel] = '-';
        }

        $topOutletName = !empty($outletDetailsMap) ? array_key_first($outletDetailsMap) : '-';
        $topOutletCount = $topOutletName !== '-' ? (int) ($outletDetailsMap[$topOutletName]['count'] ?? 0) : 0;
        $topProdukName = !empty($produkDetailsMap) ? array_key_first($produkDetailsMap) : '-';
        $topProdukCount = $topProdukName !== '-' ? (int) ($produkDetailsMap[$topProdukName]['count'] ?? 0) : 0;

        return [
            'total_transaksi' => $items->count(),
            'total_pendapatan' => $totalPenjualan,
            'pendapatan_bmhp' => (float) $items->where('jenis_barang', 'BMHP')->sum('total'),
            'pendapatan_alat' => (float) $items->where('jenis_barang', 'ALAT')->sum('total'),
            'total_penjualan' => $this->formatRp($totalPenjualanAnnual),
            'total_penjualan_filtered' => $this->formatRp($totalPenjualan),
            'total_penjualan_bulan_ini' => $this->formatRp($refTotalPenjualan),
            'monthly_period_label' => $monthlyPeriodLabel,
            'annual_period_label' => $selectedYear ? 'Tahun ' . $selectedYear : 'Semua Tahun',
            'target_bulanan' => $targetBulanan > 0 ? $this->formatRp($targetBulanan) : null,
            'capaian_target' => $capaianTarget,
            'target_tahunan' => $targetTahunan,
            'capaian_tahunan' => $capaianTahunan,
            'target_detail' => $targetDetail,
            'capaian_detail' => $capaianDetail,
            'target_tahunan_detail' => $targetTahunanDetail,
            'capaian_tahunan_detail' => $capaianTahunanDetail,
            'top_outlet' => $topOutletName,
            'top_outlet_count' => $topOutletCount,
            'top_produk' => $topProdukName,
            'top_produk_count' => $topProdukCount,
            'total_outlet' => $this->formatRp($totalOutletNominal),
            'total_produk' => $this->formatRp($totalProdukNominal),
            'penjualan_detail' => $salesBreakdownFormatted,
            'sales_penjualan_bulan_ini' => $refSalesBreakdownFormatted,
            'sales_penjualan_tahunan' => $salesBreakdownAnnualFormatted,
            'pt_penjualan_detail' => $ptBreakdownFormatted,
            'pt_penjualan_bulan_ini' => $refPtBreakdownFormatted,
            'pt_penjualan_tahunan' => $ptBreakdownAnnualFormatted,
            'brand_detail' => $brandBreakdownFormatted,
            'bulan_detail' => $monthBreakdownFormatted,
            'outlet_detail' => $outletDetailFormatted,
            'produk_detail' => $produkDetailFormatted,
        ];
    }

    public static function ensureStockLinkColumns(): void
    {
        try {
            WarehouseStock::ensureColumnsExist();
            if (Schema::hasTable('logistic_reports')) {
                $missingStockId = !Schema::hasColumn('logistic_reports', 'warehouse_stock_id');
                $missingDeducted = !Schema::hasColumn('logistic_reports', 'stock_deducted_qty');
                $missingPayment = !Schema::hasColumn('logistic_reports', 'metode_pembayaran');
                if ($missingStockId || $missingDeducted || $missingPayment) {
                    Schema::table('logistic_reports', function (Blueprint $table) use ($missingStockId, $missingDeducted, $missingPayment) {
                        if ($missingStockId) {
                            $table->unsignedBigInteger('warehouse_stock_id')->nullable()->after('nama_produk')->index();
                        }
                        if ($missingDeducted) {
                            $table->integer('stock_deducted_qty')->default(0)->after('warehouse_stock_id');
                        }
                        if ($missingPayment) {
                            $table->string('metode_pembayaran', 20)->nullable()->after('jenis_barang')->index();
                        }
                    });
                }
            }
        } catch (\Throwable $e) {
            // Best-effort schema guard for shared hosting
        }
    }

    private function formatPaymentLabel(?string $val): string
    {
        $upper = strtoupper(trim((string) $val));
        if ($upper === 'CASH') {
            return 'Cash';
        }
        if ($upper === 'KREDIT') {
            return 'Kredit';
        }
        return $upper !== '' ? $upper : '-';
    }

    public function index(Request $request)
    {
        self::ensureStockLinkColumns();

        $authUser = auth()->user();
        $isMarketingRestricted = $authUser && $authUser->isMarketingScopedUser();
        $lockedSalesName = $isMarketingRestricted ? $authUser->getPrimarySalesLabel() : '';
        $allowedCompanyIds = $authUser?->getAllowedCompanyIds();
        $selectedCompanyIds = $this->normalizeList($request->input('company_id'));

        $query = $this->applyFilters(LogisticReport::query(), $request, $allowedCompanyIds, true, $authUser);
        $items = $query->with(['company', 'outlet', 'warehouseStock'])->orderBy('tanggal', 'desc')->orderBy('id', 'desc')->get();
        $items = $this->attachGrandTotals($items);

        // Annual collection (same filters except bulan) for Penjualan Tahunan KPI
        $hasMonthFilter = !empty($this->normalizeList($request->input('bulan')));
        if ($hasMonthFilter) {
            $annualQuery = $this->applyFilters(LogisticReport::query(), $request, $allowedCompanyIds, false, $authUser);
            $annualItems = $annualQuery->with(['company'])->get(['id', 'company_id', 'nama_sales', 'total', 'tanggal']);
        } else {
            $annualItems = $items;
        }

        $companiesQuery = Company::orderBy('name');
        if ($allowedCompanyIds !== null) {
            $companiesQuery->whereIn('id', $allowedCompanyIds);
        }
        $companies = $companiesQuery->get(['id', 'name']);

        $summary = $this->buildDashboardAnalytics($items, $annualItems, $request, $companies, $selectedCompanyIds, $authUser);

        // Prepare chartData for backwards compatibility
        Carbon::setLocale('id');
        $chartData = $items->groupBy(function ($item) {
            return $item->tanggal ? Carbon::parse($item->tanggal)->format('Y-m') : '0000-00';
        })->map(function ($monthItems, $month) {
            return [
                'tanggal' => $month !== '0000-00' ? Carbon::parse($month . '-01')->translatedFormat('F') : 'Lainnya',
                'total' => $monthItems->sum('total'),
                'sort_key' => $month,
            ];
        })->sortBy('sort_key')->values();

        if ($isMarketingRestricted) {
            $sales = collect([['id' => 1, 'name' => $lockedSalesName]]);
        } else {
            // Sales options: Role Sales/Marketing (or fallback users) merged with distinct historical nama_sales in logistic_reports
            try {
                $salesUsers = User::whereHas('roles', fn ($q) => $q->whereIn('name', ['Sales', 'sales', 'Marketing', 'marketing', 'MARKETING']))
                    ->orderBy('name')
                    ->get(['id', 'name']);
                if ($salesUsers->isEmpty()) {
                    $salesUsers = User::orderBy('name')->get(['id', 'name']);
                }
            } catch (\Throwable $e) {
                $salesUsers = User::orderBy('name')->get(['id', 'name']);
            }

            $historicalSalesQuery = LogisticReport::query()
                ->select('nama_sales')
                ->distinct()
                ->whereNotNull('nama_sales')
                ->where('nama_sales', '!=', '');
            if ($allowedCompanyIds !== null) {
                $historicalSalesQuery->whereIn('company_id', $allowedCompanyIds);
            }
            $historicalSales = $historicalSalesQuery->pluck('nama_sales');

            $salesNameSet = collect($salesUsers->pluck('name'))
                ->concat($historicalSales)
                ->map(fn ($n) => trim((string) $n))
                ->filter()
                ->unique(fn ($n) => strtolower($n))
                ->sort()
                ->values();

            $sales = $salesNameSet->map(fn ($name, $idx) => ['id' => $idx + 1, 'name' => $name])->values();
        }

        $outlets = Outlet::orderBy('name')->get(['id', 'name']);

        $dbYearsQuery = LogisticReport::query()->selectRaw('YEAR(tanggal) as y')->distinct()->whereNotNull('tanggal');
        if ($allowedCompanyIds !== null) {
            $dbYearsQuery->whereIn('company_id', $allowedCompanyIds);
        }
        $currentYear = (int) date('Y');
        $availableYears = collect(range($currentYear, $currentYear - 5))
            ->concat($dbYearsQuery->pluck('y')->map(fn ($y) => (int) $y)->filter(fn ($y) => $y > 2000))
            ->unique()
            ->sortDesc()
            ->values();

        $page = Paginator::resolveCurrentPage() ?: 1;
        $perPage = 50;
        $paginatedItems = new LengthAwarePaginator(
            $items->forPage($page, $perPage)->values(),
            $items->count(),
            $perPage,
            $page,
            ['path' => Paginator::resolveCurrentPath(), 'query' => $request->query()]
        );

        $warehouseStocks = Schema::hasTable('warehouse_stocks')
            ? WarehouseStock::orderBy('name')->get()->map(function (WarehouseStock $stock) {
                return [
                    'id' => $stock->id,
                    'name' => $stock->name,
                    'code' => $stock->code,
                    'category' => $stock->category,
                    'quantity' => (int) ($stock->quantity ?? 0),
                    'unit' => $stock->unit,
                    'price' => $stock->price ?? null,
                ];
            })->values()
            : collect([]);

        $filtersPayload = $request->only(['bulan', 'tahun', 'company_id', 'jenis_barang', 'metode_pembayaran', 'outlet_id', 'nama_sales', 'search']);
        if ($isMarketingRestricted) {
            $filtersPayload['nama_sales'] = $lockedSalesName;
        }

        return Inertia::render('LogisticReports/Index', [
            'items' => $paginatedItems,
            'sales' => $sales,
            'outlets' => $outlets,
            'companies' => $companies,
            'warehouseStocks' => $warehouseStocks,
            'availableYears' => $availableYears,
            'filters' => $filtersPayload,
            'isMarketingRestricted' => $isMarketingRestricted,
            'lockedSalesName' => $lockedSalesName,
            'summary' => $summary,
            'chartData' => $chartData,
        ]);
    }

    private function parseFlexibleNumber($value): float
    {
        if ($value === null || $value === '') {
            return 0.0;
        }
        if (is_int($value) || is_float($value)) {
            return (float) $value;
        }

        $str = preg_replace('/[^0-9.,-]/', '', trim((string) $value));
        if ($str === '' || $str === '-') {
            return 0.0;
        }

        $hasDot = str_contains($str, '.');
        $hasComma = str_contains($str, ',');

        if ($hasDot && $hasComma) {
            if (strrpos($str, ',') > strrpos($str, '.')) {
                $str = str_replace('.', '', $str);
                $str = str_replace(',', '.', $str);
            } else {
                $str = str_replace(',', '', $str);
            }
        } elseif ($hasComma) {
            if (substr_count($str, ',') > 1 || preg_match('/^-?[1-9]\d{0,2},\d{3}$/', $str)) {
                $str = str_replace(',', '', $str);
            } else {
                $str = str_replace(',', '.', $str);
            }
        } elseif ($hasDot) {
            if (substr_count($str, '.') > 1 || preg_match('/^-?[1-9]\d{0,2}\.\d{3}$/', $str)) {
                $str = str_replace('.', '', $str);
            }
        }

        return (float) $str;
    }

    public function update(Request $request, $id)
    {
        $request->merge(['id' => $id]);
        return $this->store($request);
    }

    public function store(Request $request)
    {
        self::ensureStockLinkColumns();

        $normalizedMerge = [];
        foreach (['hna', 'subtotal', 'ppn'] as $numField) {
            if ($request->has($numField) && $request->input($numField) !== null && $request->input($numField) !== '') {
                $normalizedMerge[$numField] = $this->parseFlexibleNumber($request->input($numField));
            }
        }
        if ($request->has('qty') && $request->input('qty') !== null) {
            $normalizedMerge['qty'] = trim((string) $request->input('qty'));
        }
        if ($request->has('warehouse_stock_id') && trim((string) $request->input('warehouse_stock_id')) === '') {
            $normalizedMerge['warehouse_stock_id'] = null;
        }
        if ($request->has('metode_pembayaran')) {
            $rawPayment = strtoupper(trim((string) $request->input('metode_pembayaran')));
            $normalizedMerge['metode_pembayaran'] = $rawPayment !== '' ? $rawPayment : null;
        }
        if (!empty($normalizedMerge)) {
            $request->merge($normalizedMerge);
        }

        $authUser = auth()->user();
        $isMarketingRestricted = $authUser && $authUser->isMarketingScopedUser();

        $validated = $request->validate([
            'company_id' => 'nullable|exists:companies,id',
            'outlet_name' => 'nullable|string',
            'jenis_pelanggan' => 'nullable|string',
            'tanggal' => 'nullable|date',
            'nama_sales' => 'nullable|string',
            'no_faktur' => 'nullable|string',
            'id_paket' => 'nullable|string',
            'brand' => 'nullable|string',
            'nama_produk' => 'nullable|string',
            'warehouse_stock_id' => 'nullable|exists:warehouse_stocks,id',
            'qty' => 'nullable|string',
            'satuan' => 'nullable|string',
            'hna' => 'nullable|numeric',
            'subtotal' => 'nullable|numeric',
            'ppn' => 'nullable|numeric',
            'jenis_barang' => 'nullable|string',
            'metode_pembayaran' => 'nullable|in:CASH,KREDIT',
        ]);

        if ($isMarketingRestricted) {
            $validated['nama_sales'] = $authUser->getPrimarySalesLabel();
        }

        $qty = $this->parseFlexibleNumber($validated['qty'] ?? 0);
        $qtyInt = max(0, (int) round($qty));
        $hna = $this->parseFlexibleNumber($validated['hna'] ?? 0);
        $validated['hna'] = round($hna, 2);
        $validated['subtotal'] = round($qty * $hna, 2);
        $validated['ppn'] = round($this->parseFlexibleNumber($validated['ppn'] ?? 0), 2);
        $validated['total'] = round($validated['subtotal'] + $validated['ppn'], 2);
        $validated['grand_total'] = 0;

        if (!empty($validated['outlet_name'])) {
            $outletName = $validated['outlet_name'];
            $mapping = OutletMapping::where('raw_name', $outletName)->with('outlet')->first();
            if ($mapping && $mapping->outlet) {
                $outletName = $mapping->outlet->name;
            }
            $outlet = Outlet::firstOrCreate(['name' => $outletName]);
            $validated['outlet_id'] = $outlet->id;
        } else {
            $validated['outlet_id'] = null;
        }
        unset($validated['outlet_name']);

        $hasStockCols = Schema::hasColumn('logistic_reports', 'warehouse_stock_id')
            && Schema::hasColumn('logistic_reports', 'stock_deducted_qty');
        $stockDeductedMessage = '';

        DB::transaction(function () use ($request, &$validated, $qtyInt, $hasStockCols, &$stockDeductedMessage, $authUser, $isMarketingRestricted) {
            $existing = null;
            if ($request->id) {
                $existing = LogisticReport::where('id', $request->id)->lockForUpdate()->firstOrFail();

                if ($isMarketingRestricted && !$authUser->matchesSalesName($existing->nama_sales)) {
                    abort(403, 'Anda hanya dapat mengubah data penjualan milik Anda sendiri.');
                }

                // Restore previously deducted stock before re-applying
                if ($hasStockCols && $existing->warehouse_stock_id && (int) $existing->stock_deducted_qty > 0) {
                    $oldStock = WarehouseStock::where('id', $existing->warehouse_stock_id)->lockForUpdate()->first();
                    if ($oldStock) {
                        $oldStock->quantity = max(0, (int) $oldStock->quantity) + (int) $existing->stock_deducted_qty;
                        $oldStock->save();
                    }
                }
            }

            // Resolve warehouse stock either by explicit selection or exact case-insensitive product name match
            $targetStock = null;
            if ($hasStockCols && Schema::hasTable('warehouse_stocks')) {
                if (!empty($validated['warehouse_stock_id'])) {
                    $targetStock = WarehouseStock::where('id', $validated['warehouse_stock_id'])->lockForUpdate()->first();
                } elseif (!empty($validated['nama_produk'])) {
                    $prodNorm = mb_strtolower(trim((string) $validated['nama_produk']));
                    if ($prodNorm !== '') {
                        $targetStock = WarehouseStock::whereRaw('LOWER(TRIM(name)) = ?', [$prodNorm])
                            ->lockForUpdate()
                            ->first();
                    }
                }
            }

            if ($hasStockCols) {
                if ($targetStock) {
                    $before = max(0, (int) $targetStock->quantity);
                    $after = max(0, $before - $qtyInt);
                    $actualDeducted = $before - $after;

                    if ($actualDeducted > 0) {
                        $targetStock->quantity = $after;
                        $targetStock->save();
                        $stockDeductedMessage = " Stok gudang {$targetStock->name} otomatis berkurang {$actualDeducted}.";
                    }

                    $validated['warehouse_stock_id'] = $targetStock->id;
                    $validated['stock_deducted_qty'] = $actualDeducted;
                } else {
                    $validated['warehouse_stock_id'] = null;
                    $validated['stock_deducted_qty'] = 0;
                }
            } else {
                unset($validated['warehouse_stock_id'], $validated['stock_deducted_qty']);
            }

            if ($existing) {
                $existing->update($validated);
            } else {
                LogisticReport::create($validated);
            }
        });

        return redirect()->back()->with('success', 'Data penjualan berhasil disimpan.' . $stockDeductedMessage);
    }

    public function destroy($id)
    {
        self::ensureStockLinkColumns();

        $hasStockCols = Schema::hasColumn('logistic_reports', 'warehouse_stock_id')
            && Schema::hasColumn('logistic_reports', 'stock_deducted_qty');

        $authUser = auth()->user();
        $isMarketingRestricted = $authUser && $authUser->isMarketingScopedUser();

        DB::transaction(function () use ($id, $hasStockCols, $authUser, $isMarketingRestricted) {
            $existing = LogisticReport::where('id', $id)->lockForUpdate()->first();
            if (!$existing) {
                return;
            }

            if ($isMarketingRestricted && !$authUser->matchesSalesName($existing->nama_sales)) {
                abort(403, 'Anda hanya dapat menghapus data penjualan milik Anda sendiri.');
            }

            if ($hasStockCols && $existing->warehouse_stock_id && (int) $existing->stock_deducted_qty > 0) {
                $stock = WarehouseStock::where('id', $existing->warehouse_stock_id)->lockForUpdate()->first();
                if ($stock) {
                    $stock->quantity = max(0, (int) $stock->quantity) + (int) $existing->stock_deducted_qty;
                    $stock->save();
                }
            }

            $existing->delete();
        });

        return redirect()->back()->with('success', 'Data penjualan berhasil dihapus.');
    }

    public function exportPdf(Request $request)
    {
        self::ensureStockLinkColumns();
        ini_set('memory_limit', '-1');
        ini_set('max_execution_time', 300);

        $authUser = auth()->user();
        $isMarketingRestricted = $authUser && $authUser->isMarketingScopedUser();
        $allowedCompanyIds = $authUser?->getAllowedCompanyIds();
        $selectedCompanyIds = $this->normalizeList($request->input('company_id'));

        $query = $this->applyFilters(LogisticReport::query(), $request, $allowedCompanyIds, true, $authUser);
        $items = $query->with(['company', 'outlet'])->orderBy('tanggal', 'desc')->orderBy('id', 'desc')->get();
        $items = $this->attachGrandTotals($items);

        $summary = [
            'total_transaksi' => $items->count(),
            'total_pendapatan' => $items->sum('total'),
            'pendapatan_bmhp' => $items->where('jenis_barang', 'BMHP')->sum('total'),
            'pendapatan_alat' => $items->where('jenis_barang', 'ALAT')->sum('total'),
        ];

        $activeFilters = [];
        $bulans = $this->normalizeList($request->input('bulan'));
        if (!empty($bulans)) {
            $bulanTexts = array_map(fn ($b) => self::MONTHS_INDO[(int) $b] ?? $b, $bulans);
            $activeFilters['Bulan'] = implode(', ', $bulanTexts);
        }
        if ($request->filled('tahun')) {
            $activeFilters['Tahun'] = $request->input('tahun');
        }
        if (!empty($selectedCompanyIds)) {
            $companyNames = Company::whereIn('id', $selectedCompanyIds)->orderBy('name')->pluck('name')->toArray();
            if (!empty($companyNames)) {
                $activeFilters['Nama PT'] = implode(', ', $companyNames);
            }
        }
        if ($isMarketingRestricted) {
            $activeFilters['Nama Sales'] = $authUser->getPrimarySalesLabel();
        } elseif ($request->filled('nama_sales')) {
            $activeFilters['Nama Sales'] = $request->input('nama_sales');
        }
        if ($request->filled('jenis_barang')) {
            $activeFilters['Jenis Barang'] = $request->input('jenis_barang');
        }
        if ($request->filled('metode_pembayaran')) {
            $activeFilters['Pembayaran'] = $this->formatPaymentLabel($request->input('metode_pembayaran'));
        }
        if ($request->filled('outlet_id')) {
            $outlet = Outlet::find($request->input('outlet_id'));
            if ($outlet) {
                $activeFilters['Pelanggan'] = $outlet->name;
            }
        }
        if ($request->filled('search')) {
            $activeFilters['Pencarian'] = trim((string) $request->input('search'));
        }

        $allHeadings = ['No', 'Nama PT', 'Pelanggan', 'Jenis', 'Tanggal', 'Sales Name', 'No Faktur', 'ID PAKET', 'BRAND', 'Nama Produk', 'Qty', 'Satuan', 'HNA', 'Subtotal', 'PPN', 'Total', 'Grand Total', 'Jenis Brg', 'Pembayaran'];

        $requestedColumns = $request->query('columns', $allHeadings);
        if (!is_array($requestedColumns)) {
            $requestedColumns = $allHeadings;
        }

        $headings = array_values(array_filter($allHeadings, fn ($h) => in_array($h, $requestedColumns)));

        $fmtNum = function ($v) {
            $rounded = round((float) $v, 2);
            return abs($rounded - round($rounded)) > 0.00001
                ? number_format($rounded, 2, ',', '.')
                : number_format($rounded, 0, ',', '.');
        };

        $rows = $items->map(function ($item, $key) use ($headings, $fmtNum) {
            $fullRow = [
                'No' => $key + 1,
                'Nama PT' => $item->company ? $item->company->name : '-',
                'Pelanggan' => $item->outlet ? $item->outlet->name : '-',
                'Jenis' => $item->jenis_pelanggan,
                'Tanggal' => $item->tanggal,
                'Sales Name' => $item->nama_sales,
                'No Faktur' => $item->no_faktur,
                'ID PAKET' => $item->id_paket,
                'BRAND' => $item->brand,
                'Nama Produk' => $item->nama_produk,
                'Qty' => $item->qty,
                'Satuan' => $item->satuan,
                'HNA' => $fmtNum($item->hna),
                'Subtotal' => $fmtNum($item->subtotal),
                'PPN' => $fmtNum($item->ppn),
                'Total' => $fmtNum($item->total),
                'Grand Total' => $fmtNum($item->grand_total),
                'Jenis Brg' => $item->jenis_barang,
                'Pembayaran' => $this->formatPaymentLabel($item->metode_pembayaran),
            ];

            $filteredRow = [];
            foreach ($headings as $h) {
                $filteredRow[] = $fullRow[$h] ?? '';
            }
            return $filteredRow;
        });

        $revenuePerPt = $items->groupBy(fn ($item) => $item->company ? $item->company->name : '-')
            ->map(fn ($ptItems) => $ptItems->sum('total'));

        $pdf = Pdf::loadView('pdf.generic_table', [
            'title' => 'Penjualan',
            'headings' => $headings,
            'rows' => $rows,
            'summary' => $summary,
            'activeFilters' => $activeFilters,
            'revenuePerPt' => $revenuePerPt,
        ])->setPaper(
            request()->query('paper') === 'f4' ? [0, 0, 609.4488, 935.433] : request()->query('paper', 'a4'),
            request()->query('orientation', 'landscape')
        );

        return request()->has('preview') ? $pdf->stream('Penjualan.pdf') : $pdf->download('Penjualan.pdf');
    }

    public function exportExcel(Request $request)
    {
        self::ensureStockLinkColumns();
        $authUser = auth()->user();
        $allowedCompanyIds = $authUser?->getAllowedCompanyIds();
        $query = $this->applyFilters(LogisticReport::query(), $request, $allowedCompanyIds, true, $authUser);
        $items = $query->with(['company', 'outlet'])->orderBy('tanggal', 'desc')->orderBy('id', 'desc')->get();
        $items = $this->attachGrandTotals($items);

        $allHeadings = ['No', 'Nama PT', 'Pelanggan', 'Jenis', 'Tanggal', 'Sales Name', 'No Faktur', 'ID PAKET', 'BRAND', 'Nama Produk', 'Qty', 'Satuan', 'HNA', 'Subtotal', 'PPN', 'Total', 'Grand Total', 'Jenis Brg', 'Pembayaran'];

        $requestedColumns = $request->query('columns', $allHeadings);
        if (!is_array($requestedColumns)) {
            $requestedColumns = $allHeadings;
        }

        $headings = array_values(array_filter($allHeadings, fn ($h) => in_array($h, $requestedColumns)));

        $rows = $items->map(function ($item, $key) use ($headings) {
            $fullRow = [
                'No' => $key + 1,
                'Nama PT' => $item->company ? $item->company->name : '-',
                'Pelanggan' => $item->outlet ? $item->outlet->name : '-',
                'Jenis' => $item->jenis_pelanggan,
                'Tanggal' => $item->tanggal,
                'Sales Name' => $item->nama_sales,
                'No Faktur' => $item->no_faktur,
                'ID PAKET' => $item->id_paket,
                'BRAND' => $item->brand,
                'Nama Produk' => $item->nama_produk,
                'Qty' => $item->qty,
                'Satuan' => $item->satuan,
                'HNA' => $item->hna,
                'Subtotal' => $item->subtotal,
                'PPN' => $item->ppn,
                'Total' => $item->total,
                'Grand Total' => $item->grand_total,
                'Jenis Brg' => $item->jenis_barang,
                'Pembayaran' => $this->formatPaymentLabel($item->metode_pembayaran),
            ];

            $filteredRow = [];
            foreach ($headings as $h) {
                $filteredRow[] = $fullRow[$h] ?? '';
            }
            return $filteredRow;
        });

        return request()->has('preview')
            ? response(\App\Helpers\ExcelPreviewHelper::render(new GenericExport($rows, $headings)))->header('Content-Type', 'text/html')
            : Excel::download(new GenericExport($rows, $headings), 'Penjualan.xlsx');
    }
}
