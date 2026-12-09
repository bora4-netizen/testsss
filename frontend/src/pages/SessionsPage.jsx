import { useEffect, useState } from 'react';
import client from '../api/client';
import { Plus, Pencil, Trash2, X } from 'lucide-react';

const empty = { name:'', session_date: new Date().toISOString().slice(0,10), start_time:'07:30', end_time:'11:30', late_after:'08:00', status:'open' };

export default function SessionsPage() {
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(empty);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    try { const r = await client.get('/attendance-sessions', { params: { per_page: 50 } }); setSessions(r.data.data || []); }
    finally { setLoading(false); }
  };
  useEffect(()=>{ load(); }, []);

  const save = async (e) => {
    e.preventDefault(); setError('');
    try {
      const payload = { ...form };
      if (!payload.end_time) payload.end_time = null;
      if (!payload.late_after) payload.late_after = null;
      if (editing) await client.put(`/attendance-sessions/${editing.id}`, payload);
      else await client.post('/attendance-sessions', payload);
      setShowForm(false); load();
    } catch (err) {
      const errs = err.response?.data?.errors;
      setError(errs ? Object.values(errs).flat().join(' ') : (err.response?.data?.message || 'Save failed'));
    }
  };
  const remove = async (s) => { if (!confirm(`Delete session "${s.name}"?`)) return; await client.delete(`/attendance-sessions/${s.id}`); load(); };
  const openEdit = (s) => { setEditing(s); setForm({ name:s.name, session_date:s.session_date?.slice(0,10), start_time:s.start_time?.slice(0,5), end_time:s.end_time?.slice(0,5)||'', late_after:s.late_after?.slice(0,5)||'', status:s.status }); setShowForm(true); setError(''); };

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Attendance Sessions</h1>
          <p className="text-slate-500 text-sm">Create and manage class attendance sessions.</p>
        </div>
        <button onClick={()=>{setEditing(null);setForm(empty);setShowForm(true);setError('');}} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#0f2a4a] text-white text-sm font-medium hover:bg-[#163a66]">
          <Plus className="w-4 h-4" /> New Session
        </button>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-auto">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-slate-600">
            <tr>
              <th className="text-left px-4 py-3 font-medium">Name</th>
              <th className="text-left px-4 py-3 font-medium">Date</th>
              <th className="text-left px-4 py-3 font-medium">Time</th>
              <th className="text-left px-4 py-3 font-medium">Late After</th>
              <th className="text-left px-4 py-3 font-medium">Check-ins</th>
              <th className="text-left px-4 py-3 font-medium">Status</th>
              <th className="text-right px-4 py-3 font-medium">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading && <tr><td colSpan="7" className="px-4 py-10 text-center text-slate-400">Loading...</td></tr>}
            {!loading && sessions.length === 0 && <tr><td colSpan="7" className="px-4 py-10 text-center text-slate-400">No sessions yet.</td></tr>}
            {sessions.map(s => (
              <tr key={s.id} className="border-t border-slate-100 hover:bg-slate-50/60">
                <td className="px-4 py-3 font-medium text-slate-800">{s.name}</td>
                <td className="px-4 py-3 text-slate-600">{s.session_date?.slice(0,10)}</td>
                <td className="px-4 py-3 text-slate-600">{s.start_time?.slice(0,5)} - {s.end_time?.slice(0,5) || '—'}</td>
                <td className="px-4 py-3 text-slate-600">{s.late_after?.slice(0,5) || '-'}</td>
                <td className="px-4 py-3 text-slate-600">{s.attendances_count ?? 0}</td>
                <td className="px-4 py-3">
                  <span className={`px-2 py-1 rounded-full text-xs font-medium ${s.status==='open' ? 'bg-emerald-50 text-emerald-700':'bg-slate-100 text-slate-600'}`}>{s.status}</span>
                </td>
                <td className="px-4 py-3">
                  <div className="flex justify-end gap-1">
                    <button onClick={()=>openEdit(s)} className="p-2 rounded-lg hover:bg-blue-50 text-blue-600"><Pencil className="w-4 h-4"/></button>
                    <button onClick={()=>remove(s)} className="p-2 rounded-lg hover:bg-red-50 text-red-600"><Trash2 className="w-4 h-4"/></button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {showForm && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg">
            <div className="flex items-center justify-between p-5 border-b border-slate-200">
              <h2 className="font-semibold text-lg">{editing ? 'Edit Session' : 'New Session'}</h2>
              <button onClick={()=>setShowForm(false)} className="p-2 hover:bg-slate-100 rounded-lg"><X className="w-4 h-4"/></button>
            </div>
            <form onSubmit={save} className="p-5 space-y-4">
              {error && <div className="p-3 bg-red-50 text-red-700 rounded-lg text-sm border border-red-100">{error}</div>}
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Session Name *</label>
                <input value={form.name} onChange={e=>setForm({...form,name:e.target.value})} required className="w-full px-3 py-2.5 rounded-lg border border-slate-300 text-sm" placeholder="e.g. Morning Class" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Date *</label>
                  <input type="date" value={form.session_date} onChange={e=>setForm({...form,session_date:e.target.value})} required className="w-full px-3 py-2.5 rounded-lg border border-slate-300 text-sm" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Status</label>
                  <select value={form.status} onChange={e=>setForm({...form,status:e.target.value})} className="w-full px-3 py-2.5 rounded-lg border border-slate-300 text-sm">
                    <option value="open">Open</option>
                    <option value="closed">Closed</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Start Time *</label>
                  <input type="time" value={form.start_time} onChange={e=>setForm({...form,start_time:e.target.value})} required className="w-full px-3 py-2.5 rounded-lg border border-slate-300 text-sm" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">End Time</label>
                  <input type="time" value={form.end_time} onChange={e=>setForm({...form,end_time:e.target.value})} className="w-full px-3 py-2.5 rounded-lg border border-slate-300 text-sm" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Late After</label>
                  <input type="time" value={form.late_after} onChange={e=>setForm({...form,late_after:e.target.value})} className="w-full px-3 py-2.5 rounded-lg border border-slate-300 text-sm" />
                  <p className="text-xs text-slate-400 mt-1">Check-ins after this time are marked late.</p>
                </div>
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button type="button" onClick={()=>setShowForm(false)} className="px-4 py-2.5 rounded-lg border border-slate-300 text-sm">Cancel</button>
                <button type="submit" className="px-4 py-2.5 rounded-lg bg-[#0f2a4a] text-white text-sm font-medium">Save Session</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
