<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Package extends Model
{
    protected $fillable = ['name', 'total_hours', 'price', 'is_active'];

    protected $casts = [
        'is_active' => 'boolean',
        'total_hours' => 'decimal:2',
        'price' => 'decimal:2',
    ];

    public function clientPackages()
    {
        return $this->hasMany(ClientPackage::class);
    }
}
