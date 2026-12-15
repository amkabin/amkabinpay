import { prisma } from '../lib/prisma.js';
import { verifyPassword, createSession, destroySession, getSession, setSessionCookie, clearSessionCookie } from '../lib/auth.js';
import { unauthorized } from '../lib/errors.js';

export interface AuthLoginInput { email: string; password: string; }

export async function loginAdmin(input: AuthLoginInput, res: { cookie: (name: string, value: string, options: Record<string, unknown>) => void }) {
  const admin = await prisma.admin.findUnique({ where: { email: input.email.toLowerCase().trim() } });
  if (!admin) throw unauthorized('Invalid email or password.');
  const valid = await verifyPassword(input.password, admin.passwordHash);
  if (!valid) throw unauthorized('Invalid email or password.');
  const { token, expiresAt } = await createSession(admin.id);
  setSessionCookie(res, token);
  return { admin: { id: admin.id, email: admin.email, fullName: admin.fullName, role: admin.role }, expiresAt };
}

export async function logoutAdmin(res: { clearCookie: (name: string, options?: Record<string, unknown>) => void }, token: string | undefined) {
  if (token) await destroySession(token);
  clearSessionCookie(res);
}

export async function getCurrentAdmin(token: string | undefined) {
  if (!token) throw unauthorized('Authentication required.');
  const session = await getSession(token);
  if (!session) throw unauthorized('Session expired or invalid.');
  return { id: session.admin.id, email: session.admin.email, fullName: session.admin.fullName, role: session.admin.role };
}

