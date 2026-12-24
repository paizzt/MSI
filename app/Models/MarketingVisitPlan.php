<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

class MarketingVisitPlan extends Model
{
    protected $guarded = [];

    protected $casts = [
        'is_completed' => 'boolean',
        'completed_at' => 'datetime',
    ];

    protected static bool $tableChecked = false;

    public static function ensureTableExists(): void
    {
        if (self::$tableChecked) {
            return;
        }
        self::$tableChecked = true;

        try {
            if (!Schema::hasTable('marketing_visit_plans')) {
                Schema::create('marketing_visit_plans', function (Blueprint $table) {
                    $table->id();
                    $table->unsignedBigInteger('user_id')->index();
                    $table->unsignedBigInteger('outlet_id')->nullable()->index();
                    $table->string('outlet_name', 255);
                    $table->string('city', 120)->nullable();
                    $table->date('plan_date')->index();
                    $table->string('plan_time', 10)->nullable();
                    $table->string('purpose', 255)->nullable();
                    $table->boolean('is_completed')->default(false)->index();
                    $table->timestamp('completed_at')->nullable();
                    $table->timestamps();
                });
            }
        } catch (\Throwable $e) {
            \Illuminate\Support\Facades\Log::warning('MarketingVisitPlan::ensureTableExists skipped: ' . $e->getMessage());
        }
    }

    public function user()
    {
        return $this->belongsTo(User::class);
    }

    public function outlet()
    {
        return $this->belongsTo(Outlet::class);
    }
}
