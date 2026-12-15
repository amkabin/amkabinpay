import express from 'express';
import type { Request, Response } from 'express';
import { requireAdminAuth, requireCsrf } from '../middleware/auth.js';
import { getDashboardStats, listTransactions, listCustomers, getSettings, updateSetting } from '../services/admin.service.js';

const router = express.Router();
router.use(requireAdminAuth);

router.get('/dashboard/stats', async (_req: Request, res: Response) => {
  const stats = await getDashboardStats();
  res.json({ success: true, data: stats });
});

function queryString(value: unknown): string | undefined {
  if (Array.isArray(value)) return typeof value[0] === 'string' ? value[0] : undefined;
  return typeof value === 'string' ? value : undefined;
}

router.get('/transactions', async (req: Request, res: Response) => {
  const cursor = queryString(req.query.cursor);
  const take = Math.min(parseInt(queryString(req.query.take) ?? '', 10) || 20, 100);
  const transactions = await listTransactions(cursor, take);
  res.json({ success: true, data: { transactions, count: transactions.length, nextCursor: transactions.length === take ? transactions[transactions.length - 1]?.id ?? null : null } });
});

router.get('/customers', async (req: Request, res: Response) => {
  const cursor = queryString(req.query.cursor);
  const take = Math.min(parseInt(queryString(req.query.take) ?? '', 10) || 20, 100);
  const customers = await listCustomers(cursor, take);
  res.json({ success: true, data: { customers, count: customers.length, nextCursor: customers.length === take ? customers[customers.length - 1]?.id ?? null : null } });
});

router.get('/settings', async (_req: Request, res: Response) => {
  const settings = await getSettings();
  res.json({ success: true, data: settings });
});

router.patch('/settings/:key', requireCsrf, async (req: Request, res: Response) => {
  const key = param(req.params.key);
  if (!key) return res.status(400).json({ success: false, error: { code: 'BAD_REQUEST', message: 'Key is required.' } });
  const value = (req.body as { value?: unknown })?.value;
  if (value === undefined || value === null) return res.status(400).json({ success: false, error: { code: 'BAD_REQUEST', message: 'Value is required.' } });
  const setting = await updateSetting(key, String(value));
  res.json({ success: true, data: setting });
});

function param(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value[0] ?? '';
  return value ?? '';
}

export default router;
