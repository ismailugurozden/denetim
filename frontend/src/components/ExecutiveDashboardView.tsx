import { useEffect, useState } from 'react';
import {
  ArrowRight,
  Box,
  CalendarClock,
  CheckCircle2,
  Cpu,
  FileCheck2,
  FolderOpen,
  Layers,
  Lock,
  ScanSearch,
  ShieldCheck,
  Sparkles
} from 'lucide-react';
import { GLOBAL_CERTIFICATION_COVERAGE_CATALOG, RULE_PACK_V2026_11 } from '@isohaccp/rule-packs';
import {
  apiClient,
  type CompiledDraftSummary,
  type ConsultantClient,
  type TenantProfile
} from '../api/client';

interface ExecutiveDashboardViewProps {
  tenant: TenantProfile | null;
  clients?: ConsultantClient[];
  onLaunchStudio: () => void;
  onLaunchScanner: () => void;
  onOpenDraftInStudio: (draft: CompiledDraftSummary) => void;
  onRequireAuth: () => void;
}

interface CountdownBreakdown {
  days: number;
  hours: number;
  minutes: number;
  passed: boolean;
}

function computeCountdown(targetIso: string, nowMs: number): CountdownBreakdown {
  const diff = new Date(targetIso).getTime() - nowMs;
  if (diff <= 0) {
    return { days: 0, hours: 0, minutes: 0, passed: true };
  }
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
  const minutes = Math.floor((diff / (1000 * 60)) % 60);
  return { days, hours, minutes, passed: false };
}

function ReadinessRingSvg({ unlocked, total }: { unlocked: number; total: number }) {
  const pct = total === 0 ? 100 : Math.round((unlocked / total) * 100);
  const r = 16;
  const circ = 2 * Math.PI * r;
  const offset = circ - (pct / 100) * circ;
  const strokeColor = pct === 100 ? 'var(--ok)' : pct >= 50 ? 'var(--cyan)' : 'var(--warn)';

  return (
    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
      <svg width="40" height="40" viewBox="0 0 40 40" aria-label={`Hazırlık %${pct}`}>
        <circle cx="20" cy="20" r={r} fill="none" stroke="var(--hair)" strokeWidth="4" />
        <circle
          cx="20"
          cy="20"
          r={r}
          fill="none"
          stroke={strokeColor}
          strokeWidth="4"
          strokeDasharray={circ}
          strokeDashoffset={offset}
          strokeLinecap="round"
          transform="rotate(-90 20 20)"
        />
        <text
          x="20"
          y="23"
          textAnchor="middle"
          fontFamily="Google Sans Code, monospace"
          fontSize="9.5"
          fontWeight="700"
          fill="var(--ink)"
        >
          {pct}%
        </text>
      </svg>
      <div className="mono" style={{ fontSize: 11, color: 'var(--ink2)' }}>
        {unlocked}/{total} kilit
      </div>
    </div>
  );
}

const GOVERNANCE_ROLES = [
  {
    code: '01 · ZOD + SI',
    title: 'Parametrik Vektör Doğrulama',
    desc: 'Tüm mekanik, elektriksel, basınç ve termal girdiler Zod şeması ile SI birimlerine normalize edilir.'
  },
  {
    code: '02 · AST ENGINE',
    title: `${RULE_PACK_V2026_11.ruleCount} Deterministik Kural`,
    desc: 'LLM halüsinasyonu sıfırdır; aynı girdi vektörü daima aynı SHA-256 hash ve mevzuat çıktısını üretir.'
  },
  {
    code: '03 · MUTUAL EXCLUSION',
    title: 'Karşılıklı Dışlama DAG',
    desc: 'Makine + LVD ve RED + LVD/EMC çakışmaları yasal maddelerle otomatik olarak DoC dışına alınır.'
  },
  {
    code: '04 · WEBGL TWIN',
    title: '3D CAD & Hijyen Bölgeleri',
    desc: 'EN 1672-2 gıda temas yüzeyleri, ATEX zonları ve EN ISO 13849 PLr devreleri 3D modelde eşlenir.'
  },
  {
    code: '05 · EVIDENCE LOCKS',
    title: 'Zorunlu Kanıt Kilitleri',
    desc: 'Akredite laboratuvar raporu girilmeden hiçbir güvenlik testi tamamlanmış sayılmaz.'
  },
  {
    code: '06 · DPP + CRA SBOM',
    title: 'CE Tip Etiketi & CycloneDX',
    desc: '(EU) 2023/1230 §1.7.3 QR tip etiketi ve (EU) 2024/2847 CycloneDX 1.5 SBOM otomatik basılır.'
  },
  {
    code: '07 · TBK M.115 / LEDGER',
    title: 'Clickwrap & SHA-256 Zinciri',
    desc: 'İmzalanan her paket PostgreSQL RLS ve değiştirilemez SHA-256 denetim defterine mühürlenir.'
  }
];

export function ExecutiveDashboardView({
  tenant,
  clients = [],
  onLaunchStudio,
  onLaunchScanner,
  onOpenDraftInStudio,
  onRequireAuth
}: ExecutiveDashboardViewProps) {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [drafts, setDrafts] = useState<CompiledDraftSummary[]>([]);
  const [selectedClientFilter, setSelectedClientFilter] = useState<string>('');
  const [loadingDrafts, setLoadingDrafts] = useState(false);
  const [draftsErr, setDraftsErr] = useState<string | null>(null);
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 30000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!tenant) {
      setDrafts([]);
      return;
    }
    setLoadingDrafts(true);
    setDraftsErr(null);
    apiClient
      .listDrafts(selectedClientFilter ? { clientId: selectedClientFilter } : undefined)
      .then((res) => setDrafts(res.drafts))
      .catch((err) => setDraftsErr(err instanceof Error ? err.message : String(err)))
      .finally(() => setLoadingDrafts(false));
  }, [tenant, selectedClientFilter]);

  const machineryCountdown = computeCountdown('2027-01-20T00:00:00Z', nowMs);
  const iso9001Countdown = computeCountdown('2029-09-30T00:00:00Z', nowMs);

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="mono-label">
            BÖLÜM 00 · İMALATÇI &amp; BAŞDENETÇİ YÖNETİCİ KOMUTA MERKEZİ · RULEPACK {RULE_PACK_V2026_11.version}
          </div>
          <h1>Precision CAD &amp; Deterministik Uyumluluk Stüdyosu</h1>
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-secondary" onClick={onLaunchScanner}>
            <ScanSearch size={14} />
            <span>Ücretsiz Boşluk Tarayıcısı (PLG)</span>
          </button>
          <button type="button" className="btn btn-primary" onClick={onLaunchStudio}>
            <Box size={14} />
            <span>3D Derleyici IDE&apos;yi Başlat →</span>
          </button>
        </div>
      </div>

      {/* HERO SHOWCASE */}
      <section className="hero-showcase" aria-label="Yönetici Özet Vitrini">
        <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 16 }}>
          <div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
              <span className="pill cyan">
                <Cpu size={12} /> SIFIR LLM HALÜSİNASYONU · %100 AST
              </span>
              <span className="pill ok">
                <ShieldCheck size={12} /> (EU) 2023/1230 &amp; CRA HAZIR
              </span>
            </div>
            <h2 style={{ fontSize: 26, lineHeight: '32px', marginBottom: 10 }}>
              Endüstriyel Makineler İçin Çift Dilli Teknik Dosya, 3D Hijyenik İkiz ve SHA-256 Dijital Pasaport
            </h2>
            <p style={{ color: 'var(--ink2)', fontSize: 14, lineHeight: '22px' }}>
              BOM ürün ağacınızı Web Worker ile SI birimlerine ayrıştırın;{' '}
              <strong>{RULE_PACK_V2026_11.ruleCount} deterministik AST kuralı</strong>{' '}
              üzerinden <strong>AB Uygunluk Beyanı (DoC)</strong>, <strong>EN ISO 12100/13849 PLr</strong>,{' '}
              <strong>HACCP CCP/OPRP</strong>, <strong>ISO 9001:2026</strong> boşluk matrisi,{' '}
              <strong>CE Tip Etiketi QR</strong> ve <strong>CycloneDX 1.5 SBOM</strong> çıktılarınızı saniyeler içinde
              mühürleyin.
            </p>
          </div>

          <div className="grid-3" style={{ gap: 10 }}>
            <div className="stat-box">
              <div className="mono-label">KURAL DÜĞÜMÜ</div>
              <div className="val">{RULE_PACK_V2026_11.ruleCount}</div>
            </div>
            <div className="stat-box">
              <div className="mono-label">TOKEN MALİYETİ</div>
              <div className="val" style={{ color: 'var(--ok)' }}>$0.00</div>
            </div>
            <div className="stat-box">
              <div className="mono-label">ÇIKTI PAKETİ</div>
              <div className="val" style={{ fontSize: 18 }}>DOCX·PDF·ZIP</div>
            </div>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
            <button type="button" className="btn btn-primary" onClick={onLaunchStudio}>
              <Box size={14} />
              <span>3D Derleyici IDE&apos;ye Geç</span>
              <ArrowRight size={14} />
            </button>
            <button type="button" className="btn btn-cyan" onClick={onLaunchScanner}>
              <ScanSearch size={14} />
              <span>Mevcut DoC&apos;u 30 Sn&apos;de Tara</span>
            </button>
          </div>
        </div>

        <div className="hero-media-frame">
          {!heroImgFailed ? (
            <img
              src="/images/pipeline-cad-schematic.svg"
              alt="Endüstriyel Proses ve Hijyenik Bölge Mühendislik Şeması"
              onError={() => setHeroImgFailed(true)}
            />
          ) : (
            <div style={{ padding: 28, textAlign: 'center' }}>
              <Box size={48} style={{ color: 'var(--cyan)', marginBottom: 10 }} />
              <div className="mono-label">WEBGL 3D CAD DIGITAL TWIN STUDIO</div>
            </div>
          )}
          <div className="hero-media-overlay">
            <div>
              <div className="mono-label" style={{ color: '#94A3B8' }}>
                CANLI 3D DİJİTAL İKİZ ÖNİZLEME
              </div>
              <div style={{ fontSize: 12.5, fontWeight: 600 }}>
                AISI 316L Proses Kazanı · EN ISO 13849 PLr · EN 1672-2
              </div>
            </div>
            <span className="pill cyan">THREE.JS CAD</span>
          </div>
        </div>
      </section>

      {/* V4.0 GLOBAL CERTIFICATION COVERAGE SUMMARY STRIP */}
      <section style={{ marginBottom: 20 }} aria-label="Küresel Sertifikasyon Aileleri">
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 10,
            marginBottom: 10,
            flexWrap: 'wrap'
          }}
        >
          <span className="mono-label" style={{ color: 'var(--cyan)' }}>
            KÜRESEL SERTİFİKASYON AİLELERİ · V6.0 CANLI KAPSAMA ({RULE_PACK_V2026_11.ruleCount} AST KURALI)
          </span>
          <button type="button" className="btn btn-secondary btn-sm" onClick={onLaunchStudio}>
            Stüdyoda Faz 2 Kapsamlarını Aç →
          </button>
        </div>
        <div className="grid-4" style={{ gap: 12 }}>
          {GLOBAL_CERTIFICATION_COVERAGE_CATALOG.map((fam) => (
            <div key={fam.id} className="panel" style={{ padding: 14 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, marginBottom: 6 }}>
                <span className="mono-label" style={{ color: 'var(--ok)' }}>
                  {fam.statusLabelTr}
                </span>
                <span className="pill cyan">{fam.liveRuleCount} AST</span>
              </div>
              <div style={{ fontWeight: 700, fontSize: 13.5, marginBottom: 6 }}>{fam.familyTr}</div>
              <div style={{ fontSize: 11.5, color: 'var(--ink2)', lineHeight: '17px' }}>
                {fam.phase2StandardsTr}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* REGULATORY TRANSITION COUNTDOWN CARDS */}
      <section className="grid-2" style={{ marginBottom: 20 }} aria-label="Mevzuat Geçiş Sayaçları">
        <div className="countdown-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <span className="pill danger">
              <CalendarClock size={12} /> 20 Ocak 2027 · (EU) 2023/1230
            </span>
            <span className="mono-label">ZORUNLU MAKİNE YÖNETMELİĞİ</span>
          </div>
          <div style={{ fontSize: 13.5, color: 'var(--ink2)' }}>
            <strong>2006/42/EC</strong> Makine Direktifi yerini doğrudan bağlayıcı{' '}
            <strong>(EU) 2023/1230 Makine Tüzüğü</strong>&apos;ne bırakıyor. Ek I yüksek risk ve dijital tip etiketi
            şartları zorunlu hale geliyor.
          </div>
          <div className="countdown-digits">
            <div className="countdown-block">
              <span className="countdown-num">{machineryCountdown.days}</span>
              <span className="mono-label">GÜN</span>
            </div>
            <div className="countdown-block">
              <span className="countdown-num">{machineryCountdown.hours}</span>
              <span className="mono-label">SAAT</span>
            </div>
            <div className="countdown-block">
              <span className="countdown-num">{machineryCountdown.minutes}</span>
              <span className="mono-label">DAKİKA</span>
            </div>
          </div>
        </div>

        <div className="countdown-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <span className="pill accent">
              <Sparkles size={12} /> 30 Eylül 2029 · ISO 9001:2026 (IAF)
            </span>
            <span className="mono-label">KALİTE YÖNETİMİ REVİZYONU</span>
          </div>
          <div style={{ fontSize: 13.5, color: 'var(--ink2)' }}>
            İklim değişikliği bağlamı (Madde 4.1/4.2), kalite kültürü, etik davranış ve dijital izlenebilirlik
            gereksinimlerini karşılayan <strong>ISO 9001:2026</strong> geçiş penceresi.
          </div>
          <div className="countdown-digits">
            <div className="countdown-block">
              <span className="countdown-num">{iso9001Countdown.days}</span>
              <span className="mono-label">GÜN</span>
            </div>
            <div className="countdown-block">
              <span className="countdown-num">{iso9001Countdown.hours}</span>
              <span className="mono-label">SAAT</span>
            </div>
            <div className="countdown-block">
              <span className="countdown-num">{iso9001Countdown.minutes}</span>
              <span className="mono-label">DAKİKA</span>
            </div>
          </div>
        </div>
      </section>

      {/* ONBOARDING CHECKLIST FOR NEW TENANTS */}
      {tenant && !drafts.some((d) => d.clickwrapSigned) ? (
        <section className="panel" style={{ marginBottom: 20 }} aria-label="Başlangıç Kontrol Listesi">
          <div className="panel-title">
            <span className="panel-title-left">
              <Sparkles size={15} style={{ color: 'var(--ok)' }} />
              <span>Hızlı Başlangıç Rehberi (4 Adımda İhracata Hazır Teknik Dosya)</span>
            </span>
            <span className="pill ok">AKTİF HESAP: {tenant.companyName}</span>
          </div>
          <div className="grid-4" style={{ gap: 10 }}>
            <div className="panel-elevated">
              <div className="mono-label" style={{ color: 'var(--ok)' }}>1. TACİR HESABI ✓</div>
              <div style={{ fontSize: 12.5, marginTop: 4 }}>VKN/KDV &amp; TTK m.18 onayı tamamlandı.</div>
            </div>
            <div className="panel-elevated">
              <div className="mono-label" style={{ color: drafts.length > 0 ? 'var(--ok)' : 'var(--cyan)' }}>
                2. ÜRÜN &amp; BOM DERLEME {drafts.length > 0 ? '✓' : '→'}
              </div>
              <div style={{ fontSize: 12.5, marginTop: 4 }}>3D Stüdyoda ürün parametrelerini girin ve derleyin.</div>
            </div>
            <div className="panel-elevated">
              <div className="mono-label">3. KANIT PDF YÜKLEME</div>
              <div style={{ fontSize: 12.5, marginTop: 4 }}>Laboratuvar PDF raporunu doğrudan veya tedarikçi linkiyle ekleyin.</div>
            </div>
            <div className="panel-elevated">
              <div className="mono-label">4. CLICKWRAP &amp; .ZIP İHRACAT</div>
              <div style={{ fontSize: 12.5, marginTop: 4 }}>Mühürleyin; .docx, .pdf, QR etiket ve CycloneDX SBOM indirin.</div>
            </div>
          </div>
        </section>
      ) : null}

      {/* PORTFOLIO TABLE OF COMPILED DRAFTS */}
      <section className="panel" style={{ marginBottom: 20 }} aria-label="Derlenen Taslak Portföyü">
        <div className="panel-title">
          <span className="panel-title-left">
            <FolderOpen size={16} style={{ color: 'var(--accent)' }} />
            <span>Kurumsal Teknik Dosya Portföyü</span>
          </span>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            {tenant && clients.length > 0 ? (
              <select
                aria-label="Danışmanlık müşterisine göre filtrele"
                className="input-control"
                value={selectedClientFilter}
                onChange={(e) => setSelectedClientFilter(e.target.value)}
              >
                <option value="">Tüm Çalışma Alanları</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>{c.clientName}</option>
                ))}
              </select>
            ) : null}
            <span className="pill">{tenant ? `${drafts.length} TASLAK` : 'OTURUM GEREKLİ'}</span>
          </div>
        </div>

        {!tenant ? (
          <div
            className="alert accent"
            style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}
          >
            <div>
              Derlediğiniz tüm makine teknik dosyalarını, açık kanıt kilidi ilerleme halkalarını ve Clickwrap mühür
              durumlarını görmek için B2B tacir hesabınızla oturum açın.
            </div>
            <button type="button" className="btn btn-primary btn-sm" onClick={onRequireAuth}>
              B2B Tacir Girişi / Kayıt
            </button>
          </div>
        ) : draftsErr ? (
          <div className="alert danger">{draftsErr}</div>
        ) : loadingDrafts ? (
          <div className="mono-label">Portföy yükleniyor...</div>
        ) : drafts.length === 0 ? (
          <div className="alert accent">
            Henüz veritabanına derlenmiş taslak yok. <strong>3D Derleyici IDE</strong> üzerinden ilk ürününüzü
            derleyip mühürleyebilirsiniz.
          </div>
        ) : (
          <div className="table-scroll-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Ürün, Model &amp; Revizyon</th>
                  {clients.length > 0 ? <th>Müşteri</th> : null}
                  <th>Hazırlık Halkası</th>
                  <th>Onay / Clickwrap</th>
                  <th>SHA-256 Mühür</th>
                  <th>İşlem</th>
                </tr>
              </thead>
              <tbody>
                {drafts.map((d) => {
                  const totalLocks = d.dagResult.evidenceLocks.length;
                  const unlocked = d.dagResult.evidenceLocks.filter((l) => l.status === 'unlocked').length;
                  const clientObj = d.clientId ? clients.find((c) => c.id === d.clientId) : null;
                  return (
                    <tr key={d.draftId}>
                      <td>
                        <div style={{ fontWeight: 600 }}>
                          {d.productName}{' '}
                          <span className="pill" style={{ padding: '1px 6px', fontSize: 10 }}>
                            R{d.revisionNumber ?? 1}
                          </span>
                        </div>
                        <div className="mono-label">
                          {d.modelCode} · {d.outputLanguage.toUpperCase()} · {d.compiledAtUtc.slice(0, 10)}
                        </div>
                        {d.needsReview ? (
                          <div className="pill danger" style={{ marginTop: 4 }} title={d.needsReviewReason || ''}>
                            Mevzuat Güncellemesi (Yeniden İnceleme Gerekli)
                          </div>
                        ) : null}
                      </td>
                      {clients.length > 0 ? (
                        <td style={{ fontSize: 12 }}>{clientObj ? clientObj.clientName : tenant.companyName}</td>
                      ) : null}
                      <td>
                        <ReadinessRingSvg unlocked={unlocked} total={totalLocks} />
                      </td>
                      <td>
                        {d.clickwrapSigned ? (
                          <span className="pill ok">
                            <CheckCircle2 size={12} /> İMZALI ({d.clickwrapVersion || 'CW'})
                          </span>
                        ) : d.approvalStatus === 'pending_signature' ? (
                          <span className="pill cyan">
                            <Lock size={12} /> İMZA ONAYI BEKLİYOR
                          </span>
                        ) : (
                          <span className="pill warn">
                            <Lock size={12} /> ÖN TASLAK
                          </span>
                        )}
                      </td>
                      <td className="mono" style={{ fontSize: 11 }}>
                        <div>IN: {d.inputPayloadSha256.slice(0, 14)}…</div>
                        <div>PDF: {d.pdfSha256.slice(0, 14)}…</div>
                      </td>
                      <td>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => onOpenDraftInStudio(d)}
                        >
                          <Box size={13} />
                          <span>3D Stüdyoda Aç</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* PLATFORM ARCHITECTURE & 7-ROLE GOVERNANCE SUMMARY */}
      <section className="panel" aria-label="Platform Mimarisi ve 7 Katmanlı Yönetişim">
        <div className="panel-title">
          <span className="panel-title-left">
            <Layers size={16} style={{ color: 'var(--cyan)' }} />
            <span>Platform Mimarisi &amp; 7 Katmanlı Mühendislik Yönetişimi</span>
          </span>
          <span className="pill ok">
            <FileCheck2 size={12} /> 7223 S.K. &amp; TBK M.115–116 UYUMLU
          </span>
        </div>

        <div className="grid-4">
          {GOVERNANCE_ROLES.map((role) => (
            <div key={role.code} className="panel-elevated" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <span className="mono-label" style={{ color: 'var(--cyan)' }}>
                {role.code}
              </span>
              <div style={{ fontWeight: 600, fontSize: 14, color: 'var(--ink)' }}>{role.title}</div>
              <p style={{ fontSize: 12.5, lineHeight: '18px', color: 'var(--ink2)' }}>{role.desc}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
