import * as React from 'react';
import { Outlet, useNavigate } from 'react-router-dom';

export function AdminLayout() {
  const navigate = useNavigate();

  const handleLogout = async () => {
    await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' });
    navigate('/admin/login');
  };

  return (
    <div className="min-h-screen bg-[#F4F8FB] text-[#061528]">
      <header className="border-b border-[#213B52]/20 bg-[#ffffff] px-6 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-md bg-[#061528] flex items-center justify-center text-[#06CBF6] font-bold text-sm">
              A
            </div>
            <span className="font-bold text-lg text-[#061528]">Amkabin Admin</span>
          </div>
          <button
            onClick={handleLogout}
            className="text-sm font-medium text-[#EF4444] hover:underline"
          >
            Sign out
          </button>
        </div>
      </header>
      <div className="max-w-4xl mx-auto px-6 py-6">
        <Outlet />
      </div>
    </div>
  );
}

export default AdminLayout;
