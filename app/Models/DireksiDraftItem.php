<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class DireksiDraftItem extends Model
{
    protected $table = 'direksi_draft_items';

    protected $guarded = ['id'];

    protected $casts = [
        'item_date' => 'date:Y-m-d',
        'submitted_at' => 'datetime',
        'qty' => 'float',
        'total_debt' => 'float',
        'invoice_value' => 'float',
        'requested_amount' => 'float',
    ];

    public function direksiRequest(): BelongsTo
    {
        return $this->belongsTo(DireksiRequest::class, 'direksi_request_id');
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }
}
