<?php

namespace App\Providers;

use App\Models\Booking;
use App\Models\Session;
use App\Models\Task;
use App\Observers\BookingObserver;
use App\Observers\SessionObserver;
use App\Observers\TaskObserver;
use Illuminate\Support\Facades\URL;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        if ($root = config('app.url')) {
            URL::forceRootUrl(rtrim($root, '/'));
        }

        Booking::observe(BookingObserver::class);
        Session::observe(SessionObserver::class);
        Task::observe(TaskObserver::class);
    }
}
