import { prisma } from '../lib/prisma.js';
import { hashPassword, verifyPassword, createSession, destroySession, getSession, setSessionCookie, clearSessionCookie } from '../lib/auth.js';
import { validateCsrf, generateCsrfToken, setCsrfCookie } from '../lib/csrf.js';
import { unauthorized, conflict } from '../lib/errors.js';

export interface AuthRegisterInput {
  email: string;
  password: string;
  fullName: string;
}

export interface AuthLoginInput {
  email: string;
  password: string;
}

export async function registerAdmin(input: AuthRegisterInput) {
  const existing = await prisma.admin.findUnique({ where: { email: input.email } });
  if (existing) throw conflict('An account with this email already exists.');

  const passwordHash = await hashPassword(input.password);

  const admin = await prisma.admin.create({
    data: {
      email: input.email,
      passwordHash,
      fullName: input.fullName,
    },
  });

  return { id: admin.id, email: admin.email, fullName: admin.fullName };
}

export async function loginAdmin(input: AuthLoginInput, res: { cookie: (name: string, value: string, options: Record<string, unknown>) => void }) {
  const admin = await prisma.admin.findUnique({ where: { email: input.email } });
  if (!admin) throw unauthorized('Invalid email or password.');

  const valid = await verifyPassword(input.password, admin.passwordHash);
  if (!valid) throw unauthorized('Invalid email or password.');

  const { token, expiresAt } = await createSession(admin.id);
  setSessionCookie(res, token);

  return { admin: { id: admin.id, email: admin.email, fullName: admin.fullName }, expiresAt };
}

export async function logoutAdmin(res: { clearCookie: (name: string, options?: Record<string, unknown>) => void }, token: string | undefined) {
  if (token) await destroySession(token);
  clearSessionCookie(res);
}

export async function getCurrentAdmin(token: string | undefined) {
  if (!token) throw unauthorized('Authentication required.');
  const session = await getSession(token);
  if (!session) throw unauthorized('Session expired or invalid.');
  return {
    id: session.admin.id,
    email: session.admin.email,
    fullName: session.admin.fullName,
  };
}

export async function getCsrfToken(res: { cookie: (name: string, value: string, options: Record<string, unknown>) => void }) {
  const token = generateCsrfToken();
  setCsrfCookie(res, token);
  return { csrfToken: token };
}

export function requireCsrf(tokenFromHeader: string | undefined, tokenFromCookie: string | undefined): void {
  validateCsrf(tokenFromHeader, tokenFromCookie);
}
