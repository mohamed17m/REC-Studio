<?php

namespace App\Services;

use App\Models\Booking;
use App\Models\Category;
use App\Models\Client;
use App\Models\ClientPackage;
use App\Models\Session;
use Carbon\Carbon;
use Illuminate\Support\Facades\DB;

class BookingService
{
    public function __construct(private TaskManagementService $taskService) {}
    public function getConflicts(string $bookingDate, string $startTime, string $endTime, ?int $excludeId = null)
    {
        $query = Booking::where('booking_date', $bookingDate)
            ->where('status', '!=', 'cancelled')
            ->where('start_time', $startTime)
            ->where('end_time', $endTime);

        if ($excludeId) {
            $query->where('id', '!=', $excludeId);
        }

        return $query->get();
    }

    public function assertNoTimeConflict(string $bookingDate, string $startTime, string $endTime, ?int $excludeId = null): void
    {
        $conflicts = $this->getConflicts($bookingDate, $startTime, $endTime, $excludeId);
        if ($conflicts->isNotEmpty()) {
            throw new \InvalidArgumentException('يوجد حجز آخر في نفس اليوم والوقت. اختر موعداً مختلفاً.');
        }
    }

    public function calculatePrice(int $categoryId, float $durationHours): float
    {
        $category = Category::findOrFail($categoryId);
        return round($category->price_per_hour * $durationHours, 2);
    }

    public function calculateDuration(string $startTime, string $endTime): float
    {
        $start = Carbon::parse($startTime);
        $end = Carbon::parse($endTime);
        return round(abs($end->diffInMinutes($start, false)) / 60, 2);
    }

    public function isReelsCategory(?Category $category): bool
    {
        return $category && str_contains($category->name, 'ريلز');
    }

    /** ريلز أو تصوير فيديو — السعر = سعر الوحدة × العدد */
    public function isCountBasedCategory(?Category $category): bool
    {
        if (!$category) {
            return false;
        }
        $name = $category->name;
        if (str_contains($name, 'ريلز')) {
            return true;
        }
        if (str_contains($name, 'تصوير فيديو')) {
            return true;
        }
        if (str_contains($name, 'فيديو') && !str_contains($name, 'فوتو')) {
            return true;
        }

        return false;
    }

    public function getPackageRemainingHours(ClientPackage $clientPackage): float
    {
        return max(0, (float) $clientPackage->total_hours - (float) $clientPackage->used_hours);
    }

    /**
     * Preview pricing for complete step (no DB writes).
     *
     * @return array{duration: float, price: float, package_deducted_hours: float, points_earned: int, is_reels: bool}
     */
    public function calculateFinancials(
        Booking $booking,
        float $amountPaid,
        ?string $actualStartTime = null,
        ?string $actualEndTime = null,
        ?float $actualHours = null,
        string $durationMode = 'time_range',
        ?int $unitCount = null,
        float $discount = 0,
        ?float $packageDeductedHoursOverride = null,
    ): array {
        $usePackageOnly = $booking->client_package_id && !$booking->category_id;
        $category = null;
        $isCountBased = false;

        if ($usePackageOnly) {
            if ($durationMode === 'hours') {
                $hours = (float) ($actualHours ?? 0);
                if ($hours <= 0) {
                    throw new \InvalidArgumentException('عدد الساعات مطلوب');
                }
                $duration = round($hours, 2);
            } else {
                if (!$actualStartTime || !$actualEndTime || $actualEndTime <= $actualStartTime) {
                    throw new \InvalidArgumentException('وقت النهاية يجب أن يكون بعد وقت البداية');
                }
                $duration = $this->calculateDuration($actualStartTime, $actualEndTime);
            }
            $price = 0;
        } else {
            $category = Category::findOrFail($booking->category_id);
            $isCountBased = $this->isCountBasedCategory($category);

            if ($isCountBased) {
                $count = max(1, (int) ($unitCount ?? $booking->reels_count ?? 1));
                $duration = (float) $count;
                $price = round($category->price_per_hour * $count, 2);
            } elseif ($durationMode === 'hours') {
                $hours = (float) ($actualHours ?? 0);
                if ($hours <= 0) {
                    throw new \InvalidArgumentException('عدد الساعات مطلوب');
                }
                $duration = round($hours, 2);
                $price = $this->calculatePrice($booking->category_id, $duration);
            } else {
                if (!$actualStartTime || !$actualEndTime || $actualEndTime <= $actualStartTime) {
                    throw new \InvalidArgumentException('وقت النهاية يجب أن يكون بعد وقت البداية');
                }
                $duration = $this->calculateDuration($actualStartTime, $actualEndTime);
                $price = $this->calculatePrice($booking->category_id, $duration);
            }
        }

        $packageDeductedHours = 0.0;
        $effectivePaid = $amountPaid;

        if ($booking->client_package_id) {
            $clientPackage = ClientPackage::findOrFail($booking->client_package_id);
            if ($packageDeductedHoursOverride !== null) {
                $packageDeductedHours = round((float) $packageDeductedHoursOverride, 2);
            } elseif (
                $booking->package_deducted_hours !== null
                && abs((float) $booking->package_deducted_hours - (float) $booking->duration_hours) < 0.01
                && abs($duration - (float) $booking->duration_hours) >= 0.01
            ) {
                // If booking originally deducted its scheduled duration and actual duration changed (e.g. 1h -> 0.5h), follow actual duration.
                $packageDeductedHours = $duration;
            } else {
                $packageDeductedHours = (float) ($booking->package_deducted_hours ?? $duration);
            }

            $available = $this->getPackageRemainingHours($clientPackage);
            if ($packageDeductedHours > $available) {
                throw new \InvalidArgumentException(
                    "لا يمكن الإكمال: المطلوب ({$packageDeductedHours} ساعة) يتخطى رصيد الباقة ({$available} ساعة)."
                );
            }

            $price = 0;
            $effectivePaid = 0;
        }

        $finalPrice = max(0, $price - $discount);
        $pointsEarned = $usePackageOnly ? 0 : ($category->points_per_session ?? 0);

        return [
            'duration' => $duration,
            'price' => $price,
            'final_price' => $finalPrice,
            'package_deducted_hours' => $packageDeductedHours,
            'points_earned' => (int) $pointsEarned,
            'remaining_amount' => max(0, $finalPrice - $effectivePaid),
            'amount_paid' => $effectivePaid,
            'is_count_based' => $isCountBased,
        ];
    }

    /**
     * Complete booking: financials, session, client totals.
     */
    public function completeBooking(
        Booking $booking,
        float $amountPaid,
        int $conductedByUserId,
        ?string $actualStartTime = null,
        ?string $actualEndTime = null,
        ?float $actualHours = null,
        string $durationMode = 'time_range',
        ?int $unitCount = null,
        float $discount = 0,
        bool $createMontirTask = true,
        ?array $taskAssignments = null,
        ?float $packageDeductedHours = null,
    ): array {
        return DB::transaction(function () use (
            $booking, $amountPaid, $conductedByUserId, $actualStartTime, $actualEndTime,
            $actualHours, $durationMode, $unitCount, $discount, $createMontirTask, $taskAssignments,
            $packageDeductedHours
        ) {
            $financials = $this->calculateFinancials(
                $booking,
                $amountPaid,
                $actualStartTime,
                $actualEndTime,
                $actualHours,
                $durationMode,
                $unitCount,
                $discount,
                $packageDeductedHours,
            );

            if (!$actualStartTime || !$actualEndTime) {
                $base = Carbon::parse($booking->start_time);
                $actualStartTime = $actualStartTime ?? $base->format('Y-m-d H:i:s');
                $actualMinutes = (int) round((float) $financials['duration'] * 60);
                $actualEndTime = $actualEndTime ?? $base->copy()->addMinutes($actualMinutes)->format('Y-m-d H:i:s');
            }

            $packageDeductedHours = $financials['package_deducted_hours'];
            if ($booking->client_package_id && $packageDeductedHours > 0) {
                $clientPackage = ClientPackage::lockForUpdate()->findOrFail($booking->client_package_id);
                $clientPackage->used_hours += $packageDeductedHours;
                if ($clientPackage->used_hours >= $clientPackage->total_hours) {
                    $clientPackage->is_completed = true;
                }
                $clientPackage->save();
            }

            $sessionDate = Carbon::parse($actualStartTime)->toDateString();

            $existingBookingTasks = $booking->tasks()->where('status', '!=', 'cancelled')->get();
            $assignmentsChanged = $taskAssignments !== null && $taskAssignments != $booking->task_assignments;
            $shouldReuseBookingTasks = $createMontirTask && $existingBookingTasks->isNotEmpty() && !$assignmentsChanged;

            $session = new Session([
                'client_id' => $booking->client_id,
                'category_id' => $booking->category_id,
                'conducted_by' => $conductedByUserId,
                'booking_id' => $booking->id,
                'session_date' => $sessionDate,
                'start_time' => $actualStartTime,
                'end_time' => $actualEndTime,
                'duration_hours' => $financials['duration'],
                'total_price' => $financials['price'],
                'discount' => $discount,
                'amount_paid' => $financials['amount_paid'],
                'remaining_amount' => $financials['remaining_amount'],
                'points_earned' => $financials['points_earned'],
                'status' => 'completed',
                'notes' => $booking->shooting_description ?? $booking->notes,
                'client_package_id' => $booking->client_package_id,
                'package_deducted_hours' => $booking->client_package_id ? $packageDeductedHours : 0,
            ]);
            $session->skipMontirTask = !$createMontirTask || $shouldReuseBookingTasks;
            $session->taskAssignments = $taskAssignments ?? $booking->task_assignments;
            $session->save();

            if ($shouldReuseBookingTasks) {
                $baseTitle = $this->taskService->buildSessionBaseTitle($session);
                foreach ($existingBookingTasks as $bt) {
                    $label = TaskManagementService::ROLE_LABELS[$bt->task_role] ?? null;
                    $bt->update([
                        'taskable_type' => Session::class,
                        'taskable_id' => $session->id,
                        'title' => $label ? "[{$label}] {$baseTitle}" : $baseTitle,
                    ]);
                }
            } else {
                if ($existingBookingTasks->isNotEmpty()) {
                    $booking->tasks()->where('status', '!=', 'cancelled')->update(['status' => 'cancelled']);
                }
                if ($createMontirTask) {
                    $this->taskService->createTasksForSession($session, $session->taskAssignments);
                }
            }

            $client = Client::findOrFail($booking->client_id);
            $client->increment('total_spent', $financials['final_price']);
            $client->increment('total_points', $financials['points_earned']);
            if ($financials['remaining_amount'] > 0) {
                $client->increment('balance', $financials['remaining_amount']);
            }

            $bookingUpdate = [
                'actual_start_time' => $actualStartTime,
                'actual_end_time' => $actualEndTime,
                'start_time' => $actualStartTime,
                'end_time' => $actualEndTime,
                'duration_hours' => $financials['duration'],
                'total_price' => $financials['price'],
                'discount' => $discount,
                'amount_paid' => $financials['amount_paid'],
                'remaining_amount' => $financials['remaining_amount'],
                'points_earned' => $financials['points_earned'],
                'package_deducted_hours' => $booking->client_package_id ? $packageDeductedHours : null,
                'status' => 'completed',
            ];
            if ($unitCount !== null) {
                $bookingUpdate['reels_count'] = $unitCount;
            }
            if ($taskAssignments !== null) {
                $bookingUpdate['task_assignments'] = $taskAssignments;
            }
            $booking->update($bookingUpdate);

            return [
                'booking' => $booking->fresh()->load(['client', 'category', 'clientPackage']),
                'session' => $session->fresh()->load(['client', 'category', 'task']),
                'client_balance' => $client->fresh()->balance,
            ];
        });
    }
}
