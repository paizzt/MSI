<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('direksi_comparisons')) {
            return;
        }

        Schema::create('direksi_comparisons', function (Blueprint $table) {
            $table->id();
            $table->string('category', 20)->default('hutang');
            $table->string('nama_penyedia', 255);
            $table->date('tanggal')->nullable();
            $table->string('no_inv', 120)->nullable();
            $table->decimal('nilai', 20, 2)->default(0);
            $table->unsignedBigInteger('created_by')->nullable();
            $table->timestamps();

            $table->index(['category', 'nama_penyedia']);
            $table->index('tanggal');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('direksi_comparisons');
    }
};
