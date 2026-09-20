<?php

use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

// توليد رواتب شهرية تلقائياً في أول يوم من كل شهر الساعة 12 ليلاً
Schedule::command('salaries:generate')->monthlyOn(1, '00:00');

// تذكير يومي لمدير النظام عند وجود أجور غير مسددة تجاوزت موعد الاستحقاق
Schedule::command('salaries:notify-overdue')->dailyAt('08:00');
