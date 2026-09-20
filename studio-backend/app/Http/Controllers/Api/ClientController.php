<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Client;
use App\Models\ClientPackage;
use App\Services\AvatarStorageService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Pagination\LengthAwarePaginator;

class ClientController extends Controller
{
    public function __construct(private AvatarStorageService $avatars) {}

    private function packageEffectivePrice(ClientPackage $pkg): float
    {
        return max(0, (float) $pkg->total_price - (float) ($pkg->discount ?? 0));
    }

    public function index(Request $request): JsonResponse
    {
        $query = Client::query();

        if ($request->has('debt_only')) {
            $query->where('balance', '>', 0);
        }

        $clients = $query
            ->with(['sessions' => function ($q) {
                $q->with('category')
                  ->orderBy('session_date', 'desc')
                  ->orderBy('start_time', 'desc');
            }, 'clientPackages.package'])
            ->orderBy('created_at', 'desc')
            ->get();

        if ($request->has('search')) {
            $search = mb_strtolower($request->search, 'UTF-8');
            $clients = $clients->filter(function ($client) use ($search) {
                return str_contains(mb_strtolower($client->name, 'UTF-8'), $search) ||
                       str_contains($client->phone, $search);
            });
        }

        if ($request->has('all')) {
            return response()->json($clients->values());
        }

        // Simple manual pagination for the filtered collection
        $perPage = 15;
        $page = $request->input('page', 1);
        $paginated = new LengthAwarePaginator(
            $clients->forPage($page, $perPage)->values(),
            $clients->count(),
            $perPage,
            $page,
            ['path' => $request->url(), 'query' => $request->query()]
        );

        return response()->json($paginated);
    }

    public function store(Request $request): JsonResponse
    {
        $request->validate([
            'name' => 'required|string|max:255',
            'phone' => 'required|string',
            'phone_hash' => 'required|string|size:64|unique:clients,phone_hash|unique:users,phone_hash',
            'notes' => 'nullable|string',
            'avatar' => 'nullable|image|max:4096',
        ]);

        $client = Client::create($request->only(['name', 'phone', 'phone_hash', 'notes']));

        if ($request->hasFile('avatar')) {
            $path = $this->avatars->storeClientAvatar($request->file('avatar'), $client->id);
            $client->update(['avatar_path' => $path]);
        }

        return response()->json([
            'message' => 'تم إضافة العميل بنجاح.',
            'client' => $client,
        ], 201);
    }

    public function show(Client $client): JsonResponse
    {
        $client->load(['bookings' => function ($q) {
            $q->latest()->limit(10);
        }, 'sessions' => function ($q) {
            $q->latest()->limit(10);
        }]);

        return response()->json($client);
    }

    public function update(Request $request, Client $client): JsonResponse
    {
        $request->validate([
            'name' => 'sometimes|string|max:255',
            'phone' => 'sometimes|string',
            'phone_hash' => 'sometimes|string|size:64|unique:clients,phone_hash,' . $client->id . '|unique:users,phone_hash',
            'notes' => 'nullable|string',
            'balance' => 'sometimes|numeric|min:0',
            'avatar' => 'nullable|image|max:4096',
        ]);

        $data = $request->only(['name', 'phone', 'phone_hash', 'notes', 'balance']);

        if ($request->hasFile('avatar')) {
            $path = $this->avatars->storeClientAvatar($request->file('avatar'), $client->id);
            $this->avatars->deleteIfExists($client->avatar_path);
            $data['avatar_path'] = $path;
        }

        $client->update($data);

        return response()->json([
            'message' => 'تم تحديث بيانات العميل بنجاح.',
            'client' => $client->fresh(),
        ]);
    }

    public function destroy(Client $client): JsonResponse
    {
        $client->delete();

        return response()->json([
            'message' => 'تم حذف العميل بنجاح.',
        ]);
    }

    public function payDebt(Request $request, Client $client): JsonResponse
    {
        $request->validate([
            'amount' => 'required|numeric|min:0.01'
        ]);

        $amount = $request->amount;
        $remainingPayment = $amount;

        // Pay off unpaid packages (oldest first), ثمن الباقة بعد الخصم
        $unpaidPackages = $client->clientPackages()
            ->orderBy('created_at', 'asc')
            ->get()
            ->filter(fn (ClientPackage $pkg) => $this->packageEffectivePrice($pkg) > (float) $pkg->amount_paid);

        foreach ($unpaidPackages as $pkg) {
            if ($remainingPayment <= 0) {
                break;
            }
            $effective = $this->packageEffectivePrice($pkg);
            $debt = max(0, $effective - (float) $pkg->amount_paid);
            $pay = min($debt, $remainingPayment);
            $pkg->amount_paid += $pay;
            $pkg->save();
            $remainingPayment -= $pay;
        }

        // Pay off unpaid sessions (oldest first)
        $unpaidSessions = $client->sessions()
            ->where('remaining_amount', '>', 0)
            ->orderBy('created_at', 'asc')
            ->get();

        foreach ($unpaidSessions as $session) {
            if ($remainingPayment <= 0) break;
            $debt = $session->remaining_amount;
            $pay = min($debt, $remainingPayment);
            $session->amount_paid += $pay;
            $session->remaining_amount -= $pay;
            $session->save();
            $remainingPayment -= $pay;
        }

        // Reduce global balance (preventing negative)
        $client->balance = max(0, $client->balance - $amount);
        $client->save();

        return response()->json([
            'message' => 'تم تسجيل سداد الدين بنجاح وتحديث حساب العميل.',
            'balance' => $client->balance
        ]);
    }
}
