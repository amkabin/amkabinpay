import * as React from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { Card, CardHeader } from '../../components/ui/card';
import { Alert } from '../../components/ui/alert';
import { api } from '../../lib/api';
import type { ApiEnvelope } from '../../lib/api';
import { formatPhoneForDisplay } from '../../lib/phone';

interface DetailsState { phone: string }
const MAX_AMOUNT = 250000;

export function PaymentDetails() {
  const navigate = useNavigate();
  const location = useLocation();
  const phone = (location.state as DetailsState | null)?.phone || '';
  const [amount, setAmount] = React.useState('');
  const [error, setError] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(false);

  React.useEffect(() => { if (!phone) navigate('/', { replace: true }); }, [phone, navigate]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (loading) return;
    setError(null);
    const value = Number(amount);
    if (!Number.isInteger(value) || value < 1 || value > MAX_AMOUNT) {
      setError(`Enter a whole amount between KES 1 and ${MAX_AMOUNT.toLocaleString()}.`);
      return;
    }
    setLoading(true);
    try {
      const response = await api.post<ApiEnvelope<{ transactionId: string }>>('/payments', {
        phoneNumber: phone,
        amount: value,
        idempotencyKey: crypto.randomUUID(),
      });
      const id = response.data?.transactionId;
      if (!id) throw new Error('Payment request was not accepted.');
      navigate(`/payment/status/${id}`, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to start payment.');
      setLoading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-12">
      <div className="text-center mb-8">
        <img src="/brand/amkabin-logo.png" alt="Amkabin" className="h-14 mx-auto mb-4 object-contain" />
        <h1 className="text-2xl font-bold text-navy">Payment Details</h1>
        <p className="mt-2 text-secondary">Confirm your number and enter the amount to pay.</p>
      </div>
      <Card>
        <CardHeader title="Payment Details" subtitle="An M-Pesa prompt will be sent to your phone." />
        <Alert variant="info" className="mb-6">Paying from <span className="font-mono text-sm">{formatPhoneForDisplay(phone)}</span></Alert>
        {error && <Alert variant="error" className="mb-4">{error}</Alert>}
        <form onSubmit={submit} className="space-y-4" noValidate>
          <Input label="Amount (KES)" type="number" min={1} max={MAX_AMOUNT} step={1} placeholder="1000" value={amount} onChange={(e) => setAmount(e.target.value)} required />
          <Button type="submit" variant="primary" className="w-full" disabled={loading}>
            {loading ? 'Sending M-Pesa prompt...' : 'Pay Now'}
          </Button>
        </form>
        <p className="mt-4 text-xs text-secondary">Description and payment reference are generated automatically.</p>
      </Card>
      <p className="mt-6 text-center text-xs text-secondary"><Link to="/" className="text-navy underline hover:no-underline">Change phone number</Link></p>
    </div>
  );
}
export default PaymentDetails;
