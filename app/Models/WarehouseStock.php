<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

use App\Traits\LogsActivity;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

class WarehouseStock extends Model
{
    use LogsActivity;

    public static function ensureColumnsExist(): void
    {
        static $checked = false;
        if ($checked) {
            return;
        }
        $checked = true;

        try {
            if (!Schema::hasTable('warehouse_stocks')) {
                return;
            }
            $missing = [
                'price' => !Schema::hasColumn('warehouse_stocks', 'price'),
                'incoming_date' => !Schema::hasColumn('warehouse_stocks', 'incoming_date'),
                'po_date' => !Schema::hasColumn('warehouse_stocks', 'po_date'),
                'provider_id' => !Schema::hasColumn('warehouse_stocks', 'provider_id'),
                'location' => !Schema::hasColumn('warehouse_stocks', 'location'),
                'link' => !Schema::hasColumn('warehouse_stocks', 'link'),
                'minimum_stock' => !Schema::hasColumn('warehouse_stocks', 'minimum_stock'),
            ];

            if (in_array(true, $missing, true)) {
                Schema::table('warehouse_stocks', function (Blueprint $table) use ($missing) {
                    if ($missing['price']) {
                        $table->decimal('price', 15, 2)->nullable()->after('quantity');
                    }
                    if ($missing['minimum_stock']) {
                        $table->integer('minimum_stock')->default(0);
                    }
                    if ($missing['location']) {
                        $table->string('location')->nullable();
                    }
                    if ($missing['link']) {
                        $table->string('link')->nullable();
                    }
                    if ($missing['incoming_date']) {
                        $table->date('incoming_date')->nullable();
                    }
                    if ($missing['po_date']) {
                        $table->date('po_date')->nullable();
                    }
                    if ($missing['provider_id']) {
                        $table->unsignedBigInteger('provider_id')->nullable()->index();
                    }
                });
            }
        } catch (\Throwable $e) {
            // Best-effort schema guard for shared hosting
        }
    }

    protected $fillable = [
        'name',
        'code',
        'category',
        'quantity',
        'unit',
        'minimum_stock',
        'location',
        'notes',
        'link',
        'incoming_date',
        'po_date',
        'provider_id',
        'price'
    ];

    protected $casts = [
        'quantity' => 'integer',
        'minimum_stock' => 'integer',
        'incoming_date' => 'date:Y-m-d',
        'po_date' => 'date:Y-m-d',
        'price' => 'decimal:2'
    ];

    public function provider()
    {
        return $this->belongsTo(Provider::class);
    }

    public function stockIns()
    {
        return $this->hasMany(WarehouseStockIn::class);
    }
}
