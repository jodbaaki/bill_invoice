import React, { useState } from 'react';
import {
  X,
  Search,
  Trash2,
  FileSpreadsheet,
  FileText,
  FolderOpen,
  Calendar,
} from 'lucide-react';
import { calculateInvoiceTotals, formatINR } from '../utils/invoiceMath';

export default function SavedBillsDrawer({
  isOpen,
  onClose,
  savedInvoices,
  onLoadInvoice,
  onDeleteInvoice,
  onExportPDF,
  onExportExcel,
}) {
  const [query, setQuery] = useState('');

  if (!isOpen) return null;

  const filtered = savedInvoices.filter((inv) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      String(inv.invoiceNumber || '')
        .toLowerCase()
        .includes(q) ||
      String(inv.customer?.name || '')
        .toLowerCase()
        .includes(q) ||
      String(inv.company?.companyName || '')
        .toLowerCase()
        .includes(q)
    );
  });

  return (
    <div className="drawer-backdrop" onClick={onClose}>
      <aside
        className="drawer-panel"
        onClick={(e) => e.stopPropagation()}
        aria-label="Saved Invoices"
      >
        <div className="drawer-header">
          <div>
            <h3>Saved Bills</h3>
            <p>{savedInvoices.length} invoice(s) stored locally</p>
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label="Close saved bills drawer"
          >
            <X size={18} />
          </button>
        </div>

        <div className="drawer-search">
          <Search size={16} className="search-icon" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by invoice #, customer, or company..."
          />
        </div>

        <div className="drawer-list">
          {filtered.length === 0 ? (
            <div className="drawer-empty">
              <FolderOpen size={32} />
              <p>
                {savedInvoices.length === 0
                  ? 'No saved invoices yet. Click "Save Bill" to store one here.'
                  : 'No matching invoices found.'}
              </p>
            </div>
          ) : (
            filtered.map((inv) => {
              const totals = calculateInvoiceTotals(inv);
              return (
                <div key={inv.id} className="saved-bill-card">
                  <div className="saved-bill-top">
                    <div>
                      <span className="saved-bill-num">
                        {inv.invoiceNumber || 'Untitled'}
                      </span>
                      <div className="saved-bill-customer">
                        {inv.customer?.name?.trim() || 'Walk-in / Cash Customer'}
                      </div>
                    </div>
                    <div className="saved-bill-total num-cell">
                      {formatINR(totals.grandTotal)}
                    </div>
                  </div>

                  <div className="saved-bill-meta">
                    <span>
                      <Calendar size={13} /> {inv.issueDate || '—'}
                    </span>
                    <span>{inv.items?.length || 0} item(s)</span>
                  </div>

                  <div className="saved-bill-actions">
                    <button
                      type="button"
                      className="btn btn-sm btn-primary"
                      onClick={() => {
                        onLoadInvoice(inv);
                        onClose();
                      }}
                    >
                      Open in Editor
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm btn-secondary"
                      title="Download PDF"
                      onClick={() => onExportPDF(inv)}
                    >
                      <FileText size={14} /> PDF
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm btn-secondary"
                      title="Download Excel"
                      onClick={() => onExportExcel(inv)}
                    >
                      <FileSpreadsheet size={14} /> Excel
                    </button>
                    <button
                      type="button"
                      className="icon-btn danger"
                      title="Delete saved bill"
                      onClick={() => onDeleteInvoice(inv.id)}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </aside>
    </div>
  );
}
