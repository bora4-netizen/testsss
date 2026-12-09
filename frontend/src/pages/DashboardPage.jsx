import { useEffect, useState } from 'react';
import client from '../api/client';
import { Users, UserCheck, UserX, Clock, Percent, TrendingUp } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';

function StatCard({ icon: Icon, label, value, color, sub }) {
  const colors = {
    blue: 'bg-blue-50 text-blue-600',
    green: 'bg-emerald-50 text-emerald-600',
    amber: 'bg-amber-50 text-amber-600',
    red: 'bg-red-50 text-red-500',
    navy: 'bg-slate-100 text-[#0f2a4a]',
  };
  return (
    <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm text-slate-500 mb-1">{label}</p>
          <p className="text-2xl font-bold text-slate-900">{value}</p>
          {sub && <p className="text-xs text-slate-400 mt-1">{sub}</p>}
        </div>
        <div className={`w-11 h-11 rounded-xl flex items-center justify-center ${colors[color]}`}>
          <Icon className="w-5 h-5" />
        </div>
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    client.get('/dashboard/summary')
      .then((r) => setData(r.data))
      .catch((e) => setError(e.response?.data?.message || 'Failed to load dashboard.'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="text-slate-500">Loading dashboard...</div>;
  if (error) return <div className="p-4 bg-red-50 text-red-700 rounded-lg border border-red-100">{error}</div>;

  const chartData = (data.chart || []).map(d => ({ ...d, day: d.date.slice(5) }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Dashboard</h1>
        <p className="text-slate-500 text-sm">Overview for {data.date}</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
        <StatCard icon={Users} label="Total Students" value={data.total_students} color="navy" sub="Active students" />
        <StatCard icon={UserCheck} label="Present Today" value={data.present_today} color="green" sub="Checked in" />
        <StatCard icon={UserX} label="Absent Today" value={data.absent_today} color="red" sub="Not checked in" />
        <StatCard icon={Clock} label="Late Today" value={data.late_today} color="amber" sub="After late threshold" />
        <StatCard icon={Percent} label="Attendance Rate" value={`${data.attendance_rate}%`} color="blue" sub="Present / total" />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="xl:col-span-2 bg-white rounded-xl border border-slate-200 shadow-sm p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-semibold text-slate-800">Attendance Statistics</h2>
              <p className="text-xs text-slate-500">Last 7 days</p>
            </div>
            <TrendingUp className="w-5 h-5 text-slate-400" />
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e8edf3" />
                <XAxis dataKey="day" tick={{fontSize: 12}} />
                <YAxis tick={{fontSize: 12}} allowDecimals={false} />
                <Tooltip />
                <Legend />
                <Bar dataKey="present" fill="#2563eb" name="Present" radius={[4,4,0,0]} />
                <Bar dataKey="late" fill="#f59e0b" name="Late" radius={[4,4,0,0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
          <h2 className="font-semibold text-slate-800 mb-1">Recent Attendance</h2>
          <p className="text-xs text-slate-500 mb-4">Latest check-ins</p>
          <div className="space-y-3 max-h-72 overflow-auto pr-1">
            {data.recent?.length === 0 && <div className="text-sm text-slate-400 py-6 text-center">No attendance records yet.</div>}
            {data.recent?.map((r) => (
              <div key={r.id} className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-full bg-slate-100 flex items-center justify-center text-xs font-semibold text-slate-600 overflow-hidden">
                  {r.student?.photo ? <img src={r.student.photo} alt="" className="w-full h-full object-cover" /> : r.student?.full_name?.charAt(0)}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-medium text-slate-800 truncate">{r.student?.full_name}</div>
                  <div className="text-xs text-slate-500">{r.student?.student_code} · {new Date(r.check_in_at).toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'})}</div>
                </div>
                <span className={`text-xs px-2 py-1 rounded-full font-medium ${r.status === 'late' ? 'bg-amber-50 text-amber-700' : 'bg-emerald-50 text-emerald-700'}`}>
                  {r.status}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
