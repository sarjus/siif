import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { NextRequest, NextResponse } from 'next/server';
import QRCode from 'qrcode';
import { formatBillingMonth, PAYMENT_MODE_OPTIONS } from '@/lib/fee-management';
import { buildReceiptPdf } from '@/lib/receipt-pdf';
import { formatReceiptCode, receiptVerificationPath } from '@/lib/receipt-verification';
import { getRequestUser, isEffectiveAdminUser } from '@/lib/server-auth';
import { findReceiptForDownload, getOrCreateReceiptCode } from '@/lib/server-receipts';

export async function GET(request: NextRequest, { params }: { params: Promise<{ number: string }> }) {
  try {
    const user = await getRequestUser(request);
    if (!user) return NextResponse.json({ error: 'Sign in to download a receipt.' }, { status: 401 });

    const admin = await isEffectiveAdminUser(user);
    const companyEmail = user.email?.trim().toLowerCase();
    if (!admin && (user.user_metadata.role !== 'company' || !companyEmail || user.user_metadata.must_reset_password)) {
      return NextResponse.json({ error: 'Receipt access denied.' }, { status: 403 });
    }

    const receipt = await findReceiptForDownload((await params).number, admin ? undefined : companyEmail);
    if (!receipt) return NextResponse.json({ error: 'Receipt not found.' }, { status: 404 });

    const code = await getOrCreateReceiptCode(receipt);
    const origin = process.env.NODE_ENV === 'production'
      ? 'https://siifincubator.org'
      : request.nextUrl.origin;
    const verificationUrl = new URL(receiptVerificationPath, origin);
    verificationUrl.searchParams.set('code', code);
    const [qrImage, logo] = await Promise.all([
      QRCode.toDataURL(verificationUrl.href, { errorCorrectionLevel: 'M', margin: 4, scale: 8 }),
      readFile(join(process.cwd(), 'public', 'assets', 'SIIF Logo.png')),
    ]);
    const pdf = buildReceiptPdf({
      receiptNumber: receipt.receipt_number,
      receiptDate: receipt.collection_date,
      companyName: receipt.company_name,
      collectionType: receipt.collection_type.replaceAll('_', ' '),
      invoiceNumber: receipt.invoice_number,
      billingMonth: receipt.billing_month ? formatBillingMonth(receipt.billing_month) : null,
      amountPaid: receipt.amount_collected,
      paymentMode: PAYMENT_MODE_OPTIONS.find(({ value }) => value === receipt.payment_mode)?.label
        ?? receipt.payment_mode.replaceAll('_', ' '),
      transactionReference: receipt.transaction_reference,
      logoDataUrl: `data:image/png;base64,${logo.toString('base64')}`,
      qrImage,
      verificationCode: formatReceiptCode(code),
      verificationUrl: verificationUrl.href,
    });
    const filename = receipt.receipt_number.replace(/[^a-z0-9_-]/gi, '_');
    return new NextResponse(pdf, {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${filename}.pdf"`,
        'Cache-Control': 'private, no-store',
      },
    });
  } catch (error) {
    console.error('Could not generate receipt PDF:', error);
    return NextResponse.json({ error: 'Could not generate the receipt.' }, { status: 500 });
  }
}
