<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

class MarketingManagementNote extends Model
{
    protected $guarded = [];

    protected $casts = [
        'is_done' => 'boolean',
    ];

    protected static bool $tableChecked = false;

    public static function ensureTableExists(): void
    {
        if (self::$tableChecked) {
            return;
        }
        self::$tableChecked = true;

        try {
            if (!Schema::hasTable('marketing_management_notes')) {
                Schema::create('marketing_management_notes', function (Blueprint $table) {
                    $table->id();
                    $table->string('period_month', 7)->index();
                    $table->unsignedBigInteger('user_id')->index();
                    $table->text('note');
                    $table->boolean('is_done')->default(false)->index();
                    $table->timestamps();
                });
            }
        } catch (\Throwable $e) {
            \Illuminate\Support\Facades\Log::warning('MarketingManagementNote::ensureTableExists skipped: ' . $e->getMessage());
        }
    }

    public function user()
    {
        return $this->belongsTo(User::class);
    }
}
