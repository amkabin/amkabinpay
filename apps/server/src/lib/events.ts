import { prisma } from './prisma.js';

type SafeDetails = Record<string, string | number | boolean | null | undefined>;

/** Persist a payment lifecycle event and emit a structured log without secrets. */
export async function recordPaymentEvent(
  transactionId: string,
  eventType: string,
  details: SafeDetails = {},
): Promise<void> {
  const safe: SafeDetails = { ...details };
  for (const key of ['passkey', 'consumerSecret', 'password', 'accessToken', 'token', 'pin']) {
    delete safe[key];
  }
  try {
    await prisma.paymentEvent.create({
      data: { transactionId, eventType, details: safe as object },
    });
  } catch {
    console.error('Payment event persistence failed', { eventType, transactionId });
  }
  const level = eventType.includes('FAILED') || eventType.includes('ERROR') ? 'error' : 'info';
  console[level]('payment_event', { eventType, transactionId, ...safe });
}
