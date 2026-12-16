import { randomBytes } from 'node:crypto';
import { badRequest, unauthorized } from '../lib/errors.js';
import { env, csrfCookieName } from '../config/env.js';

export function generateCsrfToken(): string {
  return randomBytes(16).toString('hex');
}

export function setCsrfCookie(res: { cookie: (name: string, value: string, options: Record<string, unknown>) => void }, token: string): void {
  res.cookie(csrfCookieName, token, {
    httpOnly: false,
    secure: env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 8 * 60 * 60 * 1000,
  });
}

export function clearCsrfCookie(res: { clearCookie: (name: string, options?: Record<string, unknown>) => void }): void {
  res.clearCookie(csrfCookieName, { httpOnly: false, secure: env.NODE_ENV === 'production', sameSite: 'lax', path: '/' });
}

export function validateCsrf(tokenFromHeader: string | undefined, tokenFromCookie: string | undefined): void {
  if (!tokenFromHeader || !tokenFromCookie) throw badRequest('CSRF token missing.');
  if (tokenFromHeader !== tokenFromCookie) throw unauthorized('CSRF token mismatch.');
}
