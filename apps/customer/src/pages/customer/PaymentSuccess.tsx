import * as React from 'react';
import { useParams, Link } from 'react-router-dom';
import { Button } from '../../components/ui/button';
import { Alert } from '../../components/ui/alert';
import { ReceiptView, type ReceiptData } from '../../components/receiptView';
import { api } from '../../lib/api';
import type { ApiEnvelope } from '../../lib/api';

export function PaymentSuccess() {
  const { transactionId } = useParams();
  const [receipt, setReceipt] = React.useState<ReceiptData | null>(null);
  const [reference, setReference] = React.useState('');
  const [error, setError] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    if (!transactionId) return;
    api.get<ApiEnvelope<{ transaction: { transactionReference: string } }>>(`/payments/${transactionId}`)
      .then(async (res) => {
        const ref = res.data?.transaction?.transactionReference;
        if (!ref) throw new Error('Transaction not found.');
        setReference(ref);
        const data = await api.get<ApiEnvelope<ReceiptData>>(`/receipts/${ref}/data`);
        setReceipt(data.data ?? null);
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load receipt.'))
      .finally(() => setLoading(false));
  }, [transactionId]);

  return (
    <div className="max-w-lg mx-auto px-4 py-12 print:max-w-none">
      <div className="text-center mb-8">
        <img src="/brand/amkabin-logo.png" alt="Amkabin" className="h-14 mx-auto mb-4 object-contain" />
        <h1 className="text-2xl font-bold text-navy">Payment Successful</h1>
        <p className="mt-2 text-secondary">Confirmed by Safaricom. Your official receipt is below.</p>
      </div>
      {loading && <p className="text-center text-sm text-secondary">Loading receipt...</p>}
      {error && <Alert variant="error">{error}</Alert>}
      {receipt && (
        <>
          <ReceiptView receipt={receipt} />
          <div className="mt-6 flex flex-wrap gap-2 print:hidden">
            <Button variant="primary" onClick={() => window.print()}>Print Receipt</Button>
            {import.meta.env.VITE_API_URL && (
              <a className="inline-flex items-center justify-center rounded-md border border-navy px-4 py-2 text-sm font-medium text-navy hover:bg-workspace"
                href={`${import.meta.env.VITE_API_URL}/receipts/${reference}`} target="_blank" rel="noopener noreferrer">Download PDF</a>
            )}
          </div>
        </>
      )}
      <div className="mt-8 text-center print:hidden"><Link to="/" className="text-cyan font-medium hover:underline">Make another payment</Link></div>
    </div>
  );
}
export default PaymentSuccess;
