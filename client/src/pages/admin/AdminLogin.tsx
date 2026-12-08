import * as React from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { Card, CardHeader } from '../../components/ui/card';
import { Alert } from '../../components/ui/alert';
import { api } from '../../lib/api';

export function AdminLogin() {
  const navigate = useNavigate();
  const [email, setEmail] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [error, setError] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await api.post('/auth/login', { email, password });
      navigate('/admin/dashboard', { replace: true });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Login failed.');
      setLoading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-12">
      <div className="text-center mb-8">
        <div className="w-12 h-12 rounded-md bg-[#061528] flex items-center justify-center text-[#06CBF6] font-bold text-xl mx-auto mb-4">
          A
        </div>
        <h1 className="text-2xl font-bold text-[#061528]">Admin Sign In</h1>
        <p className="mt-2 text-[#213B52]">Sign in to manage transactions and customers.</p>
      </div>

      {error && <Alert variant="error">{error}</Alert>}

      <Card>
        <CardHeader title="Credentials" subtitle="Enter your admin email and password." />
        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            label="Email"
            type="email"
            placeholder="admin@amkabintech.co.ke"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
          />
          <Input
            label="Password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
          />
          <Button type="submit" variant="primary" className="w-full" disabled={loading}>
            {loading ? 'Signing in…' : 'Sign In'}
          </Button>
        </form>
      </Card>

      <p className="mt-6 text-center text-xs text-[#213B52]">
        <Link to="/" className="text-[#06CBF6] hover:underline">Back to customer payments</Link>
      </p>
    </div>
  );
}

export default AdminLogin;

