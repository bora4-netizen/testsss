<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\ActivityLog;
use App\Models\Student;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class StudentController extends Controller
{
    public function index(Request $request)
    {
        $q = Student::query();

        if ($search = $request->string('search')->trim()->toString()) {
            $q->where(function ($w) use ($search) {
                $w->where('full_name', 'like', "%{$search}%")
                    ->orWhere('full_name_kh', 'like', "%{$search}%")
                    ->orWhere('student_code', 'like', "%{$search}%")
                    ->orWhere('class_name', 'like', "%{$search}%")
                    ->orWhere('course', 'like', "%{$search}%");
            });
        }
        if ($class = $request->string('class_name')->trim()->toString()) {
            $q->where('class_name', $class);
        }
        if ($status = $request->string('status')->trim()->toString()) {
            $q->where('status', $status);
        }

        $students = $q->orderBy('full_name')->paginate((int) $request->integer('per_page', 15));
        return response()->json($students);
    }

    public function show(Student $student)
    {
        $student->load(['attendances' => function ($q) {
            $q->with('session:id,name,session_date')->latest('check_in_at')->limit(20);
        }]);
        return response()->json($student);
    }

    public function store(Request $request)
    {
        $data = $request->validate([
            'student_code' => ['required', 'string', 'max:50', 'unique:students,student_code'],
            'full_name' => ['required', 'string', 'max:255'],
            'full_name_kh' => ['nullable', 'string', 'max:255'],
            'photo' => ['nullable', 'string', 'max:1000'],
            'course' => ['nullable', 'string', 'max:255'],
            'class_name' => ['nullable', 'string', 'max:255'],
            'school' => ['nullable', 'string', 'max:255'],
            'skill' => ['nullable', 'string', 'max:255'],
            'validity' => ['nullable', 'string', 'max:50'],
            'verification_url' => ['required', 'url', 'max:1000'],
            'status' => ['nullable', Rule::in(['active', 'inactive'])],
        ]);

        // Validate verification URL against approved domain.
        $parts = parse_url($data['verification_url']);
        $host = strtolower((string) ($parts['host'] ?? ''));
        $allowedHost = strtolower((string) config('services.pse.allowed_host', 'flow.psecambodia.org'));
        $allowedPrefix = (string) config('services.pse.path_prefix', '/webhook/scv');
        if (($parts['scheme'] ?? '') !== 'https' || $host !== $allowedHost || ($parts['path'] ?? '') !== $allowedPrefix) {
            return response()->json(['message' => 'Verification URL must be an approved PSE verification URL.'], 422);
        }
        parse_str($parts['query'] ?? '', $query);
        $code = $query['c'] ?? null;
        if (! is_string($code) || ! preg_match('/^[A-Za-z0-9._-]{3,64}$/', $code)) {
            return response()->json(['message' => 'Verification URL must contain a valid code.'], 422);
        }
        $normalized = 'https://' . $allowedHost . $allowedPrefix . '?c=' . rawurlencode($code);
        $data['verification_url'] = $normalized;
        $data['verification_token_hash'] = Student::hashVerificationUrl($normalized);
        $data['status'] = $data['status'] ?? 'active';

        $student = Student::create($data);
        ActivityLog::create([
            'user_id' => $request->user()->id,
            'action' => 'student.created',
            'description' => "Student {$student->student_code} created",
            'meta' => ['student_id' => $student->id],
        ]);

        return response()->json($student, 201);
    }

    public function update(Request $request, Student $student)
    {
        $data = $request->validate([
            'student_code' => ['sometimes', 'string', 'max:50', Rule::unique('students', 'student_code')->ignore($student->id)],
            'full_name' => ['sometimes', 'string', 'max:255'],
            'full_name_kh' => ['nullable', 'string', 'max:255'],
            'photo' => ['nullable', 'string', 'max:1000'],
            'course' => ['nullable', 'string', 'max:255'],
            'class_name' => ['nullable', 'string', 'max:255'],
            'school' => ['nullable', 'string', 'max:255'],
            'skill' => ['nullable', 'string', 'max:255'],
            'validity' => ['nullable', 'string', 'max:50'],
            'verification_url' => ['sometimes', 'url', 'max:1000'],
            'status' => ['nullable', Rule::in(['active', 'inactive'])],
        ]);

        if (isset($data['verification_url'])) {
            $parts = parse_url($data['verification_url']);
            $host = strtolower((string) ($parts['host'] ?? ''));
            $allowedHost = strtolower((string) config('services.pse.allowed_host', 'flow.psecambodia.org'));
            $allowedPrefix = (string) config('services.pse.path_prefix', '/webhook/scv');
            if (($parts['scheme'] ?? '') !== 'https' || $host !== $allowedHost || ($parts['path'] ?? '') !== $allowedPrefix) {
                return response()->json(['message' => 'Verification URL must be an approved PSE verification URL.'], 422);
            }
            parse_str($parts['query'] ?? '', $query);
            $code = $query['c'] ?? null;
            if (! is_string($code) || ! preg_match('/^[A-Za-z0-9._-]{3,64}$/', $code)) {
                return response()->json(['message' => 'Verification URL must contain a valid code.'], 422);
            }
            $normalized = 'https://' . $allowedHost . $allowedPrefix . '?c=' . rawurlencode($code);
            $data['verification_url'] = $normalized;
            $data['verification_token_hash'] = Student::hashVerificationUrl($normalized);
        }

        $student->update($data);
        ActivityLog::create([
            'user_id' => $request->user()->id,
            'action' => 'student.updated',
            'description' => "Student {$student->student_code} updated",
            'meta' => ['student_id' => $student->id],
        ]);

        return response()->json($student);
    }

    public function destroy(Request $request, Student $student)
    {
        $code = $student->student_code;
        $id = $student->id;
        $student->delete();
        ActivityLog::create([
            'user_id' => $request->user()->id,
            'action' => 'student.deleted',
            'description' => "Student {$code} deleted",
            'meta' => ['student_id' => $id],
        ]);
        return response()->json(['message' => 'Student deleted']);
    }
}
