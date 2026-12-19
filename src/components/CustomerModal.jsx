import React, { useState } from 'react';
import { X, Plus, Trash2, Check, UserPlus, Star } from 'lucide-react';

export default function CustomerModal({
  isOpen,
  onClose,
  customers,
  selectedCustomerId,
  onSelectCustomer,
  onSaveCustomer,
  onDeleteCustomer,
}) {
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    name: '',
    contactNo: '',
    gstin: '',
    address: '',
    station: '',
    placeOfSupply: 'Punjab (03)',
    relationship: 'Regular',
    defaultDiscountPercent: 0,
  });

  if (!isOpen) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    const customer = {
      id: `cust-${Date.now()}`,
      name: form.name.trim(),
      contactNo: form.contactNo.trim(),
      gstin: form.gstin.trim().toUpperCase(),
      address: form.address.trim(),
      station: form.station.trim(),
      placeOfSupply: form.placeOfSupply.trim(),
      relationship: form.relationship,
      defaultDiscountPercent: Number(form.defaultDiscountPercent) || 0,
    };
    onSaveCustomer(customer);
    onSelectCustomer(customer);
    setForm({
      name: '',
      contactNo: '',
      gstin: '',
      address: '',
      station: '',
      placeOfSupply: 'Punjab (03)',
      relationship: 'Regular',
      defaultDiscountPercent: 0,
    });
    setShowForm(false);
    onClose();
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-panel modal-lg"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-label="Customer / Party Master"
      >
        <div className="modal-header">
          <div>
            <h3>Customer / Party Directory</h3>
            <p>
              Select a customer to auto-fill Billed To, Station &amp; Close-Party
              discount
            </p>
          </div>
          <div className="modal-header-actions">
            <button
              type="button"
              className="btn btn-sm btn-primary"
              onClick={() => setShowForm((v) => !v)}
            >
              <UserPlus size={14} /> Add Customer
            </button>
            <button
              type="button"
              className="icon-btn"
              onClick={onClose}
              aria-label="Close customer modal"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {showForm && (
          <form className="customer-create-form" onSubmit={handleSubmit}>
            <div className="form-grid">
              <div className="field">
                <label>Customer / Party Name *</label>
                <input
                  type="text"
                  value={form.name}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, name: e.target.value }))
                  }
                  placeholder="e.g. S.S. Enterprises"
                  required
                />
              </div>
              <div className="field">
                <label>Contact No.</label>
                <input
                  type="tel"
                  value={form.contactNo}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, contactNo: e.target.value }))
                  }
                  placeholder="+91 98..."
                />
              </div>
              <div className="field">
                <label>GSTIN / UIN</label>
                <input
                  type="text"
                  maxLength={15}
                  value={form.gstin}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      gstin: e.target.value.toUpperCase(),
                    }))
                  }
                  placeholder="01CWYPS0231B1ZT"
                />
              </div>
              <div className="field">
                <label>Station / City</label>
                <input
                  type="text"
                  value={form.station}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, station: e.target.value }))
                  }
                  placeholder="e.g. Jammu"
                />
              </div>
              <div className="field">
                <label>Place of Supply</label>
                <input
                  type="text"
                  value={form.placeOfSupply}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, placeOfSupply: e.target.value }))
                  }
                  placeholder="e.g. Jammu and Kashmir (01)"
                />
              </div>
              <div className="field">
                <label>Party Type &amp; Default Discount %</label>
                <div className="split-inline">
                  <select
                    value={form.relationship}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, relationship: e.target.value }))
                    }
                  >
                    <option value="Regular">Regular</option>
                    <option value="Close / VIP">Close / VIP</option>
                  </select>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="0.5"
                    value={form.defaultDiscountPercent}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        defaultDiscountPercent: e.target.value,
                      }))
                    }
                    placeholder="Disc %"
                  />
                </div>
              </div>
              <div className="field span-2">
                <label>Billing Address</label>
                <input
                  type="text"
                  value={form.address}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, address: e.target.value }))
                  }
                  placeholder="Full street address"
                />
              </div>
            </div>
            <div className="form-actions-right">
              <button
                type="button"
                className="btn btn-sm btn-ghost"
                onClick={() => setShowForm(false)}
              >
                Cancel
              </button>
              <button type="submit" className="btn btn-sm btn-primary">
                <Plus size={14} /> Save &amp; Select Customer
              </button>
            </div>
          </form>
        )}

        <div className="modal-body-scroll">
          <div className="customer-grid">
            {customers.map((cust) => {
              const isSelected = cust.id === selectedCustomerId;
              return (
                <div
                  key={cust.id}
                  className={`customer-card ${isSelected ? 'selected' : ''}`}
                >
                  <div className="customer-card-top">
                    <div>
                      <div className="customer-card-name">
                        {cust.name}
                        {cust.relationship === 'Close / VIP' && (
                          <span className="vip-badge">
                            <Star size={11} /> Close / VIP
                          </span>
                        )}
                      </div>
                      <div className="customer-card-meta">
                        {cust.gstin && <span>GSTIN: {cust.gstin}</span>}
                        {cust.station && <span>Station: {cust.station}</span>}
                      </div>
                    </div>
                    <button
                      type="button"
                      className="icon-btn danger"
                      onClick={() => onDeleteCustomer(cust.id)}
                      title="Delete customer"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>

                  {cust.address && (
                    <p className="customer-card-address">{cust.address}</p>
                  )}

                  <div className="customer-card-footer">
                    <span className="discount-tag">
                      Default Disc: {cust.defaultDiscountPercent || 0}%
                    </span>
                    <button
                      type="button"
                      className={`btn btn-sm ${
                        isSelected ? 'btn-excel' : 'btn-primary'
                      }`}
                      onClick={() => {
                        onSelectCustomer(cust);
                        onClose();
                      }}
                    >
                      {isSelected ? (
                        <>
                          <Check size={14} /> Selected
                        </>
                      ) : (
                        'Select Party'
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
