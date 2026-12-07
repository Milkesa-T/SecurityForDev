const { API_URL, loginAs, report } = require('./helpers');

async function run() {
  const secretPw = 'WrongSecretPass_999!';
  await fetch(`${API_URL}/api/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'admin', password: secretPw }),
  });

  const admin = await loginAs('admin', 'admin123');
  const logsRes = await fetch(`${API_URL}/api/logs`, {
    headers: { Cookie: admin.cookie },
  });
  const data = await logsRes.json().catch(() => ({ logs: [] }));
  const text = JSON.stringify(data.logs || []);

  const hasAuthFailure = text.includes('AUTH_FAILURE');
  const leakedPassword = text.includes(secretPw);

  const passed = hasAuthFailure && !leakedPassword;
  return report(
    '12-Logging',
    passed,
    `hasAuthFailure=${hasAuthFailure}, leakedPassword=${leakedPassword}`
  );
}

if (require.main === module) run().then((r) => process.exit(r.passed ? 0 : 1));
module.exports = run;
