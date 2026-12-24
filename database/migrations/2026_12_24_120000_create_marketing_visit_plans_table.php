<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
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
    }

    public function down(): void
    {
        Schema::dropIfExists('marketing_management_notes');
        Schema::dropIfExists('marketing_visit_plans');
    }
};
