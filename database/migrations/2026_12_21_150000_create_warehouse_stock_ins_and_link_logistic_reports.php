<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasTable('warehouse_stock_ins')) {
            Schema::create('warehouse_stock_ins', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('warehouse_stock_id')->nullable()->index();
                $table->date('incoming_date')->index();
                $table->string('item_name', 255);
                $table->unsignedBigInteger('provider_id')->nullable()->index();
                $table->string('provider_name', 255)->nullable();
                $table->integer('quantity')->default(0);
                $table->string('unit', 100)->nullable();
                $table->text('notes')->nullable();
                $table->unsignedBigInteger('created_by')->nullable();
                $table->timestamps();
            });
        }

        if (Schema::hasTable('logistic_reports')) {
            Schema::table('logistic_reports', function (Blueprint $table) {
                if (!Schema::hasColumn('logistic_reports', 'warehouse_stock_id')) {
                    $table->unsignedBigInteger('warehouse_stock_id')->nullable()->after('nama_produk')->index();
                }
                if (!Schema::hasColumn('logistic_reports', 'stock_deducted_qty')) {
                    $table->integer('stock_deducted_qty')->default(0)->after('warehouse_stock_id');
                }
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('logistic_reports')) {
            Schema::table('logistic_reports', function (Blueprint $table) {
                if (Schema::hasColumn('logistic_reports', 'stock_deducted_qty')) {
                    $table->dropColumn('stock_deducted_qty');
                }
                if (Schema::hasColumn('logistic_reports', 'warehouse_stock_id')) {
                    $table->dropColumn('warehouse_stock_id');
                }
            });
        }

        Schema::dropIfExists('warehouse_stock_ins');
    }
};
