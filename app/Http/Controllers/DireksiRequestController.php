<?php

namespace App\Http\Controllers;

use App\Helpers\PdfImageHelper;
use App\Models\Company;
use App\Models\DireksiComparison;
use App\Models\DireksiDraftItem;
use App\Models\DireksiRequest;
use App\Models\FeatureToggle;
use App\Models\Outlet;
use App\Models\Product;
use App\Models\Provider;
use Barryvdh\DomPDF\Facade\Pdf;
use Carbon\Carbon;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Schema;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use SimpleSoftwareIO\QrCode\Facades\QrCode;

class DireksiRequestController extends Controller
{
    public const FEATURE_PENGAJUAN = 'Pengajuan Direksi';
    public const FEATURE_PURCHASE = 'Purchase Direksi';
    public const FEATURE_MARKETING_SUPPORT = 'Marketing Support Direksi';
    public const FEATURE_RIWAYAT = 'Riwayat Pengajuan Direksi';

    private function ensureSchemaAndToggle(): void
    {
        static $checked = false;
        if ($checked) {
            return;
        }
        $checked = true;

        try {
            // Safely replace empty legacy tables from interim schema if reference_number/payload columns are absent
            if (Schema::hasTable('direksi_requests') && !Schema::hasColumn('direksi_requests', 'reference_number')) {
                if ((int) DB::table('direksi_requests')->count() === 0) {
                    Schema::dropIfExists('direksi_request_logs');
                    Schema::dropIfExists('direksi_request_items');
                    Schema::dropIfExists('direksi_pembanding_items');
                    Schema::dropIfExists('direksi_requests');
                }
            }
            if (Schema::hasTable('direksi_draft_items') && !Schema::hasColumn('direksi_draft_items', 'payload')) {
                if ((int) DB::table('direksi_draft_items')->count() === 0) {
                    Schema::dropIfExists('direksi_draft_items');
                }
            }

            if (!Schema::hasTable('direksi_requests')) {
                Schema::create('direksi_requests', function (Blueprint $table) {
                    $table->id();
                    $table->string('reference_number', 50)->unique();
                    $table->string('company_name')->default('PT MSI');
                    $table->date('budget_date');
                    $table->foreignId('requester_id')->constrained('users')->onDelete('cascade');
                    $table->unsignedBigInteger('division_id')->nullable();

                    $table->longText('trading_cash_items')->nullable();
                    $table->longText('supplier_debt_items')->nullable();
                    $table->longText('expedition_debt_items')->nullable();
                    $table->longText('operational_groups')->nullable();
                    $table->longText('cn_items')->nullable();
                    $table->longText('pabrikan_items')->nullable();

                    $table->decimal('total_trading_cash', 20, 2)->default(0);
                    $table->decimal('total_supplier_debt', 20, 2)->default(0);
                    $table->decimal('total_supplier_realization', 20, 2)->default(0);
                    $table->decimal('total_expedition_debt', 20, 2)->default(0);
                    $table->decimal('total_operational', 20, 2)->default(0);
                    $table->decimal('total_cn_invoice', 20, 2)->default(0);
                    $table->decimal('total_cn', 20, 2)->default(0);
                    $table->decimal('total_pabrikan_dp', 20, 2)->default(0);
                    $table->decimal('total_pabrikan_pelunasan', 20, 2)->default(0);
                    $table->decimal('total_pabrikan', 20, 2)->default(0);
                    $table->decimal('current_balance', 20, 2)->default(0);
                    $table->decimal('grand_total', 20, 2)->default(0);
                    $table->decimal('remaining_balance', 20, 2)->default(0);

                    $table->text('notes')->nullable();
                    $table->string('status', 30)->default('pending');
                    $table->unsignedBigInteger('approver_id')->nullable();
                    $table->text('approval_notes')->nullable();
                    $table->timestamp('approved_at')->nullable();
                    $table->longText('approval_logs')->nullable();

                    $table->timestamps();
                    $table->softDeletes();

                    $table->index(['status', 'budget_date']);
                    $table->index('requester_id');
                    $table->index('company_name');
                });
            } else {
                $missingCnItems = !Schema::hasColumn('direksi_requests', 'cn_items');
                $missingCnInvoice = !Schema::hasColumn('direksi_requests', 'total_cn_invoice');
                $missingCnTotal = !Schema::hasColumn('direksi_requests', 'total_cn');
                $missingPabItems = !Schema::hasColumn('direksi_requests', 'pabrikan_items');
                $missingPabDp = !Schema::hasColumn('direksi_requests', 'total_pabrikan_dp');
                $missingPabPel = !Schema::hasColumn('direksi_requests', 'total_pabrikan_pelunasan');
                $missingPabTotal = !Schema::hasColumn('direksi_requests', 'total_pabrikan');
                if ($missingCnItems || $missingCnInvoice || $missingCnTotal || $missingPabItems || $missingPabDp || $missingPabPel || $missingPabTotal) {
                    Schema::table('direksi_requests', function (Blueprint $table) use ($missingCnItems, $missingCnInvoice, $missingCnTotal, $missingPabItems, $missingPabDp, $missingPabPel, $missingPabTotal) {
                        if ($missingCnItems) {
                            $table->longText('cn_items')->nullable()->after('operational_groups');
                        }
                        if ($missingPabItems) {
                            $table->longText('pabrikan_items')->nullable()->after('cn_items');
                        }
                        if ($missingCnInvoice) {
                            $table->decimal('total_cn_invoice', 20, 2)->default(0)->after('total_operational');
                        }
                        if ($missingCnTotal) {
                            $table->decimal('total_cn', 20, 2)->default(0)->after('total_cn_invoice');
                        }
                        if ($missingPabDp) {
                            $table->decimal('total_pabrikan_dp', 20, 2)->default(0)->after('total_cn');
                        }
                        if ($missingPabPel) {
                            $table->decimal('total_pabrikan_pelunasan', 20, 2)->default(0)->after('total_pabrikan_dp');
                        }
                        if ($missingPabTotal) {
                            $table->decimal('total_pabrikan', 20, 2)->default(0)->after('total_pabrikan_pelunasan');
                        }
                    });
                }
            }
            if (!Schema::hasTable('direksi_comparisons')) {
                Schema::create('direksi_comparisons', function (Blueprint $table) {
                    $table->id();
                    $table->string('category', 20)->default('hutang');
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
            if (!Schema::hasTable('direksi_draft_items')) {
                Schema::create('direksi_draft_items', function (Blueprint $table) {
                    $table->id();
                    $table->string('source', 30);
                    $table->string('section', 30);
                    $table->string('company_name')->default('PT MSI');
                    $table->date('draft_date')->nullable();
                    $table->longText('payload');
                    $table->decimal('amount', 20, 2)->default(0);
                    $table->string('status', 20)->default('draft');
                    $table->unsignedBigInteger('direksi_request_id')->nullable();
                    $table->unsignedBigInteger('created_by')->nullable();
                    $table->unsignedBigInteger('updated_by')->nullable();
                    $table->timestamp('submitted_at')->nullable();
                    $table->timestamps();

                    $table->index(['source', 'status']);
                    $table->index(['section', 'status']);
                    $table->index('direksi_request_id');
                    $table->index('created_by');
                });
            }
        } catch (\Throwable $e) {
            Log::warning('Direksi schema auto-check warning: ' . $e->getMessage());
        }

        try {
            if (Schema::hasTable('feature_toggles')) {
                $existing = FeatureToggle::all();
                $legacyKey = FeatureToggle::normalizeFeatureKey('Menu Direksi');
                $legacyRow = $existing->first(
                    fn($row) => FeatureToggle::normalizeFeatureKey((string) $row->name) === $legacyKey
                );
                $pengajuanKey = FeatureToggle::normalizeFeatureKey(self::FEATURE_PENGAJUAN);
                $pengajuanRow = $existing->first(
                    fn($row) => FeatureToggle::normalizeFeatureKey((string) $row->name) === $pengajuanKey
                );
                $initialDisabled = $legacyRow ? ($legacyRow->disabled_for_users ?? json_encode([])) : json_encode([]);
                $draftToggleDisabled = $pengajuanRow
                    ? ($pengajuanRow->disabled_for_users ?? json_encode([]))
                    : $initialDisabled;

                foreach ([self::FEATURE_PENGAJUAN, self::FEATURE_PURCHASE, self::FEATURE_MARKETING_SUPPORT, self::FEATURE_RIWAYAT] as $featureName) {
                    $targetKey = FeatureToggle::normalizeFeatureKey($featureName);
                    $exists = $existing->contains(
                        fn($row) => FeatureToggle::normalizeFeatureKey((string) $row->name) === $targetKey
                    );
                    if (!$exists) {
                        $disabled = in_array($featureName, [self::FEATURE_PURCHASE, self::FEATURE_MARKETING_SUPPORT], true)
                            ? $draftToggleDisabled
                            : $initialDisabled;
                        FeatureToggle::create([
                            'name' => $featureName,
                            'is_active' => true,
                            'disabled_for_users' => $disabled,
                        ]);
                    }
                }

                if ($legacyRow) {
                    $legacyRow->delete();
                }

                $mergedPembandingKey = FeatureToggle::normalizeFeatureKey('Data Pembanding Direksi');
                $existing
                    ->filter(fn($row) => FeatureToggle::normalizeFeatureKey((string) $row->name) === $mergedPembandingKey)
                    ->each->delete();
            }
        } catch (\Throwable $e) {
            Log::warning('Direksi toggle auto-check warning: ' . $e->getMessage());
        }
    }

    /**
     * Checks per-user access strictly against the feature_toggles table (fail-closed, no role hardcoding).
     */
    private function userHasToggle($user, string $featureName): bool
    {
        if (!$user) {
            return false;
        }

        try {
            if (!Schema::hasTable('feature_toggles')) {
                return false;
            }

            $targetKey = FeatureToggle::normalizeFeatureKey($featureName);
            $userIdStr = (string) $user->id;
            $rows = FeatureToggle::all(['name', 'disabled_for_users']);

            foreach ($rows as $row) {
                if (FeatureToggle::normalizeFeatureKey((string) $row->name) === $targetKey) {
                    $disabled = array_map('strval', (array) (json_decode($row->disabled_for_users, true) ?? []));
                    if (!in_array($userIdStr, $disabled, true)) {
                        return true;
                    }
                }
            }

            return false;
        } catch (\Throwable $e) {
            Log::warning('Direksi toggle check failed closed: ' . $e->getMessage());
            return false;
        }
    }

    private function canAccessPembanding($user): bool
    {
        return $this->userHasToggle($user, self::FEATURE_PENGAJUAN);
    }

    private function canAccessPurchase($user): bool
    {
        return $this->userHasToggle($user, self::FEATURE_PURCHASE);
    }

    private function canAccessMarketingSupport($user): bool
    {
        return $this->userHasToggle($user, self::FEATURE_MARKETING_SUPPORT);
    }

    private function canModifySubmission($user, DireksiRequest $direksi): bool
    {
        if (!$this->userHasToggle($user, self::FEATURE_PENGAJUAN)) {
            return false;
        }

        if ((int) $direksi->requester_id !== (int) $user->id) {
            return false;
        }

        $metrics = $direksi->computeMetrics();
        return $metrics['approved_items'] === 0;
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

    private function parseQuantity($value): float
    {
        if ($value === null || $value === '') {
            return 0.0;
        }

        $str = str_replace(',', '.', trim((string) $value));
        $num = is_numeric($str) ? (float) $str : 0.0;
        return max(0.0, round($num, 2));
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

    private function normalizeSectionRow(string $section, $row, string $status): array
    {
        $item = is_array($row) ? $row : [];
        $approved = DireksiRequest::itemIsApproved($item, $status);
        $approvedAmount = DireksiRequest::itemApprovedAmount($section, $item, $status);
        $submitted = DireksiRequest::itemSubmittedAmount($section, $item);
        if ($approved && $submitted > 0.0001 && $approvedAmount <= 0.0001) {
            $approved = false;
        }
        $item['approved'] = $approved;
        $item['approved_amount'] = round($approvedAmount, 2);
        $item['keterangan_direksi'] = trim((string) ($item['keterangan_direksi'] ?? ''));
        return $item;
    }

    private function normalizeRecordItems(DireksiRequest $direksi): array
    {
        $status = (string) ($direksi->status ?? 'pending');

        $tradingCash = array_values(array_map(
            fn($row) => $this->normalizeSectionRow('trading_cash', $row, $status),
            is_array($direksi->trading_cash_items) ? $direksi->trading_cash_items : []
        ));

        $supplierDebts = array_values(array_map(
            fn($row) => $this->normalizeSectionRow('supplier_debt', $row, $status),
            is_array($direksi->supplier_debt_items) ? $direksi->supplier_debt_items : []
        ));

        $expeditionDebts = array_values(array_map(
            fn($row) => $this->normalizeSectionRow('expedition_debt', $row, $status),
            is_array($direksi->expedition_debt_items) ? $direksi->expedition_debt_items : []
        ));

        $operationalGroups = array_values(array_map(function ($group) use ($status) {
            $g = is_array($group) ? $group : [];
            $items = is_array($g['items'] ?? null) ? $g['items'] : [];
            $g['items'] = array_values(array_map(
                fn($row) => $this->normalizeSectionRow('operational', $row, $status),
                $items
            ));
            return $g;
        }, is_array($direksi->operational_groups) ? $direksi->operational_groups : []));

        $cnItems = array_values(array_map(
            fn($row) => $this->normalizeSectionRow('cn', $row, $status),
            is_array($direksi->cn_items) ? $direksi->cn_items : []
        ));

        $pabrikanItems = array_values(array_map(
            fn($row) => $this->normalizeSectionRow('pabrikan', $row, $status),
            is_array($direksi->pabrikan_items) ? $direksi->pabrikan_items : []
        ));

        return [$tradingCash, $supplierDebts, $expeditionDebts, $operationalGroups, $cnItems, $pabrikanItems];
    }

    private function loadGroupedComparisons(): array
    {
        $grouped = ['hutang' => [], 'cn' => []];
        try {
            if (!Schema::hasTable('direksi_comparisons')) {
                return $grouped;
            }
            $hasNilaiInv = Schema::hasColumn('direksi_comparisons', 'nilai_inv');
            $cols = ['id', 'category', 'nama_penyedia', 'tanggal', 'no_inv', 'nilai'];
            if ($hasNilaiInv) {
                $cols[] = 'nilai_inv';
            }
            $rows = DireksiComparison::query()
                ->orderBy('nama_penyedia')
                ->orderByDesc('tanggal')
                ->orderByDesc('id')
                ->get($cols);

            foreach ($rows as $row) {
                $cat = $row->category === DireksiComparison::CATEGORY_CN
                    ? DireksiComparison::CATEGORY_CN
                    : DireksiComparison::CATEGORY_HUTANG;
                $grouped[$cat][] = [
                    'id' => $row->id,
                    'category' => $cat,
                    'nama_penyedia' => (string) $row->nama_penyedia,
                    'tanggal' => $row->tanggal ? $row->tanggal->format('Y-m-d') : null,
                    'no_inv' => (string) ($row->no_inv ?? ''),
                    'nilai_inv' => $hasNilaiInv ? round((float) ($row->nilai_inv ?? 0), 2) : 0.0,
                    'nilai' => round((float) $row->nilai, 2),
                ];
            }
        } catch (\Throwable $e) {
            Log::warning('Direksi comparisons load warning: ' . $e->getMessage());
        }

        return $grouped;
    }

    private function normalizeVendorName(string $name): string
    {
        $s = mb_strtolower(trim($name));
        $s = preg_replace('/[.,\-_\/()]/', ' ', $s) ?? $s;
        $s = trim(preg_replace('/\s+/', ' ', $s) ?? $s);
        $prev = '';
        while ($s !== $prev) {
            $prev = $s;
            $s = trim(preg_replace('/^(pt|cv|ud|rsud|rsup|rs|klinik|apotek|toko|fa)\s+/', '', $s) ?? $s);
        }
        return $s;
    }

    private function matchComparisonRows(array $rows, string $targetName): array
    {
        $target = $this->normalizeVendorName($targetName);
        if ($target === '' || empty($rows)) {
            return [];
        }

        $matched = [];
        foreach ($rows as $row) {
            $candidate = $this->normalizeVendorName((string) ($row['nama_penyedia'] ?? ''));
            if ($candidate === '') {
                continue;
            }
            if ($candidate === $target) {
                $matched[] = $row;
                continue;
            }
            if (mb_strlen($target) >= 4 && mb_strlen($candidate) >= 4) {
                if (str_contains($candidate, $target) || str_contains($target, $candidate)) {
                    $matched[] = $row;
                }
            }
        }

        return $matched;
    }

    private function syncSupplierDebtsWithComparisons(array $supplierDebts, array $hutangComparisons): array
    {
        if (empty($supplierDebts) || empty($hutangComparisons)) {
            return $supplierDebts;
        }

        return array_values(array_map(function ($row) use ($hutangComparisons) {
            if (!is_array($row)) {
                return $row;
            }
            $matched = $this->matchComparisonRows($hutangComparisons, (string) ($row['nama_penyedia'] ?? ''));
            if (!empty($matched)) {
                $sum = 0.0;
                foreach ($matched as $comp) {
                    $sum += max(0.0, round((float) ($comp['nilai'] ?? 0), 2));
                }
                $row['total_hutang'] = round($sum, 2);
            }
            return $row;
        }, $supplierDebts));
    }

    private function loadComparisonOutletSuggestions(): array
    {
        $names = [];
        try {
            if (Schema::hasTable('outlets') && Schema::hasColumn('outlets', 'name')) {
                $names = array_merge($names, Outlet::pluck('name')->all());
            }
        } catch (\Throwable $e) {
        }

        try {
            if (Schema::hasTable('direksi_comparisons')) {
                $names = array_merge(
                    $names,
                    DireksiComparison::where('category', DireksiComparison::CATEGORY_CN)
                        ->distinct()
                        ->pluck('nama_penyedia')
                        ->all()
                );
            }
        } catch (\Throwable $e) {
        }

        try {
            if (Schema::hasTable('direksi_requests')) {
                $requests = DireksiRequest::latest('id')->limit(100)->get(['cn_items']);
                foreach ($requests as $req) {
                    foreach ((array) $req->cn_items as $row) {
                        if (!empty($row['nama_tujuan'])) {
                            $names[] = (string) $row['nama_tujuan'];
                        }
                    }
                }
            }
        } catch (\Throwable $e) {
        }

        $clean = [];
        foreach ($names as $name) {
            $trimmed = trim((string) $name);
            if ($trimmed !== '') {
                $clean[mb_strtolower($trimmed)] = $trimmed;
            }
        }
        $values = array_values($clean);
        sort($values, SORT_NATURAL | SORT_FLAG_CASE);
        return array_slice($values, 0, 400);
    }

    private function loadComparisonVendorSuggestions(): array
    {
        $names = [];
        try {
            if (Schema::hasTable('providers') && Schema::hasColumn('providers', 'name')) {
                $names = array_merge($names, Provider::pluck('name')->all());
            }
        } catch (\Throwable $e) {
        }

        try {
            if (Schema::hasTable('direksi_comparisons')) {
                $names = array_merge($names, DireksiComparison::distinct()->pluck('nama_penyedia')->all());
            }
        } catch (\Throwable $e) {
        }

        try {
            if (Schema::hasTable('direksi_requests')) {
                $requests = DireksiRequest::latest('id')->limit(100)->get(['supplier_debt_items', 'cn_items']);
                foreach ($requests as $req) {
                    foreach ((array) $req->supplier_debt_items as $row) {
                        if (!empty($row['nama_penyedia'])) {
                            $names[] = (string) $row['nama_penyedia'];
                        }
                    }
                    foreach ((array) $req->cn_items as $row) {
                        if (!empty($row['nama_tujuan'])) {
                            $names[] = (string) $row['nama_tujuan'];
                        }
                    }
                }
            }
        } catch (\Throwable $e) {
        }

        $clean = [];
        foreach ($names as $name) {
            $trimmed = trim((string) $name);
            if ($trimmed !== '') {
                $clean[mb_strtolower($trimmed)] = $trimmed;
            }
        }
        $values = array_values($clean);
        sort($values, SORT_NATURAL | SORT_FLAG_CASE);
        return array_slice($values, 0, 400);
    }

    private function loadFormMasterData(): array
    {
        $companies = [];
        try {
            $companies = Company::orderBy('name')->pluck('name')->filter()->values()->all();
        } catch (\Throwable $e) {
        }
        if (empty($companies)) {
            $companies = ['PT MSI'];
        }

        $hutangComparisons = $this->loadGroupedComparisons()['hutang'] ?? [];

        $providers = [];
        try {
            if (Schema::hasTable('providers') && Schema::hasColumn('providers', 'name')) {
                $providers = Provider::orderBy('name')->pluck('name')->filter()->unique()->values()->take(300)->all();
            }
        } catch (\Throwable $e) {
        }

        if (!empty($hutangComparisons)) {
            $seen = [];
            $mergedProviders = [];
            foreach ($providers as $name) {
                $clean = trim((string) $name);
                $key = mb_strtolower($clean);
                if ($clean !== '' && !isset($seen[$key])) {
                    $seen[$key] = true;
                    $mergedProviders[] = $clean;
                }
            }
            foreach ($hutangComparisons as $row) {
                $clean = trim((string) ($row['nama_penyedia'] ?? ''));
                $key = mb_strtolower($clean);
                if ($clean !== '' && !isset($seen[$key])) {
                    $seen[$key] = true;
                    $mergedProviders[] = $clean;
                }
            }
            natcasesort($mergedProviders);
            $providers = array_values($mergedProviders);
        }

        $outlets = [];
        try {
            if (Schema::hasTable('outlets') && Schema::hasColumn('outlets', 'name')) {
                $outlets = Outlet::orderBy('name')->pluck('name')->filter()->unique()->values()->take(300)->all();
            }
        } catch (\Throwable $e) {
        }

        $products = [];
        try {
            if (Schema::hasTable('products') && Schema::hasColumn('products', 'name')) {
                $products = Product::orderBy('name')->pluck('name')->filter()->unique()->values()->take(300)->all();
            }
        } catch (\Throwable $e) {
        }

        return [
            'companies' => $companies,
            'providers' => $providers,
            'outlets' => $outlets,
            'products' => $products,
            'hutangComparisons' => $hutangComparisons,
            'defaultOperationalGroups' => DireksiRequest::DEFAULT_OPERATIONAL_GROUPS,
        ];
    }

    private function validateAndBuildPayload(Request $request): array
    {
        $request->validate([
            'company_name' => 'required|string|max:255',
            'budget_date' => 'required|date',
            'current_balance' => 'nullable',
            'notes' => 'nullable|string|max:3000',
            'trading_cash_items' => 'nullable|array|max:200',
            'supplier_debt_items' => 'nullable|array|max:200',
            'expedition_debt_items' => 'nullable|array|max:200',
            'operational_groups' => 'nullable|array|max:30',
            'cn_items' => 'nullable|array|max:200',
            'pabrikan_items' => 'nullable|array|max:200',
        ], [
            'company_name.required' => 'Perusahaan / PT wajib dipilih.',
            'budget_date.required' => 'Tanggal anggaran wajib diisi.',
            'budget_date.date' => 'Format tanggal anggaran tidak valid.',
        ]);

        $tradingCash = [];
        foreach ((array) $request->input('trading_cash_items', []) as $row) {
            if (!is_array($row)) {
                continue;
            }
            $item = [
                'tanggal_pengajuan' => $this->normalizeDateOrNull($row['tanggal_pengajuan'] ?? null),
                'nama_outlet' => trim((string) ($row['nama_outlet'] ?? '')),
                'nama_produk' => trim((string) ($row['nama_produk'] ?? '')),
                'qty' => $this->parseQuantity($row['qty'] ?? 0),
                'satuan' => trim((string) ($row['satuan'] ?? '')),
                'penyedia' => trim((string) ($row['penyedia'] ?? '')),
                'total_pengajuan' => $this->parseAmount($row['total_pengajuan'] ?? 0),
                'approved' => false,
                'approved_amount' => 0.0,
            ];
            $draftId = isset($row['draft_item_id']) && is_numeric($row['draft_item_id']) && (int) $row['draft_item_id'] > 0
                ? (int) $row['draft_item_id']
                : null;
            if ($draftId !== null) {
                $item['draft_item_id'] = $draftId;
            }
            $hasContent = $item['nama_outlet'] !== ''
                || $item['nama_produk'] !== ''
                || $item['penyedia'] !== ''
                || $item['satuan'] !== ''
                || $item['qty'] > 0
                || $item['total_pengajuan'] > 0;
            if ($hasContent) {
                $tradingCash[] = $item;
            }
        }

        $supplierDebts = [];
        foreach ((array) $request->input('supplier_debt_items', []) as $row) {
            if (!is_array($row)) {
                continue;
            }
            $item = [
                'nama_penyedia' => trim((string) ($row['nama_penyedia'] ?? '')),
                'total_hutang' => $this->parseAmount($row['total_hutang'] ?? 0),
                'rencana_realisasi' => $this->parseAmount($row['rencana_realisasi'] ?? 0),
                'keterangan' => trim((string) ($row['keterangan'] ?? '')),
                'approved' => false,
                'approved_amount' => 0.0,
            ];
            $draftId = isset($row['draft_item_id']) && is_numeric($row['draft_item_id']) && (int) $row['draft_item_id'] > 0
                ? (int) $row['draft_item_id']
                : null;
            if ($draftId !== null) {
                $item['draft_item_id'] = $draftId;
            }
            $hasContent = $item['nama_penyedia'] !== ''
                || $item['keterangan'] !== ''
                || $item['total_hutang'] > 0
                || $item['rencana_realisasi'] > 0;
            if ($hasContent) {
                $supplierDebts[] = $item;
            }
        }

        if (!empty($supplierDebts)) {
            $hutangComparisons = $this->loadGroupedComparisons()['hutang'] ?? [];
            $supplierDebts = $this->syncSupplierDebtsWithComparisons($supplierDebts, $hutangComparisons);
        }

        $expeditionDebts = [];
        foreach ((array) $request->input('expedition_debt_items', []) as $row) {
            if (!is_array($row)) {
                continue;
            }
            $item = [
                'nama_ekspedisi' => trim((string) ($row['nama_ekspedisi'] ?? '')),
                'total_hutang' => $this->parseAmount($row['total_hutang'] ?? 0),
                'approved' => false,
                'approved_amount' => 0.0,
            ];
            $draftId = isset($row['draft_item_id']) && is_numeric($row['draft_item_id']) && (int) $row['draft_item_id'] > 0
                ? (int) $row['draft_item_id']
                : null;
            if ($draftId !== null) {
                $item['draft_item_id'] = $draftId;
            }
            if ($item['nama_ekspedisi'] !== '' || $item['total_hutang'] > 0) {
                $expeditionDebts[] = $item;
            }
        }

        $operationalGroups = [];
        $operationalRowCount = 0;
        foreach ((array) $request->input('operational_groups', []) as $group) {
            if (!is_array($group)) {
                continue;
            }
            $title = mb_strtoupper(trim((string) ($group['title'] ?? '')));
            if ($title === '') {
                $title = 'OPERASIONAL LAINNYA';
            }
            $cleanItems = [];
            foreach ((array) ($group['items'] ?? []) as $row) {
                if (!is_array($row)) {
                    continue;
                }
                $item = [
                    'keterangan' => trim((string) ($row['keterangan'] ?? '')),
                    'nominal' => $this->parseAmount($row['nominal'] ?? 0),
                    'keterangan_tambahan' => trim((string) ($row['keterangan_tambahan'] ?? '')),
                    'approved' => false,
                    'approved_amount' => 0.0,
                ];
                if ($item['keterangan'] !== '' || $item['keterangan_tambahan'] !== '' || $item['nominal'] > 0) {
                    $cleanItems[] = $item;
                    $operationalRowCount++;
                }
            }
            if (!empty($cleanItems)) {
                $operationalGroups[] = [
                    'title' => $title,
                    'items' => $cleanItems,
                ];
            }
        }

        $cnItems = [];
        foreach ((array) $request->input('cn_items', []) as $row) {
            if (!is_array($row)) {
                continue;
            }
            $methodRaw = strtoupper(trim((string) ($row['metode_bayar'] ?? 'TF')));
            $method = in_array($methodRaw, ['TF', 'CASH'], true) ? $methodRaw : 'TF';
            $item = [
                'nama_tujuan' => trim((string) ($row['nama_tujuan'] ?? '')),
                'nilai_inv' => $this->parseAmount($row['nilai_inv'] ?? 0),
                'tanggal_bayar' => $this->normalizeDateOrNull($row['tanggal_bayar'] ?? null),
                'nilai_cn' => $this->parseAmount($row['nilai_cn'] ?? 0),
                'metode_bayar' => $method,
                'keterangan' => trim((string) ($row['keterangan'] ?? '')),
                'approved' => false,
                'approved_amount' => 0.0,
            ];
            $draftId = isset($row['draft_item_id']) && is_numeric($row['draft_item_id']) && (int) $row['draft_item_id'] > 0
                ? (int) $row['draft_item_id']
                : null;
            if ($draftId !== null) {
                $item['draft_item_id'] = $draftId;
            }
            $hasContent = $item['nama_tujuan'] !== ''
                || $item['keterangan'] !== ''
                || $item['tanggal_bayar'] !== null
                || $item['nilai_inv'] > 0
                || $item['nilai_cn'] > 0;
            if ($hasContent) {
                $cnItems[] = $item;
            }
        }

        $pabrikanItems = [];
        foreach ((array) $request->input('pabrikan_items', []) as $row) {
            if (!is_array($row)) {
                continue;
            }
            $item = [
                'penyedia' => trim((string) ($row['penyedia'] ?? '')),
                'dp' => $this->parseAmount($row['dp'] ?? 0),
                'pelunasan' => $this->parseAmount($row['pelunasan'] ?? 0),
                'keterangan' => trim((string) ($row['keterangan'] ?? '')),
                'approved' => false,
                'approved_amount' => 0.0,
            ];
            if ($item['penyedia'] !== '' || $item['keterangan'] !== '' || $item['dp'] > 0 || $item['pelunasan'] > 0) {
                $pabrikanItems[] = $item;
            }
        }

        $totalRows = count($tradingCash) + count($supplierDebts) + count($expeditionDebts) + $operationalRowCount + count($cnItems) + count($pabrikanItems);
        if ($totalRows === 0) {
            throw ValidationException::withMessages([
                'items' => 'Isi minimal 1 baris data pada salah satu seksi.',
            ]);
        }

        $totalTradingCash = round(collect($tradingCash)->sum('total_pengajuan'), 2);
        $totalSupplierDebt = round(collect($supplierDebts)->sum('total_hutang'), 2);
        $totalSupplierRealization = round(collect($supplierDebts)->sum('rencana_realisasi'), 2);
        $totalExpeditionDebt = round(collect($expeditionDebts)->sum('total_hutang'), 2);
        $totalOperational = round(
            collect($operationalGroups)->sum(fn($g) => collect($g['items'])->sum('nominal')),
            2
        );
        $totalCnInvoice = round(collect($cnItems)->sum('nilai_inv'), 2);
        $totalCn = round(collect($cnItems)->sum('nilai_cn'), 2);
        $totalPabrikanDp = round(collect($pabrikanItems)->sum('dp'), 2);
        $totalPabrikanPelunasan = round(collect($pabrikanItems)->sum('pelunasan'), 2);
        $totalPabrikan = round($totalPabrikanDp + $totalPabrikanPelunasan, 2);

        $currentBalance = $this->parseAmount($request->input('current_balance', 0));
        $grandTotal = round($totalTradingCash + $totalSupplierRealization + $totalExpeditionDebt + $totalOperational + $totalCn + $totalPabrikan, 2);
        $remainingBalance = round($currentBalance - $grandTotal, 2);

        return [
            'company_name' => trim((string) $request->input('company_name')),
            'budget_date' => $this->normalizeDateOrNull($request->input('budget_date')) ?? now()->format('Y-m-d'),
            'trading_cash_items' => $tradingCash,
            'supplier_debt_items' => $supplierDebts,
            'expedition_debt_items' => $expeditionDebts,
            'operational_groups' => $operationalGroups,
            'cn_items' => $cnItems,
            'pabrikan_items' => $pabrikanItems,
            'total_trading_cash' => $totalTradingCash,
            'total_supplier_debt' => $totalSupplierDebt,
            'total_supplier_realization' => $totalSupplierRealization,
            'total_expedition_debt' => $totalExpeditionDebt,
            'total_operational' => $totalOperational,
            'total_cn_invoice' => $totalCnInvoice,
            'total_cn' => $totalCn,
            'total_pabrikan_dp' => $totalPabrikanDp,
            'total_pabrikan_pelunasan' => $totalPabrikanPelunasan,
            'total_pabrikan' => $totalPabrikan,
            'current_balance' => $currentBalance,
            'grand_total' => $grandTotal,
            'remaining_balance' => $remainingBalance,
            'notes' => trim((string) ($request->input('notes') ?? '')) ?: null,
        ];
    }

    private function normalizeDraftRow(string $section, array $row, array $hutangComparisons = []): array
    {
        if ($section === DireksiDraftItem::SECTION_TRADING_CASH) {
            $payload = [
                'tanggal_pengajuan' => $this->normalizeDateOrNull($row['tanggal_pengajuan'] ?? null),
                'nama_outlet' => trim((string) ($row['nama_outlet'] ?? '')),
                'nama_produk' => trim((string) ($row['nama_produk'] ?? '')),
                'qty' => $this->parseQuantity($row['qty'] ?? 0),
                'satuan' => trim((string) ($row['satuan'] ?? '')),
                'penyedia' => trim((string) ($row['penyedia'] ?? '')),
                'total_pengajuan' => $this->parseAmount($row['total_pengajuan'] ?? 0),
            ];
            $hasContent = $payload['nama_outlet'] !== ''
                || $payload['nama_produk'] !== ''
                || $payload['penyedia'] !== ''
                || $payload['satuan'] !== ''
                || $payload['qty'] > 0
                || $payload['total_pengajuan'] > 0;

            return [
                'payload' => $payload,
                'amount' => $payload['total_pengajuan'],
                'draft_date' => $payload['tanggal_pengajuan'] ?? now()->format('Y-m-d'),
                'hasContent' => $hasContent,
            ];
        }

        if ($section === DireksiDraftItem::SECTION_SUPPLIER_DEBT) {
            $payload = [
                'nama_penyedia' => trim((string) ($row['nama_penyedia'] ?? '')),
                'total_hutang' => $this->parseAmount($row['total_hutang'] ?? 0),
                'rencana_realisasi' => $this->parseAmount($row['rencana_realisasi'] ?? 0),
                'keterangan' => trim((string) ($row['keterangan'] ?? '')),
            ];
            if ($payload['nama_penyedia'] !== '' && !empty($hutangComparisons)) {
                $synced = $this->syncSupplierDebtsWithComparisons([$payload], $hutangComparisons);
                $payload = $synced[0] ?? $payload;
            }
            $hasContent = $payload['nama_penyedia'] !== ''
                || $payload['keterangan'] !== ''
                || $payload['total_hutang'] > 0
                || $payload['rencana_realisasi'] > 0;

            return [
                'payload' => $payload,
                'amount' => $payload['rencana_realisasi'],
                'draft_date' => $this->normalizeDateOrNull($row['draft_date'] ?? null) ?? now()->format('Y-m-d'),
                'hasContent' => $hasContent,
            ];
        }

        if ($section === DireksiDraftItem::SECTION_EXPEDITION_DEBT) {
            $payload = [
                'nama_ekspedisi' => trim((string) ($row['nama_ekspedisi'] ?? '')),
                'total_hutang' => $this->parseAmount($row['total_hutang'] ?? 0),
            ];
            $hasContent = $payload['nama_ekspedisi'] !== '' || $payload['total_hutang'] > 0;

            return [
                'payload' => $payload,
                'amount' => $payload['total_hutang'],
                'draft_date' => $this->normalizeDateOrNull($row['draft_date'] ?? null) ?? now()->format('Y-m-d'),
                'hasContent' => $hasContent,
            ];
        }

        $methodRaw = strtoupper(trim((string) ($row['metode_bayar'] ?? 'TF')));
        $method = in_array($methodRaw, ['TF', 'CASH'], true) ? $methodRaw : 'TF';
        $payload = [
            'nama_tujuan' => trim((string) ($row['nama_tujuan'] ?? '')),
            'nilai_inv' => $this->parseAmount($row['nilai_inv'] ?? 0),
            'tanggal_bayar' => $this->normalizeDateOrNull($row['tanggal_bayar'] ?? null),
            'nilai_cn' => $this->parseAmount($row['nilai_cn'] ?? 0),
            'metode_bayar' => $method,
            'keterangan' => trim((string) ($row['keterangan'] ?? '')),
        ];
        $hasContent = $payload['nama_tujuan'] !== ''
            || $payload['keterangan'] !== ''
            || $payload['tanggal_bayar'] !== null
            || $payload['nilai_inv'] > 0
            || $payload['nilai_cn'] > 0;

        return [
            'payload' => $payload,
            'amount' => $payload['nilai_cn'],
            'draft_date' => $payload['tanggal_bayar'] ?? now()->format('Y-m-d'),
            'hasContent' => $hasContent,
        ];
    }

    private function serializeDraftItem(DireksiDraftItem $item, array $hutangComparisons = []): array
    {
        $payload = is_array($item->payload) ? $item->payload : [];
        if ($item->section === DireksiDraftItem::SECTION_SUPPLIER_DEBT && !empty($hutangComparisons)) {
            $synced = $this->syncSupplierDebtsWithComparisons([$payload], $hutangComparisons);
            $payload = $synced[0] ?? $payload;
        }

        $req = $item->relationLoaded('direksiRequest') ? $item->direksiRequest : null;
        $creator = $item->relationLoaded('creator') ? $item->creator : null;

        return [
            'id' => (int) $item->id,
            'source' => (string) $item->source,
            'section' => (string) $item->section,
            'company_name' => (string) ($item->company_name ?: 'PT MSI'),
            'draft_date' => $item->draft_date ? $item->draft_date->format('Y-m-d') : null,
            'payload' => $payload,
            'amount' => round((float) $item->amount, 2),
            'status' => (string) ($item->status ?: DireksiDraftItem::STATUS_DRAFT),
            'direksi_request_id' => $item->direksi_request_id ? (int) $item->direksi_request_id : null,
            'direksi_request' => $req ? [
                'id' => (int) $req->id,
                'company_name' => (string) $req->company_name,
                'budget_date' => $req->budget_date ? $req->budget_date->format('Y-m-d') : null,
                'status' => (string) $req->status,
            ] : null,
            'creator_name' => $creator ? (string) $creator->name : '-',
            'created_at' => $item->created_at?->toIso8601String(),
            'submitted_at' => $item->submitted_at?->toIso8601String(),
        ];
    }

    private function loadAvailableDraftItems(?int $attachedToDireksiId = null, array $hutangComparisons = []): array
    {
        try {
            if (!Schema::hasTable('direksi_draft_items')) {
                return [];
            }

            $query = DireksiDraftItem::query()
                ->with(['creator:id,name'])
                ->where(function ($q) use ($attachedToDireksiId) {
                    $q->where('status', DireksiDraftItem::STATUS_DRAFT);
                    if ($attachedToDireksiId !== null) {
                        $q->orWhere('direksi_request_id', $attachedToDireksiId);
                    }
                })
                ->orderByRaw("CASE WHEN status = 'draft' THEN 0 ELSE 1 END")
                ->orderByDesc('draft_date')
                ->orderByDesc('id');

            return $query->get()
                ->map(fn($item) => $this->serializeDraftItem($item, $hutangComparisons))
                ->values()
                ->all();
        } catch (\Throwable $e) {
            Log::warning('Direksi draft items load warning: ' . $e->getMessage());
            return [];
        }
    }

    private function loadPendingDraftCounts(): array
    {
        $counts = [
            'purchase' => 0,
            'marketing_support' => 0,
            'total' => 0,
        ];

        try {
            if (!Schema::hasTable('direksi_draft_items')) {
                return $counts;
            }

            $rows = DireksiDraftItem::query()
                ->selectRaw('source, COUNT(*) as cnt')
                ->where('status', DireksiDraftItem::STATUS_DRAFT)
                ->groupBy('source')
                ->get();

            foreach ($rows as $row) {
                if ($row->source === DireksiDraftItem::SOURCE_PURCHASE) {
                    $counts['purchase'] = (int) $row->cnt;
                } elseif ($row->source === DireksiDraftItem::SOURCE_MARKETING_SUPPORT) {
                    $counts['marketing_support'] = (int) $row->cnt;
                }
            }
            $counts['total'] = $counts['purchase'] + $counts['marketing_support'];
        } catch (\Throwable $e) {
            Log::warning('Direksi draft counts warning: ' . $e->getMessage());
        }

        return $counts;
    }

    private function extractDraftItemIdsBySection(array $payload): array
    {
        $map = [
            DireksiDraftItem::SECTION_TRADING_CASH => [],
            DireksiDraftItem::SECTION_SUPPLIER_DEBT => [],
            DireksiDraftItem::SECTION_EXPEDITION_DEBT => [],
            DireksiDraftItem::SECTION_CN => [],
        ];

        $sectionKeys = [
            DireksiDraftItem::SECTION_TRADING_CASH => 'trading_cash_items',
            DireksiDraftItem::SECTION_SUPPLIER_DEBT => 'supplier_debt_items',
            DireksiDraftItem::SECTION_EXPEDITION_DEBT => 'expedition_debt_items',
            DireksiDraftItem::SECTION_CN => 'cn_items',
        ];

        foreach ($sectionKeys as $section => $field) {
            foreach ((array) ($payload[$field] ?? []) as $row) {
                if (!is_array($row)) {
                    continue;
                }
                if (isset($row['draft_item_id']) && is_numeric($row['draft_item_id']) && (int) $row['draft_item_id'] > 0) {
                    $map[$section][] = (int) $row['draft_item_id'];
                }
            }
            $map[$section] = array_values(array_unique($map[$section]));
        }

        return $map;
    }

    private function syncLinkedDraftItems(DireksiRequest $direksi, array $payload, $user, bool $isUpdate = false): void
    {
        if (!Schema::hasTable('direksi_draft_items')) {
            return;
        }

        $bySection = $this->extractDraftItemIdsBySection($payload);
        $expectedSectionById = [];
        foreach ($bySection as $section => $ids) {
            foreach ($ids as $draftId) {
                $expectedSectionById[$draftId] = $section;
            }
        }
        $requestedIds = array_keys($expectedSectionById);

        $existingAttached = $isUpdate
            ? DireksiDraftItem::where('direksi_request_id', $direksi->id)->lockForUpdate()->get()->keyBy('id')
            : collect();

        $lockedRequested = !empty($requestedIds)
            ? DireksiDraftItem::whereIn('id', $requestedIds)->lockForUpdate()->get()->keyBy('id')
            : collect();

        foreach ($expectedSectionById as $draftId => $expectedSection) {
            $draft = $lockedRequested->get($draftId);
            if (!$draft) {
                throw ValidationException::withMessages([
                    'items' => 'Sebagian item draft yang dipilih sudah dihapus. Muat ulang halaman lalu periksa kembali.',
                ]);
            }
            if ((string) $draft->section !== $expectedSection) {
                throw ValidationException::withMessages([
                    'items' => 'Item draft tidak sesuai dengan seksi pengajuan.',
                ]);
            }
            $alreadyUsedElsewhere = $draft->status === DireksiDraftItem::STATUS_SUBMITTED
                && (int) ($draft->direksi_request_id ?? 0) !== (int) $direksi->id;
            if ($alreadyUsedElsewhere) {
                throw ValidationException::withMessages([
                    'items' => 'Sebagian item draft yang dipilih sudah dikirim pada pengajuan lain. Muat ulang halaman lalu pilih ulang.',
                ]);
            }
        }

        if ($isUpdate && $existingAttached->isNotEmpty()) {
            $releaseIds = $existingAttached->keys()
                ->filter(fn($id) => !in_array((int) $id, $requestedIds, true))
                ->values()
                ->all();

            if (!empty($releaseIds)) {
                DireksiDraftItem::whereIn('id', $releaseIds)->update([
                    'status' => DireksiDraftItem::STATUS_DRAFT,
                    'direksi_request_id' => null,
                    'submitted_at' => null,
                    'updated_by' => $user->id,
                    'updated_at' => now(),
                ]);
            }
        }

        if (!empty($requestedIds)) {
            $now = now();
            foreach ($requestedIds as $draftId) {
                $draft = $lockedRequested->get($draftId);
                if (!$draft) {
                    continue;
                }
                $draft->status = DireksiDraftItem::STATUS_SUBMITTED;
                $draft->direksi_request_id = $direksi->id;
                if (!$draft->submitted_at) {
                    $draft->submitted_at = $now;
                }
                $draft->updated_by = $user->id;
                $draft->save();
            }
        }
    }

    public function redirectEntry()
    {
        $this->ensureSchemaAndToggle();
        $user = Auth::user();

        if ($this->userHasToggle($user, self::FEATURE_PENGAJUAN)) {
            return redirect()->route('direksi.pengajuan');
        }

        if ($this->userHasToggle($user, self::FEATURE_PURCHASE)) {
            return redirect()->route('direksi.purchase.index');
        }

        if ($this->userHasToggle($user, self::FEATURE_MARKETING_SUPPORT)) {
            return redirect()->route('direksi.marketing-support.index');
        }

        if ($this->userHasToggle($user, self::FEATURE_RIWAYAT)) {
            return redirect()->route('direksi.riwayat');
        }

        return redirect()
            ->route('dashboard')
            ->with('error', 'Akses ditolak: Sub-menu Direksi dinonaktifkan untuk akun Anda.');
    }

    public function pengajuan(Request $request)
    {
        $this->ensureSchemaAndToggle();
        $user = Auth::user();

        if (!$this->userHasToggle($user, self::FEATURE_PENGAJUAN)) {
            if ($this->userHasToggle($user, self::FEATURE_PURCHASE)) {
                return redirect()->route('direksi.purchase.index');
            }
            if ($this->userHasToggle($user, self::FEATURE_MARKETING_SUPPORT)) {
                return redirect()->route('direksi.marketing-support.index');
            }
            if ($this->userHasToggle($user, self::FEATURE_RIWAYAT)) {
                return redirect()->route('direksi.riwayat');
            }
            return redirect()
                ->route('dashboard')
                ->with('error', 'Akses ditolak: Sub-menu Pengajuan Direksi dinonaktifkan untuk akun Anda.');
        }

        return $this->renderList($request, $user, 'pengajuan');
    }

    public function riwayat(Request $request)
    {
        $this->ensureSchemaAndToggle();
        $user = Auth::user();

        if (!$this->userHasToggle($user, self::FEATURE_RIWAYAT)) {
            if ($this->userHasToggle($user, self::FEATURE_PENGAJUAN)) {
                return redirect()
                    ->route('direksi.pengajuan')
                    ->with('error', 'Akses ditolak: Sub-menu Riwayat Pengajuan dinonaktifkan untuk akun Anda.');
            }
            return redirect()
                ->route('dashboard')
                ->with('error', 'Akses ditolak: Sub-menu Riwayat Pengajuan dinonaktifkan untuk akun Anda.');
        }

        return $this->renderList($request, $user, 'riwayat');
    }

    private function renderList(Request $request, $user, string $viewMode)
    {
        $isRiwayat = $viewMode === 'riwayat';
        $baseQuery = DireksiRequest::query();
        if (!$isRiwayat) {
            $baseQuery->where('requester_id', $user->id);
        }

        $companyFilter = trim((string) $request->input('company', ''));
        if ($companyFilter !== '') {
            $baseQuery->where('company_name', $companyFilter);
        }

        $summaryRows = (clone $baseQuery)->get([
            'id',
            'status',
            'budget_date',
            'created_at',
            'current_balance',
            'grand_total',
            'trading_cash_items',
            'supplier_debt_items',
            'expedition_debt_items',
            'operational_groups',
            'cn_items',
            'pabrikan_items',
        ]);

        $recentCutoffDate = Carbon::today()->subWeek()->toDateString();
        $recentCutoffTs = Carbon::now()->subWeek();

        $recentCount = 0;
        $pendingCount = 0;
        $partialCount = 0;
        $approvedCount = 0;
        $pendingAmount = 0.0;
        $submittedAmount = 0.0;
        $approvedAmount = 0.0;

        foreach ($summaryRows as $row) {
            $m = $row->computeMetrics();
            $submittedAmount += $m['submitted_grand_total'];
            $approvedAmount += $m['approved_grand_total'];

            $isRecentRow = $row->budget_date
                ? $row->budget_date->toDateString() >= $recentCutoffDate
                : ($row->created_at && $row->created_at->gte($recentCutoffTs));
            if ($isRecentRow) {
                $recentCount++;
            }

            if ($m['derived_status'] === 'approved') {
                $approvedCount++;
            } elseif ($m['derived_status'] === 'partial') {
                $partialCount++;
            } else {
                $pendingCount++;
                $pendingAmount += $m['submitted_grand_total'];
            }
        }

        $summary = [
            'recent' => $recentCount,
            'total' => $summaryRows->count(),
            'pending' => $pendingCount,
            'partial' => $partialCount,
            'approved' => $approvedCount,
            'pending_amount' => round($pendingAmount, 2),
            'submitted_amount' => round($submittedAmount, 2),
            'approved_amount' => round($approvedAmount, 2),
        ];

        $tab = $request->input('tab');
        $allowedTabs = $isRiwayat
            ? ['recent', 'all', 'pending', 'partial', 'approved']
            : ['all', 'pending', 'partial', 'approved'];
        $defaultTab = $isRiwayat ? 'recent' : 'all';
        if (!in_array($tab, $allowedTabs, true)) {
            $tab = $defaultTab;
        }

        $listQuery = (clone $baseQuery)
            ->with(['requester:id,name', 'division:id,name', 'approver:id,name'])
            ->latest('budget_date')
            ->latest('id');

        if ($tab === 'recent') {
            $listQuery->where(function ($q) use ($recentCutoffDate, $recentCutoffTs) {
                $q->whereDate('budget_date', '>=', $recentCutoffDate)
                    ->orWhere(function ($q2) use ($recentCutoffTs) {
                        $q2->whereNull('budget_date')
                            ->where('created_at', '>=', $recentCutoffTs);
                    });
            });
        } elseif ($tab === 'pending') {
            $listQuery->whereNotIn('status', ['partial', 'approved']);
        } elseif ($tab === 'partial') {
            $listQuery->where('status', 'partial');
        } elseif ($tab === 'approved') {
            $listQuery->where('status', 'approved');
        }

        $search = trim((string) $request->input('search', ''));
        if ($search !== '') {
            $listQuery->where(function ($q) use ($search) {
                $q->where('reference_number', 'like', "%{$search}%")
                    ->orWhere('company_name', 'like', "%{$search}%")
                    ->orWhere('notes', 'like', "%{$search}%")
                    ->orWhereHas('requester', fn($u) => $u->where('name', 'like', "%{$search}%"));
            });
        }

        $month = trim((string) $request->input('month', ''));
        if (preg_match('/^\d{4}-\d{2}$/', $month)) {
            [$year, $mon] = explode('-', $month);
            $listQuery->whereYear('budget_date', (int) $year)->whereMonth('budget_date', (int) $mon);
        }

        // Summary metrics scoped strictly to the currently active tab & filters
        $activeSummaryRows = (clone $listQuery)
            ->without(['requester', 'division', 'approver'])
            ->get([
                'id',
                'status',
                'current_balance',
                'grand_total',
                'trading_cash_items',
                'supplier_debt_items',
                'expedition_debt_items',
                'operational_groups',
                'cn_items',
                'pabrikan_items',
            ]);
        $activePendingCount = 0;
        $activeSubmittedAmount = 0.0;
        $activeApprovedAmount = 0.0;
        foreach ($activeSummaryRows as $row) {
            $m = $row->computeMetrics();
            $activeSubmittedAmount += $m['submitted_grand_total'];
            $activeApprovedAmount += $m['approved_grand_total'];
            if (!in_array($m['derived_status'], ['approved', 'partial'], true)) {
                $activePendingCount++;
            }
        }
        $summary['active_pending'] = $activePendingCount;
        $summary['active_submitted_amount'] = round($activeSubmittedAmount, 2);
        $summary['active_approved_amount'] = round($activeApprovedAmount, 2);

        $requests = $listQuery->paginate(15)->withQueryString();

        $companyNames = [];
        try {
            $masterNames = Company::orderBy('name')->pluck('name')->all();
            $usedNames = DireksiRequest::distinct()->pluck('company_name')->all();
            $companyNames = array_values(array_unique(array_filter(array_merge($masterNames, $usedNames))));
            sort($companyNames);
        } catch (\Throwable $e) {
        }

        $pembandingCount = 0;
        $draftCounts = ['purchase' => 0, 'marketing_support' => 0, 'total' => 0];
        if (!$isRiwayat) {
            try {
                if (Schema::hasTable('direksi_comparisons')) {
                    $pembandingCount = DireksiComparison::count();
                }
            } catch (\Throwable $e) {
            }
            $draftCounts = $this->loadPendingDraftCounts();
        }

        return Inertia::render('Direksi/Index', [
            'requests' => $requests,
            'summary' => $summary,
            'companies' => $companyNames,
            'viewMode' => $viewMode,
            'canManagePembanding' => $this->canAccessPembanding($user),
            'canAccessPurchase' => $this->canAccessPurchase($user),
            'canAccessMarketingSupport' => $this->canAccessMarketingSupport($user),
            'pembandingCount' => $pembandingCount,
            'draftCounts' => $draftCounts,
            'filters' => [
                'tab' => $tab,
                'search' => $search,
                'company' => $companyFilter,
                'month' => $month,
            ],
        ]);
    }

    public function create()
    {
        $this->ensureSchemaAndToggle();
        $user = Auth::user();
        if (!$this->userHasToggle($user, self::FEATURE_PENGAJUAN)) {
            abort(403, 'Akses ditolak: Sub-menu Pengajuan Direksi dinonaktifkan untuk akun Anda.');
        }

        $master = $this->loadFormMasterData();
        $defaultCompany = $user->company?->name ?? ($master['companies'][0] ?? 'PT MSI');
        $draftItems = $this->loadAvailableDraftItems(null, $master['hutangComparisons'] ?? []);

        return Inertia::render('Direksi/Form', array_merge($master, [
            'mode' => 'create',
            'direksiRequest' => null,
            'draftItems' => $draftItems,
            'canAccessPurchase' => $this->canAccessPurchase($user),
            'canAccessMarketingSupport' => $this->canAccessMarketingSupport($user),
            'defaultCompany' => $defaultCompany,
            'defaultBudgetDate' => now()->format('Y-m-d'),
        ]));
    }

    public function store(Request $request)
    {
        $this->ensureSchemaAndToggle();
        $user = Auth::user();
        if (!$this->userHasToggle($user, self::FEATURE_PENGAJUAN)) {
            abort(403, 'Akses ditolak: Sub-menu Pengajuan Direksi dinonaktifkan untuk akun Anda.');
        }

        $payload = $this->validateAndBuildPayload($request);
        $payload['reference_number'] = DireksiRequest::generateReferenceNumber($payload['budget_date']);
        $payload['requester_id'] = $user->id;
        $payload['division_id'] = $user->division_id;
        $payload['status'] = 'pending';
        $payload['approval_logs'] = [[
            'action' => 'submitted',
            'actor_id' => $user->id,
            'actor_name' => $user->name,
            'notes' => $payload['notes'],
            'acted_at' => now()->toIso8601String(),
        ]];

        $created = DB::transaction(function () use ($payload, $user) {
            $created = DireksiRequest::create($payload);
            $this->syncLinkedDraftItems($created, $payload, $user, false);
            return $created;
        });

        return redirect()
            ->route('direksi.show', $created->id)
            ->with('success', 'Pengajuan anggaran (' . $created->reference_number . ') berhasil dikirim.');
    }

    public function show($id)
    {
        $this->ensureSchemaAndToggle();
        $user = Auth::user();
        $hasPengajuan = $this->userHasToggle($user, self::FEATURE_PENGAJUAN);
        $hasRiwayat = $this->userHasToggle($user, self::FEATURE_RIWAYAT);

        if (!$hasPengajuan && !$hasRiwayat) {
            abort(403, 'Akses ditolak: Sub-menu Direksi dinonaktifkan untuk akun Anda.');
        }

        $direksi = DireksiRequest::with(['requester:id,name', 'division:id,name', 'approver:id,name'])->findOrFail($id);
        $isOwner = (int) $direksi->requester_id === (int) $user->id;

        if (!$hasPengajuan || !$isOwner) {
            if ($hasRiwayat) {
                return redirect()->route('direksi.riwayat.show', $direksi->id);
            }
            abort(403, 'Anda hanya dapat melihat pengajuan milik Anda sendiri pada sub-menu Pengajuan Direksi.');
        }

        $canModify = $this->canModifySubmission($user, $direksi);

        return Inertia::render('Direksi/Show', [
            'direksiRequest' => $direksi,
            'viewMode' => 'pengajuan',
            'canToggleApproval' => false,
            'canEdit' => $canModify,
            'canDelete' => $canModify,
            'comparisons' => $this->loadGroupedComparisons(),
            'canManagePembanding' => $this->canAccessPembanding($user),
        ]);
    }

    public function showRiwayat($id)
    {
        $this->ensureSchemaAndToggle();
        $user = Auth::user();
        if (!$this->userHasToggle($user, self::FEATURE_RIWAYAT)) {
            abort(403, 'Akses ditolak: Sub-menu Riwayat Pengajuan dinonaktifkan untuk akun Anda.');
        }

        $direksi = DireksiRequest::with(['requester:id,name', 'division:id,name', 'approver:id,name'])->findOrFail($id);

        return Inertia::render('Direksi/Show', [
            'direksiRequest' => $direksi,
            'viewMode' => 'riwayat',
            'canToggleApproval' => true,
            'canEdit' => false,
            'canDelete' => false,
            'comparisons' => $this->loadGroupedComparisons(),
            'canManagePembanding' => false,
        ]);
    }

    public function edit($id)
    {
        $this->ensureSchemaAndToggle();
        $user = Auth::user();
        if (!$this->userHasToggle($user, self::FEATURE_PENGAJUAN)) {
            abort(403, 'Akses ditolak: Sub-menu Pengajuan Direksi dinonaktifkan untuk akun Anda.');
        }

        $direksi = DireksiRequest::findOrFail($id);
        if (!$this->canModifySubmission($user, $direksi)) {
            abort(403, 'Pengajuan tidak dapat diubah karena sudah ada item yang disetujui atau bukan milik Anda.');
        }

        $master = $this->loadFormMasterData();
        $draftItems = $this->loadAvailableDraftItems($direksi->id, $master['hutangComparisons'] ?? []);

        return Inertia::render('Direksi/Form', array_merge($master, [
            'mode' => 'edit',
            'direksiRequest' => $direksi,
            'draftItems' => $draftItems,
            'canAccessPurchase' => $this->canAccessPurchase($user),
            'canAccessMarketingSupport' => $this->canAccessMarketingSupport($user),
            'defaultCompany' => $direksi->company_name,
            'defaultBudgetDate' => $direksi->budget_date?->format('Y-m-d') ?? now()->format('Y-m-d'),
        ]));
    }

    public function update(Request $request, $id)
    {
        $this->ensureSchemaAndToggle();
        $user = Auth::user();
        if (!$this->userHasToggle($user, self::FEATURE_PENGAJUAN)) {
            abort(403, 'Akses ditolak: Sub-menu Pengajuan Direksi dinonaktifkan untuk akun Anda.');
        }

        $direksi = DireksiRequest::findOrFail($id);
        if (!$this->canModifySubmission($user, $direksi)) {
            abort(403, 'Pengajuan tidak dapat diubah karena sudah ada item yang disetujui atau bukan milik Anda.');
        }

        $payload = $this->validateAndBuildPayload($request);

        DB::transaction(function () use ($id, $payload, $user) {
            $locked = DireksiRequest::where('id', $id)->lockForUpdate()->firstOrFail();
            if (!$this->canModifySubmission($user, $locked)) {
                abort(403, 'Pengajuan tidak dapat diubah karena sudah ada item yang disetujui atau bukan milik Anda.');
            }
            $logs = is_array($locked->approval_logs) ? $locked->approval_logs : [];
            $logs[] = [
                'action' => 'updated',
                'actor_id' => $user->id,
                'actor_name' => $user->name,
                'notes' => 'Data pengajuan diperbarui.',
                'acted_at' => now()->toIso8601String(),
            ];
            $payload['status'] = 'pending';
            $payload['approval_logs'] = $logs;

            $this->syncLinkedDraftItems($locked, $payload, $user, true);
            $locked->update($payload);
        });

        return redirect()
            ->route('direksi.show', $direksi->id)
            ->with('success', 'Pengajuan anggaran berhasil diperbarui.');
    }

    public function toggleItem(Request $request, $id)
    {
        $this->ensureSchemaAndToggle();
        $user = Auth::user();
        if (!$this->userHasToggle($user, self::FEATURE_RIWAYAT)) {
            abort(403, 'Akses ditolak: Anda tidak memiliki akses persetujuan pada Riwayat Pengajuan.');
        }

        $validated = $request->validate([
            'section' => 'required|in:trading_cash,supplier_debt,expedition_debt,operational,cn,pabrikan',
            'index' => 'required|integer|min:0',
            'group_index' => 'nullable|integer|min:0',
            'approved' => 'required_without:approved_amount|boolean',
            'approved_amount' => 'nullable',
            'keterangan_direksi' => 'nullable|string|max:500',
        ]);

        $section = $validated['section'];
        $index = (int) $validated['index'];
        $groupIndex = isset($validated['group_index']) ? (int) $validated['group_index'] : null;
        $rawCustomAmount = $request->input('approved_amount');
        $hasCustomAmount = $request->has('approved_amount')
            && $rawCustomAmount !== null
            && trim((string) $rawCustomAmount) !== '';
        $hasItemNote = $request->has('keterangan_direksi');
        $incomingItemNote = $hasItemNote ? trim((string) ($validated['keterangan_direksi'] ?? '')) : null;

        if ($hasCustomAmount && preg_match('/^\s*-/', (string) $rawCustomAmount)) {
            throw ValidationException::withMessages([
                'approved_amount' => 'Nominal tidak boleh negatif.',
            ]);
        }

        $parsedCustomAmount = $hasCustomAmount ? $this->parseAmount($rawCustomAmount) : null;
        $requestedApproved = isset($validated['approved']) ? (bool) $validated['approved'] : false;

        [$updated, $resultState, $resultAmount] = DB::transaction(function () use (
            $id,
            $section,
            $index,
            $groupIndex,
            $hasCustomAmount,
            $parsedCustomAmount,
            $requestedApproved,
            $hasItemNote,
            $incomingItemNote,
            $user
        ) {
            $direksi = DireksiRequest::where('id', $id)->lockForUpdate()->firstOrFail();
            $recordStatus = (string) ($direksi->status ?? 'pending');
            [$tradingCash, $supplierDebts, $expeditionDebts, $operationalGroups, $cnItems, $pabrikanItems] = $this->normalizeRecordItems($direksi);

            if ($section === 'trading_cash') {
                if (!isset($tradingCash[$index])) {
                    abort(422, 'Baris Trading Cash tidak ditemukan.');
                }
                $row = &$tradingCash[$index];
                $name = $row['nama_produk'] ?: ($row['nama_outlet'] ?: 'Baris ' . ($index + 1));
                $sectionTag = '[01 Trading Cash] ';
            } elseif ($section === 'supplier_debt') {
                if (!isset($supplierDebts[$index])) {
                    abort(422, 'Baris Hutang Penyedia tidak ditemukan.');
                }
                $row = &$supplierDebts[$index];
                $name = $row['nama_penyedia'] ?: 'Penyedia ' . ($index + 1);
                $sectionTag = '[02 Hutang Penyedia] ';
            } elseif ($section === 'expedition_debt') {
                if (!isset($expeditionDebts[$index])) {
                    abort(422, 'Baris Hutang Ekspedisi tidak ditemukan.');
                }
                $row = &$expeditionDebts[$index];
                $name = $row['nama_ekspedisi'] ?: 'Ekspedisi ' . ($index + 1);
                $sectionTag = '[03 Hutang Ekspedisi] ';
            } elseif ($section === 'cn') {
                if (!isset($cnItems[$index])) {
                    abort(422, 'Baris Pengajuan CN tidak ditemukan.');
                }
                $row = &$cnItems[$index];
                $name = $row['nama_tujuan'] ?: 'CN ' . ($index + 1);
                $sectionTag = '[05 Pengajuan CN] ';
            } elseif ($section === 'pabrikan') {
                if (!isset($pabrikanItems[$index])) {
                    abort(422, 'Baris Pengeluaran Pabrikan tidak ditemukan.');
                }
                $row = &$pabrikanItems[$index];
                $name = $row['penyedia'] ?: 'Pabrikan ' . ($index + 1);
                $sectionTag = '[06 Pabrikan] ';
            } else {
                if ($groupIndex === null || !isset($operationalGroups[$groupIndex]['items'][$index])) {
                    abort(422, 'Baris Operasional tidak ditemukan.');
                }
                $groupTitle = $operationalGroups[$groupIndex]['title'] ?: 'OPERASIONAL';
                $row = &$operationalGroups[$groupIndex]['items'][$index];
                $name = $row['keterangan'] ?: 'Baris ' . ($index + 1);
                $sectionTag = '[04 ' . $groupTitle . '] ';
            }

            $submitted = DireksiRequest::itemSubmittedAmount($section, $row);
            $prevState = DireksiRequest::itemApprovalState($section, $row, $recordStatus);
            $prevAmount = DireksiRequest::itemApprovedAmount($section, $row, $recordStatus);
            $label = $sectionTag . $name . ' (' . $this->formatRupiahPlain($submitted) . ')';

            if ($hasCustomAmount) {
                $nextAmount = round(max(0.0, $parsedCustomAmount), 2);
                $nextApproved = $nextAmount > 0.0001;
            } else {
                $nextApproved = $requestedApproved;
                $nextAmount = $nextApproved ? $submitted : 0.0;
            }

            $prevNote = trim((string) ($row['keterangan_direksi'] ?? ''));
            $row['approved'] = $nextApproved;
            $row['approved_amount'] = $nextAmount;
            if ($hasItemNote) {
                $row['keterangan_direksi'] = $incomingItemNote ?? '';
            }
            $nextNote = trim((string) ($row['keterangan_direksi'] ?? ''));
            $nextState = DireksiRequest::itemApprovalState($section, $row, 'pending');
            unset($row);

            $direksi->trading_cash_items = $tradingCash;
            $direksi->supplier_debt_items = $supplierDebts;
            $direksi->expedition_debt_items = $expeditionDebts;
            $direksi->operational_groups = $operationalGroups;
            $direksi->cn_items = $cnItems;
            $direksi->pabrikan_items = $pabrikanItems;

            $metrics = $direksi->computeMetrics();
            $direksi->status = $metrics['derived_status'];
            $direksi->approver_id = $user->id;
            $direksi->approved_at = $metrics['approved_items'] > 0 ? now() : null;

            $approvalChanged = ($prevState !== $nextState) || (abs($prevAmount - $nextAmount) > 0.009);
            $noteChanged = $hasItemNote && ($prevNote !== $nextNote);
            if ($approvalChanged || $noteChanged) {
                if ($approvalChanged) {
                    if ($nextState === 'full') {
                        $logAction = 'item_approved';
                        $logNote = $label . ' -> Approve';
                    } elseif ($nextState === 'partial') {
                        $logAction = 'item_partial';
                        $logNote = $label . ' -> Approve Sebagian: ' . $this->formatRupiahPlain($nextAmount);
                    } else {
                        $logAction = 'item_unapproved';
                        $logNote = $label . ' -> Batal Approve';
                    }
                    if ($noteChanged && $nextNote !== '') {
                        $logNote .= ' | Ket: ' . $nextNote;
                    }
                } else {
                    $logAction = 'notes_updated';
                    $logNote = $label . ' -> Ket: ' . ($nextNote !== '' ? $nextNote : 'dihapus');
                }

                $logs = is_array($direksi->approval_logs) ? $direksi->approval_logs : [];
                $logs[] = [
                    'action' => $logAction,
                    'actor_id' => $user->id,
                    'actor_name' => $user->name,
                    'notes' => $logNote,
                    'acted_at' => now()->toIso8601String(),
                ];
                $direksi->approval_logs = $logs;
            }

            $direksi->save();

            return [
                $direksi->fresh(['requester:id,name', 'division:id,name', 'approver:id,name']),
                $nextState,
                $nextAmount,
            ];
        });

        if ($resultState === 'full') {
            $message = 'Item berhasil di-approve.';
        } elseif ($resultState === 'partial') {
            $message = 'Item di-approve sebagian (' . $this->formatRupiahPlain($resultAmount) . ').';
        } else {
            $message = 'Approve item dibatalkan.';
        }

        if ($request->expectsJson()) {
            return response()->json([
                'direksiRequest' => $updated,
                'message' => $message,
            ]);
        }

        return redirect()->back()->with('success', $message);
    }

    public function toggleAll(Request $request, $id)
    {
        $this->ensureSchemaAndToggle();
        $user = Auth::user();
        if (!$this->userHasToggle($user, self::FEATURE_RIWAYAT)) {
            abort(403, 'Akses ditolak: Anda tidak memiliki akses persetujuan pada Riwayat Pengajuan.');
        }

        $validated = $request->validate([
            'section' => 'required|in:all,trading_cash,supplier_debt,expedition_debt,operational,cn,pabrikan',
            'approved' => 'required|boolean',
        ]);

        $section = $validated['section'];
        $newApproved = (bool) $validated['approved'];

        $sectionLabels = [
            'all' => 'seluruh seksi',
            'trading_cash' => 'seksi 01 Trading Cash',
            'supplier_debt' => 'seksi 02 Hutang Penyedia',
            'expedition_debt' => 'seksi 03 Hutang Ekspedisi',
            'operational' => 'seksi 04 Operasional',
            'cn' => 'seksi 05 Pengajuan CN',
            'pabrikan' => 'seksi 06 Pengeluaran Pabrikan',
        ];

        $updated = DB::transaction(function () use ($id, $section, $newApproved, $user, $sectionLabels) {
            $direksi = DireksiRequest::where('id', $id)->lockForUpdate()->firstOrFail();
            [$tradingCash, $supplierDebts, $expeditionDebts, $operationalGroups, $cnItems, $pabrikanItems] = $this->normalizeRecordItems($direksi);
            $changedCount = 0;

            $applyRow = function (string $secKey, array &$row) use ($newApproved, &$changedCount) {
                $targetAmt = $newApproved ? DireksiRequest::itemSubmittedAmount($secKey, $row) : 0.0;
                $curApproved = (bool) ($row['approved'] ?? false);
                $curAmt = round((float) ($row['approved_amount'] ?? 0), 2);
                if ($curApproved !== $newApproved || abs($curAmt - $targetAmt) > 0.009) {
                    $row['approved'] = $newApproved;
                    $row['approved_amount'] = $targetAmt;
                    $changedCount++;
                }
            };

            if ($section === 'all' || $section === 'trading_cash') {
                foreach ($tradingCash as &$row) {
                    $applyRow('trading_cash', $row);
                }
                unset($row);
            }

            if ($section === 'all' || $section === 'supplier_debt') {
                foreach ($supplierDebts as &$row) {
                    $applyRow('supplier_debt', $row);
                }
                unset($row);
            }

            if ($section === 'all' || $section === 'expedition_debt') {
                foreach ($expeditionDebts as &$row) {
                    $applyRow('expedition_debt', $row);
                }
                unset($row);
            }

            if ($section === 'all' || $section === 'operational') {
                foreach ($operationalGroups as &$group) {
                    foreach ($group['items'] as &$row) {
                        $applyRow('operational', $row);
                    }
                    unset($row);
                }
                unset($group);
            }

            if ($section === 'all' || $section === 'cn') {
                foreach ($cnItems as &$row) {
                    $applyRow('cn', $row);
                }
                unset($row);
            }

            if ($section === 'all' || $section === 'pabrikan') {
                foreach ($pabrikanItems as &$row) {
                    $applyRow('pabrikan', $row);
                }
                unset($row);
            }

            $direksi->trading_cash_items = $tradingCash;
            $direksi->supplier_debt_items = $supplierDebts;
            $direksi->expedition_debt_items = $expeditionDebts;
            $direksi->operational_groups = $operationalGroups;
            $direksi->cn_items = $cnItems;
            $direksi->pabrikan_items = $pabrikanItems;

            $metrics = $direksi->computeMetrics();
            $direksi->status = $metrics['derived_status'];
            $direksi->approver_id = $user->id;
            $direksi->approved_at = $metrics['approved_items'] > 0 ? now() : null;

            if ($changedCount > 0) {
                $logs = is_array($direksi->approval_logs) ? $direksi->approval_logs : [];
                $logs[] = [
                    'action' => $newApproved ? 'all_approved' : 'all_unapproved',
                    'actor_id' => $user->id,
                    'actor_name' => $user->name,
                    'notes' => 'Semua item ' . $sectionLabels[$section] . ' (' . $changedCount . ' diubah) -> ' . ($newApproved ? 'Approve' : 'Batal Approve'),
                    'acted_at' => now()->toIso8601String(),
                ];
                $direksi->approval_logs = $logs;
            }

            $direksi->save();

            return $direksi->fresh(['requester:id,name', 'division:id,name', 'approver:id,name']);
        });

        $message = $newApproved
            ? 'Semua item ' . $sectionLabels[$section] . ' berhasil di-approve.'
            : 'Approve semua item ' . $sectionLabels[$section] . ' dibatalkan.';

        if ($request->expectsJson()) {
            return response()->json([
                'direksiRequest' => $updated,
                'message' => $message,
            ]);
        }

        return redirect()->back()->with('success', $message);
    }

    public function updateNotes(Request $request, $id)
    {
        $this->ensureSchemaAndToggle();
        $user = Auth::user();
        if (!$this->userHasToggle($user, self::FEATURE_RIWAYAT)) {
            abort(403, 'Akses ditolak: Anda tidak memiliki akses keterangan pada Riwayat Pengajuan.');
        }

        $validated = $request->validate([
            'approval_notes' => 'nullable|string|max:3000',
        ], [
            'approval_notes.max' => 'Keterangan Direksi maksimal 3000 karakter.',
        ]);

        $nextNotes = trim((string) ($validated['approval_notes'] ?? ''));

        $updated = DB::transaction(function () use ($id, $user, $nextNotes) {
            $direksi = DireksiRequest::lockForUpdate()->findOrFail($id);
            $prevNotes = trim((string) ($direksi->approval_notes ?? ''));

            $direksi->approval_notes = $nextNotes !== '' ? $nextNotes : null;

            if ($nextNotes !== $prevNotes) {
                $logs = is_array($direksi->approval_logs) ? $direksi->approval_logs : [];
                $logs[] = [
                    'action' => 'notes_updated',
                    'actor_id' => $user->id,
                    'actor_name' => $user->name,
                    'notes' => $nextNotes !== '' ? $nextNotes : 'Keterangan Direksi dihapus.',
                    'acted_at' => now()->toIso8601String(),
                ];
                $direksi->approval_logs = $logs;
            }

            $direksi->save();

            return $direksi->fresh(['requester:id,name', 'division:id,name', 'approver:id,name']);
        });

        $message = $nextNotes !== ''
            ? 'Keterangan Direksi berhasil disimpan.'
            : 'Keterangan Direksi berhasil dikosongkan.';

        if ($request->expectsJson()) {
            return response()->json([
                'direksiRequest' => $updated,
                'message' => $message,
            ]);
        }

        return redirect()->back()->with('success', $message);
    }

    public function updateItemNote(Request $request, $id)
    {
        $this->ensureSchemaAndToggle();
        $user = Auth::user();
        if (!$this->userHasToggle($user, self::FEATURE_RIWAYAT)) {
            abort(403, 'Akses ditolak: Anda tidak memiliki akses keterangan pada Riwayat Pengajuan.');
        }

        $validated = $request->validate([
            'section' => 'required|in:trading_cash,supplier_debt,expedition_debt,operational,cn,pabrikan',
            'index' => 'required|integer|min:0',
            'group_index' => 'nullable|integer|min:0',
            'keterangan_direksi' => 'nullable|string|max:500',
        ], [
            'keterangan_direksi.max' => 'Keterangan item maksimal 500 karakter.',
        ]);

        $section = $validated['section'];
        $index = (int) $validated['index'];
        $groupIndex = isset($validated['group_index']) ? (int) $validated['group_index'] : null;
        $nextNote = trim((string) ($validated['keterangan_direksi'] ?? ''));

        $updated = DB::transaction(function () use ($id, $section, $index, $groupIndex, $nextNote, $user) {
            $direksi = DireksiRequest::where('id', $id)->lockForUpdate()->firstOrFail();
            [$tradingCash, $supplierDebts, $expeditionDebts, $operationalGroups, $cnItems, $pabrikanItems] = $this->normalizeRecordItems($direksi);

            if ($section === 'trading_cash') {
                if (!isset($tradingCash[$index])) {
                    abort(422, 'Baris Trading Cash tidak ditemukan.');
                }
                $row = &$tradingCash[$index];
                $name = $row['nama_produk'] ?: ($row['nama_outlet'] ?: 'Baris ' . ($index + 1));
                $sectionTag = '[01 Trading Cash] ';
            } elseif ($section === 'supplier_debt') {
                if (!isset($supplierDebts[$index])) {
                    abort(422, 'Baris Hutang Penyedia tidak ditemukan.');
                }
                $row = &$supplierDebts[$index];
                $name = $row['nama_penyedia'] ?: 'Penyedia ' . ($index + 1);
                $sectionTag = '[02 Hutang Penyedia] ';
            } elseif ($section === 'expedition_debt') {
                if (!isset($expeditionDebts[$index])) {
                    abort(422, 'Baris Hutang Ekspedisi tidak ditemukan.');
                }
                $row = &$expeditionDebts[$index];
                $name = $row['nama_ekspedisi'] ?: 'Ekspedisi ' . ($index + 1);
                $sectionTag = '[03 Hutang Ekspedisi] ';
            } elseif ($section === 'cn') {
                if (!isset($cnItems[$index])) {
                    abort(422, 'Baris Pengajuan CN tidak ditemukan.');
                }
                $row = &$cnItems[$index];
                $name = $row['nama_tujuan'] ?: 'CN ' . ($index + 1);
                $sectionTag = '[05 Pengajuan CN] ';
            } elseif ($section === 'pabrikan') {
                if (!isset($pabrikanItems[$index])) {
                    abort(422, 'Baris Pengeluaran Pabrikan tidak ditemukan.');
                }
                $row = &$pabrikanItems[$index];
                $name = $row['penyedia'] ?: 'Pabrikan ' . ($index + 1);
                $sectionTag = '[06 Pabrikan] ';
            } else {
                if ($groupIndex === null || !isset($operationalGroups[$groupIndex]['items'][$index])) {
                    abort(422, 'Baris Operasional tidak ditemukan.');
                }
                $groupTitle = $operationalGroups[$groupIndex]['title'] ?: 'OPERASIONAL';
                $row = &$operationalGroups[$groupIndex]['items'][$index];
                $name = $row['keterangan'] ?: 'Baris ' . ($index + 1);
                $sectionTag = '[04 ' . $groupTitle . '] ';
            }

            $prevNote = trim((string) ($row['keterangan_direksi'] ?? ''));
            $row['keterangan_direksi'] = $nextNote;
            unset($row);

            $direksi->trading_cash_items = $tradingCash;
            $direksi->supplier_debt_items = $supplierDebts;
            $direksi->expedition_debt_items = $expeditionDebts;
            $direksi->operational_groups = $operationalGroups;
            $direksi->cn_items = $cnItems;
            $direksi->pabrikan_items = $pabrikanItems;

            if ($nextNote !== $prevNote) {
                $logs = is_array($direksi->approval_logs) ? $direksi->approval_logs : [];
                $logs[] = [
                    'action' => 'notes_updated',
                    'actor_id' => $user->id,
                    'actor_name' => $user->name,
                    'notes' => $sectionTag . $name . ' -> Ket: ' . ($nextNote !== '' ? $nextNote : 'dihapus'),
                    'acted_at' => now()->toIso8601String(),
                ];
                $direksi->approval_logs = $logs;
            }

            $direksi->save();

            return $direksi->fresh(['requester:id,name', 'division:id,name', 'approver:id,name']);
        });

        $message = $nextNote !== ''
            ? 'Keterangan item berhasil disimpan.'
            : 'Keterangan item dikosongkan.';

        if ($request->expectsJson()) {
            return response()->json([
                'direksiRequest' => $updated,
                'message' => $message,
            ]);
        }

        return redirect()->back()->with('success', $message);
    }

    public function pembanding(Request $request)
    {
        $this->ensureSchemaAndToggle();
        $user = Auth::user();
        if (!$this->canAccessPembanding($user)) {
            return redirect()
                ->route('dashboard')
                ->with('error', 'Akses ditolak: Sub-menu Pengajuan Direksi dinonaktifkan untuk akun Anda.');
        }

        $category = $request->input('category') === DireksiComparison::CATEGORY_CN
            ? DireksiComparison::CATEGORY_CN
            : DireksiComparison::CATEGORY_HUTANG;
        $search = trim((string) $request->input('search', ''));
        $vendor = trim((string) $request->input('vendor', ''));

        $hasNilaiInv = Schema::hasColumn('direksi_comparisons', 'nilai_inv');
        $summary = [
            'hutang_count' => 0,
            'hutang_vendors' => 0,
            'hutang_total' => 0.0,
            'cn_count' => 0,
            'cn_vendors' => 0,
            'cn_inv_total' => 0.0,
            'cn_total' => 0.0,
        ];

        $selectAgg = $hasNilaiInv
            ? 'category, COUNT(*) as cnt, COUNT(DISTINCT LOWER(TRIM(nama_penyedia))) as vendors, COALESCE(SUM(nilai_inv), 0) as total_inv, COALESCE(SUM(nilai), 0) as total'
            : 'category, COUNT(*) as cnt, COUNT(DISTINCT LOWER(TRIM(nama_penyedia))) as vendors, 0 as total_inv, COALESCE(SUM(nilai), 0) as total';

        $aggRows = DireksiComparison::query()
            ->selectRaw($selectAgg)
            ->groupBy('category')
            ->get();

        foreach ($aggRows as $agg) {
            if ($agg->category === DireksiComparison::CATEGORY_CN) {
                $summary['cn_count'] = (int) $agg->cnt;
                $summary['cn_vendors'] = (int) $agg->vendors;
                $summary['cn_inv_total'] = round((float) $agg->total_inv, 2);
                $summary['cn_total'] = round((float) $agg->total, 2);
            } else {
                $summary['hutang_count'] = (int) $agg->cnt;
                $summary['hutang_vendors'] = (int) $agg->vendors;
                $summary['hutang_total'] = round((float) $agg->total, 2);
            }
        }

        $query = DireksiComparison::query()->where('category', $category);

        if ($search !== '') {
            $query->where(function ($q) use ($search) {
                $q->where('nama_penyedia', 'like', "%{$search}%")
                    ->orWhere('no_inv', 'like', "%{$search}%");
            });
        }

        if ($vendor !== '') {
            $query->where('nama_penyedia', $vendor);
        }

        $cols = ['id', 'category', 'nama_penyedia', 'tanggal', 'no_inv', 'nilai'];
        if ($hasNilaiInv) {
            $cols[] = 'nilai_inv';
        }

        $comparisons = $query
            ->orderBy('nama_penyedia')
            ->orderByDesc('tanggal')
            ->orderByDesc('id')
            ->get($cols)
            ->map(fn($row) => [
                'id' => $row->id,
                'category' => $row->category === DireksiComparison::CATEGORY_CN
                    ? DireksiComparison::CATEGORY_CN
                    : DireksiComparison::CATEGORY_HUTANG,
                'nama_penyedia' => (string) $row->nama_penyedia,
                'tanggal' => $row->tanggal ? $row->tanggal->format('Y-m-d') : null,
                'no_inv' => (string) ($row->no_inv ?? ''),
                'nilai_inv' => $hasNilaiInv ? round((float) ($row->nilai_inv ?? 0), 2) : 0.0,
                'nilai' => round((float) $row->nilai, 2),
            ])
            ->values()
            ->all();

        $filteredInvTotal = round(array_sum(array_column($comparisons, 'nilai_inv')), 2);
        $filteredTotal = round(array_sum(array_column($comparisons, 'nilai')), 2);

        $vendorOptions = DireksiComparison::query()
            ->where('category', $category)
            ->distinct()
            ->orderBy('nama_penyedia')
            ->pluck('nama_penyedia')
            ->filter()
            ->values()
            ->all();

        return Inertia::render('Direksi/Pembanding', [
            'comparisons' => $comparisons,
            'summary' => $summary,
            'filteredInvTotal' => $filteredInvTotal,
            'filteredTotal' => $filteredTotal,
            'vendorOptions' => $vendorOptions,
            'vendorSuggestions' => $this->loadComparisonVendorSuggestions(),
            'outletSuggestions' => $this->loadComparisonOutletSuggestions(),
            'canBackToPengajuan' => $this->userHasToggle($user, self::FEATURE_PENGAJUAN),
            'filters' => [
                'category' => $category,
                'search' => $search,
                'vendor' => $vendor,
            ],
        ]);
    }

    public function storePembanding(Request $request)
    {
        $this->ensureSchemaAndToggle();
        $user = Auth::user();
        if (!$this->canAccessPembanding($user)) {
            abort(403, 'Akses ditolak: Sub-menu Pengajuan Direksi dinonaktifkan untuk akun Anda.');
        }

        $validated = $request->validate([
            'category' => 'required|in:hutang,cn',
            'items' => 'required|array|min:1|max:200',
        ]);

        $category = $validated['category'];
        $isCn = $category === DireksiComparison::CATEGORY_CN;
        $hasNilaiInv = Schema::hasColumn('direksi_comparisons', 'nilai_inv');
        $toInsert = [];
        $now = now();

        foreach ($validated['items'] as $idx => $row) {
            if (!is_array($row)) {
                continue;
            }
            $nama = trim((string) ($row['nama_penyedia'] ?? ''));
            $tanggalRaw = $isCn ? '' : trim((string) ($row['tanggal'] ?? ''));
            $noInv = $isCn ? '' : trim((string) ($row['no_inv'] ?? ''));
            $rawNilaiInv = $isCn ? ($row['nilai_inv'] ?? '') : '';
            $rawNilai = $row['nilai'] ?? '';

            if ($isCn && preg_match('/^\s*-/', (string) $rawNilaiInv)) {
                throw ValidationException::withMessages([
                    "items.{$idx}.nilai_inv" => 'Nilai INV pada baris ' . ($idx + 1) . ' tidak boleh negatif.',
                ]);
            }

            if (preg_match('/^\s*-/', (string) $rawNilai)) {
                throw ValidationException::withMessages([
                    "items.{$idx}.nilai" => ($isCn ? 'Nilai CN' : 'Nilai') . ' pada baris ' . ($idx + 1) . ' tidak boleh negatif.',
                ]);
            }

            $nilaiInv = $isCn ? $this->parseAmount($rawNilaiInv) : 0.0;
            $nilai = $this->parseAmount($rawNilai);
            $hasContent = $isCn
                ? ($nama !== '' || $nilaiInv > 0 || $nilai > 0)
                : ($nama !== '' || $tanggalRaw !== '' || $noInv !== '' || $nilai > 0);
            if (!$hasContent) {
                continue;
            }

            if ($nama === '') {
                throw ValidationException::withMessages([
                    "items.{$idx}.nama_penyedia" => ($isCn ? 'Nama outlet' : 'Nama penyedia') . ' wajib diisi pada baris ' . ($idx + 1) . '.',
                ]);
            }

            $entry = [
                'category' => $category,
                'nama_penyedia' => mb_substr($nama, 0, 255),
                'tanggal' => $isCn ? null : $this->normalizeDateOrNull($tanggalRaw),
                'no_inv' => $isCn ? null : ($noInv !== '' ? mb_substr($noInv, 0, 120) : null),
                'nilai' => $nilai,
                'created_by' => $user->id,
                'created_at' => $now,
                'updated_at' => $now,
            ];
            if ($hasNilaiInv) {
                $entry['nilai_inv'] = $nilaiInv;
            }
            $toInsert[] = $entry;
        }

        if (empty($toInsert)) {
            throw ValidationException::withMessages([
                'items' => 'Isi minimal 1 baris data pembanding.',
            ]);
        }

        DB::transaction(function () use ($toInsert) {
            DireksiComparison::insert($toInsert);
        });

        return redirect()
            ->route('direksi.pembanding.index', ['category' => $category])
            ->with('success', count($toInsert) . ' data pembanding berhasil disimpan.');
    }

    public function updatePembanding(Request $request, $comparison)
    {
        $this->ensureSchemaAndToggle();
        $user = Auth::user();
        if (!$this->canAccessPembanding($user)) {
            abort(403, 'Akses ditolak: Sub-menu Pengajuan Direksi dinonaktifkan untuk akun Anda.');
        }

        $record = DireksiComparison::findOrFail($comparison);
        $isCn = $request->input('category') === DireksiComparison::CATEGORY_CN;
        $validated = $request->validate([
            'category' => 'required|in:hutang,cn',
            'nama_penyedia' => 'required|string|max:255',
            'tanggal' => 'nullable|date',
            'no_inv' => 'nullable|string|max:120',
            'nilai_inv' => 'nullable',
            'nilai' => 'nullable',
        ], [
            'nama_penyedia.required' => $isCn ? 'Nama outlet wajib diisi.' : 'Nama penyedia wajib diisi.',
        ]);

        $rawNilaiInv = $isCn ? $request->input('nilai_inv', 0) : 0;
        if ($isCn && preg_match('/^\s*-/', (string) $rawNilaiInv)) {
            throw ValidationException::withMessages([
                'nilai_inv' => 'Nilai INV tidak boleh negatif.',
            ]);
        }

        $rawNilai = $request->input('nilai', 0);
        if (preg_match('/^\s*-/', (string) $rawNilai)) {
            throw ValidationException::withMessages([
                'nilai' => $isCn ? 'Nilai CN tidak boleh negatif.' : 'Nilai tidak boleh negatif.',
            ]);
        }

        $updateData = [
            'category' => $validated['category'],
            'nama_penyedia' => trim($validated['nama_penyedia']),
            'tanggal' => $isCn ? null : $this->normalizeDateOrNull($validated['tanggal'] ?? null),
            'no_inv' => $isCn ? null : (trim((string) ($validated['no_inv'] ?? '')) ?: null),
            'nilai' => $this->parseAmount($rawNilai),
        ];
        if (Schema::hasColumn('direksi_comparisons', 'nilai_inv')) {
            $updateData['nilai_inv'] = $isCn ? $this->parseAmount($rawNilaiInv) : 0.0;
        }
        $record->update($updateData);

        return redirect()->back()->with('success', 'Data pembanding berhasil diperbarui.');
    }

    public function destroyPembanding($comparison)
    {
        $this->ensureSchemaAndToggle();
        $user = Auth::user();
        if (!$this->canAccessPembanding($user)) {
            abort(403, 'Akses ditolak: Sub-menu Pengajuan Direksi dinonaktifkan untuk akun Anda.');
        }

        $record = DireksiComparison::findOrFail($comparison);
        $record->delete();

        return redirect()->back()->with('success', 'Data pembanding berhasil dihapus.');
    }

    public function purchase(Request $request)
    {
        $this->ensureSchemaAndToggle();
        $user = Auth::user();
        if (!$this->canAccessPurchase($user)) {
            return redirect()
                ->route('dashboard')
                ->with('error', 'Akses ditolak: Sub-menu Purchase dinonaktifkan untuk akun Anda.');
        }

        return $this->renderDraftPool($request, $user, DireksiDraftItem::SOURCE_PURCHASE);
    }

    public function storePurchase(Request $request)
    {
        $this->ensureSchemaAndToggle();
        $user = Auth::user();
        if (!$this->canAccessPurchase($user)) {
            abort(403, 'Akses ditolak: Sub-menu Purchase dinonaktifkan untuk akun Anda.');
        }

        return $this->storeDraftPool($request, $user, DireksiDraftItem::SOURCE_PURCHASE);
    }

    public function updatePurchase(Request $request, $draftItem)
    {
        $this->ensureSchemaAndToggle();
        $user = Auth::user();
        if (!$this->canAccessPurchase($user)) {
            abort(403, 'Akses ditolak: Sub-menu Purchase dinonaktifkan untuk akun Anda.');
        }

        return $this->updateDraftPool($request, $user, $draftItem, DireksiDraftItem::SOURCE_PURCHASE);
    }

    public function destroyPurchase($draftItem)
    {
        $this->ensureSchemaAndToggle();
        $user = Auth::user();
        if (!$this->canAccessPurchase($user)) {
            abort(403, 'Akses ditolak: Sub-menu Purchase dinonaktifkan untuk akun Anda.');
        }

        return $this->destroyDraftPool($draftItem, DireksiDraftItem::SOURCE_PURCHASE);
    }

    public function marketingSupport(Request $request)
    {
        $this->ensureSchemaAndToggle();
        $user = Auth::user();
        if (!$this->canAccessMarketingSupport($user)) {
            return redirect()
                ->route('dashboard')
                ->with('error', 'Akses ditolak: Sub-menu Marketing Support dinonaktifkan untuk akun Anda.');
        }

        return $this->renderDraftPool($request, $user, DireksiDraftItem::SOURCE_MARKETING_SUPPORT);
    }

    public function storeMarketingSupport(Request $request)
    {
        $this->ensureSchemaAndToggle();
        $user = Auth::user();
        if (!$this->canAccessMarketingSupport($user)) {
            abort(403, 'Akses ditolak: Sub-menu Marketing Support dinonaktifkan untuk akun Anda.');
        }

        return $this->storeDraftPool($request, $user, DireksiDraftItem::SOURCE_MARKETING_SUPPORT);
    }

    public function updateMarketingSupport(Request $request, $draftItem)
    {
        $this->ensureSchemaAndToggle();
        $user = Auth::user();
        if (!$this->canAccessMarketingSupport($user)) {
            abort(403, 'Akses ditolak: Sub-menu Marketing Support dinonaktifkan untuk akun Anda.');
        }

        return $this->updateDraftPool($request, $user, $draftItem, DireksiDraftItem::SOURCE_MARKETING_SUPPORT);
    }

    public function destroyMarketingSupport($draftItem)
    {
        $this->ensureSchemaAndToggle();
        $user = Auth::user();
        if (!$this->canAccessMarketingSupport($user)) {
            abort(403, 'Akses ditolak: Sub-menu Marketing Support dinonaktifkan untuk akun Anda.');
        }

        return $this->destroyDraftPool($draftItem, DireksiDraftItem::SOURCE_MARKETING_SUPPORT);
    }

    private function renderDraftPool(Request $request, $user, string $source)
    {
        $isPurchase = $source === DireksiDraftItem::SOURCE_PURCHASE;
        $allowedSections = DireksiDraftItem::allowedSectionsForSource($source);

        $status = $request->input('status');
        if (!in_array($status, [DireksiDraftItem::STATUS_DRAFT, DireksiDraftItem::STATUS_SUBMITTED, 'all'], true)) {
            $status = DireksiDraftItem::STATUS_DRAFT;
        }

        $section = $request->input('section');
        if (!$isPurchase) {
            $section = DireksiDraftItem::SECTION_CN;
        } elseif (!in_array($section, array_merge(['all'], $allowedSections), true)) {
            $section = 'all';
        }

        $search = trim((string) $request->input('search', ''));

        $master = $this->loadFormMasterData();
        $hutangComparisons = $isPurchase ? ($master['hutangComparisons'] ?? []) : [];

        $allSourceRows = DireksiDraftItem::query()
            ->where('source', $source)
            ->get(['id', 'section', 'status', 'amount']);

        $summary = [
            'draft_count' => 0,
            'submitted_count' => 0,
            'total_count' => $allSourceRows->count(),
            'draft_amount' => 0.0,
            'submitted_amount' => 0.0,
            'trading_cash_draft_count' => 0,
            'supplier_debt_draft_count' => 0,
            'expedition_debt_draft_count' => 0,
            'cn_draft_count' => 0,
        ];

        foreach ($allSourceRows as $r) {
            $amt = round((float) $r->amount, 2);
            if ($r->status === DireksiDraftItem::STATUS_SUBMITTED) {
                $summary['submitted_count']++;
                $summary['submitted_amount'] += $amt;
            } else {
                $summary['draft_count']++;
                $summary['draft_amount'] += $amt;
                if ($r->section === DireksiDraftItem::SECTION_TRADING_CASH) {
                    $summary['trading_cash_draft_count']++;
                } elseif ($r->section === DireksiDraftItem::SECTION_SUPPLIER_DEBT) {
                    $summary['supplier_debt_draft_count']++;
                } elseif ($r->section === DireksiDraftItem::SECTION_EXPEDITION_DEBT) {
                    $summary['expedition_debt_draft_count']++;
                } elseif ($r->section === DireksiDraftItem::SECTION_CN) {
                    $summary['cn_draft_count']++;
                }
            }
        }
        $summary['draft_amount'] = round($summary['draft_amount'], 2);
        $summary['submitted_amount'] = round($summary['submitted_amount'], 2);

        $query = DireksiDraftItem::query()
            ->with([
                'creator:id,name',
                'direksiRequest:id,company_name,budget_date,status',
            ])
            ->where('source', $source);

        if ($status !== 'all') {
            $query->where('status', $status);
        }

        if ($section !== 'all' && in_array($section, $allowedSections, true)) {
            $query->where('section', $section);
        }

        if ($search !== '') {
            $query->where(function ($q) use ($search) {
                $q->where('payload', 'like', "%{$search}%")
                    ->orWhere('company_name', 'like', "%{$search}%")
                    ->orWhereHas('creator', fn($u) => $u->where('name', 'like', "%{$search}%"));
            });
        }

        $items = $query
            ->orderByRaw("CASE WHEN status = 'draft' THEN 0 ELSE 1 END")
            ->orderByDesc('draft_date')
            ->orderByDesc('id')
            ->get()
            ->map(fn($item) => $this->serializeDraftItem($item, $hutangComparisons))
            ->values()
            ->all();

        $defaultCompany = $user->company?->name ?? ($master['companies'][0] ?? 'PT MSI');

        return Inertia::render('Direksi/DraftPool', [
            'source' => $source,
            'items' => $items,
            'summary' => $summary,
            'companies' => $master['companies'] ?? ['PT MSI'],
            'providers' => $isPurchase ? ($master['providers'] ?? []) : [],
            'outlets' => $master['outlets'] ?? [],
            'products' => $isPurchase ? ($master['products'] ?? []) : [],
            'hutangComparisons' => $hutangComparisons,
            'defaultCompany' => $defaultCompany,
            'defaultDate' => now()->format('Y-m-d'),
            'canBackToPengajuan' => $this->userHasToggle($user, self::FEATURE_PENGAJUAN),
            'filters' => [
                'status' => $status,
                'section' => $section,
                'search' => $search,
            ],
        ]);
    }

    private function validateDraftNumericNonNegative(string $section, array $row, string $errorPrefix): void
    {
        $fields = match ($section) {
            DireksiDraftItem::SECTION_TRADING_CASH => ['qty' => 'Qty', 'total_pengajuan' => 'Total pengajuan'],
            DireksiDraftItem::SECTION_SUPPLIER_DEBT => ['total_hutang' => 'Total hutang', 'rencana_realisasi' => 'Rencana realisasi'],
            DireksiDraftItem::SECTION_EXPEDITION_DEBT => ['total_hutang' => 'Total hutang'],
            default => ['nilai_inv' => 'Nilai INV', 'nilai_cn' => 'Nilai CN'],
        };

        foreach ($fields as $key => $label) {
            if (isset($row[$key]) && preg_match('/^\s*-/', (string) $row[$key])) {
                throw ValidationException::withMessages([
                    $errorPrefix . $key => $label . ' tidak boleh negatif.',
                ]);
            }
        }
    }

    private function storeDraftPool(Request $request, $user, string $source)
    {
        $allowedSections = DireksiDraftItem::allowedSectionsForSource($source);
        $validated = $request->validate([
            'section' => 'required|in:' . implode(',', $allowedSections),
            'company_name' => 'nullable|string|max:255',
            'items' => 'required|array|min:1|max:200',
        ]);

        $section = $validated['section'];
        $companyName = trim((string) ($validated['company_name'] ?? '')) ?: ($user->company?->name ?? 'PT MSI');
        $hutangComparisons = $section === DireksiDraftItem::SECTION_SUPPLIER_DEBT
            ? ($this->loadGroupedComparisons()['hutang'] ?? [])
            : [];

        $toInsert = [];
        $now = now();

        foreach ($validated['items'] as $idx => $row) {
            if (!is_array($row)) {
                continue;
            }
            $this->validateDraftNumericNonNegative($section, $row, "items.{$idx}.");
            $norm = $this->normalizeDraftRow($section, $row, $hutangComparisons);
            if (!$norm['hasContent']) {
                continue;
            }

            if ($section === DireksiDraftItem::SECTION_TRADING_CASH) {
                if ($norm['payload']['nama_produk'] === '' && $norm['payload']['nama_outlet'] === '') {
                    throw ValidationException::withMessages([
                        "items.{$idx}.nama_produk" => 'Nama produk atau outlet wajib diisi pada baris ' . ($idx + 1) . '.',
                    ]);
                }
            } elseif ($section === DireksiDraftItem::SECTION_SUPPLIER_DEBT) {
                if ($norm['payload']['nama_penyedia'] === '') {
                    throw ValidationException::withMessages([
                        "items.{$idx}.nama_penyedia" => 'Nama penyedia wajib diisi pada baris ' . ($idx + 1) . '.',
                    ]);
                }
            } elseif ($section === DireksiDraftItem::SECTION_EXPEDITION_DEBT) {
                if ($norm['payload']['nama_ekspedisi'] === '') {
                    throw ValidationException::withMessages([
                        "items.{$idx}.nama_ekspedisi" => 'Nama ekspedisi wajib diisi pada baris ' . ($idx + 1) . '.',
                    ]);
                }
            } else {
                if ($norm['payload']['nama_tujuan'] === '') {
                    throw ValidationException::withMessages([
                        "items.{$idx}.nama_tujuan" => 'Nama outlet / tujuan CN wajib diisi pada baris ' . ($idx + 1) . '.',
                    ]);
                }
            }

            $toInsert[] = [
                'source' => $source,
                'section' => $section,
                'company_name' => mb_substr($companyName, 0, 255),
                'draft_date' => $norm['draft_date'],
                'payload' => json_encode($norm['payload'], JSON_UNESCAPED_UNICODE),
                'amount' => $norm['amount'],
                'status' => DireksiDraftItem::STATUS_DRAFT,
                'direksi_request_id' => null,
                'created_by' => $user->id,
                'updated_by' => $user->id,
                'submitted_at' => null,
                'created_at' => $now,
                'updated_at' => $now,
            ];
        }

        if (empty($toInsert)) {
            throw ValidationException::withMessages([
                'items' => 'Isi minimal 1 baris data draft.',
            ]);
        }

        DB::transaction(function () use ($toInsert) {
            DireksiDraftItem::insert($toInsert);
        });

        $routeName = $source === DireksiDraftItem::SOURCE_PURCHASE
            ? 'direksi.purchase.index'
            : 'direksi.marketing-support.index';

        return redirect()
            ->route($routeName, ['status' => DireksiDraftItem::STATUS_DRAFT])
            ->with('success', count($toInsert) . ' item draft berhasil disimpan.');
    }

    private function updateDraftPool(Request $request, $user, $draftItem, string $source)
    {
        $record = DireksiDraftItem::findOrFail($draftItem);
        if ((string) $record->source !== $source) {
            abort(403, 'Item draft tidak termasuk dalam menu ini.');
        }
        if ((string) $record->status !== DireksiDraftItem::STATUS_DRAFT) {
            abort(422, 'Item sudah dikirim ke Direksi sehingga tidak dapat diubah.');
        }

        $section = (string) $record->section;
        $rawRow = is_array($request->input('payload')) ? $request->input('payload') : $request->all();
        $this->validateDraftNumericNonNegative($section, $rawRow, 'payload.');

        $hutangComparisons = $section === DireksiDraftItem::SECTION_SUPPLIER_DEBT
            ? ($this->loadGroupedComparisons()['hutang'] ?? [])
            : [];

        $norm = $this->normalizeDraftRow($section, $rawRow, $hutangComparisons);
        if (!$norm['hasContent']) {
            throw ValidationException::withMessages([
                'payload' => 'Data item draft tidak boleh kosong.',
            ]);
        }

        if ($section === DireksiDraftItem::SECTION_TRADING_CASH && $norm['payload']['nama_produk'] === '' && $norm['payload']['nama_outlet'] === '') {
            throw ValidationException::withMessages([
                'payload.nama_produk' => 'Nama produk atau outlet wajib diisi.',
            ]);
        }
        if ($section === DireksiDraftItem::SECTION_SUPPLIER_DEBT && $norm['payload']['nama_penyedia'] === '') {
            throw ValidationException::withMessages([
                'payload.nama_penyedia' => 'Nama penyedia wajib diisi.',
            ]);
        }
        if ($section === DireksiDraftItem::SECTION_EXPEDITION_DEBT && $norm['payload']['nama_ekspedisi'] === '') {
            throw ValidationException::withMessages([
                'payload.nama_ekspedisi' => 'Nama ekspedisi wajib diisi.',
            ]);
        }
        if ($section === DireksiDraftItem::SECTION_CN && $norm['payload']['nama_tujuan'] === '') {
            throw ValidationException::withMessages([
                'payload.nama_tujuan' => 'Nama outlet / tujuan CN wajib diisi.',
            ]);
        }

        $companyName = trim((string) ($request->input('company_name') ?? '')) ?: $record->company_name;

        $record->update([
            'company_name' => mb_substr($companyName, 0, 255),
            'draft_date' => $norm['draft_date'],
            'payload' => $norm['payload'],
            'amount' => $norm['amount'],
            'updated_by' => $user->id,
        ]);

        return redirect()->back()->with('success', 'Item draft berhasil diperbarui.');
    }

    private function destroyDraftPool($draftItem, string $source)
    {
        $record = DireksiDraftItem::findOrFail($draftItem);
        if ((string) $record->source !== $source) {
            abort(403, 'Item draft tidak termasuk dalam menu ini.');
        }
        if ((string) $record->status !== DireksiDraftItem::STATUS_DRAFT) {
            abort(422, 'Item sudah dikirim ke Direksi sehingga tidak dapat dihapus.');
        }

        $record->delete();

        return redirect()->back()->with('success', 'Item draft berhasil dihapus.');
    }

    public function destroy($id)
    {
        $this->ensureSchemaAndToggle();
        $user = Auth::user();
        if (!$this->userHasToggle($user, self::FEATURE_PENGAJUAN)) {
            abort(403, 'Akses ditolak: Sub-menu Pengajuan Direksi dinonaktifkan untuk akun Anda.');
        }

        $direksi = DireksiRequest::findOrFail($id);
        if (!$this->canModifySubmission($user, $direksi)) {
            abort(403, 'Pengajuan tidak dapat dihapus karena sudah ada item yang disetujui atau bukan milik Anda.');
        }

        DB::transaction(function () use ($direksi, $user) {
            if (Schema::hasTable('direksi_draft_items')) {
                DireksiDraftItem::where('direksi_request_id', $direksi->id)->update([
                    'status' => DireksiDraftItem::STATUS_DRAFT,
                    'direksi_request_id' => null,
                    'submitted_at' => null,
                    'updated_by' => $user->id,
                    'updated_at' => now(),
                ]);
            }
            $direksi->delete();
        });

        return redirect()
            ->route('direksi.pengajuan')
            ->with('success', 'Pengajuan anggaran berhasil dihapus.');
    }

    private function flattenLogoToSolidWhite(string $dataUri): string
    {
        if ($dataUri === '' || !str_starts_with($dataUri, 'data:image/') || !function_exists('imagecreatefromstring')) {
            return $dataUri;
        }

        $commaPos = strpos($dataUri, ',');
        if ($commaPos === false) {
            return $dataUri;
        }

        $raw = base64_decode(substr($dataUri, $commaPos + 1), true);
        if ($raw === false || $raw === '') {
            return $dataUri;
        }

        $src = @imagecreatefromstring($raw);
        if ($src === false) {
            return $dataUri;
        }

        $w = imagesx($src);
        $h = imagesy($src);
        $dst = imagecreatetruecolor($w, $h);
        $white = imagecolorallocate($dst, 255, 255, 255);
        imagealphablending($dst, true);
        imagesavealpha($dst, false);
        imagefilledrectangle($dst, 0, 0, $w, $h, $white);
        imagecopy($dst, $src, 0, 0, 0, 0, $w, $h);

        ob_start();
        imagepng($dst, null, 6);
        $out = ob_get_clean();
        imagedestroy($src);
        imagedestroy($dst);

        return !empty($out) ? 'data:image/png;base64,' . base64_encode($out) : $dataUri;
    }

    public function downloadPdf(Request $request, $id)
    {
        $this->ensureSchemaAndToggle();
        $user = Auth::user();
        $hasPengajuan = $this->userHasToggle($user, self::FEATURE_PENGAJUAN);
        $hasRiwayat = $this->userHasToggle($user, self::FEATURE_RIWAYAT);

        $direksi = DireksiRequest::with(['requester:id,name', 'division:id,name', 'approver:id,name'])->findOrFail($id);
        $isOwner = (int) $direksi->requester_id === (int) $user->id;

        if (!$hasRiwayat && !($hasPengajuan && $isOwner)) {
            abort(403, 'Anda tidak memiliki akses untuk mengunduh PDF pengajuan ini.');
        }

        $company = null;
        $logoSrc = '';
        try {
            $company = Company::whereRaw('LOWER(TRIM(name)) = ?', [mb_strtolower(trim((string) $direksi->company_name))])->first();
            if ($company && !empty($company->logo)) {
                $logoSrc = PdfImageHelper::toPdfSrc($company->logo, 400);
            }
        } catch (\Throwable $e) {
        }

        if ($logoSrc === '' && is_file(public_path('img/logo.png'))) {
            $logoSrc = PdfImageHelper::toPdfSrc(public_path('img/logo.png'), 400);
        }
        $logoSrc = $this->flattenLogoToSolidWhite($logoSrc);

        $qrUrl = url('/direksi/' . $direksi->id);
        $qrCode = base64_encode(QrCode::format('svg')->size(90)->generate($qrUrl));
        $pdfDireksi = clone $direksi;
        $hutangComparisons = $this->loadGroupedComparisons()['hutang'] ?? [];
        $pdfDireksi->supplier_debt_items = $this->syncSupplierDebtsWithComparisons(
            is_array($direksi->supplier_debt_items) ? $direksi->supplier_debt_items : [],
            $hutangComparisons
        );
        $metrics = $pdfDireksi->computeMetrics();

        $paperParam = strtolower((string) $request->query('paper', 'a4'));
        $paper = $paperParam === 'f4' ? [0, 0, 609.4488, 935.433] : $paperParam;
        $orientation = in_array($request->query('orientation'), ['portrait', 'landscape'], true)
            ? $request->query('orientation')
            : 'landscape';

        $pdf = Pdf::setOptions(['isRemoteEnabled' => true, 'isHtml5ParserEnabled' => true])
            ->loadView('pdf.direksi_request', [
                'direksi' => $pdfDireksi,
                'metrics' => $metrics,
                'company' => $company,
                'logoSrc' => $logoSrc,
                'qrCode' => $qrCode,
            ])
            ->setPaper($paper, $orientation);

        $filename = 'Pengajuan_Direksi_' . str_replace(['/', '\\'], '-', $direksi->reference_number) . '.pdf';
        return ($request->has('preview') || $request->has('stream'))
            ? $pdf->stream($filename)
            : $pdf->download($filename);
    }
}
