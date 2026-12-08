import * as React from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { Card, CardHeader } from '../../components/ui/card';

export function Home() {
  const navigate = useNavigate();
  const [phone, setPhone] = React.useState('');
  const [error, setError] = React.useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const digits = phone.replace(/\s/g, '');
    if (!/^0?[17]\d{8}$/.test(digits)) {
      setError('Enter a valid Kenyan phone number (e.g. 0712345678).');
      return;
    }
    navigate('/payment-details', { state: { phone: digits } });
  };

  return (
    <div className="max-w-md mx-auto px-4 py-12">
      <div className="text-center mb-8">
        <div className="w-12 h-12 rounded-md bg-[#061528] flex items-center justify-center text-[#06CBF6] font-bold text-xl mx-auto mb-4">
          A
        </div>
        <h1 className="text-2xl font-bold text-[#061528]">Send with M-Pesa</h1>
        <p className="mt-2 text-[#213B52]">Enter your Safaricom phone number to begin.</p>
      </div>

      <Card>
        <CardHeader title="Phone Number" subtitle="We'll send an M-Pesa STK Push to your phone." />
        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            label="Phone number"
            placeholder="0712345678"
            value={phone}
            onChange={(e) => setPhone(e.target.value.replace(/\s/g, ''))}
            error={error ?? undefined}
            autoComplete="off"
          />
          <Button type="submit" variant="primary" className="w-full">
            Continue
          </Button>
        </form>
      </Card>

      <p className="mt-6 text-center text-xs text-[#213B52]">
        Powered by Safaricom Daraja. Admin{' '}
        <Link to="/admin/login" className="text-[#06CBF6] font-medium hover:underline">
          sign in
        </Link>
      </p>
    </div>
  );
}

export default Home;

