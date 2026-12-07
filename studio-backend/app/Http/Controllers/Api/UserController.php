<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;

use App\Models\AuditLog;
use App\Models\Session;
use App\Models\Task;
use App\Services\AvatarStorageService;
use App\Services\SuperAdminNotificationService;

class UserController extends Controller
{
    public function __construct(
        private SuperAdminNotificationService $superAdminNotifier,
        private AvatarStorageService $avatars,
    ) {}

    public function index(): JsonResponse
    {
        $users = User::orderBy('created_at', 'desc')->get()->map(function ($user) {
            $bonusPoints = 0;
            if ($user->role === 'montir') {
                $completedTasks = Task::where('assigned_to', $user->id)
                    ->where('status', 'completed')
                    ->where('is_approved', true)
                    ->where('taskable_type', Session::class)
                    ->where(fn ($q) => $q->whereNull('task_role')->orWhereIn('task_role', ['editing', 'all']))
                    ->with('taskable.category')
                    ->get();
                foreach ($completedTasks as $task) {
                    if ($task->taskable && $task->taskable->category) {
                        $pts = $task->taskable->category->montir_points_per_hour ?? 0;
                        $sessionDuration = $task->taskable->duration_hours ?? 0;
                        $bonusPoints += ($sessionDuration * $pts);
                    }
                }
            }

            return [
                'id' => $user->id,
                'name' => $user->name,
                'phone' => $user->phone,
                'email' => $user->email,
                'role' => $user->role,
                'is_active' => $user->is_active,
                'is_first_login' => $user->is_first_login,
                'base_salary' => $user->base_salary,
                'salary_due_day' => $user->salary_due_day,
                'earned_points' => $bonusPoints,
                'created_at' => $user->created_at,
                'avatar_url' => $user->avatar_url,
            ];
        });

        return response()->json($users);
    }

    public function store(Request $request): JsonResponse
    {
        $request->validate([
            'name' => 'required|string|max:255',
            'phone' => 'required|string',
            'phone_hash' => 'required|string|size:64|unique:users,phone_hash|unique:clients,phone_hash',
            'email' => 'nullable|email|unique:users,email',
            'role' => 'required|in:super_admin,receptionist,montir',
            'password' => 'required|string|min:6',
            'base_salary' => 'nullable|numeric|min:0',
            'salary_due_day' => 'nullable|integer|min:1|max:31',
            'avatar' => 'nullable|image|max:4096',
        ]);

        $user = User::create([
            'name' => $request->name,
            'phone' => $request->phone,
            'phone_hash' => $request->phone_hash,
            'email' => $request->email,
            'role' => $request->role,
            'password' => Hash::make($request->password),
            'is_first_login' => true,
            'is_active' => true,
            'base_salary' => $request->base_salary ?? 0,
            'salary_due_day' => $request->salary_due_day ?? 1,
        ]);

        if ($request->hasFile('avatar')) {
            $path = $this->avatars->storeUserAvatar($request->file('avatar'), $user->id);
            $user->update(['avatar_path' => $path]);
        }

        $roleLabel = match ($request->role) {
            'super_admin' => 'مدير نظام',
            'montir' => 'مونيتور',
            default => 'استقبال',
        };
        $this->superAdminNotifier->notify(
            'موظف جديد',
            "تمت إضافة {$roleLabel}: {$user->name}",
            'info',
            ['user_id' => $user->id]
        );

        return response()->json([
            'message' => 'تم إنشاء المستخدم بنجاح.',
            'user' => [
                'id' => $user->id,
                'name' => $user->name,
                'role' => $user->role,
            ],
        ], 201);
    }

    public function show(User $user): JsonResponse
    {
        return response()->json([
            'id' => $user->id,
            'name' => $user->name,
            'email' => $user->email,
            'role' => $user->role,
            'is_active' => $user->is_active,
            'tasks_count' => $user->tasks()->count(),
        ]);
    }

    public function update(Request $request, User $user): JsonResponse
    {
        $request->validate([
            'name' => 'sometimes|string|max:255',
            'phone' => 'sometimes|string',
            'email' => 'sometimes|nullable|email|unique:users,email,' . $user->id,
            'role' => 'sometimes|in:super_admin,receptionist,montir',
            'is_active' => 'sometimes|boolean',
            'base_salary' => 'sometimes|numeric|min:0',
            'salary_due_day' => 'sometimes|integer|min:1|max:31',
            'avatar' => 'nullable|image|max:4096',
        ]);

        $data = $request->only(['name', 'email', 'role', 'is_active', 'phone', 'base_salary', 'salary_due_day']);

        if ($request->has('phone')) {
            $data['phone_hash'] = hash('sha256', $request->phone);
        }

        if ($request->hasFile('avatar')) {
            $path = $this->avatars->storeUserAvatar($request->file('avatar'), $user->id);
            $this->avatars->deleteIfExists($user->avatar_path);
            $data['avatar_path'] = $path;
        }

        $user->update($data);

        return response()->json([
            'message' => 'تم تحديث المستخدم بنجاح.',
            'user' => [
                'id' => $user->id,
                'name' => $user->name,
                'role' => $user->role,
                'is_active' => $user->is_active,
                'avatar_url' => $user->fresh()->avatar_url,
            ],
        ]);
    }

    public function destroy(Request $request, User $user): JsonResponse
    {
        if ($user->id === $request->user()->id) {
            return response()->json(['message' => 'لا يمكن حذف حسابك وأنت مسجل الدخول.'], 403);
        }

        if ($user->role === 'super_admin') {
            $otherSuperAdmins = User::query()
                ->where('role', 'super_admin')
                ->where('id', '!=', $user->id)
                ->count();
            if ($otherSuperAdmins === 0) {
                return response()->json(['message' => 'يجب أن يبقى مدير نظام واحد على الأقل في النظام.'], 403);
            }
        }

        $user->delete();
        return response()->json(['message' => 'تم حذف المستخدم بنجاح.']);
    }

    /**
     * انتحال شخصية موظف (مدير النظام فقط).
     */
    public function impersonate(Request $request, User $user): JsonResponse
    {
        $admin = $request->user();

        if ($admin->role !== 'super_admin') {
            return response()->json(['message' => 'غير مصرح.'], 403);
        }

        if ($user->id === $admin->id) {
            return response()->json(['message' => 'لا يمكنك الدخول بحسابك الحالي.'], 422);
        }

        if (!$user->is_active) {
            return response()->json(['message' => 'لا يمكن الدخول لحساب معطّل.'], 422);
        }

        if ($user->role === 'super_admin') {
            return response()->json(['message' => 'لا يمكن انتحال شخصية مدير نظام آخر.'], 422);
        }

        $token = $user->createToken("impersonation-by-{$admin->id}")->plainTextToken;

        AuditLog::create([
            'user_id' => $admin->id,
            'action' => 'impersonate_start',
            'description' => "دخول كـ {$user->name} ({$user->role})",
            'ip_address' => $request->ip(),
            'user_agent' => $request->userAgent(),
        ]);

        return response()->json([
            'message' => "تم الدخول كـ {$user->name}.",
            'token' => $token,
            'user' => [
                'id' => $user->id,
                'name' => $user->name,
                'phone' => $user->phone,
                'email' => $user->email,
                'role' => $user->role,
                'is_first_login' => $user->is_first_login,
                'avatar_url' => $user->avatar_url,
            ],
            'impersonator' => [
                'id' => $admin->id,
                'name' => $admin->name,
                'role' => $admin->role,
            ],
        ]);
    }
}
