import React, { useMemo, useState } from 'react';
import {
  Search,
  Plus,
  FileSpreadsheet,
  FileText,
  RotateCcw,
  Check,
  Tag,
  CheckSquare,
  Square,
  ArrowRight,
} from 'lucide-react';
import { formatINR, round2 } from '../utils/invoiceMath.js';

const CATEGORIES = [
  'All',
  'Poultry Liquid',
  'Feed Supplement',
  'Vesper Cattle',
];

export default function ProductCatalogView({
  products,
  onAddProductToBill,
  onAddMultipleToBill,
  onUpdateCatalogProduct,
  onCreateCatalogProduct,
  onResetCatalog,
  onExportCatalogPDF,
  onExportCatalogExcel,
  onSwitchToBilling,
}) {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [selectedIds, setSelectedIds] = useState(() => new Set());
  const [showAddForm, setShowAddForm] = useState(false);
  const [newProd, setNewProd] = useState({
    category: 'Poultry Liquid',
    name: '',
    size: '1 Litre',
    unit: 'Ltr',
    price: '',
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

  const toggleSelect = (id) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAllFiltered = () => {
    const allFilteredSelected =
      filtered.length > 0 && filtered.every((p) => selectedIds.has(p.id));
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allFilteredSelected) {
        filtered.forEach((p) => next.delete(p.id));
      } else {
        filtered.forEach((p) => next.add(p.id));
      }
      return next;
    });
  };

  const handleAddSelected = () => {
    const picked = products.filter((p) => selectedIds.has(p.id));
    if (picked.length === 0) return;
    onAddMultipleToBill(picked);
    setSelectedIds(new Set());
    onSwitchToBilling();
  };

  const handleAddNewSubmit = (e) => {
    e.preventDefault();
    if (!newProd.name.trim()) return;
    const unitPrice = round2(Number(newProd.price) || 0);
    onCreateCatalogProduct({
      id: `custom-${Date.now()}`,
      srNo: products.length + 1,
      category: newProd.category,
      name: newProd.name.trim(),
      size: newProd.size.trim() || '-',
      unit: newProd.unit.trim() || 'Pack',
      price: unitPrice,
      carton: '',
      mrp: null,
      hsn: newProd.hsn.trim() || '23099090',
    });
    setNewProd({
      category: newProd.category,
      name: '',
      size: '1 Litre',
      unit: 'Ltr',
      price: '',
      hsn: '23099090',
    });
    setShowAddForm(false);
  };

  const allFilteredSelected =
    filtered.length > 0 && filtered.every((p) => selectedIds.has(p.id));

  return (
    <div className="catalog-page">
      <div className="card card-accent-blue">
        <div className="card-header">
          <div>
            <h2 className="catalog-page-title">
              JOD BAAKI — Complete Product List
            </h2>
            <p className="catalog-page-sub">
              Showing {filtered.length} of {products.length} products across
              Poultry Liquid, Feed Supplement &amp; Vesper Cattle. Select multiple
              products to add to your bill at once, or download the full price
              list.
            </p>
          </div>
          <div className="modal-header-actions">
            {selectedIds.size > 0 && (
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleAddSelected}
              >
                <Plus size={15} />
                Add {selectedIds.size} Selected to Bill
                <ArrowRight size={15} />
              </button>
            )}
            <button
              type="button"
              className="btn btn-excel"
              onClick={() => onExportCatalogExcel(products)}
            >
              <FileSpreadsheet size={15} /> Download Excel
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => onExportCatalogPDF(products)}
            >
              <FileText size={15} /> Download PDF
            </button>
          </div>
        </div>

        <div className="catalog-toolbar">
          <div className="modal-search">
            <Search size={15} className="search-icon" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search all 106 products by name or size (e.g. Masticare, Toxol, 5 Litre)..."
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
            title="Reset all prices to default catalog"
          >
            <RotateCcw size={14} /> Reset Prices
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
              placeholder="Price (₹)"
              value={newProd.price}
              onChange={(e) =>
                setNewProd((p) => ({ ...p, price: e.target.value }))
              }
            />
            <button type="submit" className="btn btn-sm btn-primary">
              Save Product
            </button>
          </form>
        )}

        <div className="catalog-full-table-wrap">
          <table className="catalog-table">
            <thead>
              <tr>
                <th className="th-check">
                  <button
                    type="button"
                    className="check-header-btn"
                    onClick={toggleSelectAllFiltered}
                    title="Select/deselect all visible products"
                  >
                    {allFilteredSelected ? (
                      <CheckSquare size={16} />
                    ) : (
                      <Square size={16} />
                    )}
                  </button>
                </th>
                <th>Sr.</th>
                <th>Category</th>
                <th>Product Name</th>
                <th>Packing / Size</th>
                <th>Unit</th>
                <th className="num-th">Price (₹)</th>
                <th className="num-th">MRP (₹)</th>
                <th>Quick Add</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((prod) => {
                const isSelected = selectedIds.has(prod.id);
                const added = recentlyAddedId === prod.id;
                return (
                  <tr
                    key={prod.id}
                    className={isSelected ? 'row-selected' : ''}
                  >
                    <td className="td-check">
                      <button
                        type="button"
                        className="check-row-btn"
                        onClick={() => toggleSelect(prod.id)}
                        aria-label={`Select ${prod.name}`}
                      >
                        {isSelected ? (
                          <CheckSquare size={16} className="checked-icon" />
                        ) : (
                          <Square size={16} />
                        )}
                      </button>
                    </td>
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
