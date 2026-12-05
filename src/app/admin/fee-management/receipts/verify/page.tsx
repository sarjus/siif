import { cookies } from 'next/headers';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Card } from '@/components/ui/card';
import { formatCurrency } from '@/lib/fee-management';
import { formatReceiptCode, isReceiptCode, normalizeReceiptCode } from '@/lib/receipt-verification';
import { getRequestUser, isEffectiveAdminUser } from '@/lib/server-auth';
import { findReceiptByCode } from '@/lib/server-receipts';

export const metadata = { title: 'Verify Receipt - SIIF', robots: { index: false, follow: false } };

export default async function VerifyReceiptPage({ searchParams }: {
  searchParams: Promise<{ code?: string | string[] }>;
}) {
  const { code: requested } = await searchParams;
  const input = typeof requested === 'string' ? requested.slice(0, 80) : '';
  const code = normalizeReceiptCode(input);
  const user = await getRequestUser({ cookies: await cookies() });
  if (!user) redirect(`/login?verifyReceipt=${isReceiptCode(code) ? code : ''}`);
  if (!(await isEffectiveAdminUser(user))) {
    return <main className="mx-auto max-w-2xl px-4 py-10"><p role="alert">An admin account is required to verify receipts.</p></main>;
  }

  let receipt;
  let error = '';
  if (input) {
    if (!isReceiptCode(code)) {
      error = 'Enter the verification code printed beneath the QR code.';
    } else {
      try {
        receipt = await findReceiptByCode(code);
        if (!receipt) error = 'No receipt matches this verification code.';
      } catch (cause) {
        console.error('Could not verify receipt:', cause);
        error = 'Could not verify the receipt. Please try again.';
      }
    }
  }

  return (
    <main className="mx-auto max-w-3xl space-y-5 px-4 py-10">
      <Link href="/admin/fee-management/receipts" className="text-sm font-semibold text-red-700 hover:underline">Back to Receipts</Link>
      <h1 className="text-3xl font-bold text-slate-900">Verify Receipt</h1>
      <Card className="p-5">
        {/* A GET form lets admins bookmark a verification and scan directly into the same view. */}
        <form method="get" className="space-y-2">
          <label htmlFor="receipt-code" className="block font-semibold">Verification Code</label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input id="receipt-code" name="code" type="text" required autoComplete="off" autoCapitalize="characters" spellCheck={false}
              maxLength={80} defaultValue={isReceiptCode(code) ? formatReceiptCode(code) : input}
              className="flex-1 rounded-md border border-slate-300 px-3 py-2 font-mono text-sm" />
            <button type="submit" className="rounded-md bg-red-700 px-4 py-2 font-semibold text-white hover:bg-red-800">Verify</button>
          </div>
        </form>
        {error && <p role="alert" className="rounded-md bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      </Card>
      {receipt && (
        <Card className="p-5">
          <h2 className="text-lg font-bold text-slate-900">Official receipt record</h2>
          <p className="text-sm text-slate-600">Compare these details with the receipt you received.</p>
          <dl className="grid gap-4 sm:grid-cols-2">
            {[
              ['Receipt Number', receipt.receipt_number],
              ['Company', receipt.company_name],
              ['Receipt Date', receipt.collection_date],
              ['Amount', formatCurrency(receipt.amount_collected)],
              ['Collection Type', receipt.collection_type.replaceAll('_', ' ')],
              ['Current Status', receipt.status.replaceAll('_', ' ')],
            ].map(([label, value]) => (
              <div key={label}><dt className="text-sm text-slate-600">{label}</dt><dd className="break-words font-semibold">{value}</dd></div>
            ))}
          </dl>
        </Card>
      )}
    </main>
  );
}
