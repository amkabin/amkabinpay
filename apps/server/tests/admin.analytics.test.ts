import { describe, it, expect, beforeAll, beforeEach } from 'vitest';
import request from 'supertest';

const EMAIL = 'analytics-admin@amkabintech.co.ke';
let cookie: string[] = [];

beforeAll(async () => {
  const { prisma } = await import('../src/lib/prisma.js');
  const { hashPassword } = await import('../src/lib/auth.js');
  await prisma.admin.deleteMany({ where: { email: EMAIL } });
  await prisma.admin.create({ data: { email: EMAIL, passwordHash: await hashPassword('AnalyticsPass123'), fullName: 'Analytics Admin' } });
  const { default: app } = await import('../src/index.js');
  const res = await request(app).post('/api/auth/login').send({ email: EMAIL, password: 'AnalyticsPass123' });
  cookie = res.headers['set-cookie'];
});

beforeEach(async () => {
  const { prisma } = await import('../src/lib/prisma.js');
  await prisma.paymentEvent.deleteMany();
  await prisma.receipt.deleteMany();
  await prisma.paymentCallback.deleteMany();
  await prisma.transaction.deleteMany();
  await prisma.customer.deleteMany({ where: { phoneNumber: '254711000001' } });
  const customer = await prisma.customer.create({ data: { phoneNumber: '254711000001', fullName: 'Analytics Customer' } });
  const now = new Date();
  const make = (status: string, amount: number, ref: string, createdAt = now) =>
    prisma.transaction.create({ data: {
      transactionReference: ref, accountReference: ref.slice(0, 12), customerId: customer.id,
      phoneNumber: customer.phoneNumber, amount, status: status as 'SUCCESS', description: 'Analytics test', createdAt,
      completedAt: status === 'SUCCESS' ? createdAt : null,
    } });
  await make('SUCCESS', 1000, 'AMK-AN-1');
  await make('SUCCESS', 2500, 'AMK-AN-2');
  await make('FAILED', 500, 'AMK-AN-3');
  await make('CANCELLED', 700, 'AMK-AN-4');
  await make('PENDING', 900, 'AMK-AN-5');
});

describe('Admin analytics', () => {
  it('requires admin authentication', async () => {
    const { default: app } = await import('../src/index.js');
    const res = await request(app).get('/api/admin/dashboard/stats');
    expect(res.status).toBe(401);
  });

  it('computes real KPI definitions from database rows', async () => {
    const { default: app } = await import('../src/index.js');
    const res = await request(app).get('/api/admin/dashboard/stats').set('Cookie', cookie);
    expect(res.status).toBe(200);
    const d = res.body.data;
    expect(d.totalTransactions).toBe(5);
    expect(d.successfulTransactions).toBe(2);
    expect(d.failedTransactions).toBe(1);
    expect(d.cancelledTransactions).toBe(1);
    expect(d.pendingTransactions).toBe(1);
    expect(d.totalSuccessfulVolume).toBe(3500);
    expect(d.averageSuccessfulAmount).toBe(1750);
    expect(d.successRate).toBe(40);
    expect(d.failureRate).toBe(20);
    expect(d.todaySuccessfulVolume).toBe(3500);
    expect(d.weekSuccessfulVolume).toBe(3500);
    expect(d.monthSuccessfulVolume).toBe(3500);
  });

  it('returns hourly, amount distribution and recent failed activity', async () => {
    const { default: app } = await import('../src/index.js');
    const res = await request(app).get('/api/admin/dashboard/series').set('Cookie', cookie);
    expect(res.status).toBe(200);
    expect(res.body.data.hourly).toHaveLength(24);
    expect(res.body.data.amountBuckets.length).toBeGreaterThan(0);
    expect(res.body.data.recentFailed).toHaveLength(1);
  });
});
