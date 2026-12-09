import { useEffect, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import client from '../api/client';
import { Camera, CameraOff, CheckCircle2, XCircle, AlertTriangle, Clock, RefreshCw } from 'lucide-react';

const STATUS_STYLES = {
  VERIFIED: { bg: 'bg-emerald-50 border-emerald-200', text: 'text-emerald-700', icon: CheckCircle2, label: 'VERIFIED' },
  VERIFIED_LATE: { bg: 'bg-amber-50 border-amber-200', text: 'text-amber-700', icon: Clock, label: 'VERIFIED (LATE)' },
  ALREADY_CHECKED_IN: { bg: 'bg-amber-50 border-amber-200', text: 'text-amber-700', icon: AlertTriangle, label: 'ALREADY CHECKED IN' },
  ALREADY_CHECKED_OUT: { bg: 'bg-amber-50 border-amber-200', text: 'text-amber-700', icon: AlertTriangle, label: 'ALREADY CHECKED OUT' },
  CHECKED_OUT: { bg: 'bg-blue-50 border-blue-200', text: 'text-blue-700', icon: CheckCircle2, label: 'CHECKED OUT' },
  INVALID_QR: { bg: 'bg-red-50 border-red-200', text: 'text-red-700', icon: XCircle, label: 'INVALID QR' },
  VERIFICATION_FAILED: { bg: 'bg-red-50 border-red-200', text: 'text-red-700', icon: XCircle, label: 'VERIFICATION FAILED' },
  NO_ACTIVE_SESSION: { bg: 'bg-red-50 border-red-200', text: 'text-red-700', icon: XCircle, label: 'NO ACTIVE SESSION' },
  SESSION_CLOSED: { bg: 'bg-red-50 border-red-200', text: 'text-red-700', icon: XCircle, label: 'SESSION CLOSED' },
  NOT_CHECKED_IN: { bg: 'bg-red-50 border-red-200', text: 'text-red-700', icon: XCircle, label: 'NOT CHECKED IN' },
  ERROR: { bg: 'bg-red-50 border-red-200', text: 'text-red-700', icon: XCircle, label: 'ERROR' },
};

function beep(success = true) {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.connect(g); g.connect(ctx.destination);
    o.frequency.value = success ? 880 : 220;
    g.gain.value = 0.08;
    o.start();
    setTimeout(() => { o.stop(); ctx.close(); }, success ? 140 : 260);
  } catch { /* ignore */ }
}

export default function ScannerPage() {
  const scannerRef = useRef(null);
  const html5QrRef = useRef(null);
  const runningRef = useRef(false);
  const lastScanRef = useRef({ text: '', at: 0 });
  const [scanning, setScanning] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [sessions, setSessions] = useState([]);
  const [sessionId, setSessionId] = useState('');
  const [mode, setMode] = useState('check_in');
  const [manualUrl, setManualUrl] = useState('');

  useEffect(() => {
    client.get('/attendance-sessions', { params: { status: 'open' } })
      .then(r => {
        const list = r.data.data || r.data || [];
        setSessions(list);
        if (list.length > 0) setSessionId(String(list[0].id));
      }).catch(() => {});
    return () => { stopScanner(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const startScanner = async () => {
    setError('');
    try {
      const html5Qr = new Html5Qrcode('qr-reader');
      html5QrRef.current = html5Qr;
      await html5Qr.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 260, height: 260 }, aspectRatio: 1.0 },
        onScanSuccess,
        () => {}
      );
      runningRef.current = true;
      setScanning(true);
    } catch (e) {
      setError('Could not start camera. Please allow camera permission or use manual URL entry. ' + (e?.message || ''));
      setScanning(false);
    }
  };

  const stopScanner = async () => {
    const inst = html5QrRef.current;
    if (inst && runningRef.current) {
      try { await inst.stop(); await inst.clear(); } catch { /* ignore */ }
    }
    runningRef.current = false;
    setScanning(false);
  };

  const onScanSuccess = async (decodedText) => {
    const now = Date.now();
    if (processing) return;
    // prevent duplicate rapid scans of same code
    if (lastScanRef.current.text === decodedText && now - lastScanRef.current.at < 5000) return;
    lastScanRef.current = { text: decodedText, at: now };
    await submitScan(decodedText);
  };

  const submitScan = async (url) => {
    if (!url?.trim()) return;
    setProcessing(true);
    setError('');
    try {
      const payload = { qr_url: url.trim(), mode };
      if (sessionId) payload.attendance_session_id = Number(sessionId);
      const res = await client.post('/attendance/scan', payload);
      setResult(res.data);
      beep(true);
    } catch (err) {
      const data = err.response?.data;
      if (data?.status) {
        setResult(data);
        beep(data.status === 'VERIFIED' || data.status === 'VERIFIED_LATE' || data.status === 'CHECKED_OUT');
      } else {
        setResult({ status: 'ERROR', message: data?.message || 'Scan failed. Please try again.' });
        beep(false);
      }
    } finally {
      setProcessing(false);
    }
  };

  const reset = () => { setResult(null); setError(''); lastScanRef.current = { text: '', at: 0 }; };
  const statusMeta = result ? (STATUS_STYLES[result.status] || STATUS_STYLES.ERROR) : null;
  const StatusIcon = statusMeta?.icon;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">QR Scanner</h1>
        <p className="text-slate-500 text-sm">Scan an existing student ID card to verify and record attendance.</p>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Attendance Session</label>
              <select value={sessionId} onChange={e => setSessionId(e.target.value)}
                className="w-full px-3 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500">
                <option value="">Auto (today's open session)</option>
                {sessions.map(s => <option key={s.id} value={s.id}>{s.name} — {s.session_date}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Scan Mode</label>
              <select value={mode} onChange={e => setMode(e.target.value)}
                className="w-full px-3 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500">
                <option value="check_in">Check In</option>
                <option value="check_out">Check Out</option>
              </select>
            </div>
          </div>

          <div className="rounded-xl bg-slate-900 overflow-hidden relative" style={{minHeight: 320}}>
            <div id="qr-reader" ref={scannerRef} className="w-full" />
            {!scanning && (
              <div className="absolute inset-0 flex flex-col items-center justify-center text-slate-300 gap-3">
                <Camera className="w-12 h-12 opacity-60" />
                <p className="text-sm">Camera is off</p>
              </div>
            )}
            {processing && (
              <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
                <div className="bg-white rounded-lg px-4 py-3 text-sm font-medium text-slate-700">Verifying student...</div>
              </div>
            )}
          </div>

          <div className="flex gap-3">
            {!scanning ? (
              <button onClick={startScanner} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#0f2a4a] text-white text-sm font-medium hover:bg-[#163a66]">
                <Camera className="w-4 h-4" /> Start Camera
              </button>
            ) : (
              <button onClick={stopScanner} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-slate-200 text-slate-800 text-sm font-medium hover:bg-slate-300">
                <CameraOff className="w-4 h-4" /> Stop Camera
              </button>
            )}
            <button onClick={reset} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-300 text-slate-700 text-sm font-medium hover:bg-slate-50">
              <RefreshCw className="w-4 h-4" /> Reset
            </button>
          </div>

          <div className="border-t border-slate-100 pt-4">
            <label className="block text-sm font-medium text-slate-700 mb-1">Manual URL entry (fallback)</label>
            <div className="flex gap-2">
              <input value={manualUrl} onChange={e => setManualUrl(e.target.value)}
                placeholder="https://flow.psecambodia.org/webhook/scv?c=..."
                className="flex-1 px-3 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500" />
              <button onClick={() => submitScan(manualUrl)} disabled={processing || !manualUrl.trim()}
                className="px-4 py-2.5 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 disabled:opacity-50">
                Verify
              </button>
            </div>
            <p className="text-xs text-slate-400 mt-1.5">Use this if camera scanning is unavailable. Only approved PSE URLs are accepted.</p>
          </div>

          {error && <div className="p-3 rounded-lg bg-red-50 text-red-700 text-sm border border-red-100">{error}</div>}
        </div>

        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
          <h2 className="font-semibold text-slate-800 mb-4">Verification Result</h2>
          {!result && (
            <div className="h-full min-h-[320px] flex flex-col items-center justify-center text-slate-400 border-2 border-dashed border-slate-200 rounded-xl">
              <Camera className="w-10 h-10 mb-3 opacity-50" />
              <p className="font-medium text-slate-500">Waiting for scan</p>
              <p className="text-sm">Scan a student QR code to see the result here.</p>
            </div>
          )}

          {result && statusMeta && (
            <div className="space-y-4">
              <div className={`p-4 rounded-xl border ${statusMeta.bg} flex items-start gap-3`}>
                <StatusIcon className={`w-6 h-6 ${statusMeta.text} shrink-0 mt-0.5`} />
                <div>
                  <div className={`font-bold ${statusMeta.text}`}>{statusMeta.label}</div>
                  <div className="text-sm text-slate-700 mt-0.5">{result.message}</div>
                </div>
              </div>

              {result.student && (
                <div className="border border-slate-200 rounded-xl overflow-hidden">
                  <div className="bg-slate-50 px-4 py-3 border-b border-slate-200 flex items-center justify-between">
                    <span className="font-semibold text-slate-800">Student Information</span>
                    <span className="text-xs px-2 py-1 rounded-full bg-emerald-100 text-emerald-700 font-medium">PSE Verified</span>
                  </div>
                  <div className="p-4 flex gap-4">
                    <div className="w-24 h-32 rounded-lg bg-slate-100 border border-slate-200 overflow-hidden shrink-0 flex items-center justify-center text-slate-400">
                      {result.student.photo ? (
                        <img src={result.student.photo} alt="Student" className="w-full h-full object-cover" />
                      ) : (
                        <span className="text-2xl font-bold">{result.student.full_name?.charAt(0)}</span>
                      )}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-3 text-sm flex-1">
                      <div><div className="text-slate-500 text-xs">Full Name</div><div className="font-medium text-slate-900">{result.student.full_name}</div>{result.student.full_name_kh && <div className="text-slate-600 text-xs">{result.student.full_name_kh}</div>}</div>
                      <div><div className="text-slate-500 text-xs">Student ID</div><div className="font-medium text-slate-900">{result.student.student_code}</div></div>
                      <div><div className="text-slate-500 text-xs">Department</div><div className="font-medium text-slate-900">{result.student.course || '-'}</div></div>
                      <div><div className="text-slate-500 text-xs">Class / Skill</div><div className="font-medium text-slate-900">{result.student.class_name || result.student.skill || '-'}</div></div>
                      <div><div className="text-slate-500 text-xs">Attendance Status</div>
                        <span className={`inline-flex mt-0.5 px-2 py-0.5 rounded-full text-xs font-medium ${result.attendance?.status === 'late' ? 'bg-amber-100 text-amber-700' : result.attendance ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>
                          {result.attendance?.status || 'N/A'}
                        </span>
                      </div>
                      <div><div className="text-slate-500 text-xs">Check-in Time</div><div className="font-medium text-slate-900">{result.attendance?.check_in_at ? new Date(result.attendance.check_in_at).toLocaleString() : '-'}</div></div>
                      {result.attendance?.check_out_at && (
                        <div><div className="text-slate-500 text-xs">Check-out Time</div><div className="font-medium text-slate-900">{new Date(result.attendance.check_out_at).toLocaleString()}</div></div>
                      )}
                      <div><div className="text-slate-500 text-xs">Session</div><div className="font-medium text-slate-900">{result.session?.name || '-'}</div></div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
