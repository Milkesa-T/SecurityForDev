# Selam Kitchen (TableTap) — Secure Development Workshop App

> **WARNING: INTENTIONALLY VULNERABLE APPLICATION**
> Selam Kitchen / TableTap is built **insecure on purpose** for hands-on application security training.
> **NEVER deploy this application to a public network, staging environment, or production server.**
> All services bind to `127.0.0.1` only, use fake data exclusively, and run 100% offline with zero external CDNs.

---

## Architecture & Experiences

- **`/web`** (`http://127.0.0.1:5173`): React (Vite) + React Router with four role-specific interfaces + a separate facilitator console:
  - **Guest Mobile-First App** (`/table/:id`): QR welcome → staff approval wait → categorized Ethiopian menu (ETB) → cart & kitchen note → live order tracker → bill & feedback.
  - **Kitchen Display System (KDS)** (`/kitchen`): Dark tablet Kanban board (`New Orders`, `Preparing`, `Ready to Serve`) with timers, late alerts, and table approval.
  - **Cashier / POS Terminal** (`/cashier`): Floor table map, folio, mark paid, split bill, refund confirmation, and printable receipt view.
  - **Admin Back Office** (`/admin`): Sidebar layout with Menu CRUD, Import Image by URL, Dynamic Roles & Users CRUD, SQLite Sales Reports with ETB chart, Printable Table QR Codes, and TOTP MFA settings.
  - **Facilitator Lab Console** (`/lab`): Isolated outside the restaurant UI—includes 8 Guided Demos + 4 Team Exercises with side-by-side Vulnerable vs. Secure code viewer, live `SECURE_*` switches, flag scoreboard, live JSON security logs, and one-click reset.
- **`/api`** (`http://127.0.0.1:3001`): Node.js 20 + Express 4 + MongoDB (Mongoose) + SQLite (`better-sqlite3` for sales reports).
- **`/evil-site`** (`http://127.0.0.1:4000`): Attacker simulator for 1-click CSRF and live XSS cookie theft.
- **`/internal-service`** (Docker-internal network only, port `5000`, never published): Internal secrets target for SSRF.

---

## Quick Start

1. Copy `.env.example` to `.env` (all `SECURE_*` switches default to `false`):
   ```bash
   cp .env.example .env
   ```

2. Build and start all services:
   ```bash
   docker compose up --build -d
   ```

3. Open the app:
   - Guest QR Menu: `http://127.0.0.1:5173/table/1`
   - Staff Login: `http://127.0.0.1:5173/login` (`admin`/`admin123`, `abebe_chef`/`Kitchen2026!`, `tigist_cashier`/`Cashier2026!`)
   - Kitchen Display: `http://127.0.0.1:5173/kitchen`
   - Cashier POS: `http://127.0.0.1:5173/cashier`
   - Admin Back Office: `http://127.0.0.1:5173/admin`
   - Facilitator Lab Console: `http://127.0.0.1:5173/lab`
   - Evil Site: `http://127.0.0.1:4000`

---

## Hardening Switches

All 12 scenarios can be toggled live in `/lab` or via environment variables in `.env`:

- **Guided Demos (8)**: `SECURE_IDOR`, `SECURE_SESSION`, `SECURE_XSS`, `SECURE_NOSQL`, `SECURE_SQL`, `SECURE_AUTH`, `SECURE_CSRF`, `SECURE_SSRF`
- **Team Exercises (4)**: `SECURE_ROLES`, `SECURE_VALIDATION`, `SECURE_ERRORS`, `SECURE_LOGGING`

To apply `.env` changes:
```bash
docker compose up -d api
```

---

## Running the Verification Suite

Run all 12 attack verification scripts from the repo root (Node.js 20+):
```bash
npm run test:all
```
- `FAIL (Vulnerable)` = exploit still succeeds.
- `PASS (Secure)` = attack is blocked.

Run a single scenario test:
```bash
node tests/01-idor.js
```

---

## Resetting the Workshop Environment

Wipe MongoDB, SQLite, and logs and re-seed fresh data:
```bash
docker compose down -v
docker compose up --build -d
```

Or re-seed in place:
```bash
npm run reseed
```
