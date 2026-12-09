import { useEffect, useState } from 'react';
import client from '../api/client';
import { Plus, Pencil, Trash2, X } from 'lucide-react';

const empty = { name:'', email:'', password:'', role:'staff' };

export default function UsersPage() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(empty);
  const [error, setError] = useState('');

  const load = async () => { setLoading(true); try { const r = await client.get('/users'); setUsers(r.data.data || r.data || []); } finally { setLoading(false); } };
  useEffect(()=>{ load(); }, []);

  const save = async (e) => {
    e.preventDefault(); setError('');
    try {
      const payload = { ...form };
      if (editing && !payload.password) delete payload.password;
      if (editing) await client.put(`/users/${editing.id}`, payload);
      else await client.post('/users', payload);
      setShowForm(false); load();
    } catch (err) {
      const errs = err.response?.data?.errors;
      setError(errs ? Object.values(errs).flat().join(' ') : (err.response?.data?.message || 'Save failed'));
    }
  };
  const remove = async (u) => { if(!confirm(`Delete user ${u.name}?`)) return; try { await client.delete(`/users/${u.id}`); load(); } catch(e){ alert(e.response?.data?.message || 'Delete failed'); } };

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">User Management</h1>
          <p className="text-slate-500 text-sm">Manage admin and staff accounts.</p>
        </div>
        <button onClick={()=>{setEditing(null);setForm(empty);setShowForm(true);setError('');}} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#0f2a4a] text-white text-sm font-medium hover:bg-[#163a66]">
          <Plus className="w-4 h-4" /> Add User
        </button>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-auto">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-slate-600">
            <tr>
              <th className="text-left px-4 py-3 font-medium">Name</th>
              <th className="text-left px-4 py-3 font-medium">Email</th>
              <th className="text-left px-4 py-3 font-medium">Role</th>
              <th className="text-right px-4 py-3 font-medium">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading && <tr><td colSpan="4" className="px-4 py-10 text-center text-slate-400">Loading...</td></tr>}
            {users.map(u => (
              <tr key={u.id} className="border-t border-slate-100">
                <td className="px-4 py-3 font-medium text-slate-800">{u.name}</td>
                <td className="px-4 py-3 text-slate-600">{u.email}</td>
                <td className="px-4 py-3"><span className={`px-2 py-1 rounded-full text-xs font-medium capitalize ${u.role==='admin'?'bg-blue-50 text-blue-700':'bg-slate-100 text-slate-700'}`}>{u.role}</span></td>
                <td className="px-4 py-3">
                  <div className="flex justify-end gap-1">
                    <button onClick={()=>{setEditing(u);setForm({name:u.name,email:u.email,password:'',role:u.role});setShowForm(true);setError('');}} className="p-2 rounded-lg hover:bg-blue-50 text-blue-600"><Pencil className="w-4 h-4"/></button>
                    <button onClick={()=>remove(u)} className="p-2 rounded-lg hover:bg-red-50 text-red-600"><Trash2 className="w-4 h-4"/></button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {showForm && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md">
            <div className="flex items-center justify-between p-5 border-b border-slate-200">
              <h2 className="font-semibold text-lg">{editing ? 'Edit User' : 'Add User'}</h2>
              <button onClick={()=>setShowForm(false)} className="p-2 hover:bg-slate-100 rounded-lg"><X className="w-4 h-4"/></button>
            </div>
            <form onSubmit={save} className="p-5 space-y-4">
              {error && <div className="p-3 bg-red-50 text-red-700 rounded-lg text-sm border border-red-100">{error}</div>}
              <div><label className="block text-sm font-medium text-slate-700 mb-1">Name</label><input value={form.name} onChange={e=>setForm({...form,name:e.target.value})} required className="w-full px-3 py-2.5 rounded-lg border border-slate-300 text-sm"/></div>
              <div><label className="block text-sm font-medium text-slate-700 mb-1">Email</label><input type="email" value={form.email} onChange={e=>setForm({...form,email:e.target.value})} required className="w-full px-3 py-2.5 rounded-lg border border-slate-300 text-sm"/></div>
              <div><label className="block text-sm font-medium text-slate-700 mb-1">Password {editing && <span className="text-slate-400 font-normal">(leave blank to keep)</span>}</label><input type="password" value={form.password} onChange={e=>setForm({...form,password:e.target.value})} required={!editing} className="w-full px-3 py-2.5 rounded-lg border border-slate-300 text-sm"/></div>
              <div><label className="block text-sm font-medium text-slate-700 mb-1">Role</label>
                <select value={form.role} onChange={e=>setForm({...form,role:e.target.value})} className="w-full px-3 py-2.5 rounded-lg border border-slate-300 text-sm">
                  <option value="staff">Staff</option>
                  <option value="admin">Admin</option>
                </select>
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button type="button" onClick={()=>setShowForm(false)} className="px-4 py-2.5 rounded-lg border border-slate-300 text-sm">Cancel</button>
                <button type="submit" className="px-4 py-2.5 rounded-lg bg-[#0f2a4a] text-white text-sm font-medium">Save User</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
