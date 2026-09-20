<?php

namespace App\Http\Controllers;

use App\Models\Expense;
use App\Services\SuperAdminNotificationService;
use Carbon\Carbon;
use Illuminate\Http\Request;

class ExpenseController extends Controller
{
    public function __construct(private SuperAdminNotificationService $superAdminNotifier) {}

    public function stats(Request $request)
    {
        $month = $request->get('month', Carbon::now()->format('Y-m'));
        $startOfMonth = Carbon::createFromFormat('Y-m', $month)->startOfMonth();
        $endOfMonth = Carbon::createFromFormat('Y-m', $month)->endOfMonth();

        $totalExpenses = Expense::sum('amount');
        $monthExpenses = Expense::whereBetween('created_at', [$startOfMonth, $endOfMonth])->sum('amount');
        $todayExpenses = Expense::whereDate('created_at', Carbon::today())->sum('amount');
        $monthCount = Expense::whereBetween('created_at', [$startOfMonth, $endOfMonth])->count();
        $totalCount = Expense::count();

        $prevMonth = Carbon::createFromFormat('Y-m', $month)->subMonth();
        $prevStart = $prevMonth->copy()->startOfMonth();
        $prevEnd = $prevMonth->copy()->endOfMonth();
        $prevMonthExpenses = Expense::whereBetween('created_at', [$prevStart, $prevEnd])->sum('amount');
        $prevMonthCount = Expense::whereBetween('created_at', [$prevStart, $prevEnd])->count();

        $reasonBreakdown = Expense::selectRaw('reason, sum(amount) as total, count(*) as count')
            ->whereBetween('created_at', [$startOfMonth, $endOfMonth])
            ->groupBy('reason')
            ->orderByDesc('total')
            ->get()
            ->map(fn($row) => [
                'reason' => $row->reason,
                'total' => floatval($row->total),
                'count' => $row->count,
            ]);

        $reasonBreakdownAllTime = Expense::selectRaw('reason, sum(amount) as total, count(*) as count')
            ->groupBy('reason')
            ->orderByDesc('total')
            ->get()
            ->map(fn($row) => [
                'reason' => $row->reason,
                'total' => floatval($row->total),
                'count' => $row->count,
            ]);

        $dailyThisMonth = Expense::selectRaw('DATE(created_at) as date, sum(amount) as total, count(*) as count')
            ->whereBetween('created_at', [$startOfMonth, $endOfMonth])
            ->groupBy('date')
            ->orderBy('date')
            ->get()
            ->map(fn($row) => [
                'date' => $row->date,
                'total' => floatval($row->total),
                'count' => $row->count,
            ]);

        $topExpenses = Expense::whereBetween('created_at', [$startOfMonth, $endOfMonth])
            ->orderByDesc('amount')
            ->limit(5)
            ->get()
            ->map(fn($e) => [
                'id' => $e->id,
                'reason' => $e->reason,
                'amount' => floatval($e->amount),
                'created_at' => $e->created_at->toIso8601String(),
            ]);

        $avgExpense = $monthCount > 0 ? round($monthExpenses / $monthCount, 2) : 0;

        return response()->json([
            'month' => $month,
            'total_expenses' => round($totalExpenses, 2),
            'month_expenses' => round($monthExpenses, 2),
            'today_expenses' => round($todayExpenses, 2),
            'month_count' => $monthCount,
            'total_count' => $totalCount,
            'avg_expense' => round($avgExpense, 2),
            'prev_month_expenses' => round($prevMonthExpenses, 2),
            'prev_month_count' => $prevMonthCount,
            'reason_breakdown' => $reasonBreakdown,
            'reason_breakdown_all_time' => $reasonBreakdownAllTime,
            'daily_this_month' => $dailyThisMonth,
            'top_expenses' => $topExpenses,
        ]);
    }

    public function index(Request $request)
    {
        $query = Expense::query()->orderBy('created_at', 'desc');
        
        if ($request->has('start_date') && $request->has('end_date')) {
            $query->whereBetween('created_at', [$request->start_date . ' 00:00:00', $request->end_date . ' 23:59:59']);
        }
        
        return response()->json($query->paginate(15));
    }

    public function store(Request $request)
    {
        $validated = $request->validate([
            'amount' => 'required|numeric|min:0',
            'reason' => 'required|string|max:255',
            'notes' => 'nullable|string',
        ]);

        $expense = Expense::create($validated);

        $this->superAdminNotifier->notify(
            'مصروف جديد',
            "{$validated['reason']} — المبلغ: {$validated['amount']} ج.م",
            'info',
            ['expense_id' => $expense->id]
        );

        return response()->json($expense, 201);
    }

    public function update(Request $request, Expense $expense)
    {
        $validated = $request->validate([
            'amount' => 'required|numeric|min:0',
            'reason' => 'required|string|max:255',
            'notes' => 'nullable|string',
        ]);

        $expense->update($validated);

        return response()->json($expense);
    }

    public function destroy(Expense $expense)
    {
        $expense->delete();
        return response()->json(['message' => 'تم الحذف بنجاح.']);
    }
}
