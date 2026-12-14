<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class DireksiRequest extends Model
{
    protected $table = 'direksi_requests';

    protected $guarded = ['id'];

    protected $casts = [
        'request_date' => 'date:Y-m-d',
        'current_balance' => 'float',
        'total_trading_cash' => 'float',
        'total_hutang_penyedia' => 'float',
        'total_hutang_ekspedisi' => 'float',
        'total_operasional' => 'float',
        'total_cn' => 'float',
        'total_pabrikan' => 'float',
        'grand_total' => 'float',
        'total_approved' => 'float',
        'remaining_balance' => 'float',
        'last_reviewed_at' => 'datetime',
    ];

    public function company(): BelongsTo
    {
        return $this->belongsTo(Company::class, 'company_id');
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function reviewer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'last_reviewed_by');
    }

    public function items(): HasMany
    {
        return $this->hasMany(DireksiRequestItem::class, 'direksi_request_id')
            ->orderBy('section_code')
            ->orderBy('sort_order')
            ->orderBy('id');
    }

    public function logs(): HasMany
    {
        return $this->hasMany(DireksiRequestLog::class, 'direksi_request_id')
            ->orderByDesc('created_at')
            ->orderByDesc('id');
    }

    public function linkedDrafts(): HasMany
    {
        return $this->hasMany(DireksiDraftItem::class, 'direksi_request_id');
    }

    public function hasAnyApprovedItem(): bool
    {
        return $this->items()
            ->whereIn('approval_status', ['approved', 'partial'])
            ->exists();
    }

    public function recalculateTotals(): void
    {
        $items = $this->items()->get();

        $sectionTotals = [
            '01' => 0.0,
            '02' => 0.0,
            '03' => 0.0,
            '04' => 0.0,
            '05' => 0.0,
            '06' => 0.0,
        ];

        $totalApproved = 0.0;
        $approvedCount = 0;
        $partialCount = 0;

        foreach ($items as $item) {
            $code = (string) $item->section_code;
            $reqAmt = (float) $item->requested_amount;
            if (array_key_exists($code, $sectionTotals)) {
                $sectionTotals[$code] += $reqAmt;
            }
            if ($item->approval_status === 'approved') {
                $approvedCount++;
                $totalApproved += (float) $item->approved_amount;
            } elseif ($item->approval_status === 'partial') {
                $partialCount++;
                $totalApproved += (float) $item->approved_amount;
            }
        }

        $grandTotal = array_sum($sectionTotals);
        $totalCount = $items->count();

        if ($totalCount > 0 && $approvedCount === $totalCount) {
            $status = 'approved';
        } elseif ($approvedCount > 0 || $partialCount > 0) {
            $status = 'partial';
        } else {
            $status = 'pending';
        }

        $this->total_trading_cash = $sectionTotals['01'];
        $this->total_hutang_penyedia = $sectionTotals['02'];
        $this->total_hutang_ekspedisi = $sectionTotals['03'];
        $this->total_operasional = $sectionTotals['04'];
        $this->total_cn = $sectionTotals['05'];
        $this->total_pabrikan = $sectionTotals['06'];
        $this->grand_total = $grandTotal;
        $this->total_approved = $totalApproved;
        $this->remaining_balance = (float) $this->current_balance - $grandTotal;
        $this->status = $status;
        $this->save();
    }
}
