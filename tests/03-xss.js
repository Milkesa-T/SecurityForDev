const { API_URL, report } = require('./helpers');

async function run() {
  const res = await fetch(`${API_URL}/api/health`);
  const csp = res.headers.get('content-security-policy') || '';
  const switches = await (await fetch(`${API_URL}/api/config/switches`)).json();
  const passed = Boolean(csp) && Boolean(switches.SECURE_XSS);
  return report(
    '03-XSS',
    passed,
    passed ? 'CSP header present and React text escaping active' : 'Missing CSP or SECURE_XSS=false (dangerouslySetInnerHTML active)'
  );
}

if (require.main === module) run().then((r) => process.exit(r.passed ? 0 : 1));
module.exports = run;
