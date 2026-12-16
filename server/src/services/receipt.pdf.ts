import PDFDocument from 'pdfkit';
import { env } from '../config/env.js';
import type { getReceiptData } from './receipt.service.js';

type ReceiptData = Awaited<ReturnType<typeof getReceiptData>>;

const NAVY = '#061528';
const CYAN = '#06CBF6';
const GREEN = '#10B981';

export function renderReceiptPdf(data: ReceiptData) {
  const doc = new PDFDocument({ size: 'A4', margins: { top: 60, left: 60, right: 60, bottom: 60 } });
  doc.rect(0, 0, doc.page.width, 70).fill(NAVY);
  doc.fillColor(CYAN).fontSize(20).font('Helvetica-Bold').text('AMKABIN', 60, 22, { continued: true });
  doc.fillColor('#ffffff').fontSize(10).font('Helvetica').text(' PAY  |  OFFICIAL RECEIPT');
  doc.fillColor(NAVY).fontSize(15).font('Helvetica-Bold').text('AMKABIN TECHNOLOGIES LTD.', 60, 92);
  doc.fillColor('#333333').fontSize(9).font('Helvetica').text('Official M-Pesa payment receipt', 60, 112);

  const rows: Array<[string, string]> = [
    ['Receipt Number', data.receiptNumber],
    ['Internal Payment Reference', data.transactionReference],
    ['M-Pesa Receipt Number', data.mpesaReceiptNumber],
    ['Customer Phone Number', data.phoneNumber],
    ['Amount Paid', `${data.currency} ${data.amount.toLocaleString('en-KE', { minimumFractionDigits: 2 })}`],
    ['Payment Description', data.description],
    ['Payment Date', data.paymentDate],
    ['Payment Time (EAT)', data.paymentTime],
    ['Payment Method', data.paymentMethod],
    ['Payment Status', data.status],
  ];
  let y = 145;
  for (const [label, value] of rows) {
    doc.fillColor(NAVY).fontSize(8.5).font('Helvetica-Bold').text(label, 60, y, { width: 180 });
    doc.fillColor('#111111').fontSize(9.5).font('Helvetica').text(value, 245, y, { width: 270 });
    y += 26;
  }

  const stampY = y + 14;
  doc.save().translate(360, stampY).rotate(12);
  doc.lineWidth(3).strokeColor(GREEN).rect(-58, -23, 116, 46);
  doc.fillColor(GREEN).fontSize(18).font('Helvetica-Bold').text('PAID', -58, -11, { width: 116, align: 'center' });
  doc.restore();

  doc.fillColor('#333333').fontSize(8).font('Helvetica-Oblique').text(
    'Verified through Safaricom Daraja. Valid only with an M-Pesa receipt number.',
    60, stampY + 48, { width: 450 },
  );
  doc.fillColor(NAVY).fontSize(7.5).font('Helvetica').text(
    `${env.COMPANY_NAME} | ${env.COMPANY_EMAIL} | ${env.COMPANY_PHONE} | ${env.COMPANY_ADDRESS}`,
    60, doc.page.height - 50, { width: 480, align: 'center' },
  );
  doc.end();
  return doc;
}
