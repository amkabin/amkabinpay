export interface ApiErrorShape { code: string; message: string; }
export interface ApiEnvelope<T> { success: boolean; data?: T; error?: ApiErrorShape; }

export interface Transaction {
  id: string;
  transactionReference: string;
  customer?: { fullName: string; phoneNumber: string };
  phoneNumber: string;
  amount: number | string;
  description: string;
  accountReference: string;
  confirmedAmount?: string | number | null;
  completedAt?: string | null;
  status: string;
  resultCode?: number | null;
  resultDescription?: string | null;
  mpesaReceiptNumber?: string | null;
  transactionDate?: string | null;
  createdAt: string;
  receipt?: { receiptNumber: string } | null;
}

export interface ApiClient {
  get: <T = unknown>(path: string, init?: RequestInit) => Promise<T>;
  post: <T = unknown>(path: string, body?: unknown, init?: RequestInit) => Promise<T>;
  put: <T = unknown>(path: string, body?: unknown, init?: RequestInit) => Promise<T>;
  patch: <T = unknown>(path: string, body?: unknown, init?: RequestInit) => Promise<T>;
  del: <T = unknown>(path: string, init?: RequestInit) => Promise<T>;
  exportBlob: (path: string, body?: unknown) => Promise<Blob>;
}

async function parseResponse<T>(response: Response): Promise<T> {
  const contentType = response.headers.get('content-type') ?? '';
  if (!contentType.includes('application/json')) {
    if (!response.ok) throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    throw new Error(`Expected JSON response but received ${contentType || 'no content-type'}.`);
  }
  const payload = (await response.json()) as ApiEnvelope<unknown>;
  if (!response.ok || payload.success === false) {
    const message = payload.error?.message || `HTTP ${response.status}: ${response.statusText}`;
    const error = new Error(message) as Error & { code?: string; status?: number };
    error.code = payload.error?.code;
    error.status = response.status;
    throw error;
  }
  return payload as T;
}

export const api = createClient(import.meta.env.VITE_API_URL ?? '/api');
export function createClient(baseUrl = import.meta.env.VITE_API_URL ?? '/api'): ApiClient {
  let csrfToken: string | null = null;
  const getCsrf = async () => {
    if (csrfToken) return csrfToken;
    const res = await fetch(`${baseUrl}/auth/csrf`, { credentials: 'include' });
    const payload = (await res.json()) as ApiEnvelope<{ csrfToken: string }>;
    csrfToken = payload.data?.csrfToken ?? null;
    return csrfToken;
  };
  const request = async <T = unknown>(method: string, path: string, body?: unknown, init: RequestInit = {}): Promise<T> => {
    const headers: Record<string, string> = { ...((init.headers as Record<string, string>) ?? {}) };
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(method.toUpperCase())) {
      const token = await getCsrf().catch(() => null);
      if (token) headers['X-CSRF-Token'] = token;
    }
    const response = await fetch(`${baseUrl}${path}`, { ...init, method, headers, credentials: 'include', body: body !== undefined ? JSON.stringify(body) : undefined });
    if (response.status === 401 || response.status === 403) csrfToken = null;
    return parseResponse<T>(response);
  };
  const exportBlob = async (path: string, body?: unknown): Promise<Blob> => {
    const token = await getCsrf();
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (token) headers['X-CSRF-Token'] = token;
    const response = await fetch(`${baseUrl}${path}`, { method: 'POST', headers, credentials: 'include', body: JSON.stringify(body ?? {}) });
    if (!response.ok) throw new Error('Export failed.');
    return response.blob();
  };
  return {
    exportBlob,
    get: <T = unknown>(path: string, init?: RequestInit) => request<T>('GET', path, undefined, init),
    post: <T = unknown>(path: string, body?: unknown, init?: RequestInit) => request<T>('POST', path, body, init),
    put: <T = unknown>(path: string, body?: unknown, init?: RequestInit) => request<T>('PUT', path, body, init),
    patch: <T = unknown>(path: string, body?: unknown, init?: RequestInit) => request<T>('PATCH', path, body, init),
    del: <T = unknown>(path: string, init?: RequestInit) => request<T>('DELETE', path, undefined, init),
  };
}
