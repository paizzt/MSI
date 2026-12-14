<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class DireksiComparison extends Model
{
    public const CATEGORY_HUTANG = 'hutang';
    public const CATEGORY_CN = 'cn';

    protected $guarded = ['id'];

    protected $casts = [
        'tanggal' => 'date:Y-m-d',
        'nilai_inv' => 'float',
        'nilai' => 'float',
    ];
}
