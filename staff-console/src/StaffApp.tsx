import { useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BookOpen,
  Building2,
  CheckCircle2,
  Database,
  KeyRound,
  LifeBuoy,
  LogOut,
  Moon,
  RefreshCw,
  Scale,
  ShieldCheck,
  Sun,
  TrendingUp,
  UserPlus,
  Users
} from 'lucide-react';
import {
  staffClient,
  type BiSummaryResponse,
  type OjeuImpactResponse,
  type OjeuQueueResponse,
  type StaffAuditEntry,
  type StaffCustomerDetail,
  type StaffCustomerSummary,
  type StaffOverviewResponse,
  type StaffProfile,
  type StaffRoleItem,
  type StaffRulesResponse,
  type StaffTicketItem,
  type StaffUserItem
} from './api/staffClient';
import { CustomerInspectorPanel } from './components/CustomerInspectorPanel';

type StaffTab = 'overview' | 'customers' | 'tickets' | 'staff' | 'rules' | 'ojeu_queue' | 'audit';

export function StaffApp() {
  const [theme, setTheme] = useState<'dark' | 'light'>(() =>
    localStorage.getItem('cc_staff_theme') === 'light' ? 'light' : 'dark'
  );
  const [staff, setStaff] = useState<StaffProfile | null>(null);
  const [dbEngines, setDbEngines] = useState<{ staffDbEngine: string; customerDbEngine: string }>({
    staffDbEngine: 'pglite-postgres-16',
    customerDbEngine: 'pglite-postgres-16'
  });

  const [loginEmail, setLoginEmail] = useState(
    import.meta.env.DEV ? 'admin@isohaccp-internal.local' : ''
  );
  const [loginPassword, setLoginPassword] = useState('');
  const [loginTotp, setLoginTotp] = useState('');
  const [needsTotp, setNeedsTotp] = useState(false);
  const [authErr, setAuthErr] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);

  const [setup2faData, setSetup2faData] = useState<{
    secret: string;
    otpauthUri: string;
    qrSvg: string;
  } | null>(null);
  const [totpConfirmCode, setTotpConfirmCode] = useState('');
  const [disablePass, setDisablePass] = useState('');
  const [disableOtp, setDisableOtp] = useState('');

  const [activeTab, setActiveTab] = useState<StaffTab>('overview');
  const [tabLoading, setTabLoading] = useState(false);
  const [overview, setOverview] = useState<StaffOverviewResponse | null>(null);
  const [biSummary, setBiSummary] = useState<BiSummaryResponse | null>(null);
  const [customers, setCustomers] = useState<StaffCustomerSummary[]>([]);
  const [customerSearch, setCustomerSearch] = useState('');
  const [customerFilter, setCustomerFilter] = useState<'all' | 'at_risk' | 'needs_review' | 'inactive' | 'paid'>('all');
  const [selectedTenantId, setSelectedTenantId] = useState<string | null>(null);
  const [customerDetail, setCustomerDetail] = useState<StaffCustomerDetail | null>(null);
  const [tickets, setTickets] = useState<StaffTicketItem[]>([]);
  const [ticketReplyDrafts, setTicketReplyDrafts] = useState<Record<string, string>>({});
  const [staffUsers, setStaffUsers] = useState<StaffUserItem[]>([]);
  const [staffRoles, setStaffRoles] = useState<StaffRoleItem[]>([]);
  const [rulesData, setRulesData] = useState<StaffRulesResponse | null>(null);
  const [ojeuQueue, setOjeuQueue] = useState<OjeuQueueResponse | null>(null);
  const [ojeuImpacts, setOjeuImpacts] = useState<Record<string, OjeuImpactResponse>>({});
  const [ojeuConfirmItemId, setOjeuConfirmItemId] = useState<string | null>(null);
  const [ojeuBusy, setOjeuBusy] = useState(false);
  const [ojeuReviewNotes, setOjeuReviewNotes] = useState<Record<string, string>>({});
  const [ruleSearch, setRuleSearch] = useState('');
  const [ruleDomainFilter, setRuleDomainFilter] = useState<string>('all');
  const [auditEntries, setAuditEntries] = useState<StaffAuditEntry[]>([]);
  const [auditVerifyResult, setAuditVerifyResult] = useState<{ valid: boolean; text: string } | null>(null);
  const [pwdModalOpen, setPwdModalOpen] = useState(false);
  const [curStaffPwd, setCurStaffPwd] = useState('');
  const [newStaffPwd, setNewStaffPwd] = useState('');

  const [newStaffEmail, setNewStaffEmail] = useState('');
  const [newStaffName, setNewStaffName] = useState('');
  const [newStaffDept, setNewStaffDept] = useState('Uyumluluk & Destek');
  const [newStaffRole, setNewStaffRole] = useState('staff_compliance_engineer');
  const [newStaffPassword, setNewStaffPassword] = useState('');
  const [globalErr, setGlobalErr] = useState<string | null>(null);
  const [globalMsg, setGlobalMsg] = useState<string | null>(null);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('cc_staff_theme', theme);
  }, [theme]);

  useEffect(() => {
    staffClient
      .getMe()
      .then((res) => {
        setStaff(res.staff);
        setDbEngines(res.databases);
        if (res.staff.twoFactorEnforcementRequired) {
          setActiveTab('staff');
          setGlobalErr('Zorunlu 2FA politikası aktif: Diğer sekmeleri açmadan önce TOTP 2FA kurulumunu tamamlayın.');
        }
      })
      .catch(() => {
        setStaff(null);
      });
  }, []);

  async function loadTabData(tab: StaffTab, currentStaff: StaffProfile) {
    if (!currentStaff.twoFactorEnforcementRequired || currentStaff.totpEnabled) {
      setGlobalErr(null);
    }
    setTabLoading(true);
    try {
      const rolesRes = await staffClient.getRoles();
      setStaffRoles(rolesRes.roles);

      if (tab === 'overview' && currentStaff.permissions.includes('staff.overview.read')) {
        const [ov, bi] = await Promise.all([
          staffClient.getOverview(),
          currentStaff.permissions.includes('staff.analytics.read')
            ? staffClient.getBiSummary().catch(() => null)
            : Promise.resolve(null)
        ]);
        setOverview(ov);
        setBiSummary(bi);
      } else if (tab === 'customers' && currentStaff.permissions.includes('staff.customers.read')) {
        const res = await staffClient.getCustomers({ filter: customerFilter });
        setCustomers(res.customers);
        const targetId = selectedTenantId || res.customers[0]?.id || null;
        if (targetId) {
          setSelectedTenantId(targetId);
          setCustomerDetail(await staffClient.getCustomerDetail(targetId));
        }
      } else if (tab === 'tickets' && currentStaff.permissions.includes('staff.tickets.manage')) {
        const res = await staffClient.listStaffTickets();
        setTickets(res.tickets);
      } else if (tab === 'staff' && currentStaff.permissions.includes('staff.users.read')) {
        const res = await staffClient.getStaffUsers();
        setStaffUsers(res.staffUsers);
      } else if (tab === 'rules' && currentStaff.permissions.includes('staff.rules.read')) {
        setRulesData(await staffClient.getRules());
      } else if (tab === 'ojeu_queue' && currentStaff.permissions.includes('staff.rules.read')) {
        setOjeuQueue(await staffClient.getOjeuQueue());
      } else if (tab === 'audit' && currentStaff.permissions.includes('staff.audit.read')) {
        const res = await staffClient.getAuditLedger();
        setAuditEntries(res.entries);
      }
    } catch (e) {
      setGlobalErr(e instanceof Error ? e.message : String(e));
    } finally {
      setTabLoading(false);
    }
  }

  useEffect(() => {
    if (staff) {
      void loadTabData(activeTab, staff);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [staff, activeTab]);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setAuthErr(null);
    setAuthBusy(true);
    try {
      const res = await staffClient.login(loginEmail, loginPassword, loginTotp);
      setStaff(res.staff);
      setNeedsTotp(false);
      setLoginTotp('');
      const me = await staffClient.getMe();
      setDbEngines(me.databases);
      if (me.staff.twoFactorEnforcementRequired) {
        setActiveTab('staff');
        setGlobalErr('Zorunlu 2FA politikası aktif: Diğer sekmeleri açmadan önce TOTP 2FA kurulumunu tamamlayın.');
      }
    } catch (e) {
      const typed = e as Error & { code?: string };
      if (typed.code === 'TOTP_REQUIRED' || typed.code === 'INVALID_TOTP') {
        setNeedsTotp(true);
      }
      setAuthErr(typed.message);
    } finally {
      setAuthBusy(false);
    }
  }

  async function handleStart2faSetup() {
    setGlobalErr(null);
    setGlobalMsg(null);
    try {
      const res = await staffClient.setup2fa();
      setSetup2faData(res);
    } catch (e) {
      setGlobalErr(e instanceof Error ? e.message : String(e));
    }
  }

  async function handleConfirm2fa(e: React.FormEvent) {
    e.preventDefault();
    setGlobalErr(null);
    setGlobalMsg(null);
    try {
      await staffClient.enable2fa(totpConfirmCode);
      setStaff((prev) =>
        prev ? { ...prev, totpEnabled: true, twoFactorEnforcementRequired: false } : prev
      );
      setSetup2faData(null);
      setTotpConfirmCode('');
      setGlobalErr(null);
      setGlobalMsg('RFC 6238 TOTP 2FA hesabınızda etkinleştirildi ve staff_audit_ledger defterine yazıldı.');
    } catch (e) {
      setGlobalErr(e instanceof Error ? e.message : String(e));
    }
  }

  async function handleDisable2fa(e: React.FormEvent) {
    e.preventDefault();
    setGlobalErr(null);
    setGlobalMsg(null);
    try {
      await staffClient.disable2fa(disablePass, disableOtp);
      const me = await staffClient.getMe();
      setStaff(me.staff);
      if (me.staff.twoFactorEnforcementRequired) {
        setActiveTab('staff');
      }
      setDisablePass('');
      setDisableOtp('');
      setGlobalMsg('TOTP 2FA devre dışı bırakıldı.');
    } catch (e) {
      setGlobalErr(e instanceof Error ? e.message : String(e));
    }
  }

  async function handleLogout() {
    await staffClient.logout();
    setStaff(null);
    setOverview(null);
    setCustomers([]);
    setCustomerSearch('');
    setSelectedTenantId(null);
    setCustomerDetail(null);
    setStaffUsers([]);
    setRulesData(null);
    setAuditEntries([]);
    setSetup2faData(null);
    setAuditVerifyResult(null);
    setGlobalErr(null);
    setGlobalMsg(null);
  }

  async function handleSelectCustomer(tenantId: string) {
    setSelectedTenantId(tenantId);
    try {
      const [listRes, det] = await Promise.all([
        staffClient.getCustomers(),
        staffClient.getCustomerDetail(tenantId)
      ]);
      setCustomers(listRes.customers);
      setCustomerDetail(det);
    } catch (e) {
      setGlobalErr(e instanceof Error ? e.message : String(e));
    }
  }

  async function handleCreateStaffUser(e: React.FormEvent) {
    e.preventDefault();
    setGlobalErr(null);
    setGlobalMsg(null);
    try {
      const res = await staffClient.createStaffUser({
        email: newStaffEmail,
        password: newStaffPassword,
        fullName: newStaffName,
        department: newStaffDept,
        role: newStaffRole
      });
      setGlobalMsg(`Yeni çalışan oluşturuldu: ${res.staffUser.email} (${res.staffUser.role})`);
      setNewStaffEmail('');
      setNewStaffName('');
      setNewStaffPassword('');
      if (staff) await loadTabData('staff', staff);
    } catch (e) {
      setGlobalErr(e instanceof Error ? e.message : String(e));
    }
  }

  async function handleUpdateStaffUser(id: string, patch: { role?: string; isActive?: boolean }) {
    setGlobalErr(null);
    setGlobalMsg(null);
    try {
      await staffClient.updateStaffUser(id, patch);
      setGlobalMsg('Çalışan rol/durum bilgisi staff_db üzerinde güncellendi.');
      if (staff) await loadTabData('staff', staff);
    } catch (e) {
      setGlobalErr(e instanceof Error ? e.message : String(e));
    }
  }

  async function handleVerifyStaffLedger() {
    try {
      const res = await staffClient.verifyAuditLedger();
      setAuditVerifyResult({
        valid: res.valid,
        text: res.valid
          ? `DOĞRULANDI (${res.totalRecords} kayıt · ${res.engine} zinciri %100 bütün)`
          : `ZİNCİR HATASI: ${res.reason}`
      });
    } catch (e) {
      setGlobalErr(e instanceof Error ? e.message : String(e));
    }
  }

  if (!staff) {
    return (
      <div className="staff-auth-shell">
        <form className="staff-auth-card" onSubmit={handleLogin}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span className="pill accent">INTERNAL STAFF CONTROL PLANE · :5174</span>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => setTheme((p) => (p === 'dark' ? 'light' : 'dark'))}
            >
              {theme === 'dark' ? <Sun size={12} /> : <Moon size={12} />}
              <span>{theme === 'dark' ? 'Dark Ops' : 'Light'}</span>
            </button>
          </div>
          <div>
            <h1>ISOHACCP İç Operasyon Girişi</h1>
            <p style={{ color: 'var(--ink2)', fontSize: 13, marginTop: 4 }}>
              Fiziksel olarak izole <code>staff_db</code> kimlik doğrulama düzlemi. Müşteri hesapları bu panele giriş yapamaz.
            </p>
          </div>
          {authErr ? <div className="alert danger">{authErr}</div> : null}
          <div className="field">
            <label htmlFor="staff-email">Personel E-Posta</label>
            <input
              id="staff-email"
              type="email"
              required
              value={loginEmail}
              onChange={(e) => setLoginEmail(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="staff-password">Personel Parolası</label>
            <input
              id="staff-password"
              type="password"
              required
              value={loginPassword}
              onChange={(e) => setLoginPassword(e.target.value)}
              placeholder="••••••••"
            />
          </div>
          {needsTotp ? (
            <div className="field">
              <label htmlFor="staff-totp">2FA Authenticator Kodu (6 Hane)</label>
              <input
                id="staff-totp"
                type="text"
                inputMode="numeric"
                pattern="\d{6}"
                maxLength={6}
                required
                value={loginTotp}
                onChange={(e) => setLoginTotp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="123456"
              />
            </div>
          ) : null}
          <button type="submit" className="btn btn-primary" disabled={authBusy}>
            <ShieldCheck size={14} />
            <span>{authBusy ? 'Doğrulanıyor...' : 'İç Konsola Giriş Yap'}</span>
          </button>
          {import.meta.env.DEV ? (
            <div className="mono-label">
              YEREL GELİŞTİRME SEED HESABI: admin@isohaccp-internal.local
            </div>
          ) : null}
        </form>
      </div>
    );
  }

  const canManageStaffUsers = staff.permissions.includes('staff.users.manage');
  const is2faLocked = Boolean(staff.twoFactorEnforcementRequired && !staff.totpEnabled);

  return (
    <div className="ops-shell">
      <aside className="ops-rail">
        <div>
          <div className="ops-brand">
            <div className="mono-label" style={{ color: 'var(--accent)' }}>ÇİFT VERİTABANI · İZOLE KONSOL</div>
            <div className="ops-brand-title">ISOHACCP OPS</div>
            <div className="mono-label">PORT :5174 · STAFF REALM</div>
          </div>

          <nav className="ops-nav">
            <button
              type="button"
              className={`ops-nav-btn ${activeTab === 'overview' ? 'active' : ''}`}
              disabled={is2faLocked}
              onClick={() => !is2faLocked && setActiveTab('overview')}
            >
              <Activity size={15} />
              <span>00 · Operasyon Özeti</span>
            </button>
            <button
              type="button"
              className={`ops-nav-btn ${activeTab === 'customers' ? 'active' : ''}`}
              disabled={is2faLocked}
              onClick={() => !is2faLocked && setActiveTab('customers')}
            >
              <Building2 size={15} />
              <span>01 · Müşteriler &amp; Destek İzni</span>
            </button>
            <button
              type="button"
              className={`ops-nav-btn ${activeTab === 'staff' ? 'active' : ''}`}
              onClick={() => setActiveTab('staff')}
            >
              <Users size={15} />
              <span>02 · Çalışanlar &amp; RBAC</span>
            </button>
            <button
              type="button"
              className={`ops-nav-btn ${activeTab === 'rules' ? 'active' : ''}`}
              disabled={is2faLocked}
              onClick={() => !is2faLocked && setActiveTab('rules')}
            >
              <BookOpen size={15} />
              <span>03 · Kural Motoru ({overview?.metrics.ruleCount ?? rulesData?.rulePack.ruleCount ?? 233} AST)</span>
            </button>
            <button
              type="button"
              className={`ops-nav-btn ${activeTab === 'ojeu_queue' ? 'active' : ''}`}
              disabled={is2faLocked}
              onClick={() => !is2faLocked && setActiveTab('ojeu_queue')}
            >
              <Scale size={15} />
              <span>04 · Mevzuat Güncelleme Kuyruğu</span>
            </button>
            <button
              type="button"
              className={`ops-nav-btn ${activeTab === 'audit' ? 'active' : ''}`}
              disabled={is2faLocked}
              onClick={() => !is2faLocked && setActiveTab('audit')}
            >
              <ShieldCheck size={15} />
              <span>05 · İç SHA-256 Defter</span>
            </button>
            <button
              type="button"
              className={`ops-nav-btn ${activeTab === 'tickets' ? 'active' : ''}`}
              disabled={is2faLocked || !staff.permissions.includes('staff.tickets.manage')}
              onClick={() => !is2faLocked && setActiveTab('tickets')}
            >
              <LifeBuoy size={15} />
              <span>06 · Destek Kuyruğu ({overview?.metrics.openTicketsCount ?? tickets.length})</span>
            </button>
          </nav>
        </div>

        <div style={{ borderTop: '1px solid var(--hair)', paddingTop: 12 }}>
          <div className="mono-label">STAFF DB: {dbEngines.staffDbEngine}</div>
          <div className="mono-label">CUSTOMER DB: {dbEngines.customerDbEngine}</div>
          <div className="mono-label" style={{ color: 'var(--ok)', marginTop: 4 }}>
            MOD 1 / MOD 2 GİZLİLİK KALKANI AKTİF
          </div>
        </div>
      </aside>

      <div className="ops-workspace">
        <header className="ops-topbar">
          <div className="ops-topbar-group">
            <span className="pill accent">STAFF REALM: {staff.role.toUpperCase()}</span>
            <span className="pill ok">
              <Database size={11} />
              <span>staff_db + customer_db İZOLE</span>
            </span>
          </div>
          <div className="ops-topbar-group">
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => setPwdModalOpen(true)}
            >
              <KeyRound size={12} />
              <span>Parola</span>
            </button>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => setTheme((p) => (p === 'dark' ? 'light' : 'dark'))}
            >
              {theme === 'dark' ? <Sun size={12} /> : <Moon size={12} />}
              <span>{theme === 'dark' ? 'Dark Ops' : 'Light Paper'}</span>
            </button>
            <span className="mono">{staff.fullName} ({staff.email})</span>
            <button type="button" className="btn btn-danger btn-sm" onClick={handleLogout}>
              <LogOut size={12} />
              <span>Çıkış</span>
            </button>
          </div>
        </header>

        <main className="ops-main">
          {is2faLocked ? (
            <div className="alert danger">
              Zorunlu 2FA politikası (<code>ENFORCE_STAFF_2FA=true</code>) aktif: Operasyon sekmelerine geçmeden önce aşağıdan RFC 6238 TOTP kurulumunu tamamlayın.
            </div>
          ) : null}
          {globalErr ? <div className="alert danger">{globalErr}</div> : null}
          {globalMsg ? <div className="alert ok">{globalMsg}</div> : null}

          {tabLoading ? (
            <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div className="skeleton-row" />
              <div className="skeleton-row" />
              <div className="skeleton-row" />
            </div>
          ) : null}

          {activeTab === 'overview' && overview ? (
            <>
              <div className="grid-4">
                <div className="card">
                  <div className="mono-label">AKTİF İÇ ÇALIŞAN</div>
                  <div className="kpi-num">
                    {overview.metrics.activeStaffUsers} / {overview.metrics.totalStaffUsers}
                  </div>
                  <div className="mono-label">staff_db ({overview.databases.staffDbEngine})</div>
                </div>
                <div className="card">
                  <div className="mono-label">KAYITLI MÜŞTERİ FİRMA</div>
                  <div className="kpi-num">
                    {overview.metrics.activeTenants} / {overview.metrics.totalTenants}
                  </div>
                  <div className="mono-label">customer_db ({overview.databases.customerDbEngine})</div>
                </div>
                <div className="card">
                  <div className="mono-label">TOPLAM DERLENEN TASLAK</div>
                  <div className="kpi-num">{overview.metrics.totalCompiledDrafts}</div>
                  <div className="mono-label">NEEDS REVIEW: {overview.metrics.needsReviewDraftsCount ?? 0}</div>
                </div>
                <div className="card">
                  <div className="mono-label">AYLIK TEKRARLAYAN GELİR (MRR)</div>
                  <div className="kpi-num">${(overview.metrics.mrrUsd ?? 0).toFixed(0)}</div>
                  <div className="mono-label">ARR: ${(overview.metrics.arrUsd ?? 0).toFixed(0)} · MOD 2: {overview.metrics.activeSupportGrants}</div>
                </div>
              </div>

              {biSummary ? (
                <div className="grid-4">
                  <div className="card">
                    <div className="mono-label">TOPLAM BRÜT TAHSİLAT</div>
                    <div className="kpi-num">${biSummary.totalGrossRevenueUsd.toFixed(2)}</div>
                    <div className="mono-label">KDV DAHİL DEFTER TOPLAMI</div>
                  </div>
                  <div className="card">
                    <div className="mono-label">AÇIK SLA DESTEK TALEBİ</div>
                    <div className="kpi-num">{biSummary.ticketsOpen} / {biSummary.ticketsTotal}</div>
                    <div className="mono-label">SLA UYUMU: %{biSummary.slaCompliancePercent}</div>
                  </div>
                  <div className="card">
                    <div className="mono-label">PLG TARAYICI LEAD HAVUZU</div>
                    <div className="kpi-num">{biSummary.plgLeadsCount}</div>
                    <div className="mono-label">POTANSİYEL İHRACATÇI ADAYI</div>
                  </div>
                  <div className="card">
                    <div className="mono-label">BAŞLICA KAZANIM KANALI</div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginTop: 8 }}>
                      {biSummary.topSources.slice(0, 4).map((s) => (
                        <span key={s.source} className="pill accent">
                          <TrendingUp size={10} /> {s.source}: {s.count}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              ) : null}

              <div className="card">
                <h3 style={{ marginBottom: 10 }}>Fiziksel Çift Veritabanı &amp; İç SHA-256 Defter Durumu</h3>
                <div className={`alert ${overview.staffAuditChain.valid ? 'ok' : 'danger'}`}>
                  <CheckCircle2 size={14} />{' '}
                  <strong>{overview.staffAuditChain.valid ? 'İzole Çalışma Doğrulandı:' : 'Defter Bütünlük Uyarısı:'}</strong>{' '}
                  <code>staff_audit_ledger</code> zinciri{' '}
                  {overview.staffAuditChain.valid ? 'GEÇERLİ' : 'BOZUK'} ({overview.staffAuditChain.totalRecords} kayıt).{' '}
                  Aktif kural paketi: <code>{overview.metrics.rulePackVersion}</code> ({overview.metrics.ruleCount} AST kuralı).
                </div>
              </div>
            </>
          ) : null}

          {activeTab === 'customers' ? (
            <div className="ops-customers-split">
              <div className="card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 10 }}>
                  <h3>Müşteri Firmalar ({customers.length})</h3>
                  <input
                    type="search"
                    placeholder="Firma veya VKN ara..."
                    value={customerSearch}
                    onChange={(e) => setCustomerSearch(e.target.value)}
                    style={{ padding: '6px 9px', borderRadius: 6, border: '1px solid var(--hair-strong)', background: 'var(--bg)', color: 'var(--ink)', fontSize: 12 }}
                  />
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>
                  {(
                    [
                      ['all', 'Tümü'],
                      ['at_risk', 'Riskli (<70)'],
                      ['needs_review', 'OJEU Bekleyen'],
                      ['paid', 'Ücretli'],
                      ['inactive', 'Askıda']
                    ] as const
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      className={`btn btn-sm ${customerFilter === val ? 'btn-primary' : ''}`}
                      onClick={async () => {
                        setCustomerFilter(val);
                        try {
                          const res = await staffClient.getCustomers({ filter: val });
                          setCustomers(res.customers);
                        } catch (e) {
                          setGlobalErr(e instanceof Error ? e.message : String(e));
                        }
                      }}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <div className="table-scroll-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Firma &amp; VKN</th>
                        <th>Sağlık / Paket</th>
                        <th>Gizlilik</th>
                      </tr>
                    </thead>
                    <tbody>
                      {customers
                        .filter((c) =>
                          !customerSearch.trim()
                            ? true
                            : `${c.companyName} ${c.vkn}`.toLowerCase().includes(customerSearch.trim().toLowerCase())
                        )
                        .map((c) => (
                        <tr
                          key={c.id}
                          className={selectedTenantId === c.id ? 'selected' : ''}
                          style={{ cursor: 'pointer' }}
                          onClick={() => handleSelectCustomer(c.id)}
                        >
                          <td>
                            <strong>{c.companyName}</strong>
                            <div className="mono-label">VKN: {c.vkn} · {c.draftCount} taslak</div>
                          </td>
                          <td>
                            <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                              <span className="pill">{c.subscriptionTier}</span>
                              {typeof c.healthScore === 'number' ? (
                                <span className={`pill ${c.healthScore >= 75 ? 'ok' : c.healthScore >= 50 ? 'warn' : 'danger'}`}>
                                  {c.healthScore}/100
                                </span>
                              ) : null}
                            </div>
                            <div className="mono-label">{c.draftCredits} kredi · Hazırlık %{c.avgMarketReadiness ?? 0}</div>
                          </td>
                          <td>
                            <span className={`pill ${c.activeSupportGrants > 0 ? 'warn' : 'ok'}`}>
                              {c.activeSupportGrants > 0 ? 'MOD 2' : 'MOD 1'}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div>
                {customerDetail ? (
                  <CustomerInspectorPanel
                    key={customerDetail.customer.id}
                    staff={staff}
                    detail={customerDetail}
                    healthScore={customers.find((c) => c.id === customerDetail.customer.id)?.healthScore}
                    onRefresh={async () => {
                      if (selectedTenantId) {
                        const [listRes, det] = await Promise.all([
                          staffClient.getCustomers({ filter: customerFilter }),
                          staffClient.getCustomerDetail(selectedTenantId)
                        ]);
                        setCustomers(listRes.customers);
                        setCustomerDetail(det);
                      }
                    }}
                  />
                ) : (
                  <div className="card">Henüz kayıtlı müşteri kiracı bulunmuyor.</div>
                )}
              </div>
            </div>
          ) : null}

          {activeTab === 'staff' ? (
            <>
              <div className="grid-2">
                <div className="card">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                      <UserPlus size={15} style={{ color: 'var(--accent)' }} />
                      <h3>Yeni İç Çalışan Ekle</h3>
                    </div>
                    <span className="pill">{canManageStaffUsers ? 'staff.users.manage' : 'YETKİSİZ'}</span>
                  </div>

                  {!canManageStaffUsers ? (
                    <div className="alert warn">
                      Yeni çalışan oluşturma yetkisi yalnızca <code>staff_super_admin</code> rolüne aittir.
                    </div>
                  ) : (
                    <form onSubmit={handleCreateStaffUser}>
                      <div className="grid-2" style={{ gap: 10 }}>
                        <div className="field">
                          <label htmlFor="ns-email">Personel E-Posta</label>
                          <input
                            id="ns-email"
                            type="email"
                            required
                            value={newStaffEmail}
                            onChange={(e) => setNewStaffEmail(e.target.value)}
                            placeholder="uzman@isohaccp-internal.local"
                          />
                        </div>
                        <div className="field">
                          <label htmlFor="ns-name">Ad Soyad</label>
                          <input
                            id="ns-name"
                            type="text"
                            required
                            value={newStaffName}
                            onChange={(e) => setNewStaffName(e.target.value)}
                            placeholder="Selin Demir"
                          />
                        </div>
                      </div>
                      <div className="grid-2" style={{ gap: 10 }}>
                        <div className="field">
                          <label htmlFor="ns-role">İç Çalışan Rolü</label>
                          <select id="ns-role" value={newStaffRole} onChange={(e) => setNewStaffRole(e.target.value)}>
                            {staffRoles.map((r) => (
                              <option key={r.role} value={r.role}>
                                {r.role} — {r.titleTr}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="field">
                          <label htmlFor="ns-dept">Departman</label>
                          <input
                            id="ns-dept"
                            type="text"
                            required
                            value={newStaffDept}
                            onChange={(e) => setNewStaffDept(e.target.value)}
                          />
                        </div>
                      </div>
                      <div className="field">
                        <label htmlFor="ns-pass">Başlangıç Parolası</label>
                        <input
                          id="ns-pass"
                          type="password"
                          required
                          minLength={8}
                          value={newStaffPassword}
                          onChange={(e) => setNewStaffPassword(e.target.value)}
                        />
                      </div>
                      <button type="submit" className="btn btn-primary btn-sm">
                        Çalışan Hesabı Oluştur
                      </button>
                    </form>
                  )}
                </div>

                <div className="card">
                  <h3 style={{ marginBottom: 10 }}>Çalışan Dizini ({staffUsers.length})</h3>
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Çalışan</th>
                        <th>Rol</th>
                        <th>Durum</th>
                        <th>İşlem</th>
                      </tr>
                    </thead>
                    <tbody>
                      {staffUsers.map((u) => (
                        <tr key={u.id}>
                          <td>
                            <strong>{u.fullName}</strong>
                            <div className="mono-label">{u.email} · {u.department}</div>
                          </td>
                          <td>
                            {canManageStaffUsers ? (
                              <select
                                value={u.role}
                                onChange={(e) => handleUpdateStaffUser(u.id, { role: e.target.value })}
                              >
                                {staffRoles.map((r) => (
                                  <option key={r.role} value={r.role}>
                                    {r.role}
                                  </option>
                                ))}
                              </select>
                            ) : (
                              <span className="pill">{u.role}</span>
                            )}
                          </td>
                          <td>
                            <span className={`pill ${u.isActive ? 'ok' : 'danger'}`}>{u.isActive ? 'AKTİF' : 'PASİF'}</span>
                          </td>
                          <td>
                            {canManageStaffUsers ? (
                              <button
                                type="button"
                                className="btn btn-sm"
                                onClick={() => handleUpdateStaffUser(u.id, { isActive: !u.isActive })}
                              >
                                {u.isActive ? 'Pasife Al' : 'Aktifleştir'}
                              </button>
                            ) : (
                              <span>—</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="card">
                <h3 style={{ marginBottom: 10 }}>İç Çalışan Rol Matrisi (5 Görev Ayrımı Rolü)</h3>
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Rol Kodu</th>
                      <th>Kapsam</th>
                      <th>İzin Listesi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {staffRoles.map((r) => (
                      <tr key={r.role}>
                        <td>
                          <strong className="mono">{r.role}</strong>
                          <div className="mono-label">{r.titleTr}</div>
                        </td>
                        <td style={{ color: 'var(--ink2)' }}>{r.descriptionTr}</td>
                        <td>
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                            {r.permissions.map((p) => (
                              <span key={p} className="pill">{p}</span>
                            ))}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                  <div>
                    <h3>Kişisel Hesap 2FA (RFC 6238 TOTP) Güvenliği</h3>
                    <span className="mono-label">GOOGLE AUTHENTICATOR / 1PASSWORD UYUMLU · SHA-256 DENETİM KAYITLI</span>
                  </div>
                  <span className={`pill ${staff.totpEnabled ? 'ok' : 'warn'}`}>
                    {staff.totpEnabled ? '2FA ETKİN' : '2FA KAPALI'}
                  </span>
                </div>

                {!staff.totpEnabled ? (
                  <div>
                    <p style={{ color: 'var(--ink2)', fontSize: 13, marginBottom: 12 }}>
                      İç operasyon hesabınızı 6 haneli tek kullanımlık TOTP doğrulama koduyla koruyun.
                    </p>
                    {!setup2faData ? (
                      <button type="button" className="btn btn-primary btn-sm" onClick={handleStart2faSetup}>
                        <ShieldCheck size={14} />
                        <span>2FA Kurulumunu Başlat</span>
                      </button>
                    ) : (
                      <div className="grid-2" style={{ alignItems: 'center' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 20, flexWrap: 'wrap' }}>
                          <div className="qr-svg-box">
                            <img
                              src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(setup2faData.qrSvg)}`}
                              alt="2FA TOTP QR Kodu"
                              width={168}
                              height={168}
                            />
                          </div>
                          <div style={{ minWidth: 200 }}>
                            <div className="mono-label">MANUEL BASE32 GİZLİ ANAHTAR</div>
                            <code className="mono" style={{ fontSize: 12.5, wordBreak: 'break-all' }}>
                              {setup2faData.secret}
                            </code>
                          </div>
                        </div>
                        <form onSubmit={handleConfirm2fa}>
                          <div className="field">
                            <label htmlFor="totp-confirm">Authenticator 6 Haneli Onay Kodu</label>
                            <input
                              id="totp-confirm"
                              type="text"
                              inputMode="numeric"
                              maxLength={6}
                              required
                              value={totpConfirmCode}
                              onChange={(e) => setTotpConfirmCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                              placeholder="123456"
                            />
                          </div>
                          <button type="submit" className="btn btn-ok btn-sm">
                            2FA&apos;yı Etkinleştir
                          </button>
                        </form>
                      </div>
                    )}
                  </div>
                ) : (
                  <form onSubmit={handleDisable2fa} className="grid-2" style={{ alignItems: 'end' }}>
                    <div className="field" style={{ marginBottom: 0 }}>
                      <label htmlFor="dis-pass">Mevcut Parola</label>
                      <input
                        id="dis-pass"
                        type="password"
                        required
                        value={disablePass}
                        onChange={(e) => setDisablePass(e.target.value)}
                      />
                    </div>
                    <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end' }}>
                      <div className="field" style={{ marginBottom: 0, flex: 1 }}>
                        <label htmlFor="dis-otp">6 Haneli TOTP Kodu</label>
                        <input
                          id="dis-otp"
                          type="text"
                          inputMode="numeric"
                          maxLength={6}
                          required
                          value={disableOtp}
                          onChange={(e) => setDisableOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                        />
                      </div>
                      <button type="submit" className="btn btn-danger btn-sm">
                        2FA Devre Dışı Bırak
                      </button>
                    </div>
                  </form>
                )}
              </div>
            </>
          ) : null}

          {activeTab === 'rules' && rulesData ? (
            <div className="card">
              <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginBottom: 12 }}>
                <div>
                  <h3>Deterministik Kural Kataloğu ({rulesData.rulePack.ruleCount} AST + {rulesData.supersededStandards.length} Mülga Standart)</h3>
                  <span className="mono-label">VERSİYON: {rulesData.rulePack.version} · SHA-256: {rulesData.rulePack.sha256.slice(0, 16)}…</span>
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                  <select
                    aria-label="Kural Alanı Filtresi"
                    value={ruleDomainFilter}
                    onChange={(e) => setRuleDomainFilter(e.target.value)}
                    style={{ padding: '7px 10px', borderRadius: 6, border: '1px solid var(--hair-strong)', background: 'var(--bg)', color: 'var(--ink)' }}
                  >
                    <option value="all">Tüm Alanlar ({rulesData.rulePack.ruleCount})</option>
                    <option value="machinery">machinery (Makine)</option>
                    <option value="electrical">electrical (LVD/EMC/RoHS)</option>
                    <option value="radio_cyber">radio_cyber (RED/CRA)</option>
                    <option value="pressure_atex">pressure_atex (PED/SPVD/ATEX)</option>
                    <option value="haccp_food">haccp_food (ISO 22000/HACCP)</option>
                    <option value="iso9001_2026">iso9001_2026 (Kalite 2026)</option>
                    <option value="iso_ims">iso_ims (14001/45001/27001/13485/50001)</option>
                    <option value="ce_extended">ce_extended (CPR/MDR/PPE/Oyuncak)</option>
                    <option value="gfsi_food">gfsi_food (FSSC/BRCGS/IFS/SQF/Helal)</option>
                    <option value="sectoral_global">sectoral_global (IATF/AS9100/REACH/FDA/UKCA)</option>
                  </select>
                  <input
                    type="search"
                    placeholder="Standart veya ID filtrele..."
                    value={ruleSearch}
                    onChange={(e) => setRuleSearch(e.target.value)}
                    style={{ padding: '7px 11px', borderRadius: 6, border: '1px solid var(--hair-strong)', background: 'var(--bg)', color: 'var(--ink)' }}
                  />
                </div>
              </div>

              {rulesData.coverageCatalog && rulesData.coverageCatalog.length > 0 ? (
                <div className="grid-4" style={{ gap: 10, marginBottom: 14 }}>
                  {rulesData.coverageCatalog.map((fam) => (
                    <div
                      key={fam.id}
                      style={{
                        border: '1px solid var(--hair)',
                        borderRadius: 8,
                        padding: 10,
                        background: 'var(--bg)'
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                        <span className="mono-label" style={{ color: 'var(--ok)' }}>{fam.statusLabelTr}</span>
                        <span className="pill">{fam.liveRuleCount} AST</span>
                      </div>
                      <div style={{ fontWeight: 600, fontSize: 13, marginBottom: 4 }}>{fam.familyTr}</div>
                      <div style={{ fontSize: 11.5, color: 'var(--ink2)' }}>{fam.phase2StandardsTr}</div>
                    </div>
                  ))}
                </div>
              ) : null}

              <table className="data-table">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Alan</th>
                    <th>Normatif Kod</th>
                    <th>Başlık</th>
                  </tr>
                </thead>
                <tbody>
                  {rulesData.rules
                    .filter((r) => (ruleDomainFilter === 'all' ? true : r.domain === ruleDomainFilter))
                    .filter((r) =>
                      !ruleSearch.trim()
                        ? true
                        : `${r.id} ${r.normativeCode} ${r.titleTr}`.toLowerCase().includes(ruleSearch.trim().toLowerCase())
                    )
                    .map((r) => (
                      <tr key={r.id}>
                        <td className="mono">{r.id}</td>
                        <td><span className="pill">{r.domain}</span></td>
                        <td className="mono">{r.normativeCode} ({r.clauseCode})</td>
                        <td>{r.titleTr}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          ) : null}

          {activeTab === 'ojeu_queue' && ojeuQueue ? (
            <div className="card">
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 12,
                  marginBottom: 14
                }}
              >
                <div>
                  <h3>Mevzuat Güncelleme Kuyruğu (OJEU Harmonize Standart İzleyicisi)</h3>
                  <div className="mono-label">
                    AKTİF SÜRÜM: {ojeuQueue.activeRulePack.version} · BEKLEYEN: {ojeuQueue.pendingCount} · OTOMATİK CANLIYA ALINMAZ (STAFF ONAYI ZORUNLU)
                  </div>
                </div>
                {staff.permissions.includes('staff.rules.manage') ? (
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    disabled={ojeuBusy}
                    onClick={async () => {
                      setOjeuBusy(true);
                      setGlobalErr(null);
                      setGlobalMsg(null);
                      try {
                        const scanRes = await staffClient.scanOjeuFeed();
                        setOjeuQueue(await staffClient.getOjeuQueue());
                        setGlobalMsg(
                          `OJEU fark taraması tamamlandı: ${scanRes.checkedStandardsCount} standart denetlendi, ${scanRes.enqueuedCount} yeni değişiklik kuyruğa alındı.`
                        );
                      } catch (e) {
                        setGlobalErr(e instanceof Error ? e.message : String(e));
                      } finally {
                        setOjeuBusy(false);
                      }
                    }}
                  >
                    <RefreshCw size={13} />
                    <span>{ojeuBusy ? 'Taranıyor...' : 'OJEU Değişim Taramasını Başlat'}</span>
                  </button>
                ) : (
                  <span className="pill warn">Salt Okunur (staff.rules.manage gerekli)</span>
                )}
              </div>

              {ojeuQueue.items.length === 0 ? (
                <div className="alert accent">
                  Henüz taranmış OJEU değişiklik kaydı yok. Yeni harmonizasyon/mülga değişikliklerini denetlemek için &ldquo;OJEU Değişim Taramasını Başlat&rdquo; butonuna tıklayın.
                </div>
              ) : (
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Standart Değişimi</th>
                      <th>OJEU Referansı &amp; Tarihler</th>
                      <th>Etkilenen AST Kuralları</th>
                      <th>Durum / İnceleme</th>
                      <th>Staff Onayı</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ojeuQueue.items.map((item) => (
                      <tr key={item.id}>
                        <td>
                          <div style={{ fontWeight: 700 }}>{item.previousCode} → {item.standardCode}</div>
                          <div style={{ fontSize: 12, color: 'var(--ink2)', marginTop: 4 }}>{item.summaryTr}</div>
                        </td>
                        <td className="mono" style={{ fontSize: 11.5 }}>
                          <div>{item.ojReference}</div>
                          <div>Yürürlük: {item.effectiveDate}</div>
                          {item.cessationDate ? <div>Mülga Bitiş: {item.cessationDate}</div> : null}
                        </td>
                        <td>
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                            {item.affectedRuleIds.length === 0 ? (
                              <span className="pill">Genel</span>
                            ) : (
                              item.affectedRuleIds.map((rid) => (
                                <span key={rid} className="pill accent">
                                  {rid}
                                </span>
                              ))
                            )}
                          </div>
                        </td>
                        <td>
                          {item.status === 'pending' ? (
                            <span className="pill warn">ONAY BEKLİYOR</span>
                          ) : item.status === 'approved' ? (
                            <div>
                              <span className="pill ok">ONAYLANDI · {item.proposedVersion}</span>
                              <div className="mono-label" style={{ marginTop: 4 }}>
                                {item.affectedDraftCount} eski taslak uyarıldı (needs_review)
                              </div>
                            </div>
                          ) : (
                            <span className="pill danger">REDDEDİLDİ</span>
                          )}
                        </td>
                        <td>
                          {item.status === 'pending' && staff.permissions.includes('staff.rules.manage') ? (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, minWidth: 210 }}>
                              <input
                                type="text"
                                placeholder="Onay/ret inceleme notu..."
                                value={ojeuReviewNotes[item.id] ?? 'Mevzuat mühendisliği incelemesi ile onaylandı.'}
                                onChange={(e) =>
                                  setOjeuReviewNotes((prev) => ({ ...prev, [item.id]: e.target.value }))
                                }
                              />
                              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                                <button
                                  type="button"
                                  className="btn btn-sm"
                                  disabled={ojeuBusy}
                                  onClick={async () => {
                                    setOjeuBusy(true);
                                    try {
                                      const imp = await staffClient.getOjeuImpact(item.id);
                                      setOjeuImpacts((prev) => ({ ...prev, [item.id]: imp }));
                                    } catch (e) {
                                      setGlobalErr(e instanceof Error ? e.message : String(e));
                                    } finally {
                                      setOjeuBusy(false);
                                    }
                                  }}
                                >
                                  Etki Ön İzle
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-ok btn-sm"
                                  disabled={ojeuBusy}
                                  onClick={() => setOjeuConfirmItemId(item.id)}
                                >
                                  <CheckCircle2 size={12} />
                                  <span>Onayla &amp; Yükselt</span>
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-danger btn-sm"
                                  disabled={ojeuBusy}
                                  onClick={async () => {
                                    setOjeuBusy(true);
                                    setGlobalErr(null);
                                    try {
                                      const note =
                                        (ojeuReviewNotes[item.id] || '').trim() || 'Mevzuat kapsamı dışında tutuldu.';
                                      await staffClient.rejectOjeuItem(item.id, note);
                                      setOjeuQueue(await staffClient.getOjeuQueue());
                                    } catch (e) {
                                      setGlobalErr(e instanceof Error ? e.message : String(e));
                                    } finally {
                                      setOjeuBusy(false);
                                    }
                                  }}
                                >
                                  Reddet
                                </button>
                              </div>
                              {ojeuImpacts[item.id] ? (
                                <div className="mono-label" style={{ color: 'var(--warn)', marginTop: 4 }}>
                                  ETKİ ANALİZİ: {ojeuImpacts[item.id].affectedTenantCount} firma / {ojeuImpacts[item.id].affectedDraftCount} taslak etkileniyor
                                </div>
                              ) : null}
                            </div>
                          ) : (
                            <span className="mono-label">{item.reviewedByEmail || '—'}</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}

              {ojeuQueue.revisions.length > 0 ? (
                <div style={{ marginTop: 18 }}>
                  <div className="mono-label" style={{ marginBottom: 8 }}>
                    ONAYLANMIŞ RULE_PACK REVİZYON GEÇMİŞİ
                  </div>
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Yeni Sürüm</th>
                        <th>Önceki Sürüm</th>
                        <th>Onaylayan</th>
                        <th>Etkilenen Taslak</th>
                        <th>Tarih</th>
                      </tr>
                    </thead>
                    <tbody>
                      {ojeuQueue.revisions.map((rev) => (
                        <tr key={rev.id}>
                          <td className="mono">{rev.version}</td>
                          <td className="mono">{rev.baseVersion}</td>
                          <td className="mono">{rev.approvedByEmail || '—'}</td>
                          <td className="mono">{rev.affectedDraftCount}</td>
                          <td className="mono">{new Date(rev.createdAt).toLocaleString('tr-TR')}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : null}
            </div>
          ) : null}

          {activeTab === 'tickets' ? (
            <div className="card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                <div>
                  <h3>Müşteri Destek &amp; SLA Kuyruğu ({tickets.length})</h3>
                  <div className="mono-label">P1 = 2 SAAT · P2 = 8 SAAT · P3 = 24 SAAT İLK YANIT HEDEFİ</div>
                </div>
              </div>
              {tickets.length === 0 ? (
                <div className="alert accent">Henüz açılmış destek talebi bulunmuyor.</div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  {tickets.map((t) => (
                    <div key={t.id} style={{ padding: 12, borderRadius: 8, background: 'var(--elevated)', border: '1px solid var(--hair-strong)' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                          <span className={`pill ${t.priority === 'P1' ? 'danger' : t.priority === 'P2' ? 'warn' : 'accent'}`}>
                            {t.priority}
                          </span>
                          <strong>{t.subject}</strong>
                          <span className="mono-label">· {t.companyName} ({t.createdByEmail})</span>
                        </div>
                        <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                          <span className="mono-label">SLA: {new Date(t.slaTargetAt).toLocaleString('tr-TR')}</span>
                          <select
                            className="input-control"
                            value={t.status}
                            onChange={async (e) => {
                              try {
                                await staffClient.updateTicketStatus(t.id, e.target.value as 'open' | 'in_progress' | 'resolved' | 'closed');
                                const res = await staffClient.listStaffTickets();
                                setTickets(res.tickets);
                              } catch (err) {
                                setGlobalErr(err instanceof Error ? err.message : String(err));
                              }
                            }}
                          >
                            <option value="open">open</option>
                            <option value="in_progress">in_progress</option>
                            <option value="resolved">resolved</option>
                            <option value="closed">closed</option>
                          </select>
                        </div>
                      </div>
                      <p style={{ fontSize: 13, margin: '8px 0', color: 'var(--ink2)' }}>{t.description}</p>
                      <div style={{ display: 'flex', gap: 8 }}>
                        <input
                          type="text"
                          className="input-control"
                          style={{ flex: 1 }}
                          placeholder="Müşteriye teknik destek yanıtı yazın..."
                          value={ticketReplyDrafts[t.id] ?? ''}
                          onChange={(e) => setTicketReplyDrafts((p) => ({ ...p, [t.id]: e.target.value }))}
                        />
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          onClick={async () => {
                            const body = (ticketReplyDrafts[t.id] || '').trim();
                            if (!body) return;
                            try {
                              await staffClient.replyStaffTicket(t.id, body);
                              setTicketReplyDrafts((p) => ({ ...p, [t.id]: '' }));
                              const res = await staffClient.listStaffTickets();
                              setTickets(res.tickets);
                              setGlobalMsg('Destek yanıtı müşteri portalına ve e-posta bildirimine iletildi.');
                            } catch (err) {
                              setGlobalErr(err instanceof Error ? err.message : String(err));
                            }
                          }}
                        >
                          Yanıt Gönder
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : null}

          {activeTab === 'audit' ? (
            <div className="card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                <div>
                  <h3>Salt-Eklenebilir İç Çalışan Denetim Defteri (<code>staff_audit_ledger</code>)</h3>
                  <span className="mono-label">HER YÖNETİM VE DESTEK İNCELEMESİ SHA-256 İLE ZİNCİRLENİR</span>
                </div>
                <button
                  type="button"
                  className="btn btn-ok btn-sm"
                  disabled={!staff.permissions.includes('staff.audit.read')}
                  onClick={handleVerifyStaffLedger}
                >
                  <ShieldCheck size={13} />
                  <span>Zinciri Doğrula</span>
                </button>
              </div>
              {!staff.permissions.includes('staff.audit.read') ? (
                <div className="alert danger" style={{ marginBottom: 12 }}>
                  YETKİ ENGELİ: Rolünüz ({staff.role}) <code>staff.audit.read</code> iznine sahip değildir.
                </div>
              ) : null}
              {auditVerifyResult ? (
                <div className={`alert ${auditVerifyResult.valid ? 'ok' : 'danger'}`} style={{ marginBottom: 12 }}>
                  {auditVerifyResult.text}
                </div>
              ) : null}
              <table className="data-table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Çalışan &amp; Rol</th>
                    <th>Aksiyon</th>
                    <th>Hedef Kiracı</th>
                    <th>Kayıt Hash</th>
                    <th>Zaman</th>
                  </tr>
                </thead>
                <tbody>
                  {auditEntries.map((e) => (
                    <tr key={e.sequenceId}>
                      <td className="mono">{e.sequenceId}</td>
                      <td>
                        <strong>{e.actorEmail}</strong>
                        <div className="mono-label">{e.actorRole}</div>
                      </td>
                      <td><span className="pill accent">{e.action}</span></td>
                      <td className="mono">{e.targetTenantId ? `${e.targetTenantId.slice(0, 8)}…` : '—'}</td>
                      <td className="mono">{e.ledgerRecordHash.slice(0, 16)}…</td>
                      <td className="mono">{new Date(e.recordedAt).toLocaleString('tr-TR')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
        </main>
      </div>

      {pwdModalOpen ? (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <form
            className="modal-card"
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                const res = await staffClient.changePassword(curStaffPwd, newStaffPwd);
                setPwdModalOpen(false);
                setCurStaffPwd('');
                setNewStaffPwd('');
                setGlobalMsg(res.message);
              } catch (err) {
                setGlobalErr(err instanceof Error ? err.message : String(err));
              }
            }}
          >
            <h3 style={{ marginBottom: 10 }}>Personel Parolası Değiştir</h3>
            <div className="field">
              <label htmlFor="cur-pwd">Mevcut Parola</label>
              <input id="cur-pwd" type="password" required value={curStaffPwd} onChange={(e) => setCurStaffPwd(e.target.value)} />
            </div>
            <div className="field">
              <label htmlFor="new-pwd">Yeni Parola (En az 10 karakter)</label>
              <input id="new-pwd" type="password" required minLength={10} value={newStaffPwd} onChange={(e) => setNewStaffPwd(e.target.value)} />
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button type="button" className="btn btn-sm" onClick={() => setPwdModalOpen(false)}>Vazgeç</button>
              <button type="submit" className="btn btn-primary btn-sm">Güncelle</button>
            </div>
          </form>
        </div>
      ) : null}

      {ojeuConfirmItemId ? (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card">
            <h3 style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 8 }}>
              <AlertTriangle size={16} style={{ color: 'var(--warn)' }} />
              <span>OJEU Kural Paketi Sürüm Yükseltme Onayı</span>
            </h3>
            <p style={{ fontSize: 13, color: 'var(--ink2)', marginBottom: 14 }}>
              Bu değişiklik onaylandığında RULE_PACK sürümü yükseltilecek ve etkilenen müşteri teknik dosyalarına{' '}
              <code>needs_review</code> bayrağı + bildirim düşülecektir.
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button type="button" className="btn btn-sm" onClick={() => setOjeuConfirmItemId(null)}>İptal</button>
              <button
                type="button"
                className="btn btn-ok btn-sm"
                onClick={async () => {
                  const targetId = ojeuConfirmItemId;
                  setOjeuConfirmItemId(null);
                  setOjeuBusy(true);
                  setGlobalErr(null);
                  setGlobalMsg(null);
                  try {
                    const note =
                      (ojeuReviewNotes[targetId] || '').trim() ||
                      'Mevzuat mühendisliği incelemesi ile onaylandı.';
                    const res = await staffClient.approveOjeuItem(targetId, note);
                    setOjeuQueue(await staffClient.getOjeuQueue());
                    setOverview(await staffClient.getOverview().catch(() => overview));
                    setGlobalMsg(
                      `RULE_PACK sürümü ${res.activeRulePack.version} seviyesine yükseltildi; ${res.affectedDraftCount} eski taslağa needs_review uyarı bayrağı işlendi.`
                    );
                  } catch (e) {
                    setGlobalErr(e instanceof Error ? e.message : String(e));
                  } finally {
                    setOjeuBusy(false);
                  }
                }}
              >
                Onayla &amp; Yayınla
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
