<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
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
    }

    public function down(): void
    {
        Schema::dropIfExists('direksi_request_logs');
        Schema::dropIfExists('direksi_request_items');
        Schema::dropIfExists('direksi_draft_items');
        Schema::dropIfExists('direksi_pembanding_items');
        Schema::dropIfExists('direksi_requests');
    }
};
