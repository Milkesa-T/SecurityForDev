import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { apiFetch } from '../api/client';

export default function GuestOrderPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const tableParam = id || '1';

  const [tables, setTables] = useState([]);
  const [menu, setMenu] = useState([]);
  const [search, setSearch] = useState('');
  const [cart, setCart] = useState([]);
  const [note, setNote] = useState('');
  const [guestName, setGuestName] = useState('Guest');
  const [diningSession, setDiningSession] = useState(() => {
    const saved = localStorage.getItem('tabletap_dining_session');
    return saved ? JSON.parse(saved) : null;
  });
  const [tableOrders, setTableOrders] = useState([]);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    apiFetch('/api/tables').then(setTables).catch(() => {});
    loadMenu('');
  }, []);

  async function loadMenu(q) {
    try {
      const qs = q ? `?name=${encodeURIComponent(q)}` : '';
      const data = await apiFetch(`/api/menu${qs}`);
      setMenu(data);
    } catch (err) {
      setErrorMsg(err.message);
    }
  }

  async function handleScanQr() {
    setErrorMsg('');
    setStatusMsg('');
    try {
      const data = await apiFetch('/api/sessions/scan', {
        method: 'POST',
        body: JSON.stringify({ tableId: tableParam, guestName }),
      });
      setDiningSession(data);
      localStorage.setItem('tabletap_dining_session', JSON.stringify(data));
      setStatusMsg(`QR scanned! Session ${data.sessionId.slice(0, 8)}... is ${data.status}`);
    } catch (err) {
      setErrorMsg(err.message);
    }
  }

  function addToCart(item) {
    setCart((prev) => {
      const existing = prev.find((c) => c.menuItemId === item._id);
      if (existing) {
        return prev.map((c) => (c.menuItemId === item._id ? { ...c, quantity: c.quantity + 1 } : c));
      }
      return [...prev, { menuItemId: item._id, name: item.name, price: item.price, quantity: 1 }];
    });
  }

  async function placeOrder(e) {
    e.preventDefault();
    setErrorMsg('');
    setStatusMsg('');
    const total = cart.reduce((sum, i) => sum + i.price * i.quantity, 0);
    const headers = {};
    if (diningSession) {
      headers['X-Dining-Session'] = diningSession.sessionId;
      headers['X-Guest-Token'] = diningSession.guestToken;
    }

    try {
      const res = await apiFetch('/api/orders', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          tableNumber: diningSession?.tableNumber || Number(tableParam) || 1,
          sessionId: diningSession?.sessionId,
          items: cart,
          total,
          note,
        }),
      });
      setCart([]);
      setNote('');
      setStatusMsg(`Order placed! Status: ${res.order.status}`);
      loadTableOrders();
    } catch (err) {
      setErrorMsg(err.message);
    }
  }

  async function loadTableOrders() {
    setErrorMsg('');
    const headers = {};
    if (diningSession) {
      headers['X-Dining-Session'] = diningSession.sessionId;
      headers['X-Guest-Token'] = diningSession.guestToken;
    }
    try {
      const data = await apiFetch(`/api/tables/${encodeURIComponent(tableParam)}/orders`, { headers });
      setTableOrders(data.orders || []);
    } catch (err) {
      setTableOrders([]);
      setErrorMsg(err.message);
    }
  }

  const cartTotal = cart.reduce((sum, i) => sum + i.price * i.quantity, 0);

  return (
    <div>
      <div className="card">
        <h2>QR Table Ordering — Table {tableParam}</h2>
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '0.75rem' }}>
          {tables.map((t) => (
            <button
              key={t.tableNumber}
              className={String(t.tableNumber) === String(tableParam) ? '' : 'secondary'}
              onClick={() => navigate(`/table/${t.tableNumber}`)}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
          <input
            style={{ maxWidth: 220, marginBottom: 0 }}
            value={guestName}
            onChange={(e) => setGuestName(e.target.value)}
            placeholder="Your name"
          />
          <button onClick={handleScanQr}>Scan QR &amp; Start Dining Session</button>
          <button className="secondary" onClick={loadTableOrders}>
            View Table Orders &amp; Bill
          </button>
        </div>

        {diningSession && (
          <p style={{ marginTop: '0.6rem', fontSize: '0.88rem' }}>
            Active Dining Session: <code>{diningSession.sessionId}</code> | Table {diningSession.tableNumber} | Status:{' '}
            <span className="badge">{diningSession.status}</span>
          </p>
        )}
        {statusMsg && <p style={{ color: 'var(--success)', fontWeight: 600 }}>{statusMsg}</p>}
        {errorMsg && <p style={{ color: 'var(--danger)', fontWeight: 600 }}>{errorMsg}</p>}
      </div>

      <div className="card">
        <h3>Ethiopian Menu</h3>
        <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1rem' }}>
          <input
            style={{ marginBottom: 0 }}
            placeholder="Search menu (e.g. Doro Wat)..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <button onClick={() => loadMenu(search)}>Search</button>
        </div>
        <div className="grid">
          {menu.map((item) => (
            <div className="card" key={item._id} style={{ marginBottom: 0 }}>
              <span className="badge">{item.category}</span>
              <h4 style={{ margin: '0.4rem 0' }}>{item.name}</h4>
              <p style={{ fontSize: '0.85rem', color: 'var(--muted)' }}>{item.description}</p>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <strong>${item.price.toFixed(2)}</strong>
                <button onClick={() => addToCart(item)}>Add</button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {cart.length > 0 && (
        <div className="card">
          <h3>Your Order</h3>
          <ul>
            {cart.map((c) => (
              <li key={c.menuItemId}>
                {c.quantity}x {c.name} — ${(c.price * c.quantity).toFixed(2)}
              </li>
            ))}
          </ul>
          <p>
            <strong>Total: ${cartTotal.toFixed(2)}</strong>
          </p>
          <form onSubmit={placeOrder}>
            <label>Note to Kitchen (e.g., spice level, allergies):</label>
            <input
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Extra injera, medium spice..."
            />
            <button type="submit">Place Order</button>
          </form>
        </div>
      )}

      {tableOrders.length > 0 && (
        <div className="card">
          <h3>Table Orders &amp; Bill</h3>
          <table>
            <thead>
              <tr>
                <th>Order ID</th>
                <th>Items</th>
                <th>Note</th>
                <th>Total</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {tableOrders.map((o) => (
                <tr key={o._id}>
                  <td>
                    <code>{o._id.slice(-6)}</code>
                  </td>
                  <td>{o.items.map((i) => `${i.quantity}x ${i.name}`).join(', ')}</td>
                  <td>{o.note}</td>
                  <td>${Number(o.total).toFixed(2)}</td>
                  <td>
                    <span className="badge">{o.status}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
