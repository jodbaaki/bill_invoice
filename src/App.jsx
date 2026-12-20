import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Eye,
  FileSpreadsheet,
  FileText,
  Hash,
  History,
  ListChecks,
  PenLine,
  Percent,
  Plus,
  Printer,
  Receipt,
  RotateCcw,
  Save,
  Search,
  Trash2,
  Truck,
  User,
} from 'lucide-react';
import InvoicePreview from './components/InvoicePreview.jsx';
import SavedBillsDrawer from './components/SavedBillsDrawer.jsx';
import ProductCatalogView from './components/ProductCatalogView.jsx';
import { DEFAULT_CATALOG_PRODUCTS } from './data/catalog.js';
import {
  calculateInvoiceTotals,
  calculateLineTotal,
  createItemRow,
  createNewInvoice,
  createSampleInvoice,
  formatINR,
  round2,
} from './utils/invoiceMath.js';
import {
  getNextInvoiceNumber,
  loadCatalogProducts,
  loadCompanyProfile,
  loadDraftInvoice,
  loadSavedInvoices,
  persistSavedInvoices,
  saveCatalogProducts,
  saveCompanyProfile,
  saveDraftInvoice,
} from './utils/storage.js';
import {
  exportCatalogToExcel,
  exportCatalogToPDF,
  exportInvoiceToExcel,
  exportInvoiceToPDF,
} from './utils/exportInvoice.js';
import { api } from './utils/api.js';

const GST_PRESETS = [0, 5, 12, 18, 28];

export default function App() {
  const [savedInvoices, setSavedInvoices] = useState(() => loadSavedInvoices());
  const [catalogProducts, setCatalogProducts] = useState(() =>
    loadCatalogProducts()
  );

  const [invoice, setInvoice] = useState(() => {
    const draft = loadDraftInvoice();
    if (draft && Array.isArray(draft.items) && draft.company) return draft;
    return createSampleInvoice();
  });

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [activeView, setActiveView] = useState('editor'); // 'editor' | 'preview' | 'catalog'
  const [showDispatch, setShowDispatch] = useState(false);
  const [productSearch, setProductSearch] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [toast, setToast] = useState(null);

  const toastTimerRef = useRef(null);
  const lastProductInputRef = useRef(null);
  const catalogSyncTimerRef = useRef(null);

  const totals = useMemo(() => calculateInvoiceTotals(invoice), [invoice]);

  const showToast = (message) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast(message);
    toastTimerRef.current = setTimeout(() => setToast(null), 3200);
  };

  useEffect(() => {
    saveDraftInvoice(invoice);
  }, [invoice]);

  // Load everything from MongoDB once on startup
  useEffect(() => {
    (async () => {
      try {
        const [bills, catalog, company] = await Promise.all([
          api.listInvoices(),
          api.getCatalog(),
          api.getCompany(),
        ]);

        setSavedInvoices(bills);
        persistSavedInvoices(bills); // local cache

        if (catalog.length) {
          setCatalogProducts(catalog);
          saveCatalogProducts(catalog);
        } else {
          // first run: seed DB with the catalog currently in use
          api.saveCatalog(catalogProducts).catch(() => {});
        }

        if (company && Object.keys(company).length) {
          setInvoice((prev) => ({
            ...prev,
            company: { ...prev.company, ...company },
          }));
        }
      } catch (e) {
        showToast('Server offline – using local data');
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const quickCatalogMatches = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    if (!q) return catalogProducts.slice(0, 30);
    return catalogProducts
      .filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.size.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q)
      )
      .slice(0, 30);
  }, [catalogProducts, productSearch]);

  const updateCompany = (field, value) => {
    setInvoice((prev) => {
      const nextCompany = { ...prev.company, [field]: value };
      saveCompanyProfile(nextCompany);
      return { ...prev, company: nextCompany };
    });
  };

  const updateCustomer = (field, value) => {
    setInvoice((prev) => ({
      ...prev,
      customer: { ...prev.customer, [field]: value },
    }));
  };

  const updateShippedTo = (field, value) => {
    setInvoice((prev) => ({
      ...prev,
      shippedTo: { ...prev.shippedTo, [field]: value },
    }));
  };

  const updateField = (field, value) => {
    setInvoice((prev) => ({ ...prev, [field]: value }));
  };

  const addCatalogProductToBill = (prod) => {
    const newRow = createItemRow({
      productId: prod.id,
      name: prod.name,
      hsn: prod.hsn || '23099090',
      size: prod.size,
      unit: prod.unit || 'Pack',
      quantity: 1,
      catalogPrice: prod.price,
      price: prod.price,
    });

    setInvoice((prev) => {
      // Replace the initial blank row if untouched
      const isSingleBlankRow =
        prev.items.length === 1 &&
        !prev.items[0].name?.trim() &&
        Number(prev.items[0].price) === 0;
      return {
        ...prev,
        items: isSingleBlankRow ? [newRow] : [...prev.items, newRow],
      };
    });
    setProductSearch('');
    setSearchFocused(false);
    showToast(`Added ${prod.name} (${prod.size}) @ ${formatINR(prod.price)}`);
  };

  const addMultipleCatalogProductsToBill = (prods) => {
    if (!prods || prods.length === 0) return;
    const newRows = prods.map((prod) =>
      createItemRow({
        productId: prod.id,
        name: prod.name,
        hsn: prod.hsn || '23099090',
        size: prod.size,
        unit: prod.unit || 'Pack',
        quantity: 1,
        catalogPrice: prod.price,
        price: prod.price,
      })
    );
    setInvoice((prev) => {
      const isSingleBlankRow =
        prev.items.length === 1 &&
        !prev.items[0].name?.trim() &&
        Number(prev.items[0].price) === 0;
      return {
        ...prev,
        items: isSingleBlankRow ? newRows : [...prev.items, ...newRows],
      };
    });
    showToast(`Added ${newRows.length} products to bill`);
  };

  const updateItem = (id, field, value) => {
    setInvoice((prev) => ({
      ...prev,
      items: prev.items.map((item) =>
        item.id === id ? { ...item, [field]: value } : item
      ),
    }));
  };

  const handleUpdateItemRateInPreview = (id, newRate) => {
    setInvoice((prev) => ({
      ...prev,
      items: prev.items.map((item) =>
        item.id === id ? { ...item, price: newRate } : item
      ),
    }));
  };

  const handleResetAllRatesToCatalog = () => {
    setInvoice((prev) => ({
      ...prev,
      items: prev.items.map((item) => ({
        ...item,
        price:
          item.catalogPrice !== undefined && item.catalogPrice !== null
            ? item.catalogPrice
            : item.price,
      })),
    }));
    showToast('Restored all items to Catalog rates');
  };

  const handleApplyCustomDeal = (patch) => {
    setInvoice((prev) => ({ ...prev, ...patch }));
  };

  const addItemRow = (focusNew = false) => {
    const newRow = createItemRow();
    setInvoice((prev) => ({
      ...prev,
      items: [...prev.items, newRow],
    }));
    if (focusNew) {
      setTimeout(() => {
        lastProductInputRef.current?.focus();
      }, 20);
    }
  };

  const removeItemRow = (id) => {
    setInvoice((prev) => {
      if (prev.items.length <= 1) {
        return { ...prev, items: [createItemRow()] };
      }
      return {
        ...prev,
        items: prev.items.filter((item) => item.id !== id),
      };
    });
  };

  // ---------- Catalog (local state + localStorage + MongoDB) ----------
  // State and local cache update instantly. The server upload is debounced
  // (600 ms) so typing in the catalog doesn't send the whole list per keystroke.
  const syncCatalog = (next) => {
    setCatalogProducts(next);
    saveCatalogProducts(next);

    if (catalogSyncTimerRef.current) clearTimeout(catalogSyncTimerRef.current);
    catalogSyncTimerRef.current = setTimeout(() => {
      api
        .saveCatalog(next)
        .catch(() => showToast('Catalog not synced to server'));
    }, 600);
  };

  const handleUpdateCatalogProduct = (id, patch) => {
    syncCatalog(
      catalogProducts.map((p) => (p.id === id ? { ...p, ...patch } : p))
    );
  };

  const handleCreateCatalogProduct = (prod) => {
    syncCatalog([prod, ...catalogProducts]);
    showToast(`Added ${prod.name} (${formatINR(prod.price)})`);
  };

  const handleResetCatalog = () => {
    syncCatalog(DEFAULT_CATALOG_PRODUCTS);
    showToast('Reset Price List to default catalog');
  };

  // ---------- Invoices (local state + localStorage + MongoDB) ----------
  const persistInvoice = async (notify = false) => {
    const stamped = {
      ...invoice,
      updatedAt: new Date().toISOString(),
      grandTotal: totals.grandTotal, // used in the email
    };

    // local state + cache
    const existingIdx = savedInvoices.findIndex((b) => b.id === stamped.id);
    const next =
      existingIdx >= 0
        ? savedInvoices.map((b, i) => (i === existingIdx ? stamped : b))
        : [stamped, ...savedInvoices];
    setSavedInvoices(next);
    persistSavedInvoices(next);

    // MongoDB
    try {
      saveCompanyProfile(invoice.company);
      api.saveCompany(invoice.company).catch(() => {});
      const result = await api.saveInvoice(stamped, notify);
      return { stamped, result };
    } catch {
      showToast('Saved locally only – server unreachable');
      return { stamped, result: null };
    }
  };

  const handleSaveBill = async () => {
    const { stamped, result } = await persistInvoice(false);
    if (result) showToast(`Saved bill #${stamped.invoiceNumber}`);
  };

  const handleNewBill = () => {
    const company = invoice.company;
    saveCompanyProfile(company);
    const nextNo = getNextInvoiceNumber(savedInvoices);
    setInvoice(createNewInvoice(company, nextNo));
    showToast(`Started new bill (#${nextNo})`);
  };

  const handleDeleteSaved = (id) => {
    const next = savedInvoices.filter((b) => b.id !== id);
    setSavedInvoices(next);
    persistSavedInvoices(next);
    api.deleteInvoice(id).catch(() => showToast('Delete failed on server'));
    showToast('Deleted saved bill');
  };

  const handleGenerateAndPreview = async () => {
    saveDraftInvoice(invoice);
    setActiveView('preview');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    const { stamped, result } = await persistInvoice(true);
    if (result?.emailQueued) {
      showToast(`Bill #${stamped.invoiceNumber} saved & email sent`);
    }
  };

  const handleDownloadPDF = (targetInvoice = invoice) => {
    const fileName = exportInvoiceToPDF(targetInvoice);
    showToast(`Downloaded ${fileName}`);
  };

  const handleDownloadExcel = (targetInvoice = invoice) => {
    const fileName = exportInvoiceToExcel(targetInvoice);
    showToast(`Downloaded ${fileName}`);
  };

  const handleExportCatalogPDF = (prods) => {
    const fileName = exportCatalogToPDF(prods);
    showToast(`Downloaded ${fileName}`);
  };

  const handleExportCatalogExcel = (prods) => {
    const fileName = exportCatalogToExcel(prods);
    showToast(`Downloaded ${fileName}`);
  };

  const gstinCleaned = (invoice.company?.gstin || '').trim().toUpperCase();
  const gstinLooksValid =
    !gstinCleaned ||
    /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/.test(
      gstinCleaned
    );

  return (
    <div className="app-shell">
      {/* Top Bar */}
      <header className="topbar no-print">
        <div className="topbar-inner">
          <div className="brand">
            <div className="brand-icon">
              <Receipt size={20} />
            </div>
            <div>
              <h1>JOD BAAKI</h1>
              <span>Billing &amp; Price List Studio</span>
            </div>
          </div>

          <div className="topbar-actions">
            <div className="segmented-group view-switcher">
              <button
                type="button"
                className={`seg-btn ${
                  activeView === 'editor' ? 'active' : ''
                }`}
                onClick={() => setActiveView('editor')}
              >
                <PenLine size={14} /> 1. Bill Generator
              </button>
              <button
                type="button"
                className={`seg-btn ${
                  activeView === 'preview' ? 'active' : ''
                }`}
                onClick={handleGenerateAndPreview}
              >
                <Eye size={14} /> 2. Bill Preview
              </button>
              <button
                type="button"
                className={`seg-btn ${
                  activeView === 'catalog' ? 'active' : ''
                }`}
                onClick={() => setActiveView('catalog')}
              >
                <ListChecks size={14} /> All {catalogProducts.length} Products
              </button>
            </div>

            <button
              type="button"
              className="btn btn-ghost"
              onClick={handleNewBill}
              title="Start fresh bill"
            >
              <RotateCcw size={15} />
              <span>New</span>
            </button>

            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setDrawerOpen(true)}
            >
              <History size={15} />
              <span>Saved ({savedInvoices.length})</span>
            </button>

            <button
              type="button"
              className="btn btn-secondary"
              onClick={handleSaveBill}
            >
              <Save size={15} />
              <span>Save</span>
            </button>

            <div className="topbar-divider" />

            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                if (activeView !== 'preview') {
                  setActiveView('preview');
                  setTimeout(() => window.print(), 120);
                } else {
                  window.print();
                }
              }}
              title="Print invoice"
            >
              <Printer size={15} />
            </button>

            <button
              type="button"
              className="btn btn-excel"
              onClick={() => handleDownloadExcel(invoice)}
            >
              <FileSpreadsheet size={15} />
              <span>Excel</span>
            </button>

            <button
              type="button"
              className="btn btn-primary"
              onClick={() => handleDownloadPDF(invoice)}
            >
              <FileText size={15} />
              <span>PDF</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Workspace: Dedicated Pages for Catalog, Editor, and Preview */}
      {activeView === 'catalog' && (
        <main className="catalog-workspace no-print">
          <ProductCatalogView
            products={catalogProducts}
            onAddProductToBill={addCatalogProductToBill}
            onAddMultipleToBill={addMultipleCatalogProductsToBill}
            onUpdateCatalogProduct={handleUpdateCatalogProduct}
            onCreateCatalogProduct={handleCreateCatalogProduct}
            onResetCatalog={handleResetCatalog}
            onExportCatalogPDF={handleExportCatalogPDF}
            onExportCatalogExcel={handleExportCatalogExcel}
            onSwitchToBilling={() => setActiveView('editor')}
          />
        </main>
      )}

      {activeView === 'editor' && (
        <main className="single-page-workspace no-print">
          <section className="editor-column">
            {/* Card 1: Company Header & Invoice Info */}
            <div className="card card-accent-blue">
              <div className="card-header">
                <div className="card-title">
                  <Building2 size={17} className="title-icon" />
                  <h2>Company Header &amp; Invoice Info</h2>
                </div>
                <div className="segmented-group">
                  <button
                    type="button"
                    className={`seg-btn ${
                      invoice.docTitle === 'BILL OF SUPPLY' ? 'active' : ''
                    }`}
                    onClick={() => updateField('docTitle', 'BILL OF SUPPLY')}
                  >
                    Bill of Supply
                  </button>
                  <button
                    type="button"
                    className={`seg-btn ${
                      invoice.docTitle === 'TAX INVOICE' ? 'active' : ''
                    }`}
                    onClick={() => updateField('docTitle', 'TAX INVOICE')}
                  >
                    Tax Invoice
                  </button>
                </div>
              </div>

              <div className="form-grid">
                <div className="field">
                  <label htmlFor="companyName">Company Name *</label>
                  <input
                    id="companyName"
                    type="text"
                    value={invoice.company.companyName}
                    onChange={(e) =>
                      updateCompany('companyName', e.target.value)
                    }
                  />
                </div>

                <div className="field">
                  <label htmlFor="companyGstin">
                    Company GSTIN
                    {!gstinLooksValid && (
                      <span className="hint-warn"> (Check 15-char format)</span>
                    )}
                  </label>
                  <input
                    id="companyGstin"
                    type="text"
                    maxLength={15}
                    value={invoice.company.gstin}
                    onChange={(e) =>
                      updateCompany('gstin', e.target.value.toUpperCase())
                    }
                  />
                </div>

                <div className="field">
                  <label htmlFor="companyContact">Contact No. *</label>
                  <input
                    id="companyContact"
                    type="tel"
                    value={invoice.company.contactNo}
                    onChange={(e) => updateCompany('contactNo', e.target.value)}
                  />
                </div>

                <div className="field">
                  <label htmlFor="companyEmail">Email</label>
                  <input
                    id="companyEmail"
                    type="email"
                    value={invoice.company.email}
                    onChange={(e) => updateCompany('email', e.target.value)}
                  />
                </div>

                <div className="field span-2">
                  <label htmlFor="companyAddress">Business Address</label>
                  <input
                    id="companyAddress"
                    type="text"
                    value={invoice.company.address}
                    onChange={(e) => updateCompany('address', e.target.value)}
                  />
                </div>

                <div className="field">
                  <label htmlFor="invoiceNumber">
                    <Hash size={13} /> Invoice No.
                  </label>
                  <input
                    id="invoiceNumber"
                    type="text"
                    value={invoice.invoiceNumber}
                    onChange={(e) =>
                      updateField('invoiceNumber', e.target.value)
                    }
                  />
                </div>

                <div className="field">
                  <label htmlFor="issueDate">
                    <Calendar size={13} /> Issue Date
                  </label>
                  <input
                    id="issueDate"
                    type="date"
                    value={invoice.issueDate}
                    onChange={(e) => updateField('issueDate', e.target.value)}
                  />
                </div>

                <div className="field">
                  <label htmlFor="paymentMode">Payment Mode</label>
                  <select
                    id="paymentMode"
                    value={invoice.paymentMode}
                    onChange={(e) => updateField('paymentMode', e.target.value)}
                  >
                    <option value="CREDIT">CREDIT</option>
                    <option value="CASH">CASH</option>
                    <option value="UPI / NEFT">UPI / NEFT</option>
                    <option value="CHEQUE">CHEQUE</option>
                  </select>
                </div>

                <div className="field">
                  <label htmlFor="copyLabel">Copy Label</label>
                  <select
                    id="copyLabel"
                    value={invoice.copyLabel}
                    onChange={(e) => updateField('copyLabel', e.target.value)}
                  >
                    <option value="Original Copy">Original Copy</option>
                    <option value="Duplicate Copy">Duplicate Copy</option>
                    <option value="Triplicate Copy">Triplicate Copy</option>
                    <option value="">None</option>
                  </select>
                </div>
              </div>

              <button
                type="button"
                className="collapse-toggle"
                onClick={() => setShowDispatch((v) => !v)}
              >
                <Truck size={14} />
                <span>Transport, Station, Weight &amp; Dispatch Details</span>
                {showDispatch ? (
                  <ChevronUp size={15} />
                ) : (
                  <ChevronDown size={15} />
                )}
              </button>

              {showDispatch && (
                <div className="form-grid dispatch-grid">
                  <div className="field">
                    <label>Place of Supply</label>
                    <input
                      type="text"
                      value={invoice.placeOfSupply}
                      onChange={(e) =>
                        updateField('placeOfSupply', e.target.value)
                      }
                      placeholder="e.g. Jammu and Kashmir (01)"
                    />
                  </div>
                  <div className="field">
                    <label>Station</label>
                    <input
                      type="text"
                      value={invoice.station}
                      onChange={(e) => updateField('station', e.target.value)}
                      placeholder="e.g. Jammu"
                    />
                  </div>
                  <div className="field">
                    <label>Transport</label>
                    <input
                      type="text"
                      value={invoice.transport}
                      onChange={(e) => updateField('transport', e.target.value)}
                      placeholder="e.g. Surjit Goods"
                    />
                  </div>
                  <div className="field">
                    <label>Vehicle No.</label>
                    <input
                      type="text"
                      value={invoice.vehicleNo}
                      onChange={(e) => updateField('vehicleNo', e.target.value)}
                    />
                  </div>
                  <div className="field">
                    <label>Weight</label>
                    <input
                      type="text"
                      value={invoice.weight}
                      onChange={(e) => updateField('weight', e.target.value)}
                      placeholder="e.g. 50 Kg"
                    />
                  </div>
                  <div className="field">
                    <label>No. of Pkgs</label>
                    <input
                      type="text"
                      value={invoice.noOfPkgs}
                      onChange={(e) => updateField('noOfPkgs', e.target.value)}
                      placeholder="e.g. 5 Case"
                    />
                  </div>
                  <div className="field">
                    <label>Pvt Mark</label>
                    <input
                      type="text"
                      value={invoice.pvtMark}
                      onChange={(e) => updateField('pvtMark', e.target.value)}
                      placeholder="e.g. JMU/5"
                    />
                  </div>
                  <div className="field">
                    <label>GR/RR No.</label>
                    <input
                      type="text"
                      value={invoice.grRrNo}
                      onChange={(e) => updateField('grRrNo', e.target.value)}
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Card 2: Customer / Billed To & Shipped To */}
            <div className="card">
              <div className="card-header">
                <div className="card-title">
                  <User size={17} className="title-icon" />
                  <h2>Customer (Billed To)</h2>
                </div>
              </div>

              <div className="form-grid">
                <div className="field">
                  <label htmlFor="custName">Customer Name</label>
                  <input
                    id="custName"
                    type="text"
                    value={invoice.customer.name}
                    onChange={(e) => updateCustomer('name', e.target.value)}
                    placeholder="Enter customer name"
                  />
                </div>

                <div className="field">
                  <label htmlFor="custPhone">Mobile No.</label>
                  <input
                    id="custPhone"
                    type="tel"
                    value={invoice.customer.contactNo}
                    onChange={(e) =>
                      updateCustomer('contactNo', e.target.value)
                    }
                    placeholder="+91 98..."
                  />
                </div>

                <div className="field">
                  <label htmlFor="custGstin">Customer GSTIN / UIN</label>
                  <input
                    id="custGstin"
                    type="text"
                    maxLength={15}
                    value={invoice.customer.gstin}
                    onChange={(e) =>
                      updateCustomer('gstin', e.target.value.toUpperCase())
                    }
                    placeholder="01CWYPS0231B1ZT"
                  />
                </div>

                <div className="field">
                  <label htmlFor="custAddress">Billing Address</label>
                  <input
                    id="custAddress"
                    type="text"
                    value={invoice.customer.address}
                    onChange={(e) => updateCustomer('address', e.target.value)}
                    placeholder="Street, City"
                  />
                </div>
              </div>

              <div className="shipped-toggle-row">
                <label className="inline-check">
                  <input
                    type="checkbox"
                    checked={invoice.shippedSameAsBilling}
                    onChange={(e) =>
                      updateField('shippedSameAsBilling', e.target.checked)
                    }
                  />
                  <span>Shipped To is same as Billed To</span>
                </label>
              </div>

              {!invoice.shippedSameAsBilling && (
                <div className="form-grid shipped-grid">
                  <div className="field">
                    <label>Shipped To Name</label>
                    <input
                      type="text"
                      value={invoice.shippedTo?.name || ''}
                      onChange={(e) => updateShippedTo('name', e.target.value)}
                    />
                  </div>
                  <div className="field">
                    <label>Shipped To Mobile</label>
                    <input
                      type="tel"
                      value={invoice.shippedTo?.contactNo || ''}
                      onChange={(e) =>
                        updateShippedTo('contactNo', e.target.value)
                      }
                    />
                  </div>
                  <div className="field">
                    <label>Shipped To GSTIN</label>
                    <input
                      type="text"
                      maxLength={15}
                      value={invoice.shippedTo?.gstin || ''}
                      onChange={(e) =>
                        updateShippedTo('gstin', e.target.value.toUpperCase())
                      }
                    />
                  </div>
                  <div className="field">
                    <label>Shipped To Address</label>
                    <input
                      type="text"
                      value={invoice.shippedTo?.address || ''}
                      onChange={(e) =>
                        updateShippedTo('address', e.target.value)
                      }
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Card 3: Products / Line Items + Quick Catalog Picker */}
            <div className="card">
              <div className="card-header">
                <div className="card-title">
                  <Receipt size={17} className="title-icon" />
                  <h2>Products &amp; Line Items</h2>
                </div>
                <div className="header-right-group">
                  <button
                    type="button"
                    className="btn btn-sm btn-excel"
                    onClick={() =>
                      addMultipleCatalogProductsToBill(catalogProducts)
                    }
                    title={`Add all ${catalogProducts.length} products to this bill`}
                  >
                    <Plus size={14} /> Add All {catalogProducts.length}
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm btn-secondary"
                    onClick={() => setActiveView('catalog')}
                  >
                    <ListChecks size={14} /> Pick Multiple (
                    {catalogProducts.length})
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm btn-primary"
                    onClick={() => addItemRow(true)}
                  >
                    <Plus size={14} /> Blank Row
                  </button>
                </div>
              </div>

              {/* Category 1-Click Bulk Loaders */}
              <div className="bulk-category-bar">
                <span className="control-label">Quick Add Sheet:</span>
                {['Poultry Liquid', 'Feed Supplement', 'Vesper Cattle'].map(
                  (cat) => {
                    const catItems = catalogProducts.filter(
                      (p) => p.category === cat
                    );
                    return (
                      <button
                        key={cat}
                        type="button"
                        className="chip-btn"
                        onClick={() =>
                          addMultipleCatalogProductsToBill(catItems)
                        }
                      >
                        + {cat} ({catItems.length})
                      </button>
                    );
                  }
                )}
              </div>

              {/* Quick Search from +10% Product Catalog */}
              <div className="quick-catalog-picker">
                <div className="quick-search-box">
                  <Search size={15} className="search-icon" />
                  <input
                    type="text"
                    value={productSearch}
                    onFocus={() => setSearchFocused(true)}
                    onBlur={() =>
                      setTimeout(() => setSearchFocused(false), 180)
                    }
                    onChange={(e) => {
                      setProductSearch(e.target.value);
                      setSearchFocused(true);
                    }}
                    placeholder="Quick add from catalog (type e.g. Masticare, Toxol, CMI, 5 Litre)..."
                  />
                </div>

                {searchFocused && quickCatalogMatches.length > 0 && (
                  <div className="quick-dropdown">
                    {quickCatalogMatches.map((prod) => (
                      <button
                        key={prod.id}
                        type="button"
                        className="quick-option"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          addCatalogProductToBill(prod);
                        }}
                      >
                        <div>
                          <strong>{prod.name}</strong>
                          <span className="opt-meta">
                            {prod.size} · {prod.category}
                          </span>
                        </div>
                        <div className="opt-price num-cell">
                          <strong>{formatINR(prod.price)}</strong>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="items-table-wrapper">
                <table className="items-editor-table">
                  <thead>
                    <tr>
                      <th className="th-idx">#</th>
                      <th className="th-name">Product Name</th>
                      <th className="th-size">Pack / Size</th>
                      <th className="th-hsn">HSN</th>
                      <th className="th-batch">Batch</th>
                      <th className="th-exp">Exp.</th>
                      <th className="th-qty">Qty</th>
                      <th className="th-unit">Unit</th>
                      <th className="th-price">Rate (₹)</th>
                      <th className="th-total">Amount</th>
                      <th className="th-del" aria-label="Remove" />
                    </tr>
                  </thead>
                  <tbody>
                    {invoice.items.map((item, idx) => {
                      const isLast = idx === invoice.items.length - 1;
                      const lineTotal = calculateLineTotal(item);
                      return (
                        <tr key={item.id}>
                          <td className="td-idx num-cell">{idx + 1}</td>
                          <td className="td-name">
                            <input
                              ref={isLast ? lastProductInputRef : null}
                              type="text"
                              value={item.name}
                              onChange={(e) =>
                                updateItem(item.id, 'name', e.target.value)
                              }
                              placeholder="Product name"
                            />
                          </td>
                          <td className="td-size">
                            <input
                              type="text"
                              value={item.size}
                              onChange={(e) =>
                                updateItem(item.id, 'size', e.target.value)
                              }
                              placeholder="1 Ltr / 60 gm"
                            />
                          </td>
                          <td className="td-hsn">
                            <input
                              type="text"
                              value={item.hsn}
                              onChange={(e) =>
                                updateItem(item.id, 'hsn', e.target.value)
                              }
                              placeholder="23099090"
                            />
                          </td>
                          <td className="td-batch">
                            <input
                              type="text"
                              value={item.batch}
                              onChange={(e) =>
                                updateItem(item.id, 'batch', e.target.value)
                              }
                              placeholder="Batch"
                            />
                          </td>
                          <td className="td-exp">
                            <input
                              type="text"
                              value={item.exp}
                              onChange={(e) =>
                                updateItem(item.id, 'exp', e.target.value)
                              }
                              placeholder="Jul-2028"
                            />
                          </td>
                          <td className="td-qty">
                            <input
                              type="number"
                              min="0"
                              step="any"
                              className="num-input"
                              value={item.quantity}
                              onChange={(e) =>
                                updateItem(item.id, 'quantity', e.target.value)
                              }
                            />
                          </td>
                          <td className="td-unit">
                            <input
                              type="text"
                              value={item.unit}
                              onChange={(e) =>
                                updateItem(item.id, 'unit', e.target.value)
                              }
                              placeholder="Pack"
                            />
                          </td>
                          <td className="td-price">
                            <input
                              type="number"
                              min="0"
                              step="any"
                              className="num-input"
                              value={item.price}
                              onChange={(e) =>
                                updateItem(item.id, 'price', e.target.value)
                              }
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' && isLast) {
                                  e.preventDefault();
                                  addItemRow(true);
                                }
                              }}
                            />
                          </td>
                          <td className="td-total num-cell">
                            {formatINR(lineTotal)}
                          </td>
                          <td className="td-del">
                            <button
                              type="button"
                              className="icon-btn danger"
                              onClick={() => removeItemRow(item.id)}
                              title="Remove row"
                            >
                              <Trash2 size={15} />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="items-footer-bar">
                <button
                  type="button"
                  className="btn btn-sm btn-secondary"
                  onClick={() => addItemRow(true)}
                >
                  <Plus size={14} /> Add Another Row
                </button>
                <div className="items-quick-stats">
                  <span>
                    Items: <strong>{invoice.items.length}</strong>
                  </span>
                  <span>
                    Total Qty: <strong>{totals.totalQuantity}</strong>
                  </span>
                  <span>
                    Subtotal:{' '}
                    <strong className="num-cell">
                      {formatINR(totals.subtotal)}
                    </strong>
                  </span>
                </div>
              </div>
            </div>

            {/* Card 4: Tax, Bank & Terms */}
            <div className="card">
              <div className="card-header">
                <div className="card-title">
                  <Percent size={17} className="title-icon" />
                  <h2>Tax (GST / Nil Rated), Bank &amp; Terms</h2>
                </div>

                <label className="toggle-pill">
                  <input
                    type="checkbox"
                    checked={invoice.gstEnabled}
                    onChange={(e) =>
                      updateField('gstEnabled', e.target.checked)
                    }
                  />
                  <span>Include GST</span>
                </label>
              </div>

              {invoice.gstEnabled && (
                <div className="gst-controls">
                  <div className="gst-row">
                    <span className="control-label">GST Rate:</span>
                    <div className="segmented-group">
                      {GST_PRESETS.map((rate) => (
                        <button
                          key={rate}
                          type="button"
                          className={`seg-btn ${
                            Number(invoice.gstRate) === rate ? 'active' : ''
                          }`}
                          onClick={() => updateField('gstRate', rate)}
                        >
                          {rate}%
                        </button>
                      ))}
                    </div>
                    <div className="custom-rate-input">
                      <input
                        type="number"
                        min="0"
                        max="100"
                        step="0.5"
                        value={invoice.gstRate}
                        onChange={(e) => updateField('gstRate', e.target.value)}
                      />
                      <span>%</span>
                    </div>
                  </div>

                  <div className="gst-split-controls">
                    <div className="control-block">
                      <span className="control-label">GST Type:</span>
                      <div className="segmented-group">
                        <button
                          type="button"
                          className={`seg-btn ${
                            invoice.gstMode === 'cgst_sgst' ? 'active' : ''
                          }`}
                          onClick={() => updateField('gstMode', 'cgst_sgst')}
                        >
                          CGST + SGST
                        </button>
                        <button
                          type="button"
                          className={`seg-btn ${
                            invoice.gstMode === 'igst' ? 'active' : ''
                          }`}
                          onClick={() => updateField('gstMode', 'igst')}
                        >
                          IGST
                        </button>
                      </div>
                    </div>

                    <div className="control-block">
                      <span className="control-label">Price Mode:</span>
                      <div className="segmented-group">
                        <button
                          type="button"
                          className={`seg-btn ${
                            !invoice.gstInclusive ? 'active' : ''
                          }`}
                          onClick={() => updateField('gstInclusive', false)}
                        >
                          Exclusive (+GST)
                        </button>
                        <button
                          type="button"
                          className={`seg-btn ${
                            invoice.gstInclusive ? 'active' : ''
                          }`}
                          onClick={() => updateField('gstInclusive', true)}
                        >
                          Inclusive
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              <div className="form-grid extra-grid">
                <div className="field checkbox-field">
                  <label className="checkbox-card">
                    <input
                      type="checkbox"
                      checked={Boolean(invoice.roundOffEnabled)}
                      onChange={(e) =>
                        updateField('roundOffEnabled', e.target.checked)
                      }
                    />
                    <div>
                      <strong>Round Off Grand Total</strong>
                      <span>Nearest whole rupee</span>
                    </div>
                  </label>
                </div>

                <div className="field">
                  <label>Bank Details</label>
                  <textarea
                    rows={2}
                    value={invoice.company.bankDetails || ''}
                    onChange={(e) =>
                      updateCompany('bankDetails', e.target.value)
                    }
                  />
                </div>

                <div className="field span-2">
                  <label>Terms &amp; Conditions</label>
                  <textarea
                    rows={2}
                    value={invoice.terms || ''}
                    onChange={(e) => updateField('terms', e.target.value)}
                  />
                </div>
              </div>

              {/* Live Running Summary Strip */}
              <div className="live-summary-strip">
                <div>
                  <span>Subtotal</span>
                  <strong className="num-cell">
                    {formatINR(totals.subtotal)}
                  </strong>
                </div>
                <div>
                  <span>Discount</span>
                  <strong className="num-cell">
                    -{formatINR(totals.discountAmount)}
                  </strong>
                </div>
                <div>
                  <span>
                    {totals.gstEnabled
                      ? totals.gstMode === 'igst'
                        ? `IGST (${totals.gstRate}%)`
                        : `CGST+SGST (${round2(totals.gstRate / 2)}% each)`
                      : 'Tax (Nil Rated)'}
                  </span>
                  <strong className="num-cell">
                    {formatINR(totals.gstAmount)}
                  </strong>
                </div>
                <div className="live-grand-total">
                  <span>Grand Total</span>
                  <strong className="num-cell">
                    {formatINR(totals.grandTotal)}
                  </strong>
                </div>
              </div>

              {/* Generate Bill -> Next Page Preview CTA */}
              <div className="generate-footer-bar">
                <div className="generate-hint">
                  Ready to review, adjust close-party discount, or download?
                </div>
                <button
                  type="button"
                  className="btn btn-lg btn-primary"
                  onClick={handleGenerateAndPreview}
                >
                  <Eye size={18} />
                  <span>Generate Bill &amp; Preview</span>
                  <ArrowRight size={18} />
                </button>
              </div>
            </div>
          </section>
        </main>
      )}

      {/* Next Page: Dedicated Bill Preview & Customize */}
      {activeView === 'preview' && (
        <main className="preview-page-workspace">
          <section className="preview-column preview-page-inner">
            <div className="preview-toolbar no-print">
              <div className="preview-toolbar-left">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => {
                    setActiveView('editor');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                >
                  <ArrowLeft size={16} /> Back to Edit Bill
                </button>
                <div className="preview-label">
                  <span className="live-dot" />
                  Bill #{invoice.invoiceNumber || '—'} Preview
                </div>
              </div>
              <div className="preview-export-pills">
                <button
                  type="button"
                  className="btn btn-sm btn-secondary"
                  onClick={handleSaveBill}
                >
                  <Save size={14} /> Save Bill
                </button>
                <button
                  type="button"
                  className="btn btn-sm btn-secondary"
                  onClick={() => window.print()}
                >
                  <Printer size={14} /> Print
                </button>
                <button
                  type="button"
                  className="btn btn-sm btn-excel"
                  onClick={() => handleDownloadExcel(invoice)}
                >
                  <FileSpreadsheet size={14} /> Download Excel
                </button>
                <button
                  type="button"
                  className="btn btn-sm btn-primary"
                  onClick={() => handleDownloadPDF(invoice)}
                >
                  <FileText size={14} /> Download PDF
                </button>
              </div>
            </div>

            <div className="preview-paper-frame">
              <InvoicePreview
                invoice={invoice}
                onUpdateItemRate={handleUpdateItemRateInPreview}
                onResetAllRatesToCatalog={handleResetAllRatesToCatalog}
                onApplyCustomDeal={handleApplyCustomDeal}
              />
            </div>
          </section>
        </main>
      )}

      {/* Modals & Drawers */}

      <SavedBillsDrawer
        isOpen={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        savedInvoices={savedInvoices}
        onLoadInvoice={(inv) => {
          setInvoice(inv);
          setActiveView('preview');
          showToast(`Loaded #${inv.invoiceNumber}`);
        }}
        onDeleteInvoice={handleDeleteSaved}
        onExportPDF={handleDownloadPDF}
        onExportExcel={handleDownloadExcel}
      />

      {/* Toast Notification */}
      {toast && (
        <div className="toast no-print" role="status">
          <CheckCircle2 size={16} />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}