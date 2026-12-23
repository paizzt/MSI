<?php

use App\Models\MarketingArea;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('marketing_areas') && !Schema::hasColumn('marketing_areas', 'province')) {
            Schema::table('marketing_areas', function (Blueprint $table) {
                $table->string('province', 100)->nullable()->index()->after('name');
            });
        }

        MarketingArea::ensureCatalogSeeded();
    }

    public function down(): void
    {
        // Keep marketing areas & province intact on rollback
    }
};
