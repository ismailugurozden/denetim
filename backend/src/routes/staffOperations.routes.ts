import { randomUUID } from 'node:crypto';
import type { FastifyInstance, preHandlerHookHandler } from 'fastify';
import { z } from 'zod';
import type { DagCompilationResult } from '@isohaccp/compiler-core';
import { extractClientIp, requireStaffPermission } from '../auth/security.js';
import type { StaffDatabaseAdapter } from '../db/staffDatabaseAdapter.js';
import { assertValidUuid, parseJsonColumn, type DatabaseAdapter } from '../db/types.js';
import type { EmailService } from '../services/emailService.js';
import { computeMarketReadinessPercent } from '../services/evidenceUploadService.js';
import {
  approveOjeuQueueItem,
  getOjeuQueueItemImpact,
  listOjeuQueue,
  rejectOjeuQueueItem,
  scanOjeuDiffAndEnqueue
} from '../services/ojeuSyncService.js';

export interface StaffOperationsRoutesDeps {
  customerDb: DatabaseAdapter;
  staffDb: StaffDatabaseAdapter;
  requireStaffAuth: preHandlerHookHandler;
  emailService?: EmailService;
  publicVerifyBaseUrl?: string;
}

export async function registerStaffOperationsRoutes(
  app: FastifyInstance,
  deps: StaffOperationsRoutesDeps
): Promise<void> {
  const { customerDb, staffDb, requireStaffAuth, emailService, publicVerifyBaseUrl } = deps;

  // QBR (Quarterly Business Review) Executive Summary Export (Metadata only — zero BOM/CAD IP)
  app.get(
    '/api/v1/staff/customers/:tenantId/qbr',
    { preHandler: [requireStaffAuth, requireStaffPermission('staff.customers.read')] },
    async (request, reply) => {
      const { tenantId } = request.params as { tenantId: string };
      let validTenantId: string;
      try {
        validTenantId = assertValidUuid(tenantId, 'tenantId');
      } catch (err) {
        return reply.status(400).send({ error: err instanceof Error ? err.message : 'Gecersiz tenantId.' });
      }

      const tRes = await customerDb.querySystem<Record<string, unknown>>(
        `SELECT id, company_name, vkn, country_code, subscription_tier, subscription_status, draft_credits, created_at
         FROM tenants WHERE id = $1 LIMIT 1`,
        [validTenantId]
      );
      if (tRes.rows.length === 0) {
        return reply.status(404).send({ error: 'Musteri bulunamadi.' });
      }
      const tenant = tRes.rows[0];

      const metrics = await customerDb.withTenant(validTenantId, async (tx) => {
        const [draftsRes, ledgerRes, ticketsRes] = await Promise.all([
          tx.query<{
            clickwrap_signed: boolean | number;
            needs_review: boolean | number;
            dag_result_json: unknown;
          }>(`SELECT clickwrap_signed, needs_review, dag_result_json FROM compiled_drafts`),
          tx.query<{ entry_type: string; credit_delta: number; gross_amount: string | number }>(
            `SELECT entry_type, credit_delta, gross_amount FROM credit_ledger`
          ),
          tx.query<{ status: string }>(`SELECT status FROM support_tickets`)
        ]);

        let readinessSum = 0;
        let openLocksTotal = 0;
        let signedCount = 0;
        let needsReviewCount = 0;
        for (const d of draftsRes.rows) {
          if (d.clickwrap_signed) signedCount++;
          if (d.needs_review) needsReviewCount++;
          try {
            const dag = parseJsonColumn<DagCompilationResult>(d.dag_result_json);
            readinessSum += computeMarketReadinessPercent(dag);
            openLocksTotal += (dag.evidenceLocks ?? []).filter((l) => l.status !== 'unlocked').length;
          } catch {
            // ignore
          }
        }
        const totalDrafts = draftsRes.rows.length;
        const avgReadiness = totalDrafts > 0 ? Math.round(readinessSum / totalDrafts) : 0;
        const totalPaidUsd = ledgerRes.rows.reduce((s, r) => s + Number(r.gross_amount ?? 0), 0);

        return {
          totalDrafts,
          signedCount,
          needsReviewCount,
          avgMarketReadiness: avgReadiness,
          openLocksTotal,
          totalPaidUsd: Number(totalPaidUsd.toFixed(2)),
          ticketCount: ticketsRes.rows.length
        };
      });

      const reportHtml = `<!DOCTYPE html><html lang="tr"><head><meta charset="utf-8"/><title>QBR - ${String(tenant.company_name)}</title></head><body style="font-family:system-ui,sans-serif;max-width:760px;margin:2rem auto;padding:1.5rem"><h1>ISOHACCP Müşteri QBR Özet Raporu</h1><p><strong>Kurum:</strong> ${String(tenant.company_name)} · <strong>VKN/KDV:</strong> ${String(tenant.vkn)} (${String(tenant.country_code || 'TR')})</p><p><strong>Paket:</strong> ${String(tenant.subscription_tier)} (${String(tenant.subscription_status || 'active')})</p><hr/><ul><li>Toplam Teknik Dosya: <strong>${metrics.totalDrafts}</strong> (Mühürlü Clickwrap: ${metrics.signedCount})</li><li>Ortalama Piyasaya Arz Hazırlığı: <strong>%${metrics.avgMarketReadiness}</strong></li><li>Açık Kanıt Kilidi Sayısı: <strong>${metrics.openLocksTotal}</strong></li><li>OJEU Güncelleme Bekleyen Dosya: <strong>${metrics.needsReviewCount}</strong></li><li>Toplam Ödeme Hacmi: <strong>$${metrics.totalPaidUsd.toFixed(2)} USD</strong></li></ul></body></html>`;

      return reply.send({
        qbr: {
          tenantId: validTenantId,
          companyName: String(tenant.company_name),
          vkn: String(tenant.vkn),
          subscriptionTier: String(tenant.subscription_tier),
          generatedAtUtc: new Date().toISOString(),
          ...metrics,
          reportHtml
        }
      });
    }
  );

  // V5.0 Module 2: OJEU Harmonised Standards Diff & Staff Approval Queue
  app.get(
    '/api/v1/staff/ojeu/queue',
    { preHandler: [requireStaffAuth, requireStaffPermission('staff.rules.read')] },
    async (request, reply) => {
      const q = (request.query ?? {}) as { status?: string; page?: string; pageSize?: string };
      const status =
        q.status === 'pending' || q.status === 'approved' || q.status === 'rejected' ? q.status : 'all';
      const data = await listOjeuQueue(staffDb, {
        status,
        page: Number(q.page || 1) || 1,
        pageSize: Number(q.pageSize || 50) || 50
      });
      return reply.send(data);
    }
  );

  app.get(
    '/api/v1/staff/ojeu/queue/:id/impact',
    { preHandler: [requireStaffAuth, requireStaffPermission('staff.rules.read')] },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      const impact = await getOjeuQueueItemImpact(staffDb, customerDb, id);
      if (!impact.ok) {
        return reply.status(impact.status).send({ error: impact.error });
      }
      return reply.send(impact);
    }
  );

  const ScanOjeuFeedSchema = z
    .object({
      sourceFeed: z.string().max(120).optional(),
      entries: z
        .array(
          z.object({
            standardCode: z.string().min(3),
            previousCode: z.string().min(3),
            changeType: z.enum(['new_harmonised_edition', 'cessation_date_set', 'regulation_citation_added']),
            ojReference: z.string().min(3),
            effectiveDate: z.string().min(4),
            cessationDate: z.string().nullable().optional(),
            directiveContext: z.string().min(2),
            summaryTr: z.string().min(5),
            summaryEn: z.string().min(5)
          })
        )
        .optional()
    })
    .optional();

  app.post(
    '/api/v1/staff/ojeu/scan',
    { preHandler: [requireStaffAuth, requireStaffPermission('staff.rules.manage')] },
    async (request, reply) => {
      const parsed = ScanOjeuFeedSchema.safeParse(request.body ?? {});
      if (!parsed.success) {
        return reply.status(400).send({
          error: parsed.error.issues[0]?.message || 'OJEU tarama girdi verisi gecersiz.'
        });
      }
      const actor = request.staffUser!;
      const result = await scanOjeuDiffAndEnqueue(staffDb, {
        entries: parsed.data?.entries,
        sourceFeed: parsed.data?.sourceFeed,
        actor: { staffId: actor.staffId, email: actor.email, role: actor.role },
        actorIp: extractClientIp(request)
      });
      return reply.send(result);
    }
  );

  const OjeuReviewSchema = z.object({
    reviewNote: z
      .string()
      .min(3, 'Onay/ret aciklamasi en az 3 karakter olmalidir.')
      .max(400)
      .default('Mevzuat komitesi incelemesiyle onaylandi.')
  });

  app.post(
    '/api/v1/staff/ojeu/queue/:id/approve',
    { preHandler: [requireStaffAuth, requireStaffPermission('staff.rules.manage')] },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      const parsed = OjeuReviewSchema.safeParse(request.body ?? {});
      if (!parsed.success) {
        return reply.status(400).send({
          error: parsed.error.issues[0]?.message || 'Gecersiz onay notu.'
        });
      }
      const actor = request.staffUser!;
      const outcome = await approveOjeuQueueItem(
        staffDb,
        customerDb,
        id,
        { staffId: actor.staffId, email: actor.email, role: actor.role },
        parsed.data.reviewNote,
        extractClientIp(request),
        { emailService, publicVerifyBaseUrl }
      );
      if (!outcome.ok) {
        return reply.status(outcome.status).send({ error: outcome.error });
      }
      return reply.send(outcome);
    }
  );

  app.post(
    '/api/v1/staff/ojeu/queue/:id/reject',
    { preHandler: [requireStaffAuth, requireStaffPermission('staff.rules.manage')] },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      const parsed = OjeuReviewSchema.safeParse(request.body ?? {});
      if (!parsed.success) {
        return reply.status(400).send({
          error: parsed.error.issues[0]?.message || 'Gecersiz ret notu.'
        });
      }
      const actor = request.staffUser!;
      const outcome = await rejectOjeuQueueItem(
        staffDb,
        id,
        { staffId: actor.staffId, email: actor.email, role: actor.role },
        parsed.data.reviewNote,
        extractClientIp(request)
      );
      if (!outcome.ok) {
        return reply.status(outcome.status).send({ error: outcome.error });
      }
      return reply.send(outcome);
    }
  );

  // Internal Staff Audit Ledger & Integrity Check
  app.get(
    '/api/v1/staff/audit-ledger',
    { preHandler: [requireStaffAuth, requireStaffPermission('staff.audit.read')] },
    async (_request, reply) => {
      const res = await staffDb.query<Record<string, unknown>>(
        'SELECT * FROM staff_audit_ledger ORDER BY sequence_id DESC LIMIT 200'
      );
      return reply.send({
        entries: res.rows.map((r) => ({
          sequenceId: Number(r.sequence_id),
          actorStaffId: String(r.actor_staff_id),
          actorEmail: String(r.actor_email),
          actorRole: String(r.actor_role),
          action: String(r.action),
          targetTenantId: r.target_tenant_id ? String(r.target_tenant_id) : null,
          targetResourceId: r.target_resource_id ? String(r.target_resource_id) : null,
          detailJson: parseJsonColumn<Record<string, unknown>>(r.detail_json || '{}'),
          actorIp: String(r.actor_ip),
          prevLedgerHash: String(r.prev_ledger_hash).trim(),
          ledgerRecordHash: String(r.ledger_record_hash).trim(),
          recordedAt:
            r.recorded_at instanceof Date ? r.recorded_at.toISOString() : String(r.recorded_at)
        }))
      });
    }
  );

  // Support Tickets SLA Queue & BI Revenue Analytics
  app.get(
    '/api/v1/staff/tickets',
    { preHandler: [requireStaffAuth, requireStaffPermission('staff.tickets.manage')] },
    async (request, reply) => {
      const q = (request.query ?? {}) as { status?: string };
      const rows = await customerDb.querySystem<Record<string, unknown>>(
        `SELECT s.id, s.tenant_id, s.priority, s.status, s.subject, s.description,
                s.sla_first_response_due_at, s.first_responded_at, s.resolved_at, s.created_at,
                t.company_name, t.vkn, u.email AS creator_email
         FROM support_tickets s
         JOIN tenants t ON t.id = s.tenant_id
         LEFT JOIN users u ON u.id = s.user_id
         ${q.status && q.status !== 'all' ? 'WHERE s.status = $1' : ''}
         ORDER BY s.created_at DESC
         LIMIT 200`,
        q.status && q.status !== 'all' ? [q.status] : []
      );
      return reply.send({
        tickets: rows.rows.map((r) => ({
          id: String(r.id),
          tenantId: String(r.tenant_id),
          companyName: String(r.company_name),
          vkn: String(r.vkn),
          createdByEmail: r.creator_email ? String(r.creator_email) : '',
          priority: String(r.priority),
          status: String(r.status),
          subject: String(r.subject),
          description: String(r.description),
          slaTargetAt: String(r.sla_first_response_due_at),
          firstRespondedAt: r.first_responded_at ? String(r.first_responded_at) : null,
          resolvedAt: r.resolved_at ? String(r.resolved_at) : null,
          createdAt: r.created_at instanceof Date ? r.created_at.toISOString() : String(r.created_at)
        }))
      });
    }
  );

  app.post(
    '/api/v1/staff/tickets/:id/reply',
    { preHandler: [requireStaffAuth, requireStaffPermission('staff.tickets.manage')] },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      let validId: string;
      try {
        validId = assertValidUuid(id, 'ticketId');
      } catch (err) {
        return reply.status(400).send({ error: err instanceof Error ? err.message : 'Gecersiz ticketId.' });
      }
      const parsed = z.object({ body: z.string().min(2).max(4000) }).safeParse(request.body);
      if (!parsed.success) {
        return reply.status(400).send({ error: 'Yanit mesaji gecersiz.' });
      }

      const tRes = await customerDb.querySystem<{
        id: string;
        tenant_id: string;
        subject: string;
        first_responded_at: string | null;
      }>('SELECT id, tenant_id, subject, first_responded_at FROM support_tickets WHERE id = $1 LIMIT 1', [validId]);
      if (tRes.rows.length === 0) {
        return reply.status(404).send({ error: 'Destek talebi bulunamadi.' });
      }
      const ticket = tRes.rows[0];
      const tenantId = String(ticket.tenant_id);
      const actor = request.staffUser!;
      const nowIso = new Date().toISOString();

      await customerDb.withTenant(tenantId, async (tx) => {
        await tx.query(
          `INSERT INTO support_ticket_messages (id, tenant_id, ticket_id, sender_type, sender_email, body, created_at)
           VALUES ($1, $2, $3, 'staff', $4, $5, $6)`,
          [randomUUID(), tenantId, validId, actor.email, parsed.data.body.trim(), nowIso]
        );
        await tx.query(
          `UPDATE support_tickets
           SET status = 'in_progress', first_responded_at = COALESCE(first_responded_at, $2)
           WHERE id = $1`,
          [validId, nowIso]
        );
        await tx.query(
          `INSERT INTO tenant_notifications (id, tenant_id, kind, title, body, resource_id)
           VALUES ($1, $2, 'ticket_reply', $3, $4, $5)`,
          [
            randomUUID(),
            tenantId,
            `Destek Yanıtı: ${ticket.subject}`,
            `${actor.email}: ${parsed.data.body.trim().slice(0, 140)}`,
            validId
          ]
        );
      });

      await staffDb.appendStaffAudit({
        actorStaffId: actor.staffId,
        actorEmail: actor.email,
        actorRole: actor.role,
        action: 'STAFF_TICKET_REPLIED',
        targetTenantId: tenantId,
        targetResourceId: validId,
        actorIp: extractClientIp(request)
      });

      if (emailService) {
        const uRes = await customerDb.querySystem<{ email: string }>(
          'SELECT email FROM users WHERE tenant_id = $1 AND is_active = true ORDER BY created_at ASC LIMIT 1',
          [tenantId]
        );
        if (uRes.rows[0]?.email) {
          emailService
            .sendTicketReplyNotification({
              to: uRes.rows[0].email,
              ticketId: validId,
              subject: ticket.subject,
              authorType: 'staff',
              replyPreview: parsed.data.body.trim().slice(0, 180),
              portalUrl: `${(publicVerifyBaseUrl || 'http://127.0.0.1:5173').replace(/\/+$/, '')}/app/dashboard`
            })
            .catch(() => {});
        }
      }

      return reply.status(201).send({ ok: true, repliedAt: nowIso });
    }
  );

  app.patch(
    '/api/v1/staff/tickets/:id/status',
    { preHandler: [requireStaffAuth, requireStaffPermission('staff.tickets.manage')] },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      let validId: string;
      try {
        validId = assertValidUuid(id, 'ticketId');
      } catch (err) {
        return reply.status(400).send({ error: err instanceof Error ? err.message : 'Gecersiz ticketId.' });
      }
      const parsed = z.object({ status: z.enum(['open', 'in_progress', 'resolved', 'closed']) }).safeParse(request.body);
      if (!parsed.success) {
        return reply.status(400).send({ error: 'Gecersiz bilet durumu.' });
      }

      const nowIso = new Date().toISOString();
      const resolvedVal = parsed.data.status === 'resolved' || parsed.data.status === 'closed' ? nowIso : null;
      const upd = await customerDb.querySystem<{ id: string; tenant_id: string }>(
        `UPDATE support_tickets SET status = $2, resolved_at = COALESCE($3, resolved_at) WHERE id = $1 RETURNING id, tenant_id`,
        [validId, parsed.data.status, resolvedVal]
      );
      if (upd.rows.length === 0) {
        return reply.status(404).send({ error: 'Destek talebi bulunamadi.' });
      }
      const actor = request.staffUser!;
      await staffDb.appendStaffAudit({
        actorStaffId: actor.staffId,
        actorEmail: actor.email,
        actorRole: actor.role,
        action: 'STAFF_TICKET_STATUS_UPDATED',
        targetTenantId: String(upd.rows[0].tenant_id),
        targetResourceId: validId,
        detailJson: { status: parsed.data.status },
        actorIp: extractClientIp(request)
      });
      return reply.send({ ok: true, status: parsed.data.status });
    }
  );

  app.get(
    '/api/v1/staff/analytics/bi-summary',
    { preHandler: [requireStaffAuth, requireStaffPermission('staff.analytics.read')] },
    async (_request, reply) => {
      const [tenantsRes, ledgerRes, leadsRes, ticketsRes] = await Promise.all([
        customerDb.querySystem<{
          subscription_tier: string;
          billing_interval: string | null;
          is_active: boolean | number;
          utm_source: string | null;
        }>('SELECT subscription_tier, billing_interval, is_active, utm_source FROM tenants'),
        customerDb.querySystem<{
          entry_type: string;
          amount_usd: string | number;
          gross_amount: string | number;
          created_at: string | Date;
        }>('SELECT entry_type, amount_usd, gross_amount, created_at FROM credit_ledger'),
        customerDb.querySystem<{
          source_type: string;
          utm_source: string | null;
        }>('SELECT source_type, utm_source FROM plg_scan_leads'),
        customerDb.querySystem<{
          priority: string;
          status: string;
          sla_first_response_due_at: string | Date;
          first_responded_at: string | Date | null;
        }>('SELECT priority, status, sla_first_response_due_at, first_responded_at FROM support_tickets')
      ]);

      let mrrUsd = 0;
      const tierCounts: Record<string, number> = {};
      const utmCounts = new Map<string, number>();

      for (const t of tenantsRes.rows) {
        tierCounts[t.subscription_tier] = (tierCounts[t.subscription_tier] ?? 0) + 1;
        if (t.is_active) {
          if (t.subscription_tier === 'consultant_pro_79') {
            mrrUsd += t.billing_interval === 'annual' ? 758 / 12 : 79;
          } else if (t.subscription_tier === 'factory_249') {
            mrrUsd += t.billing_interval === 'annual' ? 2390 / 12 : 249;
          }
        }
        const src = (t.utm_source || 'direct').trim();
        utmCounts.set(src, (utmCounts.get(src) ?? 0) + 1);
      }
      for (const l of leadsRes.rows) {
        const src = (l.utm_source || l.source_type || 'scanner').trim();
        utmCounts.set(src, (utmCounts.get(src) ?? 0) + 1);
      }

      const monthlyRevenue: Record<string, number> = {};
      let totalGrossRevenueUsd = 0;
      for (const l of ledgerRes.rows) {
        const gross = Number(l.gross_amount || l.amount_usd || 0);
        if (gross > 0) {
          totalGrossRevenueUsd += gross;
          const dt = l.created_at instanceof Date ? l.created_at.toISOString() : String(l.created_at);
          const ym = dt.slice(0, 7);
          monthlyRevenue[ym] = Number(((monthlyRevenue[ym] ?? 0) + gross).toFixed(2));
        }
      }

      let slaMet = 0;
      let slaTotal = 0;
      for (const tk of ticketsRes.rows) {
        slaTotal++;
        const dueMs = Date.parse(String(tk.sla_first_response_due_at));
        const respMs = tk.first_responded_at ? Date.parse(String(tk.first_responded_at)) : Date.now();
        if (tk.first_responded_at && respMs <= dueMs) {
          slaMet++;
        } else if (!tk.first_responded_at && Date.now() <= dueMs) {
          slaMet++;
        }
      }
      const slaCompliancePercent = slaTotal === 0 ? 100 : Math.round((slaMet / slaTotal) * 100);

      return reply.send({
        mrrUsd: Number(mrrUsd.toFixed(2)),
        arrUsd: Number((mrrUsd * 12).toFixed(2)),
        totalGrossRevenueUsd: Number(totalGrossRevenueUsd.toFixed(2)),
        tierCounts,
        monthlyRevenue,
        plgLeadsCount: leadsRes.rows.length,
        topSources: Array.from(utmCounts.entries())
          .sort((a, b) => b[1] - a[1])
          .slice(0, 8)
          .map(([source, count]) => ({ source, count })),
        ticketsTotal: slaTotal,
        ticketsOpen: ticketsRes.rows.filter((t) => t.status === 'open' || t.status === 'in_progress').length,
        slaCompliancePercent
      });
    }
  );
}
