-- PostgreSQL 15+ Multi-Tenant RLS + Append-Only SHA-256 Cryptographic Audit Ledger
-- 7223 s. Kanun, 6102 s. TTK m.18/2, 6098 s. TBK m.115-116 uyumlu hukuki izolasyon semasi

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_tenant_user') THEN
        CREATE ROLE app_tenant_user NOLOGIN NOBYPASSRLS;
    END IF;
END
$$;

CREATE TABLE IF NOT EXISTS tenants (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_name VARCHAR(255) NOT NULL,
    vkn VARCHAR(32) UNIQUE NOT NULL,
    country_code VARCHAR(4) NOT NULL DEFAULT 'TR',
    tax_id_type VARCHAR(16) NOT NULL DEFAULT 'TR_VKN',
    address TEXT NOT NULL,
    subscription_tier VARCHAR(32) NOT NULL DEFAULT 'free_trial',
    subscription_status VARCHAR(24) NOT NULL DEFAULT 'active',
    billing_interval VARCHAR(16) NOT NULL DEFAULT 'monthly',
    subscription_started_at TIMESTAMPTZ,
    current_period_end TIMESTAMPTZ,
    canceled_at TIMESTAMPTZ,
    external_customer_id VARCHAR(160),
    external_subscription_id VARCHAR(160),
    utm_source VARCHAR(120),
    utm_medium VARCHAR(120),
    utm_campaign VARCHAR(120),
    assigned_csm_staff_id UUID,
    draft_credits INTEGER NOT NULL DEFAULT 1,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE tenants ALTER COLUMN vkn TYPE VARCHAR(32);
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS country_code VARCHAR(4) NOT NULL DEFAULT 'TR';
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS tax_id_type VARCHAR(16) NOT NULL DEFAULT 'TR_VKN';
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS subscription_status VARCHAR(24) NOT NULL DEFAULT 'active';
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS billing_interval VARCHAR(16) NOT NULL DEFAULT 'monthly';
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS subscription_started_at TIMESTAMPTZ;
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS current_period_end TIMESTAMPTZ;
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS canceled_at TIMESTAMPTZ;
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS external_customer_id VARCHAR(160);
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS external_subscription_id VARCHAR(160);
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS utm_source VARCHAR(120);
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS utm_medium VARCHAR(120);
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS utm_campaign VARCHAR(120);
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS assigned_csm_staff_id UUID;

CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    full_name VARCHAR(160) NOT NULL,
    role VARCHAR(32) NOT NULL DEFAULT 'owner',
    is_active BOOLEAN NOT NULL DEFAULT true,
    invited_by_user_id UUID,
    email_verified BOOLEAN NOT NULL DEFAULT false,
    email_verified_at TIMESTAMPTZ,
    token_version INTEGER NOT NULL DEFAULT 1,
    accepted_ttk18 BOOLEAN NOT NULL,
    accepted_tbk115 BOOLEAN NOT NULL,
    accepted_at TIMESTAMPTZ NOT NULL,
    must_accept_legal BOOLEAN NOT NULL DEFAULT false,
    last_login_at TIMESTAMPTZ,
    last_active_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE users ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE users ADD COLUMN IF NOT EXISTS invited_by_user_id UUID;
ALTER TABLE users ADD COLUMN IF NOT EXISTS email_verified BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE users ADD COLUMN IF NOT EXISTS email_verified_at TIMESTAMPTZ;
ALTER TABLE users ADD COLUMN IF NOT EXISTS token_version INTEGER NOT NULL DEFAULT 1;
ALTER TABLE users ADD COLUMN IF NOT EXISTS must_accept_legal BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE users ADD COLUMN IF NOT EXISTS last_login_at TIMESTAMPTZ;
ALTER TABLE users ADD COLUMN IF NOT EXISTS last_active_at TIMESTAMPTZ;

CREATE TABLE IF NOT EXISTS auth_tokens (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_type VARCHAR(32) NOT NULL,
    token_hash CHAR(64) UNIQUE NOT NULL,
    expires_at TIMESTAMPTZ NOT NULL,
    used_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_auth_tokens_user_id ON auth_tokens(user_id);
CREATE INDEX IF NOT EXISTS idx_auth_tokens_hash ON auth_tokens(token_hash);

CREATE TABLE IF NOT EXISTS consultant_clients (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
    client_name VARCHAR(200) NOT NULL,
    client_vkn VARCHAR(32) NOT NULL,
    country_code VARCHAR(4) NOT NULL DEFAULT 'TR',
    client_address TEXT NOT NULL,
    sector VARCHAR(80),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE consultant_clients ALTER COLUMN client_vkn TYPE VARCHAR(32);
ALTER TABLE consultant_clients ADD COLUMN IF NOT EXISTS country_code VARCHAR(4) NOT NULL DEFAULT 'TR';

CREATE TABLE IF NOT EXISTS products (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
    client_id UUID REFERENCES consultant_clients(id) ON DELETE SET NULL,
    product_name VARCHAR(200) NOT NULL,
    model_code VARCHAR(80) NOT NULL,
    input_json JSONB NOT NULL,
    input_sha256 CHAR(64) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS compiled_drafts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
    product_id UUID NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
    client_id UUID REFERENCES consultant_clients(id) ON DELETE SET NULL,
    rule_pack_version VARCHAR(40) NOT NULL,
    rule_pack_sha256 CHAR(64) NOT NULL,
    input_payload_sha256 CHAR(64) NOT NULL,
    output_language VARCHAR(16) NOT NULL,
    compiled_at_utc VARCHAR(40) NOT NULL,
    dag_result_json JSONB NOT NULL,
    document_ir_json JSONB NOT NULL,
    docx_sha256 CHAR(64) NOT NULL,
    pdf_sha256 CHAR(64) NOT NULL,
    docx_bytes BYTEA NOT NULL,
    pdf_bytes BYTEA NOT NULL,
    clickwrap_signed BOOLEAN NOT NULL DEFAULT false,
    clickwrap_version VARCHAR(32),
    signed_at TIMESTAMPTZ,
    signer_ip INET,
    needs_review BOOLEAN NOT NULL DEFAULT false,
    needs_review_reason TEXT,
    parent_draft_id UUID,
    revision_number INTEGER NOT NULL DEFAULT 1,
    approval_status VARCHAR(32) NOT NULL DEFAULT 'draft',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE compiled_drafts ADD COLUMN IF NOT EXISTS needs_review BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE compiled_drafts ADD COLUMN IF NOT EXISTS needs_review_reason TEXT;
ALTER TABLE compiled_drafts ADD COLUMN IF NOT EXISTS parent_draft_id UUID;
ALTER TABLE compiled_drafts ADD COLUMN IF NOT EXISTS revision_number INTEGER NOT NULL DEFAULT 1;
ALTER TABLE compiled_drafts ADD COLUMN IF NOT EXISTS approval_status VARCHAR(32) NOT NULL DEFAULT 'draft';

CREATE TABLE IF NOT EXISTS evidence_unlocks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
    compiled_draft_id UUID NOT NULL REFERENCES compiled_drafts(id) ON DELETE CASCADE,
    lock_id VARCHAR(120) NOT NULL,
    report_reference VARCHAR(160) NOT NULL,
    accredited_lab VARCHAR(160) NOT NULL,
    issued_date VARCHAR(20) NOT NULL,
    verified_by_engineer VARCHAR(160) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (compiled_draft_id, lock_id)
);

CREATE TABLE IF NOT EXISTS credit_ledger (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
    entry_type VARCHAR(32) NOT NULL,
    amount_usd NUMERIC(10,2) NOT NULL DEFAULT 0,
    currency VARCHAR(8) NOT NULL DEFAULT 'USD',
    vat_rate NUMERIC(5,2) NOT NULL DEFAULT 20.00,
    vat_amount NUMERIC(10,2) NOT NULL DEFAULT 0,
    gross_amount NUMERIC(10,2) NOT NULL DEFAULT 0,
    invoice_reference VARCHAR(120),
    credit_delta INTEGER NOT NULL,
    description TEXT NOT NULL,
    payment_reference VARCHAR(120),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE credit_ledger ADD COLUMN IF NOT EXISTS currency VARCHAR(8) NOT NULL DEFAULT 'USD';
ALTER TABLE credit_ledger ADD COLUMN IF NOT EXISTS vat_rate NUMERIC(5,2) NOT NULL DEFAULT 20.00;
ALTER TABLE credit_ledger ADD COLUMN IF NOT EXISTS vat_amount NUMERIC(10,2) NOT NULL DEFAULT 0;
ALTER TABLE credit_ledger ADD COLUMN IF NOT EXISTS gross_amount NUMERIC(10,2) NOT NULL DEFAULT 0;
ALTER TABLE credit_ledger ADD COLUMN IF NOT EXISTS invoice_reference VARCHAR(120);

CREATE OR REPLACE FUNCTION fn_prevent_credit_ledger_mutation() RETURNS TRIGGER AS $$
BEGIN
    RAISE EXCEPTION 'credit_ledger tablosu salt-eklenebilir (append-only) mali defterdir; gecmis kayitlar degistirilemez.';
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_immutable_credit_ledger ON credit_ledger;
CREATE TRIGGER trg_immutable_credit_ledger
BEFORE UPDATE OR DELETE ON credit_ledger
FOR EACH ROW EXECUTE FUNCTION fn_prevent_credit_ledger_mutation();

-- PostgreSQL 15+ Degistirilemez SHA-256 Kriptografik Denetim Defteri
CREATE TABLE IF NOT EXISTS sha256_audit_ledger (
    sequence_id BIGSERIAL PRIMARY KEY,
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
    compiled_draft_id UUID NOT NULL REFERENCES compiled_drafts(id) ON DELETE RESTRICT,
    signer_tax_id VARCHAR(32) NOT NULL,
    clickwrap_version VARCHAR(32) NOT NULL,
    signer_ip INET NOT NULL,
    input_payload_sha256 CHAR(64) NOT NULL,
    rule_pack_sha256 CHAR(64) NOT NULL,
    docx_sha256 CHAR(64) NOT NULL,
    pdf_sha256 CHAR(64) NOT NULL,
    prev_ledger_hash CHAR(64) NOT NULL,
    ledger_record_hash CHAR(64) NOT NULL UNIQUE,
    recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- UPDATE ve DELETE islemlerini veritabani cekirdeginde engelleyen salt-eklenebilir (append-only) tetikleyici
CREATE OR REPLACE FUNCTION fn_prevent_ledger_mutation() RETURNS TRIGGER AS $$
BEGIN
    RAISE EXCEPTION 'sha256_audit_ledger tablosu salt-eklenebilir yapidadir; gecmis denetim kayitlari degistirilemez.';
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_immutable_audit_ledger ON sha256_audit_ledger;
CREATE TRIGGER trg_immutable_audit_ledger
BEFORE UPDATE OR DELETE ON sha256_audit_ledger
FOR EACH ROW EXECUTE FUNCTION fn_prevent_ledger_mutation();

-- Foreign Key Indeksleri
CREATE INDEX IF NOT EXISTS idx_users_tenant_id ON users(tenant_id);
CREATE INDEX IF NOT EXISTS idx_consultant_clients_tenant_id ON consultant_clients(tenant_id);
CREATE INDEX IF NOT EXISTS idx_products_tenant_id ON products(tenant_id);
CREATE INDEX IF NOT EXISTS idx_products_client_id ON products(client_id);
CREATE INDEX IF NOT EXISTS idx_compiled_drafts_tenant_id ON compiled_drafts(tenant_id);
CREATE INDEX IF NOT EXISTS idx_compiled_drafts_product_id ON compiled_drafts(product_id);
CREATE INDEX IF NOT EXISTS idx_compiled_drafts_client_id ON compiled_drafts(client_id);
CREATE INDEX IF NOT EXISTS idx_evidence_unlocks_tenant_id ON evidence_unlocks(tenant_id);
CREATE INDEX IF NOT EXISTS idx_evidence_unlocks_compiled_draft_id ON evidence_unlocks(compiled_draft_id);
CREATE INDEX IF NOT EXISTS idx_credit_ledger_tenant_id ON credit_ledger(tenant_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_credit_ledger_payment_ref_unique ON credit_ledger(payment_reference) WHERE payment_reference IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_sha256_audit_ledger_tenant_id ON sha256_audit_ledger(tenant_id);
CREATE INDEX IF NOT EXISTS idx_sha256_audit_ledger_compiled_draft_id ON sha256_audit_ledger(compiled_draft_id);

-- Row Level Security (RLS) Etkinlestirme ve Zorunlu Kilma (FORCE)
ALTER TABLE consultant_clients ENABLE ROW LEVEL SECURITY;
ALTER TABLE consultant_clients FORCE ROW LEVEL SECURITY;

ALTER TABLE products ENABLE ROW LEVEL SECURITY;
ALTER TABLE products FORCE ROW LEVEL SECURITY;

ALTER TABLE compiled_drafts ENABLE ROW LEVEL SECURITY;
ALTER TABLE compiled_drafts FORCE ROW LEVEL SECURITY;

ALTER TABLE evidence_unlocks ENABLE ROW LEVEL SECURITY;
ALTER TABLE evidence_unlocks FORCE ROW LEVEL SECURITY;

ALTER TABLE credit_ledger ENABLE ROW LEVEL SECURITY;
ALTER TABLE credit_ledger FORCE ROW LEVEL SECURITY;

ALTER TABLE sha256_audit_ledger ENABLE ROW LEVEL SECURITY;
ALTER TABLE sha256_audit_ledger FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tenant_isolation_consultant_clients ON consultant_clients;
CREATE POLICY tenant_isolation_consultant_clients ON consultant_clients
    FOR ALL TO app_tenant_user
    USING ((SELECT NULLIF(current_setting('app.current_tenant_id', true), '')::uuid) = tenant_id)
    WITH CHECK ((SELECT NULLIF(current_setting('app.current_tenant_id', true), '')::uuid) = tenant_id);

DROP POLICY IF EXISTS system_admin_access_consultant_clients ON consultant_clients;
CREATE POLICY system_admin_access_consultant_clients ON consultant_clients
    FOR ALL
    USING (current_user <> 'app_tenant_user' AND current_setting('app.bypass_rls_system', true) = 'on')
    WITH CHECK (current_user <> 'app_tenant_user' AND current_setting('app.bypass_rls_system', true) = 'on');

DROP POLICY IF EXISTS tenant_isolation_products ON products;
CREATE POLICY tenant_isolation_products ON products
    FOR ALL TO app_tenant_user
    USING ((SELECT NULLIF(current_setting('app.current_tenant_id', true), '')::uuid) = tenant_id)
    WITH CHECK ((SELECT NULLIF(current_setting('app.current_tenant_id', true), '')::uuid) = tenant_id);

DROP POLICY IF EXISTS system_admin_access_products ON products;
CREATE POLICY system_admin_access_products ON products
    FOR ALL
    USING (current_user <> 'app_tenant_user' AND current_setting('app.bypass_rls_system', true) = 'on')
    WITH CHECK (current_user <> 'app_tenant_user' AND current_setting('app.bypass_rls_system', true) = 'on');

DROP POLICY IF EXISTS tenant_isolation_compiled_drafts ON compiled_drafts;
CREATE POLICY tenant_isolation_compiled_drafts ON compiled_drafts
    FOR ALL TO app_tenant_user
    USING ((SELECT NULLIF(current_setting('app.current_tenant_id', true), '')::uuid) = tenant_id)
    WITH CHECK ((SELECT NULLIF(current_setting('app.current_tenant_id', true), '')::uuid) = tenant_id);

DROP POLICY IF EXISTS system_admin_access_compiled_drafts ON compiled_drafts;
CREATE POLICY system_admin_access_compiled_drafts ON compiled_drafts
    FOR ALL
    USING (current_user <> 'app_tenant_user' AND current_setting('app.bypass_rls_system', true) = 'on')
    WITH CHECK (current_user <> 'app_tenant_user' AND current_setting('app.bypass_rls_system', true) = 'on');

DROP POLICY IF EXISTS tenant_isolation_evidence_unlocks ON evidence_unlocks;
CREATE POLICY tenant_isolation_evidence_unlocks ON evidence_unlocks
    FOR ALL TO app_tenant_user
    USING ((SELECT NULLIF(current_setting('app.current_tenant_id', true), '')::uuid) = tenant_id)
    WITH CHECK ((SELECT NULLIF(current_setting('app.current_tenant_id', true), '')::uuid) = tenant_id);

DROP POLICY IF EXISTS system_admin_access_evidence_unlocks ON evidence_unlocks;
CREATE POLICY system_admin_access_evidence_unlocks ON evidence_unlocks
    FOR ALL
    USING (current_user <> 'app_tenant_user' AND current_setting('app.bypass_rls_system', true) = 'on')
    WITH CHECK (current_user <> 'app_tenant_user' AND current_setting('app.bypass_rls_system', true) = 'on');

DROP POLICY IF EXISTS tenant_isolation_credit_ledger ON credit_ledger;
CREATE POLICY tenant_isolation_credit_ledger ON credit_ledger
    FOR ALL TO app_tenant_user
    USING ((SELECT NULLIF(current_setting('app.current_tenant_id', true), '')::uuid) = tenant_id)
    WITH CHECK ((SELECT NULLIF(current_setting('app.current_tenant_id', true), '')::uuid) = tenant_id);

DROP POLICY IF EXISTS system_admin_access_credit_ledger ON credit_ledger;
CREATE POLICY system_admin_access_credit_ledger ON credit_ledger
    FOR ALL
    USING (current_user <> 'app_tenant_user' AND current_setting('app.bypass_rls_system', true) = 'on')
    WITH CHECK (current_user <> 'app_tenant_user' AND current_setting('app.bypass_rls_system', true) = 'on');

DROP POLICY IF EXISTS tenant_isolation_sha256_audit_ledger ON sha256_audit_ledger;
CREATE POLICY tenant_isolation_sha256_audit_ledger ON sha256_audit_ledger
    FOR ALL TO app_tenant_user
    USING ((SELECT NULLIF(current_setting('app.current_tenant_id', true), '')::uuid) = tenant_id)
    WITH CHECK ((SELECT NULLIF(current_setting('app.current_tenant_id', true), '')::uuid) = tenant_id);

DROP POLICY IF EXISTS system_admin_access_sha256_audit_ledger ON sha256_audit_ledger;
CREATE POLICY system_admin_access_sha256_audit_ledger ON sha256_audit_ledger
    FOR ALL
    USING (current_user <> 'app_tenant_user' AND current_setting('app.bypass_rls_system', true) = 'on')
    WITH CHECK (current_user <> 'app_tenant_user' AND current_setting('app.bypass_rls_system', true) = 'on');

-- Sirket Ici Ekip Davetiyeleri, Cift-Modlu Uzman Destek Izinleri & Erisim Kayitlari
CREATE TABLE IF NOT EXISTS tenant_invitations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
    email VARCHAR(255) NOT NULL,
    full_name VARCHAR(160) NOT NULL,
    role VARCHAR(32) NOT NULL,
    invite_code VARCHAR(64) UNIQUE NOT NULL,
    invited_by_user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    status VARCHAR(24) NOT NULL DEFAULT 'pending',
    expires_at TIMESTAMPTZ NOT NULL,
    accepted_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS support_access_grants (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
    compiled_draft_id UUID REFERENCES compiled_drafts(id) ON DELETE CASCADE,
    granted_by_user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    reason TEXT NOT NULL,
    scope VARCHAR(32) NOT NULL DEFAULT 'read_only_draft',
    status VARCHAR(24) NOT NULL DEFAULT 'active',
    expires_at TIMESTAMPTZ NOT NULL,
    revoked_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS support_access_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
    grant_id UUID NOT NULL REFERENCES support_access_grants(id) ON DELETE RESTRICT,
    compiled_draft_id UUID NOT NULL REFERENCES compiled_drafts(id) ON DELETE RESTRICT,
    staff_user_id UUID NOT NULL,
    staff_email VARCHAR(255) NOT NULL,
    staff_role VARCHAR(48) NOT NULL,
    action VARCHAR(48) NOT NULL DEFAULT 'SUPPORT_DRAFT_INSPECTED',
    staff_ledger_hash CHAR(64) NOT NULL,
    accessed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE OR REPLACE FUNCTION fn_prevent_support_access_log_mutation() RETURNS TRIGGER AS $$
BEGIN
    RAISE EXCEPTION 'support_access_logs tablosu salt-eklenebilir yapidadir; gizlilik erisim kayitlari degistirilemez.';
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_immutable_support_access_logs ON support_access_logs;
CREATE TRIGGER trg_immutable_support_access_logs
BEFORE UPDATE OR DELETE ON support_access_logs
FOR EACH ROW EXECUTE FUNCTION fn_prevent_support_access_log_mutation();

CREATE INDEX IF NOT EXISTS idx_tenant_invitations_tenant_id ON tenant_invitations(tenant_id);
CREATE INDEX IF NOT EXISTS idx_support_access_grants_tenant_id ON support_access_grants(tenant_id);
CREATE INDEX IF NOT EXISTS idx_support_access_grants_draft_id ON support_access_grants(compiled_draft_id);
CREATE INDEX IF NOT EXISTS idx_support_access_logs_tenant_id ON support_access_logs(tenant_id);
CREATE INDEX IF NOT EXISTS idx_support_access_logs_grant_id ON support_access_logs(grant_id);

ALTER TABLE tenant_invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE tenant_invitations FORCE ROW LEVEL SECURITY;

ALTER TABLE support_access_grants ENABLE ROW LEVEL SECURITY;
ALTER TABLE support_access_grants FORCE ROW LEVEL SECURITY;

ALTER TABLE support_access_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE support_access_logs FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tenant_isolation_tenant_invitations ON tenant_invitations;
CREATE POLICY tenant_isolation_tenant_invitations ON tenant_invitations
    FOR ALL TO app_tenant_user
    USING ((SELECT NULLIF(current_setting('app.current_tenant_id', true), '')::uuid) = tenant_id)
    WITH CHECK ((SELECT NULLIF(current_setting('app.current_tenant_id', true), '')::uuid) = tenant_id);

DROP POLICY IF EXISTS system_admin_access_tenant_invitations ON tenant_invitations;
CREATE POLICY system_admin_access_tenant_invitations ON tenant_invitations
    FOR ALL
    USING (current_user <> 'app_tenant_user' AND current_setting('app.bypass_rls_system', true) = 'on')
    WITH CHECK (current_user <> 'app_tenant_user' AND current_setting('app.bypass_rls_system', true) = 'on');

DROP POLICY IF EXISTS tenant_isolation_support_access_grants ON support_access_grants;
CREATE POLICY tenant_isolation_support_access_grants ON support_access_grants
    FOR ALL TO app_tenant_user
    USING ((SELECT NULLIF(current_setting('app.current_tenant_id', true), '')::uuid) = tenant_id)
    WITH CHECK ((SELECT NULLIF(current_setting('app.current_tenant_id', true), '')::uuid) = tenant_id);

DROP POLICY IF EXISTS system_admin_access_support_access_grants ON support_access_grants;
CREATE POLICY system_admin_access_support_access_grants ON support_access_grants
    FOR ALL
    USING (current_user <> 'app_tenant_user' AND current_setting('app.bypass_rls_system', true) = 'on')
    WITH CHECK (current_user <> 'app_tenant_user' AND current_setting('app.bypass_rls_system', true) = 'on');

DROP POLICY IF EXISTS tenant_isolation_support_access_logs ON support_access_logs;
CREATE POLICY tenant_isolation_support_access_logs ON support_access_logs
    FOR ALL TO app_tenant_user
    USING ((SELECT NULLIF(current_setting('app.current_tenant_id', true), '')::uuid) = tenant_id)
    WITH CHECK ((SELECT NULLIF(current_setting('app.current_tenant_id', true), '')::uuid) = tenant_id);

DROP POLICY IF EXISTS system_admin_access_support_access_logs ON support_access_logs;
CREATE POLICY system_admin_access_support_access_logs ON support_access_logs
    FOR ALL
    USING (current_user <> 'app_tenant_user' AND current_setting('app.bypass_rls_system', true) = 'on')
    WITH CHECK (current_user <> 'app_tenant_user' AND current_setting('app.bypass_rls_system', true) = 'on');

-- En Az Yetki (Least Privilege) Rol Izinleri & V5.0 Kanit PDF / Tedarikci Linki Tablolari
CREATE TABLE IF NOT EXISTS evidence_uploads (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
    product_id UUID NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
    compiled_draft_id UUID NOT NULL REFERENCES compiled_drafts(id) ON DELETE CASCADE,
    lock_code VARCHAR(120) NOT NULL,
    file_name VARCHAR(255) NOT NULL,
    mime_type VARCHAR(80) NOT NULL DEFAULT 'application/pdf',
    file_size INTEGER NOT NULL,
    file_sha256 CHAR(64) NOT NULL,
    file_bytes BYTEA NOT NULL,
    uploader_type VARCHAR(32) NOT NULL,
    uploader_name VARCHAR(160) NOT NULL,
    uploader_org VARCHAR(160),
    report_reference VARCHAR(160),
    issued_date VARCHAR(20),
    ledger_record_hash CHAR(64) NOT NULL,
    review_status VARCHAR(24) NOT NULL DEFAULT 'approved',
    reviewed_by_email VARCHAR(255),
    reviewed_at TIMESTAMPTZ,
    review_note TEXT,
    supplier_legal_accepted_at TIMESTAMPTZ,
    uploaded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE evidence_uploads ADD COLUMN IF NOT EXISTS review_status VARCHAR(24) NOT NULL DEFAULT 'approved';
ALTER TABLE evidence_uploads ADD COLUMN IF NOT EXISTS reviewed_by_email VARCHAR(255);
ALTER TABLE evidence_uploads ADD COLUMN IF NOT EXISTS reviewed_at TIMESTAMPTZ;
ALTER TABLE evidence_uploads ADD COLUMN IF NOT EXISTS review_note TEXT;
ALTER TABLE evidence_uploads ADD COLUMN IF NOT EXISTS supplier_legal_accepted_at TIMESTAMPTZ;

CREATE TABLE IF NOT EXISTS supplier_upload_tokens (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
    product_id UUID NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
    compiled_draft_id UUID NOT NULL REFERENCES compiled_drafts(id) ON DELETE CASCADE,
    lock_code VARCHAR(120) NOT NULL,
    token_hash CHAR(64) UNIQUE NOT NULL,
    supplier_name VARCHAR(160) NOT NULL,
    supplier_email VARCHAR(255),
    expires_at TIMESTAMPTZ NOT NULL,
    used_at TIMESTAMPTZ,
    revoked_at TIMESTAMPTZ,
    created_by_user_id UUID,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE supplier_upload_tokens ADD COLUMN IF NOT EXISTS revoked_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_evidence_uploads_tenant_id ON evidence_uploads(tenant_id);
CREATE INDEX IF NOT EXISTS idx_evidence_uploads_draft_id ON evidence_uploads(compiled_draft_id);
CREATE INDEX IF NOT EXISTS idx_evidence_uploads_product_id ON evidence_uploads(product_id);
CREATE INDEX IF NOT EXISTS idx_supplier_upload_tokens_tenant_id ON supplier_upload_tokens(tenant_id);
CREATE INDEX IF NOT EXISTS idx_supplier_upload_tokens_draft_id ON supplier_upload_tokens(compiled_draft_id);
CREATE INDEX IF NOT EXISTS idx_supplier_upload_tokens_hash ON supplier_upload_tokens(token_hash);

-- Public Verify & BI Analytics Indexes
CREATE INDEX IF NOT EXISTS idx_sha256_audit_ledger_docx_sha256 ON sha256_audit_ledger(docx_sha256);
CREATE INDEX IF NOT EXISTS idx_sha256_audit_ledger_pdf_sha256 ON sha256_audit_ledger(pdf_sha256);
CREATE INDEX IF NOT EXISTS idx_sha256_audit_ledger_input_sha256 ON sha256_audit_ledger(input_payload_sha256);
CREATE INDEX IF NOT EXISTS idx_tenants_created_at ON tenants(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_compiled_drafts_created_at ON compiled_drafts(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_credit_ledger_created_at ON credit_ledger(created_at DESC);

ALTER TABLE evidence_uploads ENABLE ROW LEVEL SECURITY;
ALTER TABLE evidence_uploads FORCE ROW LEVEL SECURITY;

ALTER TABLE supplier_upload_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE supplier_upload_tokens FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tenant_isolation_evidence_uploads ON evidence_uploads;
CREATE POLICY tenant_isolation_evidence_uploads ON evidence_uploads
    FOR ALL TO app_tenant_user
    USING ((SELECT NULLIF(current_setting('app.current_tenant_id', true), '')::uuid) = tenant_id)
    WITH CHECK ((SELECT NULLIF(current_setting('app.current_tenant_id', true), '')::uuid) = tenant_id);

DROP POLICY IF EXISTS system_admin_access_evidence_uploads ON evidence_uploads;
CREATE POLICY system_admin_access_evidence_uploads ON evidence_uploads
    FOR ALL
    USING (current_user <> 'app_tenant_user' AND current_setting('app.bypass_rls_system', true) = 'on')
    WITH CHECK (current_user <> 'app_tenant_user' AND current_setting('app.bypass_rls_system', true) = 'on');

DROP POLICY IF EXISTS tenant_isolation_supplier_upload_tokens ON supplier_upload_tokens;
CREATE POLICY tenant_isolation_supplier_upload_tokens ON supplier_upload_tokens
    FOR ALL TO app_tenant_user
    USING ((SELECT NULLIF(current_setting('app.current_tenant_id', true), '')::uuid) = tenant_id)
    WITH CHECK ((SELECT NULLIF(current_setting('app.current_tenant_id', true), '')::uuid) = tenant_id);

DROP POLICY IF EXISTS system_admin_access_supplier_upload_tokens ON supplier_upload_tokens;
CREATE POLICY system_admin_access_supplier_upload_tokens ON supplier_upload_tokens
    FOR ALL
    USING (current_user <> 'app_tenant_user' AND current_setting('app.bypass_rls_system', true) = 'on')
    WITH CHECK (current_user <> 'app_tenant_user' AND current_setting('app.bypass_rls_system', true) = 'on');

-- RLS Enforcement on Core Identity Tables (tenants, users, auth_tokens)
ALTER TABLE tenants ENABLE ROW LEVEL SECURITY;
ALTER TABLE tenants FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tenant_isolation_tenants ON tenants;
CREATE POLICY tenant_isolation_tenants ON tenants
    FOR ALL TO app_tenant_user
    USING ((SELECT NULLIF(current_setting('app.current_tenant_id', true), '')::uuid) = id)
    WITH CHECK ((SELECT NULLIF(current_setting('app.current_tenant_id', true), '')::uuid) = id);

DROP POLICY IF EXISTS system_admin_access_tenants ON tenants;
CREATE POLICY system_admin_access_tenants ON tenants
    FOR ALL
    USING (current_user <> 'app_tenant_user' AND current_setting('app.bypass_rls_system', true) = 'on')
    WITH CHECK (current_user <> 'app_tenant_user' AND current_setting('app.bypass_rls_system', true) = 'on');

ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE users FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tenant_isolation_users ON users;
CREATE POLICY tenant_isolation_users ON users
    FOR ALL TO app_tenant_user
    USING ((SELECT NULLIF(current_setting('app.current_tenant_id', true), '')::uuid) = tenant_id)
    WITH CHECK ((SELECT NULLIF(current_setting('app.current_tenant_id', true), '')::uuid) = tenant_id);

DROP POLICY IF EXISTS system_admin_access_users ON users;
CREATE POLICY system_admin_access_users ON users
    FOR ALL
    USING (current_user <> 'app_tenant_user' AND current_setting('app.bypass_rls_system', true) = 'on')
    WITH CHECK (current_user <> 'app_tenant_user' AND current_setting('app.bypass_rls_system', true) = 'on');

ALTER TABLE auth_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE auth_tokens FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS system_admin_access_auth_tokens ON auth_tokens;
CREATE POLICY system_admin_access_auth_tokens ON auth_tokens
    FOR ALL
    USING (current_user <> 'app_tenant_user' AND current_setting('app.bypass_rls_system', true) = 'on')
    WITH CHECK (current_user <> 'app_tenant_user' AND current_setting('app.bypass_rls_system', true) = 'on');

-- Commercial PLG Lead Capture (Pre-Tenant), Notifications, Support Tickets & Public API Keys
CREATE TABLE IF NOT EXISTS plg_scan_leads (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email VARCHAR(255) NOT NULL,
    company_name VARCHAR(255) NOT NULL DEFAULT '',
    phone VARCHAR(64),
    source_type VARCHAR(32) NOT NULL DEFAULT 'scanner',
    health_score INTEGER,
    recommended_tier VARCHAR(32),
    detected_directives_json JSONB NOT NULL DEFAULT '[]'::jsonb,
    notes TEXT,
    utm_source VARCHAR(120),
    utm_medium VARCHAR(120),
    utm_campaign VARCHAR(120),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS tenant_notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
    kind VARCHAR(48) NOT NULL,
    title VARCHAR(200) NOT NULL,
    body TEXT NOT NULL,
    resource_id VARCHAR(120),
    read_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS support_tickets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    compiled_draft_id UUID REFERENCES compiled_drafts(id) ON DELETE SET NULL,
    priority VARCHAR(8) NOT NULL DEFAULT 'P2',
    status VARCHAR(24) NOT NULL DEFAULT 'open',
    subject VARCHAR(200) NOT NULL,
    description TEXT NOT NULL,
    error_code VARCHAR(64),
    request_id VARCHAR(64),
    sla_first_response_due_at TIMESTAMPTZ NOT NULL,
    first_responded_at TIMESTAMPTZ,
    resolved_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS support_ticket_messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
    ticket_id UUID NOT NULL REFERENCES support_tickets(id) ON DELETE CASCADE,
    sender_type VARCHAR(16) NOT NULL,
    sender_email VARCHAR(255) NOT NULL,
    body TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS tenant_api_keys (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
    name VARCHAR(120) NOT NULL,
    key_prefix VARCHAR(24) NOT NULL,
    key_hash CHAR(64) UNIQUE NOT NULL,
    scopes_json JSONB NOT NULL DEFAULT '["draft.read","draft.compile","bom.parse"]'::jsonb,
    revoked_at TIMESTAMPTZ,
    last_used_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS product_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
    user_id UUID,
    event_name VARCHAR(80) NOT NULL,
    properties_json JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_plg_scan_leads_created ON plg_scan_leads(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_tenant_notifications_tenant ON tenant_notifications(tenant_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_support_tickets_tenant ON support_tickets(tenant_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_support_tickets_status ON support_tickets(status);
CREATE INDEX IF NOT EXISTS idx_support_ticket_messages_ticket ON support_ticket_messages(ticket_id, created_at ASC);
CREATE INDEX IF NOT EXISTS idx_tenant_api_keys_tenant ON tenant_api_keys(tenant_id);
CREATE INDEX IF NOT EXISTS idx_tenant_api_keys_hash ON tenant_api_keys(key_hash);
CREATE INDEX IF NOT EXISTS idx_product_events_tenant ON product_events(tenant_id, created_at DESC);

ALTER TABLE tenant_notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE tenant_notifications FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation_tenant_notifications ON tenant_notifications;
CREATE POLICY tenant_isolation_tenant_notifications ON tenant_notifications
    FOR ALL TO app_tenant_user
    USING ((SELECT NULLIF(current_setting('app.current_tenant_id', true), '')::uuid) = tenant_id)
    WITH CHECK ((SELECT NULLIF(current_setting('app.current_tenant_id', true), '')::uuid) = tenant_id);
DROP POLICY IF EXISTS system_admin_access_tenant_notifications ON tenant_notifications;
CREATE POLICY system_admin_access_tenant_notifications ON tenant_notifications
    FOR ALL
    USING (current_user <> 'app_tenant_user' AND current_setting('app.bypass_rls_system', true) = 'on')
    WITH CHECK (current_user <> 'app_tenant_user' AND current_setting('app.bypass_rls_system', true) = 'on');

ALTER TABLE support_tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE support_tickets FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation_support_tickets ON support_tickets;
CREATE POLICY tenant_isolation_support_tickets ON support_tickets
    FOR ALL TO app_tenant_user
    USING ((SELECT NULLIF(current_setting('app.current_tenant_id', true), '')::uuid) = tenant_id)
    WITH CHECK ((SELECT NULLIF(current_setting('app.current_tenant_id', true), '')::uuid) = tenant_id);
DROP POLICY IF EXISTS system_admin_access_support_tickets ON support_tickets;
CREATE POLICY system_admin_access_support_tickets ON support_tickets
    FOR ALL
    USING (current_user <> 'app_tenant_user' AND current_setting('app.bypass_rls_system', true) = 'on')
    WITH CHECK (current_user <> 'app_tenant_user' AND current_setting('app.bypass_rls_system', true) = 'on');

ALTER TABLE support_ticket_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE support_ticket_messages FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation_support_ticket_messages ON support_ticket_messages;
CREATE POLICY tenant_isolation_support_ticket_messages ON support_ticket_messages
    FOR ALL TO app_tenant_user
    USING ((SELECT NULLIF(current_setting('app.current_tenant_id', true), '')::uuid) = tenant_id)
    WITH CHECK ((SELECT NULLIF(current_setting('app.current_tenant_id', true), '')::uuid) = tenant_id);
DROP POLICY IF EXISTS system_admin_access_support_ticket_messages ON support_ticket_messages;
CREATE POLICY system_admin_access_support_ticket_messages ON support_ticket_messages
    FOR ALL
    USING (current_user <> 'app_tenant_user' AND current_setting('app.bypass_rls_system', true) = 'on')
    WITH CHECK (current_user <> 'app_tenant_user' AND current_setting('app.bypass_rls_system', true) = 'on');

ALTER TABLE tenant_api_keys ENABLE ROW LEVEL SECURITY;
ALTER TABLE tenant_api_keys FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation_tenant_api_keys ON tenant_api_keys;
CREATE POLICY tenant_isolation_tenant_api_keys ON tenant_api_keys
    FOR ALL TO app_tenant_user
    USING ((SELECT NULLIF(current_setting('app.current_tenant_id', true), '')::uuid) = tenant_id)
    WITH CHECK ((SELECT NULLIF(current_setting('app.current_tenant_id', true), '')::uuid) = tenant_id);
DROP POLICY IF EXISTS system_admin_access_tenant_api_keys ON tenant_api_keys;
CREATE POLICY system_admin_access_tenant_api_keys ON tenant_api_keys
    FOR ALL
    USING (current_user <> 'app_tenant_user' AND current_setting('app.bypass_rls_system', true) = 'on')
    WITH CHECK (current_user <> 'app_tenant_user' AND current_setting('app.bypass_rls_system', true) = 'on');

ALTER TABLE product_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE product_events FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation_product_events ON product_events;
CREATE POLICY tenant_isolation_product_events ON product_events
    FOR ALL TO app_tenant_user
    USING ((SELECT NULLIF(current_setting('app.current_tenant_id', true), '')::uuid) = tenant_id)
    WITH CHECK ((SELECT NULLIF(current_setting('app.current_tenant_id', true), '')::uuid) = tenant_id);
DROP POLICY IF EXISTS system_admin_access_product_events ON product_events;
CREATE POLICY system_admin_access_product_events ON product_events
    FOR ALL
    USING (current_user <> 'app_tenant_user' AND current_setting('app.bypass_rls_system', true) = 'on')
    WITH CHECK (current_user <> 'app_tenant_user' AND current_setting('app.bypass_rls_system', true) = 'on');

REVOKE ALL ON ALL TABLES IN SCHEMA public FROM app_tenant_user;
GRANT USAGE ON SCHEMA public TO app_tenant_user;
GRANT SELECT, UPDATE ON tenants TO app_tenant_user;
GRANT SELECT, INSERT, UPDATE ON users TO app_tenant_user;
GRANT SELECT, INSERT, UPDATE, DELETE ON consultant_clients, products, compiled_drafts, evidence_unlocks, evidence_uploads, supplier_upload_tokens, tenant_invitations, support_access_grants, tenant_notifications, support_tickets, support_ticket_messages, tenant_api_keys, product_events TO app_tenant_user;
GRANT SELECT, INSERT ON sha256_audit_ledger, support_access_logs, credit_ledger TO app_tenant_user;
GRANT USAGE, SELECT ON SEQUENCE sha256_audit_ledger_sequence_id_seq TO app_tenant_user;
