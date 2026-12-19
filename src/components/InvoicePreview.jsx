import React, { useState } from 'react';
import { SlidersHorizontal, RotateCcw, Sparkles } from 'lucide-react';
import {
  calculateInvoiceTotals,
  calculateLineTotal,
  formatINR,
  formatINRPlain,
  numberToWordsINR,
  round2,
} from '../utils/invoiceMath.js';

function formatDisplayDate(isoDate) {
  if (!isoDate) return '—';
  const parts = String(isoDate).split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}-${parts[1]}-${parts[0]}`;
}

export default function InvoicePreview({
  invoice,
  onUpdateItemRate,
  onResetAllRatesToCatalog,
  onApplyCustomDeal,
}) {
  const [customizeOpen, setCustomizeOpen] = useState(true);

  const totals = calculateInvoiceTotals(invoice);
  const company = invoice.company || {};
  const customer = invoice.customer || {};
  const shipped = invoice.shippedSameAsBilling
    ? customer
    : invoice.shippedTo || customer;
  const items = invoice.items || [];
  const primaryUnit =
    items.length > 0 && items[0]?.unit ? items[0].unit : 'Units';

  return (
    <div className="preview-container">
      {/* Interactive Preview-Time Customizer (hidden on print & exports) */}
      <div className="customizer-card no-print">
        <div className="customizer-top">
          <div className="customizer-title">
            <SlidersHorizontal size={15} className="title-icon" />
            <span>
              Customize Bill in Preview
              {customer.relationship === 'Close / VIP' && (
                <em className="vip-pill">Close / VIP Party</em>
              )}
            </span>
          </div>
          <div className="customizer-top-right">
            {totals.totalSavingsFromCatalog > 0 && (
              <span className="savings-pill">
                Discounted by {formatINR(totals.totalSavingsFromCatalog)} vs
                Catalog
              </span>
            )}
            <button
              type="button"
              className="btn btn-sm btn-ghost"
              onClick={() => setCustomizeOpen((v) => !v)}
            >
              {customizeOpen ? 'Hide Controls' : 'Edit Deal / Rates'}
            </button>
          </div>
        </div>

        {customizeOpen && (
          <div className="customizer-body">
            <div className="customizer-quick-row">
              <span className="control-label">Quick Price Deal:</span>
              <button
                type="button"
                className="chip-btn"
                onClick={() => {
                  onResetAllRatesToCatalog();
                  onApplyCustomDeal({
                    discountMode: 'percent',
                    discountPercent: 0,
                  });
                }}
                title="Restore all items to catalog rate with 0% discount"
              >
                <RotateCcw size={12} /> Catalog Rate
              </button>
              <button
                type="button"
                className={`chip-btn ${
                  totals.discountMode === 'percent' &&
                  Number(invoice.discountPercent) === 5
                    ? 'active'
                    : ''
                }`}
                onClick={() =>
                  onApplyCustomDeal({
                    discountMode: 'percent',
                    discountPercent: 5,
                  })
                }
              >
                -5% Off
              </button>
              <button
                type="button"
                className={`chip-btn ${
                  totals.discountMode === 'percent' &&
                  Number(invoice.discountPercent) === 10
                    ? 'active'
                    : ''
                }`}
                onClick={() =>
                  onApplyCustomDeal({
                    discountMode: 'percent',
                    discountPercent: 10,
                  })
                }
              >
                <Sparkles size={12} /> -10% (Close Party)
              </button>
              <button
                type="button"
                className={`chip-btn ${
                  totals.discountMode === 'percent' &&
                  Number(invoice.discountPercent) === 15
                    ? 'active'
                    : ''
                }`}
                onClick={() =>
                  onApplyCustomDeal({
                    discountMode: 'percent',
                    discountPercent: 15,
                  })
                }
              >
                -15% Off
              </button>
            </div>

            <div className="customizer-inputs-row">
              <label className="mini-control">
                <span>Discount %</span>
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="0.5"
                  value={
                    invoice.discountMode === 'percent'
                      ? invoice.discountPercent
                      : totals.discountPercent
                  }
                  onChange={(e) =>
                    onApplyCustomDeal({
                      discountMode: 'percent',
                      discountPercent: e.target.value,
                    })
                  }
                />
              </label>

              <label className="mini-control">
                <span>Flat ₹ Less</span>
                <input
                  type="number"
                  min="0"
                  step="1"
                  value={
                    invoice.discountMode === 'flat'
                      ? invoice.discountFlat
                      : totals.discountAmount
                  }
                  onChange={(e) =>
                    onApplyCustomDeal({
                      discountMode: 'flat',
                      discountFlat: e.target.value,
                    })
                  }
                />
              </label>

              <label className="mini-control target-control">
                <span>Set Final Total (₹)</span>
                <input
                  type="number"
                  min="0"
                  step="1"
                  placeholder={String(totals.grandTotal)}
                  value={
                    invoice.discountMode === 'target'
                      ? invoice.targetGrandTotal
                      : ''
                  }
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val === '') {
                      onApplyCustomDeal({
                        discountMode: 'percent',
                        discountPercent: 0,
                      });
                    } else {
                      onApplyCustomDeal({
                        discountMode: 'target',
                        targetGrandTotal: val,
                      });
                    }
                  }}
                />
              </label>
            </div>
            <p className="customizer-hint">
              Tip: You can also click any <strong>Rate</strong> directly inside
              the invoice table below to reduce that product&apos;s price for a
              close customer.
            </p>
          </div>
        )}
      </div>

      {/* Reference-Style Blue & Gray A4 Invoice Sheet */}
      <div className="invoice-sheet ref-sheet" id="printable-invoice">
        {/* Top Row: GSTIN | Doc Title | Copy Label */}
        <div className="ref-top-bar">
          <div className="ref-gstin">
            GSTIN :{' '}
            <strong>
              {company.gstin?.trim().toUpperCase() || '—'}
            </strong>
          </div>
          <div className="ref-doc-type">
            {invoice.docTitle || 'BILL OF SUPPLY'}
          </div>
          <div className="ref-copy-label">{invoice.copyLabel || ''}</div>
        </div>

        {/* Company Header Banner */}
        <div className="ref-company-header">
          <h2 className="ref-company-name">
            {company.companyName?.trim() || 'MOHAN AGENCIES'}
          </h2>
          {company.address?.trim() && (
            <p className="ref-company-address">{company.address.trim()}</p>
          )}
          <div className="ref-company-contact">
            {company.contactNo?.trim() && (
              <span>Tel. : {company.contactNo.trim()}</span>
            )}
            {company.email?.trim() && (
              <span>email : {company.email.trim()}</span>
            )}
          </div>
        </div>

        {/* Dual Metadata Grid */}
        <div className="ref-meta-grid">
          <div className="ref-meta-col">
            <div className="ref-meta-row">
              <span>Invoice No.</span>
              <span>:</span>
              <strong>{invoice.invoiceNumber || '—'}</strong>
            </div>
            <div className="ref-meta-row">
              <span>Dated</span>
              <span>:</span>
              <strong>{formatDisplayDate(invoice.issueDate)}</strong>
            </div>
            <div className="ref-meta-row">
              <span>Place of Supply</span>
              <span>:</span>
              <span>{invoice.placeOfSupply || '—'}</span>
            </div>
            <div className="ref-meta-row">
              <span>Reverse Charge</span>
              <span>:</span>
              <span>{invoice.reverseCharge || 'N'}</span>
            </div>
            <div className="ref-meta-row">
              <span>GR/RR No.</span>
              <span>:</span>
              <span>{invoice.grRrNo || ''}</span>
            </div>
            <div className="ref-meta-row">
              <span>Transport</span>
              <span>:</span>
              <span>{invoice.transport || ''}</span>
            </div>
            <div className="ref-meta-row">
              <span>Vehicle No.</span>
              <span>:</span>
              <span>{invoice.vehicleNo || ''}</span>
            </div>
          </div>

          <div className="ref-meta-col">
            <div className="ref-meta-row">
              <span>Station</span>
              <span>:</span>
              <span>{invoice.station || ''}</span>
            </div>
            <div className="ref-meta-row">
              <span>Payment Mode</span>
              <span>:</span>
              <strong>{invoice.paymentMode || 'CREDIT'}</strong>
            </div>
            <div className="ref-meta-row">
              <span>Weight</span>
              <span>:</span>
              <span>{invoice.weight || ''}</span>
            </div>
            <div className="ref-meta-row">
              <span>Pvt Mark</span>
              <span>:</span>
              <span>{invoice.pvtMark || ''}</span>
            </div>
            <div className="ref-meta-row">
              <span>No. of Pkgs</span>
              <span>:</span>
              <span>{invoice.noOfPkgs || ''}</span>
            </div>
            <div className="ref-meta-row">
              <span>P.O. No.</span>
              <span>:</span>
              <span>{invoice.poNo || ''}</span>
            </div>
            <div className="ref-meta-row">
              <span>P.O. Date</span>
              <span>:</span>
              <span>{invoice.poDate || ''}</span>
            </div>
          </div>
        </div>

        {/* Billed To & Shipped To */}
        <div className="ref-party-grid">
          <div className="ref-party-box">
            <div className="ref-party-label">Billed to :</div>
            <div className="ref-party-name">
              {customer.name?.trim() || 'Walk-in / Cash Customer'}
            </div>
            {customer.address?.trim() && (
              <div className="ref-party-addr">{customer.address.trim()}</div>
            )}
            <div className="ref-party-ids">
              <div>
                <span>GSTIN / UIN</span>
                <span>: {customer.gstin?.trim().toUpperCase() || '—'}</span>
              </div>
              <div>
                <span>Mobile No.</span>
                <span>: {customer.contactNo?.trim() || ''}</span>
              </div>
            </div>
          </div>

          <div className="ref-party-box">
            <div className="ref-party-label">Shipped to :</div>
            <div className="ref-party-name">
              {shipped.name?.trim() || 'Walk-in / Cash Customer'}
            </div>
            {shipped.address?.trim() && (
              <div className="ref-party-addr">{shipped.address.trim()}</div>
            )}
            <div className="ref-party-ids">
              <div>
                <span>GSTIN / UIN</span>
                <span>: {shipped.gstin?.trim().toUpperCase() || '—'}</span>
              </div>
              <div>
                <span>Mobile No.</span>
                <span>: {shipped.contactNo?.trim() || ''}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Line Items Table */}
        <div className="ref-table-wrap">
          <table className="ref-table">
            <thead>
              <tr>
                <th className="c-sn">SN</th>
                <th className="c-desc">Description of Goods</th>
                <th className="c-hsn">HSN/SAC</th>
                <th className="c-pack">Pack / Size</th>
                <th className="c-batch">Batch</th>
                <th className="c-exp">Exp.</th>
                <th className="c-qty">Qty.</th>
                <th className="c-unit">Unit</th>
                <th className="c-rate">Rate</th>
                <th className="c-amt">Amount(₹)</th>
              </tr>
            </thead>
            <tbody>
              {items.length === 0 ? (
                <tr>
                  <td colSpan={10} className="sheet-empty-row">
                    No products added yet
                  </td>
                </tr>
              ) : (
                items.map((item, idx) => {
                  const lineTotal = calculateLineTotal(item);
                  const hasCustomRate =
                    item.catalogPrice > 0 &&
                    round2(Number(item.price) || 0) !==
                      round2(Number(item.catalogPrice) || 0);

                  return (
                    <tr key={item.id || idx}>
                      <td className="c-sn num-cell">{idx + 1}</td>
                      <td className="c-desc">
                        {item.name?.trim() || (
                          <span className="muted-placeholder">
                            Unnamed product
                          </span>
                        )}
                      </td>
                      <td className="c-hsn num-cell">{item.hsn || ''}</td>
                      <td className="c-pack">{item.size || ''}</td>
                      <td className="c-batch">{item.batch || ''}</td>
                      <td className="c-exp">{item.exp || ''}</td>
                      <td className="c-qty num-cell">
                        {formatINRPlain(Number(item.quantity) || 0)}
                      </td>
                      <td className="c-unit">{item.unit || ''}</td>
                      <td className="c-rate num-cell">
                        {customizeOpen ? (
                          <div className="preview-rate-edit no-print-border">
                            <input
                              type="number"
                              min="0"
                              step="any"
                              aria-label={`Custom rate for ${item.name || idx + 1}`}
                              value={item.price}
                              onChange={(e) =>
                                onUpdateItemRate(item.id, e.target.value)
                              }
                            />
                            {hasCustomRate && (
                              <span className="list-rate-hint no-print">
                                List: {formatINRPlain(item.catalogPrice)}
                              </span>
                            )}
                          </div>
                        ) : (
                          formatINRPlain(Number(item.price) || 0)
                        )}
                      </td>
                      <td className="c-amt num-cell strong-cell">
                        {formatINRPlain(lineTotal)}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Totals & Tax Summary */}
        <div className="ref-totals-section">
          <div className="ref-totals-grid">
            <div className="ref-totals-spacer" />
            <div className="ref-totals-lines">
              <div className="ref-total-row">
                <span>Subtotal</span>
                <span className="num-cell strong-cell">
                  {formatINRPlain(totals.subtotal)}
                </span>
              </div>

              {totals.discountAmount > 0 && (
                <div className="ref-total-row">
                  <span>
                    Less : Discount @ {totals.discountPercent.toFixed(2)} %
                  </span>
                  <span className="num-cell">
                    {formatINRPlain(totals.discountAmount)}
                  </span>
                </div>
              )}

              {totals.gstEnabled && totals.gstMode === 'igst' && (
                <div className="ref-total-row">
                  <span>Add : IGST @ {totals.gstRate}%</span>
                  <span className="num-cell">
                    {formatINRPlain(totals.igstAmount)}
                  </span>
                </div>
              )}

              {totals.gstEnabled && totals.gstMode === 'cgst_sgst' && (
                <>
                  <div className="ref-total-row">
                    <span>Add : CGST @ {round2(totals.gstRate / 2)}%</span>
                    <span className="num-cell">
                      {formatINRPlain(totals.cgstAmount)}
                    </span>
                  </div>
                  <div className="ref-total-row">
                    <span>Add : SGST @ {round2(totals.gstRate / 2)}%</span>
                    <span className="num-cell">
                      {formatINRPlain(totals.sgstAmount)}
                    </span>
                  </div>
                </>
              )}

              {totals.roundOffDiff !== 0 && (
                <div className="ref-total-row">
                  <span>
                    {totals.roundOffDiff >= 0
                      ? 'Add : Rounded Off (+)'
                      : 'Less : Rounded Off (-)'}
                  </span>
                  <span className="num-cell">
                    {formatINRPlain(Math.abs(totals.roundOffDiff))}
                  </span>
                </div>
              )}
            </div>
          </div>

          <div className="ref-grand-total-bar">
            <span className="gt-label">Grand Total</span>
            <span className="gt-qty num-cell">
              {formatINRPlain(totals.totalQuantity)} {primaryUnit}
            </span>
            <span className="gt-curr">₹</span>
            <span className="gt-val num-cell">
              {formatINRPlain(totals.grandTotal)}
            </span>
          </div>
        </div>

        {/* Tax Rate Summary + Amount in Words */}
        <div className="ref-tax-summary">
          <table className="ref-tax-table">
            <thead>
              <tr>
                <th>Tax Rate</th>
                <th>Taxable Amt.</th>
                {totals.gstMode === 'igst' ? (
                  <th>IGST Amt.</th>
                ) : (
                  <>
                    <th>CGST Amt.</th>
                    <th>SGST Amt.</th>
                  </>
                )}
                <th>Total Tax</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>
                  {totals.gstEnabled && totals.gstRate > 0
                    ? `${totals.gstRate}%`
                    : 'Nil Rated'}
                </td>
                <td className="num-cell">
                  {formatINRPlain(totals.taxableAmount)}
                </td>
                {totals.gstMode === 'igst' ? (
                  <td className="num-cell">
                    {totals.gstAmount > 0
                      ? formatINRPlain(totals.igstAmount)
                      : '--'}
                  </td>
                ) : (
                  <>
                    <td className="num-cell">
                      {totals.cgstAmount > 0
                        ? formatINRPlain(totals.cgstAmount)
                        : '--'}
                    </td>
                    <td className="num-cell">
                      {totals.sgstAmount > 0
                        ? formatINRPlain(totals.sgstAmount)
                        : '--'}
                    </td>
                  </>
                )}
                <td className="num-cell">{formatINRPlain(totals.gstAmount)}</td>
              </tr>
            </tbody>
          </table>

          <div className="ref-words-line">
            {numberToWordsINR(totals.grandTotal)}
          </div>
        </div>

        {/* Bank Details */}
        {company.bankDetails?.trim() && (
          <div className="ref-bank-box">
            <strong>Bank Details :</strong>
            <div className="ref-bank-lines">{company.bankDetails.trim()}</div>
          </div>
        )}

        {/* Footer: Terms & Conditions | Receiver's Signature | Authorised Signatory */}
        <div className="ref-footer-grid">
          <div className="ref-terms-box">
            <div className="ref-terms-title">Terms &amp; Conditions</div>
            <div className="ref-terms-sub">E.&amp; O.E.</div>
            <div className="ref-terms-text">
              {invoice.terms?.trim() || company.terms?.trim() || ''}
            </div>
          </div>

          <div className="ref-receiver-box">
            <span>Receiver&apos;s Signature :</span>
          </div>

          <div className="ref-signatory-box">
            <div className="ref-for-company">
              For {company.companyName?.trim() || 'MOHAN AGENCIES'}
            </div>
            <div className="ref-auth-sign">Authorised Signatory</div>
          </div>
        </div>
      </div>
    </div>
  );
}
