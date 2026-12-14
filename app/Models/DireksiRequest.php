<?php

namespace App\Models;

use Carbon\Carbon;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Facades\DB;

class DireksiRequest extends Model
{
    use SoftDeletes;

    public const DEFAULT_OPERATIONAL_GROUPS = [
        'PEMELIHARAAN KENDARAAN DAN ASET',
        'LEGAL DAN PROFESIONAL',
    ];

    protected $guarded = ['id'];

    protected $appends = ['metrics'];

    protected $casts = [
        'budget_date' => 'date:Y-m-d',
        'trading_cash_items' => 'array',
        'supplier_debt_items' => 'array',
        'expedition_debt_items' => 'array',
        'operational_groups' => 'array',
        'cn_items' => 'array',
        'pabrikan_items' => 'array',
        'approval_logs' => 'array',
        'total_trading_cash' => 'float',
        'total_supplier_debt' => 'float',
        'total_supplier_realization' => 'float',
        'total_expedition_debt' => 'float',
        'total_operational' => 'float',
        'total_cn_invoice' => 'float',
        'total_cn' => 'float',
        'total_pabrikan_dp' => 'float',
        'total_pabrikan_pelunasan' => 'float',
        'total_pabrikan' => 'float',
        'current_balance' => 'float',
        'grand_total' => 'float',
        'remaining_balance' => 'float',
        'approved_at' => 'datetime',
    ];

    public function requester()
    {
        return $this->belongsTo(User::class, 'requester_id');
    }

    public function division()
    {
        return $this->belongsTo(Division::class);
    }

    public function approver()
    {
        return $this->belongsTo(User::class, 'approver_id');
    }

    public static function itemIsApproved($row, string $recordStatus = 'pending'): bool
    {
        if (is_array($row) && array_key_exists('approved', $row)) {
            return (bool) $row['approved'];
        }

        return $recordStatus === 'approved';
    }

    public static function itemSubmittedAmount(string $section, $row): float
    {
        if (!is_array($row)) {
            return 0.0;
        }

        return match ($section) {
            'trading_cash' => max(0.0, round((float) ($row['total_pengajuan'] ?? 0), 2)),
            'supplier_debt' => max(0.0, round((float) ($row['rencana_realisasi'] ?? 0), 2)),
            'expedition_debt' => max(0.0, round((float) ($row['total_hutang'] ?? 0), 2)),
            'operational' => max(0.0, round((float) ($row['nominal'] ?? 0), 2)),
            'cn' => max(0.0, round((float) ($row['nilai_cn'] ?? 0), 2)),
            'pabrikan' => max(0.0, round((float) ($row['dp'] ?? 0) + (float) ($row['pelunasan'] ?? 0), 2)),
            default => 0.0,
        };
    }

    public static function itemApprovedAmount(string $section, $row, string $recordStatus = 'pending'): float
    {
        if (!self::itemIsApproved($row, $recordStatus)) {
            return 0.0;
        }

        $submitted = self::itemSubmittedAmount($section, $row);
        if (is_array($row) && array_key_exists('approved_amount', $row) && $row['approved_amount'] !== null && $row['approved_amount'] !== '') {
            return max(0.0, round((float) $row['approved_amount'], 2));
        }

        return $submitted;
    }

    public static function itemApprovalState(string $section, $row, string $recordStatus = 'pending'): string
    {
        if (!self::itemIsApproved($row, $recordStatus)) {
            return 'none';
        }

        $submitted = self::itemSubmittedAmount($section, $row);
        $approved = self::itemApprovedAmount($section, $row, $recordStatus);
        if ($submitted <= 0.0001) {
            return $approved > 0.0001 ? 'partial' : 'full';
        }
        if ($approved <= 0.0001) {
            return 'none';
        }
        if (abs($approved - $submitted) > 0.009) {
            return 'partial';
        }

        return 'full';
    }

    public function computeMetrics(): array
    {
        $recordStatus = (string) ($this->status ?? 'pending');

        $tcRows = is_array($this->trading_cash_items) ? $this->trading_cash_items : [];
        $tcTotal = count($tcRows);
        $tcFull = 0;
        $tcPartial = 0;
        $tcSubmittedAmt = 0.0;
        $tcApprovedAmt = 0.0;
        foreach ($tcRows as $row) {
            $amt = self::itemSubmittedAmount('trading_cash', $row);
            $state = self::itemApprovalState('trading_cash', $row, $recordStatus);
            $tcSubmittedAmt += $amt;
            if ($state !== 'none') {
                $tcApprovedAmt += self::itemApprovedAmount('trading_cash', $row, $recordStatus);
                if ($state === 'full') {
                    $tcFull++;
                } else {
                    $tcPartial++;
                }
            }
        }
        $tcApproved = $tcFull + $tcPartial;

        $sdRows = is_array($this->supplier_debt_items) ? $this->supplier_debt_items : [];
        $sdTotal = count($sdRows);
        $sdFull = 0;
        $sdPartial = 0;
        $sdSubmittedDebt = 0.0;
        $sdApprovedDebt = 0.0;
        $sdSubmittedReal = 0.0;
        $sdApprovedReal = 0.0;
        foreach ($sdRows as $row) {
            $debt = max(0.0, round((float) ($row['total_hutang'] ?? 0), 2));
            $real = self::itemSubmittedAmount('supplier_debt', $row);
            $state = self::itemApprovalState('supplier_debt', $row, $recordStatus);
            $sdSubmittedDebt += $debt;
            $sdSubmittedReal += $real;
            if ($state !== 'none') {
                $sdApprovedDebt += $debt;
                $sdApprovedReal += self::itemApprovedAmount('supplier_debt', $row, $recordStatus);
                if ($state === 'full') {
                    $sdFull++;
                } else {
                    $sdPartial++;
                }
            }
        }
        $sdApproved = $sdFull + $sdPartial;

        $edRows = is_array($this->expedition_debt_items) ? $this->expedition_debt_items : [];
        $edTotal = count($edRows);
        $edFull = 0;
        $edPartial = 0;
        $edSubmittedAmt = 0.0;
        $edApprovedAmt = 0.0;
        foreach ($edRows as $row) {
            $amt = self::itemSubmittedAmount('expedition_debt', $row);
            $state = self::itemApprovalState('expedition_debt', $row, $recordStatus);
            $edSubmittedAmt += $amt;
            if ($state !== 'none') {
                $edApprovedAmt += self::itemApprovedAmount('expedition_debt', $row, $recordStatus);
                if ($state === 'full') {
                    $edFull++;
                } else {
                    $edPartial++;
                }
            }
        }
        $edApproved = $edFull + $edPartial;

        $opGroups = is_array($this->operational_groups) ? $this->operational_groups : [];
        $opTotal = 0;
        $opFull = 0;
        $opPartial = 0;
        $opSubmittedAmt = 0.0;
        $opApprovedAmt = 0.0;
        foreach ($opGroups as $group) {
            foreach ((array) ($group['items'] ?? []) as $row) {
                $opTotal++;
                $amt = self::itemSubmittedAmount('operational', $row);
                $state = self::itemApprovalState('operational', $row, $recordStatus);
                $opSubmittedAmt += $amt;
                if ($state !== 'none') {
                    $opApprovedAmt += self::itemApprovedAmount('operational', $row, $recordStatus);
                    if ($state === 'full') {
                        $opFull++;
                    } else {
                        $opPartial++;
                    }
                }
            }
        }
        $opApproved = $opFull + $opPartial;

        $cnRows = is_array($this->cn_items) ? $this->cn_items : [];
        $cnTotal = count($cnRows);
        $cnFull = 0;
        $cnPartial = 0;
        $cnSubmittedInv = 0.0;
        $cnApprovedInv = 0.0;
        $cnSubmittedAmt = 0.0;
        $cnApprovedAmt = 0.0;
        foreach ($cnRows as $row) {
            $inv = max(0.0, round((float) ($row['nilai_inv'] ?? 0), 2));
            $cn = self::itemSubmittedAmount('cn', $row);
            $state = self::itemApprovalState('cn', $row, $recordStatus);
            $cnSubmittedInv += $inv;
            $cnSubmittedAmt += $cn;
            if ($state !== 'none') {
                $cnApprovedInv += $inv;
                $cnApprovedAmt += self::itemApprovedAmount('cn', $row, $recordStatus);
                if ($state === 'full') {
                    $cnFull++;
                } else {
                    $cnPartial++;
                }
            }
        }
        $cnApproved = $cnFull + $cnPartial;

        $pabRows = is_array($this->pabrikan_items) ? $this->pabrikan_items : [];
        $pabTotal = count($pabRows);
        $pabFull = 0;
        $pabPartial = 0;
        $pabSubmittedDp = 0.0;
        $pabApprovedDp = 0.0;
        $pabSubmittedPel = 0.0;
        $pabApprovedPel = 0.0;
        foreach ($pabRows as $row) {
            $dp = max(0.0, round((float) ($row['dp'] ?? 0), 2));
            $pel = max(0.0, round((float) ($row['pelunasan'] ?? 0), 2));
            $state = self::itemApprovalState('pabrikan', $row, $recordStatus);
            $pabSubmittedDp += $dp;
            $pabSubmittedPel += $pel;
            if ($state !== 'none') {
                $appAmt = self::itemApprovedAmount('pabrikan', $row, $recordStatus);
                if ($pel <= 0.0001) {
                    $appDp = $appAmt;
                    $appPel = 0.0;
                } else {
                    $appDp = min($dp, $appAmt);
                    $appPel = round(max(0.0, $appAmt - $appDp), 2);
                }
                $pabApprovedDp += $appDp;
                $pabApprovedPel += $appPel;
                if ($state === 'full') {
                    $pabFull++;
                } else {
                    $pabPartial++;
                }
            }
        }
        $pabApproved = $pabFull + $pabPartial;

        $totalItems = $tcTotal + $sdTotal + $edTotal + $opTotal + $cnTotal + $pabTotal;
        $fullItems = $tcFull + $sdFull + $edFull + $opFull + $cnFull + $pabFull;
        $partialItems = $tcPartial + $sdPartial + $edPartial + $opPartial + $cnPartial + $pabPartial;
        $approvedItems = $fullItems + $partialItems;

        $tcSubmittedAmt = round($tcSubmittedAmt, 2);
        $tcApprovedAmt = round($tcApprovedAmt, 2);
        $sdSubmittedDebt = round($sdSubmittedDebt, 2);
        $sdApprovedDebt = round($sdApprovedDebt, 2);
        $sdSubmittedReal = round($sdSubmittedReal, 2);
        $sdApprovedReal = round($sdApprovedReal, 2);
        $edSubmittedAmt = round($edSubmittedAmt, 2);
        $edApprovedAmt = round($edApprovedAmt, 2);
        $opSubmittedAmt = round($opSubmittedAmt, 2);
        $opApprovedAmt = round($opApprovedAmt, 2);
        $cnSubmittedInv = round($cnSubmittedInv, 2);
        $cnApprovedInv = round($cnApprovedInv, 2);
        $cnSubmittedAmt = round($cnSubmittedAmt, 2);
        $cnApprovedAmt = round($cnApprovedAmt, 2);
        $pabSubmittedDp = round($pabSubmittedDp, 2);
        $pabApprovedDp = round($pabApprovedDp, 2);
        $pabSubmittedPel = round($pabSubmittedPel, 2);
        $pabApprovedPel = round($pabApprovedPel, 2);
        $pabSubmittedAmt = round($pabSubmittedDp + $pabSubmittedPel, 2);
        $pabApprovedAmt = round($pabApprovedDp + $pabApprovedPel, 2);

        $submittedGrand = round($tcSubmittedAmt + $sdSubmittedReal + $edSubmittedAmt + $opSubmittedAmt + $cnSubmittedAmt + $pabSubmittedAmt, 2);
        $approvedGrand = round($tcApprovedAmt + $sdApprovedReal + $edApprovedAmt + $opApprovedAmt + $cnApprovedAmt + $pabApprovedAmt, 2);
        $balance = round((float) ($this->current_balance ?? 0), 2);

        if ($totalItems > 0 && $fullItems === $totalItems) {
            $derivedStatus = 'approved';
        } elseif ($approvedItems > 0) {
            $derivedStatus = 'partial';
        } else {
            $derivedStatus = 'pending';
        }

        return [
            'total_items' => $totalItems,
            'approved_items' => $approvedItems,
            'full_items' => $fullItems,
            'partial_items' => $partialItems,
            'sections' => [
                'trading_cash' => [
                    'total' => $tcTotal,
                    'approved' => $tcApproved,
                    'full' => $tcFull,
                    'partial' => $tcPartial,
                    'submitted_amount' => $tcSubmittedAmt,
                    'approved_amount' => $tcApprovedAmt,
                ],
                'supplier_debt' => [
                    'total' => $sdTotal,
                    'approved' => $sdApproved,
                    'full' => $sdFull,
                    'partial' => $sdPartial,
                    'submitted_debt' => $sdSubmittedDebt,
                    'approved_debt' => $sdApprovedDebt,
                    'submitted_amount' => $sdSubmittedReal,
                    'approved_amount' => $sdApprovedReal,
                ],
                'expedition_debt' => [
                    'total' => $edTotal,
                    'approved' => $edApproved,
                    'full' => $edFull,
                    'partial' => $edPartial,
                    'submitted_amount' => $edSubmittedAmt,
                    'approved_amount' => $edApprovedAmt,
                ],
                'operational' => [
                    'total' => $opTotal,
                    'approved' => $opApproved,
                    'full' => $opFull,
                    'partial' => $opPartial,
                    'submitted_amount' => $opSubmittedAmt,
                    'approved_amount' => $opApprovedAmt,
                ],
                'cn' => [
                    'total' => $cnTotal,
                    'approved' => $cnApproved,
                    'full' => $cnFull,
                    'partial' => $cnPartial,
                    'submitted_invoice' => $cnSubmittedInv,
                    'approved_invoice' => $cnApprovedInv,
                    'submitted_amount' => $cnSubmittedAmt,
                    'approved_amount' => $cnApprovedAmt,
                ],
                'pabrikan' => [
                    'total' => $pabTotal,
                    'approved' => $pabApproved,
                    'full' => $pabFull,
                    'partial' => $pabPartial,
                    'submitted_dp' => $pabSubmittedDp,
                    'approved_dp' => $pabApprovedDp,
                    'submitted_pelunasan' => $pabSubmittedPel,
                    'approved_pelunasan' => $pabApprovedPel,
                    'submitted_amount' => $pabSubmittedAmt,
                    'approved_amount' => $pabApprovedAmt,
                ],
            ],
            'submitted_grand_total' => $submittedGrand,
            'approved_grand_total' => $approvedGrand,
            'current_balance' => $balance,
            'submitted_remaining_balance' => round($balance - $submittedGrand, 2),
            'approved_remaining_balance' => round($balance - $approvedGrand, 2),
            'derived_status' => $derivedStatus,
        ];
    }

    public function getMetricsAttribute(): array
    {
        return $this->computeMetrics();
    }

    public static function generateReferenceNumber(?string $date = null): string
    {
        $parsed = $date ? Carbon::parse($date) : now();
        $prefix = 'DIR/' . $parsed->format('Y') . '/' . $parsed->format('m') . '/';

        return DB::transaction(function () use ($prefix) {
            $last = self::withTrashed()
                ->where('reference_number', 'like', $prefix . '%')
                ->lockForUpdate()
                ->orderBy('reference_number', 'desc')
                ->first();

            $sequence = 1;
            if ($last) {
                $tail = (int) substr((string) $last->reference_number, -4);
                $sequence = $tail + 1;
            }

            return $prefix . str_pad((string) $sequence, 4, '0', STR_PAD_LEFT);
        });
    }
}
