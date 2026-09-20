<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Storage;

class Client extends Model
{
    use HasFactory;

    protected $fillable = [
        'name',
        'phone',
        'phone_hash',
        'notes',
        'balance',
        'total_spent',
        'total_points',
        'avatar_path',
    ];

    protected $hidden = [
        'phone_hash',
        'avatar_path',
    ];

    protected $appends = [
        'avatar_url',
    ];

    protected function casts(): array
    {
        return [
            'name' => 'encrypted',
            'phone' => 'encrypted',
            'notes' => 'encrypted',
            'balance' => 'decimal:2',
            'total_spent' => 'decimal:2',
            'total_points' => 'integer',
        ];
    }

    // Relationships
    public function bookings()
    {
        return $this->hasMany(Booking::class);
    }

    public function sessions()
    {
        return $this->hasMany(Session::class);
    }

    public function clientPackages()
    {
        return $this->hasMany(ClientPackage::class);
    }

    public function getAvatarUrlAttribute(): ?string
    {
        if (!$this->avatar_path || !Storage::disk('public')->exists($this->avatar_path)) {
            return null;
        }

        return Storage::disk('public')->url($this->avatar_path);
    }
}
