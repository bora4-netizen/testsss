<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Student extends Model
{
    use HasFactory;

    protected $fillable = [
        'student_code',
        'full_name',
        'full_name_kh',
        'photo',
        'course',
        'class_name',
        'school',
        'skill',
        'validity',
        'verification_url',
        'verification_token_hash',
        'status',
    ];

    protected $hidden = [
        'verification_token_hash',
    ];

    public function attendances()
    {
        return $this->hasMany(Attendance::class);
    }

    public static function hashVerificationUrl(string $url): string
    {
        return hash('sha256', trim($url));
    }
}
