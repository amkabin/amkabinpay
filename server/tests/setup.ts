import { execSync } from 'node:child_process';

process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = process.env.DATABASE_URL_TEST || process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/amkabin_pay_test?schema=public';
process.env.SESSION_SECRET = process.env.SESSION_SECRET || 'test-secret-test-secret-test-secret-123';
process.env.ADMIN_EMAIL = process.env.ADMIN_EMAIL || 'admin@test.local';
process.env.ADMIN_INITIAL_PASSWORD = process.env.ADMIN_INITIAL_PASSWORD || 'TestPass12345';
process.env.FRONTEND_URL = process.env.FRONTEND_URL || 'http://localhost:5173';
process.env.BACKEND_URL = process.env.BACKEND_URL || 'http://localhost:4000';
process.env.DARAJA_CONSUMER_KEY = process.env.DARAJA_CONSUMER_KEY || 'test-key';
process.env.DARAJA_CONSUMER_SECRET = process.env.DARAJA_CONSUMER_SECRET || 'test-secret';
process.env.DARAJA_SHORTCODE = process.env.DARAJA_SHORTCODE || '174379';
process.env.DARAJA_PASSKEY = process.env.DARAJA_PASSKEY || 'test-passkey';
process.env.DARAJA_CALLBACK_URL = process.env.DARAJA_CALLBACK_URL || 'https://example.test/api/callbacks/mpesa';

import { prisma } from '../src/lib/prisma.js';

export async function setupTestDb() {
  execSync('npx prisma migrate deploy', {
    cwd: new URL('../', import.meta.url).pathname,
    stdio: 'pipe',
    env: { ...process.env, NODE_ENV: 'test' },
  });
}

export async function teardownTestDb() {
  await prisma.paymentCallback.deleteMany();
  await prisma.receipt.deleteMany();
  await prisma.transaction.deleteMany();
  await prisma.customer.deleteMany();
  await prisma.session.deleteMany();
  await prisma.admin.deleteMany();
  await prisma.$disconnect();
}
