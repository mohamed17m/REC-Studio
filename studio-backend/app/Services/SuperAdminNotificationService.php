<?php

namespace App\Services;

use App\Models\Notification;
use App\Models\SalaryPayment;
use App\Models\User;

class SuperAdminNotificationService
{
    /**
     * Send the same notification to every active super admin.
     */
    public function notify(string $title, string $message, string $type = 'info', array $data = []): void
    {
        $admins = User::query()
            ->where('role', 'super_admin')
            ->where('is_active', true)
            ->get();

        foreach ($admins as $admin) {
            Notification::create([
                'user_id' => $admin->id,
                'title' => $title,
                'message' => $message,
                'type' => $type,
                'data' => $data,
            ]);
        }
    }

    /**
     * Notify super admins about unpaid salary rows past due_date (summary).
     */
    public function notifyOverdueSalariesIfAny(): void
    {
        $base = SalaryPayment::query()
            ->where('is_paid', false)
            ->whereNotNull('due_date')
            ->whereDate('due_date', '<', now()->toDateString());

        $count = (clone $base)->count();
        if ($count === 0) {
            return;
        }

        $totalRemaining = (float) (clone $base)->sum('remaining');

        $this->notify(
            'مرتبات متأخرة',
            "يوجد {$count} سجل أجر غير مسدد تجاوز موعد الاستحقاق. إجمالي المتبقي: " . round($totalRemaining, 2) . ' ج.م',
            'warning',
            ['overdue_count' => $count]
        );
    }

    /**
     * After generating monthly salary rows (manual or cron).
     */
    public function notifySalaryScheduleGenerated(string $monthYear, int $recordsCount): void
    {
        if ($recordsCount <= 0) {
            return;
        }

        $this->notify(
            'مواعيد مرتبات الشهر',
            "تم تجهيز {$recordsCount} سجل أجر لشهر {$monthYear}. راجع صفحة الأجور للتفاصيل ومواعيد الاستحقاق.",
            'info',
            ['month_year' => $monthYear, 'records' => $recordsCount]
        );
    }
}
