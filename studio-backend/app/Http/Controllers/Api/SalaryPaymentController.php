<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\SalaryPayment;
use App\Models\Session;
use App\Models\Task;
use App\Models\User;
use App\Services\SuperAdminNotificationService;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class SalaryPaymentController extends Controller
{
    public function __construct(private SuperAdminNotificationService $superAdminNotifier) {}

    public function mySalary(Request $request): JsonResponse
    {
        $user = $request->user();

        $pointGroupSize = env('POINTS_GROUP_SIZE', 10);
        $pointGroupPrice = env('POINTS_GROUP_PRICE', 5);

        $completedTasks = Task::where('assigned_to', $user->id)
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

        $currentMonth = Carbon::now()->format('Y-m');
        $currentPayment = SalaryPayment::where('user_id', $user->id)
            ->where('month_year', $currentMonth)
            ->first();

        $baseSalary = $currentPayment ? $currentPayment->base_salary : ($user->base_salary ?? 0);
        $recordedPointsEarnings = $currentPayment ? $currentPayment->points_earnings : (($bonusPoints / $pointGroupSize) * $pointGroupPrice);
        $totalExpected = $currentPayment ? $currentPayment->total_amount : ($baseSalary + $recordedPointsEarnings);

        $allPayments = SalaryPayment::where('user_id', $user->id)
            ->orderBy('month_year', 'desc')
            ->get();

        $pendingTasksCount = Task::where('assigned_to', $user->id)
            ->where('status', 'pending')
            ->count();

        $inProgressTasksCount = Task::where('assigned_to', $user->id)
            ->where('status', 'in_progress')
            ->count();

        $completedTasksCount = Task::where('assigned_to', $user->id)
            ->where('status', 'completed')
            ->count();

        $rejectedTasksCount = Task::where('assigned_to', $user->id)
            ->where('status', 'cancelled')
            ->count();

        $notApprovedCount = Task::where('assigned_to', $user->id)
            ->where('status', 'completed')
            ->where('is_approved', false)
            ->count();

        $workingHours = Task::where('assigned_to', $user->id)
            ->where('status', 'completed')
            ->sum('duration_hours');

        return response()->json([
            'base_salary' => $baseSalary,
            'bonus_points' => $bonusPoints,
            'points_earnings' => $recordedPointsEarnings,
            'total_expected' => $totalExpected,
            'salary_due_day' => $user->salary_due_day ?? 1,
            'current_month_payment' => $currentPayment,
            'payment_history' => $allPayments,
            'stats' => [
                'completed_hours' => round($workingHours, 2),
                'total_tasks' => $completedTasksCount + $pendingTasksCount + $inProgressTasksCount,
                'completed_tasks' => $completedTasksCount,
                'pending_tasks' => $pendingTasksCount,
                'in_progress_tasks' => $inProgressTasksCount,
                'not_approved_tasks' => $notApprovedCount,
                'rejected_tasks' => $rejectedTasksCount,
            ],
        ]);
    }
    public function index(Request $request): JsonResponse
    {
        $query = SalaryPayment::with('user');

        if ($request->has('month_year')) {
            $query->where('month_year', $request->month_year);
        }

        if ($request->has('user_id')) {
            $query->where('user_id', $request->user_id);
        }

        if ($request->has('is_paid')) {
            $query->where('is_paid', filter_var($request->is_paid, FILTER_VALIDATE_BOOLEAN));
        }

        $payments = $query->orderBy('month_year', 'desc')
            ->orderBy('created_at', 'desc')
            ->get();

        return response()->json($payments);
    }

    public function store(Request $request): JsonResponse
    {
        $request->validate([
            'user_id' => 'required|exists:users,id',
            'base_salary' => 'required|numeric|min:0',
            'points_earnings' => 'nullable|numeric|min:0',
            'month_year' => 'required|string',
            'due_date' => 'nullable|date',
            'amount_paid' => 'nullable|numeric|min:0',
            'notes' => 'nullable|string',
        ]);

        $pointsEarnings = $request->points_earnings ?? 0;
        $baseSalary = $request->base_salary;
        $totalAmount = $baseSalary + $pointsEarnings;
        $amountPaid = $request->amount_paid ?? 0;
        $remaining = max(0, $totalAmount - $amountPaid);

        $payment = SalaryPayment::updateOrCreate(
            ['user_id' => $request->user_id, 'month_year' => $request->month_year],
            [
                'base_salary' => $baseSalary,
                'points_earnings' => $pointsEarnings,
                'total_amount' => $totalAmount,
                'amount_paid' => $amountPaid,
                'remaining' => $remaining,
                'due_date' => $request->due_date,
                'is_paid' => $remaining <= 0,
                'paid_at' => $remaining <= 0 ? Carbon::today() : null,
                'notes' => $request->notes,
            ]
        );

        $payment->load('user');
        return response()->json($payment, 201);
    }

    public function update(Request $request, SalaryPayment $salaryPayment): JsonResponse
    {
        $request->validate([
            'base_salary' => 'sometimes|numeric|min:0',
            'points_earnings' => 'sometimes|numeric|min:0',
            'amount_paid' => 'sometimes|numeric|min:0',
            'due_date' => 'sometimes|nullable|date',
            'is_paid' => 'sometimes|boolean',
            'notes' => 'sometimes|nullable|string',
        ]);

        $data = $request->only(['base_salary', 'points_earnings', 'due_date', 'notes']);

        if ($request->has('base_salary') || $request->has('points_earnings')) {
            $data['base_salary'] = $data['base_salary'] ?? $salaryPayment->base_salary;
            $data['points_earnings'] = $data['points_earnings'] ?? $salaryPayment->points_earnings;
            $data['total_amount'] = $data['base_salary'] + $data['points_earnings'];
        }

        if ($request->has('amount_paid')) {
            $data['amount_paid'] = $request->amount_paid;
            $total = $data['total_amount'] ?? $salaryPayment->total_amount;
            $data['remaining'] = max(0, $total - $data['amount_paid']);
            $data['is_paid'] = $data['remaining'] <= 0;
            if ($data['is_paid'] && !$salaryPayment->paid_at) {
                $data['paid_at'] = Carbon::today();
            }
        }

        if ($request->has('is_paid') && $request->is_paid && !$salaryPayment->is_paid) {
            $data['is_paid'] = true;
            $data['paid_at'] = Carbon::today();
            if (!isset($data['amount_paid'])) {
                $data['amount_paid'] = $data['total_amount'] ?? $salaryPayment->total_amount;
                $data['remaining'] = 0;
            }
        }

        $salaryPayment->update($data);
        $salaryPayment->load('user');
        return response()->json($salaryPayment);
    }

    public function destroy(SalaryPayment $salaryPayment): JsonResponse
    {
        $salaryPayment->delete();
        return response()->json(['message' => 'تم الحذف بنجاح']);
    }

    public function generateMonthly(Request $request): JsonResponse
    {
        $request->validate([
            'month_year' => 'required|string',
        ]);

        $monthYear = $request->month_year;
        $pointGroupSize = env('POINTS_GROUP_SIZE', 10);
        $pointGroupPrice = env('POINTS_GROUP_PRICE', 5);

        $montirs = User::where('role', 'montir')->where('is_active', true)->get();
        $created = [];

        foreach ($montirs as $montir) {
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

            $pointsEarnings = ($bonusPoints / $pointGroupSize) * $pointGroupPrice;
            $baseSalary = $montir->base_salary ?? 0;
            $totalAmount = $baseSalary + $pointsEarnings;

            $dueDay = $montir->salary_due_day ?? 1;
            $dueDate = Carbon::createFromFormat('Y-m', $monthYear)->day($dueDay);

            $payment = SalaryPayment::updateOrCreate(
                ['user_id' => $montir->id, 'month_year' => $monthYear],
                [
                    'base_salary' => $baseSalary,
                    'points_earnings' => $pointsEarnings,
                    'total_amount' => $totalAmount,
                    'due_date' => $dueDate->format('Y-m-d'),
                ]
            );

            $payment->load('user');
            $created[] = $payment;
        }

        $this->superAdminNotifier->notifySalaryScheduleGenerated($monthYear, count($created));

        return response()->json(['message' => 'تم إنشاء أجور الشهر بنجاح', 'payments' => $created]);
    }



    public function stats(Request $request): JsonResponse
    {
        $monthYear = $request->get('month_year', Carbon::now()->format('Y-m'));

        $totalEmployees = User::where('role', 'montir')->where('is_active', true)->count();

        $monthPayments = SalaryPayment::where('month_year', $monthYear)->get();
        $paidEmployees = $monthPayments->where('is_paid', true)->count();

        $totalBaseSalaries = $monthPayments->sum('base_salary');
        $totalPointsEarnings = $monthPayments->sum('points_earnings');
        $totalAmount = $monthPayments->sum('total_amount');
        $totalPaid = $monthPayments->sum('amount_paid');
        $totalRemaining = $monthPayments->sum('remaining');

        $previousMonth = Carbon::createFromFormat('Y-m', $monthYear)->subMonth()->format('Y-m');
        $prevPayments = SalaryPayment::where('month_year', $previousMonth)->get();
        $prevTotalAmount = $prevPayments->sum('total_amount');

        $deductions = 0;
        foreach ($monthPayments as $p) {
            if ($p->notes && str_contains($p->notes, 'خصم')) {
                if (preg_match('/خصم.*?(\d+(?:\.\d+)?)/', $p->notes, $m)) {
                    $deductions += floatval($m[1]);
                }
            }
        }

        $exceptionalIncreases = 0;
        $permanentIncreases = 0;
        foreach ($monthPayments as $p) {
            if ($p->notes) {
                if (str_contains($p->notes, 'زيادة استثنائية')) {
                    if (preg_match_all('/\[زيادة استثنائية\]\s*(\d+(?:\.\d+)?)\s*ج\.م/', $p->notes, $matches)) {
                        foreach ($matches[1] as $val) {
                            $exceptionalIncreases += floatval($val);
                        }
                    }
                }
                if (str_contains($p->notes, 'زيادة راتب')) {
                    if (preg_match_all('/\[زيادة راتب\]\s*(\d+(?:\.\d+)?)\s*ج\.م/', $p->notes, $matches)) {
                        foreach ($matches[1] as $val) {
                            $permanentIncreases += floatval($val);
                        }
                    }
                }
            }
        }

        $employees = User::where('role', 'montir')->where('is_active', true)->get()->map(function ($emp) use ($monthYear) {
            $payment = SalaryPayment::where('user_id', $emp->id)->where('month_year', $monthYear)->first();
            return [
                'id' => $emp->id,
                'name' => $emp->name,
                'base_salary' => $emp->base_salary ?? 0,
                'has_payment' => $payment ? true : false,
                'is_paid' => $payment ? $payment->is_paid : false,
                'total_amount' => $payment ? floatval($payment->total_amount) : 0,
                'amount_paid' => $payment ? floatval($payment->amount_paid) : 0,
            ];
        });

        return response()->json([
            'month_year' => $monthYear,
            'total_employees' => $totalEmployees,
            'paid_employees' => $paidEmployees,
            'total_base_salaries' => round($totalBaseSalaries, 2),
            'total_points_earnings' => round($totalPointsEarnings, 2),
            'total_amount' => round($totalAmount, 2),
            'total_paid' => round($totalPaid, 2),
            'total_remaining' => round($totalRemaining, 2),
            'deductions' => round($deductions, 2),
            'exceptional_increases' => round($exceptionalIncreases, 2),
            'permanent_increases' => round($permanentIncreases, 2),
            'prev_month_total' => round($prevTotalAmount, 2),
            'employees' => $employees,
        ]);
    }
}