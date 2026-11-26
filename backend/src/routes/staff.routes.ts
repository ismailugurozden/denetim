import { randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import {
  GLOBAL_CERTIFICATION_COVERAGE_CATALOG,
  RULE_PACK_V2026_11,
  SUPERSEDED_STANDARDS_REGISTRY
} from '@isohaccp/rule-packs';
import type { DagCompilationResult, DocumentIR, ProductParameterVector } from '@isohaccp/compiler-core';
import {
  getStaffPermissions,
  isValidStaffRole,
  STAFF_ROLE_CATALOG,
  type StaffRole
} from '../auth/rbac.js';
import {
  buildSessionCookieOptions,
  createRequireStaffAuth,
  extractClientIp,
  hashPasswordAsync,
  requireStaffPermission,
  signStaffJwt,
  STAFF_SESSION_COOKIE,
  verifyPasswordAsync
} from '../auth/security.js';
import {
  buildOtpAuthUri,
  decryptTotpSecret,
  encryptTotpSecret,
  generateTotpQrSvg,
  generateTotpSecret,
  verifyTotpCode
} from '../auth/totp.js';
import type { StaffDatabaseAdapter } from '../db/staffDatabaseAdapter.js';
import { assertValidUuid, parseJsonColumn, type DatabaseAdapter } from '../db/types.js';
import type { EmailService } from '../services/emailService.js';
import { computeMarketReadinessPercent, mapEvidenceUploadRow } from '../services/evidenceUploadService.js';
import { getActiveRulePackMetadata } from '../services/ojeuSyncService.js';
import { registerStaffOperationsRoutes } from './staffOperations.routes.js';

const StaffLoginSchema = z.object({
  email: z.string().email('Gecerli bir personel e-postasi girin.'),
  password: z.string().min(1, 'Parola zorunludur.'),
  totpCode: z.string().optional()
});

const Staff2faConfirmSchema = z.object({
  totpCode: z.string().regex(/^\d{6}$/, '6 haneli TOTP dogrulama kodu girin.')
});

const Staff2faDisableSchema = z.object({
  password: z.string().min(1, 'Parolanizi dogrulayin.'),
  totpCode: z.string().regex(/^\d{6}$/, '6 haneli TOTP dogrulama kodu girin.')
});

const StaffRoleEnum = z.enum([
  'staff_super_admin',
  'staff_compliance_engineer',
  'staff_finance_ops',
  'staff_support_specialist',
  'staff_internal_auditor',
  'staff_csm',
  'staff_sales_ae',
  'staff_revops_analyst',
  'staff_marketing_growth',
  'staff_legal_counsel',
  'staff_security_ops'
]);

const ChangeStaffPasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Mevcut parola zorunludur.'),
  newPassword: z.string().min(10, 'Yeni personel parolasi en az 10 karakter olmalidir.').max(128)
});

const CreateStaffUserSchema = z.object({
  email: z.string().email('Gecerli bir kurumsal personel e-postasi girin.'),
  password: z.string().min(8, 'Personel parolasi en az 8 karakter olmalidir.'),
  fullName: z.string().min(2, 'Personel ad soyad en az 2 karakter olmalidir.').max(160),
  department: z.string().min(2).max(120).optional().default('Operasyon'),
  role: StaffRoleEnum
});

const UpdateStaffUserSchema = z.object({
  role: StaffRoleEnum.optional(),
  isActive: z.boolean().optional(),
  department: z.string().min(2).max(120).optional()
});

const UpdateTenantStatusSchema = z.object({
  isActive: z.boolean(),
  reason: z.string().min(3, 'Durum degisiklik gerekcesi zorunludur.').max(300)
});

const AdjustTenantCreditsSchema = z.object({
  creditDelta: z.number().int().min(-1000).max(50000),
  subscriptionTier: z
    .enum(['free_trial', 'single_credit_49', 'consultant_pro_79', 'factory_249'])
    .optional(),
  amountUsd: z.number().min(0).max(100000).optional(),
  paymentReference: z.string().max(120).optional(),
  billingInterval: z.enum(['monthly', 'annual']).optional(),
  reason: z.string().min(4, 'Kredi/paket duzeltme gerekcesi zorunludur.').max(300)
});

const CreateTenantNoteSchema = z.object({
  category: z.enum(['support', 'billing', 'compliance', 'security']).default('support'),
  noteText: z.string().min(3, 'Not icerigi en az 3 karakter olmalidir.').max(1000)
});

export interface StaffRoutesDeps {
  customerDb: DatabaseAdapter;
  staffDb: StaffDatabaseAdapter;
  staffJwtSecret: string;
  totpEncryptionKey?: string;
  authRateLimitMax?: number;
  enforceStaff2fa?: boolean;
  emailService?: EmailService;
  publicVerifyBaseUrl?: string;
}

function resolveGrantStatus(row: {
  status: string;
  revoked_at: string | Date | null;
  expires_at: string | Date;
}): 'active' | 'expired' | 'revoked' {
  if (row.revoked_at || row.status === 'revoked') return 'revoked';
  const expMs =
    row.expires_at instanceof Date ? row.expires_at.getTime() : Date.parse(String(row.expires_at));
  if (Number.isFinite(expMs) && Date.now() > expMs) return 'expired';
  return 'active';
}

export async function registerStaffRoutes(app: FastifyInstance, deps: StaffRoutesDeps): Promise<void> {
  const {
    customerDb,
    staffDb,
    staffJwtSecret,
    totpEncryptionKey,
    authRateLimitMax = 20,
    enforceStaff2fa = false,
    emailService,
    publicVerifyBaseUrl
  } = deps;
  const resolvedTotpKey = (totpEncryptionKey || process.env.TOTP_ENCRYPTION_KEY || '').trim() || staffJwtSecret;
  const requireStaffAuth = createRequireStaffAuth(staffJwtSecret, staffDb, enforceStaff2fa);
  const staffAuthRateConfig = { rateLimit: { max: authRateLimitMax, timeWindow: '1 minute' } };

  // Staff Login (Isolated against staff_db + optional RFC 6238 TOTP 2FA)
  app.post('/api/v1/staff/auth/login', { config: staffAuthRateConfig }, async (request, reply) => {
    const parsed = StaffLoginSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({
        error: parsed.error.issues[0]?.message || 'Personel giris bilgileri gecersiz.'
      });
    }

    const email = parsed.data.email.trim().toLowerCase();
    const res = await staffDb.query<{
      id: string;
      email: string;
      password_hash: string;
      full_name: string;
      department: string;
      role: string;
      is_active: boolean | number;
      totp_secret_enc: string | null;
      totp_enabled: boolean | number;
    }>(
      `SELECT id, email, password_hash, full_name, department, role, is_active, totp_secret_enc, totp_enabled
       FROM staff_users
       WHERE LOWER(email) = $1
       LIMIT 1`,
      [email]
    );

    if (res.rows.length === 0) {
      return reply.status(401).send({ error: 'Personel e-posta veya parola hatali.' });
    }

    const staff = res.rows[0];
    if (!(await verifyPasswordAsync(parsed.data.password, staff.password_hash))) {
      return reply.status(401).send({ error: 'Personel e-posta veya parola hatali.' });
    }
    if (!staff.is_active || !isValidStaffRole(staff.role)) {
      return reply.status(403).send({ error: 'Personel hesabi pasif durumdadir veya rolu gecersiz.' });
    }

    const ip = extractClientIp(request);

    if (staff.totp_enabled) {
      const providedOtp = parsed.data.totpCode?.trim() || '';
      if (!providedOtp) {
        return reply.status(401).send({
          code: 'TOTP_REQUIRED',
          totpRequired: true,
          error: 'Bu hesapta 2FA (TOTP) etkin. Lutfen authenticator uygulamanizdaki 6 haneli kodu girin.'
        });
      }
      if (!staff.totp_secret_enc) {
        return reply.status(500).send({ error: '2FA gizli anahtari okunamadi.' });
      }
      const decryptedSecret = decryptTotpSecret(staff.totp_secret_enc, resolvedTotpKey);
      if (!verifyTotpCode(decryptedSecret, providedOtp)) {
        await staffDb.appendStaffAudit({
          actorStaffId: staff.id,
          actorEmail: staff.email,
          actorRole: staff.role,
          action: 'STAFF_LOGIN_2FA_FAILED',
          targetResourceId: staff.id,
          detailJson: { reason: 'INVALID_TOTP' },
          actorIp: ip
        });
        return reply.status(401).send({
          code: 'INVALID_TOTP',
          totpRequired: true,
          error: 'Girilen 6 haneli 2FA (TOTP) kodu gecersiz veya suresi dolmus.'
        });
      }
    }

    const ua = String(request.headers['user-agent'] || '').slice(0, 250);
    const expiresAt = new Date(Date.now() + 12 * 3600_000).toISOString();
    const sessionId = randomUUID();

    await staffDb.query(
      `INSERT INTO staff_sessions (id, staff_user_id, ip_address, user_agent, revoked, expires_at)
       VALUES ($1, $2, $3, $4, false, $5::timestamptz)`,
      [sessionId, staff.id, ip, ua, expiresAt]
    );

    await staffDb.query('UPDATE staff_users SET last_login_at = NOW() WHERE id = $1', [staff.id]);

    await staffDb.appendStaffAudit({
      actorStaffId: staff.id,
      actorEmail: staff.email,
      actorRole: staff.role,
      action: 'STAFF_LOGIN',
      targetResourceId: sessionId,
      detailJson: { department: staff.department, totpVerified: Boolean(staff.totp_enabled) },
      actorIp: ip
    });

    const token = signStaffJwt(
      {
        staffId: staff.id,
        email: staff.email,
        fullName: staff.full_name,
        department: staff.department,
        role: staff.role,
        sessionId
      },
      staffJwtSecret
    );

    reply.setCookie(
      STAFF_SESSION_COOKIE,
      token,
      buildSessionCookieOptions(60 * 60 * 12, '/api/v1/staff')
    );

    const totpEnabled = Boolean(staff.totp_enabled);
    return reply.send({
      token,
      staff: {
        id: staff.id,
        email: staff.email,
        fullName: staff.full_name,
        department: staff.department,
        role: staff.role,
        totpEnabled,
        twoFactorEnforcementRequired: Boolean(enforceStaff2fa && !totpEnabled),
        permissions: getStaffPermissions(staff.role)
      }
    });
  });

  app.get('/api/v1/staff/auth/me', { preHandler: requireStaffAuth }, async (request, reply) => {
    const s = request.staffUser!;
    const totpRow = await staffDb.query<{ totp_enabled: boolean | number }>(
      'SELECT totp_enabled FROM staff_users WHERE id = $1 LIMIT 1',
      [s.staffId]
    );
    const totpEnabled = Boolean(totpRow.rows[0]?.totp_enabled);
    return reply.send({
      staff: {
        id: s.staffId,
        email: s.email,
        fullName: s.fullName,
        department: s.department,
        role: s.role,
        totpEnabled,
        twoFactorEnforcementRequired: Boolean(enforceStaff2fa && !totpEnabled),
        permissions: getStaffPermissions(s.role)
      },
      databases: {
        staffDbEngine: staffDb.engineName,
        customerDbEngine: customerDb.engineName
      }
    });
  });

  app.post('/api/v1/staff/auth/2fa/setup', { preHandler: requireStaffAuth }, async (request, reply) => {
    const s = request.staffUser!;
    const existing = await staffDb.query<{ totp_enabled: boolean | number }>(
      'SELECT totp_enabled FROM staff_users WHERE id = $1 LIMIT 1',
      [s.staffId]
    );
    if (existing.rows[0]?.totp_enabled) {
      return reply.status(409).send({
        error: 'Hesabinizda 2FA zaten etkin. Yeniden kurmadan once mevcut 2FA dogrulamasini kapatin.'
      });
    }
    const secret = generateTotpSecret();
    const encrypted = encryptTotpSecret(secret, resolvedTotpKey);
    await staffDb.query(
      'UPDATE staff_users SET totp_secret_enc = $1, totp_enabled = false WHERE id = $2',
      [encrypted, s.staffId]
    );
    const otpauthUri = buildOtpAuthUri(s.email, secret, 'ISOHACCP-Ops');
    const qrSvg = await generateTotpQrSvg(otpauthUri);
    return reply.send({
      secret,
      otpauthUri,
      qrSvg
    });
  });

  app.post('/api/v1/staff/auth/2fa/enable', { preHandler: requireStaffAuth, config: staffAuthRateConfig }, async (request, reply) => {
    const parsed = Staff2faConfirmSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({ error: parsed.error.issues[0]?.message || 'TOTP kodu gecersiz.' });
    }
    const s = request.staffUser!;
    const uRes = await staffDb.query<{ totp_secret_enc: string | null }>(
      'SELECT totp_secret_enc FROM staff_users WHERE id = $1 LIMIT 1',
      [s.staffId]
    );
    const enc = uRes.rows[0]?.totp_secret_enc;
    if (!enc) {
      return reply.status(400).send({ error: 'Once /api/v1/staff/auth/2fa/setup ile kurulum baslatin.' });
    }
    const secret = decryptTotpSecret(enc, resolvedTotpKey);
    if (!verifyTotpCode(secret, parsed.data.totpCode)) {
      return reply.status(400).send({ error: 'Girilen 6 haneli TOTP kodu eslesmedi.' });
    }
    await staffDb.query('UPDATE staff_users SET totp_enabled = true, totp_verified_at = NOW() WHERE id = $1', [
      s.staffId
    ]);
    await staffDb.appendStaffAudit({
      actorStaffId: s.staffId,
      actorEmail: s.email,
      actorRole: s.role,
      action: 'STAFF_2FA_ENABLED',
      targetResourceId: s.staffId,
      actorIp: extractClientIp(request)
    });
    return reply.send({ ok: true, totpEnabled: true });
  });

  app.post('/api/v1/staff/auth/2fa/disable', { preHandler: requireStaffAuth, config: staffAuthRateConfig }, async (request, reply) => {
    const parsed = Staff2faDisableSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({ error: parsed.error.issues[0]?.message || '2FA kapatma verileri gecersiz.' });
    }
    const s = request.staffUser!;
    const uRes = await staffDb.query<{ password_hash: string; totp_secret_enc: string | null; totp_enabled: boolean | number }>(
      'SELECT password_hash, totp_secret_enc, totp_enabled FROM staff_users WHERE id = $1 LIMIT 1',
      [s.staffId]
    );
    const row = uRes.rows[0];
    if (!row || !(await verifyPasswordAsync(parsed.data.password, row.password_hash))) {
      return reply.status(401).send({ error: 'Parola dogrulanamadi.' });
    }
    if (Boolean(row.totp_enabled) && row.totp_secret_enc) {
      const secret = decryptTotpSecret(row.totp_secret_enc, resolvedTotpKey);
      if (!verifyTotpCode(secret, parsed.data.totpCode)) {
        return reply.status(401).send({ error: 'TOTP kodu dogrulanamadi.' });
      }
    }
    await staffDb.query(
      'UPDATE staff_users SET totp_enabled = false, totp_secret_enc = NULL, totp_verified_at = NULL WHERE id = $1',
      [s.staffId]
    );
    await staffDb.appendStaffAudit({
      actorStaffId: s.staffId,
      actorEmail: s.email,
      actorRole: s.role,
      action: 'STAFF_2FA_DISABLED',
      targetResourceId: s.staffId,
      actorIp: extractClientIp(request)
    });
    return reply.send({ ok: true, totpEnabled: false });
  });

  app.post(
    '/api/v1/staff/auth/change-password',
    { preHandler: requireStaffAuth, config: staffAuthRateConfig },
    async (request, reply) => {
      const parsed = ChangeStaffPasswordSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.status(400).send({ error: parsed.error.issues[0]?.message || 'Parola degistirme verisi gecersiz.' });
      }
      const s = request.staffUser!;
      const uRes = await staffDb.query<{ password_hash: string }>(
        'SELECT password_hash FROM staff_users WHERE id = $1 LIMIT 1',
        [s.staffId]
      );
      const row = uRes.rows[0];
      if (!row || !(await verifyPasswordAsync(parsed.data.currentPassword, row.password_hash))) {
        return reply.status(401).send({ error: 'Mevcut parolaniz hatali.' });
      }
      const newHash = await hashPasswordAsync(parsed.data.newPassword);
      await staffDb.query('UPDATE staff_users SET password_hash = $1 WHERE id = $2', [newHash, s.staffId]);
      await staffDb.query('UPDATE staff_sessions SET revoked = true WHERE staff_user_id = $1 AND id <> $2', [
        s.staffId,
        s.sessionId
      ]);
      await staffDb.appendStaffAudit({
        actorStaffId: s.staffId,
        actorEmail: s.email,
        actorRole: s.role,
        action: 'STAFF_PASSWORD_CHANGED',
        targetResourceId: s.staffId,
        actorIp: extractClientIp(request)
      });
      return reply.send({ ok: true, message: 'Parolaniz guncellendi ve diger oturumlar sonlandirildi.' });
    }
  );

  app.post('/api/v1/staff/auth/logout', { preHandler: requireStaffAuth }, async (request, reply) => {
    const s = request.staffUser!;
    await staffDb.query('UPDATE staff_sessions SET revoked = true WHERE id = $1', [s.sessionId]);
    await staffDb.appendStaffAudit({
      actorStaffId: s.staffId,
      actorEmail: s.email,
      actorRole: s.role,
      action: 'STAFF_LOGOUT',
      targetResourceId: s.sessionId,
      actorIp: extractClientIp(request)
    });
    reply.clearCookie(STAFF_SESSION_COOKIE, { path: '/api/v1/staff' });
    return reply.send({ ok: true });
  });

  app.get('/api/v1/staff/roles', { preHandler: requireStaffAuth }, async (_request, reply) => {
    return reply.send({ roles: STAFF_ROLE_CATALOG });
  });

  // Operations Overview (Metadata aggregates only — zero customer secrets)
  app.get(
    '/api/v1/staff/overview',
    { preHandler: [requireStaffAuth, requireStaffPermission('staff.overview.read')] },
    async (_request, reply) => {
      const [staffUsersRes, auditCheck, tenantsRes, draftsAggRes, grantsRes, ticketsRes, leadsRes, activePack] =
        await Promise.all([
          staffDb.query<{ is_active: boolean | number }>('SELECT is_active FROM staff_users'),
          staffDb.verifyStaffAuditChain(),
          customerDb.querySystem<{
            subscription_tier: string;
            billing_interval: string | null;
            is_active: boolean | number;
          }>('SELECT subscription_tier, billing_interval, is_active FROM tenants'),
          customerDb.querySystem<{
            total_drafts: string | number;
            needs_review_count: string | number;
          }>(
            `SELECT COUNT(*) AS total_drafts,
                    SUM(CASE WHEN needs_review = true THEN 1 ELSE 0 END) AS needs_review_count
             FROM compiled_drafts`
          ),
          customerDb.querySystem<{ status: string; revoked_at: string | Date | null; expires_at: string | Date }>(
            'SELECT status, revoked_at, expires_at FROM support_access_grants'
          ),
          customerDb.querySystem<{ cnt: string | number }>(
            `SELECT COUNT(*) AS cnt FROM support_tickets WHERE status IN ('open', 'in_progress')`
          ),
          customerDb.querySystem<{ cnt: string | number }>(`SELECT COUNT(*) AS cnt FROM plg_scan_leads`),
          getActiveRulePackMetadata(staffDb)
        ]);

      const tierBreakdown: Record<string, number> = {};
      let activeTenants = 0;
      let mrrUsd = 0;
      for (const t of tenantsRes.rows) {
        tierBreakdown[t.subscription_tier] = (tierBreakdown[t.subscription_tier] ?? 0) + 1;
        if (t.is_active) {
          activeTenants++;
          if (t.subscription_tier === 'consultant_pro_79') {
            mrrUsd += t.billing_interval === 'annual' ? 758 / 12 : 79;
          } else if (t.subscription_tier === 'factory_249') {
            mrrUsd += t.billing_interval === 'annual' ? 2390 / 12 : 249;
          }
        }
      }

      const activeSupportGrants = grantsRes.rows.filter((g) => resolveGrantStatus(g) === 'active').length;
      const totalCompiledDrafts = Number(draftsAggRes.rows[0]?.total_drafts ?? 0);
      const needsReviewDraftsCount = Number(draftsAggRes.rows[0]?.needs_review_count ?? 0);
      const openTicketsCount = Number(ticketsRes.rows[0]?.cnt ?? 0);
      const plgLeadsCount = Number(leadsRes.rows[0]?.cnt ?? 0);

      return reply.send({
        databases: {
          staffDbEngine: staffDb.engineName,
          customerDbEngine: customerDb.engineName,
          physicallyIsolated: true
        },
        metrics: {
          totalStaffUsers: staffUsersRes.rows.length,
          activeStaffUsers: staffUsersRes.rows.filter((u) => Boolean(u.is_active)).length,
          totalTenants: tenantsRes.rows.length,
          activeTenants,
          totalCompiledDrafts,
          needsReviewDraftsCount,
          activeSupportGrants,
          openTicketsCount,
          plgLeadsCount,
          mrrUsd: Number(mrrUsd.toFixed(2)),
          arrUsd: Number((mrrUsd * 12).toFixed(2)),
          rulePackVersion: activePack.version,
          ruleCount: activePack.ruleCount,
          tierBreakdown
        },
        staffAuditChain: auditCheck
      });
    }
  );

  // Internal Employee Directory & RBAC Management
  app.get(
    '/api/v1/staff/users',
    { preHandler: [requireStaffAuth, requireStaffPermission('staff.users.read')] },
    async (_request, reply) => {
      const res = await staffDb.query<{
        id: string;
        email: string;
        full_name: string;
        department: string;
        role: string;
        is_active: boolean | number;
        last_login_at: string | Date | null;
        created_at: string | Date;
      }>(
        `SELECT id, email, full_name, department, role, is_active, last_login_at, created_at
         FROM staff_users
         ORDER BY created_at ASC`
      );

      return reply.send({
        staffUsers: res.rows.map((u) => ({
          id: u.id,
          email: u.email,
          fullName: u.full_name,
          department: u.department,
          role: u.role,
          isActive: Boolean(u.is_active),
          lastLoginAt: u.last_login_at
            ? u.last_login_at instanceof Date
              ? u.last_login_at.toISOString()
              : String(u.last_login_at)
            : null,
          createdAt: u.created_at instanceof Date ? u.created_at.toISOString() : String(u.created_at)
        }))
      });
    }
  );

  app.post(
    '/api/v1/staff/users',
    { preHandler: [requireStaffAuth, requireStaffPermission('staff.users.manage')] },
    async (request, reply) => {
      const parsed = CreateStaffUserSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.status(400).send({
          error: parsed.error.issues[0]?.message || 'Personel olusturma verileri gecersiz.'
        });
      }

      const body = parsed.data;
      const email = body.email.trim().toLowerCase();
      const dup = await staffDb.query<{ id: string }>(
        'SELECT id FROM staff_users WHERE LOWER(email) = $1 LIMIT 1',
        [email]
      );
      if (dup.rows.length > 0) {
        return reply.status(409).send({ error: 'Bu e-posta ile ic personel zaten kayitli.' });
      }

      const newId = randomUUID();
      const staffPasswordHash = await hashPasswordAsync(body.password);
      const ins = await staffDb.query<{
        id: string;
        email: string;
        full_name: string;
        department: string;
        role: string;
        is_active: boolean | number;
        created_at: string | Date;
      }>(
        `INSERT INTO staff_users (id, email, password_hash, full_name, department, role, is_active)
         VALUES ($1, $2, $3, $4, $5, $6, true)
         RETURNING id, email, full_name, department, role, is_active, created_at`,
        [newId, email, staffPasswordHash, body.fullName.trim(), body.department.trim(), body.role]
      );

      const actor = request.staffUser!;
      await staffDb.appendStaffAudit({
        actorStaffId: actor.staffId,
        actorEmail: actor.email,
        actorRole: actor.role,
        action: 'STAFF_USER_CREATED',
        targetResourceId: newId,
        detailJson: { createdEmail: email, assignedRole: body.role },
        actorIp: extractClientIp(request)
      });

      const created = ins.rows[0];
      return reply.status(201).send({
        staffUser: {
          id: created.id,
          email: created.email,
          fullName: created.full_name,
          department: created.department,
          role: created.role,
          isActive: Boolean(created.is_active),
          lastLoginAt: null,
          createdAt:
            created.created_at instanceof Date ? created.created_at.toISOString() : String(created.created_at)
        }
      });
    }
  );

  app.patch(
    '/api/v1/staff/users/:id',
    { preHandler: [requireStaffAuth, requireStaffPermission('staff.users.manage')] },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      let validId: string;
      try {
        validId = assertValidUuid(id, 'staffUserId');
      } catch (err) {
        return reply.status(400).send({ error: err instanceof Error ? err.message : 'Gecersiz personel ID.' });
      }

      const parsed = UpdateStaffUserSchema.safeParse(request.body);
      if (
        !parsed.success ||
        (parsed.data.role === undefined && parsed.data.isActive === undefined && parsed.data.department === undefined)
      ) {
        return reply.status(400).send({ error: 'Guncellenecek role, isActive veya department gonderin.' });
      }

      const existing = await staffDb.query<{
        id: string;
        email: string;
        full_name: string;
        department: string;
        role: string;
        is_active: boolean | number;
      }>('SELECT id, email, full_name, department, role, is_active FROM staff_users WHERE id = $1 LIMIT 1', [validId]);
      if (existing.rows.length === 0) {
        return reply.status(404).send({ error: 'Ic personel bulunamadi.' });
      }

      const target = existing.rows[0];
      const nextRole = (parsed.data.role ?? target.role) as StaffRole;
      const nextActive = parsed.data.isActive ?? Boolean(target.is_active);
      const nextDept = parsed.data.department?.trim() ?? target.department;

      if (target.role === 'staff_super_admin' && Boolean(target.is_active) && (!nextActive || nextRole !== 'staff_super_admin')) {
        const superAdmins = await staffDb.query<{ id: string }>(
          "SELECT id FROM staff_users WHERE role = 'staff_super_admin' AND is_active = true"
        );
        if (superAdmins.rows.length <= 1) {
          return reply.status(409).send({
            error: 'Son aktif Sistem Bas Yoneticisi (staff_super_admin) pasife alinamazi veya yetkisi dusurulemez.'
          });
        }
      }

      const upd = await staffDb.query<{
        id: string;
        email: string;
        full_name: string;
        department: string;
        role: string;
        is_active: boolean | number;
        created_at: string | Date;
      }>(
        `UPDATE staff_users
         SET role = $1, is_active = $2, department = $3
         WHERE id = $4
         RETURNING id, email, full_name, department, role, is_active, created_at`,
        [nextRole, nextActive, nextDept, validId]
      );

      if (!nextActive) {
        await staffDb.query('UPDATE staff_sessions SET revoked = true WHERE staff_user_id = $1', [validId]);
      }

      const actor = request.staffUser!;
      await staffDb.appendStaffAudit({
        actorStaffId: actor.staffId,
        actorEmail: actor.email,
        actorRole: actor.role,
        action: 'STAFF_USER_UPDATED',
        targetResourceId: validId,
        detailJson: { prevRole: target.role, nextRole, nextActive },
        actorIp: extractClientIp(request)
      });

      const u = upd.rows[0];
      return reply.send({
        staffUser: {
          id: u.id,
          email: u.email,
          fullName: u.full_name,
          department: u.department,
          role: u.role,
          isActive: Boolean(u.is_active),
          createdAt: u.created_at instanceof Date ? u.created_at.toISOString() : String(u.created_at)
        }
      });
    }
  );

  // Customer Metadata List (Mode 1: Metadata ONLY — no BOM/product payloads)
  app.get(
    '/api/v1/staff/customers',
    { preHandler: [requireStaffAuth, requireStaffPermission('staff.customers.read')] },
    async (request, reply) => {
      const q = (request.query ?? {}) as {
        search?: string;
        tier?: string;
        filter?: string;
        page?: string;
        limit?: string;
      };
      const [tenantsRes, usersRes, draftsRes, grantsRes, ticketsRes] = await Promise.all([
        customerDb.querySystem<{
          id: string;
          company_name: string;
          vkn: string;
          address: string;
          country_code: string | null;
          subscription_tier: string;
          subscription_status: string | null;
          billing_interval: string | null;
          draft_credits: number;
          is_active: boolean | number;
          created_at: string | Date;
        }>(
          `SELECT id, company_name, vkn, address, country_code, subscription_tier, subscription_status,
                  billing_interval, draft_credits, is_active, created_at
           FROM tenants
           ORDER BY created_at DESC`
        ),
        customerDb.querySystem<{ tenant_id: string; cnt: string | number }>(
          'SELECT tenant_id, COUNT(*) AS cnt FROM users GROUP BY tenant_id'
        ),
        customerDb.querySystem<{
          tenant_id: string;
          needs_review: boolean | number;
          clickwrap_signed: boolean | number;
          dag_result_json: unknown;
        }>('SELECT tenant_id, needs_review, clickwrap_signed, dag_result_json FROM compiled_drafts'),
        customerDb.querySystem<{
          tenant_id: string;
          status: string;
          revoked_at: string | Date | null;
          expires_at: string | Date;
        }>('SELECT tenant_id, status, revoked_at, expires_at FROM support_access_grants'),
        customerDb.querySystem<{ tenant_id: string; status: string }>(
          `SELECT tenant_id, status FROM support_tickets WHERE status IN ('open', 'in_progress')`
        )
      ]);

      const userCounts = new Map<string, number>();
      for (const u of usersRes.rows) {
        userCounts.set(u.tenant_id, Number(u.cnt ?? 0));
      }

      const draftCounts = new Map<string, number>();
      const needsReviewCounts = new Map<string, number>();
      const readinessSums = new Map<string, { sum: number; count: number }>();
      for (const d of draftsRes.rows) {
        draftCounts.set(d.tenant_id, (draftCounts.get(d.tenant_id) ?? 0) + 1);
        if (d.needs_review) {
          needsReviewCounts.set(d.tenant_id, (needsReviewCounts.get(d.tenant_id) ?? 0) + 1);
        }
        try {
          const dag = parseJsonColumn<DagCompilationResult>(d.dag_result_json);
          const pct = computeMarketReadinessPercent(dag);
          const cur = readinessSums.get(d.tenant_id) ?? { sum: 0, count: 0 };
          readinessSums.set(d.tenant_id, { sum: cur.sum + pct, count: cur.count + 1 });
        } catch {
          // ignore malformed cached JSON
        }
      }

      const activeGrantsCount = new Map<string, number>();
      for (const g of grantsRes.rows) {
        if (resolveGrantStatus(g) === 'active') {
          activeGrantsCount.set(g.tenant_id, (activeGrantsCount.get(g.tenant_id) ?? 0) + 1);
        }
      }

      const openTicketCounts = new Map<string, number>();
      for (const t of ticketsRes.rows) {
        openTicketCounts.set(t.tenant_id, (openTicketCounts.get(t.tenant_id) ?? 0) + 1);
      }

      const allCustomers = tenantsRes.rows.map((t) => {
        const draftCount = draftCounts.get(t.id) ?? 0;
        const needsReviewCount = needsReviewCounts.get(t.id) ?? 0;
        const readinessStats = readinessSums.get(t.id);
        const avgMarketReadiness = readinessStats ? Math.round(readinessStats.sum / readinessStats.count) : 0;
        const openTickets = openTicketCounts.get(t.id) ?? 0;
        const mrrUsd =
          !t.is_active
            ? 0
            : t.subscription_tier === 'consultant_pro_79'
              ? t.billing_interval === 'annual'
                ? Number((758 / 12).toFixed(2))
                : 79
              : t.subscription_tier === 'factory_249'
                ? t.billing_interval === 'annual'
                  ? Number((2390 / 12).toFixed(2))
                  : 249
                : 0;

        let healthScore = 100;
        if (!t.is_active) healthScore -= 55;
        if (t.subscription_status === 'past_due') healthScore -= 25;
        if (draftCount === 0) healthScore -= 20;
        if (needsReviewCount > 0) healthScore -= Math.min(25, needsReviewCount * 10);
        if (openTickets > 0) healthScore -= Math.min(20, openTickets * 10);
        if (draftCount > 0 && avgMarketReadiness < 50) healthScore -= 10;
        healthScore = Math.max(0, Math.min(100, healthScore));

        return {
          id: t.id,
          companyName: t.company_name,
          vkn: t.vkn,
          address: t.address,
          countryCode: t.country_code || 'TR',
          subscriptionTier: t.subscription_tier,
          subscriptionStatus: t.subscription_status || 'active',
          billingInterval: t.billing_interval || 'monthly',
          mrrUsd,
          draftCredits: Number(t.draft_credits),
          isActive: Boolean(t.is_active),
          userCount: userCounts.get(t.id) ?? 0,
          draftCount,
          needsReviewCount,
          avgMarketReadiness,
          openTicketCount: openTickets,
          healthScore,
          activeSupportGrants: activeGrantsCount.get(t.id) ?? 0,
          privacyMode:
            (activeGrantsCount.get(t.id) ?? 0) > 0
              ? 'MODE_2_TIMED_SUPPORT_GRANT'
              : 'MODE_1_ZERO_CONTENT_ACCESS',
          createdAt: t.created_at instanceof Date ? t.created_at.toISOString() : String(t.created_at)
        };
      });

      const searchLower = q.search?.trim().toLowerCase() || '';
      const filtered = allCustomers.filter((c) => {
        if (searchLower && !c.companyName.toLowerCase().includes(searchLower) && !c.vkn.toLowerCase().includes(searchLower)) {
          return false;
        }
        if (q.tier && q.tier !== 'all' && c.subscriptionTier !== q.tier) {
          return false;
        }
        if (q.filter === 'at_risk') return c.healthScore < 70 || c.subscriptionStatus === 'past_due';
        if (q.filter === 'needs_review') return c.needsReviewCount > 0;
        if (q.filter === 'inactive') return !c.isActive;
        if (q.filter === 'paid') return c.subscriptionTier !== 'free_trial';
        return true;
      });

      const page = Math.max(1, Number(q.page || 1) || 1);
      const limit = Math.min(200, Math.max(1, Number(q.limit || 100) || 100));
      const offset = (page - 1) * limit;

      return reply.send({
        customers: filtered.slice(offset, offset + limit),
        total: filtered.length,
        page,
        limit
      });
    }
  );

  // Customer Metadata Detail (Mode 1 Metadata + Grant Flags + Staff Notes — NO DocumentIR / InputVector)
  app.get(
    '/api/v1/staff/customers/:tenantId',
    { preHandler: [requireStaffAuth, requireStaffPermission('staff.customers.read')] },
    async (request, reply) => {
      const { tenantId } = request.params as { tenantId: string };
      let validTenantId: string;
      try {
        validTenantId = assertValidUuid(tenantId, 'tenantId');
      } catch (err) {
        return reply.status(400).send({ error: err instanceof Error ? err.message : 'Gecersiz tenantId.' });
      }

      const tRes = await customerDb.querySystem<{
        id: string;
        company_name: string;
        vkn: string;
        address: string;
        subscription_tier: string;
        draft_credits: number;
        is_active: boolean | number;
        created_at: string | Date;
      }>(
        `SELECT id, company_name, vkn, address, subscription_tier, draft_credits, is_active, created_at
         FROM tenants WHERE id = $1 LIMIT 1`,
        [validTenantId]
      );
      if (tRes.rows.length === 0) {
        return reply.status(404).send({ error: 'Musteri kiraci bulunamadi.' });
      }
      const tenant = tRes.rows[0];

      const [usersRes, tenantData, notesRes] = await Promise.all([
        customerDb.querySystem<{
          id: string;
          email: string;
          full_name: string;
          role: string;
          is_active: boolean | number;
          created_at: string | Date;
        }>(
          'SELECT id, email, full_name, role, is_active, created_at FROM users WHERE tenant_id = $1 ORDER BY created_at ASC',
          [validTenantId]
        ),
        customerDb.withTenant(validTenantId, async (tx) => {
          const draftsMeta = await tx.query<{
            id: string;
            product_name: string;
            model_code: string;
            output_language: string;
            compiled_at_utc: string;
            input_payload_sha256: string;
            docx_sha256: string;
            pdf_sha256: string;
            clickwrap_signed: boolean | number;
          }>(
            `SELECT
              d.id,
              p.product_name,
              p.model_code,
              d.output_language,
              d.compiled_at_utc,
              d.input_payload_sha256,
              d.docx_sha256,
              d.pdf_sha256,
              d.clickwrap_signed
            FROM compiled_drafts d
            JOIN products p ON p.id = d.product_id
            ORDER BY d.created_at DESC`
          );

          const grants = await tx.query<{
            id: string;
            compiled_draft_id: string | null;
            reason: string;
            status: string;
            expires_at: string | Date;
            revoked_at: string | Date | null;
            created_at: string | Date;
          }>(
            `SELECT id, compiled_draft_id, reason, status, expires_at, revoked_at, created_at
             FROM support_access_grants
             ORDER BY created_at DESC`
          );

          const ledger = await tx.query<{
            id: string;
            entry_type: string;
            amount_usd: string | number;
            credit_delta: number;
            description: string;
            created_at: string | Date;
          }>(
            `SELECT id, entry_type, amount_usd, credit_delta, description, created_at
             FROM credit_ledger
             ORDER BY created_at DESC
             LIMIT 25`
          );

          return { drafts: draftsMeta.rows, grants: grants.rows, ledger: ledger.rows };
        }),
        staffDb.query<{
          id: string;
          category: string;
          note_text: string;
          created_at: string | Date;
          author_email: string;
          author_role: string;
        }>(
          `SELECT n.id, n.category, n.note_text, n.created_at, u.email AS author_email, u.role AS author_role
           FROM staff_tenant_notes n
           JOIN staff_users u ON u.id = n.author_staff_id
           WHERE n.target_tenant_id = $1
           ORDER BY n.created_at DESC`,
          [validTenantId]
        )
      ]);

      const activeGrants = tenantData.grants.filter((g) => resolveGrantStatus(g) === 'active');
      const hasTenantWideGrant = activeGrants.some((g) => g.compiled_draft_id === null);

      return reply.send({
        customer: {
          id: tenant.id,
          companyName: tenant.company_name,
          vkn: tenant.vkn,
          address: tenant.address,
          subscriptionTier: tenant.subscription_tier,
          draftCredits: Number(tenant.draft_credits),
          isActive: Boolean(tenant.is_active),
          createdAt: tenant.created_at instanceof Date ? tenant.created_at.toISOString() : String(tenant.created_at)
        },
        users: usersRes.rows.map((u) => ({
          id: u.id,
          email: u.email,
          fullName: u.full_name,
          role: u.role,
          isActive: Boolean(u.is_active),
          createdAt: u.created_at instanceof Date ? u.created_at.toISOString() : String(u.created_at)
        })),
        draftHeaders: tenantData.drafts.map((d) => ({
          draftId: d.id,
          productName: d.product_name,
          modelCode: d.model_code,
          outputLanguage: d.output_language,
          compiledAtUtc: d.compiled_at_utc,
          inputPayloadSha256: d.input_payload_sha256.trim(),
          docxSha256: d.docx_sha256.trim(),
          pdfSha256: d.pdf_sha256.trim(),
          clickwrapSigned: Boolean(d.clickwrap_signed),
          hasActiveSupportGrant:
            hasTenantWideGrant || activeGrants.some((g) => g.compiled_draft_id === d.id)
        })),
        supportGrants: tenantData.grants.map((g) => ({
          id: g.id,
          compiledDraftId: g.compiled_draft_id,
          reason: g.reason,
          status: resolveGrantStatus(g),
          expiresAt: g.expires_at instanceof Date ? g.expires_at.toISOString() : String(g.expires_at),
          createdAt: g.created_at instanceof Date ? g.created_at.toISOString() : String(g.created_at)
        })),
        creditLedger: tenantData.ledger.map((l) => ({
          id: l.id,
          entryType: l.entry_type,
          amountUsd: Number(l.amount_usd),
          creditDelta: Number(l.credit_delta),
          description: l.description,
          createdAt: l.created_at instanceof Date ? l.created_at.toISOString() : String(l.created_at)
        })),
        staffNotes: notesRes.rows.map((n) => ({
          id: n.id,
          category: n.category,
          noteText: n.note_text,
          authorEmail: n.author_email,
          authorRole: n.author_role,
          createdAt: n.created_at instanceof Date ? n.created_at.toISOString() : String(n.created_at)
        }))
      });
    }
  );

  // Suspend / Reactivate Customer Account
  app.post(
    '/api/v1/staff/customers/:tenantId/status',
    { preHandler: [requireStaffAuth, requireStaffPermission('staff.customers.status')] },
    async (request, reply) => {
      const { tenantId } = request.params as { tenantId: string };
      let validTenantId: string;
      try {
        validTenantId = assertValidUuid(tenantId, 'tenantId');
      } catch (err) {
        return reply.status(400).send({ error: err instanceof Error ? err.message : 'Gecersiz tenantId.' });
      }

      const parsed = UpdateTenantStatusSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.status(400).send({ error: parsed.error.issues[0]?.message || 'Durum verisi gecersiz.' });
      }

      const upd = await customerDb.querySystem<{ id: string; is_active: boolean | number; company_name: string }>(
        'UPDATE tenants SET is_active = $1 WHERE id = $2 RETURNING id, is_active, company_name',
        [parsed.data.isActive, validTenantId]
      );
      if (upd.rows.length === 0) {
        return reply.status(404).send({ error: 'Musteri bulunamadi.' });
      }

      const actor = request.staffUser!;
      await staffDb.appendStaffAudit({
        actorStaffId: actor.staffId,
        actorEmail: actor.email,
        actorRole: actor.role,
        action: 'CUSTOMER_STATUS_CHANGED',
        targetTenantId: validTenantId,
        targetResourceId: validTenantId,
        detailJson: { isActive: parsed.data.isActive, reason: parsed.data.reason.trim() },
        actorIp: extractClientIp(request)
      });

      return reply.send({
        tenantId: validTenantId,
        companyName: upd.rows[0].company_name,
        isActive: Boolean(upd.rows[0].is_active)
      });
    }
  );

  // Staff Finance Ops: Manual Credit / Subscription Tier Adjustment
  app.post(
    '/api/v1/staff/customers/:tenantId/credits',
    { preHandler: [requireStaffAuth, requireStaffPermission('staff.billing.adjust')] },
    async (request, reply) => {
      const { tenantId } = request.params as { tenantId: string };
      let validTenantId: string;
      try {
        validTenantId = assertValidUuid(tenantId, 'tenantId');
      } catch (err) {
        return reply.status(400).send({ error: err instanceof Error ? err.message : 'Gecersiz tenantId.' });
      }

      const parsed = AdjustTenantCreditsSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.status(400).send({ error: parsed.error.issues[0]?.message || 'Kredi duzeltme verisi gecersiz.' });
      }

      const actor = request.staffUser!;
      const outcome = await customerDb.withTenant(validTenantId, async (tx) => {
        const cur = await tx.query<{
          id: string;
          subscription_tier: string;
          country_code: string | null;
          draft_credits: number;
          company_name: string;
        }>(
          'SELECT id, subscription_tier, country_code, draft_credits, company_name FROM tenants WHERE id = $1 FOR UPDATE',
          [validTenantId]
        );
        if (cur.rows.length === 0) {
          return null;
        }
        const row = cur.rows[0];
        const nextCredits = Math.max(0, Number(row.draft_credits) + parsed.data.creditDelta);
        const nextTier = parsed.data.subscriptionTier ?? row.subscription_tier;
        const interval = parsed.data.billingInterval ?? 'monthly';
        const netUsd = Number(parsed.data.amountUsd ?? 0);
        const isTr = !row.country_code || row.country_code.toUpperCase() === 'TR';
        const vatRate = isTr ? 20 : 0;
        const vatAmount = Number(((netUsd * vatRate) / 100).toFixed(2));
        const grossAmount = Number((netUsd + vatAmount).toFixed(2));
        const payRef = parsed.data.paymentReference?.trim() || null;
        const invRef = netUsd > 0 ? `EFT-${randomUUID().slice(0, 8).toUpperCase()}` : null;

        await tx.query(
          `UPDATE tenants
           SET draft_credits = $2, subscription_tier = $3, subscription_status = 'active', billing_interval = $4
           WHERE id = $1`,
          [validTenantId, nextCredits, nextTier, interval]
        );

        await tx.query(
          `INSERT INTO credit_ledger (
            tenant_id, entry_type, amount_usd, credit_delta, description, payment_reference,
            currency, vat_rate, vat_amount, gross_amount, invoice_reference
          ) VALUES ($1, $2, $3, $4, $5, $6, 'USD', $7, $8, $9, $10)`,
          [
            validTenantId,
            netUsd > 0 ? 'invoice_bank_transfer' : 'staff_adjustment',
            netUsd,
            parsed.data.creditDelta,
            `Ic Finans Operasyon Duzeltmesi (${actor.email}): ${parsed.data.reason.trim()}`,
            payRef,
            vatRate,
            vatAmount,
            grossAmount,
            invRef
          ]
        );

        return {
          companyName: row.company_name,
          subscriptionTier: nextTier,
          draftCredits: nextCredits,
          invoiceReference: invRef,
          grossAmountUsd: grossAmount
        };
      });

      if (!outcome) {
        return reply.status(404).send({ error: 'Musteri bulunamadi.' });
      }

      await staffDb.appendStaffAudit({
        actorStaffId: actor.staffId,
        actorEmail: actor.email,
        actorRole: actor.role,
        action: 'CUSTOMER_CREDITS_ADJUSTED',
        targetTenantId: validTenantId,
        targetResourceId: validTenantId,
        detailJson: {
          creditDelta: parsed.data.creditDelta,
          subscriptionTier: outcome.subscriptionTier,
          newDraftCredits: outcome.draftCredits,
          reason: parsed.data.reason.trim()
        },
        actorIp: extractClientIp(request)
      });

      return reply.send({
        tenantId: validTenantId,
        ...outcome
      });
    }
  );

  // Staff Internal Notes (stored strictly in isolated staff_db)
  app.post(
    '/api/v1/staff/customers/:tenantId/notes',
    { preHandler: [requireStaffAuth, requireStaffPermission('staff.support.notes')] },
    async (request, reply) => {
      const { tenantId } = request.params as { tenantId: string };
      let validTenantId: string;
      try {
        validTenantId = assertValidUuid(tenantId, 'tenantId');
      } catch (err) {
        return reply.status(400).send({ error: err instanceof Error ? err.message : 'Gecersiz tenantId.' });
      }

      const parsed = CreateTenantNoteSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.status(400).send({ error: parsed.error.issues[0]?.message || 'Destek notu gecersiz.' });
      }

      const tenantCheck = await customerDb.querySystem<{ id: string }>(
        'SELECT id FROM tenants WHERE id = $1 LIMIT 1',
        [validTenantId]
      );
      if (tenantCheck.rows.length === 0) {
        return reply.status(404).send({ error: 'Not eklenecek musteri kiraci bulunamadi.' });
      }

      const actor = request.staffUser!;
      const noteId = randomUUID();
      const ins = await staffDb.query<{
        id: string;
        category: string;
        note_text: string;
        created_at: string | Date;
      }>(
        `INSERT INTO staff_tenant_notes (id, target_tenant_id, author_staff_id, category, note_text)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING id, category, note_text, created_at`,
        [noteId, validTenantId, actor.staffId, parsed.data.category, parsed.data.noteText.trim()]
      );

      await staffDb.appendStaffAudit({
        actorStaffId: actor.staffId,
        actorEmail: actor.email,
        actorRole: actor.role,
        action: 'CUSTOMER_NOTE_ADDED',
        targetTenantId: validTenantId,
        targetResourceId: noteId,
        detailJson: { category: parsed.data.category },
        actorIp: extractClientIp(request)
      });

      const n = ins.rows[0];
      return reply.status(201).send({
        note: {
          id: n.id,
          category: n.category,
          noteText: n.note_text,
          authorEmail: actor.email,
          authorRole: actor.role,
          createdAt: n.created_at instanceof Date ? n.created_at.toISOString() : String(n.created_at)
        }
      });
    }
  );

  // Dual-Mode Privacy Gate (Mode 1 Blocked vs Mode 2 Customer-Approved Time-Bounded Read-Only Inspection)
  app.get(
    '/api/v1/staff/customers/:tenantId/drafts/:draftId/inspect',
    { preHandler: [requireStaffAuth, requireStaffPermission('staff.support.inspect_granted_draft')] },
    async (request, reply) => {
      const { tenantId, draftId } = request.params as { tenantId: string; draftId: string };
      let validTenantId: string;
      let validDraftId: string;
      try {
        validTenantId = assertValidUuid(tenantId, 'tenantId');
        validDraftId = assertValidUuid(draftId, 'draftId');
      } catch (err) {
        return reply.status(400).send({ error: err instanceof Error ? err.message : 'Gecersiz UUID parametresi.' });
      }

      const actor = request.staffUser!;

      const check = await customerDb.withTenant(validTenantId, async (tx) => {
        const grantsRes = await tx.query<{
          id: string;
          compiled_draft_id: string | null;
          reason: string;
          status: string;
          expires_at: string | Date;
          revoked_at: string | Date | null;
        }>(
          `SELECT id, compiled_draft_id, reason, status, expires_at, revoked_at
           FROM support_access_grants
           WHERE compiled_draft_id IS NULL OR compiled_draft_id = $1
           ORDER BY created_at DESC`,
          [validDraftId]
        );

        const activeGrant = grantsRes.rows.find((g) => resolveGrantStatus(g) === 'active') ?? null;
        if (!activeGrant) {
          return { granted: false as const };
        }

        const draftRes = await tx.query<Record<string, unknown>>(
          `SELECT
            d.id,
            d.product_id,
            d.output_language,
            d.compiled_at_utc,
            d.rule_pack_version,
            d.rule_pack_sha256,
            d.input_payload_sha256,
            d.docx_sha256,
            d.pdf_sha256,
            d.clickwrap_signed,
            d.needs_review,
            d.needs_review_reason,
            d.revision_number,
            d.approval_status,
            d.dag_result_json,
            d.document_ir_json,
            p.product_name,
            p.model_code,
            p.input_json
          FROM compiled_drafts d
          JOIN products p ON p.id = d.product_id
          WHERE d.id = $1
          LIMIT 1`,
          [validDraftId]
        );

        const evRes = await tx.query<Record<string, unknown>>(
          `SELECT id, product_id, compiled_draft_id, lock_code, file_name, mime_type, file_size,
                  file_sha256, uploader_type, uploader_name, uploader_org, report_reference,
                  issued_date, ledger_record_hash, review_status, reviewed_by_email, reviewed_at,
                  review_note, supplier_legal_accepted_at, uploaded_at
           FROM evidence_uploads
           WHERE compiled_draft_id = $1
           ORDER BY uploaded_at DESC`,
          [validDraftId]
        );

        return {
          granted: true as const,
          grant: activeGrant,
          draftRow: draftRes.rows[0] ?? null,
          evidenceUploads: evRes.rows.map(mapEvidenceUploadRow)
        };
      });

      if (!check.granted) {
        await staffDb.appendStaffAudit({
          actorStaffId: actor.staffId,
          actorEmail: actor.email,
          actorRole: actor.role,
          action: 'SUPPORT_DRAFT_INSPECT_DENIED',
          targetTenantId: validTenantId,
          targetResourceId: validDraftId,
          detailJson: { reason: 'SUPPORT_GRANT_REQUIRED' },
          actorIp: extractClientIp(request)
        });

        return reply.status(403).send({
          code: 'SUPPORT_GRANT_REQUIRED',
          error:
            'MOD 1 (SIFIR ICERIK ERISIMI): Musteri bu taslak icin gecici uzman destek izni (support_access_grants) acmadigi surece ic personel taslak icerigini goremez.'
        });
      }

      if (!check.draftRow) {
        return reply.status(404).send({ error: 'Incelenecek taslak bulunamadi.' });
      }

      const ledgerEntry = await staffDb.appendStaffAudit({
        actorStaffId: actor.staffId,
        actorEmail: actor.email,
        actorRole: actor.role,
        action: 'SUPPORT_DRAFT_INSPECTED',
        targetTenantId: validTenantId,
        targetResourceId: validDraftId,
        detailJson: { grantId: check.grant.id, reason: check.grant.reason },
        actorIp: extractClientIp(request)
      });

      await customerDb.withTenant(validTenantId, async (tx) => {
        await tx.query(
          `INSERT INTO support_access_logs (
            tenant_id, grant_id, compiled_draft_id, staff_user_id, staff_email, staff_role, action, staff_ledger_hash
          ) VALUES ($1, $2, $3, $4, $5, $6, 'SUPPORT_DRAFT_INSPECTED', $7)`,
          [
            validTenantId,
            check.grant.id,
            validDraftId,
            actor.staffId,
            actor.email,
            actor.role,
            ledgerEntry.ledgerRecordHash
          ]
        );
      });

      const row = check.draftRow;
      return reply.send({
        readOnly: true,
        grant: {
          id: check.grant.id,
          reason: check.grant.reason,
          expiresAt:
            check.grant.expires_at instanceof Date
              ? check.grant.expires_at.toISOString()
              : String(check.grant.expires_at)
        },
        staffAuditHash: ledgerEntry.ledgerRecordHash,
        draft: {
          draftId: String(row.id),
          productId: String(row.product_id),
          productName: String(row.product_name),
          modelCode: String(row.model_code),
          outputLanguage: String(row.output_language),
          compiledAtUtc: String(row.compiled_at_utc),
          rulePackVersion: String(row.rule_pack_version),
          rulePackSha256: String(row.rule_pack_sha256).trim(),
          inputPayloadSha256: String(row.input_payload_sha256).trim(),
          docxSha256: String(row.docx_sha256).trim(),
          pdfSha256: String(row.pdf_sha256).trim(),
          clickwrapSigned: Boolean(row.clickwrap_signed),
          needsReview: Boolean(row.needs_review),
          needsReviewReason: row.needs_review_reason ? String(row.needs_review_reason) : null,
          revisionNumber: Number(row.revision_number ?? 1),
          approvalStatus: row.approval_status ? String(row.approval_status) : 'draft',
          evidenceUploads: check.evidenceUploads,
          inputVector: parseJsonColumn<ProductParameterVector>(row.input_json),
          dagResult: parseJsonColumn<DagCompilationResult>(row.dag_result_json),
          documentIr: parseJsonColumn<DocumentIR>(row.document_ir_json)
        }
      });
    }
  );

  // Rule Engine & Superseded Registry Catalog
  app.get(
    '/api/v1/staff/rules',
    { preHandler: [requireStaffAuth, requireStaffPermission('staff.rules.read')] },
    async (_request, reply) => {
      const activePack = await getActiveRulePackMetadata(staffDb);
      return reply.send({
        rulePack: {
          version: activePack.version,
          sha256: activePack.sha256,
          ruleCount: activePack.ruleCount
        },
        rules: RULE_PACK_V2026_11.rules.map((r) => ({
          id: r.id,
          domain: r.domain,
          normativeCode: r.normativeCode,
          clauseCode: r.clauseCode,
          titleTr: r.titleTr,
          severity: r.severity
        })),
        supersededStandards: SUPERSEDED_STANDARDS_REGISTRY,
        coverageCatalog: GLOBAL_CERTIFICATION_COVERAGE_CATALOG
      });
    }
  );

  await registerStaffOperationsRoutes(app, { customerDb, staffDb, requireStaffAuth, emailService, publicVerifyBaseUrl });

  app.get(
    '/api/v1/staff/audit-ledger/verify',
    { preHandler: [requireStaffAuth, requireStaffPermission('staff.audit.read')] },
    async (_request, reply) => {
      const result = await staffDb.verifyStaffAuditChain();
      return reply.send({
        ...result,
        engine: staffDb.engineName,
        verifiedAtUtc: new Date().toISOString()
      });
    }
  );
}
