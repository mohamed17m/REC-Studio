<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('studio_sessions', function (Blueprint $table) {
            $table->foreignId('client_package_id')->nullable()->constrained('client_packages')->nullOnDelete();
            $table->decimal('package_deducted_hours', 8, 2)->default(0);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('studio_sessions', function (Blueprint $table) {
            $table->dropForeign(['client_package_id']);
            $table->dropColumn(['client_package_id', 'package_deducted_hours']);
        });
    }
};
