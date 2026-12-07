import React, { useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, Link } from 'react-router-dom';
import { apiFetch, setCsrfToken } from './api/client';
import GuestOrderPage from './pages/GuestOrderPage';
import StaffLoginPage from './pages/StaffLoginPage';
import KitchenPage from './pages/KitchenPage';
import CashierPage from './pages/CashierPage';
import AdminPage from './pages/AdminPage';
import LogViewerPage from './pages/LogViewerPage';

export default function App() {
  const [user, setUser] = useState(null);
  const [switches, setSwitches] = useState({});

  async function refreshSession() {
    try {
      const [meData, switchData] = await Promise.all([
        apiFetch('/api/me'),
        apiFetch('/api/config/switches'),
      ]);
      setUser(meData.user);
      if (meData.csrfToken) setCsrfToken(meData.csrfToken);
      setSwitches(switchData);
    } catch {
      // ignore initial load errors
    }
  }

  useEffect(() => {
    refreshSession();
  }, []);

  async function handleLogout() {
    await apiFetch('/api/logout', { method: 'POST' });
    setUser(null);
    setCsrfToken(null);
  }

  const secureCount = Object.values(switches).filter(Boolean).length;
  const totalSwitches = Object.keys(switches).length;

  return (
    <BrowserRouter>
      <div className="banner-warn">
        <span>
          <strong>TableTap Training App</strong> — Intentionally vulnerable for local security workshops. Never deploy.
        </span>
        <span>
          Hardening switches active: <strong>{secureCount} / {totalSwitches || 12}</strong>
        </span>
      </div>

      <nav className="navbar">
        <div>
          <Link to="/" className="brand">
            TableTap
          </Link>
          <Link to="/table/1">Guest Menu</Link>
          <Link to="/kitchen">Kitchen</Link>
          <Link to="/cashier">Cashier</Link>
          <Link to="/admin">Admin</Link>
          <Link to="/logs">Logs</Link>
        </div>
        <div>
          {user ? (
            <span>
              <span className="badge" style={{ marginRight: '0.6rem' }}>
                {user.username} ({user.role})
              </span>
              <button className="secondary" onClick={handleLogout}>
                Logout
              </button>
            </span>
          ) : (
            <Link to="/login">Staff Login</Link>
          )}
        </div>
      </nav>

      <main className="container">
        <Routes>
          <Route path="/" element={<GuestOrderPage />} />
          <Route path="/table/:id" element={<GuestOrderPage />} />
          <Route path="/login" element={<StaffLoginPage onAuthChange={refreshSession} />} />
          <Route path="/kitchen" element={<KitchenPage switches={switches} />} />
          <Route path="/cashier" element={<CashierPage />} />
          <Route path="/admin" element={<AdminPage />} />
          <Route path="/logs" element={<LogViewerPage />} />
        </Routes>
      </main>
    </BrowserRouter>
  );
}
