import { describe, it, expect, beforeEach, vi } from 'vitest';
import request from 'supertest';

const mockFetch = vi.fn();
const json = (body: unknown) => ({ ok: true, status: 200, json: async () => body });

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
    mockFetch.mockReset();
    mockFetch.mockImplementation(async (url: string) => {
      if (String(url).includes('/oauth/v1/generate')) return json({ access_token: 'test-token', expires_in: '3600' });
      return json({ ResponseCode: '0', ResponseDescription: 'Success', ResultCode: '0', ResultDesc: 'Success' });
    });
    globalThis.fetch = mockFetch as unknown as typeof fetch;

    const { prisma } = await import('../src/lib/prisma.js');
    await prisma.receipt.deleteMany();
    await prisma.paymentCallback.deleteMany({ where: { checkoutRequestId } });
    await prisma.transaction.deleteMany({ where: { checkoutRequestId } });
    await prisma.customer.deleteMany({ where: { phoneNumber: '254712345678' } });
    const customer = await prisma.customer.upsert({
      where: { phoneNumber: '254712345678' },
      update: {},
      create: { phoneNumber: '254712345678', fullName: 'Callback Test' },
    });
    await prisma.transaction.create({
      data: {
        transactionReference: `AMK-CB-${Date.now()}`,
        accountReference: 'CBTEST',
        customerId: customer.id,
        phoneNumber: customer.phoneNumber,
        amount: 1000,
        description: 'Callback test',
        checkoutRequestId,
        status: 'PENDING',
      },
    });
  });

  it('processes a success callback and marks the transaction SUCCESS', async () => {
    const { default: app } = await import('../src/index.js');
    const res = await request(app).post('/api/callbacks/mpesa').send(successCallback(checkoutRequestId));
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.processed).toBe(true);

    const { prisma } = await import('../src/lib/prisma.js');
    const tx = await prisma.transaction.findUnique({ where: { checkoutRequestId }, include: { receipt: true } });
    expect(tx?.status).toBe('SUCCESS');
    expect(tx?.mpesaReceiptNumber).toBe('MP123RECEIPT');
    expect(tx?.receipt?.receiptNumber).toMatch(/^AMK-R-/);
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

    const tx = await prisma.transaction.findUnique({ where: { checkoutRequestId }, include: { receipt: true } });
    expect(tx?.status).toBe('SUCCESS');
  });

  it('processes a failed callback verified by STK Query and marks the transaction FAILED', async () => {
    const { default: app } = await import('../src/index.js');
    mockFetch.mockImplementation(async (url: string) => {
      if (String(url).includes('/oauth/v1/generate')) return json({ access_token: 'test-token', expires_in: '3600' });
      return json({ ResponseCode: '0', ResultCode: '1', ResultDesc: 'Insufficient balance' });
    });
    const res = await request(app).post('/api/callbacks/mpesa').send(failedCallback(checkoutRequestId));
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);

    const { prisma } = await import('../src/lib/prisma.js');
    const tx = await prisma.transaction.findUnique({ where: { checkoutRequestId }, include: { receipt: true } });
    expect(tx?.status).toBe('FAILED');
    expect(tx?.resultCode).toBe(1);
    expect(tx?.receipt).toBeNull();
  });

  it('does not finalize a forged failure callback when STK Query has not confirmed failure', async () => {
    const { default: app } = await import('../src/index.js');
    // Daraja still reports the payment as pending/successful: the unsigned
    // failure callback alone must never mark the transaction FAILED.
    const res = await request(app).post('/api/callbacks/mpesa').send(failedCallback(checkoutRequestId));
    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('PROCESSING');

    const { prisma } = await import('../src/lib/prisma.js');
    const tx = await prisma.transaction.findUnique({ where: { checkoutRequestId } });
    expect(tx?.status).toBe('PENDING');

    const real = await request(app).post('/api/callbacks/mpesa').send(successCallback(checkoutRequestId));
    expect(real.body.data.status).toBe('SUCCESS');
  });

  it('never moves a terminal transaction back to SUCCESS', async () => {
    const { default: app } = await import('../src/index.js');
    const { prisma } = await import('../src/lib/prisma.js');
    await prisma.transaction.update({ where: { checkoutRequestId }, data: { status: 'CANCELLED' } });
    await request(app).post('/api/callbacks/mpesa').send(successCallback(checkoutRequestId));
    const tx = await prisma.transaction.findUnique({ where: { checkoutRequestId }, include: { receipt: true } });
    expect(tx?.status).toBe('CANCELLED');
    expect(tx?.receipt).toBeNull();
  });

  it('retries verification after a failed STK Query', async () => {
    const { default: app } = await import('../src/index.js');
    const queryFailed = { ok: false, status: 500, json: async () => ({ errorMessage: 'temporary' }) };
    mockFetch.mockImplementation(async (url: string) => {
      if (String(url).includes('/oauth/v1/generate')) return json({ access_token: 'test-token', expires_in: '3600' });
      return queryFailed;
    });
    const first = await request(app).post('/api/callbacks/mpesa').send(successCallback(checkoutRequestId));
    expect(first.body.data.status).toBe('PROCESSING');

    mockFetch.mockImplementation(async (url: string) => {
      if (String(url).includes('/oauth/v1/generate')) return json({ access_token: 'test-token', expires_in: '3600' });
      return json({ ResponseCode: '0', ResultCode: '0', ResultDesc: 'Success' });
    });
    const second = await request(app).post('/api/callbacks/mpesa').send(successCallback(checkoutRequestId));
    expect(second.body.data.status).toBe('SUCCESS');
  });

  it('rejects a callback missing CheckoutRequestID', async () => {
    const { default: app } = await import('../src/index.js');
    const res = await request(app).post('/api/callbacks/mpesa').send({ Body: {} });
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });
});
