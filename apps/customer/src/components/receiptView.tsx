import * as React from 'react';

export interface ReceiptData {
  receiptNumber: string;
  transactionReference: string;
  mpesaReceiptNumber: string;
  phoneNumber: string;
  amount: number;
  currency: string;
  description: string;
  paymentDate: string;
  paymentTime: string;
  paymentMethod: string;
  status: string;
  company: { name: string; email: string; phone: string; address: string };
}

export function ReceiptView({ receipt }: { receipt: ReceiptData }) {
  const rows: Array<[string, string]> = [
    ['Receipt Number', receipt.receiptNumber],
    ['Payment Reference', receipt.transactionReference],
    ['M-Pesa Receipt Number', receipt.mpesaReceiptNumber],
    ['Customer Phone', receipt.phoneNumber],
    ['Amount Paid', `${receipt.currency} ${receipt.amount.toLocaleString('en-KE', { minimumFractionDigits: 2 })}`],
    ['Description', receipt.description],
    ['Payment Date', receipt.paymentDate],
    ['Payment Time (EAT)', receipt.paymentTime],
    ['Payment Method', receipt.paymentMethod],
    ['Payment Status', receipt.status],
  ];
  return (
    <div className="bg-white border border-secondary/20 rounded-lg p-6">
      <h2 className="text-sm font-bold tracking-wide text-navy uppercase">{receipt.company.name}</h2>
      <h3 className="text-lg font-bold text-navy mt-1">Payment Receipt</h3>
      {(receipt.company.email || receipt.company.phone || receipt.company.address) && (
        <p className="mt-1 text-xs text-secondary">
          {[receipt.company.email, receipt.company.phone, receipt.company.address].filter(Boolean).join(' | ')}
        </p>
      )}
      <div className="my-4 inline-block border-2 border-success text-success font-bold text-lg px-4 py-1 rotate-3">PAID</div>
      <dl className="divide-y divide-secondary/10 text-sm">
        {rows.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-4 py-2">
            <dt className="text-secondary">{label}</dt>
            <dd className="font-medium text-navy text-right break-all">{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
