import React, { useEffect, useState } from 'react';
import { apiFetch } from '../api/client';

export default function KitchenPage({ switches }) {
  const [orders, setOrders] = useState([]);
  const [sessions, setSessions] = useState([]);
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

  async function updateStatus(id, status) {
    try {
      await apiFetch(`/api/orders/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      loadData();
    } catch (error) {
      setErr(error.message);
    }
  }

  async function approveSession(sessionId) {
    try {
      await apiFetch(`/api/sessions/${sessionId}/approve`, { method: 'POST' });
      loadData();
    } catch (error) {
      setErr(error.message);
    }
  }

  return (
    <div>
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h2>Kitchen Display Screen</h2>
          <button onClick={loadData}>Refresh</button>
        </div>
        {err && <p style={{ color: 'var(--danger)' }}>{err}</p>}
      </div>

      <div className="card">
        <h3>Pending Dining Sessions (QR Approval)</h3>
        <table>
          <thead>
            <tr>
              <th>Table</th>
              <th>Guest</th>
              <th>Session ID</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {sessions
              .filter((s) => s.status === 'PENDING_APPROVAL' || s.status === 'OPEN')
              .map((s) => (
                <tr key={s.sessionId}>
                  <td>Table {s.tableNumber}</td>
                  <td>{s.guestName}</td>
                  <td>
                    <code>{s.sessionId.slice(0, 8)}...</code>
                  </td>
                  <td>
                    <span className="badge">{s.status}</span>
                  </td>
                  <td>
                    {s.status === 'PENDING_APPROVAL' && (
                      <button onClick={() => approveSession(s.sessionId)}>Approve Table</button>
                    )}
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>

      <div className="card">
        <h3>Incoming Orders</h3>
        <table>
          <thead>
            <tr>
              <th>Table</th>
              <th>Items</th>
              <th>Note to Kitchen</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {orders.map((o) => (
              <tr key={o._id}>
                <td>Table {o.tableNumber}</td>
                <td>{o.items.map((i) => `${i.quantity}x ${i.name}`).join(', ')}</td>
                <td>
                  {!switches?.SECURE_XSS ? (
                    // VULNERABLE (A05): Renders untrusted note to kitchen with dangerouslySetInnerHTML (Stored XSS).
                    <span dangerouslySetInnerHTML={{ __html: o.note || '' }} />
                  ) : (
                    // SECURE (A05): Renders note as plain text so React escapes HTML/JS.
                    <span>{o.note || ''}</span>
                  )}
                </td>
                <td>
                  <span className="badge">{o.status}</span>
                </td>
                <td style={{ display: 'flex', gap: '0.4rem' }}>
                  <button onClick={() => updateStatus(o._id, 'PREPARING')}>Preparing</button>
                  <button className="secondary" onClick={() => updateStatus(o._id, 'READY')}>
                    Ready
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
