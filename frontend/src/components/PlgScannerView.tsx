import { useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  FileSearch,
  Filter,
  RotateCcw,
  ScanSearch,
  Upload
} from 'lucide-react';
import { apiClient } from '../api/client';
import type { GapScanFinding, GapScanReport, ProductParameterVector } from '@isohaccp/compiler-core';
import { SAMPLE_LEGACY_FLAWED_DOC_TEXT } from '../samples/industrialSamples';

interface PlgScannerViewProps {
  onTransferToStudio: (inferredPatch?: Partial<ProductParameterVector>) => void;
  onRequireAuth: () => void;
  isAuthenticated: boolean;
}

function inferProductPatchFromScan(text: string, report: GapScanReport | null): Partial<ProductParameterVector> {
  const combined = `${text}\n${report ? report.findings.map((f) => `${f.detectedToken} ${f.legalReference}`).join(' ') : ''}`;
  return {
    hasMovingParts: /2006\/42|2023\/1230|12100|13849|954-1|1050|makine|machinery|pastöriz/i.test(combined),
    hasRadioModule: /2014\/53|RED|300\s*328|wi-?fi|ble|bluetooth|kablosuz/i.test(combined),
    foodContact: /1672-2|1935\/2004|22000|haccp|pastöriz|gıda|food|süt/i.test(combined),
    isoScope: /9001|kalite|qms/i.test(combined),
    marketDate: '2027-02-15',
    outputLanguage: 'bilingual'
  };
}

type SeverityFilter = 'all' | 'critical' | 'major' | 'warning';

function HealthScoreRing({ score }: { score: number }) {
  const clamped = Math.max(0, Math.min(100, score));
  const r = 44;
  const circ = 2 * Math.PI * r;
  const offset = circ - (clamped / 100) * circ;
  const color = clamped >= 75 ? 'var(--ok)' : clamped >= 50 ? 'var(--warn)' : 'var(--danger)';

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
      <svg width="110" height="110" viewBox="0 0 110 110" role="img" aria-label={`Uyumluluk Sağlık Skoru ${clamped}`}>
        <circle cx="55" cy="55" r={r} fill="none" stroke="var(--hair)" strokeWidth="9" />
        <circle
          cx="55"
          cy="55"
          r={r}
          fill="none"
          stroke={color}
          strokeWidth="9"
          strokeDasharray={circ}
          strokeDashoffset={offset}
          strokeLinecap="round"
          transform="rotate(-90 55 55)"
        />
        <text
          x="55"
          y="53"
          textAnchor="middle"
          fontFamily="Bricolage Grotesque, sans-serif"
          fontSize="24"
          fontWeight="700"
          fill="var(--ink)"
        >
          {clamped}
        </text>
        <text
          x="55"
          y="71"
          textAnchor="middle"
          fontFamily="Google Sans Code, monospace"
          fontSize="10"
          fill="var(--mute)"
        >
          / 100 SKOR
        </text>
      </svg>
      <div>
        <div className="mono-label">MEVZUAT SAĞLIK İNDEKSİ</div>
        <div style={{ fontWeight: 700, fontSize: 16, color, marginTop: 4 }}>
          {clamped >= 75 ? 'KABUL EDİLEBİLİR SEVİYE' : clamped >= 50 ? 'ORTA RİSKLİ BOŞLUKLAR' : 'KRİTİK UYUMSUZLUK'}
        </div>
        <div className="mono-label" style={{ marginTop: 4 }}>
          SIFIR LLM · DETERMİNİSTİK EŞLEŞTİRME
        </div>
      </div>
    </div>
  );
}

export function PlgScannerView({ onTransferToStudio, onRequireAuth, isAuthenticated }: PlgScannerViewProps) {
  const [textInput, setTextInput] = useState(SAMPLE_LEGACY_FLAWED_DOC_TEXT);
  const [fileName, setFileName] = useState('eski_ce_beyani_ve_iso9001.txt');
  const [scanSource, setScanSource] = useState<'text' | 'file'>('text');
  const [report, setReport] = useState<GapScanReport | null>(null);
  const [severityFilter, setSeverityFilter] = useState<SeverityFilter>('all');
  const [dragging, setDragging] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleTextScan() {
    setLoading(true);
    setError(null);
    setSeverityFilter('all');
    setScanSource('text');
    try {
      const res = await apiClient.analyzeGapText(fileName, textInput);
      setReport(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }

  async function processUploadedFile(file: File) {
    setLoading(true);
    setError(null);
    setSeverityFilter('all');
    setScanSource('file');
    setFileName(file.name);
    try {
      const res = await apiClient.analyzeGapFile(file);
      setReport(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }

  function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    processUploadedFile(file);
  }

  function handleDrop(e: React.DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    processUploadedFile(file);
  }

  const [leadEmail, setLeadEmail] = useState('');
  const [leadCompany, setLeadCompany] = useState('');
  const [leadSaving, setLeadSaving] = useState(false);
  const [leadSavedMsg, setLeadSavedMsg] = useState<string | null>(null);

  const filteredFindings: GapScanFinding[] = report
    ? severityFilter === 'all'
      ? report.findings
      : report.findings.filter((f) => f.severity === severityFilter)
    : [];

  function handleExportGapReportHtml() {
    if (!report) return;
    const html = `<!DOCTYPE html><html lang="tr"><head><meta charset="utf-8"/><title>ISOHACCP Boşluk Analizi Raporu</title></head><body style="font-family:system-ui,sans-serif;max-width:820px;margin:2rem auto;padding:1.5rem"><h1>ISOHACCP Mevzuat &amp; Standart Boşluk Analizi Raporu</h1><p><strong>Dosya:</strong> ${fileName} · <strong>Sağlık Skoru:</strong> ${report.complianceHealthScore}/100 · <strong>Tarih:</strong> ${new Date().toLocaleDateString('tr-TR')}</p><p>Kritik: ${report.criticalCount} · Majör: ${report.majorCount} · Uyarı: ${report.warningCount}</p><hr/><ul>${report.findings.map((f) => `<li><strong>[${f.severity.toUpperCase()}] ${f.detectedToken}</strong><br/>${f.replacementOrFixTr}<br/><small>${f.legalReference}</small></li>`).join('')}</ul></body></html>`;
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ISOHACCP_Gap_Raporu_${new Date().toISOString().slice(0, 10)}.html`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleLeadCapture(e: React.FormEvent) {
    e.preventDefault();
    if (!report || !leadEmail.trim()) return;
    setLeadSaving(true);
    setLeadSavedMsg(null);
    try {
      const utmRaw = sessionStorage.getItem('isohaccp_utm');
      const utm = utmRaw ? (JSON.parse(utmRaw) as { utmSource?: string; utmMedium?: string; utmCampaign?: string }) : {};
      await apiClient.captureScannerLead({
        email: leadEmail.trim(),
        companyName: leadCompany.trim() || undefined,
        productSummary: fileName,
        sourceType: 'plg_scanner',
        scanScore: report.complianceHealthScore,
        recommendedTier: report.criticalCount > 0 ? 'consultant_pro_79' : 'single_credit_49',
        detectedDirectives: report.findings.slice(0, 6).map((f) => f.legalReference),
        ...utm
      });
      setLeadSavedMsg('Detaylı gap özeti talebiniz kaydedildi! Aşağıdaki butondan raporu da hemen indirebilirsiniz.');
      setLeadEmail('');
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLeadSaving(false);
    }
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="mono-label">BÖLÜM 01 · PLG · ÜYELİKSİZ ÜCRETSİZ STANDART GÜNCELLİK VE BOŞLUK TARAYICISI</div>
          <h1>30 Saniyede Yürürlükten Kalkmış EN &amp; ISO Boşluk Analizi</h1>
        </div>
        <button
          type="button"
          className="btn btn-primary"
          onClick={() =>
            isAuthenticated
              ? onTransferToStudio(inferProductPatchFromScan(scanSource === 'file' ? '' : textInput, report))
              : onRequireAuth()
          }
        >
          <span>{isAuthenticated ? "3D Derleyici IDE'de Düzelt →" : 'Düzeltilmiş Taslak İçin Tacir Girişi →'}</span>
        </button>
      </div>

      <div className="grid-2">
        <div className="panel">
          <div className="panel-title">
            <span className="panel-title-left">
              <FileSearch size={16} style={{ color: 'var(--cyan)' }} />
              <span>Mevcut DoC / ISO Prosedürü Yükle veya Yapıştır</span>
            </span>
            <span className="pill ok">ÜYELİK GEREKTİRMEZ</span>
          </div>

          <div className="field">
            <div
              className={`dropzone ${dragging ? 'dragging' : ''}`}
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={handleDrop}
            >
              <Upload size={22} style={{ color: 'var(--cyan)' }} />
              <label htmlFor="scanner-file" style={{ fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>
                Belge Sürükle &amp; Bırak veya Seç (.docx, .pdf, .txt)
              </label>
              <div className="mono-label">GÜMRÜK BEYANNAMESİ, CE DoC VEYA ISO 9001 PROSEDÜRÜ</div>
              <input id="scanner-file" type="file" accept=".docx,.pdf,.txt,.md,.csv" onChange={handleFileUpload} />
            </div>
          </div>

          <div className="field">
            <label htmlFor="scanner-text">Veya Uygunluk Beyanı / Kalite Prosedürü Metni</label>
            <textarea
              id="scanner-text"
              rows={12}
              className="mono"
              style={{ fontSize: 12, lineHeight: '18px' }}
              value={textInput}
              onChange={(e) => setTextInput(e.target.value)}
            />
          </div>

          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-primary" disabled={loading} onClick={handleTextScan}>
              <ScanSearch size={14} />
              <span>{loading ? 'Deterministik Tarama Çalışıyor...' : 'Standart Güncelliğini ve Boşlukları Tara'}</span>
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                setTextInput(SAMPLE_LEGACY_FLAWED_DOC_TEXT);
                setFileName('eski_ce_beyani_ve_iso9001.txt');
              }}
            >
              <RotateCcw size={13} />
              <span>Hatalı Örnek Beyanı Yükle</span>
            </button>
          </div>

          {error ? <div className="alert danger">{error}</div> : null}
        </div>

        <div className="panel">
          <div className="panel-title">
            <span className="panel-title-left">
              <AlertOctagon size={16} style={{ color: 'var(--accent)' }} />
              <span>Teşhis Raporu (Deterministik Kayıt Eşleştirme)</span>
            </span>
            {report ? (
              <span className={`pill ${report.complianceHealthScore >= 75 ? 'ok' : 'danger'}`}>
                SAĞLIK SKORU: {report.complianceHealthScore}/100
              </span>
            ) : null}
          </div>

          {!report ? (
            <div className="alert accent">
              Soldaki örnek hatalı CE Uygunluk Beyanı metnini taratın veya kendi <code>.docx</code> / <code>.pdf</code>{' '}
              dosyanızı yükleyin. Tarayıcı; yürürlükten kalkmış EN standartlarını (<code>EN 954-1</code>,{' '}
              <code>EN 1050</code>, <code>EN 60950-1</code>), <strong>2006/42/EC + LVD</strong> veya{' '}
              <strong>RED + LVD/EMC</strong> karşılıklı dışlama ihlallerini ve <strong>ISO 9001:2026</strong>{' '}
              eksiklerini anında yakalar.
            </div>
          ) : (
            <>
              <div
                className="panel-elevated"
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 16,
                  marginBottom: 14
                }}
              >
                <HealthScoreRing score={report.complianceHealthScore} />
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                  <div className="stat-box" style={{ minWidth: 96 }}>
                    <div className="mono-label">KRİTİK</div>
                    <div className="val" style={{ color: 'var(--danger)' }}>
                      {report.criticalCount}
                    </div>
                  </div>
                  <div className="stat-box" style={{ minWidth: 96 }}>
                    <div className="mono-label">MAJÖR</div>
                    <div className="val" style={{ color: 'var(--warn)' }}>
                      {report.majorCount}
                    </div>
                  </div>
                  <div className="stat-box" style={{ minWidth: 96 }}>
                    <div className="mono-label">UYARI</div>
                    <div className="val" style={{ color: 'var(--cyan)' }}>
                      {report.warningCount}
                    </div>
                  </div>
                </div>
              </div>

              {/* INTERACTIVE SEVERITY FILTER PILLS */}
              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 10 }}>
                <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
                  <span className="mono-label" style={{ display: 'inline-flex', alignItems: 'center', gap: 4, marginRight: 4 }}>
                    <Filter size={11} /> FİLTRE:
                  </span>
                  <button
                    type="button"
                    className={`seg-btn ${severityFilter === 'all' ? 'active' : ''}`}
                    style={{ border: '1px solid var(--hair)' }}
                    onClick={() => setSeverityFilter('all')}
                  >
                    TÜMÜ ({report.findings.length})
                  </button>
                  <button
                    type="button"
                    className={`seg-btn ${severityFilter === 'critical' ? 'active' : ''}`}
                    style={{ border: '1px solid var(--hair)' }}
                    onClick={() => setSeverityFilter('critical')}
                  >
                    KRİTİK ({report.criticalCount})
                  </button>
                  <button
                    type="button"
                    className={`seg-btn ${severityFilter === 'major' ? 'active' : ''}`}
                    style={{ border: '1px solid var(--hair)' }}
                    onClick={() => setSeverityFilter('major')}
                  >
                    MAJÖR ({report.majorCount})
                  </button>
                  <button
                    type="button"
                    className={`seg-btn ${severityFilter === 'warning' ? 'active' : ''}`}
                    style={{ border: '1px solid var(--hair)' }}
                    onClick={() => setSeverityFilter('warning')}
                  >
                    UYARI ({report.warningCount})
                  </button>
                </div>
                <button type="button" className="btn btn-secondary btn-sm" onClick={handleExportGapReportHtml}>
                  Raporu İndir (HTML)
                </button>
              </div>

              <div className="table-scroll-wrap">
                <table className="data-table">
                <thead>
                  <tr>
                    <th>Şiddet</th>
                    <th>Tespit Edilen İhlal / Eski Standart</th>
                    <th>Zorunlu Güncel Düzeltme &amp; Hukuki Dayanak</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredFindings.length === 0 ? (
                    <tr>
                      <td colSpan={3} className="mono-label">
                        Seçili şiddet filtresinde bulgu yok.
                      </td>
                    </tr>
                  ) : (
                    filteredFindings.map((f) => (
                      <tr key={f.findingId}>
                        <td>
                          <span
                            className={`pill ${
                              f.severity === 'critical' ? 'danger' : f.severity === 'major' ? 'warn' : 'cyan'
                            }`}
                          >
                            {f.severity === 'critical' ? <AlertOctagon size={11} /> : <AlertTriangle size={11} />}
                            <span>{f.severity.toUpperCase()}</span>
                          </span>
                        </td>
                        <td className="mono" style={{ fontSize: 12 }}>
                          <strong>{f.detectedToken}</strong>
                          <div className="mono-label" style={{ marginTop: 4 }}>
                            {f.category}
                          </div>
                        </td>
                        <td>
                          <div>{f.replacementOrFixTr}</div>
                          <div className="mono-label" style={{ marginTop: 4 }}>
                            {f.legalReference}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
              </div>

              <form onSubmit={handleLeadCapture} className="panel-elevated" style={{ marginTop: 14 }}>
                <div className="mono-label" style={{ color: 'var(--cyan)', marginBottom: 6 }}>
                  ÜCRETSİZ UZMAN İNCELEME &amp; PDF BOŞLUK ÖZETİ TALEBİ
                </div>
                <div className="grid-2" style={{ gap: 10, marginBottom: 10 }}>
                  <input
                    type="email"
                    className="input-control"
                    required
                    placeholder="kurumsal@fabrika.com.tr"
                    value={leadEmail}
                    onChange={(e) => setLeadEmail(e.target.value)}
                  />
                  <input
                    type="text"
                    className="input-control"
                    placeholder="Şirket Unvanı (Opsiyonel)"
                    value={leadCompany}
                    onChange={(e) => setLeadCompany(e.target.value)}
                  />
                </div>
                <button type="submit" className="btn btn-secondary btn-sm" disabled={leadSaving}>
                  {leadSaving ? 'Kaydediliyor...' : 'E-Posta ile Boşluk Raporunu & Uzman Görüşü Al'}
                </button>
                {leadSavedMsg ? <div className="alert ok" style={{ marginTop: 8 }}>{leadSavedMsg}</div> : null}
              </form>

              <div className="panel-dark" style={{ marginTop: 18 }}>
                <div className="mono-label" style={{ color: 'var(--cyan)' }}>
                  DÜZELTİLMİŞ ÇIKTI &amp; 3D DERLEYİCİ GEÇİŞİ
                </div>
                <h3 style={{ marginTop: 6, marginBottom: 8 }}>
                  Ürüne Özel Güncel .docx, .pdf &amp; .zip Paketini 10 Dakikada Derleyin
                </h3>
                <p style={{ fontSize: 13.5, color: 'var(--ink2)', marginBottom: 14 }}>
                  Yukarıdaki {report.criticalCount + report.majorCount} kritik/majör bulguyu temizleyen,{' '}
                  <code>(EU) 2023/1230</code> ve <code>ISO 9001:2026</code> uyumlu çift dilli taslak paketi için{' '}
                  <strong>$49 Tekil Ürün Kredisi</strong> veya <strong>$79/ay Danışman Pro</strong> ile devam edin.
                </p>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() =>
                    isAuthenticated
                      ? onTransferToStudio(inferProductPatchFromScan(scanSource === 'file' ? '' : textInput, report))
                      : onRequireAuth()
                  }
                >
                  <CheckCircle2 size={14} />
                  <span>
                    {isAuthenticated ? "3D Derleyici IDE'de Düzelt →" : 'Kayıt Ol ve 1 Ücretsiz Taslak Derle'}
                  </span>
                  <ArrowRight size={14} />
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
