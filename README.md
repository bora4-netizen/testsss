# Student QR Code Attendance Management System (PSE)

A full-stack attendance system that scans existing PSE student ID QR codes, verifies them server-side against the official PSE verification endpoint, and records attendance.

## What was inspected (important integration finding)

The sample QR URL was inspected:

- `https://flow.psecambodia.org/webhook/scv?c=23320-1.5c4d7465`

Findings:
- The endpoint returns an **HTML verification page** (not JSON) with `Content-Type: text/html`.
- The page contains explicit genuine-card markers: `status ok` / `ប័ណ្ណត្រឹមត្រូវ · Genuine card`.
- Available fields on the page: Khmer name, English name, Student ID, Department, School, Skill, Validity, and a photo at `/webhook/scvp?c=...` (same host).
- Server-side fetch works (no browser-only requirement observed).
- No API auth was observed for this public verification page, but it is a webhook-style endpoint; treat it as external and configurable.

**Integration decision:** the backend validates the URL is on the approved host/path, fetches the page server-side, and only marks a student verified when explicit genuine markers are present. It parses the displayed fields defensively. It **does not** trust frontend-supplied student data and **does not** mark verified based only on URL format.

If PSE provides an official JSON/API endpoint later, set/replace the integration in `backend/app/Services/PseVerificationService.php` (single service, isolated). If the endpoint requires auth/IP allowlisting, add credentials in `.env` and document them (do not hardcode secrets).

## Stack

- **Frontend:** React + Vite, JavaScript, Tailwind CSS, React Router, Axios, `html5-qrcode`, Recharts, Lucide React
- **Backend:** Laravel (PHP) REST API, Sanctum auth
- **Database:** MySQL (production) / SQLite (local dev default)

## Project structure

```text
backend/   # Laravel API
frontend/  # React app
docs/ERD.md
```

## Features implemented

- Admin/staff login, Sanctum token auth, role-based permissions, logout
- Dashboard stats (total/present/absent/late/rate), recent records, 7-day chart
- QR scanner page (camera + manual URL fallback), duplicate-scan guard, success/error feedback
- Server-side PSE URL validation + verification + student upsert
- Attendance check-in/check-out, late detection, duplicate prevention (DB unique + transaction)
- Student management (CRUD, search, profile, stores existing verification URL)
- Attendance records with filters + CSV export
- Attendance sessions management
- Reports (daily summary + 7-day chart + CSV export)
- User management (admin)
- Activity logs for auth/scans/CRUD

## Database / ERD

See [`docs/ERD.md`](docs/ERD.md).

Key rule: `attendances` has a unique constraint on (`student_id`, `attendance_session_id`).

## Setup

### Prerequisites
- PHP 8.2+ (8.3/8.4 recommended), Composer
- Node.js 18+
- MySQL 8+ (or use SQLite for local dev)

### 1. Backend

```bash
cd backend
cp .env.example .env   # or edit .env
composer install
php artisan key:generate
```

Configure DB in `backend/.env`:

**SQLite (quick local default):**
```env
DB_CONNECTION=sqlite
# DB_DATABASE=/absolute/path/to/backend/database/database.sqlite
```

**MySQL:**
```env
DB_CONNECTION=mysql
DB_HOST=127.0.0.1
DB_PORT=3306
DB_DATABASE=qr_attendance
DB_USERNAME=your_user
DB_PASSWORD=your_password
```

Then run:

```bash
php artisan migrate:fresh --seed
php artisan serve
```

API runs at `http://localhost:8000`.

### 2. Frontend

```bash
cd frontend
npm install
npm run dev
```

App runs at `http://localhost:5173`.

The frontend uses `VITE_API_BASE_URL` (`frontend/.env`). Default: `http://localhost:8000/api`.

## Demo accounts

- Admin: `admin@pse.edu.kh` / `password`
- Staff: `staff@pse.edu.kh` / `password`

## QR scan flow

1. Staff logs in.
2. Opens QR Scanner and selects an open attendance session.
3. Scans student ID QR (or pastes URL).
4. Frontend sends URL to `POST /api/attendance/scan`.
5. Backend validates approved PSE domain/path and normalizes URL.
6. Backend fetches verification page server-side and confirms genuine markers.
7. Backend matches/upserts local student by verification hash/code.
8. Backend checks session and duplicate attendance (transaction + unique constraint).
9. Attendance is recorded (present/late based on `late_after`).
10. API returns student + attendance result; UI shows VERIFIED / ALREADY CHECKED IN / INVALID / VERIFICATION FAILED.

## Security notes

- Never trust frontend student identity data; verification is server-side.
- QR URL allowlist: HTTPS + `flow.psecambodia.org` + `/webhook/scv` + valid `c` code.
- URL rebuilt to strip unexpected params/fragments; credentials/ports rejected (SSRF hardening).
- Verification token stored as SHA-256 hash.
- Sanctum auth + role middleware.
- Duplicate attendance prevented by DB unique constraint and transactions.
- Activity logs for audit trail.

## Main API endpoints

- `POST /api/login`, `POST /api/logout`, `GET /api/me`
- `GET /api/dashboard/summary`
- `POST /api/attendance/scan`
- `GET /api/attendances`, `GET /api/attendances/export`
- `CRUD /api/attendance-sessions` + `GET /api/attendance-sessions/active`
- `CRUD /api/students`
- `CRUD /api/users` (admin)

## Tests / verification performed

- Laravel migrations + seed run successfully.
- Frontend production build succeeds (`npm run build`).
- PHP syntax checks pass for key backend files.
- Live PSE sample URL inspected and parsing logic based on actual response.

## Notes

- The real PSE endpoint currently returns HTML. The parser is defensive; if PSE changes page structure, update `PseVerificationService`.
- For MySQL production, ensure the PHP MySQL PDO extension is installed (`pdo_mysql`).
- If camera access is unavailable on desktop, use the manual URL entry field on the scanner page.
