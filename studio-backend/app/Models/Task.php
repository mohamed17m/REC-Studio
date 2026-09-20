<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Task extends Model
{
    use HasFactory;

    protected $fillable = [
        'title',
        'description',
        'assigned_to',
        'taskable_type',
        'taskable_id',
        'status',
        'priority',
        'due_date',
        'started_at',
        'completed_at',
        'duration_hours',
        'project_link',
        'is_approved',
    ];

    protected function casts(): array
    {
        return [
            'due_date' => 'datetime',
            'started_at' => 'datetime',
            'completed_at' => 'datetime',
            'duration_hours' => 'decimal:2',
            'is_approved' => 'boolean',
        ];
    }

    // Relationships
    public function assignedTo()
    {
        return $this->belongsTo(User::class, 'assigned_to');
    }

    public function taskable()
    {
        return $this->morphTo();
    }
}
