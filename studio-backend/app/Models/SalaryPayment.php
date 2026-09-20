<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class SalaryPayment extends Model
{
    protected $fillable = [
        'user_id',
        'base_salary',
        'points_earnings',
        'total_amount',
        'amount_paid',
        'remaining',
        'month_year',
        'due_date',
        'paid_at',
        'is_paid',
        'notes',
    ];

    protected function casts(): array
    {
        return [
            'base_salary' => 'decimal:2',
            'points_earnings' => 'decimal:2',
            'total_amount' => 'decimal:2',
            'amount_paid' => 'decimal:2',
            'remaining' => 'decimal:2',
            'due_date' => 'date',
            'paid_at' => 'date',
            'is_paid' => 'boolean',
        ];
    }

    public function user()
    {
        return $this->belongsTo(User::class);
    }
}