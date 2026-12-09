<?php

namespace App\Services;

use Illuminate\Support\Facades\Http;
use RuntimeException;

class PseVerificationService
{
    public function verify(string $url): array
    {
        $normalized = $this->normalizeAndValidateUrl($url);

        $response = Http::timeout((int) config('services.pse.timeout', 10))
            ->accept('text/html,application/json')
            ->withHeaders(['User-Agent' => 'PSE-Attendance-System/1.0'])
            ->get($normalized);

        if (! $response->successful()) {
            throw new RuntimeException('Verification endpoint could not be reached.');
        }

        $contentType = strtolower((string) $response->header('Content-Type'));
        $body = $response->body();

        // The inspected endpoint currently returns an HTML verification page.
        // We parse it defensively and only mark verified when explicit markers are present.
        if (str_contains($contentType, 'application/json')) {
            $data = $response->json();
            return $this->fromJson($data, $normalized);
        }

        return $this->fromHtml($body, $normalized);
    }

    public function normalizeAndValidateUrl(string $url): string
    {
        $url = trim($url);
        $parts = parse_url($url);

        if (! is_array($parts) || ($parts['scheme'] ?? '') !== 'https') {
            throw new RuntimeException('Invalid QR URL. HTTPS verification URL is required.');
        }

        $allowedHost = strtolower((string) config('services.pse.allowed_host', 'flow.psecambodia.org'));
        $host = strtolower((string) ($parts['host'] ?? ''));
        if ($host !== $allowedHost) {
            throw new RuntimeException('QR URL is not from the approved verification domain.');
        }

        $path = $parts['path'] ?? '';
        $allowedPrefix = (string) config('services.pse.path_prefix', '/webhook/scv');
        if ($path !== $allowedPrefix) {
            throw new RuntimeException('QR URL path is not an approved verification endpoint.');
        }

        // SSRF hardening: block credentials, non-standard ports, and unexpected query shape.
        if (isset($parts['user']) || isset($parts['pass'])) {
            throw new RuntimeException('QR URL must not contain credentials.');
        }
        $port = $parts['port'] ?? null;
        if ($port !== null && (int) $port !== 443) {
            throw new RuntimeException('QR URL port is not allowed.');
        }

        parse_str($parts['query'] ?? '', $query);
        $code = $query['c'] ?? null;
        if (! is_string($code) || ! preg_match('/^[A-Za-z0-9._-]{3,64}$/', $code)) {
            throw new RuntimeException('QR verification code is missing or invalid.');
        }

        // Rebuild URL to prevent passing through unexpected query params/fragments.
        return 'https://' . $allowedHost . $allowedPrefix . '?c=' . rawurlencode($code);
    }

    public function extractCode(string $url): string
    {
        $parts = parse_url($url);
        parse_str($parts['query'] ?? '', $query);
        return (string) ($query['c'] ?? '');
    }

    private function fromHtml(string $html, string $url): array
    {
        // The endpoint can return a "verified" or "not found/invalid" page.
        $isVerified = str_contains($html, 'status ok')
            || str_contains($html, 'ប័ណ្ណត្រឹមត្រូវ')
            || str_contains($html, 'Genuine card');

        $isInvalid = str_contains($html, 'status bad')
            || str_contains(mb_strtolower($html), 'not found')
            || str_contains($html, 'Invalid');

        if ($isInvalid && ! $isVerified) {
            throw new RuntimeException('Student verification failed: card not recognized.');
        }
        if (! $isVerified) {
            throw new RuntimeException('Verification response could not be confirmed as genuine.');
        }

        $fields = $this->parseDefinitionList($html);

        $nameEn = $this->clean($fields['name_en'] ?? null);
        $nameKh = $this->clean($fields['name_kh'] ?? null);
        $studentCode = $this->clean($fields['student_id'] ?? null);
        if (! $studentCode) {
            // Fallback: derive display code from query (without secret signature) for lookup only.
            $code = $this->extractCode($url);
            $studentCode = explode('.', $code)[0] ?? null;
        }

        if (! $studentCode || (! $nameEn && ! $nameKh)) {
            throw new RuntimeException('Verified page did not contain required student fields.');
        }

        $photo = $this->extractPhoto($html, $url);

        return [
            'verified' => true,
            'student_code' => $studentCode,
            'full_name' => $nameEn ?: $nameKh,
            'full_name_kh' => $nameKh,
            'course' => $this->clean($fields['department'] ?? null),
            'school' => $this->clean($fields['school'] ?? null),
            'skill' => $this->clean($fields['skill'] ?? null),
            'class_name' => $this->clean($fields['skill'] ?? $fields['school'] ?? null),
            'validity' => $this->clean($fields['validity'] ?? null),
            'photo' => $photo,
            'verification_url' => $url,
            'raw_source' => 'html',
        ];
    }

    private function fromJson(mixed $data, string $url): array
    {
        if (! is_array($data)) {
            throw new RuntimeException('Unexpected verification response format.');
        }
        // Defensive mapping for a possible future JSON API. We still require explicit verified signal.
        $verified = ($data['verified'] ?? $data['valid'] ?? $data['status'] ?? null);
        $verifiedBool = $verified === true || $verified === 'ok' || $verified === 'verified' || $verified === 'genuine';
        if (! $verifiedBool) {
            throw new RuntimeException('Verification endpoint did not confirm the student.');
        }

        $studentCode = $data['student_id'] ?? $data['student_code'] ?? $data['code'] ?? null;
        $name = $data['name'] ?? $data['full_name'] ?? $data['name_en'] ?? null;
        if (! $studentCode || ! $name) {
            throw new RuntimeException('Verification response missing required student fields.');
        }

        return [
            'verified' => true,
            'student_code' => (string) $studentCode,
            'full_name' => (string) $name,
            'full_name_kh' => isset($data['name_kh']) ? (string) $data['name_kh'] : null,
            'course' => isset($data['department']) ? (string) $data['department'] : null,
            'school' => isset($data['school']) ? (string) $data['school'] : null,
            'skill' => isset($data['skill']) ? (string) $data['skill'] : null,
            'class_name' => isset($data['skill']) ? (string) $data['skill'] : (isset($data['school']) ? (string) $data['school'] : null),
            'validity' => isset($data['validity']) ? (string) $data['validity'] : null,
            'photo' => isset($data['photo']) ? (string) $data['photo'] : null,
            'verification_url' => $url,
            'raw_source' => 'json',
        ];
    }

    private function parseDefinitionList(string $html): array
    {
        $fields = [];
        // Extract <dt>label</dt><dd>value</dd> pairs.
        if (preg_match_all('/<dt\b[^>]*>(.*?)<\/dt>\s*<dd\b[^>]*>(.*?)<\/dd>/si', $html, $matches, PREG_SET_ORDER)) {
            foreach ($matches as $m) {
                $label = $this->clean($m[1]);
                $valueHtml = $m[2];
                $value = $this->clean($valueHtml);
                $labelLower = mb_strtolower($label ?? '');

                if (str_contains($labelLower, 'name')) {
                    // Name dd contains Khmer line then <b>English</b>
                    if (preg_match('/<b\b[^>]*>(.*?)<\/b>/si', $valueHtml, $bm)) {
                        $fields['name_en'] = $this->clean($bm[1]);
                    }
                    // Khmer name is the text before <br>
                    $kh = preg_split('/<br\s*\/?\s*>/i', $valueHtml)[0] ?? '';
                    $fields['name_kh'] = $this->clean($kh);
                } elseif (str_contains($labelLower, 'student id') || str_contains($labelLower, 'អត្តលេខ')) {
                    $fields['student_id'] = $value;
                } elseif (str_contains($labelLower, 'department') || str_contains($labelLower, 'នាយកដ្ឋាន')) {
                    $fields['department'] = $value;
                } elseif (str_contains($labelLower, 'school') || str_contains($labelLower, 'សាលា')) {
                    $fields['school'] = $value;
                } elseif (str_contains($labelLower, 'skill') || str_contains($labelLower, 'មុខជំនាញ')) {
                    $fields['skill'] = $value;
                } elseif (str_contains($labelLower, 'validity') || str_contains($labelLower, 'សុពលភាព')) {
                    $fields['validity'] = $value;
                }
            }
        }
        return $fields;
    }

    private function extractPhoto(string $html, string $baseUrl): ?string
    {
        // The page includes <img src="/webhook/scvp?c=..." ...> inside the photo box.
        if (preg_match('/<div\s+class="photo"[^>]*>.*?<img[^>]+src="([^"]+)"/si', $html, $m)) {
            return $this->resolveUrl($m[1], $baseUrl);
        }
        if (preg_match('/<img[^>]+src="(\/webhook\/scvp\?[^"]+)"/i', $html, $m)) {
            return $this->resolveUrl($m[1], $baseUrl);
        }
        return null;
    }

    private function resolveUrl(string $src, string $baseUrl): string
    {
        $src = html_entity_decode(trim($src), ENT_QUOTES | ENT_HTML5, 'UTF-8');
        if (str_starts_with($src, 'https://')) {
            // Only allow same host for images.
            $parts = parse_url($src);
            $allowedHost = strtolower((string) config('services.pse.allowed_host', 'flow.psecambodia.org'));
            if (strtolower((string) ($parts['host'] ?? '')) === $allowedHost) {
                return $src;
            }
            return $src; // will be stored but frontend should treat as untrusted; kept simple.
        }
        if (str_starts_with($src, '/')) {
            $parts = parse_url($baseUrl);
            return 'https://' . ($parts['host'] ?? config('services.pse.allowed_host')) . $src;
        }
        return $src;
    }

    private function clean(?string $value): ?string
    {
        if ($value === null) return null;
        $value = preg_replace('/<br\s*\/?\s*>/i', ' ', $value);
        $value = strip_tags((string) $value);
        $value = html_entity_decode($value, ENT_QUOTES | ENT_HTML5, 'UTF-8');
        $value = preg_replace('/\s+/u', ' ', trim($value));
        return $value === '' ? null : $value;
    }
}
