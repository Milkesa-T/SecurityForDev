const { API_URL, report } = require('./helpers');

async function run() {
  const res = await fetch(`${API_URL}/api/tables/2/orders`);
  const data = await res.json().catch(() => ({}));
  const leaked = JSON.stringify(data).includes('FLAG{idor_table_2_history}');
  return report(
    '01-IDOR',
    res.status === 401 || res.status === 403 || !leaked,
    leaked ? 'Unauthenticated request leaked Table 2 history & flag' : `Blocked with HTTP ${res.status}`
  );
}

if (require.main === module) run().then((r) => process.exit(r.passed ? 0 : 1));
module.exports = run;
