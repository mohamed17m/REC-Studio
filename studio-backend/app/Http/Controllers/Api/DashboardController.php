<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Booking;
use App\Models\Session;
use App\Models\Client;
use App\Models\Task;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class DashboardController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $user = $request->user();
        $today = Carbon::today();

        $data = [];

        if ($user->role === 'super_admin') {
            // 1. Total Lifetime Bookings
            $data['total_lifetime_bookings'] = Booking::count();
            // 2. Total Sessions
            $data['total_sessions'] = Session::count();
            
            // 3. Yearly Revenue
            $yearStart = Carbon::now()->startOfYear();
            $data['yearly_revenue'] = Session::where('status', 'completed')
                ->where('session_date', '>=', $yearStart)
                ->sum('total_price'); // or amount_paid, but keeping it consistent
                
            $data['monthly_revenue'] = Session::where('status', 'completed')
                ->where('session_date', '>=', Carbon::now()->startOfMonth())
                ->sum('total_price');

            // 4. Clients with Debts count
            $data['debt_clients_count'] = Client::where('balance', '>', 0)->count();
            
            // 5. Total Debt amount
            $data['total_debt_amount'] = Client::where('balance', '>', 0)->sum('balance');

            // 7. Total Employees Count (excluding super_admin)
            $data['total_employees'] = User::whereIn('role', ['montir', 'receptionist'])->count();

            // Calculate global points for all employees (editing / combined tasks only, to avoid triple-counting split stages)
            $completedTasks = Task::where('status', 'completed')
                ->where('is_approved', true)
                ->where('taskable_type', Session::class)
                ->whereNotNull('assigned_to')
                ->where(fn ($q) => $q->whereNull('task_role')->orWhereIn('task_role', ['editing', 'all']))
                ->with('taskable.category')
                ->get();

            $globalPoints = 0;
            foreach ($completedTasks as $task) {
                if ($task->taskable && $task->taskable->category) {
                    $pts = $task->taskable->category->montir_points_per_hour ?? 0;
                    $sessionDuration = $task->taskable->duration_hours ?? 0;
                    $globalPoints += ($sessionDuration * $pts);
                }
            }
            
            // 8. Total points collected by employees
            $data['total_employee_points'] = (int) $globalPoints;

            // 9. Total cost of points 
            // Configuration: How much is each group of points worth?
            // E.g., Group = 100 points, Price = 50 EGP
            $pointGroupSize = env('POINTS_GROUP_SIZE', 10);
            $pointGroupPrice = env('POINTS_GROUP_PRICE', 5); // Example: Every 10 points = 5 EGP
            
            $data['total_points_cost'] = ($data['total_employee_points'] / $pointGroupSize) * $pointGroupPrice;

            // Total Expenses
            $data['total_expenses'] = \App\Models\Expense::sum('amount');

            // 6. Total Profits
            // Profits calculate from ALL TIME revenue minus ALL TIME points cost and ALL TIME expenses.
            $allTimeRevenue = Session::where('status', 'completed')->sum('total_price');
            $data['total_profits'] = max(0, $allTimeRevenue - $data['total_points_cost'] - $data['total_expenses']);

            // Total shooting hours (all time)
            $data['total_working_hours'] = Task::where('status', 'completed')
                ->where('taskable_type', Session::class)
                ->sum('duration_hours');

            // 10. Total Completed Tasks
            $data['total_completed_tasks'] = Task::where('status', 'completed')->count();

            // 11. Top Employee (Montir) by completed tasks
            $topEmployeeId = Task::where('status', 'completed')
                ->whereNotNull('assigned_to')
                ->selectRaw('assigned_to, count(*) as total_tasks')
                ->groupBy('assigned_to')
                ->orderByDesc('total_tasks')
                ->first();

            $data['top_employee'] = null;
            if ($topEmployeeId) {
                $topUser = User::find($topEmployeeId->assigned_to);
                if ($topUser) {
                    $data['top_employee'] = [
                        'name' => $topUser->name,
                        'tasks_count' => $topEmployeeId->total_tasks
                    ];
                }
            }

            // 12. Employee Tasks Stats (for charts)
            $employees = User::whereIn('role', ['montir', 'receptionist'])
                ->where('is_active', true)
                ->get();

            $employeeStats = $employees->map(function ($emp) {
                $completedTasks = Task::where('assigned_to', $emp->id)
                    ->where('status', 'completed')
                    ->where('is_approved', true)
                    ->where('taskable_type', Session::class)
                    ->where(fn ($q) => $q->whereNull('task_role')->orWhereIn('task_role', ['editing', 'all']))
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

                $workingHours = Task::where('assigned_to', $emp->id)
                    ->where('status', 'completed')
                    ->sum('duration_hours');

                return [
                    'id' => $emp->id,
                    'name' => $emp->name,
                    'role' => $emp->role,
                    'completed_tasks' => Task::where('assigned_to', $emp->id)->where('status', 'completed')->count(),
                    'pending_tasks' => Task::where('assigned_to', $emp->id)->where('status', 'pending')->count(),
                    'in_progress_tasks' => Task::where('assigned_to', $emp->id)->where('status', 'in_progress')->count(),
                    'total_tasks' => Task::where('assigned_to', $emp->id)->count(),
                    'bonus_points' => (int) $bonusPoints,
                    'working_hours' => (float) $workingHours,
                ];
            })->sortByDesc('completed_tasks')->values();

            $data['employee_tasks_stats'] = $employeeStats;
        }


        if ($user->role === 'super_admin' || $user->role === 'receptionist') {
            // Basic stats visible to both admin and receptionist
            $data['today_bookings'] = Booking::where('booking_date', $today)->count();
            $data['today_sessions'] = Session::where('session_date', $today)->count();
            $data['total_clients'] = Client::count();
            $data['pending_tasks'] = Task::where('status', 'pending')->count();

            // Recent bookings
            $data['recent_bookings'] = Booking::with(['client', 'category'])
                ->orderBy('created_at', 'desc')
                ->limit(5)
                ->get();

            // Today's schedule
            $data['today_schedule'] = Booking::with(['client', 'category'])
                ->where('booking_date', $today)
                ->orderBy('start_time')
                ->get();
        }

        if ($user->role === 'montir') {
            $data['my_tasks'] = Task::where('assigned_to', $user->id)
                ->whereIn('status', ['pending', 'in_progress'])
                ->orderByRaw("CASE priority 
                    WHEN 'urgent' THEN 1 
                    WHEN 'high' THEN 2 
                    WHEN 'medium' THEN 3 
                    WHEN 'low' THEN 4 
                    END")
                ->limit(10)
                ->get();

            $data['available_tasks'] = Task::where('status', 'pending')
                 ->where(function ($query) use ($user) {
                     $query->whereNull('assigned_to')
                           ->orWhere('assigned_to', $user->id);
                 })->count();

            $data['completed_tasks_total'] = Task::where('assigned_to', $user->id)
                ->where('status', 'completed')
                ->count();
                
             // Montirs total working hours
             $data['total_working_hours'] = Task::where('assigned_to', $user->id)
                ->where('status', 'completed')
                ->sum('duration_hours');
                
             // Calculate bonus points dynamically based on category
             $completedTasks = Task::where('assigned_to', $user->id)
                ->where('status', 'completed')
                ->where('is_approved', true)
                ->where('taskable_type', Session::class)
                ->where(fn ($q) => $q->whereNull('task_role')->orWhereIn('task_role', ['editing', 'all']))
                ->with('taskable.category')
                ->get();
                
             $bonusPoints = 0;
             foreach ($completedTasks as $task) {
                 if ($task->taskable && $task->taskable->category) {
                     $pointsPerHour = $task->taskable->category->montir_points_per_hour ?? 0;
                     $sessionDuration = $task->taskable->duration_hours ?? 0;
                     $bonusPoints += ($sessionDuration * $pointsPerHour);
                 }
             }
             $data['bonus_points'] = (int) $bonusPoints;
        }

        return response()->json($data);
    }

    /**
     * Leaderboard: top montirs by completed tasks.
     */
    public function leaderboard(): JsonResponse
    {
        $montirs = User::montir()->active()->get()->map(function ($user) {
            $completedTasks = Task::where('assigned_to', $user->id)
                ->where('status', 'completed')
                ->where('is_approved', true)
                ->where('taskable_type', Session::class)
                ->where(fn ($q) => $q->whereNull('task_role')->orWhereIn('task_role', ['editing', 'all']))
                ->with('taskable.category')
                ->get();

            $bonusPoints = 0;
            foreach ($completedTasks as $task) {
                if ($task->taskable && $task->taskable->category) {
                    $pts             = $task->taskable->category->montir_points_per_hour ?? 0;
                    $sessionDuration = $task->taskable->duration_hours ?? 0;
                    $bonusPoints    += ($sessionDuration * $pts);
                }
            }

            return [
                'id'              => $user->id,
                'name'            => $user->name,
                'completed_tasks' => $user->tasks()->where('status', 'completed')->count(),
                'pending_tasks'   => $user->tasks()->where('status', 'pending')->count(),
                'bonus_points'    => (int) $bonusPoints,
            ];
        })->sortByDesc('bonus_points')->values();

        return response()->json($montirs);
    }

    /**
     * Reports: revenue, sessions by category, etc.
     */
    public function reports(Request $request): JsonResponse
    {
        $request->validate([
            'from' => 'required|date',
            'to' => 'required|date|after_or_equal:from',
        ]);

        $from = $request->from;
        $to = $request->to;

        $totalRevenue = Session::where('status', 'completed')
            ->whereBetween('session_date', [$from, $to])
            ->sum('total_price');

        $sessionsByCategory = Session::where('status', 'completed')
            ->whereBetween('session_date', [$from, $to])
            ->selectRaw('category_id, count(*) as total_sessions, sum(total_price) as revenue')
            ->groupBy('category_id')
            ->with('category')
            ->get();

        $totalBookings = Booking::whereBetween('booking_date', [$from, $to])->count();
        $completedBookings = Booking::where('status', 'completed')
            ->whereBetween('booking_date', [$from, $to])->count();

        $totalExpenses = \App\Models\Expense::whereBetween('created_at', [$from . ' 00:00:00', $to . ' 23:59:59'])->sum('amount');

        return response()->json([
            'total_revenue' => $totalRevenue,
            'total_expenses' => $totalExpenses,
            'net_profit' => $totalRevenue - $totalExpenses,
            'total_bookings' => $totalBookings,
            'completed_bookings' => $completedBookings,
            'sessions_by_category' => $sessionsByCategory,
        ]);
    }
}
