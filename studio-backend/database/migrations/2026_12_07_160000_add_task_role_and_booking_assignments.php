<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('tasks') && !Schema::hasColumn('tasks', 'task_role')) {
            Schema::table('tasks', function (Blueprint $table) {
                $table->string('task_role', 32)->nullable()->after('priority');
            });
        }

        if (Schema::hasTable('bookings') && !Schema::hasColumn('bookings', 'task_assignments')) {
            Schema::table('bookings', function (Blueprint $table) {
                $table->json('task_assignments')->nullable()->after('reels_count');
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('tasks') && Schema::hasColumn('tasks', 'task_role')) {
            Schema::table('tasks', function (Blueprint $table) {
                $table->dropColumn('task_role');
            });
        }

        if (Schema::hasTable('bookings') && Schema::hasColumn('bookings', 'task_assignments')) {
            Schema::table('bookings', function (Blueprint $table) {
                $table->dropColumn('task_assignments');
            });
        }
    }
};
