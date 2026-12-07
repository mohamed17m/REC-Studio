<?php

namespace App\Observers;

use App\Models\Session;
use App\Services\SuperAdminNotificationService;
use App\Services\TaskManagementService;
use Carbon\Carbon;

class SessionObserver
{
    public function __construct(
        private TaskManagementService $taskService,
        private SuperAdminNotificationService $superAdminNotifier,
    ) {}

    public function created(Session $session): void
    {
        if (!$session->skipMontirTask) {
            $this->taskService->createTasksForSession($session, $session->taskAssignments);
        }

        $date = Carbon::parse($session->session_date)->toDateString();
        $this->superAdminNotifier->notify(
            'جلسة جديدة',
            "تم إنشاء جلسة جديدة بتاريخ {$date}.",
            'info',
            ['session_id' => $session->id]
        );
    }
}
