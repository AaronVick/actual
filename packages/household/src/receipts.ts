export type Receipt = {
  id: string;
  transactionId: string;
  filename: string;
  mime: string;
  bytes: number;
};

export function attachReceipt(
  receipts: Receipt[],
  receipt: Receipt,
): Receipt[] {
  return [...receipts.filter(item => item.id !== receipt.id), receipt];
}

export function receiptsFor(
  receipts: Receipt[],
  transactionId: string,
): Receipt[] {
  return receipts.filter(receipt => receipt.transactionId === transactionId);
}
