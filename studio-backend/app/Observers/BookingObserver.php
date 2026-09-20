<?php

namespace App\Observers;

use App\Models\Booking;
use App\Services\SuperAdminNotificationService;

class BookingObserver
{
    public function __construct(
        private SuperAdminNotificationService $superAdminNotifier,
    ) {}

    public function created(Booking $booking): void
    {
        $this->superAdminNotifier->notify(
            'حجز جديد',
            "تم تسجيل حجز معلق بتاريخ {$booking->booking_date}.",
            'info',
            ['booking_id' => $booking->id]
        );
    }
}
