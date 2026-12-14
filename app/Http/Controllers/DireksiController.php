<?php

namespace App\Http\Controllers;

use App\Helpers\CompanyKopHelper;
use App\Models\Company;
use App\Models\DireksiDraftItem;
use App\Models\DireksiPembandingItem;
use App\Models\DireksiRequest;
use App\Models\DireksiRequestItem;
use App\Models\DireksiRequestLog;
use App\Models\FeatureToggle;
use App\Models\Outlet;
use App\Models\Provider;
use Barryvdh\DomPDF\Facade\Pdf;
use Carbon\Carbon;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Schema;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;

class DireksiController extends Controller
{
    public const SECTION_LABELS = [
        '01' => '01 Trading Cash',
        '02' => '02 Pembayaran Hutang Penyedia',
        '03' => '03 Pembayaran Hutang Ekspedisi',
        '04' => '04 Kebutuhan Operasional',
        '05' => '05 Pengajuan CN',
        '06' => '06 Pengeluaran Pabrikan',
    ];

    public const DEFAULT_OPERASIONAL_GROUPS = [
        'PEMELIHARAAN KENDARAAN DAN ASET',
        'LEGAL DAN PROFESIONAL',
    ];

    /**
     * Auto-heal database tables, columns, and fail-closed feature toggles so
     * shared hosting works without manual SQL imports.
     */
    public static function ensureTablesExist(): void
    {
        static $ensured = false;
        if ($ensured) {
            return;
        }
        $ensured = true;

        try {
            if (!Schema::hasTable('direksi_requests')) {
                Schema::create('direksi_requests', function (Blueprint $table) {
                    $table->id();
                    $table->unsignedBigInteger('company_id')->nullable()->index();
                    $table->string('company_name');
                    $table->date('request_date')->index();
                    $table->decimal('current_balance', 18, 2)->default(0);
                    $table->text('requester_notes')->nullable();
                    $table->text('direksi_notes')->nullable();
                    $table->string('status', 30)->default('pending')->index();
                    $table->decimal('total_trading_cash', 18, 2)->default(0);
                    $table->decimal('total_hutang_penyedia', 18, 2)->default(0);
                    $table->decimal('total_hutang_ekspedisi', 18, 2)->default(0);
                    $table->decimal('total_operasional', 18, 2)->default(0);
                    $table->decimal('total_cn', 18, 2)->default(0);
                    $table->decimal('total_pabrikan', 18, 2)->default(0);
                    $table->decimal('grand_total', 18, 2)->default(0);
                    $table->decimal('total_approved', 18, 2)->default(0);
                    $table->decimal('remaining_balance', 18, 2)->default(0);
                    $table->unsignedBigInteger('created_by')->nullable()->index();
                    $table->unsignedBigInteger('updated_by')->nullable();
                    $table->unsignedBigInteger('last_reviewed_by')->nullable();
                    $table->timestamp('last_reviewed_at')->nullable();
                    $table->timestamps();
                });
            } else {
                Schema::table('direksi_requests', function (Blueprint $table) {
                    if (!Schema::hasColumn('direksi_requests', 'direksi_notes')) {
                        $table->text('direksi_notes')->nullable()->after('requester_notes');
                    }
                    if (!Schema::hasColumn('direksi_requests', 'total_approved')) {
                        $table->decimal('total_approved', 18, 2)->default(0)->after('grand_total');
                    }
                    if (!Schema::hasColumn('direksi_requests', 'remaining_balance')) {
                        $table->decimal('remaining_balance', 18, 2)->default(0)->after('total_approved');
                    }
                    if (!Schema::hasColumn('direksi_requests', 'last_reviewed_by')) {
                        $table->unsignedBigInteger('last_reviewed_by')->nullable()->after('updated_by');
                    }
                    if (!Schema::hasColumn('direksi_requests', 'last_reviewed_at')) {
                        $table->timestamp('last_reviewed_at')->nullable()->after('last_reviewed_by');
                    }
                });
            }

            if (!Schema::hasTable('direksi_draft_items')) {
                Schema::create('direksi_draft_items', function (Blueprint $table) {
                    $table->id();
                    $table->string('source_module', 30)->index();
                    $table->string('section_code', 10)->index();
                    $table->string('status', 20)->default('draft')->index();
                    $table->unsignedBigInteger('direksi_request_id')->nullable()->index();
                    $table->timestamp('submitted_at')->nullable();
                    $table->date('item_date')->nullable();
                    $table->string('outlet_name')->nullable();
                    $table->string('product_name')->nullable();
                    $table->decimal('qty', 15, 2)->nullable();
                    $table->string('unit', 50)->nullable();
                    $table->string('provider_name')->nullable();
                    $table->decimal('total_debt', 18, 2)->nullable();
                    $table->decimal('invoice_value', 18, 2)->nullable();
                    $table->string('payment_method', 30)->nullable();
                    $table->decimal('requested_amount', 18, 2)->default(0);
                    $table->text('description')->nullable();
                    $table->unsignedBigInteger('created_by')->nullable()->index();
                    $table->unsignedBigInteger('updated_by')->nullable();
                    $table->timestamps();
                });
            }

            if (!Schema::hasTable('direksi_request_items')) {
                Schema::create('direksi_request_items', function (Blueprint $table) {
                    $table->id();
                    $table->unsignedBigInteger('direksi_request_id')->index();
                    $table->string('section_code', 10)->index();
                    $table->integer('sort_order')->default(0);
                    $table->unsignedBigInteger('source_draft_id')->nullable()->index();
                    $table->string('source_module', 30)->nullable();
                    $table->date('item_date')->nullable();
                    $table->string('outlet_name')->nullable();
                    $table->string('product_name')->nullable();
                    $table->decimal('qty', 15, 2)->nullable();
                    $table->string('unit', 50)->nullable();
                    $table->string('provider_name')->nullable();
                    $table->string('group_name')->nullable();
                    $table->text('description')->nullable();
                    $table->decimal('total_debt', 18, 2)->nullable();
                    $table->decimal('invoice_value', 18, 2)->nullable();
                    $table->string('payment_method', 30)->nullable();
                    $table->decimal('dp_amount', 18, 2)->nullable();
                    $table->decimal('settlement_amount', 18, 2)->nullable();
                    $table->decimal('requested_amount', 18, 2)->default(0);
                    $table->string('approval_status', 20)->default('pending');
                    $table->decimal('approved_amount', 18, 2)->default(0);
                    $table->text('direksi_note')->nullable();
                    $table->unsignedBigInteger('approved_by')->nullable();
                    $table->timestamp('approved_at')->nullable();
                    $table->timestamps();

                    $table->foreign('direksi_request_id')
                        ->references('id')
                        ->on('direksi_requests')
                        ->onDelete('cascade');
                });
            } else {
                Schema::table('direksi_request_items', function (Blueprint $table) {
                    if (!Schema::hasColumn('direksi_request_items', 'direksi_note')) {
                        $table->text('direksi_note')->nullable()->after('approved_amount');
                    }
                    if (!Schema::hasColumn('direksi_request_items', 'source_draft_id')) {
                        $table->unsignedBigInteger('source_draft_id')->nullable()->after('sort_order');
                    }
                });
            }

            if (!Schema::hasTable('direksi_pembanding_items')) {
                Schema::create('direksi_pembanding_items', function (Blueprint $table) {
                    $table->id();
                    $table->string('type', 20)->index();
                    $table->string('party_name')->index();
                    $table->string('normalized_name')->index();
                    $table->date('invoice_date')->nullable();
                    $table->string('invoice_number')->nullable();
                    $table->decimal('invoice_value', 18, 2)->default(0);
                    $table->decimal('amount', 18, 2)->default(0);
                    $table->text('notes')->nullable();
                    $table->unsignedBigInteger('created_by')->nullable();
                    $table->unsignedBigInteger('updated_by')->nullable();
                    $table->timestamps();
                });
            }

            if (!Schema::hasTable('direksi_request_logs')) {
                Schema::create('direksi_request_logs', function (Blueprint $table) {
                    $table->id();
                    $table->unsignedBigInteger('direksi_request_id')->index();
                    $table->unsignedBigInteger('user_id')->nullable();
                    $table->string('user_name')->nullable();
                    $table->string('action', 60);
                    $table->text('summary');
                    $table->timestamp('created_at')->useCurrent();

                    $table->foreign('direksi_request_id')
                        ->references('id')
                        ->on('direksi_requests')
                        ->onDelete('cascade');
                });
            }

            FeatureToggle::ensureAllFeaturesExist();
        } catch (\Throwable $e) {
            Log::error('DireksiController::ensureTablesExist error: ' . $e->getMessage());
        }
    }

    private function requireStrictFeature(Request $request, string $featureName): void
    {
        self::ensureTablesExist();
        if (!FeatureToggle::userHasFeatureStrict($request->user(), $featureName)) {
            abort(403, 'Anda tidak memiliki izin mengakses fitur ' . $featureName . '.');
        }
    }

    private function requireAnyStrictFeature(Request $request, array $featureNames): void
    {
        self::ensureTablesExist();
        foreach ($featureNames as $name) {
            if (FeatureToggle::userHasFeatureStrict($request->user(), $name)) {
                return;
            }
        }
        abort(403, 'Anda tidak memiliki izin mengakses halaman ini.');
    }

    private function getAccessibleCompanies($user)
    {
        $query = Company::select('id', 'name', 'logo', 'address')->orderBy('name');
        if ($user && is_array($user->allowed_companies) && count($user->allowed_companies) > 0) {
            $ids = array_values(array_filter(array_map('intval', $user->allowed_companies)));
            if (!empty($ids)) {
                $query->whereIn('id', $ids);
            }
        }
        return $query->get();
    }

    private function getAccessibleCompanyIds($user): ?array
    {
        if ($user && is_array($user->allowed_companies) && count($user->allowed_companies) > 0) {
            $ids = array_values(array_filter(array_map('intval', $user->allowed_companies)));
            return !empty($ids) ? $ids : null;
        }
        return null;
    }

    private function assertCompanyAccess($user, ?int $companyId): void
    {
        if ($companyId === null) {
            return;
        }
        $allowedIds = $this->getAccessibleCompanyIds($user);
        if ($allowedIds !== null && !in_array($companyId, $allowedIds, true)) {
            abort(403, 'Anda tidak memiliki akses ke perusahaan tersebut.');
        }
    }

    private function buildPembandingMaps(): array
    {
        $all = DireksiPembandingItem::orderBy('party_name')
            ->orderByDesc('invoice_date')
            ->orderByDesc('id')
            ->get();

        $hutang = [];
        $cn = [];

        foreach ($all as $row) {
            $norm = $row->normalized_name ?: DireksiPembandingItem::normalizePartyName($row->party_name);
            if ($norm === '') {
                continue;
            }

            if ($row->type === 'hutang') {
                if (!isset($hutang[$norm])) {
                    $hutang[$norm] = [
                        'normalized_name' => $norm,
                        'party_name' => $row->party_name,
                        'total_amount' => 0.0,
                        'invoice_count' => 0,
                        'items' => [],
                    ];
                }
                $hutang[$norm]['total_amount'] += (float) $row->amount;
                $hutang[$norm]['invoice_count']++;
                $hutang[$norm]['items'][] = [
                    'id' => $row->id,
                    'party_name' => $row->party_name,
                    'invoice_date' => $row->invoice_date?->format('Y-m-d'),
                    'invoice_number' => $row->invoice_number,
                    'amount' => (float) $row->amount,
                    'notes' => $row->notes,
                ];
            } elseif ($row->type === 'cn') {
                if (!isset($cn[$norm])) {
                    $cn[$norm] = [
                        'normalized_name' => $norm,
                        'party_name' => $row->party_name,
                        'total_invoice_value' => 0.0,
                        'total_amount' => 0.0,
                        'invoice_count' => 0,
                        'items' => [],
                    ];
                }
                $cn[$norm]['total_invoice_value'] += (float) $row->invoice_value;
                $cn[$norm]['total_amount'] += (float) $row->amount;
                $cn[$norm]['invoice_count']++;
                $cn[$norm]['items'][] = [
                    'id' => $row->id,
                    'party_name' => $row->party_name,
                    'invoice_date' => $row->invoice_date?->format('Y-m-d'),
                    'invoice_number' => $row->invoice_number,
                    'invoice_value' => (float) $row->invoice_value,
                    'amount' => (float) $row->amount,
                    'notes' => $row->notes,
                ];
            }
        }

        return [
            'hutang' => $hutang,
            'cn' => $cn,
        ];
    }

    private function resolveHutangTotal(?string $providerName, ?float $fallbackManual, array $hutangMap): float
    {
        $norm = DireksiPembandingItem::normalizePartyName($providerName);
        if ($norm !== '' && isset($hutangMap[$norm])) {
            return (float) $hutangMap[$norm]['total_amount'];
        }
        return max(0.0, (float) ($fallbackManual ?? 0));
    }

    private function recordLog(DireksiRequest $requestModel, $user, string $action, string $summary): void
    {
        DireksiRequestLog::create([
            'direksi_request_id' => $requestModel->id,
            'user_id' => $user?->id,
            'user_name' => $user?->name ?? 'Pengguna',
            'action' => $action,
            'summary' => $summary,
            'created_at' => now(),
        ]);
    }

    private function formatRp(float $amount): string
    {
        return 'Rp ' . number_format($amount, 0, ',', '.');
    }

    private function parseAmount($val): float
    {
        if ($val === null || $val === '') {
            return 0.0;
        }
        if (is_numeric($val)) {
            return (float) $val;
        }
        $clean = preg_replace('/[^0-9.-]/', '', str_replace(['Rp', ' ', '.'], '', (string) $val));
        return is_numeric($clean) ? (float) $clean : 0.0;
    }

    private function describeItem(DireksiRequestItem $item): string
    {
        $section = self::SECTION_LABELS[$item->section_code] ?? $item->section_code;
        $label = match ($item->section_code) {
            '01' => trim(($item->outlet_name ?: '') . ' - ' . ($item->product_name ?: $item->provider_name ?: 'Item')),
            '02', '03', '06' => $item->provider_name ?: 'Penyedia',
            '04' => trim(($item->group_name ? '[' . $item->group_name . '] ' : '') . ($item->description ?: 'Operasional')),
            '05' => $item->outlet_name ?: 'CN',
            default => 'Item #' . $item->id,
        };
        return "{$section}: {$label}";
    }

    // =========================================================================
    // 1. PENGAJUAN DIREKSI (LIST, CREATE, STORE, SHOW, EDIT, UPDATE, DESTROY)
    // =========================================================================

    public function pengajuanIndex(Request $request)
    {
        $this->requireStrictFeature($request, 'Pengajuan Direksi');

        $user = $request->user();
        $allowedCompanyIds = $this->getAccessibleCompanyIds($user);

        $baseQuery = DireksiRequest::with(['creator:id,name', 'company:id,name'])
            ->withCount([
                'items as total_items_count',
                'items as approved_items_count' => fn($q) => $q->whereIn('approval_status', ['approved', 'partial']),
            ]);

        if ($allowedCompanyIds !== null) {
            $baseQuery->where(function ($q) use ($allowedCompanyIds) {
                $q->whereIn('company_id', $allowedCompanyIds)
                    ->orWhereNull('company_id');
            });
        }

        $statusCounts = [
            'all' => (clone $baseQuery)->count(),
            'pending' => (clone $baseQuery)->where('status', 'pending')->count(),
            'partial' => (clone $baseQuery)->where('status', 'partial')->count(),
            'approved' => (clone $baseQuery)->where('status', 'approved')->count(),
        ];

        $query = clone $baseQuery;

        $status = $request->query('status', 'all');
        if (in_array($status, ['pending', 'partial', 'approved'], true)) {
            $query->where('status', $status);
        }

        if ($request->filled('company_id')) {
            $query->where('company_id', (int) $request->query('company_id'));
        }

        if ($request->filled('month')) {
            $month = (string) $request->query('month');
            if (preg_match('/^\d{4}-\d{2}$/', $month)) {
                $query->whereYear('request_date', substr($month, 0, 4))
                    ->whereMonth('request_date', substr($month, 5, 2));
            }
        }

        if ($request->filled('search')) {
            $s = trim((string) $request->query('search'));
            $query->where(function ($q) use ($s) {
                $q->where('company_name', 'like', "%{$s}%")
                    ->orWhere('requester_notes', 'like', "%{$s}%")
                    ->orWhere('direksi_notes', 'like', "%{$s}%")
                    ->orWhereHas('creator', fn($uq) => $uq->where('name', 'like', "%{$s}%"))
                    ->orWhereHas('items', function ($iq) use ($s) {
                        $iq->where('outlet_name', 'like', "%{$s}%")
                            ->orWhere('provider_name', 'like', "%{$s}%")
                            ->orWhere('product_name', 'like', "%{$s}%")
                            ->orWhere('description', 'like', "%{$s}%");
                    });
            });
        }

        $requests = $query->orderByDesc('request_date')
            ->orderByDesc('id')
            ->get()
            ->map(function (DireksiRequest $r) {
                return [
                    'id' => $r->id,
                    'company_id' => $r->company_id,
                    'company_name' => $r->company_name,
                    'request_date' => $r->request_date?->format('Y-m-d'),
                    'current_balance' => (float) $r->current_balance,
                    'grand_total' => (float) $r->grand_total,
                    'total_approved' => (float) $r->total_approved,
                    'remaining_balance' => (float) $r->remaining_balance,
                    'status' => $r->status,
                    'requester_notes' => $r->requester_notes,
                    'direksi_notes' => $r->direksi_notes,
                    'creator_name' => $r->creator?->name ?? '-',
                    'total_items_count' => (int) $r->total_items_count,
                    'approved_items_count' => (int) $r->approved_items_count,
                    'can_modify' => (int) $r->approved_items_count === 0,
                    'created_at' => $r->created_at?->toIso8601String(),
                ];
            })
            ->values();

        $purchaseDraftCount = DireksiDraftItem::where('source_module', 'purchase')
            ->where('status', 'draft')
            ->count();

        $marketingDraftCount = DireksiDraftItem::where('source_module', 'marketing_support')
            ->where('status', 'draft')
            ->count();

        return Inertia::render('Direksi/PengajuanIndex', [
            'requests' => $requests,
            'statusCounts' => $statusCounts,
            'companies' => $this->getAccessibleCompanies($user),
            'filters' => [
                'status' => $status,
                'company_id' => $request->query('company_id', ''),
                'month' => $request->query('month', ''),
                'search' => $request->query('search', ''),
            ],
            'draftCounts' => [
                'purchase' => $purchaseDraftCount,
                'marketing_support' => $marketingDraftCount,
            ],
            'access' => [
                'purchase' => FeatureToggle::userHasFeatureStrict($user, 'Purchase Direksi'),
                'marketing_support' => FeatureToggle::userHasFeatureStrict($user, 'Marketing Support Direksi'),
                'pembanding' => FeatureToggle::userHasFeatureStrict($user, 'Pengajuan Direksi'),
            ],
        ]);
    }

    public function create(Request $request)
    {
        $this->requireStrictFeature($request, 'Pengajuan Direksi');

        $user = $request->user();
        $pembanding = $this->buildPembandingMaps();

        $drafts = DireksiDraftItem::with('creator:id,name')
            ->where('status', 'draft')
            ->orderBy('section_code')
            ->orderByDesc('id')
            ->get()
            ->map(fn($d) => $this->serializeDraftForChecklist($d, $pembanding['hutang']))
            ->values();

        return Inertia::render('Direksi/PengajuanForm', [
            'mode' => 'create',
            'direksiRequest' => null,
            'companies' => $this->getAccessibleCompanies($user),
            'availableDrafts' => $drafts,
            'pembandingHutang' => $pembanding['hutang'],
            'pembandingCn' => $pembanding['cn'],
            'providerNames' => Provider::orderBy('name')->pluck('name')->values(),
            'outletNames' => Outlet::orderBy('name')->pluck('name')->values(),
            'defaultOperasionalGroups' => self::DEFAULT_OPERASIONAL_GROUPS,
        ]);
    }

    public function store(Request $request)
    {
        $this->requireStrictFeature($request, 'Pengajuan Direksi');

        $user = $request->user();
        $validated = $this->validatePengajuanPayload($request);
        $company = Company::findOrFail((int) $validated['company_id']);
        $this->assertCompanyAccess($user, (int) $company->id);

        $pembanding = $this->buildPembandingMaps();
        $normalizedItems = $this->normalizeSubmittedItems($validated['items'], $pembanding['hutang']);

        if (empty($normalizedItems)) {
            throw ValidationException::withMessages([
                'items' => 'Minimal masukkan satu baris item pada salah satu seksi anggaran.',
            ]);
        }

        $draftIds = array_values(array_unique(array_filter(array_map(
            fn($it) => !empty($it['source_draft_id']) ? (int) $it['source_draft_id'] : null,
            $normalizedItems
        ))));

        $direksiRequest = DB::transaction(function () use ($validated, $company, $user, $normalizedItems, $draftIds) {
            if (!empty($draftIds)) {
                $lockedDrafts = DireksiDraftItem::whereIn('id', $draftIds)
                    ->lockForUpdate()
                    ->get()
                    ->keyBy('id');

                foreach ($draftIds as $did) {
                    if (!isset($lockedDrafts[$did]) || $lockedDrafts[$did]->status !== 'draft') {
                        throw ValidationException::withMessages([
                            'items' => 'Sebagian item draft sudah terpakai oleh pengajuan lain. Muat ulang halaman lalu coba lagi.',
                        ]);
                    }
                }
            }

            $req = DireksiRequest::create([
                'company_id' => $company->id,
                'company_name' => $company->name,
                'request_date' => $validated['request_date'],
                'current_balance' => (float) $validated['current_balance'],
                'requester_notes' => $validated['requester_notes'] ?? null,
                'status' => 'pending',
                'created_by' => $user->id,
                'updated_by' => $user->id,
            ]);

            foreach ($normalizedItems as $index => $itemData) {
                DireksiRequestItem::create(array_merge($itemData, [
                    'direksi_request_id' => $req->id,
                    'sort_order' => $index,
                    'approval_status' => 'pending',
                    'approved_amount' => 0,
                ]));
            }

            if (!empty($draftIds)) {
                DireksiDraftItem::whereIn('id', $draftIds)->update([
                    'status' => 'submitted',
                    'direksi_request_id' => $req->id,
                    'submitted_at' => now(),
                    'updated_by' => $user->id,
                ]);
            }

            $req->recalculateTotals();
            $this->recordLog(
                $req,
                $user,
                'created',
                'Membuat pengajuan anggaran ' . $company->name . ' (' . count($normalizedItems) . ' item, total ' . $this->formatRp((float) $req->grand_total) . ').'
            );

            return $req;
        });

        return redirect()
            ->route('direksi.pengajuan.show', $direksiRequest->id)
            ->with('success', 'Pengajuan anggaran berhasil dikirim ke Direksi.');
    }

    public function pengajuanShow(Request $request, int $id)
    {
        $this->requireStrictFeature($request, 'Pengajuan Direksi');

        $user = $request->user();
        $direksiRequest = DireksiRequest::with(['items', 'logs', 'creator:id,name', 'reviewer:id,name', 'company:id,name'])
            ->findOrFail($id);

        $this->assertCompanyAccess($user, $direksiRequest->company_id ? (int) $direksiRequest->company_id : null);

        $pembanding = $this->buildPembandingMaps();

        return Inertia::render('Direksi/PengajuanShow', [
            'direksiRequest' => $this->serializeRequestDetail($direksiRequest, $pembanding['hutang']),
            'pembandingHutang' => $pembanding['hutang'],
            'pembandingCn' => $pembanding['cn'],
        ]);
    }

    public function edit(Request $request, int $id)
    {
        $this->requireStrictFeature($request, 'Pengajuan Direksi');

        $user = $request->user();
        $direksiRequest = DireksiRequest::with('items')->findOrFail($id);
        $this->assertCompanyAccess($user, $direksiRequest->company_id ? (int) $direksiRequest->company_id : null);

        if ($direksiRequest->hasAnyApprovedItem()) {
            return redirect()
                ->route('direksi.pengajuan.show', $direksiRequest->id)
                ->with('error', 'Pengajuan tidak dapat diedit karena sudah ada item yang disetujui Direksi.');
        }

        $pembanding = $this->buildPembandingMaps();

        $drafts = DireksiDraftItem::with('creator:id,name')
            ->where(function ($q) use ($direksiRequest) {
                $q->where('status', 'draft')
                    ->orWhere('direksi_request_id', $direksiRequest->id);
            })
            ->orderBy('section_code')
            ->orderByDesc('id')
            ->get()
            ->map(fn($d) => $this->serializeDraftForChecklist($d, $pembanding['hutang']))
            ->values();

        return Inertia::render('Direksi/PengajuanForm', [
            'mode' => 'edit',
            'direksiRequest' => $this->serializeRequestDetail($direksiRequest, $pembanding['hutang']),
            'companies' => $this->getAccessibleCompanies($user),
            'availableDrafts' => $drafts,
            'pembandingHutang' => $pembanding['hutang'],
            'pembandingCn' => $pembanding['cn'],
            'providerNames' => Provider::orderBy('name')->pluck('name')->values(),
            'outletNames' => Outlet::orderBy('name')->pluck('name')->values(),
            'defaultOperasionalGroups' => self::DEFAULT_OPERASIONAL_GROUPS,
        ]);
    }

    public function update(Request $request, int $id)
    {
        $this->requireStrictFeature($request, 'Pengajuan Direksi');

        $user = $request->user();
        $validated = $this->validatePengajuanPayload($request);
        $company = Company::findOrFail((int) $validated['company_id']);
        $this->assertCompanyAccess($user, (int) $company->id);

        $pembanding = $this->buildPembandingMaps();
        $normalizedItems = $this->normalizeSubmittedItems($validated['items'], $pembanding['hutang']);

        if (empty($normalizedItems)) {
            throw ValidationException::withMessages([
                'items' => 'Minimal masukkan satu baris item pada salah satu seksi anggaran.',
            ]);
        }

        $newDraftIds = array_values(array_unique(array_filter(array_map(
            fn($it) => !empty($it['source_draft_id']) ? (int) $it['source_draft_id'] : null,
            $normalizedItems
        ))));

        DB::transaction(function () use ($id, $validated, $company, $user, $normalizedItems, $newDraftIds) {
            $req = DireksiRequest::where('id', $id)->lockForUpdate()->firstOrFail();
            $this->assertCompanyAccess($user, $req->company_id ? (int) $req->company_id : null);

            if ($req->hasAnyApprovedItem()) {
                throw ValidationException::withMessages([
                    'items' => 'Pengajuan sudah memiliki item yang disetujui Direksi sehingga tidak dapat diubah.',
                ]);
            }

            $existingDraftIds = DireksiDraftItem::where('direksi_request_id', $req->id)
                ->lockForUpdate()
                ->pluck('id')
                ->map(fn($v) => (int) $v)
                ->all();

            if (!empty($newDraftIds)) {
                $lockedNew = DireksiDraftItem::whereIn('id', $newDraftIds)
                    ->lockForUpdate()
                    ->get()
                    ->keyBy('id');

                foreach ($newDraftIds as $did) {
                    if (!isset($lockedNew[$did])) {
                        throw ValidationException::withMessages([
                            'items' => 'Salah satu item draft tidak ditemukan.',
                        ]);
                    }
                    $d = $lockedNew[$did];
                    $isAvailable = $d->status === 'draft' || (int) $d->direksi_request_id === (int) $req->id;
                    if (!$isAvailable) {
                        throw ValidationException::withMessages([
                            'items' => 'Sebagian item draft sudah terpakai oleh pengajuan lain. Muat ulang halaman lalu coba lagi.',
                        ]);
                    }
                }
            }

            // Release drafts that were unchecked during edit
            $releasedIds = array_values(array_diff($existingDraftIds, $newDraftIds));
            if (!empty($releasedIds)) {
                DireksiDraftItem::whereIn('id', $releasedIds)->update([
                    'status' => 'draft',
                    'direksi_request_id' => null,
                    'submitted_at' => null,
                    'updated_by' => $user->id,
                ]);
            }

            $req->update([
                'company_id' => $company->id,
                'company_name' => $company->name,
                'request_date' => $validated['request_date'],
                'current_balance' => (float) $validated['current_balance'],
                'requester_notes' => $validated['requester_notes'] ?? null,
                'updated_by' => $user->id,
            ]);

            $req->items()->delete();
            foreach ($normalizedItems as $index => $itemData) {
                DireksiRequestItem::create(array_merge($itemData, [
                    'direksi_request_id' => $req->id,
                    'sort_order' => $index,
                    'approval_status' => 'pending',
                    'approved_amount' => 0,
                ]));
            }

            if (!empty($newDraftIds)) {
                DireksiDraftItem::whereIn('id', $newDraftIds)->update([
                    'status' => 'submitted',
                    'direksi_request_id' => $req->id,
                    'submitted_at' => now(),
                    'updated_by' => $user->id,
                ]);
            }

            $req->recalculateTotals();
            $this->recordLog(
                $req,
                $user,
                'updated',
                'Memperbarui pengajuan anggaran (' . count($normalizedItems) . ' item, total ' . $this->formatRp((float) $req->grand_total) . ').'
            );
        });

        return redirect()
            ->route('direksi.pengajuan.show', $id)
            ->with('success', 'Pengajuan anggaran berhasil diperbarui.');
    }

    public function destroy(Request $request, int $id)
    {
        $this->requireStrictFeature($request, 'Pengajuan Direksi');

        $user = $request->user();

        DB::transaction(function () use ($id, $user) {
            $req = DireksiRequest::where('id', $id)->lockForUpdate()->firstOrFail();
            $this->assertCompanyAccess($user, $req->company_id ? (int) $req->company_id : null);

            if ($req->hasAnyApprovedItem()) {
                throw ValidationException::withMessages([
                    'request' => 'Pengajuan tidak dapat dihapus karena sudah ada item yang disetujui Direksi.',
                ]);
            }

            // Return all linked drafts back to draft status
            DireksiDraftItem::where('direksi_request_id', $req->id)
                ->lockForUpdate()
                ->update([
                    'status' => 'draft',
                    'direksi_request_id' => null,
                    'submitted_at' => null,
                    'updated_by' => $user->id,
                ]);

            $req->delete();
        });

        return redirect()
            ->route('direksi.pengajuan.index')
            ->with('success', 'Pengajuan berhasil dihapus dan draft terkait dikembalikan ke status Draft.');
    }

    // =========================================================================
    // 2. DRAFT SEMENTARA (PURCHASE & MARKETING SUPPORT)
    // =========================================================================

    public function purchaseIndex(Request $request)
    {
        $this->requireStrictFeature($request, 'Purchase Direksi');

        return $this->renderDraftPage($request, 'purchase', 'Direksi/DraftPurchase');
    }

    public function marketingSupportIndex(Request $request)
    {
        $this->requireStrictFeature($request, 'Marketing Support Direksi');

        return $this->renderDraftPage($request, 'marketing_support', 'Direksi/DraftMarketing');
    }

    private function renderDraftPage(Request $request, string $sourceModule, string $component)
    {
        $pembanding = $this->buildPembandingMaps();
        $hutangMap = $pembanding['hutang'];

        $baseQuery = DireksiDraftItem::with([
            'creator:id,name',
            'direksiRequest:id,request_date,company_name,status',
        ])->where('source_module', $sourceModule);

        $allForSummary = (clone $baseQuery)->get();
        $activeDrafts = $allForSummary->where('status', 'draft');
        $submittedDrafts = $allForSummary->where('status', 'submitted');

        $status = $request->query('status', 'draft');
        if (!in_array($status, ['draft', 'submitted', 'all'], true)) {
            $status = 'draft';
        }

        $section = $request->query('section', 'all');
        $search = trim((string) $request->query('search', ''));

        $query = clone $baseQuery;
        if ($status !== 'all') {
            $query->where('status', $status);
        }
        if ($sourceModule === 'purchase' && in_array($section, ['01', '02', '03'], true)) {
            $query->where('section_code', $section);
        }
        if ($search !== '') {
            $query->where(function ($q) use ($search) {
                $q->where('outlet_name', 'like', "%{$search}%")
                    ->orWhere('product_name', 'like', "%{$search}%")
                    ->orWhere('provider_name', 'like', "%{$search}%")
                    ->orWhere('description', 'like', "%{$search}%")
                    ->orWhere('payment_method', 'like', "%{$search}%");
            });
        }

        $items = $query->orderByRaw("CASE WHEN status = 'draft' THEN 0 ELSE 1 END")
            ->orderByDesc('id')
            ->get()
            ->map(function (DireksiDraftItem $d) use ($hutangMap) {
                $resolvedDebt = $d->section_code === '02'
                    ? $this->resolveHutangTotal($d->provider_name, $d->total_debt, $hutangMap)
                    : null;
                $hasPembandingMatch = $d->section_code === '02'
                    && isset($hutangMap[DireksiPembandingItem::normalizePartyName($d->provider_name)]);

                return [
                    'id' => $d->id,
                    'source_module' => $d->source_module,
                    'section_code' => $d->section_code,
                    'status' => $d->status,
                    'direksi_request_id' => $d->direksi_request_id,
                    'submitted_date' => $d->direksiRequest?->request_date?->format('Y-m-d')
                        ?? $d->submitted_at?->format('Y-m-d'),
                    'submitted_company' => $d->direksiRequest?->company_name,
                    'item_date' => $d->item_date?->format('Y-m-d'),
                    'outlet_name' => $d->outlet_name,
                    'product_name' => $d->product_name,
                    'qty' => $d->qty !== null ? (float) $d->qty : null,
                    'unit' => $d->unit,
                    'provider_name' => $d->provider_name,
                    'total_debt' => $resolvedDebt,
                    'has_pembanding_match' => $hasPembandingMatch,
                    'invoice_value' => $d->invoice_value !== null ? (float) $d->invoice_value : null,
                    'payment_method' => $d->payment_method,
                    'requested_amount' => (float) $d->requested_amount,
                    'description' => $d->description,
                    'creator_name' => $d->creator?->name ?? '-',
                    'created_at' => $d->created_at?->format('Y-m-d H:i'),
                ];
            })
            ->values();

        return Inertia::render($component, [
            'items' => $items,
            'summary' => [
                'active_count' => $activeDrafts->count(),
                'active_total' => (float) $activeDrafts->sum('requested_amount'),
                'submitted_count' => $submittedDrafts->count(),
                'all_count' => $allForSummary->count(),
            ],
            'filters' => [
                'status' => $status,
                'section' => $section,
                'search' => $search,
            ],
            'pembandingHutang' => $hutangMap,
            'providerNames' => Provider::orderBy('name')->pluck('name')->values(),
            'outletNames' => Outlet::orderBy('name')->pluck('name')->values(),
        ]);
    }

    public function storeDrafts(Request $request)
    {
        self::ensureTablesExist();

        $sourceModule = (string) $request->input('source_module', '');
        if ($sourceModule === 'purchase') {
            $this->requireStrictFeature($request, 'Purchase Direksi');
            $allowedSections = ['01', '02', '03'];
        } elseif ($sourceModule === 'marketing_support') {
            $this->requireStrictFeature($request, 'Marketing Support Direksi');
            $allowedSections = ['05'];
        } else {
            abort(422, 'Sumber draft tidak valid.');
        }

        $sectionCode = (string) $request->input('section_code', '');
        if (!in_array($sectionCode, $allowedSections, true)) {
            throw ValidationException::withMessages([
                'section_code' => 'Seksi draft tidak diizinkan untuk modul ini.',
            ]);
        }

        $rows = $request->input('rows', []);
        if (!is_array($rows) || empty($rows)) {
            throw ValidationException::withMessages([
                'rows' => 'Tambahkan minimal satu baris draft.',
            ]);
        }

        $pembanding = $this->buildPembandingMaps();
        $hutangMap = $pembanding['hutang'];
        $user = $request->user();
        $created = 0;

        DB::transaction(function () use ($rows, $sourceModule, $sectionCode, $hutangMap, $user, &$created) {
            foreach ($rows as $idx => $row) {
                if (!is_array($row)) {
                    continue;
                }
                $prepared = $this->prepareDraftRow($row, $sectionCode, $hutangMap, $idx);
                if ($prepared === null) {
                    continue;
                }
                DireksiDraftItem::create(array_merge($prepared, [
                    'source_module' => $sourceModule,
                    'section_code' => $sectionCode,
                    'status' => 'draft',
                    'created_by' => $user->id,
                    'updated_by' => $user->id,
                ]));
                $created++;
            }
        });

        if ($created === 0) {
            throw ValidationException::withMessages([
                'rows' => 'Isi minimal satu baris data yang valid.',
            ]);
        }

        return redirect()->back()->with('success', "{$created} baris draft berhasil disimpan.");
    }

    public function updateDraft(Request $request, int $id)
    {
        self::ensureTablesExist();

        $draft = DireksiDraftItem::findOrFail($id);
        $requiredToggle = $draft->source_module === 'marketing_support'
            ? 'Marketing Support Direksi'
            : 'Purchase Direksi';
        $this->requireStrictFeature($request, $requiredToggle);

        if ($draft->status !== 'draft') {
            return redirect()->back()->with('error', 'Draft yang sudah terkirim tidak dapat diubah.');
        }

        $sectionCode = $draft->section_code;
        if ($draft->source_module === 'purchase' && in_array($request->input('section_code'), ['01', '02', '03'], true)) {
            $sectionCode = (string) $request->input('section_code');
        }

        $pembanding = $this->buildPembandingMaps();
        $prepared = $this->prepareDraftRow($request->all(), $sectionCode, $pembanding['hutang'], 0);
        if ($prepared === null) {
            throw ValidationException::withMessages([
                'row' => 'Lengkapi kolom wajib sebelum menyimpan.',
            ]);
        }

        $draft->update(array_merge($prepared, [
            'section_code' => $sectionCode,
            'updated_by' => $request->user()->id,
        ]));

        return redirect()->back()->with('success', 'Draft berhasil diperbarui.');
    }

    public function destroyDraft(Request $request, int $id)
    {
        self::ensureTablesExist();

        $draft = DireksiDraftItem::findOrFail($id);
        $requiredToggle = $draft->source_module === 'marketing_support'
            ? 'Marketing Support Direksi'
            : 'Purchase Direksi';
        $this->requireStrictFeature($request, $requiredToggle);

        if ($draft->status !== 'draft') {
            return redirect()->back()->with('error', 'Draft yang sudah terkirim tidak dapat dihapus.');
        }

        $draft->delete();

        return redirect()->back()->with('success', 'Draft berhasil dihapus.');
    }

    // =========================================================================
    // 3. DATA PEMBANDING HUTANG & CN
    // =========================================================================

    public function pembandingIndex(Request $request)
    {
        $this->requireStrictFeature($request, 'Pengajuan Direksi');

        $tab = $request->query('tab', 'hutang');
        if (!in_array($tab, ['hutang', 'cn'], true)) {
            $tab = 'hutang';
        }
        $search = trim((string) $request->query('search', ''));

        $maps = $this->buildPembandingMaps();

        $filterGroups = function (array $map) use ($search) {
            $list = array_values($map);
            if ($search !== '') {
                $needle = mb_strtolower($search, 'UTF-8');
                $list = array_values(array_filter($list, function ($g) use ($needle) {
                    if (str_contains(mb_strtolower($g['party_name'], 'UTF-8'), $needle)) {
                        return true;
                    }
                    foreach ($g['items'] as $it) {
                        if (!empty($it['invoice_number']) && str_contains(mb_strtolower((string) $it['invoice_number'], 'UTF-8'), $needle)) {
                            return true;
                        }
                    }
                    return false;
                }));
            }
            usort($list, fn($a, $b) => strcasecmp($a['party_name'], $b['party_name']));
            return $list;
        };

        $hutangGroups = $filterGroups($maps['hutang']);
        $cnGroups = $filterGroups($maps['cn']);

        return Inertia::render('Direksi/PembandingIndex', [
            'activeTab' => $tab,
            'search' => $search,
            'hutangGroups' => $hutangGroups,
            'cnGroups' => $cnGroups,
            'summary' => [
                'hutang_parties' => count($maps['hutang']),
                'hutang_invoices' => array_sum(array_column($maps['hutang'], 'invoice_count')),
                'hutang_total' => (float) array_sum(array_column($maps['hutang'], 'total_amount')),
                'cn_parties' => count($maps['cn']),
                'cn_invoices' => array_sum(array_column($maps['cn'], 'invoice_count')),
                'cn_total' => (float) array_sum(array_column($maps['cn'], 'total_amount')),
            ],
            'providerNames' => Provider::orderBy('name')->pluck('name')->values(),
            'outletNames' => Outlet::orderBy('name')->pluck('name')->values(),
        ]);
    }

    public function storePembanding(Request $request)
    {
        $this->requireStrictFeature($request, 'Pengajuan Direksi');

        $type = (string) $request->input('type', '');
        if (!in_array($type, ['hutang', 'cn'], true)) {
            throw ValidationException::withMessages(['type' => 'Tipe pembanding tidak valid.']);
        }

        $partyName = trim((string) $request->input('party_name', ''));
        $rows = $request->input('rows', []);
        if (!is_array($rows) || empty($rows)) {
            throw ValidationException::withMessages(['rows' => 'Tambahkan minimal satu baris data.']);
        }

        $user = $request->user();
        $created = 0;

        DB::transaction(function () use ($type, $partyName, $rows, $user, &$created) {
            foreach ($rows as $row) {
                if (!is_array($row)) {
                    continue;
                }
                $rowParty = trim((string) ($row['party_name'] ?? $partyName));
                if ($rowParty === '') {
                    continue;
                }
                $norm = DireksiPembandingItem::normalizePartyName($rowParty);
                if ($type === 'hutang') {
                    $amount = max(0.0, $this->parseAmount($row['amount'] ?? 0));
                    $invNo = trim((string) ($row['invoice_number'] ?? ''));
                    $invDate = !empty($row['invoice_date']) ? $row['invoice_date'] : null;
                    if ($invNo === '' && $amount <= 0) {
                        continue;
                    }
                    DireksiPembandingItem::create([
                        'type' => 'hutang',
                        'party_name' => $rowParty,
                        'normalized_name' => $norm,
                        'invoice_date' => $invDate,
                        'invoice_number' => $invNo !== '' ? $invNo : null,
                        'invoice_value' => 0,
                        'amount' => $amount,
                        'notes' => isset($row['notes']) && trim((string) $row['notes']) !== '' ? trim((string) $row['notes']) : null,
                        'created_by' => $user->id,
                        'updated_by' => $user->id,
                    ]);
                    $created++;
                } else {
                    $invValue = max(0.0, $this->parseAmount($row['invoice_value'] ?? 0));
                    $cnAmount = max(0.0, $this->parseAmount($row['amount'] ?? 0));
                    if ($invValue <= 0 && $cnAmount <= 0) {
                        continue;
                    }
                    DireksiPembandingItem::create([
                        'type' => 'cn',
                        'party_name' => $rowParty,
                        'normalized_name' => $norm,
                        'invoice_date' => !empty($row['invoice_date']) ? $row['invoice_date'] : null,
                        'invoice_number' => isset($row['invoice_number']) && trim((string) $row['invoice_number']) !== '' ? trim((string) $row['invoice_number']) : null,
                        'invoice_value' => $invValue,
                        'amount' => $cnAmount,
                        'notes' => isset($row['notes']) && trim((string) $row['notes']) !== '' ? trim((string) $row['notes']) : null,
                        'created_by' => $user->id,
                        'updated_by' => $user->id,
                    ]);
                    $created++;
                }
            }
        });

        if ($created === 0) {
            throw ValidationException::withMessages(['rows' => 'Isi minimal satu baris pembanding yang valid.']);
        }

        return redirect()->back()->with('success', "{$created} baris data pembanding berhasil disimpan.");
    }

    public function updatePembanding(Request $request, int $id)
    {
        $this->requireStrictFeature($request, 'Pengajuan Direksi');

        $item = DireksiPembandingItem::findOrFail($id);
        $partyName = trim((string) $request->input('party_name', $item->party_name));
        if ($partyName === '') {
            throw ValidationException::withMessages(['party_name' => 'Nama wajib diisi.']);
        }

        $data = [
            'party_name' => $partyName,
            'normalized_name' => DireksiPembandingItem::normalizePartyName($partyName),
            'updated_by' => $request->user()->id,
        ];

        if ($item->type === 'hutang') {
            $data['invoice_date'] = $request->filled('invoice_date') ? $request->input('invoice_date') : null;
            $data['invoice_number'] = trim((string) $request->input('invoice_number', '')) ?: null;
            $data['amount'] = max(0.0, $this->parseAmount($request->input('amount', 0)));
        } else {
            $data['invoice_value'] = max(0.0, $this->parseAmount($request->input('invoice_value', 0)));
            $data['amount'] = max(0.0, $this->parseAmount($request->input('amount', 0)));
        }

        $item->update($data);

        return redirect()->back()->with('success', 'Data pembanding berhasil diperbarui.');
    }

    public function destroyPembanding(Request $request, int $id)
    {
        $this->requireStrictFeature($request, 'Pengajuan Direksi');

        $item = DireksiPembandingItem::findOrFail($id);
        $item->delete();

        return redirect()->back()->with('success', 'Data pembanding berhasil dihapus.');
    }

    // =========================================================================
    // 4. RIWAYAT PENGAJUAN KHUSUS DIREKSI
    // =========================================================================

    public function riwayatIndex(Request $request)
    {
        $this->requireStrictFeature($request, 'Riwayat Pengajuan Direksi');

        $user = $request->user();
        $allowedCompanyIds = $this->getAccessibleCompanyIds($user);

        $baseQuery = DireksiRequest::with(['creator:id,name', 'company:id,name'])
            ->withCount([
                'items as total_items_count',
                'items as approved_items_count' => fn($q) => $q->where('approval_status', 'approved'),
                'items as partial_items_count' => fn($q) => $q->where('approval_status', 'partial'),
            ]);

        if ($allowedCompanyIds !== null) {
            $baseQuery->where(function ($q) use ($allowedCompanyIds) {
                $q->whereIn('company_id', $allowedCompanyIds)
                    ->orWhereNull('company_id');
            });
        }

        $allAccessible = (clone $baseQuery)->get();
        $unapprovedCount = $allAccessible->whereIn('status', ['pending', 'partial'])->count();
        $totalApprovedAmount = (float) $allAccessible->sum('total_approved');

        $statusCounts = [
            'all' => $allAccessible->count(),
            'pending' => $allAccessible->where('status', 'pending')->count(),
            'partial' => $allAccessible->where('status', 'partial')->count(),
            'approved' => $allAccessible->where('status', 'approved')->count(),
        ];

        $query = clone $baseQuery;
        $status = $request->query('status', 'all');
        if (in_array($status, ['pending', 'partial', 'approved'], true)) {
            $query->where('status', $status);
        }
        if ($request->filled('company_id')) {
            $query->where('company_id', (int) $request->query('company_id'));
        }
        if ($request->filled('month')) {
            $month = (string) $request->query('month');
            if (preg_match('/^\d{4}-\d{2}$/', $month)) {
                $query->whereYear('request_date', substr($month, 0, 4))
                    ->whereMonth('request_date', substr($month, 5, 2));
            }
        }
        if ($request->filled('search')) {
            $s = trim((string) $request->query('search'));
            $query->where(function ($q) use ($s) {
                $q->where('company_name', 'like', "%{$s}%")
                    ->orWhere('requester_notes', 'like', "%{$s}%")
                    ->orWhere('direksi_notes', 'like', "%{$s}%")
                    ->orWhereHas('creator', fn($uq) => $uq->where('name', 'like', "%{$s}%"));
            });
        }

        $requests = $query->orderByDesc('request_date')
            ->orderByDesc('id')
            ->get()
            ->map(function (DireksiRequest $r) {
                return [
                    'id' => $r->id,
                    'company_id' => $r->company_id,
                    'company_name' => $r->company_name,
                    'request_date' => $r->request_date?->format('Y-m-d'),
                    'current_balance' => (float) $r->current_balance,
                    'grand_total' => (float) $r->grand_total,
                    'total_approved' => (float) $r->total_approved,
                    'remaining_balance' => (float) $r->remaining_balance,
                    'status' => $r->status,
                    'direksi_notes' => $r->direksi_notes,
                    'creator_name' => $r->creator?->name ?? '-',
                    'total_items_count' => (int) $r->total_items_count,
                    'approved_items_count' => (int) $r->approved_items_count,
                    'partial_items_count' => (int) $r->partial_items_count,
                ];
            })
            ->values();

        return Inertia::render('Direksi/RiwayatIndex', [
            'requests' => $requests,
            'statusCounts' => $statusCounts,
            'summary' => [
                'unapproved_count' => $unapprovedCount,
                'total_approved_amount' => $totalApprovedAmount,
            ],
            'companies' => $this->getAccessibleCompanies($user),
            'filters' => [
                'status' => $status,
                'company_id' => $request->query('company_id', ''),
                'month' => $request->query('month', ''),
                'search' => $request->query('search', ''),
            ],
        ]);
    }

    public function riwayatShow(Request $request, int $id)
    {
        $this->requireStrictFeature($request, 'Riwayat Pengajuan Direksi');

        $user = $request->user();
        $direksiRequest = DireksiRequest::with(['items', 'logs', 'creator:id,name', 'reviewer:id,name', 'company:id,name'])
            ->findOrFail($id);

        $this->assertCompanyAccess($user, $direksiRequest->company_id ? (int) $direksiRequest->company_id : null);

        $pembanding = $this->buildPembandingMaps();

        return Inertia::render('Direksi/RiwayatShow', [
            'direksiRequest' => $this->serializeRequestDetail($direksiRequest, $pembanding['hutang']),
            'pembandingHutang' => $pembanding['hutang'],
            'pembandingCn' => $pembanding['cn'],
        ]);
    }

    public function toggleItemApprove(Request $request, int $id, int $itemId)
    {
        $this->requireStrictFeature($request, 'Riwayat Pengajuan Direksi');

        $user = $request->user();

        DB::transaction(function () use ($id, $itemId, $user) {
            $req = DireksiRequest::where('id', $id)->lockForUpdate()->firstOrFail();
            $this->assertCompanyAccess($user, $req->company_id ? (int) $req->company_id : null);

            $item = DireksiRequestItem::where('direksi_request_id', $req->id)
                ->where('id', $itemId)
                ->lockForUpdate()
                ->firstOrFail();

            if ($item->approval_status === 'approved') {
                $item->update([
                    'approval_status' => 'pending',
                    'approved_amount' => 0,
                    'approved_by' => null,
                    'approved_at' => null,
                ]);
                $this->recordLog($req, $user, 'item_reverted', 'Membatalkan persetujuan ' . $this->describeItem($item) . '.');
            } else {
                $item->update([
                    'approval_status' => 'approved',
                    'approved_amount' => (float) $item->requested_amount,
                    'approved_by' => $user->id,
                    'approved_at' => now(),
                ]);
                $this->recordLog(
                    $req,
                    $user,
                    'item_approved',
                    'Menyetujui penuh ' . $this->describeItem($item) . ' (' . $this->formatRp((float) $item->requested_amount) . ').'
                );
            }

            $req->last_reviewed_by = $user->id;
            $req->last_reviewed_at = now();
            $req->recalculateTotals();
        });

        return redirect()->back()->with('success', 'Status persetujuan item diperbarui.');
    }

    public function setItemPartial(Request $request, int $id, int $itemId)
    {
        $this->requireStrictFeature($request, 'Riwayat Pengajuan Direksi');

        $rawAmount = $request->input('approved_amount');
        $parsedAmount = $this->parseAmount($rawAmount);
        if ($rawAmount === null || $rawAmount === '' || $parsedAmount < 0) {
            throw ValidationException::withMessages([
                'approved_amount' => 'Nominal persetujuan harus angka minimal 0.',
            ]);
        }

        $note = $request->has('direksi_note') ? trim((string) $request->input('direksi_note', '')) : null;
        $user = $request->user();

        DB::transaction(function () use ($id, $itemId, $parsedAmount, $note, $user) {
            $req = DireksiRequest::where('id', $id)->lockForUpdate()->firstOrFail();
            $this->assertCompanyAccess($user, $req->company_id ? (int) $req->company_id : null);

            $item = DireksiRequestItem::where('direksi_request_id', $req->id)
                ->where('id', $itemId)
                ->lockForUpdate()
                ->firstOrFail();

            $update = [
                'approval_status' => 'partial',
                'approved_amount' => $parsedAmount,
                'approved_by' => $user->id,
                'approved_at' => now(),
            ];
            if ($note !== null) {
                $update['direksi_note'] = $note !== '' ? $note : null;
            }
            $item->update($update);

            $req->last_reviewed_by = $user->id;
            $req->last_reviewed_at = now();
            $req->recalculateTotals();

            $this->recordLog(
                $req,
                $user,
                'item_partial',
                'Menyetujui sebagian ' . $this->describeItem($item) . ' sebesar ' . $this->formatRp($parsedAmount)
                    . ' (pengajuan ' . $this->formatRp((float) $item->requested_amount) . ').'
            );
        });

        return redirect()->back()->with('success', 'Nominal persetujuan sebagian disimpan.');
    }

    public function saveItemNote(Request $request, int $id, int $itemId)
    {
        $this->requireStrictFeature($request, 'Riwayat Pengajuan Direksi');

        $validated = $request->validate([
            'direksi_note' => 'nullable|string|max:2000',
        ]);

        $user = $request->user();
        $note = trim((string) ($validated['direksi_note'] ?? ''));

        DB::transaction(function () use ($id, $itemId, $note, $user) {
            $req = DireksiRequest::where('id', $id)->lockForUpdate()->firstOrFail();
            $this->assertCompanyAccess($user, $req->company_id ? (int) $req->company_id : null);

            $item = DireksiRequestItem::where('direksi_request_id', $req->id)
                ->where('id', $itemId)
                ->lockForUpdate()
                ->firstOrFail();

            $item->update([
                'direksi_note' => $note !== '' ? $note : null,
            ]);

            $req->last_reviewed_by = $user->id;
            $req->last_reviewed_at = now();
            $req->save();

            $this->recordLog(
                $req,
                $user,
                'item_note',
                $note !== ''
                    ? 'Menambahkan keterangan pada ' . $this->describeItem($item) . ': "' . $note . '".'
                    : 'Menghapus keterangan pada ' . $this->describeItem($item) . '.'
            );
        });

        return redirect()->back()->with('success', 'Keterangan item berhasil disimpan.');
    }

    public function bulkSectionApprove(Request $request, int $id, string $sectionCode)
    {
        $this->requireStrictFeature($request, 'Riwayat Pengajuan Direksi');

        if (!array_key_exists($sectionCode, self::SECTION_LABELS)) {
            abort(422, 'Kode seksi tidak valid.');
        }

        $action = (string) $request->input('action', 'approve');
        if (!in_array($action, ['approve', 'revert'], true)) {
            abort(422, 'Aksi tidak valid.');
        }

        $user = $request->user();

        DB::transaction(function () use ($id, $sectionCode, $action, $user) {
            $req = DireksiRequest::where('id', $id)->lockForUpdate()->firstOrFail();
            $this->assertCompanyAccess($user, $req->company_id ? (int) $req->company_id : null);

            $items = DireksiRequestItem::where('direksi_request_id', $req->id)
                ->where('section_code', $sectionCode)
                ->lockForUpdate()
                ->get();

            foreach ($items as $item) {
                if ($action === 'approve') {
                    $item->update([
                        'approval_status' => 'approved',
                        'approved_amount' => (float) $item->requested_amount,
                        'approved_by' => $user->id,
                        'approved_at' => now(),
                    ]);
                } else {
                    $item->update([
                        'approval_status' => 'pending',
                        'approved_amount' => 0,
                        'approved_by' => null,
                        'approved_at' => null,
                    ]);
                }
            }

            $req->last_reviewed_by = $user->id;
            $req->last_reviewed_at = now();
            $req->recalculateTotals();

            $label = self::SECTION_LABELS[$sectionCode];
            $this->recordLog(
                $req,
                $user,
                $action === 'approve' ? 'section_approved' : 'section_reverted',
                ($action === 'approve' ? 'Approve semua item pada ' : 'Membatalkan semua persetujuan pada ')
                    . $label . ' (' . $items->count() . ' item).'
            );
        });

        return redirect()->back()->with('success', $action === 'approve' ? 'Semua item seksi disetujui.' : 'Persetujuan seksi dibatalkan.');
    }

    public function bulkDocumentApprove(Request $request, int $id)
    {
        $this->requireStrictFeature($request, 'Riwayat Pengajuan Direksi');

        $action = (string) $request->input('action', 'approve');
        if (!in_array($action, ['approve', 'revert'], true)) {
            abort(422, 'Aksi tidak valid.');
        }

        $user = $request->user();

        DB::transaction(function () use ($id, $action, $user) {
            $req = DireksiRequest::where('id', $id)->lockForUpdate()->firstOrFail();
            $this->assertCompanyAccess($user, $req->company_id ? (int) $req->company_id : null);

            $items = DireksiRequestItem::where('direksi_request_id', $req->id)
                ->lockForUpdate()
                ->get();

            foreach ($items as $item) {
                if ($action === 'approve') {
                    $item->update([
                        'approval_status' => 'approved',
                        'approved_amount' => (float) $item->requested_amount,
                        'approved_by' => $user->id,
                        'approved_at' => now(),
                    ]);
                } else {
                    $item->update([
                        'approval_status' => 'pending',
                        'approved_amount' => 0,
                        'approved_by' => null,
                        'approved_at' => null,
                    ]);
                }
            }

            $req->last_reviewed_by = $user->id;
            $req->last_reviewed_at = now();
            $req->recalculateTotals();

            $this->recordLog(
                $req,
                $user,
                $action === 'approve' ? 'all_approved' : 'all_reverted',
                ($action === 'approve' ? 'Menyetujui penuh seluruh dokumen (' : 'Membatalkan seluruh persetujuan dokumen (')
                    . $items->count() . ' item).'
            );
        });

        return redirect()->back()->with('success', $action === 'approve' ? 'Seluruh pengajuan disetujui.' : 'Seluruh persetujuan dibatalkan.');
    }

    public function saveDocumentNote(Request $request, int $id)
    {
        $this->requireStrictFeature($request, 'Riwayat Pengajuan Direksi');

        $validated = $request->validate([
            'direksi_notes' => 'nullable|string|max:5000',
        ]);

        $user = $request->user();
        $note = trim((string) ($validated['direksi_notes'] ?? ''));

        DB::transaction(function () use ($id, $note, $user) {
            $req = DireksiRequest::where('id', $id)->lockForUpdate()->firstOrFail();
            $this->assertCompanyAccess($user, $req->company_id ? (int) $req->company_id : null);

            $req->update([
                'direksi_notes' => $note !== '' ? $note : null,
                'last_reviewed_by' => $user->id,
                'last_reviewed_at' => now(),
            ]);

            $this->recordLog(
                $req,
                $user,
                'document_note',
                $note !== '' ? 'Memperbarui keterangan Direksi dokumen.' : 'Menghapus keterangan Direksi dokumen.'
            );
        });

        return redirect()->back()->with('success', 'Keterangan Direksi berhasil disimpan.');
    }

    // =========================================================================
    // 5. EKSPOR PDF
    // =========================================================================

    public function downloadPdf(Request $request, int $id)
    {
        $this->requireAnyStrictFeature($request, ['Pengajuan Direksi', 'Riwayat Pengajuan Direksi']);

        $user = $request->user();
        $direksiRequest = DireksiRequest::with(['items', 'creator:id,name', 'reviewer:id,name', 'company'])
            ->findOrFail($id);

        $this->assertCompanyAccess($user, $direksiRequest->company_id ? (int) $direksiRequest->company_id : null);

        $paperParam = strtolower((string) $request->query('paper', 'a4'));
        $orientationParam = strtolower((string) $request->query('orientation', 'landscape'));

        $paper = $paperParam === 'f4' ? [0, 0, 609.4488, 935.433] : 'a4';
        $orientation = in_array($orientationParam, ['landscape', 'portrait'], true) ? $orientationParam : 'landscape';

        $pembanding = $this->buildPembandingMaps();
        $detail = $this->serializeRequestDetail($direksiRequest, $pembanding['hutang']);

        // Resolve company logo as inline base64 data URI for solid white DomPDF header
        $logoBase64 = null;
        $logoPath = CompanyKopHelper::resolveLocalLogoPath($direksiRequest->company, $direksiRequest->company_name);
        if (!$logoPath || !is_file($logoPath)) {
            $fallback = public_path('img/logo.png');
            if (is_file($fallback)) {
                $logoPath = $fallback;
            }
        }
        if ($logoPath && is_file($logoPath)) {
            $ext = strtolower(pathinfo($logoPath, PATHINFO_EXTENSION));
            $mime = match ($ext) {
                'jpg', 'jpeg' => 'image/jpeg',
                'webp' => 'image/webp',
                'svg' => 'image/svg+xml',
                default => 'image/png',
            };
            $raw = @file_get_contents($logoPath);
            if ($raw !== false) {
                $logoBase64 = 'data:' . $mime . ';base64,' . base64_encode($raw);
            }
        }

        $sectionsGrouped = [
            '01' => [],
            '02' => [],
            '03' => [],
            '04' => [],
            '05' => [],
            '06' => [],
        ];
        foreach ($detail['items'] as $it) {
            if (isset($sectionsGrouped[$it['section_code']])) {
                $sectionsGrouped[$it['section_code']][] = $it;
            }
        }

        $operasionalByGroup = [];
        foreach ($sectionsGrouped['04'] as $opItem) {
            $g = $opItem['group_name'] ?: 'OPERASIONAL UMUM';
            $operasionalByGroup[$g][] = $opItem;
        }

        $sectionApprovedTotals = [];
        foreach ($sectionsGrouped as $code => $list) {
            $sectionApprovedTotals[$code] = array_sum(array_map(fn($x) => (float) $x['approved_amount'], $list));
        }

        try {
            $pdf = Pdf::setOptions([
                'isRemoteEnabled' => false,
                'isHtml5ParserEnabled' => true,
            ])->loadView('pdf.direksi_request', [
                'requestData' => $detail,
                'sections' => $sectionsGrouped,
                'operasionalByGroup' => $operasionalByGroup,
                'sectionApprovedTotals' => $sectionApprovedTotals,
                'logoBase64' => $logoBase64,
                'companyAddress' => $direksiRequest->company?->address ?? '',
                'printedAt' => Carbon::now()->format('d/m/Y H:i'),
            ])->setPaper($paper, $orientation);

            $safeCompany = preg_replace('/[^A-Za-z0-9_-]+/', '_', (string) $direksiRequest->company_name);
            $safeDate = $direksiRequest->request_date?->format('Y-m-d') ?? date('Y-m-d');
            $filename = "Pengajuan_Direksi_{$safeCompany}_{$safeDate}.pdf";

            return ($request->has('preview') || $request->has('stream'))
                ? $pdf->stream($filename)
                : $pdf->download($filename);
        } catch (\Throwable $e) {
            Log::error('Direksi PDF error: ' . $e->getMessage());
            return response('Gagal membuat file PDF pengajuan direksi.', 500);
        }
    }

    // =========================================================================
    // INTERNAL VALIDATION & SERIALIZATION HELPERS
    // =========================================================================

    private function validatePengajuanPayload(Request $request): array
    {
        $request->merge([
            'current_balance' => $this->parseAmount($request->input('current_balance', 0)),
        ]);

        return $request->validate([
            'company_id' => 'required|integer|exists:companies,id',
            'request_date' => 'required|date',
            'current_balance' => 'required|numeric',
            'requester_notes' => 'nullable|string|max:5000',
            'items' => 'required|array|min:1',
        ]);
    }

    private function normalizeSubmittedItems(array $rawItems, array $hutangMap): array
    {
        $result = [];

        foreach ($rawItems as $raw) {
            if (!is_array($raw)) {
                continue;
            }
            $code = (string) ($raw['section_code'] ?? '');
            if (!array_key_exists($code, self::SECTION_LABELS)) {
                continue;
            }

            $sourceDraftId = !empty($raw['source_draft_id']) ? (int) $raw['source_draft_id'] : null;
            $sourceModule = !empty($raw['source_module']) ? (string) $raw['source_module'] : null;

            if ($code === '01') {
                $outlet = trim((string) ($raw['outlet_name'] ?? ''));
                $product = trim((string) ($raw['product_name'] ?? ''));
                $provider = trim((string) ($raw['provider_name'] ?? ''));
                $amount = max(0.0, $this->parseAmount($raw['requested_amount'] ?? 0));
                $qty = $raw['qty'] !== null && $raw['qty'] !== '' ? (float) $raw['qty'] : null;
                $unit = trim((string) ($raw['unit'] ?? '')) ?: null;
                $itemDate = !empty($raw['item_date']) ? $raw['item_date'] : null;

                if ($outlet === '' && $product === '' && $provider === '' && $amount <= 0) {
                    continue;
                }

                $result[] = [
                    'section_code' => '01',
                    'source_draft_id' => $sourceDraftId,
                    'source_module' => $sourceModule,
                    'item_date' => $itemDate,
                    'outlet_name' => $outlet !== '' ? $outlet : null,
                    'product_name' => $product !== '' ? $product : null,
                    'qty' => $qty,
                    'unit' => $unit,
                    'provider_name' => $provider !== '' ? $provider : null,
                    'group_name' => null,
                    'description' => null,
                    'total_debt' => null,
                    'invoice_value' => null,
                    'payment_method' => null,
                    'dp_amount' => null,
                    'settlement_amount' => null,
                    'requested_amount' => $amount,
                ];
            } elseif ($code === '02') {
                $provider = trim((string) ($raw['provider_name'] ?? ''));
                $manualDebt = max(0.0, $this->parseAmount($raw['total_debt'] ?? 0));
                $amount = max(0.0, $this->parseAmount($raw['requested_amount'] ?? 0));
                $desc = trim((string) ($raw['description'] ?? '')) ?: null;

                if ($provider === '' && $manualDebt <= 0 && $amount <= 0) {
                    continue;
                }

                $resolvedDebt = $this->resolveHutangTotal($provider, $manualDebt, $hutangMap);

                $result[] = [
                    'section_code' => '02',
                    'source_draft_id' => $sourceDraftId,
                    'source_module' => $sourceModule,
                    'item_date' => null,
                    'outlet_name' => null,
                    'product_name' => null,
                    'qty' => null,
                    'unit' => null,
                    'provider_name' => $provider !== '' ? $provider : null,
                    'group_name' => null,
                    'description' => $desc,
                    'total_debt' => $resolvedDebt,
                    'invoice_value' => null,
                    'payment_method' => null,
                    'dp_amount' => null,
                    'settlement_amount' => null,
                    'requested_amount' => $amount,
                ];
            } elseif ($code === '03') {
                $provider = trim((string) ($raw['provider_name'] ?? ''));
                $amount = max(0.0, $this->parseAmount($raw['requested_amount'] ?? 0));
                $desc = trim((string) ($raw['description'] ?? '')) ?: null;

                if ($provider === '' && $amount <= 0) {
                    continue;
                }

                $result[] = [
                    'section_code' => '03',
                    'source_draft_id' => $sourceDraftId,
                    'source_module' => $sourceModule,
                    'item_date' => null,
                    'outlet_name' => null,
                    'product_name' => null,
                    'qty' => null,
                    'unit' => null,
                    'provider_name' => $provider !== '' ? $provider : null,
                    'group_name' => null,
                    'description' => $desc,
                    'total_debt' => null,
                    'invoice_value' => null,
                    'payment_method' => null,
                    'dp_amount' => null,
                    'settlement_amount' => null,
                    'requested_amount' => $amount,
                ];
            } elseif ($code === '04') {
                $groupName = trim((string) ($raw['group_name'] ?? '')) ?: 'OPERASIONAL UMUM';
                $desc = trim((string) ($raw['description'] ?? ''));
                $amount = max(0.0, $this->parseAmount($raw['requested_amount'] ?? 0));

                if ($desc === '' && $amount <= 0) {
                    continue;
                }

                $result[] = [
                    'section_code' => '04',
                    'source_draft_id' => null,
                    'source_module' => null,
                    'item_date' => null,
                    'outlet_name' => null,
                    'product_name' => null,
                    'qty' => null,
                    'unit' => null,
                    'provider_name' => null,
                    'group_name' => $groupName,
                    'description' => $desc !== '' ? $desc : null,
                    'total_debt' => null,
                    'invoice_value' => null,
                    'payment_method' => null,
                    'dp_amount' => null,
                    'settlement_amount' => null,
                    'requested_amount' => $amount,
                ];
            } elseif ($code === '05') {
                $outlet = trim((string) ($raw['outlet_name'] ?? ''));
                $invValue = max(0.0, $this->parseAmount($raw['invoice_value'] ?? 0));
                $itemDate = !empty($raw['item_date']) ? $raw['item_date'] : null;
                $cnAmount = max(0.0, $this->parseAmount($raw['requested_amount'] ?? 0));
                $method = strtoupper(trim((string) ($raw['payment_method'] ?? 'TF')));
                if (!in_array($method, ['TF', 'CASH'], true)) {
                    $method = 'TF';
                }
                $desc = trim((string) ($raw['description'] ?? '')) ?: null;

                if ($outlet === '' && $invValue <= 0 && $cnAmount <= 0) {
                    continue;
                }

                $result[] = [
                    'section_code' => '05',
                    'source_draft_id' => $sourceDraftId,
                    'source_module' => $sourceModule,
                    'item_date' => $itemDate,
                    'outlet_name' => $outlet !== '' ? $outlet : null,
                    'product_name' => null,
                    'qty' => null,
                    'unit' => null,
                    'provider_name' => null,
                    'group_name' => null,
                    'description' => $desc,
                    'total_debt' => null,
                    'invoice_value' => $invValue,
                    'payment_method' => $method,
                    'dp_amount' => null,
                    'settlement_amount' => null,
                    'requested_amount' => $cnAmount,
                ];
            } elseif ($code === '06') {
                $provider = trim((string) ($raw['provider_name'] ?? ''));
                $dp = max(0.0, $this->parseAmount($raw['dp_amount'] ?? 0));
                $settlement = max(0.0, $this->parseAmount($raw['settlement_amount'] ?? 0));
                $desc = trim((string) ($raw['description'] ?? '')) ?: null;

                if ($provider === '' && $dp <= 0 && $settlement <= 0 && $desc === null) {
                    continue;
                }

                $result[] = [
                    'section_code' => '06',
                    'source_draft_id' => null,
                    'source_module' => null,
                    'item_date' => null,
                    'outlet_name' => null,
                    'product_name' => null,
                    'qty' => null,
                    'unit' => null,
                    'provider_name' => $provider !== '' ? $provider : null,
                    'group_name' => null,
                    'description' => $desc,
                    'total_debt' => null,
                    'invoice_value' => null,
                    'payment_method' => null,
                    'dp_amount' => $dp,
                    'settlement_amount' => $settlement,
                    'requested_amount' => $dp + $settlement,
                ];
            }
        }

        return $result;
    }

    private function prepareDraftRow(array $row, string $sectionCode, array $hutangMap, int $idx): ?array
    {
        if ($sectionCode === '01') {
            $outlet = trim((string) ($row['outlet_name'] ?? ''));
            $product = trim((string) ($row['product_name'] ?? ''));
            $provider = trim((string) ($row['provider_name'] ?? ''));
            $amount = max(0.0, $this->parseAmount($row['requested_amount'] ?? 0));
            if ($outlet === '' && $product === '' && $provider === '' && $amount <= 0) {
                return null;
            }
            return [
                'item_date' => !empty($row['item_date']) ? $row['item_date'] : date('Y-m-d'),
                'outlet_name' => $outlet !== '' ? $outlet : null,
                'product_name' => $product !== '' ? $product : null,
                'qty' => isset($row['qty']) && $row['qty'] !== '' ? (float) $row['qty'] : null,
                'unit' => trim((string) ($row['unit'] ?? '')) ?: null,
                'provider_name' => $provider !== '' ? $provider : null,
                'total_debt' => null,
                'invoice_value' => null,
                'payment_method' => null,
                'requested_amount' => $amount,
                'description' => null,
            ];
        }

        if ($sectionCode === '02') {
            $provider = trim((string) ($row['provider_name'] ?? ''));
            $manualDebt = max(0.0, $this->parseAmount($row['total_debt'] ?? 0));
            $amount = max(0.0, $this->parseAmount($row['requested_amount'] ?? 0));
            if ($provider === '' && $manualDebt <= 0 && $amount <= 0) {
                return null;
            }
            $resolvedDebt = $this->resolveHutangTotal($provider, $manualDebt, $hutangMap);
            return [
                'item_date' => null,
                'outlet_name' => null,
                'product_name' => null,
                'qty' => null,
                'unit' => null,
                'provider_name' => $provider !== '' ? $provider : null,
                'total_debt' => $resolvedDebt,
                'invoice_value' => null,
                'payment_method' => null,
                'requested_amount' => $amount,
                'description' => trim((string) ($row['description'] ?? '')) ?: null,
            ];
        }

        if ($sectionCode === '03') {
            $provider = trim((string) ($row['provider_name'] ?? ''));
            $amount = max(0.0, $this->parseAmount($row['requested_amount'] ?? 0));
            if ($provider === '' && $amount <= 0) {
                return null;
            }
            return [
                'item_date' => null,
                'outlet_name' => null,
                'product_name' => null,
                'qty' => null,
                'unit' => null,
                'provider_name' => $provider !== '' ? $provider : null,
                'total_debt' => null,
                'invoice_value' => null,
                'payment_method' => null,
                'requested_amount' => $amount,
                'description' => trim((string) ($row['description'] ?? '')) ?: null,
            ];
        }

        if ($sectionCode === '05') {
            $outlet = trim((string) ($row['outlet_name'] ?? ''));
            $invValue = max(0.0, $this->parseAmount($row['invoice_value'] ?? 0));
            $amount = max(0.0, $this->parseAmount($row['requested_amount'] ?? 0));
            if ($outlet === '' && $invValue <= 0 && $amount <= 0) {
                return null;
            }
            $method = strtoupper(trim((string) ($row['payment_method'] ?? 'TF')));
            if (!in_array($method, ['TF', 'CASH'], true)) {
                $method = 'TF';
            }
            return [
                'item_date' => !empty($row['item_date']) ? $row['item_date'] : date('Y-m-d'),
                'outlet_name' => $outlet !== '' ? $outlet : null,
                'product_name' => null,
                'qty' => null,
                'unit' => null,
                'provider_name' => null,
                'total_debt' => null,
                'invoice_value' => $invValue,
                'payment_method' => $method,
                'requested_amount' => $amount,
                'description' => trim((string) ($row['description'] ?? '')) ?: null,
            ];
        }

        return null;
    }

    private function serializeDraftForChecklist(DireksiDraftItem $d, array $hutangMap): array
    {
        $resolvedDebt = $d->section_code === '02'
            ? $this->resolveHutangTotal($d->provider_name, $d->total_debt, $hutangMap)
            : null;

        return [
            'id' => $d->id,
            'source_module' => $d->source_module,
            'section_code' => $d->section_code,
            'status' => $d->status,
            'direksi_request_id' => $d->direksi_request_id,
            'item_date' => $d->item_date?->format('Y-m-d'),
            'outlet_name' => $d->outlet_name ?? '',
            'product_name' => $d->product_name ?? '',
            'qty' => $d->qty !== null ? (float) $d->qty : '',
            'unit' => $d->unit ?? '',
            'provider_name' => $d->provider_name ?? '',
            'total_debt' => $resolvedDebt,
            'invoice_value' => $d->invoice_value !== null ? (float) $d->invoice_value : 0,
            'payment_method' => $d->payment_method ?: 'TF',
            'requested_amount' => (float) $d->requested_amount,
            'description' => $d->description ?? '',
            'creator_name' => $d->creator?->name ?? '-',
        ];
    }

    private function serializeRequestDetail(DireksiRequest $req, array $hutangMap): array
    {
        $hasApproved = $req->items->contains(fn($i) => in_array($i->approval_status, ['approved', 'partial'], true));

        return [
            'id' => $req->id,
            'company_id' => $req->company_id,
            'company_name' => $req->company_name,
            'request_date' => $req->request_date?->format('Y-m-d'),
            'current_balance' => (float) $req->current_balance,
            'requester_notes' => $req->requester_notes,
            'direksi_notes' => $req->direksi_notes,
            'status' => $req->status,
            'total_trading_cash' => (float) $req->total_trading_cash,
            'total_hutang_penyedia' => (float) $req->total_hutang_penyedia,
            'total_hutang_ekspedisi' => (float) $req->total_hutang_ekspedisi,
            'total_operasional' => (float) $req->total_operasional,
            'total_cn' => (float) $req->total_cn,
            'total_pabrikan' => (float) $req->total_pabrikan,
            'grand_total' => (float) $req->grand_total,
            'total_approved' => (float) $req->total_approved,
            'remaining_balance' => (float) $req->remaining_balance,
            'creator_name' => $req->creator?->name ?? '-',
            'reviewer_name' => $req->reviewer?->name,
            'last_reviewed_at' => $req->last_reviewed_at?->format('d/m/Y H:i'),
            'can_modify' => !$hasApproved,
            'items' => $req->items->map(function (DireksiRequestItem $it) use ($hutangMap) {
                $liveDebt = $it->section_code === '02'
                    ? $this->resolveHutangTotal($it->provider_name, $it->total_debt, $hutangMap)
                    : null;
                return [
                    'id' => $it->id,
                    'section_code' => $it->section_code,
                    'sort_order' => (int) $it->sort_order,
                    'source_draft_id' => $it->source_draft_id,
                    'source_module' => $it->source_module,
                    'item_date' => $it->item_date?->format('Y-m-d'),
                    'outlet_name' => $it->outlet_name ?? '',
                    'product_name' => $it->product_name ?? '',
                    'qty' => $it->qty !== null ? (float) $it->qty : null,
                    'unit' => $it->unit ?? '',
                    'provider_name' => $it->provider_name ?? '',
                    'group_name' => $it->group_name ?? '',
                    'description' => $it->description ?? '',
                    'total_debt' => $liveDebt,
                    'invoice_value' => $it->invoice_value !== null ? (float) $it->invoice_value : 0,
                    'payment_method' => $it->payment_method ?: 'TF',
                    'dp_amount' => $it->dp_amount !== null ? (float) $it->dp_amount : 0,
                    'settlement_amount' => $it->settlement_amount !== null ? (float) $it->settlement_amount : 0,
                    'requested_amount' => (float) $it->requested_amount,
                    'approval_status' => $it->approval_status,
                    'approved_amount' => (float) $it->approved_amount,
                    'direksi_note' => $it->direksi_note ?? '',
                    'approved_at' => $it->approved_at?->format('d/m/Y H:i'),
                ];
            })->values()->all(),
            'logs' => $req->relationLoaded('logs')
                ? $req->logs->map(fn($l) => [
                    'id' => $l->id,
                    'user_name' => $l->user_name,
                    'action' => $l->action,
                    'summary' => $l->summary,
                    'created_at' => $l->created_at?->format('d/m/Y H:i'),
                ])->values()->all()
                : [],
        ];
    }
}
