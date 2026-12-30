<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('payrolls') && Schema::hasColumn('payrolls', 'tunjangan_jht_persen')) {
            try {
                DB::statement('ALTER TABLE payrolls MODIFY COLUMN tunjangan_jht_persen DECIMAL(6, 2) NOT NULL DEFAULT 3.70');
            } catch (\Throwable $e) {
                // Non-MySQL driver fallback ignored safely
            }
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('payrolls') && Schema::hasColumn('payrolls', 'tunjangan_jht_persen')) {
            try {
                DB::statement('ALTER TABLE payrolls MODIFY COLUMN tunjangan_jht_persen DECIMAL(6, 2) NOT NULL DEFAULT 5.70');
            } catch (\Throwable $e) {
                // Non-MySQL driver fallback ignored safely
            }
        }
    }
};
