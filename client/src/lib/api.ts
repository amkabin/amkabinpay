import { z } from 'zod';

export const ApiErrorSchema = z.object({
  success: z.literal(false),
  error: z.object({
    code: z.string(),
    message: z.string(),
  }),
});

export type ApiError = z.infer<typeof ApiErrorSchema>;

export interface Transaction {
  id: string;
  transactionReference: string;
  customer: { fullName: string; phoneNumber: string };
  phoneNumber: string;
  amount: number;
  description: string;
  accountReference: string;
  status: string;
  resultCode?: number;
  resultDescription?: string;
  mpesaReceiptNumber?: string;
  transactionDate?: string;
  createdAt: string;
  receipt?: { receiptNumber: string };
}

export interface ApiClient {
  get: <T = unknown>(path: string, init?: RequestInit) => Promise<T>;
  post: <T = unknown>(path: string, body?: unknown, init?: RequestInit) => Promise<T>;
  put: <T = unknown>(path: string, body?: unknown, init?: RequestInit) => Promise<T>;
  patch: <T = unknown>(path: string, body?: unknown, init?: RequestInit) => Promise<T>;
  del: <T = unknown>(path: string, init?: RequestInit) => Promise<T>;
}

function json<T>(response: Response): Promise<T> {
  const contentType = response.headers.get('content-type') ?? '';
  if (!contentType.includes('application/json')) {
    return Promise.reject(new Error('Unexpected response format.')) as Promise<T>;
  }
  return response.json() as Promise<T>;
}

function throwIfError(response: Response): void {
  if (response.ok) return;
  throw new Error(`HTTP ${response.status}: ${response.statusText}`);
}

export const api = createClient();

export function createClient(baseUrl = '/api'): ApiClient {
  const request = async <T = unknown>(
    method: string,
    path: string,
    body?: unknown,
    init: RequestInit = {},
  ): Promise<T> => {
    const headers: Record<string, string> = {
      ...(init.headers as Record<string, string> ?? {}),
    };
    const requestInit: RequestInit = {
      ...init,
      method,
      headers,
      credentials: 'include',
    };

    if (body !== undefined) {
      headers['Content-Type'] = 'application/json';
      requestInit.body = JSON.stringify(body);
    }

    const response = await fetch(`${baseUrl}${path}`, requestInit);

    if (response.status === 401) {
      throw new Error('Authentication required.');
    }

    throwIfError(response);
    return json<T>(response);
  };

  return {
    get: <T = unknown>(path: string, init?: RequestInit) => request<T>('GET', path, undefined, init),
    post: <T = unknown>(path: string, body?: unknown, init?: RequestInit) => request<T>('POST', path, body, init),
    put: <T = unknown>(path: string, body?: unknown, init?: RequestInit) => request<T>('PUT', path, body, init),
    patch: <T = unknown>(path: string, body?: unknown, init?: RequestInit) => request<T>('PATCH', path, body, init),
    del: <T = unknown>(path: string, init?: RequestInit) => request<T>('DELETE', path, undefined, init),
  };
}
