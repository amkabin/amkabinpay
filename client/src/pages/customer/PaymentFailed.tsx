import * as React from 'react';
import { useParams, Link } from 'react-router-dom';
import { Card, CardHeader } from '../../components/ui/card';
import { Button } from '../../components/ui/button';
import { Badge } from '../../components/ui/badge';
import { api } from '../../lib/api';
import type { Transaction, ApiEnvelope } from '../../lib/api';

export function PaymentFailed() {
  const { transactionId } = useParams();
  const [transaction, setTransaction] = React.useState<Transaction | null>(null);

  React.useEffect(() => {
    if (!transactionId) return;
    api.get<ApiEnvelope<{ transaction: Transaction }>>(`/payments/${transactionId}`)
      .then((res) => setTransaction(res.data?.transaction ?? null))
      .catch(() => setTransaction(null));
  }, [transactionId]);

  const amount = Number(transaction?.amount ?? 0);
  return (
    <div className="max-w-md mx-auto px-4 py-12">
      <div className="text-center mb-8">
        <img src="/brand/amkabin-logo.png" alt="Amkabin" className="h-14 mx-auto mb-4 object-contain" onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }} />
        <div className="w-16 h-16 rounded-full bg-[#EF4444]/10 flex items-center justify-center text-[#EF4444] font-bold text-2xl mx-auto mb-4">!</div>
        <h1 className="text-2xl font-bold text-[#061528]">Payment Not Completed</h1>
        <p className="mt-2 text-[#213B52]">This M-Pesa payment was not confirmed as successful.</p>
      </div>
      <Card>
        <CardHeader title="Details" subtitle="No receipt is issued unless M-Pesa confirms success." />
        <div className="space-y-3 text-sm">
          <Row label="Transaction Reference" value={transaction?.transactionReference || '—'} mono />
          <Row label="Amount" value={new Intl.NumberFormat('en-KE', { style: 'currency', currency: 'KES' }).format(amount)} />
          <div className="flex justify-between"><span className="text-[#213B52]">Status</span><Badge variant="danger">{transaction?.status || 'FAILED'}</Badge></div>
          {transaction?.resultDescription && <p className="pt-3 border-t border-[#213B52]/20 text-[#213B52]">{transaction.resultDescription}</p>}
        </div>
      </Card>
      <div className="mt-8 flex gap-2 justify-center">
        <Button variant="primary" asChild><Link to="/">Try Again</Link></Button>
      </div>
    </div>
  );
}
function Row({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return <div className="flex justify-between gap-4"><span className="text-[#213B52]">{label}</span><span className={mono ? 'font-mono text-[#061528] text-right' : 'font-semibold text-[#061528] text-right'}>{value}</span></div>;
}
export default PaymentFailed;
