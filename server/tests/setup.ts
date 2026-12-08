import { execSync } from 'node:child_process';
import { prisma } from '../src/lib/prisma.js';

// Use the test database for all tests.
process.env.DATABASE_URL =
  process.env.DATABASE_URL_TEST ||
  'postgresql://postgres:postgres@localhost:5432/amkabin_pay_test?schema=public';

// Run the test migrations before tests.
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
