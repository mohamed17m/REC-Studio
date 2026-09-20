<?php

namespace App\Services;

use App\Models\LoginAttempt;
use Carbon\Carbon;
use Illuminate\Http\Request;

class BruteForceProtectionService
{
    // Max attempts before lockout
    const MAX_ATTEMPTS_PER_IP = 10;
    const MAX_ATTEMPTS_PER_PHONE = 5;
    // Lockout duration in minutes
    const LOCKOUT_DURATION = 30;

    /**
     * Check if the IP or phone is locked out.
     */
    public function isLockedOut(Request $request, ?string $phoneHash = null): bool
    {
        $since = Carbon::now()->subMinutes(self::LOCKOUT_DURATION);

        // Check IP lockout
        $ipAttempts = LoginAttempt::where('ip_address', $request->ip())
            ->where('attempted_at', '>=', $since)
            ->where('is_successful', false)
            ->count();

        if ($ipAttempts >= self::MAX_ATTEMPTS_PER_IP) {
            return true;
        }

        // Check phone lockout
        if ($phoneHash) {
            $phoneAttempts = LoginAttempt::where('phone_hash', $phoneHash)
                ->where('attempted_at', '>=', $since)
                ->where('is_successful', false)
                ->count();

            if ($phoneAttempts >= self::MAX_ATTEMPTS_PER_PHONE) {
                return true;
            }
        }

        return false;
    }

    /**
     * Record a login attempt.
     */
    public function recordAttempt(Request $request, ?int $userId, ?string $phoneHash, bool $isSuccessful): void
    {
        LoginAttempt::create([
            'user_id' => $userId,
            'phone_hash' => $phoneHash,
            'ip_address' => $request->ip(),
            'user_agent' => $request->userAgent(),
            'is_successful' => $isSuccessful,
            'attempted_at' => Carbon::now(),
        ]);
    }

    /**
     * Get remaining lockout time in minutes.
     */
    public function getRemainingLockoutTime(Request $request, ?string $phoneHash = null): int
    {
        $since = Carbon::now()->subMinutes(self::LOCKOUT_DURATION);

        $lastAttempt = LoginAttempt::where(function ($q) use ($request, $phoneHash) {
                $q->where('ip_address', $request->ip());
                if ($phoneHash) {
                    $q->orWhere('phone_hash', $phoneHash);
                }
            })
            ->where('attempted_at', '>=', $since)
            ->where('is_successful', false)
            ->latest('attempted_at')
            ->first();

        if (!$lastAttempt) {
            return 0;
        }

        $unlockAt = Carbon::parse($lastAttempt->attempted_at)->addMinutes(self::LOCKOUT_DURATION);
        $diff = Carbon::now()->diffInMinutes($unlockAt, false);
        return max(0, (int) ceil($diff));
    }
}
