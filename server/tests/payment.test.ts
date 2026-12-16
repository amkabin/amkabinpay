import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import request from 'supertest';

const mockFetch = vi.fn();
let stkCounter = 0;

beforeEach(() => {
  Object.assign(process.env, {
    DARAJA_CONSUMER_KEY: 'test-key',
    DARAJA_CONSUMER_SECRET: 'test-secret',
    DARAJA_SHORTCODE: '174379',
    DARAJA_PASSKEY: 'test-passkey',
    DARAJA_CALLBACK_URL: 'https://example.test/api/callbacks/mpesa',
  });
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
  it('starts a payment with backend-owned references and PENDING status', async () => {
    const { default: app } = await import('../src/index.js');
    const res = await request(app).post('/api/payments').send({
      phoneNumber: '0712345678',
      amount: 1000,
      description: 'ignored',
      accountReference: 'IGNORED',
    });
    expect(res.status).toBe(200);
    expect(res.body.data.transactionReference).toMatch(/^AMK-\d{8}-\d{6}$/);
    expect(res.body.data.status).toBe('PENDING');

    const stkCalls = mockFetch.mock.calls.filter((c) => String(c[0]).includes('/stkpush/v1/processrequest'));
    expect(stkCalls).toHaveLength(1);
    const body = JSON.parse((stkCalls[0][1] as RequestInit).body as string);
    expect(body.PartyA).toBe('254712345678');
    expect(body.Amount).toBe(1000);
    expect(body.AccountReference).toMatch(/^AMK\d{9}$/);
  });

  it('persists one PENDING transaction for a successful STK request', async () => {
    const { default: app } = await import('../src/index.js');
    await request(app).post('/api/payments').send({ phoneNumber: '0712345678', amount: 500 });
    const { prisma } = await import('../src/lib/prisma.js');
    const tx = await prisma.transaction.findFirst({ where: { phoneNumber: '254712345678' }, include: { receipt: true } });
    expect(tx?.status).toBe('PENDING');
    expect(Number(tx?.amount)).toBe(500);
    expect(tx?.description).toBe('AMKABIN M-Pesa Payment');
    expect(tx?.receipt).toBeNull();
  });

  it('rejects an invalid phone number', async () => {
    const { default: app } = await import('../src/index.js');
    const res = await request(app).post('/api/payments').send({ phoneNumber: '0712', amount: 100, description: 'x', accountReference: 'R' });
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('rejects an amount above the Daraja limit', async () => {
    const { default: app } = await import('../src/index.js');
    const res = await request(app).post('/api/payments').send({ phoneNumber: '0712345678', amount: 999999 });
    expect(res.status).toBe(400);
  });

  it('replays the same idempotency key without a second STK request', async () => {
    const { default: app } = await import('../src/index.js');
    const body = { phoneNumber: '0712345678', amount: 1000, idempotencyKey: crypto.randomUUID() };
    const first = await request(app).post('/api/payments').send(body);
    const second = await request(app).post('/api/payments').send(body);
    expect(second.status).toBe(200);
    expect(second.body.data.transactionId).toBe(first.body.data.transactionId);
    expect(second.body.data.idempotentReplay).toBe(true);
    expect(mockFetch.mock.calls.filter((c) => String(c[0]).includes('/stkpush/v1/processrequest'))).toHaveLength(1);
  });

  it('rejects an idempotency key reused with different details', async () => {
    const { default: app } = await import('../src/index.js');
    const key = crypto.randomUUID();
    await request(app).post('/api/payments').send({ phoneNumber: '0712345678', amount: 1000, idempotencyKey: key });
    const res = await request(app).post('/api/payments').send({ phoneNumber: '0712345678', amount: 2000, idempotencyKey: key });
    expect(res.status).toBe(409);
  });
});
