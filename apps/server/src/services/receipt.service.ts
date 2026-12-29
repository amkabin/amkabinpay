import { forbidden } from '../lib/errors.js';
import { eatDateParts } from '../lib/dates.js';
import { getTransactionByReference } from './payment.service.js';
import { getCompanyDetails } from './admin.settings.js';

export async function getReceiptData(reference: string) {
  const [transaction, company] = await Promise.all([
    getTransactionByReference(reference),
    getCompanyDetails(),
  ]);
  if (transaction.status !== 'SUCCESS') throw forbidden('Receipts are only issued for successful transactions.');
  if (!transaction.mpesaReceiptNumber) throw forbidden('No M-Pesa receipt number on record.');
  const paidAt = transaction.completedAt ?? transaction.transactionDate ?? transaction.updatedAt;
  const { date, time } = eatDateParts(paidAt);
  return {
    receiptNumber: transaction.receipt?.receiptNumber ?? transaction.transactionReference,
    transactionReference: transaction.transactionReference,
    mpesaReceiptNumber: transaction.mpesaReceiptNumber,
    phoneNumber: transaction.phoneNumber,
    amount: Number(transaction.confirmedAmount ?? transaction.amount),
    currency: 'KES',
    description: transaction.description,
    paymentDate: date,
    paymentTime: time,
    paymentMethod: 'M-Pesa',
    status: 'PAID',
    company,
  };
}
