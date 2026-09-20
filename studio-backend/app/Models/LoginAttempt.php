<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class LoginAttempt extends Model
{
    public $timestamps = false;

    protected $fillable = [
        'user_id',
        'phone_hash',
        'ip_address',
        'user_agent',
        'is_successful',
        'attempted_at',
    ];

    protected function casts(): array
    {
        return [
            'is_successful' => 'boolean',
            'attempted_at' => 'datetime',
        ];
    }

    // Relationships
    public function user()
    {
        return $this->belongsTo(User::class);
    }
}
