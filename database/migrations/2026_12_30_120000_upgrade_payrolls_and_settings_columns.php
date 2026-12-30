<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('payrolls')) {
            $addedPotonganKeterlambatan = false;
            $addedJumlahJamLembur = false;

            Schema::table('payrolls', function (Blueprint $table) use (&$addedPotonganKeterlambatan, &$addedJumlahJamLembur) {
                if (!Schema::hasColumn('payrolls', 'potongan_keterlambatan')) {
                    $table->decimal('potongan_keterlambatan', 15, 2)->default(0);
                    $addedPotonganKeterlambatan = true;
                }
                if (!Schema::hasColumn('payrolls', 'potongan_pinjaman')) {
                    $table->decimal('potongan_pinjaman', 15, 2)->default(0);
                }
                if (!Schema::hasColumn('payrolls', 'jumlah_jam_lembur')) {
                    $table->integer('jumlah_jam_lembur')->default(0);
                    $addedJumlahJamLembur = true;
                }
                if (!Schema::hasColumn('payrolls', 'tarif_lembur_per_jam')) {
                    $table->decimal('tarif_lembur_per_jam', 15, 2)->default(20000);
                }
                if (!Schema::hasColumn('payrolls', 'umk')) {
                    $table->decimal('umk', 15, 2)->default(0);
                }
                if (!Schema::hasColumn('payrolls', 'tunjangan_jkn_persen')) {
                    $table->decimal('tunjangan_jkn_persen', 6, 2)->default(5.00);
                }
                if (!Schema::hasColumn('payrolls', 'tunjangan_jkn')) {
                    $table->decimal('tunjangan_jkn', 15, 2)->default(0);
                }
                if (!Schema::hasColumn('payrolls', 'tunjangan_jkk_persen')) {
                    $table->decimal('tunjangan_jkk_persen', 6, 2)->default(0.24);
                }
                if (!Schema::hasColumn('payrolls', 'tunjangan_jkk')) {
                    $table->decimal('tunjangan_jkk', 15, 2)->default(0);
                }
                if (!Schema::hasColumn('payrolls', 'tunjangan_jkm_persen')) {
                    $table->decimal('tunjangan_jkm_persen', 6, 2)->default(0.30);
                }
                if (!Schema::hasColumn('payrolls', 'tunjangan_jkm')) {
                    $table->decimal('tunjangan_jkm', 15, 2)->default(0);
                }
                if (!Schema::hasColumn('payrolls', 'tunjangan_jht_persen')) {
                    $table->decimal('tunjangan_jht_persen', 6, 2)->default(5.70);
                }
                if (!Schema::hasColumn('payrolls', 'tunjangan_jht')) {
                    $table->decimal('tunjangan_jht', 15, 2)->default(0);
                }
            });

            if ($addedPotonganKeterlambatan) {
                DB::table('payrolls')
                    ->where('jumlah_terlambat', '>', 0)
                    ->where('potongan_absen', '>', 0)
                    ->where('potongan_keterlambatan', 0)
                    ->update([
                        'potongan_keterlambatan' => DB::raw('potongan_absen'),
                        'potongan_absen' => 0,
                    ]);
            }

            if ($addedJumlahJamLembur) {
                DB::table('payrolls')
                    ->where('jumlah_jam_lembur', 0)
                    ->whereRaw('(COALESCE(jumlah_lembur_weekday_pertama, 0) + COALESCE(jumlah_jam_lembur_weekday_berikutnya, 0) + COALESCE(jumlah_jam_lembur_sabtu, 0)) > 0')
                    ->update([
                        'jumlah_jam_lembur' => DB::raw('COALESCE(jumlah_lembur_weekday_pertama, 0) + COALESCE(jumlah_jam_lembur_weekday_berikutnya, 0) + COALESCE(jumlah_jam_lembur_sabtu, 0)'),
                    ]);
            }
        }

        if (Schema::hasTable('payroll_settings')) {
            Schema::table('payroll_settings', function (Blueprint $table) {
                if (!Schema::hasColumn('payroll_settings', 'tarif_lembur_per_jam')) {
                    $table->decimal('tarif_lembur_per_jam', 15, 2)->default(20000);
                }
                if (!Schema::hasColumn('payroll_settings', 'umk')) {
                    $table->decimal('umk', 15, 2)->default(0);
                }
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('payrolls')) {
            Schema::table('payrolls', function (Blueprint $table) {
                $cols = [
                    'potongan_keterlambatan',
                    'potongan_pinjaman',
                    'jumlah_jam_lembur',
                    'tarif_lembur_per_jam',
                    'umk',
                    'tunjangan_jkn_persen',
                    'tunjangan_jkn',
                    'tunjangan_jkk_persen',
                    'tunjangan_jkk',
                    'tunjangan_jkm_persen',
                    'tunjangan_jkm',
                    'tunjangan_jht_persen',
                    'tunjangan_jht',
                ];
                foreach ($cols as $col) {
                    if (Schema::hasColumn('payrolls', $col)) {
                        $table->dropColumn($col);
                    }
                }
            });
        }

        if (Schema::hasTable('payroll_settings')) {
            Schema::table('payroll_settings', function (Blueprint $table) {
                foreach (['tarif_lembur_per_jam', 'umk'] as $col) {
                    if (Schema::hasColumn('payroll_settings', $col)) {
                        $table->dropColumn($col);
                    }
                }
            });
        }
    }
};
