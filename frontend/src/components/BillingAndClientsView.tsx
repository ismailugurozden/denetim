import { useEffect, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  CreditCard,
  FileText,
  KeyRound,
  Pencil,
  PlusCircle,
  ReceiptText,
  Trash2,
  X
} from 'lucide-react';
import { validateTaxOrVatId } from '@isohaccp/compiler-core';
import {
  apiClient,
  type BillingPlan,
  type ConsultantClient,
  type ProformaQuoteResponse,
  type TenantApiKeyItem,
  type TenantProfile
} from '../api/client';

interface BillingAndClientsViewProps {
  tenant: TenantProfile | null;
  clients: ConsultantClient[];
  userPermissions?: string[];
  onTenantUpdated: (tenant: TenantProfile) => void;
  onClientsUpdated: (clients: ConsultantClient[]) => void;
  onRequireAuth: () => void;
}

export function BillingAndClientsView({
  tenant,
  clients,
  userPermissions = [],
  onTenantUpdated,
  onClientsUpdated,
  onRequireAuth
}: BillingAndClientsViewProps) {
  const [plans, setPlans] = useState<BillingPlan[]>([]);
  const [billingInterval, setBillingInterval] = useState<'monthly' | 'annual'>('monthly');
  const [paymentStatus, setPaymentStatus] = useState<{
    mode: 'stripe' | 'iyzico' | 'sandbox' | 'disabled';
    ready: boolean;
  } | null>(null);
  const [ledger, setLedger] = useState<
    Array<{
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
    }>
  >([]);
  const [clientName, setClientName] = useState('');
  const [clientCountry, setClientCountry] = useState('TR');
  const [clientVkn, setClientVkn] = useState('');
  const [clientAddress, setClientAddress] = useState('');
  const [sector, setSector] = useState('Gıda Makineleri');
  const [editingClient, setEditingClient] = useState<ConsultantClient | null>(null);
  const [proformaQuote, setProformaQuote] = useState<ProformaQuoteResponse | null>(null);

  const [apiKeys, setApiKeys] = useState<TenantApiKeyItem[]>([]);
  const [newKeyName, setNewKeyName] = useState('SAP-ERP-Connector');
  const [issuedRawKey, setIssuedRawKey] = useState<string | null>(null);

  const [loadingPlan, setLoadingPlan] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const canManageBilling = userPermissions.length === 0 || userPermissions.includes('billing.manage');
  const canManageClients = userPermissions.length === 0 || userPermissions.includes('clients.manage');
  const canManageKeys = tenant?.subscriptionTier === 'factory_249' && (userPermissions.length === 0 || userPermissions.includes('team.manage'));

  useEffect(() => {
    apiClient
      .getPlans()
      .then((res) => {
        setPlans(res.plans);
        if (res.paymentProvider) setPaymentStatus(res.paymentProvider);
      })
      .catch(() => {});

    if (tenant) {
      apiClient
        .getBillingLedger()
        .then((res) => setLedger(res.entries))
        .catch(() => {});
      if (canManageKeys) {
        apiClient
          .listApiKeys()
          .then((res) => setApiKeys(res.apiKeys))
          .catch(() => {});
      }
    }
  }, [tenant, canManageKeys]);

  async function handleCheckout(planId: BillingPlan['id']) {
    if (!tenant) {
      onRequireAuth();
      return;
    }
    setLoadingPlan(planId);
    setMsg(null);
    setErr(null);
    try {
      const res = await apiClient.checkoutPlan(planId, billingInterval);
      if (res.disabled) {
        setErr(res.message);
        return;
      }
      if (res.redirected) {
        setMsg(res.message);
        return;
      }
      if (res.tenant) {
        onTenantUpdated(res.tenant);
      }
      setMsg(res.message);
      const l = await apiClient.getBillingLedger();
      setLedger(l.entries);
    } catch (error) {
      setErr(error instanceof Error ? error.message : String(error));
    } finally {
      setLoadingPlan(null);
    }
  }

  async function handleRequestProforma(planId: BillingPlan['id']) {
    if (!tenant) {
      onRequireAuth();
      return;
    }
    setErr(null);
    try {
      const q = await apiClient.createProforma(planId, billingInterval);
      setProformaQuote(q);
    } catch (error) {
      setErr(error instanceof Error ? error.message : String(error));
    }
  }

  function handleDownloadProforma() {
    if (!proformaQuote) return;
    const blob = new Blob([proformaQuote.proformaHtml], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${proformaQuote.invoiceNo}.html`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleCreateOrUpdateClient(e: React.FormEvent) {
    e.preventDefault();
    if (!tenant) {
      onRequireAuth();
      return;
    }
    setErr(null);
    setMsg(null);
    try {
      if (editingClient) {
        const res = await apiClient.updateClient(editingClient.id, {
          clientName,
          clientAddress,
          sector,
          countryCode: clientCountry
        });
        onClientsUpdated(clients.map((c) => (c.id === res.client.id ? res.client : c)));
        setEditingClient(null);
        setClientName('');
        setClientVkn('');
        setClientAddress('');
        setMsg(`Müşteri güncellendi: ${res.client.clientName}`);
      } else {
        const res = await apiClient.createClient({
          clientName,
          clientVkn,
          clientAddress,
          sector,
          countryCode: clientCountry
        });
        onClientsUpdated([res.client, ...clients]);
        setClientName('');
        setClientVkn('');
        setClientAddress('');
        setMsg(`Müşteri çalışma alanı eklendi: ${res.client.clientName}`);
      }
    } catch (error) {
      setErr(error instanceof Error ? error.message : String(error));
    }
  }

  async function handleDeleteClient(id: string) {
    setErr(null);
    setMsg(null);
    try {
      await apiClient.deleteClient(id);
      onClientsUpdated(clients.filter((c) => c.id !== id));
      setMsg('Müşteri çalışma alanı silindi.');
    } catch (error) {
      setErr(error instanceof Error ? error.message : String(error));
    }
  }

  async function handleCreateApiKey(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    setIssuedRawKey(null);
    try {
      const res = await apiClient.createApiKey(newKeyName);
      setIssuedRawKey(res.apiKey.rawKey);
      const list = await apiClient.listApiKeys();
      setApiKeys(list.apiKeys);
    } catch (error) {
      setErr(error instanceof Error ? error.message : String(error));
    }
  }

  async function handleRevokeApiKey(id: string) {
    setErr(null);
    try {
      await apiClient.revokeApiKey(id);
      const list = await apiClient.listApiKeys();
      setApiKeys(list.apiKeys);
    } catch (error) {
      setErr(error instanceof Error ? error.message : String(error));
    }
  }

  const vknCheck = validateTaxOrVatId(clientVkn, clientCountry);
  const isTurkey = !tenant?.countryCode || tenant.countryCode.toUpperCase() === 'TR';

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="mono-label">BÖLÜM 04 · TİCARİ PAKETLER, PROFORMA &amp; DANIŞMAN ÇALIŞMA ALANLARI</div>
          <h1>Abonelik Paketleri, KDV / Proforma &amp; Müşteri Çalışma Alanları</h1>
        </div>
        {tenant ? (
          <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
            <span className="pill cyan">PAKET: {tenant.subscriptionTier.toUpperCase()}</span>
            <span className="pill ok">KALAN KREDİ: {tenant.draftCredits}</span>
          </div>
        ) : null}
      </div>

      {msg ? <div className="alert ok">{msg}</div> : null}
      {err ? <div className="alert danger">{err}</div> : null}

      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 12,
          flexWrap: 'wrap',
          marginBottom: 14
        }}
      >
        <div className="segmented-group" role="group" aria-label="Faturalama Periyodu">
          <button
            type="button"
            className={`seg-btn ${billingInterval === 'monthly' ? 'active' : ''}`}
            onClick={() => setBillingInterval('monthly')}
          >
            Aylık Ödeme
          </button>
          <button
            type="button"
            className={`seg-btn ${billingInterval === 'annual' ? 'active' : ''}`}
            onClick={() => setBillingInterval('annual')}
          >
            Yıllık (%20 İndirimli)
          </button>
        </div>
        <span className="mono-label">
          {isTurkey
            ? '3065 SAYILI KDVK UYARINCA FİYATLARA + %20 KDV EKLENİR · AB B2B FİRMALARI İÇİN %0 TERS İBRAZ'
            : 'AB B2B TERS İBRAZ (REVERSE CHARGE · %0 VAT)'}
        </span>
      </div>

      {paymentStatus ? (
        <div className={`alert ${paymentStatus.ready ? 'ok' : 'accent'}`} style={{ marginBottom: 16 }}>
          <strong>Ödeme Altyapısı ({paymentStatus.mode.toUpperCase()}):</strong>{' '}
          {paymentStatus.ready
            ? 'Canlı kart/abonelik ödemesi aktif.'
            : 'Online ödeme kanalı henüz tanımlı değil — Proforma Fatura alıp Kurumsal Havale / EFT veya test sandbox üzerinden kredi tanımlayabilirsiniz.'}
        </div>
      ) : null}

      <div className="grid-3" style={{ marginBottom: 24 }}>
        {plans.map((p) => {
          const isSingle = p.id === 'single_credit_49';
          const netPrice = isSingle
            ? p.priceUsd
            : billingInterval === 'annual'
              ? p.annualPriceUsd ?? Math.round(p.priceUsd * 12 * 0.8)
              : p.priceUsd;
          const vatRate = isTurkey ? 20 : 0;
          const vatAmt = Number(((netPrice * vatRate) / 100).toFixed(2));
          const grossAmt = Number((netPrice + vatAmt).toFixed(2));

          return (
            <div key={p.id} className="panel" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
              <div>
                <div className="mono-label" style={{ color: 'var(--cyan)' }}>
                  {isSingle ? 'TEK SEFERLİK' : billingInterval === 'annual' ? 'YILLIK %20 İNDİRİMLİ' : 'AYLIK ABONELİK'}
                </div>
                <h2 style={{ marginTop: 6 }}>{p.nameTr}</h2>
                <div
                  style={{
                    fontFamily: 'Bricolage Grotesque, sans-serif',
                    fontSize: 34,
                    fontWeight: 700,
                    margin: '10px 0 4px'
                  }}
                >
                  ${netPrice}{' '}
                  <span style={{ fontSize: 13, color: 'var(--mute)', fontWeight: 500 }}>
                    {isSingle ? '/ tekil ürün' : billingInterval === 'annual' ? '/ yıl (+ KDV)' : '/ ay (+ KDV)'}
                  </span>
                </div>
                <div className="mono-label" style={{ marginBottom: 10 }}>
                  KDV %${vatRate}: ${vatAmt.toFixed(2)} · Genel Toplam: ${grossAmt.toFixed(2)} USD
                </div>
                <p style={{ fontSize: 13, color: 'var(--ink2)', lineHeight: '20px', marginBottom: 14 }}>
                  {p.descriptionTr}
                </p>
                {p.entitlements ? (
                  <div className="mono-label" style={{ marginBottom: 14 }}>
                    LİMİTLER: {p.entitlements.maxSeats >= 999 ? 'Sınırsız' : p.entitlements.maxSeats} Koltuk ·{' '}
                    {p.entitlements.maxClients >= 999 ? 'Sınırsız' : p.entitlements.maxClients} Danışman Müşterisi
                    {p.entitlements.apiAccess ? ' · X-API-Key ERP Erişimi' : ''}
                  </div>
                ) : null}
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <button
                  type="button"
                  className={p.id === 'consultant_pro_79' ? 'btn btn-primary' : 'btn btn-secondary'}
                  disabled={loadingPlan === p.id || !canManageBilling}
                  onClick={() => handleCheckout(p.id)}
                >
                  <CreditCard size={14} />
                  <span>
                    {loadingPlan === p.id
                      ? 'Ödeme İşleniyor...'
                      : tenant
                        ? `${p.nameTr.split('.')[1]?.trim() || p.id} Aktive Et`
                        : 'Ödeme İçin Giriş Yap →'}
                  </span>
                </button>
                {canManageBilling ? (
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => handleRequestProforma(p.id)}
                  >
                    <FileText size={13} />
                    <span>Resmi Proforma Fatura Al (Havale/EFT)</span>
                  </button>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>

      {/* Multi-tenant Consultant Clients + Enterprise API Keys / Credit Ledger */}
      <div className="grid-2">
        <div className="panel">
          <div className="panel-title">
            <span className="panel-title-left">
              <Building2 size={16} style={{ color: 'var(--cyan)' }} />
              <span>Danışmanlık Alt Müşteri Çalışma Alanları</span>
            </span>
            <span className="pill">{clients.length} MÜŞTERİ</span>
          </div>

          <form onSubmit={handleCreateOrUpdateClient}>
            <div className="grid-2" style={{ gap: 10 }}>
              <div className="field">
                <label htmlFor="cli-name">Müşteri Unvanı</label>
                <input
                  id="cli-name"
                  type="text"
                  required
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                  placeholder="Konya Gıda Makineleri A.Ş."
                />
              </div>
              <div className="field">
                <label htmlFor="cli-country">Ülke / Vergi Tipi</label>
                <select
                  id="cli-country"
                  disabled={Boolean(editingClient)}
                  value={clientCountry}
                  onChange={(e) => setClientCountry(e.target.value)}
                >
                  <option value="TR">TR (10 Haneli VKN)</option>
                  <option value="DE">DE (Almanya VAT ID)</option>
                  <option value="NL">NL (Hollanda VAT ID)</option>
                  <option value="FR">FR (Fransa VAT ID)</option>
                  <option value="IT">IT (İtalya VAT ID)</option>
                  <option value="GB">GB (UK VAT ID)</option>
                </select>
              </div>
            </div>
            {!editingClient ? (
              <div className="field">
                <label htmlFor="cli-vkn">Müşteri VKN veya AB KDV No</label>
                <input
                  id="cli-vkn"
                  type="text"
                  required
                  maxLength={16}
                  value={clientVkn}
                  onChange={(e) =>
                    setClientVkn(
                      clientCountry === 'TR'
                        ? e.target.value.replace(/\D/g, '')
                        : e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '')
                    )
                  }
                  placeholder={clientCountry === 'TR' ? '1111111114' : `${clientCountry}123456789`}
                />
                {clientVkn ? (
                  <span className="mono-label" style={{ color: vknCheck.valid ? 'var(--ok)' : 'var(--danger)' }}>
                    {vknCheck.valid ? `Doğrulandı: ${vknCheck.normalized}` : vknCheck.reasonTr}
                  </span>
                ) : null}
              </div>
            ) : null}
            <div className="grid-2" style={{ gap: 10 }}>
              <div className="field">
                <label htmlFor="cli-sector">Sektör</label>
                <input
                  id="cli-sector"
                  type="text"
                  value={sector}
                  onChange={(e) => setSector(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="cli-addr">Tesis Adresi</label>
                <input
                  id="cli-addr"
                  type="text"
                  required
                  value={clientAddress}
                  onChange={(e) => setClientAddress(e.target.value)}
                  placeholder="Konya 3. Organize Sanayi Bölgesi"
                />
              </div>
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                type="submit"
                className="btn btn-primary btn-sm"
                disabled={!canManageClients || (!editingClient && Boolean(clientVkn) && !vknCheck.valid)}
              >
                <PlusCircle size={14} />
                <span>{editingClient ? 'Müşteriyi Güncelle' : 'Müşteri Çalışma Alanı Ekle'}</span>
              </button>
              {editingClient ? (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => {
                    setEditingClient(null);
                    setClientName('');
                    setClientAddress('');
                  }}
                >
                  İptal
                </button>
              ) : null}
            </div>
          </form>

          {clients.length > 0 ? (
            <div className="table-scroll-wrap" style={{ marginTop: 14 }}>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Müşteri</th>
                    <th>VKN / KDV</th>
                    <th>Sektör</th>
                    {canManageClients ? <th>İşlem</th> : null}
                  </tr>
                </thead>
                <tbody>
                  {clients.map((c) => (
                    <tr key={c.id}>
                      <td>{c.clientName}</td>
                      <td className="mono">{c.clientVkn}</td>
                      <td>{c.sector || '—'}</td>
                      {canManageClients ? (
                        <td>
                          <div style={{ display: 'flex', gap: 6 }}>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              aria-label={`${c.clientName} düzenle`}
                              onClick={() => {
                                setEditingClient(c);
                                setClientName(c.clientName);
                                setClientAddress(c.clientAddress);
                                setSector(c.sector || '');
                                setClientCountry(c.countryCode || 'TR');
                              }}
                            >
                              <Pencil size={12} />
                            </button>
                            <button
                              type="button"
                              className="btn btn-danger btn-sm"
                              aria-label={`${c.clientName} sil`}
                              onClick={() => handleDeleteClient(c.id)}
                            >
                              <Trash2 size={12} />
                            </button>
                          </div>
                        </td>
                      ) : null}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="panel">
            <div className="panel-title">
              <span className="panel-title-left">
                <KeyRound size={16} style={{ color: 'var(--cyan)' }} />
                <span>Kurumsal ERP / API Anahtarları (X-API-Key)</span>
              </span>
              <span className={`pill ${tenant?.subscriptionTier === 'factory_249' ? 'ok' : 'warn'}`}>
                {tenant?.subscriptionTier === 'factory_249' ? 'FACTORY AKTİF' : 'FACTORY ($249)'}
              </span>
            </div>
            {!canManageKeys ? (
              <div className="alert accent">
                Programatik BOM/TASLAK entegrasyonu (<code>X-API-Key</code>) ve OpenAPI 3.1 erişimi{' '}
                <strong>Factory Enterprise ($249)</strong> planında açılır.
              </div>
            ) : (
              <>
                <form onSubmit={handleCreateApiKey} style={{ display: 'flex', gap: 8, marginBottom: 10 }}>
                  <input
                    type="text"
                    className="input-control"
                    style={{ flex: 1 }}
                    required
                    value={newKeyName}
                    onChange={(e) => setNewKeyName(e.target.value)}
                    placeholder="ERP Entegrasyon Anahtarı"
                  />
                  <button type="submit" className="btn btn-primary btn-sm">
                    Anahtar Üret
                  </button>
                </form>
                {issuedRawKey ? (
                  <div className="alert ok" style={{ marginBottom: 10 }}>
                    <strong>Yeni API Anahtarı (Yalnızca 1 kez gösterilir):</strong>
                    <div className="mono" style={{ fontSize: 12, marginTop: 4, wordBreak: 'break-all' }}>
                      {issuedRawKey}
                    </div>
                  </div>
                ) : null}
                {apiKeys.length > 0 ? (
                  <div className="table-scroll-wrap">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Ad</th>
                          <th>Ön Ek</th>
                          <th>Durum</th>
                        </tr>
                      </thead>
                      <tbody>
                        {apiKeys.map((k) => (
                          <tr key={k.id}>
                            <td>{k.keyName}</td>
                            <td className="mono">{k.keyPrefix}…</td>
                            <td>
                              {k.revokedAt ? (
                                <span className="pill danger">İptal</span>
                              ) : (
                                <button
                                  type="button"
                                  className="btn btn-danger btn-sm"
                                  onClick={() => handleRevokeApiKey(k.id)}
                                >
                                  İptal Et
                                </button>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : null}
              </>
            )}
          </div>

          <div className="panel">
            <div className="panel-title">
              <span className="panel-title-left">
                <ReceiptText size={16} style={{ color: 'var(--ok)' }} />
                <span>Kredi &amp; Fatura Hesap Defteri</span>
              </span>
              <span className="pill ok">{ledger.length} KAYIT</span>
            </div>

            {ledger.length === 0 ? (
              <div className="alert accent">Ödeme veya derleme kredi hareketleri burada listelenir.</div>
            ) : (
              <div className="table-scroll-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>İşlem</th>
                      <th>Kredi</th>
                      <th>Brüt</th>
                      <th>Açıklama</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ledger.map((l) => (
                      <tr key={l.id}>
                        <td className="mono">{l.entryType}</td>
                        <td className="mono" style={{ color: l.creditDelta >= 0 ? 'var(--ok)' : 'var(--warn)' }}>
                          {l.creditDelta >= 0 ? `+${l.creditDelta}` : l.creditDelta}
                        </td>
                        <td className="mono">${Number(l.grossAmount ?? l.amountUsd).toFixed(2)}</td>
                        <td style={{ fontSize: 12 }}>
                          <div>{l.description}</div>
                          {l.invoiceReference ? <div className="mono-label">{l.invoiceReference}</div> : null}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>

      {proformaQuote ? (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Proforma Fatura">
          <div className="modal-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <h3 style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <CheckCircle2 size={16} style={{ color: 'var(--ok)' }} />
                <span>Proforma Fatura Hazır · {proformaQuote.invoiceNo}</span>
              </h3>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setProformaQuote(null)}>
                <X size={13} />
              </button>
            </div>
            <div className="panel-elevated" style={{ marginBottom: 14, fontSize: 13 }}>
              <div><strong>Alıcı:</strong> {proformaQuote.buyer.companyName} ({proformaQuote.buyer.vkn})</div>
              <div><strong>Paket:</strong> {proformaQuote.planName} ({proformaQuote.billingInterval})</div>
              <div><strong>Net:</strong> ${proformaQuote.netAmountUsd.toFixed(2)} · <strong>KDV (%{proformaQuote.vatRate}):</strong> ${proformaQuote.vatAmountUsd.toFixed(2)}</div>
              <div style={{ fontSize: 15, marginTop: 4 }}><strong>Genel Toplam: ${proformaQuote.grossAmountUsd.toFixed(2)} USD</strong></div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setProformaQuote(null)}>Kapat</button>
              <button type="button" className="btn btn-primary btn-sm" onClick={handleDownloadProforma}>
                Proforma Faturayı İndir (HTML / PDF Yazdır)
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
