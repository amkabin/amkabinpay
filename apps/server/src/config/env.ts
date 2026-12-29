import 'dotenv/config';
import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  FRONTEND_URL: z.string().url().default('http://localhost:5173'),
  ADMIN_URL: z.string().url().default('http://localhost:5174'),
  DATABASE_URL: z.string().min(1),
  // Direct (non-pooled) connection for Prisma migrations. Falls back to
  // DATABASE_URL for dev/test where a single Postgres instance is used.
  DIRECT_URL: z.string().default(''),
  DARAJA_ENVIRONMENT: z.enum(['sandbox', 'production']).default('sandbox'),
  DARAJA_CONSUMER_KEY: z.string().default(''),
  DARAJA_CONSUMER_SECRET: z.string().default(''),
  DARAJA_SHORTCODE: z.string().default(''),
  DARAJA_PASSKEY: z.string().default(''),
  DARAJA_TRANSACTION_TYPE: z.enum(['CustomerPayBillOnline', 'CustomerBuyGoodsOnline']).default('CustomerPayBillOnline'),
  MAX_PAYMENT_AMOUNT: z.coerce.number().int().positive().max(250_000).default(250_000),
  DARAJA_CALLBACK_URL: z.string().default(''),
  SESSION_SECRET: z.string().min(32, 'SESSION_SECRET must be at least 32 characters'),
  ADMIN_EMAIL: z.string().email(),
  ADMIN_INITIAL_PASSWORD: z.string().min(12, 'ADMIN_INITIAL_PASSWORD must be at least 12 characters'),
  COMPANY_NAME: z.string().default('Amkabin Technologies Ltd.'),
  COMPANY_EMAIL: z.string().default(''),
  COMPANY_PHONE: z.string().default(''),
  COMPANY_ADDRESS: z.string().default(''),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  const issues = parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`).join('\n');
  throw new Error(`Invalid environment configuration:\n${issues}`);
}

export const env = parsed.data;

// Direct URL falls back to DATABASE_URL in dev/test (single Postgres
// instance). Production on Neon sets a distinct direct URL for migrations.
if (!env.DIRECT_URL) {
  env.DIRECT_URL = env.DATABASE_URL;
}

export const isProduction = env.NODE_ENV === 'production';
export const isTest = env.NODE_ENV === 'test';

export const daraja = {
  configured: Boolean(env.DARAJA_CONSUMER_KEY && env.DARAJA_CONSUMER_SECRET && env.DARAJA_SHORTCODE && env.DARAJA_PASSKEY),
  baseUrl: env.DARAJA_ENVIRONMENT === 'production' ? 'https://api.safaricom.co.ke' : 'https://sandbox.safaricom.co.ke',
  callbackConfigured: /^https:\/\/.+\/api\/callbacks\/mpesa$/.test(env.DARAJA_CALLBACK_URL),
  shortcode: env.DARAJA_SHORTCODE,
  transactionType: env.DARAJA_TRANSACTION_TYPE,
};

export const sessionCookieName = 'amkabin_session';
export const csrfCookieName = 'amkabin_csrf';
export const sessionTtlMs = 8 * 60 * 60 * 1000;
