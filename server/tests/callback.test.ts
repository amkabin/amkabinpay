import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';

function successCallback(checkoutRequestId: string, receipt = 'MP123RECEIPT') {
  return {
    Body: {
      stkCallback: {
        MerchantRequestID: 'MID',
        CheckoutRequestID: checkoutRequestId,
        ResultCode: 0,
        ResultDesc: 'The service request is processed successfully.',
        CallbackMetadata: {
          Item: [
            { Name: 'Amount', Value: 1000 },
            { Name: 'MpesaReceiptNumber', Value: receipt },
            { Name: 'TransactionDate', Value: 20261208120000 },
            { Name: 'PhoneNumber', Value: 254712345678 },
          ],
        },
      },
    },
  };
}

function failedCallback(checkoutRequestId: string) {
  return {
    Body: {
      stkCallback: {
        MerchantRequestID: 'MID',
        CheckoutRequestID: checkoutRequestId,
        ResultCode: 1,
        ResultDescription: 'The balance is insufficient for the transaction.',
      },
    },
  };
}

describe('M-Pesa Callbacks', () => {
  const checkoutRequestId = 'CID-CALLBACK-TEST';

  beforeEach(async () => {
    const { prisma } = await import('../src/lib/prisma.js');
    await prisma.receipt.deleteMany();
    await prisma.paymentCallback.deleteMany({ where: { checkoutRequestId } });
    await prisma.transaction.deleteMany({ where: { checkoutRequestId } });
    await prisma.transaction.deleteMany({ where: { customer: { phoneNumber: '254712345678' } } });
    await prisma.customer.deleteMany({ where: { phoneNumber: '254712345678' } });
  });

  it('processes a success callback and marks the transaction SUCCESS', async () => {
    const { default: app } = await import('../src/index.js');
    const res = await request(app).post('/api/callbacks/mpesa').send(successCallback(checkoutRequestId));
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.processed).toBe(true);

    const { prisma } = await import('../src/lib/prisma.js');
    const tx = await prisma.transaction.findUnique({ where: { checkoutRequestId } });
    expect(tx?.status).toBe('SUCCESS');
    expect(tx?.mpesaReceiptNumber).toBe('MP123RECEIPT');
  });

  it('is idempotent: processing the same callback twice does not duplicate', async () => {
    const { default: app } = await import('../src/index.js');
    await request(app).post('/api/callbacks/mpesa').send(successCallback(checkoutRequestId));
    const res2 = await request(app).post('/api/callbacks/mpesa').send(successCallback(checkoutRequestId));
    expect(res2.status).toBe(200);
    expect(res2.body.data.duplicate).toBe(true);

    const { prisma } = await import('../src/lib/prisma.js');
    const count = await prisma.paymentCallback.count({ where: { checkoutRequestId } });
    expect(count).toBe(1);

    const tx = await prisma.transaction.findUnique({ where: { checkoutRequestId } });
    expect(tx?.status).toBe('SUCCESS');
  });

  it('processes a failed callback and marks the transaction FAILED', async () => {
    const { default: app } = await import('../src/index.js');
    const res = await request(app).post('/api/callbacks/mpesa').send(failedCallback(checkoutRequestId));
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);

    const { prisma } = await import('../src/lib/prisma.js');
    const tx = await prisma.transaction.findUnique({ where: { checkoutRequestId } });
    expect(tx?.status).toBe('FAILED');
  });

  it('rejects a callback missing CheckoutRequestID', async () => {
    const { default: app } = await import('../src/index.js');
    const res = await request(app).post('/api/callbacks/mpesa').send({ Body: {} });
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });
});
