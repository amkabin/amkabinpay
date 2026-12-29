import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import request from 'supertest';

const mockFetch = vi.fn();
const json = (body: unknown) => ({ ok: true, status: 200, json: async () => body });

beforeEach(() => {
  Object.assign(process.env, {
    DARAJA_CONSUMER_KEY: 'test-key',
    DARAJA_CONSUMER_SECRET: 'test-secret',
    DARAJA_SHORTCODE: '174379',
    DARAJA_PASSKEY: 'test-passkey',
    DARAJA_CALLBACK_URL: 'https://example.test/api/callbacks/mpesa',
  });
  mockFetch.mockReset();
  mockFetch.mockImplementation(async (url: string) => {
    if (String(url).includes('/oauth/v1/generate')) return json({ access_token: 't', expires_in: '3600' });
    return json({ MerchantRequestID: 'MID-I', CheckoutRequestID: 'CID-I', ResponseCode: '0', ResponseDescription: 'Success', CustomerMessage: 'Accepted' });
  });
  globalThis.fetch = mockFetch as unknown as typeof fetch;
});

afterEach(async () => {
  const { prisma } = await import('../src/lib/prisma.js');
  await prisma.paymentEvent.deleteMany();
  await prisma.receipt.deleteMany();
  await prisma.paymentCallback.deleteMany();
  await prisma.transaction.deleteMany();
  await prisma.customer.deleteMany();
});

describe('Payment engine integrity', () => {
  it('retries persisting CheckoutRequestID after a transient DB failure', async () => {
    const { prisma } = await import('../src/lib/prisma.js');
    const delegate = prisma.transaction;
    const original = delegate.update;
    let calls = 0;
    delegate.update = ((args: Parameters<typeof original>[0]) => {
      calls += 1;
      if (calls === 1) return Promise.reject(new Error('transient DB error'));
      return original.call(delegate, args);
    }) as typeof original;
    const { default: app } = await import('../src/index.js');
    const res = await request(app).post('/api/payments').send({ phoneNumber: '0712345678', amount: 1000 });
    expect(res.status).toBe(200);
    const tx = await prisma.transaction.findUnique({ where: { id: res.body.data.transactionId } });
    delegate.update = original;
    expect(tx?.checkoutRequestId).toBe('CID-I');
    expect(tx?.status).toBe('PENDING');
  });

  it('does not report success when CheckoutRequestID cannot be persisted', async () => {
    const { prisma } = await import('../src/lib/prisma.js');
    const delegate = prisma.transaction;
    const original = delegate.update;
    delegate.update = (() => Promise.reject(new Error('DB down'))) as typeof original;
    const { default: app } = await import('../src/index.js');
    const res = await request(app).post('/api/payments').send({ phoneNumber: '0712345678', amount: 1000 });
    delegate.update = original;
    expect(res.status).toBe(502);
    expect(res.body.success).toBe(false);
  });

  it('records operational payment events without secrets', async () => {
    const { prisma } = await import('../src/lib/prisma.js');
    const { default: app } = await import('../src/index.js');
    const res = await request(app).post('/api/payments').send({ phoneNumber: '0712345678', amount: 1000 });
    const events = await prisma.paymentEvent.findMany({ where: { transactionId: res.body.data.transactionId } });
    expect(events.some((e) => e.eventType === 'STK_PUSH_ACCEPTED')).toBe(true);
    expect(JSON.stringify(events)).not.toContain('test-passkey');
  });
});
