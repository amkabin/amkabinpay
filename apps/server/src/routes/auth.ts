import express from 'express';
import type { Request, Response } from 'express';
import cookieParser from 'cookie-parser';
import { loginAdmin, logoutAdmin, getCurrentAdmin } from '../services/auth.service.js';
import { parseLoginBody } from '../lib/validation.js';
import { sessionCookieName } from '../config/env.js';
import { generateCsrfToken, setCsrfCookie } from '../lib/csrf.js';
import { requireCsrf } from '../middleware/auth.js';

const router = express.Router();
router.use(cookieParser());

router.get('/csrf', async (_req: Request, res: Response) => {
  const csrfToken = generateCsrfToken();
  setCsrfCookie(res, csrfToken);
  res.json({ success: true, data: { csrfToken } });
});

router.post('/login', async (req: Request, res: Response) => {
  const input = parseLoginBody(req.body);
  const result = await loginAdmin(input, res);
  res.json({ success: true, data: result });
});

router.post('/logout', requireCsrf, async (req: Request, res: Response) => {
  const token = req.cookies[sessionCookieName];
  await logoutAdmin(res, token);
  res.json({ success: true, data: { loggedOut: true } });
});

router.get('/me', async (req: Request, res: Response) => {
  const token = req.cookies[sessionCookieName];
  const admin = await getCurrentAdmin(token);
  res.json({ success: true, data: { admin } });
});

export default router;

