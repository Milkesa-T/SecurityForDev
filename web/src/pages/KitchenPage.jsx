import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiFetch } from '../api/client';
import BrandLogo from '../components/BrandLogo';
import { Toast, EmptyState } from '../components/UiFeedback';

function elapsedMinutes(createdAt) {
  return Math.floor((Date.now() - new Date(createdAt).getTime()) / 60000);
}

function formatTimer(createdAt) {
  const sec = Math.max(0, Math.floor((Date.now() - new Date(createdAt).getTime()) / 1000));
  const m = String(Math.floor(sec / 60)).padStart(2, '0');
  const s = String(sec % 60).padStart(2, '0');
  return `${m}:${s}`;
}

export default function KitchenPage({ switches, user, onLogout }) {
  const [orders, setOrders] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [nowTick, setNowTick] = useState(Date.now());
  const [toast, setToast] = useState({ message: '', type: 'info' });
  const [authError, setAuthError] = useState('');

  async function loadData() {
    try {
      const [ordData, sessData] = await Promise.all([apiFetch('/api/orders'), apiFetch('/api/sessions')]);
      setOrders(ordData);
      setSessions(sessData);
      setAuthError('');
    } catch (err) {
      setAuthError(err.message);
    }
  }

  useEffect(() => {
    loadData();
    const poll = setInterval(loadData, 4000);
    const tick = setInterval(() => setNowTick(Date.now()), 1000);
    return () => {
      clearInterval(poll);
      clearInterval(tick);
    };
  }, []);

  async function bumpOrder(id, nextStatus) {
    try {
      await apiFetch(`/api/orders/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });
      setToast({ message: `Ticket bumped to ${nextStatus}`, type: 'success' });
      loadData();
    } catch (err) {
      setToast({ message: err.message, type: 'error' });
    }
  }

  async function approveSession(sessionId) {
    try {
      await apiFetch(`/api/sessions/${sessionId}/approve`, { method: 'POST' });
      setToast({ message: 'Table session approved', type: 'success' });
      loadData();
    } catch (err) {
      setToast({ message: err.message, type: 'error' });
    }
  }

  const pendingSessions = sessions.filter((s) => s.status === 'PENDING_APPROVAL');
  const cols = [
    { key: 'PLACED', title: 'New Orders', next: 'PREPARING', btnLabel: 'Start Preparing' },
    { key: 'PREPARING', title: 'Preparing', next: 'READY', btnLabel: 'Mark Ready' },
    { key: 'READY', title: 'Ready to Serve', next: 'SERVED', btnLabel: 'Bump / Served' },
  ];

  return (
    <div className="kds-shell" data-tick={nowTick}>
      <Toast message={toast.message} type={toast.type} onClose={() => setToast({ message: '', type: 'info' })} />

      <header className="kds-topbar">
        <BrandLogo dark subtitle="Kitchen Display System" />
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
          <span className="sk-badge">{new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
          {user ? (
            <>
              <span style={{ fontSize: '0.88rem', opacity: 0.85 }}>{user.displayName || user.username}</span>
              <button type="button" className="btn-secondary btn-sm" onClick={loadData}>Refresh</button>
              <button type="button" className="btn-ghost btn-sm" style={{ color: '#faf6f0' }} onClick={onLogout}>Sign Out</button>
            </>
          ) : (
            <Link to="/login" className="btn-primary btn-sm" style={{ textDecoration: 'none' }}>Staff Sign In</Link>
          )}
        </div>
      </header>

      {authError ? (
        <div style={{ padding: '2rem', maxWidth: 520, margin: '2rem auto' }}>
          <div className="sk-card" style={{ color: 'var(--text)' }}>
            <h2>Kitchen Sign-In Required</h2>
            <p style={{ color: 'var(--muted)' }}>{authError}</p>
            <Link to="/login" className="btn-primary" style={{ textDecoration: 'none' }}>Go to Staff Login</Link>
          </div>
        </div>
      ) : (
        <>
          {pendingSessions.length > 0 && (
            <div style={{ background: '#3a2414', padding: '0.65rem 1.25rem', display: 'flex', gap: '0.75rem', alignItems: 'center', flexWrap: 'wrap' }}>
              <strong>Table Requests ({pendingSessions.length}):</strong>
              {pendingSessions.map((s) => (
                <button key={s.sessionId} type="button" className="btn-sm" onClick={() => approveSession(s.sessionId)}>
                  Approve Table {s.tableNumber} ({s.guestName})
                </button>
              ))}
            </div>
          )}

          <div className="kds-board">
            {cols.map((col) => {
              const items = orders.filter((o) => o.status === col.key);
              return (
                <section className="kds-col" key={col.key} aria-label={col.title}>
                  <div className="kds-col-header">
                    <span>{col.title}</span>
                    <span className="sk-badge">{items.length}</span>
                  </div>
                  {items.length === 0 ? (
                    <div style={{ opacity: 0.55, textAlign: 'center', padding: '2rem 0.5rem' }}>No tickets</div>
                  ) : (
                    items.map((o) => {
                      const mins = elapsedMinutes(o.createdAt);
                      const isLate = mins >= 8;
                      return (
                        <article key={o._id} className={`kds-ticket ${isLate ? 'late' : ''}`}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem' }}>
                            <strong style={{ fontSize: '1.05rem' }}>Table {o.tableNumber}</strong>
                            <span className={`sk-badge ${isLate ? 'sk-badge-danger' : 'sk-badge-warn'}`}>
                              ⏱ {formatTimer(o.createdAt)}
                            </span>
                          </div>
                          <ul style={{ margin: '0.4rem 0', paddingLeft: '1.1rem', fontSize: '0.92rem' }}>
                            {o.items.map((i, idx) => (
                              <li key={idx}><strong>{i.quantity}×</strong> {i.name}</li>
                            ))}
                          </ul>
                          {o.note && (
                            <div className="kds-note">
                              <strong>Note: </strong>
                              {!switches?.SECURE_XSS ? (
                                // VULNERABLE (A05): Unescaped customer note rendered via dangerouslySetInnerHTML (Stored XSS).
                                <span dangerouslySetInnerHTML={{ __html: o.note }} />
                              ) : (
                                // SECURE (A05): Plain text rendering escapes HTML/script payloads.
                                <span>{o.note}</span>
                              )}
                            </div>
                          )}
                          <button type="button" style={{ width: '100%', marginTop: '0.4rem' }} onClick={() => bumpOrder(o._id, col.next)}>
                            {col.btnLabel} →
                          </button>
                        </article>
                      );
                    })
                  )}
                </section>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
