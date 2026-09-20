<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\DeletionRequest;
use App\Models\Session;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class DeletionRequestController extends Controller
{
    public function requestSessionDeletion(Request $request, Session $session): JsonResponse
    {
        // Check if there's already a pending request
        $existing = DeletionRequest::where('session_id', $session->id)->where('status', 'pending')->first();
        if ($existing) {
            return response()->json([
                'message' => 'يوجد طلب حذف مبدئي لهذه الجلسة بالفعل في انتظار الموافقة.',
            ], 400);
        }

        DeletionRequest::create([
            'session_id' => $session->id,
            'requested_by' => $request->user()->id,
            'status' => 'pending',
        ]);

        return response()->json([
            'message' => 'تم ارسال الطلب وسيتم الرد عليه في اقرب وقت',
        ], 201);
    }

    public function index(Request $request): JsonResponse
    {
        // For super admin
        $requests = DeletionRequest::with(['session.client', 'requestedBy'])
            ->orderByRaw("FIELD(status, 'pending', 'approved', 'rejected')")
            ->orderBy('created_at', 'desc')
            ->paginate(20);

        return response()->json($requests);
    }

    public function update(Request $request, DeletionRequest $deletionRequest): JsonResponse
    {
        $request->validate([
            'status' => 'required|in:approved,rejected',
        ]);

        $deletionRequest->update([
            'status' => $request->status,
        ]);

        if ($request->status === 'approved') {
            // Delete the related session
            if ($deletionRequest->session) {
                $deletionRequest->session->delete();
            }
            
            return response()->json([
                'message' => 'تم الموافقة على الحذف ومسح الجلسة بنجاح.',
                'deletion_request' => null, // The record might be gone due to cascade delete
            ]);
        }

        return response()->json([
            'message' => 'تم تحديث حالة الطلب بنجاح.',
            'deletion_request' => $deletionRequest->fresh()->load(['session', 'requestedBy']),
        ]);
    }
}
