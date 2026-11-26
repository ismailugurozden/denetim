export interface StaffProfile {
  id: string;
  email: string;
  fullName: string;
  department: string;
  role: string;
  totpEnabled?: boolean;
  twoFactorEnforcementRequired?: boolean;
  permissions: string[];
}

export interface StaffOverviewResponse {
  databases: {
    staffDbEngine: string;
    customerDbEngine: string;
    physicallyIsolated: boolean;
  };
  metrics: {
    totalStaffUsers: number;
    activeStaffUsers: number;
    totalTenants: number;
    activeTenants: number;
    totalCompiledDrafts: number;
    needsReviewDraftsCount?: number;
    activeSupportGrants: number;
    openTicketsCount?: number;
    plgLeadsCount?: number;
    mrrUsd?: number;
    arrUsd?: number;
    rulePackVersion: string;
    ruleCount: number;
    tierBreakdown: Record<string, number>;
  };
  staffAuditChain: {
    valid: boolean;
    totalRecords: number;
    brokenSequenceId?: number;
    reason?: string;
  };
}

export interface StaffCustomerSummary {
  id: string;
  companyName: string;
  vkn: string;
  address: string;
  countryCode?: string;
  subscriptionTier: string;
  subscriptionStatus?: string;
  billingInterval?: string;
  mrrUsd?: number;
  draftCredits: number;
  isActive: boolean;
  userCount: number;
  draftCount: number;
  needsReviewCount?: number;
  avgMarketReadiness?: number;
  openTicketCount?: number;
  healthScore?: number;
  activeSupportGrants: number;
  privacyMode: 'MODE_1_ZERO_CONTENT_ACCESS' | 'MODE_2_TIMED_SUPPORT_GRANT';
  createdAt: string;
}

export interface StaffCustomerDetail {
  customer: {
    id: string;
    companyName: string;
    vkn: string;
    address: string;
    subscriptionTier: string;
    draftCredits: number;
    isActive: boolean;
    createdAt: string;
  };
  users: Array<{
    id: string;
    email: string;
    fullName: string;
    role: string;
    isActive: boolean;
    createdAt: string;
  }>;
  draftHeaders: Array<{
    draftId: string;
    productName: string;
    modelCode: string;
    outputLanguage: string;
    compiledAtUtc: string;
    inputPayloadSha256: string;
    docxSha256: string;
    pdfSha256: string;
    clickwrapSigned: boolean;
    hasActiveSupportGrant: boolean;
  }>;
  supportGrants: Array<{
    id: string;
    compiledDraftId: string | null;
    reason: string;
    status: string;
    expiresAt: string;
    createdAt: string;
  }>;
  creditLedger: Array<{
    id: string;
    entryType: string;
    amountUsd: number;
    creditDelta: number;
    description: string;
    createdAt: string;
  }>;
  staffNotes: Array<{
    id: string;
    category: string;
    noteText: string;
    authorEmail: string;
    authorRole: string;
    createdAt: string;
  }>;
}

export interface StaffInspectedDraftResponse {
  readOnly: true;
  grant: {
    id: string;
    reason: string;
    expiresAt: string;
  };
  staffAuditHash: string;
  draft: {
    draftId: string;
    productName: string;
    modelCode: string;
    outputLanguage: string;
    compiledAtUtc: string;
    rulePackVersion: string;
    rulePackSha256: string;
    inputPayloadSha256: string;
    docxSha256: string;
    pdfSha256: string;
    clickwrapSigned: boolean;
    needsReview?: boolean;
    needsReviewReason?: string | null;
    revisionNumber?: number;
    approvalStatus?: string;
    evidenceUploads?: Array<{
      id: string;
      lockCode: string;
      fileName: string;
      fileSha256: string;
      uploaderType: string;
      reviewStatus: string;
      uploadedAt: string;
    }>;
    inputVector?: {
      machineSubCategory?: string;
      marketDate?: string;
      voltageAc?: number;
      voltageDc?: number;
      powerKw?: number;
      maxPressureBar?: number;
      vesselVolumeL?: number;
      atexZone?: string;
      foodContact?: boolean;
      hasMovingParts?: boolean;
      hasRadioModule?: boolean;
      hasSoftwareOrFirmware?: boolean;
      bomRows?: Array<{ partCode: string; name: string; quantity?: number; unit?: string; category?: string }>;
    };
    dagResult: {
      docDirectives?: Array<{ code: string; nameTr: string; nameEn?: string; status: string }>;
      excludedDirectives?: Array<{ code: string; nameTr: string; reasonTr?: string }>;
      triggeredRules?: Array<{ id: string; normativeCode: string; titleTr: string }>;
      evidenceLocks?: Array<{ lockId: string; status: string; promptTr: string }>;
    };
    documentIr: {
      sections?: Array<{ id: string; titleTr?: string; title?: string; paragraphs?: string[] }>;
    };
  };
}

export interface StaffUserItem {
  id: string;
  email: string;
  fullName: string;
  department: string;
  role: string;
  isActive: boolean;
  lastLoginAt: string | null;
  createdAt: string;
}

export interface StaffRoleItem {
  role: string;
  titleTr: string;
  descriptionTr: string;
  permissions: string[];
}

export interface StaffAuditEntry {
  sequenceId: number;
  actorStaffId: string;
  actorEmail: string;
  actorRole: string;
  action: string;
  targetTenantId: string | null;
  targetResourceId: string | null;
  detailJson: Record<string, unknown>;
  actorIp: string;
  prevLedgerHash: string;
  ledgerRecordHash: string;
  recordedAt: string;
}

export interface StaffRulesResponse {
  rulePack: {
    version: string;
    sha256: string;
    ruleCount: number;
  };
  rules: Array<{
    id: string;
    domain: string;
    normativeCode: string;
    clauseCode: string;
    titleTr: string;
    severity: string;
  }>;
  supersededStandards: Array<{
    obsoleteCode?: string;
    replacementCode?: string;
    oldCode?: string;
    newCode?: string;
    cutoffDate?: string;
    withdrawalDate?: string;
    guidanceTr?: string;
    reasonTr?: string;
  }>;
  coverageCatalog?: Array<{
    id: string;
    familyTr: string;
    worldScopeTr: string;
    coreStandardsTr: string;
    phase2StandardsTr: string;
    domains: string[];
    liveRuleCount: number;
    statusLabelTr: string;
  }>;
}

export interface OjeuQueueItem {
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

export interface RulePackRevisionItem {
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

export interface OjeuQueueResponse {
  activeRulePack: {
    packId: string;
    version: string;
    baseVersion: string;
    sha256: string;
    ruleCount: number;
    revisionCount: number;
    lastUpdatedAt: string | null;
  };
  pendingCount: number;
  items: OjeuQueueItem[];
  revisions: RulePackRevisionItem[];
}

export interface OjeuImpactResponse {
  ok: true;
  item: OjeuQueueItem;
  affectedDraftCount: number;
  affectedTenantCount: number;
  sampleDrafts: Array<{ draftId: string; companyName: string; productName: string; modelCode: string }>;
}

export interface StaffTicketItem {
  id: string;
  tenantId: string;
  companyName: string;
  vkn: string;
  createdByEmail: string;
  priority: string;
  status: string;
  subject: string;
  description: string;
  slaTargetAt: string;
  firstRespondedAt: string | null;
  resolvedAt: string | null;
  createdAt: string;
}

export interface BiSummaryResponse {
  mrrUsd: number;
  arrUsd: number;
  totalGrossRevenueUsd: number;
  tierCounts: Record<string, number>;
  monthlyRevenue: Record<string, number>;
  plgLeadsCount: number;
  topSources: Array<{ source: string; count: number }>;
  ticketsTotal: number;
  ticketsOpen: number;
  slaCompliancePercent: number;
}

export interface TenantQbrResponse {
  qbr: {
    tenantId: string;
    companyName: string;
    vkn: string;
    subscriptionTier: string;
    generatedAtUtc: string;
    totalDrafts: number;
    signedCount: number;
    needsReviewCount: number;
    avgMarketReadiness: number;
    openLocksTotal: number;
    totalPaidUsd: number;
    ticketCount: number;
    reportHtml: string;
  };
}

class StaffApiClient {
  private async request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const headers = new Headers(init.headers);
    if (init.body && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }

    const res = await fetch(path, { ...init, headers, credentials: 'include' });
    const text = await res.text();
    let parsed: unknown;
    try {
      parsed = text ? JSON.parse(text) : null;
    } catch {
      parsed = { error: text };
    }
    if (!res.ok) {
      const errObj = parsed as { error?: string; code?: string } | null;
      const err = new Error(errObj?.error || `HTTP ${res.status}`) as Error & { code?: string; status?: number };
      err.code = errObj?.code;
      err.status = res.status;
      throw err;
    }
    return parsed as T;
  }

  async login(
    email: string,
    password: string,
    totpCode?: string
  ): Promise<{ staff: StaffProfile }> {
    return this.request<{ staff: StaffProfile }>('/api/v1/staff/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password, totpCode: totpCode?.trim() || undefined })
    });
  }

  async changePassword(currentPassword: string, newPassword: string): Promise<{ ok: boolean; message: string }> {
    return this.request('/api/v1/staff/auth/change-password', {
      method: 'POST',
      body: JSON.stringify({ currentPassword, newPassword })
    });
  }

  async setup2fa(): Promise<{ secret: string; otpauthUri: string; qrSvg: string }> {
    return this.request('/api/v1/staff/auth/2fa/setup', {
      method: 'POST',
      body: JSON.stringify({})
    });
  }

  async enable2fa(totpCode: string): Promise<{ ok: boolean; totpEnabled: boolean }> {
    return this.request('/api/v1/staff/auth/2fa/enable', {
      method: 'POST',
      body: JSON.stringify({ totpCode })
    });
  }

  async disable2fa(password: string, totpCode: string): Promise<{ ok: boolean; totpEnabled: boolean }> {
    return this.request('/api/v1/staff/auth/2fa/disable', {
      method: 'POST',
      body: JSON.stringify({ password, totpCode })
    });
  }

  async getMe(): Promise<{
    staff: StaffProfile;
    databases: { staffDbEngine: string; customerDbEngine: string };
  }> {
    return this.request('/api/v1/staff/auth/me');
  }

  async logout(): Promise<void> {
    await this.request('/api/v1/staff/auth/logout', {
      method: 'POST',
      body: JSON.stringify({})
    }).catch(() => undefined);
  }

  async getOverview(): Promise<StaffOverviewResponse> {
    return this.request('/api/v1/staff/overview');
  }

  async getRoles(): Promise<{ roles: StaffRoleItem[] }> {
    return this.request('/api/v1/staff/roles');
  }

  async getStaffUsers(): Promise<{ staffUsers: StaffUserItem[] }> {
    return this.request('/api/v1/staff/users');
  }

  async createStaffUser(payload: {
    email: string;
    password: string;
    fullName: string;
    department: string;
    role: string;
  }): Promise<{ staffUser: StaffUserItem }> {
    return this.request('/api/v1/staff/users', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  }

  async updateStaffUser(
    id: string,
    payload: { role?: string; isActive?: boolean; department?: string }
  ): Promise<{ staffUser: StaffUserItem }> {
    return this.request(`/api/v1/staff/users/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload)
    });
  }

  async getCustomers(params?: {
    search?: string;
    tier?: string;
    filter?: string;
  }): Promise<{ customers: StaffCustomerSummary[]; total?: number }> {
    const qs = new URLSearchParams();
    if (params?.search) qs.set('search', params.search);
    if (params?.tier) qs.set('tier', params.tier);
    if (params?.filter) qs.set('filter', params.filter);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return this.request(`/api/v1/staff/customers${suffix}`);
  }

  async getCustomerDetail(tenantId: string): Promise<StaffCustomerDetail> {
    return this.request(`/api/v1/staff/customers/${tenantId}`);
  }

  async getTenantQbr(tenantId: string): Promise<TenantQbrResponse> {
    return this.request(`/api/v1/staff/customers/${tenantId}/qbr`);
  }

  async updateCustomerStatus(
    tenantId: string,
    payload: { isActive: boolean; reason: string }
  ): Promise<{ tenantId: string; companyName: string; isActive: boolean }> {
    return this.request(`/api/v1/staff/customers/${tenantId}/status`, {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  }

  async adjustCustomerCredits(
    tenantId: string,
    payload: {
      creditDelta: number;
      subscriptionTier?: string;
      amountUsd?: number;
      paymentReference?: string;
      billingInterval?: 'monthly' | 'annual';
      reason: string;
    }
  ): Promise<{ tenantId: string; companyName: string; subscriptionTier: string; draftCredits: number }> {
    return this.request(`/api/v1/staff/customers/${tenantId}/credits`, {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  }

  async addCustomerNote(
    tenantId: string,
    payload: { category: 'support' | 'billing' | 'compliance' | 'security'; noteText: string }
  ): Promise<{ note: StaffCustomerDetail['staffNotes'][number] }> {
    return this.request(`/api/v1/staff/customers/${tenantId}/notes`, {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  }

  async inspectGrantedDraft(tenantId: string, draftId: string): Promise<StaffInspectedDraftResponse> {
    return this.request(`/api/v1/staff/customers/${tenantId}/drafts/${draftId}/inspect`);
  }

  async getRules(): Promise<StaffRulesResponse> {
    return this.request('/api/v1/staff/rules');
  }

  async getOjeuQueue(): Promise<OjeuQueueResponse> {
    return this.request('/api/v1/staff/ojeu/queue');
  }

  async getOjeuImpact(id: string): Promise<OjeuImpactResponse> {
    return this.request(`/api/v1/staff/ojeu/queue/${id}/impact`);
  }

  async scanOjeuFeed(payload: { sourceFeed?: string } = {}): Promise<{
    scannedAtUtc: string;
    checkedStandardsCount: number;
    enqueuedCount: number;
    activeRulePack: OjeuQueueResponse['activeRulePack'];
    items: OjeuQueueItem[];
  }> {
    return this.request('/api/v1/staff/ojeu/scan', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  }

  async approveOjeuItem(
    id: string,
    reviewNote: string
  ): Promise<{
    ok: true;
    item: OjeuQueueItem;
    activeRulePack: OjeuQueueResponse['activeRulePack'];
    affectedDraftCount: number;
  }> {
    return this.request(`/api/v1/staff/ojeu/queue/${id}/approve`, {
      method: 'POST',
      body: JSON.stringify({ reviewNote })
    });
  }

  async rejectOjeuItem(
    id: string,
    reviewNote: string
  ): Promise<{
    ok: true;
    item: OjeuQueueItem;
  }> {
    return this.request(`/api/v1/staff/ojeu/queue/${id}/reject`, {
      method: 'POST',
      body: JSON.stringify({ reviewNote })
    });
  }

  async listStaffTickets(status?: string): Promise<{ tickets: StaffTicketItem[] }> {
    const q = status && status !== 'all' ? `?status=${encodeURIComponent(status)}` : '';
    return this.request(`/api/v1/staff/tickets${q}`);
  }

  async replyStaffTicket(id: string, body: string): Promise<{ ok: boolean; repliedAt: string }> {
    return this.request(`/api/v1/staff/tickets/${id}/reply`, {
      method: 'POST',
      body: JSON.stringify({ body })
    });
  }

  async updateTicketStatus(id: string, status: 'open' | 'in_progress' | 'resolved' | 'closed'): Promise<{ ok: boolean }> {
    return this.request(`/api/v1/staff/tickets/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status })
    });
  }

  async getBiSummary(): Promise<BiSummaryResponse> {
    return this.request('/api/v1/staff/analytics/bi-summary');
  }

  async getAuditLedger(): Promise<{ entries: StaffAuditEntry[] }> {
    return this.request('/api/v1/staff/audit-ledger');
  }

  async verifyAuditLedger(): Promise<{
    valid: boolean;
    totalRecords: number;
    brokenSequenceId?: number;
    reason?: string;
    engine: string;
    verifiedAtUtc: string;
  }> {
    return this.request('/api/v1/staff/audit-ledger/verify');
  }
}

export const staffClient = new StaffApiClient();
