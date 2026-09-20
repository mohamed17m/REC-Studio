<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class ClientPackage extends Model
{
    protected $fillable = [
        'client_id',
        'package_id',
        'total_hours',
        'used_hours',
        'total_price',
        'discount',
        'amount_paid',
        'is_completed',
    ];

    protected $casts = [
        'is_completed' => 'boolean',
        'total_hours' => 'decimal:2',
        'used_hours' => 'decimal:2',
        'total_price' => 'decimal:2',
        'discount' => 'decimal:2',
        'amount_paid' => 'decimal:2',
    ];

    public function client()
    {
        return $this->belongsTo(Client::class);
    }

    public function package()
    {
        return $this->belongsTo(Package::class);
    }

    public function sessions()
    {
        return $this->hasMany(StudioSession::class);
    }
}
