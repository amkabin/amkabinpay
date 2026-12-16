import { forbidden } from '../lib/errors.js';
import { getTransactionByReference } from './payment.service.js';

export async function getReceiptData(reference: string) {
  const transaction = await getTransactionByReference(reference);
  if (transaction.status !== 'SUCCESS') throw forbidden('Receipts are only issued for successful transactions.');
  if (!transaction.mpesaReceiptNumber) throw forbidden('No M-Pesa receipt number on record.');
  const paidAt = transaction.completedAt ?? transaction.transactionDate ?? transaction.updatedAt;
  return {
    receiptNumber: transaction.receipt?.receiptNumber ?? transaction.transactionReference,
    transactionReference: transaction.transactionReference,
    mpesaReceiptNumber: transaction.mpesaReceiptNumber,
    phoneNumber: transaction.phoneNumber,
    amount: Number(transaction.confirmedAmount ?? transaction.amount),
    currency: 'KES',
    description: transaction.description,
    paymentDate: paidAt.toISOString().slice(0, 10),
    paymentTime: paidAt.toISOString().slice(11, 19),
    paymentMethod: 'M-Pesa',
    status: 'PAID',
    company: 'AMKABIN TECHNOLOGIES LTD.',
  };
}
