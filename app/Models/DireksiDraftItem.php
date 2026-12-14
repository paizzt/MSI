<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class DireksiDraftItem extends Model
{
    public const SOURCE_PURCHASE = 'purchase';
    public const SOURCE_MARKETING_SUPPORT = 'marketing_support';

    public const SECTION_TRADING_CASH = 'trading_cash';
    public const SECTION_SUPPLIER_DEBT = 'supplier_debt';
    public const SECTION_EXPEDITION_DEBT = 'expedition_debt';
    public const SECTION_CN = 'cn';

    public const STATUS_DRAFT = 'draft';
    public const STATUS_SUBMITTED = 'submitted';

    protected $guarded = ['id'];

    protected $casts = [
        'draft_date' => 'date:Y-m-d',
        'payload' => 'array',
        'amount' => 'float',
        'submitted_at' => 'datetime',
    ];

    public static function allowedSectionsForSource(string $source): array
    {
        return match ($source) {
            self::SOURCE_PURCHASE => [
                self::SECTION_TRADING_CASH,
                self::SECTION_SUPPLIER_DEBT,
                self::SECTION_EXPEDITION_DEBT,
            ],
            self::SOURCE_MARKETING_SUPPORT => [self::SECTION_CN],
            default => [],
        };
    }

    public function creator()
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function updater()
    {
        return $this->belongsTo(User::class, 'updated_by');
    }

    public function direksiRequest()
    {
        return $this->belongsTo(DireksiRequest::class, 'direksi_request_id');
    }
}
