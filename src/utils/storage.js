import {
  DEFAULT_CATALOG_PRODUCTS,
  DEFAULT_CUSTOMERS,
} from '../data/catalog.js';
import { createDefaultCompany } from './invoiceMath.js';

const COMPANY_STORAGE_KEY = 'jodbaaki_company_profile_v6';
const INVOICES_STORAGE_KEY = 'jodbaaki_saved_invoices_v6';
const DRAFT_STORAGE_KEY = 'jodbaaki_current_draft_v6';
const CATALOG_STORAGE_KEY = 'jodbaaki_catalog_products_v6';
const CUSTOMERS_STORAGE_KEY = 'jodbaaki_customers_v5';

export function loadCompanyProfile() {
  try {
    const raw = localStorage.getItem(COMPANY_STORAGE_KEY);
    if (!raw) return createDefaultCompany();
    return { ...createDefaultCompany(), ...JSON.parse(raw) };
  } catch {
    return createDefaultCompany();
  }
}

export function saveCompanyProfile(company) {
  try {
    localStorage.setItem(COMPANY_STORAGE_KEY, JSON.stringify(company));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadSavedInvoices() {
  try {
    const raw = localStorage.getItem(INVOICES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function persistSavedInvoices(invoices) {
  try {
    localStorage.setItem(INVOICES_STORAGE_KEY, JSON.stringify(invoices));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadDraftInvoice() {
  try {
    const raw = localStorage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function saveDraftInvoice(invoice) {
  try {
    localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(invoice));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadCatalogProducts() {
  try {
    const raw = localStorage.getItem(CATALOG_STORAGE_KEY);
    if (!raw) return DEFAULT_CATALOG_PRODUCTS;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0
      ? parsed
      : DEFAULT_CATALOG_PRODUCTS;
  } catch {
    return DEFAULT_CATALOG_PRODUCTS;
  }
}

export function saveCatalogProducts(products) {
  try {
    localStorage.setItem(CATALOG_STORAGE_KEY, JSON.stringify(products));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadCustomers() {
  try {
    const raw = localStorage.getItem(CUSTOMERS_STORAGE_KEY);
    if (!raw) return DEFAULT_CUSTOMERS;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0
      ? parsed
      : DEFAULT_CUSTOMERS;
  } catch {
    return DEFAULT_CUSTOMERS;
  }
}

export function saveCustomers(customers) {
  try {
    localStorage.setItem(CUSTOMERS_STORAGE_KEY, JSON.stringify(customers));
  } catch {
    // Ignore storage quota errors
  }
}

export function getNextInvoiceNumber(savedInvoices) {
  let maxSeq = 242;

  for (const inv of savedInvoices || []) {
    const numStr = String(inv?.invoiceNumber || '');
    const match = numStr.match(/(\d+)\s*$/);
    if (match) {
      const parsed = parseInt(match[1], 10);
      if (!Number.isNaN(parsed) && parsed > maxSeq) {
        maxSeq = parsed;
      }
    }
  }

  return String(maxSeq + 1);
}
