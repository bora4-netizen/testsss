import { useEffect, useState } from 'react';
import client from '../api/client';
import { Search, Plus, Pencil, Trash2, X, Eye } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const empty = { student_code:'', full_name:'', full_name_kh:'', photo:'', course:'', school:'', skill:'', class_name:'', validity:'', verification_url:'', status:'active' };

export default function StudentsPage() {
  const { isAdmin } = useAuth();
  const [students, setStudents] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(empty);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [view, setView] = useState(null);

  const load = async () => {
    setLoading(true);
    try {
      const r = await client.get('/students', { params: { search, per_page: 50 } });
      setStudents(r.data.data || []);
    } catch (e) { setError(e.response?.data?.message || 'Failed to load students'); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []); // eslint-disable-line

  const openCreate = () => { setEditing(null); setForm(empty); setShowForm(true); setError(''); };
  const openEdit = (s) => { setEditing(s); setForm({ ...empty, ...s, photo: s.photo || '' }); setShowForm(true); setError(''); };

  const save = async (e) => {
    e.preventDefault(); setSaving(true); setError('');
    try {
      if (editing) await client.put(`/students/${editing.id}`, form);
      else await client.post('/students', form);
      setShowForm(false); load();
    } catch (err) {
      const msg = err.response?.data?.message || 'Save failed.';
      const errs = err.response?.data?.errors;
      setError(errs ? Object.values(errs).flat().join(' ') : msg);
    } finally { setSaving(false); }
  };

  const remove = async (s) => {
    if (!confirm(`Delete student ${s.full_name}?`)) return;
    await client.delete(`/students/${s.id}`); load();
  };

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Students</h1>
          <p className="text-slate-500 text-sm">Manage student records and verification URLs.</p>
        </div>
        <button onClick={openCreate} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#0f2a4a] text-white text-sm font-medium hover:bg-[#163a66]">
          <Plus className="w-4 h-4" /> Add Student
        </button>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm">
        <div className="p-4 border-b border-slate-200 flex gap-3 flex-wrap">
          <div className="relative flex-1 min-w-[240px]">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input value={search} onChange={e => setSearch(e.target.value)} onKeyDown={e => e.key==='Enter' && load()}
              placeholder="Search by name, ID, class..." className="w-full pl-9 pr-3 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500" />
          </div>
          <button onClick={load} className="px-4 py-2.5 rounded-lg border border-slate-300 text-sm hover:bg-slate-50">Search</button>
        </div>
        <div className="overflow-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-slate-600">
              <tr>
                <th className="text-left px-4 py-3 font-medium">Student</th>
                <th className="text-left px-4 py-3 font-medium">ID</th>
                <th className="text-left px-4 py-3 font-medium">Department</th>
                <th className="text-left px-4 py-3 font-medium">Class/Skill</th>
                <th className="text-left px-4 py-3 font-medium">Status</th>
                <th className="text-right px-4 py-3 font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading && <tr><td colSpan="6" className="px-4 py-10 text-center text-slate-400">Loading...</td></tr>}
              {!loading && students.length === 0 && <tr><td colSpan="6" className="px-4 py-10 text-center text-slate-400">No students found.</td></tr>}
              {students.map(s => (
                <tr key={s.id} className="border-t border-slate-100 hover:bg-slate-50/60">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-full bg-slate-100 overflow-hidden flex items-center justify-center text-slate-500 font-semibold text-xs shrink-0">
                        {s.photo ? <img src={s.photo} alt="" className="w-full h-full object-cover" /> : s.full_name?.charAt(0)}
                      </div>
                      <div>
                        <div className="font-medium text-slate-800">{s.full_name}</div>
                        <div className="text-xs text-slate-500">{s.full_name_kh}</div>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-slate-700">{s.student_code}</td>
                  <td className="px-4 py-3 text-slate-600 max-w-[200px] truncate">{s.course || '-'}</td>
                  <td className="px-4 py-3 text-slate-600">{s.class_name || s.skill || '-'}</td>
                  <td className="px-4 py-3">
                    <span className={`px-2 py-1 rounded-full text-xs font-medium ${s.status === 'active' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>{s.status}</span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-1">
                      <button onClick={() => setView(s)} className="p-2 rounded-lg hover:bg-slate-100 text-slate-500" title="View"><Eye className="w-4 h-4" /></button>
                      <button onClick={() => openEdit(s)} className="p-2 rounded-lg hover:bg-blue-50 text-blue-600" title="Edit"><Pencil className="w-4 h-4" /></button>
                      {isAdmin && <button onClick={() => remove(s)} className="p-2 rounded-lg hover:bg-red-50 text-red-600" title="Delete"><Trash2 className="w-4 h-4" /></button>}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {showForm && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-2xl max-h-[90vh] overflow-auto">
            <div className="flex items-center justify-between p-5 border-b border-slate-200">
              <h2 className="font-semibold text-lg text-slate-900">{editing ? 'Edit Student' : 'Add Student'}</h2>
              <button onClick={() => setShowForm(false)} className="p-2 hover:bg-slate-100 rounded-lg"><X className="w-4 h-4" /></button>
            </div>
            <form onSubmit={save} className="p-5 space-y-4">
              {error && <div className="p-3 bg-red-50 text-red-700 rounded-lg text-sm border border-red-100">{error}</div>}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {[['student_code','Student ID *'],['full_name','Full Name (EN) *'],['full_name_kh','Full Name (KH)'],['course','Department/Course'],['school','School'],['skill','Skill'],['class_name','Class Name'],['validity','Validity'],['photo','Photo URL']].map(([k,label]) => (
                  <div key={k}>
                    <label className="block text-sm font-medium text-slate-700 mb-1">{label}</label>
                    <input value={form[k]||''} onChange={e=>setForm({...form,[k]:e.target.value})}
                      required={label.includes('*')}
                      className="w-full px-3 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500" />
                  </div>
                ))}
                <div className="sm:col-span-2">
                  <label className="block text-sm font-medium text-slate-700 mb-1">Verification URL (PSE) *</label>
                  <input value={form.verification_url||''} onChange={e=>setForm({...form,verification_url:e.target.value})} required
                    placeholder="https://flow.psecambodia.org/webhook/scv?c=..."
                    className="w-full px-3 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500" />
                  <p className="text-xs text-slate-400 mt-1">Must be an approved PSE verification URL. Existing student QR codes are preserved.</p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Status</label>
                  <select value={form.status} onChange={e=>setForm({...form,status:e.target.value})} className="w-full px-3 py-2.5 rounded-lg border border-slate-300 text-sm">
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                  </select>
                </div>
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button type="button" onClick={()=>setShowForm(false)} className="px-4 py-2.5 rounded-lg border border-slate-300 text-sm">Cancel</button>
                <button type="submit" disabled={saving} className="px-4 py-2.5 rounded-lg bg-[#0f2a4a] text-white text-sm font-medium disabled:opacity-60">{saving ? 'Saving...' : 'Save Student'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {view && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center p-4 z-50" onClick={()=>setView(null)}>
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg p-6" onClick={e=>e.stopPropagation()}>
            <div className="flex justify-between items-start mb-4">
              <h2 className="font-semibold text-lg">Student Profile</h2>
              <button onClick={()=>setView(null)} className="p-2 hover:bg-slate-100 rounded-lg"><X className="w-4 h-4"/></button>
            </div>
            <div className="flex gap-4">
              <div className="w-28 h-36 bg-slate-100 rounded-lg overflow-hidden border border-slate-200 flex items-center justify-center">
                {view.photo ? <img src={view.photo} alt="" className="w-full h-full object-cover"/> : <span className="text-2xl font-bold text-slate-400">{view.full_name?.charAt(0)}</span>}
              </div>
              <div className="space-y-2 text-sm flex-1">
                <div><div className="text-slate-500 text-xs">Name</div><div className="font-medium">{view.full_name}</div><div className="text-slate-500">{view.full_name_kh}</div></div>
                <div><div className="text-slate-500 text-xs">ID</div><div className="font-medium">{view.student_code}</div></div>
                <div><div className="text-slate-500 text-xs">Department</div><div>{view.course || '-'}</div></div>
                <div><div className="text-slate-500 text-xs">Class/Skill</div><div>{view.class_name || view.skill || '-'}</div></div>
                <div><div className="text-slate-500 text-xs">Validity</div><div>{view.validity || '-'}</div></div>
              </div>
            </div>
            <div className="mt-4">
              <div className="text-slate-500 text-xs mb-1">Verification URL</div>
              <a href={view.verification_url} target="_blank" rel="noreferrer" className="text-blue-600 text-sm break-all hover:underline">{view.verification_url}</a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
