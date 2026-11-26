import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  KeyRound,
  Lock,
  ShieldAlert,
  ShieldCheck,
  Unlock,
  UserPlus,
  Users
} from 'lucide-react';
import {
  apiClient,
  type CompiledDraftSummary,
  type CustomerRoleInfo,
  type SupportAccessLogItem,
  type SupportGrantItem,
  type TeamInvitationItem,
  type TeamMemberItem,
  type TenantProfile
} from '../api/client';

interface TenantTeamAndSupportViewProps {
  tenant: TenantProfile | null;
  userRole?: string;
  userPermissions: string[];
  onRequireAuth: () => void;
  onSessionRevoked?: () => void;
}

const ASSIGNABLE_ROLES = [
  'tenant_admin',
  'lead_engineer',
  'legal_signer',
  'consultant_specialist',
  'viewer_auditor',
  'tenant_owner'
];

export function TenantTeamAndSupportView({
  tenant,
  userRole,
  userPermissions,
  onRequireAuth,
  onSessionRevoked
}: TenantTeamAndSupportViewProps) {
  const [roles, setRoles] = useState<CustomerRoleInfo[]>([]);
  const [members, setMembers] = useState<TeamMemberItem[]>([]);
  const [invitations, setInvitations] = useState<TeamInvitationItem[]>([]);
  const [drafts, setDrafts] = useState<CompiledDraftSummary[]>([]);
  const [privacyMode, setPrivacyMode] = useState<'MODE_1_ZERO_CONTENT_ACCESS' | 'MODE_2_TIMED_SUPPORT_GRANT'>(
    'MODE_1_ZERO_CONTENT_ACCESS'
  );
  const [grants, setGrants] = useState<SupportGrantItem[]>([]);
  const [accessLogs, setAccessLogs] = useState<SupportAccessLogItem[]>([]);

  const [newEmail, setNewEmail] = useState('');
  const [newFullName, setNewFullName] = useState('');
  const [newRole, setNewRole] = useState('lead_engineer');
  const [newPassword, setNewPassword] = useState('');
  const [inviteOnly, setInviteOnly] = useState(false);

  const [grantDraftId, setGrantDraftId] = useState<string>('');
  const [grantHours, setGrantHours] = useState<number>(24);
  const [grantReason, setGrantReason] = useState('');

  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const canManageTeam = userPermissions.includes('team.manage');
  const canReadTeam = userPermissions.includes('team.read') || canManageTeam;
  const canGrantSupport = userPermissions.includes('support.grant');

  async function refreshAll() {
    if (!tenant) return;
    try {
      const rolesRes = await apiClient.getTeamRoles();
      setRoles(rolesRes.roles);

      if (canReadTeam) {
        const [teamRes, grantsRes, draftsRes] = await Promise.all([
          apiClient.getTeamMembers(),
          apiClient.getSupportGrants(),
          apiClient.listDrafts().catch(() => ({ drafts: [] }))
        ]);
        setMembers(teamRes.members);
        setInvitations(teamRes.invitations);
        setPrivacyMode(grantsRes.privacyMode);
        setGrants(grantsRes.grants);
        setAccessLogs(grantsRes.accessLogs);
        setDrafts(draftsRes.drafts);
      }
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    }
  }

  useEffect(() => {
    void refreshAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tenant, userRole]);

  async function handleAddMember(e: React.FormEvent) {
    e.preventDefault();
    if (!tenant) {
      onRequireAuth();
      return;
    }
    setBusy(true);
    setErr(null);
    setMsg(null);
    try {
      const res = await apiClient.addTeamMember({
        email: newEmail,
        fullName: newFullName,
        role: newRole,
        password: inviteOnly ? undefined : newPassword,
        inviteOnly
      });
      if (res.mode === 'direct' && res.member) {
        setMsg(`Yeni ekip üyesi doğrudan eklendi: ${res.member.email} (${res.member.role})`);
      } else if (res.invitation) {
        setMsg(`Davet kodu oluşturuldu: ${res.invitation.inviteCode} (${res.invitation.email})`);
      }
      setNewEmail('');
      setNewFullName('');
      setNewPassword('');
      await refreshAll();
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  async function handleRoleOrStatusChange(userId: string, patch: { role?: string; isActive?: boolean }) {
    setBusy(true);
    setErr(null);
    setMsg(null);
    try {
      const res = await apiClient.updateTeamMember(userId, patch);
      setMsg(`Üye güncellendi: ${res.member.email} · ${res.member.role} (${res.member.isActive ? 'Aktif' : 'Pasif'})`);
      await refreshAll();
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateGrant(e: React.FormEvent) {
    e.preventDefault();
    if (!tenant) {
      onRequireAuth();
      return;
    }
    setBusy(true);
    setErr(null);
    setMsg(null);
    try {
      const res = await apiClient.createSupportGrant({
        compiledDraftId: grantDraftId || null,
        durationHours: grantHours,
        reason: grantReason
      });
      setMsg(
        `MOD 2 Etkinleştirildi: ${grantHours} saatlik salt-okunur uzman destek izni açıldı (ID: ${res.grant.id.slice(0, 8)}…).`
      );
      setGrantReason('');
      await refreshAll();
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  async function handleRevokeGrant(grantId: string) {
    setBusy(true);
    setErr(null);
    setMsg(null);
    try {
      await apiClient.revokeSupportGrant(grantId);
      setMsg('Destek erişim izni anında iptal edildi. Teknik verileriniz Mod 1 (Sıfır Erişim) korumasına döndü.');
      await refreshAll();
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="mono-label">BÖLÜM 05 · KURUMSAL YETKİ MATRİSİ (RBAC) &amp; ÇİFT MODLU VERİ GİZLİLİĞİ KALKANI</div>
          <h1>Şirket İçi Ekip, Kullanıcı Rolleri &amp; Destek Erişim İzni</h1>
          <p className="landing-lead">
            Müşteri çalışma alanınız PostgreSQL RLS ile mühürlüdür. Şirket içi kullanıcılarınıza görevlerine göre rol atayabilir; teknik dosyalarınızın platform destek ekibince görülüp görülemeyeceğini çift modlu gizlilik anahtarıyla kontrol edebilirsiniz.
          </p>
        </div>
        {tenant ? (
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <span className="pill cyan">
              <KeyRound size={12} />
              <span>ROLÜNÜZ: {(userRole || 'owner').toUpperCase()}</span>
            </span>
            <span className={`pill ${privacyMode === 'MODE_2_TIMED_SUPPORT_GRANT' ? 'warn' : 'ok'}`}>
              {privacyMode === 'MODE_2_TIMED_SUPPORT_GRANT' ? <Unlock size={12} /> : <Lock size={12} />}
              <span>
                {privacyMode === 'MODE_2_TIMED_SUPPORT_GRANT'
                  ? 'MOD 2: SÜRELİ DESTEK İZNİ AÇIK'
                  : 'MOD 1: SIFIR İÇERİK ERİŞİMİ'}
              </span>
            </span>
            <button
              type="button"
              className="btn btn-danger btn-sm"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  await apiClient.logoutAllDevices();
                  onSessionRevoked?.();
                } catch (e) {
                  setErr(e instanceof Error ? e.message : String(e));
                } finally {
                  setBusy(false);
                }
              }}
            >
              Tüm Cihazlardan Çıkış (Token İptali)
            </button>
          </div>
        ) : (
          <button type="button" className="btn btn-primary" onClick={onRequireAuth}>
            B2B Girişi / Kayıt
          </button>
        )}
      </div>

      {err ? <div className="alert danger">{err}</div> : null}
      {msg ? <div className="alert ok">{msg}</div> : null}

      {!tenant ? (
        <div className="panel">
          <p style={{ color: 'var(--ink2)' }}>
            Şirket içi ekip üyelerini yönetmek ve destek erişim gizlilik kalkanını yapılandırmak için B2B tacir hesabınızla oturum açın.
          </p>
        </div>
      ) : (
        <>
          <div className="grid-2" style={{ marginBottom: 20 }}>
            {/* Section A: Team Member Add / Invite */}
            <div className="panel">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <UserPlus size={16} style={{ color: 'var(--cyan)' }} />
                  <h3>Şirket İçi Kullanıcı Ekle / Davet Et</h3>
                </div>
                <span className="pill">{canManageTeam ? 'YETKİ: team.manage' : 'SALT-OKUNUR'}</span>
              </div>

              {!canManageTeam ? (
                <div className="alert warn">
                  Mevcut rolünüz (<strong>{userRole}</strong>) yeni kullanıcı ekleme yetkisine (<code>team.manage</code>) sahip değildir. Yalnızca Kurumsal Hesap Sahibi veya Şirket Yöneticisi ekip yönetebilir.
                </div>
              ) : (
                <form onSubmit={handleAddMember}>
                  <div className="grid-2" style={{ gap: 12 }}>
                    <div className="field">
                      <label htmlFor="team-email">Çalışan Kurumsal E-Posta</label>
                      <input
                        id="team-email"
                        type="email"
                        required
                        value={newEmail}
                        onChange={(e) => setNewEmail(e.target.value)}
                        placeholder="muhendis@sirketiniz.com"
                      />
                    </div>
                    <div className="field">
                      <label htmlFor="team-name">Ad Soyad</label>
                      <input
                        id="team-name"
                        type="text"
                        required
                        value={newFullName}
                        onChange={(e) => setNewFullName(e.target.value)}
                        placeholder="Merve Kaya"
                      />
                    </div>
                  </div>

                  <div className="grid-2" style={{ gap: 12 }}>
                    <div className="field">
                      <label htmlFor="team-role">Atanacak Rol (RBAC)</label>
                      <select
                        id="team-role"
                        value={newRole}
                        onChange={(e) => setNewRole(e.target.value)}
                      >
                        {ASSIGNABLE_ROLES.map((r) => {
                          const meta = roles.find((x) => x.role === r);
                          return (
                            <option key={r} value={r}>
                              {r} {meta ? `— ${meta.titleTr}` : ''}
                            </option>
                          );
                        })}
                      </select>
                    </div>
                    <div className="field">
                      <label htmlFor="team-pass">Başlangıç Parolası {inviteOnly ? '(Davet modunda gizli)' : '(En az 8 karakter)'}</label>
                      <input
                        id="team-pass"
                        type="password"
                        required={!inviteOnly}
                        disabled={inviteOnly}
                        minLength={8}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder={inviteOnly ? 'Kullanıcı davet kodu ile belirler' : '••••••••'}
                      />
                    </div>
                  </div>

                  <label className="check-row" style={{ marginBottom: 12 }}>
                    <input
                      type="checkbox"
                      checked={inviteOnly}
                      onChange={(e) => setInviteOnly(e.target.checked)}
                    />
                    <span>
                      Doğrudan hesap yerine tek kullanımlık <strong>INV-... davet kodu</strong> üret (kullanıcı kendi parolası ve TTK/TBK beyanıyla katılır).
                    </span>
                  </label>

                  <button type="submit" className="btn btn-primary" disabled={busy}>
                    <UserPlus size={14} />
                    <span>{busy ? 'İşleniyor...' : inviteOnly ? 'Davet Kodu Üret' : 'Ekip Üyesini Doğrudan Ekle'}</span>
                  </button>
                </form>
              )}
            </div>

            {/* Section B: Dual-Mode Privacy & Support Grant Control */}
            <div className="panel">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <ShieldCheck size={16} style={{ color: 'var(--ok)' }} />
                  <h3>Çift Modlu Destek Erişim İzni (Mod 1 ↔ Mod 2)</h3>
                </div>
                <span className={`pill ${privacyMode === 'MODE_2_TIMED_SUPPORT_GRANT' ? 'warn' : 'ok'}`}>
                  {privacyMode === 'MODE_2_TIMED_SUPPORT_GRANT' ? 'MOD 2 AÇIK' : 'MOD 1 KİLİTLİ'}
                </span>
              </div>

              <div className="alert accent" style={{ marginBottom: 14 }}>
                <strong>Mod 1 (Varsayılan — Sıfır İçerik Erişimi):</strong> Platform ekibi sadece firma VKN ve kredi özetini görebilir; BOM ve teknik dosyalarınız HTTP 403 ile kilitlidir. İsterseniz aşağıdan süreli, salt-okunur <strong>Mod 2</strong> inceleme izni açıp tek tıkla iptal edebilirsiniz.
              </div>

              {!canGrantSupport ? (
                <div className="alert warn">
                  Destek erişim izni yönetmek için <code>support.grant</code> yetkisi gerekir (<code>tenant_owner</code>, <code>tenant_admin</code>, <code>legal_signer</code>).
                </div>
              ) : (
                <form onSubmit={handleCreateGrant}>
                  <div className="grid-2" style={{ gap: 12 }}>
                    <div className="field">
                      <label htmlFor="grant-draft">Kapsam (Belirli Taslak veya Tüm Taslaklar)</label>
                      <select
                        id="grant-draft"
                        value={grantDraftId}
                        onChange={(e) => setGrantDraftId(e.target.value)}
                      >
                        <option value="">Tüm Firma Taslakları (Genel Destek İzni)</option>
                        {drafts.map((d) => (
                          <option key={d.draftId} value={d.draftId}>
                            {d.productName} ({d.modelCode})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="field">
                      <label htmlFor="grant-hours">İzin Süresi</label>
                      <select
                        id="grant-hours"
                        value={grantHours}
                        onChange={(e) => setGrantHours(Number(e.target.value))}
                      >
                        <option value={1}>1 Saat (Acil İnceleme)</option>
                        <option value={24}>24 Saat (Standart Destek)</option>
                        <option value={72}>72 Saat (Denetim Hazırlığı)</option>
                      </select>
                    </div>
                  </div>
                  <div className="field">
                    <label htmlFor="grant-reason">Destek Erişim Gerekçesi</label>
                    <input
                      id="grant-reason"
                      type="text"
                      required
                      minLength={5}
                      value={grantReason}
                      onChange={(e) => setGrantReason(e.target.value)}
                      placeholder="Örn: CNC-900 PED/ATEX kural düğümü doğrulama desteği"
                    />
                  </div>
                  <button type="submit" className="btn btn-cyan" disabled={busy}>
                    <Unlock size={14} />
                    <span>{busy ? 'Açılıyor...' : 'Geçici Salt-Okunur Destek İzni Aç (Mod 2)'}</span>
                  </button>
                </form>
              )}
            </div>
          </div>

          {/* Active & Historical Support Grants + Audit Logs */}
          <div className="grid-2" style={{ marginBottom: 20 }}>
            <div className="panel">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                <h3>Destek Erişim İzinleri ({grants.length})</h3>
                <span className="mono-label">SALT-OKUNUR · TEK TIKLA İPTAL</span>
              </div>
              {grants.length === 0 ? (
                <div className="alert ok">
                  <CheckCircle2 size={14} /> Hiçbir aktif veya geçmiş destek izni yok — tüm teknik dosyalarınız %100 kapalı (Mod 1).
                </div>
              ) : (
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Kapsam &amp; Gerekçe</th>
                      <th>Bitiş</th>
                      <th>Durum</th>
                      <th>İşlem</th>
                    </tr>
                  </thead>
                  <tbody>
                    {grants.map((g) => (
                      <tr key={g.id}>
                        <td>
                          <strong>{g.compiledDraftId ? `Taslak: ${g.compiledDraftId.slice(0, 8)}…` : 'Tüm Firma Taslakları'}</strong>
                          <div className="mono-label">{g.reason}</div>
                        </td>
                        <td className="mono">{new Date(g.expiresAt).toLocaleString('tr-TR')}</td>
                        <td>
                          <span className={`pill ${g.status === 'active' ? 'warn' : g.status === 'revoked' ? 'danger' : ''}`}>
                            {g.status.toUpperCase()}
                          </span>
                        </td>
                        <td>
                          {g.status === 'active' && canGrantSupport ? (
                            <button
                              type="button"
                              className="btn btn-danger btn-sm"
                              disabled={busy}
                              onClick={() => handleRevokeGrant(g.id)}
                            >
                              İzni Anında İptal Et
                            </button>
                          ) : (
                            <span className="mono-label">—</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            <div className="panel">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <Eye size={16} style={{ color: 'var(--cyan)' }} />
                  <h3>Şeffaf Destek Erişim Kayıtları ({accessLogs.length})</h3>
                </div>
                <span className="mono-label">ÇİFT DEFTER İMZALI</span>
              </div>
              {accessLogs.length === 0 ? (
                <p style={{ color: 'var(--ink2)', fontSize: 13 }}>
                  Henüz hiçbir iç personel tarafından görüntülenmiş teknik taslağınız bulunmuyor.
                </p>
              ) : (
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Personel &amp; Rol</th>
                      <th>Taslak ID</th>
                      <th>İç SHA-256 Kanıtı</th>
                      <th>Tarih</th>
                    </tr>
                  </thead>
                  <tbody>
                    {accessLogs.map((l) => (
                      <tr key={l.id}>
                        <td>
                          <strong>{l.staffEmail}</strong>
                          <div className="mono-label">{l.staffRole}</div>
                        </td>
                        <td className="mono">{l.compiledDraftId.slice(0, 8)}…</td>
                        <td className="mono">{l.staffLedgerHash.slice(0, 14)}…</td>
                        <td className="mono">{new Date(l.accessedAt).toLocaleString('tr-TR')}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>

          {/* Current Members & Invitations Table */}
          <div className="panel" style={{ marginBottom: 20 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Users size={16} style={{ color: 'var(--cyan)' }} />
                <h3>Şirket İçi Kullanıcılar ({members.length}) &amp; Bekleyen Davetler ({invitations.length})</h3>
              </div>
              <span className="mono-label">SİZİN İZİNLERİNİZ: {userPermissions.length} YETKİ</span>
            </div>

            {!canReadTeam ? (
              <div className="alert warn">
                <ShieldAlert size={14} /> Mevcut rolünüz (<code>{userRole}</code>) şirket kullanıcı listesini görüntüleme (<code>team.read</code>) yetkisine sahip değildir.
              </div>
            ) : (
              <>
                <table className="data-table" style={{ marginBottom: invitations.length > 0 ? 18 : 0 }}>
                  <thead>
                    <tr>
                      <th>Kullanıcı</th>
                      <th>E-Posta</th>
                      <th>Rol</th>
                      <th>Durum</th>
                      <th>Yönetim</th>
                    </tr>
                  </thead>
                  <tbody>
                    {members.map((m) => (
                      <tr key={m.id}>
                        <td><strong>{m.fullName}</strong></td>
                        <td className="mono">{m.email}</td>
                        <td>
                          {canManageTeam ? (
                            <div className="field" style={{ marginBottom: 0 }}>
                              <select
                                aria-label={`${m.fullName} rolü`}
                                value={m.role === 'owner' ? 'tenant_owner' : m.role}
                                disabled={busy}
                                onChange={(e) => handleRoleOrStatusChange(m.id, { role: e.target.value })}
                              >
                                {ASSIGNABLE_ROLES.map((r) => (
                                  <option key={r} value={r}>
                                    {r}
                                  </option>
                                ))}
                              </select>
                            </div>
                          ) : (
                            <span className="pill">{m.role}</span>
                          )}
                        </td>
                        <td>
                          <span className={`pill ${m.isActive ? 'ok' : 'danger'}`}>
                            {m.isActive ? 'AKTİF' : 'PASİF'}
                          </span>
                        </td>
                        <td>
                          {canManageTeam ? (
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              disabled={busy}
                              onClick={() => handleRoleOrStatusChange(m.id, { isActive: !m.isActive })}
                            >
                              {m.isActive ? 'Pasife Al' : 'Aktifleştir'}
                            </button>
                          ) : (
                            <span className="mono-label">—</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                {invitations.length > 0 ? (
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Davet Edilen</th>
                        <th>Rol</th>
                        <th>Davet Kodu</th>
                        <th>Durum</th>
                      </tr>
                    </thead>
                    <tbody>
                      {invitations.map((inv) => (
                        <tr key={inv.id}>
                          <td>
                            <strong>{inv.fullName}</strong>
                            <div className="mono-label">{inv.email}</div>
                          </td>
                          <td><span className="pill">{inv.role}</span></td>
                          <td className="mono">{inv.inviteCode}</td>
                          <td><span className={`pill ${inv.status === 'pending' ? 'warn' : 'ok'}`}>{inv.status.toUpperCase()}</span></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : null}
              </>
            )}
          </div>

          {/* Customer Role Catalog Matrix */}
          <div className="panel">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <h3>Kurumsal Müşteri Rol Kataloğu (6 Görev Ayrımı Rolü)</h3>
              <span className="mono-label">SERVER-SIDE RBAC ENFORCEMENT</span>
            </div>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Rol Kodu &amp; Unvanı</th>
                  <th>Görev Sınırları</th>
                  <th>İzin Kapsamı</th>
                </tr>
              </thead>
              <tbody>
                {roles.map((r) => (
                  <tr key={r.role}>
                    <td>
                      <div className="mono" style={{ fontWeight: 700 }}>{r.role}</div>
                      <div style={{ fontSize: 12.5, color: 'var(--ink2)' }}>{r.titleTr}</div>
                    </td>
                    <td style={{ fontSize: 13, color: 'var(--ink2)' }}>{r.descriptionTr}</td>
                    <td>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                        {r.permissions.map((p) => (
                          <span key={p} className="pill" style={{ fontSize: 10 }}>
                            {p}
                          </span>
                        ))}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
