import * as React from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { Card, CardHeader } from '../../components/ui/card';
import { Alert } from '../../components/ui/alert';
import { api } from '../../lib/api';
import type { ApiEnvelope } from '../../lib/api';

export function AdminLogin() {
  const navigate = useNavigate();
  const [email, setEmail] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [error, setError] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [checking, setChecking] = React.useState(true);

  React.useEffect(() => {
    api.get<ApiEnvelope<{ admin: unknown }>>('/auth/me')
      .then(() => navigate('/admin/dashboard', { replace: true }))
      .catch(() => setChecking(false));
  }, [navigate]);

  if (checking) {
    return (
      <div className="min-h-screen bg-[#F4F8FB] flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-4 border-[#061528] border-t-[#06CBF6] rounded-full animate-spin" />
          <p className="text-sm text-[#213B52]">Checking session...</p>
        </div>
      </div>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await api.post<ApiEnvelope<{ admin: unknown }>>('/auth/login', { email, password });
      navigate('/admin/dashboard', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed.');
      setLoading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-12">
      <div className="text-center mb-8">
        <img src="/brand/amkabin-logo.png" alt="Amkabin" className="h-14 mx-auto mb-4 object-contain" onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }} />
        <h1 className="text-2xl font-bold text-[#061528]">Admin Sign In</h1>
        <p className="mt-2 text-[#213B52]">Sign in to manage transactions and customers.</p>
      </div>
      {error && <Alert variant="error" className="mb-4">{error}</Alert>}
      <Card>
        <CardHeader title="Credentials" subtitle="Enter your admin email and password." />
        <form onSubmit={handleSubmit} className="space-y-4">
          <Input label="Email" type="email" placeholder="admin@amkabintech.co.ke" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />
          <Input label="Password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required />
          <Button type="submit" variant="primary" className="w-full" disabled={loading}>{loading ? 'Signing in...' : 'Sign In'}</Button>
        </form>
      </Card>
      <p className="mt-6 text-center text-xs text-[#213B52]"><Link to="/" className="text-[#06CBF6] hover:underline">Back to customer payments</Link></p>
    </div>
  );
}

export default AdminLogin;
