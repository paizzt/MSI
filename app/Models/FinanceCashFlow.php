<?php

namespace App\Models;

use App\Traits\LogsActivity;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class FinanceCashFlow extends Model
{
    use LogsActivity;

    public const TYPE_INCOME = 'income';
    public const TYPE_EXPENSE = 'expense';

    public const METHOD_TRANSFER = 'Transfer';
    public const METHOD_CASH = 'Tunai';

    public const INCOME_CATEGORIES = [
        'Pelunasan Piutang',
        'Penjualan Tunai',
        'Setoran Modal',
        'Pengembalian Dana',
        'Pendapatan Lainnya',
    ];

    public const EXPENSE_CATEGORIES = [
        'Pembayaran Hutang',
        'Operasional Kantor',
        'Pembelian Barang',
        'Gaji & Tunjangan',
        'Transport & Logistik',
        'Pajak & Legal',
        'Pemeliharaan Aset',
        'Pengeluaran Lainnya',
    ];

    protected $table = 'finance_cash_flows';

    protected $guarded = ['id'];

    protected $casts = [
        'transaction_date' => 'date:Y-m-d',
        'amount' => 'decimal:2',
    ];

    public function company(): BelongsTo
    {
        return $this->belongsTo(Company::class);
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public static function defaultCategoriesFor(string $type): array
    {
        return $type === self::TYPE_INCOME
            ? self::INCOME_CATEGORIES
            : self::EXPENSE_CATEGORIES;
    }
}
