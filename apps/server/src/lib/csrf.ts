import { randomBytes } from 'node:crypto';
import { badRequest, unauthorized } from '../lib/errors.js';
import { env, csrfCookieName } from '../config/env.js';

export function generateCsrfToken(): string {
  return randomBytes(16).toString('hex');
}

export function csrfCookieOptions(): Record<string, unknown> {
  const production = env.NODE_ENV === 'production';
  return {
    httpOnly: false,
    secure: production,
    sameSite: production ? 'none' : 'lax',
    path: '/',
  };
}

export function setCsrfCookie(res: { cookie: (name: string, value: string, options: Record<string, unknown>) => void }, token: string): void {
  res.cookie(csrfCookieName, token, { ...csrfCookieOptions(), maxAge: 8 * 60 * 60 * 1000 });
}

export function clearCsrfCookie(res: { clearCookie: (name: string, options?: Record<string, unknown>) => void }): void {
  res.clearCookie(csrfCookieName, csrfCookieOptions());
}

export function validateCsrf(tokenFromHeader: string | undefined, tokenFromCookie: string | undefined): void {
  if (!tokenFromHeader || !tokenFromCookie) throw badRequest('CSRF token missing.');
  if (tokenFromHeader !== tokenFromCookie) throw unauthorized('CSRF token mismatch.');
}
