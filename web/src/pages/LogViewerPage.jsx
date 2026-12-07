import React, { useEffect, useState } from 'react';
import { apiFetch } from '../api/client';

export default function LogViewerPage() {
  const [logs, setLogs] = useState([]);
  const [err, setErr] = useState('');

  async function loadLogs() {
    setErr('');
    try {
      const data = await apiFetch('/api/logs');
      setLogs(data.logs || []);
    } catch (error) {
      setErr(error.message);
    }
  }

  useEffect(() => {
    loadLogs();
    const timer = setInterval(loadLogs, 3000);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="card">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h2>Security Log Viewer (Live JSON Tail)</h2>
        <button onClick={loadLogs}>Refresh Now</button>
      </div>
      <p style={{ fontSize: '0.85rem', color: 'var(--muted)' }}>
        Polls <code>/api/logs</code> every 3 seconds. When <code>SECURE_LOGGING=true</code>, structured JSON security
        events appear with secrets redacted.
      </p>
      {err && <p style={{ color: 'var(--danger)' }}>{err}</p>}
      <pre style={{ maxHeight: 500, overflowY: 'auto' }}>
        {logs.length === 0 ? 'No security logs recorded yet.' : logs.map((l) => JSON.stringify(l)).join('\n')}
      </pre>
    </div>
  );
}
