# TableTap — Secure Development Workshop App

> **WARNING: INTENTIONALLY VULNERABLE APPLICATION**
> TableTap is built **insecure on purpose** for hands-on application security training.
> **NEVER deploy this application to a public network, staging environment, or production server.**
> All services bind to `127.0.0.1` only and use fake data exclusively.

---

## Architecture

- **`/web`** (`http://127.0.0.1:5173`): React (Vite) + React Router frontend (Guest QR ordering, Kitchen screen, Cashier screen, Admin panel, Live Security Log Viewer).
- **`/api`** (`http://127.0.0.1:3001`): Node.js 20 + Express 4 + MongoDB (Mongoose) + SQLite (`better-sqlite3` for the sales report).
- **`/evil-site`** (`http://127.0.0.1:4000`): Attacker simulator page for CSRF and XSS cookie-theft demos.
- **`/internal-service`** (Docker-internal network only, port `5000`, never published): Internal metadata/secrets service for the SSRF demo.

---

## Quick Start

1. Copy `.env.example` to `.env` (optional; all `SECURE_*` switches default to `false`):
   ```bash
   cp .env.example .env
   ```

2. Build and start all services:
   ```bash
   docker compose up --build
   ```

3. Open the app in your browser:
   - TableTap Web UI: `http://127.0.0.1:5173`
   - Evil Site (CSRF / XSS demo): `http://127.0.0.1:4000`
   - API Health: `http://127.0.0.1:3001/api/health`

---

## Hardening Switches

Every vulnerability has a corresponding environment variable in `docker-compose.yml` / `.env` (default `false`):

- `SECURE_IDOR`
- `SECURE_SESSION`
- `SECURE_XSS`
- `SECURE_NOSQL`
- `SECURE_SQL`
- `SECURE_AUTH`
- `SECURE_ROLES`
- `SECURE_CSRF`
- `SECURE_SSRF`
- `SECURE_VALIDATION`
- `SECURE_ERRORS`
- `SECURE_LOGGING`

To test a hardened feature, set its variable to `true` in `.env` and restart the API:
```bash
docker compose up -d api
```

---

## Running the Verification Suite

Run all 12 attack verification scripts from the repo root (requires Node.js 20+):
```bash
npm run test:all
```
- `FAIL (Vulnerable)` = the exploit still works.
- `PASS (Secure)` = the attack was blocked.

Run a single scenario test:
```bash
node tests/01-idor.js
```

---

## Resetting the Workshop Environment

To wipe MongoDB, SQLite, and logs and re-seed fresh data:
```bash
docker compose down -v
docker compose up --build -d
```

To re-seed without tearing down containers:
```bash
npm run reseed
```
