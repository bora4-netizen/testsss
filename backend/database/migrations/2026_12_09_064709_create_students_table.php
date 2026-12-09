<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('students', function (Blueprint $table) {
            $table->id();
            $table->string('student_code')->unique();
            $table->string('full_name');
            $table->string('full_name_kh')->nullable();
            $table->string('photo')->nullable();
            $table->string('course')->nullable(); // department
            $table->string('class_name')->nullable(); // school/skill combined display
            $table->string('school')->nullable();
            $table->string('skill')->nullable();
            $table->string('validity')->nullable();
            $table->text('verification_url');
            $table->string('verification_token_hash', 64)->unique();
            $table->enum('status', ['active', 'inactive'])->default('active')->index();
            $table->timestamps();

            $table->index(['full_name', 'student_code']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('students');
    }
};
