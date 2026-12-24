<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Inertia\Inertia;
use App\Models\SyncLogistikData;
use App\Models\SyncPesananData;
use App\Models\SyncPiutangData;
use App\Models\SyncHutangData;
use Carbon\Carbon;
use Barryvdh\DomPDF\Facade\Pdf;

class ReportController extends Controller
{
    private static ?array $sheetToPtMapCache = null;
    private static array $ptAliasesCache = [];

    /**
     * Parse Indonesian / numeric currency string to float with decimal precision.
     */
    public static function parseCurrency($str): float
    {
        if (is_numeric($str)) {
            return (float) $str;
        }
        if (empty($str)) {
            return 0.0;
        }
        $s = trim((string) $str);
        if (preg_match('/^-?\d+(\.\d+)?$/', $s)) {
            return (float) $s;
        }
        // Remove currency symbols, letters, spaces, etc.
        $s = preg_replace('/[^\d,.-]/', '', $s);
        if ($s === '' || $s === '-') {
            return 0.0;
        }
        // If both . and , exist
        if (strpos($s, '.') !== false && strpos($s, ',') !== false) {
            if (strrpos($s, ',') > strrpos($s, '.')) {
                // Indonesian: 5.871.131,88 -> remove . and replace , with .
                $s = str_replace('.', '', $s);
                $s = str_replace(',', '.', $s);
            } else {
                // US: 5,871,131.88 -> remove ,
                $s = str_replace(',', '', $s);
            }
        } elseif (strpos($s, ',') !== false) {
            if (preg_match('/,\d{1,2}$/', $s)) {
                $s = str_replace(',', '.', $s);
            } else {
                $s = str_replace(',', '', $s);
            }
        } elseif (strpos($s, '.') !== false) {
            if (substr_count($s, '.') > 1 || preg_match('/\.\d{3}$/', $s)) {
                $s = str_replace('.', '', $s);
            }
        }
        return (float) $s;
    }

    /**
     * Get sheet-name-to-PT mapping based on SpreadsheetConfiguration.
     */
    public static function getSheetToPtMap(): array
    {
        if (self::$sheetToPtMapCache !== null) {
            return self::$sheetToPtMapCache;
        }

        $sheetToPtMap = [];
        try {
            if (\Illuminate\Support\Facades\Schema::hasTable('spreadsheet_configurations')) {
                $logistikConfig = \App\Models\SpreadsheetConfiguration::where('type', 'logistik')->first();
                if ($logistikConfig && is_array($logistikConfig->sheets_config)) {
                    foreach ($logistikConfig->sheets_config as $sc) {
                        $pt = trim((string)($sc['col_nama_pt'] ?? $sc['sheet_name'] ?? ''));
                        $sName = trim((string)($sc['sheet_name'] ?? ''));
                        if ($pt !== '' && $sName !== '') {
                            $sheetToPtMap[strtolower($sName)] = $pt;
                        }
                    }
                }
            }
        } catch (\Throwable $e) {
            // Fallback gracefully
        }
        self::$sheetToPtMapCache = $sheetToPtMap;
        return $sheetToPtMap;
    }

    /**
     * Normalize PT string for flexible comparison.
     */
    public static function normalizePtString(string $name): string
    {
        $name = trim($name);
        $name = preg_replace('/^(PT\.?|CV\.?)\s+/i', '', $name);
        $name = str_replace(['.', ',', '-', '_', '/', '\\'], ' ', $name);
        return strtolower(trim(preg_replace('/\s+/', ' ', $name)));
    }

    /**
     * Extract searchable PT keywords (kept for backwards compatibility).
     */
    public static function getPtKeywords(array $targetPtNames): array
    {
        $keywords = [];
        foreach ($targetPtNames as $pt) {
            $norm = self::normalizePtString((string)$pt);
            if ($norm !== '') {
                $keywords[] = $norm;
            }
        }
        return array_values(array_unique(array_filter($keywords)));
    }

    /**
     * Extract all possible PT aliases and sheet names for exact matching.
     */
    public static function getPtAliases(array $targetPtNames): array
    {
        $cacheKey = md5(json_encode(array_values($targetPtNames)));
        if (isset(self::$ptAliasesCache[$cacheKey])) {
            return self::$ptAliasesCache[$cacheKey];
        }

        $aliases = [];
        $logistikConfig = null;
        try {
            if (\Illuminate\Support\Facades\Schema::hasTable('spreadsheet_configurations')) {
                $logistikConfig = \App\Models\SpreadsheetConfiguration::where('type', 'logistik')->first();
            }
        } catch (\Throwable $e) {
            $logistikConfig = null;
        }

        // Also fetch company targets and linked companies
        $companyMap = [];
        try {
            if (\Illuminate\Support\Facades\Schema::hasTable('company_targets') && \Illuminate\Support\Facades\Schema::hasTable('companies')) {
                $cts = \App\Models\CompanyTarget::with('companies')->get();
                foreach ($cts as $ct) {
                    $ctName = trim((string)$ct->name);
                    foreach ($ct->companies as $comp) {
                        $cName = trim((string)$comp->name);
                        if ($cName !== '') {
                            $companyMap[$ctName][] = $cName;
                        }
                    }
                }
            }
        } catch (\Throwable $e) {}

        foreach ($targetPtNames as $pt) {
            $ptTrim = trim((string)$pt);
            if ($ptTrim === '') continue;
            $aliases[] = $ptTrim;
            $clean = trim(preg_replace('/^(PT\.?|CV\.?)\s+/i', '', $ptTrim));
            $aliases[] = $clean;
            $aliases[] = 'PT ' . $clean;
            $aliases[] = 'PT. ' . $clean;
            $aliases[] = 'PT.' . $clean;
            $aliases[] = 'CV ' . $clean;
            $aliases[] = 'CV. ' . $clean;

            // Check SpreadsheetConfiguration sheets_config
            if ($logistikConfig && is_array($logistikConfig->sheets_config)) {
                foreach ($logistikConfig->sheets_config as $sc) {
                    $cPt = trim((string)($sc['col_nama_pt'] ?? ''));
                    $sName = trim((string)($sc['sheet_name'] ?? ''));
                    $cPtClean = trim(preg_replace('/^(PT\.?|CV\.?)\s+/i', '', $cPt));

                    // Only match if col_nama_pt or sheet_name cleanly matches this specific PT option
                    if (
                        strcasecmp($cPt, $ptTrim) === 0 ||
                        strcasecmp($cPtClean, $clean) === 0 ||
                        strcasecmp($sName, $ptTrim) === 0 ||
                        strcasecmp($sName, $clean) === 0
                    ) {
                        if ($cPt !== '') $aliases[] = $cPt;
                        if ($sName !== '') $aliases[] = $sName;
                    }
                }
            }

            // Check linked companies from CompanyTarget
            foreach ($companyMap as $ctName => $cNames) {
                $ctClean = trim(preg_replace('/^(PT\.?|CV\.?)\s+/i', '', $ctName));
                if (strcasecmp($ctName, $ptTrim) === 0 || strcasecmp($ctClean, $clean) === 0) {
                    foreach ($cNames as $cn) {
                        $aliases[] = $cn;
                        $cnClean = trim(preg_replace('/^(PT\.?|CV\.?)\s+/i', '', $cn));
                        $aliases[] = $cnClean;
                        $aliases[] = 'PT ' . $cnClean;
                        $aliases[] = 'PT. ' . $cnClean;
                    }
                }
            }
        }

        self::$ptAliasesCache[$cacheKey] = array_values(array_unique(array_filter($aliases)));
        return self::$ptAliasesCache[$cacheKey];
    }

    /**
     * Check if a row matches the selected PT filter(s).
     */
    public static function matchesPtRow($rowPt, $rowSheetName, array $targetPtNames): bool
    {
        if (empty($targetPtNames)) return true;

        $rowPt = trim((string)$rowPt);
        $rowSheetName = trim((string)$rowSheetName);

        // 1. Resolve canonical PT from SpreadsheetConfiguration sheet mapping
        $sheetToPtMap = self::getSheetToPtMap();
        $canonicalFromSheet = isset($sheetToPtMap[strtolower($rowSheetName)]) ? $sheetToPtMap[strtolower($rowSheetName)] : '';
        $canonicalFromPt = isset($sheetToPtMap[strtolower($rowPt)]) ? $sheetToPtMap[strtolower($rowPt)] : '';

        // If sheet or pt matches any target name directly
        foreach ($targetPtNames as $tPt) {
            $tPtTrim = trim((string)$tPt);
            if ($canonicalFromSheet !== '' && strcasecmp($canonicalFromSheet, $tPtTrim) === 0) {
                return true;
            }
            if ($canonicalFromPt !== '' && strcasecmp($canonicalFromPt, $tPtTrim) === 0) {
                return true;
            }
        }

        // If the sheet belongs to another known configured PT that is NOT in targetPtNames, strictly exclude it!
        if ($canonicalFromSheet !== '') {
            $isTarget = false;
            foreach ($targetPtNames as $tPt) {
                if (strcasecmp($canonicalFromSheet, trim((string)$tPt)) === 0) {
                    $isTarget = true;
                    break;
                }
            }
            if (!$isTarget) {
                return false;
            }
        }
        if ($canonicalFromPt !== '') {
            $isTarget = false;
            foreach ($targetPtNames as $tPt) {
                if (strcasecmp($canonicalFromPt, trim((string)$tPt)) === 0) {
                    $isTarget = true;
                    break;
                }
            }
            if (!$isTarget) {
                return false;
            }
        }

        // 2. Exact match against aliases
        $aliases = self::getPtAliases($targetPtNames);
        foreach ($aliases as $alias) {
            if ($rowPt !== '' && strcasecmp($rowPt, $alias) === 0) {
                return true;
            }
            if ($rowSheetName !== '' && strcasecmp($rowSheetName, $alias) === 0) {
                return true;
            }
        }

        // 3. Normalized exact comparison (ignoring PT/CV prefix)
        $rowPtClean = self::normalizePtString($rowPt);
        $rowSheetClean = self::normalizePtString($rowSheetName);

        foreach ($targetPtNames as $tPt) {
            $tClean = self::normalizePtString((string)$tPt);
            if ($tClean === '') continue;

            if ($rowPtClean !== '' && $rowPtClean === $tClean) {
                return true;
            }
            if ($rowSheetClean !== '' && $rowSheetClean === $tClean) {
                return true;
            }
        }

        return false;
    }

    /**
     * Find CompanyTarget records matching the target PT names.
     */
    public static function getCompanyTargetsForPt(array $targetPtNames)
    {
        try {
            if (!\Illuminate\Support\Facades\Schema::hasTable('company_targets')) {
                return collect([]);
            }
            if (empty($targetPtNames)) {
                return \App\Models\CompanyTarget::with('companies')->get();
            }

            $aliases = self::getPtAliases($targetPtNames);

            $linkedTargetIds = [];
            if (\Illuminate\Support\Facades\Schema::hasTable('companies')) {
                $linkedTargetIds = \App\Models\Company::where(function($q) use ($aliases, $targetPtNames) {
                    $q->whereIn('name', $aliases);
                    foreach ($targetPtNames as $tPt) {
                        $clean = trim(preg_replace('/^(PT\.?|CV\.?)\s+/i', '', (string)$tPt));
                        if ($clean !== '') {
                            $q->orWhere('name', $clean)
                              ->orWhere('name', 'PT ' . $clean)
                              ->orWhere('name', 'PT. ' . $clean);
                        }
                    }
                })->whereNotNull('company_target_id')->pluck('company_target_id')->toArray();
            }

            return \App\Models\CompanyTarget::with('companies')->where(function($q) use ($aliases, $targetPtNames, $linkedTargetIds) {
                $q->whereIn('name', $aliases);
                foreach ($targetPtNames as $tPt) {
                    $clean = trim(preg_replace('/^(PT\.?|CV\.?)\s+/i', '', (string)$tPt));
                    if ($clean !== '') {
                        $q->orWhere('name', $clean)
                          ->orWhere('name', 'PT ' . $clean)
                          ->orWhere('name', 'PT. ' . $clean);
                    }
                }
                if (!empty($linkedTargetIds)) {
                    $q->orWhereIn('id', $linkedTargetIds);
                }
            })->get();
        } catch (\Throwable $e) {
            return collect([]);
        }
    }

    /**
     * Apply accurate PT filter on a query for sync_logistik_data.
     */
    public static function applyPtFilter($query, array $targetPtNames)
    {
        $targetPtNames = array_values(array_filter(array_map('trim', $targetPtNames)));
        if (empty($targetPtNames)) {
            return $query;
        }

        $aliases = self::getPtAliases($targetPtNames);

        return $query->where(function($q) use ($aliases, $targetPtNames) {
            $q->where(function($sub) use ($aliases, $targetPtNames) {
                if (!empty($aliases)) {
                    $sub->whereIn('nama_pt', $aliases);
                }
                foreach ($targetPtNames as $tPt) {
                    $clean = trim(preg_replace('/^(PT\.?|CV\.?)\s+/i', '', (string)$tPt));
                    if ($clean !== '') {
                        $sub->orWhere('nama_pt', $clean)
                            ->orWhere('nama_pt', 'PT ' . $clean)
                            ->orWhere('nama_pt', 'PT. ' . $clean)
                            ->orWhere('nama_pt', 'like', 'PT ' . $clean . ' %')
                            ->orWhere('nama_pt', 'like', 'PT. ' . $clean . ' %');
                    }
                }
            })->orWhere(function($sub) use ($aliases) {
                if (!empty($aliases)) {
                    $sub->whereIn('sheet_name', $aliases);
                }
            });
        });
    }

    public function index(Request $request)
    {
        // Auto-fix missing columns for sync_logistik_data to prevent 500 errors
        try {
            if (\Illuminate\Support\Facades\Schema::hasTable('sync_logistik_data')) {
                $neededCols = ['pelanggan', 'nama_pt', 'jenis_pelanggan', 'no_faktur', 'total', 'brand', 'qty', 'satuan'];
                $missingCols = [];
                foreach ($neededCols as $col) {
                    if (!\Illuminate\Support\Facades\Schema::hasColumn('sync_logistik_data', $col)) {
                        $missingCols[] = $col;
                    }
                }
                if (!empty($missingCols)) {
                    \Illuminate\Support\Facades\Schema::table('sync_logistik_data', function ($table) use ($missingCols) {
                        foreach ($missingCols as $c) {
                            $table->string($c)->nullable();
                        }
                    });
                }
            }
        } catch (\Throwable $e) {
            // Ignore if it fails, fallback to normal execution
        }

        $tab = $request->query('tab', 'logistik');
        if (!in_array($tab, ['logistik', 'pesanan', 'piutang', 'hutang'])) {
            $tab = 'logistik';
        }
        $authUser = auth()->user();
        $isMarketingRestricted = $authUser && $authUser->isMarketingScopedUser();
        $search = $request->query('search', '');
        $salesFilter = $isMarketingRestricted
            ? $authUser->getPrimarySalesLabel()
            : $request->query('sales_filter', '');

        $outletFilter = $request->query('outlet_filter', '');
        $monthFilter = $request->query('month_filter', '');
        $ptFilter = $request->query('pt_filter', '');
        $keteranganFilter = $request->query('keterangan_filter', '');

        $outletNamesToSearch = [];
        if ($outletFilter) {
            $outletNamesToSearch[] = $outletFilter;
            $outletMaster = \App\Models\Outlet::where('name', $outletFilter)->first();
            if ($outletMaster) {
                $mappedNames = \App\Models\OutletMapping::where('outlet_id', $outletMaster->id)->pluck('raw_name')->toArray();
                $outletNamesToSearch = array_merge($outletNamesToSearch, $mappedNames);
            }
        }

        $salesNames = $isMarketingRestricted
            ? collect([$salesFilter])
            : SyncLogistikData::select('nama_sales')->distinct()->whereNotNull('nama_sales')->pluck('nama_sales');
        $ptNames = SyncLogistikData::select('nama_pt', 'sheet_name')->distinct()
            ->get()
            ->map(function($row) {
                $pt = trim((string)$row->nama_pt);
                if ($pt === '' || $pt === '-') {
                    $pt = trim((string)$row->sheet_name);
                }
                return $pt;
            })
            ->filter(fn($p) => $p !== '' && $p !== '-' && !in_array(strtolower($p), ['null', '0', '#n/a', '#ref!']))
            ->unique()
            ->values();

        $configuredPtNames = [];
        try {
            if (\Illuminate\Support\Facades\Schema::hasTable('spreadsheet_configurations')) {
                $logistikConfig = \App\Models\SpreadsheetConfiguration::where('type', 'logistik')->first();
                if ($logistikConfig && is_array($logistikConfig->sheets_config)) {
                    foreach ($logistikConfig->sheets_config as $sc) {
                        $name = trim((string)($sc['col_nama_pt'] ?? $sc['sheet_name'] ?? ''));
                        if ($name !== '' && $name !== '-') {
                            $configuredPtNames[] = $name;
                        }
                    }
                }
            }
        } catch (\Throwable $e) {}
        $ptNames = $ptNames->concat($configuredPtNames)->unique()->values();

        $keteranganNames = SyncPesananData::select('keterangan')->distinct()->whereNotNull('keterangan')->where('keterangan', '!=', '')->pluck('keterangan');
        $months = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
        $monthsIndo = [
            1 => 'Januari', 2 => 'Februari', 3 => 'Maret', 4 => 'April',
            5 => 'Mei', 6 => 'Juni', 7 => 'Juli', 8 => 'Agustus',
            9 => 'September', 10 => 'Oktober', 11 => 'November', 12 => 'Desember'
        ];

        $targetPtNamesToSearch = $ptFilter ? array_filter(array_map('trim', explode(',', $ptFilter))) : [];

        $logistikBaseQuery = SyncLogistikData::query();
        if (!empty($targetPtNamesToSearch)) {
            self::applyPtFilter($logistikBaseQuery, $targetPtNamesToSearch);
        } else {
            $logistikBaseQuery->where(function($q) {
                $q->whereNotNull('nama_pt')->where('nama_pt', '!=', '')->where('nama_pt', '!=', '-')
                  ->orWhereNotNull('sheet_name')->where('sheet_name', '!=', '');
            });
        }
        $logistikBaseQuery->where(function($q) {
            $q->where(function($sub) {
                $sub->whereNotNull('pelanggan')->where('pelanggan', '!=', '')->where('pelanggan', '!=', '-')->where('pelanggan', '!=', 'Pelanggan');
            })->orWhere(function($sub) {
                $sub->whereNotNull('nama_produk')->where('nama_produk', '!=', '')->where('nama_produk', '!=', '-')->where('nama_produk', '!=', 'Nama Produk');
            })->orWhere(function($sub) {
                $sub->whereNotNull('total')->where('total', '!=', '')->where('total', '!=', '-')->where('total', '!=', '0')->where('total', '!=', 'Total');
            })->orWhere(function($sub) {
                $sub->whereNotNull('no_faktur')->where('no_faktur', '!=', '')->where('no_faktur', '!=', '-')->where('no_faktur', '!=', 'No Faktur');
            });
        });
        if ($isMarketingRestricted) {
            $authUser->applySalesScope($logistikBaseQuery, 'nama_sales');
        } elseif ($salesFilter) {
            $logistikBaseQuery->where('nama_sales', $salesFilter);
        }
        if ($outletFilter) {
            $logistikBaseQuery->where(function($q) use ($outletNamesToSearch) {
                foreach ($outletNamesToSearch as $name) {
                    $q->orWhere('pelanggan', 'like', $name);
                }
            });
        }
        if ($monthFilter && ($monthIdx = array_search($monthFilter, $months)) !== false) {
            $monthNum = $monthIdx + 1;
            $monthNumStr = str_pad($monthNum, 2, '0', STR_PAD_LEFT);
            $shortMonth = substr($monthFilter, 0, 3);
            $shortMonthEng = date('M', mktime(0, 0, 0, $monthNum, 1));
            
            $logistikBaseQuery->where(function($q) use ($monthFilter, $monthNumStr, $monthNum, $shortMonth, $shortMonthEng) {
                $q->where('sheet_name', 'like', "%{$monthFilter}%")
                  ->orWhere('tanggal', 'like', "%{$monthFilter}%")
                  ->orWhere('tanggal', 'like', "%-{$monthNumStr}-%")
                  ->orWhere('tanggal', 'like', "%/{$monthNumStr}/%")
                  ->orWhere('tanggal', 'like', "%-{$monthNum}-%")
                  ->orWhere('tanggal', 'like', "%/{$monthNum}/%")
                  ->orWhere('tanggal', 'like', "%-{$shortMonth}%")
                  ->orWhere('tanggal', 'like', "% {$shortMonth}%")
                  ->orWhere('tanggal', 'like', "%-{$shortMonthEng}%")
                  ->orWhere('tanggal', 'like', "% {$shortMonthEng}%");
            });
        }
        if ($search) {
            $logistikBaseQuery->where(function($q) use ($search) {
                $q->where('pelanggan', 'like', "%{$search}%")
                  ->orWhere('nama_sales', 'like', "%{$search}%")
                  ->orWhere('nama_produk', 'like', "%{$search}%")
                  ->orWhere('brand', 'like', "%{$search}%")
                  ->orWhere('nama_pt', 'like', "%{$search}%")
                  ->orWhere('sheet_name', 'like', "%{$search}%")
                  ->orWhere('no_faktur', 'like', "%{$search}%")
                  ->orWhere('tanggal', 'like', "%{$search}%");
            });
        }

        // Get dynamic outlet names based on the filtered logistik data
        $outletNames = (clone $logistikBaseQuery)->distinct()->whereNotNull('pelanggan')->where('pelanggan', '!=', '')->pluck('pelanggan')->sort()->values();

        $reportData = [];
        if ($tab === 'logistik') {
            $query = (clone $logistikBaseQuery)->orderByLatestTanggal();
            $reportData = $query->paginate(50)->withQueryString();
            if ($reportData->isEmpty() && (int)$request->query('page', 1) > 1) {
                \Illuminate\Pagination\Paginator::currentPageResolver(fn() => 1);
                $reportData = (clone $logistikBaseQuery)->orderByLatestTanggal()->paginate(50)->withQueryString();
            }
        } elseif ($tab === 'pesanan') {
            $query = SyncPesananData::query();
            if ($keteranganFilter) {
                $query->where('keterangan', $keteranganFilter);
            }
            if ($outletFilter) {
                $query->where(function($q) use ($outletNamesToSearch) {
                    foreach ($outletNamesToSearch as $name) {
                        $q->orWhere('nama_outlet', 'like', $name);
                    }
                });
            }
            if ($monthFilter && ($monthIdx = array_search($monthFilter, $months)) !== false) {
                $monthNum = $monthIdx + 1;
                $monthNumStr = str_pad($monthNum, 2, '0', STR_PAD_LEFT);
                $shortMonth = substr($monthFilter, 0, 3);
                $shortMonthEng = date('M', mktime(0, 0, 0, $monthNum, 1));
                
                $query->where(function($q) use ($monthFilter, $monthNumStr, $monthNum, $shortMonth, $shortMonthEng) {
                    $q->where('sheet_name', 'like', "%{$monthFilter}%")
                      ->orWhere('tanggal', 'like', "%{$monthFilter}%")
                      ->orWhere('tanggal', 'like', "%-{$monthNumStr}-%")
                      ->orWhere('tanggal', 'like', "%/{$monthNumStr}/%")
                      ->orWhere('tanggal', 'like', "%-{$monthNum}-%")
                      ->orWhere('tanggal', 'like', "%/{$monthNum}/%")
                      ->orWhere('tanggal', 'like', "%-{$shortMonth}%")
                      ->orWhere('tanggal', 'like', "% {$shortMonth}%")
                      ->orWhere('tanggal', 'like', "%-{$shortMonthEng}%")
                      ->orWhere('tanggal', 'like', "% {$shortMonthEng}%");
                });
            }
            if ($search) {
                $query->where(function($q) use ($search) {
                    $q->where('nama_outlet', 'like', "%{$search}%")
                      ->orWhere('nama_produk', 'like', "%{$search}%");
                });
            }
            $reportData = $query->orderByLatestTanggal()->paginate(50)->withQueryString();
            if ($reportData->isEmpty() && (int)$request->query('page', 1) > 1) {
                \Illuminate\Pagination\Paginator::currentPageResolver(fn() => 1);
                $reportData = (clone $query)->orderByLatestTanggal()->paginate(50)->withQueryString();
            }
        } elseif ($tab === 'piutang') {
            $query = SyncPiutangData::query();
            if ($outletFilter) {
                $query->where(function($q) use ($outletNamesToSearch) {
                    foreach ($outletNamesToSearch as $name) {
                        $q->orWhere('nama_outlet', 'like', $name);
                    }
                });
            }
            if ($monthFilter && ($monthIdx = array_search($monthFilter, $months)) !== false) {
                $monthNum = $monthIdx + 1;
                $query->whereMonth('created_at', $monthNum);
            }
            if ($search) {
                $query->where('nama_outlet', 'like', "%{$search}%");
            }
            $reportData = $query->orderBy('id', 'desc')->paginate(50)->withQueryString();
            if ($reportData->isEmpty() && (int)$request->query('page', 1) > 1) {
                \Illuminate\Pagination\Paginator::currentPageResolver(fn() => 1);
                $reportData = (clone $query)->paginate(50)->withQueryString();
            }
        } elseif ($tab === 'hutang') {
            $query = SyncHutangData::query();
            if ($search) {
                $query->where('nama_penyedia', 'like', "%{$search}%");
            }
            $reportData = $query->orderBy('id', 'desc')->paginate(50)->withQueryString();
            if ($reportData->isEmpty() && (int)$request->query('page', 1) > 1) {
                \Illuminate\Pagination\Paginator::currentPageResolver(fn() => 1);
                $reportData = (clone $query)->paginate(50)->withQueryString();
            }
        }

        if (empty($reportData)) {
            $reportData = new \Illuminate\Pagination\LengthAwarePaginator([], 0, 50, 1, [
                'path' => \Illuminate\Pagination\Paginator::resolveCurrentPath(),
                'query' => $request->query()
            ]);
        }

        // Calculate Summaries directly per active tab so charts and summaries immediately follow filters and search
        $summary = null;
        if ($tab === 'logistik') {
            $summaryQuery = clone $logistikBaseQuery;
            $selectCols = ['total', 'pelanggan', 'nama_produk', 'nama_sales', 'nama_pt', 'sheet_name', 'no_faktur', 'tanggal'];
            try {
                if (\Illuminate\Support\Facades\Schema::hasColumn('sync_logistik_data', 'brand')) $selectCols[] = 'brand';
                if (\Illuminate\Support\Facades\Schema::hasColumn('sync_logistik_data', 'qty')) $selectCols[] = 'qty';
                if (\Illuminate\Support\Facades\Schema::hasColumn('sync_logistik_data', 'satuan')) $selectCols[] = 'satuan';
            } catch (\Throwable $e) {}
            $logistikAll = $summaryQuery->select($selectCols)->get();
            $totalPenjualan = 0; $outletCounts = []; $produkCounts = []; $salesBreakdown = []; $pesananSales = []; $ptBreakdown = []; $monthBreakdown = []; $brandBreakdown = [];
            $outletDetailsMap = [];
            $produkDetailsMap = [];
            $sheetToPtMap = self::getSheetToPtMap();
            foreach ($logistikAll as $row) {
                if (!empty($targetPtNamesToSearch) && !self::matchesPtRow($row->nama_pt, $row->sheet_name, $targetPtNamesToSearch)) {
                    continue;
                }

                $rowPt = trim((string)($row->nama_pt ?: $row->sheet_name));
                if (isset($sheetToPtMap[strtolower($rowPt)])) {
                    $rowPt = $sheetToPtMap[strtolower($rowPt)];
                }
                if ($rowPt === '' || $rowPt === '-') {
                    $rowPt = 'Lainnya';
                }

                $val = self::parseCurrency($row->total);
                $totalPenjualan += $val;

                // Month breakdown (calculated for ALL rows regardless of whether outlet is present)
                $mName = null;
                if ($row->tanggal) {
                    $mName = 'Lainnya';
                    $tgl = strtolower($row->tanggal);
                    $found = false;
                    
                    $indoMonthsList = [
                        1 => ['januari', 'jan'], 2 => ['februari', 'feb'], 3 => ['maret', 'mar'],
                        4 => ['april', 'apr'], 5 => ['mei', 'may'], 6 => ['juni', 'jun'],
                        7 => ['juli', 'jul'], 8 => ['agustus', 'agt', 'agu', 'aug'], 9 => ['september', 'sep'],
                        10 => ['oktober', 'okt', 'oct'], 11 => ['november', 'nov'], 12 => ['desember', 'des', 'dec']
                    ];
                    
                    foreach ($indoMonthsList as $num => $names) {
                        foreach ($names as $name) {
                            if (strpos($tgl, $name) !== false && !preg_match('/\d{4}-\d{2}-\d{2}/', $tgl) && !preg_match('/\d{1,2}\/\d{1,2}\/\d{4}/', $tgl)) {
                                $mName = $monthsIndo[$num];
                                $found = true;
                                break 2;
                            }
                        }
                    }
                    
                    if (!$found) {
                        $time = strtotime(str_replace('/', '-', $row->tanggal));
                        if ($time) {
                            $m = date('n', $time);
                            $mName = $monthsIndo[$m] ?? 'Lainnya';
                        } elseif (preg_match('/^(\d{4})-(\d{2})-(\d{2})/', $row->tanggal, $matches) || preg_match('/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})/', $row->tanggal, $matches)) {
                            $m = (int)$matches[2];
                            if (isset($monthsIndo[$m])) $mName = $monthsIndo[$m];
                        }
                    }
                    $monthBreakdown[$mName] = ($monthBreakdown[$mName] ?? 0) + $val;
                }

                $pel = trim((string)$row->pelanggan);
                if ($pel !== '' && !in_array(strtolower($pel), ['-', '0', '#n/a', '#ref!', 'null', 'none', 'lainnya', 'pelanggan', 'nama pelanggan', 'outlet', 'nama outlet', 'customer'])) {
                    $outletCounts[$pel] = ($outletCounts[$pel] ?? 0) + 1;
                    
                    if (!isset($outletDetailsMap[$pel])) {
                        $outletDetailsMap[$pel] = ['total' => 0, 'count' => 0, 'pt' => [], 'bulan' => []];
                    }
                    $outletDetailsMap[$pel]['total'] += $val;
                    $outletDetailsMap[$pel]['count'] += 1;
                    
                    if ($rowPt) {
                        $outletDetailsMap[$pel]['pt'][$rowPt] = ($outletDetailsMap[$pel]['pt'][$rowPt] ?? 0) + $val;
                    }
                    if ($mName) {
                        $outletDetailsMap[$pel]['bulan'][$mName] = ($outletDetailsMap[$pel]['bulan'][$mName] ?? 0) + $val;
                    }
                }

                if ($row->brand) {
                    $nBrand = trim($row->brand);
                    if ($nBrand) $brandBreakdown[$nBrand] = ($brandBreakdown[$nBrand] ?? 0) + $val;
                }

                $prod = trim((string)$row->nama_produk);
                if ($prod === '' || in_array(strtolower($prod), ['-', '0', '#n/a', '#ref!', 'null', 'none', 'lainnya', 'nama produk', 'nama_produk', 'produk', 'item', 'nama barang', 'total'])) {
                    if ($row->no_faktur) {
                        $prod = 'Faktur ' . trim($row->no_faktur);
                    } else {
                        $prod = '';
                    }
                }

                if ($prod !== '') {
                    $produkCounts[$prod] = ($produkCounts[$prod] ?? 0) + 1;
                    $qtyVal = (float) str_replace(['.', ','], ['', '.'], preg_replace('/[^0-9,\.-]/', '', (string)$row->qty));
                    if (!isset($produkDetailsMap[$prod])) {
                        $produkDetailsMap[$prod] = [
                            'total' => 0,
                            'count' => 0,
                            'qty' => 0,
                            'satuan' => trim((string)$row->satuan) ?: 'Pcs',
                            'pt' => [],
                            'bulan' => []
                        ];
                    }
                    $produkDetailsMap[$prod]['total'] += $val;
                    $produkDetailsMap[$prod]['count'] += 1;
                    $produkDetailsMap[$prod]['qty'] += $qtyVal;
                    if ($rowPt) {
                        $produkDetailsMap[$prod]['pt'][$rowPt] = ($produkDetailsMap[$prod]['pt'][$rowPt] ?? 0) + $val;
                    }
                    if ($mName) {
                        $produkDetailsMap[$prod]['bulan'][$mName] = ($produkDetailsMap[$prod]['bulan'][$mName] ?? 0) + $val;
                    }
                }

                $namaSales = strtoupper(trim((string)$row->nama_sales));
                if (!$namaSales) {
                    if (stripos($rowPt, 'MSI') !== false || stripos($rowPt, 'MULTI SENTOSA') !== false) {
                        $namaSales = 'KANTOR MSI';
                    } elseif (stripos($rowPt, 'SANZAYA') !== false) {
                        $namaSales = 'KANTOR SANZAYA';
                    } else {
                        $namaSales = 'KANTOR ' . strtoupper($rowPt ?: 'PUSAT');
                    }
                }
                $salesBreakdown[$namaSales] = ($salesBreakdown[$namaSales] ?? 0) + $val;
                $pesananSales[$namaSales] = ($pesananSales[$namaSales] ?? 0) + 1;

                if ($rowPt !== '') {
                    $ptBreakdown[$rowPt] = ($ptBreakdown[$rowPt] ?? 0) + $val;
                }
            }
            arsort($outletCounts); arsort($produkCounts); arsort($salesBreakdown); arsort($pesananSales); arsort($ptBreakdown);
            
            // Sort outletDetailsMap by total sales descending
            uasort($outletDetailsMap, function($a, $b) {
                return $b['total'] <=> $a['total'];
            });

            // Sort produkDetailsMap by total sales descending (or count if equal)
            uasort($produkDetailsMap, function($a, $b) {
                if ($b['total'] != $a['total']) {
                    return $b['total'] <=> $a['total'];
                }
                return $b['count'] <=> $a['count'];
            });
            
            // Format top 15 outlets
            $top15Outlets = array_slice($outletDetailsMap, 0, 15, true);
            $outletDetailFormatted = [];
            $totalOutletNominal = 0;
            foreach ($outletDetailsMap as $od) {
                $totalOutletNominal += $od['total'];
            }
            $monthOrder = ['Januari' => 1, 'Februari' => 2, 'Maret' => 3, 'April' => 4, 'Mei' => 5, 'Juni' => 6, 'Juli' => 7, 'Agustus' => 8, 'September' => 9, 'Oktober' => 10, 'November' => 11, 'Desember' => 12, 'Lainnya' => 13];
            
            foreach ($top15Outlets as $outlet => $outletDetail) {
                $ptFormatted = [];
                arsort($outletDetail['pt']);
                foreach ($outletDetail['pt'] as $pt => $v) $ptFormatted[$pt] = 'Rp ' . number_format($v, 0, ',', '.');
                
                $bulanFormatted = [];
                uksort($outletDetail['bulan'], function($a, $b) use ($monthOrder) {
                    $orderA = $monthOrder[$a] ?? 99;
                    $orderB = $monthOrder[$b] ?? 99;
                    return $orderA <=> $orderB;
                });
                foreach ($outletDetail['bulan'] as $b => $v) $bulanFormatted[$b] = 'Rp ' . number_format($v, 0, ',', '.');
                
                $outletDetailFormatted[$outlet] = [
                    'total_formatted' => 'Rp ' . number_format($outletDetail['total'], 0, ',', '.'),
                    'count' => $outletDetail['count'] ?? 1,
                    'pt' => $ptFormatted,
                    'bulan' => $bulanFormatted
                ];
            }

            // Format top 15 products
            $top15Produk = array_slice($produkDetailsMap, 0, 15, true);
            $produkDetailFormatted = [];
            $totalProdukNominal = 0;
            foreach ($produkDetailsMap as $pd) {
                $totalProdukNominal += $pd['total'];
            }
            foreach ($top15Produk as $prodName => $pd) {
                $ptFormatted = [];
                arsort($pd['pt']);
                foreach ($pd['pt'] as $pt => $v) $ptFormatted[$pt] = 'Rp ' . number_format($v, 0, ',', '.');
                
                $bulanFormatted = [];
                uksort($pd['bulan'], function($a, $b) use ($monthOrder) {
                    return ($monthOrder[$a] ?? 99) <=> ($monthOrder[$b] ?? 99);
                });
                foreach ($pd['bulan'] as $b => $v) $bulanFormatted[$b] = 'Rp ' . number_format($v, 0, ',', '.');

                $produkDetailFormatted[$prodName] = [
                    'total_formatted' => 'Rp ' . number_format($pd['total'], 0, ',', '.'),
                    'total_num' => $pd['total'],
                    'count' => $pd['count'],
                    'qty' => $pd['qty'],
                    'satuan' => $pd['satuan'],
                    'pt' => $ptFormatted,
                    'bulan' => $bulanFormatted
                ];
            }
            
            $salesBreakdownFormatted = [];
            foreach($salesBreakdown as $s => $v) $salesBreakdownFormatted[$s] = 'Rp ' . number_format($v, 0, ',', '.');
            
            $ptBreakdownFormatted = [];
            foreach($ptBreakdown as $p => $v) $ptBreakdownFormatted[$p] = 'Rp ' . number_format($v, 0, ',', '.');

            $brandBreakdownFormatted = [];
            arsort($brandBreakdown);
            foreach($brandBreakdown as $b => $v) $brandBreakdownFormatted[$b] = 'Rp ' . number_format($v, 0, ',', '.');

            $monthBreakdownFormatted = [];
            uksort($monthBreakdown, function($a, $b) use ($monthOrder) {
                return ($monthOrder[$a] ?? 99) <=> ($monthOrder[$b] ?? 99);
            });
            foreach($monthBreakdown as $m => $v) $monthBreakdownFormatted[$m] = 'Rp ' . number_format($v, 0, ',', '.');

            // Hitung penjualan spesifik bulan ini jika tidak ada filter bulan
            $refSalesBreakdown = [];
            $refPtBreakdown = [];
            $refTotalPenjualan = 0;
            
            if (empty($monthFilter)) {
                $currentMonthNumStr = date('m');
                $currentMonthNum = (int)date('n');
                $shortMonthEng = date('M');
                $monthIndo = $monthsIndo[$currentMonthNum] ?? 'Januari';
                $shortMonthIndo = substr($monthIndo, 0, 3);
                
                foreach ($logistikAll as $row) {
                    if (!empty($targetPtNamesToSearch) && !self::matchesPtRow($row->nama_pt, $row->sheet_name, $targetPtNamesToSearch)) {
                        continue;
                    }

                    $tanggal = $row->tanggal ?? '';
                    if (
                        stripos($tanggal, $monthIndo) !== false ||
                        strpos($tanggal, "-{$currentMonthNumStr}-") !== false ||
                        strpos($tanggal, "/{$currentMonthNumStr}/") !== false ||
                        strpos($tanggal, "-{$currentMonthNum}-") !== false ||
                        strpos($tanggal, "/{$currentMonthNum}/") !== false ||
                        strpos($tanggal, "-{$shortMonthIndo}") !== false ||
                        strpos($tanggal, " {$shortMonthIndo}") !== false ||
                        strpos($tanggal, "-{$shortMonthEng}") !== false ||
                        strpos($tanggal, " {$shortMonthEng}") !== false
                    ) {
                        $rowPt = trim((string)($row->nama_pt ?: $row->sheet_name));
                        if (isset($sheetToPtMap[strtolower($rowPt)])) {
                            $rowPt = $sheetToPtMap[strtolower($rowPt)];
                        }
                        if ($rowPt === '' || $rowPt === '-') {
                            $rowPt = 'Lainnya';
                        }

                        $val = self::parseCurrency($row->total);
                        $refTotalPenjualan += $val;
                        $namaSales = strtoupper(trim((string)$row->nama_sales));
                        if (!$namaSales) {
                            if (stripos($rowPt, 'MSI') !== false || stripos($rowPt, 'MULTI SENTOSA') !== false) {
                                $namaSales = 'KANTOR MSI';
                            } elseif (stripos($rowPt, 'SANZAYA') !== false) {
                                $namaSales = 'KANTOR SANZAYA';
                            } else {
                                $namaSales = 'KANTOR ' . strtoupper($rowPt ?: 'PUSAT');
                            }
                        }
                        $refSalesBreakdown[$namaSales] = ($refSalesBreakdown[$namaSales] ?? 0) + $val;
                        
                        if ($rowPt !== '') {
                            $refPtBreakdown[$rowPt] = ($refPtBreakdown[$rowPt] ?? 0) + $val;
                        }
                    }
                }
            } else {
                $refSalesBreakdown = $salesBreakdown;
                $refPtBreakdown = $ptBreakdown;
                $refTotalPenjualan = $totalPenjualan;
            }

            arsort($refPtBreakdown);
            $refPtBreakdownFormatted = [];
            foreach ($refPtBreakdown as $p => $v) {
                $refPtBreakdownFormatted[$p] = 'Rp ' . number_format($v, 0, ',', '.');
            }

            arsort($refSalesBreakdown);
            $refSalesBreakdownFormatted = [];
            foreach ($refSalesBreakdown as $s => $v) {
                $refSalesBreakdownFormatted[$s] = 'Rp ' . number_format($v, 0, ',', '.');
            }

            $targetBulanan = 0;
            $targetDetail = [];
            $capaianDetail = [];
            
            // Format function
            $formatCapaian = function($sales, $target) {
                if ($target <= 0) return ['sales' => $sales, 'percent' => '0%'];
                $capPercent = ($sales / $target) * 100;
                return ['sales' => $sales, 'percent' => number_format($capPercent, 1, ',', '.') . '%'];
            };

            $companyTargets = self::getCompanyTargetsForPt($targetPtNamesToSearch);
            if ($isMarketingRestricted) {
                if ((float) ($authUser->monthly_target ?? 0) > 0) {
                    $targetBulanan = (float) $authUser->monthly_target;
                    $targetDetail[$authUser->name] = 'Rp ' . number_format($targetBulanan, 0, ',', '.');
                    $capaianDetail[$authUser->name] = $formatCapaian($refTotalPenjualan, $targetBulanan);
                }
            } elseif ($companyTargets->count() > 0 && !$salesFilter) {
                $targetBulanan = 0;
                $totalTargetedPenjualan = 0;
                foreach ($companyTargets as $ct) {
                    $ctMonthlyTarget = ($ct->monthly_target > 0)
                        ? (float)$ct->monthly_target
                        : (($ct->annual_target > 0) ? round((float)$ct->annual_target / 12) : 0);

                    $targetBulanan += $ctMonthlyTarget;

                    $ptPenjualan = 0;
                    foreach ($refPtBreakdown as $nPt => $val) {
                        if (self::matchesPtRow($nPt, '', [$ct->name])) {
                            $ptPenjualan += $val;
                        }
                    }
                    if ($ptPenjualan == 0 && isset($refPtBreakdown[$ct->name])) {
                        $ptPenjualan = $refPtBreakdown[$ct->name];
                    }
                    $totalTargetedPenjualan += $ptPenjualan;

                    $targetDetail[$ct->name] = $ctMonthlyTarget > 0 ? 'Rp ' . number_format($ctMonthlyTarget, 0, ',', '.') : 'Tanpa Target';
                    $capaianDetail[$ct->name] = $formatCapaian($ptPenjualan, $ctMonthlyTarget);
                }
                if (empty($targetPtNamesToSearch)) {
                    $refTotalPenjualan = max($refTotalPenjualan, $totalTargetedPenjualan);
                }
            } elseif ($salesFilter) {
                $userWithTarget = \App\Models\User::where('spreadsheet_sales_name', $salesFilter)->first();
                if ($userWithTarget && $userWithTarget->monthly_target > 0) {
                    $targetBulanan = (float)$userWithTarget->monthly_target;
                    $targetDetail[$userWithTarget->name] = 'Rp ' . number_format($targetBulanan, 0, ',', '.');
                    
                    $salesKey = $userWithTarget->spreadsheet_sales_name ?: $userWithTarget->name;
                    $userPenjualan = 0;
                    foreach ($refSalesBreakdown as $key => $val) {
                        if (strcasecmp(trim($key), trim($salesKey)) == 0) {
                            $userPenjualan = $val;
                            break;
                        }
                    }
                    $capaianDetail[$userWithTarget->name] = $formatCapaian($userPenjualan, $targetBulanan);
                }
            } else {
                $usersWithTarget = \App\Models\User::whereNotNull('monthly_target')->where('monthly_target', '>', 0)->orderByDesc('monthly_target')->get();
                $targetBulanan = $usersWithTarget->sum('monthly_target');
                foreach ($usersWithTarget as $u) {
                    $targetDetail[$u->name] = 'Rp ' . number_format($u->monthly_target, 0, ',', '.');
                    
                    $salesKey = $u->spreadsheet_sales_name ?: $u->name;
                    $userPenjualan = 0;
                    foreach ($refSalesBreakdown as $key => $val) {
                        if (strcasecmp(trim($key), trim($salesKey)) == 0) {
                            $userPenjualan = $val;
                            break;
                        }
                    }
                    $capaianDetail[$u->name] = $formatCapaian($userPenjualan, $u->monthly_target);
                }
            }

            foreach ($targetDetail as $key => $val) {
                if (isset($capaianDetail[$key])) {
                    $salesVal = $capaianDetail[$key]['sales'] ?? 0;
                    $percentStr = $capaianDetail[$key]['percent'] ?? '0%';
                    if ($val === 'Tanpa Target' || $percentStr === 'Tanpa Target' || $percentStr === '-') {
                        $targetDetail[$key] = 'Rp ' . number_format($salesVal, 0, ',', '.') . ' (Tanpa Target)';
                    } else {
                        $targetDetail[$key] = 'Rp ' . number_format($salesVal, 0, ',', '.') . ' (' . $percentStr . ')';
                    }
                }
            }

            $targetTahunan = null;
            $capaianTahunan = null;
            $targetTahunanDetail = [];
            $capaianTahunanDetail = [];
            
            // Hitung total tahunan (Year-To-Date) secara terpisah tanpa filter bulan
            $annualQuery = SyncLogistikData::query();
            if (!empty($targetPtNamesToSearch)) {
                self::applyPtFilter($annualQuery, $targetPtNamesToSearch);
            } else {
                $annualQuery->where(function($q) {
                    $q->where(function($sub) {
                        $sub->whereNotNull('nama_pt')->where('nama_pt', '!=', '')->where('nama_pt', '!=', '-');
                    })->orWhere(function($sub) {
                        $sub->whereNotNull('sheet_name')->where('sheet_name', '!=', '')->where('sheet_name', '!=', '-');
                    });
                });
            }
            $annualQuery->where(function($q) {
                $q->where(function($sub) {
                    $sub->whereNotNull('pelanggan')->where('pelanggan', '!=', '')->where('pelanggan', '!=', '-')->where('pelanggan', '!=', 'Pelanggan');
                })->orWhere(function($sub) {
                    $sub->whereNotNull('nama_produk')->where('nama_produk', '!=', '')->where('nama_produk', '!=', '-')->where('nama_produk', '!=', 'Nama Produk');
                })->orWhere(function($sub) {
                    $sub->whereNotNull('total')->where('total', '!=', '')->where('total', '!=', '0')->where('total', '!=', 'Total');
                })->orWhere(function($sub) {
                    $sub->whereNotNull('no_faktur')->where('no_faktur', '!=', '')->where('no_faktur', '!=', 'No Faktur');
                });
            });
            if ($isMarketingRestricted) {
                $authUser->applySalesScope($annualQuery, 'nama_sales');
            } elseif ($salesFilter) {
                $annualQuery->where('nama_sales', $salesFilter);
            }
            if ($search) {
                $annualQuery->where(function($q) use ($search) {
                    $q->where('pelanggan', 'like', "%{$search}%")
                      ->orWhere('nama_sales', 'like', "%{$search}%")
                      ->orWhere('nama_produk', 'like', "%{$search}%")
                      ->orWhere('brand', 'like', "%{$search}%")
                      ->orWhere('nama_pt', 'like', "%{$search}%")
                      ->orWhere('sheet_name', 'like', "%{$search}%")
                      ->orWhere('no_faktur', 'like', "%{$search}%")
                      ->orWhere('tanggal', 'like', "%{$search}%");
                });
            }
            if ($outletFilter) {
                $annualQuery->where(function($q) use ($outletNamesToSearch) {
                    foreach ($outletNamesToSearch as $name) {
                        $q->orWhere('pelanggan', 'like', $name);
                    }
                });
            }
            
            $logistikAnnual = $annualQuery->select('total', 'nama_pt', 'sheet_name', 'nama_sales')->get();
            $totalPenjualanAnnual = 0;
            $ptBreakdownAnnual = [];
            $salesBreakdownAnnual = [];
            
            foreach ($logistikAnnual as $row) {
                if (!empty($targetPtNamesToSearch) && !self::matchesPtRow($row->nama_pt, $row->sheet_name, $targetPtNamesToSearch)) {
                    continue;
                }

                $rowPt = trim((string)($row->nama_pt ?: $row->sheet_name));
                if (isset($sheetToPtMap[strtolower($rowPt)])) {
                    $rowPt = $sheetToPtMap[strtolower($rowPt)];
                }
                if ($rowPt === '' || $rowPt === '-') {
                    $rowPt = 'Lainnya';
                }

                $val = self::parseCurrency($row->total);
                $totalPenjualanAnnual += $val;
                if (!in_array(strtolower($rowPt), ['null', '0', '#n/a', '#ref!', 'none', 'lainnya'])) {
                    $ptBreakdownAnnual[$rowPt] = ($ptBreakdownAnnual[$rowPt] ?? 0) + $val;
                }

                $nSales = strtoupper(trim((string)$row->nama_sales));
                if (!$nSales) {
                    if (stripos($rowPt, 'MSI') !== false || stripos($rowPt, 'MULTI SENTOSA') !== false) {
                        $nSales = 'KANTOR MSI';
                    } elseif (stripos($rowPt, 'SANZAYA') !== false) {
                        $nSales = 'KANTOR SANZAYA';
                    } else {
                        $nSales = 'KANTOR ' . strtoupper($rowPt ?: 'PUSAT');
                    }
                }
                $salesBreakdownAnnual[$nSales] = ($salesBreakdownAnnual[$nSales] ?? 0) + $val;
            }
            
            arsort($ptBreakdownAnnual);
            $ptBreakdownAnnualFormatted = [];
            foreach ($ptBreakdownAnnual as $p => $v) {
                $ptBreakdownAnnualFormatted[$p] = 'Rp ' . number_format($v, 0, ',', '.');
            }

            arsort($salesBreakdownAnnual);
            $salesBreakdownAnnualFormatted = [];
            foreach ($salesBreakdownAnnual as $s => $v) {
                $salesBreakdownAnnualFormatted[$s] = 'Rp ' . number_format($v, 0, ',', '.');
            }
            
            $companyTargetsAnn = self::getCompanyTargetsForPt($targetPtNamesToSearch);
            $targetTahunanVal = $companyTargetsAnn->sum('annual_target');
            if ($isMarketingRestricted) {
                $userAnnualTarget = (float) ($authUser->monthly_target ?? 0) * 12;
                if ($userAnnualTarget > 0) {
                    $targetTahunan = 'Rp ' . number_format($userAnnualTarget, 0, ',', '.');
                    $capPct = ($totalPenjualanAnnual / $userAnnualTarget) * 100;
                    $targetTahunanDetail[$authUser->name] = 'Rp ' . number_format($totalPenjualanAnnual, 0, ',', '.') . ' (' . number_format($capPct, 1, ',', '.') . '%)';
                    $capaianTahunanDetail[$authUser->name] = number_format($capPct, 1, ',', '.') . '%';
                    $capaianTahunan = number_format($capPct, 1, ',', '.') . '%';
                } else {
                    $targetTahunan = 'Tanpa Target';
                    $capaianTahunan = '-';
                    $targetTahunanDetail[$authUser->name] = 'Rp ' . number_format($totalPenjualanAnnual, 0, ',', '.') . ' (Tanpa Target)';
                    $capaianTahunanDetail[$authUser->name] = '-';
                }
            } elseif ($targetTahunanVal > 0) {
                $targetTahunan = 'Rp ' . number_format($targetTahunanVal, 0, ',', '.');
                $totalTargetedPenjualanAnn = 0;
                foreach ($companyTargetsAnn as $ct) {
                    $ptPenjualanAnn = 0;
                    foreach ($ptBreakdownAnnual as $nPt => $val) {
                        if (self::matchesPtRow($nPt, '', [$ct->name])) {
                            $ptPenjualanAnn += $val;
                        }
                    }
                    if ($ptPenjualanAnn == 0 && isset($ptBreakdownAnnual[$ct->name])) {
                        $ptPenjualanAnn = $ptBreakdownAnnual[$ct->name];
                    }
                    $totalTargetedPenjualanAnn += $ptPenjualanAnn;
                    $capPercent = ($ct->annual_target > 0) ? ($ptPenjualanAnn / $ct->annual_target) * 100 : 0;
                    $targetTahunanDetail[$ct->name] = 'Rp ' . number_format($ptPenjualanAnn, 0, ',', '.') . ' (' . number_format($capPercent, 1, ',', '.') . '%)';
                    $capaianTahunanDetail[$ct->name] = number_format($capPercent, 1, ',', '.') . '%';
                }
                $effectiveAnnualSales = !empty($targetPtNamesToSearch) ? $totalPenjualanAnnual : max($totalPenjualanAnnual, $totalTargetedPenjualanAnn);
                $capPercentTahunan = ($targetTahunanVal > 0) ? ($effectiveAnnualSales / $targetTahunanVal) * 100 : 0;
                $capaianTahunan = number_format($capPercentTahunan, 1, ',', '.') . '%';
            } else {
                $targetTahunan = 'Tanpa Target';
                $capaianTahunan = '-';
                $targetTahunanDetail[$ptFilter ?: 'Semua PT'] = 'Rp ' . number_format($totalPenjualanAnnual, 0, ',', '.') . ' (Tanpa Target)';
                $capaianTahunanDetail[$ptFilter ?: 'Semua PT'] = '-';
            }

            $capaianTarget = null;
            if ($targetBulanan > 0) {
                $capPercent = ($refTotalPenjualan / $targetBulanan) * 100;
                $capaianTarget = number_format($capPercent, 1, ',', '.') . '%';
            }

            $topOutletName = '-';
            if (!empty($outletDetailsMap)) {
                $topOutletName = array_key_first($outletDetailsMap);
            } else {
                foreach ($outletCounts as $k => $cnt) {
                    $kTrim = trim((string)$k);
                    if ($kTrim !== '' && $kTrim !== '-' && !in_array(strtolower($kTrim), ['null', '0', '#n/a', '#ref!', 'none', 'lainnya', 'pelanggan', 'nama pelanggan', 'outlet', 'nama outlet', 'customer'])) {
                        $topOutletName = $kTrim;
                        break;
                    }
                }
            }

            $topProdukName = '-';
            if (!empty($produkDetailsMap)) {
                $topProdukName = array_key_first($produkDetailsMap);
            } else {
                foreach ($produkCounts as $k => $cnt) {
                    $kTrim = trim((string)$k);
                    if ($kTrim !== '' && $kTrim !== '-' && !in_array(strtolower($kTrim), ['null', '0', '#n/a', '#ref!', 'none', 'lainnya', 'nama produk', 'nama_produk', 'produk', 'item', 'nama barang', 'total'])) {
                        $topProdukName = $kTrim;
                        break;
                    }
                }
            }

            $displayAnnualTotal = $totalPenjualanAnnual;

            $summary = [
                'total_penjualan' => 'Rp ' . number_format($displayAnnualTotal, 0, ',', '.'),
                'total_penjualan_bulan_ini' => 'Rp ' . number_format($refTotalPenjualan, 0, ',', '.'),
                'target_bulanan' => $targetBulanan > 0 ? 'Rp ' . number_format($targetBulanan, 0, ',', '.') : null,
                'capaian_target' => $capaianTarget,
                'target_tahunan' => $targetTahunan,
                'capaian_tahunan' => $capaianTahunan,
                'target_tahunan_detail' => $targetTahunanDetail,
                'capaian_tahunan_detail' => $capaianTahunanDetail,
                'target_detail' => $targetDetail,
                'capaian_detail' => $capaianDetail,
                'top_outlet' => $topOutletName,
                'top_produk' => $topProdukName,
                'total_pesanan' => $logistikAll->count(),
                'total_outlet' => 'Rp ' . number_format($totalOutletNominal, 0, ',', '.'),
                'total_produk' => 'Rp ' . number_format($totalProdukNominal, 0, ',', '.'),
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
                'pesanan_sales' => $pesananSales
            ];
        }

        $summaryPesanan = null;
        if ($tab === 'pesanan') {
            $summaryPesananQuery = SyncPesananData::query();
            if ($keteranganFilter) $summaryPesananQuery->where('keterangan', $keteranganFilter);
            if ($outletFilter) {
                $summaryPesananQuery->where(function($q) use ($outletNamesToSearch) {
                    foreach ($outletNamesToSearch as $name) {
                        $q->orWhere('nama_outlet', 'like', $name);
                    }
                });
            }
            if ($monthFilter) {
                $months = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
                $monthIdx = array_search($monthFilter, $months);
                if ($monthIdx !== false) {
                    $monthNum = $monthIdx + 1;
                    $monthNumStr = str_pad($monthNum, 2, '0', STR_PAD_LEFT);
                    $shortMonth = substr($monthFilter, 0, 3);
                    $shortMonthEng = date('M', mktime(0, 0, 0, $monthNum, 1));
                    
                    $summaryPesananQuery->where(function($q) use ($monthFilter, $monthNum, $monthNumStr, $shortMonth, $shortMonthEng) {
                        $q->where('sheet_name', 'like', "%{$monthFilter}%")
                          ->orWhere('tanggal', 'like', "%{$monthFilter}%")
                          ->orWhere('tanggal', 'like', "%-{$monthNumStr}-%")
                          ->orWhere('tanggal', 'like', "%/{$monthNumStr}/%")
                          ->orWhere('tanggal', 'like', "%-{$monthNum}-%")
                          ->orWhere('tanggal', 'like', "%/{$monthNum}/%")
                          ->orWhere('tanggal', 'like', "%-{$shortMonth}%")
                          ->orWhere('tanggal', 'like', "% {$shortMonth}%")
                          ->orWhere('tanggal', 'like', "%-{$shortMonthEng}%")
                          ->orWhere('tanggal', 'like', "% {$shortMonthEng}%");
                    });
                }
            }
            if ($search) {
                $summaryPesananQuery->where(function($q) use ($search) {
                    $q->where('nama_outlet', 'like', "%{$search}%")
                      ->orWhere('nama_produk', 'like', "%{$search}%")
                      ->orWhere('nomor_klikkan', 'like', "%{$search}%");
                });
            }
            
            $pesananAll = $summaryPesananQuery->select('total_faktur', 'terkirim', 'belum_terkirim', 'nama_outlet', 'nama_produk')->get();
            $totalFaktur = 0; $totalTerkirim = 0; $totalBelumTerkirim = 0;
            $fakturOutlet = []; $terkirimOutlet = []; $belumTerkirimOutlet = []; $pesananOutlet = [];
            foreach ($pesananAll as $row) {
                $f = self::parseCurrency($row->total_faktur);
                $totalFaktur += $f;
                $t = self::parseCurrency($row->terkirim);
                $totalTerkirim += $t;
                $bt = self::parseCurrency($row->belum_terkirim);
                $totalBelumTerkirim += $bt;

                if ($row->nama_outlet) {
                    $fakturOutlet[$row->nama_outlet] = ($fakturOutlet[$row->nama_outlet] ?? 0) + $f;
                    $terkirimOutlet[$row->nama_outlet] = ($terkirimOutlet[$row->nama_outlet] ?? 0) + $t;
                    $belumTerkirimOutlet[$row->nama_outlet] = ($belumTerkirimOutlet[$row->nama_outlet] ?? 0) + $bt;
                    $pesananOutlet[$row->nama_outlet] = ($pesananOutlet[$row->nama_outlet] ?? 0) + 1;
                }
            }
            arsort($fakturOutlet); arsort($terkirimOutlet); arsort($belumTerkirimOutlet); arsort($pesananOutlet);
            
            $fakturOutletFormatted = [];
            foreach($fakturOutlet as $o => $v) $fakturOutletFormatted[$o] = 'Rp ' . number_format($v, 0, ',', '.');
            
            $terkirimOutletFormatted = [];
            foreach($terkirimOutlet as $o => $v) $terkirimOutletFormatted[$o] = number_format($v, 0, ',', '.') . ' Terkirim';

            $belumTerkirimOutletFormatted = [];
            foreach($belumTerkirimOutlet as $o => $v) $belumTerkirimOutletFormatted[$o] = number_format($v, 0, ',', '.') . ' Belum Terkirim';

            $pesananOutletFormatted = [];
            foreach($pesananOutlet as $o => $v) $pesananOutletFormatted[$o] = number_format($v, 0, ',', '.') . ' Surat';

            $totalItems = $totalTerkirim + $totalBelumTerkirim;
            $summaryPesanan = [
                'total_faktur' => 'Rp ' . number_format($totalFaktur, 0, ',', '.'),
                'total_terkirim' => ($totalItems > 0 ? round(($totalTerkirim / $totalItems) * 100, 1) : 0) . '%',
                'total_belum_terkirim' => ($totalItems > 0 ? round(($totalBelumTerkirim / $totalItems) * 100, 1) : 0) . '%',
                'total_pesanan' => $pesananAll->count(),
                'faktur_detail' => $fakturOutletFormatted,
                'terkirim_detail' => $terkirimOutletFormatted,
                'belum_terkirim_detail' => $belumTerkirimOutletFormatted,
                'pesanan_detail' => $pesananOutletFormatted
            ];
        }

        $summaryPiutang = null;
        if ($tab === 'piutang') {
            $summaryPiutangQuery = SyncPiutangData::query();
            if ($outletFilter) {
                $summaryPiutangQuery->where(function($q) use ($outletNamesToSearch) {
                    foreach ($outletNamesToSearch as $name) {
                        $q->orWhere('nama_outlet', 'like', $name);
                    }
                });
            }
            if ($monthFilter && ($monthIdx = array_search($monthFilter, $months)) !== false) {
                $monthNum = $monthIdx + 1;
                $summaryPiutangQuery->whereMonth('created_at', $monthNum);
            }
            if ($search) {
                $summaryPiutangQuery->where('nama_outlet', 'like', "%{$search}%");
            }
            $piutangAll = $summaryPiutangQuery->select('total_sanzaya', 'total_ruma', 'total_gabungan', 'nama_outlet')->get();
            $totalSanzaya = 0; $totalRuma = 0; $totalGabungan = 0;
            $sanzayaOutlet = []; $rumaOutlet = []; $gabunganOutlet = [];
            
            foreach ($piutangAll as $row) {
                $s = self::parseCurrency($row->total_sanzaya);
                $totalSanzaya += $s;
                $r = self::parseCurrency($row->total_ruma);
                $totalRuma += $r;
                $g = self::parseCurrency($row->total_gabungan);
                $totalGabungan += $g;
                
                if ($row->nama_outlet) {
                    $sanzayaOutlet[$row->nama_outlet] = ($sanzayaOutlet[$row->nama_outlet] ?? 0) + $s;
                    $rumaOutlet[$row->nama_outlet] = ($rumaOutlet[$row->nama_outlet] ?? 0) + $r;
                    $gabunganOutlet[$row->nama_outlet] = ($gabunganOutlet[$row->nama_outlet] ?? 0) + $g;
                }
            }
            arsort($sanzayaOutlet); arsort($rumaOutlet); arsort($gabunganOutlet);
            
            $sanzayaOutletFormatted = []; foreach($sanzayaOutlet as $o => $v) $sanzayaOutletFormatted[$o] = 'Rp ' . number_format($v, 0, ',', '.');
            $rumaOutletFormatted = []; foreach($rumaOutlet as $o => $v) $rumaOutletFormatted[$o] = 'Rp ' . number_format($v, 0, ',', '.');
            $gabunganOutletFormatted = []; foreach($gabunganOutlet as $o => $v) $gabunganOutletFormatted[$o] = 'Rp ' . number_format($v, 0, ',', '.');
            
            $summaryPiutang = [
                'total_sanzaya' => 'Rp ' . number_format($totalSanzaya, 0, ',', '.'),
                'total_ruma' => 'Rp ' . number_format($totalRuma, 0, ',', '.'),
                'total_gabungan' => 'Rp ' . number_format($totalGabungan, 0, ',', '.'),
                'total_outlet' => $piutangAll->count(),
                'sanzaya_detail' => $sanzayaOutletFormatted,
                'ruma_detail' => $rumaOutletFormatted,
                'gabungan_detail' => $gabunganOutletFormatted,
            ];
        }

        $summaryHutang = null;
        if ($tab === 'hutang') {
            $summaryHutangQuery = SyncHutangData::query();
            if ($search) $summaryHutangQuery->where('nama_penyedia', 'like', "%{$search}%");
            $hutangAll = $summaryHutangQuery->select('nominal', 'nama_penyedia')->get();
            $totalNominalHutang = 0; $penyediaList = [];
            $hutangPenyedia = [];
            
            foreach ($hutangAll as $row) {
                $n = self::parseCurrency($row->nominal);
                $totalNominalHutang += $n;
                if ($row->nama_penyedia) {
                    $penyediaList[] = $row->nama_penyedia;
                    $hutangPenyedia[$row->nama_penyedia] = ($hutangPenyedia[$row->nama_penyedia] ?? 0) + $n;
                }
            }
            arsort($hutangPenyedia);
            $hutangPenyediaFormatted = [];
            foreach($hutangPenyedia as $p => $v) $hutangPenyediaFormatted[$p] = 'Rp ' . number_format($v, 0, ',', '.');
            
            $summaryHutang = [
                'total_nominal' => 'Rp ' . number_format($totalNominalHutang, 0, ',', '.'),
                'total_data' => $hutangAll->count(),
                'total_penyedia' => count(array_unique($penyediaList)),
                'hutang_detail' => $hutangPenyediaFormatted
            ];
        }

        return Inertia::render('Reports/Index', [
            'tab' => $tab,
            'is_super_admin' => auth()->check() && (auth()->user()->isSuperAdminUser() || auth()->user()->isAdminUser()),
            'is_marketing_restricted' => $isMarketingRestricted,
            'search' => $search,
            'salesFilter' => $salesFilter,
            'outletFilter' => $outletFilter,
            'ptFilter' => $ptFilter,
            'monthFilter' => $monthFilter,
            'keteranganFilter' => $keteranganFilter,
            'salesNames' => $salesNames,
            'ptNames' => $ptNames,
            'outletNames' => $outletNames,
            'keteranganNames' => $keteranganNames,
            'months' => $months,
            'reportData' => $reportData,
            'summary' => $summary,
            'summaryPesanan' => $summaryPesanan,
            'summaryPiutang' => $summaryPiutang,
            'summaryHutang' => $summaryHutang
        ]);
    }

    public function exportPdf(Request $request)
    {
        try {
            @ini_set('memory_limit', '-1');
            @set_time_limit(600);

            $tab = $request->query('tab', 'logistik');
            $period = $request->query('period', '1_bulan'); 
            $datasets = $request->query('datasets', ['logistik', 'pesanan', 'piutang', 'hutang']);
            if (!is_array($datasets)) $datasets = [$datasets];

        $days = 1;
        if ($period === '1_minggu') {
            $days = 7;
        } elseif ($period === '1_bulan') {
            $days = \Carbon\Carbon::today()->day; // Mengambil dari tanggal 1 bulan ini
        } elseif ($period === '1_tahun') {
            $days = 365;
        }

        $selectedMonths = $request->query('months', []);
        if (!is_array($selectedMonths)) $selectedMonths = [$selectedMonths];

        $selectedOutlets = $request->query('selected_outlets', null);
        if ($selectedOutlets !== null && !is_array($selectedOutlets)) {
            $selectedOutlets = [$selectedOutlets];
        }

        $authUser = auth()->user();
        $isMarketingRestricted = $authUser && $authUser->isMarketingScopedUser();
        $salesFilter = $isMarketingRestricted
            ? $authUser->getPrimarySalesLabel()
            : $request->query('sales_filter', '');
        $outletFilter = $request->query('outlet_filter', '');
        $ptFilter = $request->query('pt_filter', '');
        $keteranganFilter = $request->query('keterangan_filter', '');
        $search = $request->query('search', '');
        $monthFilter = $request->query('month_filter', '');

        $outletNamesToSearch = [];
        if ($outletFilter) {
            $outletNamesToSearch[] = $outletFilter;
            $outletMaster = \App\Models\Outlet::where('name', $outletFilter)->first();
            if ($outletMaster) {
                $mappedNames = \App\Models\OutletMapping::where('outlet_id', $outletMaster->id)->pluck('raw_name')->toArray();
                $outletNamesToSearch = array_merge($outletNamesToSearch, $mappedNames);
            }
        }

        $monthsNameMap = [
            '1' => 'Januari', '2' => 'Februari', '3' => 'Maret', '4' => 'April',
            '5' => 'Mei', '6' => 'Juni', '7' => 'Juli', '8' => 'Agustus',
            '9' => 'September', '10' => 'Oktober', '11' => 'November', '12' => 'Desember'
        ];

        if ($monthFilter) {
            $monthNum = array_search($monthFilter, $monthsNameMap);
            if ($monthNum !== false) {
                if (!in_array((string)$monthNum, $selectedMonths)) {
                    $selectedMonths[] = (string)$monthNum;
                }
            }
        }

        if (!empty($selectedMonths)) {
            $currentYear = \Carbon\Carbon::now()->year;
            $monthNames = array_map(function($m) use ($monthsNameMap) { return $monthsNameMap[$m] ?? ''; }, $selectedMonths);
            $monthNamesStr = implode(', ', $monthNames);
            $title = "Laporan Rekapitulasi ($monthNamesStr $currentYear)";
            
            $logistikQuery = SyncLogistikData::where(function($q) use ($selectedMonths, $monthsNameMap, $currentYear) {
                foreach($selectedMonths as $m) {
                    if (!isset($monthsNameMap[$m])) {
                        continue;
                    }
                    $monthName = $monthsNameMap[$m];
                    $monthNum = (int)$m;
                    $monthNumStr = str_pad($monthNum, 2, '0', STR_PAD_LEFT);
                    $shortMonth = substr($monthName, 0, 3);
                    $shortMonthEng = date('M', mktime(0, 0, 0, $monthNum, 1));
                    
                    $q->orWhere(function($subQ) use ($monthName, $monthNum, $monthNumStr, $shortMonth, $shortMonthEng) {
                        $subQ->where('sheet_name', 'like', "%{$monthName}%")
                          ->orWhere('tanggal', 'like', "%{$monthName}%")
                          ->orWhere('tanggal', 'like', "%-{$monthNumStr}-%")
                          ->orWhere('tanggal', 'like', "%/{$monthNumStr}/%")
                          ->orWhere('tanggal', 'like', "%-{$monthNum}-%")
                          ->orWhere('tanggal', 'like', "%/{$monthNum}/%")
                          ->orWhere('tanggal', 'like', "%-{$shortMonth}%")
                          ->orWhere('tanggal', 'like', "% {$shortMonth}%")
                          ->orWhere('tanggal', 'like', "%-{$shortMonthEng}%")
                          ->orWhere('tanggal', 'like', "% {$shortMonthEng}%");
                    });
                }
            });
            
            $pesananQuery = SyncPesananData::where(function($q) use ($selectedMonths, $monthsNameMap, $currentYear) {
                foreach($selectedMonths as $m) {
                    if (!isset($monthsNameMap[$m])) {
                        continue;
                    }
                    $monthName = $monthsNameMap[$m];
                    $monthNum = (int)$m;
                    $monthNumStr = str_pad($monthNum, 2, '0', STR_PAD_LEFT);
                    $shortMonth = substr($monthName, 0, 3);
                    $shortMonthEng = date('M', mktime(0, 0, 0, $monthNum, 1));
                    
                    $q->orWhere(function($subQ) use ($monthName, $monthNum, $monthNumStr, $shortMonth, $shortMonthEng) {
                        $subQ->where('sheet_name', 'like', "%{$monthName}%")
                          ->orWhere('tanggal', 'like', "%{$monthName}%")
                          ->orWhere('tanggal', 'like', "%-{$monthNumStr}-%")
                          ->orWhere('tanggal', 'like', "%/{$monthNumStr}/%")
                          ->orWhere('tanggal', 'like', "%-{$monthNum}-%")
                          ->orWhere('tanggal', 'like', "%/{$monthNum}/%")
                          ->orWhere('tanggal', 'like', "%-{$shortMonth}%")
                          ->orWhere('tanggal', 'like', "% {$shortMonth}%")
                          ->orWhere('tanggal', 'like', "%-{$shortMonthEng}%")
                          ->orWhere('tanggal', 'like', "% {$shortMonthEng}%");
                    });
                }
            });
            
            $piutangQuery = SyncPiutangData::whereYear('created_at', $currentYear)
                ->where(function($q) use ($selectedMonths) {
                    foreach($selectedMonths as $m) {
                        $q->orWhereMonth('created_at', $m);
                    }
                });
                
                $hutangQuery = SyncHutangData::whereYear('created_at', $currentYear)
                ->where(function($q) use ($selectedMonths) {
                    foreach($selectedMonths as $m) {
                        $q->orWhereMonth('created_at', $m);
                    }
                });
        } elseif ($period === '1_tahun' || $period === 'all') {
            $currentYear = \Carbon\Carbon::now()->year;
            $title = "Laporan Rekapitulasi Tahunan ($currentYear)";
            
            $logistikQuery = SyncLogistikData::query();
            $pesananQuery = SyncPesananData::query();
            $piutangQuery = SyncPiutangData::whereYear('created_at', $currentYear);
            $hutangQuery = SyncHutangData::whereYear('created_at', $currentYear);
        } else {
            $dateStrings = [];
            $months = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
            for ($i = 0; $i < $days; $i++) {
                $d = \Carbon\Carbon::today()->subDays($i);
                $m = $months[$d->month - 1];
                $shortEng = $d->format('M');
                $shortId = substr($m, 0, 3);
                
                $dateStrings[] = $d->format('j') . ' ' . $m . ' ' . $d->format('Y');
                $dateStrings[] = $d->format('d') . ' ' . $m . ' ' . $d->format('Y');
                $dateStrings[] = $d->format('d-M-y'); // 03-Sep-26
                $dateStrings[] = $d->format('d-M-Y'); // 03-Sep-2026
                $dateStrings[] = $d->format('d/m/Y'); // 03/09/2026
                $dateStrings[] = $d->format('j/n/Y'); // 3/9/2026
                $dateStrings[] = $d->format('Y-m-d'); // 2026-09-03
                $dateStrings[] = $d->format('d-m-Y'); // 03-09-2026
                
                if ($shortEng !== $shortId) {
                    $dateStrings[] = $d->format('d') . '-' . $shortId . '-' . $d->format('y');
                    $dateStrings[] = $d->format('d') . '-' . $shortId . '-' . $d->format('Y');
                }
            }
            $dateStrings = array_unique($dateStrings);

            $startDate = Carbon::today()->subDays($days - 1);

            $title = "Laporan Rekapitulasi (" . ucwords(str_replace('_', ' ', $period)) . ")";

            $logistikQuery = SyncLogistikData::whereIn('tanggal', $dateStrings);
            $pesananQuery = SyncPesananData::whereIn('tanggal', $dateStrings);
            $piutangQuery = SyncPiutangData::where('created_at', '>=', $startDate);
            $hutangQuery = SyncHutangData::where('created_at', '>=', $startDate);
        }

        $targetPtNamesToSearch = $ptFilter ? array_map('trim', explode(',', $ptFilter)) : [];

        if (!empty($targetPtNamesToSearch)) {
            self::applyPtFilter($logistikQuery, $targetPtNamesToSearch);
            $title .= " (" . implode(', ', $targetPtNamesToSearch) . ")";
        } else {
            $logistikQuery->where(function($q) {
                $q->where(function($sub) {
                    $sub->whereNotNull('nama_pt')->where('nama_pt', '!=', '')->where('nama_pt', '!=', '-');
                })->orWhere(function($sub) {
                    $sub->whereNotNull('sheet_name')->where('sheet_name', '!=', '')->where('sheet_name', '!=', '-');
                });
            });
        }
        $logistikQuery->where(function($q) {
            $q->where(function($sub) {
                $sub->whereNotNull('pelanggan')->where('pelanggan', '!=', '')->where('pelanggan', '!=', '-')->where('pelanggan', '!=', 'Pelanggan');
            })->orWhere(function($sub) {
                $sub->whereNotNull('nama_produk')->where('nama_produk', '!=', '')->where('nama_produk', '!=', '-')->where('nama_produk', '!=', 'Nama Produk');
            })->orWhere(function($sub) {
                $sub->whereNotNull('total')->where('total', '!=', '')->where('total', '!=', '0')->where('total', '!=', 'Total');
            })->orWhere(function($sub) {
                $sub->whereNotNull('no_faktur')->where('no_faktur', '!=', '')->where('no_faktur', '!=', 'No Faktur');
            });
        });
        if ($isMarketingRestricted) {
            $authUser->applySalesScope($logistikQuery, 'nama_sales');
        } elseif ($salesFilter) {
            $logistikQuery->where('nama_sales', $salesFilter);
        }
        if ($outletFilter) {
            $logistikQuery->where(function($q) use ($outletNamesToSearch) {
                foreach ($outletNamesToSearch as $name) {
                    $q->orWhere('pelanggan', 'like', $name);
                }
            });
        }
        if ($selectedOutlets !== null) {
            if (empty($selectedOutlets)) {
                $logistikQuery->whereRaw('1 = 0');
            } else {
                $logistikQuery->whereIn('pelanggan', $selectedOutlets);
            }
        }
        if ($search) {
            $logistikQuery->where(function($q) use ($search) {
                $q->where('pelanggan', 'like', "%{$search}%")
                  ->orWhere('nama_sales', 'like', "%{$search}%")
                  ->orWhere('nama_produk', 'like', "%{$search}%")
                  ->orWhere('brand', 'like', "%{$search}%")
                  ->orWhere('nama_pt', 'like', "%{$search}%")
                  ->orWhere('sheet_name', 'like', "%{$search}%")
                  ->orWhere('no_faktur', 'like', "%{$search}%")
                  ->orWhere('tanggal', 'like', "%{$search}%");
            });
        }
        $logistik = $logistikQuery->orderByLatestTanggal()->take(2000)->get();

        if ($keteranganFilter) $pesananQuery->where('keterangan', $keteranganFilter);
        if ($outletFilter) {
            $pesananQuery->where(function($q) use ($outletNamesToSearch) {
                foreach ($outletNamesToSearch as $name) {
                    $q->orWhere('nama_outlet', 'like', $name);
                }
            });
        }
        if ($selectedOutlets !== null) {
            if (empty($selectedOutlets)) {
                $pesananQuery->whereRaw('1 = 0');
            } else {
                $pesananQuery->whereIn('nama_outlet', $selectedOutlets);
            }
        }
        if ($search) {
            $pesananQuery->where(function($q) use ($search) {
                $q->where('nama_outlet', 'like', "%{$search}%")
                  ->orWhere('nama_produk', 'like', "%{$search}%");
            });
        }
        $pesanan = $pesananQuery->orderByLatestTanggal()->take(2000)->get();

        if ($outletFilter) {
            $piutangQuery->where(function($q) use ($outletNamesToSearch) {
                foreach ($outletNamesToSearch as $name) {
                    $q->orWhere('nama_outlet', 'like', $name);
                }
            });
        }
        if ($selectedOutlets !== null) {
            if (empty($selectedOutlets)) {
                $piutangQuery->whereRaw('1 = 0');
            } else {
                $piutangQuery->whereIn('nama_outlet', $selectedOutlets);
            }
        }
        if ($search) {
            $piutangQuery->where('nama_outlet', 'like', "%{$search}%");
        }
        $piutang = $piutangQuery->orderBy('id', 'desc')->take(2000)->get();

        if ($search) {
            $hutangQuery->where('nama_penyedia', 'like', "%{$search}%");
        }
        $hutang = $hutangQuery->orderBy('id', 'desc')->take(2000)->get();

        // --- HITUNG RINGKASAN & DATA GRAFIK ---
        $totalPenjualan = 0;
        $salesPenjualan = [];
        $outletPenjualan = [];
        $ptPenjualan = [];
        $monthPenjualan = [];
        $brandPenjualan = [];

        $sheetToPtMap = self::getSheetToPtMap();

        if (!empty($targetPtNamesToSearch)) {
            foreach ($targetPtNamesToSearch as $tPt) {
                if ($tPt !== '') {
                    $ptPenjualan[$tPt] = 0;
                }
            }
        }

        $monthsIndo = [1 => 'Januari', 2 => 'Februari', 3 => 'Maret', 4 => 'April', 5 => 'Mei', 6 => 'Juni', 7 => 'Juli', 8 => 'Agustus', 9 => 'September', 10 => 'Oktober', 11 => 'November', 12 => 'Desember'];

        foreach ($logistik as $row) {
            $rawPt = trim((string)$row->nama_pt);
            if ($rawPt === '' || $rawPt === '-') {
                $rawPt = trim((string)$row->sheet_name);
            }
            if (isset($sheetToPtMap[strtolower($rawPt)])) {
                $rawPt = $sheetToPtMap[strtolower($rawPt)];
            }
            if (!$rawPt) {
                $rawPt = 'Lainnya';
            }

            if (!empty($targetPtNamesToSearch) && !self::matchesPtRow($row->nama_pt, $row->sheet_name, $targetPtNamesToSearch)) {
                continue;
            }

            $val = self::parseCurrency($row->total);
            $totalPenjualan += $val;
            
            // PT Breakdown
            $ptPenjualan[$rawPt] = ($ptPenjualan[$rawPt] ?? 0) + $val;

            // Sales Breakdown
            $ptNameForSales = trim((string)($row->nama_pt ?: $row->sheet_name));
            if (isset($sheetToPtMap[strtolower($ptNameForSales)])) {
                $ptNameForSales = $sheetToPtMap[strtolower($ptNameForSales)];
            }
            $salesName = strtoupper(trim((string)$row->nama_sales));
            if (!$salesName) {
                if (stripos($ptNameForSales, 'MSI') !== false || stripos($ptNameForSales, 'MULTI SENTOSA') !== false) {
                    $salesName = 'KANTOR MSI';
                } elseif (stripos($ptNameForSales, 'SANZAYA') !== false) {
                    $salesName = 'KANTOR SANZAYA';
                } else {
                    $salesName = 'KANTOR ' . strtoupper($ptNameForSales ?: 'PUSAT');
                }
            }
            $salesPenjualan[$salesName] = ($salesPenjualan[$salesName] ?? 0) + $val;

            // Brand Breakdown
            if ($row->brand) {
                $nBrand = trim($row->brand);
                if ($nBrand) {
                    $brandPenjualan[$nBrand] = ($brandPenjualan[$nBrand] ?? 0) + $val;
                }
            }

            // Month Breakdown
            if ($row->tanggal) {
                $mName = 'Lainnya';
                $tgl = strtolower($row->tanggal);
                $found = false;
                
                $indoMonthsList = [
                    1 => ['januari', 'jan'], 2 => ['februari', 'feb'], 3 => ['maret', 'mar'],
                    4 => ['april', 'apr'], 5 => ['mei', 'may'], 6 => ['juni', 'jun'],
                    7 => ['juli', 'jul'], 8 => ['agustus', 'agt', 'agu', 'aug'], 9 => ['september', 'sep'],
                    10 => ['oktober', 'okt', 'oct'], 11 => ['november', 'nov'], 12 => ['desember', 'des', 'dec']
                ];
                
                foreach ($indoMonthsList as $num => $names) {
                    foreach ($names as $name) {
                        if (strpos($tgl, $name) !== false && !preg_match('/\d{4}-\d{2}-\d{2}/', $tgl) && !preg_match('/\d{1,2}\/\d{1,2}\/\d{4}/', $tgl)) {
                            $mName = $monthsIndo[$num];
                            $found = true;
                            break 2;
                        }
                    }
                }
                
                if (!$found) {
                    $time = strtotime(str_replace('/', '-', $row->tanggal));
                    if ($time) {
                        $m = date('n', $time);
                        $mName = $monthsIndo[$m] ?? 'Lainnya';
                    } elseif (preg_match('/^(\d{4})-(\d{2})-(\d{2})/', $row->tanggal, $matches) || preg_match('/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})/', $row->tanggal, $matches)) {
                        $m = (int)$matches[2];
                        if (isset($monthsIndo[$m])) $mName = $monthsIndo[$m];
                    }
                }
                $monthPenjualan[$mName] = ($monthPenjualan[$mName] ?? 0) + $val;
            }

            // Outlet Breakdown
            $pel = trim((string)$row->pelanggan);
            $outletName = ($pel !== '' && !in_array(strtolower($pel), ['-', '0', '#n/a', '#ref!', 'null', 'none', 'lainnya', 'pelanggan', 'nama pelanggan', 'outlet', 'nama outlet', 'customer']))
                ? $pel
                : ($rawPt ? "Non-Outlet ({$rawPt})" : '-');
            $outletPenjualan[$outletName] = ($outletPenjualan[$outletName] ?? 0) + $val;
        }

        $monthOrder = ['Januari' => 1, 'Februari' => 2, 'Maret' => 3, 'April' => 4, 'Mei' => 5, 'Juni' => 6, 'Juli' => 7, 'Agustus' => 8, 'September' => 9, 'Oktober' => 10, 'November' => 11, 'Desember' => 12, 'Lainnya' => 13];
        uksort($monthPenjualan, function($a, $b) use ($monthOrder) {
            return ($monthOrder[$a] ?? 99) <=> ($monthOrder[$b] ?? 99);
        });

        arsort($salesPenjualan);
        arsort($outletPenjualan);
        arsort($brandPenjualan);
        arsort($ptPenjualan);

        $totalPiutang = 0;
        foreach ($piutang as $row) {
            $val = self::parseCurrency($row->total_gabungan);
            $totalPiutang += $val;
        }

        $totalHutang = 0;
        foreach ($hutang as $row) {
            $val = self::parseCurrency($row->nominal);
            $totalHutang += $val;
        }

        $pesananTerkirim = 0;
        $pesananBelum = 0;
        foreach ($pesanan as $row) {
            $t = self::parseCurrency($row->terkirim ?? 0);
            $bt = self::parseCurrency($row->belum_terkirim ?? 0);
            if ($t > 0 || $bt > 0) {
                $pesananTerkirim += $t;
                $pesananBelum += $bt;
            } elseif (!empty($row->status_pengiriman) && strtolower(trim((string) $row->status_pengiriman)) === 'terkirim') {
                $pesananTerkirim++;
            } else {
                $pesananBelum++;
            }
        }

        $targetBulanan = 0;
        $companyTargets = self::getCompanyTargetsForPt($targetPtNamesToSearch);
        if ($isMarketingRestricted) {
            if ((float) ($authUser->monthly_target ?? 0) > 0) {
                $targetBulanan = (float) $authUser->monthly_target;
            }
        } elseif ($companyTargets->count() > 0 && !$salesFilter) {
            foreach ($companyTargets as $ct) {
                $ctMonthlyTarget = ($ct->monthly_target > 0)
                    ? (float)$ct->monthly_target
                    : (($ct->annual_target > 0) ? round((float)$ct->annual_target / 12) : 0);
                $targetBulanan += $ctMonthlyTarget;
            }
        } elseif ($salesFilter) {
            $userWithTarget = \App\Models\User::where('spreadsheet_sales_name', $salesFilter)->first();
            if ($userWithTarget && $userWithTarget->monthly_target > 0) {
                $targetBulanan = (float)$userWithTarget->monthly_target;
            }
        } else {
            $usersWithTarget = \App\Models\User::whereNotNull('monthly_target')->where('monthly_target', '>', 0)->get();
            $targetBulanan = (float)$usersWithTarget->sum('monthly_target');
        }

        $summary = [
            'total_penjualan' => $totalPenjualan,
            'pt_penjualan' => $ptPenjualan,
            'total_piutang' => $totalPiutang,
            'total_hutang' => $totalHutang,
            'pesanan_terkirim' => $pesananTerkirim,
            'pesanan_belum' => $pesananBelum,
            'sales_penjualan' => $salesPenjualan,
            'outlet_penjualan' => $outletPenjualan,
            'brand_penjualan' => $brandPenjualan,
            'month_penjualan' => $monthPenjualan,
            'target_bulanan' => $targetBulanan,
        ];

        // --- BUAT GRAFIK (QUICKCHART.IO) ---
        $charts = [
            'penjualan_bulan' => null,
            'top_sales' => null,
            'brand' => null,
            'piutang_hutang' => null,
            'pesanan' => null,
            'outlets' => null,
        ];

        $isPreview = $request->has('preview') && $request->query('preview') == '1';
        $chartTimeout = $isPreview ? 2 : 4;
        $quickChartActive = true;

        // 1. Chart Penjualan Per Bulan
        if ($quickChartActive && in_array('logistik', $datasets) && !empty($monthPenjualan)) {
            $chartLabels = json_encode(array_keys($monthPenjualan));
            $chartData = json_encode(array_values($monthPenjualan));
            $chartStringBulan = "{
                type: 'bar',
                data: {
                    labels: {$chartLabels},
                    datasets: [{
                        label: 'Penjualan',
                        data: {$chartData},
                        backgroundColor: '#3b82f6',
                        borderRadius: 6
                    }]
                },
                options: {
                    legend: { display: false },
                    layout: { padding: { top: 25 } },
                    plugins: {
                        datalabels: {
                            anchor: 'end',
                            align: 'top',
                            color: '#3b82f6',
                            font: { weight: 'bold', size: 8 },
                            formatter: function(value) {
                                if (!value) return '';
                                return 'Rp ' + value.toString().replace(/\\B(?=(\\d{3})+(?!\\d))/g, '.');
                            }
                        }
                    },
                    scales: {
                        xAxes: [{ gridLines: { display: false }, ticks: { fontSize: 9, fontColor: '#6b7280' } }],
                        yAxes: [{
                            gridLines: { color: '#f0f0f0', drawBorder: false },
                            ticks: {
                                fontColor: '#6b7280',
                                callback: function(value) { return 'Rp ' + (value / 1000000) + 'M'; }
                            }
                        }]
                    }
                }
            }";
            try {
                $res = \Illuminate\Support\Facades\Http::timeout($chartTimeout)->post('https://quickchart.io/chart', [
                    'chart' => $chartStringBulan,
                    'width' => 750,
                    'height' => 260,
                    'format' => 'png',
                    'backgroundColor' => 'white'
                ]);
                if ($res->successful()) $charts['penjualan_bulan'] = 'data:image/png;base64,' . base64_encode($res->body());
            } catch (\Throwable $e) {
                $quickChartActive = false;
            }
        }

        // 2. Chart Top 10 Penjualan per Sales
        if ($quickChartActive && in_array('logistik', $datasets) && !empty($salesPenjualan)) {
            $topSales = array_slice($salesPenjualan, 0, 10, true);
            $salesLabels = json_encode(array_keys($topSales));
            $salesValues = json_encode(array_values($topSales));
            $salesColors = json_encode([
                '#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', 
                '#ec4899', '#14b8a6', '#f97316', '#6366f1', '#84cc16'
            ]);
            $chartStringSales = "{
                type: 'pie',
                data: {
                    labels: {$salesLabels},
                    datasets: [{
                        data: {$salesValues},
                        backgroundColor: {$salesColors},
                        borderWidth: 2,
                        borderColor: '#ffffff'
                    }]
                },
                options: {
                    legend: {
                        position: 'bottom',
                        labels: { fontSize: 9, boxWidth: 12, padding: 8 }
                    },
                    plugins: {
                        datalabels: { display: false }
                    }
                }
            }";
            try {
                $res = \Illuminate\Support\Facades\Http::timeout($chartTimeout)->post('https://quickchart.io/chart', [
                    'chart' => $chartStringSales,
                    'width' => 380,
                    'height' => 240,
                    'format' => 'png',
                    'backgroundColor' => 'white'
                ]);
                if ($res->successful()) $charts['top_sales'] = 'data:image/png;base64,' . base64_encode($res->body());
            } catch (\Throwable $e) {
                $quickChartActive = false;
            }
        }

        // 3. Chart Penjualan per Brand
        if ($quickChartActive && in_array('logistik', $datasets) && !empty($brandPenjualan)) {
            $brandLabels = json_encode(array_keys($brandPenjualan));
            $brandValues = json_encode(array_values($brandPenjualan));
            $brandColors = json_encode([
                '#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', 
                '#ec4899', '#14b8a6', '#f97316', '#6366f1', '#84cc16'
            ]);
            $chartStringBrand = "{
                type: 'pie',
                data: {
                    labels: {$brandLabels},
                    datasets: [{
                        data: {$brandValues},
                        backgroundColor: {$brandColors},
                        borderWidth: 2,
                        borderColor: '#ffffff'
                    }]
                },
                options: {
                    legend: {
                        position: 'bottom',
                        labels: { fontSize: 9, boxWidth: 12, padding: 8 }
                    },
                    plugins: {
                        datalabels: { display: false }
                    }
                }
            }";
            try {
                $res = \Illuminate\Support\Facades\Http::timeout($chartTimeout)->post('https://quickchart.io/chart', [
                    'chart' => $chartStringBrand,
                    'width' => 380,
                    'height' => 240,
                    'format' => 'png',
                    'backgroundColor' => 'white'
                ]);
                if ($res->successful()) $charts['brand'] = 'data:image/png;base64,' . base64_encode($res->body());
            } catch (\Throwable $e) {
                $quickChartActive = false;
            }
        }

        // 4. Chart Piutang vs Hutang
        if ($quickChartActive && (in_array('piutang', $datasets) || in_array('hutang', $datasets))) {
            $phLabels = [];
            $phData = [];
            $phColors = [];
            if (in_array('piutang', $datasets)) { $phLabels[] = 'Piutang'; $phData[] = round($totalPiutang / 1000000, 2); $phColors[] = '#f59e0b'; }
            if (in_array('hutang', $datasets)) { $phLabels[] = 'Hutang'; $phData[] = round($totalHutang / 1000000, 2); $phColors[] = '#ef4444'; }
            
            $configPH = [
                'type' => 'bar',
                'data' => [
                    'labels' => $phLabels,
                    'datasets' => [['label' => 'Total (Juta)', 'data' => $phData, 'backgroundColor' => $phColors]]
                ],
                'options' => ['scales' => ['yAxes' => [['ticks' => ['beginAtZero' => true]]]]]
            ];
            try {
                $res = \Illuminate\Support\Facades\Http::timeout($chartTimeout)->get('https://quickchart.io/chart?w=450&h=250&bkg=white&c=' . urlencode(json_encode($configPH)));
                if ($res->successful()) $charts['piutang_hutang'] = 'data:image/png;base64,' . base64_encode($res->body());
            } catch (\Throwable $e) {
                $quickChartActive = false;
            }
        }

        // 5. Chart Doughnut Pesanan
        if ($quickChartActive && in_array('pesanan', $datasets)) {
            $configPesanan = [
                'type' => 'doughnut',
                'data' => [
                    'labels' => ['Terkirim', 'Belum'],
                    'datasets' => [['data' => [$pesananTerkirim, $pesananBelum], 'backgroundColor' => ['#10b981', '#f43f5e']]]
                ],
                'options' => ['plugins' => ['datalabels' => ['color' => '#fff']]]
            ];
            try {
                $res = \Illuminate\Support\Facades\Http::timeout($chartTimeout)->get('https://quickchart.io/chart?w=300&h=250&bkg=white&c=' . urlencode(json_encode($configPesanan)));
                if ($res->successful()) $charts['pesanan'] = 'data:image/png;base64,' . base64_encode($res->body());
            } catch (\Throwable $e) {
                $quickChartActive = false;
            }
        }

        // 6. Chart Top Outlets
        if ($quickChartActive && in_array('logistik', $datasets) && !empty($outletPenjualan)) {
            $topOutlets = array_slice($outletPenjualan, 0, 5, true);
            $configOutlets = [
                'type' => 'bar',
                'data' => [
                    'labels' => array_keys($topOutlets),
                    'datasets' => [['label' => 'Penjualan', 'data' => array_values($topOutlets), 'backgroundColor' => '#3b82f6']]
                ],
                'options' => [
                    'plugins' => [
                        'datalabels' => [
                            'display' => true,
                            'align' => 'end',
                            'anchor' => 'end',
                            'font' => ['size' => 9, 'weight' => 'bold'],
                            'formatter' => "function(value) { return 'Rp ' + value.toString().replace(/\\B(?=(\\d{3})+(?!\\d))/g, '.'); }"
                        ]
                    ],
                    'scales' => [
                        'yAxes' => [[
                            'ticks' => [
                                'beginAtZero' => true,
                                'callback' => "function(value) { return (value/1000000) + ' Jt'; }"
                            ]
                        ]],
                        'xAxes' => [[
                            'ticks' => [
                                'autoSkip' => false,
                                'maxRotation' => 25,
                                'minRotation' => 25,
                                'fontSize' => 9
                            ]
                        ]]
                    ]
                ]
            ];
            try {
                $res = \Illuminate\Support\Facades\Http::timeout($chartTimeout)->post('https://quickchart.io/chart', [
                    'chart' => $configOutlets,
                    'width' => 700,
                    'height' => 300,
                    'format' => 'png',
                    'backgroundColor' => 'white'
                ]);
                if ($res->successful()) $charts['outlets'] = 'data:image/png;base64,' . base64_encode($res->body());
            } catch (\Throwable $e) {
                $quickChartActive = false;
            }
        }

        // Optimasi Pratinjau: Pada mode pratinjau (preview), batasi data tabel ke 50 baris pertama
        // agar DomPDF selesai diproses cepat (< 1 detik) tanpa membebani browser atau memicu layar hitam (black screen).
        $logistikRows = $isPreview ? $logistik->take(50) : $logistik;
        $pesananRows = $isPreview ? $pesanan->take(50) : $pesanan;
        $piutangRows = $isPreview ? $piutang->take(50) : $piutang;
        $hutangRows = $isPreview ? $hutang->take(50) : $hutang;

        $pdf = Pdf::loadView('pdf.reports', [
            'logistik' => $logistikRows,
            'pesanan' => $pesananRows,
            'piutang' => $piutangRows,
            'hutang' => $hutangRows,
            'title' => $title,
            'summary' => $summary,
            'charts' => $charts,
            'datasets' => $datasets,
            'isPreview' => $isPreview,
            'totalLogistikCount' => $logistik->count(),
            'totalPesananCount' => $pesanan->count(),
        ])->setPaper(request()->query('paper') === 'f4' ? [0, 0, 609.4488, 935.433] : request()->query('paper', 'a4'), request()->query('orientation', 'portrait'));

        return $isPreview ? $pdf->stream("laporan_gabungan_{$period}.pdf") : $pdf->download("laporan_gabungan_{$period}.pdf");
        } catch (\Throwable $e) {
            \Illuminate\Support\Facades\Log::error("PDF Error: " . $e->getMessage() . " at " . $e->getFile() . ":" . $e->getLine());
            return response("Terjadi kesalahan saat membuat PDF: " . $e->getMessage() . " (Baris " . $e->getLine() . ")", 500);
        }
    }

    public function updateTarget(Request $request)
    {
        $user = auth()->user();
        if (!$user || (!$user->isSuperAdminUser() && !$user->isAdminUser())) {
            abort(403, 'Unauthorized action.');
        }

        $request->validate([
            'global_monthly_target' => 'nullable|numeric|min:0',
            'global_annual_target' => 'nullable|numeric|min:0'
        ]);

        if ($request->filled('global_monthly_target')) {
            \App\Models\Setting::updateOrCreate(
                ['key' => 'global_monthly_target'],
                ['value' => $request->global_monthly_target]
            );
        }

        if ($request->filled('global_annual_target')) {
            \App\Models\Setting::updateOrCreate(
                ['key' => 'global_annual_target'],
                ['value' => $request->global_annual_target]
            );
        }

        return back()->with('success', 'Target berhasil diperbarui.');
    }
}
