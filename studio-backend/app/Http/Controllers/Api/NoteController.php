<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Note;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class NoteController extends Controller
{
    private const ALLOWED_COLORS = [
        '#FEF3C7', '#DBEAFE', '#D1FAE5', '#FCE7F3', '#EDE9FE', '#FFEDD5', '#FEE2E2', '#F3F4F6',
    ];

    public function assignableUsers(): JsonResponse
    {
        $users = User::where('is_active', true)
            ->get(['id', 'name', 'role'])
            ->sortBy('name')
            ->values();

        return response()->json(['users' => $users]);
    }

    public function index(Request $request): JsonResponse
    {
        $userId = $request->user()->id;

        $notes = Note::with(['author:id,name,role', 'visibleTo:id,name,role'])
            ->where(function ($q) use ($userId) {
                $q->where('created_by', $userId)
                    ->orWhereHas('visibleTo', fn ($q) => $q->where('users.id', $userId));
            })
            ->orderByDesc('created_at')
            ->get();

        return response()->json(['data' => $notes]);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'body' => 'required|string|max:5000',
            'color' => ['required', 'string', Rule::in(self::ALLOWED_COLORS)],
            'for_self_only' => 'sometimes|boolean',
            'visible_user_ids' => 'required_unless:for_self_only,true|array',
            'visible_user_ids.*' => 'integer|exists:users,id',
        ]);

        $forSelfOnly = $request->boolean('for_self_only');
        $visibleIds = $forSelfOnly
            ? []
            : $this->filterActiveUserIds($data['visible_user_ids'] ?? []);

        if (!$forSelfOnly && empty($visibleIds)) {
            return response()->json(['message' => 'اختر موظفاً واحداً على الأقل.'], 422);
        }

        $note = Note::create([
            'created_by' => $request->user()->id,
            'body' => $data['body'],
            'color' => $data['color'],
        ]);
        $note->visibleTo()->sync($visibleIds);

        return response()->json([
            'message' => 'تم إنشاء الملاحظة بنجاح.',
            'note' => $note->load(['author:id,name,role', 'visibleTo:id,name,role']),
        ], 201);
    }

    public function update(Request $request, Note $note): JsonResponse
    {
        if ($note->created_by !== $request->user()->id) {
            return response()->json(['message' => 'يمكنك تعديل ملاحظاتك فقط.'], 403);
        }

        $data = $request->validate([
            'body' => 'required|string|max:5000',
            'color' => ['required', 'string', Rule::in(self::ALLOWED_COLORS)],
            'for_self_only' => 'sometimes|boolean',
            'visible_user_ids' => 'required_unless:for_self_only,true|array',
            'visible_user_ids.*' => 'integer|exists:users,id',
        ]);

        $forSelfOnly = $request->boolean('for_self_only');
        $visibleIds = $forSelfOnly
            ? []
            : $this->filterActiveUserIds($data['visible_user_ids'] ?? []);

        if (!$forSelfOnly && empty($visibleIds)) {
            return response()->json(['message' => 'اختر موظفاً واحداً على الأقل.'], 422);
        }

        $note->update([
            'body' => $data['body'],
            'color' => $data['color'],
        ]);
        $note->visibleTo()->sync($visibleIds);

        return response()->json([
            'message' => 'تم تحديث الملاحظة بنجاح.',
            'note' => $note->load(['author:id,name,role', 'visibleTo:id,name,role']),
        ]);
    }

    public function destroy(Request $request, Note $note): JsonResponse
    {
        $user = $request->user();
        if ($note->created_by !== $user->id && $user->role !== 'super_admin') {
            return response()->json(['message' => 'غير مصرح بحذف هذه الملاحظة.'], 403);
        }

        $note->delete();

        return response()->json(['message' => 'تم حذف الملاحظة بنجاح.']);
    }

    /** @param  array<int>  $ids */
    private function filterActiveUserIds(array $ids): array
    {
        return User::where('is_active', true)
            ->whereIn('id', $ids)
            ->pluck('id')
            ->all();
    }
}
