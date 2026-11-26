import { useState } from 'react';
import { Coins, Eye, FileText, Lock, MessageSquarePlus, ShieldAlert, Unlock } from 'lucide-react';
import {
  staffClient,
  type StaffCustomerDetail,
  type StaffInspectedDraftResponse,
  type StaffProfile,
  type TenantQbrResponse
} from '../api/staffClient';

interface CustomerInspectorPanelProps {
  staff: StaffProfile;
  detail: StaffCustomerDetail;
  healthScore?: number;
  onRefresh: () => Promise<void>;
}

export function CustomerInspectorPanel({ staff, detail, healthScore, onRefresh }: CustomerInspectorPanelProps) {
  const [creditDelta, setCreditDelta] = useState(5);
  const [nextTier, setNextTier] = useState(detail.customer.subscriptionTier);
  const [amountUsd, setAmountUsd] = useState(0);
  const [paymentReference, setPaymentReference] = useState('');
  const [billingInterval, setBillingInterval] = useState<'monthly' | 'annual'>('monthly');
  const [creditReason, setCreditReason] = useState('Kurumsal fatura mutabakatı kredi eklemesi');
  const [statusReason, setStatusReason] = useState('Operasyonel hesap durumu güncellemesi');
  const [noteCategory, setNoteCategory] = useState<'support' | 'billing' | 'compliance' | 'security'>('support');
  const [noteText, setNoteText] = useState('');
  const [confirmAction, setConfirmAction] = useState<null | {
    title: string;
    message: string;
    onConfirm: () => Promise<void>;
  }>(null);
  const [qbrData, setQbrData] = useState<TenantQbrResponse['qbr'] | null>(null);

  const [inspected, setInspected] = useState<StaffInspectedDraftResponse | null>(null);
  const [inspectError, setInspectError] = useState<{ code?: string; message: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const canAdjustBilling = staff.permissions.includes('staff.billing.adjust');
  const canToggleStatus = staff.permissions.includes('staff.customers.status');
  const canAddNotes = staff.permissions.includes('staff.support.notes');
  const canInspectDraft = staff.permissions.includes('staff.support.inspect_granted_draft');

  async function executeStatusToggle() {
    setBusy(true);
    setErr(null);
    setFeedback(null);
    try {
      await staffClient.updateCustomerStatus(detail.customer.id, {
        isActive: !detail.customer.isActive,
        reason: statusReason
      });
      setFeedback(`Hesap durumu güncellendi: ${!detail.customer.isActive ? 'AKTİF' : 'PASİF'}`);
      await onRefresh();
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  function handleStatusToggleClick() {
    if (detail.customer.isActive) {
      setConfirmAction({
        title: 'Müşteri Hesabını Askıya Al',
        message: `${detail.customer.companyName} hesabı pasife alınacak ve tüm kullanıcı JWT oturumları engellenecek. Devam edilsin mi?`,
        onConfirm: executeStatusToggle
      });
    } else {
      void executeStatusToggle();
    }
  }

  async function executeAdjustCredits() {
    setBusy(true);
    setErr(null);
    setFeedback(null);
    try {
      const res = await staffClient.adjustCustomerCredits(detail.customer.id, {
        creditDelta,
        subscriptionTier: nextTier,
        amountUsd: amountUsd > 0 ? amountUsd : undefined,
        paymentReference: paymentReference.trim() || undefined,
        billingInterval,
        reason: creditReason
      });
      setFeedback(
        `Kredi/paket güncellendi: ${res.subscriptionTier} · Yeni bakiye ${res.draftCredits} kredi (staff_audit_ledger kaydedildi).`
      );
      setPaymentReference('');
      await onRefresh();
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  function handleAdjustCredits(e: React.FormEvent) {
    e.preventDefault();
    setConfirmAction({
      title: 'Kredi & Paket Değişikliğini Onayla',
      message: `${detail.customer.companyName} için paket "${nextTier}", kredi değişimi "${creditDelta >= 0 ? `+${creditDelta}` : creditDelta}", tahsilat "$${amountUsd}" olarak işlenecek.`,
      onConfirm: executeAdjustCredits
    });
  }

  async function handleFetchQbr() {
    setBusy(true);
    setErr(null);
    try {
      const res = await staffClient.getTenantQbr(detail.customer.id);
      setQbrData(res.qbr);
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  function handleDownloadQbrHtml() {
    if (!qbrData) return;
    const blob = new Blob([qbrData.reportHtml], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `QBR_${detail.customer.vkn}_${new Date().toISOString().slice(0, 10)}.html`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleAddNote(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    setFeedback(null);
    try {
      await staffClient.addCustomerNote(detail.customer.id, {
        category: noteCategory,
        noteText
      });
      setNoteText('');
      setFeedback('İç destek notu yalnızca staff_db.staff_tenant_notes tablosuna işlendi.');
      await onRefresh();
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  async function handleInspectDraft(draftId: string) {
    setBusy(true);
    setInspectError(null);
    setInspected(null);
    try {
      const res = await staffClient.inspectGrantedDraft(detail.customer.id, draftId);
      setInspected(res);
    } catch (e) {
      const typed = e as Error & { code?: string };
      setInspectError({
        code: typed.code,
        message: typed.message
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {err ? <div className="alert danger">{err}</div> : null}
      {feedback ? <div className="alert ok">{feedback}</div> : null}

      {/* Customer Meta Overview */}
      <div className="card">
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
          <div>
            <div className="mono-label">SEÇİLİ KURUMSAL KİRACI (CUSTOMER_DB META VERİSİ)</div>
            <h2 style={{ marginTop: 4 }}>{detail.customer.companyName}</h2>
            <div className="mono" style={{ fontSize: 12, color: 'var(--ink2)' }}>
              VKN: {detail.customer.vkn} · {detail.customer.address}
            </div>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
            {typeof healthScore === 'number' ? (
              <span className={`pill ${healthScore >= 75 ? 'ok' : healthScore >= 50 ? 'warn' : 'danger'}`}>
                SAĞLIK SKORU: {healthScore}/100
              </span>
            ) : null}
            <span className={`pill ${detail.customer.isActive ? 'ok' : 'danger'}`}>
              {detail.customer.isActive ? 'HESAP AKTİF' : 'ASKIYA ALINMIŞ'}
            </span>
            <span className="pill accent">
              {detail.customer.subscriptionTier} · {detail.customer.draftCredits} KREDİ
            </span>
            <button type="button" className="btn btn-sm" disabled={busy} onClick={handleFetchQbr}>
              <FileText size={12} />
              <span>QBR Raporu</span>
            </button>
            {canToggleStatus ? (
              <button
                type="button"
                className={`btn btn-sm ${detail.customer.isActive ? 'btn-danger' : 'btn-ok'}`}
                disabled={busy}
                onClick={handleStatusToggleClick}
              >
                {detail.customer.isActive ? 'Hesabı Askıya Al' : 'Hesabı Aktifleştir'}
              </button>
            ) : null}
          </div>
        </div>
        {qbrData ? (
          <div style={{ marginTop: 12, padding: 12, borderRadius: 8, background: 'var(--elevated)', border: '1px solid var(--hair-strong)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <div className="mono-label">
                QBR ÖZETİ · TASLAK: {qbrData.totalDrafts} (MÜHÜRLÜ: {qbrData.signedCount}) · ORT. HAZIRLIK: %{qbrData.avgMarketReadiness} · AÇIK KİLİT: {qbrData.openLocksTotal} · TOPLAM TAHSİLAT: ${qbrData.totalPaidUsd.toFixed(2)}
              </div>
              <button type="button" className="btn btn-primary btn-sm" onClick={handleDownloadQbrHtml}>
                HTML QBR İndir
              </button>
            </div>
          </div>
        ) : null}
        {canToggleStatus ? (
          <div className="field" style={{ marginTop: 12, marginBottom: 0 }}>
            <label htmlFor="status-reason">Durum Değişiklik Denetim Gerekçesi</label>
            <input
              id="status-reason"
              type="text"
              value={statusReason}
              onChange={(e) => setStatusReason(e.target.value)}
            />
          </div>
        ) : null}
      </div>

      {/* Finance Credits + Internal Staff Notes */}
      <div className="grid-2">
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
              <Coins size={15} style={{ color: 'var(--ok)' }} />
              <h3>Finans Operasyon · Kredi &amp; Paket Düzeltme</h3>
            </div>
            <span className="pill">{canAdjustBilling ? 'staff.billing.adjust' : 'YETKİSİZ'}</span>
          </div>

          {!canAdjustBilling ? (
            <div className="alert warn">
              Rolünüz (<code>{staff.role}</code>) müşteri kredisi değiştiremez (yalnızca <code>staff_super_admin</code> ve <code>staff_finance_ops</code>).
            </div>
          ) : (
            <form onSubmit={handleAdjustCredits}>
              <div className="grid-2" style={{ gap: 10 }}>
                <div className="field">
                  <label htmlFor="credit-delta">Kredi Değişimi (+/-)</label>
                  <input
                    id="credit-delta"
                    type="number"
                    value={creditDelta}
                    onChange={(e) => setCreditDelta(Number(e.target.value))}
                  />
                </div>
                <div className="field">
                  <label htmlFor="credit-tier">Abonelik Paketi</label>
                  <select id="credit-tier" value={nextTier} onChange={(e) => setNextTier(e.target.value)}>
                    <option value="free_trial">free_trial</option>
                    <option value="single_credit_49">single_credit_49</option>
                    <option value="consultant_pro_79">consultant_pro_79</option>
                    <option value="factory_249">factory_249</option>
                  </select>
                </div>
              </div>
              <div className="grid-2" style={{ gap: 10 }}>
                <div className="field">
                  <label htmlFor="credit-amount">Havale / Tahsilat Net (USD)</label>
                  <input
                    id="credit-amount"
                    type="number"
                    min={0}
                    step="0.01"
                    value={amountUsd}
                    onChange={(e) => setAmountUsd(Number(e.target.value))}
                  />
                </div>
                <div className="field">
                  <label htmlFor="credit-interval">Faturalama Döngüsü</label>
                  <select
                    id="credit-interval"
                    value={billingInterval}
                    onChange={(e) => setBillingInterval(e.target.value as 'monthly' | 'annual')}
                  >
                    <option value="monthly">Aylık</option>
                    <option value="annual">Yıllık</option>
                  </select>
                </div>
              </div>
              <div className="field">
                <label htmlFor="credit-ref">Dekont / Fatura Referansı (Opsiyonel)</label>
                <input
                  id="credit-ref"
                  type="text"
                  value={paymentReference}
                  onChange={(e) => setPaymentReference(e.target.value)}
                  placeholder="EFT-2026-001"
                />
              </div>
              <div className="field">
                <label htmlFor="credit-reason">Muhasebe / Denetim Gerekçesi</label>
                <input
                  id="credit-reason"
                  type="text"
                  required
                  value={creditReason}
                  onChange={(e) => setCreditReason(e.target.value)}
                />
              </div>
              <button type="submit" className="btn btn-ok btn-sm" disabled={busy}>
                Kredi &amp; Paket Güncelle
              </button>
            </form>
          )}
        </div>

        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
              <MessageSquarePlus size={15} style={{ color: 'var(--accent)' }} />
              <h3>İç Operasyon Notları (<code>staff_db</code>)</h3>
            </div>
            <span className="pill">{detail.staffNotes.length} NOT</span>
          </div>

          {canAddNotes ? (
            <form onSubmit={handleAddNote} style={{ marginBottom: 12 }}>
              <div className="grid-2" style={{ gap: 10 }}>
                <div className="field">
                  <label htmlFor="note-cat">Kategori</label>
                  <select
                    id="note-cat"
                    value={noteCategory}
                    onChange={(e) =>
                      setNoteCategory(e.target.value as 'support' | 'billing' | 'compliance' | 'security')
                    }
                  >
                    <option value="support">Destek</option>
                    <option value="billing">Finans</option>
                    <option value="compliance">Uyumluluk</option>
                    <option value="security">Güvenlik</option>
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="note-text">İç Not</label>
                  <input
                    id="note-text"
                    type="text"
                    required
                    minLength={3}
                    value={noteText}
                    onChange={(e) => setNoteText(e.target.value)}
                    placeholder="Müşteri destek talebi notu..."
                  />
                </div>
              </div>
              <button type="submit" className="btn btn-primary btn-sm" disabled={busy}>
                staff_db&apos;ye Not Kaydet
              </button>
            </form>
          ) : null}

          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 160, overflowY: 'auto' }}>
            {detail.staffNotes.length === 0 ? (
              <span style={{ color: 'var(--ink2)', fontSize: 12.5 }}>Henüz iç destek notu yok.</span>
            ) : (
              detail.staffNotes.map((n) => (
                <div key={n.id} style={{ padding: 8, borderRadius: 6, background: 'var(--elevated)', border: '1px solid var(--hair)' }}>
                  <div className="mono-label">
                    [{n.category}] {n.authorEmail} · {new Date(n.createdAt).toLocaleString('tr-TR')}
                  </div>
                  <div style={{ fontSize: 12.5, marginTop: 3 }}>{n.noteText}</div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Dual-Mode Privacy Gate & Draft Headers */}
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <div>
            <h3>Müşteri Taslak Başlıkları &amp; Çift Modlu İnceleme Kalkanı</h3>
            <span className="mono-label">
              MOD 1: YALNIZCA SHA-256 VE BAŞLIK GÖRÜNÜR · MOD 2: MÜŞTERİ DESTEK İZNİ AÇIKSA SALT-OKUNUR İÇERİK AÇILIR
            </span>
          </div>
          <span className="pill">{detail.draftHeaders.length} TASLAK</span>
        </div>

        {inspectError ? (
          <div className="alert danger" style={{ marginBottom: 12 }}>
            <ShieldAlert size={14} /> <strong>{inspectError.code || 'ERİŞİM ENGELİ'}:</strong> {inspectError.message}
          </div>
        ) : null}

        {detail.draftHeaders.length === 0 ? (
          <p style={{ color: 'var(--ink2)', fontSize: 13 }}>Bu kiracının henüz derlenmiş teknik taslağı yok.</p>
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                <th>Ürün / Model</th>
                <th>SHA-256 Özet</th>
                <th>Destek İzin Durumu</th>
                <th>İnceleme (Mod 1 / Mod 2)</th>
              </tr>
            </thead>
            <tbody>
              {detail.draftHeaders.map((d) => (
                <tr key={d.draftId}>
                  <td>
                    <strong>{d.productName}</strong>
                    <div className="mono-label">{d.modelCode} · {d.outputLanguage}</div>
                  </td>
                  <td className="mono">{d.inputPayloadSha256.slice(0, 14)}…</td>
                  <td>
                    <span className={`pill ${d.hasActiveSupportGrant ? 'warn' : 'ok'}`}>
                      {d.hasActiveSupportGrant ? <Unlock size={11} /> : <Lock size={11} />}
                      <span>{d.hasActiveSupportGrant ? 'MOD 2: İZİN AÇIK' : 'MOD 1: KİLİTLİ'}</span>
                    </span>
                  </td>
                  <td>
                    {canInspectDraft ? (
                      <button
                        type="button"
                        className={`btn btn-sm ${d.hasActiveSupportGrant ? 'btn-primary' : ''}`}
                        disabled={busy}
                        onClick={() => handleInspectDraft(d.draftId)}
                      >
                        <Eye size={12} />
                        <span>{d.hasActiveSupportGrant ? 'Taslağı İncele (Salt-Okunur)' : 'Erişim Testi Yap (403)'}</span>
                      </button>
                    ) : (
                      <span className="pill danger">ROL YETKİSİZ (403)</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {inspected ? (
          <div style={{ marginTop: 16, padding: 14, borderRadius: 8, background: 'var(--elevated)', border: '1px solid var(--warn)' }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 10 }}>
              <span className="pill warn">MOD 2 AKTİF · SALT-OKUNUR DESTEK İNCELEMESİ</span>
              <span className="mono-label">staff_audit_ledger: {inspected.staffAuditHash.slice(0, 18)}…</span>
            </div>
            <div style={{ fontSize: 13, marginBottom: 8 }}>
              <strong>{inspected.draft.productName}</strong> ({inspected.draft.modelCode}) — Gerekçe: <em>{inspected.grant.reason}</em>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
              {(inspected.draft.dagResult.docDirectives || [])
                .filter((d) => d.status === 'active_in_doc' || !d.status)
                .map((dir, idx) => (
                  <span key={idx} className="pill ok">
                    {dir.code} · {dir.nameTr}
                  </span>
                ))}
            </div>
            {(inspected.draft.dagResult.excludedDirectives?.length ?? 0) > 0 ? (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
                {(inspected.draft.dagResult.excludedDirectives ?? []).map((ex, idx) => (
                  <span key={idx} className="pill danger" title={ex.reasonTr || ''}>
                    HARİÇ: {ex.code}
                  </span>
                ))}
              </div>
            ) : null}
            {inspected.draft.inputVector ? (
              <div style={{ marginBottom: 8, padding: 8, borderRadius: 6, background: 'var(--bg)', border: '1px solid var(--hair)', fontSize: 11.5 }}>
                <div className="mono-label" style={{ marginBottom: 4 }}>MÜHENDİSLİK GİRDİ VEKTÖRÜ &amp; BOM SATIRLARI</div>
                <div>
                  <strong>C-Tipi:</strong> {inspected.draft.inputVector.machineSubCategory || 'general'} ·{' '}
                  <strong>AC/DC:</strong> {inspected.draft.inputVector.voltageAc ?? 0}V / {inspected.draft.inputVector.voltageDc ?? 0}V ·{' '}
                  <strong>Basınç:</strong> {inspected.draft.inputVector.maxPressureBar ?? 0} bar / {inspected.draft.inputVector.vesselVolumeL ?? 0} L ·{' '}
                  <strong>ATEX:</strong> {inspected.draft.inputVector.atexZone || 'none'} ·{' '}
                  <strong>Arz:</strong> {inspected.draft.inputVector.marketDate || '-'}
                </div>
                {(inspected.draft.inputVector.bomRows?.length ?? 0) > 0 ? (
                  <div className="table-scroll-wrap" style={{ maxHeight: 130, overflowY: 'auto', marginTop: 6 }}>
                    <table className="data-table">
                      <thead>
                        <tr><th>Parça Kodu</th><th>Açıklama</th><th>Kategori</th><th>Adet</th></tr>
                      </thead>
                      <tbody>
                        {(inspected.draft.inputVector.bomRows ?? []).map((b, bi) => (
                          <tr key={bi}>
                            <td className="mono">{b.partCode}</td>
                            <td>{b.name}</td>
                            <td className="mono">{b.category || 'other'}</td>
                            <td className="mono">{b.quantity ?? 1} {b.unit || 'pcs'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : null}
              </div>
            ) : null}
            <div className="mono-label" style={{ marginBottom: 8 }}>
              BÖLÜM SAYISI: {inspected.draft.documentIr.sections?.length ?? 0} · TETİKLENEN KURAL:{' '}
              {inspected.draft.dagResult.triggeredRules?.length ?? 0} · MÜŞTERİ ŞEFFAFLIK KAYDINA YAZILDI
            </div>
            {(inspected.draft.dagResult.triggeredRules?.length ?? 0) > 0 ? (
              <details style={{ fontSize: 11.5, marginBottom: 8 }}>
                <summary className="mono-label" style={{ cursor: 'pointer' }}>
                  Tetiklenen Tüm Kurallar ({inspected.draft.dagResult.triggeredRules?.length ?? 0})
                </summary>
                <div style={{ maxHeight: 160, overflowY: 'auto', marginTop: 4, lineHeight: 1.5 }}>
                  {(inspected.draft.dagResult.triggeredRules ?? [])
                    .map((r) => `${r.id} (${r.normativeCode})`)
                    .join(' · ')}
                </div>
              </details>
            ) : null}
            {(inspected.draft.dagResult.evidenceLocks?.length ?? 0) > 0 ? (
              <div className="mono-label" style={{ marginBottom: 8 }}>
                KANIT KİLİTLERİ:{' '}
                {(inspected.draft.dagResult.evidenceLocks ?? []).filter((l) => l.status === 'locked').length} AÇIK /{' '}
                {inspected.draft.dagResult.evidenceLocks?.length ?? 0} TOPLAM
              </div>
            ) : null}
            {(inspected.draft.evidenceUploads?.length ?? 0) > 0 ? (
              <div style={{ marginTop: 10, marginBottom: 8 }}>
                <div className="mono-label" style={{ marginBottom: 4 }}>
                  YÜKLÜ KANIT PDF BELGELERİ ({inspected.draft.evidenceUploads?.length})
                </div>
                <div className="table-scroll-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Kilit</th>
                        <th>Dosya</th>
                        <th>Durum</th>
                        <th>SHA-256</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(inspected.draft.evidenceUploads ?? []).map((ev) => (
                        <tr key={ev.id}>
                          <td className="mono">{ev.lockCode}</td>
                          <td>{ev.fileName}</td>
                          <td><span className={`pill ${ev.reviewStatus === 'rejected' ? 'danger' : 'ok'}`}>{ev.reviewStatus}</span></td>
                          <td className="mono">{ev.fileSha256.slice(0, 14)}…</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : null}
            {(inspected.draft.documentIr.sections?.length ?? 0) > 0 ? (
              <details style={{ fontSize: 11.5 }}>
                <summary className="mono-label" style={{ cursor: 'pointer' }}>
                  DocumentIR Bölümleri ({inspected.draft.documentIr.sections?.length ?? 0})
                </summary>
                <ul style={{ margin: '6px 0 0 16px', padding: 0 }}>
                  {(inspected.draft.documentIr.sections ?? []).map((sec) => (
                    <li key={sec.id}>
                      <strong>{sec.titleTr || sec.title || sec.id}</strong> — {sec.paragraphs?.[0]?.slice(0, 120) ?? ''}
                    </li>
                  ))}
                </ul>
              </details>
            ) : null}
          </div>
        ) : null}
      </div>

      {/* Credit Ledger & Support Grants Summary */}
      <div className="grid-2" style={{ gap: 12 }}>
        <div className="card">
          <h3 style={{ marginBottom: 8 }}>Kredi &amp; Tahsilat Hareketleri ({detail.creditLedger.length})</h3>
          {detail.creditLedger.length === 0 ? (
            <div className="mono-label">Kayıt yok.</div>
          ) : (
            <table className="data-table">
              <thead>
                <tr>
                  <th>Tür</th>
                  <th>Delta</th>
                  <th>Tutar</th>
                </tr>
              </thead>
              <tbody>
                {detail.creditLedger.slice(0, 6).map((c) => (
                  <tr key={c.id}>
                    <td className="mono">{c.entryType}</td>
                    <td className="mono">{c.creditDelta >= 0 ? `+${c.creditDelta}` : c.creditDelta}</td>
                    <td className="mono">${Number(c.amountUsd).toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
        <div className="card">
          <h3 style={{ marginBottom: 8 }}>Mod 2 Destek İzin Geçmişi ({detail.supportGrants.length})</h3>
          {detail.supportGrants.length === 0 ? (
            <div className="mono-label">İzin kaydı yok.</div>
          ) : (
            <table className="data-table">
              <thead>
                <tr>
                  <th>Durum</th>
                  <th>Gerekçe</th>
                  <th>Bitiş</th>
                </tr>
              </thead>
              <tbody>
                {detail.supportGrants.slice(0, 6).map((g) => (
                  <tr key={g.id}>
                    <td><span className={`pill ${g.status === 'active' ? 'warn' : ''}`}>{g.status}</span></td>
                    <td style={{ fontSize: 11.5 }}>{g.reason}</td>
                    <td className="mono" style={{ fontSize: 11 }}>{new Date(g.expiresAt).toLocaleString('tr-TR')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Tenant Users List */}
      <div className="card">
        <h3 style={{ marginBottom: 10 }}>Müşteri Firma İçi Kullanıcıları ({detail.users.length})</h3>
        <table className="data-table">
          <thead>
            <tr>
              <th>Ad Soyad</th>
              <th>E-Posta</th>
              <th>Müşteri Rolü</th>
              <th>Durum</th>
            </tr>
          </thead>
          <tbody>
            {detail.users.map((u) => (
              <tr key={u.id}>
                <td><strong>{u.fullName}</strong></td>
                <td className="mono">{u.email}</td>
                <td><span className="pill">{u.role}</span></td>
                <td>
                  <span className={`pill ${u.isActive ? 'ok' : 'danger'}`}>{u.isActive ? 'AKTİF' : 'PASİF'}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {confirmAction ? (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card">
            <h3 style={{ marginBottom: 8 }}>{confirmAction.title}</h3>
            <p style={{ fontSize: 13, color: 'var(--ink2)', marginBottom: 16 }}>{confirmAction.message}</p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button type="button" className="btn btn-sm" onClick={() => setConfirmAction(null)}>
                Vazgeç
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={async () => {
                  const fn = confirmAction.onConfirm;
                  setConfirmAction(null);
                  await fn();
                }}
              >
                Onayla ve İşle
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
