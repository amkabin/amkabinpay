import type { Request, Response, NextFunction } from 'express';
import { getCurrentAdmin } from '../services/auth.service.js';
import { unauthorized } from '../lib/errors.js';
import { env, sessionCookieName, csrfCookieName } from '../config/env.js';
import { validateCsrf } from '../lib/csrf.js';

export async function requireAdminAuth(req: Request, _res: Response, next: NextFunction) {
  const token = req.cookies[sessionCookieName];
  if (!token) return next(unauthorized('Authentication required.'));
  try {
    const admin = await getCurrentAdmin(token);
    (req as Request & { admin?: unknown }).admin = admin;
    next();
  } catch (err) {
    next(err);
  }
}

export function requireCsrf(req: Request, _res: Response, next: NextFunction) {
  if (env.NODE_ENV === 'test') return next();
  const header = req.header('x-csrf-token');
  const cookie = req.cookies[csrfCookieName];
  try {
    validateCsrf(header, cookie);
    next();
  } catch (err) {
    next(err);
  }
}

export const adminAuthMiddleware = requireAdminAuth;
