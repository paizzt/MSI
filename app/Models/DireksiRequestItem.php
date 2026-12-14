<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class DireksiRequestItem extends Model
{
    protected $table = 'direksi_request_items';

    protected $guarded = ['id'];

    protected $casts = [
        'item_date' => 'date:Y-m-d',
        'qty' => 'float',
        'total_debt' => 'float',
        'invoice_value' => 'float',
        'dp_amount' => 'float',
        'settlement_amount' => 'float',
        'requested_amount' => 'float',
        'approved_amount' => 'float',
        'approved_at' => 'datetime',
    ];

    public function request(): BelongsTo
    {
        return $this->belongsTo(DireksiRequest::class, 'direksi_request_id');
    }

    public function draft(): BelongsTo
    {
        return $this->belongsTo(DireksiDraftItem::class, 'source_draft_id');
    }

    public function approver(): BelongsTo
    {
        return $this->belongsTo(User::class, 'approved_by');
    }
}
