import { DEFAULT_COMPANY } from '../data/catalog.js';

/**
 * Pure calculation and formatting helpers for Jod Baaki GST & Supply billing.
 */

export function formatINR(value) {
  const num = Number(value) || 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(num);
}

export function formatINRPlain(value) {
  const num = Number(value) || 0;
  return new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(num);
}

/**
 * jsPDF built-in fonts (Helvetica) do not include the ₹ glyph,
 * so PDF output uses "Rs." with en-IN digit grouping.
 */
export function formatPdfCurrency(value) {
  return `Rs. ${formatINRPlain(value)}`;
}

export function round2(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

export function calculateLineTotal(item) {
  const qty = Math.max(0, Number(item?.quantity) || 0);
  const price = Math.max(0, Number(item?.price) || 0);
  return round2(qty * price);
}

export function calculateInvoiceTotals(invoice) {
  const items = Array.isArray(invoice?.items) ? invoice.items : [];
  const rawSubtotal = round2(
    items.reduce((sum, item) => sum + calculateLineTotal(item), 0)
  );

  // Catalog total (before any per-item custom rate reduction)
  const catalogSubtotal = round2(
    items.reduce((sum, item) => {
      const qty = Math.max(0, Number(item?.quantity) || 0);
      const baseRef =
        item?.catalogPrice !== undefined && item?.catalogPrice !== null
          ? Math.max(0, Number(item.catalogPrice) || 0)
          : Math.max(0, Number(item?.price) || 0);
      return sum + round2(qty * baseRef);
    }, 0)
  );

  const gstEnabled = Boolean(invoice?.gstEnabled);
  const gstRate = Math.max(0, Number(invoice?.gstRate) || 0);
  const gstInclusive = Boolean(invoice?.gstInclusive);
  const gstMode = invoice?.gstMode === 'igst' ? 'igst' : 'cgst_sgst';
  const discountMode = invoice?.discountMode || 'percent';

  let discountPercent = 0;
  let discountAmount = 0;

  if (discountMode === 'flat') {
    discountAmount = round2(
      Math.min(rawSubtotal, Math.max(0, Number(invoice?.discountFlat) || 0))
    );
    discountPercent =
      rawSubtotal > 0 ? round2((discountAmount / rawSubtotal) * 100) : 0;
  } else if (discountMode === 'target') {
    const rawTarget = Number(invoice?.targetGrandTotal);
    const targetVal = Number.isFinite(rawTarget) && rawTarget >= 0 ? rawTarget : rawSubtotal;
    const neededAfterDiscount =
      gstEnabled && !gstInclusive && gstRate > 0
        ? targetVal / (1 + gstRate / 100)
        : targetVal;
    discountAmount = round2(
      Math.min(rawSubtotal, Math.max(0, rawSubtotal - neededAfterDiscount))
    );
    discountPercent =
      rawSubtotal > 0 ? round2((discountAmount / rawSubtotal) * 100) : 0;
  } else {
    discountPercent = Math.min(
      100,
      Math.max(0, Number(invoice?.discountPercent) || 0)
    );
    discountAmount = round2(rawSubtotal * (discountPercent / 100));
  }

  const afterDiscount = round2(Math.max(0, rawSubtotal - discountAmount));

  let taxableAmount = afterDiscount;
  let gstAmount = 0;
  let preRoundTotal = afterDiscount;

  if (gstEnabled && gstRate > 0) {
    if (gstInclusive) {
      taxableAmount = round2(afterDiscount / (1 + gstRate / 100));
      gstAmount = round2(afterDiscount - taxableAmount);
      preRoundTotal = afterDiscount;
    } else {
      taxableAmount = afterDiscount;
      gstAmount = round2(taxableAmount * (gstRate / 100));
      preRoundTotal = round2(taxableAmount + gstAmount);
    }
  }

  const cgstAmount = gstMode === 'cgst_sgst' ? round2(gstAmount / 2) : 0;
  const sgstAmount =
    gstMode === 'cgst_sgst' ? round2(gstAmount - cgstAmount) : 0;
  const igstAmount = gstMode === 'igst' ? gstAmount : 0;

  const roundOffEnabled = Boolean(invoice?.roundOffEnabled);
  const grandTotal = roundOffEnabled
    ? Math.round(preRoundTotal)
    : preRoundTotal;
  const roundOffDiff = round2(grandTotal - preRoundTotal);

  const totalQuantity = items.reduce(
    (sum, item) => sum + Math.max(0, Number(item?.quantity) || 0),
    0
  );

  const itemRateSavings = round2(Math.max(0, catalogSubtotal - rawSubtotal));
  const totalSavingsFromCatalog = round2(
    Math.max(0, catalogSubtotal - afterDiscount)
  );

  return {
    subtotal: rawSubtotal,
    catalogSubtotal,
    itemRateSavings,
    totalSavingsFromCatalog,
    discountMode,
    discountPercent,
    discountAmount,
    taxableAmount,
    gstEnabled,
    gstRate,
    gstInclusive,
    gstMode,
    gstAmount,
    cgstAmount,
    sgstAmount,
    igstAmount,
    roundOffDiff,
    grandTotal,
    totalQuantity,
  };
}

const ONES = [
  '',
  'One',
  'Two',
  'Three',
  'Four',
  'Five',
  'Six',
  'Seven',
  'Eight',
  'Nine',
  'Ten',
  'Eleven',
  'Twelve',
  'Thirteen',
  'Fourteen',
  'Fifteen',
  'Sixteen',
  'Seventeen',
  'Eighteen',
  'Nineteen',
];

const TENS = [
  '',
  '',
  'Twenty',
  'Thirty',
  'Forty',
  'Fifty',
  'Sixty',
  'Seventy',
  'Eighty',
  'Ninety',
];

function twoDigitWords(n) {
  if (n < 20) return ONES[n];
  const ten = Math.floor(n / 10);
  const one = n % 10;
  return `${TENS[ten]}${one ? ` ${ONES[one]}` : ''}`;
}

function threeDigitWords(n) {
  if (n === 0) return '';
  const hundred = Math.floor(n / 100);
  const rest = n % 100;
  const parts = [];
  if (hundred > 0) parts.push(`${ONES[hundred]} Hundred`);
  if (rest > 0) parts.push(twoDigitWords(rest));
  return parts.join(' ');
}

/**
 * Converts a non-negative rupee amount to Indian numbering words (Crore, Lakh, Thousand).
 */
export function numberToWordsINR(amount) {
  const num = Math.max(0, round2(amount));
  const rupees = Math.floor(num);
  const paise = Math.round((num - rupees) * 100);

  if (rupees === 0 && paise === 0) {
    return 'Rupees Zero Only';
  }

  let rem = rupees;
  const parts = [];

  const crore = Math.floor(rem / 10000000);
  rem %= 10000000;
  const lakh = Math.floor(rem / 100000);
  rem %= 100000;
  const thousand = Math.floor(rem / 1000);
  rem %= 1000;
  const rest = rem;

  if (crore > 0) parts.push(`${threeDigitWords(crore)} Crore`);
  if (lakh > 0) parts.push(`${twoDigitWords(lakh)} Lakh`);
  if (thousand > 0) parts.push(`${twoDigitWords(thousand)} Thousand`);
  if (rest > 0) parts.push(threeDigitWords(rest));

  const rupeeStr = parts.length > 0 ? `Rupees ${parts.join(' ')}` : '';
  const paiseStr = paise > 0 ? `${twoDigitWords(paise)} Paise` : '';

  if (rupeeStr && paiseStr) {
    return `${rupeeStr} and ${paiseStr} Only`;
  }
  return `${rupeeStr || paiseStr} Only`;
}

export function getTodayISO() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function createItemRow(overrides = {}) {
  const priceVal = Number(overrides.price) || 0;
  return {
    id:
      typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : `item-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    productId: overrides.productId || '',
    name: '',
    hsn: '23099090',
    size: '',
    batch: '',
    exp: '',
    quantity: 1,
    unit: 'Pack',
    catalogPrice: overrides.catalogPrice ?? priceVal,
    price: priceVal,
    ...overrides,
  };
}

export function createDefaultCompany() {
  return {
    ...DEFAULT_COMPANY,
  };
}

export function createNewInvoice(companyProfile, invoiceNumber) {
  return {
    id:
      typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : `inv-${Date.now()}`,
    docTitle: 'BILL OF SUPPLY',
    copyLabel: 'Original Copy',
    invoiceNumber: invoiceNumber || '243',
    issueDate: getTodayISO(),
    placeOfSupply: 'Punjab (03)',
    reverseCharge: 'N',
    grRrNo: '',
    transport: '',
    vehicleNo: '',
    station: '',
    paymentMode: 'CREDIT',
    weight: '',
    pvtMark: '',
    noOfPkgs: '',
    poNo: '',
    poDate: '',
    company: {
      ...createDefaultCompany(),
      ...(companyProfile || {}),
    },
    customerId: '',
    customer: {
      name: '',
      contactNo: '',
      gstin: '',
      address: '',
      relationship: 'Regular',
    },
    shippedSameAsBilling: true,
    shippedTo: {
      name: '',
      contactNo: '',
      gstin: '',
      address: '',
    },
    items: [createItemRow()],
    gstEnabled: false,
    gstRate: 0,
    gstMode: 'igst',
    gstInclusive: false,
    discountMode: 'percent',
    discountPercent: 0,
    discountFlat: 0,
    targetGrandTotal: 0,
    roundOffEnabled: true,
    showDispatchFields: true,
    notes: '',
    terms:
      companyProfile?.terms || DEFAULT_COMPANY.terms,
    updatedAt: new Date().toISOString(),
  };
}

export function createSampleInvoice() {
  return {
    id: `sample-${Date.now()}`,
    docTitle: 'BILL OF SUPPLY',
    copyLabel: 'Duplicate Copy',
    invoiceNumber: '242',
    issueDate: getTodayISO(),
    placeOfSupply: 'Jammu and Kashmir (01)',
    reverseCharge: 'N',
    grRrNo: '',
    transport: 'Surjit Goods',
    vehicleNo: '',
    station: 'Jammu',
    paymentMode: 'CREDIT',
    weight: '50 Kg',
    pvtMark: 'JMU/5',
    noOfPkgs: '5 Case',
    poNo: '',
    poDate: '',
    company: { ...DEFAULT_COMPANY },
    customerId: '',
    customer: {
      name: '',
      contactNo: '',
      gstin: '',
      address: '',
      relationship: 'Regular',
    },
    shippedSameAsBilling: true,
    shippedTo: {
      name: '',
      contactNo: '',
      gstin: '',
      address: '',
    },
    items: [
      createItemRow({
        productId: 'c-07',
        name: 'MASTICARE POWDER',
        hsn: '23099090',
        size: '60 GRAM',
        batch: '1852',
        exp: 'Jul-2028',
        quantity: 126,
        unit: 'Packte',
        catalogPrice: 40.7, // +10% of 37.00
        price: 40.7,
      }),
      createItemRow({
        productId: 'p-01',
        name: 'CMI plus',
        hsn: '23099090',
        size: '1 Litre',
        batch: '2409',
        exp: 'Dec-2027',
        quantity: 12,
        unit: 'Ltr',
        catalogPrice: 495, // +10% of 450.00
        price: 495,
      }),
      createItemRow({
        productId: 'p-16',
        name: 'CMI Plus Liquid',
        hsn: '23099090',
        size: '5 Litre',
        batch: '2411',
        exp: 'Dec-2027',
        quantity: 4,
        unit: 'Jar',
        catalogPrice: 2420, // +10% of 2200.00
        price: 2420,
      }),
      createItemRow({
        productId: 'f-14',
        name: 'Vespro Feed',
        hsn: '23099090',
        size: '10 kg',
        batch: '1920',
        exp: 'Sep-2027',
        quantity: 3,
        unit: 'Bag',
        catalogPrice: 2970, // +10% of 2700.00
        price: 2970,
      }),
      createItemRow({
        productId: 'c-30',
        name: 'UTEROKLEEN LIQUID',
        hsn: '23099090',
        size: '1 LTR',
        batch: '3104',
        exp: 'May-2028',
        quantity: 12,
        unit: 'Ltr',
        catalogPrice: 159.5, // +10% of 145.00
        price: 159.5,
      }),
    ],
    gstEnabled: false,
    gstRate: 0,
    gstMode: 'igst',
    gstInclusive: false,
    discountMode: 'percent',
    discountPercent: 5,
    discountFlat: 0,
    targetGrandTotal: 0,
    roundOffEnabled: true,
    showDispatchFields: true,
    notes: '',
    terms: DEFAULT_COMPANY.terms,
    updatedAt: new Date().toISOString(),
  };
}
