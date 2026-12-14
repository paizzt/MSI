<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('direksi_draft_items') && !Schema::hasColumn('direksi_draft_items', 'payload')) {
            if ((int) DB::table('direksi_draft_items')->count() === 0) {
                Schema::dropIfExists('direksi_draft_items');
            }
        }

        if (Schema::hasTable('direksi_draft_items')) {
            return;
        }

        Schema::create('direksi_draft_items', function (Blueprint $table) {
            $table->id();
            $table->string('source', 30);
            $table->string('section', 30);
            $table->string('company_name')->default('PT MSI');
            $table->date('draft_date')->nullable();
            $table->longText('payload');
            $table->decimal('amount', 20, 2)->default(0);
            $table->string('status', 20)->default('draft');
            $table->unsignedBigInteger('direksi_request_id')->nullable();
            $table->unsignedBigInteger('created_by')->nullable();
            $table->unsignedBigInteger('updated_by')->nullable();
            $table->timestamp('submitted_at')->nullable();
            $table->timestamps();

            $table->index(['source', 'status']);
            $table->index(['section', 'status']);
            $table->index('direksi_request_id');
            $table->index('created_by');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('direksi_draft_items');
    }
};
