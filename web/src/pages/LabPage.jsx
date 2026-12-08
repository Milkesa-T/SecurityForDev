import React, { useEffect, useState } from 'react';
import { apiFetch } from '../api/client';
import { Toast, ConfirmDialog } from '../components/UiFeedback';

export default function LabPage() {
  const [state, setState] = useState({ switches: {}, scenarios: [], challenges: [], solvedCount: 0, totalChallenges: 0 });
  const [selectedSwitch, setSelectedSwitch] = useState('SECURE_IDOR');
  const [logs, setLogs] = useState([]);
  const [flagInput, setFlagInput] = useState('');
  const [resetOpen, setResetOpen] = useState(false);
  const [toast, setToast] = useState({ message: '', type: 'info' });

  async function loadLab() {
    try {
      const [labData, logData] = await Promise.all([
        apiFetch('/api/lab/state'),
        apiFetch('/api/logs').catch(() => ({ logs: [] })),
      ]);
      setState(labData);
      setLogs(logData.logs || []);
    } catch {
      // ignore transient errors
    }
  }

  useEffect(() => {
    loadLab();
    const timer = setInterval(loadLab, 3000);
    return () => clearInterval(timer);
  }, []);

  async function submitFlag(e) {
    e.preventDefault();
    try {
      const res = await apiFetch('/api/lab/submit-flag', {
        method: 'POST',
        body: JSON.stringify({ flag: flagInput }),
      });
      setFlagInput('');
      setToast({ message: `Flag accepted: ${res.challenge.title}`, type: 'success' });
      loadLab();
    } catch (err) {
      setToast({ message: err.message, type: 'error' });
    }
  }

  async function toggleSwitch(name, current) {
    try {
      await apiFetch('/api/lab/switches', {
        method: 'POST',
        body: JSON.stringify({ name, enabled: !current }),
      });
      setToast({ message: `${name} is now ${!current ? 'SECURE' : 'VULNERABLE'}`, type: 'info' });
      loadLab();
    } catch (err) {
      setToast({ message: err.message, type: 'error' });
    }
  }

  async function handleReset() {
    try {
      await apiFetch('/api/lab/reset', { method: 'POST' });
      setResetOpen(false);
      setToast({ message: 'Workshop database and switches reset', type: 'success' });
      loadLab();
    } catch (err) {
      setToast({ message: err.message, type: 'error' });
    }
  }

  const demos = (state.scenarios || []).filter((s) => s.group === 'demo');
  const exercises = (state.scenarios || []).filter((s) => s.group === 'exercise');
  const activeScenario = (state.scenarios || []).find((s) => s.switchName === selectedSwitch);
  const activeIsSecure = Boolean(state.switches?.[selectedSwitch]);

  const renderScenarioList = (list) => (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: '0.6rem' }}>
      {list.map((sc) => {
        const isSec = Boolean(state.switches?.[sc.switchName]);
        const isSelected = selectedSwitch === sc.switchName;
        return (
          <button
            key={sc.switchName}
            type="button"
            onClick={() => setSelectedSwitch(sc.switchName)}
            style={{
              justifyContent: 'space-between',
              textAlign: 'left',
              background: isSelected ? '#334155' : '#0f172a',
              border: `2px solid ${isSelected ? '#d49b27' : isSec ? '#22c55e' : '#7f1d1d'}`,
            }}
          >
            <span style={{ fontSize: '0.84rem' }}>{sc.title}</span>
            <span className={`sk-badge ${isSec ? 'sk-badge-ok' : 'sk-badge-danger'}`}>
              {isSec ? 'SECURE' : 'VULN'}
            </span>
          </button>
        );
      })}
    </div>
  );

  return (
    <div className="lab-shell">
      <Toast message={toast.message} type={toast.type} onClose={() => setToast({ message: '', type: 'info' })} />
      <div className="lab-container">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem', marginBottom: '1rem' }}>
          <div>
            <h1 style={{ margin: 0 }}>Facilitator Lab Console</h1>
            <p style={{ margin: '0.25rem 0 0', color: '#94a3b8' }}>
              Click any scenario to inspect Vulnerable vs. Secure code and toggle it live
            </p>
          </div>
          <button type="button" className="btn-danger" onClick={() => setResetOpen(true)}>
            Reset Workshop Data
          </button>
        </div>

        <div className="lab-card">
          <h2 style={{ marginTop: 0 }}>Guided Demos (8 Examples)</h2>
          {renderScenarioList(demos)}

          <h2 style={{ marginTop: '1.25rem' }}>Team Exercises (4 Hands-On Fixes)</h2>
          {renderScenarioList(exercises)}
        </div>

        {activeScenario && (
          <div className="lab-card" style={{ borderColor: '#d49b27' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '0.75rem' }}>
              <div>
                <span className="sk-badge" style={{ marginRight: '0.5rem' }}>{activeScenario.owasp}</span>
                <strong style={{ fontSize: '1.15rem' }}>{activeScenario.title}</strong>
              </div>
              <button
                type="button"
                onClick={() => toggleSwitch(activeScenario.switchName, activeIsSecure)}
                style={{ background: activeIsSecure ? '#b91c1c' : '#15803d' }}
              >
                {activeIsSecure ? `Switch ${activeScenario.switchName} to VULNERABLE` : `Apply Secure Code (${activeScenario.switchName}=true)`}
              </button>
            </div>

            <p style={{ fontSize: '0.88rem', color: '#cbd5e1', margin: '0.4rem 0' }}>
              <strong>Exploit / Test:</strong> {activeScenario.exploitTip}
            </p>
            <p style={{ fontSize: '0.84rem', color: '#94a3b8', margin: '0.25rem 0 0.85rem' }}>
              <strong>Verify command:</strong> <code>{activeScenario.verifyCmd}</code>
            </p>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '0.85rem' }}>
              <div style={{ border: `2px solid ${!activeIsSecure ? '#ef4444' : '#334155'}`, borderRadius: 8, padding: '0.75rem', background: '#020617' }}>
                <div style={{ fontSize: '0.78rem', fontWeight: 700, color: '#f87171', marginBottom: '0.4rem' }}>
                  VULNERABLE CODE {!activeIsSecure ? '(ACTIVE)' : ''}
                </div>
                <pre style={{ margin: 0, whiteSpace: 'pre-wrap', fontSize: '0.8rem', color: '#fecaca' }}>{activeScenario.vulnCode}</pre>
              </div>
              <div style={{ border: `2px solid ${activeIsSecure ? '#22c55e' : '#334155'}`, borderRadius: 8, padding: '0.75rem', background: '#020617' }}>
                <div style={{ fontSize: '0.78rem', fontWeight: 700, color: '#4ade80', marginBottom: '0.4rem' }}>
                  SECURE CODE {activeIsSecure ? '(ACTIVE)' : ''}
                </div>
                <pre style={{ margin: 0, whiteSpace: 'pre-wrap', fontSize: '0.8rem', color: '#bbf7d0' }}>{activeScenario.secureCode}</pre>
              </div>
            </div>
          </div>
        )}

        <div className="lab-card">
          <h2 style={{ marginTop: 0 }}>
            Scoreboard ({state.solvedCount} / {state.totalChallenges} Flags Captured)
          </h2>
          <form onSubmit={submitFlag} style={{ display: 'flex', gap: '0.5rem', marginBottom: '1rem' }}>
            <input
              style={{ marginBottom: 0, background: '#0f172a', color: '#fff', borderColor: '#334155' }}
              value={flagInput}
              onChange={(e) => setFlagInput(e.target.value)}
              placeholder="Submit FLAG{...}"
            />
            <button type="submit">Submit Flag</button>
          </form>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: '0.6rem' }}>
            {state.challenges.map((c) => (
              <div
                key={c.id}
                style={{
                  padding: '0.65rem 0.85rem',
                  borderRadius: 8,
                  background: c.solved ? 'rgba(22,101,52,0.35)' : '#0f172a',
                  border: `1px solid ${c.solved ? '#22c55e' : '#334155'}`,
                }}
              >
                <div style={{ fontSize: '0.75rem', color: '#94a3b8' }}>{c.category}</div>
                <strong>{c.title}</strong>
                <div style={{ fontSize: '0.8rem', marginTop: '0.25rem' }}>{c.solved ? '✓ Solved' : '○ Pending'}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="lab-card">
          <h2 style={{ marginTop: 0 }}>Live JSON Security Logs</h2>
          <pre className="lab-pre">
            {logs.length === 0 ? 'No security logs recorded yet.' : logs.map((l) => JSON.stringify(l)).join('\n')}
          </pre>
        </div>
      </div>

      <ConfirmDialog
        open={resetOpen}
        title="Reset Workshop Environment"
        message="This will wipe and re-seed MongoDB & SQLite and reset all runtime switches to vulnerable defaults."
        confirmLabel="Reset Now"
        danger
        onConfirm={handleReset}
        onCancel={() => setResetOpen(false)}
      />
    </div>
  );
}
