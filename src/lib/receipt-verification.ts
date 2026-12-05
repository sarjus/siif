export const receiptVerificationPath = '/admin/fee-management/receipts/verify';

export const normalizeReceiptCode = (value: string) => value.trim().replace(/[\s-]/g, '').toUpperCase();

export const isReceiptCode = (value: string) => /^[0-9A-F]{24}$/.test(value);

export const formatReceiptCode = (value: string) => value.match(/.{1,4}/g)?.join('-') ?? value;
