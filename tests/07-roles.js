const { API_URL, report } = require('./helpers');

async function run() {
  // 1. Spoof X-Role: admin without logging in
  const spoofRes = await fetch(`${API_URL}/api/roles`, {
    headers: { 'X-Role': 'admin' },
  });

  // 2. Mass assignment on /api/register
  const regUser = `test_mass_${Date.now()}`;
  const regRes = await fetch(`${API_URL}/api/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: regUser, password: 'StrongPass2026!', role: 'admin' }),
  });
  const regData = await regRes.json().catch(() => ({}));
  const massAssigned = regData.user?.role === 'admin';

  const passed = spoofRes.status >= 401 && !massAssigned;
  return report(
    '07-Roles',
    passed,
    `spoofStatus=${spoofRes.status}, massAssignedAdmin=${massAssigned}`
  );
}

if (require.main === module) run().then((r) => process.exit(r.passed ? 0 : 1));
module.exports = run;
