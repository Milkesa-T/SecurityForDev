const API_URL = process.env.API_URL || 'http://127.0.0.1:3001';

async function loginAs(username, password) {
  const res = await fetch(`${API_URL}/api/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  });
  const setCookie = res.headers.get('set-cookie') || '';
  const sidMatch = setCookie.match(/sid=([^;]+)/);
  const data = await res.json().catch(() => ({}));
  return {
    status: res.status,
    cookie: sidMatch ? `sid=${sidMatch[1]}` : '',
    setCookie,
    csrfToken: data.csrfToken || '',
    data,
  };
}

function report(name, passed, detail) {
  const label = passed ? 'PASS' : 'FAIL';
  console.log(`[${label}] ${name}: ${detail}`);
  return { name, passed, detail };
}

module.exports = { API_URL, loginAs, report };
