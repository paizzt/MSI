<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasTable('direksi_requests') || !Schema::hasColumn('direksi_requests', 'operational_groups')) {
            return;
        }

        Schema::table('direksi_requests', function (Blueprint $table) {
            if (!Schema::hasColumn('direksi_requests', 'cn_items')) {
                $table->longText('cn_items')->nullable()->after('operational_groups');
            }
            if (!Schema::hasColumn('direksi_requests', 'total_cn_invoice')) {
                $table->decimal('total_cn_invoice', 20, 2)->default(0)->after('total_operational');
            }
            if (!Schema::hasColumn('direksi_requests', 'total_cn')) {
                $table->decimal('total_cn', 20, 2)->default(0)->after('total_cn_invoice');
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
            foreach (['cn_items', 'total_cn_invoice', 'total_cn'] as $col) {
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
