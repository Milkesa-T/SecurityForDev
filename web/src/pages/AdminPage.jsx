import React, { useEffect, useState } from 'react';
import { apiFetch } from '../api/client';

export default function AdminPage() {
  const [menu, setMenu] = useState([]);
  const [roles, setRoles] = useState([]);
  const [users, setUsers] = useState([]);
  const [reportRows, setReportRows] = useState([]);
  const [reportItem, setReportItem] = useState('');
  const [reportSort, setReportSort] = useState('id');
  const [imageUrl, setImageUrl] = useState('http://internal-service:5000/secrets');
  const [ssrfPreview, setSsrfPreview] = useState('');
  const [newRoleName, setNewRoleName] = useState('');
  const [newRolePerms, setNewRolePerms] = useState('orders:read,reports:read');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  async function loadAll() {
    setErr('');
    try {
      const [m, r, u] = await Promise.all([
        apiFetch('/api/menu'),
        apiFetch('/api/roles').catch(() => []),
        apiFetch('/api/users').catch(() => []),
      ]);
      setMenu(m);
      setRoles(r);
      setUsers(u);
    } catch (error) {
      setErr(error.message);
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  async function runReport(e) {
    e.preventDefault();
    setErr('');
    try {
      const data = await apiFetch(
        `/api/report?item=${encodeURIComponent(reportItem)}&sort=${encodeURIComponent(reportSort)}`
      );
      setReportRows(data.rows || []);
    } catch (error) {
      setErr(error.message);
    }
  }

  async function importImage(e) {
    e.preventDefault();
    setErr('');
    setSsrfPreview('');
    try {
      const data = await apiFetch('/api/menu/import-image', {
        method: 'POST',
        body: JSON.stringify({ url: imageUrl }),
      });
      setSsrfPreview(JSON.stringify(data, null, 2));
    } catch (error) {
      setErr(error.message);
    }
  }

  async function createRole(e) {
    e.preventDefault();
    setErr('');
    try {
      await apiFetch('/api/roles', {
        method: 'POST',
        body: JSON.stringify({
          name: newRoleName,
          permissions: newRolePerms.split(',').map((p) => p.trim()).filter(Boolean),
        }),
      });
      setNewRoleName('');
      setMsg('Role created');
      loadAll();
    } catch (error) {
      setErr(error.message);
    }
  }

  async function assignUserRole(userId, roleId) {
    setErr('');
    try {
      await apiFetch(`/api/users/${userId}/role`, {
        method: 'PATCH',
        body: JSON.stringify({ roleId }),
      });
      setMsg('User role updated');
      loadAll();
    } catch (error) {
      setErr(error.message);
    }
  }

  return (
    <div>
      <div className="card">
        <h2>Admin Management Panel</h2>
        {msg && <p style={{ color: 'var(--success)' }}>{msg}</p>}
        {err && <p style={{ color: 'var(--danger)' }}>{err}</p>}
      </div>

      <div className="card">
        <h3>Import Menu Image by URL (SSRF Demo)</h3>
        <form onSubmit={importImage} style={{ display: 'flex', gap: '0.5rem' }}>
          <input
            style={{ marginBottom: 0 }}
            value={imageUrl}
            onChange={(e) => setImageUrl(e.target.value)}
            placeholder="https://images.tabletap.local/doro.jpg"
          />
          <button type="submit">Import</button>
        </form>
        {ssrfPreview && <pre style={{ marginTop: '0.75rem' }}>{ssrfPreview}</pre>}
      </div>

      <div className="card">
        <h3>Sales Report (SQLite — SQLi Demo)</h3>
        <form onSubmit={runReport} style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <input
            style={{ maxWidth: 280, marginBottom: 0 }}
            value={reportItem}
            onChange={(e) => setReportItem(e.target.value)}
            placeholder="Filter by item name..."
          />
          <input
            style={{ maxWidth: 160, marginBottom: 0 }}
            value={reportSort}
            onChange={(e) => setReportSort(e.target.value)}
            placeholder="Sort column"
          />
          <button type="submit">Run Report</button>
        </form>
        {reportRows.length > 0 && (
          <table style={{ marginTop: '0.75rem' }}>
            <thead>
              <tr>
                <th>ID</th>
                <th>Item</th>
                <th>Category</th>
                <th>Qty</th>
                <th>Revenue</th>
                <th>Date</th>
              </tr>
            </thead>
            <tbody>
              {reportRows.map((r, idx) => (
                <tr key={idx}>
                  <td>{r.id}</td>
                  <td>{r.item_name}</td>
                  <td>{r.category}</td>
                  <td>{r.quantity_sold}</td>
                  <td>{r.revenue}</td>
                  <td>{r.sold_date}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="card">
        <h3>Dynamic Roles &amp; Permissions CRUD</h3>
        <form onSubmit={createRole} style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '1rem' }}>
          <input
            style={{ maxWidth: 180, marginBottom: 0 }}
            value={newRoleName}
            onChange={(e) => setNewRoleName(e.target.value)}
            placeholder="Role name (e.g. shift_lead)"
          />
          <input
            style={{ maxWidth: 340, marginBottom: 0 }}
            value={newRolePerms}
            onChange={(e) => setNewRolePerms(e.target.value)}
            placeholder="Comma-separated permissions"
          />
          <button type="submit">Create Role</button>
        </form>

        <table>
          <thead>
            <tr>
              <th>Role</th>
              <th>Branch</th>
              <th>Permissions</th>
            </tr>
          </thead>
          <tbody>
            {roles.map((r) => (
              <tr key={r._id}>
                <td>
                  <strong>{r.name}</strong>
                </td>
                <td>{r.branchId}</td>
                <td>{r.permissions.join(', ')}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="card">
        <h3>Staff Users</h3>
        <table>
          <thead>
            <tr>
              <th>Username</th>
              <th>Display Name</th>
              <th>Current Role</th>
              <th>Assign Role</th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u._id}>
                <td>{u.username}</td>
                <td>{u.displayName}</td>
                <td>
                  <span className="badge">{u.role}</span>
                </td>
                <td>
                  <select
                    style={{ marginBottom: 0, maxWidth: 160 }}
                    value={u.roleId?._id || ''}
                    onChange={(e) => assignUserRole(u._id, e.target.value)}
                  >
                    {roles.map((r) => (
                      <option key={r._id} value={r._id}>
                        {r.name}
                      </option>
                    ))}
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="card">
        <h3>Menu Items ({menu.length})</h3>
        <ul>
          {menu.map((m) => (
            <li key={m._id}>
              {m.name} (${m.price.toFixed(2)}) — {m.category}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
