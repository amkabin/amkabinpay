import * as React from 'react';
import { Card, CardHeader } from '../ui/card';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import type { Transaction } from '../../lib/api';
import { formatKes } from '../../lib/dates';

export function TransactionDetail({ tx, onClose }: { tx: Transaction; onClose: () => void }) {
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const rows: Array<[string, string]> = [
    ['Reference', tx.transactionReference],
    ['Status', tx.status],
    ['Amount', formatKes(Number(tx.amount))],
    ['Confirmed Amount', tx.confirmedAmount ? formatKes(Number(tx.confirmedAmount)) : '—'],
    ['Phone', tx.phoneNumber],
    ['Description', tx.description],
    ['M-Pesa Receipt', tx.mpesaReceiptNumber ?? '—'],
    ['Internal Receipt', tx.receipt?.receiptNumber ?? '—'],
    ['Result Code', tx.resultCode === null || tx.resultCode === undefined ? '—' : String(tx.resultCode)],
    ['Result Description', tx.resultDescription ?? '—'],
    ['Created (EAT)', new Date(tx.createdAt).toLocaleString('en-KE', { timeZone: 'Africa/Nairobi' })],
    ['Completed (EAT)', tx.completedAt ? new Date(tx.completedAt).toLocaleString('en-KE', { timeZone: 'Africa/Nairobi' }) : '—'],
  ];

  return (
    <div className="fixed inset-0 z-20 flex items-center justify-center bg-[#061528]/50 p-4" role="dialog" aria-modal="true" aria-label="Transaction details">
      <Card className="w-full max-w-lg max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between gap-4">
          <CardHeader title="Transaction Details" subtitle={tx.transactionReference} className="mb-2" />
          <Button variant="ghost" size="sm" onClick={onClose} aria-label="Close details">Close</Button>
        </div>
        <div className="mb-4"><Badge variant={tx.status === 'SUCCESS' ? 'success' : ['FAILED', 'CANCELLED', 'TIMEOUT'].includes(tx.status) ? 'danger' : 'pending'}>{tx.status}</Badge></div>
        <dl className="divide-y divide-[#213B52]/15 text-sm">
          {rows.map(([label, value]) => (
            <div key={label} className="flex justify-between gap-4 py-2">
              <dt className="text-[#213B52]">{label}</dt>
              <dd className="text-right font-medium text-[#061528] break-all">{value}</dd>
            </div>
          ))}
        </dl>
      </Card>
    </div>
  );
}
