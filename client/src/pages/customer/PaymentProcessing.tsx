import * as React from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Card, CardHeader } from '../../components/ui/card';
import { Loading } from '../../components/ui/spinner';
import { Button } from '../../components/ui/button';
import { Badge } from '../../components/ui/badge';
import { Alert } from '../../components/ui/alert';
import { api } from '../../lib/api';
import type { Transaction, ApiEnvelope } from '../../lib/api';

export function PaymentProcessing() {
  const navigate = useNavigate();
  const { transactionId } = useParams();
  const [status, setStatus] = React.useState<string>('PENDING');
  const [error, setError] = React.useState<string | null>(null);
  const attempts = React.useRef(0);

  React.useEffect(() => {
    if (!transactionId) return;
    let mounted = true;
    let timer: number | undefined;
    const tick = async () => {
      attempts.current += 1;
      try {
        const res = await api.get<ApiEnvelope<{ transaction: Transaction }>>(`/payments/${transactionId}/poll`);
        const tx = res.data?.transaction;
        if (!mounted || !tx) return;
        setStatus(tx.status);
        if (tx.status === 'SUCCESS') { navigate(`/payment-success/${transactionId}`, { replace: true }); return; }
        if (['FAILED', 'CANCELLED', 'TIMEOUT'].includes(tx.status)) { navigate(`/payment-failed/${transactionId}`, { replace: true }); return; }
        if (attempts.current >= 24) { setError('Payment is taking longer than expected. If you completed the prompt, wait a moment then refresh this page.'); return; }
        timer = window.setTimeout(tick, 5000);
      } catch (err) {
        if (!mounted) return;
        if (attempts.current >= 24) { setError(err instanceof Error ? err.message : 'Failed to check status.'); return; }
        timer = window.setTimeout(tick, 5000);
      }
    };
    tick();
    return () => { mounted = false; if (timer) window.clearTimeout(timer); };
  }, [transactionId, navigate]);

  return (
    <div className="max-w-md mx-auto px-4 py-12">
      <div className="text-center mb-8">
        <img src="/brand/amkabin-logo.png" alt="Amkabin" className="h-14 mx-auto mb-4 object-contain" onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }} />
        <h1 className="text-2xl font-bold text-[#061528]">Processing Payment</h1>
        <p className="mt-2 text-[#213B52]">Complete the M-Pesa prompt on your phone. We only confirm after Safaricom reports the result.</p>
      </div>
      <Card>
        <CardHeader title="Status" subtitle="Waiting for M-Pesa confirmation." />
        {error ? (
          <div className="space-y-4">
            <Alert variant="info">{error}</Alert>
            <div className="flex gap-2">
              <Button variant="outline" className="flex-1" onClick={() => window.location.reload()}>Check again</Button>
              <Button variant="secondary" className="flex-1" onClick={() => navigate('/')}>Start over</Button>
            </div>
          </div>
        ) : (
          <Loading message="Checking payment status...">
            <Badge variant="pending">{status}</Badge>
          </Loading>
        )}
      </Card>
    </div>
  );
}
export default PaymentProcessing;
