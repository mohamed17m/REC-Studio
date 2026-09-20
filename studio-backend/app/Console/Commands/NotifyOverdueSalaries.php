<?php

namespace App\Console\Commands;

use App\Services\SuperAdminNotificationService;
use Illuminate\Console\Command;

class NotifyOverdueSalaries extends Command
{
    protected $signature = 'salaries:notify-overdue';

    protected $description = 'إشعار مدير النظام عند وجود أجور متأخرة عن موعد الاستحقاق';

    public function handle(SuperAdminNotificationService $superAdminNotifier): int
    {
        $superAdminNotifier->notifyOverdueSalariesIfAny();

        return self::SUCCESS;
    }
}
