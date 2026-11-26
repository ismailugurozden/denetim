# ISOHACCP Deterministic Compliance Compiler — Project Governance & System Architecture

> **Document Control**
> - **Repository / Workspace:** `isohaccp-compliance-compiler` (`package.json` v1.0.0)
> - **Owner:** Project Manager & Product Strategist (`pm_director`)
> - **Owned Directory:** `C:/isohaccp/docs`
> - **Rule Pack Baseline:** `RULE_PACK_V2026_11` (`isohaccp-eu-tr-compliance-2026-11`, v`2026.11.9-v6.0`, **233 AST rules** across **11 domains**, **33 EN ISO 12100 Type-C hazards**, **52+ unique superseded standards**)
> - **Runtime Baseline:** Node.js `>=22.0.0`, TypeScript `5.7.3`, Fastify `5.12.8`, React `19.0.0`, PostgreSQL `16` / PGlite `0.6.0` / Node `node:sqlite` + Tauri `2.0` (`rusqlite 0.32`)

---

## 1. Executive Charter & Zero-Mock Architecture Principles

### 1.1 Executive Charter
The **ISOHACCP Deterministic Compliance Compiler** (`isohaccp-compliance-compiler`) is a dual-mode (Cloud Multi-Tenant & Air-Gapped Desktop) engineering compliance compiler for industrial machinery, electrical/electronic systems, radio/cyber-connected devices, pressure vessels, ATEX equipment, food-contact machinery, HACCP plans, and ISO 9001:2026 quality management systems.

Unlike generative AI wrappers that hallucinate regulatory clauses or emit non-reproducible prose, this platform operates as a **deterministic legal-engineering compiler**:
1. Product parameters (`ProductParameterVectorSchema`, validated via `zod`) and normalized Bills of Materials (`BomRowSchema` -> `NormalizedBomReportSchema`) are hashed deterministically (`inputSha256`).
2. A versioned, SHA-256-sealed AST rule pack (`RULE_PACK_V2026_11`) and five deterministic engineering calculators (`iso12100`, `iso13849`, `haccp`, `iso9001`, `ped`) compile a reproducible Decision DAG (`DagCompilationResult`).
3. Missing certifications, lab reports, or Notified Body approvals fail closed into explicit **Evidence Locks** (`TEST_RAPORU_GEREKLİ`, `KANIT_GEREKLİ`, `SERTİFİKA_GEREKLİ`, `ONAY_GEREKLİ`, `ONAYLANMIŞ_KURULUŞ_ZORUNLU`).
4. Outputs are rendered as legally firewalled **Preliminary Drafts** (DOCX and PDF) and sealed by an explicit **Clickwrap Gate** into an append-only, hash-chained `sha256_audit_ledger`.

### 1.2 Zero-Mock Architecture Principles
Every subsystem across `packages/*`, `backend`, `frontend`, and `src-tauri` is governed by five non-negotiable engineering invariants:

| Principle | Concrete Architectural Enforcement |
| :--- | :--- |
| **1. Zero-Mock / Zero-Hallucination Compilation** | No LLM-generated regulatory text or stubbed compliance results. Every directive inclusion/exclusion, hazard score, PLr/Category, CCP/OPRP/PRP decision, PED category, and ISO 9001:2026 gap is computed purely by typed AST predicates (`AstExpr` in `packages/compiler-core/src/ast.ts`) and deterministic TypeScript calculators. |
| **2. Bit-Level Output Determinism** | Compiling the identical `ProductParameterVector` with the same `compiledAtUtc` and `RulePack` yields **byte-identical** `.docx` and `.pdf` buffers (`tests/determinism-and-docs.test.ts`). DOCX archives normalize MS-DOS timestamps across Local File Headers (`0x04034b50`) and Central Directory Headers (`0x02014b50`) via `backend/src/compiler/zipDeterminism.ts`. PDF generation embeds full DejaVu TTF fonts (`subset: false`) with deterministic `CreationDate`/`ModificationDate` and `useObjectStreams: false`. |
| **3. Fail-Closed Legal & Cryptographic Gates** | Draft downloads (`GET /api/v1/drafts/:id/download/*`) return **HTTP 403** until the tenant signs the draft-specific Clickwrap (`clickwrap_signed = true`). Production startup (`NODE_ENV=production`) hard-aborts unless `JWT_SECRET` is configured and `>= 32` characters (`backend/src/app.ts`). |
| **4. Database-Kernel Isolation & Immutability** | Tenant boundaries are enforced at the PostgreSQL engine level (`ENABLE` + `FORCE ROW LEVEL SECURITY` with `app_tenant_user NOLOGIN NOBYPASSRLS`) rather than trusting application-layer `WHERE` clauses alone. Audit ledger mutations (`UPDATE` / `DELETE`) are blocked at the database kernel via triggers in both PostgreSQL and SQLite. |
| **5. Real Adapter Parity (No In-Memory Mocks in Tests)** | Tests execute against real PGlite PostgreSQL 16 WASM (`@electric-sql/pglite`), real Node `node:sqlite` (`DatabaseSync` WAL), real `pdf-lib` / `docx` / `mammoth` / `pdfjs-dist` buffers, and compiled Rust (`src-tauri`) ledger primitives. |

---

## 2. Full 7-Role AI Project Organization Chart

To maintain strict separation of concerns, prevent cross-domain regressions, and enforce deterministic quality gates, platform delivery is structured into seven specialized roles.

```mermaid
flowchart TD
    PM["1. PM Director & Product Strategist (pm_director)"]
    PM --> REG["2. Regulatory & Core Compiler Architect"]
    PM --> SEC["3. PostgreSQL RLS & Security Architect"]
    PM --> DOC["4. Dossier & DPP Backend Engineer"]
    PM --> CAD["5. 3D WebGL CAD Architect"]
    PM --> UI["6. Lead Swiss-Industrial UI/UX Designer"]

    REG -->|"@isohaccp/compiler-core & @isohaccp/rule-packs"| DOC
    SEC -->|"001_init_postgres_rls.sql, adapters, Rust SQLite WAL"| DOC
    DOC -->|"Fastify /api/v1/* contracts, DOCX/PDF/ZIP, Verifier"| UI
    REG -->|"Hygiene Zones, ATEX, Safety Interlocks"| CAD
    CAD -->|"Three.js Digital Twin Canvas"| UI

    REG --> QA["7. Adversarial QA Critics & Live Browser E2E Verifier"]
    SEC --> QA
    DOC --> QA
    CAD --> QA
    UI --> QA
    QA -->|"Pass/Fail Release Gate"| PM
```

| # | Role | Owned Scope & Key Artifacts | Core Responsibilities & Authority |
| :--- | :--- | :--- | :--- |
| **1** | **PM Director & Product Strategist (`pm_director`)** | `docs/` | Owns governance charter, regulatory roadmap alignment (2027-01-20 Machinery, CRA, 2029-09-16 ISO 9001:2026), V1.0-to-V2.0 capability sequencing, and final release gate sign-off. |
| **2** | **Regulatory & Core Compiler Architect** | `packages/compiler-core/src/*`, `packages/rule-packs/src/*` | Owns `ProductParameterVectorSchema` (incl. `hasAdaptiveAI`, `machineSubType`, `BomRow.version`), `AstExpr` evaluator, `compileComplianceDag`, Turkish 10-digit VKN checksum (`vkn.ts`), SI unit normalization (`units.ts`), all 6 engineering calculators (`iso12100`, `iso13849`, `haccp`, `iso9001`, `ped`, `phase2Regimes`), the **200-rule** `RULE_PACK_V2026_11`, and the **52-entry** `SUPERSEDED_STANDARDS_REGISTRY`. |
| **3** | **PostgreSQL RLS & Security Architect** | `backend/migrations/*`, `backend/src/db/*`, `backend/src/auth/*`, `src-tauri/src/*` | Owns `001_init_postgres_rls.sql`, `app_tenant_user` least-privilege grants, `FORCE ROW LEVEL SECURITY` policies, `PostgresDatabaseAdapter` (PostgreSQL 16 & PGlite), `SqliteDatabaseAdapter` (air-gapped tenant subquery scoping), `src-tauri` Rust WAL ledger (`ledger.rs`, `vkn.rs`), JWT/scrypt auth, and `computeLedgerRecordHash`. |
| **4** | **Dossier & DPP Backend Engineer** | `backend/src/compiler/*`, `backend/src/routes/*`, `backend/src/app.ts` | Owns `documentIrBuilder.ts`, `docxGenerator.ts`, `pdfGenerator.ts` (4-layer watermark & XMP), `zipDeterminism.ts`, `gapScanner.ts`, Fastify REST endpoints (`/api/v1/scanner`, `/auth`, `/billing`, `/clients`, `/drafts`, `/legal`, `/ledger`), and V2.0 DPP/QR, CycloneDX v1.5 SBOM, 5-file `.ZIP`, and Public Verifier backends. |
| **5** | **3D WebGL CAD Architect** | `frontend/src/cad/*` (V2.0), Three.js scene pipelines (`three ^0.187.0`) | Owns parametric 3D industrial twin rendering in WebGL, mapping `HygieneZone` (`food_zone`, `splash_zone`, `non_food_zone`), `AtexZone`, moving-part guard interlocks, pressure vessels, and interactive Evidence Lock spatial pins. |
| **6** | **Lead Swiss-Industrial UI/UX Designer** | `frontend/src/components/*`, `frontend/src/styles/editorial.css`, `frontend/src/workers/*` | Owns the Swiss-Industrial editorial interface (`PlgScannerView`, `CompilerStudioView`, `DecisionDagSvg`, `DraftInspectorTabs`, `AuditLedgerView`, `BillingAndClientsView`, `ClickwrapSignModal`, `bomParser.worker.ts`) and V2.0 nameplate/verifier UI. |
| **7** | **Adversarial Design/Code QA Critics + Live Browser E2E Verifier** | `tests/*.test.ts`, `scripts/start-e2e.mjs` | Exercises adversarial inputs (invalid VKNs, cross-tenant RLS probes, SQLite mutation triggers, missing JWT secret in production, superseded standards), verifies bit-level DOCX/PDF determinism, and runs live headless/browser E2E checks across backend + Vite frontend. |

---

## 3. Regulatory Coverage Matrix

The compiler engine encodes **200 unique AST rules** across **10 regulatory domains** (`RULE_PACK_V2026_11`, `version: 2026.11.5-v4.2`) plus **52 unique superseded standard/directive entries** (`SUPERSEDED_STANDARDS_REGISTRY`) used by the PLG Gap Scanner (`gapScanner.ts`).

### 3.1 Normative Framework Matrix

| Regulatory / Standard Framework | Cutoff / Transition / Legal Scope | Compiler Implementation (`dag.ts`, `rule-packs`, `calculators`) | Mutual Exclusion & Mandatory Evidence Locks |
| :--- | :--- | :--- | :--- |
| **Machinery Directive `2006/42/EC`** | Valid for `marketDate < 2027-01-20` when `hasMovingParts == true`. Repealed Art. 51 on `2027-01-20`. | `dag.ts` (`MACHINERY_REGULATION_CUTOFF = '2027-01-20'`); `machinery.rules.ts` (35 rules); `iso12100.ts`, `iso13849.ts`. | **Absorbs LVD (`2014/35/EU`)** via Annex I §1.5.1. LVD is mandatorily placed in `excludedDirectives`; `EN 60204-1:2018` is applied in Technical File. |
| **Machinery Regulation `(EU) 2023/1230`** | Mandatory cutoff **`2027-01-20`** (`marketDate >= 2027-01-20` with `hasMovingParts == true`). | `dag.ts` switches DoC directive from `2006/42/EC` to `(EU) 2023/1230` (Annex III §1.5.1); flags `2006/42/EC` as `excluded_by_mutual_exclusion`. | **Absorbs LVD (`2014/35/EU`)**. High-risk Annex I (`isHighRiskAnnexI`) sets `notifiedBodyMandatory = true` and adds `EN ISO 14119:2013` & `EN ISO 13850:2015`. |
| **Low Voltage Directive `2014/35/EU` (LVD)** | Standalone scope: `50–1000 VAC` or `75–1500 VDC` **only** when `!hasMovingParts && !hasRadioModule`. | `dag.ts` §3; `electrical.rules.ts` (`ELEC-001`, `ELEC-002`, `ELEC-011`, `ELEC-012`, `ELEC-021`). | **Never appears on EU DoC** if Machinery (`2006/42/EC` or `(EU) 2023/1230`) or RED (`2014/53/EU`) is active. |
| **EMC Directive `2014/30/EU`** | Standalone scope: `!hasRadioModule && (hasElectronicControl \|\| voltageAc >= 50 \|\| voltageDc >= 12)`. | `dag.ts` §4; `electrical.rules.ts` (`ELEC-003`, `ELEC-004`, `ELEC-014..016`, `ELEC-020`); `EN IEC 61000-6-2/6-4`. | **Mandatorily excluded from EU DoC** when `hasRadioModule == true` (absorbed by RED Art. 3(1)(b)). |
| **Radio Equipment Directive `2014/53/EU` (RED)** | Active when `hasRadioModule == true`. Covers Art. 3(1)(a), 3(1)(b), 3(2), Delegated Reg `(EU) 2022/30` & `EN 18031-1/2:2024`. | `dag.ts` §2; `radio-cyber.rules.ts` (`RAD-001..RAD-013`); `EN 300 328 V2.2.2`, `EN 301 489-1 V2.2.3`. | **Absorbs BOTH LVD & EMC** regardless of lower voltage limit (`2014/53/EU` Art. 3(1)(a)-(b)). Always pairs with CRA `(EU) 2024/2847`. |
| **Cyber Resilience Act `(EU) 2024/2847` (CRA)** | Active when `hasRadioModule == true` or `(hasSoftwareOrFirmware && hasElectronicControl)`. | `dag.ts` §2; `radio-cyber.rules.ts` (`RAD-014..RAD-018`); `EN IEC 62443-4-2`. | Requires Annex VII risk assessment (`RAD-014`), zero known exploitable CVEs (`RAD-015`), **machine-readable CycloneDX/SPDX SBOM (`RAD-016`)**, 24h/72h ENISA/CSIRT CVD (`RAD-017`), and signed OTA (`RAD-018`). |
| **Pressure Equipment Directive `2014/68/EU` (PED)** | `maxPressureBar > 0.5`. Annex II Tables 1–4 across `group1_gas`, `group2_gas`, `group1_liquid`, `group2_liquid`. | `calculators/ped.ts` (`calculatePedCategory`); `pressure-atex.rules.ts` (`PATX-001..PATX-005`); `EN 13445-1..5`, `EN 13480-1..5`, `EN ISO 4126-1`. | `SEP` (Art. 4(3)) is marked `not_applicable` on DoC and bears no PED CE mark. `CAT_II`, `CAT_III`, `CAT_IV` trigger `notifiedBodyMandatory = true` and `PATX-002` (`[ONAYLANMIŞ_KURULUŞ_ZORUNLU]`). |
| **Simple Pressure Vessels `2014/29/EU` (SPVD)** | Series air/nitrogen vessels (`group2_gas`, `!foodContact`, `!SEP`), `0.5 < PS <= 30 bar`, `PS*V > 50 bar*L`. | `dag.ts` line 337–342; `pressure-atex.rules.ts` (`PATX-006`); `EN 286-1`. | Evaluated only for non-food `group2_gas` vessels above SEP; triggers Notified Body Module B/C1/C2 lock (`[ONAYLANMIŞ_KURULUŞ_ZORUNLU]`). |
| **ATEX Directive `2014/34/EU`** | Active when `atexZone != 'none'` (`zone_2_22` -> Cat 3, `zone_1_21` -> Cat 2, `zone_0_20` -> Cat 1). | `dag.ts` §7; `pressure-atex.rules.ts` (`PATX-007..PATX-010`); `EN IEC 60079-0:2018`, `EN 1127-1:2019`, `EN ISO 80079-36/37:2016` (Ex h). | `zone_0_20` and `zone_1_21` set `notifiedBodyMandatory = true`; `PATX-010` enforces Cat 1 EU-Type Examination + QAN/PQAN lock. |
| **RoHS `2011/65/EU + (EU) 2015/863`** | Active for EEE (`hasElectronicControl \|\| hasRadioModule \|\| voltageAc > 0 \|\| voltageDc > 0`). | `dag.ts` §5; `electrical.rules.ts` (`ELEC-005`, `ELEC-006`, `ELEC-022`); `EN IEC 63000:2018`. | **LSSIT Exclusion:** If `isLargeScaleStationaryIndustrialTool == true`, RoHS Art. 2(4)(d) places RoHS into `excludedDirectives`. |
| **Food Contact Materials `(EC) 1935/2004`** | Active when `foodContact == true`. Paired with `(EU) 10/2011` (plastics) & `(EC) 2023/2006` (GMP). | `dag.ts` §8; `haccp-food.rules.ts` (`HACC-017..HACC-019`, `HACC-022` `EN 10204 Type 3.1`). | Requires Art. 16 written DoC (`SERTİFİKA_GEREKLİ`), OML `<= 10 mg/dm2` / SML migration testing, and AISI 304/316L heat-number traceability. |
| **Hygienic Design `EN 1672-2:2020`** | Active when `foodContact == true` (plus `hasMovingParts` for `HACC-020`) and `EN ISO 14159:2008`. | `haccp-food.rules.ts` (`HACC-020`, `HACC-021`); `calculators/haccp.ts` (`HygieneZone`: `food_zone`, `splash_zone`, `non_food_zone`). | Enforces `Ra <= 0.8 um` (`surfaceRoughnessRequirementRaUm`) in food zones, internal corner radii `>= 3 mm`, CIP self-drainability, and dead-leg `L/D <= 1.5`. |
| **ISO 22000:2018 HACCP** | Active when `foodContact == true` or `isFoodProcessFacility == true`. | `haccp-food.rules.ts` (`HACC-001..016`, `HACC-023..025`); `calculators/haccp.ts` (Q1–Q4 Codex decision tree). | Classifies hazards into `CCP`, `OPRP`, or `PRP`; binds critical limits, monitoring methods, corrective actions, and verification record locks. |
| **ISO 9001:2026 QMS** | Active when `isoScope == true`. IAF mandatory transition deadline **`2029-09-30`**. | `iso9001-2026.rules.ts` (25 rules); `calculators/iso9001.ts` (`transitionDeadline: '2029-09-30'`). | Evaluates 10-point `Iso9001ChecklistInputSchema` (climate change Clause 4.1, quality culture & ethics Clause 5.1, ECN Clause 6.3, digital traceability, CAPA) and computes `readinessPercent`. |

### 3.2 Rule Pack Distribution (`RULE_PACK_V2026_11`)
- `machinery.rules.ts`: **35 rules** (incl. `(EU) 2023/1230` Annex I Part A `hasAdaptiveAI` Module B lock & Type-C harmonized machinery rules `EN 453/454/12505/13951/415/10218/619/12012/16092/13855`)
- `electrical.rules.ts`: **24 rules** (incl. `EN 60335-1:2023` & `EN 60335-2-64` commercial appliance safety)
- `radio-cyber.rules.ts`: **18 rules**
- `pressure-atex.rules.ts`: **10 rules**
- `haccp-food.rules.ts`: **25 rules**
- `iso9001-2026.rules.ts`: **25 rules**
- V4.0/V4.2/V6.0 Extended Domains (`iso-ims` 16, `ce-extended` 17 incl. `EN 1090-1`/`EN ISO 13688`/`EN 60601-1`, `gfsi-food` 15, `sectoral-global` 15, `c-type-machinery` 33 across all 11 specialized machine classes): **96 rules** (**233 AST rules total across 11 domains**)
- `superseded.registry.ts`: **52+ unique obsolete/withdrawn standards & directives** (e.g., `OHSAS 18001`, `ISO/IEC 27001:2013`, `EN 954-1`, `EN 1050`, `EN 60950-1`, `2006/42/EC`, `ISO 9001:2015`, `93/42/EEC MDD`).
- Production Operations & CI: `.github/workflows/ci.yml` (ESLint + Vite/TS builds + `real-postgres-16-rls` + Rust + Playwright E2E) + `docs/PRODUCTION_RUNBOOK.md` (`STORAGE_MODE=local` default, `ENFORCE_STAFF_2FA=true`, Stripe/iyzico adapters, KDV/Proforma, `X-API-Key`, White-Label Logo, SLA tickets, OJEU sync queue).

---

## 4. Dual Deployment Topology

The platform guarantees identical deterministic compilation and hash-chained audit guarantees across two physical deployment models via a shared `DatabaseAdapter` contract (`backend/src/db/types.ts`).

```mermaid
flowchart LR
    subgraph Cloud["Topology A: Cloud Multi-Tenant (SaaS / Enterprise)"]
        FE1["React 19 + Vite UI"] -->|"REST / JWT"| API1["Fastify 5 Backend (@isohaccp/backend)"]
        API1 -->|"PostgresDatabaseAdapter (pg / PGlite)"| PG["PostgreSQL 16 (postgres:16-alpine)"]
        PG -->|"SET LOCAL app.current_tenant_id + FORCE RLS"| RLS["app_tenant_user (NOLOGIN NOBYPASSRLS)"]
        PG -->|"pg_advisory_xact_lock(72232026)"| LED1["sha256_audit_ledger (BEFORE UPDATE/DELETE Trigger)"]
    end

    subgraph AirGapped["Topology B: Air-Gapped Desktop (Defense / Regulated Plant)"]
        FE2["React 19 UI inside Tauri 2.0 WebView"] -->|"IPC Commands"| TAURI["Tauri 2.0 Rust Core (src-tauri)"]
        FE2 -->|"Local Loopback"| API2["Local Node Backend (DB_MODE=sqlite)"]
        TAURI -->|"rusqlite 0.32 (bundled)"| WAL1["Local SQLite WAL (synchronous=FULL)"]
        API2 -->|"SqliteDatabaseAdapter (node:sqlite)"| WAL1
        WAL1 -->|"BEFORE UPDATE/DELETE RAISE(ABORT)"| LED2["sha256_audit_ledger (Zero-Network Chain)"]
    end
```

### 4.1 Cloud Multi-Tenant Topology (PostgreSQL 16 RLS)
Defined in `docker-compose.yml` (`postgres:16-alpine`, `staff_postgres`, `backend`, `frontend`, `staff_console`) and initialized by `backend/migrations/001_init_postgres_rls.sql` + `002_init_staff_db.sql`:
- **Role Hardening:** Creates non-privileged `app_tenant_user NOLOGIN NOBYPASSRLS`. All tenant-scoped transactions execute under `SET LOCAL ROLE app_tenant_user` and `SELECT set_config('app.current_tenant_id', $1, true)` inside `PostgresDatabaseAdapter.withTenant()`, while non-superuser system transactions use scoped `app.bypass_rls_system = 'on'`.
- **Mandatory Row-Level Security (`FORCE ROW LEVEL SECURITY`):** Enabled and forced on all multi-tenant tables (`consultant_clients`, `products`, `compiled_drafts`, `evidence_unlocks`, `evidence_uploads`, `supplier_upload_tokens`, `credit_ledger`, `sha256_audit_ledger`, `tenant_invitations`, `support_access_grants`, `support_access_logs`, `tenant_notifications`, `support_tickets`, `support_ticket_messages`, `tenant_api_keys`, `product_events`). Append-only immutability triggers guard `sha256_audit_ledger`, `credit_ledger`, `support_access_logs`, and `staff_db.staff_audit_ledger`.
- **Ledger Concurrency & Integrity:** `signClickwrapAndAppendLedger` acquires `pg_advisory_xact_lock(72232026)` to serialize `prev_ledger_hash` chaining across concurrent tenants, then verifies the previous tail hash before inserting.
- **Zero-Config Local Parity:** When `DATABASE_URL` is omitted, `PostgresDatabaseAdapter` boots `@electric-sql/pglite` (`pglite-postgres-16`) executing the exact same `001_init_postgres_rls.sql` schema, RLS policies, and PL/pgSQL triggers.

### 4.2 Air-Gapped Topology (Tauri 2.0 + Rust SQLite WAL)
Designed for defense, nuclear, pharmaceutical, and air-gapped factory floors requiring zero external network egress:
- **Tauri 2.0 Native Rust Core (`src-tauri/`):** `src-tauri/src/ledger.rs` (`AirGappedLedger`) opens a local SQLite database with `rusqlite` (`bundled`), enforces `PRAGMA journal_mode = WAL`, `PRAGMA synchronous = FULL`, `PRAGMA foreign_keys = ON`, and `busy_timeout(5s)`, and exposes `get_airgapped_status`, `validate_vkn_cmd`, `append_airgapped_ledger`, `verify_airgapped_ledger`, and `list_airgapped_ledger` via Tauri IPC (`src-tauri/src/lib.rs`).
- **Node `sqliteAdapter.ts` (`DB_MODE=sqlite`):** Mirrors PostgreSQL semantics on `node:sqlite` (`DatabaseSync`) with WAL durability, PostgreSQL-to-SQLite SQL translation, and automatic subquery tenant scoping (`(SELECT * FROM main.<table> WHERE tenant_id = '<uuid>')`) across all `RLS_TABLES`.
- **Parity Guarantee:** Both `src-tauri/src/ledger.rs` and `backend/src/db/sqliteAdapter.ts` install `BEFORE UPDATE` and `BEFORE DELETE` SQLite triggers emitting the exact Turkish abort error (`sha256_audit_ledger tablosu salt-eklenebilir yapidadir; gecmis denetim kayitlari degistirilemez.`) and share identical canonical SHA-256 hash computation.

---

## 5. Legal Firewall, 4-Layer Watermark & Immutable SHA-256 Ledger

### 5.1 Statutory & Regulatory Foundation
- **Law No. 7223 (7223 Sayılı Ürün Güvenliği ve Teknik Düzenlemeler Kanunu, Art. 7):** Places non-delegable pre-market conformity, testing, and CE marking responsibility strictly on the manufacturer / authorized representative.
- **Turkish Code of Obligations (TBK m.115–116):** Establishes contractual liability boundaries for software-generated engineering drafts (subject to mandatory gross negligence / statutory exceptions).
- **Turkish Commercial Code (TTK m.18/2):** Enforces prudent merchant standard (*basiretli tacir*) upon B2B registrants validated via official 10-digit Turkish Tax ID (`vkn.ts` / `src-tauri/src/vkn.rs`).
- **EU Blue Guide 2022:** Distinguishes preparatory technical documentation from a legally executed EU Declaration of Conformity (DoC).

### 5.2 Evidence Lock Firewall (5 Prefixes)
Unresolved engineering dependencies are never silently assumed compliant. `RuleNode.evidenceLockPrefix` injects explicit red-highlighted locks into the `DocumentIR`, DOCX, and PDF:
1. `[TEST_RAPORU_GEREKLİ]` — Accredited lab test report missing (e.g., EN 60204-1, EN 13445 hydro test, EN 1672-2 Ra profilometer, CVE scan).
2. `[KANIT_GEREKLİ]` — Engineering/process evidence missing (e.g., ISO 12100, CycloneDX/SPDX SBOM, ISO 9001:2026 records).
3. `[SERTİFİKA_GEREKLİ]` — Component/material/safety accessory certificate missing (e.g., PED Cat IV relief valve, (EC) 1935/2004 DoC, EN 10204 3.1).
4. `[ONAY_GEREKLİ]` — Responsible engineer calculation/zone approval required (e.g., ISO 13849-1 PLr, PED fluid group, ATEX zone mapping, CRA risk assessment).
5. `[ONAYLANMIŞ_KURULUŞ_ZORUNLU]` — Mandatory Notified Body assessment required (Machinery Annex I high-risk, PED Cat II–IV, SPVD `PS*V > 50`, ATEX Cat 1).

Unlocked items via `POST /api/v1/drafts/:id/evidence` re-compile the draft deterministically and record `report_reference`, `accredited_lab`, `issued_date`, and `verified_by_engineer` in `evidence_unlocks`—and are permanently frozen once Clickwrap is signed (`HTTP 409`).

### 5.3 4-Layer Watermark & Document Firewall (`pdfGenerator.ts` & `docxGenerator.ts`)
Every generated PDF enforces four independent tamper-evident draft layers across all pages (`applyPageFirewallOverlays` & `generateDeterministicPdf`):
1. **Layer 1 — Per-Page Header Strip:** Red-bordered banner at the top of every page displaying `ÖN TASLAK (DRAFT) · ONAYSIZ MÜHENDİSLİK ÇIKTISI · VKN: <vkn> · <modelCode>` (or localized English equivalent).
2. **Layer 2 — Per-Page Cryptographic Footer Strip:** Monospace footer on every page citing `7223 S.K. & TBK m.115-116`, truncated `Input SHA-256` (16 hex chars), `RulePack SHA-256` (12 hex chars), and `Page X / Y`.
3. **Layer 3 — 42-Degree Diagonal Semi-Transparent Watermark:** Rendered across every page (`TASLAK - RESMİ BELGE DEĞİLDİR` / `DRAFT - NOT AN OFFICIAL DOCUMENT` at `opacity: 0.11`, `degrees(42)`) plus a secondary diagonal stamp (`DRAFT · <draftVersion> · VKN <vkn>`).
4. **Layer 4 — Embedded XMP XML Metadata Stream:** PDF Catalog `/Metadata` stream (`xmlns:isohaccp="https://isohaccp.io/ns/compliance/1.0/"`) embedding `DraftVersion`, `InputPayloadSha256`, `RulePackSha256`, `ManufacturerVkn`, `CompiledAtUtc`, and `UnresolvedLockCount`.

*(DOCX documents mirror Layers 1–2 via OOXML `Header`, `Footer`, and cover/section `createDraftBanner` tables.)*

### 5.4 Clickwrap Gate -> Immutable SHA-256 Ledger Flow
1. **Registration Acceptance:** `POST /api/v1/auth/register` persists `accepted_ttk18` and `accepted_tbk115` with timestamp `accepted_at` in `users`.
2. **Download Lock:** `GET /api/v1/drafts/:id/download/docx` and `/pdf` strictly reject unsigned drafts (`clickwrap_signed = false`) with **HTTP 403**.
3. **Clickwrap Execution (`POST /api/v1/drafts/:id/sign-clickwrap`):** Requires `acceptedDraftStatus === true`, `acceptedTbk115 === true`, `acceptedLiabilityCap === true`, and `confirmedVkn` matching the product manufacturer's VKN, stamping `CLICKWRAP_VERSION = 'CW-2026.1-TBK115-TTK18'`.
4. **Atomic Hash-Chain Seal (`signClickwrapAndAppendLedger`):** Inside a single serialized transaction, the draft is marked `clickwrap_signed = true` and a new record is appended to `sha256_audit_ledger` chained from `prev_ledger_hash` (starting at `GENESIS_PREV_HASH = '0'.repeat(64)`):
   ```
   ledger_record_hash = SHA256(
     tenant_id | compiled_draft_id | signer_tax_id | clickwrap_version |
     signer_ip | input_payload_sha256 | rule_pack_sha256 |
     docx_sha256 | pdf_sha256 | prev_ledger_hash
   )
   ```
5. **Chain Verification:** `GET /api/v1/ledger/verify` (Cloud) and `verify_airgapped_ledger` (Tauri) recompute every row's SHA-256 hash sequentially from sequence 1 and verify `prev_ledger_hash` continuity.

---

## 6. Shipped Strategic Modules (V2.0–V4.3 Production Baseline)

On top of the V1.0 core compiler, dual DB engines, and DOCX/PDF generators, the platform ships five strategic delivery modules and V4.3 commercial hardening:

| Strategic Module | Core Foundation | Shipped Deliverable & Architecture |
| :--- | :--- | :--- |
| **1. 3D CAD Digital Twin** | `three` (`^0.187.0`) & `@types/three` installed in `frontend/package.json`; `HygieneZoneSchema`, `AtexZoneSchema`, `hasMovingParts`, `vesselVolumeL` in `schemas.ts`. | Interactive Three.js WebGL Digital Twin in Studio allowing engineers to visualize machine/vessel geometry, color-coded EN 1672-2 hygiene zones (`food_zone` / `splash_zone` / `non_food_zone`), ATEX zone envelopes, E-Stop/guard interlocks, and clickable 3D pins bound to `EvidenceLock` IDs. |
| **2. Statutory CE Nameplate + QR DPP** | `qrcode` (`^1.5.4`) installed in both `backend/package.json` and `frontend/package.json`; `serialPrefix`, `ipRating`, `voltageAc/Dc`, `maxPressureBar`, `atexZone`, `docDirectives` in compiler output. | Deterministic vector SVG/PDF Statutory CE Rating Plate generator rendering CE mark geometry, Notified Body 4-digit ID placeholder/number, electrical/pressure/ATEX ratings, and an embedded **Digital Product Passport (DPP) QR code** encoding `inputSha256` + `rulePackSha256` + verification URI. |
| **3. CRA CycloneDX v1.5 SBOM** | `RAD-016` in `radio-cyber.rules.ts` mandates machine-readable CycloneDX/SPDX SBOM; `BomCategorySchema` includes `software_firmware`; `hasSoftwareOrFirmware` triggers CRA `(EU) 2024/2847`. | Dedicated CycloneDX v1.5 JSON compiler/validator synthesizing `metadata.component`, firmware/OS BOM rows (`purl`, hashes, licenses), and VEX/CVE zero-known-exploitable attestation linked to `RAD-015`/`RAD-016` evidence locks. |
| **4. Deterministic 5-File Technical File `.ZIP`** | `backend/src/compiler/zipDeterminism.ts` (`normalizeZipTimestamps` rewriting PKZIP MS-DOS headers `0x02014b50` & `0x04034b50`). | Single-click deterministic `.zip` dossier packaging **5 canonical artifacts** with normalized UTC timestamps: (1) Technical File `.pdf`, (2) Technical File `.docx`, (3) EU DoC Draft + Nameplate `.pdf`, (4) CRA `sbom.cdx.json`, and (5) `manifest.sha256.json` signed against the ledger entry. |
| **5. Public Customs / Auditor Hash Verifier** | `GET /api/v1/ledger/verify` (authenticated), `verifyAuditChain` in `postgresAdapter.ts` / `sqliteAdapter.ts`, and `verify_airgapped_ledger` in `src-tauri/src/ledger.rs`. | Zero-authentication public verification endpoint & UI (`/verify`) accepting an uploaded PDF/DOCX/ZIP or SHA-256 digest and returning cryptographic proof of RulePack version, Clickwrap timestamp, and ledger chain inclusion—without leaking tenant PII, VKN, or `signer_ip`. |

---

## 7. Release Acceptance Criteria & Verification Gates

No release (V1.x maintenance or V2.0 module promotion) may be tagged or deployed unless **all seven deterministic gates** pass after the final edit:

| Gate | Command / Mechanism | Mandatory Pass Criteria |
| :--- | :--- | :--- |
| **Gate 1: Workspace Compilation & Ed25519 RulePack** | `npm run build` | `scripts/generate-icons.mjs`, `sign-rulepack-ed25519.mjs`, and TypeScript/Vite builds succeed with **0 errors** across all 5 workspaces (`compiler-core`, `rule-packs`, `backend`, `frontend`, `staff-console`). |
| **Gate 2: Regulatory & DAG Determinism** | `npx vitest run tests/dag-and-rules.test.ts` + `v4-global-standards.test.ts` | Verifies **200** unique AST rules across 10 domains, **52** superseded entries, Turkish VKN checksums, SI unit BOM normalization, `2027-01-20` Machinery cutoff & LVD exclusion, RED LVD+EMC dual exclusion, and all 6 calculators. |
| **Gate 3: Bit-Level DOCX/PDF Determinism & 4-Layer Firewall** | `npx vitest run tests/determinism-and-docs.test.ts` | Verifies byte-for-byte identical DOCX (with 45° VML watermark) & PDF SHA-256 digests across compilations, full Turkish Unicode glyph rendering (DejaVu `subset: false`), XMP metadata stream, and TR/EN localized 4-layer page overlays. |
| **Gate 4: PostgreSQL 16 RLS & Immutable Ledger** | `npx vitest run tests/postgres-rls-ledger.test.ts` + `real-postgres-rls.test.ts` | Executes against real PostgreSQL 16 (PGlite + external PG16 in CI): rejects invalid VKN, proves 9-table `FORCE RLS` isolation, enforces HTTP 403 pre-Clickwrap download block, and validates multi-tenant SHA-256 chain integrity + trigger rejection. |
| **Gate 5: PLG Scanner, Billing & Multi-Client Isolation** | `npx vitest run tests/scanner-and-billing.test.ts` | Verifies plain-text and real `.docx` gap scanning, HTTP 402 credit exhaustion gate, double-entry `credit_ledger` checkout (`$49`/`$79`), Stripe/iyzico adapters, and consultant multi-client management. |
| **Gate 6: Air-Gapped SQLite WAL & Rust Core** | `npx vitest run tests/sqlite-airgapped-adapter.test.ts` + `cargo test --manifest-path src-tauri/Cargo.toml` | Verifies full SQLite WAL register/compile/atomic Clickwrap/download/ledger-verify parity, production secret guards (`NODE_ENV=production`), and Rust compilation/tests for `AirGappedLedger`, `rulepack.rs`, and `vkn.rs` (`0` warnings). |
| **Gate 7: Live Dual-Port Browser Verification** | `npm run dev` (backend `:3001` + frontend `:5173` + staff-console `:5174`) | Full-stack smoke & browser E2E walkthrough: `/api/v1/health` returns `ruleCount: 200`, PLG scanner uploads & scores, Studio compiles draft with C-type subtypes, Evidence Lock unlocks, Clickwrap seals ledger, all 5 deliverables unlock, and Staff Console verifies `:5174` isolation cleanly. |

---

## 8. V3.0 Dual-Plane Control Architecture, Separate Databases & Dual-Side RBAC

### 8.1 Physical Database & Frontend Plane Isolation
- **Customer Portal & 3D Studio (`frontend/`, `http://127.0.0.1:5173`)**: Connects to `customer_db` (`001_init_postgres_rls.sql`, PostgreSQL RLS `FORCE ROW LEVEL SECURITY` / SQLite WAL). Contains zero routes or references to the internal Staff Console.
- **Internal Staff Control Plane (`staff-console/`, `http://127.0.0.1:5174`)**: Completely separate Vite React app authenticating strictly against `staff_db` (`002_init_staff_db.sql`: `staff_users`, `staff_sessions`, `staff_tenant_notes`, and immutable `staff_audit_ledger`).
- **Dual-Realm JWT Firewall (`backend/src/auth/security.ts`)**: `JWT_SECRET` signs `realm: 'customer'` tokens while distinct `STAFF_JWT_SECRET` signs `realm: 'staff'` tokens bound to `staff_sessions`. Cross-plane token reuse returns `HTTP 401`.

### 8.2 Dual-Side RBAC & Dual-Mode Customer Data Privacy
- **Customer Roles (`tenant_owner` / `owner`, `tenant_admin`, `lead_engineer`, `legal_signer`, `consultant_specialist`, `viewer_auditor`)**: Enforced server-side via `requireCustomerPermission(...)`. Engineers compile drafts and unlock evidence (`403` on Clickwrap/billing); Legal Signers sign Clickwrap and manage timed support grants (`403` on compiling); Viewers have strictly read-only inspection (`403` on writes/downloads).
- **Staff Roles (`staff_super_admin`, `staff_ceo`, `staff_cto`, `staff_ciso`, `staff_compliance_engineer`, `staff_finance_ops`, `staff_sales_ae`, `staff_csm`, `staff_support_specialist`, `staff_revops_analyst`, `staff_internal_auditor`)**: Enforced server-side across **14 granular `StaffPermission`s** via `requireStaffPermission(...)`. Finance Ops manages credits/subscriptions without inspecting technical drafts (`403`).
- **Dual-Mode Support Privacy Gate (`support_access_grants` + `support_access_logs`)**:
  - **Mode 1 (Default — Zero Content Access)**: Staff only see tenant VKN/package metadata; inspecting customer BOM/IR/DOCX/PDF fails closed with `HTTP 403 SUPPORT_GRANT_REQUIRED`.
  - **Mode 2 (Time-Bounded Customer-Approved Support Grant)**: Customer `tenant_owner`/`tenant_admin`/`legal_signer` grants a timed, revocable read-only window; every authorized staff inspection is atomically sealed into BOTH `staff_db.staff_audit_ledger` and customer-visible `customer_db.support_access_logs`.
