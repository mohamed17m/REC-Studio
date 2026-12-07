<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('task_user')) {
            Schema::table('task_user', function (Blueprint $table) {
                if (!Schema::hasColumn('task_user', 'status')) {
                    $table->string('status', 32)->default('pending')->after('user_id');
                }
                if (!Schema::hasColumn('task_user', 'due_date')) {
                    $table->dateTime('due_date')->nullable()->after('status');
                }
                if (!Schema::hasColumn('task_user', 'started_at')) {
                    $table->dateTime('started_at')->nullable()->after('due_date');
                }
                if (!Schema::hasColumn('task_user', 'completed_at')) {
                    $table->dateTime('completed_at')->nullable()->after('started_at');
                }
                if (!Schema::hasColumn('task_user', 'duration_minutes')) {
                    $table->integer('duration_minutes')->nullable()->after('completed_at');
                }
                if (!Schema::hasColumn('task_user', 'project_link')) {
                    $table->string('project_link')->nullable()->after('duration_minutes');
                }
                if (!Schema::hasColumn('task_user', 'created_at')) {
                    $table->timestamps();
                }
            });

            // Sync existing pivot rows with parent task state
            $rows = DB::table('task_user')
                ->join('tasks', 'tasks.id', '=', 'task_user.task_id')
                ->select(
                    'task_user.id as pivot_id',
                    'tasks.status',
                    'tasks.due_date',
                    'tasks.started_at',
                    'tasks.completed_at',
                    'tasks.duration_hours',
                    'tasks.project_link'
                )
                ->get();

            foreach ($rows as $row) {
                $mins = $row->duration_hours !== null ? (int) round(((float) $row->duration_hours) * 60) : null;
                DB::table('task_user')->where('id', $row->pivot_id)->update([
                    'status' => in_array($row->status, ['pending', 'in_progress', 'completed', 'cancelled'], true)
                        ? $row->status
                        : 'pending',
                    'due_date' => $row->due_date,
                    'started_at' => $row->started_at,
                    'completed_at' => $row->completed_at,
                    'duration_minutes' => $mins,
                    'project_link' => $row->project_link,
                ]);
            }
        }

        if (!Schema::hasTable('task_transfers')) {
            Schema::create('task_transfers', function (Blueprint $table) {
                $table->id();
                $table->foreignId('task_id')->constrained('tasks')->cascadeOnDelete();
                $table->foreignId('from_user_id')->constrained('users')->cascadeOnDelete();
                $table->foreignId('to_user_id')->constrained('users')->cascadeOnDelete();
                $table->text('reason')->nullable();
                $table->string('status', 32)->default('pending');
                $table->foreignId('reviewed_by')->nullable()->constrained('users')->nullOnDelete();
                $table->timestamp('reviewed_at')->nullable();
                $table->timestamps();
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('task_transfers');

        if (Schema::hasTable('task_user')) {
            Schema::table('task_user', function (Blueprint $table) {
                foreach (['status', 'due_date', 'started_at', 'completed_at', 'duration_minutes', 'project_link', 'created_at', 'updated_at'] as $col) {
                    if (Schema::hasColumn('task_user', $col)) {
                        $table->dropColumn($col);
                    }
                }
            });
        }
    }
};
