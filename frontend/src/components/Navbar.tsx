import { useEffect, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  Bell,
  Box,
  Cpu,
  CreditCard,
  Database,
  LayoutDashboard,
  LifeBuoy,
  LogIn,
  LogOut,
  Menu,
  Moon,
  ScanSearch,
  ShieldCheck,
  Sun,
  Users,
  X
} from 'lucide-react';
import { RULE_PACK_V2026_11 } from '@isohaccp/rule-packs';
import {
  apiClient,
  type NotificationItem,
  type SupportTicketItem,
  type TenantProfile
} from '../api/client';

export type ActiveTab = 'landing' | 'dashboard' | 'scanner' | 'studio' | 'ledger' | 'billing' | 'team';
export type StudioTheme = 'dark' | 'light';

interface CommandRailProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
}

interface TelemetryBarProps {
  activeTab: ActiveTab;
  theme: StudioTheme;
  onToggleTheme: () => void;
  tenant: TenantProfile | null;
  userEmail?: string;
  userRole?: string;
  dbEngineLabel: string;
  isAirGapped: boolean;
  ruleCount?: number;
  onOpenAuth: () => void;
  onLogout: () => void;
  onToggleMobileRail?: () => void;
}

const NAV_ITEMS: Array<{
  id: ActiveTab;
  code: string;
  label: string;
  icon: typeof LayoutDashboard;
}> = [
  { id: 'dashboard', code: '00 · MERKEZ', label: 'Komuta Merkezi', icon: LayoutDashboard },
  { id: 'scanner', code: '01 · TARAYICI', label: 'Boşluk Tarayıcısı', icon: ScanSearch },
  { id: 'studio', code: '02 · 3D IDE', label: '3D Derleyici IDE', icon: Box },
  { id: 'ledger', code: '03 · DEFTER', label: 'SHA-256 Defter & Doğrulama', icon: ShieldCheck },
  { id: 'billing', code: '04 · TİCARİ', label: 'Paketler & Müşteriler', icon: CreditCard },
  { id: 'team', code: '05 · EKİP & İZİN', label: 'Ekip, Roller & Gizlilik', icon: Users }
];

const TAB_TITLES: Record<ActiveTab, string> = {
  landing: 'TANITIM & ÜRÜN VİTRİNİ',
  dashboard: '00 · YÖNETİCİ KOMUTA MERKEZİ',
  scanner: '01 · MEVZUAT BOŞLUK TARAYICISI',
  studio: '02 · 3D CAD DİJİTAL İKİZ & DERLEYİCİ IDE',
  ledger: '03 · SHA-256 DENETİM DEFTERİ & GÜMRÜK PORTALI',
  billing: '04 · ABONELİK PAKETLERİ & DANIŞMAN MÜŞTERİLER',
  team: '05 · KURUMSAL EKİP, RBAC ROLLER & DESTEK GİZLİLİĞİ'
};

export function CommandRail({ activeTab, onSelectTab, mobileOpen = false, onCloseMobile }: CommandRailProps) {
  return (
    <aside className={`command-rail ${mobileOpen ? 'mobile-open' : ''}`} aria-label="Sol Komuta Rayı">
      <div>
        <div className="rail-brand">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <div className="rail-brand-mark">
              <div className="rail-logo-box">
                <Cpu size={18} strokeWidth={2} />
              </div>
              <div>
                <div className="rail-brand-title">ISOHACCP CAD</div>
                <div className="rail-brand-sub">COMPLIANCE COMPILER</div>
              </div>
            </div>
            {mobileOpen && onCloseMobile ? (
              <button type="button" className="btn btn-secondary btn-sm" onClick={onCloseMobile} aria-label="Menüyü kapat">
                <X size={13} />
              </button>
            ) : null}
          </div>
          <div className="mono-label">
            (EU) 2023/1230 · RED+CRA · ISO 9001:2026
          </div>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            style={{ width: '100%', justifyContent: 'flex-start', marginTop: 4 }}
            onClick={() => {
              onSelectTab('landing');
              onCloseMobile?.();
            }}
          >
            <ArrowLeft size={12} strokeWidth={2} />
            <span>Tanıtım Sayfası</span>
          </button>
        </div>

        <nav className="rail-nav" aria-label="Ana Modüller">
          <div className="rail-section-label">MÜHENDİSLİK MODÜLLERİ</div>
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                className={`rail-btn ${isActive ? 'active' : ''}`}
                aria-current={isActive ? 'page' : undefined}
                onClick={() => {
                  onSelectTab(item.id);
                  onCloseMobile?.();
                }}
              >
                <span className="rail-btn-icon">
                  <Icon size={17} strokeWidth={1.9} />
                </span>
                <span className="rail-btn-text">
                  <span className="rail-btn-code">{item.code}</span>
                  <span className="rail-btn-label">{item.label}</span>
                </span>
              </button>
            );
          })}
        </nav>
      </div>

      <div className="rail-footer">
        <div className="rail-spec-row">
          <span>RULE PACK</span>
          <span className="mono">{RULE_PACK_V2026_11.version}</span>
        </div>
        <div className="rail-spec-row">
          <span>SHA-256</span>
          <span className="mono">{RULE_PACK_V2026_11.sha256.slice(0, 10)}…</span>
        </div>
        <div className="rail-spec-row">
          <span>DOĞRULUK</span>
          <span style={{ color: 'var(--ok)', fontWeight: 600 }}>%100 DETERMİNİSTİK</span>
        </div>
      </div>
    </aside>
  );
}

export function TelemetryBar({
  activeTab,
  theme,
  onToggleTheme,
  tenant,
  userEmail,
  userRole,
  dbEngineLabel,
  isAirGapped,
  ruleCount,
  onOpenAuth,
  onLogout,
  onToggleMobileRail
}: TelemetryBarProps) {
  const effectiveRuleCount = ruleCount ?? RULE_PACK_V2026_11.ruleCount;
  const [notifOpen, setNotifOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [supportOpen, setSupportOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [tickets, setTickets] = useState<SupportTicketItem[]>([]);
  const [ticketSubject, setTicketSubject] = useState('');
  const [ticketPriority, setTicketPriority] = useState<'P1' | 'P2' | 'P3'>('P2');
  const [ticketBody, setTicketBody] = useState('');
  const [ticketMsg, setTicketMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!tenant) {
      setNotifications([]);
      setUnreadCount(0);
      setTickets([]);
      return;
    }
    apiClient
      .listNotifications()
      .then((res) => {
        setNotifications(res.notifications);
        setUnreadCount(res.unreadCount);
      })
      .catch(() => {});
  }, [tenant]);

  async function openSupportDrawer() {
    setSupportOpen(true);
    setNotifOpen(false);
    setAccountOpen(false);
    if (tenant) {
      try {
        const res = await apiClient.listTickets();
        setTickets(res.tickets);
      } catch {
        // ignore
      }
    }
  }

  async function handleCreateTicket(e: React.FormEvent) {
    e.preventDefault();
    setTicketMsg(null);
    try {
      await apiClient.createTicket({
        subject: ticketSubject,
        priority: ticketPriority,
        body: ticketBody
      });
      setTicketSubject('');
      setTicketBody('');
      setTicketMsg('SLA destek talebiniz açıldı.');
      const res = await apiClient.listTickets();
      setTickets(res.tickets);
    } catch (err) {
      setTicketMsg(err instanceof Error ? err.message : String(err));
    }
  }

  return (
    <>
      <header className="telemetry-bar">
        <div className="telemetry-left" style={{ flexWrap: 'nowrap', minWidth: 0 }}>
          {onToggleMobileRail ? (
            <button
              type="button"
              className="btn btn-secondary btn-sm mobile-menu-btn"
              onClick={onToggleMobileRail}
              aria-label="Navigasyon Menüsü"
            >
              <Menu size={14} />
            </button>
          ) : null}
          <span className="pill ok" style={{ whiteSpace: 'nowrap' }}>
            <span className="live-dot" />
            <span>{TAB_TITLES[activeTab]}</span>
          </span>
          <span className={`pill ${isAirGapped ? 'ok' : 'cyan'}`} style={{ whiteSpace: 'nowrap' }}>
            <Database size={12} strokeWidth={2} />
            <span>{isAirGapped ? 'AIR-GAPPED' : dbEngineLabel.toUpperCase()}</span>
          </span>
          <span className="pill accent" style={{ whiteSpace: 'nowrap' }}>
            <Activity size={12} strokeWidth={2} />
            <span>{effectiveRuleCount} Kural</span>
          </span>
        </div>

        <div className="telemetry-right" style={{ flexWrap: 'nowrap' }}>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={onToggleTheme}
            aria-label="Tema Değiştir"
          >
            {theme === 'dark' ? <Sun size={13} strokeWidth={2} /> : <Moon size={13} strokeWidth={2} />}
          </button>

          {tenant ? (
            <>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => void openSupportDrawer()}
                aria-label="Teknik Destek"
              >
                <LifeBuoy size={13} />
                <span>Destek</span>
              </button>

              <div style={{ position: 'relative' }}>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  aria-label="Bildirimler"
                  onClick={() => {
                    setNotifOpen((p) => !p);
                    setAccountOpen(false);
                  }}
                >
                  <Bell size={13} />
                  {unreadCount > 0 ? <span className="pill danger" style={{ padding: '1px 5px' }}>{unreadCount}</span> : null}
                </button>
                {notifOpen ? (
                  <div className="popover-menu" role="region" aria-label="Bildirim Merkezi">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                      <strong style={{ fontSize: 13 }}>Bildirimler ({unreadCount})</strong>
                      {unreadCount > 0 ? (
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={async () => {
                            await apiClient.markAllNotificationsRead();
                            setNotifications((prev) => prev.map((n) => ({ ...n, readAt: new Date().toISOString() })));
                            setUnreadCount(0);
                          }}
                        >
                          Tümünü Okundu İşaretle
                        </button>
                      ) : null}
                    </div>
                    {notifications.length === 0 ? (
                      <div className="mono-label">Yeni bildirim yok.</div>
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                        {notifications.slice(0, 12).map((n) => (
                          <div
                            key={n.id}
                            style={{
                              padding: 8,
                              borderRadius: 6,
                              background: 'var(--bg)',
                              border: `1px solid ${n.readAt ? 'var(--hair)' : 'var(--cyan)'}`
                            }}
                          >
                            <div style={{ fontWeight: 600, fontSize: 12 }}>{n.title}</div>
                            <div style={{ fontSize: 11.5, color: 'var(--ink2)', marginTop: 2 }}>{n.body}</div>
                            {!n.readAt ? (
                              <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                style={{ marginTop: 4 }}
                                onClick={async () => {
                                  await apiClient.markNotificationRead(n.id);
                                  setNotifications((prev) =>
                                    prev.map((x) => (x.id === n.id ? { ...x, readAt: new Date().toISOString() } : x))
                                  );
                                  setUnreadCount((c) => Math.max(0, c - 1));
                                }}
                              >
                                Okundu
                              </button>
                            ) : null}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ) : null}
              </div>

              <div style={{ position: 'relative' }}>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => {
                    setAccountOpen((p) => !p);
                    setNotifOpen(false);
                  }}
                >
                  <span style={{ maxWidth: 120, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {tenant.companyName}
                  </span>
                  <span className="pill ok" style={{ padding: '1px 6px' }}>
                    {tenant.subscriptionTier === 'consultant_pro_79' || tenant.subscriptionTier === 'factory_249'
                      ? '∞'
                      : tenant.draftCredits}
                  </span>
                </button>
                {accountOpen ? (
                  <div className="popover-menu" role="region" aria-label="Kurumsal Hesap">
                    <div className="mono-label">OTURUM &amp; YETKİ ÖZETİ</div>
                    <div style={{ fontWeight: 700, marginTop: 4 }}>{tenant.companyName}</div>
                    <div className="mono" style={{ fontSize: 11.5, color: 'var(--ink2)', marginTop: 4 }}>
                      <div>VKN/KDV: {tenant.vkn} ({tenant.countryCode || 'TR'})</div>
                      <div>Kullanıcı: {userEmail}</div>
                      <div>Rol: {userRole || 'owner'}</div>
                      <div>Paket: {tenant.subscriptionTier} · Kredi: {tenant.draftCredits}</div>
                    </div>
                    <button
                      type="button"
                      className="btn btn-danger btn-sm"
                      style={{ marginTop: 10, width: '100%' }}
                      onClick={() => {
                        setAccountOpen(false);
                        onLogout();
                      }}
                    >
                      <LogOut size={12} />
                      <span>Güvenli Çıkış</span>
                    </button>
                  </div>
                ) : null}
              </div>
            </>
          ) : (
            <button type="button" className="btn btn-primary btn-sm" onClick={onOpenAuth}>
              <LogIn size={13} strokeWidth={2} />
              <span>B2B Giriş / Kayıt</span>
            </button>
          )}
        </div>
      </header>

      {supportOpen ? (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Kurumsal SLA Destek Talepleri">
          <div className="modal-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <h3 style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <LifeBuoy size={16} style={{ color: 'var(--cyan)' }} />
                <span>Teknik Destek &amp; SLA Masası</span>
              </h3>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setSupportOpen(false)}>
                <X size={13} />
              </button>
            </div>

            {ticketMsg ? <div className="alert ok">{ticketMsg}</div> : null}

            <form onSubmit={handleCreateTicket} style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 16 }}>
              <div className="grid-2" style={{ gap: 10 }}>
                <input
                  type="text"
                  className="input-control"
                  required
                  minLength={4}
                  placeholder="Talep Konusu (Örn: EN 415-10 kilidi)"
                  value={ticketSubject}
                  onChange={(e) => setTicketSubject(e.target.value)}
                />
                <select
                  className="input-control"
                  value={ticketPriority}
                  onChange={(e) => setTicketPriority(e.target.value as 'P1' | 'P2' | 'P3')}
                >
                  <option value="P1">P1 Kritik (2 Saat SLA)</option>
                  <option value="P2">P2 Normal (8 Saat SLA)</option>
                  <option value="P3">P3 Düşük (24 Saat SLA)</option>
                </select>
              </div>
              <textarea
                rows={3}
                className="input-control"
                required
                minLength={10}
                placeholder="Teknik detayları yazın..."
                value={ticketBody}
                onChange={(e) => setTicketBody(e.target.value)}
              />
              <button type="submit" className="btn btn-primary btn-sm">
                Destek Talebi Aç
              </button>
            </form>

            <div className="mono-label" style={{ marginBottom: 6 }}>AÇIK TALEPLERİM ({tickets.length})</div>
            <div style={{ maxHeight: 200, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 6 }}>
              {tickets.map((t) => (
                <div key={t.id} style={{ padding: 8, borderRadius: 6, background: 'var(--bg)', border: '1px solid var(--hair)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 6 }}>
                    <strong style={{ fontSize: 12.5 }}>[{t.priority}] {t.subject}</strong>
                    <span className="pill cyan">{t.status}</span>
                  </div>
                  <div className="mono-label">SLA Hedefi: {new Date(t.slaTargetAt).toLocaleString('tr-TR')}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}

export function Navbar(props: CommandRailProps & TelemetryBarProps) {
  return (
    <>
      <CommandRail
        activeTab={props.activeTab}
        onSelectTab={props.onSelectTab}
        mobileOpen={props.mobileOpen}
        onCloseMobile={props.onCloseMobile}
      />
      <TelemetryBar {...props} />
    </>
  );
}
