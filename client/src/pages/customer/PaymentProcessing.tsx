import * as React from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Card, CardHeader } from '../../components/ui/card';
import { Loading } from '../../components/ui/spinner';
import { Button } from '../../components/ui/button';
import { Badge } from '../../components/ui/badge';
import { Alert } from '../../components/ui/alert';
import { api } from '../../lib/api';
import type { Transaction } from '../../lib/api';

export function PaymentProcessing() {
  const navigate = useNavigate();
  const { transactionId } = useParams();
  const [status, setStatus] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [pollCount, setPollCount] = React.useState(0);

  React.useEffect(() => {
    if (!transactionId) return;

    let mounted = true;

    const fetchStatus = async () => {
      try {
        const response = await api.get<{ transaction: Transaction }>(
          `/payments/${transactionId}/poll`,
        );
        if (mounted) {
          setStatus(response.transaction.status);
          if (response.transaction.status === 'SUCCESS') {
            navigate(`/payment-success/${transactionId}`);
          } else if (
            response.transaction.status === 'FAILED' ||
            response.transaction.status === 'CANCELLED' ||
            response.transaction.status === 'TIMEOUT'
          ) {
            navigate(`/payment-failed/${transactionId}`);
          }
        }
      } catch (err: unknown) {
        if (mounted) setError(err instanceof Error ? err.message : 'Failed to check status.');
      }
    };

    fetchStatus();
    const interval = setInterval(() => {
      setPollCount((c) => c + 1);
      if (pollCount >= 20) {
        clearInterval(interval);
        if (mounted) setError('Payment is taking longer than expected.');
      }
      fetchStatus();
    }, 5000);

    return () => {
      mounted = false;
      clearInterval(interval);
    };
  }, [transactionId, navigate, pollCount]);

  return (
    <div className="max-w-md mx-auto px-4 py-12">
      <div className="text-center mb-8">
        <div className="w-12 h-12 rounded-md bg-[#061528] flex items-center justify-center text-[#06CBF6] font-bold text-xl mx-auto mb-4">
          A
        </div>
        <h1 className="text-2xl font-bold text-[#061528]">Processing Payment</h1>
        <p className="mt-2 text-[#213B52]">Please complete the M-Pesa prompt on your phone.</p>
      </div>

      <Card>
        <CardHeader title="Status" subtitle="We are verifying your payment with Safaricom." />
        {error ? (
          <div className="text-center py-6">
            <Alert variant="error">{error}</Alert>
            <Button variant="outline" className="w-full mt-4" onClick={() => navigate('/payment-details')}>
              Try Again
            </Button>
          </div>
        ) : (
          <Loading message="Checking payment status…">
            <Badge variant="pending">{status || 'Pending'}</Badge>
          </Loading>
        )}
      </Card>
    </div>
  );
}

export default PaymentProcessing;



