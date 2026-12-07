<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Session;
use App\Models\Client;
use App\Models\Category;
use App\Services\BookingService;
use App\Services\TaskManagementService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class SessionController extends Controller
{
    public function __construct(private BookingService $bookingService) {}

    public function index(Request $request): JsonResponse
    {
        $query = Session::with(['client', 'category', 'conductedBy', 'clientPackage.package']);

        if ($request->has('date')) {
            $query->where('session_date', $request->date);
        }

        if ($request->has('status')) {
            $query->where('status', $request->status);
        }

        if ($request->has('conducted_by')) {
            $query->where('conducted_by', $request->conducted_by);
        }

        $sessions = $query->orderBy('session_date', 'desc')
                          ->orderBy('start_time', 'asc')
                          ->paginate(15);

        return response()->json($sessions);
    }

    public function store(Request $request): JsonResponse
    {
        $request->validate(array_merge([
            'client_id' => 'required|exists:clients,id',
            'category_id' => 'nullable|exists:categories,id',
            'session_date' => 'required|date',
            'start_time' => 'required|date_format:Y-m-d H:i:s',
            'end_time' => 'required|date_format:Y-m-d H:i:s',
            'booking_id' => 'nullable|exists:bookings,id',
            'amount_paid' => 'nullable|numeric|min:0',
            'client_package_id' => 'nullable|exists:client_packages,id',
            'package_deducted_hours' => 'nullable|numeric|min:0',
            'reels_count' => 'nullable|integer|min:1',
            'duration_hours' => 'nullable|numeric|min:0',
            'discount' => 'nullable|numeric|min:0',
            'create_montir_task' => 'nullable|boolean',
        ], TaskManagementService::taskAssignmentValidationRules()));

        // Detect Reels category
        $isReels = false;
        $reelsCount = $request->reels_count ?? 0;
        if ($request->category_id) {
            $cat = Category::find($request->category_id);
            if ($cat && str_contains($cat->name, 'ريلز')) {
                $isReels = true;
            }
        }

        if ($isReels) {
            // For Reels: duration = count, price = count × price_per_hour
            $duration = $reelsCount;
            $price = $request->category_id
                ? round(Category::findOrFail($request->category_id)->price_per_hour * $reelsCount, 2)
                : 0;
        } else {
            // Validate end_time after start_time for non-Reels
            if ($request->end_time <= $request->start_time) {
                return response()->json(['message' => 'وقت النهاية يجب أن يكون بعد وقت البداية'], 422);
            }
            $duration = $this->bookingService->calculateDuration($request->start_time, $request->end_time);
            $price = $request->category_id ? $this->bookingService->calculatePrice($request->category_id, $duration) : 0;
        }

        $amountPaid = $request->amount_paid ?? 0;
        
        $packageDeductedHours = 0;
        
        if ($request->filled('client_package_id')) {
            $clientPackage = \App\Models\ClientPackage::findOrFail($request->client_package_id);
            $packageDeductedHours = $request->package_deducted_hours ?? $duration;
            
            $availableHours = $clientPackage->total_hours - $clientPackage->used_hours;
            if ($packageDeductedHours > $availableHours) {
                return response()->json([
                    'message' => "لا يمكن حفظ الجلسة: الجلسة ({$packageDeductedHours} ساعة) تتخطى الرصيد المتبقي للباقة ({$availableHours} ساعة). يرجى تعديل وقت النهاية ليناسب الرصيد، وتسجيل باقي الوقت كجلسة منفصلة."
                ], 422);
            }

            $clientPackage->used_hours += $packageDeductedHours;
            if ($clientPackage->used_hours >= $clientPackage->total_hours) {
                $clientPackage->is_completed = true;
            }
            $clientPackage->save();
            
            // Session from package is fully paid by the package
            $price = 0; 
            $amountPaid = 0;
        }

        $pointsEarned = 0;
        if ($request->category_id) {
            $category = Category::find($request->category_id);
            if ($category) {
                $pointsEarned = $category->points_per_session;
            }
        }

        $discount = $request->discount ?? 0;
        $finalPrice = max(0, $price - $discount);
        $remainingAmount = max(0, $finalPrice - $amountPaid);

        $createMontirTask = $request->has('create_montir_task')
            ? $request->boolean('create_montir_task')
            : true;
        $normalizedAssignments = TaskManagementService::normalizeAssignments($request->input('task_assignments'));

        if ($createMontirTask && !TaskManagementService::hasAssignedUsers($normalizedAssignments)) {
            return response()->json([
                'message' => 'يجب إسناد المهمة لموظف واحد على الأقل عند إنشاء مهام للجلسة.',
            ], 422);
        }

        $session = new Session([
            'client_id' => $request->client_id,
            'category_id' => $request->category_id,
            'conducted_by' => $request->user()->id,
            'booking_id' => $request->booking_id,
            'session_date' => $request->session_date,
            'start_time' => $request->start_time,
            'end_time' => $request->end_time,
            'duration_hours' => $duration,
            'total_price' => $price,
            'discount' => $discount,
            'amount_paid' => $amountPaid,
            'remaining_amount' => $remainingAmount,
            'points_earned' => $pointsEarned,
            'status' => 'completed',
            'notes' => $request->notes,
            'client_package_id' => $request->client_package_id,
            'package_deducted_hours' => $packageDeductedHours,
        ]);
        $session->skipMontirTask = !$createMontirTask;
        $session->taskAssignments = $normalizedAssignments;
        $session->save();

        // Update client totals
        $client = Client::find($request->client_id);
        $client->increment('total_spent', $finalPrice);
        $client->increment('total_points', $pointsEarned);
        if ($remainingAmount > 0) {
            $client->increment('balance', $remainingAmount);
        }

        return response()->json([
            'message' => 'تم إنشاء الجلسة بنجاح.',
            'session' => $session->load(['client', 'category']),
        ], 201);
    }

    public function stats(Request $request): JsonResponse
    {
        $totalSessions = Session::count();
        $netExpr = 'CASE WHEN studio_sessions.total_price > COALESCE(studio_sessions.discount, 0) THEN studio_sessions.total_price - COALESCE(studio_sessions.discount, 0) ELSE 0 END';
        $totalRevenue = Session::sum(\DB::raw($netExpr));
        $totalPaid = Session::sum('amount_paid');
        $totalDebt = Session::where('remaining_amount', '>', 0)->sum('remaining_amount');

        // Package vs Cash
        $packageSessionsCount = Session::whereNotNull('client_package_id')->count();
        $cashSessionsCount = Session::whereNull('client_package_id')->count();

        // By Category
        $byCategory = \DB::table('studio_sessions')
            ->join('categories', 'studio_sessions.category_id', '=', 'categories.id')
            ->select('categories.name', \DB::raw('count(*) as count'), \DB::raw("sum({$netExpr}) as revenue"))
            ->groupBy('categories.id', 'categories.name')
            ->get();

        return response()->json([
            'total_sessions' => $totalSessions,
            'total_revenue' => $totalRevenue,
            'total_paid' => $totalPaid,
            'total_debt' => $totalDebt,
            'payment_types' => [
                'package' => $packageSessionsCount,
                'cash' => $cashSessionsCount
            ],
            'by_category' => $byCategory
        ]);
    }

    public function show(Session $session): JsonResponse
    {
        $session->load(['client', 'category', 'conductedBy', 'booking', 'task']);
        return response()->json($session);
    }

    public function update(Request $request, Session $session): JsonResponse
    {
        $validated = $request->validate([
            'status' => 'sometimes|in:in_progress,completed,cancelled',
            'notes' => 'nullable|string',
            'total_price' => 'nullable|numeric|min:0',
            'discount' => 'nullable|numeric|min:0',
            'amount_paid' => 'nullable|numeric|min:0',
        ]);

        $client = $session->client;

        if ($client && ($request->has('total_price') || $request->has('discount') || $request->has('amount_paid'))) {
            $oldNet = max(0, (float) $session->total_price - (float) ($session->discount ?? 0));

            // Revert old values
            $client->decrement('total_spent', $oldNet);
            if ($session->remaining_amount > 0) {
                $client->decrement('balance', $session->remaining_amount);
            }

            // Update session values
            if ($request->has('total_price')) $session->total_price = $validated['total_price'];
            if ($request->has('discount')) $session->discount = $validated['discount'] ?? 0;
            if ($request->has('amount_paid')) $session->amount_paid = $validated['amount_paid'];

            $newNet = max(0, (float) $session->total_price - (float) ($session->discount ?? 0));
            $session->remaining_amount = max(0, $newNet - (float) $session->amount_paid);

            // Re-apply new values
            $client->increment('total_spent', $newNet);
            if ($session->remaining_amount > 0) {
                $client->increment('balance', $session->remaining_amount);
            }

            $client->save();
        }

        if ($request->has('status')) $session->status = $validated['status'];
        if ($request->has('notes')) $session->notes = $validated['notes'];
        $session->save();

        return response()->json([
            'message' => 'تم تحديث الجلسة بنجاح.',
            'session' => $session->fresh()->load(['client', 'category']),
        ]);
    }

    public function destroy(Session $session): JsonResponse
    {
        // Revert client totals
        $client = Client::find($session->client_id);
        if ($client) {
            $netPrice = max(0, (float) $session->total_price - (float) ($session->discount ?? 0));
            $client->decrement('total_spent', $netPrice);
            $client->decrement('total_points', $session->points_earned);
            if ($session->remaining_amount > 0) {
                $client->decrement('balance', $session->remaining_amount);
            }
        }

        // Revert package hours if applicable
        if ($session->client_package_id) {
            $clientPackage = \App\Models\ClientPackage::find($session->client_package_id);
            if ($clientPackage) {
                $clientPackage->used_hours -= $session->package_deducted_hours;
                if ($clientPackage->used_hours < 0) {
                    $clientPackage->used_hours = 0;
                }
                if ($clientPackage->used_hours < $clientPackage->total_hours) {
                    $clientPackage->is_completed = false;
                }
                $clientPackage->save();
            }
        }

        $session->delete();
        return response()->json(['message' => 'تم حذف الجلسة بنجاح.']);
    }
}
