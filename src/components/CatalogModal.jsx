import React, { useMemo, useState } from 'react';
import {
  X,
  Search,
  Plus,
  FileSpreadsheet,
  FileText,
  RotateCcw,
  Check,
  Tag,
} from 'lucide-react';
import { formatINR, round2 } from '../utils/invoiceMath.js';

const CATEGORIES = [
  'All',
  'Poultry Liquid',
  'Feed Supplement',
  'Vesper Cattle',
];

export default function CatalogModal({
  isOpen,
  onClose,
  products,
  onAddProductToBill,
  onUpdateCatalogProduct,
  onCreateCatalogProduct,
  onResetCatalog,
  onExportCatalogPDF,
  onExportCatalogExcel,
}) {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [showAddForm, setShowAddForm] = useState(false);
  const [newProd, setNewProd] = useState({
    category: 'Poultry Liquid',
    name: '',
    size: '1 Litre',
    unit: 'Ltr',
    basePrice: '',
    hsn: '23099090',
  });
  const [recentlyAddedId, setRecentlyAddedId] = useState(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (category !== 'All' && p.category !== category) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.size.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
      );
    });
  }, [products, search, category]);

  if (!isOpen) return null;

  const handleAddNewSubmit = (e) => {
    e.preventDefault();
    if (!newProd.name.trim()) return;
    const base = round2(Number(newProd.basePrice) || 0);
    onCreateCatalogProduct({
      id: `custom-${Date.now()}`,
      srNo: products.length + 1,
      category: newProd.category,
      name: newProd.name.trim(),
      size: newProd.size.trim() || '-',
      unit: newProd.unit.trim() || 'Pack',
      basePrice: base,
      price: round2(base * 1.1),
      carton: '',
      mrp: null,
      hsn: newProd.hsn.trim() || '23099090',
    });
    setNewProd({
      category: newProd.category,
      name: '',
      size: '1 Litre',
      unit: 'Ltr',
      basePrice: '',
      hsn: '23099090',
    });
    setShowAddForm(false);
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-panel modal-xl"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-label="Product Price List (+10%)"
      >
        <div className="modal-header">
          <div>
            <h3>JOD BAAKI — Product Price List (+10% Updated)</h3>
            <p>
              {products.length} products loaded from Poultry, Feed Supplement &amp;
              Vesper Cattle lists with +10% applied
            </p>
          </div>
          <div className="modal-header-actions">
            <button
              type="button"
              className="btn btn-sm btn-excel"
              onClick={() => onExportCatalogExcel(products)}
              title="Download +10% Price List as Excel"
            >
              <FileSpreadsheet size={14} /> Price List Excel
            </button>
            <button
              type="button"
              className="btn btn-sm btn-primary"
              onClick={() => onExportCatalogPDF(products)}
              title="Download +10% Price List as PDF"
            >
              <FileText size={14} /> Price List PDF
            </button>
            <button
              type="button"
              className="icon-btn"
              onClick={onClose}
              aria-label="Close catalog"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        <div className="modal-toolbar">
          <div className="modal-search">
            <Search size={15} className="search-icon" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search product name or size (e.g. Masticare, Toxol, 5 Litre)..."
            />
          </div>

          <div className="segmented-group">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                className={`seg-btn ${category === cat ? 'active' : ''}`}
                onClick={() => setCategory(cat)}
              >
                {cat}
              </button>
            ))}
          </div>

          <button
            type="button"
            className="btn btn-sm btn-secondary"
            onClick={() => setShowAddForm((v) => !v)}
          >
            <Plus size={14} /> New Product
          </button>

          <button
            type="button"
            className="btn btn-sm btn-ghost"
            onClick={onResetCatalog}
            title="Reset all prices to the default +10% list"
          >
            <RotateCcw size={14} /> Reset +10%
          </button>
        </div>

        {showAddForm && (
          <form className="inline-create-bar" onSubmit={handleAddNewSubmit}>
            <select
              value={newProd.category}
              onChange={(e) =>
                setNewProd((p) => ({ ...p, category: e.target.value }))
              }
            >
              {CATEGORIES.filter((c) => c !== 'All').map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <input
              type="text"
              placeholder="Product Name *"
              value={newProd.name}
              onChange={(e) =>
                setNewProd((p) => ({ ...p, name: e.target.value }))
              }
              required
            />
            <input
              type="text"
              placeholder="Size / Pack"
              value={newProd.size}
              onChange={(e) =>
                setNewProd((p) => ({ ...p, size: e.target.value }))
              }
            />
            <input
              type="text"
              placeholder="Unit"
              value={newProd.unit}
              onChange={(e) =>
                setNewProd((p) => ({ ...p, unit: e.target.value }))
              }
            />
            <input
              type="number"
              min="0"
              step="any"
              placeholder="Base Price (auto +10%)"
              value={newProd.basePrice}
              onChange={(e) =>
                setNewProd((p) => ({ ...p, basePrice: e.target.value }))
              }
            />
            <button type="submit" className="btn btn-sm btn-primary">
              Save Product
            </button>
          </form>
        )}

        <div className="modal-body-scroll">
          <table className="catalog-table">
            <thead>
              <tr>
                <th>#</th>
                <th>Category</th>
                <th>Product Name</th>
                <th>Packing / Size</th>
                <th>Unit</th>
                <th className="num-th">Old Base (₹)</th>
                <th className="num-th">New +10% Price (₹)</th>
                <th className="num-th">MRP (₹)</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((prod) => {
                const added = recentlyAddedId === prod.id;
                return (
                  <tr key={prod.id}>
                    <td className="num-cell muted-cell">{prod.srNo}</td>
                    <td>
                      <span className="cat-badge">{prod.category}</span>
                    </td>
                    <td className="strong-text">
                      {prod.name}
                      {prod.note && (
                        <span className="note-tag" title={prod.note}>
                          <Tag size={11} /> {prod.note}
                        </span>
                      )}
                    </td>
                    <td>
                      <span className="size-chip">{prod.size}</span>
                    </td>
                    <td>{prod.unit}</td>
                    <td className="num-cell muted-cell">
                      {formatINR(prod.basePrice)}
                    </td>
                    <td className="num-cell">
                      <input
                        type="number"
                        min="0"
                        step="any"
                        className="catalog-price-input"
                        value={prod.price}
                        onChange={(e) =>
                          onUpdateCatalogProduct(prod.id, {
                            price: round2(Number(e.target.value) || 0),
                          })
                        }
                      />
                    </td>
                    <td className="num-cell muted-cell">
                      {prod.mrp ? formatINR(prod.mrp) : '—'}
                    </td>
                    <td>
                      <button
                        type="button"
                        className={`btn btn-sm ${
                          added ? 'btn-excel' : 'btn-primary'
                        }`}
                        onClick={() => {
                          onAddProductToBill(prod);
                          setRecentlyAddedId(prod.id);
                          setTimeout(() => setRecentlyAddedId(null), 900);
                        }}
                      >
                        {added ? (
                          <>
                            <Check size={14} /> Added
                          </>
                        ) : (
                          <>
                            <Plus size={14} /> Add
                          </>
                        )}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
