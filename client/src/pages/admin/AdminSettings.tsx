import * as React from 'react';
import { Link } from 'react-router-dom';
import { Card, CardHeader } from '../../components/ui/card';
import { Input } from '../../components/ui/input';
import { Button } from '../../components/ui/button';
import { Alert } from '../../components/ui/alert';
import { api } from '../../lib/api';
import type { ApiEnvelope } from '../../lib/api';

export function AdminSettings() {
  const [settings, setSettings] = React.useState<Record<string, string>>({});
  const [draft, setDraft] = React.useState<Record<string, string>>({});
  const [message, setMessage] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    api.get<ApiEnvelope<Record<string, string>>>('/admin/settings')
      .then((res) => { const data = res.data ?? {}; setSettings(data); setDraft(data); })
      .finally(() => setLoading(false));
  }, []);

  const save = async (key: string) => {
    setMessage(null);
    try {
      await api.patch(`/admin/settings/${encodeURIComponent(key)}`, { value: draft[key] ?? '' });
      setSettings((s) => ({ ...s, [key]: draft[key] ?? '' }));
      setMessage('Setting saved.');
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'Failed to save setting.');
    }
  };

  return (
    <div className="space-y-6">
      <div><h1 className="text-xl font-bold text-[#061528]">Settings</h1><p className="text-[#213B52]">Manage application configuration.</p></div>
      {message && <Alert variant="info">{message}</Alert>}
      <Card>
        <CardHeader title="System Settings" subtitle="Stored in the database." />
        {loading ? <p className="text-sm text-[#213B52]">Loading settings...</p> : Object.keys(settings).length === 0 ? <p className="text-sm text-[#213B52]">No settings yet.</p> : (
          <div className="space-y-4">
            {Object.keys(settings).map((key) => (
              <div key={key} className="border border-[#213B52]/10 rounded-md p-4">
                <div className="flex items-center justify-between mb-2 gap-4">
                  <span className="font-mono text-sm text-[#213B52] break-all">{key}</span>
                  <Button variant="outline" size="sm" onClick={() => save(key)}>Save</Button>
                </div>
                <Input value={draft[key] ?? ''} onChange={(e) => setDraft((d) => ({ ...d, [key]: e.target.value }))} />
              </div>
            ))}
          </div>
        )}
      </Card>
      <Button variant="outline" asChild><Link to="/admin/dashboard">Back to Dashboard</Link></Button>
    </div>
  );
}
export default AdminSettings;
