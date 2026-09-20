<?php

namespace App\Observers;

use App\Models\Booking;
use App\Models\Task;
use App\Services\SuperAdminNotificationService;

class TaskObserver
{
    public function __construct(private SuperAdminNotificationService $superAdminNotifier) {}

    public function created(Task $task): void
    {
        $suffix = match ($task->priority) {
            'very_urgent' => ' (عاجلة جداً)',
            'urgent' => ' (عاجلة)',
            default => '',
        };

        $type = $task->priority === 'very_urgent' ? 'urgent' : 'info';

        $pendingAdminHint = '';
        if ($task->status === 'pending' && $task->taskable_type === Booking::class) {
            $pendingAdminHint = ' — مهمة معلقة مرتبطة بحجز.';
        } elseif ($task->status === 'pending' && $task->assigned_to === null) {
            $pendingAdminHint = ' — بانتظار الإسناد من الإدارة.';
        }

        $title = 'مهمة جديدة' . $suffix;
        if ($task->status === 'pending' && $task->taskable_type === Booking::class) {
            $title = 'مهمة جديدة — معلقة من الإدارة' . $suffix;
        }

        $notifType = $task->priority === 'very_urgent'
            ? 'urgent'
            : (($task->taskable_type === Booking::class && $task->status === 'pending') ? 'warning' : $type);

        $this->superAdminNotifier->notify(
            $title,
            $task->title . $pendingAdminHint,
            $notifType,
            ['task_id' => $task->id]
        );
    }
}
