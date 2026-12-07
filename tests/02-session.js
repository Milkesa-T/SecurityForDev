const { API_URL, loginAs, report } = require('./helpers');

async function run() {
  const fixedSid = 'attacker-fixed-sid-12345';
  const loginRes = await fetch(`${API_URL}/api/login?sid=${fixedSid}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: `sid=${fixedSid}` },
    body: JSON.stringify({ username: 'abebe_chef', password: 'Kitchen2026!' }),
  });
  const setCookie = loginRes.headers.get('set-cookie') || '';
  const rotated = !setCookie.includes(`sid=${fixedSid}`);
  const hasHttpOnly = /httponly/i.test(setCookie);

  // Also check logout revocation
  const session = await loginAs('abebe_chef', 'Kitchen2026!');
  await fetch(`${API_URL}/api/logout`, {
    method: 'POST',
    headers: { Cookie: session.cookie, 'X-CSRF-Token': session.csrfToken },
  });
  const afterLogout = await fetch(`${API_URL}/api/me`, {
    headers: { Cookie: session.cookie },
  });
  const afterData = await afterLogout.json().catch(() => ({}));
  const revoked = !afterData.user;

  const passed = rotated && hasHttpOnly && revoked;
  return report(
    '02-Session',
    passed,
    `rotated=${rotated}, httpOnly=${hasHttpOnly}, revokedOnLogout=${revoked}`
  );
}

if (require.main === module) run().then((r) => process.exit(r.passed ? 0 : 1));
module.exports = run;
