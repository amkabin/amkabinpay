import express from 'express';
import type { Request, Response } from 'express';
import { requireAdminAuth, requireCsrf } from '../middleware/auth.js';
import { prisma } from '../lib/prisma.js';
import {
  getDashboardStats, getRevenueSeries, getStatusDistribution,
  listTransactions, listCustomers, getSettings, updateCompanySetting,
  audit, listAuditLogs,
} from '../services/admin.service.js';
import { getTransaction } from '../services/payment.service.js';
import { reconcilePending } from '../services/payment.reconcile.js';
import { parseBody } from '../lib/http.js';
import { adminTransactionsQuerySchema, dateRangeSchema } from '../lib/validation.js';

const router = express.Router();

// Temporary one-time admin seeder (remove after use).
// Bypasses auth because no admin exists yet to authenticate.
router.post('/_seed-admin', async (_req: Request, res: Response) => {
  const adminEmail = (process.env.ADMIN_EMAIL || 'admin@amkabintech.co.ke').toLowerCase().trim();
  const adminPassword = process.env.ADMIN_INITIAL_PASSWORD || 'Amkabin#Pay2026';

  const existing = await prisma.admin.findUnique({ where: { email: adminEmail } });
  if (existing) {
    return res.json({ success: true, data: { admin: { email: existing.email }, alreadyExists: true } });
  }

  const { hashPassword } = await import('../lib/auth.js');
  const passwordHash = await hashPassword(adminPassword);

  const admin = await prisma.admin.create({
    data: {
      email: adminEmail,
      passwordHash,
      fullName: 'Amkabin Administrator',
    },
  });

  return res.json({ success: true, data: { admin: { id: admin.id, email: admin.email }, alreadyExists: false } });
});

router.use(requireAdminAuth);

function adminId(req: Request): string | undefined {
  return (req as Request & { admin?: { id: string } }).admin?.id;
}
function range(req: Request) {
  const r = parseBody(dateRangeSchema, req.query);
  return {
    from: r.from ? new Date(`${r.from}T00:00:00.000Z`) : undefined,
    to: r.to ? new Date(`${r.to}T23:59:59.999Z`) : undefined,
  };
}

router.get('/dashboard/stats', async (req: Request, res: Response) => {
  res.json({ success: true, data: await getDashboardStats(range(req)) });
});

router.get('/dashboard/series', async (req: Request, res: Response) => {
  const bounds = range(req);
  const mode = req.query.mode === 'week' || req.query.mode === 'month' ? req.query.mode : 'day';
  const [series, distribution] = await Promise.all([
    getRevenueSeries(bounds, mode),
    getStatusDistribution(bounds),
  ]);
  res.json({ success: true, data: { series, distribution, mode } });
});

router.get('/transactions', async (req: Request, res: Response) => {
  const query = parseBody(adminTransactionsQuerySchema, req.query);
  res.json({ success: true, data: await listTransactions(query) });
});

router.get('/transactions/:id', async (req: Request, res: Response) => {
  const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  res.json({ success: true, data: { transaction: await getTransaction(id ?? '') } });
});

router.get('/transactions/:id/export', async (req: Request, res: Response) => {
  const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const tx = await getTransaction(id ?? '');
  const rows = [
    ['Reference', tx.transactionReference],
    ['M-Pesa Receipt', tx.mpesaReceiptNumber ?? ''],
    ['Phone', tx.phoneNumber],
    ['Amount', tx.amount.toString()],
    ['Currency', 'KES'],
    ['Status', tx.status],
    ['Created', tx.createdAt.toISOString()],
    ['Completed', tx.completedAt?.toISOString() ?? ''],
  ];
  const csv = rows.map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(',')).join('\r\n');
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${tx.transactionReference}.csv"`);
  res.send(csv);
});

router.post('/transactions/export', async (req: Request, res: Response) => {
  const query = parseBody(adminTransactionsQuerySchema, { ...req.query, ...(req.body ?? {}), pageSize: 100 });
  const result = await listTransactions(query);
  const header = ['Reference', 'M-Pesa Receipt', 'Phone', 'Amount', 'Currency', 'Status', 'Created'];
  const lines = result.transactions.map((tx) => [
    tx.transactionReference,
    tx.mpesaReceiptNumber ?? '',
    tx.phoneNumber,
    tx.amount.toString(),
    'KES',
    tx.status,
    tx.createdAt.toISOString(),
  ].map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','));
  const csv = [header.join(','), ...lines].join('\r\n');
  await audit(adminId(req), 'EXPORT_TRANSACTIONS', 'Transaction', undefined, { count: result.transactions.length });
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="amkabin-transactions.csv"');
  res.send(csv);
});

router.get('/customers', async (req: Request, res: Response) => {
  const page = Number(req.query.page) || 1;
  const pageSize = Number(req.query.pageSize) || 20;
  res.json({ success: true, data: await listCustomers(page, pageSize) });
});

router.get('/settings', async (_req: Request, res: Response) => {
  res.json({ success: true, data: await getSettings() });
});

router.patch('/settings/:key', requireCsrf, async (req: Request, res: Response) => {
  const key = Array.isArray(req.params.key) ? req.params.key[0] ?? '' : req.params.key;
  const value = (req.body as { value?: unknown })?.value;
  if (typeof value !== 'string' || value.length > 200) {
    res.status(400).json({ success: false, error: { code: 'BAD_REQUEST', message: 'Invalid value.' } });
    return;
  }
  const setting = await updateCompanySetting(key, value);
  await audit(adminId(req), 'UPDATE_SETTING', 'Setting', key);
  res.json({ success: true, data: setting });
});

router.post('/reconcile', requireCsrf, async (req: Request, res: Response) => {
  const result = await reconcilePending(Math.min(Number((req.body as { limit?: number })?.limit) || 50, 100));
  await audit(adminId(req), 'RECONCILE', 'Transaction', undefined, { scanned: result.scanned, updated: result.updated.length });
  res.json({ success: true, data: result });
});

router.get('/audit', async (req: Request, res: Response) => {
  res.json({ success: true, data: await listAuditLogs(Number(req.query.page) || 1, 20) });
});

export default router;
