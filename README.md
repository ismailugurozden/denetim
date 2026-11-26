# Deterministik Uyumluluk ve Taslak Derleyici (Compliance Compiler V6.0)

**ISO 9001:2026 · HACCP (ISO 22000) · (EU) 2023/1230 Makine Tüzüğü · RED + CRA · PED · ATEX · CPR · MDR · PPE · TSD · 11 Sınıf C-Tipi Makine Kütüphanesi · REACH/KKDİK · FDA · UKCA Teknik Dosya Derleyicisi**

Olasılıksal dil modellerinin halüsinasyon riskini (%0 LLM token maliyeti) ortadan kaldıran; ürün parametrelerinden ve BOM ağaçlarından bit-seviyesinde deterministik 4 katmanlı `.docx`, `.pdf`, QR Dijital Ürün Pasaportlu `.svg` CE Tip Etiketi, sıfır uydurma sürümlü CycloneDX v1.5 `.cdx.json` SBOM, `/05_Kanitlar/*.pdf` tedarikçi raporları ve 6 katmanlı `.zip` teknik dosya paketi derleyen B2B SaaS + Hava Boşluklu (Air-Gapped) platform.

---

## Temel Mimari Katmanlar

- **`@isohaccp/compiler-core`** (`packages/compiler-core`): Sıfır I/O saf TypeScript kural ve mühendislik motoru — GİB 10 haneli VKN + AB KDV (EU VAT) doğrulayıcısı (`validateTaxOrVatId`), SI birim dönüştürücüsü, karşılıklı dışlamalı Karar Ağacı (DAG), `EN ISO 12100` (15 ön-tanımlı C-tipi tehlike matrisi satırı dahil), `EN ISO 13849-1` $PL_r$ grafiği, `HACCP Q1–Q4` CCP/OPRP karar ağacı, `ISO 9001:2026` (4.1–10.3, IAF bitiş `2029-09-30`), `2014/68/EU (PED)` Ek II ve `evaluatePhase2Regimes` (CPR/MDR/PPE/TSD) sınıflandırıcısı.
- **`@isohaccp/rule-packs`** (`packages/rule-packs`): **11 mevzuat alanında 233 deterministik AST kural düğümü** (**11 tam C-tipi makine alt sınıfı** `c-type-machinery.rules.ts`: CNC `EN ISO 16090-1`, Paketleme `EN 415`, Plastik Enjeksiyon `EN ISO 20430`, Konveyör `EN 619`, Gıda Hatları `EN 453/454/1672-2`, Robot/Cobot `EN ISO 10218-1`, Pres `EN ISO 16092-1`, Parçalayıcı `EN 12012-1`, Sıvı Pompası `EN 13951/809`, Santrifüj `EN 12505`, Ticari Cihaz `EN 60335-1/2-64` + **33 EN ISO 12100 tehlike matrisi satırı**) ve **52+ benzersiz yürürlükten kalkmış EN/ISO standardı** dizini (`OHSAS 18001`, `ISO/IEC 27001:2013`, `2006/42/EC`, `EN 954-1` vb.).
- **`@isohaccp/backend`** (`backend`): Fastify 5 API, gerçek PostgreSQL 16 (`@electric-sql/pglite` + `pgcrypto` veya dış `pg` Pool) üzerinde `FORCE ROW LEVEL SECURITY` + `NOBYPASSRLS` izolasyonu, `sha256_audit_ledger`, `credit_ledger`, `support_access_logs` salt-eklenebilir tetikleyicileri, White-Label `.docx`/`.pdf` firma logosu gömme, OJEU Mevzuat Sync kuyruğu (`ojeuSyncService`), tedarikçi PDF kanıt yükleme portalı (`evidencePortal.routes.ts`), `X-API-Key` kurumsal ERP API erişimi, SLA Destek Talepleri (`enterprise.routes.ts`), Proforma / %20 KDV faturalandırma ve OpenAPI 3.1 (`/api/v1/openapi.json`).
- **`@isohaccp/frontend`** (`frontend`, `:5173`): React 19 + Vite Precision Dark CAD Studio / Light Blueprint Paper arayüzü (yerel self-hosted `@fontsource` fontları), `Three.js` interaktif **11 C-Tipi 3D CAD Dijital İkiz**, 7/7 Tauri Air-Gapped IPC köprüsü (`tauriBridge.ts`), B2B Vitrin Tanıtım Sayfası (TR/EN, Demo İsteği, 1-Sayfa ROI Teklif çıktısı), KVKK/DPA/MSA/Durum sayfaları, Şirket İçi Ekip & RBAC, ve Çift Modlu Destek Gizliliği Kontrolü.
- **`@isohaccp/staff-console`** (`staff-console`, `:5174`): Fiziksel olarak ayrı React Operasyon Konsolu (`staff_db`: **11 çalışan rolü / 14 izin**, Mod 2 tam parametre + BOM + kural incelemesi, BI KPI özetleri, QBR dışa aktarma, OJEU etki analizi & onay kuyruğu, SLA destek kuyruğu, iç SHA-256 denetim defteri, zorunlu TOTP 2FA).
- **`isohaccp-airgapped`** (`src-tauri`): Hava boşluklu fabrikalar için Rust + Tauri 2.0 (`bundle.active: true`, 7/7 IPC komutu, `rusqlite` WAL kipi, SQLite değiştirilemez tetikleyicileri, kanonik JSON key-order bağımsız SHA-256 ve Ed25519 imzalı offline 233 kural doğrulaması).

---

## Hızlı Başlangıç (Yerel Geliştirme)

Ön koşullar: **Node.js >= 22**, **npm >= 10** (Rust masaüstü çekirdeği için opsiyonel **Rust/Cargo**).

```powershell
# 1. Bağımlılıkları yükle
npm install

# 2. Tüm paketleri, arka ucu, müşteri ön yüzünü (:5173), iç konsolu (:5174) ve Tauri ikonlarını derle
npm run build

# 3. Kalıcı çift PostgreSQL (customer-pglite + staff-pglite) + Müşteri (:5173) + İç Çalışan (:5174) başlat
npm run dev
```

Müşteri Portalı: **`http://127.0.0.1:5173/`** · İç Çalışan Konsolu: **`http://127.0.0.1:5174/`** (yerel geliştirme seed hesabı: `admin@isohaccp-internal.local` / `StaffAdmin!2026`).

---

## Otomatik Testler

```powershell
# 16 Vitest determinizm, RLS, siber güvenlik, depolama, ödeme adaptörü ve mevzuat test paketi
npm test

# Rust / Tauri hava boşluklu Ed25519 kural doğrulama ve SQLite WAL testleri (16 test)
cargo test --manifest-path C:\isohaccp\src-tauri\Cargo.toml
```

---

## Docker Compose & Üretim Operasyonu

```powershell
docker compose up --build
```

Üretim ortamında (`NODE_ENV=production`) en az 32 karakterli ve birbirinden farklı `JWT_SECRET`, `STAFF_JWT_SECRET`, `TOTP_ENCRYPTION_KEY` ve `PAYMENT_WEBHOOK_SECRET` değerlerini `.env` üzerinden tanımlayın (`ALLOW_SANDBOX_CHECKOUT=false`). CI/CD hattı `.github/workflows/ci.yml`, üretim işletim rehberi `docs/PRODUCTION_RUNBOOK.md` ve mimari yönetişim dokümantasyonu `docs/PROJECT_GOVERNANCE_AND_ARCHITECTURE.md` içindedir.
