import { createHash, randomUUID } from 'node:crypto';
import {
  computeOjeuRulePackDiff,
  DEFAULT_OJEU_WATCH_SNAPSHOT,
  RULE_PACK_V2026_11,
  SUPERSEDED_STANDARDS_REGISTRY,
  type OjeuStandardEntry
} from '@isohaccp/rule-packs';
import type { DagCompilationResult, RuleNode } from '@isohaccp/compiler-core';
import type { StaffDatabaseAdapter } from '../db/staffDatabaseAdapter.js';
import { assertValidUuid, parseJsonColumn, type DatabaseAdapter } from '../db/types.js';
import type { EmailService } from './emailService.js';

export interface ActiveRulePackMetadata {
  packId: string;
  version: string;
  baseVersion: string;
  sha256: string;
  ruleCount: number;
  revisionCount: number;
  lastUpdatedAt: string | null;
}

export interface OjeuQueueItemDto {
  id: string;
  diffKey: string;
  standardCode: string;
  previousCode: string;
  changeType: string;
  ojReference: string;
  effectiveDate: string;
  cessationDate: string | null;
  affectedRuleIds: string[];
  summaryTr: string;
  summaryEn: string;
  sourceFeed: string;
  status: 'pending' | 'approved' | 'rejected';
  proposedVersion: string | null;
  reviewedByEmail: string | null;
  reviewNote: string | null;
  affectedDraftCount: number;
  createdAt: string;
  reviewedAt: string | null;
}

export interface RulePackRevisionDto {
  id: number;
  version: string;
  baseVersion: string;
  rulePackSha256: string;
  queueItemId: string | null;
  approvedByEmail: string | null;
  summaryTr: string;
  affectedDraftCount: number;
  createdAt: string;
}

function mapQueueRow(row: Record<string, unknown>): OjeuQueueItemDto {
  return {
    id: String(row.id),
    diffKey: String(row.diff_key).trim(),
    standardCode: String(row.standard_code),
    previousCode: String(row.previous_code),
    changeType: String(row.change_type),
    ojReference: String(row.oj_reference),
    effectiveDate: String(row.effective_date),
    cessationDate: row.cessation_date ? String(row.cessation_date) : null,
    affectedRuleIds: parseJsonColumn<string[]>(row.affected_rule_ids_json || '[]'),
    summaryTr: String(row.summary_tr),
    summaryEn: String(row.summary_en),
    sourceFeed: String(row.source_feed),
    status: String(row.status) as 'pending' | 'approved' | 'rejected',
    proposedVersion: row.proposed_version ? String(row.proposed_version) : null,
    reviewedByEmail: row.reviewed_by_email ? String(row.reviewed_by_email) : null,
    reviewNote: row.review_note ? String(row.review_note) : null,
    affectedDraftCount: Number(row.affected_draft_count ?? 0),
    createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at),
    reviewedAt: row.reviewed_at
      ? row.reviewed_at instanceof Date
        ? row.reviewed_at.toISOString()
        : String(row.reviewed_at)
      : null
  };
}

function mapRevisionRow(row: Record<string, unknown>): RulePackRevisionDto {
  return {
    id: Number(row.id),
    version: String(row.version),
    baseVersion: String(row.base_version),
    rulePackSha256: String(row.rule_pack_sha256).trim(),
    queueItemId: row.queue_item_id ? String(row.queue_item_id) : null,
    approvedByEmail: row.approved_by_email ? String(row.approved_by_email) : null,
    summaryTr: String(row.summary_tr),
    affectedDraftCount: Number(row.affected_draft_count ?? 0),
    createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at)
  };
}

export async function getActiveRulePackMetadata(staffDb: StaffDatabaseAdapter): Promise<ActiveRulePackMetadata> {
  const [latestRes, countRes] = await Promise.all([
    staffDb.query<{
      version: string;
      base_version: string;
      rule_pack_sha256: string;
      created_at: string | Date;
    }>(
      `SELECT version, base_version, rule_pack_sha256, created_at
       FROM rulepack_revisions
       ORDER BY id DESC
       LIMIT 1`
    ),
    staffDb.query<{ cnt: string | number }>('SELECT COUNT(*) AS cnt FROM rulepack_revisions')
  ]);

  if (latestRes.rows.length === 0) {
    return {
      packId: RULE_PACK_V2026_11.packId,
      version: RULE_PACK_V2026_11.version,
      baseVersion: RULE_PACK_V2026_11.version,
      sha256: RULE_PACK_V2026_11.sha256,
      ruleCount: RULE_PACK_V2026_11.ruleCount,
      revisionCount: 0,
      lastUpdatedAt: RULE_PACK_V2026_11.publishedAt
    };
  }

  const top = latestRes.rows[0];
  return {
    packId: RULE_PACK_V2026_11.packId,
    version: String(top.version),
    baseVersion: String(top.base_version),
    sha256: String(top.rule_pack_sha256).trim(),
    ruleCount: RULE_PACK_V2026_11.ruleCount,
    revisionCount: Number(countRes.rows[0]?.cnt ?? 0),
    lastUpdatedAt:
      top.created_at instanceof Date ? top.created_at.toISOString() : String(top.created_at)
  };
}

/**
 * Returns cloned AST rules with approved OJEU queue overrides applied dynamically,
 * without mutating the immutable base `RULE_PACK_V2026_11` snapshot.
 */
export async function getActiveRulePackRules(staffDb?: StaffDatabaseAdapter): Promise<RuleNode[]> {
  if (!staffDb) {
    return RULE_PACK_V2026_11.rules;
  }

  const approvedRes = await staffDb.query<Record<string, unknown>>(
    `SELECT standard_code, previous_code, oj_reference, affected_rule_ids_json
     FROM ojeu_update_queue
     WHERE status = 'approved'
     ORDER BY reviewed_at ASC, created_at ASC`
  );

  if (approvedRes.rows.length === 0) {
    return RULE_PACK_V2026_11.rules;
  }

  const rules = RULE_PACK_V2026_11.rules.map((r) => ({ ...r }));
  const ruleMap = new Map<string, RuleNode>(rules.map((r) => [r.id, r]));

  for (const row of approvedRes.rows) {
    const standardCode = String(row.standard_code);
    const previousCode = String(row.previous_code);
    const ojRef = String(row.oj_reference);
    const affectedIds = parseJsonColumn<string[]>(row.affected_rule_ids_json || '[]');
    const prevBase = previousCode.split(':')[0].trim().toUpperCase();

    for (const rule of rules) {
      const idMatches = affectedIds.includes(rule.id);
      const codeMatches =
        prevBase.length >= 5 && String(rule.normativeCode || '').toUpperCase().includes(prevBase);
      if (idMatches || codeMatches) {
        const target = ruleMap.get(rule.id);
        if (target) {
          target.normativeCode = standardCode;
          target.titleTr = `${target.titleTr} [OJEU: ${standardCode} (${ojRef})]`;
          target.titleEn = `${target.titleEn} [OJEU: ${standardCode} (${ojRef})]`;
        }
      }
    }
  }

  return rules;
}

export async function scanOjeuDiffAndEnqueue(
  staffDb: StaffDatabaseAdapter,
  opts: {
    entries?: OjeuStandardEntry[];
    sourceFeed?: string;
    actor?: { staffId: string; email: string; role: string };
    actorIp?: string;
  } = {}
): Promise<{
  scannedAtUtc: string;
  checkedStandardsCount: number;
  enqueuedCount: number;
  activeRulePack: ActiveRulePackMetadata;
  items: OjeuQueueItemDto[];
}> {
  const activeRulePack = await getActiveRulePackMetadata(staffDb);
  const feedEntries =
    opts.entries && opts.entries.length > 0 ? opts.entries : DEFAULT_OJEU_WATCH_SNAPSHOT;
  const sourceFeed = (opts.sourceFeed || 'ojeu-harmonised-snapshot').slice(0, 120);

  const report = computeOjeuRulePackDiff(
    RULE_PACK_V2026_11.rules,
    SUPERSEDED_STANDARDS_REGISTRY,
    feedEntries,
    activeRulePack.version
  );

  let enqueuedCount = 0;
  for (let i = 0; i < report.candidates.length; i++) {
    const c = report.candidates[i];
    const proposedVersion = `${RULE_PACK_V2026_11.version}+ojeu.${activeRulePack.revisionCount + 1 + i}`;
    const existing = await staffDb.query<{ id: string }>(
      'SELECT id FROM ojeu_update_queue WHERE diff_key = $1 LIMIT 1',
      [c.diffKey]
    );
    if (existing.rows.length > 0) continue;

    await staffDb.query(
      `INSERT INTO ojeu_update_queue (
        id, diff_key, standard_code, previous_code, change_type, oj_reference,
        effective_date, cessation_date, affected_rule_ids_json, summary_tr, summary_en,
        source_feed, status, proposed_version
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb, $10, $11, $12, 'pending', $13)`,
      [
        randomUUID(),
        c.diffKey,
        c.standardCode,
        c.previousCode,
        c.changeType,
        c.ojReference,
        c.effectiveDate,
        c.cessationDate,
        JSON.stringify(c.affectedRuleIds),
        c.summaryTr,
        c.summaryEn,
        sourceFeed,
        proposedVersion
      ]
    );
    enqueuedCount++;
  }

  if (opts.actor) {
    await staffDb.appendStaffAudit({
      actorStaffId: opts.actor.staffId,
      actorEmail: opts.actor.email,
      actorRole: opts.actor.role,
      action: 'OJEU_SCAN_EXECUTED',
      detailJson: {
        sourceFeed,
        checkedStandardsCount: report.checkedStandardsCount,
        candidateCount: report.candidates.length,
        enqueuedCount
      },
      actorIp: opts.actorIp || '127.0.0.1'
    });
  }

  const allRows = await staffDb.query<Record<string, unknown>>(
    'SELECT * FROM ojeu_update_queue ORDER BY created_at DESC LIMIT 100'
  );

  return {
    scannedAtUtc: report.scannedAtUtc,
    checkedStandardsCount: report.checkedStandardsCount,
    enqueuedCount,
    activeRulePack,
    items: allRows.rows.map(mapQueueRow)
  };
}

export async function listOjeuQueue(
  staffDb: StaffDatabaseAdapter,
  opts: { status?: 'pending' | 'approved' | 'rejected' | 'all'; page?: number; pageSize?: number } = {}
): Promise<{
  activeRulePack: ActiveRulePackMetadata;
  pendingCount: number;
  totalCount: number;
  page: number;
  pageSize: number;
  items: OjeuQueueItemDto[];
  revisions: RulePackRevisionDto[];
}> {
  const page = Math.max(1, opts.page ?? 1);
  const pageSize = Math.min(200, Math.max(1, opts.pageSize ?? 50));
  const offset = (page - 1) * pageSize;
  const statusFilter = opts.status && opts.status !== 'all' ? opts.status : null;

  const [activeRulePack, pendingRes, totalRes, itemsRes, revRes] = await Promise.all([
    getActiveRulePackMetadata(staffDb),
    staffDb.query<{ cnt: string | number }>(
      `SELECT COUNT(*) AS cnt FROM ojeu_update_queue WHERE status = 'pending'`
    ),
    statusFilter
      ? staffDb.query<{ cnt: string | number }>(
          `SELECT COUNT(*) AS cnt FROM ojeu_update_queue WHERE status = $1`,
          [statusFilter]
        )
      : staffDb.query<{ cnt: string | number }>(`SELECT COUNT(*) AS cnt FROM ojeu_update_queue`),
    statusFilter
      ? staffDb.query<Record<string, unknown>>(
          `SELECT * FROM ojeu_update_queue WHERE status = $1 ORDER BY created_at DESC LIMIT $2 OFFSET $3`,
          [statusFilter, pageSize, offset]
        )
      : staffDb.query<Record<string, unknown>>(
          `SELECT * FROM ojeu_update_queue ORDER BY created_at DESC LIMIT $1 OFFSET $2`,
          [pageSize, offset]
        ),
    staffDb.query<Record<string, unknown>>('SELECT * FROM rulepack_revisions ORDER BY id DESC LIMIT 50')
  ]);

  return {
    activeRulePack,
    pendingCount: Number(pendingRes.rows[0]?.cnt ?? 0),
    totalCount: Number(totalRes.rows[0]?.cnt ?? 0),
    page,
    pageSize,
    items: itemsRes.rows.map(mapQueueRow),
    revisions: revRes.rows.map(mapRevisionRow)
  };
}

function doesDraftMatchOjeuDiff(
  dagJson: unknown,
  affectedRuleIds: string[],
  previousCode: string,
  standardCode: string
): boolean {
  const dag = parseJsonColumn<DagCompilationResult>(dagJson);
  const triggeredIds = new Set((dag.triggeredRules ?? []).map((r) => r.id));
  if (affectedRuleIds.some((id) => triggeredIds.has(id))) {
    return true;
  }
  const stdBlob = `${(dag.technicalFileStandards ?? []).join(' ')} ${(dag.triggeredRules ?? [])
    .map((r) => `${r.normativeCode} ${r.clauseCode ?? ''} ${r.titleTr ?? ''} ${r.titleEn ?? ''}`)
    .join(' ')}`.toUpperCase();
  const prevPrefix = previousCode.split(':')[0].trim().toUpperCase();
  if (prevPrefix.length >= 5 && stdBlob.includes(prevPrefix)) {
    return true;
  }
  const stdPrefix = standardCode.split(':')[0].trim().toUpperCase();
  if (stdPrefix.length >= 5 && stdBlob.includes(stdPrefix)) {
    return true;
  }
  return false;
}

export async function getOjeuQueueItemImpact(
  staffDb: StaffDatabaseAdapter,
  customerDb: DatabaseAdapter,
  queueItemId: string
): Promise<
  | { ok: false; status: 400 | 404; error: string }
  | {
      ok: true;
      item: OjeuQueueItemDto;
      affectedDraftCount: number;
      affectedTenantCount: number;
      sampleDrafts: Array<{ draftId: string; companyName: string; productName: string; modelCode: string }>;
    }
> {
  let validId: string;
  try {
    validId = assertValidUuid(queueItemId, 'queueItemId');
  } catch (err) {
    return { ok: false, status: 400, error: err instanceof Error ? err.message : 'Gecersiz queueItemId.' };
  }

  const itemRes = await staffDb.query<Record<string, unknown>>(
    'SELECT * FROM ojeu_update_queue WHERE id = $1 LIMIT 1',
    [validId]
  );
  if (itemRes.rows.length === 0) {
    return { ok: false, status: 404, error: 'OJEU guncelleme kuyrugu kaydi bulunamadi.' };
  }
  const item = mapQueueRow(itemRes.rows[0]);

  let offset = 0;
  const pageSize = 500;
  let affectedDraftCount = 0;
  const affectedTenants = new Set<string>();
  const sampleDrafts: Array<{ draftId: string; companyName: string; productName: string; modelCode: string }> = [];

  while (true) {
    const batch = await customerDb.querySystem<{
      id: string;
      tenant_id: string;
      dag_result_json: unknown;
      company_name: string;
      product_name: string;
      model_code: string;
    }>(
      `SELECT d.id, d.tenant_id, d.dag_result_json, t.company_name, p.product_name, p.model_code
       FROM compiled_drafts d
       JOIN tenants t ON t.id = d.tenant_id
       JOIN products p ON p.id = d.product_id
       ORDER BY d.created_at DESC
       LIMIT $1 OFFSET $2`,
      [pageSize, offset]
    );
    if (batch.rows.length === 0) break;
    for (const d of batch.rows) {
      const matched =
        item.affectedRuleIds.length === 0 ||
        doesDraftMatchOjeuDiff(d.dag_result_json, item.affectedRuleIds, item.previousCode, item.standardCode);
      if (matched) {
        affectedDraftCount++;
        affectedTenants.add(String(d.tenant_id));
        if (sampleDrafts.length < 15) {
          sampleDrafts.push({
            draftId: String(d.id),
            companyName: String(d.company_name),
            productName: String(d.product_name),
            modelCode: String(d.model_code)
          });
        }
      }
    }
    if (batch.rows.length < pageSize) break;
    offset += pageSize;
  }

  return {
    ok: true,
    item,
    affectedDraftCount,
    affectedTenantCount: affectedTenants.size,
    sampleDrafts
  };
}

export async function approveOjeuQueueItem(
  staffDb: StaffDatabaseAdapter,
  customerDb: DatabaseAdapter,
  queueItemId: string,
  actor: { staffId: string; email: string; role: string },
  reviewNote: string,
  actorIp: string,
  notificationDeps?: { emailService?: EmailService; publicVerifyBaseUrl?: string }
): Promise<
  | { ok: false; status: 400 | 404 | 409; error: string }
  | {
      ok: true;
      item: OjeuQueueItemDto;
      activeRulePack: ActiveRulePackMetadata;
      affectedDraftCount: number;
    }
> {
  let validId: string;
  try {
    validId = assertValidUuid(queueItemId, 'queueItemId');
  } catch (err) {
    return { ok: false, status: 400, error: err instanceof Error ? err.message : 'Gecersiz queueItemId.' };
  }

  const itemRes = await staffDb.query<Record<string, unknown>>(
    'SELECT * FROM ojeu_update_queue WHERE id = $1 LIMIT 1',
    [validId]
  );
  if (itemRes.rows.length === 0) {
    return { ok: false, status: 404, error: 'OJEU guncelleme kuyrugu kaydi bulunamadi.' };
  }

  const rawItem = itemRes.rows[0];
  if (String(rawItem.status) !== 'pending') {
    return { ok: false, status: 409, error: 'Bu OJEU kaydi daha once islenmis.' };
  }

  const item = mapQueueRow(rawItem);
  const currentActive = await getActiveRulePackMetadata(staffDb);
  const nextRevisionNumber = currentActive.revisionCount + 1;
  const newVersion = `${RULE_PACK_V2026_11.version}+ojeu.${nextRevisionNumber}`;
  const newRulePackSha256 = createHash('sha256')
    .update(`${RULE_PACK_V2026_11.sha256}|${newVersion}|${item.diffKey}`, 'utf8')
    .digest('hex');

  const reviewReason = `Mevzuat Güncellemesi (${item.standardCode} — ${item.ojReference}): ${item.summaryTr}`;
  let affectedDraftCount = 0;
  const affectedByTenant = new Map<string, number>();

  // Paginated batch scan over compiled_drafts so large tables do not overflow memory
  let offset = 0;
  const pageSize = 500;
  while (true) {
    const draftsRes = await customerDb.querySystem<{
      id: string;
      tenant_id: string;
      rule_pack_version: string;
      dag_result_json: unknown;
    }>(
      `SELECT id, tenant_id, rule_pack_version, dag_result_json
       FROM compiled_drafts
       ORDER BY created_at DESC
       LIMIT $1 OFFSET $2`,
      [pageSize, offset]
    );
    if (draftsRes.rows.length === 0) break;

    for (const d of draftsRes.rows) {
      if (String(d.rule_pack_version) === newVersion) continue;
      const isAffected =
        item.affectedRuleIds.length === 0 ||
        doesDraftMatchOjeuDiff(d.dag_result_json, item.affectedRuleIds, item.previousCode, item.standardCode);

      if (isAffected) {
        await customerDb.querySystem(
          `UPDATE compiled_drafts
           SET needs_review = true, needs_review_reason = $2
           WHERE id = $1`,
          [d.id, reviewReason]
        );
        affectedDraftCount++;
        const tId = String(d.tenant_id);
        affectedByTenant.set(tId, (affectedByTenant.get(tId) ?? 0) + 1);
      }
    }

    if (draftsRes.rows.length < pageSize) break;
    offset += pageSize;
  }

  for (const [tenantId, draftCount] of affectedByTenant.entries()) {
    await customerDb
      .querySystem(
        `INSERT INTO tenant_notifications (id, tenant_id, kind, title, body, resource_id)
         VALUES ($1, $2, 'ojeu_needs_review', $3, $4, $5)`,
        [
          randomUUID(),
          tenantId,
          `Mevzuat Değişikliği: ${item.standardCode}`,
          `${draftCount} teknik dosyanız "${item.ojReference}" güncellemesi nedeniyle yeniden doğrulama (needs_review) bekliyor.`,
          item.id
        ]
      )
      .catch(() => {});

    if (notificationDeps?.emailService) {
      const ownerRes = await customerDb.querySystem<{ email: string; company_name: string }>(
        `SELECT u.email, t.company_name
         FROM users u
         JOIN tenants t ON t.id = u.tenant_id
         WHERE u.tenant_id = $1 AND u.is_active = true
         ORDER BY u.created_at ASC
         LIMIT 1`,
        [tenantId]
      );
      if (ownerRes.rows[0]?.email) {
        notificationDeps.emailService
          .sendOjeuNeedsReviewNotice({
            to: ownerRes.rows[0].email,
            companyName: ownerRes.rows[0].company_name,
            standardCode: item.standardCode,
            draftCount,
            rulePackVersion: newVersion,
            portalUrl: `${(notificationDeps.publicVerifyBaseUrl || 'http://127.0.0.1:5173').replace(/\/+$/, '')}/app/dashboard`
          })
          .catch(() => {});
      }
    }
  }

  const updatedQueueRes = await staffDb.query<Record<string, unknown>>(
    `UPDATE ojeu_update_queue
     SET status = 'approved',
         proposed_version = $2,
         reviewed_by_staff_id = $3,
         reviewed_by_email = $4,
         review_note = $5,
         affected_draft_count = $6,
         reviewed_at = NOW()
     WHERE id = $1
     RETURNING *`,
    [validId, newVersion, actor.staffId, actor.email, reviewNote, affectedDraftCount]
  );

  await staffDb.query(
    `INSERT INTO rulepack_revisions (
      version, base_version, rule_pack_sha256, queue_item_id,
      approved_by_staff_id, approved_by_email, summary_tr, affected_draft_count
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
    [
      newVersion,
      currentActive.version,
      newRulePackSha256,
      validId,
      actor.staffId,
      actor.email,
      `${item.standardCode} (${item.ojReference}) — ${reviewNote}`,
      affectedDraftCount
    ]
  );

  await staffDb.appendStaffAudit({
    actorStaffId: actor.staffId,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: 'OJEU_UPDATE_APPROVED',
    targetResourceId: validId,
    detailJson: {
      standardCode: item.standardCode,
      previousCode: item.previousCode,
      ojReference: item.ojReference,
      newVersion,
      newRulePackSha256,
      affectedDraftCount,
      reviewNote
    },
    actorIp
  });

  const nextActive = await getActiveRulePackMetadata(staffDb);
  return {
    ok: true,
    item: mapQueueRow(updatedQueueRes.rows[0]),
    activeRulePack: nextActive,
    affectedDraftCount
  };
}

export async function rejectOjeuQueueItem(
  staffDb: StaffDatabaseAdapter,
  queueItemId: string,
  actor: { staffId: string; email: string; role: string },
  reviewNote: string,
  actorIp: string
): Promise<
  | { ok: false; status: 400 | 404 | 409; error: string }
  | { ok: true; item: OjeuQueueItemDto }
> {
  let validId: string;
  try {
    validId = assertValidUuid(queueItemId, 'queueItemId');
  } catch (err) {
    return { ok: false, status: 400, error: err instanceof Error ? err.message : 'Gecersiz queueItemId.' };
  }

  const itemRes = await staffDb.query<Record<string, unknown>>(
    'SELECT * FROM ojeu_update_queue WHERE id = $1 LIMIT 1',
    [validId]
  );
  if (itemRes.rows.length === 0) {
    return { ok: false, status: 404, error: 'OJEU guncelleme kuyrugu kaydi bulunamadi.' };
  }
  if (String(itemRes.rows[0].status) !== 'pending') {
    return { ok: false, status: 409, error: 'Bu OJEU kaydi daha once islenmis.' };
  }

  const upd = await staffDb.query<Record<string, unknown>>(
    `UPDATE ojeu_update_queue
     SET status = 'rejected',
         reviewed_by_staff_id = $2,
         reviewed_by_email = $3,
         review_note = $4,
         reviewed_at = NOW()
     WHERE id = $1
     RETURNING *`,
    [validId, actor.staffId, actor.email, reviewNote]
  );

  await staffDb.appendStaffAudit({
    actorStaffId: actor.staffId,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: 'OJEU_UPDATE_REJECTED',
    targetResourceId: validId,
    detailJson: { reviewNote, standardCode: String(itemRes.rows[0].standard_code) },
    actorIp
  });

  return { ok: true, item: mapQueueRow(upd.rows[0]) };
}
