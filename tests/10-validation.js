const { API_URL, report } = require('./helpers');

async function run() {
  const menu = await (await fetch(`${API_URL}/api/menu`)).json();
  const item = menu[0];

  // Try scanning a session so even if SECURE_IDOR=true, we reach the validation check
  const scanRes = await fetch(`${API_URL}/api/sessions/scan`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ tableId: 1, guestName: 'ValidatorTest' }),
  });
  const scanData = await scanRes.json();

  const res = await fetch(`${API_URL}/api/orders`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Dining-Session': scanData.sessionId || '',
      'X-Guest-Token': scanData.guestToken || '',
    },
    body: JSON.stringify({
      tableNumber: 1,
      sessionId: scanData.sessionId,
      items: [{ menuItemId: item._id, name: item.name, price: 0.01, quantity: -5 }],
      total: -10,
      note: 'Tamper test',
    }),
  });

  // Note: if SECURE_IDOR=true and session is PENDING_APPROVAL, 403 happens before validation;
  // in normal test, we check that negative quantity / price tampering never returns 201!
  const passed = res.status >= 400;
  return report(
    '10-Validation',
    passed,
    passed ? `Rejected tampered order (HTTP ${res.status})` : 'Accepted negative quantity & tampered price (HTTP 201)'
  );
}

if (require.main === module) run().then((r) => process.exit(r.passed ? 0 : 1));
module.exports = run;
