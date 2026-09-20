<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Task;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

use App\Services\SuperAdminNotificationService;
use App\Services\TaskManagementService;

class TaskController extends Controller
{
    public function __construct(
        private TaskManagementService $taskService,
        private SuperAdminNotificationService $superAdminNotifier,
    ) {}

    public function index(Request $request): JsonResponse
    {
        // Auto-upgrade priority for old pending/in_progress tasks
        Task::whereIn('status', ['pending', 'in_progress'])
            ->where('priority', '!=', 'urgent')
            ->where('created_at', '<', now()->subDays(2))
            ->update(['priority' => 'urgent']);

        $query = Task::with(['assignedTo', 'taskable', 'taskable.category']);

        $user = $request->user();

        // Montirs only see their tasks or unassigned tasks
        if ($user->role === 'montir') {
            $query->where(function ($q) use ($user) {
                $q->where('assigned_to', $user->id)
                  ->orWhereNull('assigned_to');
            });
        }

        if ($request->has('status')) {
            $query->where('status', $request->status);
        }

        if ($request->has('priority')) {
            $query->where('priority', $request->priority);
        }

        $tasks = $query->orderByRaw("CASE priority 
                WHEN 'very_urgent' THEN 1
                WHEN 'urgent' THEN 2 
                WHEN 'high' THEN 3 
                WHEN 'medium' THEN 4 
                WHEN 'low' THEN 5 
                END")
            ->orderBy('created_at', 'desc')
            ->paginate(15);

        return response()->json($tasks);
    }

    public function stats(Request $request): JsonResponse
    {
        // Auto-upgrade priority for old pending/in_progress tasks
        Task::whereIn('status', ['pending', 'in_progress'])
            ->where('priority', '!=', 'urgent')
            ->where('created_at', '<', now()->subDays(2))
            ->update(['priority' => 'urgent']);

        $user = $request->user();
        $query = Task::query();

        // Montirs only see stats for their tasks or unassigned tasks
        if ($user->role === 'montir') {
            $query->where(function ($q) use ($user) {
                $q->where('assigned_to', $user->id)
                  ->orWhereNull('assigned_to');
            });
        }

        $totalTasks = (clone $query)->count();
        
        $statusCounts = [
            'pending' => (clone $query)->where('status', 'pending')->count(),
            'in_progress' => (clone $query)->where('status', 'in_progress')->count(),
            'completed' => (clone $query)->where('status', 'completed')->count(),
        ];

        $priorityCounts = [
            'very_urgent' => (clone $query)->where('priority', 'very_urgent')->count(),
            'urgent' => (clone $query)->where('priority', 'urgent')->count(),
            'high' => (clone $query)->where('priority', 'high')->count(),
            'medium' => (clone $query)->where('priority', 'medium')->count(),
            'low' => (clone $query)->where('priority', 'low')->count(),
        ];

        return response()->json([
            'total' => $totalTasks,
            'by_status' => $statusCounts,
            'by_priority' => $priorityCounts,
        ]);
    }

    public function show(Task $task): JsonResponse
    {
        $task->load(['assignedTo', 'taskable']);
        return response()->json($task);
    }

    public function update(Request $request, Task $task): JsonResponse
    {
        $request->validate([
            'title'       => 'sometimes|string|max:255',
            'description' => 'sometimes|nullable|string',
            'status'      => 'sometimes|in:pending,in_progress,completed,cancelled',
            'assigned_to' => 'sometimes|nullable|exists:users,id',
            'priority'    => 'sometimes|in:low,medium,high,urgent,very_urgent',
            'project_link'=> 'sometimes|nullable|url',
            'is_approved' => 'sometimes|boolean',
        ]);

        $user    = $request->user();
        
        // Prevent editing completed or cancelled tasks
        if (in_array($task->status, ['completed', 'cancelled'])) {
            // Only allow changing 'is_approved' for completed tasks
            if ($request->hasAny(['title', 'description', 'status', 'assigned_to', 'priority', 'project_link'])) {
                return response()->json([
                    'message' => 'لا يمكن تعديل المهام المكتملة أو الملغاة.'
                ], 422);
            }
        }

        $updates = $request->only(['status', 'assigned_to', 'priority', 'project_link']);

        if (in_array($user->role, ['super_admin', 'receptionist']) && $request->has('is_approved')) {
            $updates['is_approved'] = $request->is_approved;
        }

        if ($user->role === 'super_admin') {
            if ($request->has('title')) {
                $updates['title'] = $request->title;
            }
            if ($request->has('description')) {
                $updates['description'] = $request->description;
            }
        }

        // ─── Rule: each montir can only have ONE active task at a time ───────
        if (
            $user->role === 'montir'
            && $request->status === 'in_progress'
            && $task->status !== 'in_progress'
        ) {
            $activeTask = Task::where('assigned_to', $user->id)
                ->where('status', 'in_progress')
                ->where('id', '!=', $task->id)
                ->first();

            if ($activeTask) {
                return response()->json([
                    'message' => 'لا يمكنك قبول مهمة جديدة قبل إكمال مهمتك الحالية أولاً.',
                ], 422);
            }
        }
        // ──────────────────────────────────────────────────────────────────────

        if ($request->has('status')) {
            if ($request->status === 'in_progress' && $task->status !== 'in_progress') {
                $updates['started_at'] = now();
                // auto-assign to the acting montir if not yet assigned
                if ($user->role === 'montir' && !$task->assigned_to) {
                    $updates['assigned_to'] = $user->id;
                }
            } elseif ($request->status === 'completed' && $task->status !== 'completed') {
                if (!$request->project_link && !$task->project_link) {
                    return response()->json([
                        'message' => 'لا يمكنك إكمال المهمة بدون إضافة رابط إنجاز المشروع.',
                    ], 422);
                }

                $updates['completed_at'] = now();

                // Calculate duration if started_at exists
                if ($task->started_at) {
                    $diffInMinutes = now()->diffInMinutes($task->started_at);
                    $updates['duration_hours'] = round($diffInMinutes / 60, 2);
                } else {
                    $updates['started_at']    = $task->created_at;
                    $diffInMinutes            = now()->diffInMinutes($task->created_at);
                    $updates['duration_hours'] = round($diffInMinutes / 60, 2);
                }
            }
        }

        $task->update($updates);

        if ($task->wasChanged('priority') && $task->priority === 'very_urgent' && $task->assigned_to && $task->status !== 'completed' && $task->status !== 'cancelled') {
            $this->taskService->notifyUser(
                $task->assigned_to,
                '⚠️ مهمة عاجلة جداً!',
                "تم إسناد مهمة عاجلة جداً إليك: {$task->title}",
                'urgent',
                ['task_id' => $task->id]
            );
        }

        if ($task->wasChanged('priority')
            && in_array($task->priority, ['urgent', 'very_urgent'], true)
            && !in_array($task->status, ['completed', 'cancelled'], true)
        ) {
            $isVery = $task->priority === 'very_urgent';
            $this->superAdminNotifier->notify(
                $isVery ? 'مهمة عاجلة جداً' : 'مهمة عاجلة',
                $task->title,
                $isVery ? 'urgent' : 'warning',
                ['task_id' => $task->id]
            );
        }

        if ($task->wasChanged('status') && $task->status === 'completed' && !$task->is_approved) {
            $this->superAdminNotifier->notify(
                'مهمة بانتظار الموافقة',
                "اكتمل تنفيذ المهمة وتحتاج اعتمادك: {$task->title}",
                'warning',
                ['task_id' => $task->id]
            );
        }

        return response()->json([
            'message' => 'تم تحديث المهمة بنجاح.',
            'task'    => $task->fresh()->load(['assignedTo']),
        ]);
    }

    public function destroy(Request $request, Task $task): JsonResponse
    {
        if ($request->user()->role !== 'super_admin') {
            return response()->json(['message' => 'غير مصرح لك بحذف المهام.'], 403);
        }

        $task->delete();

        return response()->json([
            'message' => 'تم حذف المهمة بنجاح.',
        ]);
    }
}
