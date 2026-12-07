import React, { useEffect, useState } from 'react';
import { apiFetch } from '../api/client';

export default function CashierPage() {
  const [orders, setOrders] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  async function loadData() {
    setErr('');
    try {
      const [ordData, sessData] = await Promise.all([apiFetch('/api/orders'), apiFetch('/api/sessions')]);
      setOrders(ordData);
      setSessions(sessData);
    } catch (error) {
      setErr(error.message);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  async function markPaid(id) {
    try {
      await apiFetch(`/api/orders/${id}/pay`, { method: 'POST' });
      setMsg(`Order ${id.slice(-6)} marked PAID`);
      loadData();
    } catch (error) {
      setErr(error.message);
    }
  }

  async function refundOrder(id) {
    try {
      await apiFetch(`/api/orders/${id}/refund`, { method: 'POST' });
      setMsg(`Order ${id.slice(-6)} REFUNDED`);
      loadData();
    } catch (error) {
      setErr(error.message);
    }
  }

  async function closeSession(sessionId) {
    try {
      await apiFetch(`/api/sessions/${sessionId}/close`, { method: 'POST' });
      setMsg(`Session ${sessionId.slice(0, 8)} force-closed`);
      loadData();
    } catch (error) {
      setErr(error.message);
    }
  }

  return (
    <div>
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h2>Cashier &amp; Billing Screen</h2>
          <button onClick={loadData}>Refresh</button>
        </div>
        {msg && <p style={{ color: 'var(--success)' }}>{msg}</p>}
        {err && <p style={{ color: 'var(--danger)' }}>{err}</p>}
      </div>

      <div className="card">
        <h3>Bills &amp; Refunds</h3>
        <table>
          <thead>
            <tr>
              <th>Order ID</th>
              <th>Table</th>
              <th>Total</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {orders.map((o) => (
              <tr key={o._id}>
                <td>
                  <code>{o._id}</code>
                </td>
                <td>Table {o.tableNumber}</td>
                <td>${Number(o.total).toFixed(2)}</td>
                <td>
                  <span className="badge">{o.status}</span>
                </td>
                <td style={{ display: 'flex', gap: '0.4rem' }}>
                  <button onClick={() => markPaid(o._id)}>Mark Paid</button>
                  <button className="danger" onClick={() => refundOrder(o._id)}>
                    Refund
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="card">
        <h3>Active Dining Sessions</h3>
        <table>
          <thead>
            <tr>
              <th>Table</th>
              <th>Session ID</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {sessions.map((s) => (
              <tr key={s.sessionId}>
                <td>Table {s.tableNumber}</td>
                <td>
                  <code>{s.sessionId}</code>
                </td>
                <td>
                  <span className="badge">{s.status}</span>
                </td>
                <td>
                  {s.status !== 'CLOSED' && (
                    <button className="secondary" onClick={() => closeSession(s.sessionId)}>
                      Force Close
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
