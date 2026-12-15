import * as React from 'react';
import { useParams, Link } from 'react-router-dom';
import { Card, CardHeader } from '../../components/ui/card';
import { Button } from '../../components/ui/button';
import { Badge } from '../../components/ui/badge';
import { api } from '../../lib/api';
import type { Transaction, ApiEnvelope } from '../../lib/api';

export function PaymentSuccess() {
  const { transactionId } = useParams();
  const [transaction, setTransaction] = React.useState<Transaction | null>(null);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    if (!transactionId) return;
    api.get<ApiEnvelope<{ transaction: Transaction }>>(`/payments/${transactionId}`)
      .then((res) => setTransaction(res.data?.transaction ?? null))
      .catch(() => setTransaction(null))
      .finally(() => setLoading(false));
  }, [transactionId]);

  const amount = Number(transaction?.amount ?? 0);

  return (
    <div className="max-w-md mx-auto px-4 py-12">
      <div className="text-center mb-8">
        <img src="/brand/amkabin-logo.png" alt="Amkabin" className="h-14 mx-auto mb-4 object-contain" onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }} />
        <div className="w-16 h-16 rounded-full bg-[#10B981]/10 flex items-center justify-center text-[#10B981] font-bold text-2xl mx-auto mb-4">✓</div>
        <h1 className="text-2xl font-bold text-[#061528]">Payment Successful</h1>
        <p className="mt-2 text-[#213B52]">Your M-Pesa payment was confirmed by Safaricom.</p>
      </div>
      {loading ? <p className="text-center text-sm text-[#213B52]">Loading receipt...</p> : transaction ? (
        <Card>
          <CardHeader title="Receipt" subtitle="Save this receipt for your records." />
          <div className="space-y-3 text-sm">
            <Row label="Transaction Reference" value={transaction.transactionReference} mono />
            <Row label="M-Pesa Receipt" value={transaction.mpesaReceiptNumber || '—'} mono />
            <Row label="Amount" value={new Intl.NumberFormat('en-KE', { style: 'currency', currency: 'KES' }).format(amount)} />
            <div className="flex justify-between"><span className="text-[#213B52]">Status</span><Badge variant="success">Paid</Badge></div>
          </div>
          <div className="mt-6 flex gap-2">
            <a className="inline-flex items-center justify-center rounded-md border border-[#061528] px-4 py-2 text-sm font-medium text-[#061528] hover:bg-[#F4F8FB]" href={`/api/receipts/${transaction.transactionReference}`} target="_blank" rel="noopener noreferrer">Download PDF Receipt</a>
            <Button variant="secondary" onClick={() => window.print()}>Print</Button>
          </div>
        </Card>
      ) : <p className="text-center text-sm text-[#EF4444]">Transaction not found.</p>}
      <div className="mt-8 text-center"><Link to="/" className="text-[#06CBF6] font-medium hover:underline">Make another payment</Link></div>
    </div>
  );
}

function Row({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return <div className="flex justify-between gap-4"><span className="text-[#213B52]">{label}</span><span className={mono ? 'font-mono text-[#061528] text-right' : 'font-semibold text-[#061528] text-right'}>{value}</span></div>;
}

export default PaymentSuccess;
