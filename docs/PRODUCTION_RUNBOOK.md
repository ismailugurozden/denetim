# ISOHACCP Compliance Compiler V6.0 — Production Operations Runbook

> **Scope:** Production deployment, cryptographic key isolation, Caddy TLS reverse-proxy setup, payment provider webhook verification, staff 2FA enforcement, and automated PostgreSQL backups.

---

## 1. Mandatory Production Secrets (`NODE_ENV=production`)

All secrets below **must be unique** (minimum 32–64 random characters via `openssl rand -hex 32`):

| Variable | Purpose | Failure Behavior When Missing |
| :--- | :--- | :--- |
| `JWT_SECRET` | Customer realm JWT signing (`backend/src/app.ts`) | Backend hard-aborts at startup |
| `STAFF_JWT_SECRET` | Staff realm JWT signing (`>= 32` chars, must differ from `JWT_SECRET`) | Backend hard-aborts at startup |
| `TOTP_ENCRYPTION_KEY` | Dedicated AES-256-GCM key for staff RFC 6238 TOTP secrets (`>= 32` chars, distinct from JWT secrets) | Backend hard-aborts at startup in `NODE_ENV=production` |
| `PAYMENT_WEBHOOK_SECRET` | HMAC-SHA256 verification key for checkout intents & `/api/v1/billing/webhook` | Checkout/webhook endpoints fail closed (`503`) |
| `RULEPACK_ED25519_PRIVATE_KEY_PEM` | PKCS#8 Ed25519 private key for air-gapped rulepack signing (`scripts/sign-rulepack-ed25519.mjs`) | Build aborts in `NODE_ENV=production` if unset |

Keep `ALLOW_SANDBOX_CHECKOUT=false` in production so tenant credits cannot be self-minted without a verified payment gateway webhook.

---

## 2. Deployment Architecture (Docker Compose + Caddy HTTPS)

1. Copy `.env.example` to `.env` and populate production secrets, `POSTGRES_PASSWORD`, `STAFF_POSTGRES_PASSWORD`, `CORS_ORIGINS`, and `PUBLIC_VERIFY_BASE_URL`.
2. Build and start containers:
   ```bash
   docker compose up -d --build
   ```
3. Terminate TLS at Caddy (`deploy/Caddyfile.production`):
   - `app.yourdomain.com` -> Customer Portal & Public Verifier (`frontend:80`, 30 MB request body cap)
   - `ops.yourdomain.com` -> Internal Staff Control Plane (`staff_console:80`, IP-restricted recommended)
4. Verify API health & OpenAPI spec:
   ```bash
   curl -fsS http://127.0.0.1:3001/api/v1/health
   curl -fsS http://127.0.0.1:3001/api/v1/health/detailed
   curl -fsS http://127.0.0.1:3001/api/v1/openapi.json
   ```
   Expected JSON contains `"status": "ok"`, `"ruleCount": 233`, and a pinned `"rulePackSha256"`.

---

## 3. Payment Gateway, Proforma/KDV & Webhook Integration (`Stripe` / `iyzico` / `HMAC`)

`POST /api/v1/billing/checkout-session` selects the active gateway from environment variables and applies Turkey %20 KDV or EU 0% Reverse Charge VAT (`POST /api/v1/billing/proforma` generates HTML proforma invoices):
- `STRIPE_SECRET_KEY` -> creates a live Stripe Checkout Session (`mode: "redirect"`) and handles `checkout.session.completed`, `invoice.paid`, `customer.subscription.deleted`, `invoice.payment_failed`, and `charge.refunded` via `POST /api/v1/billing/webhook/stripe` verified by `Stripe-Signature` (`STRIPE_WEBHOOK_SECRET`, 5-min replay window, idempotent `HTTP 200 alreadyProcessed: true` on duplicate delivery).
- `IYZICO_API_KEY` + `IYZICO_SECRET_KEY` -> creates an `IYZWSv2` HMAC-authenticated iyzico Checkout Form (`mode: "redirect"`) using billing tax ID / address fields and verifies token callbacks via `POST /api/v1/billing/webhook/iyzico`.
- Factory Enterprise plans (`factory_249`) can provision scoped `X-API-Key` credentials (`POST /api/v1/api-keys`) for ERP integration.
- When neither gateway is configured in `NODE_ENV=production` (`ALLOW_SANDBOX_CHECKOUT=false`), UI checkout fails safe (`mode: "disabled"`), while backend bridge credits can be posted via `POST /api/v1/billing/webhook`:
  - Header: `X-Payment-Signature: <hex HMAC-SHA256>`
  - HMAC message payload: `${tenantId}|${planId}|${paymentReference}` signed with `PAYMENT_WEBHOOK_SECRET`
  - Valid `planId` values: `single_credit_49` (\$49), `consultant_pro_79` (\$79/mo), `factory_249` (\$249/mo)
  - Idempotency: Enforced atomically with `tenants ... FOR UPDATE` + `idx_credit_ledger_payment_ref_unique`.

---

## 4. Pluggable Artifact Storage (`STORAGE_MODE=db|local|s3`)

`backend/src/storage/artifactStorage.ts` supports three storage backends verified by `GET /api/v1/health` (`"storageMode"` — Docker Compose defaults to `STORAGE_MODE=local` persisted on a named volume):
- `db` (test/embedded fallback): stores `docx_bytes` and `pdf_bytes` inline inside PostgreSQL/SQLite.
- `local`: stores content-addressed binaries under `STORAGE_LOCAL_DIR/<tenantId>/<sha256>.<ext>` with SHA-256 read integrity check and `purgeExpired(maxAgeDays)`.
- `s3`: uploads/fetches binaries via dependency-free AWS Signature V4 over Node 22 `fetch` (compatible with AWS S3, Cloudflare R2, MinIO using `S3_ENDPOINT`, `S3_BUCKET`, `S3_REGION`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`).

---

## 5. Mandatory Staff 2FA & Support Privacy Protocol

1. Set `ENFORCE_STAFF_2FA=true` in production `.env`.
2. New or non-enrolled staff accounts can only access `/api/v1/staff/auth/me`, `/2fa/setup`, `/2fa/enable`, and `/logout` until TOTP enrollment completes.
3. Active 2FA secrets cannot be overwritten directly via `/2fa/setup` (`409 Conflict` until disabled with password + valid TOTP).
4. Customer content access requires a time-bounded customer grant (`support_access_grants`, Mode 2), logged simultaneously into `customer_db.support_access_logs` and `staff_db.staff_audit_ledger`.

---

## 6. Dual-Database Backup & Restore

Automated backups dump both `isohaccp_customer` and `isohaccp_staff`, verify dump sizes and SHA-256 manifests, and prune backups older than 14 days:

- Linux/macOS cron:
  ```bash
  ./scripts/backup-databases.sh ./backups 14
  ```
- Windows Task Scheduler:
  ```powershell
  powershell -ExecutionPolicy Bypass -File .\scripts\backup-databases.ps1 -BackupRoot .\backups -RetentionDays 14
  ```

### Restore Checklist
1. Verify integrity inside backup timestamp directory:
   ```bash
   sha256sum -c SHA256SUMS.txt
   ```
2. Restore customer and staff databases into healthy PostgreSQL 16 containers:
   ```bash
   cat isohaccp_customer_<stamp>.sql | docker exec -i isohaccp_customer_postgres psql -U postgres -d isohaccp_customer
   cat isohaccp_staff_<stamp>.sql | docker exec -i isohaccp_staff_postgres psql -U postgres -d isohaccp_staff
   ```
3. Verify chain integrity after restore via `/api/v1/ledger/verify` and `/api/v1/staff/audit-ledger/verify`.

---

## 7. Transactional Email & PostgreSQL TLS (`DATABASE_SSL`)

- **Email delivery**: Set `EMAIL_FROM` plus either `RESEND_API_KEY` or `SMTP_HOST` / `SMTP_PORT` / `SMTP_SECURE` / `SMTP_USER` / `SMTP_PASS`. When unconfigured locally, tokens write cleanly to `data/email-outbox.log` (redacted in `NODE_ENV=production`).
- **Managed PostgreSQL TLS**: Set `DATABASE_SSL=require` (with `DATABASE_SSL_REJECT_UNAUTHORIZED=true` unless using a private self-signed CA) for cloud PG16 instances. Non-superuser connections work seamlessly via `app.bypass_rls_system` scoped transactions on `FORCE ROW LEVEL SECURITY` tables.
