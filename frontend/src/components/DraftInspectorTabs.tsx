import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  Cpu,
  Download,
  FileCode2,
  FileText,
  FileUp,
  Link2,
  Lock,
  QrCode,
  ShieldAlert,
  Sparkles,
  Unlock,
  Utensils
} from 'lucide-react';
import {
  apiClient,
  type CompiledDraftSummary,
  type EvidenceUploadItem,
  type SupplierUploadLinkItem
} from '../api/client';
import type { DagCompilationResult } from '@isohaccp/compiler-core';

interface DraftInspectorTabsProps {
  dag: DagCompilationResult;
  compiledDraft: CompiledDraftSummary | null;
  onDraftUpdated: (draft: CompiledDraftSummary) => void;
  onOpenClickwrap: () => void;
}

type InspectorTab = 'doc' | 'risk' | 'haccp' | 'iso9001' | 'nameplate' | 'sbom' | 'locks';

interface SbomComponentItem {
  type?: string;
  'bom-ref'?: string;
  name?: string;
  version?: string;
  purl?: string;
  description?: string;
}

export function DraftInspectorTabs({
  dag,
  compiledDraft,
  onDraftUpdated,
  onOpenClickwrap
}: DraftInspectorTabsProps) {
  const [tab, setTab] = useState<InspectorTab>('doc');
  const [unlockingLockId, setUnlockingLockId] = useState<string | null>(null);
  const [reportRef, setReportRef] = useState('');
  const [accreditedLab, setAccreditedLab] = useState('');
  const [issuedDate, setIssuedDate] = useState('');
  const [engineerName, setEngineerName] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const [nameplateSvg, setNameplateSvg] = useState<string | null>(null);
  const [nameplateBlobUrl, setNameplateBlobUrl] = useState<string | null>(null);
  const [nameplateLoading, setNameplateLoading] = useState(false);
  const [nameplateErr, setNameplateErr] = useState<string | null>(null);

  const [sbomData, setSbomData] = useState<{
    rawJson: string;
    parsed: Record<string, unknown>;
    sha256: string | null;
  } | null>(null);
  const [sbomLoading, setSbomLoading] = useState(false);
  const [sbomErr, setSbomErr] = useState<string | null>(null);

  const [evidenceUploads, setEvidenceUploads] = useState<EvidenceUploadItem[]>([]);
  const [supplierLinks, setSupplierLinks] = useState<SupplierUploadLinkItem[]>([]);
  const [activeActionMode, setActiveActionMode] = useState<'unlock' | 'pdf' | 'supplier_link' | null>(null);
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [supplierNameInput, setSupplierNameInput] = useState('');
  const [supplierEmailInput, setSupplierEmailInput] = useState('');
  const [generatedSupplierUrls, setGeneratedSupplierUrls] = useState<Record<string, { uploadUrl: string; hashUploadUrl: string }>>({});
  const [uploadSuccessMsg, setUploadSuccessMsg] = useState<string | null>(null);

  const locks = compiledDraft ? compiledDraft.dagResult.evidenceLocks : dag.evidenceLocks;
  const openLockCount = locks.filter((l) => l.status === 'locked').length;
  const unlockedCount = locks.length - openLockCount;
  const readinessPct =
    locks.length === 0 ? 100 : Math.round((unlockedCount / locks.length) * 100);

  useEffect(() => {
    setNameplateSvg(null);
    setNameplateErr(null);
    setSbomData(null);
    setSbomErr(null);
    setNameplateBlobUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
  }, [compiledDraft?.draftId]);

  useEffect(() => {
    if (!compiledDraft || tab !== 'nameplate') {
      return;
    }
    let cancelled = false;
    setNameplateLoading(true);
    setNameplateErr(null);
    apiClient
      .getNameplateSvg(compiledDraft.draftId)
      .then((svgText) => {
        if (cancelled) return;
        setNameplateSvg(svgText);
        const blob = new Blob([svgText], { type: 'image/svg+xml;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        setNameplateBlobUrl((prev) => {
          if (prev) URL.revokeObjectURL(prev);
          return url;
        });
      })
      .catch((e) => {
        if (!cancelled) {
          setNameplateErr(e instanceof Error ? e.message : String(e));
        }
      })
      .finally(() => {
        if (!cancelled) setNameplateLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [compiledDraft?.draftId, compiledDraft?.clickwrapSigned, openLockCount, tab]);

  useEffect(() => {
    return () => {
      if (nameplateBlobUrl) URL.revokeObjectURL(nameplateBlobUrl);
    };
  }, [nameplateBlobUrl]);

  useEffect(() => {
    if (!compiledDraft || tab !== 'sbom') {
      return;
    }
    let cancelled = false;
    setSbomLoading(true);
    setSbomErr(null);
    apiClient
      .getSbomJson(compiledDraft.draftId)
      .then((res) => {
        if (!cancelled) setSbomData(res);
      })
      .catch((e) => {
        if (!cancelled) setSbomErr(e instanceof Error ? e.message : String(e));
      })
      .finally(() => {
        if (!cancelled) setSbomLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [compiledDraft?.draftId, tab]);

  useEffect(() => {
    if (!compiledDraft || tab !== 'locks') return;
    let cancelled = false;
    apiClient
      .getEvidenceUploads(compiledDraft.draftId)
      .then((res) => {
        if (cancelled) return;
        setEvidenceUploads(res.evidenceUploads);
        setSupplierLinks(res.supplierLinks);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [compiledDraft?.draftId, openLockCount, tab]);

  async function submitEvidenceUnlock(lockId: string) {
    if (!compiledDraft) return;
    setBusy(true);
    setErr(null);
    try {
      const res = await apiClient.unlockEvidence(compiledDraft.draftId, {
        lockId,
        reportReference: reportRef,
        accreditedLab,
        issuedDate,
        verifiedByEngineer: engineerName
      });
      onDraftUpdated(res.draft);
      setUnlockingLockId(null);
      setActiveActionMode(null);
      setReportRef('');
      setAccreditedLab('');
      setIssuedDate('');
      setEngineerName('');
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  async function submitDirectPdfUpload(lockId: string) {
    if (!compiledDraft || !pdfFile) {
      setErr('Lütfen yüklemek için bir .pdf dosyası seçin.');
      return;
    }
    setBusy(true);
    setErr(null);
    setUploadSuccessMsg(null);
    try {
      const res = await apiClient.uploadEvidencePdf(compiledDraft.draftId, {
        lockCode: lockId,
        file: pdfFile,
        reportReference: reportRef.trim() || undefined,
        accreditedLab: accreditedLab.trim() || undefined,
        issuedDate: issuedDate.trim() || undefined,
        verifiedByEngineer: engineerName.trim() || undefined
      });
      onDraftUpdated(res.draft);
      setEvidenceUploads((prev) => [res.evidenceUpload, ...prev]);
      setUploadSuccessMsg(
        `${res.evidenceUpload.fileName} mühürlendi (SHA-256: ${res.evidenceUpload.fileSha256.slice(0, 14)}…). Hazırlık: %${res.marketReadinessPercent}`
      );
      setUnlockingLockId(null);
      setActiveActionMode(null);
      setPdfFile(null);
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  async function submitCreateSupplierLink(lockId: string) {
    if (!compiledDraft || supplierNameInput.trim().length < 2) {
      setErr('Tedarikçi / laboratuvar adı en az 2 karakter olmalıdır.');
      return;
    }
    setBusy(true);
    setErr(null);
    setUploadSuccessMsg(null);
    try {
      const res = await apiClient.createSupplierUploadLink(compiledDraft.draftId, {
        lockCode: lockId,
        supplierName: supplierNameInput.trim(),
        supplierEmail: supplierEmailInput.trim() || undefined,
        expiresInHours: 72
      });
      setSupplierLinks((prev) => [res.link, ...prev]);
      setGeneratedSupplierUrls((prev) => ({
        ...prev,
        [lockId]: { uploadUrl: res.uploadUrl, hashUploadUrl: res.hashUploadUrl }
      }));
      setUploadSuccessMsg(`${res.link.supplierName} için tek kullanımlık yükleme bağlantısı üretildi.`);
      setUnlockingLockId(null);
      setActiveActionMode(null);
      setSupplierNameInput('');
      setSupplierEmailInput('');
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  async function handleDownloadNameplateSvg() {
    if (!compiledDraft) return;
    if (!compiledDraft.clickwrapSigned) {
      onOpenClickwrap();
      return;
    }
    setNameplateErr(null);
    try {
      const { blob, fileName } = await apiClient.downloadDraftBinary(compiledDraft.draftId, 'svg');
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName || `${compiledDraft.modelCode}_CE_Nameplate_${compiledDraft.draftId.slice(0, 8)}.svg`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (e) {
      setNameplateErr(e instanceof Error ? e.message : String(e));
    }
  }

  async function handleDownloadSbomJson() {
    if (!compiledDraft) return;
    if (!compiledDraft.clickwrapSigned) {
      onOpenClickwrap();
      return;
    }
    setSbomErr(null);
    try {
      const { blob, fileName } = await apiClient.downloadDraftBinary(compiledDraft.draftId, 'sbom');
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName || `${compiledDraft.modelCode}_CRA_SBOM_${compiledDraft.draftId.slice(0, 8)}.cdx.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (e) {
      setSbomErr(e instanceof Error ? e.message : String(e));
    }
  }

  const sbomComponents: SbomComponentItem[] = Array.isArray(sbomData?.parsed?.components)
    ? (sbomData?.parsed.components as SbomComponentItem[])
    : [];

  return (
    <div className="panel">
      <div className="panel-title">
        <span className="panel-title-left">
          <FileText size={16} strokeWidth={2} style={{ color: 'var(--accent)' }} />
          <span>Deterministik Çıktı Denetçisi (IR &amp; Mühendislik Matrisleri)</span>
        </span>
        {compiledDraft ? (
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            {!compiledDraft.clickwrapSigned && compiledDraft.approvalStatus !== 'pending_signature' ? (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  setErr(null);
                  try {
                    await apiClient.requestDraftSignature(compiledDraft.draftId);
                    onDraftUpdated({ ...compiledDraft, approvalStatus: 'pending_signature' });
                    setUploadSuccessMsg('İmza onay talebi hukuki imza yetkilisine (legal_signer) iletildi.');
                  } catch (e) {
                    setErr(e instanceof Error ? e.message : String(e));
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                İmza Onayı İste
              </button>
            ) : null}
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                setErr(null);
                try {
                  const res = await apiClient.cloneDraftRevision(compiledDraft.draftId);
                  onDraftUpdated(res.draft);
                  setUploadSuccessMsg(`Yeni revizyon R${res.draft.revisionNumber ?? 2} oluşturuldu.`);
                } catch (e) {
                  setErr(e instanceof Error ? e.message : String(e));
                } finally {
                  setBusy(false);
                }
              }}
            >
              Yeni Revizyon (R+1)
            </button>
            <button type="button" className="btn btn-primary btn-sm" onClick={onOpenClickwrap}>
              {compiledDraft.clickwrapSigned ? <CheckCircle2 size={13} /> : <Lock size={13} />}
              <span>
                {compiledDraft.clickwrapSigned
                  ? 'İmzalandı · .DOCX / .PDF / .ZIP İndir'
                  : 'Clickwrap İmzala ve İndir'}
              </span>
            </button>
          </div>
        ) : null}
      </div>

      {compiledDraft ? (
        <div
          className="alert ok"
          style={{ display: 'flex', flexWrap: 'wrap', gap: 12, justifyContent: 'space-between', alignItems: 'center' }}
        >
          <div>
            <strong>Derlenen Taslak ID:</strong> <span className="mono">{compiledDraft.draftId.slice(0, 8)}</span> ·{' '}
            <strong>Revizyon:</strong> R{compiledDraft.revisionNumber ?? 1} ·{' '}
            <strong>Dil:</strong> {compiledDraft.outputLanguage.toUpperCase()}
          </div>
          <div className="mono" style={{ fontSize: 11 }}>
            DOCX: {compiledDraft.docxSha256.slice(0, 14)}… | PDF: {compiledDraft.pdfSha256.slice(0, 14)}…
          </div>
        </div>
      ) : null}

      <div className="subtabs" role="tablist" aria-label="Denetçi Sekmeleri">
        <button type="button" className={`subtab ${tab === 'doc' ? 'active' : ''}`} onClick={() => setTab('doc')}>
          <FileText size={12} />
          <span>AB DoC &amp; Dışlamalar ({dag.docDirectives.length})</span>
        </button>
        <button type="button" className={`subtab ${tab === 'risk' ? 'active' : ''}`} onClick={() => setTab('risk')}>
          <ShieldAlert size={12} />
          <span>ISO 12100 &amp; 13849 PLr ({dag.iso12100Matrix.length})</span>
        </button>
        <button type="button" className={`subtab ${tab === 'haccp' ? 'active' : ''}`} onClick={() => setTab('haccp')}>
          <Utensils size={12} />
          <span>HACCP CCP/OPRP ({dag.haccpPlan.evaluatedSteps.length})</span>
        </button>
        <button type="button" className={`subtab ${tab === 'iso9001' ? 'active' : ''}`} onClick={() => setTab('iso9001')}>
          <Sparkles size={12} />
          <span>ISO 9001:2026 (%{dag.iso9001Gaps.readinessPercent})</span>
        </button>
        <button
          type="button"
          className={`subtab ${tab === 'nameplate' ? 'active' : ''}`}
          onClick={() => setTab('nameplate')}
        >
          <QrCode size={12} />
          <span>CE Tip Etiketi &amp; QR</span>
        </button>
        <button type="button" className={`subtab ${tab === 'sbom' ? 'active' : ''}`} onClick={() => setTab('sbom')}>
          <FileCode2 size={12} />
          <span>CRA CycloneDX SBOM</span>
        </button>
        <button type="button" className={`subtab ${tab === 'locks' ? 'active' : ''}`} onClick={() => setTab('locks')}>
          <Lock size={12} />
          <span>Kanıt Kilitleri ({openLockCount} Açık Kilit)</span>
        </button>
      </div>

      {tab === 'doc' ? (
        <div>
          <h4 style={{ marginBottom: 8 }}>AB Uygunluk Beyanı (DoC) Aktif Direktifler</h4>
          <table className="data-table">
            <thead>
              <tr>
                <th>Mevzuat Kodu</th>
                <th>Başlık</th>
                <th>Hukuki Dayanak &amp; Gerekçe</th>
              </tr>
            </thead>
            <tbody>
              {dag.docDirectives.map((d) => (
                <tr key={d.code}>
                  <td className="mono">
                    <span className="pill ok">{d.code}</span>
                  </td>
                  <td>{d.nameTr}</td>
                  <td>
                    <div>{d.reasonTr}</div>
                    <div className="mono-label">{d.legalBasis}</div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {dag.excludedDirectives.length > 0 ? (
            <>
              <h4 style={{ marginTop: 18, marginBottom: 8 }}>
                Karşılıklı Dışlama (Mutual Exclusion) ile DoC Dışı Bırakılan Direktifler
              </h4>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Dışlanan Direktif</th>
                    <th>Durum</th>
                    <th>Yasal Dışlama Gerekçesi (Teknik Dosya Bağlantısı)</th>
                  </tr>
                </thead>
                <tbody>
                  {dag.excludedDirectives.map((d) => (
                    <tr key={d.code}>
                      <td className="mono">
                        <span className="pill danger">{d.code}</span>
                      </td>
                      <td>DoC&apos;da REFERANS GÖSTERİLMEZ</td>
                      <td>
                        <div>{d.reasonTr}</div>
                        <div className="mono-label">{d.legalBasis}</div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          ) : null}

          <h4 style={{ marginTop: 18, marginBottom: 8 }}>
            Teknik Dosyaya Enjekte Edilen Uyumlaştırılmış Standartlar ({dag.technicalFileStandards.length})
          </h4>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {dag.technicalFileStandards.map((std) => (
              <span key={std} className="pill">
                {std}
              </span>
            ))}
          </div>
        </div>
      ) : null}

      {tab === 'risk' ? (
        <div>
          <div className="alert accent">
            <strong>EN ISO 13849-1 Emniyet Devresi:</strong> {dag.iso13849.safetyFunctionName} →{' '}
            <strong>Gerekli PLr: {dag.iso13849.requiredPlr.toUpperCase()}</strong> · Önerilen Kategori:{' '}
            <strong>{dag.iso13849.recommendedCategory}</strong> · Min MTTFd: {dag.iso13849.minMttfdYears} yıl · DCavg:{' '}
            %{dag.iso13849.minDcAvgPercent}
          </div>
          <table className="data-table">
            <thead>
              <tr>
                <th>Tehlike ID &amp; Kaynak</th>
                <th>İlk Risk (S×P)</th>
                <th>3 Adımlı Risk Azaltma (EN ISO 12100)</th>
                <th>Artık Risk</th>
              </tr>
            </thead>
            <tbody>
              {dag.iso12100Matrix.map((row) => (
                <tr key={row.hazardId}>
                  <td>
                    <div className="mono">
                      <strong>{row.hazardId}</strong>
                    </div>
                    <div>{row.hazardGroupTr}</div>
                    <div className="mono-label">{row.normativeRef}</div>
                  </td>
                  <td>
                    <span className={`pill ${row.initialRiskLevel === 'CRITICAL' ? 'danger' : 'warn'}`}>
                      {row.initialRiskScore} ({row.initialRiskLevel})
                    </span>
                  </td>
                  <td style={{ fontSize: 12 }}>
                    <div>
                      <strong>1:</strong> {row.step1InherentlySafeTr}
                    </div>
                    <div>
                      <strong>2:</strong> {row.step2SafeguardingTr}
                    </div>
                    <div>
                      <strong>3:</strong> {row.step3InformationForUseTr}
                    </div>
                  </td>
                  <td>
                    <span className="pill ok">
                      {row.residualRiskScore} ({row.residualRiskLevel})
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      {tab === 'haccp' ? (
        <div>
          {!dag.haccpPlan.applicable ? (
            <div className="alert">Gıda teması / proses kapsamı seçilmediği için HACCP planı kapsam dışıdır.</div>
          ) : (
            <>
              <div className="alert ok">
                <strong>EN 1672-2 Hijyenik Tasarım:</strong> Bölge: {dag.haccpPlan.hygieneZoneClassification} · Max
                Pürüzlülük: <code>Ra &lt;= {dag.haccpPlan.surfaceRoughnessRequirementRaUm} μm</code> · Malzeme:{' '}
                {dag.haccpPlan.materialRequirement} · CCP: {dag.haccpPlan.ccpCount} / OPRP: {dag.haccpPlan.oprpCount}
              </div>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Adım &amp; Karar</th>
                    <th>Tehlike</th>
                    <th>Kritik Limit &amp; İzleme</th>
                    <th>Düzeltici Faaliyet &amp; Kilit</th>
                  </tr>
                </thead>
                <tbody>
                  {dag.haccpPlan.evaluatedSteps.map((s) => (
                    <tr key={s.stepId}>
                      <td>
                        <div className="mono">
                          <strong>{s.stepId}</strong>
                        </div>
                        <div>{s.processStep}</div>
                        <span className={`pill ${s.classification === 'CCP' ? 'danger' : 'accent'}`}>
                          {s.classification} ({s.decisionPath})
                        </span>
                      </td>
                      <td>
                        <div className="mono-label">
                          {s.hazardType} (Skor: {s.riskScore})
                        </div>
                        <div>{s.hazardDescription}</div>
                      </td>
                      <td style={{ fontSize: 12 }}>
                        <div>
                          <strong>Limit:</strong> {s.criticalLimitText}
                        </div>
                        <div>
                          <strong>İzleme:</strong> {s.monitoringMethod}
                        </div>
                      </td>
                      <td style={{ fontSize: 12 }}>
                        <div>{s.correctiveAction}</div>
                        <div className="mono-label" style={{ marginTop: 4 }}>
                          {s.verificationRecordLock}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}
        </div>
      ) : null}

      {tab === 'iso9001' ? (
        <div>
          <div className="alert accent">
            <strong>ISO 9001:2026 Geçiş Hazırlığı:</strong> %{dag.iso9001Gaps.readinessPercent} · Boşluk Sayısı:{' '}
            {dag.iso9001Gaps.gapCount} · Son Geçiş Tarihi: {dag.iso9001Gaps.transitionDeadline}
          </div>
          <table className="data-table">
            <thead>
              <tr>
                <th>Madde</th>
                <th>Başlık (2026 Revizyonu)</th>
                <th>Durum</th>
                <th>Gerekli Aksiyon &amp; Kanıt</th>
              </tr>
            </thead>
            <tbody>
              {dag.iso9001Gaps.clauses.map((c) => (
                <tr key={c.clause}>
                  <td className="mono">
                    <strong>{c.clause}</strong>
                  </td>
                  <td>
                    <div>{c.titleTr}</div>
                    {c.is2026NewOrRevised ? <span className="pill accent">2026 REVİZYON</span> : null}
                  </td>
                  <td>
                    <span className={`pill ${c.status === 'compliant' ? 'ok' : 'warn'}`}>
                      {c.status === 'compliant' ? 'UYUMLU' : 'BOŞLUK'}
                    </span>
                  </td>
                  <td style={{ fontSize: 12 }}>
                    <div>{c.actionTr}</div>
                    {c.requiredEvidenceLock ? <div className="mono">{c.requiredEvidenceLock}</div> : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      {tab === 'nameplate' ? (
        <div>
          {!compiledDraft ? (
            <div className="alert accent" style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <QrCode size={22} />
              <div>
                <strong>CE Tip Etiketi &amp; Dijital Ürün Pasaportu (DPP QR) Önizlemesi:</strong>{' '}
                <code>(EU) 2023/1230 Ek III §1.7.3</code> uyumlu fırçalanmış çelik vektörel tip etiketi ve gömülü SHA-256
                doğrulama QR kodu üretmek için önce sağ üstten <strong>&ldquo;Taslağı Derle ve Mühürle&rdquo;</strong>{' '}
                butonuna tıklayın.
              </div>
            </div>
          ) : (
            <div>
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 10,
                  marginBottom: 12
                }}
              >
                <div>
                  <div className="mono-label">REG. (EU) 2023/1230 ANNEX III §1.7.3 · VEKTÖREL DPP ETİKETİ</div>
                  <div style={{ fontSize: 13, color: 'var(--ink2)' }}>
                    {compiledDraft.clickwrapSigned && openLockCount === 0
                      ? 'Mühürlü doğrulanmış tip etiketi aktif.'
                      : 'Açık kanıt kilidi veya imzasız taslak nedeniyle SPECIMEN filigranı uygulanmıştır.'}
                  </div>
                </div>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  disabled={!nameplateSvg && compiledDraft.clickwrapSigned}
                  onClick={handleDownloadNameplateSvg}
                >
                  {compiledDraft.clickwrapSigned ? <Download size={13} /> : <Lock size={13} />}
                  <span>
                    {compiledDraft.clickwrapSigned ? 'CE Tip Etiketi (.SVG) İndir' : 'Clickwrap İmzala (.SVG İndir)'}
                  </span>
                </button>
              </div>

              {nameplateErr ? <div className="alert danger">{nameplateErr}</div> : null}

              <div className="nameplate-stage">
                {nameplateLoading ? (
                  <div className="mono-label">CE Tip Etiketi SVG üretiliyor...</div>
                ) : nameplateBlobUrl ? (
                  <img
                    src={nameplateBlobUrl}
                    alt={`${compiledDraft.modelCode} CE Endüstriyel Tip Etiketi`}
                  />
                ) : null}
              </div>
            </div>
          )}
        </div>
      ) : null}

      {tab === 'sbom' ? (
        <div>
          {!compiledDraft ? (
            <div className="alert accent" style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <Cpu size={22} />
              <div>
                <strong>CRA CycloneDX 1.5 SBOM Önizlemesi:</strong>{' '}
                <code>(EU) 2024/2847 Cyber Resilience Act</code> Ek I ve Ek VII uyumlu makine okunabilir{' '}
                <code>CycloneDX 1.5</code> yazılım/donanım malzeme listesi ve SHA-256 özetini üretmek için taslağı
                veritabanına derleyin.
              </div>
            </div>
          ) : (
            <div>
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 10,
                  marginBottom: 12
                }}
              >
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
                  <span className="pill cyan">
                    bomFormat: {String(sbomData?.parsed?.bomFormat ?? 'CycloneDX')}{' '}
                    {String(sbomData?.parsed?.specVersion ?? '1.5')}
                  </span>
                  {sbomData?.sha256 ? (
                    <span className="pill ok">SHA-256: {sbomData.sha256.slice(0, 18)}…</span>
                  ) : null}
                </div>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  disabled={!sbomData && compiledDraft.clickwrapSigned}
                  onClick={handleDownloadSbomJson}
                >
                  {compiledDraft.clickwrapSigned ? <Download size={13} /> : <Lock size={13} />}
                  <span>
                    {compiledDraft.clickwrapSigned
                      ? 'CycloneDX SBOM (.cdx.json) İndir'
                      : 'Clickwrap İmzala (.cdx.json İndir)'}
                  </span>
                </button>
              </div>

              {sbomErr ? <div className="alert danger">{sbomErr}</div> : null}

              {sbomLoading ? (
                <div className="alert">CycloneDX 1.5 SBOM yükleniyor...</div>
              ) : sbomData ? (
                <>
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Tip</th>
                        <th>BOM-Ref</th>
                        <th>Bileşen Adı</th>
                        <th>Sürüm / PURL</th>
                      </tr>
                    </thead>
                    <tbody>
                      {sbomComponents.length === 0 ? (
                        <tr>
                          <td colSpan={4} className="mono-label">
                            Bu ürün konfigürasyonunda CRA kapsamına giren bileşen tetiklenmedi.
                          </td>
                        </tr>
                      ) : (
                        sbomComponents.map((comp, idx) => (
                          <tr key={comp['bom-ref'] || idx}>
                            <td>
                              <span className="pill accent">{comp.type || 'device'}</span>
                            </td>
                            <td className="mono" style={{ fontSize: 11 }}>
                              {comp['bom-ref']}
                            </td>
                            <td>
                              <div style={{ fontWeight: 600 }}>{comp.name}</div>
                              {comp.description ? (
                                <div className="mono-label" style={{ textTransform: 'none', letterSpacing: 0 }}>
                                  {comp.description}
                                </div>
                              ) : null}
                            </td>
                            <td className="mono" style={{ fontSize: 11 }}>
                              <div>{comp.version}</div>
                              {comp.purl ? <div className="mono-label">{comp.purl}</div> : null}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>

                  <div className="mono-label" style={{ marginTop: 14, marginBottom: 6 }}>
                    HAM CYCLONEDX 1.5 JSON ÇIKTISI
                  </div>
                  <pre className="code-block">{sbomData.rawJson}</pre>
                </>
              ) : null}
            </div>
          )}
        </div>
      ) : null}

      {tab === 'locks' ? (
        <div>
          {/* V5.0 Module 3 Live Market Readiness Progress Bar */}
          <div className="panel-elevated" style={{ marginBottom: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, marginBottom: 8 }}>
              <div>
                <div className="mono-label" style={{ color: 'var(--cyan)' }}>
                  PİYASAYA ARZ HAZIRLIĞI (KANIT KİLİDİ KAPATMA ORANI)
                </div>
                <div style={{ fontSize: 13, fontWeight: 600, marginTop: 2 }}>
                  {unlockedCount} / {locks.length} Kanıt Kilidi Kapatıldı · {evidenceUploads.length} Gerçek PDF Mührü (.ZIP /05_Kanitlar hazır)
                </div>
              </div>
              <div className="val mono" style={{ fontSize: 22, fontWeight: 800, color: readinessPct === 100 ? 'var(--ok)' : 'var(--cyan)' }}>
                %{readinessPct}
              </div>
            </div>
            <div style={{ width: '100%', height: 8, borderRadius: 999, background: 'var(--hair)', overflow: 'hidden' }}>
              <div
                style={{
                  width: `${readinessPct}%`,
                  height: '100%',
                  background: readinessPct === 100 ? 'var(--ok)' : 'var(--cyan)',
                  transition: 'width 240ms ease'
                }}
              />
            </div>
          </div>

          {err ? <div className="alert danger">{err}</div> : null}
          {uploadSuccessMsg ? <div className="alert ok">{uploadSuccessMsg}</div> : null}
          {!compiledDraft ? (
            <div className="alert accent">
              Bu kilitler şu an önizleme modundadır. Kilitlere PDF rapor yüklemek veya tedarikçi linki üretmek için önce
              taslağı veritabanına derleyin.
            </div>
          ) : null}
          <div className="table-scroll-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Kilit Türü &amp; Madde</th>
                  <th>Gerekli Kanıt</th>
                  <th>Durum / PDF Yükle &amp; Tedarikçi Portalı</th>
                </tr>
              </thead>
              <tbody>
                {locks.map((lock) => {
                  const lockUploads = evidenceUploads.filter((u) => u.lockCode === lock.lockId);
                  const generatedUrl = generatedSupplierUrls[lock.lockId];
                  const lockLinks = supplierLinks.filter((s) => s.lockCode === lock.lockId);
                  return (
                  <tr key={lock.lockId}>
                    <td>
                      <span className={`pill ${lock.status === 'unlocked' ? 'ok' : 'danger'}`}>
                        [{lock.prefix}]
                      </span>
                      <div className="mono-label" style={{ marginTop: 4 }}>
                        {lock.normativeCode} · {lock.clauseCode}
                      </div>
                    </td>
                    <td style={{ fontSize: 12 }}>
                      <div>{lock.promptTr}</div>
                      {lockUploads.map((u) => (
                        <div
                          key={u.id}
                          className="mono"
                          style={{
                            fontSize: 10.5,
                            marginTop: 6,
                            color: u.reviewStatus === 'rejected' ? 'var(--danger)' : 'var(--cyan)',
                            display: 'flex',
                            flexWrap: 'wrap',
                            gap: 6,
                            alignItems: 'center'
                          }}
                        >
                          <span>
                            PDF: {u.fileName} ({u.uploaderType === 'supplier_token' ? 'Tedarikçi Linki' : 'Doğrudan'} ·{' '}
                            {u.reviewStatus ?? 'approved'}) · SHA256: {u.fileSha256.slice(0, 12)}…
                          </span>
                          {compiledDraft ? (
                            <a
                              href={apiClient.downloadEvidenceUploadUrl(compiledDraft.draftId, u.id)}
                              target="_blank"
                              rel="noreferrer"
                              className="pill cyan"
                              style={{ textDecoration: 'none' }}
                            >
                              PDF İndir
                            </a>
                          ) : null}
                          {compiledDraft && !compiledDraft.clickwrapSigned && u.reviewStatus !== 'rejected' ? (
                            <button
                              type="button"
                              className="btn btn-danger btn-sm"
                              disabled={busy}
                              onClick={async () => {
                                setBusy(true);
                                try {
                                  const res = await apiClient.reviewEvidenceUpload(compiledDraft.draftId, u.id, 'rejected', 'Mühendis incelemesiyle reddedildi');
                                  if (res.draft) onDraftUpdated(res.draft);
                                  const refreshed = await apiClient.getEvidenceUploads(compiledDraft.draftId);
                                  setEvidenceUploads(refreshed.evidenceUploads);
                                } catch (e) {
                                  setErr(e instanceof Error ? e.message : String(e));
                                } finally {
                                  setBusy(false);
                                }
                              }}
                            >
                              Reddet
                            </button>
                          ) : null}
                        </div>
                      ))}
                      {generatedUrl ? (
                        <div style={{ marginTop: 6, padding: 6, borderRadius: 6, background: 'var(--bg)', border: '1px solid var(--hair)', fontSize: 11 }}>
                          <div className="mono-label">TEK KULLANIMLIK TEDARİKÇİ LİNKİ HAZIR:</div>
                          <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap', marginTop: 4 }}>
                            <a href={generatedUrl.hashUploadUrl} target="_blank" rel="noreferrer" className="mono" style={{ color: 'var(--cyan)', wordBreak: 'break-all' }}>
                              {generatedUrl.uploadUrl}
                            </a>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() => void navigator.clipboard?.writeText(generatedUrl.uploadUrl)}
                            >
                              <Copy size={11} />
                              <span>Kopyala</span>
                            </button>
                          </div>
                        </div>
                      ) : lockLinks.length > 0 ? (
                        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', marginTop: 4 }}>
                          <span className="mono-label">
                            Tedarikçi Linki: {lockLinks[0].supplierName} (
                            {lockLinks[0].revokedAt
                              ? 'İptal Edildi'
                              : lockLinks[0].usedAt
                                ? 'Kullanıldı'
                                : 'Aktif'}
                            )
                          </span>
                          {compiledDraft && !lockLinks[0].usedAt && !lockLinks[0].revokedAt ? (
                            <button
                              type="button"
                              className="btn btn-danger btn-sm"
                              onClick={async () => {
                                try {
                                  await apiClient.revokeSupplierLink(compiledDraft.draftId, lockLinks[0].id);
                                  const refreshed = await apiClient.getEvidenceUploads(compiledDraft.draftId);
                                  setSupplierLinks(refreshed.supplierLinks);
                                } catch (e) {
                                  setErr(e instanceof Error ? e.message : String(e));
                                }
                              }}
                            >
                              Linki İptal Et
                            </button>
                          ) : null}
                        </div>
                      ) : null}
                    </td>
                    <td>
                      {lock.status === 'unlocked' ? (
                        <div className="mono" style={{ fontSize: 11, color: 'var(--ok)' }}>
                          ✓ AÇILDI: {lock.reportReference} ({lock.accreditedLab}) · {lock.verifiedByEngineer}
                        </div>
                      ) : compiledDraft && !compiledDraft.clickwrapSigned ? (
                        unlockingLockId === lock.lockId && activeActionMode === 'pdf' ? (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                            <input
                              type="file"
                              className="input-control"
                              accept="application/pdf,.pdf"
                              aria-label="Kanıt PDF Seçin"
                              onChange={(e) => setPdfFile(e.target.files?.[0] ?? null)}
                            />
                            <input
                              type="text"
                              className="input-control"
                              value={reportRef}
                              onChange={(e) => setReportRef(e.target.value)}
                              placeholder="Rapor No (Opsiyonel)"
                            />
                            <input
                              type="text"
                              className="input-control"
                              value={accreditedLab}
                              onChange={(e) => setAccreditedLab(e.target.value)}
                              placeholder="Laboratuvar / Kurum Adı"
                            />
                          <div style={{ display: 'flex', gap: 6 }}>
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              disabled={busy || !pdfFile}
                              onClick={() => void submitDirectPdfUpload(lock.lockId)}
                            >
                              <FileUp size={12} />
                              <span>{busy ? 'Yükleniyor...' : 'PDF Mühürle & Kapat'}</span>
                            </button>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() => {
                                setUnlockingLockId(null);
                                setActiveActionMode(null);
                              }}
                            >
                              İptal
                            </button>
                          </div>
                        </div>
                      ) : unlockingLockId === lock.lockId && activeActionMode === 'supplier_link' ? (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                          <input
                            type="text"
                            value={supplierNameInput}
                            onChange={(e) => setSupplierNameInput(e.target.value)}
                            placeholder="Tedarikçi / Akredite Laboratuvar Adı"
                          />
                          <input
                            type="email"
                            value={supplierEmailInput}
                            onChange={(e) => setSupplierEmailInput(e.target.value)}
                            placeholder="E-posta (Opsiyonel)"
                          />
                          <div style={{ display: 'flex', gap: 6 }}>
                            <button
                              type="button"
                              className="btn btn-cyan btn-sm"
                              disabled={busy}
                              onClick={() => void submitCreateSupplierLink(lock.lockId)}
                            >
                              <Link2 size={12} />
                              <span>{busy ? 'Üretiliyor...' : 'Tek Kullanımlık Link Üret'}</span>
                            </button>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() => {
                                setUnlockingLockId(null);
                                setActiveActionMode(null);
                              }}
                            >
                              İptal
                            </button>
                          </div>
                        </div>
                      ) : unlockingLockId === lock.lockId && activeActionMode === 'unlock' ? (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                          <input
                            type="text"
                            value={reportRef}
                            onChange={(e) => setReportRef(e.target.value)}
                            placeholder="Akredite Rapor No (Örn: TURKAK-2026-0842)"
                          />
                          <input
                            type="text"
                            value={accreditedLab}
                            onChange={(e) => setAccreditedLab(e.target.value)}
                            placeholder="Akredite Kuruluş / Laboratuvar Adı"
                          />
                          <input
                            type="date"
                            value={issuedDate}
                            onChange={(e) => setIssuedDate(e.target.value)}
                            aria-label="Rapor Düzenleme Tarihi"
                          />
                          <input
                            type="text"
                            value={engineerName}
                            onChange={(e) => setEngineerName(e.target.value)}
                            placeholder="Yetkili Mühendis Adı / Sicil"
                          />
                          <div style={{ display: 'flex', gap: 6 }}>
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              disabled={busy}
                              onClick={() => submitEvidenceUnlock(lock.lockId)}
                            >
                              <Unlock size={12} />
                              <span>{busy ? 'Kaydediliyor...' : 'Kilidi Aç ve Yeniden Derle'}</span>
                            </button>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() => {
                                setUnlockingLockId(null);
                                setActiveActionMode(null);
                              }}
                            >
                              İptal
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={() => {
                              setUnlockingLockId(lock.lockId);
                              setActiveActionMode('pdf');
                              setPdfFile(null);
                              setReportRef('');
                              setAccreditedLab('');
                            }}
                          >
                            <FileUp size={12} />
                            <span>Doğrudan PDF Yükle</span>
                          </button>
                          <button
                            type="button"
                            className="btn btn-cyan btn-sm"
                            onClick={() => {
                              setUnlockingLockId(lock.lockId);
                              setActiveActionMode('supplier_link');
                              setSupplierNameInput('');
                              setSupplierEmailInput('');
                            }}
                          >
                            <Link2 size={12} />
                            <span>Tedarikçi Linki Oluştur</span>
                          </button>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => {
                              setUnlockingLockId(lock.lockId);
                              setActiveActionMode('unlock');
                              setReportRef('');
                              setAccreditedLab('');
                              setIssuedDate('');
                              setEngineerName('');
                            }}
                          >
                            <Unlock size={12} />
                            <span>Rapor No ile Aç</span>
                          </button>
                        </div>
                      )
                    ) : (
                      <span className="mono-label">KİLİTLİ</span>
                    )}
                  </td>
                </tr>
                );
              })}
            </tbody>
          </table>
          </div>
        </div>
      ) : null}
    </div>
  );
}
