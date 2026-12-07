<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Booking extends Model
{
    use HasFactory;

    protected $fillable = [
        'client_id',
        'category_id',
        'booked_by',
        'booking_date',
        'start_time',
        'end_time',
        'actual_start_time',
        'actual_end_time',
        'duration_hours',
        'total_price',
        'discount',
        'amount_paid',
        'remaining_amount',
        'points_earned',
        'status',
        'notes',
        'shooting_description',
        'confirmed_at',
        'client_package_id',
        'package_deducted_hours',
        'reels_count',
        'task_assignments',
    ];

    protected function casts(): array
    {
        return [
            'booking_date' => 'date:Y-m-d',
            'start_time' => 'datetime',
            'end_time' => 'datetime',
            'actual_start_time' => 'datetime',
            'actual_end_time' => 'datetime',
            'confirmed_at' => 'datetime',
            'duration_hours' => 'decimal:2',
            'total_price' => 'decimal:2',
            'notes' => 'encrypted',
            'shooting_description' => 'encrypted',
            'task_assignments' => 'array',
        ];
    }

    public function client()
    {
        return $this->belongsTo(Client::class);
    }

    public function category()
    {
        return $this->belongsTo(Category::class);
    }

    public function bookedBy()
    {
        return $this->belongsTo(User::class, 'booked_by');
    }

    public function clientPackage()
    {
        return $this->belongsTo(ClientPackage::class);
    }

    public function sessions()
    {
        return $this->hasMany(Session::class);
    }

    public function task()
    {
        return $this->morphOne(Task::class, 'taskable');
    }

    public function tasks()
    {
        return $this->morphMany(Task::class, 'taskable');
    }
}
