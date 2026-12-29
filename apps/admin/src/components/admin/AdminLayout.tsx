import * as React from 'react';
import { Outlet, Link, useNavigate, useLocation } from 'react-router-dom';
import { api } from '../../lib/api';
import type { ApiEnvelope } from '../../lib/api';
const navItems = [
  { to: '/admin/dashboard', label: 'Overview', icon: 'M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6' },
  { to: '/admin/transactions', label: 'Transactions', icon: 'M17 8l2 2m0 0l7 7l-2-2m-2-2l-2-2m-2 2l-3 3m0 0l-3 3m7-3l3 3' },
  { to: '/admin/customers', label: 'Customers', icon: 'M4 6a1 1 0 011-1h11a1 1 0 011 1v11a1 1 0 01-1 1H5a1 1 0 01-1-1V6zM5 13h6v4H5z' },
  { to: '/admin/analytics', label: 'Analytics', icon: 'M13 7h8m0 0l-3 3m-3 3l3 3' },
  { to: '/admin/receipts', label: 'Receipts', icon: 'M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z' },
  { to: '/admin/settings', label: 'Settings', icon: 'M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573zM12 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2' },
];

export function AdminLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const [ready, setReady] = React.useState(false);
  const [menuOpen, setMenuOpen] = React.useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = React.useState(false);
  const [userMenuOpen, setUserMenuOpen] = React.useState(false);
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

  const handleUserMenu = () => {
    setUserMenuOpen((open) => !open);
  };

  // Close user menu on outside click or escape
  React.useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (userMenuOpen && target) {
        // Check if click is outside the user menu area
        const header = document.querySelector('header');
        if (header && !header.contains(target)) {
          setUserMenuOpen(false);
        }
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && userMenuOpen) {
        setUserMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [userMenuOpen]);

  if (!ready) {
    return (
      <div className="min-h-screen bg-workspace flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-4 border-navy border-t-cyan rounded-full animate-spin" />
          <p className="text-sm text-secondary">Loading admin...</p>
        </div>
      </div>
    );
  }

  const initials = admin?.fullName
    ? admin.fullName.split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2)
    : 'AA';

  return (
    <div className="min-h-screen bg-workspace text-navy">
      <header className="border-b border-secondary/20 bg-white px-6 py-4 sticky top-0 z-10">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMenuOpen((open) => !open)}
              aria-expanded={menuOpen}
              className="md:hidden p-2 text-secondary hover:bg-workspace rounded-md"
              aria-label="Toggle sidebar"
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
            <img src="/brand/amkabin-logo.png" alt="Amkabin" className="h-8 w-auto object-contain" onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }} />
            <span className="font-bold text-lg text-navy hidden sm:inline">Amkabin Admin</span>
          </div>
          <div className="flex items-center gap-3 hidden sm:flex">
            {admin && (
              <div className="relative">
                <button
                  onClick={handleUserMenu}
                  aria-expanded={userMenuOpen}
                  className="flex items-center gap-2 p-1 hover:bg-workspace rounded-full focus:outline-none"
                >
                  <div className="w-8 h-8 rounded-full bg-navy flex items-center justify-center text-white text-xs font-bold shadow-sm">
                    {initials}
                  </div>
                </button>
                {userMenuOpen && (
                  <div className="absolute right-0 mt-2 w-48 bg-white border border-secondary/20 rounded-md shadow-lg py-2 z-20">
                    <div className="flex items-center gap-2 px-3 py-2 border-b border-secondary/10">
                      <div className="w-8 h-8 rounded-full bg-navy flex items-center justify-center text-white text-xs font-bold shadow-sm">
                        {initials}
                      </div>
                      <div>
                        <p className="text-sm font-medium text-navy">{admin.fullName}</p>
                        <p className="text-xs text-secondary">{admin.email}</p>
                      </div>
                    </div>
                    <div className="px-3 py-1 text-xs text-secondary text-center border-b border-secondary/10">
                      {admin.role}
                    </div>
                    <button
                      onClick={handleLogout}
                      className="w-full flex items-center gap-2 px-3 py-2 text-sm font-medium text-failure hover:bg-workspace rounded-md border border-transparent hover:border-failure/20"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                      </svg>
                      Sign out
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </header>

      <div className="flex">
        <aside
          className={`transition-all duration-300 fixed left-0 top-16 bottom-0 z-20 border-r border-secondary/20 bg-white ${
            sidebarCollapsed ? 'w-16 -translate-x-full md:translate-x-0' : 'w-64 md:translate-x-0'
          }`}
        >
          <div className="p-3">
            {sidebarCollapsed && (
              <button
                onClick={() => setSidebarCollapsed(false)}
                className="flex items-center justify-center w-full p-2 text-navy hover:bg-workspace rounded-md mb-2"
                title="Expand sidebar"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </button>
            )}
            {sidebarCollapsed ? (
              <nav className="space-y-1">
                {navItems.map((item) => {
                  const active = location.pathname === item.to;
                  return (
                    <Link
                      key={item.to}
                      to={item.to}
                      onClick={() => setMenuOpen(false)}
                      className={`flex items-center justify-center gap-0 px-2 py-2.5 rounded-md transition-colors ${
                        active
                          ? 'bg-navy text-white'
                          : 'text-secondary hover:bg-workspace hover:text-navy'
                      }`}
                      title={item.label}
                    >
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d={navItems.find((n) => n.to === item.to)?.icon ?? ''} />
                      </svg>
                    </Link>
                  );
                })}
                <div className="mt-4 pt-3 border-t border-secondary/10">
                  <button
                    onClick={handleLogout}
                    className="w-full flex items-center justify-center gap-1.5 px-2 py-2 text-sm font-medium text-failure hover:bg-workspace rounded-md border border-transparent hover:border-failure/20"
                    title="Sign out"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                    </svg>
                  </button>
                </div>
              </nav>
            ) : (
              <div className="flex flex-col gap-1">
                {navItems.map((item) => {
                  const active = location.pathname === item.to;
                  return (
                    <Link
                      key={item.to}
                      to={item.to}
                      onClick={() => setMenuOpen(false)}
                      className={`flex items-center gap-3 px-3 py-2 rounded-md transition-colors ${
                        active
                          ? 'bg-navy text-white'
                          : 'text-secondary hover:bg-workspace hover:text-navy'
                      }`}
                    >
                      <svg className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d={navItems.find((n) => n.to === item.to)?.icon ?? ''} />
                      </svg>
                      <span className="text-sm font-medium">{item.label}</span>
                    </Link>
                  );
                })}
                <div className="mt-5 pt-3 border-t border-secondary/10">
                  <button
                    onClick={handleLogout}
                    className="w-full flex items-center gap-2 px-3 py-2 text-sm font-medium text-failure hover:bg-workspace rounded-md border border-transparent hover:border-failure/20"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                    </svg>
                    Sign out
                  </button>
                </div>
              </div>
            )}
          </div>
        </aside>

        <div className="flex-1">
          <main className={`transition-all duration-300 ${sidebarCollapsed ? 'md:ml-16' : 'md:ml-64'}`}>
            <Outlet context={admin} />
          </main>
        </div>
      </div>

      {/* Mobile sidebar overlay */}
      {menuOpen && !sidebarCollapsed && (
        <div
          className="fixed inset-0 z-30 bg-navy/90"
          onClick={() => setMenuOpen(false)}
          onClickCapture={(e) => e.stopPropagation()}
        >
          <div className="absolute inset-y-0 left-0 w-64 bg-white shadow-xl transform transition-transform duration-300 -translate-x-full md:translate-x-0">
            <div className="p-4 border-b border-secondary/10">
              <button
                onClick={() => setMenuOpen(false)}
                className="flex items-center gap-2 px-3 py-2 text-sm font-medium text-navy hover:bg-workspace rounded-md"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 19l-7-7 7-7" />
                </svg>
                Close
              </button>
            </div>
            <nav className="p-4 space-y-1">
              {navItems.map((item) => {
                const active = location.pathname === item.to;
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    onClick={() => setMenuOpen(false)}
                    className={`flex items-center gap-3 px-3 py-2 rounded-md transition-colors ${
                      active
                        ? 'bg-navy text-white'
                        : 'text-secondary hover:bg-workspace hover:text-navy'
                    }`}
                  >
                    <svg className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d={navItems.find((n) => n.to === item.to)?.icon ?? ''} />
                    </svg>
                    <span className="text-sm font-medium">{item.label}</span>
                  </Link>
                );
              })}
              <div className="mt-5 pt-3 border-t border-secondary/10">
                <button
                  onClick={handleLogout}
                  className="w-full flex items-center gap-2 px-3 py-2 text-sm font-medium text-failure hover:bg-workspace rounded-md border border-transparent hover:border-failure/20"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                  </svg>
                  Sign out
                </button>
              </div>
            </nav>
          </div>
          <button
            onClick={() => setMenuOpen(false)}
            className="absolute right-6 top-12 md:hidden p-2 text-navy hover:bg-workspace rounded-md"
            aria-label="Close menu"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
      )}
    </div>
  );
}

export default AdminLayout;
