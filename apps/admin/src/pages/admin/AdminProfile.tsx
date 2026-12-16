import * as React from 'react';
import { Link } from 'react-router-dom';
import { Card, CardHeader } from '../../components/ui/card';
import { Button } from '../../components/ui/button';
import { api } from '../../lib/api';

interface Admin {
  email: string;
  fullName: string;
  role: string;
}

export function AdminProfile() {
  const [admin, setAdmin] = React.useState<Admin | null>(null);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    api.get<{ data: { admin: Admin } }>('/auth/me').then((response) => {
      setAdmin(response.data.admin);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-[#061528]">Profile</h1>
          <p className="text-[#213B52]">Your administrator account.</p>
        </div>
        <Button variant="outline" asChild className="ml-4">
          <Link to="/admin/dashboard">Back to Dashboard</Link>
        </Button>
      </div>

      <Card>
        <CardHeader title="Account" subtitle="Admin profile details." />
        {loading ? (
          <div className="h-48 flex items-center justify-center">
            <p className="text-[#213B52]">Loading profile...</p>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-[#213B52]">Name</span>
              <span className="font-mono text-[#061528]">{admin?.fullName ?? '—'}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#213B52]">Email</span>
              <span className="font-mono text-[#061528]">{admin?.email ?? '—'}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#213B52]">Role</span>
              <span className="font-mono text-[#061528]">{admin?.role ?? '—'}</span>
            </div>
          </div>
        )}
      </Card>

      <div className="mt-4">
        <Button variant="outline" asChild className="ml-4">
          <Link to="/admin/dashboard">Back to Dashboard</Link>
        </Button>
      </div>
    </div>
  );
}

export default AdminProfile;
