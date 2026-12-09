import { useEffect, useState } from 'react';
import client from '../api/client';
import { Download } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';

export default function ReportsPage() {
  const [summary, setSummary] = useState(null);
  const [date, setDate] = useState(new Date().toISOString().slice(0,10));
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try { const r = await client.get('/dashboard/summary', { params: { date } }); setSummary(r.data); }
    finally { setLoading(false); }
  };
  useEffect(()=>{ load(); }, []); // eslint-disable-line

  const exportCsv = () => {
    const token = localStorage.getItem('token');
    fetch((import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api') + '/attendances/export?date=' + encodeURIComponent(date), {
      headers: { Authorization: `Bearer ${token}` }
    }).then(r => r.blob()).then(blob => {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `attendance_report_${date}.csv`;
      a.click();
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Attendance Reports</h1>
          <p className="text-slate-500 text-sm">Daily, weekly, and monthly attendance overview.</p>
        </div>
        <button onClick={exportCsv} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-emerald-600 text-white text-sm font-medium hover:bg-emerald-700">
          <Download className="w-4 h-4" /> Export CSV
        </button>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4 flex gap-3 items-end flex-wrap">
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Report Date</label>
          <input type="date" value={date} onChange={e=>setDate(e.target.value)} className="px-3 py-2.5 rounded-lg border border-slate-300 text-sm" />
        </div>
        <button onClick={load} className="px-4 py-2.5 rounded-lg bg-[#0f2a4a] text-white text-sm font-medium">Generate</button>
      </div>

      {loading && <div className="text-slate-500">Loading report...</div>}
      {summary && !loading && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            {[
              ['Total Students', summary.total_students, 'text-slate-900'],
              ['Present', summary.present_today, 'text-emerald-600'],
              ['Late', summary.late_today, 'text-amber-600'],
              ['Absent', summary.absent_today, 'text-red-600'],
            ].map(([label, value, color]) => (
              <div key={label} className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
                <div className="text-sm text-slate-500 mb-1">{label}</div>
                <div className={`text-3xl font-bold ${color}`}>{value}</div>
              </div>
            ))}
          </div>

          <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="font-semibold text-slate-800">7-Day Attendance Trend</h2>
                <p className="text-xs text-slate-500">Present vs late students per day</p>
              </div>
              <div className="text-sm text-slate-600">Rate: <span className="font-semibold text-blue-700">{summary.attendance_rate}%</span></div>
            </div>
            <div className="h-80">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={(summary.chart||[]).map(d=>({...d, day:d.date.slice(5)}))}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e8edf3" />
                  <XAxis dataKey="day" />
                  <YAxis allowDecimals={false}/>
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="present" fill="#2563eb" name="Present" radius={[4,4,0,0]} />
                  <Bar dataKey="late" fill="#f59e0b" name="Late" radius={[4,4,0,0]} />
                  <Bar dataKey="absent" fill="#e2e8f0" name="Absent (est.)" radius={[4,4,0,0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
