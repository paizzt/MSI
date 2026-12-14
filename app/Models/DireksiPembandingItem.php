<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class DireksiPembandingItem extends Model
{
    protected $table = 'direksi_pembanding_items';

    protected $guarded = ['id'];

    protected $casts = [
        'invoice_date' => 'date:Y-m-d',
        'invoice_value' => 'float',
        'amount' => 'float',
    ];

    public static function normalizePartyName(?string $name): string
    {
        $trimmed = trim((string) $name);
        $collapsed = preg_replace('/\s+/', ' ', $trimmed);
        return mb_strtolower((string) $collapsed, 'UTF-8');
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }
}
