import * as React from 'react';
import { Link } from 'react-router-dom';
import { Card, CardHeader } from '../../components/ui/card';
import { Button } from '../../components/ui/button';
import { api } from '../../lib/api';
import type { Transaction } from '../../lib/api';

interface Customer extends Transaction {
  transactionCount: number;
}

export function AdminCustomers() {
  const [customers, setCustomers] = React.useState<Customer[]>([]);

  React.useEffect(() => {
    api.get<{ data: { customers: Customer[] } }>('/admin/customers').then((response) => {
      setCustomers(response.data.customers);
    }).catch(() => {});
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-[#061528]">Customers</h1>
          <p className="text-[#213B52]">Registered M-Pesa customers.</p>
        </div>
        <Button variant="outline" asChild className="ml-4">
          <Link to="/admin/dashboard">Back to Dashboard</Link>
        </Button>
      </div>

      <Card>
        <CardHeader title="Customer List" subtitle={customers.length} />
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead>
              <tr className="border-b border-[#213B52]/20 text-xs font-medium text-[#213B52]">
                <th className="pb-3">Name</th>
                <th className="pb-3">Phone</th>
                <th className="pb-3">Transactions</th>
                <th className="pb-3">Joined</th>
              </tr>
            </thead>
            <tbody>
              {(customers || []).map((c: Customer) => (
                <tr key={c.id} className="border-b border-[#213B52]/20 hover:bg-[#F4F8FB]/50">
                  <td className="py-3">{c.customer.fullName}</td>
                  <td className="py-3 font-mono">{c.phoneNumber}</td>
                  <td className="py-3">{c.transactionCount}</td>
                  <td className="py-3 font-mono text-xs">{new Date(c.createdAt).toLocaleDateString()}</td>
                </tr>
              ))}
              {(customers || []).length === 0 && (
                <tr>
                  <td colSpan={4} className="py-6 text-center text-[#213B52]">No customers found.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

export default AdminCustomers;



