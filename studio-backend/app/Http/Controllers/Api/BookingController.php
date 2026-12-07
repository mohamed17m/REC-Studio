<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Booking;
use App\Models\Category;
use App\Models\ClientPackage;
use App\Services\BookingService;
use App\Services\TaskManagementService;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use InvalidArgumentException;

class BookingController extends Controller
{
    public function __construct(
        private BookingService $bookingService,
        private TaskManagementService $taskService,
    ) {}

    private function assertCanManageBookings(Request $request): void
    {
        if ($request->user()->role === 'montir') {
            abort(403, 'غير مصرح بتعديل الحجوزات.');
        }
    }

    public function stats(Request $request): JsonResponse
    {
        $month = $request->get('month', Carbon::now()->format('Y-m'));

        $startOfMonth = Carbon::createFromFormat('Y-m', $month)->startOfMonth();
        $endOfMonth = Carbon::createFromFormat('Y-m', $month)->endOfMonth();

        $totalBookings = Booking::count();
        $monthBookings = Booking::whereBetween('booking_date', [$startOfMonth, $endOfMonth])->count();
        $todayBookings = Booking::where('booking_date', Carbon::today())->count();

        $statusCounts = [
            'pending' => Booking::where('status', 'pending')->count(),
            'confirmed' => Booking::where('status', 'confirmed')->count(),
            'completed' => Booking::where('status', 'completed')->count(),
            'cancelled' => Booking::where('status', 'cancelled')->count(),
        ];

        $monthStatusCounts = [
            'pending' => Booking::where('status', 'pending')->whereBetween('booking_date', [$startOfMonth, $endOfMonth])->count(),
            'confirmed' => Booking::where('status', 'confirmed')->whereBetween('booking_date', [$startOfMonth, $endOfMonth])->count(),
            'completed' => Booking::where('status', 'completed')->whereBetween('booking_date', [$startOfMonth, $endOfMonth])->count(),
            'cancelled' => Booking::where('status', 'cancelled')->whereBetween('booking_date', [$startOfMonth, $endOfMonth])->count(),
        ];

        $monthRevenue = Booking::where('status', 'completed')
            ->whereBetween('booking_date', [$startOfMonth, $endOfMonth])
            ->sum('total_price');

        $totalRevenue = Booking::where('status', 'completed')->sum('total_price');

        $totalHours = Booking::where('status', 'completed')->sum('duration_hours');

        $categoryStats = Booking::selectRaw('category_id, count(*) as count, sum(total_price) as revenue, sum(duration_hours) as hours')
            ->with('category')
            ->groupBy('category_id')
            ->get()
            ->map(fn ($row) => [
                'category_id' => $row->category_id,
                'category_name' => $row->category?->name ?? 'غير محدد',
                'count' => $row->count,
                'revenue' => floatval($row->revenue),
                'hours' => floatval($row->hours),
            ]);

        $topClients = Booking::selectRaw('client_id, count(*) as bookings_count, sum(total_price) as total_spent')
            ->with('client')
            ->groupBy('client_id')
            ->orderByDesc('bookings_count')
            ->limit(5)
            ->get()
            ->map(fn ($row) => [
                'client_id' => $row->client_id,
                'client_name' => $row->client?->name ?? 'غير محدد',
                'bookings_count' => $row->bookings_count,
                'total_spent' => floatval($row->total_spent),
            ]);

        $prevMonth = Carbon::createFromFormat('Y-m', $month)->subMonth();
        $prevStart = $prevMonth->copy()->startOfMonth();
        $prevEnd = $prevMonth->copy()->endOfMonth();
        $prevMonthBookings = Booking::whereBetween('booking_date', [$prevStart, $prevEnd])->count();
        $prevMonthRevenue = Booking::where('status', 'completed')
            ->whereBetween('booking_date', [$prevStart, $prevEnd])
            ->sum('total_price');

        $upcomingBookings = Booking::with(['client', 'category'])
            ->where('booking_date', '>=', Carbon::today())
            ->where('status', '!=', 'cancelled')
            ->orderBy('booking_date')
            ->orderBy('start_time')
            ->limit(5)
            ->get();

        return response()->json([
            'month' => $month,
            'total_bookings' => $totalBookings,
            'month_bookings' => $monthBookings,
            'today_bookings' => $todayBookings,
            'status_counts' => $statusCounts,
            'month_status_counts' => $monthStatusCounts,
            'month_revenue' => round($monthRevenue, 2),
            'total_revenue' => round($totalRevenue, 2),
            'total_hours' => round($totalHours, 2),
            'category_stats' => $categoryStats,
            'top_clients' => $topClients,
            'prev_month_bookings' => $prevMonthBookings,
            'prev_month_revenue' => round($prevMonthRevenue, 2),
            'upcoming_bookings' => $upcomingBookings,
        ]);
    }

    public function index(Request $request): JsonResponse
    {
        $query = Booking::with(['client', 'category', 'bookedBy']);

        if ($request->has('date')) {
            $query->where('booking_date', $request->date);
        }

        if ($request->filled('month')) {
            $start = Carbon::createFromFormat('Y-m', $request->month)->startOfMonth();
            $end = Carbon::createFromFormat('Y-m', $request->month)->endOfMonth();
            $query->whereBetween('booking_date', [$start, $end]);
        }

        if ($request->has('status')) {
            $query->where('status', $request->status);
        }

        if ($request->has('client_id')) {
            $query->where('client_id', $request->client_id);
        }

        $query->orderBy('booking_date', 'desc')->orderBy('start_time', 'asc');

        if ($request->boolean('all')) {
            return response()->json(['data' => $query->get()]);
        }

        return response()->json($query->paginate(15));
    }

    public function store(Request $request): JsonResponse
    {
        $this->assertCanManageBookings($request);

        $request->validate(array_merge([
            'client_id' => 'required|exists:clients,id',
            'booking_date' => 'required|date',
            'start_time' => 'required|date_format:Y-m-d H:i:s',
            'end_time' => 'required|date_format:Y-m-d H:i:s',
            'notes' => 'nullable|string',
            'category_id' => 'nullable|exists:categories,id',
            'client_package_id' => 'nullable|exists:client_packages,id',
            'package_deducted_hours' => 'nullable|numeric|min:0',
            'reels_count' => 'nullable|integer|min:1',
            'discount' => 'nullable|numeric|min:0',
            'amount_paid' => 'nullable|numeric|min:0',
        ], TaskManagementService::taskAssignmentValidationRules()));

        if ($request->end_time <= $request->start_time) {
            return response()->json(['message' => 'وقت النهاية يجب أن يكون بعد وقت البداية'], 422);
        }

        $overlapping = $this->bookingService->getConflicts(
            $request->booking_date,
            $request->start_time,
            $request->end_time,
        );

        $duration = $this->bookingService->calculateDuration($request->start_time, $request->end_time);
        $taskAssignments = TaskManagementService::normalizeAssignments($request->input('task_assignments'));

        $categoryId = $request->category_id ?: null;
        $clientPackageId = $request->client_package_id ?: null;
        $packageDeductedHours = null;
        $shootingDescription = null;
        $reelsCount = null;
        $totalPrice = 0;
        $discount = (float) ($request->discount ?? 0);
        $amountPaid = (float) ($request->amount_paid ?? 0);
        $remainingAmount = 0;
        $status = 'pending';
        $confirmedAt = null;

        if ($clientPackageId) {
            $clientPackage = ClientPackage::with('package')
                ->where('id', $clientPackageId)
                ->where('client_id', $request->client_id)
                ->firstOrFail();

            $packageDeductedHours = (float) ($request->package_deducted_hours ?? $duration);
            $remaining = $this->bookingService->getPackageRemainingHours($clientPackage);
            if ($packageDeductedHours > $remaining) {
                return response()->json([
                    'message' => "ساعات الخصم ({$packageDeductedHours}) تتخطى المتبقي من الباقة ({$remaining} ساعة).",
                    'package_remaining_hours' => $remaining,
                ], 422);
            }

            $categoryId = null;
            $shootingDescription = $clientPackage->package?->name ?? 'باقة';
            $amountPaid = 0;
            $discount = 0;
            $status = 'confirmed';
            $confirmedAt = now();
        } elseif ($categoryId) {
            $category = Category::findOrFail($categoryId);
            $shootingDescription = $category->name;
            $isCountBased = $this->bookingService->isCountBasedCategory($category);

            if ($isCountBased) {
                $count = max(1, (int) ($request->reels_count ?? 1));
                $reelsCount = $count;
                $duration = (float) $count;
                $totalPrice = round($category->price_per_hour * $count, 2);
            } else {
                $totalPrice = $this->bookingService->calculatePrice($categoryId, $duration);
            }

            $finalPrice = max(0, $totalPrice - $discount);
            $remainingAmount = max(0, $finalPrice - $amountPaid);
            $status = 'confirmed';
            $confirmedAt = now();
        }

        $booking = Booking::create([
            'client_id' => $request->client_id,
            'category_id' => $categoryId,
            'booked_by' => $request->user()->id,
            'booking_date' => \Carbon\Carbon::parse($request->booking_date)->toDateString(),
            'start_time' => $request->start_time,
            'end_time' => $request->end_time,
            'duration_hours' => $duration,
            'total_price' => $totalPrice,
            'discount' => $discount,
            'amount_paid' => $amountPaid,
            'remaining_amount' => $remainingAmount,
            'points_earned' => 0,
            'status' => $status,
            'confirmed_at' => $confirmedAt,
            'shooting_description' => $shootingDescription,
            'client_package_id' => $clientPackageId,
            'package_deducted_hours' => $packageDeductedHours,
            'reels_count' => $reelsCount,
            'notes' => $request->notes,
            'task_assignments' => $taskAssignments,
        ]);

        if ($taskAssignments) {
            $this->taskService->createTasksForBooking($booking, $taskAssignments);
        }

        return response()->json([
            'message' => 'تم إنشاء الحجز بنجاح.',
            'has_time_overlap' => $overlapping->isNotEmpty(),
            'booking' => $booking->load(['client', 'category', 'clientPackage.package']),
        ], 201);
    }

    public function confirm(Request $request, Booking $booking): JsonResponse
    {
        $this->assertCanManageBookings($request);

        if ($booking->status !== 'pending') {
            return response()->json(['message' => 'يمكن تأكيد الحجوزات المعلقة فقط.'], 422);
        }

        $request->validate([
            'category_id' => 'nullable|exists:categories,id|required_without:client_package_id',
            'client_package_id' => 'nullable|exists:client_packages,id|required_without:category_id',
            'package_deducted_hours' => 'nullable|numeric|min:0',
            'reels_count' => 'nullable|integer|min:1',
        ]);

        $clientPackageId = $request->client_package_id;
        $categoryId = $request->category_id;
        $shootingDescription = null;
        $isCountBased = false;
        $packageDeductedHours = null;

        if ($clientPackageId) {
            $clientPackage = ClientPackage::with('package')
                ->where('id', $clientPackageId)
                ->where('client_id', $booking->client_id)
                ->firstOrFail();

            $shootingDescription = $clientPackage->package?->name ?? 'باقة';
            $categoryId = null;
            $packageDeductedHours = (float) ($request->package_deducted_hours ?? $booking->duration_hours);

            $remaining = $this->bookingService->getPackageRemainingHours($clientPackage);
            if ($packageDeductedHours > $remaining) {
                return response()->json([
                    'message' => "ساعات الخصم ({$packageDeductedHours}) تتخطى المتبقي من الباقة ({$remaining} ساعة).",
                    'package_remaining_hours' => $remaining,
                ], 422);
            }
        } else {
            if (!$categoryId) {
                return response()->json(['message' => 'اختر نوع التصوير (هيصور إيه).'], 422);
            }
            $category = Category::findOrFail($categoryId);
            $shootingDescription = $category->name;
            $isCountBased = $this->bookingService->isCountBasedCategory($category);
            if ($isCountBased && !$request->reels_count) {
                $msg = str_contains($category->name, 'فيديو')
                    ? 'عدد الفيديوهات مطلوب لهذه الفئة.'
                    : 'عدد الريلز مطلوب لهذه الفئة.';

                return response()->json(['message' => $msg], 422);
            }
        }

        $booking->update([
            'category_id' => $categoryId,
            'shooting_description' => $shootingDescription,
            'client_package_id' => $clientPackageId,
            'package_deducted_hours' => $packageDeductedHours,
            'reels_count' => isset($isCountBased) && $isCountBased ? ($request->reels_count ?? 1) : null,
            'status' => 'confirmed',
            'confirmed_at' => now(),
        ]);

        $packagePreview = null;
        if ($clientPackageId) {
            $cp = ClientPackage::with('package')->find($clientPackageId);
            $packagePreview = [
                'id' => $cp->id,
                'name' => $cp->package?->name ?? 'باقة',
                'remaining_hours' => $this->bookingService->getPackageRemainingHours($cp),
                'planned_deduct_hours' => $packageDeductedHours,
            ];
        }

        return response()->json([
            'message' => 'تم تأكيد الحجز بنجاح.',
            'booking' => $booking->fresh()->load(['client', 'category', 'clientPackage.package']),
            'package_preview' => $packagePreview,
        ]);
    }

    public function complete(Request $request, Booking $booking): JsonResponse
    {
        $this->assertCanManageBookings($request);

        if ($booking->status !== 'confirmed') {
            return response()->json(['message' => 'يمكن إكمال الحجوزات المؤكدة فقط.'], 422);
        }

        if (!$booking->category_id && !$booking->client_package_id) {
            return response()->json(['message' => 'يجب تأكيد الحجز قبل الإكمال.'], 422);
        }

        $request->validate(array_merge([
            'duration_mode' => 'nullable|in:time_range,hours',
            'actual_start_time' => 'nullable|date_format:Y-m-d H:i:s',
            'actual_end_time' => 'nullable|date_format:Y-m-d H:i:s',
            'actual_hours' => 'nullable|numeric|min:0.25',
            'package_deducted_hours' => 'nullable|numeric|min:0.25',
            'unit_count' => 'nullable|integer|min:1',
            'amount_paid' => 'nullable|numeric|min:0',
            'discount' => 'nullable|numeric|min:0',
            'create_montir_task' => 'nullable|boolean',
        ], TaskManagementService::taskAssignmentValidationRules()));

        $durationMode = $request->input('duration_mode', 'time_range');
        $createMontirTask = $request->has('create_montir_task')
            ? $request->boolean('create_montir_task')
            : true;
        $taskAssignments = $request->has('task_assignments')
            ? TaskManagementService::normalizeAssignments($request->input('task_assignments'))
            : null;

        $effectiveAssignments = $taskAssignments ?? $booking->task_assignments;
        $hasExistingBookingTasks = $booking->tasks()->where('status', '!=', 'cancelled')->exists();
        if ($createMontirTask && !$hasExistingBookingTasks && !TaskManagementService::hasAssignedUsers($effectiveAssignments)) {
            return response()->json([
                'message' => 'يجب إسناد المهمة لموظف واحد على الأقل عند إنشاء مهام للحجز.',
            ], 422);
        }

        try {
            $result = $this->bookingService->completeBooking(
                $booking,
                (float) ($request->amount_paid ?? 0),
                $request->user()->id,
                $request->actual_start_time,
                $request->actual_end_time,
                $request->filled('actual_hours') ? (float) $request->actual_hours : null,
                $durationMode,
                $request->filled('unit_count') ? (int) $request->unit_count : $booking->reels_count,
                (float) ($request->discount ?? 0),
                $createMontirTask,
                $taskAssignments,
                $request->filled('package_deducted_hours') ? (float) $request->package_deducted_hours : null,
            );
        } catch (InvalidArgumentException $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }

        return response()->json([
            'message' => 'تم إكمال الحجز وإنشاء الجلسة بنجاح.',
            'booking' => $result['booking'],
            'session' => $result['session'],
            'client_balance' => $result['client_balance'],
        ]);
    }

    public function show(Booking $booking): JsonResponse
    {
        $booking->load(['client', 'category', 'bookedBy', 'clientPackage.package', 'task']);
        return response()->json($booking);
    }

    public function update(Request $request, Booking $booking): JsonResponse
    {
        $this->assertCanManageBookings($request);

        $request->validate([
            'status' => 'sometimes|in:pending,confirmed,completed,cancelled',
            'start_time' => 'sometimes|date_format:Y-m-d H:i:s',
            'end_time' => 'sometimes|date_format:Y-m-d H:i:s|after:start_time',
            'notes' => 'nullable|string',
        ]);

        if ($request->has('start_time') && $request->has('end_time') && $booking->status === 'pending') {
            $date = $request->booking_date ?? $booking->booking_date->format('Y-m-d');

            $duration = $this->bookingService->calculateDuration($request->start_time, $request->end_time);

            $booking->update([
                'start_time' => $request->start_time,
                'end_time' => $request->end_time,
                'duration_hours' => $duration,
                'booking_date' => $date,
            ]);
        }

        if ($request->has('status') && $request->status === 'cancelled') {
            $booking->update(['status' => 'cancelled']);
        } elseif ($request->has('notes')) {
            $booking->update(['notes' => $request->notes]);
        }

        return response()->json([
            'message' => 'تم تحديث الحجز بنجاح.',
            'booking' => $booking->fresh()->load(['client', 'category']),
        ]);
    }

    public function destroy(Request $request, Booking $booking): JsonResponse
    {
        $this->assertCanManageBookings($request);

        $booking->delete();
        return response()->json(['message' => 'تم حذف الحجز بنجاح.']);
    }

    public function checkConflict(Request $request): JsonResponse
    {
        $request->validate([
            'booking_date' => 'required|date',
            'start_time' => 'required|date_format:Y-m-d H:i:s',
            'end_time' => 'required|date_format:Y-m-d H:i:s|after:start_time',
            'exclude_id' => 'nullable|integer',
        ]);

        $conflicts = $this->bookingService->getConflicts(
            $request->booking_date,
            $request->start_time,
            $request->end_time,
            $request->exclude_id
        );

        return response()->json(['has_conflict' => $conflicts->isNotEmpty()]);
    }
}
