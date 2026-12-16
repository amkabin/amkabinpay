import express from 'express';
import type { Request, Response } from 'express';
import { startPayment, getTransaction, pollTransactionStatus } from '../services/payment.service.js';
import { parsePaymentBody } from '../lib/validation.js';

const router = express.Router();

router.post('/', async (req: Request, res: Response) => {
  let input: { phoneNumber: string; amount: number; idempotencyKey?: string };
  try {
    input = parsePaymentBody(req.body);
  } catch {
    // Express body parser may not have run; try manual JSON parse.
    const raw = typeof req.body === 'string' ? req.body : JSON.stringify(req.body ?? {});
    input = parsePaymentBody(JSON.parse(raw));
  }
  try {
    const result = await startPayment(input);
    res.json({ success: true, data: result });
  } catch (error) {
    const err = error as Error & { code?: string; details?: unknown };
    res.status(500).json({
      success: false,
      error: {
        code: 'INTERNAL_ERROR',
        message: err.message,
        details: err.details,
      },
    });
  }
});

function paramString(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value[0] ?? '';
  return value ?? '';
}

router.get('/:transactionId', async (req: Request, res: Response) => {
  const transaction = await getTransaction(paramString(req.params.transactionId));
  res.json({ success: true, data: { transaction } });
});

router.get('/:transactionId/poll', async (req: Request, res: Response) => {
  const transaction = await pollTransactionStatus(paramString(req.params.transactionId));
  res.json({ success: true, data: { transaction } });
});

export default router;
