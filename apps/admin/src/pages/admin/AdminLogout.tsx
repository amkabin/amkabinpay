import * as React from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../../lib/api';
import { Card, CardHeader } from '../../components/ui/card';
import { Loading } from '../../components/ui/spinner';

export default function AdminLogout() {
  const navigate = useNavigate();

  React.useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        await api.post('/auth/logout').catch(() => undefined);
      } catch {
        // Ignore errors during logout
      }
      if (!cancelled) {
        navigate('/admin/login', { replace: true });
      }
    })();
    return () => { cancelled = true; };
  }, [navigate]);

  return (
    <div className="min-h-screen bg-[#F4F8FB] flex items-center justify-center">
      <Card>
        <CardHeader title="Signing out" subtitle="Please wait..." />
        <Loading message="Signing out..." />
      </Card>
    </div>
  );
}
