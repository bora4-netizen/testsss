import { useEffect, useState } from 'react';
import client from '../api/client';
import { Search, Download } from 'lucide-react';

export default function AttendancePage() {
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({ search: '', date: '', class_name: '', status: '' });

  const load = async () => {
    setLoading(true);
    try {
      const params = { per_page: 50 };
      Object.entries(filters).forEach(([k,v]) => { if (v) params[k]=v; });
      const r = await client.get('/attendances', { params });
      setRecords(r.data.data || []);
    } finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []); // eslint-disable-line

  const exportCsv = () => {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([k,v]) => { if (v) params.set(k,v); });
    const token = localStorage.getItem('token');
    // download via fetch to include auth
    fetch((import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api') + '/attendances/export?' + params.toString(), {
      headers: { Authorization: `Bearer ${token}` }
    }).then(r => r.blob()).then(blob => {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'attendance_export.csv';
      a.click();
    });
  };

  const set = (k,v) => setFilters(f => ({...f,[k]:v}));

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Attendance Records</h1>
          <p className="text-slate-500 text-sm">View and filter attendance check-ins.</p>
        </div>
        <button onClick={exportCsv} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-emerald-600 text-white text-sm font-medium hover:bg-emerald-700">
          <Download className="w-4 h-4" /> Export CSV
        </button>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm">
        <div className="p-4 border-b border-slate-200 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-3">
          <div className="relative xl:col-span-2">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input value={filters.search} onChange={e=>set('search',e.target.value)} onKeyDown={e=>e.key==='Enter'&&load()}
              placeholder="Search name or ID..." className="w-full pl-9 pr-3 py-2.5 rounded-lg border border-slate-300 text-sm" />
          </div>
          <input type="date" value={filters.date} onChange={e=>set('date',e.target.value)} className="px-3 py-2.5 rounded-lg border border-slate-300 text-sm" />
          <select value={filters.status} onChange={e=>set('status',e.target.value)} className="px-3 py-2.5 rounded-lg border border-slate-300 text-sm">
            <option value="">All statuses</option>
            <option value="present">Present</option>
            <option value="late">Late</option>
            <option value="absent">Absent</option>
            <option value="excused">Excused</option>
          </select>
          <button onClick={load} className="px-4 py-2.5 rounded-lg bg-[#0f2a4a] text-white text-sm font-medium">Apply Filters</button>
        </div>
        <div className="overflow-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-slate-600">
              <tr>
                <th className="text-left px-4 py-3 font-medium">Student</th>
                <th className="text-left px-4 py-3 font-medium">Student ID</th>
                <th className="text-left px-4 py-3 font-medium">Class</th>
                <th className="text-left px-4 py-3 font-medium">Session</th>
                <th className="text-left px-4 py-3 font-medium">Check In</th>
                <th className="text-left px-4 py-3 font-medium">Check Out</th>
                <th className="text-left px-4 py-3 font-medium">Status</th>
                <th className="text-left px-4 py-3 font-medium">Scanned By</th>
              </tr>
            </thead>
            <tbody>
              {loading && <tr><td colSpan="8" className="px-4 py-10 text-center text-slate-400">Loading...</td></tr>}
              {!loading && records.length === 0 && <tr><td colSpan="8" className="px-4 py-10 text-center text-slate-400">No attendance records found.</td></tr>}
              {records.map(r => (
                <tr key={r.id} className="border-t border-slate-100 hover:bg-slate-50/60">
                  <td className="px-4 py-3 font-medium text-slate-800">{r.student?.full_name}</td>
                  <td className="px-4 py-3 text-slate-600">{r.student?.student_code}</td>
                  <td className="px-4 py-3 text-slate-600">{r.student?.class_name || '-'}</td>
                  <td className="px-4 py-3 text-slate-600">{r.session?.name}<div className="text-xs text-slate-400">{r.session?.session_date}</div></td>
                  <td className="px-4 py-3 text-slate-600">{r.check_in_at ? new Date(r.check_in_at).toLocaleString() : '-'}</td>
                  <td className="px-4 py-3 text-slate-600">{r.check_out_at ? new Date(r.check_out_at).toLocaleString() : '-'}</td>
                  <td className="px-4 py-3">
                    <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                      r.status === 'late' ? 'bg-amber-50 text-amber-700' :
                      r.status === 'present' ? 'bg-emerald-50 text-emerald-700' :
                      r.status === 'absent' ? 'bg-red-50 text-red-700' : 'bg-slate-100 text-slate-600'
                    }`}>{r.status}</span>
                  </td>
                  <td className="px-4 py-3 text-slate-600">{r.scanner?.name || '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
