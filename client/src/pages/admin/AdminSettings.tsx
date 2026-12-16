import * as React from 'react';
import { Card, CardHeader } from '../../components/ui/card';
import { Input } from '../../components/ui/input';
import { Button } from '../../components/ui/button';
import { Alert } from '../../components/ui/alert';
import { api } from '../../lib/api';
import type { ApiEnvelope } from '../../lib/api';

interface SettingsData {
  paymentEnvironment: string;
  livePayments: boolean;
  configuration: Record<string, string | boolean | null>;
  company: Record<string, string>;
}

const editable = ['name', 'email', 'phone', 'address'] as const;

export default function AdminSettings() {
  const [settings, setSettings] = React.useState<SettingsData | null>(null);
  const [draft, setDraft] = React.useState<Record<string, string>>({});
  const [message, setMessage] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    api.get<ApiEnvelope<SettingsData>>('/admin/settings')
      .then((res) => {
        setSettings(res.data ?? null);
        setDraft(res.data?.company ?? {});
      })
      .catch((e) => setMessage(e instanceof Error ? e.message : 'Failed to load settings.'))
      .finally(() => setLoading(false));
  }, []);

  const save = async (key: string) => {
    setMessage(null);
    try {
      await api.patch(`/admin/settings/company.${key}`, { value: draft[key] ?? '' });
      setMessage('Setting saved.');
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'Failed to save setting.');
    }
  };

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-bold text-navy">Settings</h1>
      {message && <Alert variant="info">{message}</Alert>}
      <Card>
        <CardHeader title="Payment configuration" subtitle="Read-only. Change these in server environment variables." />
        {loading ? <p className="text-sm text-secondary">Loading...</p> : settings && (
          <dl className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
            {Object.entries(settings.configuration).map(([key, value]) => (
              <div key={key} className="flex justify-between gap-4 border-b border-secondary/10 py-2">
                <dt className="text-secondary">{key}</dt>
                <dd className="font-medium text-navy text-right">{String(value)}</dd>
              </div>
            ))}
            <div className="flex justify-between gap-4 py-2"><dt className="text-secondary">environment</dt><dd className="font-medium text-navy">{settings.paymentEnvironment}</dd></div>
            <div className="flex justify-between gap-4 py-2"><dt className="text-secondary">livePayments</dt><dd className="font-medium text-navy">{String(settings.livePayments)}</dd></div>
          </dl>
        )}
      </Card>
      <Card>
        <CardHeader title="Company details" subtitle="Stored in the database and shown on receipts." />
        <div className="space-y-4">
          {editable.map((key) => (
            <div key={key} className="flex items-end gap-3">
              <Input label={`Company ${key}`} value={draft[key] ?? ''} onChange={(e) => setDraft((d) => ({ ...d, [key]: e.target.value }))} className="flex-1" />
              <Button variant="outline" onClick={() => save(key)}>Save</Button>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
