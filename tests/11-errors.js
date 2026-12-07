const { API_URL, report } = require('./helpers');

async function run() {
  const errRes = await fetch(`${API_URL}/api/debug/error`, {
    headers: { Origin: 'http://evil-origin.example' },
  });
  const acao = errRes.headers.get('access-control-allow-origin') || '';
  const xcto = errRes.headers.get('x-content-type-options') || '';
  const body = await errRes.json().catch(() => ({}));

  const corsStrict = acao !== 'http://evil-origin.example';
  const noStack = !body.stack;
  const hasRef = Boolean(body.ref);
  const hasHelmet = xcto === 'nosniff';

  const passed = corsStrict && noStack && hasRef && hasHelmet;
  return report(
    '11-Errors/CORS',
    passed,
    `corsStrict=${corsStrict}, noStack=${noStack}, hasRef=${hasRef}, helmet=${hasHelmet}`
  );
}

if (require.main === module) run().then((r) => process.exit(r.passed ? 0 : 1));
module.exports = run;
