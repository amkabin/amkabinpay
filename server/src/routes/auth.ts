import express from 'express';
import type { Request, Response } from 'express';
import cookieParser from 'cookie-parser';
import {
  loginAdmin,
  logoutAdmin,
  getCurrentAdmin,
  registerAdmin,
  getCsrfToken,
} from '../services/auth.service.js';
import { parseLoginBody } from '../lib/validation.js';

const router = express.Router();

router.use(cookieParser());

router.get('/csrf', async (_req: Request, res: Response) => {
  const { csrfToken } = await getCsrfToken(res);
  res.json({ success: true, data: { csrfToken } });
});

router.post('/login', async (req: Request, res: Response) => {
  const input = parseLoginBody(req.body);
  const { admin, expiresAt } = await loginAdmin(input, res);
  res.json({ success: true, data: { admin, expiresAt } });
});

router.post('/logout', async (req: Request, res: Response) => {
  const token = req.cookies['amkabin_session'];
  await logoutAdmin(res, token);
  res.json({ success: true, data: { loggedOut: true } });
});

router.get('/me', async (req: Request, res: Response) => {
  const token = req.cookies['amkabin_session'];
  const admin = await getCurrentAdmin(token);
  res.json({ success: true, data: { admin } });
});

router.post('/register', async (req: Request, res: Response) => {
  const input = parseLoginBody(req.body);
  const admin = await registerAdmin({ email: input.email, password: input.password, fullName: input.email });
  res.status(201).json({ success: true, data: { admin } });
});

export default router;
