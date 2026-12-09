export default function SettingsPage() {
  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Settings</h1>
        <p className="text-slate-500 text-sm">System configuration notes.</p>
      </div>
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6 space-y-4">
        <div>
          <h2 className="font-semibold text-slate-800 mb-1">PSE Verification Integration</h2>
          <p className="text-sm text-slate-600">The scanner only accepts QR URLs from the approved host <code className="bg-slate-100 px-1.5 py-0.5 rounded">flow.psecambodia.org</code> and path <code className="bg-slate-100 px-1.5 py-0.5 rounded">/webhook/scv</code>. The backend verifies the URL server-side, parses the official verification page, and only records attendance when the page contains an explicit genuine-card marker.</p>
        </div>
        <div>
          <h2 className="font-semibold text-slate-800 mb-1">Environment</h2>
          <ul className="text-sm text-slate-600 list-disc pl-5 space-y-1">
            <li><code className="bg-slate-100 px-1 rounded">PSE_VERIFICATION_ALLOWED_HOST</code> - approved verification host.</li>
            <li><code className="bg-slate-100 px-1 rounded">PSE_VERIFICATION_PATH_PREFIX</code> - allowed path.</li>
            <li><code className="bg-slate-100 px-1 rounded">FRONTEND_URL</code> - CORS allowed frontend origin.</li>
            <li>Use MySQL in production; SQLite is configured for local development convenience.</li>
          </ul>
        </div>
        <div>
          <h2 className="font-semibold text-slate-800 mb-1">Security Notes</h2>
          <ul className="text-sm text-slate-600 list-disc pl-5 space-y-1">
            <li>QR URLs are validated and rebuilt on the backend (no credential/port/host tricks).</li>
            <li>Attendance has a DB unique constraint per student per session and transaction locking.</li>
            <li>Verification tokens are stored as hashes; raw secrets are not exposed to the frontend.</li>
            <li>All scan/verification actions are written to activity logs.</li>
          </ul>
        </div>
      </div>
    </div>
  );
}
