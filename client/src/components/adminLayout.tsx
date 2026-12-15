import * as React from 'react';
import { Outlet, Link, useNavigate, useLocation } from 'react-router-dom';
import { api } from '../lib/api';
import type { ApiEnvelope } from '../lib/api';

const nav = [
  { to: '/admin/dashboard', label: 'Dashboard' },
  { to: '/admin/transactions', label: 'Transactions' },
  { to: '/admin/customers', label: 'Customers' },
  { to: '/admin/receipts', label: 'Receipts' },
  { to: '/admin/settings', label: 'Settings' },
  { to: '/admin/profile', label: 'Profile' },
];

export function AdminLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const [ready, setReady] = React.useState(false);

  React.useEffect(() => {
    api.get<ApiEnvelope<{ admin: unknown }>>('/auth/me')
      .then(() => setReady(true))
      .catch(() => navigate('/admin/login', { replace: true }));
  }, [navigate]);

  const handleLogout = async () => {
    await api.post('/auth/logout').catch(() => undefined);
    navigate('/admin/login', { replace: true });
  };

  if (!ready) return <div className="min-h-screen bg-[#F4F8FB] flex items-center justify-center text-[#213B52]">Loading...</div>;

  return (
    <div className="min-h-screen bg-[#F4F8FB] text-[#061528]">
      <header className="border-b border-[#213B52]/20 bg-white px-6 py-4">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <img src="/brand/amkabin-logo.png" alt="Amkabin" className="h-9 w-auto object-contain" onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }} />
            <span className="font-bold text-lg text-[#061528]">Amkabin Admin</span>
          </div>
          <button onClick={handleLogout} className="text-sm font-medium text-[#EF4444] hover:underline">Sign out</button>
        </div>
        <nav className="max-w-6xl mx-auto mt-4 flex flex-wrap gap-2">
          {nav.map((item) => {
            const active = location.pathname === item.to;
            return <Link key={item.to} to={item.to} className={`px-3 py-1.5 rounded-md text-sm font-medium ${active ? 'bg-[#061528] text-white' : 'text-[#213B52] hover:bg-[#F4F8FB]'}`}>{item.label}</Link>;
          })}
        </nav>
      </header>
      <main className="max-w-6xl mx-auto px-6 py-6"><Outlet /></main>
    </div>
  );
}
export default AdminLayout;
