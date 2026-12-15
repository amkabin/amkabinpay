import * as React from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { Card, CardHeader } from '../../components/ui/card';
import { Alert } from '../../components/ui/alert';

export function Home() {
  const navigate = useNavigate();
  const [phone, setPhone] = React.useState('');
  const [error, setError] = React.useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const digits = phone.replace(/[\s-]/g, '');
    if (!/^(?:0|\+?254)?([17]\d{8})$/.test(digits)) {
      setError('Enter a valid Kenyan phone number (e.g. 0712345678).');
      return;
    }
    const normalized = digits.startsWith('0') ? `254${digits.slice(1)}` : digits.startsWith('+') ? digits.slice(1) : digits.startsWith('254') ? digits : `254${digits}`;
    navigate('/payment-details', { state: { phone: normalized } });
  };

  return (
    <div className="max-w-md mx-auto px-4 py-12">
      <div className="text-center mb-8">
        <img src="/brand/amkabin-logo.png" alt="Amkabin" className="h-16 mx-auto mb-4 object-contain" onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }} />
        <h1 className="text-2xl font-bold text-[#061528]">Pay with M-Pesa</h1>
        <p className="mt-2 text-[#213B52]">Enter your Safaricom phone number to receive an STK prompt.</p>
      </div>
      <Card>
        <CardHeader title="Phone Number" subtitle="You will confirm the payment on your phone." />
        {error && <Alert variant="error" className="mb-4">{error}</Alert>}
        <form onSubmit={handleSubmit} className="space-y-4">
          <Input label="Phone number" placeholder="0712345678" value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" required />
          <Button type="submit" variant="primary" className="w-full">Continue</Button>
        </form>
      </Card>
      <p className="mt-6 text-center text-xs text-[#213B52]">Powered by Safaricom Daraja. Admin <Link to="/admin/login" className="text-[#06CBF6] font-medium hover:underline">sign in</Link></p>
    </div>
  );
}
export default Home;
