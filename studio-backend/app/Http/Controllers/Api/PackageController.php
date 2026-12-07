<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Package;
use Illuminate\Http\Request;

class PackageController extends Controller
{
    public function index()
    {
        return response()->json(Package::orderBy('created_at', 'desc')->get());
    }

    public function store(Request $request)
    {
        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'total_hours' => 'required|numeric|min:0.25',
            'price' => 'required|numeric|min:0',
        ]);

        $package = Package::create([
            'name' => $validated['name'],
            'total_hours' => $validated['total_hours'],
            'price' => $validated['price'],
            'is_active' => true,
        ]);

        return response()->json($package, 201);
    }

    public function show(Package $package)
    {
        return response()->json($package);
    }

    public function update(Request $request, Package $package)
    {
        $validated = $request->validate([
            'name' => 'sometimes|string|max:255',
            'total_hours' => 'sometimes|numeric|min:0.25',
            'price' => 'sometimes|numeric|min:0',
            'is_active' => 'sometimes|boolean',
        ]);

        $package->update($validated);

        return response()->json($package);
    }

    public function destroy(Package $package)
    {
        // Don't delete if assigned
        if ($package->clientPackages()->count() > 0) {
            return response()->json(['message' => 'لا يمكن حذف الباقة لأنها مرتبطة بعملاء.'], 400);
        }
        $package->delete();
        return response()->json(['message' => 'Deleted successfully.']);
    }
}
