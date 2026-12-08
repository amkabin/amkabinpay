import { compare, hash } from 'bcryptjs';
import { randomBytes } from 'node:crypto';
import { prisma } from '../lib/prisma.js';
import { env, sessionCookieName, sessionTtlMs } from '../config/env.js';
import { unauthorized } from '../lib/errors.js';

export function hashPassword(password: string): Promise<string> {
  return hash(password, 12);
}

export async function verifyPassword(password: string, hashValue: string): Promise<boolean> {
  return compare(password, hashValue);
}

export function generateSessionToken(): string {
  return randomBytes(32).toString('hex');
}

export async function createSession(adminId: string): Promise<{ token: string; expiresAt: Date }> {
  const token = generateSessionToken();
  const expiresAt = new Date(Date.now() + sessionTtlMs);

  const session = await prisma.session.create({
    data: {
      tokenHash: await hashPassword(token),
      adminId,
      expiresAt,
    },
  });

  return { token: session.id, expiresAt };
}

export async function getSession(token: string) {
  const session = await prisma.session.findUnique({
    where: { id: token },
    include: { admin: true },
  });

  if (!session) return null;
  if (session.expiresAt < new Date()) {
    await prisma.session.delete({ where: { id: session.id } });
    return null;
  }

  return session;
}

export async function destroySession(token: string): Promise<void> {
  await prisma.session.deleteMany({ where: { id: token } });
}

export function setSessionCookie(res: { cookie: (name: string, value: string, options: Record<string, unknown>) => void }, token: string): void {
  res.cookie(sessionCookieName, token, {
    httpOnly: true,
    secure: env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: sessionTtlMs,
  });
}

export function clearSessionCookie(res: { clearCookie: (name: string, options?: Record<string, unknown>) => void }): void {
  res.clearCookie(sessionCookieName, { httpOnly: true, secure: env.NODE_ENV === 'production', sameSite: 'lax', path: '/' });
}

export async function requireAdmin(token: string | undefined) {
  if (!token) throw unauthorized();
  const session = await getSession(token);
  if (!session) throw unauthorized('Session expired or invalid.');
  return session.admin;
}
