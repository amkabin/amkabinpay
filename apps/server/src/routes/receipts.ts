import { Router } from 'express';
import type { Request, Response } from 'express';
import { getReceiptData } from '../services/receipt.service.js';
import { renderReceiptPdf } from '../services/receipt.pdf.js';

function paramString(value: string | string[] | undefined): string {
  return Array.isArray(value) ? value[0] ?? '' : value ?? '';
}

const router = Router();

router.get('/:transactionReference/data', async (req: Request, res: Response) => {
  const data = await getReceiptData(paramString(req.params.transactionReference));
  res.json({ success: true, data });
});

router.get('/:transactionReference', async (req: Request, res: Response) => {
  const data = await getReceiptData(paramString(req.params.transactionReference));
  const doc = renderReceiptPdf(data);
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="amkabin-receipt-${data.transactionReference}.pdf"`);
  doc.pipe(res);
});

export default router;
