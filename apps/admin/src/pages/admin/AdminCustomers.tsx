import * as React from 'react';
import { Link } from 'react-router-dom';
import { Card, CardHeader } from '../../components/ui/card';
import { Button } from '../../components/ui/button';
import { api } from '../../lib/api';
import type { ApiEnvelope } from '../../lib/api';

interface CustomerRow { id: string; phoneNumber: string; createdAt: string; successfulPayments: number; totalPaid: number; lastPaymentDate: string | null }

export function AdminCustomers() {
  const [customers, setCustomers] = React.useState<CustomerRow[]>([]);
  const [error, setError] = React.useState<string | null>(null);
  React.useEffect(() => {
    api.get<ApiEnvelope<{ customers: CustomerRow[] }>>('/admin/customers')
      .then((res) => setCustomers(res.data?.customers ?? []))
      .catch((e) => setError(e instanceof Error ? e.message : 'Failed to load customers.'));
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div><h1 className="text-xl font-bold text-[#061528]">Customers</h1><p className="text-[#213B52]">Registered M-Pesa customers.</p></div>
        <Button variant="outline" asChild><Link to="/admin/dashboard">Back to Dashboard</Link></Button>
      </div>
      {error && <p className="text-sm text-[#EF4444]">{error}</p>}
      <Card>
        <CardHeader title="Customer List" subtitle={`${customers.length} shown`} />
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead><tr className="border-b border-[#213B52]/20 text-xs font-medium text-[#213B52]"><th className="pb-3">Phone</th><th className="pb-3">Successful payments</th><th className="pb-3">Total paid</th><th className="pb-3">Last payment</th></tr></thead>
            <tbody>
              {customers.map((c) => (
                <tr key={c.id} className="border-b border-[#213B52]/10">
                  <td className="py-3 font-mono">{c.phoneNumber}</td>
                  <td className="py-3">{c.successfulPayments}</td>
                  <td className="py-3">{new Intl.NumberFormat('en-KE', { style: 'currency', currency: 'KES' }).format(c.totalPaid)}</td>
                  <td className="py-3 text-xs">{c.lastPaymentDate ? new Date(c.lastPaymentDate).toLocaleDateString() : '—'}</td>
                </tr>
              ))}
              {customers.length === 0 && <tr><td colSpan={4} className="py-6 text-center text-[#213B52]">No customers found.</td></tr>}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

export default AdminCustomers;
