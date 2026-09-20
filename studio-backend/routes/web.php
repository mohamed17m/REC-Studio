<?php

use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| React SPA — لا يشمل /api (وإلا POST /api/login يصطدم بهذا المسار)
|--------------------------------------------------------------------------
*/
Route::get('/{any?}', function () {
    $path = public_path('index.html');
    if (!File::exists($path)) {
        return "React app build not found. Run: cd studio-frontend && npm run build:public";
    }

    return response()->file($path, [
        'Content-Type' => 'text/html; charset=UTF-8',
    ]);
})->where('any', '^(?!api(?:/|$)|storage(?:/|$)).*');
