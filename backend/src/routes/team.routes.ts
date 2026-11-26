import { randomBytes, randomUUID } from 'node:crypto';
import type { FastifyInstance, preHandlerHookHandler } from 'fastify';
import { z } from 'zod';
import {
  CUSTOMER_ROLE_CATALOG,
  isValidCustomerRole,
  type CustomerRole
} from '../auth/rbac.js';
import { hashPasswordAsync, requireCustomerPermission } from '../auth/security.js';
import { assertValidUuid, type DatabaseAdapter } from '../db/types.js';
import type { EmailService } from '../services/emailService.js';
import { checkSeatLimit } from '../services/entitlements.js';

const AssignableRoleEnum = z.enum([
  'tenant_owner',
  'tenant_admin',
  'lead_engineer',
  'legal_signer',
  'consultant_specialist',
  'viewer_auditor'
]);

const AddMemberSchema = z.object({
  email: z.string().email('Gecerli bir kurumsal e-posta girin.'),
  fullName: z.string().min(2, 'Ad soyad en az 2 karakter olmalidir.').max(160),
  role: AssignableRoleEnum,
  password: z.string().min(8, 'Parola en az 8 karakter olmalidir.').optional(),
  inviteOnly: z.boolean().optional().default(false)
});

const UpdateMemberSchema = z.object({
  role: AssignableRoleEnum.optional(),
  isActive: z.boolean().optional()
});

const CreateSupportGrantSchema = z.object({
  compiledDraftId: z.string().nullable().optional(),
  durationHours: z.number().int().min(1).max(168).default(24),
  reason: z.string().min(5, 'Destek izni gerekcesi en az 5 karakter olmalidir.').max(500)
});

function computeEffectiveGrantStatus(row: {
  status: string;
  revoked_at: string | Date | null;
  expires_at: string | Date;
}): 'active' | 'expired' | 'revoked' {
  if (row.revoked_at || row.status === 'revoked') {
    return 'revoked';
  }
  const expMs =
    row.expires_at instanceof Date ? row.expires_at.getTime() : Date.parse(String(row.expires_at));
  if (Number.isFinite(expMs) && Date.now() > expMs) {
    return 'expired';
  }
  return 'active';
}

export interface TeamRoutesDeps {
  db: DatabaseAdapter;
  requireAuth: preHandlerHookHandler;
  emailService?: EmailService;
  publicAppBaseUrl?: string;
}

export async function registerTeamRoutes(app: FastifyInstance, deps: TeamRoutesDeps): Promise<void> {
  const { db, requireAuth, emailService, publicAppBaseUrl = 'http://127.0.0.1:5173' } = deps;

  app.get('/api/v1/team/roles', { preHandler: requireAuth }, async (_request, reply) => {
    return reply.send({ roles: CUSTOMER_ROLE_CATALOG });
  });

  app.get(
    '/api/v1/team/members',
    { preHandler: [requireAuth, requireCustomerPermission('team.read')] },
    async (request, reply) => {
      const tenantId = request.authUser!.tenantId;

      const usersRes = await db.querySystem<{
        id: string;
        email: string;
        full_name: string;
        role: string;
        is_active: boolean | number;
        must_accept_legal: boolean | number;
        last_active_at: string | Date | null;
        invited_by_user_id: string | null;
        created_at: string | Date;
      }>(
        `SELECT id, email, full_name, role, is_active, must_accept_legal, last_active_at, invited_by_user_id, created_at
         FROM users
         WHERE tenant_id = $1
         ORDER BY created_at ASC`,
        [tenantId]
      );

      const invites = await db.withTenant(tenantId, async (tx) => {
        const invRes = await tx.query<{
          id: string;
          email: string;
          full_name: string;
          role: string;
          invite_code: string;
          status: string;
          expires_at: string | Date;
          accepted_at: string | Date | null;
          created_at: string | Date;
        }>(
          `SELECT id, email, full_name, role, invite_code, status, expires_at, accepted_at, created_at
           FROM tenant_invitations
           ORDER BY created_at DESC`
        );
        return invRes.rows;
      });

      return reply.send({
        members: usersRes.rows.map((u) => ({
          id: u.id,
          email: u.email,
          fullName: u.full_name,
          role: u.role,
          isActive: Boolean(u.is_active),
          mustAcceptLegal: Boolean(u.must_accept_legal),
          lastActiveAt: u.last_active_at
            ? u.last_active_at instanceof Date
              ? u.last_active_at.toISOString()
              : String(u.last_active_at)
            : null,
          invitedByUserId: u.invited_by_user_id,
          createdAt: u.created_at instanceof Date ? u.created_at.toISOString() : String(u.created_at)
        })),
        invitations: invites.map((i) => ({
          id: i.id,
          email: i.email,
          fullName: i.full_name,
          role: i.role,
          inviteCode: i.invite_code,
          status: i.status,
          expiresAt: i.expires_at instanceof Date ? i.expires_at.toISOString() : String(i.expires_at),
          acceptedAt: i.accepted_at
            ? i.accepted_at instanceof Date
              ? i.accepted_at.toISOString()
              : String(i.accepted_at)
            : null,
          createdAt: i.created_at instanceof Date ? i.created_at.toISOString() : String(i.created_at)
        }))
      });
    }
  );

  app.post(
    '/api/v1/team/members',
    { preHandler: [requireAuth, requireCustomerPermission('team.manage')] },
    async (request, reply) => {
      const parsed = AddMemberSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.status(400).send({
          error: parsed.error.issues[0]?.message || 'Ekip uyesi ekleme verileri gecersiz.'
        });
      }

      const actor = request.authUser!;
      const body = parsed.data;

      if (body.role === 'tenant_owner' && actor.role !== 'owner' && actor.role !== 'tenant_owner') {
        return reply.status(403).send({
          error: 'Yalnizca mevcut Kurumsal Hesap Sahibi (owner / tenant_owner) baska bir hesap sahibi atayabilir.'
        });
      }

      const normalizedEmail = body.email.trim().toLowerCase();
      const existingUser = await db.querySystem<{ id: string }>(
        'SELECT id FROM users WHERE LOWER(email) = $1 LIMIT 1',
        [normalizedEmail]
      );
      if (existingUser.rows.length > 0) {
        return reply.status(409).send({ error: 'Bu e-posta adresi sistemde zaten kayitli.' });
      }

      const seatLimit = await checkSeatLimit(db, actor.tenantId);
      if (!seatLimit.allowed) {
        return reply.status(402).send({
          code: 'TIER_LIMIT_EXCEEDED',
          error: `KOLTUK LIMITI ASILDI: "${seatLimit.planTier}" planinizda maksimum ${seatLimit.maxSeats} aktif kullanici yer alabilir (mevcut: ${seatLimit.currentSeats}).`,
          currentSeats: seatLimit.currentSeats,
          maxSeats: seatLimit.maxSeats,
          planTier: seatLimit.planTier
        });
      }

      if (!body.inviteOnly && body.password) {
        const newUserId = randomUUID();
        const passwordHash = await hashPasswordAsync(body.password);
        const ins = await db.querySystem<{
          id: string;
          email: string;
          full_name: string;
          role: string;
          is_active: boolean | number;
          must_accept_legal: boolean | number;
          created_at: string | Date;
        }>(
          `INSERT INTO users (
            id, tenant_id, email, password_hash, full_name, role, is_active, invited_by_user_id,
            accepted_ttk18, accepted_tbk115, accepted_at, must_accept_legal
          ) VALUES ($1, $2, $3, $4, $5, $6, true, $7, false, false, $8, true)
          RETURNING id, email, full_name, role, is_active, must_accept_legal, created_at`,
          [
            newUserId,
            actor.tenantId,
            normalizedEmail,
            passwordHash,
            body.fullName.trim(),
            body.role,
            actor.userId,
            new Date().toISOString()
          ]
        );
        const u = ins.rows[0];
        return reply.status(201).send({
          mode: 'direct',
          member: {
            id: u.id,
            email: u.email,
            fullName: u.full_name,
            role: u.role,
            isActive: Boolean(u.is_active),
            mustAcceptLegal: Boolean(u.must_accept_legal),
            invitedByUserId: actor.userId,
            createdAt: u.created_at instanceof Date ? u.created_at.toISOString() : String(u.created_at)
          }
        });
      }

      const inviteCode = `INV-${randomBytes(4).toString('hex').toUpperCase()}`;
      const expiresAt = new Date(Date.now() + 7 * 24 * 3600_000).toISOString();

      const inv = await db.withTenant(actor.tenantId, async (tx) => {
        const res = await tx.query<{
          id: string;
          email: string;
          full_name: string;
          role: string;
          invite_code: string;
          status: string;
          expires_at: string | Date;
          created_at: string | Date;
        }>(
          `INSERT INTO tenant_invitations (
            tenant_id, email, full_name, role, invite_code, invited_by_user_id, status, expires_at
          ) VALUES ($1, $2, $3, $4, $5, $6, 'pending', $7::timestamptz)
          RETURNING id, email, full_name, role, invite_code, status, expires_at, created_at`,
          [actor.tenantId, normalizedEmail, body.fullName.trim(), body.role, inviteCode, actor.userId, expiresAt]
        );
        return res.rows[0];
      });

      if (emailService) {
        const tRow = await db.querySystem<{ company_name: string }>(
          'SELECT company_name FROM tenants WHERE id = $1 LIMIT 1',
          [actor.tenantId]
        );
        const companyName = tRow.rows[0]?.company_name || 'Kurumsal Firma';
        await emailService
          .sendTeamInvitation({
            to: inv.email,
            fullName: inv.full_name,
            companyName,
            role: inv.role,
            inviteCode: inv.invite_code,
            appUrl: `${publicAppBaseUrl.replace(/\/+$/, '')}/`
          })
          .catch((err) => {
            request.log.warn({ err, email: inv.email }, 'Team invitation email dispatch failed');
          });
      }

      return reply.status(201).send({
        mode: 'invitation',
        invitation: {
          id: inv.id,
          email: inv.email,
          fullName: inv.full_name,
          role: inv.role,
          inviteCode: inv.invite_code,
          status: inv.status,
          expiresAt: inv.expires_at instanceof Date ? inv.expires_at.toISOString() : String(inv.expires_at),
          createdAt: inv.created_at instanceof Date ? inv.created_at.toISOString() : String(inv.created_at)
        }
      });
    }
  );

  app.patch(
    '/api/v1/team/members/:userId',
    { preHandler: [requireAuth, requireCustomerPermission('team.manage')] },
    async (request, reply) => {
      const { userId } = request.params as { userId: string };
      let validUserId: string;
      try {
        validUserId = assertValidUuid(userId, 'userId');
      } catch (err) {
        return reply.status(400).send({ error: err instanceof Error ? err.message : 'Gecersiz userId.' });
      }

      const parsed = UpdateMemberSchema.safeParse(request.body);
      if (!parsed.success || (parsed.data.role === undefined && parsed.data.isActive === undefined)) {
        return reply.status(400).send({ error: 'Guncellenecek role veya isActive alani gonderin.' });
      }

      const actor = request.authUser!;
      const targetRes = await db.querySystem<{
        id: string;
        email: string;
        full_name: string;
        role: string;
        is_active: boolean | number;
      }>(
        'SELECT id, email, full_name, role, is_active FROM users WHERE id = $1 AND tenant_id = $2 LIMIT 1',
        [validUserId, actor.tenantId]
      );
      if (targetRes.rows.length === 0) {
        return reply.status(404).send({ error: 'Bu firmada belirtilen ekip uyesi bulunamadi.' });
      }

      const target = targetRes.rows[0];
      if (
        (parsed.data.role === 'tenant_owner' || target.role === 'owner' || target.role === 'tenant_owner') &&
        actor.role !== 'owner' &&
        actor.role !== 'tenant_owner'
      ) {
        return reply.status(403).send({
          error: 'Yalnizca Hesap Sahibi (owner / tenant_owner) sahip rolu uzerinde degisiklik yapabilir.'
        });
      }

      const nextRole = parsed.data.role ?? target.role;
      const nextActive = parsed.data.isActive ?? Boolean(target.is_active);
      if (!isValidCustomerRole(nextRole)) {
        return reply.status(400).send({ error: 'Gecersiz musteri rolu.' });
      }

      const wasOwner = target.role === 'owner' || target.role === 'tenant_owner';
      const staysActiveOwner = nextActive && (nextRole === 'owner' || nextRole === 'tenant_owner');
      if (wasOwner && Boolean(target.is_active) && !staysActiveOwner) {
        const ownersRes = await db.querySystem<{ id: string }>(
          `SELECT id FROM users
           WHERE tenant_id = $1 AND is_active = true AND role IN ('owner', 'tenant_owner')`,
          [actor.tenantId]
        );
        if (ownersRes.rows.length <= 1) {
          return reply.status(409).send({
            error: 'Kurumsal firmadaki son aktif Hesap Sahibi pasife alinamazi veya yetkisi dusurulemez.'
          });
        }
      }

      const updated = await db.querySystem<{
        id: string;
        email: string;
        full_name: string;
        role: string;
        is_active: boolean | number;
        created_at: string | Date;
      }>(
        `UPDATE users
         SET role = $1, is_active = $2, token_version = token_version + 1
         WHERE id = $3 AND tenant_id = $4
         RETURNING id, email, full_name, role, is_active, created_at`,
        [nextRole as CustomerRole, nextActive, validUserId, actor.tenantId]
      );

      const u = updated.rows[0];
      return reply.send({
        member: {
          id: u.id,
          email: u.email,
          fullName: u.full_name,
          role: u.role,
          isActive: Boolean(u.is_active),
          createdAt: u.created_at instanceof Date ? u.created_at.toISOString() : String(u.created_at)
        }
      });
    }
  );

  // Dual-Mode Customer Data Privacy & Support Access Grants
  app.get(
    '/api/v1/support-grants',
    { preHandler: [requireAuth, requireCustomerPermission('team.read')] },
    async (request, reply) => {
      const tenantId = request.authUser!.tenantId;

      const data = await db.withTenant(tenantId, async (tx) => {
        const grantsRes = await tx.query<{
          id: string;
          compiled_draft_id: string | null;
          granted_by_user_id: string;
          reason: string;
          scope: string;
          status: string;
          expires_at: string | Date;
          revoked_at: string | Date | null;
          created_at: string | Date;
          granted_by_email: string | null;
        }>(
          `SELECT
            g.id,
            g.compiled_draft_id,
            g.granted_by_user_id,
            g.reason,
            g.scope,
            g.status,
            g.expires_at,
            g.revoked_at,
            g.created_at,
            u.email AS granted_by_email
          FROM support_access_grants g
          LEFT JOIN users u ON u.id = g.granted_by_user_id
          ORDER BY g.created_at DESC`
        );

        const logsRes = await tx.query<{
          id: string;
          grant_id: string;
          compiled_draft_id: string;
          staff_user_id: string;
          staff_email: string;
          staff_role: string;
          action: string;
          staff_ledger_hash: string;
          accessed_at: string | Date;
        }>(
          `SELECT
            id, grant_id, compiled_draft_id, staff_user_id, staff_email,
            staff_role, action, staff_ledger_hash, accessed_at
          FROM support_access_logs
          ORDER BY accessed_at DESC`
        );

        return { grants: grantsRes.rows, logs: logsRes.rows };
      });

      const grants = data.grants.map((g) => ({
        id: g.id,
        compiledDraftId: g.compiled_draft_id,
        grantedByUserId: g.granted_by_user_id,
        grantedByEmail: g.granted_by_email || '',
        reason: g.reason,
        scope: g.scope,
        status: computeEffectiveGrantStatus(g),
        expiresAt: g.expires_at instanceof Date ? g.expires_at.toISOString() : String(g.expires_at),
        revokedAt: g.revoked_at
          ? g.revoked_at instanceof Date
            ? g.revoked_at.toISOString()
            : String(g.revoked_at)
          : null,
        createdAt: g.created_at instanceof Date ? g.created_at.toISOString() : String(g.created_at)
      }));

      const hasActiveGrant = grants.some((g) => g.status === 'active');

      return reply.send({
        privacyMode: hasActiveGrant ? 'MODE_2_TIMED_SUPPORT_GRANT' : 'MODE_1_ZERO_CONTENT_ACCESS',
        hasActiveGrant,
        grants,
        accessLogs: data.logs.map((l) => ({
          id: l.id,
          grantId: l.grant_id,
          compiledDraftId: l.compiled_draft_id,
          staffUserId: l.staff_user_id,
          staffEmail: l.staff_email,
          staffRole: l.staff_role,
          action: l.action,
          staffLedgerHash: l.staff_ledger_hash.trim(),
          accessedAt: l.accessed_at instanceof Date ? l.accessed_at.toISOString() : String(l.accessed_at)
        }))
      });
    }
  );

  app.post(
    '/api/v1/support-grants',
    { preHandler: [requireAuth, requireCustomerPermission('support.grant')] },
    async (request, reply) => {
      const parsed = CreateSupportGrantSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.status(400).send({
          error: parsed.error.issues[0]?.message || 'Destek erişim izni verileri gecersiz.'
        });
      }

      const actor = request.authUser!;
      let validDraftId: string | null = null;
      if (parsed.data.compiledDraftId) {
        try {
          validDraftId = assertValidUuid(parsed.data.compiledDraftId, 'compiledDraftId');
        } catch (err) {
          return reply.status(400).send({ error: err instanceof Error ? err.message : 'Gecersiz draftId.' });
        }
      }

      const expiresAt = new Date(Date.now() + parsed.data.durationHours * 3600_000).toISOString();

      const created = await db.withTenant(actor.tenantId, async (tx) => {
        if (validDraftId) {
          const draftCheck = await tx.query<{ id: string }>(
            'SELECT id FROM compiled_drafts WHERE id = $1 LIMIT 1',
            [validDraftId]
          );
          if (draftCheck.rows.length === 0) {
            return null;
          }
        }

        const ins = await tx.query<{
          id: string;
          compiled_draft_id: string | null;
          granted_by_user_id: string;
          reason: string;
          scope: string;
          status: string;
          expires_at: string | Date;
          revoked_at: string | Date | null;
          created_at: string | Date;
        }>(
          `INSERT INTO support_access_grants (
            tenant_id, compiled_draft_id, granted_by_user_id, reason, scope, status, expires_at
          ) VALUES ($1, $2, $3, $4, 'read_only_draft', 'active', $5::timestamptz)
          RETURNING id, compiled_draft_id, granted_by_user_id, reason, scope, status, expires_at, revoked_at, created_at`,
          [actor.tenantId, validDraftId, actor.userId, parsed.data.reason.trim(), expiresAt]
        );
        return ins.rows[0];
      });

      if (!created) {
        return reply.status(404).send({ error: 'Izin verilmek istenen taslak bu firmada bulunamadi.' });
      }

      return reply.status(201).send({
        grant: {
          id: created.id,
          compiledDraftId: created.compiled_draft_id,
          grantedByUserId: created.granted_by_user_id,
          reason: created.reason,
          scope: created.scope,
          status: computeEffectiveGrantStatus(created),
          expiresAt:
            created.expires_at instanceof Date
              ? created.expires_at.toISOString()
              : String(created.expires_at),
          revokedAt: null,
          createdAt:
            created.created_at instanceof Date
              ? created.created_at.toISOString()
              : String(created.created_at)
        }
      });
    }
  );

  app.post(
    '/api/v1/support-grants/:grantId/revoke',
    { preHandler: [requireAuth, requireCustomerPermission('support.grant')] },
    async (request, reply) => {
      const { grantId } = request.params as { grantId: string };
      let validGrantId: string;
      try {
        validGrantId = assertValidUuid(grantId, 'grantId');
      } catch (err) {
        return reply.status(400).send({ error: err instanceof Error ? err.message : 'Gecersiz grantId.' });
      }

      const tenantId = request.authUser!.tenantId;
      const updated = await db.withTenant(tenantId, async (tx) => {
        const res = await tx.query<{
          id: string;
          status: string;
          revoked_at: string | Date | null;
        }>(
          `UPDATE support_access_grants
           SET status = 'revoked', revoked_at = NOW()
           WHERE id = $1
           RETURNING id, status, revoked_at`,
          [validGrantId]
        );
        return res.rows[0] ?? null;
      });

      if (!updated) {
        return reply.status(404).send({ error: 'Iptal edilecek destek izni bulunamadi.' });
      }

      return reply.send({
        id: updated.id,
        status: 'revoked',
        revokedAt:
          updated.revoked_at instanceof Date
            ? updated.revoked_at.toISOString()
            : String(updated.revoked_at)
      });
    }
  );
}
