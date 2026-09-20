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
            $table->decimal('discount', 10, 2)->default(0);
        });
        Schema::table('bookings', function (Blueprint $table) {
            $table->decimal('discount', 10, 2)->default(0);
        });
        Schema::table('client_packages', function (Blueprint $table) {
            $table->decimal('discount', 10, 2)->default(0);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('studio_sessions', function (Blueprint $table) {
            $table->dropColumn('discount');
        });
        Schema::table('bookings', function (Blueprint $table) {
            $table->dropColumn('discount');
        });
        Schema::table('client_packages', function (Blueprint $table) {
            $table->dropColumn('discount');
        });
    }
};
