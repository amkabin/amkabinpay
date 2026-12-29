import { describe, it, expect, beforeAll, beforeEach } from 'vitest';
import request from 'supertest';

const EMAIL = 'customers-admin@amkabintech.co.ke';
let cookie: string[] = [];

beforeAll(async () => {
  const { prisma } = await import('../src/lib/prisma.js');
  const { hashPassword } = await import('../src/lib/auth.js');
  await prisma.admin.deleteMany({ where: { email: EMAIL } });
  await prisma.admin.create({ data: { email: EMAIL, passwordHash: await hashPassword('CustomersPass123'), fullName: 'Customers Admin' } });
  const { default: app } = await import('../src/index.js');
  const res = await request(app).post('/api/auth/login').send({ email: EMAIL, password: 'CustomersPass123' });
  cookie = res.headers['set-cookie'];
});

beforeEach(async () => {
  const { prisma } = await import('../src/lib/prisma.js');
  await prisma.receipt.deleteMany();
  await prisma.paymentCallback.deleteMany();
  await prisma.transaction.deleteMany();
  await prisma.customer.deleteMany();
  const customer = await prisma.customer.create({ data: { phoneNumber: '254711222333', fullName: 'M-Pesa Customer' } });
  await prisma.transaction.create({ data: {
    transactionReference: 'AMK-CUST-1', accountReference: 'CUST1', customerId: customer.id,
    phoneNumber: customer.phoneNumber, amount: 1500, status: 'SUCCESS', description: 'Test', completedAt: new Date(),
  } });
});

describe('Admin customer management', () => {
  it('searches customers by phone number', async () => {
    const { default: app } = await import('../src/index.js');
    const res = await request(app).get('/api/admin/customers?search=11222').set('Cookie', cookie);
    expect(res.status).toBe(200);
    expect(res.body.data.customers).toHaveLength(1);
    expect(res.body.data.customers[0].totalPaid).toBe(1500);
  });

  it('returns transaction history for a customer', async () => {
    const { prisma } = await import('../src/lib/prisma.js');
    const customer = await prisma.customer.findFirstOrThrow();
    const { default: app } = await import('../src/index.js');
    const res = await request(app).get(`/api/admin/customers/${customer.id}/transactions`).set('Cookie', cookie);
    expect(res.status).toBe(200);
    expect(res.body.data.transactions).toHaveLength(1);
    expect(res.body.data.transactions[0].transactionReference).toBe('AMK-CUST-1');
  });
});
