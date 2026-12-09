<?php

use App\Http\Controllers\Api\AttendanceController;
use App\Http\Controllers\Api\AttendanceSessionController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\StudentController;
use App\Http\Controllers\Api\UserController;
use Illuminate\Support\Facades\Route;

Route::post('/login', [AuthController::class, 'login']);

Route::middleware('auth:sanctum')->group(function () {
    Route::post('/logout', [AuthController::class, 'logout']);
    Route::get('/me', [AuthController::class, 'me']);

    Route::get('/dashboard/summary', [AttendanceController::class, 'summary']);

    // Attendance scanning - staff & admin
    Route::post('/attendance/scan', [AttendanceController::class, 'scan']);
    Route::get('/attendances', [AttendanceController::class, 'index']);
    Route::get('/attendances/export', [AttendanceController::class, 'exportCsv']);

    Route::get('/attendance-sessions/active', [AttendanceSessionController::class, 'active']);
    Route::apiResource('attendance-sessions', AttendanceSessionController::class);

    Route::apiResource('students', StudentController::class);

    // Admin only
    Route::middleware('role:admin')->group(function () {
        Route::apiResource('users', UserController::class)->except(['show']);
    });
});
