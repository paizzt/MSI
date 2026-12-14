<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('direksi_comparisons') && !Schema::hasColumn('direksi_comparisons', 'nilai_inv')) {
            Schema::table('direksi_comparisons', function (Blueprint $table) {
                $table->decimal('nilai_inv', 20, 2)->default(0)->after('no_inv');
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('direksi_comparisons') && Schema::hasColumn('direksi_comparisons', 'nilai_inv')) {
            Schema::table('direksi_comparisons', function (Blueprint $table) {
                $table->dropColumn('nilai_inv');
            });
        }
    }
};
