import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import request from 'supertest';
import app from '../src/index.js';
import { prisma } from '../src/lib/prisma.js';

const mockFetch = vi.fn() as ReturnType<typeof vi.fn>;
let stkCounter = 0;

beforeEach(() => {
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
        CustomerMessage: 'Success',
      }),
    };
  });
  globalThis.fetch = mockFetch;
});

afterEach(async () => {
  globalThis.fetch = (globalThis as unknown as { fetch?: typeof fetch }).fetch;
  await prisma.paymentCallback.deleteMany();
  await prisma.transaction.deleteMany();
  await prisma.customer.deleteMany();
});

describe('Payments', () => {
  it('starts a payment and creates a PENDING transaction', async () => {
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

    // Verify Daraja was called (OAuth token + STK Push).
    expect(mockFetch).toHaveBeenCalledTimes(2);
    const stkCalls = mockFetch.mock.calls.filter(
      (c) => String(c[0]).includes('/stkpush/v1/processrequest'),
    );
    expect(stkCalls.length).toBe(1);
    const body = JSON.parse(stkCalls[0][1]?.body as string);
    expect(body.PartyA).toBe('254712345678');
    expect(body.Amount).toBe(1000);
    expect(body.AccountReference).toBe('INV-001');
  });

  it('creates a transaction in the database', async () => {
    await request(app).post('/api/payments').send({
      phoneNumber: '0712345678',
      amount: 500,
      description: 'DB test',
      accountReference: 'DB-001',
    });

    const tx = await prisma.transaction.findFirst({
      where: { accountReference: 'DB-001' },
    });
    expect(tx).not.toBeNull();
    expect(tx.status).toBe('PROCESSING');
    expect(tx.phoneNumber).toBe('254712345678');
    expect(Number(tx.amount)).toBe(500);
  });

  it('rejects an invalid phone number', async () => {
    const res = await request(app).post('/api/payments').send({
      phoneNumber: '0712',
      amount: 100,
      description: 'x',
      accountReference: 'R',
    });
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('rejects an amount above the Daraja limit', async () => {
    const res = await request(app).post('/api/payments').send({
      phoneNumber: '0712345678',
      amount: 999999,
      description: 'x',
      accountReference: 'R',
    });
    expect(res.status).toBe(400);
  });
});
