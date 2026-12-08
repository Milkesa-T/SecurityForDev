import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { apiFetch, setCsrfToken } from '../api/client';
import BrandLogo from '../components/BrandLogo';

export default function StaffLoginPage({ onAuthChange }) {
  const navigate = useNavigate();
  const [tab, setTab] = useState('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [totpCode, setTotpCode] = useState('');
  const [regUsername, setRegUsername] = useState('');
  const [regName, setRegName] = useState('');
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
      if (data.user.role === 'kitchen') navigate('/kitchen');
      else if (data.user.role === 'cashier') navigate('/cashier');
      else navigate('/admin');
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
        body: JSON.stringify({
          username: regUsername,
          displayName: regName || regUsername,
          password: regPassword,
          role: regRole,
        }),
      });
      setMsg(`Account created for ${data.user.username} (${data.user.role}). You may now sign in.`);
      setTab('login');
    } catch (error) {
      setErr(error.message);
    }
  }

  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem', background: 'var(--bg)' }}>
      <div className="sk-card" style={{ maxWidth: 420, width: '100%' }}>
        <div style={{ marginBottom: '1.25rem' }}>
          <BrandLogo subtitle="Staff Portal" />
        </div>

        <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1rem' }}>
          <button type="button" className={tab === 'login' ? 'btn-primary' : 'btn-secondary'} style={{ flex: 1 }} onClick={() => setTab('login')}>
            Sign In
          </button>
          <button type="button" className={tab === 'register' ? 'btn-primary' : 'btn-secondary'} style={{ flex: 1 }} onClick={() => setTab('register')}>
            Register Staff
          </button>
        </div>

        {msg && <p style={{ color: 'var(--success)', fontSize: '0.9rem' }}>{msg}</p>}
        {err && <p style={{ color: 'var(--danger)', fontSize: '0.9rem' }}>{err}</p>}

        {tab === 'login' ? (
          <form onSubmit={handleLogin}>
            <label htmlFor="login-user">Username</label>
            <input id="login-user" value={username} onChange={(e) => setUsername(e.target.value)} placeholder="e.g., abebe_chef" required />
            <label htmlFor="login-pw">Password</label>
            <input id="login-pw" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
            <label htmlFor="login-totp">Authenticator Code (if enabled)</label>
            <input id="login-totp" value={totpCode} onChange={(e) => setTotpCode(e.target.value)} placeholder="6-digit code (optional)" />
            <button type="submit" style={{ width: '100%' }}>Sign In</button>
          </form>
        ) : (
          <form onSubmit={handleRegister}>
            <label htmlFor="reg-user">Username</label>
            <input id="reg-user" value={regUsername} onChange={(e) => setRegUsername(e.target.value)} required />
            <label htmlFor="reg-name">Full Name</label>
            <input id="reg-name" value={regName} onChange={(e) => setRegName(e.target.value)} />
            <label htmlFor="reg-pw">Password</label>
            <input id="reg-pw" type="password" value={regPassword} onChange={(e) => setRegPassword(e.target.value)} required />
            <label htmlFor="reg-role">Department</label>
            <select id="reg-role" value={regRole} onChange={(e) => setRegRole(e.target.value)}>
              <option value="waiter">Waiter</option>
              <option value="kitchen">Kitchen</option>
              <option value="cashier">Cashier</option>
            </select>
            <button type="submit" style={{ width: '100%' }}>Create Account</button>
          </form>
        )}

        <div style={{ marginTop: '1rem', textAlign: 'center', fontSize: '0.84rem', color: 'var(--muted)' }}>
          <Link to="/table/1" style={{ color: 'var(--primary)' }}>Guest QR Menu</Link> ·{' '}
          <Link to="/kitchen" style={{ color: 'var(--primary)' }}>Kitchen</Link> ·{' '}
          <Link to="/cashier" style={{ color: 'var(--primary)' }}>Cashier</Link>
        </div>
      </div>
    </div>
  );
}
