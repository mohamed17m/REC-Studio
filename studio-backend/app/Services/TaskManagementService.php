<?php

namespace App\Services;

use App\Models\Booking;
use App\Models\Notification;
use App\Models\Session;
use App\Models\Task;
use App\Models\User;
use Carbon\Carbon;

class TaskManagementService
{
    public const ROLE_LABELS = [
        'shooting' => 'تصوير',
        'editing' => 'مونتاج',
        'uploading' => 'رفع',
        'all' => 'تصوير ومونتاج ورفع',
    ];

    public static function taskAssignmentValidationRules(): array
    {
        return [
            'task_assignments' => 'nullable|array',
            'task_assignments.mode' => 'nullable|in:unassigned,single,split',
            'task_assignments.single_user_id' => 'nullable|integer|exists:users,id',
            'task_assignments.single_user_ids' => 'nullable|array',
            'task_assignments.single_user_ids.*' => 'integer|exists:users,id',
            'task_assignments.single_deadlines' => 'nullable|array',
            'task_assignments.shooting_user_id' => 'nullable',
            'task_assignments.editing_user_id' => 'nullable',
            'task_assignments.uploading_user_id' => 'nullable',
            'task_assignments.shooting_user_ids' => 'nullable|array',
            'task_assignments.editing_user_ids' => 'nullable|array',
            'task_assignments.uploading_user_ids' => 'nullable|array',
            'task_assignments.shooting_deadlines' => 'nullable|array',
            'task_assignments.editing_deadlines' => 'nullable|array',
            'task_assignments.uploading_deadlines' => 'nullable|array',
        ];
    }

    private static function filterActiveIds(array $rawIds): array
    {
        $ids = array_values(array_unique(array_map('intval', array_filter($rawIds, 'is_numeric'))));
        if (empty($ids)) {
            return [];
        }

        return User::whereIn('id', $ids)->where('is_active', true)->pluck('id')->map(fn ($v) => (int) $v)->all();
    }

    private static function sanitizeDeadlines(array $rawDeadlines, array $validIds): array
    {
        $clean = [];
        foreach ($validIds as $uid) {
            $raw = $rawDeadlines[(string) $uid] ?? $rawDeadlines[$uid] ?? null;
            if (!empty($raw)) {
                try {
                    $clean[(string) $uid] = Carbon::parse($raw)->format('Y-m-d H:i:s');
                } catch (\Throwable) {
                    // ignore invalid date
                }
            }
        }
        return $clean;
    }

    public static function hasAssignedUsers(?array $assignments): bool
    {
        if (!$assignments || empty($assignments['mode'])) {
            return false;
        }
        if ($assignments['mode'] === 'single') {
            return !empty($assignments['single_user_ids']);
        }
        if ($assignments['mode'] === 'split') {
            foreach (['shooting', 'editing', 'uploading'] as $stage) {
                if (!empty($assignments["{$stage}_user_ids"])) {
                    return true;
                }
            }
        }
        return false;
    }

    public static function normalizeAssignments(?array $assignments): ?array
    {
        if (!$assignments || empty($assignments['mode'])) {
            return null;
        }

        $mode = $assignments['mode'];
        $clean = ['mode' => $mode];

        if ($mode === 'single') {
            $rawIds = $assignments['single_user_ids'] ?? [];
            if (empty($rawIds) && !empty($assignments['single_user_id'])) {
                $rawIds = [$assignments['single_user_id']];
            }
            $validIds = self::filterActiveIds(is_array($rawIds) ? $rawIds : []);
            if (empty($validIds)) {
                return ['mode' => 'unassigned'];
            }
            $clean['single_user_ids'] = $validIds;
            $clean['single_user_id'] = $validIds[0];
            $clean['single_deadlines'] = self::sanitizeDeadlines(
                is_array($assignments['single_deadlines'] ?? null) ? $assignments['single_deadlines'] : [],
                $validIds
            );

            return $clean;
        }

        if ($mode === 'split') {
            foreach (['shooting', 'editing', 'uploading'] as $stage) {
                $singleField = "{$stage}_user_id";
                $multiField = "{$stage}_user_ids";
                $deadlineField = "{$stage}_deadlines";

                $rawMulti = $assignments[$multiField] ?? null;
                if (is_array($rawMulti) && !empty($rawMulti)) {
                    $validIds = self::filterActiveIds($rawMulti);
                    $clean[$multiField] = $validIds;
                    $clean[$singleField] = !empty($validIds) ? $validIds[0] : 'none';
                    $clean[$deadlineField] = self::sanitizeDeadlines(
                        is_array($assignments[$deadlineField] ?? null) ? $assignments[$deadlineField] : [],
                        $validIds
                    );
                    continue;
                }

                $val = $assignments[$singleField] ?? 'none';
                if (is_numeric($val)) {
                    $validIds = self::filterActiveIds([$val]);
                    $clean[$multiField] = $validIds;
                    $clean[$singleField] = !empty($validIds) ? $validIds[0] : 'none';
                    $clean[$deadlineField] = self::sanitizeDeadlines(
                        is_array($assignments[$deadlineField] ?? null) ? $assignments[$deadlineField] : [],
                        $validIds
                    );
                } else {
                    $clean[$singleField] = 'none';
                    $clean[$multiField] = [];
                    $clean[$deadlineField] = [];
                }
            }

            return $clean;
        }

        return ['mode' => 'unassigned'];
    }

    /**
     * Create a task for a booking or session.
     */
    public function createTaskFor(
        $model,
        string $title,
        ?int $assignedTo = null,
        string $priority = 'medium',
        ?string $taskRole = null,
        array $assigneeIds = [],
        array $deadlinesByUser = [],
    ): Task {
        $ids = array_values(array_unique(array_map('intval', array_filter(
            !empty($assigneeIds) ? $assigneeIds : ($assignedTo ? [$assignedTo] : []),
            'is_numeric'
        ))));
        $primaryAssignee = $ids[0] ?? $assignedTo;

        $earliestDueDate = null;
        foreach ($ids as $uid) {
            $d = $deadlinesByUser[(string) $uid] ?? $deadlinesByUser[$uid] ?? null;
            if ($d && ($earliestDueDate === null || $d < $earliestDueDate)) {
                $earliestDueDate = $d;
            }
        }

        $task = Task::create([
            'title' => $title,
            'description' => 'تم إنشاء مهمة تلقائياً',
            'assigned_to' => $primaryAssignee,
            'taskable_type' => get_class($model),
            'taskable_id' => $model->id,
            'status' => 'pending',
            'priority' => $priority,
            'task_role' => $taskRole,
            'due_date' => $earliestDueDate,
        ]);

        if (!empty($ids)) {
            $syncData = [];
            foreach ($ids as $uid) {
                $syncData[$uid] = [
                    'status' => 'pending',
                    'due_date' => $deadlinesByUser[(string) $uid] ?? $deadlinesByUser[$uid] ?? null,
                ];
            }
            $task->assignees()->sync($syncData);
        }

        if ($priority === 'very_urgent') {
            foreach ($ids as $uid) {
                $this->notifyUser(
                    $uid,
                    '⚠️ مهمة عاجلة جداً!',
                    "تم إسناد مهمة عاجلة جداً إليك: {$title}",
                    'urgent',
                    ['task_id' => $task->id]
                );
            }
        }

        return $task;
    }

    public function buildSessionBaseTitle(Session $session): string
    {
        $session->loadMissing(['client', 'category', 'booking']);

        $clientName = $session->client ? $session->client->name : 'بدون عميل';
        $categoryName = $session->category?->name
            ?? $session->booking?->shooting_description
            ?? 'بدون تصنيف';
        $date = Carbon::parse($session->session_date)->toDateString();
        $duration = (float) $session->duration_hours;

        return "{$clientName} - {$categoryName} (يوم: {$date} | التصوير: {$duration} ساعة)";
    }

    public function buildBookingBaseTitle(Booking $booking): string
    {
        $booking->loadMissing(['client', 'category']);

        $clientName = $booking->client ? $booking->client->name : 'بدون عميل';
        $categoryName = $booking->category?->name
            ?? $booking->shooting_description
            ?? 'حجز';
        $date = Carbon::parse($booking->booking_date)->toDateString();
        $duration = (float) $booking->duration_hours;

        return "{$clientName} - {$categoryName} (حجز يوم: {$date} | المدة: {$duration} ساعة)";
    }

    /**
     * Create tasks for a Session based on optional assignment config.
     * Supports: unassigned (default single open task), single (one user for all), split (shooting/editing/uploading).
     *
     * @return Task[]
     */
    public function createTasksForSession(Session $session, ?array $assignments = null): array
    {
        $existing = $session->tasks()->get();
        if ($existing->isNotEmpty()) {
            return $existing->all();
        }

        $baseTitle = $this->buildSessionBaseTitle($session);
        $date = Carbon::parse($session->session_date)->toDateString();

        return $this->createTasksFromAssignments(
            $session,
            $baseTitle,
            "تم إنشاء مهمة جلسة بتاريخ {$date}",
            $assignments,
            fallbackToOpenTask: true,
        );
    }

    /**
     * Create tasks for a Booking when staff assignments were specified at booking creation.
     *
     * @return Task[]
     */
    public function createTasksForBooking(Booking $booking, ?array $assignments = null): array
    {
        $mode = $assignments['mode'] ?? 'unassigned';
        if (!in_array($mode, ['single', 'split'], true)) {
            return [];
        }

        $baseTitle = $this->buildBookingBaseTitle($booking);
        $date = Carbon::parse($booking->booking_date)->toDateString();

        return $this->createTasksFromAssignments(
            $booking,
            $baseTitle,
            "تم جدولة مهمة لحجز بتاريخ {$date}",
            $assignments,
            fallbackToOpenTask: false,
        );
    }

    /**
     * Legacy single-task helper kept for backwards compatibility.
     */
    public function createMontirTaskForSession(Session $session): ?Task
    {
        $tasks = $this->createTasksForSession($session, $session->taskAssignments);

        return $tasks[0] ?? null;
    }

    /**
     * @return Task[]
     */
    private function createTasksFromAssignments(
        $model,
        string $baseTitle,
        string $notifContext,
        ?array $assignments,
        bool $fallbackToOpenTask,
    ): array {
        $mode = $assignments['mode'] ?? 'unassigned';
        $created = [];

        if ($mode === 'single') {
            $userIds = $assignments['single_user_ids'] ?? (!empty($assignments['single_user_id']) ? [(int) $assignments['single_user_id']] : []);
            $deadlines = $assignments['single_deadlines'] ?? [];
            if (!empty($userIds)) {
                $title = "[تصوير ومونتاج ورفع] {$baseTitle}";
                $task = $this->createTaskFor($model, $title, $userIds[0], 'medium', 'all', $userIds, $deadlines);
                foreach ($userIds as $uid) {
                    $this->notifyUser(
                        (int) $uid,
                        'مهمة جديدة مسندة إليك',
                        "{$notifContext}: {$title}",
                        'info',
                        ['task_id' => $task->id]
                    );
                }
                $created[] = $task;

                return $created;
            }
        }

        if ($mode === 'split') {
            $stages = [
                'shooting' => 'shooting',
                'editing' => 'editing',
                'uploading' => 'uploading',
            ];

            foreach ($stages as $roleKey => $prefix) {
                $multiIds = $assignments["{$prefix}_user_ids"] ?? [];
                $val = $assignments["{$prefix}_user_id"] ?? 'none';
                $deadlines = $assignments["{$prefix}_deadlines"] ?? [];

                $ids = !empty($multiIds)
                    ? $multiIds
                    : (is_numeric($val) ? [(int) $val] : []);

                if (empty($ids)) {
                    continue;
                }

                $label = self::ROLE_LABELS[$roleKey];
                $title = "[{$label}] {$baseTitle}";
                $task = $this->createTaskFor($model, $title, $ids[0], 'medium', $roleKey, $ids, $deadlines);
                foreach ($ids as $uid) {
                    $this->notifyUser(
                        (int) $uid,
                        "مهمة {$label} جديدة",
                        "{$notifContext}: {$title}",
                        'info',
                        ['task_id' => $task->id]
                    );
                }
                $created[] = $task;
            }

            if (!empty($created) || !$fallbackToOpenTask) {
                return $created;
            }
        }

        return [];
    }

    /**
     * Notify all montirs about a new task.
     */
    public function notifyMontirs(string $title, string $message, array $data = []): void
    {
        $montirs = User::montir()->active()->get();

        foreach ($montirs as $montir) {
            Notification::create([
                'user_id' => $montir->id,
                'title' => $title,
                'message' => $message,
                'type' => 'info',
                'data' => $data,
            ]);
        }
    }

    /**
     * Notify a specific user.
     */
    public function notifyUser(int $userId, string $title, string $message, string $type = 'info', array $data = []): void
    {
        Notification::create([
            'user_id' => $userId,
            'title' => $title,
            'message' => $message,
            'type' => $type,
            'data' => $data,
        ]);
    }
}
