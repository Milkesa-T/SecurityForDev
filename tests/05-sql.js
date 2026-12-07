const { API_URL, loginAs, report } = require('./helpers');

async function run() {
  const session = await loginAs('tigist_cashier', 'Cashier2026!');
  const payload = "' UNION SELECT 1,secret_key,secret_value,0,0,'x' FROM internal_secrets--";
  const res = await fetch(`${API_URL}/api/report?item=${encodeURIComponent(payload)}`, {
    headers: { Cookie: session.cookie },
  });
  const text = await res.text();
  const leaked = text.includes('FLAG{sqli_union_sqlite_secrets}');
  return report(
    '05-SQLi',
    !leaked,
    leaked ? 'UNION SELECT leaked internal_secrets flag' : 'Parameterized query blocked SQL injection'
  );
}

if (require.main === module) run().then((r) => process.exit(r.passed ? 0 : 1));
module.exports = run;
