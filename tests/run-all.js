const tests = [
  require('./01-idor'),
  require('./02-session'),
  require('./03-xss'),
  require('./04-nosql'),
  require('./05-sql'),
  require('./06-auth'),
  require('./07-roles'),
  require('./08-csrf'),
  require('./09-ssrf'),
  require('./10-validation'),
  require('./11-errors'),
  require('./12-logging'),
];

async function main() {
  console.log('=== TableTap Security Verification Suite ===\n');
  const results = [];
  for (const runTest of tests) {
    try {
      results.push(await runTest());
    } catch (err) {
      results.push({ name: 'Error', passed: false, detail: err.message });
    }
  }

  console.log('\n=== Summary Table ===');
  console.table(
    results.map((r) => ({
      Scenario: r.name,
      Status: r.passed ? 'PASS (Secure)' : 'FAIL (Vulnerable)',
      Detail: r.detail,
    }))
  );

  const passedCount = results.filter((r) => r.passed).length;
  console.log(`\nScore: ${passedCount} / ${results.length} hardened.`);
  process.exit(passedCount === results.length ? 0 : 1);
}

main();
