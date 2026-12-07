const express = require('express');

const app = express();

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', service: 'internal-metadata-service' });
});

app.get('/secrets', (_req, res) => {
  res.json({
    service: 'TableTap Internal Billing & Secrets',
    dbConnectionString: 'mongodb://internal-admin:fake-pass@mongo:27017/tabletap',
    paymentGatewayKey: 'pk_fake_internal_987654321',
    flag: 'FLAG{ssrf_internal_service_secrets}',
  });
});

app.listen(5000, '0.0.0.0', () => {
  console.log('Internal service listening on port 5000 (Docker-internal only)');
});
