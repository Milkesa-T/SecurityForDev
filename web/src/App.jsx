import React, { useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, Link } from 'react-router-dom';
import { apiFetch, setCsrfToken } from './api/client';
import GuestOrderPage from './pages/GuestOrderPage';
import StaffLoginPage from './pages/StaffLoginPage';
import KitchenPage from './pages/KitchenPage';
import CashierPage from './pages/CashierPage';
import AdminPage from './pages/AdminPage';
import LabPage from './pages/LabPage';

function NotFoundPage() {
  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }}>
      <div className="sk-card" style={{ maxWidth: 420, textAlign: 'center' }}>
        <h1>Page Not Found</h1>
        <p style={{ color: 'var(--muted)' }}>The Selam Kitchen page you requested does not exist.</p>
        <Link to="/table/1" className="btn-primary" style={{ textDecoration: 'none' }}>Go to Table Menu</Link>
      </div>
    </div>
  );
}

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

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<GuestOrderPage />} />
        <Route path="/table/:id" element={<GuestOrderPage />} />
        <Route path="/login" element={<StaffLoginPage onAuthChange={refreshSession} />} />
        <Route path="/kitchen" element={<KitchenPage switches={switches} user={user} onLogout={handleLogout} />} />
        <Route path="/cashier" element={<CashierPage user={user} onLogout={handleLogout} />} />
        <Route path="/admin" element={<AdminPage user={user} onLogout={handleLogout} />} />
        <Route path="/lab" element={<LabPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </BrowserRouter>
  );
}
