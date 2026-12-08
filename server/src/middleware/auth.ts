import type { Request, Response, NextFunction } from 'express';
import { getCurrentAdmin } from '../services/auth.service.js';
import { unauthorized } from '../lib/errors.js';
import { sessionCookieName } from '../config/env.js';

export async function requireAdminAuth(req: Request, _res: Response, next: NextFunction) {
  const token = req.cookies[sessionCookieName];
  if (!token) {
    return next(unauthorized('Authentication required.'));
  }
  try {
    await getCurrentAdmin(token);
    next();
  } catch (err) {
    next(err);
  }
}

export const adminAuthMiddleware = requireAdminAuth;
