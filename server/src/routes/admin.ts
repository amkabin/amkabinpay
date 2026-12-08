import express from 'express';
import type { Request, Response } from 'express';
import { requireAdminAuth } from '../middleware/auth.js';
import { getDashboardStats, listTransactions, listCustomers, getSettings, updateSetting } from '../services/admin.service.js';

const router = express.Router();

// All admin routes require an authenticated admin session.
router.use(requireAdminAuth);

router.get('/dashboard/stats', async (_req: Request, res: Response) => {
  const stats = await getDashboardStats();
  res.json({ success: true, data: stats });
});

function queryString(value: unknown): string | undefined {
  if (Array.isArray(value)) return value[0] ?? undefined;
  if (typeof value === 'string') return value;
  return undefined;
}

router.get('/transactions', async (req: Request, res: Response) => {
  const cursor = queryString(req.query.cursor);
  const take = Math.min(parseInt(queryString(req.query.take) ?? '', 10) || 20, 100);
  const transactions = await listTransactions(cursor, take);
  res.json({ success: true, data: { transactions, count: transactions.length } });
});

router.get('/customers', async (req: Request, res: Response) => {
  const cursor = queryString(req.query.cursor);
  const take = Math.min(parseInt(queryString(req.query.take) ?? '', 10) || 20, 100);
  const customers = await listCustomers(cursor, take);
  res.json({ success: true, data: { customers, count: customers.length } });
});

router.get('/settings', async (_req: Request, res: Response) => {
  const settings = await getSettings();
  res.json({ success: true, data: settings });
});

router.patch('/settings/:key', async (req: Request, res: Response) => {
  const key = queryString(req.params.key);
  if (!key) {
    res.status(400).json({ success: false, error: { code: 'BAD_REQUEST', message: 'Key is required.' } });
    return;
  }
  const { value } = req.body;
  if (value === undefined) {
    res.status(400).json({ success: false, error: { code: 'BAD_REQUEST', message: 'Value is required.' } });
    return;
  }
  const setting = await updateSetting(key, String(value));
  res.json({ success: true, data: setting });
});

export default router;
