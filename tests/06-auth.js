const { API_URL, report } = require('./helpers');

async function run() {
  const unknown = await (
    await fetch(`${API_URL}/api/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'nonexistent_user_xyz', password: 'bad' }),
    })
  ).json();

  const wrongPw = await (
    await fetch(`${API_URL}/api/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'abebe_chef', password: 'wrong' }),
    })
  ).json();

  const genericErrors = unknown.error === wrongPw.error;

  // Trigger rate limiter (6 rapid attempts)
  let hit429 = false;
  for (let i = 0; i < 6; i++) {
    const r = await fetch(`${API_URL}/api/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'abebe_chef', password: 'wrong' }),
    });
    if (r.status === 429) hit429 = true;
  }

  return report(
    '06-BruteForce',
    genericErrors && hit429,
    `genericErrors=${genericErrors}, rateLimited429=${hit429}`
  );
}

if (require.main === module) run().then((r) => process.exit(r.passed ? 0 : 1));
module.exports = run;
