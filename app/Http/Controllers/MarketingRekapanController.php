<?php

namespace App\Http\Controllers;

use App\Exports\GenericExport;
use App\Helpers\ExcelPreviewHelper;
use App\Models\FeatureToggle;
use App\Models\LogisticReport;
use App\Models\MarketingDailyReport;
use App\Models\MarketingManagementNote;
use App\Models\MarketingVisitPlan;
use App\Models\MarketingWeeklyTarget;
use App\Models\Outlet;
use App\Models\SyncLogistikData;
use App\Models\UcRequest;
use App\Models\User;
use Barryvdh\DomPDF\Facade\Pdf;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Schema;
use Inertia\Inertia;
use Maatwebsite\Excel\Facades\Excel;

class MarketingRekapanController extends Controller
{
    public function index(Request $request)
    {
        MarketingDailyReport::ensureRekapanColumnsExist();
        MarketingVisitPlan::ensureTableExists();
        MarketingManagementNote::ensureTableExists();

        $user = Auth::user();
        if (!$this->canAccess($user)) {
            return redirect()->route('dashboard')->with('error', 'Akses ditolak: Fitur Rekapan Marketing belum diaktifkan untuk akun Anda.');
        }

        $canViewAll = $this->canViewAllSales($user);
        $canEvaluate = $canViewAll;

        $filters = $this->resolveFilters($request, $user, $canViewAll);
        $today = Carbon::today()->toDateString();
        $weekAhead = Carbon::today()->addDays(7)->toDateString();
        $planDate = $request->get('plan_date');
        if (!$planDate || !preg_match('/^\d{4}-\d{2}-\d{2}$/', $planDate)) {
            $planDate = $today;
        }

        $selectedMonth = $filters['selected_month'];
        $monthCarbon = Carbon::parse($selectedMonth . '-01');
        $monthStart = $monthCarbon->copy()->startOfMonth()->toDateString();
        $monthEnd = $monthCarbon->copy()->endOfMonth()->toDateString();
        $daysInMonth = $monthCarbon->daysInMonth;
        $remainingDays = $selectedMonth === Carbon::today()->format('Y-m')
            ? max(0, (int) Carbon::today()->diffInDays($monthCarbon->copy()->endOfMonth(), false))
            : ($monthEnd > $today ? $daysInMonth : 0);

        // Active Sales Users list (with areas & targets)
        $salesUsersCollection = $canViewAll
            ? User::where('is_active', true)
                ->whereHas('roles', fn ($q) => $q->whereIn('name', ['Sales', 'sales', 'Marketing', 'marketing', 'MARKETING']))
                ->with(['marketingAreas', 'position'])
                ->orderBy('name')
                ->get()
            : User::where('id', $user->id)->with(['marketingAreas', 'position'])->get();

        // Focused user for Individu dashboard
        $focusedUser = null;
        if (!empty($filters['user_id'])) {
            $focusedUser = $salesUsersCollection->firstWhere('id', (int) $filters['user_id'])
                ?? User::with(['marketingAreas', 'position'])->find($filters['user_id']);
        }
        if (!$focusedUser) {
            $focusedUser = User::with(['marketingAreas', 'position'])->find($user->id) ?? $user;
        }

        $periodReports = $this->buildFilteredQuery($filters)
            ->with(['outlet.marketingArea', 'user:id,name', 'evaluator:id,name'])
            ->orderBy('visit_date', 'desc')
            ->orderBy('visit_time', 'desc')
            ->get();

        // Open/unfinished monitoring items across dates so agenda stays accurate
        $openQuery = MarketingDailyReport::query()
            ->where(function ($q) {
                $q->whereNull('activity_type')
                    ->orWhere('activity_type', 'Kunjungan');
            });

        if (!empty($filters['user_id'])) {
            $openQuery->where('user_id', $filters['user_id']);
        }
        if (!empty($filters['search'])) {
            $this->applySearch($openQuery, $filters['search']);
        }

        $openQuery->where(function ($q) {
            $q->where(function ($sub) {
                $sub->where('result_category', MarketingDailyReport::CATEGORY_POTENSI)
                    ->where(function ($s) {
                        $s->whereNull('po_status')->orWhereNotIn('po_status', ['po_terbit', 'batal']);
                    });
            })->orWhere(function ($sub) {
                $sub->where('result_category', MarketingDailyReport::CATEGORY_PENAGIHAN)
                    ->where(function ($s) {
                        $s->whereNull('payment_status')->orWhere('payment_status', '!=', 'lunas');
                    });
            })->orWhere(function ($sub) {
                $sub->where('result_category', MarketingDailyReport::CATEGORY_RUTIN)
                    ->whereNotNull('follow_up_date')
                    ->where(function ($s) {
                        $s->whereNull('follow_up_status')->orWhere('follow_up_status', '!=', 'selesai');
                    });
            });
        });

        $openReports = $openQuery
            ->with(['outlet.marketingArea', 'user:id,name', 'evaluator:id,name'])
            ->orderBy('visit_date', 'desc')
            ->get();

        $combinedById = $periodReports->keyBy('id');
        foreach ($openReports as $openRep) {
            if (!$combinedById->has($openRep->id)) {
                $combinedById->put($openRep->id, $openRep);
            }
        }

        $periodVisitReports = $periodReports
            ->filter(fn ($r) => ($r->activity_type ?: 'Kunjungan') === 'Kunjungan')
            ->values();

        $serializedPeriod = $periodVisitReports->map(fn ($r) => $this->serializeReport($r, $today))->values();
        $serializedAllActive = $combinedById->values()
            ->filter(fn ($r) => ($r->activity_type ?: 'Kunjungan') === 'Kunjungan')
            ->map(fn ($r) => $this->serializeReport($r, $today))
            ->values();

        // Agenda buckets
        $agendaOverdue = [];
        $agendaToday = [];
        $agendaUpcoming = [];

        foreach ($serializedAllActive as $item) {
            if ($item['is_closed'] || empty($item['due_date'])) {
                continue;
            }
            if ($item['due_date'] < $today) {
                $agendaOverdue[] = $item;
            } elseif ($item['due_date'] === $today) {
                $agendaToday[] = $item;
            } elseif ($item['due_date'] <= $weekAhead) {
                $agendaUpcoming[] = $item;
            }
        }

        usort($agendaOverdue, fn ($a, $b) => strcmp($a['due_date'], $b['due_date']));
        usort($agendaToday, fn ($a, $b) => strcmp($a['outlet_name'], $b['outlet_name']));
        usort($agendaUpcoming, fn ($a, $b) => strcmp($a['due_date'], $b['due_date']));

        $hasExplicitDateFilter = !empty($request->get('start_date'))
            || !empty($request->get('end_date'))
            || !empty($request->get('filter_month'));
        $monitoringSource = $hasExplicitDateFilter ? $serializedPeriod : $serializedAllActive;

        $potensiItems = $monitoringSource->where('result_category', MarketingDailyReport::CATEGORY_POTENSI)->values();
        $penagihanItems = $monitoringSource->where('result_category', MarketingDailyReport::CATEGORY_PENAGIHAN)->values();
        $rutinItems = $monitoringSource->where('result_category', MarketingDailyReport::CATEGORY_RUTIN)->values();

        // Monitoring counts
        $potensiTotal = $potensiItems->count();
        $potensiPo = $potensiItems->where('po_status', 'po_terbit')->count();
        $potensiBatal = $potensiItems->where('po_status', 'batal')->count();
        $potensiActive = max(0, $potensiTotal - $potensiPo - $potensiBatal);
        $potensiEstTotal = (float) $potensiItems->sum('estimated_value');
        $potensiActualTotal = (float) $potensiItems->where('po_status', 'po_terbit')->sum(
            fn ($item) => $item['actual_value'] > 0 ? $item['actual_value'] : $item['estimated_value']
        );

        $penagihanTotal = $penagihanItems->count();
        $penagihanLunas = $penagihanItems->where('payment_status', 'lunas')->count();
        $penagihanSebagian = $penagihanItems->where('payment_status', 'sebagian')->count();
        $penagihanOverdue = $penagihanItems->filter(fn ($i) => !$i['is_closed'] && $i['overdue_days'] > 0)->count();
        $penagihanWaiting = max(0, $penagihanTotal - $penagihanLunas - $penagihanSebagian);
        $billingTotal = (float) $penagihanItems->sum('billing_amount');
        $paidTotal = (float) $penagihanItems->sum(
            fn ($i) => $i['payment_status'] === 'lunas' && $i['paid_amount'] <= 0 ? $i['billing_amount'] : $i['paid_amount']
        );

        $rutinTotal = $rutinItems->count();
        $rutinDone = $rutinItems->where('follow_up_status', 'selesai')->count();
        $rutinOverdue = $rutinItems->filter(fn ($i) => !$i['is_closed'] && $i['overdue_days'] > 0)->count();
        $rutinScheduled = max(0, $rutinTotal - $rutinDone);

        // === REAL SALES & CHART ANALYTICS (SyncLogistikData / LogisticReport + PO Terbit) ===
        $sixMonthStart = $monthCarbon->copy()->subMonths(5)->startOfMonth()->toDateString();
        $parsedSalesRows = $this->loadParsedSalesRows($sixMonthStart, max($monthEnd, $today), $canViewAll ? null : $user);
        $outletCityMap = $this->buildOutletCityMap();

        // Map sales name -> user_id for matching SyncLogistikData
        $salesNameToUserId = [];
        foreach ($salesUsersCollection as $su) {
            if (!empty($su->spreadsheet_sales_name)) {
                $salesNameToUserId[mb_strtolower(trim($su->spreadsheet_sales_name))] = $su->id;
            }
            $salesNameToUserId[mb_strtolower(trim($su->name))] = $su->id;
        }
        if ($focusedUser) {
            if (!empty($focusedUser->spreadsheet_sales_name)) {
                $salesNameToUserId[mb_strtolower(trim($focusedUser->spreadsheet_sales_name))] = $focusedUser->id;
            }
            $salesNameToUserId[mb_strtolower(trim($focusedUser->name))] = $focusedUser->id;
        }

        // Load 6-month visit reports for trends & team ranking (strictly scoped to self when !canViewAll)
        $sixMonthReportsQuery = MarketingDailyReport::with(['outlet.marketingArea', 'user:id,name'])
            ->where('visit_date', '>=', $sixMonthStart)
            ->where('visit_date', '<=', max($monthEnd, $today))
            ->where(fn ($q) => $q->whereNull('activity_type')->orWhere('activity_type', 'Kunjungan'));
        if (!$canViewAll) {
            $sixMonthReportsQuery->where('user_id', $user->id);
        }
        $sixMonthReports = $sixMonthReportsQuery->get();

        // Filter scope for Individu Dashboard
        $individuUserId = $canViewAll && !empty($filters['user_id'])
            ? (int) $filters['user_id']
            : (int) $focusedUser->id;

        $isFilteredTeamScope = $canViewAll && empty($filters['user_id']);

        $matchRowToUser = function (array $row, ?int $targetUid) use ($salesNameToUserId): bool {
            if ($targetUid === null) {
                return true;
            }
            $key = mb_strtolower(trim((string) ($row['sales_name'] ?? '')));
            return isset($salesNameToUserId[$key]) && (int) $salesNameToUserId[$key] === $targetUid;
        };

        // 7-day trend ending on anchorDate (today or filters end_date)
        $anchorDateStr = ($filters['end_date'] && $filters['end_date'] <= $today) ? $filters['end_date'] : $today;
        $anchorCarbon = Carbon::parse($anchorDateStr);
        $trend7Days = [];
        $shortMonthsId = [1 => 'Jan', 2 => 'Feb', 3 => 'Mar', 4 => 'Apr', 5 => 'Mei', 6 => 'Jun', 7 => 'Jul', 8 => 'Agu', 9 => 'Sep', 10 => 'Okt', 11 => 'Nov', 12 => 'Des'];

        for ($i = 6; $i >= 0; $i--) {
            $d = $anchorCarbon->copy()->subDays($i);
            $dIso = $d->toDateString();
            $daySyncOmzet = 0.0;
            foreach ($parsedSalesRows as $sr) {
                if ($sr['date'] === $dIso && $matchRowToUser($sr, $isFilteredTeamScope ? null : $individuUserId)) {
                    $daySyncOmzet += $sr['amount'];
                }
            }
            $dayReports = $sixMonthReports->filter(function ($r) use ($dIso, $isFilteredTeamScope, $individuUserId) {
                $rDate = $r->visit_date ? Carbon::parse($r->visit_date)->toDateString() : '';
                if ($rDate !== $dIso) {
                    return false;
                }
                return $isFilteredTeamScope || (int) $r->user_id === $individuUserId;
            });
            $dayPoOmzet = (float) $dayReports->where('po_status', 'po_terbit')->sum(
                fn ($r) => (float) ($r->actual_value > 0 ? $r->actual_value : ($r->estimated_value ?? 0))
            );

            $trend7Days[] = [
                'date' => $dIso,
                'label' => $d->day . ' ' . $shortMonthsId[$d->month],
                'omzet' => $daySyncOmzet > 0 ? $daySyncOmzet : $dayPoOmzet,
                'visits' => $dayReports->count(),
            ];
        }

        // 6-month trend for Team/CEO Dashboard
        $trend6Months = [];
        for ($m = 5; $m >= 0; $m--) {
            $mc = $monthCarbon->copy()->subMonths($m);
            $ym = $mc->format('Y-m');
            $mSyncOmzet = 0.0;
            foreach ($parsedSalesRows as $sr) {
                if (str_starts_with($sr['date'], $ym)) {
                    $mSyncOmzet += $sr['amount'];
                }
            }
            $mReports = $sixMonthReports->filter(fn ($r) => $r->visit_date && str_starts_with((string) $r->visit_date, $ym));
            $mPoOmzet = (float) $mReports->where('po_status', 'po_terbit')->sum(
                fn ($r) => (float) ($r->actual_value > 0 ? $r->actual_value : ($r->estimated_value ?? 0))
            );
            $trend6Months[] = [
                'month' => $ym,
                'label' => $shortMonthsId[$mc->month],
                'full_label' => $mc->locale('id')->translatedFormat('F Y'),
                'omzet' => $mSyncOmzet > 0 ? $mSyncOmzet : $mPoOmzet,
                'visits' => $mReports->count(),
            ];
        }

        // Individu KPI metrics (for focusedUser or selected sales)
        $indPeriodReports = $sixMonthReports->filter(function ($r) use ($filters, $individuUserId) {
            $rDate = $r->visit_date ? Carbon::parse($r->visit_date)->toDateString() : '';
            return (int) $r->user_id === $individuUserId
                && $rDate >= $filters['start_date']
                && $rDate <= $filters['end_date'];
        });
        $indTodayReports = $sixMonthReports->filter(function ($r) use ($today, $individuUserId) {
            $rDate = $r->visit_date ? Carbon::parse($r->visit_date)->toDateString() : '';
            return (int) $r->user_id === $individuUserId && $rDate === $today;
        });

        $indMonthSyncOmzet = 0.0;
        $indTodaySyncOmzet = 0.0;
        $indPeriodTxSync = 0;
        $indTodayTxSync = 0;
        foreach ($parsedSalesRows as $sr) {
            if (!$matchRowToUser($sr, $individuUserId)) {
                continue;
            }
            if ($sr['date'] >= $filters['start_date'] && $sr['date'] <= $filters['end_date']) {
                $indMonthSyncOmzet += $sr['amount'];
                $indPeriodTxSync++;
            }
            if ($sr['date'] === $today) {
                $indTodaySyncOmzet += $sr['amount'];
                $indTodayTxSync++;
            }
        }

        $indPeriodPoOmzet = (float) $indPeriodReports->where('po_status', 'po_terbit')->sum(
            fn ($r) => (float) ($r->actual_value > 0 ? $r->actual_value : ($r->estimated_value ?? 0))
        );
        $indTodayPoOmzet = (float) $indTodayReports->where('po_status', 'po_terbit')->sum(
            fn ($r) => (float) ($r->actual_value > 0 ? $r->actual_value : ($r->estimated_value ?? 0))
        );
        $indPeriodPoCount = $indPeriodReports->where('po_status', 'po_terbit')->count();
        $indTodayPoCount = $indTodayReports->where('po_status', 'po_terbit')->count();

        $indTargetMonthly = (float) ($focusedUser->monthly_target ?? 0);
        $indOmzetPeriod = $indMonthSyncOmzet > 0 ? $indMonthSyncOmzet : $indPeriodPoOmzet;
        $indOmzetToday = $indTodaySyncOmzet > 0 ? $indTodaySyncOmzet : $indTodayPoOmzet;
        $indDailyTarget = $indTargetMonthly > 0 ? round($indTargetMonthly / max(1, $daysInMonth)) : 0;
        $indPct = $indTargetMonthly > 0 ? min(999, round(($indOmzetPeriod / $indTargetMonthly) * 100)) : 0;

        $indActiveTarget = MarketingWeeklyTarget::where('user_id', $individuUserId)
            ->where('start_date', '<=', $filters['end_date'])
            ->where('end_date', '>=', $filters['start_date'])
            ->orderBy('start_date', 'desc')
            ->first();
        $indTargetVisits = (int) ($indActiveTarget?->target_visits ?? 0);

        $indVisitsPeriod = $indPeriodReports->count();
        $indVisitsToday = $indTodayReports->count();
        $indNewOutletsPeriod = $indPeriodReports->where('outlet_status', 'Prospek Baru')->count();
        $indNewOutletsToday = $indTodayReports->where('outlet_status', 'Prospek Baru')->count();
        $indFollowUpTotal = $indPeriodReports->filter(fn ($r) => $r->resolveResultCategory() === MarketingDailyReport::CATEGORY_RUTIN)->count();
        $indFollowUpDone = $indPeriodReports->filter(
            fn ($r) => $r->resolveResultCategory() === MarketingDailyReport::CATEGORY_RUTIN && $r->follow_up_status === 'selesai'
        )->count();
        $indFollowUpActive = $serializedAllActive->filter(
            fn ($i) => (int) $i['user_id'] === $individuUserId && !$i['is_closed']
        )->count();

        // Activity composition (for Doughnut chart)
        $compKunjungan = $indPeriodReports->filter(fn ($r) => $r->resolveResultCategory() === MarketingDailyReport::CATEGORY_RUTIN && strtolower((string) $r->visit_type) !== 'follow up')->count();
        $compFollowUp = $indPeriodReports->filter(fn ($r) => strtolower((string) $r->visit_type) === 'follow up')->count();
        $compPenawaran = $indPeriodReports->filter(fn ($r) => $r->resolveResultCategory() === MarketingDailyReport::CATEGORY_POTENSI && $r->po_status !== 'po_terbit')->count();
        $compTransaksi = $indPeriodReports->filter(fn ($r) => $r->resolveResultCategory() === MarketingDailyReport::CATEGORY_PENAGIHAN || $r->po_status === 'po_terbit')->count();

        // Assigned Marketing Areas & Target Breakdown
        $userAreas = $focusedUser->marketingAreas ?? collect();
        $areaCount = max(1, $userAreas->count());
        $perAreaTarget = $indTargetMonthly > 0 && $userAreas->count() > 0 ? round($indTargetMonthly / $areaCount) : 0;
        $areaBreakdown = $userAreas->map(function ($area) use ($indPeriodReports, $parsedSalesRows, $individuUserId, $matchRowToUser, $filters, $outletCityMap, $perAreaTarget) {
            $normArea = mb_strtoupper(trim((string) $area->name));
            $areaVisits = $indPeriodReports->filter(function ($r) use ($normArea) {
                $city = mb_strtoupper(trim((string) ($r->outlet?->marketingArea?->name ?? $r->outlet?->city ?? '')));
                return $city === $normArea || ($normArea !== '' && str_contains($city, $normArea));
            });
            $areaSyncOmzet = 0.0;
            foreach ($parsedSalesRows as $sr) {
                if (!$matchRowToUser($sr, $individuUserId)) {
                    continue;
                }
                if ($sr['date'] < $filters['start_date'] || $sr['date'] > $filters['end_date']) {
                    continue;
                }
                $custKey = mb_strtoupper(trim((string) ($sr['customer'] ?? '')));
                $city = $outletCityMap[$custKey] ?? '';
                if ($city === $normArea || ($normArea !== '' && str_contains($custKey, $normArea))) {
                    $areaSyncOmzet += $sr['amount'];
                }
            }
            $areaPoOmzet = (float) $areaVisits->where('po_status', 'po_terbit')->sum(
                fn ($r) => (float) ($r->actual_value > 0 ? $r->actual_value : ($r->estimated_value ?? 0))
            );
            $realisasi = $areaSyncOmzet > 0 ? $areaSyncOmzet : $areaPoOmzet;
            return [
                'id' => $area->id,
                'name' => $area->name,
                'province' => $area->province ?? '',
                'visits' => $areaVisits->count(),
                'target' => $perAreaTarget,
                'realisasi' => $realisasi,
                'pct' => $perAreaTarget > 0 ? min(999, round(($realisasi / $perAreaTarget) * 100)) : 0,
            ];
        })->values();

        // === TEAM / CEO PERFORMANCE ANALYTICS ===
        $teamPeriodReports = $sixMonthReports->filter(function ($r) use ($filters) {
            $rDate = $r->visit_date ? Carbon::parse($r->visit_date)->toDateString() : '';
            return $rDate >= $filters['start_date'] && $rDate <= $filters['end_date'];
        });
        $teamTodayReports = $sixMonthReports->filter(function ($r) use ($today) {
            $rDate = $r->visit_date ? Carbon::parse($r->visit_date)->toDateString() : '';
            return $rDate === $today;
        });

        $teamSyncPeriodOmzet = 0.0;
        $teamSyncTodayOmzet = 0.0;
        $teamSyncPeriodTx = 0;
        $perUserSyncOmzet = [];
        $perUserSyncTx = [];
        $areaOmzetMap = [];

        foreach ($parsedSalesRows as $sr) {
            $isInPeriod = $sr['date'] >= $filters['start_date'] && $sr['date'] <= $filters['end_date'];
            $isTodayRow = $sr['date'] === $today;
            if ($isTodayRow) {
                $teamSyncTodayOmzet += $sr['amount'];
            }
            if (!$isInPeriod) {
                continue;
            }
            $teamSyncPeriodOmzet += $sr['amount'];
            $teamSyncPeriodTx++;

            $sKey = mb_strtolower(trim((string) ($sr['sales_name'] ?? '')));
            if (isset($salesNameToUserId[$sKey])) {
                $uid = $salesNameToUserId[$sKey];
                $perUserSyncOmzet[$uid] = ($perUserSyncOmzet[$uid] ?? 0.0) + $sr['amount'];
                $perUserSyncTx[$uid] = ($perUserSyncTx[$uid] ?? 0) + 1;
            }

            $custKey = mb_strtoupper(trim((string) ($sr['customer'] ?? '')));
            $city = $outletCityMap[$custKey] ?? '';
            if ($city !== '') {
                $areaOmzetMap[$city] = ($areaOmzetMap[$city] ?? 0.0) + $sr['amount'];
            }
        }

        // Also build visits/PO by city fallback for Top 5 Wilayah
        $areaVisitCountMap = [];
        $areaPoMap = [];
        foreach ($teamPeriodReports as $r) {
            $city = mb_strtoupper(trim((string) ($r->outlet?->marketingArea?->name ?? $r->outlet?->city ?? '')));
            if ($city === '') {
                continue;
            }
            $areaVisitCountMap[$city] = ($areaVisitCountMap[$city] ?? 0) + 1;
            if ($r->po_status === 'po_terbit') {
                $poVal = (float) ($r->actual_value > 0 ? $r->actual_value : ($r->estimated_value ?? 0));
                $areaPoMap[$city] = ($areaPoMap[$city] ?? 0.0) + $poVal;
            }
        }

        $allCities = array_unique(array_merge(array_keys($areaOmzetMap), array_keys($areaVisitCountMap)));
        $topAreas = collect($allCities)->map(function ($city) use ($areaOmzetMap, $areaPoMap, $areaVisitCountMap) {
            $omzet = ($areaOmzetMap[$city] ?? 0) > 0 ? $areaOmzetMap[$city] : ($areaPoMap[$city] ?? 0);
            return [
                'name' => $city,
                'omzet' => (float) $omzet,
                'visits' => (int) ($areaVisitCountMap[$city] ?? 0),
            ];
        })->sortByDesc(fn ($a) => [$a['omzet'], $a['visits']])->take(5)->values();

        // Build Team Ranking + Sales Evaluation
        $evalMap = [];
        foreach ($salesUsersCollection as $su) {
            $evalMap[$su->id] = $this->emptyEvaluationRow($su->id, $su->name, (float) ($su->monthly_target ?? 0));
        }

        foreach ($monitoringSource as $item) {
            $sid = $item['user_id'];
            if (!isset($evalMap[$sid])) {
                $evalMap[$sid] = $this->emptyEvaluationRow($sid, $item['user_name'], 0.0);
            }
            $row = &$evalMap[$sid];
            $row['total_visits']++;
            if ($item['outlet_status'] === 'Prospek Baru') {
                $row['new_outlets']++;
            }

            if ($item['result_category'] === MarketingDailyReport::CATEGORY_POTENSI) {
                $row['potensi_total']++;
                $row['estimated_total'] += $item['estimated_value'];
                if ($item['po_status'] === 'po_terbit') {
                    $row['po_terbit']++;
                    $row['actual_po_total'] += $item['actual_value'] > 0 ? $item['actual_value'] : $item['estimated_value'];
                }
            } elseif ($item['result_category'] === MarketingDailyReport::CATEGORY_PENAGIHAN) {
                $row['penagihan_total']++;
                $row['billing_total'] += $item['billing_amount'];
                $paid = $item['payment_status'] === 'lunas' && $item['paid_amount'] <= 0
                    ? $item['billing_amount']
                    : $item['paid_amount'];
                $row['paid_total'] += $paid;
                if ($item['payment_status'] === 'lunas') {
                    $row['penagihan_lunas']++;
                } elseif ($item['overdue_days'] > 0) {
                    $row['penagihan_overdue']++;
                }
            } else {
                $row['rutin_total']++;
                if ($item['follow_up_status'] === 'selesai') {
                    $row['follow_up_done']++;
                } elseif ($item['overdue_days'] > 0) {
                    $row['follow_up_overdue']++;
                }
            }

            if (!empty($item['management_evaluation'])) {
                $row['evaluated_notes_count']++;
            }
            unset($row);
        }

        $salesEvaluation = collect(array_values($evalMap))
            ->map(function ($row) use ($perUserSyncOmzet, $perUserSyncTx) {
                $uid = $row['user_id'];
                $syncOmzet = (float) ($perUserSyncOmzet[$uid] ?? 0);
                $row['omzet'] = $syncOmzet > 0 ? $syncOmzet : (float) $row['actual_po_total'];
                $row['transactions'] = ($perUserSyncTx[$uid] ?? 0) > 0 ? (int) $perUserSyncTx[$uid] : (int) $row['po_terbit'];
                $row['target_pct'] = $row['monthly_target'] > 0 ? round(($row['omzet'] / $row['monthly_target']) * 100) : 0;
                $row['po_rate'] = $row['potensi_total'] > 0 ? round(($row['po_terbit'] / $row['potensi_total']) * 100) : 0;
                $row['pay_rate'] = $row['billing_total'] > 0
                    ? round(($row['paid_total'] / $row['billing_total']) * 100)
                    : ($row['penagihan_total'] > 0 ? round(($row['penagihan_lunas'] / $row['penagihan_total']) * 100) : 0);
                $row['followup_rate'] = $row['rutin_total'] > 0 ? round(($row['follow_up_done'] / $row['rutin_total']) * 100) : 0;
                $row['status_kinerja'] = ($row['monthly_target'] > 0 && $row['target_pct'] >= 75)
                    || ($row['monthly_target'] <= 0 && ($row['po_terbit'] > 0 || $row['total_visits'] >= 5))
                    ? 'On Track'
                    : 'Perlu Dorongan';
                return $row;
            })
            ->sortByDesc(fn ($r) => [$r['omzet'], $r['total_visits']])
            ->values();

        $teamPoPeriodOmzet = (float) $teamPeriodReports->where('po_status', 'po_terbit')->sum(
            fn ($r) => (float) ($r->actual_value > 0 ? $r->actual_value : ($r->estimated_value ?? 0))
        );
        $teamPoTodayOmzet = (float) $teamTodayReports->where('po_status', 'po_terbit')->sum(
            fn ($r) => (float) ($r->actual_value > 0 ? $r->actual_value : ($r->estimated_value ?? 0))
        );
        $teamOmzetTotal = $teamSyncPeriodOmzet > 0 ? $teamSyncPeriodOmzet : $teamPoPeriodOmzet;
        $teamTargetTotal = (float) $salesUsersCollection->sum('monthly_target');
        $teamTodayOmzet = $teamSyncTodayOmzet > 0 ? $teamSyncTodayOmzet : $teamPoTodayOmzet;
        $teamTxTotal = $teamSyncPeriodTx > 0 ? $teamSyncPeriodTx : $teamPeriodReports->where('po_status', 'po_terbit')->count();

        $contributions = $salesEvaluation->take(6)->map(function ($row) use ($teamOmzetTotal) {
            return [
                'user_id' => $row['user_id'],
                'name' => $row['name'],
                'omzet' => $row['omzet'],
                'share_pct' => $teamOmzetTotal > 0 ? round(($row['omzet'] / $teamOmzetTotal) * 100) : 0,
            ];
        })->values();

        // === RENCANA KUNJUNGAN (VISIT PLANS) ===
        $planOwnerId = $canViewAll && empty($filters['user_id']) ? null : $individuUserId;
        $selectedDatePlans = MarketingVisitPlan::with('user:id,name')
            ->when($planOwnerId, fn ($q) => $q->where('user_id', $planOwnerId))
            ->whereDate('plan_date', $planDate)
            ->orderBy('plan_time')
            ->orderBy('id')
            ->get()
            ->map(fn ($p) => [
                'id' => $p->id,
                'user_id' => $p->user_id,
                'user_name' => $p->user?->name ?? '',
                'outlet_id' => $p->outlet_id,
                'outlet_name' => $p->outlet_name,
                'city' => $p->city ?? '',
                'plan_date' => Carbon::parse($p->plan_date)->toDateString(),
                'plan_time' => $p->plan_time ?: '09:00',
                'purpose' => $p->purpose ?? '',
                'is_completed' => (bool) $p->is_completed,
            ])
            ->values();

        $todayPlans = $planDate === $today
            ? $selectedDatePlans
            : MarketingVisitPlan::with('user:id,name')
                ->when($planOwnerId, fn ($q) => $q->where('user_id', $planOwnerId))
                ->whereDate('plan_date', $today)
                ->orderBy('plan_time')
                ->orderBy('id')
                ->get()
                ->map(fn ($p) => [
                    'id' => $p->id,
                    'user_id' => $p->user_id,
                    'user_name' => $p->user?->name ?? '',
                    'outlet_id' => $p->outlet_id,
                    'outlet_name' => $p->outlet_name,
                    'city' => $p->city ?? '',
                    'plan_date' => Carbon::parse($p->plan_date)->toDateString(),
                    'plan_time' => $p->plan_time ?: '09:00',
                    'purpose' => $p->purpose ?? '',
                    'is_completed' => (bool) $p->is_completed,
                ])
                ->values();

        // === PENGAJUAN PERJALANAN LUAR KOTA (UC REQUESTS) ===
        $ucRequests = [];
        if (Schema::hasTable('uc_requests')) {
            $ucQuery = UcRequest::query()
                ->orderBy('departure_date', 'desc')
                ->orderBy('id', 'desc');
            if ($planOwnerId) {
                $ucQuery->where(fn ($q) => $q->where('user_id', $planOwnerId)->orWhere('created_by', $planOwnerId));
            }
            $ucRequests = $ucQuery->take(5)->get()->map(function ($uc) {
                $estCost = (float) ($uc->estimated_gas_cost ?? 0)
                    + (float) ($uc->estimated_meals_cost ?? 0)
                    + (float) ($uc->estimated_accommodation_cost ?? 0)
                    + (float) ($uc->flight_ticket_cost ?? 0)
                    + (float) ($uc->ship_ticket_cost ?? 0);
                return [
                    'id' => $uc->id,
                    'request_number' => $uc->request_number ?? ('UC-' . $uc->id),
                    'destination_city' => $uc->destination_city ?? '-',
                    'departure_date' => $uc->departure_date ? Carbon::parse($uc->departure_date)->toDateString() : '',
                    'return_date' => $uc->return_date ? Carbon::parse($uc->return_date)->toDateString() : '',
                    'estimated_days' => (int) ($uc->estimated_days ?? 1),
                    'description' => $uc->description ?? '',
                    'estimated_cost' => $estCost,
                    'status' => $uc->status ?? 'Pending',
                ];
            })->values();
        }

        // === CATATAN & AKSI MANAJEMEN ===
        $managementNotes = MarketingManagementNote::with('user:id,name')
            ->where('period_month', $selectedMonth)
            ->orderBy('is_done')
            ->orderBy('id', 'desc')
            ->get()
            ->map(fn ($n) => [
                'id' => $n->id,
                'period_month' => $n->period_month,
                'note' => $n->note,
                'is_done' => (bool) $n->is_done,
                'author_name' => $n->user?->name ?? 'Manajemen',
            ])
            ->values();

        // Master outlets for "+ Buat Rencana" similar-outlet autocomplete
        $outlets = Outlet::with(['marketingArea:id,name,province', 'mappings:id,outlet_id,raw_name'])
            ->orderBy('name')
            ->get(['id', 'name', 'type', 'city', 'marketing_area_id', 'pic_name', 'pic_position', 'phone']);

        $dashboard = [
            'today' => $today,
            'period_label' => $filters['period_label'],
            'period_mode' => $filters['period_mode'],
            'selected_month' => $selectedMonth,
            'remaining_days' => $remainingDays,
            'total_visits' => $serializedPeriod->count(),
            'agenda_today_count' => count($agendaToday),
            'agenda_overdue_count' => count($agendaOverdue),
            'agenda_upcoming_count' => count($agendaUpcoming),
            'potensi' => [
                'total' => $potensiTotal,
                'active' => $potensiActive,
                'po_terbit' => $potensiPo,
                'batal' => $potensiBatal,
                'estimated_total' => $potensiEstTotal,
                'actual_po_total' => $potensiActualTotal,
                'conversion_rate' => $potensiTotal > 0 ? round(($potensiPo / $potensiTotal) * 100) : 0,
            ],
            'penagihan' => [
                'total' => $penagihanTotal,
                'waiting' => $penagihanWaiting,
                'partial' => $penagihanSebagian,
                'lunas' => $penagihanLunas,
                'overdue' => $penagihanOverdue,
                'billing_total' => $billingTotal,
                'paid_total' => $paidTotal,
                'collection_rate' => $billingTotal > 0 ? round(($paidTotal / $billingTotal) * 100) : ($penagihanTotal > 0 ? round(($penagihanLunas / $penagihanTotal) * 100) : 0),
            ],
            'rutin' => [
                'total' => $rutinTotal,
                'scheduled' => $rutinScheduled,
                'done' => $rutinDone,
                'overdue' => $rutinOverdue,
                'completion_rate' => $rutinTotal > 0 ? round(($rutinDone / $rutinTotal) * 100) : 0,
            ],
        ];

        $individuOverview = [
            'user_id' => $focusedUser->id,
            'name' => $focusedUser->name,
            'position' => $focusedUser->position?->name ?? 'Sales & Marketing',
            'areas' => $userAreas->map(fn ($a) => ['id' => $a->id, 'name' => $a->name, 'province' => $a->province ?? ''])->values(),
            'area_summary' => $userAreas->pluck('name')->implode(', ') ?: 'Belum diatur',
            'omzet_today' => $indOmzetToday,
            'omzet_period' => $indOmzetPeriod,
            'target_monthly' => $indTargetMonthly,
            'target_daily' => $indDailyTarget,
            'remaining_target' => max(0, $indTargetMonthly - $indOmzetPeriod),
            'month_pct' => $indPct,
            'daily_pct' => $indDailyTarget > 0 ? round(($indOmzetToday / $indDailyTarget) * 100) : 0,
            'transactions_today' => $indTodayTxSync > 0 ? $indTodayTxSync : $indTodayPoCount,
            'transactions_period' => $indPeriodTxSync > 0 ? $indPeriodTxSync : $indPeriodPoCount,
            'visits_today' => $indVisitsToday,
            'visits_period' => $indVisitsPeriod,
            'target_visits' => $indTargetVisits,
            'new_outlets_today' => $indNewOutletsToday,
            'new_outlets_period' => $indNewOutletsPeriod,
            'follow_up_active' => $indFollowUpActive,
            'activity_composition' => [
                'total' => $compKunjungan + $compFollowUp + $compPenawaran + $compTransaksi,
                'kunjungan' => $compKunjungan,
                'follow_up' => $compFollowUp,
                'penawaran' => $compPenawaran,
                'transaksi' => $compTransaksi,
            ],
            'kpi_bars' => [
                ['label' => 'Omzet Bulanan', 'pct' => min(100, $indPct), 'detail' => 'Rp ' . number_format($indOmzetPeriod, 0, ',', '.')],
                [
                    'label' => 'Kunjungan Outlet',
                    'pct' => $indTargetVisits > 0 ? min(100, round(($indVisitsPeriod / $indTargetVisits) * 100)) : ($indVisitsPeriod > 0 ? 100 : 0),
                    'detail' => $indVisitsPeriod . ($indTargetVisits > 0 ? ' / ' . $indTargetVisits : '') . ' Outlet',
                ],
                [
                    'label' => 'Outlet / Prospek Baru',
                    'pct' => $indVisitsPeriod > 0 ? min(100, round(($indNewOutletsPeriod / max(1, $indVisitsPeriod)) * 100)) : 0,
                    'detail' => $indNewOutletsPeriod . ' Outlet',
                ],
                [
                    'label' => 'Follow Up Selesai',
                    'pct' => $indFollowUpTotal > 0 ? round(($indFollowUpDone / $indFollowUpTotal) * 100) : 0,
                    'detail' => $indFollowUpDone . ' / ' . $indFollowUpTotal,
                ],
            ],
            'area_breakdown' => $areaBreakdown,
            'recent_activities' => $serializedPeriod
                ->filter(fn ($i) => (int) $i['user_id'] === $individuUserId)
                ->take(10)
                ->values(),
        ];

        $teamOverview = [
            'total_omzet' => $teamOmzetTotal,
            'total_target' => $teamTargetTotal,
            'team_pct' => $teamTargetTotal > 0 ? round(($teamOmzetTotal / $teamTargetTotal) * 100) : 0,
            'realisasi_hari_ini' => $teamTodayOmzet,
            'total_transactions' => $teamTxTotal,
            'total_visits' => $teamPeriodReports->count(),
            'new_outlets' => $teamPeriodReports->where('outlet_status', 'Prospek Baru')->count(),
            'trend_6_months' => $trend6Months,
            'contributions' => $contributions,
            'top_areas' => $topAreas,
        ];

        return Inertia::render('Marketing/Rekapan', [
            'dashboard' => $dashboard,
            'individu' => $individuOverview,
            'team' => $canViewAll ? $teamOverview : null,
            'trend7Days' => $trend7Days,
            'agenda' => [
                'overdue' => $agendaOverdue,
                'today' => $agendaToday,
                'upcoming' => $agendaUpcoming,
            ],
            'visitPlans' => $selectedDatePlans,
            'todayPlans' => $todayPlans,
            'planDate' => $planDate,
            'ucRequests' => $ucRequests,
            'managementNotes' => $canViewAll ? $managementNotes : [],
            'outlets' => $outlets,
            'potensiItems' => $potensiItems,
            'penagihanItems' => $penagihanItems,
            'rutinItems' => $rutinItems,
            'salesEvaluation' => $canViewAll
                ? $salesEvaluation
                : $salesEvaluation->filter(fn ($r) => (int) $r['user_id'] === (int) $user->id)->values(),
            'salesUsers' => $canViewAll
                ? $salesUsersCollection->map(fn ($u) => ['id' => $u->id, 'name' => $u->name])->values()
                : [],
            'canViewAll' => $canViewAll,
            'canEvaluate' => $canEvaluate,
            'filters' => [
                'user_id' => $canViewAll ? ($request->get('user_id') ?: '') : (string) $user->id,
                'period_mode' => $filters['period_mode'],
                'start_date' => $request->get('start_date') ?: '',
                'end_date' => $request->get('end_date') ?: '',
                'filter_month' => $request->get('filter_month') ?: '',
                'search' => $request->get('search') ?: '',
                'plan_date' => $planDate,
            ],
        ]);
    }

    public function storePlan(Request $request)
    {
        MarketingVisitPlan::ensureTableExists();

        $user = Auth::user();
        if (!$this->canAccess($user)) {
            abort(403, 'Akses ditolak.');
        }

        $validated = $request->validate([
            'outlet_name' => 'required|string|max:255',
            'outlet_id' => 'nullable|integer',
            'city' => 'nullable|string|max:120',
            'plan_date' => 'required|date',
            'plan_time' => 'nullable|string|max:10',
            'purpose' => 'nullable|string|max:255',
            'user_id' => 'nullable|integer|exists:users,id',
        ]);

        $ownerId = ($this->canViewAllSales($user) && !empty($validated['user_id']))
            ? (int) $validated['user_id']
            : (int) $user->id;

        $city = trim((string) ($validated['city'] ?? ''));
        if ($city === '' && !empty($validated['outlet_id'])) {
            $outlet = Outlet::with('marketingArea')->find($validated['outlet_id']);
            if ($outlet) {
                $city = (string) ($outlet->marketingArea?->name ?? $outlet->city ?? '');
            }
        }

        MarketingVisitPlan::create([
            'user_id' => $ownerId,
            'outlet_id' => $validated['outlet_id'] ?: null,
            'outlet_name' => trim($validated['outlet_name']),
            'city' => $city ?: null,
            'plan_date' => $validated['plan_date'],
            'plan_time' => $validated['plan_time'] ?: '09:00',
            'purpose' => trim((string) ($validated['purpose'] ?? '')) ?: null,
            'is_completed' => false,
        ]);

        return redirect()->back()->with('success', 'Rencana kunjungan berhasil ditambahkan.');
    }

    public function togglePlan(MarketingVisitPlan $plan)
    {
        MarketingVisitPlan::ensureTableExists();

        $user = Auth::user();
        if (!$this->canAccess($user)) {
            abort(403, 'Akses ditolak.');
        }
        if (!$this->canViewAllSales($user) && (int) $plan->user_id !== (int) $user->id) {
            abort(403, 'Anda hanya dapat mengubah rencana kunjungan Anda sendiri.');
        }

        $nextState = !$plan->is_completed;
        $plan->update([
            'is_completed' => $nextState,
            'completed_at' => $nextState ? now() : null,
        ]);

        return redirect()->back()->with('success', $nextState ? 'Rencana kunjungan ditandai selesai.' : 'Status rencana kunjungan dikembalikan.');
    }

    public function destroyPlan(MarketingVisitPlan $plan)
    {
        MarketingVisitPlan::ensureTableExists();

        $user = Auth::user();
        if (!$this->canAccess($user)) {
            abort(403, 'Akses ditolak.');
        }
        if (!$this->canViewAllSales($user) && (int) $plan->user_id !== (int) $user->id) {
            abort(403, 'Anda hanya dapat menghapus rencana kunjungan Anda sendiri.');
        }

        $plan->delete();

        return redirect()->back()->with('success', 'Rencana kunjungan berhasil dihapus.');
    }

    public function storeNote(Request $request)
    {
        MarketingManagementNote::ensureTableExists();

        $user = Auth::user();
        if (!$this->canAccess($user) || !$this->canViewAllSales($user)) {
            abort(403, 'Hanya manajemen atau admin yang dapat menambah catatan aksi manajemen.');
        }

        $validated = $request->validate([
            'note' => 'required|string|max:1000',
            'period_month' => 'nullable|regex:/^\d{4}-(0[1-9]|1[0-2])$/',
        ]);

        MarketingManagementNote::create([
            'period_month' => $validated['period_month'] ?: Carbon::today()->format('Y-m'),
            'user_id' => $user->id,
            'note' => trim($validated['note']),
            'is_done' => false,
        ]);

        return redirect()->back()->with('success', 'Catatan aksi manajemen berhasil ditambahkan.');
    }

    public function toggleNote(MarketingManagementNote $note)
    {
        MarketingManagementNote::ensureTableExists();

        $user = Auth::user();
        if (!$this->canAccess($user) || !$this->canViewAllSales($user)) {
            abort(403, 'Akses ditolak.');
        }

        $note->update(['is_done' => !$note->is_done]);

        return redirect()->back()->with('success', 'Status catatan manajemen diperbarui.');
    }

    public function destroyNote(MarketingManagementNote $note)
    {
        MarketingManagementNote::ensureTableExists();

        $user = Auth::user();
        if (!$this->canAccess($user) || !$this->canViewAllSales($user)) {
            abort(403, 'Akses ditolak.');
        }

        $note->delete();

        return redirect()->back()->with('success', 'Catatan manajemen berhasil dihapus.');
    }

    public function updateMonitoring(Request $request, MarketingDailyReport $report)
    {
        MarketingDailyReport::ensureRekapanColumnsExist();

        $user = Auth::user();
        if (!$this->canAccess($user)) {
            abort(403, 'Akses ditolak.');
        }
        if (!$this->canViewAllSales($user) && (int) $report->user_id !== (int) $user->id) {
            abort(403, 'Anda hanya dapat memperbarui kunjungan milik Anda sendiri.');
        }

        $validated = $request->validate([
            'result_category' => 'required|in:potensi_penjualan,penagihan,kunjungan_rutin',
            'po_status' => 'nullable|in:prospek,penawaran,negosiasi,po_terbit,batal',
            'estimated_value' => 'nullable|numeric|min:0',
            'actual_value' => 'nullable|numeric|min:0',
            'target_po_date' => 'nullable|date',
            'po_number' => 'nullable|string|max:100',
            'interested_products' => 'nullable|string|max:500',
            'billing_amount' => 'nullable|numeric|min:0',
            'paid_amount' => 'nullable|numeric|min:0',
            'promise_pay_date' => 'nullable|date',
            'payment_status' => 'nullable|in:menunggu,sebagian,lunas,lewat_janji',
            'follow_up_date' => 'nullable|date',
            'follow_up_plan' => 'nullable|string|max:1000',
            'follow_up_status' => 'nullable|in:terjadwal,selesai,jadwal_ulang',
            'monitoring_notes' => 'nullable|string|max:2000',
        ]);

        $category = $validated['result_category'];
        $update = [
            'result_category' => $category,
            'monitoring_notes' => $validated['monitoring_notes'] ?? $report->monitoring_notes,
        ];

        if ($category === MarketingDailyReport::CATEGORY_POTENSI) {
            $update['po_status'] = $validated['po_status'] ?: 'prospek';
            $update['estimated_value'] = $validated['estimated_value'] ?? $report->estimated_value;
            $update['actual_value'] = $validated['actual_value'] ?? $report->actual_value;
            $update['target_po_date'] = $validated['target_po_date'] ?? null;
            $update['po_number'] = $validated['po_number'] ?? null;
            if (array_key_exists('interested_products', $validated)) {
                $update['interested_products'] = $validated['interested_products'];
            }
        } elseif ($category === MarketingDailyReport::CATEGORY_PENAGIHAN) {
            $billingAmount = $validated['billing_amount'] ?? $report->billing_amount ?? 0;
            $paidAmount = $validated['paid_amount'] ?? $report->paid_amount ?? 0;
            $payStatus = $validated['payment_status'] ?: 'menunggu';
            if ($payStatus === 'lunas' && (float) $paidAmount <= 0 && (float) $billingAmount > 0) {
                $paidAmount = $billingAmount;
            }
            $update['billing_amount'] = $billingAmount;
            $update['paid_amount'] = $paidAmount;
            $update['promise_pay_date'] = $validated['promise_pay_date'] ?? null;
            $update['payment_status'] = $payStatus;
        } else {
            $update['follow_up_date'] = $validated['follow_up_date'] ?? null;
            $update['follow_up_plan'] = $validated['follow_up_plan'] ?? $report->follow_up_plan;
            $update['follow_up_status'] = $validated['follow_up_status'] ?: 'terjadwal';
        }

        $report->update($update);

        return redirect()->back()->with('success', 'Progres monitoring berhasil diperbarui.');
    }

    public function updateEvaluation(Request $request, MarketingDailyReport $report)
    {
        MarketingDailyReport::ensureRekapanColumnsExist();

        $user = Auth::user();
        if (!$this->canAccess($user) || !$this->canViewAllSales($user)) {
            abort(403, 'Hanya manajemen atau admin yang dapat mengisi catatan evaluasi.');
        }

        $validated = $request->validate([
            'management_evaluation' => 'nullable|string|max:2000',
        ]);

        $note = trim((string) ($validated['management_evaluation'] ?? ''));

        $report->update([
            'management_evaluation' => $note !== '' ? $note : null,
            'evaluated_by' => $note !== '' ? $user->id : null,
            'evaluated_at' => $note !== '' ? now() : null,
        ]);

        return redirect()->back()->with('success', 'Catatan evaluasi manajemen berhasil disimpan.');
    }

    public function exportPdf(Request $request)
    {
        MarketingDailyReport::ensureRekapanColumnsExist();

        $user = Auth::user();
        if (!$this->canAccess($user)) {
            return redirect()->route('dashboard')->with('error', 'Akses ditolak.');
        }

        [$headings, $rows, $title] = $this->buildExportPayload($request, $user);

        $paper = $request->query('paper', 'a4');
        $orientation = $request->query('orientation', 'landscape');
        $pdfPaper = $paper === 'f4' ? [0, 0, 609.4488, 935.433] : $paper;

        $pdf = Pdf::loadView('pdf.generic_table', [
            'title' => $title,
            'headings' => $headings,
            'rows' => $rows,
        ])->setPaper($pdfPaper, $orientation);

        $filename = str_replace(' ', '_', $title) . '.pdf';
        return $request->has('preview') ? $pdf->stream($filename) : $pdf->download($filename);
    }

    public function exportExcel(Request $request)
    {
        MarketingDailyReport::ensureRekapanColumnsExist();

        $user = Auth::user();
        if (!$this->canAccess($user)) {
            return redirect()->route('dashboard')->with('error', 'Akses ditolak.');
        }

        [$headings, $rows, $title] = $this->buildExportPayload($request, $user);
        $filename = str_replace(' ', '_', $title) . '.xlsx';

        if ($request->has('preview')) {
            return response(ExcelPreviewHelper::render(new GenericExport($rows, $headings)))
                ->header('Content-Type', 'text/html');
        }

        return Excel::download(new GenericExport($rows, $headings), $filename);
    }

    private function loadParsedSalesRows(string $fromDate, string $toDate, ?User $scopedUser = null): array
    {
        $out = [];
        try {
            if (Schema::hasTable('sync_logistik_data')) {
                $syncQuery = SyncLogistikData::select(['tanggal', 'nama_sales', 'pelanggan', 'grand_total', 'total']);
                if ($scopedUser && $scopedUser->isMarketingScopedUser()) {
                    $scopedUser->applySalesScope($syncQuery, 'nama_sales');
                }
                foreach ($syncQuery->get() as $row) {
                    $iso = $this->parseFlexibleDate($row->tanggal);
                    if (!$iso || $iso < $fromDate || $iso > $toDate) {
                        continue;
                    }
                    $amount = $this->parseAmount($row->grand_total ?: $row->total);
                    $out[] = [
                        'date' => $iso,
                        'sales_name' => (string) ($row->nama_sales ?? ''),
                        'customer' => (string) ($row->pelanggan ?? ''),
                        'amount' => $amount,
                    ];
                }
            }

            if (empty($out) && Schema::hasTable('logistic_reports')) {
                $lrQuery = LogisticReport::with('outlet:id,name')
                    ->whereDate('tanggal', '>=', $fromDate)
                    ->whereDate('tanggal', '<=', $toDate);
                if ($scopedUser && $scopedUser->isMarketingScopedUser()) {
                    $scopedUser->applySalesScope($lrQuery, 'nama_sales');
                }
                foreach ($lrQuery->get(['tanggal', 'nama_sales', 'outlet_id', 'total']) as $lr) {
                    $iso = $lr->tanggal ? Carbon::parse($lr->tanggal)->toDateString() : null;
                    if (!$iso) {
                        continue;
                    }
                    $out[] = [
                        'date' => $iso,
                        'sales_name' => (string) ($lr->nama_sales ?? ''),
                        'customer' => (string) ($lr->outlet?->name ?? ''),
                        'amount' => (float) ($lr->total ?? 0),
                    ];
                }
            }
        } catch (\Throwable $e) {
            return [];
        }

        return $out;
    }

    private function buildOutletCityMap(): array
    {
        $map = [];
        if (!Schema::hasTable('outlets')) {
            return $map;
        }
        try {
            $outlets = Outlet::with(['marketingArea:id,name', 'mappings:id,outlet_id,raw_name'])->get(['id', 'name', 'city', 'marketing_area_id']);
            foreach ($outlets as $o) {
                $city = mb_strtoupper(trim((string) ($o->marketingArea?->name ?? $o->city ?? '')));
                if ($city === '') {
                    continue;
                }
                $map[mb_strtoupper(trim((string) $o->name))] = $city;
                foreach ($o->mappings ?? [] as $m) {
                    if (!empty($m->raw_name)) {
                        $map[mb_strtoupper(trim((string) $m->raw_name))] = $city;
                    }
                }
            }
        } catch (\Throwable $e) {
            return [];
        }

        return $map;
    }

    private function parseFlexibleDate(?string $raw): ?string
    {
        $str = trim((string) $raw);
        if ($str === '') {
            return null;
        }
        if (preg_match('/^(\d{4})-(\d{2})-(\d{2})/', $str, $m)) {
            return "{$m[1]}-{$m[2]}-{$m[3]}";
        }
        if (preg_match('/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4})$/', $str, $m)) {
            $d = (int) $m[1];
            $mo = (int) $m[2];
            $y = (int) $m[3];
            if ($mo >= 1 && $mo <= 12 && $d >= 1 && $d <= 31) {
                return sprintf('%04d-%02d-%02d', $y, $mo, $d);
            }
        }
        $months = [
            'januari' => '01', 'jan' => '01',
            'februari' => '02', 'feb' => '02', 'pebruari' => '02',
            'maret' => '03', 'mar' => '03',
            'april' => '04', 'apr' => '04',
            'mei' => '05', 'may' => '05',
            'juni' => '06', 'jun' => '06',
            'juli' => '07', 'jul' => '07',
            'agustus' => '08', 'agu' => '08', 'ags' => '08', 'aug' => '08',
            'september' => '09', 'sep' => '09', 'sept' => '09',
            'oktober' => '10', 'okt' => '10', 'oct' => '10',
            'november' => '11', 'nov' => '11', 'nop' => '11',
            'desember' => '12', 'des' => '12', 'dec' => '12',
        ];
        $norm = strtolower(preg_replace('/[\-\/]+/', ' ', $str));
        if (preg_match('/^(\d{1,2})\s+([a-z]+)\s+(\d{4})/', $norm, $m) && isset($months[$m[2]])) {
            return sprintf('%04d-%s-%02d', (int) $m[3], $months[$m[2]], (int) $m[1]);
        }

        return null;
    }

    private function parseAmount($value): float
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

    private function buildExportPayload(Request $request, $user): array
    {
        $canViewAll = $this->canViewAllSales($user);
        $filters = $this->resolveFilters($request, $user, $canViewAll);
        $today = Carbon::today()->toDateString();

        $reports = $this->buildFilteredQuery($filters)
            ->with(['outlet:id,name', 'user:id,name', 'evaluator:id,name'])
            ->orderBy('visit_date', 'desc')
            ->get()
            ->filter(fn ($r) => ($r->activity_type ?: 'Kunjungan') === 'Kunjungan')
            ->values();

        $headings = [
            'No',
            'Tanggal',
            'Sales',
            'Outlet',
            'Jenis Hasil',
            'Status Monitoring',
            'Nilai Estimasi / Tagihan',
            'Realisasi PO / Bayar',
            'Jadwal / Target',
            'Catatan Progres',
            'Evaluasi Manajemen',
        ];

        $rows = $reports->map(function ($r, $idx) use ($today) {
            $item = $this->serializeReport($r, $today);
            $catLabel = match ($item['result_category']) {
                MarketingDailyReport::CATEGORY_POTENSI => 'Potensi Penjualan',
                MarketingDailyReport::CATEGORY_PENAGIHAN => 'Penagihan',
                default => 'Kunjungan Rutin',
            };
            $nominalPlan = $item['result_category'] === MarketingDailyReport::CATEGORY_PENAGIHAN
                ? $item['billing_amount']
                : $item['estimated_value'];
            $nominalReal = $item['result_category'] === MarketingDailyReport::CATEGORY_PENAGIHAN
                ? $item['paid_amount']
                : $item['actual_value'];

            return [
                $idx + 1,
                $item['visit_date'] ? Carbon::parse($item['visit_date'])->format('d/m/Y') : '-',
                $item['user_name'],
                $item['outlet_name'],
                $catLabel,
                $item['status_label'],
                $nominalPlan > 0 ? 'Rp ' . number_format($nominalPlan, 0, ',', '.') : '-',
                $nominalReal > 0 ? 'Rp ' . number_format($nominalReal, 0, ',', '.') : '-',
                $item['due_date'] ? Carbon::parse($item['due_date'])->format('d/m/Y') : '-',
                $item['monitoring_notes'] ?: ($item['follow_up_plan'] ?: ($item['visit_result'] ?: '-')),
                $item['management_evaluation'] ?: '-',
            ];
        });

        return [$headings, $rows, 'Rekapan Monitoring Marketing'];
    }

    private function canAccess($user): bool
    {
        if (!$user) {
            return false;
        }
        if ($user->isSuperAdminUser() || $user->isAdminUser()) {
            return true;
        }

        return FeatureToggle::userHasFeature($user, 'Rekapan Marketing');
    }

    private function canViewAllSales($user): bool
    {
        if (!$user) {
            return false;
        }
        if ($user->isSuperAdminUser() || $user->isAdminUser() || $user->isAdminMarketing()) {
            return true;
        }
        if ($user->isMarketingScopedUser()) {
            return false;
        }

        return false;
    }

    private function resolveFilters(Request $request, $user, bool $canViewAll): array
    {
        $userId = $canViewAll ? $request->get('user_id') : $user->id;
        $periodMode = $request->get('period_mode', 'bulanan');
        if (!in_array($periodMode, ['harian', 'mingguan', 'bulanan'], true)) {
            $periodMode = 'bulanan';
        }

        $startDate = $request->get('start_date');
        $endDate = $request->get('end_date');
        $filterMonth = $request->get('filter_month');
        $search = trim((string) ($request->get('search') ?? ''));

        $selectedMonth = ($filterMonth && preg_match('/^\d{4}-(0[1-9]|1[0-2])$/', $filterMonth))
            ? $filterMonth
            : Carbon::now()->format('Y-m');

        if ($filterMonth && preg_match('/^\d{4}-(0[1-9]|1[0-2])$/', $filterMonth)) {
            $startDate = $filterMonth . '-01';
            $endDate = Carbon::parse($startDate)->endOfMonth()->toDateString();
            $periodLabel = Carbon::parse($startDate)->locale('id')->translatedFormat('F Y');
        } elseif ($startDate || $endDate) {
            if ($startDate && !$endDate) {
                $endDate = $startDate;
            } elseif (!$startDate && $endDate) {
                $startDate = $endDate;
            } elseif ($startDate > $endDate) {
                [$startDate, $endDate] = [$endDate, $startDate];
            }
            $selectedMonth = substr($endDate, 0, 7);
            $periodLabel = Carbon::parse($startDate)->locale('id')->translatedFormat('d M Y')
                . ' s/d '
                . Carbon::parse($endDate)->locale('id')->translatedFormat('d M Y');
        } else {
            if ($periodMode === 'harian') {
                $startDate = Carbon::today()->toDateString();
                $endDate = $startDate;
                $periodLabel = Carbon::today()->locale('id')->translatedFormat('d F Y');
            } elseif ($periodMode === 'mingguan') {
                $startDate = Carbon::today()->startOfWeek()->toDateString();
                $endDate = Carbon::today()->endOfWeek()->toDateString();
                $periodLabel = Carbon::parse($startDate)->locale('id')->translatedFormat('d M')
                    . ' s/d '
                    . Carbon::parse($endDate)->locale('id')->translatedFormat('d M Y');
            } else {
                $startDate = Carbon::now()->startOfMonth()->toDateString();
                $endDate = Carbon::now()->endOfMonth()->toDateString();
                $periodLabel = Carbon::now()->locale('id')->translatedFormat('F Y');
            }
        }

        return [
            'user_id' => $userId ?: null,
            'period_mode' => $periodMode,
            'selected_month' => $selectedMonth,
            'start_date' => $startDate,
            'end_date' => $endDate,
            'search' => $search,
            'period_label' => $periodLabel,
        ];
    }

    private function buildFilteredQuery(array $filters)
    {
        $query = MarketingDailyReport::query();

        if (!empty($filters['user_id'])) {
            $query->where('user_id', $filters['user_id']);
        }
        if (!empty($filters['start_date'])) {
            $query->where('visit_date', '>=', $filters['start_date']);
        }
        if (!empty($filters['end_date'])) {
            $query->where('visit_date', '<=', $filters['end_date']);
        }
        if (!empty($filters['search'])) {
            $this->applySearch($query, $filters['search']);
        }

        return $query;
    }

    private function applySearch($query, string $search): void
    {
        $like = '%' . $search . '%';
        $query->where(function ($q) use ($like) {
            $q->where('pic_name', 'like', $like)
                ->orWhere('visit_result', 'like', $like)
                ->orWhere('interested_products', 'like', $like)
                ->orWhere('po_number', 'like', $like)
                ->orWhere('follow_up_plan', 'like', $like)
                ->orWhere('monitoring_notes', 'like', $like)
                ->orWhereHas('outlet', fn ($oq) => $oq->where('name', 'like', $like)->orWhere('city', 'like', $like))
                ->orWhereHas('user', fn ($uq) => $uq->where('name', 'like', $like));
        });
    }

    private function serializeReport(MarketingDailyReport $r, string $today): array
    {
        $category = $r->resolveResultCategory();
        $poStatus = $r->po_status ?: 'prospek';
        $paymentStatus = $r->payment_status ?: 'menunggu';
        $followUpStatus = $r->follow_up_status ?: 'terjadwal';

        $dueDate = null;
        $isClosed = false;
        $statusCode = '';
        $statusLabel = '';

        if ($category === MarketingDailyReport::CATEGORY_POTENSI) {
            $dueDate = $r->target_po_date ? Carbon::parse($r->target_po_date)->toDateString() : null;
            $isClosed = in_array($poStatus, ['po_terbit', 'batal'], true);
            $statusCode = $poStatus;
            $statusLabel = match ($poStatus) {
                'penawaran' => 'Penawaran',
                'negosiasi' => 'Negosiasi',
                'po_terbit' => 'PO Terbit',
                'batal' => 'Batal',
                default => 'Prospek',
            };
        } elseif ($category === MarketingDailyReport::CATEGORY_PENAGIHAN) {
            $dueDate = $r->promise_pay_date ? Carbon::parse($r->promise_pay_date)->toDateString() : null;
            $isClosed = $paymentStatus === 'lunas';
            $effectivePayStatus = (!$isClosed && $dueDate && $dueDate < $today && $paymentStatus === 'menunggu')
                ? 'lewat_janji'
                : $paymentStatus;
            $statusCode = $effectivePayStatus;
            $statusLabel = match ($effectivePayStatus) {
                'sebagian' => 'Bayar Sebagian',
                'lunas' => 'Lunas',
                'lewat_janji' => 'Lewat Janji',
                default => 'Menunggu Bayar',
            };
        } else {
            $dueDate = $r->follow_up_date ? Carbon::parse($r->follow_up_date)->toDateString() : null;
            $isClosed = $followUpStatus === 'selesai';
            $statusCode = $followUpStatus;
            $statusLabel = match ($followUpStatus) {
                'selesai' => 'Selesai',
                'jadwal_ulang' => 'Dijadwal Ulang',
                default => 'Terjadwal',
            };
        }

        $overdueDays = 0;
        if (!$isClosed && $dueDate && $dueDate < $today) {
            $overdueDays = (int) Carbon::parse($dueDate)->diffInDays(Carbon::parse($today));
        }

        return [
            'id' => $r->id,
            'user_id' => $r->user_id,
            'user_name' => $r->user?->name ?? 'Sales',
            'outlet_id' => $r->outlet_id,
            'outlet_name' => $r->outlet?->name ?? 'Outlet Umum',
            'outlet_city' => $r->outlet?->marketingArea?->name ?? ($r->outlet?->city ?? ''),
            'outlet_type' => $r->outlet_type ?: ($r->outlet?->type ?? ''),
            'outlet_status' => $r->outlet_status ?? '',
            'pic_name' => $r->pic_name ?? '',
            'pic_phone' => $r->pic_phone ?? '',
            'pic_position' => $r->pic_position ?? '',
            'visit_date' => $r->visit_date ? Carbon::parse($r->visit_date)->toDateString() : '',
            'visit_time' => $r->visit_time ? substr((string) $r->visit_time, 0, 5) : '',
            'visit_type' => $r->visit_type ?? '',
            'visit_result' => $r->visit_result ?? '',
            'issue_type' => $r->issue_type ?? '',
            'result_category' => $category,
            'po_status' => $poStatus,
            'target_po_date' => $r->target_po_date ? Carbon::parse($r->target_po_date)->toDateString() : '',
            'po_number' => $r->po_number ?? '',
            'interested_products' => $r->interested_products ?? '',
            'estimated_value' => (float) ($r->estimated_value ?? 0),
            'actual_value' => (float) ($r->actual_value ?? 0),
            'billing_amount' => (float) ($r->billing_amount ?? 0),
            'paid_amount' => (float) ($r->paid_amount ?? 0),
            'promise_pay_date' => $r->promise_pay_date ? Carbon::parse($r->promise_pay_date)->toDateString() : '',
            'payment_status' => $paymentStatus,
            'follow_up_date' => $r->follow_up_date ? Carbon::parse($r->follow_up_date)->toDateString() : '',
            'follow_up_plan' => $r->follow_up_plan ?? '',
            'follow_up_status' => $followUpStatus,
            'monitoring_notes' => $r->monitoring_notes ?? '',
            'management_evaluation' => $r->management_evaluation ?? '',
            'evaluator_name' => $r->evaluator?->name ?? '',
            'evaluated_at' => $r->evaluated_at ? Carbon::parse($r->evaluated_at)->toDateTimeString() : null,
            'due_date' => $dueDate,
            'is_closed' => $isClosed,
            'overdue_days' => $overdueDays,
            'status_code' => $statusCode,
            'status_label' => $statusLabel,
        ];
    }

    private function emptyEvaluationRow($userId, string $name, float $monthlyTarget = 0.0): array
    {
        return [
            'user_id' => $userId,
            'name' => $name,
            'monthly_target' => $monthlyTarget,
            'omzet' => 0.0,
            'transactions' => 0,
            'total_visits' => 0,
            'new_outlets' => 0,
            'potensi_total' => 0,
            'po_terbit' => 0,
            'estimated_total' => 0.0,
            'actual_po_total' => 0.0,
            'penagihan_total' => 0,
            'penagihan_lunas' => 0,
            'penagihan_overdue' => 0,
            'billing_total' => 0.0,
            'paid_total' => 0.0,
            'rutin_total' => 0,
            'follow_up_done' => 0,
            'follow_up_overdue' => 0,
            'evaluated_notes_count' => 0,
        ];
    }
}
