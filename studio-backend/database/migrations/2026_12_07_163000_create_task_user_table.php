<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasTable('task_user')) {
            Schema::create('task_user', function (Blueprint $table) {
                $table->id();
                $table->foreignId('task_id')->constrained('tasks')->cascadeOnDelete();
                $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
                $table->unique(['task_id', 'user_id']);
            });

            // Backfill existing assigned_to values into task_user
            if (Schema::hasTable('tasks')) {
                $existing = DB::table('tasks')->whereNotNull('assigned_to')->get(['id', 'assigned_to']);
                foreach ($existing as $row) {
                    DB::table('task_user')->insertOrIgnore([
                        'task_id' => $row->id,
                        'user_id' => $row->assigned_to,
                    ]);
                }
            }
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('task_user');
    }
};
