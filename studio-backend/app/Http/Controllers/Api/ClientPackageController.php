<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;

use App\Models\ClientPackage;
use App\Models\Package;

class ClientPackageController extends Controller
{
    /**
     * Amount owed for the package before payments (list price minus discount).
     */
    private function effectivePrice(ClientPackage $clientPackage): float
    {
        return max(0, (float) $clientPackage->total_price - (float) ($clientPackage->discount ?? 0));
    }

    public function index(Request $request)
    {
        $query = ClientPackage::with(['client', 'package'])->orderBy('created_at', 'desc');
        if ($request->has('client_id')) {
            $query->where('client_id', $request->client_id);
        }
        return response()->json($query->get());
    }

    public function store(Request $request)
    {
        $validated = $request->validate([
            'client_id' => 'required|exists:clients,id',
            'package_id' => 'required|exists:packages,id',
            'amount_paid' => 'required|numeric|min:0',
            'discount' => 'nullable|numeric|min:0',
        ]);

        $package = Package::findOrFail($validated['package_id']);

        $discount = $request->discount ?? 0;
        $finalPrice = max(0, $package->price - $discount);

        $clientPackage = ClientPackage::create([
            'client_id' => $validated['client_id'],
            'package_id' => $package->id,
            'total_hours' => $package->total_hours,
            'used_hours' => 0,
            'total_price' => $package->price,
            'discount' => $discount,
            'amount_paid' => $validated['amount_paid'],
            'is_completed' => false,
        ]);

        $debt = max(0, $finalPrice - $validated['amount_paid']);
        $client = \App\Models\Client::find($validated['client_id']);
        $client->increment('total_spent', $finalPrice);
        if ($debt > 0) {
            $client->increment('balance', $debt);
        }

        return response()->json($clientPackage->load('package'), 201);
    }

    public function updatePayment(Request $request, ClientPackage $clientPackage)
    {
        $validated = $request->validate([
            'amount' => 'required|numeric|min:0',
        ]);

        $clientPackage->amount_paid += $validated['amount'];
        $clientPackage->save();

        if ($clientPackage->client) {
            $clientPackage->client->decrement('balance', $validated['amount']);
        }

        return response()->json($clientPackage);
    }

    public function update(Request $request, ClientPackage $clientPackage)
    {
        $validated = $request->validate([
            'amount_paid' => 'nullable|numeric|min:0',
            'total_hours' => 'nullable|numeric|min:0',
            'used_hours' => 'nullable|numeric|min:0',
            'total_price' => 'nullable|numeric|min:0',
            'discount' => 'nullable|numeric|min:0',
        ]);

        $client = $clientPackage->client;

        $oldEffective = $this->effectivePrice($clientPackage);
        $oldDebt = max(0, $oldEffective - (float) $clientPackage->amount_paid);

        if ($client) {
            $client->decrement('total_spent', $oldEffective);
            if ($oldDebt > 0) {
                $client->decrement('balance', $oldDebt);
            }
        }

        if (array_key_exists('amount_paid', $validated)) {
            $clientPackage->amount_paid = $validated['amount_paid'];
        }
        if (array_key_exists('total_hours', $validated)) {
            $clientPackage->total_hours = $validated['total_hours'];
        }
        if (array_key_exists('used_hours', $validated)) {
            $clientPackage->used_hours = $validated['used_hours'];
        }
        if (array_key_exists('total_price', $validated)) {
            $clientPackage->total_price = $validated['total_price'];
        }
        if (array_key_exists('discount', $validated)) {
            $clientPackage->discount = $validated['discount'];
        }

        if ($clientPackage->used_hours >= $clientPackage->total_hours) {
            $clientPackage->is_completed = true;
        } else {
            $clientPackage->is_completed = false;
        }

        $clientPackage->save();

        $newEffective = $this->effectivePrice($clientPackage);
        $newDebt = max(0, $newEffective - (float) $clientPackage->amount_paid);

        if ($client) {
            $client->increment('total_spent', $newEffective);
            if ($newDebt > 0) {
                $client->increment('balance', $newDebt);
            }
        }

        return response()->json($clientPackage->load('package'));
    }

    public function destroy(ClientPackage $clientPackage)
    {
        $client = $clientPackage->client;
        if ($client) {
            $effective = $this->effectivePrice($clientPackage);
            $client->decrement('total_spent', $effective);
            $debt = max(0, $effective - (float) $clientPackage->amount_paid);
            if ($debt > 0) {
                $client->decrement('balance', $debt);
                if ($client->balance < 0) {
                    $client->balance = 0;
                    $client->save();
                }
            }
        }
        $clientPackage->delete();
        return response()->json(['message' => 'تم الحذف بنجاح.']);
    }
}
