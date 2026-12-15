import { Router } from 'express';
import type { Request, Response } from 'express';
import PDFDocument from 'pdfkit';
import { getTransactionByReference } from '../services/payment.service.js';
import { notFound } from '../lib/errors.js';
import { env } from '../config/env.js';

const NAVY = '#061528';
const CYAN = '#06CBF6';
const GREEN = '#10B981';

function paramString(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value[0] ?? '';
  return value ?? '';
}

const router = Router();

router.get('/:transactionReference', async (req: Request, res: Response) => {
  const ref = paramString(req.params.transactionReference);
  const transaction = await getTransactionByReference(ref);
  if (!transaction) throw notFound('Transaction not found.');
  if (transaction.status !== 'SUCCESS') {
    res.status(403).json({
      success: false,
      error: { code: 'FORBIDDEN', message: 'Receipts are only issued for successful transactions.' },
    });
    return;
  }
  if (!transaction.mpesaReceiptNumber) {
    res.status(403).json({
      success: false,
      error: { code: 'FORBIDDEN', message: 'No M-Pesa receipt number on record.' },
    });
    return;
  }

  const doc = new PDFDocument({ size: 'A4', margins: { top: 60, left: 60, right: 60, bottom: 60 } });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="amkabin-receipt-${transaction.transactionReference}.pdf"`);
  doc.pipe(res);

  const companyName = env.COMPANY_NAME || 'Amkabin Technologies Ltd.';
  const companyEmail = env.COMPANY_EMAIL || 'support@amkabintech.co.ke';
  const companyPhone = env.COMPANY_PHONE || '+254 700 000 000';
  const companyAddress = env.COMPANY_ADDRESS || 'Nairobi, Kenya';

  doc.rect(0, 0, doc.page.width, 70).fill(NAVY);
  doc.fillColor(CYAN).fontSize(20).font('Helvetica-Bold').text('AMKABIN', 60, 22, { continued: true });
  doc.fillColor('#ffffff').fontSize(10).font('Helvetica').text(' PAY  |  M-Pesa Receipt', { align: 'right' });

  doc.fillColor(NAVY).fontSize(13).font('Helvetica-Bold').text('Payment Receipt', 60, 100);
  doc.fillColor('#333333').fontSize(9).font('Helvetica').text('Official receipt for your M-Pesa transaction.', 60, 118);

  const startY = 150;
  const rowHeight = 26;
  const rows: Array<[string, string]> = [
    ['Receipt Number', transaction.receipt?.receiptNumber || transaction.transactionReference],
    ['Transaction Reference', transaction.transactionReference],
    ['M-Pesa Receipt', transaction.mpesaReceiptNumber || '-'],
    ['Customer', transaction.customer.fullName],
    ['Phone', transaction.customer.phoneNumber],
    ['Amount', new Intl.NumberFormat('en-KE', { style: 'currency', currency: 'KES' }).format(Number(transaction.amount))],
    ['Status', 'PAID'],
    ['Date', (transaction.transactionDate ? new Date(transaction.transactionDate) : new Date(transaction.createdAt)).toLocaleString('en-KE')],
    ['Description', transaction.description],
    ['Account Reference', transaction.accountReference],
  ];

  let y = startY;
  for (const [label, value] of rows) {
    doc.fillColor(NAVY).fontSize(8.5).font('Helvetica-Bold').text(label, 60, y, { width: 170 });
    doc.fillColor('#111111').fontSize(9.5).font('Helvetica').text(String(value), 230, y, { width: 280 });
    y += rowHeight;
  }

  const stampY = startY + rows.length * rowHeight + 20;
  doc.save();
  doc.translate(330, stampY);
  doc.rotate(15);
  doc.lineWidth(2.5).strokeColor(GREEN).rect(-55, -22, 110, 44);
  doc.fillColor(GREEN).fontSize(16).font('Helvetica-Bold').text('PAID', -55, -10, { width: 110, align: 'center' });
  doc.restore();

  doc.fillColor('#333333').fontSize(8).font('Helvetica-Oblique').text(
    'Verified via Safaricom Daraja. This receipt is valid only with an M-Pesa receipt number.',
    60,
    stampY + 60,
    { width: 420 },
  );

  doc.fillColor(NAVY).fontSize(7.5).font('Helvetica').text(
    `${companyName} | ${companyEmail} | ${companyPhone} | ${companyAddress}`,
    60,
    doc.page.height - 50,
    { width: 480, align: 'center' },
  );

  doc.end();
});

export default router;
