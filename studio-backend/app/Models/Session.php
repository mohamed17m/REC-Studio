<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Session extends Model
{
    use HasFactory;

    protected $table = 'studio_sessions';

    /**
     * Transient flag (not persisted) to skip auto-creating a Montir task in SessionObserver.
     */
    public bool $skipMontirTask = false;

    /**
     * Transient assignment payload (not persisted) used by SessionObserver.
     */
    public ?array $taskAssignments = null;

    protected $fillable = [
        'client_id',
        'category_id',
        'conducted_by',
        'booking_id',
        'session_date',
        'start_time',
        'end_time',
        'duration_hours',
        'total_price',
        'discount',
        'amount_paid',
        'remaining_amount',
        'points_earned',
        'status',
        'notes',
        'client_package_id',
        'package_deducted_hours',
    ];

    protected function casts(): array
    {
        return [
            'session_date' => 'date',
            'start_time' => 'datetime',
            'end_time' => 'datetime',
            'duration_hours' => 'decimal:2',
            'total_price' => 'decimal:2',
            'discount' => 'decimal:2',
            'amount_paid' => 'decimal:2',
            'remaining_amount' => 'decimal:2',
            'package_deducted_hours' => 'decimal:2',
            'points_earned' => 'integer',
            'notes' => 'encrypted',
        ];
    }

    // Relationships
    public function client()
    {
        return $this->belongsTo(Client::class);
    }

    public function category()
    {
        return $this->belongsTo(Category::class);
    }

    public function conductedBy()
    {
        return $this->belongsTo(User::class, 'conducted_by');
    }

    public function booking()
    {
        return $this->belongsTo(Booking::class);
    }

    public function task()
    {
        return $this->morphOne(Task::class, 'taskable');
    }

    public function tasks()
    {
        return $this->morphMany(Task::class, 'taskable');
    }

    public function clientPackage()
    {
        return $this->belongsTo(ClientPackage::class);
    }
}
