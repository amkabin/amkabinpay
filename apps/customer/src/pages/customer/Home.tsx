import * as React from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { Card, CardHeader } from '../../components/ui/card';
import { Alert } from '../../components/ui/alert';
import { normalizeKenyanPhone } from '../../lib/phone';

export function Home() {
  const navigate = useNavigate();
  const [phone, setPhone] = React.useState('');
  const [error, setError] = React.useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const normalized = normalizeKenyanPhone(phone);
    if (!normalized) {
      setError('Enter a valid Safaricom number: 07XXXXXXXX, 01XXXXXXXX or 2547XXXXXXXX.');
      return;
    }
    navigate('/payment', { state: { phone: normalized } });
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
          <Input label="Safaricom phone number" placeholder="0712345678" value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" inputMode="tel" required />
          <Button type="submit" variant="primary" className="w-full">Continue</Button>
        </form>
      </Card>
      <p className="mt-6 text-center text-xs text-[#213B52]">Powered by Safaricom Daraja. Admin <a href={import.meta.env.VITE_ADMIN_URL || '/admin/login'} className="text-[#06CBF6] font-medium hover:underline" target="_blank" rel="noopener noreferrer">sign in</a></p>
    </div>
  );
}
export default Home;
