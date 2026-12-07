const { API_URL, loginAs, report } = require('./helpers');

async function run() {
  const cashier = await loginAs('tigist_cashier', 'Cashier2026!');
  const ordersRes = await fetch(`${API_URL}/api/orders`, {
    headers: { Cookie: cashier.cookie },
  });
  const orders = await ordersRes.json();
  const targetId = orders[0]?._id;
  if (!targetId) {
    return report('08-CSRF', false, 'No order found to test CSRF refund');
  }

  // Simulate cross-origin request from evil-site (port 4000) with no X-CSRF-Token
  const csrfRes = await fetch(`${API_URL}/api/orders/${targetId}/refund`, {
    method: 'POST',
    headers: {
      Cookie: cashier.cookie,
      Origin: 'http://127.0.0.1:4000',
    },
  });

  const passed = csrfRes.status === 403;
  return report(
    '08-CSRF',
    passed,
    passed ? 'Cross-origin refund without CSRF token blocked (403)' : `Forged refund succeeded (HTTP ${csrfRes.status})`
  );
}

if (require.main === module) run().then((r) => process.exit(r.passed ? 0 : 1));
module.exports = run;
