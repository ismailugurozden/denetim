import type {
  AuditLedgerEntry,
  DagCompilationResult,
  DocumentIR,
  GapScanReport,
  NormalizedBomReport,
  ProductParameterVector
} from '@isohaccp/compiler-core';

export class ApiError extends Error {
  public readonly status: number;
  public readonly code?: string;
  public readonly requestId?: string;

  constructor(message: string, status: number, code?: string, requestId?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.requestId = requestId;
  }
}

export interface TierEntitlements {
  planTier: string;
  displayName: string;
  monthlyPriceUsd: number;
  annualPriceUsd: number;
  maxSeats: number;
  maxClients: number;
  apiAccess: boolean;
  includedCreditsPerPeriod: number;
}

export interface TenantProfile {
  id: string;
  companyName: string;
  vkn: string;
  address: string;
  countryCode?: string;
  subscriptionTier: 'free_trial' | 'single_credit_49' | 'consultant_pro_79' | 'factory_249';
  subscriptionStatus?: string;
  billingInterval?: 'monthly' | 'annual';
  draftCredits: number;
  entitlements?: TierEntitlements;
}

export interface AuthSession {
  token: string;
  user: {
    id: string;
    email: string;
    fullName: string;
    role: string;
    emailVerified?: boolean;
    mustAcceptLegal?: boolean;
    permissions?: string[];
  };
  tenant: TenantProfile;
}

export interface CustomerRoleInfo {
  role: string;
  titleTr: string;
  descriptionTr: string;
  permissions: string[];
}

export interface TeamMemberItem {
  id: string;
  email: string;
  fullName: string;
  role: string;
  isActive: boolean;
  mustAcceptLegal?: boolean;
  lastActiveAt?: string | null;
  invitedByUserId?: string | null;
  createdAt: string;
}

export interface TeamInvitationItem {
  id: string;
  email: string;
  fullName: string;
  role: string;
  inviteCode: string;
  status: string;
  expiresAt: string;
  acceptedAt?: string | null;
  createdAt: string;
}

export interface SupportGrantItem {
  id: string;
  compiledDraftId: string | null;
  grantedByUserId: string;
  grantedByEmail?: string;
  reason: string;
  scope: string;
  status: 'active' | 'expired' | 'revoked';
  expiresAt: string;
  revokedAt?: string | null;
  createdAt: string;
}

export interface SupportAccessLogItem {
  id: string;
  grantId: string;
  compiledDraftId: string;
  staffUserId: string;
  staffEmail: string;
  staffRole: string;
  action: string;
  staffLedgerHash: string;
  accessedAt: string;
}

export interface EvidenceUploadItem {
  id: string;
  productId: string;
  compiledDraftId: string;
  lockCode: string;
  fileName: string;
  mimeType: string;
  fileSize: number;
  fileSha256: string;
  uploaderType: 'tenant_user' | 'supplier_token';
  uploaderName: string;
  uploaderOrg?: string | null;
  reportReference?: string | null;
  issuedDate?: string | null;
  ledgerRecordHash: string;
  reviewStatus?: 'approved' | 'pending' | 'rejected';
  reviewedByEmail?: string | null;
  reviewedAt?: string | null;
  reviewNote?: string | null;
  uploadedAt: string;
}

export interface SupplierUploadLinkItem {
  id: string;
  compiledDraftId: string;
  lockCode: string;
  supplierName: string;
  supplierEmail?: string | null;
  expiresAt: string;
  usedAt?: string | null;
  revokedAt?: string | null;
  createdAt: string;
}

export interface PublicSupplierUploadMetadata {
  valid: boolean;
  lockCode: string;
  lockPrefix: string;
  normativeCode: string;
  clauseCode: string;
  promptTr: string;
  promptEn: string;
  productName: string;
  modelCode: string;
  manufacturerName: string;
  supplierName: string;
  expiresAt: string;
}

export interface CompiledDraftSummary {
  draftId: string;
  productId: string;
  clientId?: string | null;
  productName: string;
  modelCode: string;
  outputLanguage: 'tr' | 'en' | 'bilingual';
  compiledAtUtc: string;
  rulePackVersion: string;
  rulePackSha256: string;
  inputPayloadSha256: string;
  docxSha256: string;
  pdfSha256: string;
  clickwrapSigned: boolean;
  clickwrapVersion?: string | null;
  signedAt?: string | null;
  needsReview?: boolean;
  needsReviewReason?: string | null;
  parentDraftId?: string | null;
  revisionNumber?: number;
  approvalStatus?: 'draft' | 'pending_signature' | 'signed';
  marketReadinessPercent?: number;
  inputVector?: ProductParameterVector;
  dagResult: DagCompilationResult;
  documentIr: DocumentIR;
}

export interface ConsultantClient {
  id: string;
  clientName: string;
  clientVkn: string;
  clientAddress: string;
  sector: string;
  countryCode?: string;
  createdAt: string;
}

export interface BillingPlan {
  id: 'single_credit_49' | 'consultant_pro_79' | 'factory_249';
  nameTr: string;
  priceUsd: number;
  annualPriceUsd?: number;
  billingCycle: string;
  creditsAdded: number;
  descriptionTr: string;
  entitlements?: TierEntitlements;
}

export interface ProformaQuoteResponse {
  invoiceNo: string;
  issuedAt: string;
  planId: string;
  planName: string;
  billingInterval: 'monthly' | 'annual';
  buyer: { companyName: string; vkn: string; address: string; countryCode: string };
  netAmountUsd: number;
  vatRate: number;
  vatAmountUsd: number;
  grossAmountUsd: number;
  proformaHtml: string;
}

export interface NotificationItem {
  id: string;
  kind: string;
  type: string;
  title: string;
  body: string;
  resourceId: string | null;
  linkPath: string;
  readAt: string | null;
  createdAt: string;
}

export interface SupportTicketItem {
  id: string;
  createdByEmail: string;
  compiledDraftId?: string | null;
  subject: string;
  description: string;
  priority: 'P1' | 'P2' | 'P3';
  status: string;
  slaTargetAt: string;
  firstRespondedAt: string | null;
  resolvedAt: string | null;
  createdAt: string;
}

export interface TenantApiKeyItem {
  id: string;
  keyName: string;
  keyPrefix: string;
  scopes: string[];
  lastUsedAt: string | null;
  revokedAt: string | null;
  createdAt: string;
}

export type MatchedHashField =
  | 'ledger_record_hash'
  | 'docx_sha256'
  | 'pdf_sha256'
  | 'input_payload_sha256';

export interface PublicVerifyResponse {
  verified: boolean;
  queriedHash: string;
  matchedField?: MatchedHashField;
  sequenceId?: number;
  maskedSignerVkn?: string;
  clickwrapVersion?: string;
  inputPayloadSha256?: string;
  rulePackSha256?: string;
  docxSha256?: string;
  pdfSha256?: string;
  ledgerRecordHash?: string;
  recordedAt?: string;
  chainIntact: boolean;
  totalChainRecords: number;
}

export function isTauriRuntime(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

export async function invokeTauriIfAvailable<T>(cmd: string, args?: Record<string, unknown>): Promise<T | null> {
  if (!isTauriRuntime()) return null;
  const internals = (window as unknown as { __TAURI_INTERNALS__?: { invoke: (c: string, a?: unknown) => Promise<T> } }).__TAURI_INTERNALS__;
  if (!internals?.invoke) return null;
  return internals.invoke(cmd, args);
}

class ApiClient {
  private token: string | null = null;

  setToken(token: string | null) {
    this.token = token;
  }

  getToken(): string | null {
    return this.token;
  }

  private async request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const headers = new Headers(init.headers);
    if (this.token) {
      headers.set('Authorization', `Bearer ${this.token}`);
    }
    if (init.body && !(init.body instanceof FormData) && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }

    const res = await fetch(path, { ...init, credentials: 'include', headers });
    const text = await res.text();
    let parsed: unknown;
    try {
      parsed = text ? JSON.parse(text) : null;
    } catch {
      parsed = { error: text };
    }
    if (!res.ok) {
      const errObj = parsed as { error?: string; message?: string; code?: string; requestId?: string } | null;
      const msg = errObj?.error || errObj?.message || `HTTP ${res.status}`;
      throw new ApiError(msg, res.status, errObj?.code, errObj?.requestId);
    }
    return parsed as T;
  }

  async getHealth(): Promise<{ status: string; engine: string; ruleCount: number; rulePackVersion: string }> {
    return this.request('/api/v1/health');
  }

  async getDetailedHealth(): Promise<{
    status: string;
    timestampUtc: string;
    latencyMs: number;
    checks: {
      customerDb: { ok: boolean; engine: string };
      staffDb: { ok: boolean; engine: string };
      filesystem: { ok: boolean };
      emailService: { mode: string };
    };
    rulePack: { version: string; ruleCount: number; sha256: string };
  }> {
    return this.request('/api/v1/health/detailed');
  }

  async analyzeGapText(fileName: string, text: string): Promise<GapScanReport> {
    return this.request('/api/v1/scanner/analyze', {
      method: 'POST',
      body: JSON.stringify({ fileName, text })
    });
  }

  async analyzeGapFile(file: File): Promise<GapScanReport> {
    const fd = new FormData();
    fd.append('file', file);
    return this.request('/api/v1/scanner/analyze', {
      method: 'POST',
      body: fd
    });
  }

  async captureScannerLead(payload: {
    email: string;
    companyName?: string;
    phone?: string;
    productSummary?: string;
    sourceType?: string;
    scanScore?: number;
    recommendedTier?: string;
    detectedDirectives?: string[];
    utmSource?: string;
    utmMedium?: string;
    utmCampaign?: string;
  }): Promise<{ ok: boolean; leadId: string }> {
    return this.request('/api/v1/leads/scanner-capture', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  }

  async register(payload: {
    email: string;
    password: string;
    fullName: string;
    companyName: string;
    vkn: string;
    address: string;
    countryCode?: string;
    utmSource?: string;
    utmMedium?: string;
    utmCampaign?: string;
    acceptedTtk18: boolean;
    acceptedTbk115: boolean;
  }): Promise<AuthSession> {
    return this.request<AuthSession>('/api/v1/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  }

  async login(email: string, password: string): Promise<AuthSession> {
    return this.request<AuthSession>('/api/v1/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password })
    });
  }

  async acceptLegal(acceptedTtk18: boolean, acceptedTbk115: boolean): Promise<{ ok: boolean; mustAcceptLegal: boolean }> {
    return this.request('/api/v1/auth/accept-legal', {
      method: 'POST',
      body: JSON.stringify({ acceptedTtk18, acceptedTbk115 })
    });
  }

  async logout(): Promise<void> {
    this.token = null;
    await this.request('/api/v1/auth/logout', {
      method: 'POST',
      body: JSON.stringify({})
    });
  }

  async logoutAllDevices(): Promise<{ ok: boolean; message: string }> {
    this.token = null;
    return this.request('/api/v1/auth/logout-all', {
      method: 'POST',
      body: JSON.stringify({})
    });
  }

  async getMe(): Promise<{ user: AuthSession['user']; tenant: TenantProfile }> {
    return this.request('/api/v1/auth/me');
  }

  async getPlans(): Promise<{
    plans: BillingPlan[];
    paymentProvider?: { mode: 'stripe' | 'iyzico' | 'sandbox' | 'disabled'; ready: boolean };
  }> {
    return this.request('/api/v1/billing/plans');
  }

  async createProforma(
    planId: BillingPlan['id'],
    billingInterval: 'monthly' | 'annual' = 'monthly'
  ): Promise<ProformaQuoteResponse> {
    return this.request('/api/v1/billing/proforma', {
      method: 'POST',
      body: JSON.stringify({ planId, billingInterval })
    });
  }

  async startCheckoutSession(
    planId: BillingPlan['id'],
    billingInterval: 'monthly' | 'annual' = 'monthly'
  ): Promise<{
    planId: BillingPlan['id'];
    billingInterval?: 'monthly' | 'annual';
    amountUsd: number;
    vatRate?: number;
    vatAmountUsd?: number;
    grossAmountUsd?: number;
    mode: 'redirect' | 'sandbox' | 'disabled';
    provider: 'stripe' | 'iyzico' | 'sandbox' | 'disabled';
    paymentReference: string;
    checkoutUrl?: string;
    checkoutToken?: string;
    expiresAt?: number;
    message: string;
  }> {
    return this.request('/api/v1/billing/checkout-session', {
      method: 'POST',
      body: JSON.stringify({ planId, billingInterval })
    });
  }

  async checkoutPlan(
    planId: BillingPlan['id'],
    billingInterval: 'monthly' | 'annual' = 'monthly'
  ): Promise<{ tenant?: TenantProfile; redirected?: boolean; disabled?: boolean; message: string }> {
    const session = await this.startCheckoutSession(planId, billingInterval);
    if (session.mode === 'disabled') {
      return { disabled: true, message: session.message };
    }
    if (session.mode === 'redirect' && session.checkoutUrl) {
      window.location.assign(session.checkoutUrl);
      return { redirected: true, message: session.message };
    }
    return this.request<{ tenant: TenantProfile; message: string }>('/api/v1/billing/checkout', {
      method: 'POST',
      body: JSON.stringify({
        planId: session.planId,
        billingInterval,
        paymentReference: session.paymentReference,
        expiresAt: session.expiresAt,
        checkoutToken: session.checkoutToken
      })
    });
  }

  async getBillingLedger(): Promise<{
    entries: Array<{
      id: string;
      entryType: string;
      amountUsd: number;
      creditDelta: number;
      description: string;
      vatRate?: number;
      vatAmount?: number;
      grossAmount?: number;
      invoiceReference?: string | null;
      createdAt: string;
    }>;
  }> {
    return this.request('/api/v1/billing/ledger');
  }

  async getClients(): Promise<{ clients: ConsultantClient[] }> {
    return this.request('/api/v1/clients');
  }

  async createClient(payload: {
    clientName: string;
    clientVkn: string;
    clientAddress: string;
    sector: string;
    countryCode?: string;
  }): Promise<{ client: ConsultantClient }> {
    return this.request('/api/v1/clients', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  }

  async updateClient(
    id: string,
    payload: { clientName?: string; clientAddress?: string; sector?: string; countryCode?: string }
  ): Promise<{ client: ConsultantClient }> {
    return this.request(`/api/v1/clients/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload)
    });
  }

  async deleteClient(id: string): Promise<{ deleted: boolean }> {
    return this.request(`/api/v1/clients/${id}`, {
      method: 'DELETE'
    });
  }

  async previewCompile(vector: ProductParameterVector): Promise<{ dagResult: DagCompilationResult; bomReport?: NormalizedBomReport }> {
    return this.request('/api/v1/compiler/preview', {
      method: 'POST',
      body: JSON.stringify(vector)
    });
  }

  async compileDraft(vector: ProductParameterVector, clientId?: string | null): Promise<{ draft: CompiledDraftSummary; remainingCredits: number; subscriptionTier: string }> {
    return this.request('/api/v1/compiler/compile', {
      method: 'POST',
      body: JSON.stringify({ vector, clientId: clientId || undefined })
    });
  }

  async listDrafts(params?: {
    clientId?: string;
    needsReview?: boolean;
    signed?: boolean;
    search?: string;
  }): Promise<{ drafts: CompiledDraftSummary[]; total?: number }> {
    const qs = new URLSearchParams();
    if (params?.clientId) qs.set('clientId', params.clientId);
    if (params?.needsReview !== undefined) qs.set('needsReview', String(params.needsReview));
    if (params?.signed !== undefined) qs.set('signed', String(params.signed));
    if (params?.search) qs.set('search', params.search);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return this.request(`/api/v1/drafts${suffix}`);
  }

  async getDraft(draftId: string): Promise<{ draft: CompiledDraftSummary }> {
    return this.request(`/api/v1/drafts/${draftId}`);
  }

  async cloneDraftRevision(draftId: string): Promise<{ draft: CompiledDraftSummary }> {
    return this.request(`/api/v1/drafts/${draftId}/clone-revision`, {
      method: 'POST',
      body: JSON.stringify({})
    });
  }

  async requestDraftSignature(draftId: string): Promise<{ requested: boolean; approvalStatus: string }> {
    return this.request(`/api/v1/drafts/${draftId}/request-signature`, {
      method: 'POST',
      body: JSON.stringify({})
    });
  }

  async unlockEvidence(
    draftId: string,
    payload: {
      lockId: string;
      reportReference: string;
      accreditedLab: string;
      issuedDate: string;
      verifiedByEngineer: string;
    }
  ): Promise<{ draft: CompiledDraftSummary }> {
    return this.request(`/api/v1/drafts/${draftId}/evidence`, {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  }

  async signClickwrap(
    draftId: string,
    payload: {
      acceptedDraftStatus: boolean;
      acceptedTbk115: boolean;
      acceptedLiabilityCap: boolean;
      confirmedVkn: string;
    }
  ): Promise<{ draft: CompiledDraftSummary; ledgerEntry: AuditLedgerEntry }> {
    return this.request(`/api/v1/drafts/${draftId}/sign-clickwrap`, {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  }

  async downloadDraftBinary(
    draftId: string,
    format: 'docx' | 'pdf' | 'zip' | 'svg' | 'sbom'
  ): Promise<{ blob: Blob; sha256: string | null; fileName: string }> {
    const headers = new Headers();
    if (this.token) {
      headers.set('Authorization', `Bearer ${this.token}`);
    }
    const res = await fetch(`/api/v1/drafts/${draftId}/download/${format}`, {
      credentials: 'include',
      headers
    });
    if (!res.ok) {
      const errText = await res.text();
      let msg = `HTTP ${res.status}`;
      try {
        const parsed = JSON.parse(errText) as { error?: string };
        if (parsed.error) msg = parsed.error;
      } catch {
        // ignore
      }
      throw new ApiError(msg, res.status);
    }
    const blob = await res.blob();
    const sha256 = res.headers.get('X-Document-Sha256');
    const disp = res.headers.get('Content-Disposition') || '';
    const match = disp.match(/filename="?([^"]+)"?/i);
    return {
      blob,
      sha256,
      fileName: match?.[1] || `draft_${draftId}.${format}`
    };
  }

  async getNameplateSvg(draftId: string): Promise<string> {
    const headers = new Headers();
    if (this.token) {
      headers.set('Authorization', `Bearer ${this.token}`);
    }
    const res = await fetch(`/api/v1/drafts/${draftId}/nameplate.svg`, {
      credentials: 'include',
      headers
    });
    const text = await res.text();
    if (!res.ok) {
      let msg = `HTTP ${res.status}`;
      try {
        const parsed = JSON.parse(text) as { error?: string };
        if (parsed.error) msg = parsed.error;
      } catch {
        // ignore
      }
      throw new ApiError(msg, res.status);
    }
    return text;
  }

  async getSbomJson(draftId: string): Promise<{
    rawJson: string;
    parsed: Record<string, unknown>;
    sha256: string | null;
  }> {
    const headers = new Headers();
    if (this.token) {
      headers.set('Authorization', `Bearer ${this.token}`);
    }
    const res = await fetch(`/api/v1/drafts/${draftId}/sbom.json`, {
      credentials: 'include',
      headers
    });
    const rawJson = await res.text();
    if (!res.ok) {
      let msg = `HTTP ${res.status}`;
      try {
        const parsedErr = JSON.parse(rawJson) as { error?: string };
        if (parsedErr.error) msg = parsedErr.error;
      } catch {
        // ignore
      }
      throw new ApiError(msg, res.status);
    }
    const parsed = JSON.parse(rawJson) as Record<string, unknown>;
    const sha256 = res.headers.get('X-Document-Sha256');
    return { rawJson, parsed, sha256 };
  }

  async publicVerifyHash(hash: string): Promise<PublicVerifyResponse> {
    const clean = encodeURIComponent(hash.trim());
    return this.request(`/api/v1/public/verify/${clean}`);
  }

  async getAuditLedger(): Promise<{ entries: AuditLedgerEntry[] }> {
    return this.request('/api/v1/ledger');
  }

  async verifyAuditLedger(): Promise<{ valid: boolean; totalRecords: number; brokenSequenceId?: number; reason?: string; engine: string; verifiedAtUtc: string }> {
    return this.request('/api/v1/ledger/verify');
  }

  async acceptInvite(payload: {
    inviteCode: string;
    password: string;
    acceptedTtk18: boolean;
    acceptedTbk115: boolean;
  }): Promise<AuthSession> {
    return this.request<AuthSession>('/api/v1/auth/accept-invite', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  }

  async getTeamRoles(): Promise<{ roles: CustomerRoleInfo[] }> {
    return this.request('/api/v1/team/roles');
  }

  async getTeamMembers(): Promise<{ members: TeamMemberItem[]; invitations: TeamInvitationItem[] }> {
    return this.request('/api/v1/team/members');
  }

  async addTeamMember(payload: {
    email: string;
    fullName: string;
    role: string;
    password?: string;
    inviteOnly?: boolean;
  }): Promise<{ mode: 'direct' | 'invitation'; member?: TeamMemberItem; invitation?: TeamInvitationItem }> {
    return this.request('/api/v1/team/members', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  }

  async updateTeamMember(
    userId: string,
    payload: { role?: string; isActive?: boolean }
  ): Promise<{ member: TeamMemberItem }> {
    return this.request(`/api/v1/team/members/${userId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload)
    });
  }

  async getSupportGrants(): Promise<{
    privacyMode: 'MODE_1_ZERO_CONTENT_ACCESS' | 'MODE_2_TIMED_SUPPORT_GRANT';
    hasActiveGrant: boolean;
    grants: SupportGrantItem[];
    accessLogs: SupportAccessLogItem[];
  }> {
    return this.request('/api/v1/support-grants');
  }

  async createSupportGrant(payload: {
    compiledDraftId?: string | null;
    durationHours: number;
    reason: string;
  }): Promise<{ grant: SupportGrantItem }> {
    return this.request('/api/v1/support-grants', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  }

  async revokeSupportGrant(grantId: string): Promise<{ id: string; status: string; revokedAt: string }> {
    return this.request(`/api/v1/support-grants/${grantId}/revoke`, {
      method: 'POST',
      body: JSON.stringify({})
    });
  }

  async verifyEmail(token: string): Promise<{ ok: boolean; emailVerified: boolean; message: string }> {
    return this.request('/api/v1/auth/verify-email', {
      method: 'POST',
      body: JSON.stringify({ token })
    });
  }

  async resendVerification(): Promise<{ ok: boolean; emailVerified: boolean; deliveryMode?: string; message: string }> {
    return this.request('/api/v1/auth/resend-verification', {
      method: 'POST',
      body: JSON.stringify({})
    });
  }

  async forgotPassword(email: string): Promise<{ ok: boolean; deliveryMode?: string; message: string }> {
    return this.request('/api/v1/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email })
    });
  }

  async resetPassword(token: string, newPassword: string): Promise<{ ok: boolean; message: string }> {
    return this.request('/api/v1/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify({ token, newPassword })
    });
  }

  async getEvidenceUploads(draftId: string): Promise<{
    evidenceUploads: EvidenceUploadItem[];
    supplierLinks: SupplierUploadLinkItem[];
    marketReadinessPercent: number;
  }> {
    return this.request(`/api/v1/drafts/${draftId}/evidence-uploads`);
  }

  async uploadEvidencePdf(
    draftId: string,
    payload: {
      lockCode: string;
      file: File;
      reportReference?: string;
      accreditedLab?: string;
      issuedDate?: string;
      verifiedByEngineer?: string;
    }
  ): Promise<{
    draft: CompiledDraftSummary;
    evidenceUpload: EvidenceUploadItem;
    ledgerEntry: AuditLedgerEntry;
    marketReadinessPercent: number;
  }> {
    const fd = new FormData();
    fd.append('lockCode', payload.lockCode);
    if (payload.reportReference) fd.append('reportReference', payload.reportReference);
    if (payload.accreditedLab) fd.append('accreditedLab', payload.accreditedLab);
    if (payload.issuedDate) fd.append('issuedDate', payload.issuedDate);
    if (payload.verifiedByEngineer) fd.append('verifiedByEngineer', payload.verifiedByEngineer);
    fd.append('file', payload.file);

    const headers = new Headers();
    if (this.token) headers.set('Authorization', `Bearer ${this.token}`);
    const res = await fetch(`/api/v1/drafts/${draftId}/evidence-upload`, {
      method: 'POST',
      credentials: 'include',
      headers,
      body: fd
    });
    const text = await res.text();
    const parsed = text ? JSON.parse(text) : {};
    if (!res.ok) {
      throw new ApiError(parsed.error || `HTTP ${res.status}`, res.status, parsed.code);
    }
    return parsed;
  }

  async createSupplierUploadLink(
    draftId: string,
    payload: {
      lockCode: string;
      supplierName: string;
      supplierEmail?: string;
      expiresInHours?: number;
    }
  ): Promise<{
    link: SupplierUploadLinkItem;
    token: string;
    uploadUrl: string;
    hashUploadUrl: string;
  }> {
    return this.request(`/api/v1/drafts/${draftId}/evidence-links`, {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  }

  async revokeSupplierLink(draftId: string, linkId: string): Promise<{ link: SupplierUploadLinkItem }> {
    return this.request(`/api/v1/drafts/${draftId}/evidence-links/${linkId}/revoke`, {
      method: 'POST',
      body: JSON.stringify({})
    });
  }

  async reviewEvidenceUpload(
    draftId: string,
    uploadId: string,
    status: 'approved' | 'rejected',
    note?: string
  ): Promise<{ evidenceUpload: EvidenceUploadItem; draft?: CompiledDraftSummary }> {
    return this.request(`/api/v1/drafts/${draftId}/evidence-uploads/${uploadId}/review`, {
      method: 'POST',
      body: JSON.stringify({ status, note })
    });
  }

  downloadEvidenceUploadUrl(draftId: string, uploadId: string): string {
    return `/api/v1/drafts/${draftId}/evidence-uploads/${uploadId}/download`;
  }

  async getPublicEvidenceUploadInfo(token: string): Promise<PublicSupplierUploadMetadata> {
    return this.request(`/api/v1/public/evidence-upload/${encodeURIComponent(token)}`);
  }

  async submitPublicEvidenceUpload(
    token: string,
    payload: {
      file: File;
      uploaderName?: string;
      accreditedLab?: string;
      reportReference?: string;
      issuedDate?: string;
      acceptedAccuracyAndKvkk?: boolean;
    }
  ): Promise<{
    uploaded: boolean;
    evidenceUpload: EvidenceUploadItem;
    ledgerRecordHash: string;
    marketReadinessPercent: number;
  }> {
    const fd = new FormData();
    if (payload.uploaderName) fd.append('uploaderName', payload.uploaderName);
    if (payload.accreditedLab) fd.append('accreditedLab', payload.accreditedLab);
    if (payload.reportReference) fd.append('reportReference', payload.reportReference);
    if (payload.issuedDate) fd.append('issuedDate', payload.issuedDate);
    if (payload.acceptedAccuracyAndKvkk !== undefined) {
      fd.append('acceptedAccuracyAndKvkk', String(payload.acceptedAccuracyAndKvkk));
    }
    fd.append('file', payload.file);

    const res = await fetch(`/api/v1/public/evidence-upload/${encodeURIComponent(token)}`, {
      method: 'POST',
      body: fd
    });
    const text = await res.text();
    const parsed = text ? JSON.parse(text) : {};
    if (!res.ok) {
      throw new ApiError(parsed.error || `HTTP ${res.status}`, res.status, parsed.code);
    }
    return parsed;
  }

  // Notifications
  async listNotifications(): Promise<{ notifications: NotificationItem[]; unreadCount: number }> {
    return this.request('/api/v1/notifications');
  }

  async markNotificationRead(id: string): Promise<{ ok: boolean }> {
    return this.request(`/api/v1/notifications/${id}/read`, { method: 'POST', body: JSON.stringify({}) });
  }

  async markAllNotificationsRead(): Promise<{ ok: boolean }> {
    return this.request('/api/v1/notifications/read-all', { method: 'POST', body: JSON.stringify({}) });
  }

  // SLA Support Tickets
  async listTickets(): Promise<{ tickets: SupportTicketItem[] }> {
    return this.request('/api/v1/tickets');
  }

  async createTicket(payload: {
    subject: string;
    category?: 'technical' | 'billing' | 'compliance' | 'onboarding' | 'other';
    priority?: 'P1' | 'P2' | 'P3';
    body: string;
  }): Promise<{ ticket: SupportTicketItem }> {
    return this.request('/api/v1/tickets', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  }

  async getTicket(id: string): Promise<{
    ticket: SupportTicketItem;
    messages: Array<{ id: string; authorType: string; authorEmail: string; body: string; createdAt: string }>;
  }> {
    return this.request(`/api/v1/tickets/${id}`);
  }

  async replyTicket(id: string, body: string): Promise<{ message: { id: string; authorType: string; authorEmail: string; body: string; createdAt: string } }> {
    return this.request(`/api/v1/tickets/${id}/messages`, {
      method: 'POST',
      body: JSON.stringify({ body })
    });
  }

  // Enterprise X-API-Key Management (Factory tier)
  async listApiKeys(): Promise<{ apiKeys: TenantApiKeyItem[] }> {
    return this.request('/api/v1/api-keys');
  }

  async createApiKey(keyName: string, scopes?: string[]): Promise<{
    apiKey: TenantApiKeyItem & { rawKey: string };
    warning: string;
  }> {
    return this.request('/api/v1/api-keys', {
      method: 'POST',
      body: JSON.stringify({ keyName, scopes })
    });
  }

  async revokeApiKey(id: string): Promise<{ revoked: boolean }> {
    return this.request(`/api/v1/api-keys/${id}`, { method: 'DELETE' });
  }
}

export const apiClient = new ApiClient();
