<?php

namespace App\Models;

use App\Traits\LogsActivity;
use Illuminate\Database\Eloquent\Model;

class WarehouseStockIn extends Model
{
    use LogsActivity;

    protected $fillable = [
        'warehouse_stock_id',
        'incoming_date',
        'item_name',
        'provider_id',
        'provider_name',
        'quantity',
        'unit',
        'notes',
        'created_by',
    ];

    protected $casts = [
        'incoming_date' => 'date:Y-m-d',
        'quantity' => 'integer',
    ];

    public function warehouseStock()
    {
        return $this->belongsTo(WarehouseStock::class);
    }

    public function provider()
    {
        return $this->belongsTo(Provider::class);
    }

    public function creator()
    {
        return $this->belongsTo(User::class, 'created_by');
    }
}
