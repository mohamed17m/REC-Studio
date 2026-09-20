<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class DeletionRequest extends Model
{
    protected $fillable = [
        'session_id',
        'requested_by',
        'status',
    ];

    public function session()
    {
        return $this->belongsTo(Session::class, 'session_id');
    }

    public function requestedBy()
    {
        return $this->belongsTo(User::class, 'requested_by');
    }
}
