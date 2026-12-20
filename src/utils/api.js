const BASE = import.meta.env.VITE_API_URL || 'http://localhost:8000';

async function req(path, options = {}) {
  const res = await fetch(`${BASE}/api${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  if (!res.ok) throw new Error(`API ${res.status}`);
  return res.json();
}

export const api = {
  listInvoices: () => req('/invoices'),
  saveInvoice: (invoice, notify = false) =>
    req(`/invoices/${invoice.id}?notify=${notify}`, {
      method: 'PUT',
      body: JSON.stringify(invoice),
    }),
  deleteInvoice: (id) => req(`/invoices/${id}`, { method: 'DELETE' }),
  getCatalog: () => req('/catalog'),
  saveCatalog: (products) =>
    req('/catalog', { method: 'PUT', body: JSON.stringify({ products }) }),
  getCompany: () => req('/company'),
  saveCompany: (company) =>
    req('/company', { method: 'PUT', body: JSON.stringify(company) }),
};