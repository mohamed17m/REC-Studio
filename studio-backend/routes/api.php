<?php

use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\BookingController;
use App\Http\Controllers\Api\CategoryController;
use App\Http\Controllers\Api\ClientController;
use App\Http\Controllers\Api\DashboardController;
use App\Http\Controllers\Api\DeletionRequestController;
use App\Http\Controllers\Api\NoteController;
use App\Http\Controllers\Api\NotificationController;
use App\Http\Controllers\Api\SessionController;
use App\Http\Controllers\Api\TaskController;
use App\Http\Controllers\Api\UserController;
use App\Http\Controllers\Api\SalaryPaymentController;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| API Routes
|--------------------------------------------------------------------------
*/

// Public routes
Route::get('/ping', fn () => response()->json(['ok' => true, 'time' => now()->toIso8601String()]));
Route::post('/login', [AuthController::class, 'login']);

// Protected routes
Route::middleware('auth:sanctum')->group(function () {

    // Auth
    Route::post('/first-login', [AuthController::class, 'firstLogin']);
    Route::get('/me', [AuthController::class, 'me']);
    Route::put('/profile', [AuthController::class, 'updateProfile']);
    /** POST يدعم رفع الملفات؛ PUT مع multipart لا يملأ $_FILES في PHP */
    Route::post('/profile', [AuthController::class, 'updateProfile']);
    Route::post('/logout', [AuthController::class, 'logout']);

    // Dashboard
    Route::get('/dashboard', [DashboardController::class, 'index']);
    Route::get('/leaderboard', [DashboardController::class, 'leaderboard']);
    Route::get('/reports', [DashboardController::class, 'reports']);

    // Notifications (all roles)
    Route::get('/notifications', [NotificationController::class, 'index']);
    Route::patch('/notifications/{notification}/read', [NotificationController::class, 'markAsRead']);
    Route::patch('/notifications/read-all', [NotificationController::class, 'markAllAsRead']);

    // Salary info (montir sees own)
    Route::get('/my-salary', [SalaryPaymentController::class, 'mySalary']);

    // Notes (all roles)
    Route::get('/notes/assignable-users', [NoteController::class, 'assignableUsers']);
    Route::apiResource('notes', NoteController::class)->only(['index', 'store', 'update', 'destroy']);

    // Tasks (all roles, filtered by role internally)
    Route::get('/tasks/stats', [TaskController::class, 'stats']);
    Route::get('/tasks/tracking', [TaskController::class, 'tracking'])->middleware('role:super_admin,receptionist,montir');
    Route::get('/tasks', [TaskController::class, 'index']);
    Route::get('/tasks/{task}', [TaskController::class, 'show']);
    Route::patch('/tasks/{task}', [TaskController::class, 'update']);
    Route::post('/tasks/{task}/transfer-request', [TaskController::class, 'requestTransfer']);
    Route::delete('/tasks/{task}', [TaskController::class, 'destroy']);

    Route::middleware('role:super_admin,receptionist')->group(function () {
        Route::get('/task-transfers', [TaskController::class, 'pendingTransfers']);
        Route::post('/task-transfers/{transfer}/approve', [TaskController::class, 'approveTransfer']);
        Route::post('/task-transfers/{transfer}/reject', [TaskController::class, 'rejectTransfer']);
    });

    // Categories (read for all, CUD for admin)
    Route::get('/categories', [CategoryController::class, 'index']);
    Route::get('/categories/{category}', [CategoryController::class, 'show']);

    // Packages (read for all, CUD for admin)
    Route::get('/packages', [App\Http\Controllers\Api\PackageController::class, 'index']);
    Route::get('/packages/{package}', [App\Http\Controllers\Api\PackageController::class, 'show']);

    // Bookings — قراءة لكل الموظفين (بما فيهم المونتير)
    Route::get('/bookings/stats', [BookingController::class, 'stats']);
    Route::get('/bookings', [BookingController::class, 'index']);
    Route::get('/bookings/{booking}', [BookingController::class, 'show']);

    // Admin & Receptionist routes
    Route::middleware('role:super_admin,receptionist')->group(function () {
        // Clients
        Route::apiResource('clients', ClientController::class);
        Route::post('clients/{client}', [ClientController::class, 'update']);
        Route::post('clients/{client}/pay-debt', [ClientController::class, 'payDebt']);
        
        // Client Packages
        Route::get('/client-packages', [App\Http\Controllers\Api\ClientPackageController::class, 'index']);
        Route::post('/client-packages', [App\Http\Controllers\Api\ClientPackageController::class, 'store']);
        Route::patch('/client-packages/{clientPackage}/payment', [App\Http\Controllers\Api\ClientPackageController::class, 'updatePayment']);
        Route::put('/client-packages/{clientPackage}', [App\Http\Controllers\Api\ClientPackageController::class, 'update']);
        Route::delete('/client-packages/{clientPackage}', [App\Http\Controllers\Api\ClientPackageController::class, 'destroy']);

        // Bookings — إضافة وتعديل (استقبال ومدير النظام)
        Route::post('/bookings/check-conflict', [BookingController::class, 'checkConflict']);
        Route::post('/bookings/{booking}/confirm', [BookingController::class, 'confirm']);
        Route::post('/bookings/{booking}/complete', [BookingController::class, 'complete']);
        Route::post('/bookings', [BookingController::class, 'store']);
        Route::put('/bookings/{booking}', [BookingController::class, 'update']);
        Route::patch('/bookings/{booking}', [BookingController::class, 'update']);
        Route::delete('/bookings/{booking}', [BookingController::class, 'destroy']);

        // Sessions
        Route::get('/sessions/stats', [SessionController::class, 'stats']);
        Route::apiResource('sessions', SessionController::class);
        Route::post('/sessions/{session}/request-delete', [DeletionRequestController::class, 'requestSessionDeletion']);
    });

    // Admin-only routes
    Route::middleware('role:super_admin')->group(function () {
        // User management
        Route::apiResource('users', UserController::class);
        Route::post('users/{user}', [UserController::class, 'update']);
        Route::post('users/{user}/impersonate', [UserController::class, 'impersonate']);

        // Salary payments
        Route::get('/salary-payments/stats', [SalaryPaymentController::class, 'stats']);
        Route::post('/salary-payments/generate', [SalaryPaymentController::class, 'generateMonthly']);
        Route::apiResource('salary-payments', SalaryPaymentController::class);

        // Category management (CUD)
        Route::post('/categories', [CategoryController::class, 'store']);
        Route::put('/categories/{category}', [CategoryController::class, 'update']);
        Route::delete('/categories/{category}', [CategoryController::class, 'destroy']);

        // Deletion Requests
        Route::get('/deletion-requests', [DeletionRequestController::class, 'index']);
        Route::patch('/deletion-requests/{deletionRequest}', [DeletionRequestController::class, 'update']);
        // Packages (CUD)
        Route::post('/packages', [App\Http\Controllers\Api\PackageController::class, 'store']);
        Route::put('/packages/{package}', [App\Http\Controllers\Api\PackageController::class, 'update']);
        Route::delete('/packages/{package}', [App\Http\Controllers\Api\PackageController::class, 'destroy']);

        // Expenses
        Route::get('/expenses/stats', [\App\Http\Controllers\ExpenseController::class, 'stats']);
        Route::apiResource('expenses', \App\Http\Controllers\ExpenseController::class);
    });
});
