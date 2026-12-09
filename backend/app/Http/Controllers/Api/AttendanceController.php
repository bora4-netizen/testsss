<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\ActivityLog;
use App\Models\Attendance;
use App\Models\AttendanceSession;
use App\Models\Student;
use App\Services\PseVerificationService;
use Illuminate\Database\QueryException;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use RuntimeException;

class AttendanceController extends Controller
{
    public function index(Request $request)
    {
        $q = Attendance::query()->with([
            'student:id,student_code,full_name,full_name_kh,class_name,course,photo',
            'session:id,name,session_date,start_time,end_time,late_after',
            'scanner:id,name',
        ]);

        if ($search = $request->string('search')->trim()->toString()) {
            $q->whereHas('student', function ($s) use ($search) {
                $s->where('full_name', 'like', "%{$search}%")
                    ->orWhere('full_name_kh', 'like', "%{$search}%")
                    ->orWhere('student_code', 'like', "%{$search}%");
            });
        }
        if ($date = $request->string('date')->trim()->toString()) {
            $q->whereHas('session', fn ($s) => $s->whereDate('session_date', $date));
        }
        if ($class = $request->string('class_name')->trim()->toString()) {
            $q->whereHas('student', fn ($s) => $s->where('class_name', $class));
        }
        if ($status = $request->string('status')->trim()->toString()) {
            $q->where('status', $status);
        }
        if ($sessionId = $request->integer('attendance_session_id')) {
            $q->where('attendance_session_id', $sessionId);
        }

        return response()->json($q->orderByDesc('check_in_at')->paginate((int) $request->integer('per_page', 20)));
    }

    public function scan(Request $request, PseVerificationService $verifier)
    {
        $data = $request->validate([
            'qr_url' => ['required', 'string', 'max:1000'],
            'attendance_session_id' => ['nullable', 'integer', 'exists:attendance_sessions,id'],
            'mode' => ['nullable', Rule::in(['check_in', 'check_out'])],
        ]);

        $mode = $data['mode'] ?? 'check_in';

        try {
            $normalizedUrl = $verifier->normalizeAndValidateUrl($data['qr_url']);
        } catch (RuntimeException $e) {
            return response()->json([
                'status' => 'INVALID_QR',
                'message' => $e->getMessage(),
            ], 422);
        }

        // Resolve session
        $session = null;
        if (! empty($data['attendance_session_id'])) {
            $session = AttendanceSession::find($data['attendance_session_id']);
        } else {
            $session = AttendanceSession::open()->whereDate('session_date', now()->toDateString())
                ->orderByDesc('start_time')->first();
        }
        if (! $session) {
            return response()->json([
                'status' => 'NO_ACTIVE_SESSION',
                'message' => 'No active attendance session found. Please create or open a session first.',
            ], 422);
        }
        if ($session->status !== 'open') {
            return response()->json([
                'status' => 'SESSION_CLOSED',
                'message' => 'The selected attendance session is closed.',
            ], 422);
        }

        // Duplicate scan guard (fast precheck) - also enforced by DB unique constraint.
        $hash = Student::hashVerificationUrl($normalizedUrl);
        $existingStudent = Student::where('verification_token_hash', $hash)->first();

        if ($existingStudent) {
            $existingAttendance = Attendance::where('student_id', $existingStudent->id)
                ->where('attendance_session_id', $session->id)
                ->first();

            if ($existingAttendance && $mode === 'check_in') {
                return response()->json([
                    'status' => 'ALREADY_CHECKED_IN',
                    'message' => 'This student has already checked in for this session.',
                    'student' => $existingStudent,
                    'attendance' => $existingAttendance->load('scanner:id,name'),
                    'session' => $session,
                ], 409);
            }

            if ($existingAttendance && $mode === 'check_out') {
                if ($existingAttendance->check_out_at) {
                    return response()->json([
                        'status' => 'ALREADY_CHECKED_OUT',
                        'message' => 'This student has already checked out.',
                        'student' => $existingStudent,
                        'attendance' => $existingAttendance->load('scanner:id,name'),
                        'session' => $session,
                    ], 409);
                }
                $existingAttendance->update(['check_out_at' => now()]);
                ActivityLog::create([
                    'user_id' => $request->user()->id,
                    'action' => 'attendance.checkout',
                    'description' => "Student {$existingStudent->student_code} checked out",
                    'meta' => ['student_id' => $existingStudent->id, 'session_id' => $session->id],
                ]);
                return response()->json([
                    'status' => 'CHECKED_OUT',
                    'message' => 'Check-out recorded successfully.',
                    'student' => $existingStudent,
                    'attendance' => $existingAttendance->fresh()->load('scanner:id,name'),
                    'session' => $session,
                ]);
            }
        }

        // Verify against PSE endpoint (server-side). Never trust frontend.
        try {
            $verified = $verifier->verify($normalizedUrl);
        } catch (RuntimeException $e) {
            ActivityLog::create([
                'user_id' => $request->user()->id,
                'action' => 'attendance.verification_failed',
                'description' => 'QR verification failed',
                'meta' => ['error' => $e->getMessage(), 'url_host' => parse_url($normalizedUrl, PHP_URL_HOST)],
            ]);
            return response()->json([
                'status' => 'VERIFICATION_FAILED',
                'message' => $e->getMessage(),
            ], 422);
        }

        // Match/create local student record from verified data.
        $student = DB::transaction(function () use ($verified, $normalizedUrl, $hash) {
            $student = Student::where('verification_token_hash', $hash)->lockForUpdate()->first();
            $payload = [
                'student_code' => $verified['student_code'],
                'full_name' => $verified['full_name'],
                'full_name_kh' => $verified['full_name_kh'],
                'photo' => $verified['photo'],
                'course' => $verified['course'],
                'school' => $verified['school'],
                'skill' => $verified['skill'],
                'class_name' => $verified['class_name'],
                'validity' => $verified['validity'],
                'verification_url' => $normalizedUrl,
                'verification_token_hash' => $hash,
                'status' => 'active',
            ];

            if (! $student) {
                // Also try matching by student_code to avoid duplicates if URL changed.
                $student = Student::where('student_code', $verified['student_code'])->lockForUpdate()->first();
            }

            if ($student) {
                // Do not overwrite admin-managed status if inactive? keep active from verification.
                $student->fill($payload);
                $student->save();
            } else {
                $student = Student::create($payload);
            }

            return $student;
        });

        if ($mode === 'check_out') {
            $attendance = Attendance::where('student_id', $student->id)
                ->where('attendance_session_id', $session->id)->first();
            if (! $attendance) {
                return response()->json([
                    'status' => 'NOT_CHECKED_IN',
                    'message' => 'Student has not checked in for this session.',
                    'student' => $student,
                    'session' => $session,
                ], 422);
            }
            if ($attendance->check_out_at) {
                return response()->json([
                    'status' => 'ALREADY_CHECKED_OUT',
                    'message' => 'This student has already checked out.',
                    'student' => $student,
                    'attendance' => $attendance,
                    'session' => $session,
                ], 409);
            }
            $attendance->update(['check_out_at' => now()]);
            return response()->json([
                'status' => 'CHECKED_OUT',
                'message' => 'Check-out recorded successfully.',
                'student' => $student,
                'attendance' => $attendance->fresh()->load('scanner:id,name'),
                'session' => $session,
            ]);
        }

        // Record attendance (check-in) with DB uniqueness protection.
        try {
            $attendance = DB::transaction(function () use ($student, $session, $request) {
                $existing = Attendance::where('student_id', $student->id)
                    ->where('attendance_session_id', $session->id)
                    ->lockForUpdate()->first();
                if ($existing) {
                    return ['attendance' => $existing, 'duplicate' => true];
                }

                $now = now();
                $status = 'present';
                if ($session->late_after) {
                    $lateAfter = Carbon::parse($session->session_date->format('Y-m-d') . ' ' . $session->late_after, config('app.timezone'));
                    if ($now->greaterThan($lateAfter)) {
                        $status = 'late';
                    }
                }

                $attendance = Attendance::create([
                    'student_id' => $student->id,
                    'attendance_session_id' => $session->id,
                    'check_in_at' => $now,
                    'status' => $status,
                    'scanned_by' => $request->user()->id,
                    'verification_note' => 'Verified via PSE QR endpoint',
                ]);
                return ['attendance' => $attendance, 'duplicate' => false];
            });
        } catch (QueryException $e) {
            // Unique constraint race condition safety net.
            $existing = Attendance::where('student_id', $student->id)
                ->where('attendance_session_id', $session->id)->first();
            return response()->json([
                'status' => 'ALREADY_CHECKED_IN',
                'message' => 'This student has already checked in for this session.',
                'student' => $student,
                'attendance' => $existing,
                'session' => $session,
            ], 409);
        }

        if ($attendance['duplicate']) {
            return response()->json([
                'status' => 'ALREADY_CHECKED_IN',
                'message' => 'This student has already checked in for this session.',
                'student' => $student,
                'attendance' => $attendance['attendance']->load('scanner:id,name'),
                'session' => $session,
            ], 409);
        }

        ActivityLog::create([
            'user_id' => $request->user()->id,
            'action' => 'attendance.check_in',
            'description' => "Student {$student->student_code} checked in ({$attendance['attendance']->status})",
            'meta' => ['student_id' => $student->id, 'session_id' => $session->id, 'attendance_id' => $attendance['attendance']->id],
        ]);

        return response()->json([
            'status' => $attendance['attendance']->status === 'late' ? 'VERIFIED_LATE' : 'VERIFIED',
            'message' => $attendance['attendance']->status === 'late' ? 'Student verified and checked in (late).' : 'Student verified and attendance recorded.',
            'student' => $student->fresh(),
            'attendance' => $attendance['attendance']->load('scanner:id,name'),
            'session' => $session,
        ], 201);
    }

    public function summary(Request $request)
    {
        $date = $request->string('date')->toString() ?: now()->toDateString();
        $sessionId = $request->integer('attendance_session_id');

        $sessionsQuery = AttendanceSession::whereDate('session_date', $date);
        if ($sessionId) $sessionsQuery->where('id', $sessionId);
        $sessionIds = $sessionsQuery->pluck('id');

        $totalStudents = Student::where('status', 'active')->count();
        $present = Attendance::whereIn('attendance_session_id', $sessionIds)->whereIn('status', ['present', 'late'])->count();
        $late = Attendance::whereIn('attendance_session_id', $sessionIds)->where('status', 'late')->count();
        $absent = max($totalStudents - $present, 0);
        $rate = $totalStudents > 0 ? round(($present / $totalStudents) * 100, 1) : 0;

        $recent = Attendance::with(['student:id,student_code,full_name,class_name,photo', 'session:id,name'])
            ->whereIn('attendance_session_id', $sessionIds)
            ->orderByDesc('check_in_at')->limit(10)->get();

        // last 7 days chart
        $chart = [];
        for ($i = 6; $i >= 0; $i--) {
            $d = now()->subDays($i)->toDateString();
            $ids = AttendanceSession::whereDate('session_date', $d)->pluck('id');
            $p = Attendance::whereIn('attendance_session_id', $ids)->whereIn('status', ['present', 'late'])->count();
            $l = Attendance::whereIn('attendance_session_id', $ids)->where('status', 'late')->count();
            $chart[] = ['date' => $d, 'present' => $p, 'late' => $l, 'absent' => max($totalStudents - $p, 0)];
        }

        return response()->json([
            'date' => $date,
            'total_students' => $totalStudents,
            'present_today' => $present,
            'absent_today' => $absent,
            'late_today' => $late,
            'attendance_rate' => $rate,
            'recent' => $recent,
            'chart' => $chart,
        ]);
    }

    public function exportCsv(Request $request)
    {
        $q = Attendance::query()->with(['student', 'session', 'scanner']);
        if ($date = $request->string('date')->trim()->toString()) {
            $q->whereHas('session', fn ($s) => $s->whereDate('session_date', $date));
        }
        if ($status = $request->string('status')->trim()->toString()) {
            $q->where('status', $status);
        }
        if ($class = $request->string('class_name')->trim()->toString()) {
            $q->whereHas('student', fn ($s) => $s->where('class_name', $class));
        }
        $rows = $q->orderByDesc('check_in_at')->get();

        $filename = 'attendance_export_' . now()->format('Ymd_His') . '.csv';
        $headers = [
            'Content-Type' => 'text/csv',
            'Content-Disposition' => "attachment; filename=\"$filename\"",
        ];

        return response()->stream(function () use ($rows) {
            $out = fopen('php://output', 'w');
            fputcsv($out, ['Date', 'Session', 'Student Code', 'Student Name', 'Class', 'Status', 'Check In', 'Check Out', 'Scanned By']);
            foreach ($rows as $r) {
                fputcsv($out, [
                    optional($r->session)->session_date?->format('Y-m-d'),
                    optional($r->session)->name,
                    optional($r->student)->student_code,
                    optional($r->student)->full_name,
                    optional($r->student)->class_name,
                    $r->status,
                    optional($r->check_in_at)?->toDateTimeString(),
                    optional($r->check_out_at)?->toDateTimeString(),
                    optional($r->scanner)->name,
                ]);
            }
            fclose($out);
        }, 200, $headers);
    }
}
