import * as React from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { Card, CardHeader } from '../../components/ui/card';
import { Alert } from '../../components/ui/alert';
import { api } from '../../lib/api';

interface PaymentDetailsState {
  phone: string;
}

export function PaymentDetails() {
  const navigate = useNavigate();
  const location = useLocation() as unknown as { state?: PaymentDetailsState };
  const phone = location.state?.phone || '';

  const [amount, setAmount] = React.useState('');
  const [description, setDescription] = React.useState('');
  const [accountReference, setAccountReference] = React.useState('');
  const [error, setError] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const amountValue = Number(amount);
    if (!amount || amountValue < 1 || amountValue > 250000) {
      setError('Amount must be between 1 and 250,000 KES.');
      return;
    }
    if (!description.trim()) {
      setError('Description is required.');
      return;
    }
    if (!accountReference.trim()) {
      setError('Account reference is required (max 12 characters).');
      return;
    }
    if (accountReference.length > 12) {
      setError('Account reference must be 12 characters or fewer.');
      return;
    }

    setLoading(true);
    try {
      const response = await api.post<{
        transactionId: string;
        transactionReference: string;
        merchantRequestId: string;
        checkoutRequestId: string;
        customerMessage: string;
      }>('/payments', {
        phoneNumber: phone,
        amount: amountValue,
        description: description.trim(),
        accountReference: accountReference.trim(),
      });
      navigate(`/payment-processing/${response.transactionId}`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to start payment.');
      setLoading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-12">
      <div className="text-center mb-8">
        <div className="w-12 h-12 rounded-md bg-[#061528] flex items-center justify-center text-[#06CBF6] font-bold text-xl mx-auto mb-4">
          A
        </div>
        <h1 className="text-2xl font-bold text-[#061528]">Payment Details</h1>
        <p className="mt-2 text-[#213B52]">Enter the amount and description for this payment.</p>
      </div>

      <Card>
        <CardHeader title="Amount &amp; Description" subtitle={`STK Push will be sent to ${formatPhone(phone)}.`} />
        <Alert variant="info" className="mb-6">
          To: <span className="font-mono text-sm">{formatPhone(phone)}</span>
        </Alert>
        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            label="Amount (KES)"
            type="number"
            placeholder="1000"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            error={error ?? undefined}
          />
          <Input
            label="Description"
            placeholder="e.g. School fees payment"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
          <Input
            label="Account Reference"
            placeholder="e.g. INV-001"
            value={accountReference}
            onChange={(e) => setAccountReference(e.target.value)}
          />
          <Button type="submit" variant="primary" className="w-full" disabled={loading}>
            {loading ? 'Sending STK Push…' : 'Send STK Push'}
          </Button>
        </form>
      </Card>

      <p className="mt-6 text-center text-xs text-[#213B52]">
        <Link to="/" className="text-[#06CBF6] hover:underline">Change phone number</Link>
      </p>
    </div>
  );
}

function formatPhone(phone: string): string {
  const p = phone.replace(/\s/g, '');
  if (p.startsWith('0')) return `+254${p.slice(1)}`;
  if (p.startsWith('254')) return `+${p}`;
  return `+254${p}`;
}

export default PaymentDetails;



