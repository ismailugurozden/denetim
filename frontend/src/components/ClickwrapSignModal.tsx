import { useEffect, useState } from 'react';
import { AlertTriangle, Archive, CheckCircle2, FileDown, FileText, Lock, ShieldCheck, X } from 'lucide-react';
import { apiClient, type CompiledDraftSummary } from '../api/client';
import type { AuditLedgerEntry } from '@isohaccp/compiler-core';

interface ClickwrapSignModalProps {
  draft: CompiledDraftSummary;
  tenantVkn: string;
  onSigned: (draft: CompiledDraftSummary, entry: AuditLedgerEntry) => void;
  onClose: () => void;
}

export function ClickwrapSignModal({ draft, tenantVkn, onSigned, onClose }: ClickwrapSignModalProps) {
  const [acceptedDraftStatus, setAcceptedDraftStatus] = useState(false);
  const [acceptedTbk115, setAcceptedTbk115] = useState(false);
  const [acceptedLiabilityCap, setAcceptedLiabilityCap] = useState(false);
  const [confirmedVkn, setConfirmedVkn] = useState('');
  const [loading, setLoading] = useState(false);
  const [downloading, setDownloading] = useState<'docx' | 'pdf' | 'zip' | 'svg' | 'sbom' | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const readiness = draft.marketReadinessPercent ?? 100;
  const openLocksCount = draft.dagResult.evidenceLocks.filter((l) => l.status !== 'unlocked').length;

  async function handleSign(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.signClickwrap(draft.draftId, {
        acceptedDraftStatus,
        acceptedTbk115,
        acceptedLiabilityCap,
        confirmedVkn: confirmedVkn.trim().toUpperCase()
      });
      onSigned(res.draft, res.ledgerEntry);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }

  async function handleDownload(format: 'docx' | 'pdf' | 'zip' | 'svg' | 'sbom') {
    setDownloading(format);
    setError(null);
    try {
      const { blob, fileName } = await apiClient.downloadDraftBinary(draft.draftId, format);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setDownloading(null);
    }
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Clickwrap Hukuki Güvenlik Duvarı">
      <div className="modal-card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 14, gap: 12 }}>
          <div>
            <div className="mono-label" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <ShieldCheck size={12} style={{ color: 'var(--cyan)' }} />
              <span>BÖLÜM 03 · 4 KATMANLI HUKUKİ GÜVENLİK DUVARI (LEGAL FIREWALL)</span>
            </div>
            <h2 style={{ marginTop: 4 }}>İndirme Öncesi Zorunlu Clickwrap İrade Beyanı</h2>
          </div>
          <button type="button" className="btn btn-secondary btn-sm" onClick={onClose}>
            <X size={13} />
            <span>Kapat</span>
          </button>
        </div>

        <div className="panel-elevated" style={{ marginBottom: 16 }}>
          <div className="mono-label" style={{ color: 'var(--cyan)' }}>KRİPTOGRAFİK MÜHÜR ÖZETİ (4× SHA-256)</div>
          <div className="mono" style={{ fontSize: 11, marginTop: 8, lineHeight: '19px', wordBreak: 'break-all' }}>
            <div>• Girdi Yükü (Input SHA-256): {draft.inputPayloadSha256}</div>
            <div>• Kural Paketi (RulePack SHA-256): {draft.rulePackSha256}</div>
            <div>• Word Taslak (DOCX SHA-256): {draft.docxSha256}</div>
            <div>• PDF Taslak (PDF SHA-256): {draft.pdfSha256}</div>
          </div>
        </div>

        {!draft.clickwrapSigned && openLocksCount > 0 ? (
          <div className="alert warn" style={{ marginBottom: 14 }}>
            <AlertTriangle size={14} style={{ marginRight: 6 }} />
            <strong>Açık Kanıt Kilidi Uyarısı:</strong> Bu taslakta henüz kapatılmamış{' '}
            <strong>{openLocksCount} adet kanıt kilidi</strong> bulunmaktadır (Piyasaya Arz Hazırlığı: %{readiness}).
            Clickwrap imzalandıktan sonra dosya mühürlenir ve kanıt eklenebilmesi için yeni revizyon derlenmesi gerekir.
          </div>
        ) : null}

        {error ? <div className="alert danger">{error}</div> : null}

        {draft.clickwrapSigned ? (
          <div className="alert ok">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
              <CheckCircle2 size={16} />
              <strong>Clickwrap İmzalandı ({draft.clickwrapVersion})</strong>
            </div>
            <div>
              Kayıt <code>sha256_audit_ledger</code> zincirine salt-eklenebilir olarak işlendi. 4 katmanlı filigranlı
              (üstbilgi, altbilgi, diyagonal filigran ve XMP/özellik mühürlü) çıktılar ve tam teknik dosya arşiv
              paketi indirmeye hazırdır:
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 14 }}>
              <button
                type="button"
                className="btn btn-primary"
                disabled={downloading !== null}
                onClick={() => handleDownload('docx')}
              >
                <FileText size={14} />
                <span>{downloading === 'docx' ? 'İndiriliyor...' : 'Watermarked .DOCX İndir'}</span>
              </button>
              <button
                type="button"
                className="btn btn-primary"
                disabled={downloading !== null}
                onClick={() => handleDownload('pdf')}
              >
                <FileDown size={14} />
                <span>{downloading === 'pdf' ? 'İndiriliyor...' : 'Watermarked + XMP .PDF İndir'}</span>
              </button>
              <button
                type="button"
                className="btn btn-cyan"
                disabled={downloading !== null}
                onClick={() => handleDownload('zip')}
              >
                <Archive size={14} />
                <span>{downloading === 'zip' ? 'Paketleniyor...' : 'Tam Teknik Dosya Paketi (.ZIP) İndir'}</span>
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                disabled={downloading !== null}
                onClick={() => handleDownload('svg')}
              >
                <FileDown size={14} />
                <span>{downloading === 'svg' ? 'İndiriliyor...' : 'CE Tip Etiketi (.SVG) İndir'}</span>
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                disabled={downloading !== null}
                onClick={() => handleDownload('sbom')}
              >
                <FileDown size={14} />
                <span>{downloading === 'sbom' ? 'İndiriliyor...' : 'CRA SBOM (.cdx.json) İndir'}</span>
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSign}>
            <label className="check-row">
              <input
                type="checkbox"
                checked={acceptedDraftStatus}
                onChange={(e) => setAcceptedDraftStatus(e.target.checked)}
              />
              <span>
                <strong>1. Ön Taslak (Draft) Beyanı:</strong> İndirilecek <code>.docx</code>, <code>.pdf</code> ve{' '}
                <code>.zip</code> paketinin yalnızca tarafımca beyan edilen parametrelerle derlenmiş bir ön taslak
                olduğunu, <code>[TEST_RAPORU_GEREKLİ]</code> kilitlerini akredite laboratuvar verileriyle doldurup
                yetkili mühendise onaylatmadan resmi makamlara/gümrüğe sunmayacağımı beyan ederim.
              </span>
            </label>

            <label className="check-row">
              <input
                type="checkbox"
                checked={acceptedTbk115}
                onChange={(e) => setAcceptedTbk115(e.target.checked)}
              />
              <span>
                <strong>2. 7223 S.K., TBK m.115–116 &amp; Yüklenen Kanıt Belgeleri Sorumluluğu:</strong> Yazılım
                sağlayıcısının Onaylanmış Kuruluş olmadığını; <code>/05_Kanitlar</code> klasörüne doğrudan veya
                tedarikçi/laboratuvar yükleme linki üzerinden eklenen PDF test raporları ve sertifikaların içerik
                doğruluğu ile teknik dosyanın eksiksizliğinin münhasıran imalatçıya (müşteriye) ait olduğunu kabul ederim.
              </span>
            </label>

            <label className="check-row">
              <input
                type="checkbox"
                checked={acceptedLiabilityCap}
                onChange={(e) => setAcceptedLiabilityCap(e.target.checked)}
              />
              <span>
                <strong>3. TBK m.115/1 Uyumlu Sorumluluk Sınırı (Liability Cap):</strong> Ağır kusur ve kasıt halleri
                saklı kalmak kaydıyla sağlayıcının kümülatif mali sorumluluğunun olaydan önceki son 1 ay içinde fiilen
                ödenen net yazılım bedeli ile sınırlı olduğunu ve bu beyanın IP adresi + SHA-256 hash zinciri ile{' '}
                <code>sha256_audit_ledger</code> defterine değiştirilemez biçimde işleneceğini onaylarım.
              </span>
            </label>

            <div className="field" style={{ marginTop: 12 }}>
              <label htmlFor="clickwrap-vkn">İmza Doğrulaması İçin Şirket VKN / KDV No Girin ({tenantVkn})</label>
              <input
                id="clickwrap-vkn"
                type="text"
                required
                placeholder={tenantVkn}
                value={confirmedVkn}
                onChange={(e) => setConfirmedVkn(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
              />
            </div>

            <div style={{ display: 'flex', gap: 10, marginTop: 14 }}>
              <button
                type="submit"
                className="btn btn-primary"
                disabled={
                  loading ||
                  !acceptedDraftStatus ||
                  !acceptedTbk115 ||
                  !acceptedLiabilityCap ||
                  confirmedVkn.trim().toUpperCase() !== tenantVkn.trim().toUpperCase()
                }
              >
                <Lock size={14} />
                <span>{loading ? 'İmzalanıyor ve Ledger Mühürleniyor...' : 'Clickwrap İmzala ve İndirmeyi Aç'}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
