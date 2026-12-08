import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiFetch } from '../api/client';
import BrandLogo from '../components/BrandLogo';
import { Toast, ConfirmDialog, EmptyState } from '../components/UiFeedback';

export default function CashierPage({ user, onLogout }) {
  const [tables, setTables] = useState([]);
  const [orders, setOrders] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [selectedTable, setSelectedTable] = useState(1);
  const [splitWays, setSplitWays] = useState(1);
  const [receiptOrder, setReceiptOrder] = useState(null);
  const [refundTarget, setRefundTarget] = useState(null);
  const [toast, setToast] = useState({ message: '', type: 'info' });
  const [authError, setAuthError] = useState('');

  async function loadAll() {
    try {
      const [t, o, s] = await Promise.all([
        apiFetch('/api/tables'),
        apiFetch('/api/orders'),
        apiFetch('/api/sessions'),
      ]);
      setTables(t);
      setOrders(o);
      setSessions(s);
      setAuthError('');
    } catch (err) {
      setAuthError(err.message);
    }
  }

  useEffect(() => {
    loadAll();
    const timer = setInterval(loadAll, 5000);
    return () => clearInterval(timer);
  }, []);

  async function markPaid(orderId) {
    try {
      await apiFetch(`/api/orders/${orderId}/pay`, { method: 'POST' });
      setToast({ message: 'Bill marked as PAID', type: 'success' });
      loadAll();
    } catch (err) {
      setToast({ message: err.message, type: 'error' });
    }
  }

  async function confirmRefund() {
    if (!refundTarget) return;
    try {
      await apiFetch(`/api/orders/${refundTarget._id}/refund`, { method: 'POST' });
      setToast({ message: `Order #${refundTarget._id.slice(-5)} refunded`, type: 'success' });
      setRefundTarget(null);
      loadAll();
    } catch (err) {
      setToast({ message: err.message, type: 'error' });
    }
  }

  async function closeSession(sessionId) {
    try {
      await apiFetch(`/api/sessions/${sessionId}/close`, { method: 'POST' });
      setToast({ message: 'Table session closed', type: 'success' });
      loadAll();
    } catch (err) {
      setToast({ message: err.message, type: 'error' });
    }
  }

  const activeSessionFor = (tableNum) =>
    sessions.find((s) => s.tableNumber === tableNum && (s.status === 'OPEN' || s.status === 'PENDING_APPROVAL'));

  const tableOrders = orders.filter((o) => o.tableNumber === selectedTable);
  const unpaidTotal = tableOrders
    .filter((o) => o.status !== 'PAID' && o.status !== 'REFUNDED')
    .reduce((sum, o) => sum + Number(o.total || 0), 0);

  return (
    <div className="pos-shell">
      <Toast message={toast.message} type={toast.type} onClose={() => setToast({ message: '', type: 'info' })} />

      <header className="pos-topbar">
        <BrandLogo dark subtitle="Cashier & POS Terminal" />
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          {user ? (
            <>
              <span style={{ fontSize: '0.88rem' }}>{user.displayName || user.username}</span>
              <button type="button" className="btn-secondary btn-sm" onClick={loadAll}>Sync</button>
              <button type="button" className="btn-ghost btn-sm" style={{ color: '#fff' }} onClick={onLogout}>Sign Out</button>
            </>
          ) : (
            <Link to="/login" className="btn-primary btn-sm" style={{ textDecoration: 'none' }}>Staff Sign In</Link>
          )}
        </div>
      </header>

      {authError ? (
        <div style={{ padding: '2rem', maxWidth: 520, margin: '2rem auto' }}>
          <div className="sk-card">
            <h2>Cashier Sign-In Required</h2>
            <p style={{ color: 'var(--muted)' }}>{authError}</p>
            <Link to="/login" className="btn-primary" style={{ textDecoration: 'none' }}>Go to Staff Login</Link>
          </div>
        </div>
      ) : (
        <div className="pos-grid">
          <section className="sk-card">
            <h2 style={{ marginTop: 0 }}>Floor Table Map</h2>
            <div className="pos-table-map">
              {tables.map((t) => {
                const sess = activeSessionFor(t.tableNumber);
                const statusLabel = !sess
                  ? 'Free'
                  : sess.billRequested
                    ? 'Bill Requested'
                    : sess.status === 'PENDING_APPROVAL'
                      ? 'Pending'
                      : 'Occupied';
                return (
                  <button
                    key={t.tableNumber}
                    type="button"
                    className={`pos-table-tile ${sess ? (sess.billRequested ? 'bill' : 'occupied') : ''} ${
                      selectedTable === t.tableNumber ? 'selected' : ''
                    }`}
                    style={{ color: 'var(--text)' }}
                    onClick={() => setSelectedTable(t.tableNumber)}
                  >
                    <div style={{ fontWeight: 800, fontSize: '1rem' }}>Table {t.tableNumber}</div>
                    <div style={{ fontSize: '0.8rem', color: 'var(--muted)', marginBottom: '0.5rem' }}>{t.label}</div>
                    <span
                      className={`sk-badge ${
                        statusLabel === 'Bill Requested'
                          ? 'sk-badge-warn'
                          : statusLabel === 'Occupied'
                            ? 'sk-badge-ok'
                            : ''
                      }`}
                    >
                      {statusLabel}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="sk-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h2 style={{ marginTop: 0 }}>Table {selectedTable} — Folio</h2>
              {activeSessionFor(selectedTable) && (
                <button
                  type="button"
                  className="btn-secondary btn-sm"
                  onClick={() => closeSession(activeSessionFor(selectedTable).sessionId)}
                >
                  Close Table Session
                </button>
              )}
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'var(--surface-alt)', padding: '0.85rem', borderRadius: 10, marginBottom: '1rem' }}>
              <div>
                <div style={{ fontSize: '0.8rem', color: 'var(--muted)' }}>Open Balance</div>
                <strong style={{ fontSize: '1.3rem' }}>{unpaidTotal.toFixed(0)} ETB</strong>
                {splitWays > 1 && unpaidTotal > 0 && (
                  <div style={{ fontSize: '0.82rem', color: 'var(--primary)' }}>
                    Split {splitWays} ways: <strong>{(unpaidTotal / splitWays).toFixed(0)} ETB</strong> / person
                  </div>
                )}
              </div>
              <div style={{ width: 130 }}>
                <label htmlFor="split-ways" style={{ fontSize: '0.75rem' }}>Split Bill</label>
                <select id="split-ways" style={{ marginBottom: 0 }} value={splitWays} onChange={(e) => setSplitWays(Number(e.target.value))}>
                  <option value={1}>Full Bill</option>
                  <option value={2}>Split 2 ways</option>
                  <option value={3}>Split 3 ways</option>
                  <option value={4}>Split 4 ways</option>
                </select>
              </div>
            </div>

            {tableOrders.length === 0 ? (
              <EmptyState title="No orders for this table" description="Select another table from the floor map." />
            ) : (
              tableOrders.map((o) => (
                <div key={o._id} style={{ borderBottom: '1px solid var(--border)', padding: '0.75rem 0' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <strong>#{o._id.slice(-6).toUpperCase()}</strong>
                    <span className="sk-badge">{o.status}</span>
                  </div>
                  <div style={{ fontSize: '0.86rem', color: 'var(--muted)', margin: '0.3rem 0' }}>
                    {o.items.map((i) => `${i.quantity}× ${i.name}`).join(', ')}
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '0.4rem', flexWrap: 'wrap', gap: '0.4rem' }}>
                    <strong>{Number(o.total).toFixed(0)} ETB</strong>
                    <div style={{ display: 'flex', gap: '0.4rem' }}>
                      <button type="button" className="btn-ghost btn-sm" onClick={() => setReceiptOrder(o)}>Receipt</button>
                      {o.status !== 'PAID' && o.status !== 'REFUNDED' && (
                        <button type="button" className="btn-sm" onClick={() => markPaid(o._id)}>Mark Paid</button>
                      )}
                      {o.status !== 'REFUNDED' && (
                        <button type="button" className="btn-danger btn-sm" onClick={() => setRefundTarget(o)}>Refund</button>
                      )}
                    </div>
                  </div>
                </div>
              ))
            )}
          </section>
        </div>
      )}

      {receiptOrder && (
        <div className="sk-modal-backdrop" role="dialog" aria-modal="true" aria-label="Receipt Preview">
          <div className="sk-modal">
            <div className="pos-receipt">
              <div style={{ textAlign: 'center', marginBottom: '0.75rem' }}>
                <strong>SELAM KITCHEN</strong>
                <div>Addis Ababa · Table {receiptOrder.tableNumber}</div>
                <div>Order #{receiptOrder._id.slice(-6).toUpperCase()}</div>
              </div>
              <hr />
              {receiptOrder.items.map((i, idx) => (
                <div key={idx} style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>{i.quantity}× {i.name}</span>
                  <span>{(i.price * i.quantity).toFixed(0)} ETB</span>
                </div>
              ))}
              <hr />
              <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700 }}>
                <span>TOTAL</span>
                <span>{Number(receiptOrder.total).toFixed(0)} ETB</span>
              </div>
              <div style={{ textAlign: 'center', marginTop: '0.75rem' }}>Status: {receiptOrder.status}</div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', marginTop: '1rem' }}>
              <button type="button" className="btn-ghost" onClick={() => setReceiptOrder(null)}>Close</button>
              <button type="button" onClick={() => window.print()}>Print Receipt</button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(refundTarget)}
        title="Confirm Refund"
        message={refundTarget ? `Issue a full refund of ${refundTarget.total} ETB for order #${refundTarget._id.slice(-6).toUpperCase()}?` : ''}
        confirmLabel="Issue Refund"
        danger
        onConfirm={confirmRefund}
        onCancel={() => setRefundTarget(null)}
      />
    </div>
  );
}
