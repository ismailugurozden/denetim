import { useEffect, useState } from 'react';
import { Activity, ArrowLeft, CheckCircle2, Database, FileCheck2, ShieldAlert, ShieldCheck } from 'lucide-react';
import { apiClient } from '../api/client';
import { BrandLogo } from './BrandLogo';

export type LegalDocSlug = 'kvkk' | 'dpa' | 'privacy' | 'msa-sla' | 'etk';

interface LegalPageProps {
  slug: LegalDocSlug;
  onSelectLegal: (slug: LegalDocSlug) => void;
  onNavigateHome: () => void;
}

const LEGAL_DOCS: Record<
  LegalDocSlug,
  { title: string; subtitle: string; updatedAt: string; sections: Array<{ heading: string; body: string }> }
> = {
  kvkk: {
    title: '6698 Sayılı KVKK Aydınlatma Metni',
    subtitle: 'Veri Sorumlusu: ISOHACCP Teknoloji & Endüstriyel Uyumluluk Sistemleri',
    updatedAt: '2026-11-01',
    sections: [
      {
        heading: '1. İşlenen Kişisel Veriler ve Amaç',
        body: 'Platformumuz yalnızca B2B ticari firmalar ve yetkili mühendisler tarafından kullanılır. Kimlik (ad soyad), iletişim (kurumsal e-posta, telefon) ve erişim güvenliği (IP, oturum token versiyonu, TOTP 2FA durumu) verileri 6698 sayılı KVKK m.5/2 (c) ve (f) uyarınca sözleşmenin ifası, yasal Clickwrap mühürleme ve 7223 sayılı Kanun kapsamındaki teknik izlenebilirlik amacıyla işlenir.'
      },
      {
        heading: '2. Veri Minimizasyonu & İzolasyon',
        body: 'Müşteri teknik dosyaları (BOM, CAD parametreleri, yüklenen PDF kanıtları) PostgreSQL Satır Düzeyinde Güvenlik (FORCE RLS) ile kiracı bazında izole edilir. İç destek ekibi müşteri açıkça süreli destek izni (Mod 2) vermedikçe teknik içeriğe erişemez.'
      },
      {
        heading: '3. İlgili Kişi Hakları (KVKK Madde 11)',
        body: 'Veri sahipleri destek talebi kanalı üzerinden kişisel verilerinin işlenip işlenmediğini öğrenme, düzeltme ve mevzuatta öngörülen saklama süreleri sonunda silinmesini talep etme haklarına sahiptir.'
      }
    ]
  },
  dpa: {
    title: 'Veri İşleme Sözleşmesi (DPA — GDPR m.28 & KVKK)',
    subtitle: 'Standart Kurumsal Veri İşleme Taahhütnamesi',
    updatedAt: '2026-11-01',
    sections: [
      {
        heading: '1. Taraflar ve Veri İşleme Kapsamı',
        body: 'Müşteri (Veri Sorumlusu) ile ISOHACCP (Veri İşleyen) arasında teknik dosya derleme, tedarikçi PDF saklama ve SHA-256 denetim defteri operasyonları bu DPA hükümlerine tabidir.'
      },
      {
        heading: '2. Teknik ve İdari Tedbirler (TOMs)',
        body: 'Tüm parolalar N=16384 scrypt ile hashlenir, oturumlar HTTPOnly Strict çerezlerle korunur, veritabanı katmanında FORCE ROW LEVEL SECURITY aktif tutulur ve destek incelemeleri değiştirilemez sha256 audit zincirine kaydedilir.'
      }
    ]
  },
  privacy: {
    title: 'Gizlilik ve Çerez Politikası',
    subtitle: 'Zorunlu Güvenlik Çerezleri & Telemetri Politikası',
    updatedAt: '2026-11-01',
    sections: [
      {
        heading: '1. Kesinlikle Gerekli Oturum Çerezleri',
        body: 'cc_customer_session ve cc_staff_session çerezleri yalnızca kimlik doğrulama ve CSRF koruması (HttpOnly, SameSite=Strict) amacıyla kullanılır. Üçüncü taraf reklam takip çerezi yerleştirilmez.'
      }
    ]
  },
  'msa-sla': {
    title: 'Kurumsal Hizmet Çerçeve Sözleşmesi (MSA) & SLA',
    subtitle: '7223 Sayılı Kanun, TBK m.115–116 & Destek Yanıt Hedefleri',
    updatedAt: '2026-11-01',
    sections: [
      {
        heading: '1. Hizmetin Niteliği ve Onaylanmış Kuruluş İstisnası',
        body: 'ISOHACCP bir Onaylanmış Kuruluş (Notified Body) değildir; imalatçı tarafından beyan edilen parametreleri deterministik kurallarla teknik dosya ön taslağına derler. İmalatçı sorumluluğu 7223 sayılı Kanun uyarınca müşteriye aittir.'
      },
      {
        heading: '2. Sorumluluk Sınırı (TBK m.115/1)',
        body: 'Ağır kusur ve kasıt halleri saklı kalmak kaydıyla, sağlayıcının kümülatif mali sorumluluğu ilgili olaydan önceki son 1 ayda fiilen ödenen net yazılım bedeliyle sınırlıdır.'
      },
      {
        heading: '3. SLA İlk Yanıt Süreleri',
        body: 'P1 Kritik Üretim Kesintisi: 2 saat · P2 Normal Teknik Destek: 8 saat · P3 Genel Danışma: 24 saat hedef ilk yanıt süresi uygulanır.'
      }
    ]
  },
  etk: {
    title: '6563 Sayılı ETK Ticari Elektronik İleti Onay Metni',
    subtitle: 'Mevzuat Bülteni ve Ürün Güncelleme Bildirimleri',
    updatedAt: '2026-11-01',
    sections: [
      {
        heading: '1. İleti Kapsamı',
        body: 'Onay verilmesi halinde tarafınıza yalnızca AB Resmi Gazete (OJEU) harmonize standart değişiklikleri, kritik güvenlik yamaları ve talep edilen ürün demoları hakkında bilgilendirme iletilir.'
      }
    ]
  }
};

export function LegalDocumentPage({ slug, onSelectLegal, onNavigateHome }: LegalPageProps) {
  const doc = LEGAL_DOCS[slug];

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)', padding: '32px 18px' }}>
      <div style={{ maxWidth: 880, margin: '0 auto' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18, flexWrap: 'wrap', gap: 10 }}>
          <BrandLogo subtitle="HUKUKİ UYUMLULUK PORTALI" />
          <button type="button" className="btn btn-secondary btn-sm" onClick={onNavigateHome}>
            <ArrowLeft size={13} />
            <span>Ana Sayfaya Dön</span>
          </button>
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 16 }}>
          {(Object.keys(LEGAL_DOCS) as LegalDocSlug[]).map((k) => (
            <button
              key={k}
              type="button"
              className={`seg-btn ${k === slug ? 'active' : ''}`}
              style={{ border: '1px solid var(--hair-strong)' }}
              onClick={() => onSelectLegal(k)}
            >
              {k.toUpperCase()}
            </button>
          ))}
        </div>

        <article className="panel" style={{ padding: 28 }}>
          <div className="mono-label" style={{ color: 'var(--cyan)' }}>
            RESMİ METİN · SON GÜNCELLEME: {doc.updatedAt}
          </div>
          <h1 style={{ fontSize: 28, marginTop: 6, marginBottom: 4 }}>{doc.title}</h1>
          <p style={{ color: 'var(--ink2)', marginBottom: 20 }}>{doc.subtitle}</p>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            {doc.sections.map((sec) => (
              <section key={sec.heading} className="panel-elevated">
                <h2 style={{ fontSize: 16, marginBottom: 6 }}>{sec.heading}</h2>
                <p style={{ fontSize: 13.5, lineHeight: '22px', color: 'var(--ink2)', margin: 0 }}>{sec.body}</p>
              </section>
            ))}
          </div>
        </article>
      </div>
    </div>
  );
}

export function SystemStatusPage({ onNavigateHome }: { onNavigateHome: () => void }) {
  const [data, setData] = useState<{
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
  } | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    apiClient
      .getDetailedHealth()
      .then(setData)
      .catch((e) => setErr(e instanceof Error ? e.message : String(e)));
  }, []);

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)', padding: '32px 18px' }}>
      <div style={{ maxWidth: 880, margin: '0 auto' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18, flexWrap: 'wrap', gap: 10 }}>
          <BrandLogo subtitle="CANLI SİSTEM DURUMU" />
          <button type="button" className="btn btn-secondary btn-sm" onClick={onNavigateHome}>
            <ArrowLeft size={13} />
            <span>Ana Sayfaya Dön</span>
          </button>
        </div>

        <div className="panel" style={{ padding: 26 }}>
          <div className="mono-label" style={{ color: 'var(--cyan)' }}>
            ISOHACCP OPERASYONEL TELEMETRİ · /api/v1/health/detailed
          </div>
          <h1 style={{ fontSize: 26, marginTop: 6, marginBottom: 16 }}>Platform Sağlık &amp; Altyapı Durumu</h1>

          {err ? (
            <div className="alert danger">
              <ShieldAlert size={15} style={{ marginRight: 6 }} />
              Durum kontrolü alınamadı: {err}
            </div>
          ) : !data ? (
            <div className="mono-label">Servis sağlık yoklaması yapılıyor...</div>
          ) : (
            <>
              <div className={`alert ${data.status === 'healthy' ? 'ok' : 'warn'}`} style={{ marginBottom: 18 }}>
                <CheckCircle2 size={16} style={{ marginRight: 6 }} />
                <strong>Genel Durum: {data.status === 'healthy' ? 'TÜM SİSTEMLER ÇALIŞIYOR' : 'KISMİ KESİNTİ'}</strong> ·
                Yanıt Süresi: {data.latencyMs} ms · Son Kontrol: {new Date(data.timestampUtc).toLocaleString('tr-TR')}
              </div>

              <div className="grid-2" style={{ gap: 12 }}>
                <div className="panel-elevated">
                  <div className="mono-label"><Database size={12} /> MÜŞTERİ VERİTABANI</div>
                  <div style={{ fontWeight: 700, marginTop: 4 }}>
                    {data.checks.customerDb.ok ? 'ÇALIŞIYOR (FORCE RLS AKTİF)' : 'HATA'}
                  </div>
                  <div className="mono-label">{data.checks.customerDb.engine}</div>
                </div>
                <div className="panel-elevated">
                  <div className="mono-label"><ShieldCheck size={12} /> PERSONEL İZOLASYON DB</div>
                  <div style={{ fontWeight: 700, marginTop: 4 }}>
                    {data.checks.staffDb.ok ? 'ÇALIŞIYOR (İZOLASYON AKTİF)' : 'HATA'}
                  </div>
                  <div className="mono-label">{data.checks.staffDb.engine}</div>
                </div>
                <div className="panel-elevated">
                  <div className="mono-label"><FileCheck2 size={12} /> AKTİF KURAL MOTORU</div>
                  <div style={{ fontWeight: 700, marginTop: 4 }}>
                    {data.rulePack.version} ({data.rulePack.ruleCount} Kural)
                  </div>
                  <div className="mono-label">SHA-256: {data.rulePack.sha256.slice(0, 18)}…</div>
                </div>
                <div className="panel-elevated">
                  <div className="mono-label"><Activity size={12} /> DEPOLAMA &amp; E-POSTA</div>
                  <div style={{ fontWeight: 700, marginTop: 4 }}>
                    Dosya Sistemi: {data.checks.filesystem.ok ? 'YAZILABİLİR' : 'SALT-OKUNUR'}
                  </div>
                  <div className="mono-label">E-Posta Modu: {data.checks.emailService.mode}</div>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
