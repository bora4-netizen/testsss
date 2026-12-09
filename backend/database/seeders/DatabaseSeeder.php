<?php

namespace Database\Seeders;

use App\Models\AttendanceSession;
use App\Models\Student;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        User::updateOrCreate(
            ['email' => 'admin@pse.edu.kh'],
            ['name' => 'System Admin', 'password' => Hash::make('password'), 'role' => 'admin']
        );

        User::updateOrCreate(
            ['email' => 'staff@pse.edu.kh'],
            ['name' => 'Front Desk Staff', 'password' => Hash::make('password'), 'role' => 'staff']
        );

        $students = [
            [
                'student_code' => '23320-1',
                'full_name' => 'CHAK BORA',
                'full_name_kh' => 'ចក់ បូរ៉ា',
                'course' => 'វិទ្យាស្ថាន ប៉េ​ អេស អឺ',
                'school' => 'សាលាពាណិជ្ជសាស្ត្រ (SoB)',
                'skill' => 'WMAD',
                'class_name' => 'WMAD',
                'validity' => '2025-2027',
                'verification_url' => 'https://flow.psecambodia.org/webhook/scv?c=23320-1.5c4d7465',
                'photo' => 'https://flow.psecambodia.org/webhook/scvp?c=23320-1.5c4d7465',
                'status' => 'active',
            ],
            [
                'student_code' => '24001-1',
                'full_name' => 'SOK SREYNEANG',
                'full_name_kh' => 'សុខ ស្រីនាង',
                'course' => 'វិទ្យាស្ថាន ប៉េ​ អេស អឺ',
                'school' => 'សាលាពាណិជ្ជសាស្ត្រ (SoB)',
                'skill' => 'WMAD',
                'class_name' => 'WMAD',
                'validity' => '2025-2027',
                'verification_url' => 'https://flow.psecambodia.org/webhook/scv?c=24001-1.sampletoken',
                'photo' => null,
                'status' => 'active',
            ],
            [
                'student_code' => '24002-1',
                'full_name' => 'MEAS DAVID',
                'full_name_kh' => 'មាស ដាវីដ',
                'course' => 'វិទ្យាស្ថាន ប៉េ​ អេស អឺ',
                'school' => 'សាលាពាណិជ្ជសាស្ត្រ (SoB)',
                'skill' => 'Accounting',
                'class_name' => 'Accounting',
                'validity' => '2025-2027',
                'verification_url' => 'https://flow.psecambodia.org/webhook/scv?c=24002-1.sampletoken',
                'photo' => null,
                'status' => 'active',
            ],
        ];

        foreach ($students as $s) {
            $s['verification_token_hash'] = Student::hashVerificationUrl($s['verification_url']);
            Student::updateOrCreate(['student_code' => $s['student_code']], $s);
        }

        AttendanceSession::updateOrCreate(
            ['name' => 'Morning Class', 'session_date' => now()->toDateString()],
            [
                'start_time' => '07:30',
                'end_time' => '11:30',
                'late_after' => '08:00',
                'status' => 'open',
                'created_by' => 1,
            ]
        );
    }
}
