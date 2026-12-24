<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('logistic_reports') && !Schema::hasColumn('logistic_reports', 'metode_pembayaran')) {
            Schema::table('logistic_reports', function (Blueprint $table) {
                $table->string('metode_pembayaran', 20)->nullable()->after('jenis_barang')->index();
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('logistic_reports') && Schema::hasColumn('logistic_reports', 'metode_pembayaran')) {
            Schema::table('logistic_reports', function (Blueprint $table) {
                $table->dropIndex(['metode_pembayaran']);
                $table->dropColumn('metode_pembayaran');
            });
        }
    }
};
