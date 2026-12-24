<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

class MarketingDailyReport extends Model
{
    protected $guarded = [];

    protected static bool $rekapanSchemaChecked = false;

    public const CATEGORY_POTENSI = 'potensi_penjualan';
    public const CATEGORY_PENAGIHAN = 'penagihan';
    public const CATEGORY_RUTIN = 'kunjungan_rutin';

    public static function ensureRekapanColumnsExist(): void
    {
        if (self::$rekapanSchemaChecked) {
            return;
        }
        self::$rekapanSchemaChecked = true;

        try {
            if (Schema::hasTable('marketing_daily_reports')) {
                $missing = [];
                $columns = [
                    'result_category',
                    'po_status',
                    'target_po_date',
                    'po_number',
                    'billing_amount',
                    'paid_amount',
                    'promise_pay_date',
                    'payment_status',
                    'follow_up_status',
                    'monitoring_notes',
                    'management_evaluation',
                    'evaluated_by',
                    'evaluated_at',
                ];

                foreach ($columns as $col) {
                    if (!Schema::hasColumn('marketing_daily_reports', $col)) {
                        $missing[$col] = true;
                    }
                }

                if (!empty($missing)) {
                    Schema::table('marketing_daily_reports', function (Blueprint $table) use ($missing) {
                        if (isset($missing['result_category'])) {
                            $table->string('result_category', 40)->nullable()->index();
                        }
                        if (isset($missing['po_status'])) {
                            $table->string('po_status', 30)->nullable()->index();
                        }
                        if (isset($missing['target_po_date'])) {
                            $table->date('target_po_date')->nullable();
                        }
                        if (isset($missing['po_number'])) {
                            $table->string('po_number', 100)->nullable();
                        }
                        if (isset($missing['billing_amount'])) {
                            $table->decimal('billing_amount', 15, 2)->nullable();
                        }
                        if (isset($missing['paid_amount'])) {
                            $table->decimal('paid_amount', 15, 2)->nullable();
                        }
                        if (isset($missing['promise_pay_date'])) {
                            $table->date('promise_pay_date')->nullable();
                        }
                        if (isset($missing['payment_status'])) {
                            $table->string('payment_status', 30)->nullable()->index();
                        }
                        if (isset($missing['follow_up_status'])) {
                            $table->string('follow_up_status', 30)->nullable()->index();
                        }
                        if (isset($missing['monitoring_notes'])) {
                            $table->text('monitoring_notes')->nullable();
                        }
                        if (isset($missing['management_evaluation'])) {
                            $table->text('management_evaluation')->nullable();
                        }
                        if (isset($missing['evaluated_by'])) {
                            $table->unsignedBigInteger('evaluated_by')->nullable();
                        }
                        if (isset($missing['evaluated_at'])) {
                            $table->timestamp('evaluated_at')->nullable();
                        }
                    });
                }
            }

            if (Schema::hasTable('feature_toggles')) {
                FeatureToggle::firstOrCreate(
                    ['name' => 'Rekapan Marketing'],
                    ['is_active' => true, 'disabled_for_users' => json_encode([])]
                );
            }
        } catch (\Throwable $e) {
            \Illuminate\Support\Facades\Log::warning('ensureRekapanColumnsExist skipped: ' . $e->getMessage());
        }
    }

    public function resolveResultCategory(): string
    {
        $raw = strtolower(trim((string) ($this->result_category ?? '')));
        if (in_array($raw, [self::CATEGORY_POTENSI, self::CATEGORY_PENAGIHAN, self::CATEGORY_RUTIN], true)) {
            return $raw;
        }

        $visitType = strtolower(trim((string) ($this->visit_type ?? '')));
        if (str_contains($visitType, 'penagih') || (float) ($this->billing_amount ?? 0) > 0 || !empty($this->promise_pay_date)) {
            return self::CATEGORY_PENAGIHAN;
        }

        if (
            str_contains($visitType, 'negosiasi')
            || (float) ($this->estimated_value ?? 0) > 0
            || !empty($this->po_status)
            || !empty($this->target_po_date)
        ) {
            return self::CATEGORY_POTENSI;
        }

        return self::CATEGORY_RUTIN;
    }

    public function user()
    {
        return $this->belongsTo(User::class);
    }

    public function outlet()
    {
        return $this->belongsTo(Outlet::class);
    }

    public function evaluator()
    {
        return $this->belongsTo(User::class, 'evaluated_by');
    }
}
