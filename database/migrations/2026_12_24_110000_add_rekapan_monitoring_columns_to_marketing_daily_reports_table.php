<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('marketing_daily_reports')) {
            Schema::table('marketing_daily_reports', function (Blueprint $table) {
                if (!Schema::hasColumn('marketing_daily_reports', 'result_category')) {
                    $table->string('result_category', 40)->nullable()->index()->after('visit_type');
                }
                if (!Schema::hasColumn('marketing_daily_reports', 'po_status')) {
                    $table->string('po_status', 30)->nullable()->index()->after('estimated_value');
                }
                if (!Schema::hasColumn('marketing_daily_reports', 'target_po_date')) {
                    $table->date('target_po_date')->nullable()->after('po_status');
                }
                if (!Schema::hasColumn('marketing_daily_reports', 'po_number')) {
                    $table->string('po_number', 100)->nullable()->after('target_po_date');
                }
                if (!Schema::hasColumn('marketing_daily_reports', 'billing_amount')) {
                    $table->decimal('billing_amount', 15, 2)->nullable()->after('po_number');
                }
                if (!Schema::hasColumn('marketing_daily_reports', 'paid_amount')) {
                    $table->decimal('paid_amount', 15, 2)->nullable()->after('billing_amount');
                }
                if (!Schema::hasColumn('marketing_daily_reports', 'promise_pay_date')) {
                    $table->date('promise_pay_date')->nullable()->after('paid_amount');
                }
                if (!Schema::hasColumn('marketing_daily_reports', 'payment_status')) {
                    $table->string('payment_status', 30)->nullable()->index()->after('promise_pay_date');
                }
                if (!Schema::hasColumn('marketing_daily_reports', 'follow_up_status')) {
                    $table->string('follow_up_status', 30)->nullable()->index()->after('follow_up_date');
                }
                if (!Schema::hasColumn('marketing_daily_reports', 'monitoring_notes')) {
                    $table->text('monitoring_notes')->nullable()->after('follow_up_status');
                }
                if (!Schema::hasColumn('marketing_daily_reports', 'management_evaluation')) {
                    $table->text('management_evaluation')->nullable()->after('monitoring_notes');
                }
                if (!Schema::hasColumn('marketing_daily_reports', 'evaluated_by')) {
                    $table->unsignedBigInteger('evaluated_by')->nullable()->after('management_evaluation');
                }
                if (!Schema::hasColumn('marketing_daily_reports', 'evaluated_at')) {
                    $table->timestamp('evaluated_at')->nullable()->after('evaluated_by');
                }
            });
        }

        if (Schema::hasTable('feature_toggles')) {
            $exists = DB::table('feature_toggles')->where('name', 'Rekapan Marketing')->exists();
            if (!$exists) {
                DB::table('feature_toggles')->insert([
                    'name' => 'Rekapan Marketing',
                    'is_active' => true,
                    'disabled_for_users' => json_encode([]),
                    'created_at' => now(),
                    'updated_at' => now(),
                ]);
            }
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('marketing_daily_reports')) {
            $cols = [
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
            $existing = array_values(array_filter($cols, fn ($c) => Schema::hasColumn('marketing_daily_reports', $c)));
            if (!empty($existing)) {
                Schema::table('marketing_daily_reports', function (Blueprint $table) use ($existing) {
                    $table->dropColumn($existing);
                });
            }
        }
    }
};
