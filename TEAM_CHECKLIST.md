# TableTap Team Hardening Checklist

Use this checklist during the workshop. After hardening each area, run `npm run test:all` (or the individual `tests/*.js` script) to verify `PASS`.

## 1. IDOR / BOLA & Dining Sessions (`SECURE_IDOR`)
- [ ] Replace direct table ID / UUID lookups with a temporary `DiningSession` (`PENDING_APPROVAL -> OPEN -> BILL_SETTLED -> CLOSED`).
- [ ] Bind orders to `sessionId` and require a valid `X-Guest-Token` + `X-Dining-Session`.
- [ ] Enforce session status, expiry, and idle timeout on every request.
- [ ] Verify settled bills (`BILL_SETTLED`) and force-closed sessions (`CLOSED`) immediately end guest access.

## 2. Session Management (`SECURE_SESSION`)
- [ ] Set `HttpOnly`, `SameSite`, and short `maxAge` on the `sid` cookie.
- [ ] Stop accepting `sid` from URL query parameters.
- [ ] Rotate session ID on login (`POST /api/login`).
- [ ] Revoke the server-side session in MongoDB on `POST /api/logout`.

## 3. Stored XSS (`SECURE_XSS`)
- [ ] Remove `dangerouslySetInnerHTML` on the Kitchen Screen (`KitchenPage.jsx`) and render notes as plain text.
- [ ] Enable a strict `Content-Security-Policy` header via `helmet`.

## 4. NoSQL Injection (`SECURE_NOSQL`)
- [ ] Validate login (`username`, `password`) and search (`name`) inputs are plain strings.
- [ ] Escape regex metacharacters in menu search.
- [ ] Verify passwords against `bcrypt` hashes instead of passing `req.body` into `User.findOne()`.

## 5. SQL Injection (`SECURE_SQL`)
- [ ] Replace SQL string concatenation in `GET /api/report` with parameterized queries (`?`).
- [ ] Enforce a strict allow-list for the `ORDER BY` column.

## 6. Brute Force & Authentication (`SECURE_AUTH`)
- [ ] Enable rate limiting on `POST /api/login`.
- [ ] Return generic login errors (`Invalid username or password`) instead of enumerating users.
- [ ] Enforce strong password policy on registration and test optional TOTP MFA.

## 7. Dynamic RBAC & Access Control (`SECURE_ROLES`)
- [ ] Stop trusting `X-Role` headers or client-side `localStorage` roles.
- [ ] Ignore `role` in `POST /api/register` (no mass assignment).
- [ ] Load user roles and permissions fresh from MongoDB on every request (with `branchId` scope).
- [ ] Protect the Roles CRUD (`roles:manage`, cannot grant unheld permissions, cannot edit own role, protect last admin).

## 8. CSRF (`SECURE_CSRF`)
- [ ] Enforce `Origin` / `Referer` validation on state-changing requests.
- [ ] Require a session-bound `X-CSRF-Token` header on `POST`, `PUT`, `PATCH`, and `DELETE` routes.

## 9. SSRF (`SECURE_SSRF`)
- [ ] Restrict `POST /api/menu/import-image` to `https://` only.
- [ ] Enforce a hostname allow-list.
- [ ] Resolve DNS and block loopback, private (`10/8`, `172.16/12`, `192.168/16`), and link-local (`169.254/16`) IPs.
- [ ] Disable HTTP redirects (`redirect: 'error'`).

## 10. Input Validation & Business Logic (`SECURE_VALIDATION`)
- [ ] Validate `POST /api/orders` payloads with Zod (positive integer quantities, valid types).
- [ ] Look up authoritative menu prices from MongoDB and compute `total` server-side.

## 11. Misconfiguration & Error Handling (`SECURE_ERRORS`)
- [ ] Replace `origin: true` CORS with an exact-origin allow-list.
- [ ] Enable `helmet` security headers.
- [ ] Return a generic error + reference ID (`ref`) instead of stack traces.
- [ ] Ensure permission checks fail closed.

## 12. Security Logging (`SECURE_LOGGING`)
- [ ] Log structured JSON security events (`AUTH_SUCCESS`, `AUTH_FAILURE`, `ACCESS_DENIED`, `ROLE_CHANGED`, `SESSION_CLOSED`).
- [ ] Redact passwords, tokens, cookies, and secrets before writing logs.
- [ ] Verify live events in `/logs` without exposing secrets.
