<?php

namespace App\Services;

use App\Models\Session;
use App\Models\Task;
use App\Models\User;
use App\Models\Notification;
use Carbon\Carbon;

class TaskManagementService
{
    /**
     * Create a task for a booking or session.
     */
    public function createTaskFor($model, string $title, ?int $assignedTo = null, string $priority = 'medium'): Task
    {
        $task = Task::create([
            'title' => $title,
            'description' => "تم إنشاء مهمة تلقائياً",
            'assigned_to' => $assignedTo,
            'taskable_type' => get_class($model),
            'taskable_id' => $model->id,
            'status' => 'pending',
            'priority' => $priority,
        ]);

        if ($priority === 'very_urgent' && $assignedTo) {
            $this->notifyUser(
                $assignedTo,
                '⚠️ مهمة عاجلة جداً!',
                "تم إسناد مهمة عاجلة جداً إليك: {$title}",
                'urgent',
                ['task_id' => $task->id]
            );
        }

        return $task;
    }

    /**
     * مهمة مونتير لجلسة (نفس منطق SessionObserver) — آمن للاستدعاء المتكرر.
     */
    public function createMontirTaskForSession(Session $session): ?Task
    {
        if ($session->task()->exists()) {
            return $session->task;
        }

        $session->load(['client', 'category', 'booking']);

        $clientName = $session->client ? $session->client->name : 'بدون عميل';
        $categoryName = $session->category?->name
            ?? $session->booking?->shooting_description
            ?? 'بدون تصنيف';
        $date = Carbon::parse($session->session_date)->toDateString();
        $duration = (float) $session->duration_hours;
        $taskTitle = "{$clientName} - {$categoryName} (يوم: {$date} | التصوير: {$duration} ساعة)";

        $task = $this->createTaskFor($session, $taskTitle, null, 'medium');

        $this->notifyMontirs(
            'جلسة جديدة',
            "تم إنشاء جلسة جديدة بتاريخ {$date}",
            ['session_id' => $session->id]
        );

        return $task;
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
