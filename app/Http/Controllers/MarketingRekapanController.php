<?php

namespace App\Http\Controllers;

use App\Exports\GenericExport;
use App\Helpers\ExcelPreviewHelper;
use App\Models\FeatureToggle;
use App\Models\MarketingDailyReport;
use App\Models\User;
use Barryvdh\DomPDF\Facade\Pdf;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Inertia\Inertia;
use Maatwebsite\Excel\Facades\Excel;

class MarketingRekapanController extends Controller
{
    public function index(Request $request)
    {
        MarketingDailyReport::ensureRekapanColumnsExist();

        $user = Auth::user();
        if (!$this->canAccess($user)) {
            return redirect()->route('dashboard')->with('error', 'Akses ditolak: Fitur Rekapan Marketing belum diaktifkan untuk akun Anda.');
        }

        $canViewAll = $this->canViewAllSales($user);
        $canEvaluate = $canViewAll;

        $filters = $this->resolveFilters($request, $user, $canViewAll);
        $today = Carbon::today()->toDateString();
        $weekAhead = Carbon::today()->addDays(7)->toDateString();

        $periodReports = $this->buildFilteredQuery($filters)
            ->with(['outlet:id,name,type,city', 'user:id,name', 'evaluator:id,name'])
            ->orderBy('visit_date', 'desc')
            ->orderBy('visit_time', 'desc')
            ->get();

        // Also fetch open/unfinished monitoring items regardless of visit_date so agenda & monitoring stay accurate across months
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
            ->with(['outlet:id,name,type,city', 'user:id,name', 'evaluator:id,name'])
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

        // Build Agenda Hari Ini, Terlambat & 7 Hari Ke Depan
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

        // Split 3 branches (use period + open active if no strict range filter, or exact period if filtered)
        $hasExplicitDateFilter = !empty($request->get('start_date'))
            || !empty($request->get('end_date'))
            || !empty($request->get('filter_month'));
        $monitoringSource = $hasExplicitDateFilter ? $serializedPeriod : $serializedAllActive;

        $potensiItems = $monitoringSource
            ->where('result_category', MarketingDailyReport::CATEGORY_POTENSI)
            ->values();
        $penagihanItems = $monitoringSource
            ->where('result_category', MarketingDailyReport::CATEGORY_PENAGIHAN)
            ->values();
        $rutinItems = $monitoringSource
            ->where('result_category', MarketingDailyReport::CATEGORY_RUTIN)
            ->values();

        // Dashboard metrics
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

        $dashboard = [
            'today' => $today,
            'period_label' => $filters['period_label'],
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

        // Evaluasi Manajemen per Sales
        $salesUsers = $canViewAll
            ? User::where('is_active', true)
                ->whereHas('roles', fn ($q) => $q->whereIn('name', ['Sales', 'sales', 'Marketing', 'marketing']))
                ->orderBy('name')
                ->get(['id', 'name'])
            : collect([['id' => $user->id, 'name' => $user->name]]);

        $evalMap = [];
        foreach ($salesUsers as $su) {
            $sid = is_array($su) ? $su['id'] : $su->id;
            $sname = is_array($su) ? $su['name'] : $su->name;
            $evalMap[$sid] = $this->emptyEvaluationRow($sid, $sname);
        }

        foreach ($monitoringSource as $item) {
            $sid = $item['user_id'];
            if (!isset($evalMap[$sid])) {
                $evalMap[$sid] = $this->emptyEvaluationRow($sid, $item['user_name']);
            }
            $row = &$evalMap[$sid];
            $row['total_visits']++;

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
            ->map(function ($row) {
                $row['po_rate'] = $row['potensi_total'] > 0 ? round(($row['po_terbit'] / $row['potensi_total']) * 100) : 0;
                $row['pay_rate'] = $row['billing_total'] > 0
                    ? round(($row['paid_total'] / $row['billing_total']) * 100)
                    : ($row['penagihan_total'] > 0 ? round(($row['penagihan_lunas'] / $row['penagihan_total']) * 100) : 0);
                $row['followup_rate'] = $row['rutin_total'] > 0 ? round(($row['follow_up_done'] / $row['rutin_total']) * 100) : 0;
                return $row;
            })
            ->sortByDesc('total_visits')
            ->values();

        return Inertia::render('Marketing/Rekapan', [
            'dashboard' => $dashboard,
            'agenda' => [
                'overdue' => $agendaOverdue,
                'today' => $agendaToday,
                'upcoming' => $agendaUpcoming,
            ],
            'potensiItems' => $potensiItems,
            'penagihanItems' => $penagihanItems,
            'rutinItems' => $rutinItems,
            'salesEvaluation' => $salesEvaluation,
            'salesUsers' => $salesUsers,
            'canViewAll' => $canViewAll,
            'canEvaluate' => $canEvaluate,
            'filters' => [
                'user_id' => $canViewAll ? ($request->get('user_id') ?: '') : (string) $user->id,
                'start_date' => $request->get('start_date') ?: '',
                'end_date' => $request->get('end_date') ?: '',
                'filter_month' => $request->get('filter_month') ?: '',
                'search' => $request->get('search') ?: '',
            ],
        ]);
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

        return FeatureToggle::userHasFeature($user, 'Rekap Marketing');
    }

    private function resolveFilters(Request $request, $user, bool $canViewAll): array
    {
        $userId = $canViewAll ? $request->get('user_id') : $user->id;
        $startDate = $request->get('start_date');
        $endDate = $request->get('end_date');
        $filterMonth = $request->get('filter_month');
        $search = trim((string) ($request->get('search') ?? ''));

        if ($filterMonth && preg_match('/^\d{4}-(0[1-9]|1[0-2])$/', $filterMonth)) {
            $startDate = $filterMonth . '-01';
            $endDate = Carbon::parse($startDate)->endOfMonth()->toDateString();
        } elseif ($startDate && !$endDate) {
            $endDate = $startDate;
        } elseif (!$startDate && $endDate) {
            $startDate = $endDate;
        } elseif ($startDate && $endDate && $startDate > $endDate) {
            [$startDate, $endDate] = [$endDate, $startDate];
        }

        if (!$startDate && !$endDate) {
            $startDate = Carbon::now()->startOfMonth()->toDateString();
            $endDate = Carbon::now()->endOfMonth()->toDateString();
            $periodLabel = Carbon::now()->locale('id')->translatedFormat('F Y');
        } else {
            $periodLabel = Carbon::parse($startDate)->locale('id')->translatedFormat('d M Y')
                . ' s/d '
                . Carbon::parse($endDate)->locale('id')->translatedFormat('d M Y');
        }

        return [
            'user_id' => $userId ?: null,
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
            'outlet_city' => $r->outlet?->city ?? '',
            'outlet_type' => $r->outlet_type ?: ($r->outlet?->type ?? ''),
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

    private function emptyEvaluationRow($userId, string $name): array
    {
        return [
            'user_id' => $userId,
            'name' => $name,
            'total_visits' => 0,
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
