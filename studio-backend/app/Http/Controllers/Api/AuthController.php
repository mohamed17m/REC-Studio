<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\User;
use App\Services\AvatarStorageService;
use App\Services\BruteForceProtectionService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;

class AuthController extends Controller
{
    public function __construct(
        private BruteForceProtectionService $bruteForce,
        private AvatarStorageService $avatars,
    ) {}

    /**
     * @return array<string, mixed>
     */
    private function userPayload(User $user): array
    {
        return [
            'id' => $user->id,
            'name' => $user->name,
            'phone' => $user->phone,
            'email' => $user->email,
            'role' => $user->role,
            'is_first_login' => $user->is_first_login,
            'avatar_url' => $user->avatar_url,
        ];
    }

    /**
     * Login via phone + password (phone sent as SHA-256 hash from client).
     */
    public function login(Request $request): JsonResponse
    {
        $request->validate([
            'phone_hash' => 'required|string|size:64',
            'password' => 'required|string',
        ]);

        $phoneHash = $request->phone_hash;

        // Check brute force lockout
        if ($this->bruteForce->isLockedOut($request, $phoneHash)) {
            $remaining = $this->bruteForce->getRemainingLockoutTime($request, $phoneHash);
            return response()->json([
                'message' => "تم قفل الحساب مؤقتاً. حاول مرة أخرى بعد {$remaining} دقيقة.",
                'locked' => true,
                'remaining_minutes' => $remaining,
            ], 429);
        }

        // Find user by phone hash
        $user = User::where('phone_hash', $phoneHash)->first();

        if (!$user || !Hash::check($request->password, $user->password)) {
            $this->bruteForce->recordAttempt($request, $user?->id, $phoneHash, false);
            return response()->json([
                'message' => 'رقم الهاتف أو كلمة المرور غير صحيحة',
            ], 401);
        }

        if (!$user->is_active) {
            return response()->json([
                'message' => 'تم تعطيل حسابك. تواصل مع المدير.',
            ], 403);
        }

        // Record successful attempt
        $this->bruteForce->recordAttempt($request, $user->id, $phoneHash, true);

        // Create token
        $token = $user->createToken('studio-token')->plainTextToken;

        // Audit log
        AuditLog::create([
            'user_id' => $user->id,
            'action' => 'login',
            'description' => 'تسجيل دخول ناجح',
            'ip_address' => $request->ip(),
            'user_agent' => $request->userAgent(),
        ]);

        return response()->json([
            'message' => 'تم تسجيل الدخول بنجاح.',
            'user' => $this->userPayload($user->fresh()),
            'token' => $token,
        ]);
    }

    /**
     * First login - change password.
     */
    public function firstLogin(Request $request): JsonResponse
    {
        $request->validate([
            'new_password' => 'required|string|min:8|confirmed',
        ]);

        $user = $request->user();

        if (!$user->is_first_login) {
            return response()->json([
                'message' => 'تم تغيير كلمة المرور مسبقاً.',
            ], 400);
        }

        $user->update([
            'password' => Hash::make($request->new_password),
            'is_first_login' => false,
        ]);

        AuditLog::create([
            'user_id' => $user->id,
            'action' => 'first_login_password_change',
            'description' => 'تم تغيير كلمة المرور عند أول تسجيل دخول',
            'ip_address' => $request->ip(),
            'user_agent' => $request->userAgent(),
        ]);

        return response()->json([
            'message' => 'تم تغيير كلمة المرور بنجاح.',
        ]);
    }

    /**
     * Get authenticated user.
     */
    public function me(Request $request): JsonResponse
    {
        $user = $request->user();

        return response()->json([
            'user' => $this->userPayload($user),
        ]);
    }

    /**
     * Logout - revoke current token.
     */
    public function logout(Request $request): JsonResponse
    {
        $user = $request->user();

        AuditLog::create([
            'user_id' => $user->id,
            'action' => 'logout',
            'description' => 'تسجيل خروج',
            'ip_address' => $request->ip(),
            'user_agent' => $request->userAgent(),
        ]);

        $request->user()->currentAccessToken()->delete();

        return response()->json([
            'message' => 'تم تسجيل الخروج بنجاح.',
        ]);
    }

    /**
     * Update user profile (phone and password).
     */
    public function updateProfile(Request $request): JsonResponse
    {
        $user = $request->user();

        $request->validate([
            'name' => 'nullable|string|max:255',
            'phone' => 'nullable|string',
            'phone_hash' => 'nullable|string|size:64|unique:users,phone_hash,' . $user->id . '|unique:clients,phone_hash',
            'current_password' => 'nullable|string',
            'password_recovery_oath' => 'nullable|string|max:255',
            'new_password' => 'nullable|string|min:8|confirmed',
            'avatar' => 'nullable|image|max:4096',
        ]);

        $updates = [];

        if ($request->filled('name')) {
            $updates['name'] = $request->name;
        }

        if ($request->filled('phone') && $request->filled('phone_hash')) {
            $updates['phone'] = $request->phone;
            $updates['phone_hash'] = $request->phone_hash;
        }

        if ($request->filled('new_password')) {
            $expectedOath = trim((string) config('studio.password_recovery_oath', 'والله'));
            $providedOath = trim((string) $request->input('password_recovery_oath', ''));
            $oathMatches = $providedOath !== ''
                && hash_equals($expectedOath, $providedOath);

            if (!$oathMatches) {
                if (!$request->filled('current_password')) {
                    return response()->json([
                        'message' => 'أدخل كلمة المرور الحالية، أو أكمل خطوة «نسيت كلمة السر» وأدخل التعهد الصحيح.',
                    ], 422);
                }
                if (!Hash::check($request->current_password, $user->password)) {
                    return response()->json([
                        'message' => 'كلمة المرور الحالية غير صحيحة.',
                    ], 400);
                }
            }

            $updates['password'] = Hash::make($request->new_password);
        }

        if ($request->hasFile('avatar')) {
            $path = $this->avatars->storeUserAvatar($request->file('avatar'), $user->id);
            $this->avatars->deleteIfExists($user->avatar_path);
            $updates['avatar_path'] = $path;
        }

        if (count($updates) > 0) {
            $user->update($updates);

            $pwdViaOath = $request->filled('new_password')
                && trim((string) $request->input('password_recovery_oath', '')) !== ''
                && hash_equals(
                    trim((string) config('studio.password_recovery_oath', 'والله')),
                    trim((string) $request->input('password_recovery_oath', ''))
                );

            AuditLog::create([
                'user_id' => $user->id,
                'action' => 'update_profile',
                'description' => $pwdViaOath
                    ? 'تغيير كلمة المرور بعد تعهد «نسيت كلمة السر»'
                    : 'تم تحديث الملف الشخصي',
                'ip_address' => $request->ip(),
                'user_agent' => $request->userAgent(),
            ]);
        }

        return response()->json([
            'message' => count($updates) > 0 ? 'تم تحديث البيانات بنجاح.' : 'لم يُرسل أي تغيير.',
            'user' => $this->userPayload($user->fresh()),
        ]);
    }
}
