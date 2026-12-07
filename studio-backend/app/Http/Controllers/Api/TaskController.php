<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Task;
use App\Models\TaskTransfer;
use App\Models\User;
use App\Services\SuperAdminNotificationService;
use App\Services\TaskManagementService;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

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

        $query = Task::with([
            'assignedTo:id,name,role',
            'assignees:id,name,role',
            'transfers.fromUser:id,name,role',
            'transfers.toUser:id,name,role',
            'transfers.reviewedBy:id,name,role',
            'taskable',
            'taskable.category',
            'taskable.tasks.assignedTo:id,name,role',
            'taskable.tasks.assignees:id,name,role',
        ]);

        $user = $request->user();

        // Montirs only see tasks assigned to them (no unassigned pool)
        if ($user->role === 'montir') {
            $query->where(function ($q) use ($user) {
                $q->where('assigned_to', $user->id)
                  ->orWhereHas('assignees', fn ($aq) => $aq->where('users.id', $user->id));
            });
        }

        if ($request->filled('status')) {
            $query->where('status', $request->status);
        }

        if ($request->filled('priority')) {
            $query->where('priority', $request->priority);
        }

        if ($request->filled('task_role')) {
            $query->where('task_role', $request->task_role);
        }

        if ($request->filled('assigned_to')) {
            if ($request->assigned_to === 'me') {
                $query->where(function ($q) use ($user) {
                    $q->where('assigned_to', $user->id)
                      ->orWhereHas('assignees', fn ($aq) => $aq->where('users.id', $user->id));
                });
            } elseif ($request->assigned_to === 'unassigned') {
                $query->whereNull('assigned_to')->whereDoesntHave('assignees');
            } else {
                $targetId = $request->assigned_to;
                $query->where(function ($q) use ($targetId) {
                    $q->where('assigned_to', $targetId)
                      ->orWhereHas('assignees', fn ($aq) => $aq->where('users.id', $targetId));
                });
            }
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

        if ($user->role === 'montir') {
            $query->where(function ($q) use ($user) {
                $q->where('assigned_to', $user->id)
                  ->orWhereHas('assignees', fn ($aq) => $aq->where('users.id', $user->id));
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

        $pendingTransfers = in_array($user->role, ['super_admin', 'receptionist'], true)
            ? TaskTransfer::where('status', 'pending')->count()
            : 0;

        return response()->json([
            'total' => $totalTasks,
            'by_status' => $statusCounts,
            'by_priority' => $priorityCounts,
            'pending_transfers' => $pendingTransfers,
        ]);
    }

    public function show(Task $task): JsonResponse
    {
        $task->load([
            'assignedTo:id,name,role',
            'assignees:id,name,role',
            'transfers.fromUser:id,name,role',
            'transfers.toUser:id,name,role',
            'transfers.reviewedBy:id,name,role',
            'taskable',
        ]);

        return response()->json($task);
    }

    public function update(Request $request, Task $task): JsonResponse
    {
        $request->validate([
            'title' => 'sometimes|string|max:255',
            'description' => 'sometimes|nullable|string',
            'status' => 'sometimes|in:pending,in_progress,completed,cancelled',
            'assigned_to' => 'sometimes|nullable|exists:users,id',
            'assigned_user_ids' => 'sometimes|array',
            'assigned_user_ids.*' => 'integer|exists:users,id',
            'assignee_deadlines' => 'sometimes|array',
            'due_date' => 'sometimes|nullable|date',
            'priority' => 'sometimes|in:low,medium,high,urgent,very_urgent',
            'project_link' => 'sometimes|nullable|url',
            'is_approved' => 'sometimes|boolean',
        ]);

        $user = $request->user();
        $isManager = in_array($user->role, ['super_admin', 'receptionist'], true);

        // Prevent editing completed or cancelled tasks (except approving completed tasks)
        if (in_array($task->status, ['completed', 'cancelled'], true)) {
            if ($request->hasAny(['title', 'description', 'status', 'assigned_to', 'assigned_user_ids', 'assignee_deadlines', 'priority', 'project_link', 'due_date'])) {
                return response()->json([
                    'message' => 'لا يمكن تعديل المهام المكتملة أو الملغاة.',
                ], 422);
            }
        }

        $updates = $request->only(['priority', 'project_link']);

        if ($isManager && $request->has('is_approved')) {
            $updates['is_approved'] = $request->is_approved;
        }

        if ($isManager && $request->has('due_date')) {
            $updates['due_date'] = $request->due_date ? Carbon::parse($request->due_date)->format('Y-m-d H:i:s') : null;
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
        ) {
            $hasOtherActive = DB::table('task_user')
                ->where('user_id', $user->id)
                ->where('status', 'in_progress')
                ->where('task_id', '!=', $task->id)
                ->exists();

            if ($hasOtherActive) {
                return response()->json([
                    'message' => 'لا يمكنك قبول مهمة جديدة قبل إكمال مهمتك الحالية أولاً.',
                ], 422);
            }

            // ─── Rule: sequential stage order (shooting -> editing -> uploading) ──
            $stageOrder = [
                'shooting' => 1,
                'editing' => 2,
                'uploading' => 3,
            ];
            $stageLabels = [
                'shooting' => 'التصوير',
                'editing' => 'المونتاج',
                'uploading' => 'الرفع',
            ];

            $currentRank = $stageOrder[$task->task_role] ?? null;
            if ($currentRank !== null && $currentRank > 1 && $task->taskable_type && $task->taskable_id) {
                $precedingRoles = array_keys(array_filter(
                    $stageOrder,
                    fn (int $rank) => $rank < $currentRank
                ));

                $blockingTask = Task::with(['assignees:id,name', 'assignedTo:id,name'])
                    ->where('taskable_type', $task->taskable_type)
                    ->where('taskable_id', $task->taskable_id)
                    ->where('id', '!=', $task->id)
                    ->whereIn('task_role', $precedingRoles)
                    ->whereNotIn('status', ['completed', 'cancelled'])
                    ->orderByRaw("CASE task_role WHEN 'shooting' THEN 1 WHEN 'editing' THEN 2 WHEN 'uploading' THEN 3 ELSE 4 END")
                    ->first();

                if ($blockingTask) {
                    $blockingRoleLabel = $stageLabels[$blockingTask->task_role] ?? $blockingTask->task_role;
                    $currentRoleLabel = $stageLabels[$task->task_role] ?? $task->task_role;
                    $peopleNames = $blockingTask->assignees->pluck('name')->filter()->values();
                    if ($peopleNames->isEmpty() && $blockingTask->assignedTo) {
                        $peopleNames = collect([$blockingTask->assignedTo->name]);
                    }
                    $who = $peopleNames->isNotEmpty() ? ' (' . $peopleNames->implode('، ') . ')' : '';

                    return response()->json([
                        'message' => "لا يمكنك البدء في مرحلة {$currentRoleLabel} قبل تسليم مرحلة {$blockingRoleLabel}{$who} أولاً.",
                    ], 422);
                }
            }
        }

        // ─── 1. Reassignment & per-user deadlines (Manager only) ──────────────
        if ($isManager && ($request->has('assigned_user_ids') || $request->has('assigned_to') || $request->has('assignee_deadlines'))) {
            $existingRows = $task->assignees()->get()->keyBy('id');
            $previousIds = $existingRows->keys()->map(fn ($v) => (int) $v)->all();

            if ($request->has('assigned_user_ids')) {
                $targetIds = array_values(array_unique(array_map('intval', $request->input('assigned_user_ids', []))));
            } elseif ($request->has('assigned_to')) {
                $targetIds = $request->assigned_to ? [(int) $request->assigned_to] : [];
            } else {
                $targetIds = $previousIds;
            }

            if (empty($targetIds)) {
                return response()->json(['message' => 'يجب إسناد المهمة لموظف واحد على الأقل.'], 422);
            }

            $deadlines = $request->input('assignee_deadlines', []);
            $syncData = [];
            $earliestDue = null;

            foreach ($targetIds as $uid) {
                $prev = $existingRows->get($uid);
                $rawDeadline = $deadlines[(string) $uid] ?? $deadlines[$uid] ?? null;
                $parsedDue = null;
                if ($rawDeadline !== null && $rawDeadline !== '') {
                    try {
                        $parsedDue = Carbon::parse($rawDeadline)->format('Y-m-d H:i:s');
                    } catch (\Throwable) {
                        $parsedDue = $prev?->pivot?->due_date;
                    }
                } elseif (!array_key_exists((string) $uid, $deadlines) && !array_key_exists($uid, $deadlines)) {
                    $parsedDue = $prev?->pivot?->due_date;
                }

                if ($parsedDue && ($earliestDue === null || $parsedDue < $earliestDue)) {
                    $earliestDue = $parsedDue;
                }

                $syncData[$uid] = [
                    'status' => $prev?->pivot?->status ?? 'pending',
                    'due_date' => $parsedDue,
                    'started_at' => $prev?->pivot?->started_at,
                    'completed_at' => $prev?->pivot?->completed_at,
                    'duration_minutes' => $prev?->pivot?->duration_minutes,
                    'project_link' => $prev?->pivot?->project_link,
                ];
            }

            $task->assignees()->sync($syncData);
            $updates['assigned_to'] = $targetIds[0];
            if ($earliestDue !== null || $request->has('assignee_deadlines')) {
                $updates['due_date'] = $earliestDue;
            }

            foreach ($targetIds as $uid) {
                if (!in_array($uid, $previousIds, true) && $uid !== $user->id) {
                    $this->taskService->notifyUser(
                        $uid,
                        'مهمة مسندة إليك',
                        "تم إسناد مهمة إليك: {$task->title}",
                        'info',
                        ['task_id' => $task->id]
                    );
                }
            }
        }

        // ─── 2. Per-employee start / complete transitions ─────────────────────
        if ($request->has('status')) {
            $now = now();
            $pivotRow = $task->assignees()->where('users.id', $user->id)->first();

            if ($request->status === 'in_progress') {
                if ($pivotRow) {
                    if ($pivotRow->pivot->status !== 'completed') {
                        $task->assignees()->updateExistingPivot($user->id, [
                            'status' => 'in_progress',
                            'started_at' => $pivotRow->pivot->started_at ?? $now,
                        ]);
                    }
                } elseif ($task->assignees()->count() === 0 && (int) $task->assigned_to === (int) $user->id) {
                    $task->assignees()->attach($user->id, [
                        'status' => 'in_progress',
                        'started_at' => $now,
                        'due_date' => $task->due_date,
                    ]);
                }

                if ($task->status === 'pending') {
                    $updates['status'] = 'in_progress';
                    $updates['started_at'] = $task->started_at ?? $now;
                }
            } elseif ($request->status === 'completed') {
                if ($task->task_role !== 'shooting' && !$request->project_link && !$task->project_link && !$pivotRow?->pivot?->project_link) {
                    return response()->json([
                        'message' => 'لا يمكنك إكمال المهمة بدون إضافة رابط إنجاز المشروع.',
                    ], 422);
                }

                if ($pivotRow) {
                    $startRef = $pivotRow->pivot->started_at
                        ? Carbon::parse($pivotRow->pivot->started_at)
                        : ($task->started_at ? Carbon::parse($task->started_at) : Carbon::parse($task->created_at));
                    $mins = max(1, (int) $startRef->diffInMinutes($now));

                    $task->assignees()->updateExistingPivot($user->id, [
                        'status' => 'completed',
                        'started_at' => $pivotRow->pivot->started_at ?? $startRef,
                        'completed_at' => $now,
                        'duration_minutes' => $mins,
                        'project_link' => $request->project_link ?? $pivotRow->pivot->project_link,
                    ]);
                } elseif (!$isManager || (int) $task->assigned_to === (int) $user->id) {
                    $startRef = $task->started_at ? Carbon::parse($task->started_at) : Carbon::parse($task->created_at);
                    $mins = max(1, (int) $startRef->diffInMinutes($now));
                    $task->assignees()->syncWithoutDetaching([
                        $user->id => [
                            'status' => 'completed',
                            'started_at' => $startRef,
                            'completed_at' => $now,
                            'duration_minutes' => $mins,
                            'due_date' => $task->due_date,
                            'project_link' => $request->project_link ?? $task->project_link,
                        ],
                    ]);
                }

                $assigneesAfter = $task->assignees()->get();
                $allCompleted = $assigneesAfter->isNotEmpty()
                    && $assigneesAfter->every(fn ($a) => $a->pivot->status === 'completed');

                if ($allCompleted || ($isManager && $assigneesAfter->isEmpty())) {
                    $updates['status'] = 'completed';
                    $updates['completed_at'] = $now;
                    $maxMinutes = $assigneesAfter->max(fn ($a) => (int) ($a->pivot->duration_minutes ?? 0));
                    if ($maxMinutes > 0) {
                        $updates['duration_hours'] = round($maxMinutes / 60, 2);
                    } else {
                        $startRef = $task->started_at ? Carbon::parse($task->started_at) : Carbon::parse($task->created_at);
                        $updates['started_at'] = $task->started_at ?? $startRef;
                        $updates['duration_hours'] = round(max(1, $now->diffInMinutes($startRef)) / 60, 2);
                    }
                } else {
                    if ($task->status === 'pending') {
                        $updates['status'] = 'in_progress';
                        $updates['started_at'] = $task->started_at ?? $now;
                    }
                    $this->superAdminNotifier->notify(
                        'تسليم جزئي لمهمة',
                        "أنهى {$user->name} دوره في المهمة: {$task->title} (بانتظار باقي الفريق)",
                        'info',
                        ['task_id' => $task->id]
                    );
                }
            } elseif ($request->status === 'cancelled' && $isManager) {
                $updates['status'] = 'cancelled';
            }
        }

        $task->update($updates);

        if ($task->wasChanged('priority') && $task->priority === 'very_urgent' && $task->status !== 'completed' && $task->status !== 'cancelled') {
            $notifyIds = $task->assignees()->pluck('users.id')->all();
            if (empty($notifyIds) && $task->assigned_to) {
                $notifyIds = [$task->assigned_to];
            }
            foreach ($notifyIds as $uid) {
                $this->taskService->notifyUser(
                    (int) $uid,
                    '⚠️ مهمة عاجلة جداً!',
                    "تم إسناد مهمة عاجلة جداً إليك: {$task->title}",
                    'urgent',
                    ['task_id' => $task->id]
                );
            }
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
            'task' => $task->fresh()->load([
                'assignedTo:id,name,role',
                'assignees:id,name,role',
                'transfers.fromUser:id,name,role',
                'transfers.toUser:id,name,role',
                'transfers.reviewedBy:id,name,role',
            ]),
        ]);
    }

    public function requestTransfer(Request $request, Task $task): JsonResponse
    {
        $request->validate([
            'to_user_id' => 'required|integer|exists:users,id',
            'reason' => 'nullable|string|max:1000',
        ]);

        $user = $request->user();
        if (in_array($task->status, ['completed', 'cancelled'], true)) {
            return response()->json(['message' => 'لا يمكن نقل مهمة مكتملة أو ملغاة.'], 422);
        }

        $toUser = User::where('id', (int) $request->to_user_id)->where('is_active', true)->first();
        if (!$toUser) {
            return response()->json(['message' => 'الموظف المختار غير نشط.'], 422);
        }

        $isAssigned = $task->assignees()->where('users.id', $user->id)->exists()
            || (int) $task->assigned_to === (int) $user->id;
        if (!$isAssigned) {
            return response()->json(['message' => 'هذه المهمة غير مسندة إليك لنقلها.'], 403);
        }

        if ((int) $toUser->id === (int) $user->id) {
            return response()->json(['message' => 'لا يمكنك نقل المهمة إلى نفسك.'], 422);
        }

        $targetAlreadyAssigned = $task->assignees()->where('users.id', $toUser->id)->exists()
            || (int) $task->assigned_to === (int) $toUser->id;
        if ($targetAlreadyAssigned) {
            return response()->json(['message' => 'هذا الموظف مكلف بالفعل بهذه المهمة.'], 422);
        }

        $hasPending = TaskTransfer::where('task_id', $task->id)
            ->where('from_user_id', $user->id)
            ->where('status', 'pending')
            ->exists();
        if ($hasPending) {
            return response()->json(['message' => 'يوجد طلب نقل معلق بالفعل لهذه المهمة.'], 422);
        }

        $transfer = TaskTransfer::create([
            'task_id' => $task->id,
            'from_user_id' => $user->id,
            'to_user_id' => $toUser->id,
            'reason' => $request->reason,
            'status' => 'pending',
        ]);

        // Notify super_admins and receptionists to review
        $reviewers = User::whereIn('role', ['super_admin', 'receptionist'])->where('is_active', true)->get();
        $reasonText = $request->reason ? " — السبب: {$request->reason}" : '';
        foreach ($reviewers as $rev) {
            if ((int) $rev->id === (int) $user->id) {
                continue;
            }
            $this->taskService->notifyUser(
                $rev->id,
                '🔄 طلب نقل مهمة',
                "طلب {$user->name} نقل المهمة ({$task->title}) إلى {$toUser->name}{$reasonText}",
                'warning',
                ['task_id' => $task->id, 'transfer_id' => $transfer->id]
            );
        }

        return response()->json([
            'message' => 'تم إرسال طلب نقل المهمة بانتظار موافقة الإدارة أو الاستقبال.',
            'transfer' => $transfer->load(['fromUser:id,name,role', 'toUser:id,name,role']),
        ], 201);
    }

    public function pendingTransfers(Request $request): JsonResponse
    {
        $transfers = TaskTransfer::with([
            'task:id,title,status,task_role,due_date',
            'fromUser:id,name,role',
            'toUser:id,name,role',
            'reviewedBy:id,name,role',
        ])
            ->when($request->filled('status'), fn ($q) => $q->where('status', $request->status), fn ($q) => $q->where('status', 'pending'))
            ->orderByDesc('created_at')
            ->get();

        return response()->json(['data' => $transfers]);
    }

    public function approveTransfer(Request $request, TaskTransfer $transfer): JsonResponse
    {
        if ($transfer->status !== 'pending') {
            return response()->json(['message' => 'تمت مراجعة هذا الطلب مسبقاً.'], 422);
        }

        $reviewer = $request->user();
        $task = $transfer->task;

        if (!$task || in_array($task->status, ['completed', 'cancelled'], true)) {
            return response()->json(['message' => 'لا يمكن إتمام النقل لمهمة منتهية أو ملغاة.'], 422);
        }

        DB::transaction(function () use ($transfer, $task, $reviewer) {
            $oldPivot = $task->assignees()->where('users.id', $transfer->from_user_id)->first();
            $inheritedDueDate = $oldPivot?->pivot?->due_date ?? $task->due_date;

            $task->assignees()->detach($transfer->from_user_id);

            if (!$task->assignees()->where('users.id', $transfer->to_user_id)->exists()) {
                $task->assignees()->attach($transfer->to_user_id, [
                    'status' => 'pending',
                    'due_date' => $inheritedDueDate,
                    'started_at' => null,
                    'completed_at' => null,
                    'duration_minutes' => null,
                    'project_link' => null,
                ]);
            }

            $remaining = $task->assignees()->get();
            $primaryId = $remaining->first()?->id ?? $transfer->to_user_id;

            $anyInProgress = $remaining->contains(fn ($a) => $a->pivot->status === 'in_progress');
            $allCompleted = $remaining->isNotEmpty() && $remaining->every(fn ($a) => $a->pivot->status === 'completed');

            $newTaskStatus = $allCompleted ? 'completed' : ($anyInProgress ? 'in_progress' : 'pending');
            $task->update([
                'assigned_to' => $primaryId,
                'status' => $newTaskStatus,
                'started_at' => $newTaskStatus === 'pending' ? null : $task->started_at,
            ]);

            $transfer->update([
                'status' => 'approved',
                'reviewed_by' => $reviewer->id,
                'reviewed_at' => now(),
            ]);
        });

        $transfer->load(['fromUser:id,name,role', 'toUser:id,name,role', 'task']);

        $this->taskService->notifyUser(
            $transfer->from_user_id,
            '✅ تمت الموافقة على نقل المهمة',
            "وافق {$reviewer->name} على نقل المهمة ({$task->title}) إلى {$transfer->toUser?->name}.",
            'info',
            ['task_id' => $task->id]
        );

        $this->taskService->notifyUser(
            $transfer->to_user_id,
            '🔄 تم نقل مهمة إليك',
            "تم نقل المهمة ({$task->title}) من {$transfer->fromUser?->name} إليك بموافقة {$reviewer->name}.",
            'info',
            ['task_id' => $task->id]
        );

        return response()->json([
            'message' => 'تمت الموافقة على نقل المهمة بنجاح.',
            'transfer' => $transfer->fresh()->load(['fromUser:id,name,role', 'toUser:id,name,role', 'reviewedBy:id,name,role']),
        ]);
    }

    public function rejectTransfer(Request $request, TaskTransfer $transfer): JsonResponse
    {
        if ($transfer->status !== 'pending') {
            return response()->json(['message' => 'تمت مراجعة هذا الطلب مسبقاً.'], 422);
        }

        $reviewer = $request->user();
        $transfer->update([
            'status' => 'rejected',
            'reviewed_by' => $reviewer->id,
            'reviewed_at' => now(),
        ]);

        $this->taskService->notifyUser(
            $transfer->from_user_id,
            '✕ تم رفض طلب نقل المهمة',
            "رفض {$reviewer->name} طلب نقل المهمة ({$transfer->task?->title}).",
            'warning',
            ['task_id' => $transfer->task_id]
        );

        return response()->json([
            'message' => 'تم رفض طلب النقل.',
            'transfer' => $transfer->fresh()->load(['fromUser:id,name,role', 'toUser:id,name,role', 'reviewedBy:id,name,role']),
        ]);
    }

    public function tracking(Request $request): JsonResponse
    {
        $now = now();
        $authUser = $request->user();
        $isMontir = $authUser->role === 'montir';

        $tasksQuery = Task::with([
            'assignees:id,name,role',
            'taskable',
            'taskable.tasks.assignees:id,name,role',
            'taskable.tasks.assignedTo:id,name,role',
        ])
            ->where('status', '!=', 'cancelled')
            ->orderByDesc('created_at');

        if ($isMontir) {
            $tasksQuery->where(function ($q) use ($authUser) {
                $q->where('assigned_to', $authUser->id)
                    ->orWhereHas('assignees', fn ($aq) => $aq->where('users.id', $authUser->id));
            });
        }

        $tasks = $tasksQuery->get();

        $users = $isMontir
            ? collect([$authUser->id => $authUser])
            : User::where('is_active', true)->get(['id', 'name', 'role'])->keyBy('id');

        $empStats = [];
        foreach ($users as $u) {
            $empStats[$u->id] = [
                'id' => $u->id,
                'name' => $u->name,
                'role' => $u->role,
                'pending_count' => 0,
                'in_progress_count' => 0,
                'completed_count' => 0,
                'overdue_count' => 0,
                'late_deliveries' => 0,
                'total_duration_minutes' => 0,
                'timed_completions' => 0,
                'avg_duration_minutes' => null,
            ];
        }

        $pendingTransfersQuery = TaskTransfer::where('status', 'pending');
        if ($isMontir) {
            $pendingTransfersQuery->where(function ($q) use ($authUser) {
                $q->where('from_user_id', $authUser->id)
                    ->orWhere('to_user_id', $authUser->id);
            });
        }

        $assignments = [];
        $summary = [
            'total_assignments' => 0,
            'pending_count' => 0,
            'in_progress_count' => 0,
            'completed_count' => 0,
            'overdue_count' => 0,
            'pending_transfers_count' => $pendingTransfersQuery->count(),
        ];

        $filterUserId = $isMontir
            ? (int) $authUser->id
            : ($request->filled('user_id') ? (int) $request->user_id : null);
        $filterStatus = $request->filled('status') ? $request->status : null;
        $filterRole = $request->filled('task_role') ? $request->task_role : null;
        $overdueOnly = $request->boolean('overdue_only');

        foreach ($tasks as $task) {
            $taskable = $task->taskable;
            $clientName = null;
            if ($taskable && method_exists($taskable, 'client')) {
                $taskable->loadMissing('client:id,name');
                $clientName = $taskable->client?->name;
            }

            foreach ($task->assignees as $assignee) {
                if ($isMontir && (int) $assignee->id !== (int) $authUser->id) {
                    continue;
                }

                $pStatus = $assignee->pivot->status ?? $task->status ?? 'pending';
                $dueDate = $assignee->pivot->due_date ?? $task->due_date;
                $startedAt = $assignee->pivot->started_at;
                $completedAt = $assignee->pivot->completed_at;
                $durationMinutes = $assignee->pivot->duration_minutes;
                $projectLink = $assignee->pivot->project_link ?? $task->project_link;

                $dueCarbon = $dueDate ? Carbon::parse($dueDate) : null;
                $completedCarbon = $completedAt ? Carbon::parse($completedAt) : null;
                $isOverdue = $dueCarbon !== null && $pStatus !== 'completed' && $dueCarbon->lt($now);
                $deliveredLate = $dueCarbon !== null && $completedCarbon !== null && $completedCarbon->gt($dueCarbon);

                // Aggregate employee stats across all active tasks (unfiltered)
                if (!isset($empStats[$assignee->id])) {
                    $empStats[$assignee->id] = [
                        'id' => $assignee->id,
                        'name' => $assignee->name,
                        'role' => $assignee->role,
                        'pending_count' => 0,
                        'in_progress_count' => 0,
                        'completed_count' => 0,
                        'overdue_count' => 0,
                        'late_deliveries' => 0,
                        'total_duration_minutes' => 0,
                        'timed_completions' => 0,
                        'avg_duration_minutes' => null,
                    ];
                }

                if ($pStatus === 'pending') {
                    $empStats[$assignee->id]['pending_count']++;
                    $summary['pending_count']++;
                } elseif ($pStatus === 'in_progress') {
                    $empStats[$assignee->id]['in_progress_count']++;
                    $summary['in_progress_count']++;
                } elseif ($pStatus === 'completed') {
                    $empStats[$assignee->id]['completed_count']++;
                    $summary['completed_count']++;
                    if ($durationMinutes !== null) {
                        $empStats[$assignee->id]['total_duration_minutes'] += (int) $durationMinutes;
                        $empStats[$assignee->id]['timed_completions']++;
                    }
                    if ($deliveredLate) {
                        $empStats[$assignee->id]['late_deliveries']++;
                    }
                }

                if ($isOverdue) {
                    $empStats[$assignee->id]['overdue_count']++;
                    $summary['overdue_count']++;
                }
                $summary['total_assignments']++;

                // Apply query filters to rows returned
                if ($filterUserId && (int) $assignee->id !== $filterUserId) {
                    continue;
                }
                if ($filterStatus && $pStatus !== $filterStatus) {
                    continue;
                }
                if ($filterRole && $task->task_role !== $filterRole) {
                    continue;
                }
                if ($overdueOnly && !$isOverdue) {
                    continue;
                }

                $coworkers = $task->assignees
                    ->filter(fn ($u) => (int) $u->id !== (int) $assignee->id)
                    ->map(fn ($u) => [
                        'id' => $u->id,
                        'name' => $u->name,
                        'role' => $u->role,
                        'status' => $u->pivot->status ?? $task->status ?? 'pending',
                    ])
                    ->values();

                $stageOrder = ['shooting' => 1, 'editing' => 2, 'uploading' => 3];
                $sessionStages = collect();
                if ($taskable && $taskable->relationLoaded('tasks')) {
                    $sessionStages = $taskable->tasks
                        ->filter(fn ($st) => $st->status !== 'cancelled')
                        ->sortBy(fn ($st) => $stageOrder[$st->task_role] ?? 99)
                        ->map(function ($st) use ($task) {
                            $stAssignees = $st->assignees->isNotEmpty()
                                ? $st->assignees
                                : ($st->assignedTo ? collect([$st->assignedTo]) : collect());

                            return [
                                'id' => $st->id,
                                'task_role' => $st->task_role,
                                'status' => $st->status,
                                'is_current' => (int) $st->id === (int) $task->id,
                                'assignees' => $stAssignees->map(fn ($u) => [
                                    'id' => $u->id,
                                    'name' => $u->name,
                                    'role' => $u->role,
                                ])->values(),
                            ];
                        })
                        ->values();
                }

                $assignments[] = [
                    'id' => "{$task->id}-{$assignee->id}",
                    'task_id' => $task->id,
                    'task_title' => $task->title,
                    'task_role' => $task->task_role,
                    'priority' => $task->priority,
                    'client_name' => $clientName,
                    'user' => [
                        'id' => $assignee->id,
                        'name' => $assignee->name,
                        'role' => $assignee->role,
                    ],
                    'coworkers' => $coworkers,
                    'session_stages' => $sessionStages,
                    'status' => $pStatus,
                    'due_date' => $dueDate,
                    'is_overdue' => $isOverdue,
                    'delivered_late' => $deliveredLate,
                    'started_at' => $startedAt,
                    'completed_at' => $completedAt,
                    'duration_minutes' => $durationMinutes,
                    'project_link' => $projectLink,
                    'created_at' => $task->created_at,
                ];
            }
        }

        $employeesSummary = collect($empStats)
            ->map(function ($row) {
                if ($row['timed_completions'] > 0) {
                    $row['avg_duration_minutes'] = (int) round($row['total_duration_minutes'] / $row['timed_completions']);
                }
                unset($row['total_duration_minutes'], $row['timed_completions']);
                return $row;
            })
            ->sortByDesc(fn ($r) => $r['in_progress_count'] + $r['pending_count'] + $r['completed_count'])
            ->values();

        // Sort assignments: overdue first, then in_progress, pending, completed
        $statusOrder = ['in_progress' => 1, 'pending' => 2, 'completed' => 3];
        usort($assignments, function ($a, $b) use ($statusOrder) {
            if ($a['is_overdue'] !== $b['is_overdue']) {
                return $a['is_overdue'] ? -1 : 1;
            }
            $oa = $statusOrder[$a['status']] ?? 9;
            $ob = $statusOrder[$b['status']] ?? 9;
            if ($oa !== $ob) {
                return $oa <=> $ob;
            }
            return strcmp((string) $b['created_at'], (string) $a['created_at']);
        });

        $transfersQuery = TaskTransfer::with([
            'task:id,title,status,task_role',
            'fromUser:id,name,role',
            'toUser:id,name,role',
            'reviewedBy:id,name,role',
        ])
            ->orderByDesc('created_at')
            ->limit(100);

        if ($isMontir) {
            $transfersQuery->where(function ($q) use ($authUser) {
                $q->where('from_user_id', $authUser->id)
                    ->orWhere('to_user_id', $authUser->id);
            });
        }

        $transfers = $transfersQuery->get();

        return response()->json([
            'summary' => $summary,
            'employees_summary' => $employeesSummary,
            'assignments' => $assignments,
            'transfers' => $transfers,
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
