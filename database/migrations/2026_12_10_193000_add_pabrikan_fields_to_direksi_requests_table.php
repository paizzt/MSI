<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasTable('direksi_requests') || !Schema::hasColumn('direksi_requests', 'cn_items')) {
            return;
        }

        Schema::table('direksi_requests', function (Blueprint $table) {
            if (!Schema::hasColumn('direksi_requests', 'pabrikan_items')) {
                $table->longText('pabrikan_items')->nullable()->after('cn_items');
            }
            if (!Schema::hasColumn('direksi_requests', 'total_pabrikan_dp')) {
                $table->decimal('total_pabrikan_dp', 20, 2)->default(0)->after('total_cn');
            }
            if (!Schema::hasColumn('direksi_requests', 'total_pabrikan_pelunasan')) {
                $table->decimal('total_pabrikan_pelunasan', 20, 2)->default(0)->after('total_pabrikan_dp');
            }
            if (!Schema::hasColumn('direksi_requests', 'total_pabrikan')) {
                $table->decimal('total_pabrikan', 20, 2)->default(0)->after('total_pabrikan_pelunasan');
            }
        });
    }

    public function down(): void
    {
        if (!Schema::hasTable('direksi_requests')) {
            return;
        }

        Schema::table('direksi_requests', function (Blueprint $table) {
            $drop = [];
            foreach (['pabrikan_items', 'total_pabrikan_dp', 'total_pabrikan_pelunasan', 'total_pabrikan'] as $col) {
                if (Schema::hasColumn('direksi_requests', $col)) {
                    $drop[] = $col;
                }
            }
            if (!empty($drop)) {
                $table->dropColumn($drop);
            }
        });
    }
};
