import { env, daraja } from '../config/env.js';
import { badRequest } from '../lib/errors.js';
import { prisma } from '../lib/prisma.js';

const COMPANY_KEYS = ['company.name', 'company.email', 'company.phone', 'company.address'] as const;

/** Non-secret company details stored in the database, with env fallbacks. */
export async function getCompanyDetails() {
  const stored = await prisma.setting.findMany({ where: { key: { in: [...COMPANY_KEYS] } } });
  const values = Object.fromEntries(stored.map((row) => [row.key, row.value]));
  return {
    name: values['company.name'] ?? env.COMPANY_NAME,
    email: values['company.email'] ?? env.COMPANY_EMAIL,
    phone: values['company.phone'] ?? env.COMPANY_PHONE,
    address: values['company.address'] ?? env.COMPANY_ADDRESS,
  };
}

/** Non-secret configuration only. Never expose passkeys, secrets or tokens. */
export async function getSettings() {
  const [company, admins] = await Promise.all([
    getCompanyDetails(),
    prisma.admin.findMany({ select: { id: true, email: true, fullName: true, createdAt: true }, orderBy: { createdAt: 'asc' } }),
  ]);
  return {
    environment: env.NODE_ENV,
    paymentEnvironment: env.DARAJA_ENVIRONMENT,
    livePayments: env.DARAJA_ENVIRONMENT === 'production',
    configuration: {
      darajaConfigured: daraja.configured,
      callbackConfigured: daraja.callbackConfigured,
      callbackUrl: env.DARAJA_CALLBACK_URL || null,
      maxPaymentAmount: env.MAX_PAYMENT_AMOUNT,
      transactionType: env.DARAJA_TRANSACTION_TYPE,
      shortcodeConfigured: Boolean(env.DARAJA_SHORTCODE),
    },
    company,
    administrators: admins,
  };
}

export async function updateCompanySetting(key: string, value: string) {
  if (!COMPANY_KEYS.includes(key as (typeof COMPANY_KEYS)[number])) {
    throw badRequest('Setting cannot be changed.');
  }
  return prisma.setting.upsert({ where: { key }, update: { value }, create: { key, value } });
}
