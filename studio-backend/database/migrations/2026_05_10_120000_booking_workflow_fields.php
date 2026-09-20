<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('bookings', function (Blueprint $table) {
            $table->dropForeign(['category_id']);
        });

        Schema::table('bookings', function (Blueprint $table) {
            $table->foreignId('category_id')->nullable()->change();
            $table->foreign('category_id')->references('id')->on('categories')->nullOnDelete();
        });

        Schema::table('bookings', function (Blueprint $table) {
            $table->text('shooting_description')->nullable()->after('notes');
            $table->dateTime('actual_start_time')->nullable()->after('end_time');
            $table->dateTime('actual_end_time')->nullable()->after('actual_start_time');
            $table->timestamp('confirmed_at')->nullable()->after('status');
        });
    }

    public function down(): void
    {
        Schema::table('bookings', function (Blueprint $table) {
            $table->dropForeign(['category_id']);
            $table->dropColumn([
                'shooting_description',
                'actual_start_time',
                'actual_end_time',
                'confirmed_at',
            ]);
        });

        Schema::table('bookings', function (Blueprint $table) {
            $table->foreignId('category_id')->nullable(false)->change();
            $table->foreign('category_id')->references('id')->on('categories');
        });
    }
};
