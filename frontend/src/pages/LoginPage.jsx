import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { GraduationCap, ScanLine, ShieldCheck } from 'lucide-react';

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('admin@pse.edu.kh');
  const [password, setPassword] = useState('password');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const onSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(email, password);
      navigate('/');
    } catch (err) {
      setError(err.response?.data?.message || 'Login failed. Please check your credentials.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f4f7fb] flex">
      <div className="hidden lg:flex lg:w-1/2 bg-[#0f2a4a] text-white p-12 flex-col justify-between relative overflow-hidden">
        <div className="absolute inset-0 opacity-10" style={{backgroundImage: 'radial-gradient(circle at 1px 1px, white 1px, transparent 0)', backgroundSize: '28px 28px'}} />
        <div className="relative">
          <div className="flex items-center gap-3 mb-16">
            <div className="w-12 h-12 rounded-xl bg-white/10 flex items-center justify-center">
              <GraduationCap className="w-7 h-7 text-blue-200" />
            </div>
            <div>
              <div className="font-bold text-lg">PSE Institute</div>
              <div className="text-blue-200/70 text-sm">Pour un Sourire d'Enfant</div>
            </div>
          </div>
          <h1 className="text-4xl font-bold leading-tight mb-4">Student QR Code<br />Attendance Management</h1>
          <p className="text-blue-100/75 text-lg max-w-md">Secure, fast attendance tracking using existing student ID QR codes. Built for staff and administrators.</p>
        </div>
        <div className="relative space-y-4">
          <div className="flex items-center gap-3 text-blue-100/90">
            <ScanLine className="w-5 h-5 text-emerald-400" />
            <span>Scan existing student ID cards instantly</span>
          </div>
          <div className="flex items-center gap-3 text-blue-100/90">
            <ShieldCheck className="w-5 h-5 text-emerald-400" />
            <span>Server-side verification against PSE records</span>
          </div>
        </div>
      </div>

      <div className="flex-1 flex items-center justify-center p-6">
        <div className="w-full max-w-md">
          <div className="lg:hidden flex items-center gap-3 mb-8 justify-center">
            <div className="w-11 h-11 rounded-xl bg-[#0f2a4a] flex items-center justify-center">
              <GraduationCap className="w-6 h-6 text-white" />
            </div>
            <div className="font-bold text-slate-800">PSE Attendance</div>
          </div>
          <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-8">
            <h2 className="text-2xl font-bold text-slate-900 mb-1">Welcome back</h2>
            <p className="text-slate-500 mb-6">Sign in to manage attendance.</p>

            {error && <div className="mb-4 p-3 rounded-lg bg-red-50 text-red-700 text-sm border border-red-100">{error}</div>}

            <form onSubmit={onSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">Email address</label>
                <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500" placeholder="you@pse.edu.kh" />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">Password</label>
                <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500" placeholder="••••••••" />
              </div>
              <button type="submit" disabled={loading}
                className="w-full py-2.5 rounded-lg bg-[#0f2a4a] text-white font-medium hover:bg-[#163a66] transition-colors disabled:opacity-60">
                {loading ? 'Signing in...' : 'Sign in'}
              </button>
            </form>

            <div className="mt-6 p-3 rounded-lg bg-slate-50 text-xs text-slate-500 border border-slate-100">
              <div className="font-medium text-slate-600 mb-1">Demo accounts</div>
              <div>Admin: admin@pse.edu.kh / password</div>
              <div>Staff: staff@pse.edu.kh / password</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
