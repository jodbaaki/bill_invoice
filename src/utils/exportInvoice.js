import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable/es';
import * as XLSX from 'xlsx';
import {
  calculateInvoiceTotals,
  calculateLineTotal,
  formatINRPlain,
  formatPdfCurrency,
  numberToWordsINR,
  round2,
} from './invoiceMath.js';

function sanitizeFileName(name) {
  return String(name || 'invoice')
    .trim()
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

function formatDisplayDate(isoDate) {
  if (!isoDate) return '-';
  const parts = String(isoDate).split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}-${parts[1]}-${parts[0]}`;
}

const BLUE_DARK = [30, 64, 175]; // #1E40AF
const BLUE_PRIMARY = [37, 99, 235]; // #2563EB
const BLUE_SOFT = [239, 246, 255]; // #EFF6FF
const SLATE_900 = [15, 23, 42]; // #0F172A
const SLATE_700 = [51, 65, 85]; // #334155
const SLATE_500 = [100, 116, 139]; // #64748B
const SLATE_200 = [203, 213, 225]; // #CBD5E1
const SLATE_100 = [241, 245, 249]; // #F1F5F9

/**
 * Generates and downloads a crisp Blue & Gray A4 Invoice PDF matching the Jod Baaki reference.
 */
export function exportInvoiceToPDF(invoice) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 11;
  const contentWidth = pageWidth - margin * 2;

  const totals = calculateInvoiceTotals(invoice);
  const company = invoice.company || {};
  const customer = invoice.customer || {};
  const shipped = invoice.shippedSameAsBilling
    ? customer
    : invoice.shippedTo || customer;
  const items = (invoice.items || []).filter(
    (it) => it.name?.trim() || Number(it.quantity) > 0 || Number(it.price) > 0
  );
  const rowsToRender = items.length > 0 ? items : invoice.items || [];
  const primaryUnit =
    rowsToRender.length > 0 && rowsToRender[0]?.unit
      ? rowsToRender[0].unit
      : 'Units';

  // Outer header box
  let y = 10;
  doc.setFillColor(...BLUE_DARK);
  doc.rect(margin, y, contentWidth, 27, 'F');

  doc.setTextColor(219, 234, 254);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text(
    `GSTIN : ${company.gstin?.trim().toUpperCase() || '-'}`,
    margin + 3,
    y + 5.5
  );
  doc.text(
    invoice.docTitle || 'BILL OF SUPPLY',
    pageWidth / 2,
    y + 5.5,
    { align: 'center' }
  );
  doc.setFont('helvetica', 'italic');
  doc.text(invoice.copyLabel || '', pageWidth - margin - 3, y + 5.5, {
    align: 'right',
  });

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text(
    company.companyName?.trim() || 'MOHAN AGENCIES',
    pageWidth / 2,
    y + 13.5,
    { align: 'center' }
  );

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(219, 234, 254);
  if (company.address?.trim()) {
    doc.text(company.address.trim(), pageWidth / 2, y + 18.8, {
      align: 'center',
      maxWidth: contentWidth - 10,
    });
  }
  const contactLine = [
    company.contactNo?.trim() ? `Tel. : ${company.contactNo.trim()}` : '',
    company.email?.trim() ? `email : ${company.email.trim()}` : '',
  ]
    .filter(Boolean)
    .join('   ');
  if (contactLine) {
    doc.text(contactLine, pageWidth / 2, y + 23.8, { align: 'center' });
  }

  y += 27;

  // Metadata Dual Box
  const metaHeight = 32;
  doc.setFillColor(...SLATE_100);
  doc.setDrawColor(...SLATE_200);
  doc.rect(margin, y, contentWidth, metaHeight, 'FD');
  doc.line(margin + contentWidth / 2, y, margin + contentWidth / 2, y + metaHeight);

  const leftMeta = [
    ['Invoice No.', invoice.invoiceNumber || '-'],
    ['Dated', formatDisplayDate(invoice.issueDate)],
    ['Place of Supply', invoice.placeOfSupply || '-'],
    ['Reverse Charge', invoice.reverseCharge || 'N'],
    ['GR/RR No.', invoice.grRrNo || ''],
    ['Transport', invoice.transport || ''],
    ['Vehicle No.', invoice.vehicleNo || ''],
  ];

  const rightMeta = [
    ['Station', invoice.station || ''],
    ['Payment Mode', invoice.paymentMode || 'CREDIT'],
    ['Weight', invoice.weight || ''],
    ['Pvt Mark', invoice.pvtMark || ''],
    ['No. of Pkgs', invoice.noOfPkgs || ''],
    ['P.O. No.', invoice.poNo || ''],
    ['P.O. Date', invoice.poDate || ''],
  ];

  doc.setFontSize(7.8);
  let my = y + 4.8;
  leftMeta.forEach(([k, v], i) => {
    const rowY = my + i * 4.2;
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...SLATE_700);
    doc.text(k, margin + 2.5, rowY);
    doc.text(':', margin + 29, rowY);
    doc.setFont('helvetica', i < 2 ? 'bold' : 'normal');
    doc.setTextColor(...SLATE_900);
    doc.text(String(v), margin + 32, rowY, { maxWidth: contentWidth / 2 - 35 });

    const [rk, rv] = rightMeta[i];
    const rx = margin + contentWidth / 2;
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...SLATE_700);
    doc.text(rk, rx + 2.5, rowY);
    doc.text(':', rx + 27, rowY);
    doc.setFont('helvetica', i === 1 ? 'bold' : 'normal');
    doc.setTextColor(...SLATE_900);
    doc.text(String(rv), rx + 30, rowY, { maxWidth: contentWidth / 2 - 33 });
  });

  y += metaHeight;

  // Billed to & Shipped to
  const partyHeight = 26;
  doc.setFillColor(255, 255, 255);
  doc.rect(margin, y, contentWidth, partyHeight, 'FD');
  doc.line(margin + contentWidth / 2, y, margin + contentWidth / 2, y + partyHeight);

  const drawParty = (label, party, startX) => {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(...BLUE_DARK);
    doc.text(label, startX + 2.5, y + 4.5);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.8);
    doc.setTextColor(...SLATE_900);
    doc.text(
      party.name?.trim() || 'Walk-in / Cash Customer',
      startX + 2.5,
      y + 9.2,
      { maxWidth: contentWidth / 2 - 5 }
    );

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.6);
    doc.setTextColor(...SLATE_700);
    if (party.address?.trim()) {
      doc.text(party.address.trim(), startX + 2.5, y + 13.4, {
        maxWidth: contentWidth / 2 - 5,
      });
    }
    doc.text(
      `GSTIN / UIN : ${party.gstin?.trim().toUpperCase() || '-'}`,
      startX + 2.5,
      y + 20.5
    );
    doc.text(
      `Mobile No.  : ${party.contactNo?.trim() || ''}`,
      startX + 2.5,
      y + 24.2
    );
  };

  drawParty('Billed to :', customer, margin);
  drawParty('Shipped to :', shipped, margin + contentWidth / 2);

  y += partyHeight;

  // Items Table
  const tableBody = rowsToRender.map((item, idx) => [
    String(idx + 1),
    item.name?.trim() || '-',
    item.hsn || '',
    item.size || '',
    item.batch || '',
    item.exp || '',
    formatINRPlain(Number(item.quantity) || 0),
    item.unit || '',
    formatINRPlain(Number(item.price) || 0),
    formatINRPlain(calculateLineTotal(item)),
  ]);

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    head: [
      [
        'SN',
        'Description of Goods',
        'HSN/SAC',
        'Pack / Size',
        'Batch',
        'Exp.',
        'Qty.',
        'Unit',
        'Rate',
        'Amount(Rs.)',
      ],
    ],
    body: tableBody,
    theme: 'grid',
    headStyles: {
      fillColor: BLUE_DARK,
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 7.6,
      cellPadding: 2,
      lineColor: SLATE_200,
    },
    bodyStyles: {
      textColor: SLATE_900,
      fontSize: 7.7,
      cellPadding: 2,
      lineColor: SLATE_200,
    },
    alternateRowStyles: {
      fillColor: SLATE_100,
    },
    columnStyles: {
      0: { halign: 'center', cellWidth: 8 },
      1: { halign: 'left', cellWidth: 'auto' },
      2: { halign: 'center', cellWidth: 16 },
      3: { halign: 'left', cellWidth: 22 },
      4: { halign: 'center', cellWidth: 13 },
      5: { halign: 'center', cellWidth: 14 },
      6: { halign: 'right', cellWidth: 14 },
      7: { halign: 'center', cellWidth: 12 },
      8: { halign: 'right', cellWidth: 17 },
      9: { halign: 'right', cellWidth: 23, fontStyle: 'bold' },
    },
  });

  let afterTableY = (doc.lastAutoTable?.finalY || y + 20) + 3;
  if (afterTableY > pageHeight - 82) {
    doc.addPage();
    afterTableY = 16;
  }

  // Right-aligned totals breakdown
  const summaryLines = [
    ['Subtotal', formatINRPlain(totals.subtotal)],
  ];
  if (totals.discountAmount > 0) {
    summaryLines.push([
      `Less : Discount @ ${totals.discountPercent.toFixed(2)} %`,
      formatINRPlain(totals.discountAmount),
    ]);
  }
  if (totals.gstEnabled && totals.gstMode === 'igst') {
    summaryLines.push([
      `Add : IGST @ ${totals.gstRate}%`,
      formatINRPlain(totals.igstAmount),
    ]);
  } else if (totals.gstEnabled && totals.gstMode === 'cgst_sgst') {
    summaryLines.push([
      `Add : CGST @ ${round2(totals.gstRate / 2)}%`,
      formatINRPlain(totals.cgstAmount),
    ]);
    summaryLines.push([
      `Add : SGST @ ${round2(totals.gstRate / 2)}%`,
      formatINRPlain(totals.sgstAmount),
    ]);
  }
  if (totals.roundOffDiff !== 0) {
    summaryLines.push([
      totals.roundOffDiff >= 0
        ? 'Add : Rounded Off (+)'
        : 'Less : Rounded Off (-)',
      formatINRPlain(Math.abs(totals.roundOffDiff)),
    ]);
  }

  doc.setFontSize(8.2);
  let sumY = afterTableY + 3;
  const labelX = pageWidth - margin - 78;
  const valX = pageWidth - margin - 2.5;
  for (const [label, val] of summaryLines) {
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...SLATE_700);
    doc.text(label, labelX, sumY);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...SLATE_900);
    doc.text(val, valX, sumY, { align: 'right' });
    sumY += 4.8;
  }

  // Grand Total Blue Bar
  doc.setFillColor(...BLUE_DARK);
  doc.rect(margin, sumY - 1, contentWidth, 8.5, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(255, 255, 255);
  doc.text('Grand Total', margin + contentWidth * 0.52, sumY + 4.8);
  doc.text(
    `${formatINRPlain(totals.totalQuantity)} ${primaryUnit}`,
    margin + contentWidth * 0.72,
    sumY + 4.8
  );
  doc.text(formatPdfCurrency(totals.grandTotal), valX, sumY + 4.8, {
    align: 'right',
  });

  sumY += 11;

  // Tax Summary Row + Words
  doc.setFillColor(...BLUE_SOFT);
  doc.setDrawColor(...SLATE_200);
  doc.rect(margin, sumY, contentWidth, 16, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(...BLUE_DARK);
  const taxColLabel =
    totals.gstMode === 'igst' ? 'IGST Amt.' : 'CGST + SGST';
  doc.text(
    `Tax Rate: ${
      totals.gstEnabled && totals.gstRate > 0 ? `${totals.gstRate}%` : 'Nil Rated'
    }   |   Taxable Amt: ${formatPdfCurrency(
      totals.taxableAmount
    )}   |   ${taxColLabel}: ${formatPdfCurrency(
      totals.gstAmount
    )}   |   Total Tax: ${formatPdfCurrency(totals.gstAmount)}`,
    margin + 3,
    sumY + 5.2
  );

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(...SLATE_900);
  doc.text(numberToWordsINR(totals.grandTotal), margin + 3, sumY + 11.8, {
    maxWidth: contentWidth - 6,
  });

  sumY += 18;

  // Bank Details
  if (company.bankDetails?.trim()) {
    doc.setFillColor(...SLATE_100);
    doc.setDrawColor(...SLATE_200);
    doc.rect(margin, sumY, contentWidth, 13, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(...BLUE_DARK);
    doc.text('Bank Details :', margin + 3, sumY + 4.5);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...SLATE_900);
    doc.text(company.bankDetails.trim(), margin + 24, sumY + 4.5, {
      maxWidth: contentWidth - 27,
    });
    sumY += 15;
  }

  // Terms & Signatures Box
  const footerBoxH = 28;
  doc.setDrawColor(...SLATE_200);
  doc.rect(margin, sumY, contentWidth, footerBoxH);
  const col1End = margin + contentWidth * 0.44;
  const col2End = margin + contentWidth * 0.72;
  doc.line(col1End, sumY, col1End, sumY + footerBoxH);
  doc.line(col2End, sumY, col2End, sumY + footerBoxH);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.8);
  doc.setTextColor(...BLUE_DARK);
  doc.text('Terms & Conditions', margin + 2.5, sumY + 4.5);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(...SLATE_700);
  const termsContent = `E.& O.E.\n${
    invoice.terms?.trim() || company.terms?.trim() || ''
  }`;
  doc.text(termsContent, margin + 2.5, sumY + 8.5, {
    maxWidth: contentWidth * 0.44 - 5,
  });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.6);
  doc.setTextColor(...SLATE_700);
  doc.text("Receiver's Signature :", col1End + 2.5, sumY + 4.5);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(...SLATE_900);
  doc.text(
    `For ${company.companyName?.trim() || 'MOHAN AGENCIES'}`,
    pageWidth - margin - 2.5,
    sumY + 5,
    { align: 'right', maxWidth: contentWidth * 0.27 }
  );
  doc.text(
    'Authorised Signatory',
    pageWidth - margin - 2.5,
    sumY + footerBoxH - 3.5,
    { align: 'right' }
  );

  const fileName = `${sanitizeFileName(
    `Invoice_${invoice.invoiceNumber || 'bill'}`
  )}.pdf`;
  doc.save(fileName);
  return fileName;
}

/**
 * Generates and downloads a structured Excel (.xlsx) workbook for the invoice.
 */
export function exportInvoiceToExcel(invoice) {
  const totals = calculateInvoiceTotals(invoice);
  const company = invoice.company || {};
  const customer = invoice.customer || {};
  const shipped = invoice.shippedSameAsBilling
    ? customer
    : invoice.shippedTo || customer;
  const items = invoice.items || [];

  const rows = [
    [
      `GSTIN: ${company.gstin?.trim().toUpperCase() || '-'}`,
      '',
      '',
      invoice.docTitle || 'BILL OF SUPPLY',
      '',
      '',
      '',
      '',
      '',
      invoice.copyLabel || '',
    ],
    [company.companyName?.trim() || 'MOHAN AGENCIES'],
    [company.address?.trim() || ''],
    [
      `Tel: ${company.contactNo?.trim() || '-'}`,
      `Email: ${company.email?.trim() || '-'}`,
    ],
    [],
    [
      'Invoice No:',
      invoice.invoiceNumber || '-',
      '',
      'Station:',
      invoice.station || '-',
      '',
      'Place of Supply:',
      invoice.placeOfSupply || '-',
    ],
    [
      'Dated:',
      formatDisplayDate(invoice.issueDate),
      '',
      'Payment Mode:',
      invoice.paymentMode || 'CREDIT',
      '',
      'Transport:',
      invoice.transport || '-',
    ],
    [
      'Weight:',
      invoice.weight || '-',
      '',
      'No. of Pkgs:',
      invoice.noOfPkgs || '-',
      '',
      'Pvt Mark:',
      invoice.pvtMark || '-',
    ],
    [],
    ['Billed To:', customer.name || 'Walk-in / Cash Customer', '', '', '', 'Shipped To:', shipped.name || 'Walk-in / Cash Customer'],
    ['Address:', customer.address || '-', '', '', '', 'Address:', shipped.address || '-'],
    ['GSTIN:', customer.gstin || '-', '', '', '', 'GSTIN:', shipped.gstin || '-'],
    ['Mobile:', customer.contactNo || '-', '', '', '', 'Mobile:', shipped.contactNo || '-'],
    [],
    [
      'SN',
      'Description of Goods',
      'HSN/SAC',
      'Pack / Size',
      'Batch',
      'Exp.',
      'Qty.',
      'Unit',
      'Rate (INR)',
      'Amount (INR)',
    ],
  ];

  items.forEach((item, index) => {
    rows.push([
      index + 1,
      item.name?.trim() || '-',
      item.hsn || '',
      item.size || '-',
      item.batch || '',
      item.exp || '',
      Number(item.quantity) || 0,
      item.unit || '',
      round2(Number(item.price) || 0),
      calculateLineTotal(item),
    ]);
  });

  rows.push([]);
  rows.push(['', '', '', '', '', '', '', '', 'Subtotal (INR)', totals.subtotal]);
  if (totals.discountAmount > 0) {
    rows.push([
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      `Less: Discount (${totals.discountPercent.toFixed(2)}%)`,
      -totals.discountAmount,
    ]);
  }
  if (totals.gstEnabled) {
    if (totals.gstMode === 'igst') {
      rows.push([
        '',
        '',
        '',
        '',
        '',
        '',
        '',
        '',
        `IGST (${totals.gstRate}%)`,
        totals.igstAmount,
      ]);
    } else {
      rows.push([
        '',
        '',
        '',
        '',
        '',
        '',
        '',
        '',
        `CGST (${round2(totals.gstRate / 2)}%)`,
        totals.cgstAmount,
      ]);
      rows.push([
        '',
        '',
        '',
        '',
        '',
        '',
        '',
        '',
        `SGST (${round2(totals.gstRate / 2)}%)`,
        totals.sgstAmount,
      ]);
    }
  }
  if (totals.roundOffDiff !== 0) {
    rows.push([
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      'Round Off (INR)',
      totals.roundOffDiff,
    ]);
  }
  rows.push([
    '',
    '',
    '',
    '',
    '',
    '',
    totals.totalQuantity,
    items[0]?.unit || '',
    'GRAND TOTAL (INR)',
    totals.grandTotal,
  ]);
  rows.push([]);
  rows.push(['Amount in Words:', numberToWordsINR(totals.grandTotal)]);
  if (company.bankDetails?.trim()) {
    rows.push(['Bank Details:', company.bankDetails.trim()]);
  }
  if (invoice.terms?.trim()) {
    rows.push(['Terms & Conditions:', invoice.terms.trim()]);
  }

  const worksheet = XLSX.utils.aoa_to_sheet(rows);
  worksheet['!cols'] = [
    { wch: 8 },
    { wch: 30 },
    { wch: 12 },
    { wch: 18 },
    { wch: 10 },
    { wch: 11 },
    { wch: 10 },
    { wch: 10 },
    { wch: 18 },
    { wch: 18 },
  ];

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Invoice');

  const fileName = `${sanitizeFileName(
    `Invoice_${invoice.invoiceNumber || 'bill'}`
  )}.xlsx`;
  XLSX.writeFile(workbook, fileName);
  return fileName;
}

/**
 * Exports the full +10% updated JOD BAAKI Price List to Excel (.xlsx).
 */
export function exportCatalogToExcel(products) {
  const rows = [
    ['JOD BAAKI — PRODUCT PRICE LIST'],
    ['Shop 156, Satjot nagar, block A, Ludhiana | Ph: +91-93575-75762 | GSTIN: 03ADXPV9977B1ZP'],
    [],
    [
      'Sr No',
      'Category',
      'Product Name',
      'Packing / Size',
      'Unit',
      'Carton',
      'Price (INR)',
      'MRP (INR)',
    ],
  ];

  products.forEach((p, idx) => {
    rows.push([
      p.srNo || idx + 1,
      p.category,
      p.name,
      p.size,
      p.unit,
      p.carton || '',
      round2(p.price),
      p.mrp !== null && p.mrp !== undefined ? round2(p.mrp) : '',
    ]);
  });

  const ws = XLSX.utils.aoa_to_sheet(rows);
  ws['!cols'] = [
    { wch: 8 },
    { wch: 18 },
    { wch: 32 },
    { wch: 20 },
    { wch: 10 },
    { wch: 10 },
    { wch: 16 },
    { wch: 14 },
  ];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Price_List');
  const fileName = 'JOD_BAAKI_Price_List.xlsx';
  XLSX.writeFile(wb, fileName);
  return fileName;
}

/**
 * Exports the full +10% updated JOD BAAKI Price List to PDF (.pdf).
 */
export function exportCatalogToPDF(products) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 12;

  doc.setFillColor(...BLUE_DARK);
  doc.rect(0, 0, pageWidth, 24, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text('JOD BAAKI — PRODUCT PRICE LIST', margin, 11);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(219, 234, 254);
  doc.text(
    'Shop 156, Satjot nagar, block A, Ludhiana-14 | Ph: +91-93575-75762 | GSTIN: 03ADXPV9977B1ZP',
    margin,
    18
  );

  autoTable(doc, {
    startY: 28,
    margin: { left: margin, right: margin },
    head: [
      [
        'Sr.',
        'Category',
        'Product Name',
        'Size / Pack',
        'Price',
        'MRP',
      ],
    ],
    body: products.map((p, idx) => [
      String(p.srNo || idx + 1),
      p.category,
      p.name,
      p.size,
      formatINRPlain(p.price),
      p.mrp ? formatINRPlain(p.mrp) : '-',
    ]),
    theme: 'grid',
    headStyles: {
      fillColor: BLUE_DARK,
      textColor: [255, 255, 255],
      fontSize: 8,
      fontStyle: 'bold',
    },
    bodyStyles: {
      fontSize: 7.6,
      textColor: SLATE_900,
    },
    alternateRowStyles: {
      fillColor: SLATE_100,
    },
    columnStyles: {
      0: { halign: 'center', cellWidth: 12 },
      1: { cellWidth: 30 },
      2: { cellWidth: 'auto' },
      3: { cellWidth: 30 },
      4: { halign: 'right', cellWidth: 24, fontStyle: 'bold' },
      5: { halign: 'right', cellWidth: 20 },
    },
  });

  const fileName = 'JOD_BAAKI_Price_List.pdf';
  doc.save(fileName);
  return fileName;
}
