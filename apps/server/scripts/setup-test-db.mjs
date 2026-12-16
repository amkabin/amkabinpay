/* global process */
import { spawnSync } from 'node:child_process';
import { config } from 'dotenv';

config({ path: '.env.test' });

const databaseUrl =
  process.env.DATABASE_URL_TEST ??
  'postgresql://postgres:postgres@localhost:5432/amkabin_pay_test?schema=public';

const result = spawnSync('npx', ['prisma', 'migrate', 'deploy'], {
  cwd: process.cwd(),
  env: { ...process.env, DATABASE_URL: databaseUrl, NODE_ENV: 'test' },
  stdio: 'inherit',
  shell: process.platform === 'win32',
});

process.exit(result.status ?? 1);
