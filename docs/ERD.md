# ERD / Database Design

## Entities

### users
- `id` (PK)
- `name`
- `email` (unique)
- `password`
- `role` (`admin`, `staff`)
- timestamps

### students
- `id` (PK)
- `student_code` (unique, human ID like `23320-1`)
- `full_name`
- `full_name_kh` (nullable; from PSE page when available)
- `photo` (nullable URL)
- `course` (department)
- `school` (nullable)
- `skill` (nullable)
- `class_name` (display class/skill)
- `validity` (nullable)
- `verification_url` (approved PSE URL)
- `verification_token_hash` (SHA-256 of normalized URL, unique)
- `status` (`active`, `inactive`)
- timestamps

### attendance_sessions
- `id` (PK)
- `name`
- `session_date`
- `start_time`
- `end_time` (nullable)
- `late_after` (nullable)
- `status` (`open`, `closed`)
- `created_by` (FK -> users.id, nullable)
- timestamps

### attendances
- `id` (PK)
- `student_id` (FK -> students.id)
- `attendance_session_id` (FK -> attendance_sessions.id)
- `check_in_at`
- `check_out_at` (nullable)
- `status` (`present`, `late`, `absent`, `excused`)
- `scanned_by` (FK -> users.id, nullable)
- `verification_note` (nullable)
- timestamps

Constraints/indexes:
- UNIQUE (`student_id`, `attendance_session_id`) — prevents duplicate attendance per session.
- Indexes on session/date/status for reporting.

### activity_logs
- `id` (PK)
- `user_id` (FK -> users.id, nullable)
- `action`
- `description`
- `meta` (JSON)
- timestamps

## Relationships

- `users (1) -> (many) attendance_sessions` via `created_by`
- `users (1) -> (many) attendances` via `scanned_by`
- `users (1) -> (many) activity_logs`
- `students (1) -> (many) attendances`
- `attendance_sessions (1) -> (many) attendances`

## Attendance Flow (data)

1. QR scan sends URL to backend.
2. Backend validates URL domain/path and normalizes it.
3. Backend verifies against PSE endpoint server-side and parses confirmed fields.
4. Student is matched by `verification_token_hash` (or student_code fallback) and upserted.
5. Attendance is inserted in a transaction; unique constraint blocks duplicates.
6. Activity log records scan/verification result.
