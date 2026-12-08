import * as React from 'react';
import { useParams, Link } from 'react-router-dom';
import { Card, CardHeader } from '../../components/ui/card';
import { Button } from '../../components/ui/button';
import { Badge } from '../../components/ui/badge';
import { api } from '../../lib/api';
import type { Transaction } from '../../lib/api';

export function PaymentFailed() {
  const { transactionId } = useParams();
  const [transaction, setTransaction] = React.useState<Transaction | null>(null);

  React.useEffect(() => {
    if (!transactionId) return;
    api.get<{ transaction: Transaction }>(`/payments/${transactionId}`).then((response) => {
      setTransaction(response.transaction);
    }).catch(() => {});
  }, [transactionId]);

  const amount = transaction?.amount ?? 0;

  return (
    <div className="max-w-md mx-auto px-4 py-12">
      <div className="text-center mb-8">
        <div className="w-16 h-16 rounded-full bg-[#EF4444]/10 flex items-center justify-center text-[#EF4444] font-bold text-2xl mx-auto mb-4">
          ×
        </div>
        <h1 className="text-2xl font-bold text-[#061528]">Payment Failed</h1>
        <p className="mt-2 text-[#213B52]">We were unable to complete your M-Pesa payment.</p>
      </div>

      <Card>
        <CardHeader title="Details" subtitle="You can try again or contact support." />
        <div className="space-y-3 text-sm">
          <div className="flex justify-between">
            <span className="text-[#213B52]">Transaction Reference</span>
            <span className="font-mono text-[#061528]">{transaction?.transactionReference}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#213B52]">Amount</span>
            <span className="font-bold text-[#061528]">
              {new Intl.NumberFormat('en-KE', { style: 'currency', currency: 'KES' }).format(amount)}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#213B52]">Status</span>
            <Badge variant="danger">Failed</Badge>
          </div>
          {transaction?.resultDescription && (
            <div className="pt-3 border-t border-[#213B52]/20 text-[#213B52]">
              {transaction.resultDescription}
            </div>
          )}
        </div>
      </Card>

      <div className="mt-8 flex gap-2 justify-center">
        <Button variant="primary" asChild>
          <Link to="/payment-details">Try Again</Link>
        </Button>
        <Button variant="secondary" asChild>
          <Link to="/">Home</Link>
        </Button>
      </div>
    </div>
  );
}

export default PaymentFailed;



