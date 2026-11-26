-- Internal Staff Control Plane Database Schema (Physically Isolated from Customer DB)
-- Only staff identities, sessions, non-confidential support notes, and immutable staff SHA-256 audit chain live here.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE IF NOT EXISTS staff_users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    full_name VARCHAR(160) NOT NULL,
    department VARCHAR(120) NOT NULL DEFAULT 'Platform Operasyon',
    role VARCHAR(48) NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT true,
    totp_secret_enc TEXT,
    totp_enabled BOOLEAN NOT NULL DEFAULT false,
    totp_verified_at TIMESTAMPTZ,
    last_login_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE staff_users ADD COLUMN IF NOT EXISTS totp_secret_enc TEXT;
ALTER TABLE staff_users ADD COLUMN IF NOT EXISTS totp_enabled BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE staff_users ADD COLUMN IF NOT EXISTS totp_verified_at TIMESTAMPTZ;

CREATE TABLE IF NOT EXISTS staff_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    staff_user_id UUID NOT NULL REFERENCES staff_users(id) ON DELETE CASCADE,
    ip_address VARCHAR(64) NOT NULL,
    user_agent TEXT NOT NULL DEFAULT '',
    revoked BOOLEAN NOT NULL DEFAULT false,
    expires_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS staff_tenant_notes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    target_tenant_id UUID NOT NULL,
    author_staff_id UUID NOT NULL REFERENCES staff_users(id) ON DELETE RESTRICT,
    category VARCHAR(48) NOT NULL DEFAULT 'support',
    note_text TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS staff_audit_ledger (
    sequence_id BIGSERIAL PRIMARY KEY,
    actor_staff_id UUID NOT NULL,
    actor_email VARCHAR(255) NOT NULL,
    actor_role VARCHAR(48) NOT NULL,
    action VARCHAR(64) NOT NULL,
    target_tenant_id UUID,
    target_resource_id VARCHAR(120),
    detail_json JSONB NOT NULL DEFAULT '{}'::jsonb,
    actor_ip VARCHAR(64) NOT NULL,
    prev_ledger_hash CHAR(64) NOT NULL,
    ledger_record_hash CHAR(64) NOT NULL UNIQUE,
    recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE OR REPLACE FUNCTION fn_prevent_staff_ledger_mutation() RETURNS TRIGGER AS $$
BEGIN
    RAISE EXCEPTION 'staff_audit_ledger tablosu salt-eklenebilir yapidadir; ic personel denetim kayitlari degistirilemez.';
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_immutable_staff_audit_ledger ON staff_audit_ledger;
CREATE TRIGGER trg_immutable_staff_audit_ledger
BEFORE UPDATE OR DELETE ON staff_audit_ledger
FOR EACH ROW EXECUTE FUNCTION fn_prevent_staff_ledger_mutation();

CREATE INDEX IF NOT EXISTS idx_staff_sessions_user ON staff_sessions(staff_user_id);
CREATE INDEX IF NOT EXISTS idx_staff_tenant_notes_tenant ON staff_tenant_notes(target_tenant_id);
CREATE INDEX IF NOT EXISTS idx_staff_audit_ledger_target_tenant ON staff_audit_ledger(target_tenant_id);
CREATE INDEX IF NOT EXISTS idx_staff_audit_ledger_actor ON staff_audit_ledger(actor_staff_id);

-- V5.0 Module 2: OJEU Regulatory Change Queue & Approved RulePack Revision History
CREATE TABLE IF NOT EXISTS ojeu_update_queue (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    diff_key CHAR(64) UNIQUE NOT NULL,
    standard_code VARCHAR(160) NOT NULL,
    previous_code VARCHAR(160) NOT NULL,
    change_type VARCHAR(64) NOT NULL,
    oj_reference VARCHAR(160) NOT NULL,
    effective_date VARCHAR(32) NOT NULL,
    cessation_date VARCHAR(32),
    affected_rule_ids_json JSONB NOT NULL DEFAULT '[]'::jsonb,
    summary_tr TEXT NOT NULL,
    summary_en TEXT NOT NULL,
    source_feed VARCHAR(120) NOT NULL DEFAULT 'ojeu-harmonised-snapshot',
    status VARCHAR(24) NOT NULL DEFAULT 'pending',
    proposed_version VARCHAR(64),
    reviewed_by_staff_id UUID,
    reviewed_by_email VARCHAR(255),
    review_note TEXT,
    affected_draft_count INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    reviewed_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS rulepack_revisions (
    id BIGSERIAL PRIMARY KEY,
    version VARCHAR(64) UNIQUE NOT NULL,
    base_version VARCHAR(64) NOT NULL,
    rule_pack_sha256 CHAR(64) NOT NULL,
    queue_item_id UUID REFERENCES ojeu_update_queue(id) ON DELETE SET NULL,
    approved_by_staff_id UUID,
    approved_by_email VARCHAR(255),
    summary_tr TEXT NOT NULL,
    affected_draft_count INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ojeu_update_queue_status ON ojeu_update_queue(status);
CREATE INDEX IF NOT EXISTS idx_rulepack_revisions_created ON rulepack_revisions(created_at DESC);
