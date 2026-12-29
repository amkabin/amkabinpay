import * as React from 'react';
import { Outlet, Link, useNavigate, useLocation } from 'react-router-dom';
import { api } from '../../lib/api';
import type { ApiEnvelope } from '../../lib/api';
import { Badge } from '../ui/badge';

const navItems = [
  { to: '/admin/dashboard', label: 'Overview' },
  { to: '/admin/transactions', label: 'Transactions' },
  { to: '/admin/customers', label: 'Customers' },
  { to: '/admin/analytics', label: 'Analytics' },
  { to: '/admin/receipts', label: 'Receipts' },
  { to: '/admin/settings', label: 'Settings' },
];

export function AdminLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const [ready, setReady] = React.useState(false);
  const [menuOpen, setMenuOpen] = React.useState(false);
  const [admin, setAdmin] = React.useState<{ email: string; fullName: string; role: string } | null>(null);

  React.useEffect(() => {
    api.get<ApiEnvelope<{ admin: { email: string; fullName: string; role: string } }>>('/auth/me')
      .then((res) => {
        setAdmin(res.data?.admin ?? null);
        setReady(true);
      })
      .catch(() => navigate('/admin/login', { replace: true }));
  }, [navigate]);

  const handleLogout = async () => {
    await api.post('/auth/logout').catch(() => undefined);
    navigate('/admin/login', { replace: true });
  };

  if (!ready) {
    return (
      <div className="min-h-screen bg-[#F4F8FB] flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-4 border-[#061528] border-t-[#06CBF6] rounded-full animate-spin" />
          <p className="text-sm text-[#213B52]">Loading admin...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F4F8FB] text-[#061528]">
      <header className="border-b border-[#213B52]/20 bg-white px-6 py-4 sticky top-0 z-10">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMenuOpen((open) => !open)}
              aria-expanded={menuOpen}
              className="md:hidden p-2 text-[#213B52] hover:bg-[#F4F8FB] rounded-md"
              aria-label="Toggle sidebar"
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
            <img src="/brand/amkabin-logo.png" alt="Amkabin" className="h-8 w-auto object-contain" onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }} />
            <span className="font-bold text-lg text-[#061528]">Amkabin Admin</span>
          </div>
          <div className="flex items-center gap-3 hidden md:flex">
            {admin && (
              <div className="hidden md:flex flex-col items-end">
                <span className="text-sm font-medium text-[#061528]">{admin.fullName}</span>
                <span className="text-xs text-[#213B52]">{admin.email}</span>
              </div>
            )}
            <Badge variant={admin?.role === 'ADMIN' ? 'success' : 'neutral'} className="hidden md:inline">
              {admin?.role}
            </Badge>
            <button onClick={handleLogout} className="text-sm font-medium text-[#EF4444] hover:underline px-3 py-1 rounded-md hover:bg-[#F4F8FB]">
              Sign out
            </button>
          </div>
        </div>
      </header>

      <div className="max-w-6xl mx-auto px-6 py-6">
        {menuOpen && (
          <nav className="md:hidden mb-6 flex flex-col gap-1 bg-white border border-[#213B52]/20 rounded-lg p-3" aria-label="Admin navigation">
            {navItems.map((item) => (
              <Link key={item.to} to={item.to} onClick={() => setMenuOpen(false)}
                className={`px-3 py-2 rounded-md text-sm font-medium ${location.pathname === item.to ? 'bg-[#061528] text-white' : 'text-[#213B52]'}`}>
                {item.label}
              </Link>
            ))}
          </nav>
        )}
        <aside className="hidden md:flex flex-col w-64 h-[calc(100vh-112px)] fixed left-0 top-16 bottom-0 border-r border-[#213B52]/20 bg-white">
          <div className="p-4">
            <nav className="space-y-1">
              {navItems.map((item) => {
                const active = location.pathname === item.to;
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    className={`flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                      active
                        ? 'bg-[#061528] text-white'
                        : 'text-[#213B52] hover:bg-[#F4F8FB] hover:text-[#061528]'
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
              <div className="mt-6 pt-4 border-t border-[#213B52]/20">
                <button onClick={handleLogout} className="w-full flex items-center gap-2 px-3 py-2 text-sm font-medium text-[#EF4444] hover:bg-[#F4F8FB] rounded-md border border-transparent hover:border-[#EF4444]/20">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                  </svg>
                  Sign out
                </button>
              </div>
            </nav>
          </div>
        </aside>
        <main className="md:ml-64">
          <Outlet context={admin} />
        </main>
      </div>
    </div>
  );
}

export default AdminLayout;
