<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Category;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class CategoryController extends Controller
{
    public function index(): JsonResponse
    {
        $categories = Category::orderBy('name')->get();
        return response()->json($categories);
    }

    public function store(Request $request): JsonResponse
    {
        $request->validate([
            'name' => 'required|string|max:255',
            'price_per_hour' => 'required|numeric|min:0',
            'points_per_session' => 'required|integer|min:0',
            'montir_points_per_hour' => 'required|integer|min:0',
            'description' => 'nullable|string',
        ]);

        $category = Category::create($request->only([
            'name', 'price_per_hour', 'points_per_session', 'montir_points_per_hour', 'description'
        ]));

        return response()->json([
            'message' => 'تم إضافة الفئة بنجاح.',
            'category' => $category,
        ], 201);
    }

    public function show(Category $category): JsonResponse
    {
        return response()->json($category);
    }

    public function update(Request $request, Category $category): JsonResponse
    {
        $request->validate([
            'name' => 'sometimes|string|max:255',
            'price_per_hour' => 'sometimes|numeric|min:0',
            'points_per_session' => 'sometimes|integer|min:0',
            'montir_points_per_hour' => 'sometimes|integer|min:0',
            'description' => 'nullable|string',
            'is_active' => 'sometimes|boolean',
        ]);

        $category->update($request->only([
            'name', 'price_per_hour', 'points_per_session', 'montir_points_per_hour', 'description', 'is_active'
        ]));

        return response()->json([
            'message' => 'تم تحديث الفئة بنجاح.',
            'category' => $category->fresh(),
        ]);
    }

    public function destroy(Category $category): JsonResponse
    {
        $category->delete();
        return response()->json(['message' => 'تم حذف الفئة بنجاح.']);
    }
}
