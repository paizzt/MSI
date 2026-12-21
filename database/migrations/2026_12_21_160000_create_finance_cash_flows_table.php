<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasTable('finance_cash_flows')) {
            Schema::create('finance_cash_flows', function (Blueprint $table) {
                $table->id();
                $table->string('type', 20)->index(); // income | expense
                $table->date('transaction_date')->index();
                $table->unsignedBigInteger('company_id')->nullable()->index();
                $table->string('category', 120)->index();
                $table->text('description')->nullable();
                $table->string('payment_method', 30)->default('Transfer');
                $table->decimal('amount', 20, 2)->default(0);
                $table->string('attachment_path', 500)->nullable();
                $table->string('attachment_name', 255)->nullable();
                $table->unsignedBigInteger('created_by')->nullable()->index();
                $table->timestamps();

                $table->index(['type', 'transaction_date']);
                $table->index(['type', 'company_id']);
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('finance_cash_flows');
    }
};
