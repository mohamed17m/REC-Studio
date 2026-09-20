<?php

namespace App\Console\Commands;

use App\Models\SalaryPayment;
use App\Models\Session;
use App\Models\Task;
use App\Models\User;
use App\Services\SuperAdminNotificationService;
use Carbon\Carbon;
use Illuminate\Console\Command;

class GenerateMonthlySalaries extends Command
{
    protected $signature = 'salaries:generate {month_year? : الشهر بصيغة Y-m، الافتراضي الشهر الحالي}';
    protected $description = 'توليد سجلات الرواتب الشهرية لجميع الموظفين النشطين';

    public function handle(SuperAdminNotificationService $superAdminNotifier): int
    {
        $monthYear = $this->argument('month_year') ?? Carbon::now()->format('Y-m');

        $this->info("🚀 جارٍ توليد رواتب شهر: {$monthYear}");

        $pointGroupSize = env('POINTS_GROUP_SIZE', 10);
        $pointGroupPrice = env('POINTS_GROUP_PRICE', 5);

        $montirs = User::where('role', 'montir')->where('is_active', true)->get();

        if ($montirs->isEmpty()) {
            $this->warn('لا يوجد موظفون نشطون.');
            return 0;
        }

        $created = 0;
        $skipped = 0;

        foreach ($montirs as $montir) {
            // إذا السجل موجود مسبقاً، تجاوز (لا نمسح ما تم تعديله يدوياً)
            $existing = SalaryPayment::where('user_id', $montir->id)
                ->where('month_year', $monthYear)
                ->first();

            if ($existing) {
                $this->line("  ⏭️  {$montir->name} — سجل موجود مسبقاً، تم التجاوز");
                $skipped++;
                continue;
            }

            // حساب نقاط الشهر من المهام المكتملة
            $completedTasks = Task::where('assigned_to', $montir->id)
                ->where('status', 'completed')
                ->where('is_approved', true)
                ->where('taskable_type', Session::class)
                ->with('taskable.category')
                ->get();

            $bonusPoints = 0;
            foreach ($completedTasks as $task) {
                if ($task->taskable && $task->taskable->category) {
                    $pts = $task->taskable->category->montir_points_per_hour ?? 0;
                    $sessionDuration = $task->taskable->duration_hours ?? 0;
                    $bonusPoints += ($sessionDuration * $pts);
                }
            }

            $pointsEarnings = ($bonusPoints > 0 && $pointGroupSize > 0)
                ? ($bonusPoints / $pointGroupSize) * $pointGroupPrice
                : 0;

            $baseSalary  = $montir->base_salary ?? 0;
            $totalAmount = $baseSalary + $pointsEarnings;

            // يوم القبض الثابت من ملف الموظف
            $dueDay  = $montir->salary_due_day ?? 1;
            $dueDate = Carbon::createFromFormat('Y-m', $monthYear)->day($dueDay);

            SalaryPayment::create([
                'user_id'        => $montir->id,
                'month_year'     => $monthYear,
                'base_salary'    => $baseSalary,
                'points_earnings'=> $pointsEarnings,
                'total_amount'   => $totalAmount,
                'amount_paid'    => 0,
                'remaining'      => $totalAmount,
                'due_date'       => $dueDate->format('Y-m-d'),
                'is_paid'        => false,
            ]);

            $this->info("  ✅ {$montir->name} — {$totalAmount} ج.م | موعد القبض: يوم {$dueDay}");
            $created++;
        }

        $this->newLine();
        $this->info("🎉 تم إنشاء {$created} سجل جديد، وتجاوز {$skipped} سجل موجود.");

        $superAdminNotifier->notifySalaryScheduleGenerated($monthYear, $created);

        return 0;
    }
}
