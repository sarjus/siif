import 'server-only';

import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

export const buildReceiptPdf = (details: {
  receiptNumber: string;
  receiptDate: string;
  companyName: string;
  collectionType: string;
  invoiceNumber?: string | null;
  billingMonth?: string | null;
  amountPaid: number;
  paymentMode: string;
  transactionReference?: string | null;
  logoDataUrl: string;
  qrImage: string;
  verificationCode: string;
  verificationUrl: string;
}) => {
  const doc = new jsPDF({ unit: 'pt', format: 'a4', compress: true });
  const pageWidth = doc.internal.pageSize.getWidth();

  // --- Header block ---
  const headerTop = 24;
  const logoSize = 52;

  // SIIF Logo (if provided)
  if (details.logoDataUrl) {
    doc.addImage(details.logoDataUrl, 'PNG', 32, headerTop, logoSize, logoSize);
  }

  const textX = 32 + logoSize + 12;

  // Main heading: SJCET Innovation and Incubation Foundation
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.setTextColor(220, 38, 38);
  doc.text('SJCET Innovation and Incubation Foundation', textX, headerTop + 16);

  // Address in small text
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(80, 80, 80);
  doc.text("St.Joseph's College of Engineering & Technology Palai, Choondacherry PO, Meenachil Taluk,", textX, headerTop + 30);
  doc.text('Kottayam, Kerala, India, 686579', textX, headerTop + 42);

  // Divider
  const dividerY = headerTop + logoSize + 10;
  doc.setDrawColor(220, 38, 38);
  doc.setLineWidth(1.5);
  doc.line(32, dividerY, pageWidth - 32, dividerY);

  // "Receipt" centered heading
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(40, 40, 40);
  const label = 'Receipt';
  const labelWidth = doc.getTextWidth(label);
  doc.text(label, (pageWidth - labelWidth) / 2, dividerY + 20);

  // Format amount as plain text to avoid ₹ symbol rendering issues in PDF fonts
  const amountFormatted = `INR ${Number(details.amountPaid).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',')}`;
  // Capitalize payment mode
  const paymentModeFormatted = (details.paymentMode || '').toUpperCase();

  autoTable(doc, {
    startY: dividerY + 40,
    head: [['Details', 'Information']],
    body: [
      ['Receipt Number', details.receiptNumber],
      ['Receipt Date', details.receiptDate],
      ['Company Name', details.companyName],
      ['Collection Type', details.collectionType],
      ['Invoice Number', details.invoiceNumber || 'N/A'],
      ['Billing Month', details.billingMonth || 'N/A'],
      ['Amount Paid', amountFormatted],
      ['Payment Mode', paymentModeFormatted],
      ['Transaction Reference', details.transactionReference || 'N/A'],
      ['Received By', 'CEO, SIIF'],
    ],
    theme: 'grid',
    headStyles: { fillColor: [220, 38, 38], textColor: 255, fontStyle: 'bold' },
    styles: { fontSize: 10 },
    columnStyles: {
      0: { fontStyle: 'bold', cellWidth: 160 },
      1: { cellWidth: 'auto' },
    },
    margin: { left: 40, right: 40 },
  });

  // Electronic generation notice
  const finalY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable?.finalY || dividerY + 200;
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(8.5);
  doc.setTextColor(120, 120, 120);
  const notice = 'This is an electronically generated receipt. No signature is required.';
  const noticeWidth = doc.getTextWidth(notice);
  const pageHeight = doc.internal.pageSize.getHeight();
  const qrSize = 91;
  const center = pageWidth - 108;
  let top = finalY + 28;
  if (top + 180 > pageHeight - 32) {
    doc.addPage();
    top = 40;
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(40, 40, 40);
  doc.text('Verify Receipt', center, top, { align: 'center' });
  doc.addImage(details.qrImage, 'PNG', center - qrSize / 2, top + 5, qrSize, qrSize);
  doc.link(center - qrSize / 2, top + 5, qrSize, qrSize, { url: details.verificationUrl });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text('Verification Code', center, top + 109, { align: 'center' });
  doc.setFont('courier', 'bold');
  doc.text(details.verificationCode, center, top + 122, { align: 'center' });

  doc.setFont('helvetica', 'italic');
  doc.setFontSize(8.5);
  doc.setTextColor(120, 120, 120);
  doc.text(notice, (pageWidth - noticeWidth) / 2, top + 156);

  return doc.output('arraybuffer');
};
