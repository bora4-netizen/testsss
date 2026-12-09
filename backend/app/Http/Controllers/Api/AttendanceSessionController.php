<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\ActivityLog;
use App\Models\AttendanceSession;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class AttendanceSessionController extends Controller
{
    public function index(Request $request)
    {
        $q = AttendanceSession::query()->withCount('attendances');
        if ($status = $request->string('status')->trim()->toString()) {
            $q->where('status', $status);
        }
        if ($date = $request->string('date')->trim()->toString()) {
            $q->whereDate('session_date', $date);
        }
        return response()->json($q->orderByDesc('session_date')->orderByDesc('start_time')->paginate(20));
    }

    public function store(Request $request)
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'session_date' => ['required', 'date'],
            'start_time' => ['required', 'date_format:H:i'],
            'end_time' => ['nullable', 'date_format:H:i', 'after:start_time'],
            'late_after' => ['nullable', 'date_format:H:i'],
            'status' => ['nullable', Rule::in(['open', 'closed'])],
        ]);
        $data['created_by'] = $request->user()->id;
        $data['status'] = $data['status'] ?? 'open';
        $session = AttendanceSession::create($data);
        ActivityLog::create([
            'user_id' => $request->user()->id,
            'action' => 'session.created',
            'description' => "Session {$session->name} created",
            'meta' => ['session_id' => $session->id],
        ]);
        return response()->json($session, 201);
    }

    public function show(AttendanceSession $attendanceSession)
    {
        $attendanceSession->loadCount('attendances');
        return response()->json($attendanceSession);
    }

    public function update(Request $request, AttendanceSession $attendanceSession)
    {
        $data = $request->validate([
            'name' => ['sometimes', 'string', 'max:255'],
            'session_date' => ['sometimes', 'date'],
            'start_time' => ['sometimes', 'date_format:H:i'],
            'end_time' => ['nullable', 'date_format:H:i'],
            'late_after' => ['nullable', 'date_format:H:i'],
            'status' => ['nullable', Rule::in(['open', 'closed'])],
        ]);
        $attendanceSession->update($data);
        ActivityLog::create([
            'user_id' => $request->user()->id,
            'action' => 'session.updated',
            'description' => "Session {$attendanceSession->name} updated",
            'meta' => ['session_id' => $attendanceSession->id],
        ]);
        return response()->json($attendanceSession);
    }

    public function destroy(Request $request, AttendanceSession $attendanceSession)
    {
        $id = $attendanceSession->id;
        $name = $attendanceSession->name;
        $attendanceSession->delete();
        ActivityLog::create([
            'user_id' => $request->user()->id,
            'action' => 'session.deleted',
            'description' => "Session {$name} deleted",
            'meta' => ['session_id' => $id],
        ]);
        return response()->json(['message' => 'Session deleted']);
    }

    public function active()
    {
        $session = AttendanceSession::open()->whereDate('session_date', now()->toDateString())
            ->orderByDesc('start_time')->first();
        if (! $session) {
            $session = AttendanceSession::open()->orderByDesc('session_date')->orderByDesc('start_time')->first();
        }
        return response()->json(['session' => $session]);
    }
}
