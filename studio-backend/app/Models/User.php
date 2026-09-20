<?php

namespace App\Models;

use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\HasApiTokens;

class User extends Authenticatable
{
    /** @use HasFactory<UserFactory> */
    use HasFactory, Notifiable, HasApiTokens;

    protected $fillable = [
        'name',
        'email',
        'phone',
        'phone_hash',
        'password',
        'role',
        'is_first_login',
        'is_active',
        'notes',
        'base_salary',
        'salary_due_day',
        'avatar_path',
    ];

    protected $hidden = [
        'password',
        'remember_token',
        'phone_hash',
        'avatar_path',
    ];

    protected $appends = [
        'avatar_url',
    ];

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
            'name' => 'encrypted',
            'phone' => 'encrypted',
            'notes' => 'encrypted',
            'is_first_login' => 'boolean',
            'is_active' => 'boolean',
            'base_salary' => 'decimal:2',
        ];
    }

    // Relationships
    public function tasks()
    {
        return $this->hasMany(Task::class, 'assigned_to');
    }

    public function notifications()
    {
        return $this->hasMany(Notification::class);
    }

    public function auditLogs()
    {
        return $this->hasMany(AuditLog::class);
    }

    public function loginAttempts()
    {
        return $this->hasMany(LoginAttempt::class);
    }

    public function salaryPayments()
    {
        return $this->hasMany(SalaryPayment::class);
    }

    /**
     * Full URL for uploaded avatar, or null if using frontend default image.
     */
    public function getAvatarUrlAttribute(): ?string
    {
        if (!$this->avatar_path || !Storage::disk('public')->exists($this->avatar_path)) {
            return null;
        }

        return Storage::disk('public')->url($this->avatar_path);
    }

    // Scopes
    public function scopeMontir($query)
    {
        return $query->where('role', 'montir');
    }

    public function scopeActive($query)
    {
        return $query->where('is_active', true);
    }
}
