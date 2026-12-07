const { API_URL, loginAs, report } = require('./helpers');

async function run() {
  const admin = await loginAs('admin', 'admin123');
  const res = await fetch(`${API_URL}/api/menu/import-image`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Cookie: admin.cookie,
      'X-CSRF-Token': admin.csrfToken,
    },
    body: JSON.stringify({ url: 'http://internal-service:5000/secrets' }),
  });
  const text = await res.text();
  const leaked = text.includes('FLAG{ssrf_internal_service_secrets}');
  return report(
    '09-SSRF',
    res.status >= 400 && !leaked,
    leaked ? 'SSRF fetched internal-service secrets & flag' : `Blocked internal URL with HTTP ${res.status}`
  );
}

if (require.main === module) run().then((r) => process.exit(r.passed ? 0 : 1));
module.exports = run;
