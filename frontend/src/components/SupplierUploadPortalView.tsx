import { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, FileUp, Globe, Lock, ShieldCheck } from 'lucide-react';
import { apiClient, type PublicSupplierUploadMetadata } from '../api/client';

interface SupplierUploadPortalViewProps {
  token: string;
  onExitPortal: () => void;
}

export function SupplierUploadPortalView({ token, onExitPortal }: SupplierUploadPortalViewProps) {
  const [lang, setLang] = useState<'tr' | 'en'>('tr');
  const [info, setInfo] = useState<PublicSupplierUploadMetadata | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadErr, setLoadErr] = useState<string | null>(null);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [dragging, setDragging] = useState(false);
  const [uploaderName, setUploaderName] = useState('');
  const [accreditedLab, setAccreditedLab] = useState('');
  const [reportReference, setReportReference] = useState('');
  const [issuedDate, setIssuedDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [acceptedAccuracyAndKvkk, setAcceptedAccuracyAndKvkk] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitErr, setSubmitErr] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<{
    fileName: string;
    fileSha256: string;
    ledgerRecordHash: string;
    marketReadinessPercent: number;
  } | null>(null);

  const isEn = lang === 'en';

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setLoadErr(null);
    apiClient
      .getPublicEvidenceUploadInfo(token)
      .then((res) => {
        if (cancelled) return;
        setInfo(res);
        setAccreditedLab(res.supplierName);
      })
      .catch((err) => {
        if (!cancelled) setLoadErr(err instanceof Error ? err.message : String(err));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedFile) {
      setSubmitErr(isEn ? 'Please select a valid .pdf report file.' : 'Lütfen yalnızca geçerli bir .pdf raporu seçin.');
      return;
    }
    if (!acceptedAccuracyAndKvkk) {
      setSubmitErr(
        isEn
          ? 'Please confirm document accuracy and KVKK/GDPR privacy notice.'
          : 'Lütfen yüklenen belgenin doğruluğunu ve KVKK aydınlatma onayını işaretleyin.'
      );
      return;
    }
    setSubmitting(true);
    setSubmitErr(null);
    try {
      const res = await apiClient.submitPublicEvidenceUpload(token, {
        file: selectedFile,
        uploaderName: uploaderName.trim() || undefined,
        accreditedLab: accreditedLab.trim() || undefined,
        reportReference: reportReference.trim() || undefined,
        issuedDate,
        acceptedAccuracyAndKvkk
      });
      setReceipt({
        fileName: res.evidenceUpload.fileName,
        fileSha256: res.evidenceUpload.fileSha256,
        ledgerRecordHash: res.ledgerRecordHash,
        marketReadinessPercent: res.marketReadinessPercent
      });
    } catch (err) {
      setSubmitErr(err instanceof Error ? err.message : String(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)', padding: '32px 18px' }}>
      <div style={{ maxWidth: 740, margin: '0 auto' }}>
        <div className="panel" style={{ padding: 24 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, marginBottom: 14, flexWrap: 'wrap' }}>
            <div>
              <div className="mono-label" style={{ color: 'var(--cyan)' }}>
                {isEn
                  ? 'SINGLE-USE ACCREDITED LAB / SUPPLIER EVIDENCE PORTAL'
                  : 'TEK KULLANIMLIK TEDARİKÇİ / LABORATUVAR KANIT YÜKLEME PORTALI'}
              </div>
              <h1 style={{ fontSize: 22, marginTop: 4 }}>
                {isEn ? 'CE Technical File PDF Evidence Upload' : 'CE Teknik Dosya Kanıt PDF Yükleme'}
              </h1>
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setLang((prev) => (prev === 'tr' ? 'en' : 'tr'))}
              >
                <Globe size={13} />
                <span>{isEn ? 'Türkçe' : 'English'}</span>
              </button>
              <button type="button" className="btn btn-secondary btn-sm" onClick={onExitPortal}>
                {isEn ? 'Main Portal' : 'Ana Stüdyoya Dön'}
              </button>
            </div>
          </div>

          {loading ? (
            <div className="mono-label">
              {isEn ? 'Verifying single-use link...' : 'Bağlantı güvenlik doğrulaması yapılıyor...'}
            </div>
          ) : loadErr ? (
            <div className="alert danger">
              <AlertTriangle size={16} style={{ marginRight: 6 }} />
              <strong>{isEn ? 'Invalid or Expired Link:' : 'Bağlantı Geçersiz veya Kullanılmış:'}</strong> {loadErr}
            </div>
          ) : receipt ? (
            <div className="alert ok">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                <CheckCircle2 size={18} />
                <strong>{isEn ? 'PDF Sealed & Evidence Lock Closed' : 'Kanıt PDF Mühürlendi ve Kilit Kapatıldı'}</strong>
              </div>
              <p style={{ marginBottom: 10 }}>
                {isEn
                  ? 'Uploaded PDF has been chained into sha256_audit_ledger and this single-use upload link is now closed.'
                  : 'Yüklenen belge sha256_audit_ledger zincirine bağlandı ve tek kullanımlık yükleme bağlantısı kapatıldı.'}
              </p>
              <div className="mono" style={{ fontSize: 12, lineHeight: '20px', wordBreak: 'break-all' }}>
                <div>• {isEn ? 'File' : 'Dosya'}: {receipt.fileName}</div>
                <div>• SHA-256: {receipt.fileSha256}</div>
                <div>• Audit Ledger Hash: {receipt.ledgerRecordHash}</div>
                <div>• {isEn ? 'Market Readiness' : 'Güncel Piyasaya Arz Hazırlığı'}: %{receipt.marketReadinessPercent}</div>
              </div>
            </div>
          ) : info ? (
            <>
              <div className="panel-elevated" style={{ marginBottom: 16 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <span className="pill danger">
                    <Lock size={12} /> [{info.lockPrefix}]
                  </span>
                  <span className="mono-label">
                    {isEn ? 'EXPIRES AT:' : 'SON GEÇERLİLİK:'}{' '}
                    {new Date(info.expiresAt).toLocaleString(isEn ? 'en-GB' : 'tr-TR')}
                  </span>
                </div>
                <div style={{ marginTop: 10, fontSize: 14, fontWeight: 700 }}>
                  {info.manufacturerName} · {info.productName} ({info.modelCode})
                </div>
                <div className="mono-label" style={{ marginTop: 4 }}>
                  Lock: {info.lockCode} · {info.normativeCode} {info.clauseCode}
                </div>
                <p style={{ fontSize: 13, marginTop: 8, color: 'var(--ink2)' }}>
                  {isEn ? info.promptEn || info.promptTr : info.promptTr}
                </p>
              </div>

              <div className="alert warn" style={{ marginBottom: 16 }}>
                <ShieldCheck size={14} style={{ marginRight: 6 }} />
                {isEn
                  ? 'Technical accuracy, laboratory accreditation validity, and regulatory compliance of the uploaded PDF report remain solely the responsibility of the uploading supplier/manufacturer.'
                  : 'Bu portal üzerinden yüklenen PDF raporunun teknik doğruluğu, laboratuvar akreditasyonu ve mevzuata uygunluğu münhasıran yükleyen tedarikçi / imalatçı sorumluluğundadır.'}
              </div>

              {submitErr ? <div className="alert danger">{submitErr}</div> : null}

              <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div
                  className={`dropzone ${dragging ? 'dragging' : ''}`}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragging(true);
                  }}
                  onDragLeave={() => setDragging(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragging(false);
                    const f = e.dataTransfer.files?.[0];
                    if (f) setSelectedFile(f);
                  }}
                >
                  <FileUp size={22} style={{ color: 'var(--cyan)' }} />
                  <label htmlFor="sup-pdf-file" style={{ fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>
                    {selectedFile
                      ? `${selectedFile.name} (${Math.round(selectedFile.size / 1024)} KB)`
                      : isEn
                        ? 'Drag & Drop accredited PDF report here or click to browse (Max 15 MB)'
                        : 'Akredite PDF raporunu sürükleyin veya seçin (%PDF-, Maks. 15 MB)'}
                  </label>
                  <input
                    id="sup-pdf-file"
                    type="file"
                    accept="application/pdf,.pdf"
                    onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
                  />
                </div>
                <div className="grid-2" style={{ gap: 10 }}>
                  <div className="field" style={{ marginBottom: 0 }}>
                    <label htmlFor="sup-lab">
                      {isEn ? 'Accredited Laboratory / Supplier' : 'Akredite Laboratuvar / Tedarikçi Adı'}
                    </label>
                    <input
                      id="sup-lab"
                      type="text"
                      value={accreditedLab}
                      onChange={(e) => setAccreditedLab(e.target.value)}
                      placeholder={info.supplierName}
                    />
                  </div>
                  <div className="field" style={{ marginBottom: 0 }}>
                    <label htmlFor="sup-eng">
                      {isEn ? 'Authorized Signatory / Engineer' : 'Yükleyen Yetkili / Mühendis'}
                    </label>
                    <input
                      id="sup-eng"
                      type="text"
                      value={uploaderName}
                      onChange={(e) => setUploaderName(e.target.value)}
                      placeholder={isEn ? 'Full Name / ID' : 'Ad Soyad / Sicil'}
                    />
                  </div>
                </div>
                <div className="grid-2" style={{ gap: 10 }}>
                  <div className="field" style={{ marginBottom: 0 }}>
                    <label htmlFor="sup-ref">
                      {isEn ? 'Report / Certificate Ref No.' : 'Rapor / Sertifika Referans No'}
                    </label>
                    <input
                      id="sup-ref"
                      type="text"
                      value={reportReference}
                      onChange={(e) => setReportReference(e.target.value)}
                      placeholder="Örn: LAB-2026-8812"
                    />
                  </div>
                  <div className="field" style={{ marginBottom: 0 }}>
                    <label htmlFor="sup-date">{isEn ? 'Issue Date' : 'Düzenleme Tarihi'}</label>
                    <input
                      id="sup-date"
                      type="date"
                      value={issuedDate}
                      onChange={(e) => setIssuedDate(e.target.value)}
                    />
                  </div>
                </div>
                <label className="check-row">
                  <input
                    type="checkbox"
                    checked={acceptedAccuracyAndKvkk}
                    onChange={(e) => setAcceptedAccuracyAndKvkk(e.target.checked)}
                  />
                  <span>
                    {isEn
                      ? 'I confirm that this PDF certificate is authentic, unmodified, and consent to SHA-256 audit ledger logging under KVKK/GDPR rules.'
                      : 'Yüklenen PDF sertifika/test raporunun gerçek ve tahrif edilmemiş olduğunu, KVKK Aydınlatma Metni kapsamında SHA-256 denetim defterine kayıt edilmesini kabul ederim.'}
                  </span>
                </label>
                <button type="submit" className="btn btn-primary" disabled={submitting}>
                  <FileUp size={15} />
                  <span>
                    {submitting
                      ? isEn
                        ? 'Computing SHA-256 & Sealing...'
                        : 'SHA-256 Hesaplanıyor ve Mühürleniyor...'
                      : isEn
                        ? 'Upload PDF Evidence & Close Lock'
                        : 'PDF Kanıtını Yükle ve Kilidi Kapat'}
                  </span>
                </button>
              </form>
            </>
          ) : null}

          <div
            style={{
              marginTop: 22,
              paddingTop: 14,
              borderTop: '1px solid var(--hair)',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 10,
              flexWrap: 'wrap',
              fontSize: 12,
              color: 'var(--mute)'
            }}
          >
            <span>
              {isEn
                ? 'Powered by ISOHACCP Deterministik Compliance Engine'
                : 'ISOHACCP ile CE teknik dosyanızı ve test raporlarınızı 5 dakikada derleyin.'}
            </span>
            <button type="button" className="btn btn-secondary btn-sm" onClick={onExitPortal}>
              {isEn ? 'Explore ISOHACCP →' : 'ISOHACCP’i İncele →'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
