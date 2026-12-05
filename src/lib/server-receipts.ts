import 'server-only';

import { randomBytes } from 'node:crypto';
import type { RowDataPacket } from 'mysql2/promise';
import { getMysqlPool } from '@/lib/mysql';

type ReceiptRow = RowDataPacket & {
  id: string;
  company_id: string;
  receipt_number: string;
  collection_date: string;
  company_name: string;
  collection_type: string;
  amount_collected: number;
  payment_mode: string;
  transaction_reference: string | null;
  invoice_number: string | null;
  billing_month: string | null;
  status: string;
  verification_code: string | null;
};

const receiptQuery = `
  SELECT c.id, c.company_id, c.receipt_number, c.verification_code, c.collection_date, c.collection_type, c.amount_collected,
         c.payment_mode, c.transaction_reference, c.status, i.invoice_number, i.billing_month,
         COALESCE(NULLIF(a.business_name, ''), NULLIF(a.email, ''), 'Company') AS company_name
  FROM fee_collections c
  JOIN applications a ON a.id = c.company_id
  LEFT JOIN incubation_fee_invoices i ON i.id = c.invoice_id
`;

export async function findReceiptForDownload(number: string, companyEmail?: string) {
  const scope = companyEmail === undefined ? '' : " AND a.status = 'approved' AND LOWER(a.email) = ?";
  const params = companyEmail === undefined ? [number] : [number, companyEmail];
  const [rows] = await getMysqlPool().execute<ReceiptRow[]>(
    `${receiptQuery} WHERE c.receipt_number = ?${scope} LIMIT 2`, params
  );
  if (rows.length > 1) throw new Error('Receipt number is ambiguous.');
  return rows[0] ?? null;
}

export async function findReceiptByCode(code: string) {
  const [[row]] = await getMysqlPool().execute<ReceiptRow[]>(
    `${receiptQuery} WHERE c.verification_code = ? LIMIT 1`, [code]
  );
  return row ?? null;
}

export async function getOrCreateReceiptCode(receipt: ReceiptRow) {
  if (receipt.verification_code) return receipt.verification_code;

  const pool = getMysqlPool();
  await pool.execute(
    'UPDATE fee_collections SET verification_code = ? WHERE id = ? AND company_id = ? AND receipt_number = ? AND verification_code IS NULL',
    [randomBytes(12).toString('hex').toUpperCase(), receipt.id, receipt.company_id, receipt.receipt_number]
  );
  const [[row]] = await pool.execute<(RowDataPacket & { verification_code: string | null })[]>(
    'SELECT verification_code FROM fee_collections WHERE id = ? AND company_id = ? AND receipt_number = ?',
    [receipt.id, receipt.company_id, receipt.receipt_number]
  );
  if (!row?.verification_code) throw new Error('Could not create receipt verification code.');
  return row.verification_code;
}
