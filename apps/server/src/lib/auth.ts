import { createHash, randomBytes } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { prisma } from './prisma.js';
import { env, sessionCookieName, sessionTtlMs } from '../config/env.js';
import { unauthorized } from './errors.js';

export function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(password: string, hashValue: string): Promise<boolean> {
  return bcrypt.compare(password, hashValue);
}

function sha256(value: string): string {
  // SESSION_SECRET is used as a pepper so session token hashes are bound to
  // this deployment's secret, not to the token bytes alone.
  return createHash('sha256').update(`${env.SESSION_SECRET}:${value}`).digest('hex');
}

export function generateSessionToken(): string {
  return randomBytes(32).toString('hex');
}

export async function createSession(adminId: string): Promise<{ token: string; expiresAt: Date }> {
  const token = generateSessionToken();
  const expiresAt = new Date(Date.now() + sessionTtlMs);
  await prisma.session.create({
    data: {
      tokenHash: sha256(token),
      adminId,
      expiresAt,
    },
  });
  return { token, expiresAt };
}

export async function getSession(token: string) {
  const session = await prisma.session.findUnique({
    where: { tokenHash: sha256(token) },
    include: { admin: true },
  });
  if (!session) return null;
  if (session.expiresAt < new Date()) {
    await prisma.session.delete({ where: { id: session.id } }).catch(() => undefined);
    return null;
  }
  return session;
}

export async function destroySession(token: string): Promise<void> {
  await prisma.session.deleteMany({ where: { tokenHash: sha256(token) } });
}

/** Production deployments serve admin and API from distinct HTTPS origins. */
export function sessionCookieOptions(): Record<string, unknown> {
  const production = env.NODE_ENV === 'production';
  return {
    httpOnly: true,
    secure: production,
    sameSite: production ? 'none' : 'lax',
    path: '/',
  };
}

export function setSessionCookie(res: { cookie: (name: string, value: string, options: Record<string, unknown>) => void }, token: string): void {
  res.cookie(sessionCookieName, token, { ...sessionCookieOptions(), maxAge: sessionTtlMs });
}

export function clearSessionCookie(res: { clearCookie: (name: string, options?: Record<string, unknown>) => void }): void {
  res.clearCookie(sessionCookieName, sessionCookieOptions());
}

export async function requireAdmin(token: string | undefined) {
  if (!token) throw unauthorized();
  const session = await getSession(token);
  if (!session) throw unauthorized('Session expired or invalid.');
  return session.admin;
}
