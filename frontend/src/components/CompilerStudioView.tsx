import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Box,
  Cpu,
  Columns2,
  FileSpreadsheet,
  Flame,
  GitBranch,
  Layers,
  Play,
  Sliders,
  Upload,
  Zap
} from 'lucide-react';
import {
  compileComplianceDag,
  mergeBomIntoProductVector,
  type DagCompilationResult,
  type NormalizedBomReport,
  type OutputLanguage,
  type ProductParameterVector
} from '@isohaccp/compiler-core';
import { RULE_PACK_V2026_11 } from '@isohaccp/rule-packs';
import { ApiError, apiClient, type CompiledDraftSummary, type ConsultantClient, type TenantProfile } from '../api/client';
import {
  compileAirGappedDraftOffline,
  isTauriRuntime,
  validateVknOffline,
  verifySignedRulepackOffline,
  type AirGappedCompileOfflineResult,
  type VerifiedRulePackOfflinePayload
} from '../api/tauriBridge';
import { DEFAULT_PRODUCT_PRESET, SAMPLE_BOM_CSV } from '../samples/industrialSamples';
import type { WorkerParseResponse } from '../workers/bomParser.worker';
import { DecisionDagSvg } from './DecisionDagSvg';
import { DraftInspectorTabs } from './DraftInspectorTabs';
import { MachineDigitalTwin3D } from './MachineDigitalTwin3D';

export type StudioViewportMode = '3d' | 'dag' | 'split';
type Phase2FamilyTab = 'iso_ims' | 'ce_extended' | 'gfsi_food' | 'sectoral_global';
const AUTOSAVE_STORAGE_KEY = 'isohaccp_studio_autosave_v1';

interface CompilerStudioViewProps {
  theme: 'dark' | 'light';
  tenant: TenantProfile | null;
  clients: ConsultantClient[];
  userPermissions?: string[];
  scannerSeedVector?: Partial<ProductParameterVector> | null;
  onRequireAuth: () => void;
  onGoToBilling?: () => void;
  onTenantCreditsUpdated: (credits: number, tier: TenantProfile['subscriptionTier']) => void;
  activeDraft: CompiledDraftSummary | null;
  onDraftCompiled: (draft: CompiledDraftSummary) => void;
  onOpenClickwrap: () => void;
}

interface TactileToggleProps {
  checked: boolean;
  onChange: (next: boolean) => void;
  title: string;
  subtitle: string;
}

function TactileToggle({ checked, onChange, title, subtitle }: TactileToggleProps) {
  return (
    <label className={`toggle-switch-row ${checked ? 'is-on' : ''}`}>
      <div className="toggle-switch-copy">
        <span style={{ fontWeight: 600 }}>{title}</span>
        <span className="toggle-switch-sub">{subtitle}</span>
      </div>
      <span className="tactile-switch">
        <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
        <span className="tactile-slider" />
      </span>
    </label>
  );
}

export function CompilerStudioView({
  theme,
  tenant,
  clients,
  userPermissions = [],
  scannerSeedVector,
  onRequireAuth,
  onGoToBilling,
  onTenantCreditsUpdated,
  activeDraft,
  onDraftCompiled,
  onOpenClickwrap
}: CompilerStudioViewProps) {
  const [vector, setVector] = useState<ProductParameterVector>(() => {
    try {
      const savedRaw = localStorage.getItem(AUTOSAVE_STORAGE_KEY);
      if (savedRaw) {
        const parsed = JSON.parse(savedRaw) as Partial<ProductParameterVector>;
        return {
          ...DEFAULT_PRODUCT_PRESET,
          ...parsed,
          manufacturerName: tenant?.companyName || parsed.manufacturerName || DEFAULT_PRODUCT_PRESET.manufacturerName,
          manufacturerVkn: tenant?.vkn || parsed.manufacturerVkn || DEFAULT_PRODUCT_PRESET.manufacturerVkn,
          manufacturerAddress: tenant?.address || parsed.manufacturerAddress || DEFAULT_PRODUCT_PRESET.manufacturerAddress
        };
      }
    } catch {
      // ignore
    }
    return {
      ...DEFAULT_PRODUCT_PRESET,
      manufacturerName: tenant?.companyName || DEFAULT_PRODUCT_PRESET.manufacturerName,
      manufacturerVkn: tenant?.vkn || DEFAULT_PRODUCT_PRESET.manufacturerVkn,
      manufacturerAddress: tenant?.address || DEFAULT_PRODUCT_PRESET.manufacturerAddress
    };
  });
  const [viewportMode, setViewportMode] = useState<StudioViewportMode>('split');
  const [phase2Tab, setPhase2Tab] = useState<Phase2FamilyTab>('iso_ims');
  const [selectedClientId, setSelectedClientId] = useState<string>('');
  const [bomReport, setBomReport] = useState<NormalizedBomReport | null>(null);
  const [bomDragging, setBomDragging] = useState(false);
  const [workerBusy, setWorkerBusy] = useState(false);
  const [compiling, setCompiling] = useState(false);
  const [showPaywallModal, setShowPaywallModal] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedSubsystem, setSelectedSubsystem] = useState<string | null>(null);
  const [tauriPack, setTauriPack] = useState<VerifiedRulePackOfflinePayload | null>(null);
  const [tauriCompileResult, setTauriCompileResult] = useState<AirGappedCompileOfflineResult | null>(null);
  const workerRef = useRef<Worker | null>(null);

  useEffect(() => {
    if (!isTauriRuntime()) return;
    void verifySignedRulepackOffline().then((info) => {
      if (info) setTauriPack(info);
    });
  }, []);

  const canCompile = userPermissions.length === 0 || userPermissions.includes('draft.compile');

  useEffect(() => {
    try {
      localStorage.setItem(AUTOSAVE_STORAGE_KEY, JSON.stringify(vector));
    } catch {
      // ignore quota errors
    }
  }, [vector]);

  useEffect(() => {
    if (tenant) {
      setVector((prev) => ({
        ...prev,
        manufacturerName: tenant.companyName,
        manufacturerVkn: tenant.vkn,
        manufacturerAddress: tenant.address
      }));
    }
  }, [tenant]);

  useEffect(() => {
    if (activeDraft) {
      if (activeDraft.inputVector) {
        setVector(activeDraft.inputVector);
      } else {
        setVector((prev) => ({
          ...prev,
          productName: activeDraft.productName,
          modelCode: activeDraft.modelCode,
          outputLanguage: activeDraft.outputLanguage,
          manufacturerName: activeDraft.documentIr?.manufacturerName || prev.manufacturerName,
          manufacturerVkn: activeDraft.documentIr?.manufacturerVkn || prev.manufacturerVkn
        }));
      }
      if (activeDraft.clientId) {
        setSelectedClientId(activeDraft.clientId);
      }
    }
  }, [activeDraft?.draftId]);

  useEffect(() => {
    if (!activeDraft && scannerSeedVector) {
      setVector((prev) => ({
        ...prev,
        ...scannerSeedVector
      }));
    }
  }, [scannerSeedVector, activeDraft]);

  useEffect(() => {
    const w = new Worker(new URL('../workers/bomParser.worker.ts', import.meta.url), { type: 'module' });
    workerRef.current = w;
    return () => {
      w.terminate();
      workerRef.current = null;
    };
  }, []);

  // Deterministic live AST + DAG evaluation (zero server roundtrip needed for preview)
  const liveDag: DagCompilationResult = useMemo(() => {
    return compileComplianceDag(
      vector,
      RULE_PACK_V2026_11.rules,
      RULE_PACK_V2026_11.version,
      RULE_PACK_V2026_11.sha256,
      activeDraft?.dagResult.evidenceLocks
    );
  }, [vector, activeDraft?.dagResult.evidenceLocks]);

  function runWorkerParse(fileName: string, arrayBuffer: ArrayBuffer) {
    const w = workerRef.current;
    if (!w) return;
    setWorkerBusy(true);
    setError(null);
    const id = `${Date.now()}-${Math.random().toString(16).slice(2)}`;
    const cleanup = () => {
      w.removeEventListener('message', onMessage);
      w.removeEventListener('error', onError);
      w.removeEventListener('messageerror', onMessageError);
    };
    const onMessage = (ev: MessageEvent<WorkerParseResponse>) => {
      if (ev.data.id !== id) return;
      cleanup();
      setWorkerBusy(false);
      if (!ev.data.ok || !ev.data.report) {
        setError(ev.data.error || 'BOM ayrıştırma hatası');
        return;
      }
      setBomReport(ev.data.report);
      setVector((prev) => mergeBomIntoProductVector(prev, ev.data.report!));
    };
    const onError = (ev: ErrorEvent) => {
      cleanup();
      setWorkerBusy(false);
      setError(ev.message || 'Web Worker beklenmeyen ayrıştırma hatası.');
    };
    const onMessageError = () => {
      cleanup();
      setWorkerBusy(false);
      setError('Web Worker veri aktarım hatası.');
    };
    w.addEventListener('message', onMessage);
    w.addEventListener('error', onError);
    w.addEventListener('messageerror', onMessageError);
    w.postMessage({ id, fileName, arrayBuffer }, [arrayBuffer]);
  }

  function handleBomFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    file.arrayBuffer().then((buf) => runWorkerParse(file.name, buf));
  }

  function handleBomDrop(e: React.DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setBomDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    file.arrayBuffer().then((buf) => runWorkerParse(file.name, buf));
  }

  function handleLoadSampleCsvBom() {
    const bytes = new TextEncoder().encode(SAMPLE_BOM_CSV);
    runWorkerParse('endustriyel_pastorizator_bom.csv', bytes.buffer);
  }

  async function handleCompileDraft() {
    if (!tenant) {
      onRequireAuth();
      return;
    }
    setCompiling(true);
    setError(null);
    try {
      const res = await apiClient.compileDraft(vector, selectedClientId || null);
      onDraftCompiled(res.draft);
      onTenantCreditsUpdated(res.remainingCredits, res.subscriptionTier as TenantProfile['subscriptionTier']);
    } catch (err) {
      if (err instanceof ApiError && err.status === 402) {
        setShowPaywallModal(true);
      } else {
        setError(err instanceof Error ? err.message : String(err));
      }
    } finally {
      setCompiling(false);
    }
  }

  function handleBrandLogoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 512 * 1024) {
      setError('Firma logosu en fazla 512 KB (PNG veya JPG) olabilir.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setError(null);
        setVector((p) => ({ ...p, brandLogoBase64: reader.result as string }));
      }
    };
    reader.readAsDataURL(file);
  }

  async function handleAirGappedOfflineCompile() {
    setError(null);
    const vknCheck = await validateVknOffline(vector.manufacturerVkn);
    if (vknCheck && !vknCheck.valid) {
      setError(`Air-Gapped VKN Hatası: ${vknCheck.reasonTr}`);
      return;
    }
    const res = await compileAirGappedDraftOffline(vector as unknown as Record<string, unknown>);
    if (res) setTauriCompileResult(res);
  }

  function applyIndustryPreset(presetId: 'cnc' | 'food' | 'packaging' | 'plastic' | 'robot' | 'press') {
    if (presetId === 'cnc') {
      setVector((p) => ({
        ...p,
        productName: '5 Eksen CNC İşleme Merkezi X500',
        modelCode: 'CNC-X500-2027',
        machineSubCategory: 'cnc_machine_tool',
        machineSubType: 'cnc_machine_tool',
        voltageAc: 380,
        hasMovingParts: true,
        foodContact: false,
        hasRadioModule: true,
        radioProtocols: ['Wi-Fi 6 (EN 300 328)', 'BLE 5.2']
      }));
    } else if (presetId === 'food') {
      setVector((p) => ({
        ...p,
        productName: 'Tam Otomatik Süt Pastörizatörü 3000L',
        modelCode: 'PAS-3000-FOOD',
        machineSubCategory: 'food_line',
        machineSubType: 'food_line',
        voltageAc: 380,
        hasMovingParts: true,
        foodContact: true,
        hygieneZone: 'food_zone',
        processTempC: 76,
        maxPressureBar: 3.5
      }));
    } else if (presetId === 'packaging') {
      setVector((p) => ({
        ...p,
        productName: 'Yüksek Hızlı Kartonlama & Paketleme Hattı',
        modelCode: 'PKG-415-PRO',
        machineSubCategory: 'packaging',
        machineSubType: 'packaging',
        voltageAc: 400,
        hasMovingParts: true,
        foodContact: false
      }));
    } else if (presetId === 'robot') {
      setVector((p) => ({
        ...p,
        productName: '6-Eksen İşbirlikçi Cobot Paletleme Hücresi',
        modelCode: 'COB-10218-16',
        machineSubCategory: 'robot_cobot',
        machineSubType: 'robot_cobot',
        voltageAc: 230,
        hasMovingParts: true,
        hasSoftwareOrFirmware: true,
        foodContact: false
      }));
    } else if (presetId === 'press') {
      setVector((p) => ({
        ...p,
        productName: '250T Servo Hidrolik Şekillendirme Presi',
        modelCode: 'PRS-16092-250',
        machineSubCategory: 'press',
        machineSubType: 'press',
        voltageAc: 400,
        maxPressureBar: 220,
        hasMovingParts: true,
        isHighRiskAnnexI: true,
        foodContact: false
      }));
    } else {
      setVector((p) => ({
        ...p,
        productName: 'Servo Hidrolik Plastik Enjeksiyon Presi 250T',
        modelCode: 'INJ-20430-250',
        machineSubCategory: 'plastic_injection',
        machineSubType: 'plastic_injection',
        voltageAc: 400,
        maxPressureBar: 160,
        processTempC: 240,
        hasMovingParts: true
      }));
    }
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="mono-label">
            BÖLÜM 02 · DETERMİNİSTİK KURAL MOTORU ({RULE_PACK_V2026_11.ruleCount} KURAL) &amp; 3D DİJİTAL İKİZ
          </div>
          <h1>Parametrik 3D CAD &amp; Teknik Dosya Derleyici IDE</h1>
        </div>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-secondary" onClick={handleLoadSampleCsvBom} disabled={workerBusy}>
            <FileSpreadsheet size={14} />
            <span>{workerBusy ? 'BOM Ayrıştırılıyor...' : 'Örnek Endüstriyel BOM Yükle'}</span>
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={handleCompileDraft}
            disabled={compiling || !canCompile}
          >
            <Play size={14} />
            <span>{compiling ? 'DOCX + PDF + SHA-256 Derleniyor...' : 'Taslağı Derle ve Mühürle →'}</span>
          </button>
        </div>
      </div>

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginBottom: 12 }}>
        <span className="mono-label">HAZIR SEKTÖR ŞABLONLARI:</span>
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => applyIndustryPreset('cnc')}>
          CNC / Takım Tezgahı
        </button>
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => applyIndustryPreset('food')}>
          Gıda Pastörizatörü (EN 1672-2)
        </button>
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => applyIndustryPreset('packaging')}>
          Paketleme Hattı (EN 415)
        </button>
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => applyIndustryPreset('plastic')}>
          Plastik Enjeksiyon (EN ISO 20430)
        </button>
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => applyIndustryPreset('robot')}>
          Robot / Cobot (EN ISO 10218)
        </button>
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => applyIndustryPreset('press')}>
          Hidrolik Pres (EN ISO 16092)
        </button>
        {tauriPack ? (
          <button type="button" className="btn btn-cyan btn-sm" onClick={handleAirGappedOfflineCompile}>
            Air-Gapped Çevrimdışı Derle ({tauriPack.ruleCount} Kural)
          </button>
        ) : null}
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={() => {
            localStorage.removeItem(AUTOSAVE_STORAGE_KEY);
            setVector(DEFAULT_PRODUCT_PRESET);
          }}
        >
          Taslağı Sıfırla
        </button>
      </div>

      {error ? <div className="alert danger">{error}</div> : null}

      <div className="grid-studio">
        {/* SOL PANEL: KATEGORİZE PARAMETRE DENETÇİSİ + MODÜLER BOM */}
        <aside className="panel" aria-label="Parametre Vektörü Denetçisi">
          <div className="panel-title">
            <span className="panel-title-left">
              <Sliders size={15} strokeWidth={2} style={{ color: 'var(--cyan)' }} />
              <span>Parametrik Ürün Kimliği</span>
            </span>
            <span className="pill accent">{vector.outputLanguage.toUpperCase()}</span>
          </div>

          {clients.length > 0 ? (
            <div className="field">
              <label htmlFor="studio-client">Danışmanlık Müşteri Çalışma Alanı (Opsiyonel)</label>
              <select
                id="studio-client"
                value={selectedClientId}
                onChange={(e) => {
                  const cid = e.target.value;
                  setSelectedClientId(cid);
                  const found = clients.find((c) => c.id === cid);
                  if (found) {
                    setVector((p) => ({
                      ...p,
                      manufacturerName: found.clientName,
                      manufacturerVkn: found.clientVkn,
                      manufacturerAddress: found.clientAddress
                    }));
                  } else if (tenant) {
                    setVector((p) => ({
                      ...p,
                      manufacturerName: tenant.companyName,
                      manufacturerVkn: tenant.vkn,
                      manufacturerAddress: tenant.address
                    }));
                  }
                }}
              >
                <option value="">Kendi Kurumsal Hesabım ({tenant?.companyName})</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.clientName} (VKN: {c.clientVkn})
                  </option>
                ))}
              </select>
            </div>
          ) : null}

          {/* WEB WORKER BOM DROPZONE */}
          <div className="inspector-group">
            <div className="inspector-group-title">
              <span>WEB WORKER BOM AYRIŞTIRICI</span>
              <span className="pill cyan">OFF-THREAD</span>
            </div>
            <div
              className={`dropzone ${bomDragging ? 'dragging' : ''}`}
              onDragOver={(e) => {
                e.preventDefault();
                setBomDragging(true);
              }}
              onDragLeave={() => setBomDragging(false)}
              onDrop={handleBomDrop}
            >
              <Upload size={18} style={{ color: 'var(--cyan)' }} />
              <label htmlFor="bom-upload" style={{ fontSize: 12, fontWeight: 600, cursor: 'pointer' }}>
                BOM / Ürün Ağacı Sürükle veya Seç (.xlsx, .csv, .pdf)
              </label>
              <input id="bom-upload" type="file" accept=".xlsx,.csv,.pdf,.txt" onChange={handleBomFileChange} />
            </div>
            {bomReport ? (
              <div className="alert ok" style={{ marginTop: 8, marginBottom: 0, fontSize: 12 }}>
                Web Worker: <strong>{bomReport.totalItems} parça</strong> SI birimlerine dönüştürüldü (Max{' '}
                {bomReport.detectedMaxVoltageAcV}V AC / {bomReport.detectedMaxPressureBar} bar /{' '}
                {bomReport.detectedMaxTemperatureC}°C).
                {bomReport.warnings.length > 0 ? (
                  <ul style={{ margin: '6px 0 0 16px', padding: 0, color: 'var(--warn)' }}>
                    {bomReport.warnings.slice(0, 4).map((w, idx) => (
                      <li key={idx}>{w}</li>
                    ))}
                  </ul>
                ) : null}
              </div>
            ) : null}
          </div>

          {/* GRUP 1: KİMLİK VE TARİH */}
          <div className="inspector-group">
            <div className="inspector-group-title">
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <Layers size={12} /> 01 · KİMLİK &amp; MEVZUAT TARİHİ
              </span>
            </div>
            <div className="field">
              <label htmlFor="prod-name">Ürün / Makine Adı</label>
              <input
                id="prod-name"
                type="text"
                value={vector.productName}
                onChange={(e) => setVector({ ...vector, productName: e.target.value })}
              />
            </div>

            <div className="grid-2" style={{ gap: 10 }}>
              <div className="field">
                <label htmlFor="prod-model">Model Kodu</label>
                <input
                  id="prod-model"
                  type="text"
                  value={vector.modelCode}
                  onChange={(e) => setVector({ ...vector, modelCode: e.target.value })}
                />
              </div>
              <div className="field">
                <label htmlFor="prod-date">Piyasaya Arz Tarihi</label>
                <input
                  id="prod-date"
                  type="date"
                  value={vector.marketDate}
                  onChange={(e) => setVector({ ...vector, marketDate: e.target.value })}
                />
              </div>
            </div>

            <div className="field" style={{ marginBottom: 10 }}>
              <label htmlFor="prod-lang">Çıktı Dili</label>
              <select
                id="prod-lang"
                value={vector.outputLanguage}
                onChange={(e) => setVector({ ...vector, outputLanguage: e.target.value as OutputLanguage })}
              >
                <option value="bilingual">Çift Dilli (TR / EN)</option>
                <option value="tr">Yalnızca Türkçe (TR)</option>
                <option value="en">Only English (EN)</option>
              </select>
            </div>

            <details style={{ fontSize: 12, padding: '8px 10px', borderRadius: 6, border: '1px solid var(--hair)', background: 'var(--bg)' }}>
              <summary className="mono-label" style={{ cursor: 'pointer', color: 'var(--cyan)' }}>
                White-Label Logo &amp; Gelişmiş Parametreler
              </summary>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 8 }}>
                <div className="grid-2" style={{ gap: 8 }}>
                  <div className="field" style={{ marginBottom: 0 }}>
                    <label htmlFor="prod-serial">Seri Ön Eki (`serialPrefix`)</label>
                    <input
                      id="prod-serial"
                      type="text"
                      value={vector.serialPrefix}
                      onChange={(e) => setVector({ ...vector, serialPrefix: e.target.value })}
                    />
                  </div>
                  <div className="field" style={{ marginBottom: 0 }}>
                    <label htmlFor="prod-hz">Frekans (Hz)</label>
                    <input
                      id="prod-hz"
                      type="number"
                      min={0}
                      max={1000}
                      value={vector.frequencyHz}
                      onChange={(e) => setVector({ ...vector, frequencyHz: Number(e.target.value) || 50 })}
                    />
                  </div>
                </div>
                <div className="field" style={{ marginBottom: 0 }}>
                  <label htmlFor="prod-hygiene">Hijyenik Bölge (EN 1672-2)</label>
                  <select
                    id="prod-hygiene"
                    value={vector.hygieneZone}
                    onChange={(e) =>
                      setVector({ ...vector, hygieneZone: e.target.value as ProductParameterVector['hygieneZone'] })
                    }
                  >
                    <option value="non_food_zone">Gıda Dışı Bölge</option>
                    <option value="splash_zone">Sıçrama Bölgesi (Splash Zone)</option>
                    <option value="food_zone">Doğrudan Gıda Temas Bölgesi (Ra ≤ 0.8 µm)</option>
                  </select>
                </div>
                <div className="field" style={{ marginBottom: 0 }}>
                  <label htmlFor="prod-food-mats">Gıda Temas Malzemeleri (virgülle ayırın)</label>
                  <input
                    id="prod-food-mats"
                    type="text"
                    value={vector.foodContactMaterials.join(', ')}
                    onChange={(e) =>
                      setVector({
                        ...vector,
                        foodContactMaterials: e.target.value.split(',').map((s) => s.trim()).filter(Boolean)
                      })
                    }
                    placeholder="AISI 316L, EPDM, PTFE"
                  />
                </div>
                <div className="field" style={{ marginBottom: 0 }}>
                  <label htmlFor="prod-radio-proto">RF Protokolleri (virgülle ayırın)</label>
                  <input
                    id="prod-radio-proto"
                    type="text"
                    value={vector.radioProtocols.join(', ')}
                    onChange={(e) =>
                      setVector({
                        ...vector,
                        radioProtocols: e.target.value.split(',').map((s) => s.trim()).filter(Boolean)
                      })
                    }
                    placeholder="Wi-Fi 6, BLE 5.2"
                  />
                </div>
                <div className="field" style={{ marginBottom: 0 }}>
                  <label htmlFor="prod-sf-name">EN ISO 13849 Emniyet Fonksiyonu</label>
                  <input
                    id="prod-sf-name"
                    type="text"
                    value={vector.iso13849Input.safetyFunctionName}
                    onChange={(e) =>
                      setVector({
                        ...vector,
                        iso13849Input: { ...vector.iso13849Input, safetyFunctionName: e.target.value }
                      })
                    }
                  />
                </div>
                <TactileToggle
                  checked={vector.isFoodProcessFacility}
                  onChange={(v) => setVector({ ...vector, isFoodProcessFacility: v })}
                  title="Gıda İşleme Tesisi (ISO 22000)"
                  subtitle="Tesis geneli PRP / HACCP akışı"
                />
                <div className="field" style={{ marginBottom: 0 }}>
                  <label htmlFor="prod-logo">White-Label Firma Logosu (DOCX &amp; PDF Kapağı, PNG/JPG ≤ 512 KB)</label>
                  <input id="prod-logo" type="file" accept="image/png,image/jpeg" onChange={handleBrandLogoUpload} />
                  {vector.brandLogoBase64 ? (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 6 }}>
                      <img src={vector.brandLogoBase64} alt="Firma Logosu Önizleme" style={{ maxHeight: 32, borderRadius: 4, border: '1px solid var(--hair)' }} />
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => setVector({ ...vector, brandLogoBase64: undefined })}
                      >
                        Logoyu Kaldır
                      </button>
                    </div>
                  ) : null}
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span className="mono-label">HACCP Adımları: {vector.haccpSteps.length}</span>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() =>
                      setVector((p) => ({
                        ...p,
                        haccpSteps: [
                          ...p.haccpSteps,
                          {
                            stepId: `CCP-${p.haccpSteps.length + 1}`,
                            processStep: 'Isıl Pastörizasyon / Metal Dedektör Kontrolü',
                            hazardType: 'biological',
                            hazardDescription: 'Patojen mikroorganizma canlı kalma / fiziksel metal riski',
                            severity1to5: 5,
                            likelihood1to5: 2,
                            q1ControlMeasureExists: true,
                            q2EliminatesOrReducesToAcceptable: true,
                            q3CouldExceedAcceptableLevel: true,
                            q4SubsequentStepEliminates: false,
                            criticalLimitText: '>= 72 °C / 15 sn',
                            monitoringMethod: 'Otomatik PLC PT100 kayıt',
                            correctiveAction: 'Ürünü otomatik bypass/karantina hattına al'
                          }
                        ]
                      }))
                    }
                  >
                    + Örnek HACCP Adımı Ekle
                  </button>
                </div>
              </div>
            </details>
          </div>

          {/* GRUP 2: ELEKTRİK & TAHRİK */}
          <div className="inspector-group">
            <div className="inspector-group-title">
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <Zap size={12} /> 02 · ELEKTRİKSEL &amp; TAHRİK (SI)
              </span>
            </div>
            <div className="grid-2" style={{ gap: 10 }}>
              <div className="field">
                <label htmlFor="prod-vac">AC Gerilim (V)</label>
                <input
                  id="prod-vac"
                  type="number"
                  min={0}
                  value={vector.voltageAc}
                  onChange={(e) => setVector({ ...vector, voltageAc: Number(e.target.value) || 0 })}
                />
              </div>
              <div className="field">
                <label htmlFor="prod-vdc">DC Gerilim (V)</label>
                <input
                  id="prod-vdc"
                  type="number"
                  min={0}
                  value={vector.voltageDc}
                  onChange={(e) => setVector({ ...vector, voltageDc: Number(e.target.value) || 0 })}
                />
              </div>
            </div>
            <div className="grid-2" style={{ gap: 10 }}>
              <div className="field" style={{ marginBottom: 0 }}>
                <label htmlFor="prod-kw">Motor Gücü (kW)</label>
                <input
                  id="prod-kw"
                  type="number"
                  step="0.1"
                  min={0}
                  value={vector.powerKw}
                  onChange={(e) => setVector({ ...vector, powerKw: Number(e.target.value) || 0 })}
                />
              </div>
              <div className="field" style={{ marginBottom: 0 }}>
                <label htmlFor="prod-ip">IP Koruma Sınıfı</label>
                <input
                  id="prod-ip"
                  type="text"
                  value={vector.ipRating}
                  onChange={(e) => setVector({ ...vector, ipRating: e.target.value })}
                />
              </div>
            </div>
          </div>

          {/* GRUP 3: BASINÇ, TERMAL & ATEX */}
          <div className="inspector-group">
            <div className="inspector-group-title">
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <Flame size={12} /> 03 · BASINÇ, TERMAL &amp; ATEX
              </span>
            </div>
            <div className="grid-2" style={{ gap: 10 }}>
              <div className="field">
                <label htmlFor="prod-bar">Maks. Basınç (bar)</label>
                <input
                  id="prod-bar"
                  type="number"
                  step="0.1"
                  min={0}
                  value={vector.maxPressureBar}
                  onChange={(e) => setVector({ ...vector, maxPressureBar: Number(e.target.value) || 0 })}
                />
              </div>
              <div className="field">
                <label htmlFor="prod-vol">Hacim (Litre)</label>
                <input
                  id="prod-vol"
                  type="number"
                  min={0}
                  value={vector.vesselVolumeL}
                  onChange={(e) => setVector({ ...vector, vesselVolumeL: Number(e.target.value) || 0 })}
                />
              </div>
              <div className="field">
                <label htmlFor="prod-fluid">PED Akışkan Grubu (2014/68/EU)</label>
                <select
                  id="prod-fluid"
                  value={vector.fluidGroup}
                  onChange={(e) =>
                    setVector({ ...vector, fluidGroup: e.target.value as ProductParameterVector['fluidGroup'] })
                  }
                >
                  <option value="group2_liquid">Grup 2 Sıvı (Su/Süt/Yağ)</option>
                  <option value="group1_liquid">Grup 1 Sıvı (Tehlikeli)</option>
                  <option value="group2_gas">Grup 2 Gaz (Hava/Azot/Buhar)</option>
                  <option value="group1_gas">Grup 1 Gaz (Yanıcı/Toksik)</option>
                </select>
              </div>
            </div>

            <div className="grid-2" style={{ gap: 10 }}>
              <div className="field" style={{ marginBottom: 0 }}>
                <label htmlFor="prod-temp">Proses Sıcaklığı (°C)</label>
                <input
                  id="prod-temp"
                  type="number"
                  value={vector.processTempC}
                  onChange={(e) => setVector({ ...vector, processTempC: Number(e.target.value) || 0 })}
                />
              </div>
              <div className="field" style={{ marginBottom: 0 }}>
                <label htmlFor="prod-atex">ATEX Patlayıcı Ortam</label>
                <select
                  id="prod-atex"
                  value={vector.atexZone}
                  onChange={(e) =>
                    setVector({ ...vector, atexZone: e.target.value as ProductParameterVector['atexZone'] })
                  }
                >
                  <option value="none">Yok (Standart)</option>
                  <option value="zone_2_22">Zone 2 / 22 (Cat 3)</option>
                  <option value="zone_1_21">Zone 1 / 21 (Cat 2)</option>
                  <option value="zone_0_20">Zone 0 / 20 (Cat 1 · NB)</option>
                </select>
              </div>
            </div>
          </div>

          {/* GRUP 4: DİREKTİF TETİKLEYİCİ ANAHTARLAR */}
          <div className="inspector-group" style={{ marginBottom: 0 }}>
            <div className="inspector-group-title">
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <Cpu size={12} /> 04 · AST DİREKTİF ANAHTARLARI
              </span>
            </div>

            <div className="field" style={{ marginBottom: 10 }}>
              <label htmlFor="prod-subtype">C-Tipi Makine Alt Kategorisi (`machineSubCategory` · Harmonize Standart Seçimi)</label>
              <select
                id="prod-subtype"
                value={vector.machineSubCategory ?? vector.machineSubType ?? 'general'}
                onChange={(e) => {
                  const chosen = e.target.value as ProductParameterVector['machineSubCategory'];
                  setVector({
                    ...vector,
                    machineSubCategory: chosen,
                    machineSubType: chosen
                  });
                }}
              >
                <option value="general">Genel Endüstriyel Makine (Tip A/B)</option>
                <option value="cnc_machine_tool">CNC / Takım Tezgahları (EN ISO 16090-1)</option>
                <option value="packaging">Paketleme Makineleri (EN 415-1 / EN 415-10)</option>
                <option value="plastic_injection">Plastik Enjeksiyon Makinesi (EN ISO 20430)</option>
                <option value="conveyor">Konveyör / Sürekli Taşıma Hattı (EN 619)</option>
                <option value="food_line">Gıda İşleme Hattı (EN 453 / EN 454 / EN 1672-2)</option>
                <option value="food_mixer">Gıda / Hamur Mikseri (EN 453 / EN 454)</option>
                <option value="robot_cobot">Endüstriyel Robot / Cobot (EN ISO 10218)</option>
                <option value="press">Hidrolik / Mekanik Pres (EN ISO 16092)</option>
                <option value="shredder">Parçalama / Kırma Makinesi (EN 12012)</option>
                <option value="liquid_pump">Sıvı Pompa Ünitesi (EN 13951)</option>
                <option value="centrifuge">Gıda Santrifüjü (EN 12505)</option>
                <option value="commercial_appliance">Ticari Elektrikli Cihaz (EN 60335-1 / 2-64)</option>
              </select>
            </div>

            <TactileToggle
              checked={vector.hasMovingParts}
              onChange={(v) => setVector({ ...vector, hasMovingParts: v })}
              title="Hareketli Aksam / Makine Tahriki"
              subtitle="(EU) 2023/1230 & LVD Dışlaması"
            />
            <TactileToggle
              checked={vector.isHighRiskAnnexI}
              onChange={(v) => setVector({ ...vector, isHighRiskAnnexI: v })}
              title="Ek I Yüksek Riskli Makine"
              subtitle="(EU) 2023/1230 Onaylanmış Kuruluş Kilidi"
            />
            <TactileToggle
              checked={vector.isPartlyCompletedMachinery}
              onChange={(v) => setVector({ ...vector, isPartlyCompletedMachinery: v })}
              title="Kısmen Tamamlanmış Makine (PCM)"
              subtitle="Montaj Beyanı (Annex V/II-1B · CE Basılmaz)"
            />
            <div className="grid-3" style={{ gap: 6, margin: '8px 0 10px' }}>
              <div className="field" style={{ marginBottom: 0 }}>
                <label htmlFor="plr-s">13849 Şiddet (S)</label>
                <select
                  id="plr-s"
                  value={vector.iso13849Input.severity}
                  onChange={(e) =>
                    setVector({
                      ...vector,
                      iso13849Input: {
                        ...vector.iso13849Input,
                        severity: e.target.value as 'S1' | 'S2'
                      }
                    })
                  }
                >
                  <option value="S1">S1 (Hafif)</option>
                  <option value="S2">S2 (Ağır/Ölüm)</option>
                </select>
              </div>
              <div className="field" style={{ marginBottom: 0 }}>
                <label htmlFor="plr-f">Sıklık (F)</label>
                <select
                  id="plr-f"
                  value={vector.iso13849Input.frequency}
                  onChange={(e) =>
                    setVector({
                      ...vector,
                      iso13849Input: {
                        ...vector.iso13849Input,
                        frequency: e.target.value as 'F1' | 'F2'
                      }
                    })
                  }
                >
                  <option value="F1">F1 (Seyrek)</option>
                  <option value="F2">F2 (Sık/Sürekli)</option>
                </select>
              </div>
              <div className="field" style={{ marginBottom: 0 }}>
                <label htmlFor="plr-p">Kaçınma (P)</label>
                <select
                  id="plr-p"
                  value={vector.iso13849Input.possibility}
                  onChange={(e) =>
                    setVector({
                      ...vector,
                      iso13849Input: {
                        ...vector.iso13849Input,
                        possibility: e.target.value as 'P1' | 'P2'
                      }
                    })
                  }
                >
                  <option value="P1">P1 (Mümkün)</option>
                  <option value="P2">P2 (Güç)</option>
                </select>
              </div>
            </div>
            <TactileToggle
              checked={vector.hasRadioModule}
              onChange={(v) => setVector({ ...vector, hasRadioModule: v })}
              title="Kablosuz Radyo Modülü (Wi-Fi/BLE)"
              subtitle="RED + CRA aktif · LVD & EMC Absorbe"
            />
            <TactileToggle
              checked={vector.hasSoftwareOrFirmware}
              onChange={(v) => setVector({ ...vector, hasSoftwareOrFirmware: v })}
              title="Gömülü Yazılım / Firmware (CRA)"
              subtitle="CycloneDX 1.5 SBOM & (EU) 2024/2847"
            />
            <TactileToggle
              checked={Boolean(vector.hasAdaptiveAI)}
              onChange={(v) => setVector({ ...vector, hasAdaptiveAI: v })}
              title="Uyarlanabilir AI Emniyet Yazılımı (hasAdaptiveAI)"
              subtitle="(EU) 2023/1230 Ek I Part A · Modül B / NB Zorunlu"
            />
            <TactileToggle
              checked={vector.foodContact}
              onChange={(v) => setVector({ ...vector, foodContact: v })}
              title="Gıda Temas Yüzeyi & HACCP"
              subtitle="EN 1672-2 + ISO 22000 CCP/OPRP"
            />
            <TactileToggle
              checked={vector.isoScope}
              onChange={(v) => setVector({ ...vector, isoScope: v })}
              title="ISO 9001:2026 Boşluk Analizi"
              subtitle="İklim Değişikliği & Kalite Kültürü"
            />
            {vector.isoScope ? (
              <details style={{ marginTop: 8, padding: '8px 10px', borderRadius: 6, border: '1px solid var(--hair)', background: 'var(--bg)' }}>
                <summary className="mono-label" style={{ cursor: 'pointer', color: 'var(--cyan)' }}>
                  ISO 9001:2026 KYS Kontrol Listesi ({Object.values(vector.iso9001Checklist).filter(Boolean).length}/10)
                </summary>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginTop: 8, fontSize: 11.5 }}>
                  {(
                    [
                      ['hasClimateChangeAssessment', '4.1/6.1 İklim Değişikliği Bağlamı'],
                      ['hasQualityCultureProgram', '5.1 Kalite Kültürü ve Etik Program'],
                      ['hasDigitalTraceabilityMatrix', '7.5 Dijital İzlenebilirlik Matrisi'],
                      ['hasCalibrationRecords', '7.1.5 Kalibrasyon Kayıtları'],
                      ['hasInternalAuditSchedule', '9.2.2 İç Tetkik Takvimi'],
                      ['hasManagementReviewInputs', '9.3 Yönetimin Gözden Geçirmesi (YGG)'],
                      ['hasSupplierEvaluation', '8.4 Tedarikçi Değerlendirme'],
                      ['hasDesignVerificationPlan', '8.3 Tasarım Doğrulama Planı'],
                      ['hasRiskOpportunityRegister', '6.1 Risk ve Fırsat Kaydı'],
                      ['hasNonconformityCapaLog', '10.2 Uygunsuzluk ve DÖF (CAPA)']
                    ] as const
                  ).map(([key, label]) => (
                    <label key={key} style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
                      <input
                        type="checkbox"
                        checked={vector.iso9001Checklist[key]}
                        onChange={(e) =>
                          setVector({
                            ...vector,
                            iso9001Checklist: {
                              ...vector.iso9001Checklist,
                              [key]: e.target.checked
                            }
                          })
                        }
                      />
                      <span>{label}</span>
                    </label>
                  ))}
                </div>
              </details>
            ) : null}
          </div>

          {/* GRUP 5: FAZ 2 KÜRESEL STANDART PAKETLERİ */}
          <div className="inspector-group" style={{ marginTop: 14, marginBottom: 0 }}>
            <div className="inspector-group-title" style={{ justifyContent: 'space-between', width: '100%' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <Layers size={12} /> 05 · FAZ 2 KÜRESEL STANDART PAKETLERİ
              </span>
              <span className="pill cyan">
                {
                  [
                    vector.iso14001Scope,
                    vector.iso45001Scope,
                    vector.iso27001Scope,
                    vector.iso13485Scope,
                    vector.iso50001Scope,
                    vector.isConstructionProduct,
                    vector.isMedicalDevice,
                    vector.isPpeProduct,
                    vector.isToyProduct,
                    vector.fssc22000Scope,
                    vector.brcgsScope,
                    vector.ifsFoodScope,
                    vector.sqfGlobalGapScope,
                    vector.halalKosherScope,
                    vector.automotiveIatfScope,
                    vector.aerospaceAs9100Scope,
                    vector.chemicalReachKkdiskScope,
                    vector.usFda21CfrScope,
                    vector.ukcaMarketScope
                  ].filter(Boolean).length
                }{' '}
                aktif
              </span>
            </div>

            <div className="segmented-group" style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', marginBottom: 10 }}>
              <button
                type="button"
                className={`seg-btn ${phase2Tab === 'iso_ims' ? 'active' : ''}`}
                onClick={() => setPhase2Tab('iso_ims')}
              >
                ISO IMS
              </button>
              <button
                type="button"
                className={`seg-btn ${phase2Tab === 'ce_extended' ? 'active' : ''}`}
                onClick={() => setPhase2Tab('ce_extended')}
              >
                AB CE+
              </button>
              <button
                type="button"
                className={`seg-btn ${phase2Tab === 'gfsi_food' ? 'active' : ''}`}
                onClick={() => setPhase2Tab('gfsi_food')}
              >
                GFSI
              </button>
              <button
                type="button"
                className={`seg-btn ${phase2Tab === 'sectoral_global' ? 'active' : ''}`}
                onClick={() => setPhase2Tab('sectoral_global')}
              >
                Sektörel
              </button>
            </div>

            {phase2Tab === 'iso_ims' ? (
              <>
                <TactileToggle
                  checked={Boolean(vector.iso14001Scope)}
                  onChange={(v) => setVector({ ...vector, iso14001Scope: v })}
                  title="ISO 14001:2015+Amd 1 (Çevre)"
                  subtitle="Yaşam döngüsü & iklim değişikliği ÇYS"
                />
                <TactileToggle
                  checked={Boolean(vector.iso45001Scope)}
                  onChange={(v) => setVector({ ...vector, iso45001Scope: v })}
                  title="ISO 45001:2018+Amd 1 (İSG)"
                  subtitle="LOTO, çalışan katılımı & OH&S"
                />
                <TactileToggle
                  checked={Boolean(vector.iso27001Scope)}
                  onChange={(v) => setVector({ ...vector, iso27001Scope: v })}
                  title="ISO/IEC 27001:2022 (BGYS)"
                  subtitle="93 Ek-A SoA, MFA & pentest"
                />
                <TactileToggle
                  checked={Boolean(vector.iso13485Scope)}
                  onChange={(v) => setVector({ ...vector, iso13485Scope: v })}
                  title="ISO 13485:2016 (Tıbbi Cihaz KYS)"
                  subtitle="MDF, DHF & IQ/OQ/PQ validasyon"
                />
                <TactileToggle
                  checked={Boolean(vector.iso50001Scope)}
                  onChange={(v) => setVector({ ...vector, iso50001Scope: v })}
                  title="ISO 50001:2018 (Enerji)"
                  subtitle="SEU, EnPI & enerji referans çizgisi"
                />
              </>
            ) : phase2Tab === 'ce_extended' ? (
              <>
                <TactileToggle
                  checked={Boolean(vector.isConstructionProduct)}
                  onChange={(v) => setVector({ ...vector, isConstructionProduct: v })}
                  title="CPR (EU) 2024/3110 (Yapı)"
                  subtitle="DoPC, AVCP/FPC, GWP EPD & DPP"
                />
                <TactileToggle
                  checked={Boolean(vector.isMedicalDevice)}
                  onChange={(v) => setVector({ ...vector, isMedicalDevice: v })}
                  title="MDR (EU) 2017/745 (Tıbbi Cihaz)"
                  subtitle="GSPR, NB zorunluluğu, CER & UDI"
                />
                <TactileToggle
                  checked={Boolean(vector.isPpeProduct)}
                  onChange={(v) => setVector({ ...vector, isPpeProduct: v })}
                  title="PPE (EU) 2016/425 (KKD)"
                  subtitle="Kat I–III & Modül B Tip İnceleme"
                />
                <TactileToggle
                  checked={Boolean(vector.isToyProduct)}
                  onChange={(v) => setVector({ ...vector, isToyProduct: v })}
                  title="Oyuncak 2009/48/EC (TSD)"
                  subtitle="EN 71-1/2/3 & 0–3 yaş uyarı"
                />
              </>
            ) : phase2Tab === 'gfsi_food' ? (
              <>
                <TactileToggle
                  checked={Boolean(vector.fssc22000Scope)}
                  onChange={(v) => setVector({ ...vector, fssc22000Scope: v })}
                  title="FSSC 22000 v6"
                  subtitle="TACCP/VACCP, alerjen & kültür"
                />
                <TactileToggle
                  checked={Boolean(vector.brcgsScope)}
                  onChange={(v) => setVector({ ...vector, brcgsScope: v })}
                  title="BRCGS Food Issue 9"
                  subtitle="4 saat geri çağırma & metal/X-ray"
                />
                <TactileToggle
                  checked={Boolean(vector.ifsFoodScope)}
                  onChange={(v) => setVector({ ...vector, ifsFoodScope: v })}
                  title="IFS Food v8"
                  subtitle="KO maddeleri, tartım & iç denetim"
                />
                <TactileToggle
                  checked={Boolean(vector.sqfGlobalGapScope)}
                  onChange={(v) => setVector({ ...vector, sqfGlobalGapScope: v })}
                  title="SQF Ed. 10 & GLOBALG.A.P. v6"
                  subtitle="SQF Uzmanı, MRL & GGN izi"
                />
                <TactileToggle
                  checked={Boolean(vector.halalKosherScope)}
                  onChange={(v) => setVector({ ...vector, halalKosherScope: v })}
                  title="Helal (SMIIC 1) & Kosher"
                  subtitle="Hat izolasyonu & DNA/alkol testi"
                />
              </>
            ) : (
              <>
                <TactileToggle
                  checked={Boolean(vector.automotiveIatfScope)}
                  onChange={(v) => setVector({ ...vector, automotiveIatfScope: v })}
                  title="IATF 16949:2016 (Otomotiv)"
                  subtitle="APQP, AIAG-VDA FMEA & PPAP 3"
                />
                <TactileToggle
                  checked={Boolean(vector.aerospaceAs9100Scope)}
                  onChange={(v) => setVector({ ...vector, aerospaceAs9100Scope: v })}
                  title="AS9100D (Havacılık & Savunma)"
                  subtitle="Sahte parça, FOD & AS9102 FAI"
                />
                <TactileToggle
                  checked={Boolean(vector.chemicalReachKkdiskScope)}
                  onChange={(v) => setVector({ ...vector, chemicalReachKkdiskScope: v })}
                  title="REACH & KKDİK (Kimya)"
                  subtitle="SVHC >0.1%, ECHA SCIP & KDU GBF"
                />
                <TactileToggle
                  checked={Boolean(vector.usFda21CfrScope)}
                  onChange={(v) => setVector({ ...vector, usFda21CfrScope: v })}
                  title="ABD FDA 21 CFR (Part 11/FSMA)"
                  subtitle="HARPC/PCQI, Part 11 CSV & QMSR"
                />
                <TactileToggle
                  checked={Boolean(vector.ukcaMarketScope)}
                  onChange={(v) => setVector({ ...vector, ukcaMarketScope: v })}
                  title="UKCA (Büyük Britanya)"
                  subtitle="UK SI yasaları, UK DoC & UKAB"
                />
              </>
            )}
          </div>
        </aside>

        {/* SAĞ PANEL: VIEWPORT SWITCHER + 3D CAD + 2D DAG + DENETÇİ SEKMELERİ */}
        <div style={{ minWidth: 0 }}>
          <div className="viewport-mode-bar">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span className="mono-label" style={{ color: 'var(--cyan)' }}>
                GÖRÜNÜM MODU:
              </span>
              <div className="segmented-group" role="group" aria-label="Stüdyo Görünüm Modu">
                <button
                  type="button"
                  className={`seg-btn ${viewportMode === '3d' ? 'active' : ''}`}
                  onClick={() => setViewportMode('3d')}
                >
                  <Box size={13} />
                  <span>3D CAD Dijital İkiz (WebGL)</span>
                </button>
                <button
                  type="button"
                  className={`seg-btn ${viewportMode === 'dag' ? 'active' : ''}`}
                  onClick={() => setViewportMode('dag')}
                >
                  <GitBranch size={13} />
                  <span>2D Karar Ağacı (DAG)</span>
                </button>
                <button
                  type="button"
                  className={`seg-btn ${viewportMode === 'split' ? 'active' : ''}`}
                  onClick={() => setViewportMode('split')}
                >
                  <Columns2 size={13} />
                  <span>Bölünmüş Görünüm (3D + DAG)</span>
                </button>
              </div>
            </div>

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <span className="pill ok">AST: {liveDag.triggeredRules.length} Kural</span>
              <span className="pill warn">
                Kilit: {liveDag.evidenceLocks.filter((l) => l.status === 'locked').length} Açık
              </span>
              <span className="pill cyan">PLr: {liveDag.iso13849.requiredPlr.toUpperCase()}</span>
              {liveDag.notifiedBodyMandatory ? (
                <span className="pill danger">NB / MODÜL B ZORUNLU</span>
              ) : null}
            </div>
          </div>

          {tauriCompileResult ? (
            <div className="alert success" style={{ marginBottom: 12 }}>
              <strong>Air-Gapped Çevrimdışı Derleme Tamamlandı:</strong> {tauriCompileResult.triggeredRuleCount} /{' '}
              {tauriCompileResult.totalRules} kural · SHA-256:{' '}
              <code>{tauriCompileResult.compilationSha256.slice(0, 16)}…</code>
            </div>
          ) : null}

          {selectedSubsystem ? (
            <div className="alert info" style={{ marginBottom: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span>
                <strong>3D Seçili Alt Sistem:</strong> <code>{selectedSubsystem}</code> — sol parametrik panelden ilgili
                mühendislik alanını düzenleyebilirsiniz.
              </span>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setSelectedSubsystem(null)}>
                Kapat
              </button>
            </div>
          ) : null}

          {viewportMode === 'split' ? (
            <div className="viewport-split">
              <div className="panel" style={{ padding: 12 }}>
                <MachineDigitalTwin3D
                  vector={vector}
                  dag={liveDag}
                  theme={theme}
                  onSelectSubsystem={(sub) => setSelectedSubsystem(sub)}
                />
              </div>
              <DecisionDagSvg vector={vector} dag={liveDag} theme={theme} />
            </div>
          ) : viewportMode === '3d' ? (
            <div className="panel" style={{ padding: 14, marginBottom: 18 }}>
              <MachineDigitalTwin3D
                vector={vector}
                dag={liveDag}
                theme={theme}
                onSelectSubsystem={(sub) => setSelectedSubsystem(sub)}
              />
            </div>
          ) : (
            <div style={{ marginBottom: 18 }}>
              <DecisionDagSvg vector={vector} dag={liveDag} theme={theme} />
            </div>
          )}

          {activeDraft?.needsReview ? (
            <div className="alert warn" style={{ marginBottom: 14 }}>
              <strong>Mevzuat Güncellemesi Uyarısı (needs_review):</strong>{' '}
              {activeDraft.needsReviewReason ||
                'Aktif RulePack sürümü Staff onayıyla güncellendi; bu eski taslağı güncel standartlara göre yeniden derleyin.'}
            </div>
          ) : null}

          {activeDraft && liveDag.inputSha256 !== activeDraft.inputPayloadSha256 ? (
            <div className="alert warn" style={{ marginBottom: 14 }}>
              Parametreler mühürlü taslaktan ({activeDraft.modelCode}) farklılaştırıldı — güncel 3D/DOCX/PDF/SBOM
              çıktıları için &quot;Taslağı Derle ve Mühürle →&quot; butonuna basın.
            </div>
          ) : null}

          <DraftInspectorTabs
            dag={liveDag}
            compiledDraft={activeDraft}
            onDraftUpdated={onDraftCompiled}
            onOpenClickwrap={onOpenClickwrap}
          />
        </div>
      </div>

      <div className="sticky-studio-cta">
        <div style={{ fontSize: 13 }}>
          <strong>{vector.productName}</strong> ({vector.modelCode}) ·{' '}
          <span className="mono-label">OTOMATİK KAYIT AKTİF · {liveDag.triggeredRules.length} KURAL EŞLEŞTİ</span>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          {activeDraft ? (
            <button type="button" className="btn btn-secondary btn-sm" onClick={onOpenClickwrap}>
              Clickwrap &amp; İndir
            </button>
          ) : null}
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={handleCompileDraft}
            disabled={compiling || !canCompile}
          >
            <Play size={13} />
            <span>{compiling ? 'Derleniyor...' : 'Taslağı Derle ve Mühürle →'}</span>
          </button>
        </div>
      </div>

      {showPaywallModal ? (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Kredi Yetersiz">
          <div className="modal-card">
            <h3 style={{ marginBottom: 8 }}>Taslak Derleme Krediniz Tükendi (402)</h3>
            <p style={{ fontSize: 13.5, color: 'var(--ink2)', marginBottom: 14 }}>
              Ücretsiz deneme kredinizi kullandınız. Devam etmek için <strong>$49 Tekil Ürün Kredisi</strong>,{' '}
              <strong>$79/ay Danışman Pro</strong> veya <strong>$249/ay Factory Enterprise</strong> paketlerinden
              birine geçebilir veya Proforma Fatura oluşturabilirsiniz.
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setShowPaywallModal(false)}>
                Kapat
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => {
                  setShowPaywallModal(false);
                  onGoToBilling?.();
                }}
              >
                Paketler &amp; Faturalamaya Git →
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
