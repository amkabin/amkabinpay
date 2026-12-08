import * as React from 'react';
import { Link } from 'react-router-dom';
import { Card, CardHeader } from '../../components/ui/card';
import { Input } from '../../components/ui/input';
import { Button } from '../../components/ui/button';
import { Alert } from '../../components/ui/alert';
import { api } from '../../lib/api';

export function AdminSettings() {
  const [settings, setSettings] = React.useState<Record<string, string>>({});
  const [editing, setEditing] = React.useState<string | null>(null);
  const [values, setValues] = React.useState<Record<string, string>>({});
  const [message, setMessage] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    api.get<{ data: Record<string, string> }>('/admin/settings').then((response) => {
      setSettings(response.data);
      setValues(response.data);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, []);

  const saveSetting = async (key: string) => {
    try {
      await api.patch(`/admin/settings/${key}`, { value: values[key] });
      setEditing(null);
      setMessage('Setting saved.');
      setTimeout(() => setMessage(null), 3000);
    } catch {
      setMessage('Failed to save setting.');
      setTimeout(() => setMessage(null), 3000);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-[#061528]">Settings</h1>
        <p className="text-[#213B52]">Manage application configuration.</p>
      </div>

      {message && <Alert variant="info">{message}</Alert>}

      <Card>
        <CardHeader title="System Settings" subtitle="Update key-value configuration." />
        {loading ? (
          <div className="h-48 flex items-center justify-center">
            <p className="text-[#213B52]">Loading settings…</p>
          </div>
        ) : (
          <div className="space-y-4">
            {Object.entries(settings).map(([key, value]) => {
              const isEditing = editing === key;
              return (
                <Card key={key} className="p-4 border-[#213B52]/20">
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-mono text-sm text-[#213B52]">{key}</span>
                    {isEditing ? (
                      <Button variant="success" size="sm" onClick={() => saveSetting(key)}>
                        Save
                      </Button>
                    ) : (
                      <Button variant="outline" size="sm" onClick={() => {
                        setEditing(key);
                        setValues((v) => ({ ...v, [key]: value }));
                      }}>
                        Edit
                      </Button>
                    )}
                  </div>
                  {isEditing ? (
                    <Input
                      value={values[key] || ''}
                      onChange={(e) => setValues((v) => ({ ...v, [key]: e.target.value }))}
                    />
                  ) : (
                    <p className="text-sm text-[#061528]">{value}</p>
                  )}
                </Card>
              );
            })}
          </div>
        )}
      </Card>

      <div className="mt-4">
        <Button variant="outline" asChild className="ml-4">
          <Link to="/admin/dashboard">Back to Dashboard</Link>
        </Button>
      </div>
    </div>
  );
}

export default AdminSettings;

