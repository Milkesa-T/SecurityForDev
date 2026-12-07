const { API_URL, report } = require('./helpers');

async function run() {
  const loginRes = await fetch(`${API_URL}/api/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'admin', password: { $ne: null } }),
  });
  const menuRes = await fetch(`${API_URL}/api/menu?name[$ne]=Doro%20Wat`);
  const passed = loginRes.status >= 400 && menuRes.status === 400;
  return report(
    '04-NoSQLi',
    passed,
    `loginBypassStatus=${loginRes.status}, menuObjStatus=${menuRes.status}`
  );
}

if (require.main === module) run().then((r) => process.exit(r.passed ? 0 : 1));
module.exports = run;
