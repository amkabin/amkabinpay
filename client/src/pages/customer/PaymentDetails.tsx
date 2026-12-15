import * as React from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { Card, CardHeader } from '../../components/ui/card';
import { Alert } from '../../components/ui/alert';
import { api } from '../../lib/api';
import type { ApiEnvelope } from '../../lib/api';

interface PaymentDetailsState { phone: string; }

export function PaymentDetails() {
  const navigate = useNavigate();
  const location = useLocation();
  const phone = (location.state as PaymentDetailsState | null)?.phone || '';
  const [amount, setAmount] = React.useState('');
  const [description, setDescription] = React.useState('');
  const [accountReference, setAccountReference] = React.useState('');
  const [error, setError] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(false);

  React.useEffect(() => { if (!phone) navigate('/'); }, [phone, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const amountValue = Number(amount);
    if (!Number.isInteger(amountValue) || amountValue < 1 || amountValue > 250000) return setError('Amount must be a whole number between 1 and 250,000 KES.');
    if (!description.trim()) return setError('Description is required.');
    if (!accountReference.trim() || accountReference.trim().length > 12) return setError('Account reference is required (max 12 characters).');
    setLoading(true);
    try {
      const res = await api.post<ApiEnvelope<{ transactionId: string }>>('/payments', {
        phoneNumber: phone,
        amount: amountValue,
        description: description.trim(),
        accountReference: accountReference.trim(),
      });
      const transactionId = res.data?.transactionId;
      if (!transactionId) throw new Error('Payment request was not accepted.');
      navigate(`/payment-processing/${transactionId}`, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to start payment.');
      setLoading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-12">
      <div className="text-center mb-8">
        <img src="/brand/amkabin-logo.png" alt="Amkabin" className="h-14 mx-auto mb-4 object-contain" onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }} />
        <h1 className="text-2xl font-bold text-[#061528]">Payment Details</h1>
        <p className="mt-2 text-[#213B52]">Enter the amount and description for this payment.</p>
      </div>
      <Card>
        <CardHeader title="Amount & Description" subtitle="An M-Pesa STK push will be sent to your phone." />
        <Alert variant="info" className="mb-6">To: <span className="font-mono text-sm">{phone}</span></Alert>
        {error && <Alert variant="error" className="mb-4">{error}</Alert>}
        <form onSubmit={handleSubmit} className="space-y-4">
          <Input label="Amount (KES)" type="number" min={1} max={250000} step={1} placeholder="1000" value={amount} onChange={(e) => setAmount(e.target.value)} required />
          <Input label="Description" placeholder="e.g. School fees payment" value={description} onChange={(e) => setDescription(e.target.value)} required maxLength={200} />
          <Input label="Account Reference" placeholder="e.g. INV-001" value={accountReference} onChange={(e) => setAccountReference(e.target.value)} required maxLength={12} />
          <Button type="submit" variant="primary" className="w-full" disabled={loading}>{loading ? 'Sending STK Push...' : 'Send STK Push'}</Button>
        </form>
      </Card>
      <p className="mt-6 text-center text-xs text-[#213B52]"><Link to="/" className="text-[#06CBF6] hover:underline">Change phone number</Link></p>
    </div>
  );
}
export default PaymentDetails;
