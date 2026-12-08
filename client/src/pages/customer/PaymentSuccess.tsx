import * as React from 'react';
import { useParams, Link } from 'react-router-dom';
import { Card, CardHeader } from '../../components/ui/card';
import { Button } from '../../components/ui/button';
import { Badge } from '../../components/ui/badge';
import { api } from '../../lib/api';
import type { Transaction } from '../../lib/api';

export function PaymentSuccess() {
  const { transactionId } = useParams();
  const [transaction, setTransaction] = React.useState<Transaction | null>(null);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    if (!transactionId) return;
    api.get<{ transaction: Transaction }>(`/payments/${transactionId}`).then((response) => {
      setTransaction(response.transaction);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, [transactionId]);

  const amount = transaction?.amount ?? 0;
  const receiptNumber = transaction?.mpesaReceiptNumber || '—';

  return (
    <div className="max-w-md mx-auto px-4 py-12">
      <div className="text-center mb-8">
        <div className="w-16 h-16 rounded-full bg-[#10B981]/10 flex items-center justify-center text-[#10B981] font-bold text-2xl mx-auto mb-4">
          ✓
        </div>
        <h1 className="text-2xl font-bold text-[#061528]">Payment Successful</h1>
        <p className="mt-2 text-[#213B52]">Your M-Pesa payment was completed successfully.</p>
      </div>

      {loading ? (
        <div className="text-center py-10">
          <p className="text-sm text-[#213B52]">Loading receipt…</p>
        </div>
      ) : (
        <Card>
          <CardHeader title="Receipt" subtitle="Save this receipt for your records." />
          <div className="space-y-3 text-sm">
            <div className="flex justify-between">
              <span className="text-[#213B52]">Transaction Reference</span>
              <span className="font-mono text-[#061528]">{transaction!.transactionReference}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#213B52]">M-Pesa Receipt</span>
              <span className="font-mono text-[#061528]">{receiptNumber}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#213B52]">Amount</span>
              <span className="font-bold text-[#061528]">
                {new Intl.NumberFormat('en-KE', { style: 'currency', currency: 'KES' }).format(amount)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#213B52]">Status</span>
              <Badge variant="success">Paid</Badge>
            </div>
          </div>
          <div className="mt-6 flex gap-2">
            <Button variant="outline" asChild>
              <a href={`/api/receipts/${transaction!.transactionReference}`} target="_blank" rel="noopener noreferrer">
                Download PDF Receipt
              </a>
            </Button>
            <Button variant="secondary" onClick={() => window.print()}>
              Print
            </Button>
          </div>
        </Card>
      )}

      <div className="mt-8 text-center">
        <Link to="/" className="text-[#06CBF6] font-medium hover:underline">Make another payment</Link>
      </div>
    </div>
  );
}

export default PaymentSuccess;



