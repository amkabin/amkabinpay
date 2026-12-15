import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import request from 'supertest';

const mockFetch = vi.fn();
let stkCounter = 0;

beforeEach(() => {
  process.env.DARAJA_CONSUMER_KEY = process.env.DARAJA_CONSUMER_KEY || 'test-key';
  process.env.DARAJA_CONSUMER_SECRET = process.env.DARAJA_CONSUMER_SECRET || 'test-secret';
  process.env.DARAJA_SHORTCODE = process.env.DARAJA_SHORTCODE || '174379';
  process.env.DARAJA_PASSKEY = process.env.DARAJA_PASSKEY || 'test-passkey';
  process.env.DARAJA_CALLBACK_URL = process.env.DARAJA_CALLBACK_URL || 'https://example.test/api/callbacks/mpesa';
  mockFetch.mockReset();
  stkCounter = 0;
  mockFetch.mockImplementation(async (url: string) => {
    if (String(url).includes('/oauth/v1/generate')) {
      return {
        ok: true,
        status: 200,
        json: async () => ({ access_token: 'test-token', expires_in: '3600' }),
      };
    }
    stkCounter += 1;
    return {
      ok: true,
      status: 200,
      json: async () => ({
        MerchantRequestID: `MID-TEST-${stkCounter}`,
        CheckoutRequestID: `CID-TEST-${stkCounter}`,
        ResponseCode: '0',
        ResponseDescription: 'Success',
        CustomerMessage: 'Success. Request accepted for processing',
      }),
    };
  });
  globalThis.fetch = mockFetch as unknown as typeof fetch;
});

afterEach(async () => {
  const { prisma } = await import('../src/lib/prisma.js');
  await prisma.receipt.deleteMany();
  await prisma.paymentCallback.deleteMany();
  await prisma.transaction.deleteMany();
  await prisma.customer.deleteMany();
});

describe('Payments', () => {
  it('starts a payment and creates a PENDING transaction', async () => {
    const { default: app } = await import('../src/index.js');
    const res = await request(app).post('/api/payments').send({
      phoneNumber: '0712345678',
      amount: 1000,
      description: 'Test payment',
      accountReference: 'INV-001',
    });
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.transactionReference).toMatch(/^AMP-/);
    expect(res.body.data.checkoutRequestId).toMatch(/^CID-TEST-/);
    expect(res.body.data.status).toBe('PENDING');

    expect(mockFetch).toHaveBeenCalledTimes(2);
    const stkCalls = mockFetch.mock.calls.filter((c) => String(c[0]).includes('/stkpush/v1/processrequest'));
    expect(stkCalls.length).toBe(1);
    const body = JSON.parse((stkCalls[0][1] as RequestInit).body as string);
    expect(body.PartyA).toBe('254712345678');
    expect(body.Amount).toBe(1000);
    expect(body.AccountReference).toBe('INV-001');
  });

  it('creates a transaction in the database', async () => {
    const { default: app } = await import('../src/index.js');
    await request(app).post('/api/payments').send({
      phoneNumber: '0712345678',
      amount: 500,
      description: 'DB test',
      accountReference: 'DB-001',
    });
    const { prisma } = await import('../src/lib/prisma.js');
    const tx = await prisma.transaction.findFirst({ where: { accountReference: 'DB-001' } });
    expect(tx).not.toBeNull();
    expect(tx?.status).toBe('PENDING');
    expect(tx?.phoneNumber).toBe('254712345678');
    expect(Number(tx?.amount)).toBe(500);
  });

  it('rejects an invalid phone number', async () => {
    const { default: app } = await import('../src/index.js');
    const res = await request(app).post('/api/payments').send({ phoneNumber: '0712', amount: 100, description: 'x', accountReference: 'R' });
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('rejects an amount above the Daraja limit', async () => {
    const { default: app } = await import('../src/index.js');
    const res = await request(app).post('/api/payments').send({ phoneNumber: '0712345678', amount: 999999, description: 'x', accountReference: 'R' });
    expect(res.status).toBe(400);
  });
});
