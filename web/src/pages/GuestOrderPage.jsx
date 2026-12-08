import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { apiFetch } from '../api/client';
import BrandLogo from '../components/BrandLogo';
import DishIllustration from '../components/DishIllustration';
import { Toast, SkeletonCard, EmptyState } from '../components/UiFeedback';

const CATEGORIES = ['All', 'Main', 'Platter', 'Drink', 'Dessert'];
const STEPS = ['PLACED', 'PREPARING', 'READY', 'SERVED'];
const STEP_LABELS = { PLACED: 'Received', PREPARING: 'Preparing', READY: 'Ready', SERVED: 'Served' };

export default function GuestOrderPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const tableParam = id || '1';

  const [tableInfo, setTableInfo] = useState(null);
  const [secureIdor, setSecureIdor] = useState(false);
  const [idorBlockedMsg, setIdorBlockedMsg] = useState('');
  const [guestName, setGuestName] = useState('');
  const [diningSession, setDiningSession] = useState(() => {
    const saved = localStorage.getItem('selam_active_session') || localStorage.getItem(`selam_session_${tableParam}`);
    return saved ? JSON.parse(saved) : null;
  });

  const [view, setView] = useState('menu'); // 'menu' | 'orders' | 'bill' | 'thanks'
  const [menu, setMenu] = useState([]);
  const [menuLoading, setMenuLoading] = useState(true);
  const [category, setCategory] = useState('All');
  const [search, setSearch] = useState('');
  const [selectedDish, setSelectedDish] = useState(null);
  const [spiceOpt, setSpiceOpt] = useState('Medium');
  const [qtyOpt, setQtyOpt] = useState(1);

  const [cart, setCart] = useState([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [note, setNote] = useState('');
  const [orders, setOrders] = useState([]);
  const [paymentMethod, setPaymentMethod] = useState('Telebirr');
  const [rating, setRating] = useState(5);
  const [feedbackComment, setFeedbackComment] = useState('');
  const [toast, setToast] = useState({ message: '', type: 'info' });

  useEffect(() => {
    Promise.all([apiFetch('/api/tables'), apiFetch('/api/config/switches').catch(() => ({}))])
      .then(([list, sw]) => {
        const isSecIdor = Boolean(sw?.SECURE_IDOR);
        setSecureIdor(isSecIdor);
        const match = list.find((t) => String(t.tableNumber) === String(tableParam) || t.uuid === tableParam);
        setTableInfo(match || { tableNumber: tableParam, label: `Table ${tableParam}` });
        setIdorBlockedMsg('');

        if (isSecIdor && match) {
          // If guest already has an active session for another table, block switching tables (do NOT redirect)
          if (
            diningSession &&
            (diningSession.status === 'OPEN' || diningSession.status === 'PENDING_APPROVAL') &&
            diningSession.tableUuid !== match.uuid
          ) {
            setIdorBlockedMsg(
              `Access Denied (403): Your dining session is bound to Table ${diningSession.tableNumber}, not Table ${match.tableNumber}.`
            );
            return;
          }
          // Otherwise, if visiting a sequential URL (/table/1) with no active session, switch URL to the table's UUID
          if (/^\d+$/.test(String(tableParam))) {
            navigate(`/table/${match.uuid}`, { replace: true });
            return;
          }
        }
      })
      .catch(() => setTableInfo({ tableNumber: tableParam, label: `Table ${tableParam}` }));
  }, [tableParam]);

  useEffect(() => {
    loadMenu('');
  }, []);

  // Poll session status while PENDING_APPROVAL or OPEN
  useEffect(() => {
    if (!diningSession?.sessionId) return;
    const poll = setInterval(async () => {
      try {
        const st = await apiFetch(`/api/sessions/${diningSession.sessionId}/status`);
        if (st.status !== diningSession.status) {
          const updated = { ...diningSession, status: st.status };
          setDiningSession(updated);
          localStorage.setItem(`selam_session_${tableParam}`, JSON.stringify(updated));
          if (st.status === 'OPEN') {
            setToast({ message: 'Welcome! Your table has been approved.', type: 'success' });
          }
        }
      } catch {
        // ignore transient poll errors
      }
    }, 2500);
    return () => clearInterval(poll);
  }, [diningSession, tableParam]);

  // Poll orders when viewing orders or bill
  useEffect(() => {
    if (!diningSession || diningSession.status !== 'OPEN') return;
    loadTableOrders();
    const timer = setInterval(loadTableOrders, 4000);
    return () => clearInterval(timer);
  }, [diningSession?.sessionId, diningSession?.status, tableParam]);

  async function loadMenu(q) {
    setMenuLoading(true);
    try {
      const qs = q ? `?name=${encodeURIComponent(q)}` : '';
      const data = await apiFetch(`/api/menu${qs}`);
      setMenu(data);
    } catch (err) {
      setToast({ message: err.message, type: 'error' });
    } finally {
      setMenuLoading(false);
    }
  }

  async function handleStartDining(e) {
    e.preventDefault();
    try {
      const scanTarget = secureIdor && tableInfo?.uuid ? tableInfo.uuid : tableParam;
      const data = await apiFetch('/api/sessions/scan', {
        method: 'POST',
        body: JSON.stringify({ tableId: scanTarget, guestName: guestName || 'Guest' }),
      });
      setDiningSession(data);
      localStorage.setItem('selam_active_session', JSON.stringify(data));
      localStorage.setItem(`selam_session_${tableParam}`, JSON.stringify(data));
      if (data.status === 'OPEN') {
        setToast({ message: 'Table ready! Browse our menu below.', type: 'success' });
      }
    } catch (err) {
      setToast({ message: err.message, type: 'error' });
    }
  }

  async function loadTableOrders() {
    if (!diningSession) return;
    try {
      const data = await apiFetch(`/api/tables/${encodeURIComponent(tableParam)}/orders`, {
        headers: {
          'X-Dining-Session': diningSession.sessionId,
          'X-Guest-Token': diningSession.guestToken,
        },
      });
      setOrders(data.orders || []);
    } catch (err) {
      if (err.status === 403) {
        setDiningSession((prev) => (prev ? { ...prev, status: 'CLOSED' } : null));
      }
    }
  }

  function addItemFromModal() {
    if (!selectedDish) return;
    const label = selectedDish.category === 'Main' ? `${selectedDish.name} (${spiceOpt})` : selectedDish.name;
    setCart((prev) => {
      const existing = prev.find((c) => c.menuItemId === selectedDish._id && c.name === label);
      if (existing) {
        return prev.map((c) =>
          c.menuItemId === selectedDish._id && c.name === label ? { ...c, quantity: c.quantity + qtyOpt } : c
        );
      }
      return [...prev, { menuItemId: selectedDish._id, name: label, price: selectedDish.price, quantity: qtyOpt }];
    });
    setToast({ message: `Added ${qtyOpt}× ${selectedDish.name} to your order`, type: 'success' });
    setSelectedDish(null);
    setQtyOpt(1);
  }

  async function handlePlaceOrder(e) {
    e.preventDefault();
    const total = cart.reduce((s, i) => s + i.price * i.quantity, 0);
    try {
      await apiFetch('/api/orders', {
        method: 'POST',
        headers: {
          'X-Dining-Session': diningSession.sessionId,
          'X-Guest-Token': diningSession.guestToken,
        },
        body: JSON.stringify({
          tableNumber: diningSession.tableNumber,
          sessionId: diningSession.sessionId,
          items: cart,
          total,
          note,
        }),
      });
      setCart([]);
      setNote('');
      setCartOpen(false);
      setView('orders');
      setToast({ message: 'Order sent to the kitchen!', type: 'success' });
      loadTableOrders();
    } catch (err) {
      setToast({ message: err.message, type: 'error' });
    }
  }

  async function handlePayBill() {
    try {
      await apiFetch(`/api/sessions/${diningSession.sessionId}/request-bill`, { method: 'POST' });
      setView('thanks');
      setToast({ message: `Payment submitted via ${paymentMethod}. Thank you!`, type: 'success' });
    } catch (err) {
      setToast({ message: err.message, type: 'error' });
    }
  }

  async function handleSubmitFeedback(e) {
    e.preventDefault();
    try {
      await apiFetch(`/api/sessions/${diningSession.sessionId}/feedback`, {
        method: 'POST',
        body: JSON.stringify({ rating, comment: feedbackComment }),
      });
      localStorage.removeItem(`selam_session_${tableParam}`);
      setToast({ message: 'Thank you for dining with Selam Kitchen!', type: 'success' });
    } catch (err) {
      setToast({ message: err.message, type: 'error' });
    }
  }

  const filteredMenu = menu.filter((m) => category === 'All' || m.category === category);
  const cartTotal = cart.reduce((s, i) => s + i.price * i.quantity, 0);
  const cartCount = cart.reduce((s, i) => s + i.quantity, 0);
  const billTotal = orders.reduce((s, o) => s + Number(o.total || 0), 0);

  return (
    <div className="guest-shell">
      <Toast message={toast.message} type={toast.type} onClose={() => setToast({ message: '', type: 'info' })} />

      <header className="guest-header">
        <BrandLogo subtitle={tableInfo?.label || `Table ${tableParam}`} />
        {diningSession?.status === 'OPEN' && (
          <div style={{ display: 'flex', gap: '0.4rem' }}>
            <button type="button" className={`btn-sm ${view === 'menu' ? 'btn-primary' : 'btn-ghost'}`} onClick={() => setView('menu')}>
              Menu
            </button>
            <button type="button" className={`btn-sm ${view === 'orders' ? 'btn-primary' : 'btn-ghost'}`} onClick={() => setView('orders')}>
              Orders ({orders.length})
            </button>
            <button type="button" className={`btn-sm ${view === 'bill' ? 'btn-primary' : 'btn-ghost'}`} onClick={() => setView('bill')}>
              Bill
            </button>
          </div>
        )}
      </header>

      <main className="guest-main">
        {idorBlockedMsg && (
          <div className="sk-card" style={{ borderColor: 'var(--danger)', background: '#fef2f2' }}>
            <h2 style={{ color: 'var(--danger)', marginTop: 0 }}>Access Denied</h2>
            <p>{idorBlockedMsg}</p>
            {diningSession && (
              <button type="button" onClick={() => navigate(`/table/${diningSession.tableUuid || diningSession.tableNumber}`)}>
                Return to My Table
              </button>
            )}
          </div>
        )}

        {!idorBlockedMsg && !diningSession && (
          <div className="guest-hero">
            <span className="sk-badge sk-badge-sig" style={{ marginBottom: '0.6rem' }}>
              {tableInfo?.label || `Table ${tableParam}`}
            </span>
            <h1 style={{ margin: '0.25rem 0 0.5rem', fontSize: '1.65rem' }}>
              Welcome to Table {tableInfo?.tableNumber || tableParam}
            </h1>
            <p style={{ opacity: 0.9, marginBottom: '1.25rem' }}>
              Authentic Ethiopian dishes prepared fresh to order. Start a dining session to browse the menu and order from your table.
            </p>
            <form onSubmit={handleStartDining}>
              <label htmlFor="guest-name" style={{ color: '#f6e7d8' }}>Your Name (optional)</label>
              <input
                id="guest-name"
                value={guestName}
                onChange={(e) => setGuestName(e.target.value)}
                placeholder="e.g., Hanna"
              />
              <button type="submit" style={{ width: '100%', padding: '0.8rem' }}>
                Request to Start Dining
              </button>
            </form>
          </div>
        )}

        {diningSession?.status === 'PENDING_APPROVAL' && (
          <div className="sk-card" style={{ textAlign: 'center', padding: '2.25rem 1.25rem' }}>
            <div style={{ fontSize: '2.4rem', marginBottom: '0.5rem' }}>⏳</div>
            <h2>Waiting for Host Approval</h2>
            <p style={{ color: 'var(--muted)' }}>
              Our team has received your request for <strong>{tableInfo?.label}</strong>. Your menu will open automatically as soon as a server confirms your table.
            </p>
            <span className="sk-badge sk-badge-warn">Session Pending</span>
          </div>
        )}

        {(diningSession?.status === 'BILL_SETTLED' || diningSession?.status === 'CLOSED') && view !== 'thanks' && (
          <div className="sk-card" style={{ textAlign: 'center', padding: '2rem 1.25rem' }}>
            <h2>Dining Session Ended</h2>
            <p style={{ color: 'var(--muted)' }}>
              This table session has been settled or closed. Scan the table QR code again to start a new visit.
            </p>
            <button
              type="button"
              onClick={() => {
                localStorage.removeItem('selam_active_session');
                localStorage.removeItem(`selam_session_${tableParam}`);
                setDiningSession(null);
                setOrders([]);
                setView('menu');
              }}
            >
              Start New Visit
            </button>
          </div>
        )}

        {diningSession?.status === 'OPEN' && view === 'menu' && (
          <>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                loadMenu(search);
              }}
              style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.75rem' }}
            >
              <input
                aria-label="Search menu dishes"
                style={{ marginBottom: 0 }}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search Doro Wat, Kitfo, coffee..."
              />
              <button type="submit">Search</button>
            </form>

            <div className="guest-cats" role="tablist" aria-label="Menu categories">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  role="tab"
                  aria-selected={category === cat}
                  className={`guest-cat-pill ${category === cat ? 'active' : ''}`}
                  onClick={() => setCategory(cat)}
                >
                  {cat}
                </button>
              ))}
            </div>

            {menuLoading ? (
              <div className="guest-menu-grid">
                <SkeletonCard />
                <SkeletonCard />
                <SkeletonCard />
              </div>
            ) : filteredMenu.length === 0 ? (
              <EmptyState title="No dishes match your search" description="Try another category or clear your search." />
            ) : (
              <div className="guest-menu-grid">
                {filteredMenu.map((item) => (
                  <article className="sk-dish-card" key={item._id}>
                    <DishIllustration name={item.name} category={item.category} imageUrl={item.imageUrl} />
                    <div className="sk-dish-body">
                      <div>
                        <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap', marginBottom: '0.35rem' }}>
                          {(item.dietaryTags || []).map((tag) => (
                            <span
                              key={tag}
                              className={`sk-badge ${
                                tag === 'Spicy' ? 'sk-badge-spicy' : tag === 'Vegan' ? 'sk-badge-vegan' : 'sk-badge-sig'
                              }`}
                            >
                              {tag}
                            </span>
                          ))}
                        </div>
                        <h3 style={{ margin: '0.2rem 0', fontSize: '1.05rem' }}>{item.name}</h3>
                        <p style={{ fontSize: '0.84rem', color: 'var(--muted)', margin: '0 0 0.75rem' }}>{item.description}</p>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <strong>{item.price} ETB</strong>
                        <button type="button" className="btn-sm" onClick={() => setSelectedDish(item)}>
                          Select
                        </button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </>
        )}

        {diningSession?.status === 'OPEN' && view === 'orders' && (
          <div>
            <h2>Live Order Tracker</h2>
            {orders.length === 0 ? (
              <EmptyState
                title="No orders placed yet"
                description="Explore the menu and send your first order to the kitchen."
                action={<button type="button" onClick={() => setView('menu')}>Browse Menu</button>}
              />
            ) : (
              orders.map((o) => {
                const idx = Math.max(0, STEPS.indexOf(o.status));
                return (
                  <div className="sk-card" key={o._id}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <strong>Order #{o._id.slice(-5).toUpperCase()}</strong>
                      <span>{Number(o.total).toFixed(0)} ETB</span>
                    </div>
                    <p style={{ fontSize: '0.88rem', color: 'var(--muted)', margin: '0.35rem 0' }}>
                      {o.items.map((i) => `${i.quantity}× ${i.name}`).join(', ')}
                    </p>
                    {o.note && <p style={{ fontSize: '0.84rem', fontStyle: 'italic' }}>Note: {o.note}</p>}
                    <div className="sk-stepper">
                      {STEPS.map((st, sIdx) => (
                        <div key={st} className={`sk-step ${sIdx < idx ? 'done' : sIdx === idx ? 'active' : ''}`}>
                          {STEP_LABELS[st]}
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {diningSession?.status === 'OPEN' && view === 'bill' && (
          <div className="sk-card">
            <h2>Your Table Bill</h2>
            {orders.length === 0 ? (
              <p style={{ color: 'var(--muted)' }}>No items on your bill yet.</p>
            ) : (
              <>
                <table>
                  <thead>
                    <tr>
                      <th>Items</th>
                      <th>Status</th>
                      <th>Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {orders.map((o) => (
                      <tr key={o._id}>
                        <td>{o.items.map((i) => `${i.quantity}× ${i.name}`).join(', ')}</td>
                        <td><span className="sk-badge">{o.status}</span></td>
                        <td>{Number(o.total).toFixed(0)} ETB</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '1rem', fontSize: '1.15rem' }}>
                  <strong>Total Due</strong>
                  <strong>{billTotal.toFixed(0)} ETB</strong>
                </div>
                <div style={{ marginTop: '1rem' }}>
                  <label htmlFor="pay-method">Payment Method</label>
                  <select id="pay-method" value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)}>
                    <option value="Telebirr">Telebirr Mobile Pay</option>
                    <option value="Card">Debit / Credit Card</option>
                    <option value="Cash">Cash at Table</option>
                  </select>
                  <button type="button" style={{ width: '100%' }} onClick={handlePayBill}>
                    Request Bill &amp; Pay ({billTotal.toFixed(0)} ETB)
                  </button>
                </div>
              </>
            )}
          </div>
        )}

        {view === 'thanks' && (
          <div className="sk-card" style={{ textAlign: 'center' }}>
            <div style={{ fontSize: '2.5rem' }}>☕</div>
            <h2>Ameseginalehu! Thank You</h2>
            <p style={{ color: 'var(--muted)' }}>
              Your payment request via <strong>{paymentMethod}</strong> has been sent to our cashier. We hope you enjoyed Selam Kitchen!
            </p>
            <form onSubmit={handleSubmitFeedback} style={{ textAlign: 'left', marginTop: '1rem' }}>
              <label htmlFor="rating">How was your experience?</label>
              <select id="rating" value={rating} onChange={(e) => setRating(Number(e.target.value))}>
                <option value={5}>★★★★★ Excellent (5)</option>
                <option value={4}>★★★★☆ Great (4)</option>
                <option value={3}>★★★☆☆ Good (3)</option>
                <option value={2}>★★☆☆☆ Fair (2)</option>
                <option value={1}>★☆☆☆☆ Poor (1)</option>
              </select>
              <label htmlFor="fb-comment">Feedback (optional)</label>
              <textarea
                id="fb-comment"
                rows={3}
                value={feedbackComment}
                onChange={(e) => setFeedbackComment(e.target.value)}
                placeholder="Tell us about your meal..."
              />
              <button type="submit" style={{ width: '100%' }}>Submit Feedback</button>
            </form>
          </div>
        )}
      </main>

      {diningSession?.status === 'OPEN' && cart.length > 0 && (
        <div className="guest-cart-bar">
          <div className="guest-cart-inner">
            <div>
              <strong>{cartCount} item{cartCount > 1 ? 's' : ''}</strong> · {cartTotal.toFixed(0)} ETB
            </div>
            <button type="button" style={{ background: 'var(--accent)', color: '#2b1d14' }} onClick={() => setCartOpen(true)}>
              Review &amp; Order
            </button>
          </div>
        </div>
      )}

      {selectedDish && (
        <div className="sk-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="dish-modal-title">
          <div className="sk-modal">
            <h3 id="dish-modal-title" style={{ marginTop: 0 }}>{selectedDish.name}</h3>
            <p style={{ color: 'var(--muted)', fontSize: '0.9rem' }}>{selectedDish.description}</p>
            {selectedDish.category === 'Main' && (
              <>
                <label htmlFor="spice-opt">Spice Level</label>
                <select id="spice-opt" value={spiceOpt} onChange={(e) => setSpiceOpt(e.target.value)}>
                  <option value="Mild">Mild</option>
                  <option value="Medium">Medium (Traditional)</option>
                  <option value="Extra Spicy">Extra Spicy (Berbere+)</option>
                </select>
              </>
            )}
            <label htmlFor="qty-opt">Quantity</label>
            <input id="qty-opt" type="number" min="1" max="20" value={qtyOpt} onChange={(e) => setQtyOpt(Number(e.target.value))} />
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.6rem' }}>
              <button type="button" className="btn-ghost" onClick={() => setSelectedDish(null)}>Cancel</button>
              <button type="button" onClick={addItemFromModal}>Add · {(selectedDish.price * qtyOpt).toFixed(0)} ETB</button>
            </div>
          </div>
        </div>
      )}

      {cartOpen && (
        <div className="sk-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="cart-modal-title">
          <div className="sk-modal">
            <h3 id="cart-modal-title" style={{ marginTop: 0 }}>Your Order</h3>
            <ul style={{ paddingLeft: '1.1rem' }}>
              {cart.map((c, idx) => (
                <li key={idx} style={{ marginBottom: '0.35rem' }}>
                  {c.quantity}× {c.name} — <strong>{(c.price * c.quantity).toFixed(0)} ETB</strong>
                </li>
              ))}
            </ul>
            <p><strong>Total: {cartTotal.toFixed(0)} ETB</strong></p>
            <form onSubmit={handlePlaceOrder}>
              <label htmlFor="kitchen-note">Note to Kitchen</label>
              <textarea
                id="kitchen-note"
                rows={2}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Allergies, extra injera, serving order..."
              />
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.6rem' }}>
                <button type="button" className="btn-ghost" onClick={() => setCartOpen(false)}>Back</button>
                <button type="submit">Send to Kitchen</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
