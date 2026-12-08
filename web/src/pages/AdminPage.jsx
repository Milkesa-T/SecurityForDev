import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiFetch } from '../api/client';
import BrandLogo from '../components/BrandLogo';
import QrCodeSvg from '../components/QrCodeSvg';
import { Toast, ConfirmDialog } from '../components/UiFeedback';

export default function AdminPage({ user, onLogout }) {
  const [section, setSection] = useState('dashboard'); // dashboard | menu | roles | reports | qrcodes | settings
  const [menu, setMenu] = useState([]);
  const [tables, setTables] = useState([]);
  const [roles, setRoles] = useState([]);
  const [users, setUsers] = useState([]);
  const [reportRows, setReportRows] = useState([]);
  const [reportItem, setReportItem] = useState('');
  const [reportSort, setReportSort] = useState('id');

  // Menu form + image import
  const [dishName, setDishName] = useState('');
  const [dishPrice, setDishPrice] = useState('350');
  const [dishCat, setDishCat] = useState('Main');
  const [dishDesc, setDishDesc] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [imageResult, setImageResult] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);

  // Roles form
  const [newRoleName, setNewRoleName] = useState('');
  const [newRolePerms, setNewRolePerms] = useState('orders:read,reports:read');

  // TOTP MFA setup
  const [totpSecret, setTotpSecret] = useState('');
  const [totpCode, setTotpCode] = useState('');

  const [toast, setToast] = useState({ message: '', type: 'info' });
  const [authError, setAuthError] = useState('');

  async function loadAll() {
    try {
      const [m, t, r, u] = await Promise.all([
        apiFetch('/api/menu'),
        apiFetch('/api/tables'),
        apiFetch('/api/roles').catch(() => []),
        apiFetch('/api/users').catch(() => []),
      ]);
      setMenu(m);
      setTables(t);
      setRoles(r);
      setUsers(u);
      setAuthError('');
    } catch (err) {
      setAuthError(err.message);
    }
  }

  useEffect(() => {
    loadAll();
    runReport();
  }, []);

  async function runReport(e) {
    if (e) e.preventDefault();
    try {
      const data = await apiFetch(
        `/api/report?item=${encodeURIComponent(reportItem)}&sort=${encodeURIComponent(reportSort)}`
      );
      setReportRows(data.rows || []);
    } catch (err) {
      if (e) setToast({ message: err.message, type: 'error' });
    }
  }

  async function addDish(e) {
    e.preventDefault();
    try {
      await apiFetch('/api/menu', {
        method: 'POST',
        body: JSON.stringify({ name: dishName, price: Number(dishPrice), category: dishCat, description: dishDesc }),
      });
      setDishName('');
      setDishDesc('');
      setToast({ message: 'Menu item added', type: 'success' });
      loadAll();
    } catch (err) {
      setToast({ message: err.message, type: 'error' });
    }
  }

  async function confirmDeleteDish() {
    if (!deleteTarget) return;
    try {
      await apiFetch(`/api/menu/${deleteTarget._id}`, { method: 'DELETE' });
      setToast({ message: `Removed ${deleteTarget.name}`, type: 'success' });
      setDeleteTarget(null);
      loadAll();
    } catch (err) {
      setToast({ message: err.message, type: 'error' });
    }
  }

  async function importImage(e) {
    e.preventDefault();
    setImageResult('');
    try {
      const data = await apiFetch('/api/menu/import-image', {
        method: 'POST',
        body: JSON.stringify({ url: imageUrl }),
      });
      setImageResult(JSON.stringify(data, null, 2));
      setToast({ message: 'Image URL fetched', type: 'success' });
    } catch (err) {
      setToast({ message: err.message, type: 'error' });
    }
  }

  async function createRole(e) {
    e.preventDefault();
    try {
      await apiFetch('/api/roles', {
        method: 'POST',
        body: JSON.stringify({
          name: newRoleName,
          permissions: newRolePerms.split(',').map((p) => p.trim()).filter(Boolean),
        }),
      });
      setNewRoleName('');
      setToast({ message: 'Role created', type: 'success' });
      loadAll();
    } catch (err) {
      setToast({ message: err.message, type: 'error' });
    }
  }

  async function assignUserRole(userId, roleId) {
    try {
      await apiFetch(`/api/users/${userId}/role`, {
        method: 'PATCH',
        body: JSON.stringify({ roleId }),
      });
      setToast({ message: 'Staff role updated', type: 'success' });
      loadAll();
    } catch (err) {
      setToast({ message: err.message, type: 'error' });
    }
  }

  async function setupTotp() {
    try {
      const data = await apiFetch('/api/auth/totp/setup', { method: 'POST' });
      setTotpSecret(data.secret);
    } catch (err) {
      setToast({ message: err.message, type: 'error' });
    }
  }

  async function verifyTotp(e) {
    e.preventDefault();
    try {
      await apiFetch('/api/auth/totp/verify', { method: 'POST', body: JSON.stringify({ code: totpCode }) });
      setToast({ message: 'Two-factor authentication enabled', type: 'success' });
      setTotpSecret('');
      setTotpCode('');
    } catch (err) {
      setToast({ message: err.message, type: 'error' });
    }
  }

  const maxRev = Math.max(1, ...reportRows.map((r) => Number(r.revenue || 0)));

  if (!user) {
    return (
      <div style={{ padding: '2rem', maxWidth: 480, margin: '3rem auto' }}>
        <div className="sk-card">
          <BrandLogo subtitle="Back Office" />
          <h2>Administrator Sign-In Required</h2>
          <p style={{ color: 'var(--muted)' }}>{authError || 'Please sign in with an administrator account.'}</p>
          <Link to="/login" className="btn-primary" style={{ textDecoration: 'none' }}>Go to Staff Login</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="admin-shell">
      <Toast message={toast.message} type={toast.type} onClose={() => setToast({ message: '', type: 'info' })} />

      <aside className="admin-sidebar">
        <div>
          <BrandLogo dark subtitle="Back Office" />
          <nav className="admin-nav" aria-label="Admin sections">
            {[
              ['dashboard', 'Overview'],
              ['menu', 'Menu & Images'],
              ['roles', 'Users & Roles'],
              ['reports', 'Sales Reports'],
              ['qrcodes', 'Table QR Codes'],
              ['settings', 'Security Settings'],
            ].map(([key, label]) => (
              <button
                key={key}
                type="button"
                className={`admin-nav-btn ${section === key ? 'active' : ''}`}
                onClick={() => setSection(key)}
              >
                {label}
              </button>
            ))}
          </nav>
        </div>
        <div style={{ borderTop: '1px solid rgba(255,255,255,0.15)', paddingTop: '1rem', fontSize: '0.85rem' }}>
          <div style={{ marginBottom: '0.5rem' }}>{user.displayName || user.username} ({user.role})</div>
          <button type="button" className="btn-secondary btn-sm" style={{ width: '100%' }} onClick={onLogout}>Sign Out</button>
        </div>
      </aside>

      <main className="admin-content">
        {section === 'dashboard' && (
          <>
            <h1>Selam Kitchen Overview</h1>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '1rem' }}>
              <div className="sk-card"><div style={{ color: 'var(--muted)', fontSize: '0.82rem' }}>Menu Dishes</div><strong style={{ fontSize: '1.8rem' }}>{menu.length}</strong></div>
              <div className="sk-card"><div style={{ color: 'var(--muted)', fontSize: '0.82rem' }}>Dining Tables</div><strong style={{ fontSize: '1.8rem' }}>{tables.length}</strong></div>
              <div className="sk-card"><div style={{ color: 'var(--muted)', fontSize: '0.82rem' }}>Staff Accounts</div><strong style={{ fontSize: '1.8rem' }}>{users.length}</strong></div>
              <div className="sk-card"><div style={{ color: 'var(--muted)', fontSize: '0.82rem' }}>Defined Roles</div><strong style={{ fontSize: '1.8rem' }}>{roles.length}</strong></div>
            </div>
          </>
        )}

        {section === 'menu' && (
          <>
            <h1>Menu Management</h1>
            <div className="sk-card">
              <h3>Add New Dish</h3>
              <form onSubmit={addDish} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.6rem' }}>
                <input placeholder="Dish name" value={dishName} onChange={(e) => setDishName(e.target.value)} required />
                <input type="number" placeholder="Price (ETB)" value={dishPrice} onChange={(e) => setDishPrice(e.target.value)} required />
                <select value={dishCat} onChange={(e) => setDishCat(e.target.value)}>
                  <option value="Main">Main</option>
                  <option value="Platter">Platter</option>
                  <option value="Drink">Drink</option>
                  <option value="Dessert">Dessert</option>
                </select>
                <input placeholder="Short description" value={dishDesc} onChange={(e) => setDishDesc(e.target.value)} />
                <button type="submit">Add Dish</button>
              </form>
            </div>

            <div className="sk-card">
              <h3>Import Menu Image by URL</h3>
              <p style={{ fontSize: '0.85rem', color: 'var(--muted)' }}>
                Fetch a dish photo from an external media URL to preview and attach to your menu catalog.
              </p>
              <form onSubmit={importImage} style={{ display: 'flex', gap: '0.5rem' }}>
                <input style={{ marginBottom: 0 }} value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} placeholder="https://images.tabletap.local/doro-wat.jpg" />
                <button type="submit">Fetch Image</button>
              </form>
              {imageResult && <pre style={{ background: '#1e1b18', color: '#f8f5f0', padding: '0.75rem', borderRadius: 8, overflowX: 'auto', marginTop: '0.75rem', fontSize: '0.82rem' }}>{imageResult}</pre>}
            </div>

            <div className="sk-card">
              <table>
                <thead><tr><th>Dish</th><th>Category</th><th>Price</th><th>Action</th></tr></thead>
                <tbody>
                  {menu.map((m) => (
                    <tr key={m._id}>
                      <td><strong>{m.name}</strong></td>
                      <td>{m.category}</td>
                      <td>{m.price} ETB</td>
                      <td><button type="button" className="btn-danger btn-sm" onClick={() => setDeleteTarget(m)}>Remove</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}

        {section === 'roles' && (
          <>
            <h1>Users &amp; Role Management</h1>
            <div className="sk-card">
              <h3>Create Role</h3>
              <form onSubmit={createRole} style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                <input style={{ maxWidth: 200, marginBottom: 0 }} placeholder="Role name" value={newRoleName} onChange={(e) => setNewRoleName(e.target.value)} required />
                <input style={{ flex: 1, minWidth: 240, marginBottom: 0 }} placeholder="Permissions (comma-separated)" value={newRolePerms} onChange={(e) => setNewRolePerms(e.target.value)} />
                <button type="submit">Create Role</button>
              </form>
            </div>
            <div className="sk-card">
              <h3>Roles</h3>
              <table>
                <thead><tr><th>Name</th><th>Branch</th><th>Permissions</th></tr></thead>
                <tbody>
                  {roles.map((r) => (
                    <tr key={r._id}><td><strong>{r.name}</strong></td><td>{r.branchId}</td><td>{r.permissions.join(', ')}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="sk-card">
              <h3>Staff Accounts</h3>
              <table>
                <thead><tr><th>Username</th><th>Name</th><th>Role</th><th>Reassign</th></tr></thead>
                <tbody>
                  {users.map((u) => (
                    <tr key={u._id}>
                      <td>{u.username}</td>
                      <td>{u.displayName}</td>
                      <td><span className="sk-badge">{u.role}</span></td>
                      <td>
                        <select style={{ marginBottom: 0, maxWidth: 160 }} value={u.roleId?._id || ''} onChange={(e) => assignUserRole(u._id, e.target.value)}>
                          {roles.map((r) => <option key={r._id} value={r._id}>{r.name}</option>)}
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}

        {section === 'reports' && (
          <>
            <h1>Sales Reports</h1>
            <div className="sk-card">
              <form onSubmit={runReport} style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                <input style={{ maxWidth: 260, marginBottom: 0 }} value={reportItem} onChange={(e) => setReportItem(e.target.value)} placeholder="Filter by dish name..." />
                <input style={{ maxWidth: 160, marginBottom: 0 }} value={reportSort} onChange={(e) => setReportSort(e.target.value)} placeholder="Sort column" />
                <button type="submit">Apply Filter</button>
              </form>
            </div>

            {reportRows.length > 0 && (
              <div className="sk-card">
                <h3>Revenue by Entry (ETB)</h3>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                  {reportRows.slice(0, 8).map((r, i) => (
                    <div key={i} style={{ display: 'grid', gridTemplateColumns: '160px 1fr 80px', alignItems: 'center', gap: '0.5rem', fontSize: '0.84rem' }}>
                      <span>{r.item_name}</span>
                      <div style={{ background: 'var(--surface-alt)', borderRadius: 6, height: 14, overflow: 'hidden' }}>
                        <div style={{ width: `${Math.min(100, (Number(r.revenue || 0) / maxRev) * 100)}%`, height: '100%', background: 'var(--primary)' }} />
                      </div>
                      <strong style={{ textAlign: 'right' }}>{r.revenue} ETB</strong>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="sk-card">
              <table>
                <thead><tr><th>ID</th><th>Dish</th><th>Category</th><th>Qty</th><th>Revenue (ETB)</th><th>Date</th></tr></thead>
                <tbody>
                  {reportRows.map((r, idx) => (
                    <tr key={idx}><td>{r.id}</td><td>{r.item_name}</td><td>{r.category}</td><td>{r.quantity_sold}</td><td>{r.revenue}</td><td>{r.sold_date}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}

        {section === 'qrcodes' && (
          <>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h1>Printable Table QR Codes</h1>
              <button type="button" onClick={() => window.print()}>Print All Cards</button>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: '1rem', marginTop: '1rem' }}>
              {tables.map((t) => {
                const url = `${window.location.origin}/table/${t.tableNumber}`;
                return (
                  <div className="sk-card" key={t.tableNumber} style={{ textAlign: 'center' }}>
                    <h3 style={{ marginTop: 0 }}>{t.label}</h3>
                    <QrCodeSvg value={url} />
                    <div style={{ fontSize: '0.78rem', color: 'var(--muted)', marginTop: '0.5rem', wordBreak: 'break-all' }}>{url}</div>
                  </div>
                );
              })}
            </div>
          </>
        )}

        {section === 'settings' && (
          <>
            <h1>Account &amp; Security Settings</h1>
            <div className="sk-card">
              <h3>Two-Factor Authentication (TOTP)</h3>
              <p style={{ color: 'var(--muted)', fontSize: '0.9rem' }}>Protect your staff account with an authenticator app.</p>
              {!totpSecret ? (
                <button type="button" onClick={setupTotp}>Enable TOTP MFA</button>
              ) : (
                <form onSubmit={verifyTotp} style={{ maxWidth: 320 }}>
                  <p style={{ fontSize: '0.85rem' }}>Secret Key: <code>{totpSecret}</code></p>
                  <input placeholder="Enter 6-digit code" value={totpCode} onChange={(e) => setTotpCode(e.target.value)} required />
                  <button type="submit">Verify &amp; Activate</button>
                </form>
              )}
            </div>
          </>
        )}
      </main>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Remove Menu Item"
        message={deleteTarget ? `Remove "${deleteTarget.name}" from the menu?` : ''}
        confirmLabel="Remove"
        danger
        onConfirm={confirmDeleteDish}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
