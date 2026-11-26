import { Component, Suspense, lazy, useEffect, useState, type ReactNode } from 'react';
import type { ProductParameterVector } from '@isohaccp/compiler-core';
import {
  apiClient,
  invokeTauriIfAvailable,
  isTauriRuntime,
  type AuthSession,
  type CompiledDraftSummary,
  type ConsultantClient,
  type TenantProfile
} from './api/client';
import { CommandRail, TelemetryBar, type ActiveTab, type StudioTheme } from './components/Navbar';
import { ExecutiveDashboardView } from './components/ExecutiveDashboardView';
import { PlgScannerView } from './components/PlgScannerView';
import { SupplierUploadPortalView } from './components/SupplierUploadPortalView';
import { AuthModalOrView } from './components/AuthModalOrView';
import { ClickwrapSignModal } from './components/ClickwrapSignModal';
import type { LegalDocSlug } from './components/LegalAndStatusPages';

const LandingShowcaseView = lazy(() =>
  import('./components/LandingShowcaseView').then((m) => ({ default: m.LandingShowcaseView }))
);
const CompilerStudioView = lazy(() =>
  import('./components/CompilerStudioView').then((m) => ({ default: m.CompilerStudioView }))
);
const AuditLedgerView = lazy(() =>
  import('./components/AuditLedgerView').then((m) => ({ default: m.AuditLedgerView }))
);
const BillingAndClientsView = lazy(() =>
  import('./components/BillingAndClientsView').then((m) => ({ default: m.BillingAndClientsView }))
);
const TenantTeamAndSupportView = lazy(() =>
  import('./components/TenantTeamAndSupportView').then((m) => ({ default: m.TenantTeamAndSupportView }))
);
const LegalDocumentPage = lazy(() =>
  import('./components/LegalAndStatusPages').then((m) => ({ default: m.LegalDocumentPage }))
);
const SystemStatusPage = lazy(() =>
  import('./components/LegalAndStatusPages').then((m) => ({ default: m.SystemStatusPage }))
);

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

class WorkspaceErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, message: error.message || 'Beklenmeyen arayüz hatası.' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="panel" style={{ margin: 24, padding: 24 }}>
          <div className="alert danger">
            <strong>Görünüm Hatası Yakalandı:</strong> {this.state.message}
          </div>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => this.setState({ hasError: false, message: '' })}
          >
            Görünümü Yenile
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

const TAB_TO_PATH: Record<ActiveTab, string> = {
  landing: '/',
  dashboard: '/app/dashboard',
  scanner: '/scanner',
  studio: '/app/studio',
  ledger: '/app/ledger',
  billing: '/app/billing',
  team: '/app/team'
};

function resolveInitialPublicRoute(): {
  tab: ActiveTab;
  legalSlug: LegalDocSlug | null;
  statusPage: boolean;
  verifyHash: string | null;
  supplierToken: string | null;
} {
  if (typeof window === 'undefined') {
    return { tab: 'landing', legalSlug: null, statusPage: false, verifyHash: null, supplierToken: null };
  }
  const p = window.location.pathname || '/';
  const h = window.location.hash || '';

  if (p.startsWith('/upload-evidence/')) {
    return {
      tab: 'landing',
      legalSlug: null,
      statusPage: false,
      verifyHash: null,
      supplierToken: decodeURIComponent(p.slice('/upload-evidence/'.length)).trim() || null
    };
  }
  if (h.startsWith('#/upload-evidence/')) {
    return {
      tab: 'landing',
      legalSlug: null,
      statusPage: false,
      verifyHash: null,
      supplierToken: decodeURIComponent(h.slice('#/upload-evidence/'.length)).trim() || null
    };
  }
  if (p === '/status' || h === '#/status') {
    return { tab: 'landing', legalSlug: null, statusPage: true, verifyHash: null, supplierToken: null };
  }
  if (p.startsWith('/legal/')) {
    const slug = p.slice('/legal/'.length).trim() as LegalDocSlug;
    if (['kvkk', 'dpa', 'privacy', 'msa-sla', 'etk'].includes(slug)) {
      return { tab: 'landing', legalSlug: slug, statusPage: false, verifyHash: null, supplierToken: null };
    }
  }
  if (p.startsWith('/verify/') || h.startsWith('#/verify/')) {
    const raw = p.startsWith('/verify/') ? p.slice('/verify/'.length) : h.slice('#/verify/'.length);
    return {
      tab: 'ledger',
      legalSlug: null,
      statusPage: false,
      verifyHash: decodeURIComponent(raw).trim() || null,
      supplierToken: null
    };
  }
  if (p === '/scanner') return { tab: 'scanner', legalSlug: null, statusPage: false, verifyHash: null, supplierToken: null };
  if (p === '/app/dashboard') return { tab: 'dashboard', legalSlug: null, statusPage: false, verifyHash: null, supplierToken: null };
  if (p === '/app/studio') return { tab: 'studio', legalSlug: null, statusPage: false, verifyHash: null, supplierToken: null };
  if (p === '/app/ledger') return { tab: 'ledger', legalSlug: null, statusPage: false, verifyHash: null, supplierToken: null };
  if (p === '/app/billing') return { tab: 'billing', legalSlug: null, statusPage: false, verifyHash: null, supplierToken: null };
  if (p === '/app/team') return { tab: 'team', legalSlug: null, statusPage: false, verifyHash: null, supplierToken: null };
  return { tab: 'landing', legalSlug: null, statusPage: false, verifyHash: null, supplierToken: null };
}

export default function App() {
  const initialRoute = resolveInitialPublicRoute();
  const [activeTab, setActiveTabState] = useState<ActiveTab>(initialRoute.tab);
  const [activeLegalSlug, setActiveLegalSlug] = useState<LegalDocSlug | null>(initialRoute.legalSlug);
  const [showStatusPage, setShowStatusPage] = useState<boolean>(initialRoute.statusPage);
  const [mobileRailOpen, setMobileRailOpen] = useState(false);

  const [theme, setTheme] = useState<StudioTheme>(() => {
    const saved = typeof window !== 'undefined' ? localStorage.getItem('cc_studio_theme') : null;
    return saved === 'light' ? 'light' : 'dark';
  });
  const [tenant, setTenant] = useState<TenantProfile | null>(null);
  const [userEmail, setUserEmail] = useState<string | undefined>(undefined);
  const [userRole, setUserRole] = useState<string | undefined>(undefined);
  const [userPermissions, setUserPermissions] = useState<string[]>([]);
  const [emailVerified, setEmailVerified] = useState<boolean>(true);
  const [mustAcceptLegal, setMustAcceptLegal] = useState<boolean>(false);
  const [legalCheck1, setLegalCheck1] = useState(false);
  const [legalCheck2, setLegalCheck2] = useState(false);
  const [pendingPostAuthTab, setPendingPostAuthTab] = useState<ActiveTab | null>(null);

  const [deepLinkVerifyHash, setDeepLinkVerifyHash] = useState<string | null>(initialRoute.verifyHash);
  const [authInitialMode, setAuthInitialMode] = useState<'register' | 'login' | 'invite' | 'forgot' | 'reset'>('register');
  const [authResetToken, setAuthResetToken] = useState<string>('');
  const [supplierUploadToken, setSupplierUploadToken] = useState<string | null>(initialRoute.supplierToken);
  const [globalNotice, setGlobalNotice] = useState<string | null>(null);
  const [clients, setClients] = useState<ConsultantClient[]>([]);
  const [activeDraft, setActiveDraft] = useState<CompiledDraftSummary | null>(null);
  const [scannerSeedVector, setScannerSeedVector] = useState<Partial<ProductParameterVector> | null>(null);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [showClickwrapModal, setShowClickwrapModal] = useState(false);
  const [dbEngineLabel, setDbEngineLabel] = useState('POSTGRESQL RLS');
  const [ruleCount, setRuleCount] = useState<number | undefined>(undefined);
  const [isAirGapped, setIsAirGapped] = useState(isTauriRuntime());

  function navigateTab(nextTab: ActiveTab) {
    setActiveLegalSlug(null);
    setShowStatusPage(false);
    setActiveTabState(nextTab);
    if (typeof window !== 'undefined' && window.location.protocol.startsWith('http')) {
      const targetPath = TAB_TO_PATH[nextTab];
      if (window.location.pathname !== targetPath) {
        window.history.pushState({}, document.title, targetPath);
      }
    }
  }

  function navigateLegal(slug: LegalDocSlug) {
    setShowStatusPage(false);
    setActiveLegalSlug(slug);
    if (typeof window !== 'undefined' && window.location.protocol.startsWith('http')) {
      window.history.pushState({}, document.title, `/legal/${slug}`);
    }
  }

  function navigateStatus() {
    setActiveLegalSlug(null);
    setShowStatusPage(true);
    if (typeof window !== 'undefined' && window.location.protocol.startsWith('http')) {
      window.history.pushState({}, document.title, '/status');
    }
  }

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('cc_studio_theme', theme);
  }, [theme]);

  useEffect(() => {
    // Capture UTM parameters on first landing for PLG attribution
    try {
      const qs = new URLSearchParams(window.location.search);
      const utmSource = qs.get('utm_source');
      const utmMedium = qs.get('utm_medium');
      const utmCampaign = qs.get('utm_campaign');
      if (utmSource || utmMedium || utmCampaign) {
        sessionStorage.setItem(
          'isohaccp_utm',
          JSON.stringify({
            utmSource: utmSource || undefined,
            utmMedium: utmMedium || undefined,
            utmCampaign: utmCampaign || undefined
          })
        );
      }
    } catch {
      // ignore
    }

    apiClient
      .getHealth()
      .then((h) => {
        if (h.engine) setDbEngineLabel(h.engine);
        if (typeof h.ruleCount === 'number') setRuleCount(h.ruleCount);
      })
      .catch(() => {});

    if (isTauriRuntime()) {
      invokeTauriIfAvailable<{ air_gapped: boolean }>('get_airgapped_status')
        .then((res) => {
          if (res?.air_gapped) setIsAirGapped(true);
        })
        .catch(() => {});
    }

    const params = new URLSearchParams(window.location.search);
    const billingStatus = params.get('billing');
    const billingPlan = params.get('plan');
    if (billingStatus === 'success') {
      navigateTab('billing');
      setGlobalNotice(
        billingPlan
          ? `Ödeme işlemi onaylandı (${billingPlan}). Kredi bakiyeniz ve faturalama defteriniz güncellendi.`
          : 'Ödeme işlemi onaylandı ve kredi bakiyeniz güncellendi.'
      );
    } else if (billingStatus === 'cancelled') {
      navigateTab('billing');
      setGlobalNotice('Ödeme işlemi kullanıcı tarafından iptal edildi.');
    }

    apiClient
      .getMe()
      .then((me) => {
        setTenant(me.tenant);
        setUserEmail(me.user.email);
        setUserRole(me.user.role);
        setEmailVerified(me.user.emailVerified ?? true);
        setMustAcceptLegal(Boolean(me.user.mustAcceptLegal));
        setUserPermissions(me.user.permissions ?? []);
        return apiClient.getClients().catch(() => ({ clients: [] }));
      })
      .then((c) => setClients(c.clients))
      .catch(() => {
        apiClient.setToken(null);
      });

    const syncRoute = () => {
      const h = window.location.hash || '';
      if (h.startsWith('#/verify-email/')) {
        const tok = decodeURIComponent(h.slice('#/verify-email/'.length)).trim();
        if (tok) {
          apiClient
            .verifyEmail(tok)
            .then((r) => {
              setEmailVerified(true);
              setGlobalNotice(r.message);
            })
            .catch((e) => setGlobalNotice(e instanceof Error ? e.message : String(e)));
        }
        return;
      }
      if (h.startsWith('#/reset-password/')) {
        const tok = decodeURIComponent(h.slice('#/reset-password/'.length)).trim();
        if (tok) {
          setAuthResetToken(tok);
          setAuthInitialMode('reset');
          setShowAuthModal(true);
        }
        return;
      }
      const next = resolveInitialPublicRoute();
      setActiveLegalSlug(next.legalSlug);
      setShowStatusPage(next.statusPage);
      setSupplierUploadToken(next.supplierToken);
      if (next.verifyHash) setDeepLinkVerifyHash(next.verifyHash);
      if (!next.legalSlug && !next.statusPage && !next.supplierToken) {
        setActiveTabState(next.tab);
      }
    };

    syncRoute();
    window.addEventListener('hashchange', syncRoute);
    window.addEventListener('popstate', syncRoute);
    return () => {
      window.removeEventListener('hashchange', syncRoute);
      window.removeEventListener('popstate', syncRoute);
    };
  }, []);

  function handleAuthenticated(session: AuthSession) {
    setTenant(session.tenant);
    setUserEmail(session.user.email);
    setUserRole(session.user.role);
    setEmailVerified(session.user.emailVerified ?? true);
    setMustAcceptLegal(Boolean(session.user.mustAcceptLegal));
    setUserPermissions(session.user.permissions ?? []);
    setAuthInitialMode('register');
    setShowAuthModal(false);
    if (pendingPostAuthTab) {
      navigateTab(pendingPostAuthTab);
      setPendingPostAuthTab(null);
    }
    apiClient
      .getClients()
      .then((c) => setClients(c.clients))
      .catch(() => {});
  }

  function handleLogout() {
    void apiClient.logout().catch(() => {});
    setTenant(null);
    setUserEmail(undefined);
    setUserRole(undefined);
    setEmailVerified(true);
    setMustAcceptLegal(false);
    setUserPermissions([]);
    setClients([]);
    setActiveDraft(null);
  }

  function handleOpenDraftInStudio(draft: CompiledDraftSummary) {
    setScannerSeedVector(null);
    setActiveDraft(draft);
    navigateTab('studio');
  }

  function handleTransferFromScanner(inferredPatch?: Partial<ProductParameterVector>) {
    setActiveDraft(null);
    setScannerSeedVector(inferredPatch ?? null);
    if (!tenant) {
      setPendingPostAuthTab('studio');
      setShowAuthModal(true);
    } else {
      navigateTab('studio');
    }
  }

  const lazyFallback = (
    <div className="panel" style={{ padding: 24, margin: 16 }}>
      <div className="mono-label">Modül yükleniyor...</div>
    </div>
  );

  return (
    <WorkspaceErrorBoundary>
      {globalNotice ? (
        <div
          className="alert ok"
          role="status"
          style={{
            margin: 0,
            borderRadius: 0,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 12,
            padding: '10px 18px',
            position: 'sticky',
            top: 0,
            zIndex: 90
          }}
        >
          <span>{globalNotice}</span>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => setGlobalNotice(null)}
          >
            Kapat
          </button>
        </div>
      ) : null}

      {supplierUploadToken ? (
        <SupplierUploadPortalView
          token={supplierUploadToken}
          onExitPortal={() => {
            setSupplierUploadToken(null);
            navigateTab('landing');
          }}
        />
      ) : activeLegalSlug ? (
        <Suspense fallback={lazyFallback}>
          <LegalDocumentPage
            slug={activeLegalSlug}
            onSelectLegal={navigateLegal}
            onNavigateHome={() => navigateTab('landing')}
          />
        </Suspense>
      ) : showStatusPage ? (
        <Suspense fallback={lazyFallback}>
          <SystemStatusPage onNavigateHome={() => navigateTab('landing')} />
        </Suspense>
      ) : activeTab === 'landing' ? (
        <Suspense fallback={lazyFallback}>
          <LandingShowcaseView
            theme={theme}
            onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
            tenant={tenant}
            onEnterStudio={(tab = 'studio') => navigateTab(tab)}
            onOpenPresetInStudio={handleTransferFromScanner}
            onOpenAuth={() => setShowAuthModal(true)}
            onOpenLegal={navigateLegal}
            onOpenStatus={navigateStatus}
          />
        </Suspense>
      ) : (
        <div className="studio-shell">
          <CommandRail
            activeTab={activeTab}
            onSelectTab={navigateTab}
            mobileOpen={mobileRailOpen}
            onCloseMobile={() => setMobileRailOpen(false)}
          />

          <div className="workspace-column">
            <TelemetryBar
              activeTab={activeTab}
              theme={theme}
              onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
              tenant={tenant}
              userEmail={userEmail}
              userRole={userRole}
              dbEngineLabel={dbEngineLabel}
              isAirGapped={isAirGapped}
              ruleCount={ruleCount}
              onOpenAuth={() => setShowAuthModal(true)}
              onLogout={handleLogout}
              onToggleMobileRail={() => setMobileRailOpen((p) => !p)}
            />

            <main className="main-container">
              {tenant && !emailVerified ? (
                <div
                  className="alert warn"
                  style={{
                    marginBottom: 14,
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 12,
                    flexWrap: 'wrap'
                  }}
                >
                  <span>
                    <strong>E-Posta Doğrulaması Bekleniyor:</strong> Kurumsal adresinize (<code>{userEmail}</code>) gönderilen doğrulama bağlantısını onaylayın.
                  </span>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => {
                      apiClient
                        .resendVerification()
                        .then((r) => setGlobalNotice(r.message))
                        .catch((e) => setGlobalNotice(e instanceof Error ? e.message : String(e)));
                    }}
                  >
                    Doğrulama Bağlantısını Tekrar Gönder
                  </button>
                </div>
              ) : null}

              {activeTab === 'dashboard' ? (
                <ExecutiveDashboardView
                  tenant={tenant}
                  clients={clients}
                  onLaunchStudio={() => navigateTab('studio')}
                  onLaunchScanner={() => navigateTab('scanner')}
                  onOpenDraftInStudio={handleOpenDraftInStudio}
                  onRequireAuth={() => setShowAuthModal(true)}
                />
              ) : null}

              {activeTab === 'scanner' ? (
                <PlgScannerView
                  isAuthenticated={tenant !== null}
                  onTransferToStudio={handleTransferFromScanner}
                  onRequireAuth={() => {
                    setPendingPostAuthTab('studio');
                    setShowAuthModal(true);
                  }}
                />
              ) : null}

              {activeTab === 'studio' ? (
                <Suspense fallback={lazyFallback}>
                  <CompilerStudioView
                    theme={theme}
                    tenant={tenant}
                    clients={clients}
                    userPermissions={userPermissions}
                    scannerSeedVector={scannerSeedVector}
                    onRequireAuth={() => setShowAuthModal(true)}
                    onGoToBilling={() => navigateTab('billing')}
                    onTenantCreditsUpdated={(credits, tier) =>
                      setTenant((prev) => (prev ? { ...prev, draftCredits: credits, subscriptionTier: tier } : prev))
                    }
                    activeDraft={activeDraft}
                    onDraftCompiled={(draft) => setActiveDraft(draft)}
                    onOpenClickwrap={() => setShowClickwrapModal(true)}
                  />
                </Suspense>
              ) : null}

              {activeTab === 'ledger' ? (
                <Suspense fallback={lazyFallback}>
                  <AuditLedgerView
                    isAuthenticated={tenant !== null}
                    initialVerifyHash={deepLinkVerifyHash}
                    onRequireAuth={() => setShowAuthModal(true)}
                  />
                </Suspense>
              ) : null}

              {activeTab === 'billing' ? (
                <Suspense fallback={lazyFallback}>
                  <BillingAndClientsView
                    tenant={tenant}
                    clients={clients}
                    userPermissions={userPermissions}
                    onRequireAuth={() => setShowAuthModal(true)}
                    onTenantUpdated={(t) => setTenant(t)}
                    onClientsUpdated={(c) => setClients(c)}
                  />
                </Suspense>
              ) : null}

              {activeTab === 'team' ? (
                <Suspense fallback={lazyFallback}>
                  <TenantTeamAndSupportView
                    tenant={tenant}
                    userRole={userRole}
                    userPermissions={userPermissions}
                    onRequireAuth={() => setShowAuthModal(true)}
                    onSessionRevoked={() => {
                      handleLogout();
                      setGlobalNotice('Tüm cihazlardaki JWT oturumlarınız güvenlik gerekçesiyle iptal edildi.');
                    }}
                  />
                </Suspense>
              ) : null}
            </main>

            <footer className="footer-bar">
              <span className="mono-label">
                DETERMİNİSTİK UYUMLULUK DERLEYİCİSİ · 7223 S.K. &amp; TBK M.115–116 HUKUKİ KALKAN
              </span>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => navigateLegal('kvkk')}>KVKK</button>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => navigateLegal('msa-sla')}>MSA/SLA</button>
                <button type="button" className="btn btn-secondary btn-sm" onClick={navigateStatus}>Sistem Durumu</button>
              </div>
            </footer>
          </div>
        </div>
      )}

      {showAuthModal ? (
        <AuthModalOrView
          initialMode={authInitialMode}
          initialResetToken={authResetToken}
          onAuthenticated={handleAuthenticated}
          onClose={() => setShowAuthModal(false)}
        />
      ) : null}

      {tenant && mustAcceptLegal ? (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="B2B Kullanıcı Hukuki Onayı">
          <div className="modal-card">
            <h2 style={{ marginBottom: 8 }}>İlk Giriş Hukuki Onayı (TTK m.18 &amp; TBK m.115–116)</h2>
            <p style={{ fontSize: 13, color: 'var(--ink2)', marginBottom: 14 }}>
              Kurumsal hesabınıza doğrudan tanımlanan kullanıcı olarak devam etmeden önce B2B sorumluluk sınırlarını onaylayın.
            </p>
            <label className="check-row">
              <input type="checkbox" checked={legalCheck1} onChange={(e) => setLegalCheck1(e.target.checked)} />
              <span><strong>TTK m.18/2:</strong> İmalatçı sorumluluğunun münhasıran firmamıza ait olduğunu kabul ederim.</span>
            </label>
            <label className="check-row">
              <input type="checkbox" checked={legalCheck2} onChange={(e) => setLegalCheck2(e.target.checked)} />
              <span><strong>TBK m.115–116:</strong> Ağır kusur/kasıt hariç sorumluluk sınırlarını onaylıyorum.</span>
            </label>
            <button
              type="button"
              className="btn btn-primary"
              disabled={!legalCheck1 || !legalCheck2}
              onClick={async () => {
                await apiClient.acceptLegal(true, true);
                setMustAcceptLegal(false);
                setGlobalNotice('Kurumsal B2B hukuki onayınız kaydedildi.');
              }}
            >
              Onayla ve Devam Et
            </button>
          </div>
        </div>
      ) : null}

      {showClickwrapModal && activeDraft && tenant ? (
        <ClickwrapSignModal
          draft={activeDraft}
          tenantVkn={tenant.vkn}
          onSigned={(updatedDraft) => setActiveDraft(updatedDraft)}
          onClose={() => setShowClickwrapModal(false)}
        />
      ) : null}
    </WorkspaceErrorBoundary>
  );
}
