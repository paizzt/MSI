<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

class MarketingArea extends Model
{
    protected $guarded = [];

    public const PROVINCE_CATALOG = [
        'SUMATERA BARAT' => [
            'AGAM',
            'DHARMASRAYA',
            'KEPULAUAN MENTAWAI',
            'LIMA PULUH KOTA',
            'PADANG PARIAMAN',
            'PASAMAN',
            'PASAMAN BARAT',
            'PESISIR SELATAN',
            'SIJUNJUNG',
            'SOLOK',
            'SOLOK SELATAN',
            'TANAH DATAR',
            'BUKITTINGGI',
            'PADANG',
            'PADANG PANJANG',
            'PARIAMAN',
            'PAYAKUMBUH',
            'SAWAHLUNTO',
        ],
        'SULAWESI SELATAN' => [
            'BANTAENG',
            'BARRU',
            'BONE',
            'BULUKUMBA',
            'ENREKANG',
            'GOWA',
            'JENEPONTO',
            'KEPULAUAN SELAYAR',
            'LUWU',
            'LUWU TIMUR',
            'LUWU UTARA',
            'MAROS',
            'PANGKAJENE DAN KEPULAUAN',
            'PINRANG',
            'SIDENRENG RAPPANG',
            'SINJAI',
            'SOPPENG',
            'TAKALAR',
            'TANA TORAJA',
            'TORAJA UTARA',
            'WAJO',
            'MAKASSAR',
            'PALOPO',
            'PAREPARE',
        ],
        'SULAWESI TENGGARA' => [
            'BOMBANA',
            'BUTON',
            'BUTON SELATAN',
            'BUTON TENGAH',
            'BUTON UTARA',
            'KOLAKA',
            'KOLAKA TIMUR',
            'KOLAKA UTARA',
            'KONAWE',
            'KONAWE KEPULAUAN',
            'KONAWE SELATAN',
            'KONAWE UTARA',
            'MUNA',
            'MUNA BARAT',
            'WAKATOBI',
            'BAUBAU',
            'KENDARI',
        ],
        'SULAWESI BARAT' => [
            'MAJENE',
            'MAMASA',
            'MAMUJU',
            'MAMUJU TENGAH',
            'PASANGKAYU',
            'POLEWALI MANDAR',
        ],
        'SULAWESI TENGAH' => [
            'BANGGAI',
            'BANGGAI KEPULAUAN',
            'BANGGAI LAUT',
            'BUOL',
            'DONGGALA',
            'MOROWALI',
            'MOROWALI UTARA',
            'PARIGI MOUTONG',
            'POSO',
            'SIGI',
            'TOJO UNA-UNA',
            'TOLITOLI',
            'PALU',
        ],
        'GORONTALO' => [
            'BOALEMO',
            'BONE BOLANGO',
            'GORONTALO',
            'GORONTALO UTARA',
            'POHUWATO',
        ],
        'SULAWESI UTARA' => [
            'BOLAANG MONGONDOW',
            'BOLAANG MONGONDOW SELATAN',
            'BOLAANG MONGONDOW TIMUR',
            'BOLAANG MONGONDOW UTARA',
            'KEPULAUAN SANGIHE',
            'KEPULAUAN SIAU TAGULANDANG BIARO',
            'KEPULAUAN TALAUD',
            'MINAHASA',
            'MINAHASA SELATAN',
            'MINAHASA TENGGARA',
            'MINAHASA UTARA',
            'BITUNG',
            'KOTAMOBAGU',
            'MANADO',
            'TOMOHON',
        ],
    ];

    public static function ensureCatalogSeeded(): void
    {
        static $synced = false;
        if ($synced) {
            return;
        }
        $synced = true;

        try {
            if (!Schema::hasTable('marketing_areas')) {
                return;
            }

            if (!Schema::hasColumn('marketing_areas', 'province')) {
                Schema::table('marketing_areas', function (Blueprint $table) {
                    $table->string('province', 100)->nullable()->index()->after('name');
                });
            }

            $existingByKey = [];
            foreach (self::all() as $row) {
                $key = strtoupper(trim((string) $row->name));
                if ($key !== '' && !isset($existingByKey[$key])) {
                    $existingByKey[$key] = $row;
                }
            }

            foreach (self::PROVINCE_CATALOG as $province => $cities) {
                foreach ($cities as $cityName) {
                    $canonical = strtoupper(trim($cityName));
                    if (isset($existingByKey[$canonical])) {
                        $row = $existingByKey[$canonical];
                        if ($row->name !== $canonical || $row->province !== $province) {
                            $row->name = $canonical;
                            $row->province = $province;
                            $row->save();
                        }
                    } else {
                        $created = self::create([
                            'name' => $canonical,
                            'province' => $province,
                        ]);
                        $existingByKey[$canonical] = $created;
                    }
                }
            }
        } catch (\Throwable $e) {
            // Best-effort guard for shared hosting
        }
    }
}
