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
        $this->taskService->createMontirTaskForSession($session);

        $date = Carbon::parse($session->session_date)->toDateString();
        $this->superAdminNotifier->notify(
            'جلسة جديدة',
            "تم إنشاء جلسة جديدة بتاريخ {$date}.",
            'info',
            ['session_id' => $session->id]
        );
    }
}
