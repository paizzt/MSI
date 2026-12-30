<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use App\Traits\LogsActivity;

class Payroll extends Model
{
    use HasFactory, LogsActivity;

    protected $guarded = ['id'];

    protected function casts(): array
    {
        return [
            'period_month' => 'integer',
            'period_year' => 'integer',
            'payment_date' => 'date',
            'gaji_pokok' => 'float',
            'operasional' => 'float',
            'tunjangan_jabatan' => 'float',
            'thr' => 'float',
            'lembur' => 'float',
            'jumlah_jam_lembur' => 'integer',
            'tarif_lembur_per_jam' => 'float',
            'umk' => 'float',
            'total_penerimaan' => 'float',
            'bpjs_kesehatan_persen' => 'float',
            'bpjs_kesehatan' => 'float',
            'bpjs_ketenagakerjaan_persen' => 'float',
            'bpjs_ketenagakerjaan' => 'float',
            'pajak' => 'float',
            'piutang' => 'float',
            'potongan_pinjaman' => 'float',
            'potongan_keterlambatan' => 'float',
            'potongan_absen' => 'float',
            'potongan_lainnya' => 'float',
            'total_potongan' => 'float',
            'tunjangan_jkn_persen' => 'float',
            'tunjangan_jkn' => 'float',
            'tunjangan_jkk_persen' => 'float',
            'tunjangan_jkk' => 'float',
            'tunjangan_jkm_persen' => 'float',
            'tunjangan_jkm' => 'float',
            'tunjangan_jht_persen' => 'float',
            'tunjangan_jht' => 'float',
            'bpjs_kesehatan_perusahaan_persen' => 'float',
            'bpjs_kesehatan_perusahaan' => 'float',
            'bpjs_ketenagakerjaan_perusahaan_persen' => 'float',
            'bpjs_ketenagakerjaan_perusahaan' => 'float',
            'total_bpjs_perusahaan' => 'float',
            'total_diterima' => 'float',
            'jumlah_terlambat' => 'integer',
            'tarif_potongan_terlambat' => 'float',
            'jumlah_lembur_weekday_pertama' => 'integer',
            'tarif_lembur_weekday_pertama' => 'float',
            'jumlah_jam_lembur_weekday_berikutnya' => 'integer',
            'tarif_lembur_weekday_berikutnya' => 'float',
            'jumlah_jam_lembur_sabtu' => 'integer',
            'tarif_lembur_sabtu' => 'float',
            'tanpa_potongan_bpjs' => 'boolean',
        ];
    }

    protected static function booted()
    {
        static::saving(function ($payroll) {
            $payroll->recalculate();
        });
    }

    public function user()
    {
        return $this->belongsTo(User::class);
    }

    public function company()
    {
        return $this->belongsTo(Company::class);
    }

    public function creator()
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    /**
     * Resolve BPJS calculation base: use UMK if Gaji Pokok is below UMK (> 0), otherwise follow Gaji Pokok.
     */
    public static function resolveBpjsBase(float $gajiPokok, float $umk = 0.0): float
    {
        if ($gajiPokok <= 0) {
            return 0.0;
        }
        if ($umk > 0 && $gajiPokok < $umk) {
            return $umk;
        }
        return $gajiPokok;
    }

    /**
     * Recalculate totals automatically
     */
    public function recalculate(): void
    {
        // 1. Total Penerimaan (Tunjangan JKN/JKK/JKM/JHT adalah tanggungan perusahaan dan tidak mempengaruhi gaji pokok / THP)
        $this->total_penerimaan = (float)$this->gaji_pokok
            + (float)$this->operasional
            + (float)$this->tunjangan_jabatan
            + (float)$this->thr
            + (float)$this->lembur;

        $bpjsBase = self::resolveBpjsBase((float)$this->gaji_pokok, (float)($this->umk ?? 0));

        // 2. BPJS Karyawan (1.1% Kesehatan, 2% Ketenagakerjaan -> memotong THP, mengacu pada UMK jika gaji pokok < UMK)
        if ($this->tanpa_potongan_bpjs) {
            $this->bpjs_kesehatan_persen = 0;
            $this->bpjs_kesehatan = 0;
            $this->bpjs_ketenagakerjaan_persen = 0;
            $this->bpjs_ketenagakerjaan = 0;
        } else {
            if (($this->bpjs_kesehatan_persen ?? 0) > 0 && ($this->bpjs_kesehatan === null || $this->bpjs_kesehatan === '')) {
                $this->bpjs_kesehatan = round(($bpjsBase * (float)$this->bpjs_kesehatan_persen) / 100);
            }
            if (($this->bpjs_ketenagakerjaan_persen ?? 0) > 0 && ($this->bpjs_ketenagakerjaan === null || $this->bpjs_ketenagakerjaan === '')) {
                $this->bpjs_ketenagakerjaan = round(($bpjsBase * (float)$this->bpjs_ketenagakerjaan_persen) / 100);
            }
        }

        // 3. Tunjangan BPJS Perusahaan (JKN 5%, JKK 0.24%, JKM 0.30%, JHT 3.70% - tambahan/tanggungan perusahaan, tidak mempengaruhi THP)
        $hasDetailedTunjangan = array_key_exists('tunjangan_jkn', $this->attributes)
            || array_key_exists('tunjangan_jkk', $this->attributes)
            || array_key_exists('tunjangan_jkm', $this->attributes)
            || array_key_exists('tunjangan_jht', $this->attributes);

        if ($hasDetailedTunjangan) {
            if (($this->tunjangan_jkn_persen ?? 0) > 0 && ($this->tunjangan_jkn === null || $this->tunjangan_jkn === '')) {
                $this->tunjangan_jkn = round(($bpjsBase * (float)$this->tunjangan_jkn_persen) / 100);
            }
            if (($this->tunjangan_jkk_persen ?? 0) > 0 && ($this->tunjangan_jkk === null || $this->tunjangan_jkk === '')) {
                $this->tunjangan_jkk = round(($bpjsBase * (float)$this->tunjangan_jkk_persen) / 100);
            }
            if (($this->tunjangan_jkm_persen ?? 0) > 0 && ($this->tunjangan_jkm === null || $this->tunjangan_jkm === '')) {
                $this->tunjangan_jkm = round(($bpjsBase * (float)$this->tunjangan_jkm_persen) / 100);
            }
            if (($this->tunjangan_jht_persen ?? 0) > 0 && ($this->tunjangan_jht === null || $this->tunjangan_jht === '')) {
                $this->tunjangan_jht = round(($bpjsBase * (float)$this->tunjangan_jht_persen) / 100);
            }

            $detailSum = (float)$this->tunjangan_jkn
                + (float)$this->tunjangan_jkk
                + (float)$this->tunjangan_jkm
                + (float)$this->tunjangan_jht;

            if ($detailSum > 0 || ($bpjsBase <= 0 && (float)$this->bpjs_kesehatan_perusahaan <= 0 && (float)$this->bpjs_ketenagakerjaan_perusahaan <= 0)) {
                $this->bpjs_kesehatan_perusahaan_persen = (float)($this->tunjangan_jkn_persen ?? 5.0);
                $this->bpjs_kesehatan_perusahaan = (float)$this->tunjangan_jkn;
                $this->bpjs_ketenagakerjaan_perusahaan_persen = round(
                    (float)($this->tunjangan_jkk_persen ?? 0.24)
                    + (float)($this->tunjangan_jkm_persen ?? 0.30)
                    + (float)($this->tunjangan_jht_persen ?? 3.70),
                    2
                );
                $this->bpjs_ketenagakerjaan_perusahaan = (float)$this->tunjangan_jkk
                    + (float)$this->tunjangan_jkm
                    + (float)$this->tunjangan_jht;
                $this->total_bpjs_perusahaan = $detailSum;
            } else {
                $this->total_bpjs_perusahaan = (float)$this->bpjs_kesehatan_perusahaan + (float)$this->bpjs_ketenagakerjaan_perusahaan;
            }
        } else {
            if (($this->bpjs_kesehatan_perusahaan_persen ?? 0) > 0 && empty($this->bpjs_kesehatan_perusahaan)) {
                $this->bpjs_kesehatan_perusahaan = round(($bpjsBase * (float)$this->bpjs_kesehatan_perusahaan_persen) / 100);
            }
            if (($this->bpjs_ketenagakerjaan_perusahaan_persen ?? 0) > 0 && empty($this->bpjs_ketenagakerjaan_perusahaan)) {
                $this->bpjs_ketenagakerjaan_perusahaan = round(($bpjsBase * (float)$this->bpjs_ketenagakerjaan_perusahaan_persen) / 100);
            }
            $this->total_bpjs_perusahaan = (float)$this->bpjs_kesehatan_perusahaan + (float)$this->bpjs_ketenagakerjaan_perusahaan;
        }

        // 4. Total Potongan
        $this->total_potongan = (float)$this->bpjs_kesehatan
            + (float)$this->bpjs_ketenagakerjaan
            + (float)$this->pajak
            + (float)$this->piutang
            + (float)($this->potongan_pinjaman ?? 0)
            + (float)($this->potongan_keterlambatan ?? 0)
            + (float)$this->potongan_absen
            + (float)$this->potongan_lainnya;

        // 5. Total Diterima (Take Home Pay)
        $this->total_diterima = max(0, $this->total_penerimaan - $this->total_potongan);
    }

    /**
     * Helper to convert numbers to Indonesian words
     */
    public static function terbilang($number): string
    {
        $number = abs((float)$number);
        $huruf = ['', 'Satu', 'Dua', 'Tiga', 'Empat', 'Lima', 'Enam', 'Tujuh', 'Delapan', 'Sembilan', 'Sepuluh', 'Sebelas'];
        $temp = '';
        
        if ($number < 12) {
            $temp = ' ' . $huruf[(int)$number];
        } else if ($number < 20) {
            $temp = self::terbilang($number - 10) . ' Belas';
        } else if ($number < 100) {
            $temp = self::terbilang((int)($number / 10)) . ' Puluh ' . self::terbilang($number % 10);
        } else if ($number < 200) {
            $temp = ' Seratus ' . self::terbilang($number - 100);
        } else if ($number < 1000) {
            $temp = self::terbilang((int)($number / 100)) . ' Ratus ' . self::terbilang($number % 100);
        } else if ($number < 2000) {
            $temp = ' Seribu ' . self::terbilang($number - 1000);
        } else if ($number < 1000000) {
            $temp = self::terbilang((int)($number / 1000)) . ' Ribu ' . self::terbilang(fmod($number, 1000));
        } else if ($number < 1000000000) {
            $temp = self::terbilang((int)($number / 1000000)) . ' Juta ' . self::terbilang(fmod($number, 1000000));
        } else if ($number < 1000000000000) {
            $temp = self::terbilang((int)($number / 1000000000)) . ' Miliar ' . self::terbilang(fmod($number, 1000000000));
        } else if ($number < 1000000000000000) {
            $temp = self::terbilang((int)($number / 1000000000000)) . ' Triliun ' . self::terbilang(fmod($number, 1000000000000));
        }
        return trim(preg_replace('/\s+/', ' ', $temp));
    }

    public function getTerbilangAttribute(): string
    {
        $words = self::terbilang($this->total_diterima);
        return $words ? $words . ' Rupiah' : 'Nol Rupiah';
    }

    public function getMonthNameAttribute(): string
    {
        $months = [
            1 => 'Januari', 2 => 'Februari', 3 => 'Maret', 4 => 'April',
            5 => 'Mei', 6 => 'Juni', 7 => 'Juli', 8 => 'Agustus',
            9 => 'September', 10 => 'Oktober', 11 => 'November', 12 => 'Desember'
        ];
        return $months[$this->period_month] ?? (string)$this->period_month;
    }

    public function getPeriodFormattedAttribute(): string
    {
        return $this->month_name . ' ' . $this->period_year;
    }
}
