import { createHash, randomBytes, randomUUID } from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import type { FastifyInstance, preHandlerHookHandler } from 'fastify';
import { z } from 'zod';
import { requireCustomerPermission } from '../auth/security.js';
import type { StaffDatabaseAdapter } from '../db/staffDatabaseAdapter.js';
import { assertValidUuid, parseJsonColumn, type DatabaseAdapter } from '../db/types.js';
import type { EmailService } from '../services/emailService.js';
import { checkEnterpriseApiAccess } from '../services/entitlements.js';
import { getActiveRulePackMetadata } from '../services/ojeuSyncService.js';

const LeadCaptureSchema = z.object({
  email: z.string().email('Gecerli e-posta girin.'),
  companyName: z.string().max(200).optional(),
  phone: z.string().max(40).optional(),
  productSummary: z.string().max(300).optional(),
  sourceType: z.string().max(32).optional().default('scanner'),
  scanScore: z.number().int().min(0).max(100).optional(),
  recommendedTier: z.string().max(32).optional(),
  detectedDirectives: z.array(z.string()).optional(),
  utmSource: z.string().max(100).optional(),
  utmMedium: z.string().max(100).optional(),
  utmCampaign: z.string().max(100).optional()
});

const CreateTicketSchema = z.object({
  subject: z.string().min(4, 'Konu en az 4 karakter olmalidir.').max(200),
  category: z.enum(['technical', 'billing', 'compliance', 'onboarding', 'other']).optional().default('technical'),
  priority: z.enum(['P1', 'P2', 'P3']).optional().default('P2'),
  body: z.string().min(10, 'Mesaj icerigi en az 10 karakter olmalidir.').max(4000),
  compiledDraftId: z.string().uuid().optional(),
  errorCode: z.string().max(64).optional()
});

const ReplyTicketSchema = z.object({
  body: z.string().min(2, 'Yanit bos birakilamaz.').max(4000)
});

const CreateApiKeySchema = z.object({
  keyName: z.string().min(2, 'Anahtar adi en az 2 karakter olmalidir.').max(120),
  scopes: z.array(z.string()).optional().default(['draft.compile', 'draft.read', 'draft.download', 'bom.parse'])
});

const TrackEventSchema = z.object({
  eventName: z.string().min(2).max(80),
  pagePath: z.string().max(200).optional(),
  properties: z.record(z.string(), z.unknown()).optional()
});

const SLA_HOURS_BY_PRIORITY: Record<'P1' | 'P2' | 'P3', number> = {
  P1: 2,
  P2: 8,
  P3: 24
};

export interface EnterpriseRoutesDeps {
  db: DatabaseAdapter;
  staffDb: StaffDatabaseAdapter;
  requireAuth: preHandlerHookHandler;
  emailService?: EmailService;
  publicVerifyBaseUrl?: string;
}

export async function registerEnterpriseRoutes(
  app: FastifyInstance,
  deps: EnterpriseRoutesDeps
): Promise<void> {
  const { db, staffDb, requireAuth, emailService, publicVerifyBaseUrl } = deps;
  const verifyBase = (publicVerifyBaseUrl || 'http://127.0.0.1:5173').replace(/\/+$/, '');

  // ==================== NOTIFICATIONS ====================
  app.get('/api/v1/notifications', { preHandler: requireAuth }, async (request, reply) => {
    const tenantId = request.authUser!.tenantId;
    const rows = await db.withTenant(tenantId, async (tx) => {
      const res = await tx.query<Record<string, unknown>>(
        `SELECT id, kind, title, body, resource_id, read_at, created_at
         FROM tenant_notifications
         ORDER BY created_at DESC
         LIMIT 50`
      );
      return res.rows;
    });
    const notifications = rows.map((r) => ({
      id: String(r.id),
      kind: String(r.kind),
      type: String(r.kind),
      title: String(r.title),
      body: String(r.body),
      resourceId: r.resource_id ? String(r.resource_id) : null,
      linkPath: r.resource_id ? `/app/drafts/${String(r.resource_id)}` : '/app/dashboard',
      readAt: r.read_at ? (r.read_at instanceof Date ? r.read_at.toISOString() : String(r.read_at)) : null,
      createdAt: r.created_at instanceof Date ? r.created_at.toISOString() : String(r.created_at)
    }));
    const unreadCount = notifications.filter((n) => !n.readAt).length;
    return reply.send({ notifications, unreadCount });
  });

  app.post('/api/v1/notifications/read-all', { preHandler: requireAuth }, async (request, reply) => {
    const nowIso = new Date().toISOString();
    await db.withTenant(request.authUser!.tenantId, (tx) =>
      tx.query(`UPDATE tenant_notifications SET read_at = COALESCE(read_at, $1) WHERE read_at IS NULL`, [nowIso])
    );
    return reply.send({ ok: true });
  });

  app.post('/api/v1/notifications/:id/read', { preHandler: requireAuth }, async (request, reply) => {
    const { id } = request.params as { id: string };
    let validId: string;
    try {
      validId = assertValidUuid(id, 'notificationId');
    } catch (err) {
      return reply.status(400).send({ error: err instanceof Error ? err.message : 'Gecersiz UUID.' });
    }
    await db.withTenant(request.authUser!.tenantId, (tx) =>
      tx.query(`UPDATE tenant_notifications SET read_at = COALESCE(read_at, $1) WHERE id = $2`, [
        new Date().toISOString(),
        validId
      ])
    );
    return reply.send({ ok: true });
  });

  // ==================== SUPPORT TICKETS (SLA) ====================
  app.get('/api/v1/tickets', { preHandler: requireAuth }, async (request, reply) => {
    const rows = await db.withTenant(request.authUser!.tenantId, async (tx) => {
      const res = await tx.query<Record<string, unknown>>(
        `SELECT t.id, t.user_id, u.email AS creator_email, t.compiled_draft_id,
                t.priority, t.status, t.subject, t.description, t.error_code, t.request_id,
                t.sla_first_response_due_at, t.first_responded_at, t.resolved_at, t.created_at
         FROM support_tickets t
         LEFT JOIN users u ON u.id = t.user_id
         ORDER BY t.created_at DESC
         LIMIT 100`
      );
      return res.rows;
    });
    return reply.send({
      tickets: rows.map((r) => ({
        id: String(r.id),
        createdByEmail: r.creator_email ? String(r.creator_email) : request.authUser!.email,
        compiledDraftId: r.compiled_draft_id ? String(r.compiled_draft_id) : null,
        subject: String(r.subject),
        description: String(r.description),
        priority: String(r.priority),
        status: String(r.status),
        errorCode: r.error_code ? String(r.error_code) : null,
        slaTargetAt: String(r.sla_first_response_due_at),
        firstRespondedAt: r.first_responded_at ? String(r.first_responded_at) : null,
        resolvedAt: r.resolved_at ? String(r.resolved_at) : null,
        createdAt: r.created_at instanceof Date ? r.created_at.toISOString() : String(r.created_at)
      }))
    });
  });

  app.post('/api/v1/tickets', { preHandler: requireAuth }, async (request, reply) => {
    const parsed = CreateTicketSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({ error: parsed.error.issues[0]?.message || 'Destek talebi verileri gecersiz.' });
    }

    const b = parsed.data;
    const authUser = request.authUser!;
    const ticketId = randomUUID();
    const slaHours = SLA_HOURS_BY_PRIORITY[b.priority];
    const now = new Date();
    const slaTarget = new Date(now.getTime() + slaHours * 3600_000).toISOString();

    const created = await db.withTenant(authUser.tenantId, async (tx) => {
      const tRes = await tx.query<Record<string, unknown>>(
        `INSERT INTO support_tickets (
          id, tenant_id, user_id, compiled_draft_id, priority, status, subject, description,
          error_code, request_id, sla_first_response_due_at, created_at
        ) VALUES ($1, $2, $3, $4, $5, 'open', $6, $7, $8, $9, $10, $11)
        RETURNING *`,
        [
          ticketId,
          authUser.tenantId,
          authUser.userId,
          b.compiledDraftId || null,
          b.priority,
          `[${b.category.toUpperCase()}] ${b.subject.trim()}`.slice(0, 200),
          b.body.trim(),
          b.errorCode || null,
          String(request.id || ''),
          slaTarget,
          now.toISOString()
        ]
      );
      await tx.query(
        `INSERT INTO support_ticket_messages (id, tenant_id, ticket_id, sender_type, sender_email, body, created_at)
         VALUES ($1, $2, $3, 'customer', $4, $5, $6)`,
        [randomUUID(), authUser.tenantId, ticketId, authUser.email, b.body.trim(), now.toISOString()]
      );
      return tRes.rows[0];
    });

    return reply.status(201).send({
      ticket: {
        id: String(created.id),
        subject: String(created.subject),
        priority: String(created.priority),
        status: String(created.status),
        slaTargetAt: String(created.sla_first_response_due_at),
        createdAt: String(created.created_at)
      }
    });
  });

  app.get('/api/v1/tickets/:id', { preHandler: requireAuth }, async (request, reply) => {
    const { id } = request.params as { id: string };
    let validId: string;
    try {
      validId = assertValidUuid(id, 'ticketId');
    } catch (err) {
      return reply.status(400).send({ error: err instanceof Error ? err.message : 'Gecersiz ticketId.' });
    }

    const detail = await db.withTenant(request.authUser!.tenantId, async (tx) => {
      const tRes = await tx.query<Record<string, unknown>>(
        `SELECT * FROM support_tickets WHERE id = $1 LIMIT 1`,
        [validId]
      );
      if (tRes.rows.length === 0) return null;
      const msgRes = await tx.query<Record<string, unknown>>(
        `SELECT id, sender_type, sender_email, body, created_at
         FROM support_ticket_messages
         WHERE ticket_id = $1
         ORDER BY created_at ASC`,
        [validId]
      );
      return { ticket: tRes.rows[0], messages: msgRes.rows };
    });

    if (!detail) {
      return reply.status(404).send({ error: 'Destek talebi bulunamadi.' });
    }
    return reply.send({
      ticket: {
        id: String(detail.ticket.id),
        subject: String(detail.ticket.subject),
        priority: String(detail.ticket.priority),
        status: String(detail.ticket.status),
        description: String(detail.ticket.description),
        slaTargetAt: String(detail.ticket.sla_first_response_due_at),
        firstRespondedAt: detail.ticket.first_responded_at ? String(detail.ticket.first_responded_at) : null,
        resolvedAt: detail.ticket.resolved_at ? String(detail.ticket.resolved_at) : null
      },
      messages: detail.messages.map((m) => ({
        id: String(m.id),
        authorType: String(m.sender_type),
        authorEmail: String(m.sender_email),
        body: String(m.body),
        createdAt: m.created_at instanceof Date ? m.created_at.toISOString() : String(m.created_at)
      }))
    });
  });

  app.post('/api/v1/tickets/:id/messages', { preHandler: requireAuth }, async (request, reply) => {
    const { id } = request.params as { id: string };
    let validId: string;
    try {
      validId = assertValidUuid(id, 'ticketId');
    } catch (err) {
      return reply.status(400).send({ error: err instanceof Error ? err.message : 'Gecersiz ticketId.' });
    }
    const parsed = ReplyTicketSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({ error: parsed.error.issues[0]?.message || 'Mesaj gecersiz.' });
    }

    const authUser = request.authUser!;
    const msg = await db.withTenant(authUser.tenantId, async (tx) => {
      const tRes = await tx.query<{ id: string; subject: string }>(
        `SELECT id, subject FROM support_tickets WHERE id = $1 LIMIT 1`,
        [validId]
      );
      if (tRes.rows.length === 0) return null;
      const nowIso = new Date().toISOString();
      const ins = await tx.query<Record<string, unknown>>(
        `INSERT INTO support_ticket_messages (id, tenant_id, ticket_id, sender_type, sender_email, body, created_at)
         VALUES ($1, $2, $3, 'customer', $4, $5, $6)
         RETURNING id, sender_type, sender_email, body, created_at`,
        [randomUUID(), authUser.tenantId, validId, authUser.email, parsed.data.body.trim(), nowIso]
      );
      await tx.query(`UPDATE support_tickets SET status = 'open' WHERE id = $1`, [validId]);
      return { row: ins.rows[0], subject: tRes.rows[0].subject };
    });

    if (!msg) {
      return reply.status(404).send({ error: 'Destek talebi bulunamadi.' });
    }

    if (emailService) {
      emailService
        .sendTicketReplyNotification({
          to: authUser.email,
          ticketId: validId,
          subject: msg.subject,
          authorType: 'customer',
          replyPreview: parsed.data.body.trim().slice(0, 180),
          portalUrl: `${verifyBase}/app/dashboard`
        })
        .catch(() => {});
    }

    return reply.status(201).send({
      message: {
        id: String(msg.row.id),
        authorType: String(msg.row.sender_type),
        authorEmail: String(msg.row.sender_email),
        body: String(msg.row.body),
        createdAt: String(msg.row.created_at)
      }
    });
  });

  // ==================== PLG LEAD CAPTURE & TELEMETRY ====================
  app.post(
    '/api/v1/leads/scanner-capture',
    { config: { rateLimit: { max: 20, timeWindow: '1 minute' } } },
    async (request, reply) => {
      const parsed = LeadCaptureSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.status(400).send({ error: parsed.error.issues[0]?.message || 'Lead verileri gecersiz.' });
      }
      const b = parsed.data;
      const leadId = randomUUID();
      await db.querySystem(
        `INSERT INTO plg_scan_leads (
          id, email, company_name, phone, source_type, health_score, recommended_tier,
          detected_directives_json, notes, utm_source, utm_medium, utm_campaign
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9, $10, $11, $12)`,
        [
          leadId,
          b.email.trim().toLowerCase(),
          b.companyName?.trim() || '',
          b.phone?.trim() || null,
          b.sourceType,
          b.scanScore ?? null,
          b.recommendedTier?.trim() || null,
          JSON.stringify(b.detectedDirectives ?? []),
          b.productSummary?.trim() || null,
          b.utmSource?.trim() || null,
          b.utmMedium?.trim() || null,
          b.utmCampaign?.trim() || null
        ]
      );
      return reply.status(201).send({ ok: true, leadId });
    }
  );

  app.post('/api/v1/events/track', { preHandler: requireAuth }, async (request, reply) => {
    const parsed = TrackEventSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({ error: 'Etkinlik verisi gecersiz.' });
    }
    const authUser = request.authUser!;
    await db.withTenant(authUser.tenantId, (tx) =>
      tx.query(
        `INSERT INTO product_events (id, tenant_id, user_id, event_name, properties_json)
         VALUES ($1, $2, $3, $4, $5::jsonb)`,
        [
          randomUUID(),
          authUser.tenantId,
          authUser.userId,
          parsed.data.eventName,
          JSON.stringify({ ...(parsed.data.properties ?? {}), pagePath: parsed.data.pagePath ?? null })
        ]
      )
    );
    return reply.status(201).send({ ok: true });
  });

  // ==================== ENTERPRISE API KEYS (X-API-Key) ====================
  app.get(
    '/api/v1/api-keys',
    { preHandler: [requireAuth, requireCustomerPermission('team.manage')] },
    async (request, reply) => {
      const tenantId = request.authUser!.tenantId;
      const rows = await db.withTenant(tenantId, async (tx) => {
        const res = await tx.query<Record<string, unknown>>(
          `SELECT id, name, key_prefix, scopes_json, last_used_at, revoked_at, created_at
           FROM tenant_api_keys
           ORDER BY created_at DESC`
        );
        return res.rows;
      });
      return reply.send({
        apiKeys: rows.map((r) => ({
          id: String(r.id),
          keyName: String(r.name),
          keyPrefix: String(r.key_prefix),
          scopes: parseJsonColumn<string[]>(r.scopes_json) ?? [],
          lastUsedAt: r.last_used_at ? String(r.last_used_at) : null,
          revokedAt: r.revoked_at ? String(r.revoked_at) : null,
          createdAt: String(r.created_at)
        }))
      });
    }
  );

  app.post(
    '/api/v1/api-keys',
    { preHandler: [requireAuth, requireCustomerPermission('team.manage')] },
    async (request, reply) => {
      const parsed = CreateApiKeySchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.status(400).send({ error: parsed.error.issues[0]?.message || 'API anahtari verisi gecersiz.' });
      }
      const authUser = request.authUser!;
      const tRes = await db.querySystem<{ subscription_tier: string }>(
        'SELECT subscription_tier FROM tenants WHERE id = $1 LIMIT 1',
        [authUser.tenantId]
      );
      const access = checkEnterpriseApiAccess(tRes.rows[0]?.subscription_tier);
      if (!access.allowed) {
        return reply.status(402).send({
          code: 'TIER_LIMIT_EXCEEDED',
          error: `Programatik ERP / API Anahtari erisimi yalnizca Factory Enterprise ($249) planinda kullanilabilir (mevcut: ${access.planTier}).`
        });
      }

      const rawKey = `iso_live_${randomBytes(24).toString('hex')}`;
      const keyHash = createHash('sha256').update(rawKey, 'utf8').digest('hex');
      const keyPrefix = rawKey.slice(0, 16);
      const keyId = randomUUID();

      await db.withTenant(authUser.tenantId, (tx) =>
        tx.query(
          `INSERT INTO tenant_api_keys (
            id, tenant_id, name, key_prefix, key_hash, scopes_json
          ) VALUES ($1, $2, $3, $4, $5, $6::jsonb)`,
          [
            keyId,
            authUser.tenantId,
            parsed.data.keyName.trim(),
            keyPrefix,
            keyHash,
            JSON.stringify(parsed.data.scopes)
          ]
        )
      );

      return reply.status(201).send({
        apiKey: {
          id: keyId,
          keyName: parsed.data.keyName.trim(),
          keyPrefix,
          scopes: parsed.data.scopes,
          rawKey
        },
        warning: 'Bu gizli API anahtari yalnizca bir kez gosterilir. Guvenli bir kasada saklayin.'
      });
    }
  );

  app.delete(
    '/api/v1/api-keys/:id',
    { preHandler: [requireAuth, requireCustomerPermission('team.manage')] },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      let validId: string;
      try {
        validId = assertValidUuid(id, 'apiKeyId');
      } catch (err) {
        return reply.status(400).send({ error: err instanceof Error ? err.message : 'Gecersiz UUID.' });
      }
      const revoked = await db.withTenant(request.authUser!.tenantId, async (tx) => {
        const res = await tx.query<{ id: string }>(
          `UPDATE tenant_api_keys SET revoked_at = COALESCE(revoked_at, $1) WHERE id = $2 RETURNING id`,
          [new Date().toISOString(), validId]
        );
        return res.rows.length > 0;
      });
      if (!revoked) {
        return reply.status(404).send({ error: 'API anahtari bulunamadi.' });
      }
      return reply.send({ revoked: true });
    }
  );

  // ==================== OPENAPI 3.1 + DETAILED HEALTH ====================
  app.get('/api/v1/openapi.json', async (_request, reply) => {
    return reply.send({
      openapi: '3.1.0',
      info: {
        title: 'ISOHACCP Compliance Engine Enterprise API',
        version: '5.1.0',
        description:
          'EU Machinery Regulation (2023/1230), CRA (2024/2847), RED-DA & ESPR Digital Product Passport deterministic compliance compilation API. Supports Bearer JWT cookies and X-API-Key authentication for Factory Enterprise ($249).'
      },
      servers: [{ url: '/api/v1' }],
      components: {
        securitySchemes: {
          ApiKeyAuth: { type: 'apiKey', in: 'header', name: 'X-API-Key' },
          BearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' }
        }
      },
      paths: {
        '/health': { get: { summary: 'Basic service & rulepack health check' } },
        '/health/detailed': { get: { summary: 'Deep DB, StaffDB, disk & telemetry status' } },
        '/scanner/analyze': { post: { summary: 'Public deterministic pre-compliance gap scan' } },
        '/leads/scanner-capture': { post: { summary: 'Capture PLG lead report inquiry' } },
        '/public/verify/{hash}': { get: { summary: 'Public SHA-256 Digital Product Passport verification' } },
        '/compiler/compile': {
          post: {
            summary: 'Deterministically compile 38+ vector & BOM into DOCX, PDF, SVG, CycloneDX SBOM',
            security: [{ ApiKeyAuth: [] }, { BearerAuth: [] }]
          }
        },
        '/drafts': { get: { summary: 'List paginated compiled compliance drafts' } },
        '/drafts/{id}/evidence-upload': { post: { summary: 'Upload verified PDF evidence for an active lock' } },
        '/drafts/{id}/sign-clickwrap': { post: { summary: 'Execute legally binding TBK/TTK clickwrap seal' } },
        '/drafts/{id}/download/{format}': {
          get: { summary: 'Download signed docx, pdf, svg, sbom, or complete zip bundle' }
        },
        '/tickets': {
          get: { summary: 'List support tickets with SLA deadlines' },
          post: { summary: 'Create P1/P2/P3 support ticket' }
        },
        '/api-keys': {
          get: { summary: 'List X-API-Key credentials' },
          post: { summary: 'Issue new X-API-Key (Factory tier)' }
        }
      }
    });
  });

  app.get('/api/v1/health/detailed', async (_request, reply) => {
    const startMs = Date.now();
    let dbOk: boolean;
    let staffDbOk: boolean;
    let diskWritable: boolean;

    try {
      await db.querySystem('SELECT 1 AS ok');
      dbOk = true;
    } catch {
      dbOk = false;
    }
    try {
      await staffDb.query('SELECT 1 AS ok');
      staffDbOk = true;
    } catch {
      staffDbOk = false;
    }
    try {
      const probeFile = `${os.tmpdir()}/isohaccp-health-${process.pid}.tmp`;
      await fs.writeFile(probeFile, 'ok', 'utf8');
      await fs.unlink(probeFile);
      diskWritable = true;
    } catch {
      diskWritable = false;
    }

    const activePack = await getActiveRulePackMetadata(staffDb);
    const allHealthy = dbOk && staffDbOk && diskWritable;

    return reply.status(allHealthy ? 200 : 503).send({
      status: allHealthy ? 'healthy' : 'degraded',
      timestampUtc: new Date().toISOString(),
      latencyMs: Date.now() - startMs,
      checks: {
        customerDb: { ok: dbOk, engine: db.engineName },
        staffDb: { ok: staffDbOk, engine: staffDb.engineName },
        filesystem: { ok: diskWritable },
        emailService: { mode: emailService?.mode ?? 'local-outbox' }
      },
      rulePack: activePack
    });
  });
}
