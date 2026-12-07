import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiFetch, setCsrfToken } from '../api/client';

export default function StaffLoginPage({ onAuthChange }) {
  const navigate = useNavigate();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [totpCode, setTotpCode] = useState('');
  const [regUsername, setRegUsername] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regRole, setRegRole] = useState('waiter');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  async function handleLogin(e) {
    e.preventDefault();
    setErr('');
    setMsg('');
    try {
      const data = await apiFetch('/api/login', {
        method: 'POST',
        body: JSON.stringify({ username, password, ...(totpCode ? { totpCode } : {}) }),
      });
      setCsrfToken(data.csrfToken);
      if (onAuthChange) await onAuthChange();
      setMsg(`Logged in as ${data.user.displayName} (${data.user.role})`);
      if (data.user.role === 'kitchen') navigate('/kitchen');
      else if (data.user.role === 'cashier') navigate('/cashier');
      else if (data.user.role === 'admin') navigate('/admin');
    } catch (error) {
      setErr(error.message);
    }
  }

  async function handleRegister(e) {
    e.preventDefault();
    setErr('');
    setMsg('');
    try {
      const data = await apiFetch('/api/register', {
        method: 'POST',
        body: JSON.stringify({ username: regUsername, password: regPassword, role: regRole }),
      });
      setMsg(`Registered ${data.user.username} with role: ${data.user.role}${data.flag ? ` (${data.flag})` : ''}`);
    } catch (error) {
      setErr(error.message);
    }
  }

  return (
    <div className="grid">
      <div className="card">
        <h2>Staff Login</h2>
        <form onSubmit={handleLogin}>
          <label>Username</label>
          <input value={username} onChange={(e) => setUsername(e.target.value)} placeholder="abebe_chef" />
          <label>Password</label>
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
          <label>TOTP Code (if MFA enabled)</label>
          <input value={totpCode} onChange={(e) => setTotpCode(e.target.value)} placeholder="Optional 6-digit code" />
          <button type="submit">Sign In</button>
        </form>
        {msg && <p style={{ color: 'var(--success)' }}>{msg}</p>}
        {err && <p style={{ color: 'var(--danger)' }}>{err}</p>}
      </div>

      <div className="card">
        <h2>Staff Registration</h2>
        <p style={{ fontSize: '0.85rem', color: 'var(--muted)' }}>
          Demo accounts: <code>abebe_chef</code> / <code>Kitchen2026!</code>, <code>tigist_cashier</code> /{' '}
          <code>Cashier2026!</code>, <code>dawit_waiter</code> / <code>Waiter2026!</code>
        </p>
        <form onSubmit={handleRegister}>
          <label>New Username</label>
          <input value={regUsername} onChange={(e) => setRegUsername(e.target.value)} />
          <label>Password</label>
          <input type="password" value={regPassword} onChange={(e) => setRegPassword(e.target.value)} />
          <label>Role</label>
          <select value={regRole} onChange={(e) => setRegRole(e.target.value)}>
            <option value="waiter">waiter</option>
            <option value="kitchen">kitchen</option>
            <option value="cashier">cashier</option>
          </select>
          <button type="submit" className="secondary">
            Register
          </button>
        </form>
      </div>
    </div>
  );
}
