<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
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
    }

    public function down(): void
    {
        // Non-destructive rollback intentionally omitted.
    }
};
