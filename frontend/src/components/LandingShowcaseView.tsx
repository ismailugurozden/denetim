import { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertOctagon,
  AlertTriangle,
  ArrowRight,
  Building2,
  Calendar,
  CheckCircle2,
  ChevronDown,
  Clock,
  Factory,
  FileCheck2,
  Globe,
  Lock,
  LogIn,
  Moon,
  PackageCheck,
  RotateCcw,
  ScanSearch,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Sun,
  UtensilsCrossed,
  X,
  XCircle,
  Zap
} from 'lucide-react';
import {
  compileComplianceDag,
  type DagCompilationResult,
  type GapScanReport,
  type ProductParameterVector
} from '@isohaccp/compiler-core';
import {
  RULE_PACK_V2026_11,
  SUPERSEDED_STANDARDS_REGISTRY
} from '@isohaccp/rule-packs';
import { apiClient, type TenantProfile } from '../api/client';
import { getLandingCopy, type PersonaKey } from '../data/landingCopy';
import { DEFAULT_PRODUCT_PRESET, SAMPLE_LEGACY_FLAWED_DOC_TEXT } from '../samples/industrialSamples';
import '../styles/landing.css';
import { BrandLogo } from './BrandLogo';
import type { LegalDocSlug } from './LegalAndStatusPages';
import { MachineDigitalTwin3D } from './MachineDigitalTwin3D';
import type { ActiveTab } from './Navbar';

export interface LandingShowcaseViewProps {
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  tenant: TenantProfile | null;
  onEnterStudio: (tab?: Exclude<ActiveTab, 'landing'>) => void;
  onOpenPresetInStudio: (presetPatch: Partial<ProductParameterVector>) => void;
  onOpenAuth: () => void;
  onOpenLegal?: (slug: LegalDocSlug) => void;
  onOpenStatus?: () => void;
}

interface MachinePresetOption {
  id: 'cnc' | 'injection' | 'packaging' | 'conveyor' | 'food_line';
  code: string;
  labelTr: string;
  labelEn: string;
  subTr: string;
  subEn: string;
  badgeTr: string;
  badgeEn: string;
  vector: ProductParameterVector;
}

const MACHINE_PRESETS: MachinePresetOption[] = [
  {
    id: 'cnc',
    code: 'CNC-5AX-PRO',
    labelTr: 'CNC İşleme',
    labelEn: 'CNC Machining',
    subTr: 'ISO 16090-1',
    subEn: 'ISO 16090-1',
    badgeTr: 'CNC · C-TİPİ',
    badgeEn: 'CNC · TYPE-C',
    vector: {
      ...DEFAULT_PRODUCT_PRESET,
      productName: '5-Eksen CNC Dik İşleme Merkezi',
      modelCode: 'CNC-5AX-PRO',
      serialPrefix: 'SN-2027-CNC',
      marketDate: '2027-02-15',
      machineSubCategory: 'cnc_machine_tool',
      machineSubType: 'cnc_machine_tool',
      hasMovingParts: true,
      isHighRiskAnnexI: true,
      isPartlyCompletedMachinery: false,
      voltageAc: 400,
      voltageDc: 24,
      frequencyHz: 50,
      powerKw: 18.5,
      ipRating: 'IP54',
      hasElectronicControl: true,
      hasRadioModule: true,
      radioProtocols: ['Wi-Fi 6 (2.4/5 GHz)', 'BLE 5.2'],
      hasSoftwareOrFirmware: true,
      isLargeScaleStationaryIndustrialTool: false,
      maxPressureBar: 6,
      vesselVolumeL: 25,
      fluidGroup: 'group2_liquid',
      atexZone: 'none',
      foodContact: false,
      isFoodProcessFacility: false,
      foodContactMaterials: ['AlSi / Steel'],
      processTempC: 45,
      hygieneZone: 'non_food_zone',
      isoScope: true,
      iso13849Input: {
        severity: 'S2',
        frequency: 'F2',
        possibility: 'P1',
        safetyFunctionName: 'İş Mili Kilitleme & Güvenli Sınırlı Hız (STO/SLS · PLr=d)'
      },
      haccpSteps: [],
      outputLanguage: 'bilingual'
    }
  },
  {
    id: 'injection',
    code: 'INJ-320T',
    labelTr: 'Plastik Enjeksiyon',
    labelEn: 'Injection Molding',
    subTr: 'ISO 20430',
    subEn: 'ISO 20430',
    badgeTr: 'ENJEKSİYON · PL e',
    badgeEn: 'INJECTION · PL e',
    vector: {
      ...DEFAULT_PRODUCT_PRESET,
      productName: 'Hidrolik / Servo Plastik Enjeksiyon Makinesi',
      modelCode: 'INJ-320T',
      serialPrefix: 'SN-2027-INJ',
      marketDate: '2027-02-15',
      machineSubCategory: 'plastic_injection',
      machineSubType: 'plastic_injection',
      hasMovingParts: true,
      isHighRiskAnnexI: true,
      isPartlyCompletedMachinery: false,
      voltageAc: 400,
      voltageDc: 24,
      frequencyHz: 50,
      powerKw: 32,
      ipRating: 'IP54',
      hasElectronicControl: true,
      hasRadioModule: false,
      radioProtocols: [],
      hasSoftwareOrFirmware: true,
      isLargeScaleStationaryIndustrialTool: false,
      maxPressureBar: 16,
      vesselVolumeL: 40,
      fluidGroup: 'group2_liquid',
      atexZone: 'none',
      foodContact: false,
      isFoodProcessFacility: false,
      foodContactMaterials: [],
      processTempC: 240,
      hygieneZone: 'non_food_zone',
      isoScope: true,
      iso13849Input: {
        severity: 'S2',
        frequency: 'F2',
        possibility: 'P2',
        safetyFunctionName: 'Çift Kanallı Kalıp Emniyet Kapısı + Düşürme Kilit (PL e / Cat 4)'
      },
      haccpSteps: [],
      outputLanguage: 'bilingual'
    }
  },
  {
    id: 'packaging',
    code: 'PKG-FLOW-415',
    labelTr: 'Paketleme Hattı',
    labelEn: 'Packaging Line',
    subTr: 'EN 415',
    subEn: 'EN 415',
    badgeTr: 'PAKETLEME · C-TİPİ',
    badgeEn: 'PACKAGING · TYPE-C',
    vector: {
      ...DEFAULT_PRODUCT_PRESET,
      productName: 'Otomatik Flowpack & Termoform Paketleme Makinesi',
      modelCode: 'PKG-FLOW-415',
      serialPrefix: 'SN-2027-PKG',
      marketDate: '2027-02-15',
      machineSubCategory: 'packaging',
      machineSubType: 'packaging',
      hasMovingParts: true,
      isHighRiskAnnexI: false,
      isPartlyCompletedMachinery: false,
      voltageAc: 380,
      voltageDc: 24,
      frequencyHz: 50,
      powerKw: 6.5,
      ipRating: 'IP65',
      hasElectronicControl: true,
      hasRadioModule: true,
      radioProtocols: ['Wi-Fi 2.4GHz'],
      hasSoftwareOrFirmware: true,
      isLargeScaleStationaryIndustrialTool: false,
      maxPressureBar: 6,
      vesselVolumeL: 12,
      fluidGroup: 'group2_gas',
      atexZone: 'none',
      foodContact: true,
      isFoodProcessFacility: false,
      foodContactMaterials: ['AISI 304', 'PTFE'],
      processTempC: 165,
      hygieneZone: 'splash_zone',
      isoScope: true,
      iso13849Input: {
        severity: 'S2',
        frequency: 'F2',
        possibility: 'P1',
        safetyFunctionName: 'Isıtmalı Çene Işık Perdesi & Pnömatik Tahliye Valfi'
      },
      haccpSteps: [],
      outputLanguage: 'bilingual'
    }
  },
  {
    id: 'conveyor',
    code: 'CNV-LINE-619',
    labelTr: 'Konveyör',
    labelEn: 'Conveyor Line',
    subTr: 'EN 619:2022',
    subEn: 'EN 619:2022',
    badgeTr: 'KONVEYÖR · C-TİPİ',
    badgeEn: 'CONVEYOR · TYPE-C',
    vector: {
      ...DEFAULT_PRODUCT_PRESET,
      productName: 'Modüler Rulolu & Bantlı Lojistik Konveyör Hattı',
      modelCode: 'CNV-LINE-619',
      serialPrefix: 'SN-2027-CNV',
      marketDate: '2027-02-15',
      machineSubCategory: 'conveyor',
      machineSubType: 'conveyor',
      hasMovingParts: true,
      isHighRiskAnnexI: false,
      isPartlyCompletedMachinery: false,
      voltageAc: 380,
      voltageDc: 24,
      frequencyHz: 50,
      powerKw: 4.0,
      ipRating: 'IP65',
      hasElectronicControl: true,
      hasRadioModule: false,
      radioProtocols: [],
      hasSoftwareOrFirmware: true,
      isLargeScaleStationaryIndustrialTool: false,
      maxPressureBar: 0,
      vesselVolumeL: 0,
      fluidGroup: 'group2_liquid',
      atexZone: 'none',
      foodContact: false,
      isFoodProcessFacility: false,
      foodContactMaterials: [],
      processTempC: 25,
      hygieneZone: 'non_food_zone',
      isoScope: true,
      iso13849Input: {
        severity: 'S2',
        frequency: 'F1',
        possibility: 'P1',
        safetyFunctionName: 'Tel Kopma İzlemeli Hat Boyu İpli Acil Durdurma (EN 619 §5.4)'
      },
      haccpSteps: [],
      outputLanguage: 'bilingual'
    }
  },
  {
    id: 'food_line',
    code: 'PASTEURIZER',
    labelTr: 'Gıda & HACCP',
    labelEn: 'Food & HACCP',
    subTr: 'EN 1672-2',
    subEn: 'EN 1672-2',
    badgeTr: 'HACCP + GIDA',
    badgeEn: 'HACCP + FOOD',
    vector: {
      ...DEFAULT_PRODUCT_PRESET,
      productName: 'Soğuk Et & Süt Termal Pastörizasyon Hattı',
      modelCode: 'PASTEURIZER',
      serialPrefix: 'SN-2027-FOOD',
      marketDate: '2027-02-15',
      machineSubCategory: 'food_line',
      machineSubType: 'food_line',
      hasMovingParts: true,
      isHighRiskAnnexI: false,
      isPartlyCompletedMachinery: false,
      voltageAc: 400,
      voltageDc: 24,
      frequencyHz: 50,
      powerKw: 7.5,
      ipRating: 'IP67',
      hasElectronicControl: true,
      hasRadioModule: true,
      radioProtocols: ['Wi-Fi 2.4GHz', 'BLE 5.0'],
      hasSoftwareOrFirmware: true,
      isLargeScaleStationaryIndustrialTool: false,
      maxPressureBar: 3.5,
      vesselVolumeL: 150,
      fluidGroup: 'group2_liquid',
      atexZone: 'none',
      foodContact: true,
      isFoodProcessFacility: true,
      foodContactMaterials: ['AISI 316L', 'PTFE'],
      processTempC: 132,
      hygieneZone: 'food_zone',
      isoScope: true,
      outputLanguage: 'bilingual'
    }
  }
];

function computeDaysRemaining(targetIso: string, nowMs: number): number {
  const diff = new Date(targetIso).getTime() - nowMs;
  if (diff <= 0) return 0;
  return Math.ceil(diff / (1000 * 60 * 60 * 24));
}

function inferPresetPatchFromScan(text: string, report: GapScanReport | null): Partial<ProductParameterVector> {
  const combined = `${text}\n${report ? report.findings.map((f) => `${f.detectedToken} ${f.legalReference}`).join(' ') : ''}`;
  return {
    hasMovingParts: /2006\/42|2023\/1230|12100|13849|954-1|1050|makine|machinery|pastöriz/i.test(combined),
    hasRadioModule: /2014\/53|RED|300\s*328|wi-?fi|ble|bluetooth|kablosuz/i.test(combined),
    foodContact: /1672-2|1935\/2004|22000|haccp|pastöriz|gıda|food|süt/i.test(combined),
    isoScope: true,
    marketDate: '2027-02-15',
    outputLanguage: 'bilingual'
  };
}

function HealthGaugeSvg({ score, subtitle }: { score: number; subtitle: string }) {
  const clamped = Math.max(0, Math.min(100, score));
  const r = 38;
  const circ = 2 * Math.PI * r;
  const offset = circ - (clamped / 100) * circ;
  const stroke = clamped >= 75 ? 'var(--ok)' : clamped >= 50 ? 'var(--warn)' : 'var(--danger)';

  return (
    <svg width="96" height="96" viewBox="0 0 96 96" role="img" aria-label={`${subtitle}: ${clamped}`}>
      <circle cx="48" cy="48" r={r} fill="none" stroke="var(--hair)" strokeWidth="8" />
      <circle
        cx="48"
        cy="48"
        r={r}
        fill="none"
        stroke={stroke}
        strokeWidth="8"
        strokeDasharray={circ}
        strokeDashoffset={offset}
        strokeLinecap="round"
        transform="rotate(-90 48 48)"
      />
      <text
        x="48"
        y="46"
        textAnchor="middle"
        fontFamily="Bricolage Grotesque, sans-serif"
        fontSize="22"
        fontWeight="700"
        fill="var(--ink)"
      >
        {clamped}
      </text>
      <text
        x="48"
        y="62"
        textAnchor="middle"
        fontFamily="Plus Jakarta Sans, sans-serif"
        fontSize="9"
        fontWeight="600"
        fill="var(--mute)"
      >
        / 100
      </text>
    </svg>
  );
}

export function LandingShowcaseView({
  theme,
  onToggleTheme,
  tenant,
  onEnterStudio,
  onOpenPresetInStudio,
  onOpenAuth,
  onOpenLegal,
  onOpenStatus
}: LandingShowcaseViewProps) {
  const [selectedPresetId, setSelectedPresetId] = useState<MachinePresetOption['id']>('cnc');
  const [activePersona, setActivePersona] = useState<PersonaKey>('oem');
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [lang, setLang] = useState<'tr' | 'en'>('tr');

  // Enterprise Demo Request modal state
  const [showDemoModal, setShowDemoModal] = useState(false);
  const [demoEmail, setDemoEmail] = useState('');
  const [demoCompany, setDemoCompany] = useState('');
  const [demoPhone, setDemoPhone] = useState('');
  const [demoNotes, setDemoNotes] = useState('');
  const [demoSubmitting, setDemoSubmitting] = useState(false);
  const [demoSuccess, setDemoSuccess] = useState<string | null>(null);
  const [demoError, setDemoError] = useState<string | null>(null);

  // Embedded PLG Gap Scanner state
  const [scanText, setScanText] = useState(SAMPLE_LEGACY_FLAWED_DOC_TEXT);
  const [scanReport, setScanReport] = useState<GapScanReport | null>(null);
  const [scanDurationMs, setScanDurationMs] = useState<number | null>(null);
  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);

  // ROI Calculator state
  const [monthlyFiles, setMonthlyFiles] = useState(4);
  const [consultantCostUsd, setConsultantCostUsd] = useState(750);

  // FAQ state
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 60000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!showDemoModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowDemoModal(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showDemoModal]);

  const machineryDaysLeft = computeDaysRemaining('2027-01-20T00:00:00Z', nowMs);
  const iso9001DaysLeft = computeDaysRemaining('2029-09-30T00:00:00Z', nowMs);

  const c = useMemo(
    () =>
      getLandingCopy(lang, {
        ruleCount: RULE_PACK_V2026_11.ruleCount,
        supersededCount: SUPERSEDED_STANDARDS_REGISTRY.length,
        machineryDaysLeft,
        iso9001DaysLeft
      }),
    [lang, machineryDaysLeft, iso9001DaysLeft]
  );

  const selectedPreset = useMemo(
    () => MACHINE_PRESETS.find((p) => p.id === selectedPresetId) ?? MACHINE_PRESETS[0],
    [selectedPresetId]
  );

  // Real deterministic in-browser rule evaluation
  const compiledDag: DagCompilationResult = useMemo(() => {
    return compileComplianceDag(
      selectedPreset.vector,
      RULE_PACK_V2026_11.rules,
      RULE_PACK_V2026_11.version,
      RULE_PACK_V2026_11.sha256
    );
  }, [selectedPreset]);

  const selectedPersona = useMemo(
    () => c.personasSection.items.find((item) => item.key === activePersona) ?? c.personasSection.items[0],
    [c.personasSection.items, activePersona]
  );

  // ROI calculations
  const recommendedMonthlyPlanCost = monthlyFiles <= 4 ? 79 : 249;
  const currentMonthlySpend = monthlyFiles * consultantCostUsd;
  const monthlyNetSavings = Math.max(0, currentMonthlySpend - recommendedMonthlyPlanCost);
  const annualNetSavings = monthlyNetSavings * 12;
  const hoursSavedPerMonth = Math.round(monthlyFiles * 20.5);

  function scrollToSection(id: string) {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  function handleDownloadRoiQuote() {
    const tierName =
      monthlyFiles <= 4
        ? lang === 'tr'
          ? 'Danışman & Başdenetçi Pro ($79/ay)'
          : 'Lead Auditor & Pro ($79/mo)'
        : lang === 'tr'
          ? 'İhracatçı Fabrika & Kurumsal ($249/ay)'
          : 'Export Factory & Enterprise ($249/mo)';
    const html = `<!DOCTYPE html><html lang="${lang}"><head><meta charset="utf-8"/><title>ISOHACCP ROI & Commercial Proposal</title><style>body{font-family:system-ui,sans-serif;max-width:780px;margin:2rem auto;padding:1.5rem;color:#0f172a;line-height:1.5}h1{margin-bottom:4px}table{width:100%;border-collapse:collapse;margin:1rem 0}th,td{border:1px solid #cbd5e1;padding:10px;text-align:left}th{background:#f1f5f9}.hi{font-size:22px;font-weight:700;color:#059669}</style></head><body><h1>ISOHACCP — ${lang === 'tr' ? '1 Sayfalık ROI & Ticari Teklif Özeti' : '1-Page ROI & Commercial Proposal'}</h1><p>${lang === 'tr' ? 'Oluşturulma' : 'Generated'}: ${new Date().toLocaleDateString(lang === 'tr' ? 'tr-TR' : 'en-US')} · ${RULE_PACK_V2026_11.ruleCount} ${lang === 'tr' ? 'güncel AB/ISO kuralı' : 'verified EU/ISO rules'}</p><hr/><table><tr><th>${lang === 'tr' ? 'Parametre' : 'Parameter'}</th><th>${lang === 'tr' ? 'Değer' : 'Value'}</th></tr><tr><td>${lang === 'tr' ? 'Aylık Teknik Dosya Hacmi' : 'Monthly Technical Files'}</td><td>${monthlyFiles} / ${lang === 'tr' ? 'ay' : 'mo'}</td></tr><tr><td>${lang === 'tr' ? 'Mevcut Danışmanlık Birim Maliyeti' : 'Current External Cost per File'}</td><td>$${consultantCostUsd} USD</td></tr><tr><td>${lang === 'tr' ? 'Önerilen Paket' : 'Recommended Plan'}</td><td><strong>${tierName}</strong></td></tr><tr><td>${lang === 'tr' ? 'Aylık Net Tasarruf' : 'Monthly Net Savings'}</td><td class="hi">$${monthlyNetSavings.toLocaleString('en-US')} USD</td></tr><tr><td>${lang === 'tr' ? 'Yıllık Net Tasarruf' : 'Annual Net Savings'}</td><td class="hi">$${annualNetSavings.toLocaleString('en-US')} USD</td></tr><tr><td>${lang === 'tr' ? 'Kazanılan Mühendislik Saati' : 'Engineering Time Saved'}</td><td>${hoursSavedPerMonth} ${lang === 'tr' ? 'saat / ay (~20.5 sa/dosya)' : 'hrs / month (~20.5 hrs/file)'}</td></tr></table><p style="font-size:12px;color:#475569">${lang === 'tr' ? 'Not: Türkiye faturalarında +%20 KDV uygulanır; AB geçerli VAT ID sahipleri için 0% Reverse Charge geçerlidir.' : 'Note: 20% VAT applies for Turkey billing entities; 0% Reverse Charge applies for verified EU VAT IDs.'}</p></body></html>`;
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `isohaccp-roi-quote-${monthlyFiles}files.html`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleRunEmbeddedScan() {
    if (!scanText.trim()) {
      setScanError(c.scannerSection.emptyError);
      return;
    }
    setScanning(true);
    setScanError(null);
    const t0 = performance.now();
    try {
      const report = await apiClient.analyzeGapText('landing-sample-doc.txt', scanText);
      const elapsed = Math.max(1, Math.round(performance.now() - t0));
      setScanReport(report);
      setScanDurationMs(elapsed);
    } catch (err) {
      setScanError(
        err instanceof Error ? `${err.message} — ${c.scannerSection.serviceError}` : c.scannerSection.serviceError
      );
    } finally {
      setScanning(false);
    }
  }

  async function handleSubmitDemo(e: React.FormEvent) {
    e.preventDefault();
    if (!demoEmail.trim()) {
      setDemoError(c.demoModal.emailRequiredError);
      return;
    }
    setDemoSubmitting(true);
    setDemoError(null);
    setDemoSuccess(null);
    try {
      const res = await apiClient.captureScannerLead({
        email: demoEmail.trim(),
        companyName: demoCompany.trim() || undefined,
        phone: demoPhone.trim() || undefined,
        productSummary: demoNotes.trim() || `${selectedPreset.vector.productName} (${selectedPreset.code})`,
        sourceType: 'demo_request',
        recommendedTier: 'factory_249'
      });
      setDemoSuccess(
        lang === 'tr'
          ? `Demo talebiniz alındı (${res.leadId.slice(0, 8)}). Çözüm ekibimiz aynı gün içinde dönüş yapacaktır.`
          : `Demo request received (${res.leadId.slice(0, 8)}). Our solutions team will follow up today.`
      );
      setDemoEmail('');
      setDemoCompany('');
      setDemoPhone('');
      setDemoNotes('');
    } catch (err) {
      setDemoError(err instanceof Error ? err.message : 'Request failed.');
    } finally {
      setDemoSubmitting(false);
    }
  }

  return (
    <div className="landing-shell">
      {/* 1. CLEAN STICKY TOP NAVIGATION (4 Links + Clear Primary CTA) */}
      <header className="landing-nav">
        <div className="landing-nav-inner">
          <a
            href="#top"
            className="landing-brand"
            onClick={(e) => {
              e.preventDefault();
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          >
            <BrandLogo subtitle={c.brandSubtitle} />
          </a>

          <nav className="landing-nav-links" aria-label={lang === 'tr' ? 'Ana Gezinme' : 'Primary Navigation'}>
            <a href="#cozumler" onClick={(e) => { e.preventDefault(); scrollToSection('cozumler'); }}>
              {c.nav.solutions}
            </a>
            <a href="#tarayici" onClick={(e) => { e.preventDefault(); scrollToSection('tarayici'); }}>
              {c.nav.scanner}
            </a>
            <a href="#nasil-calisir" onClick={(e) => { e.preventDefault(); scrollToSection('nasil-calisir'); }}>
              {c.nav.howItWorks}
            </a>
            <a href="#fiyatlandirma" onClick={(e) => { e.preventDefault(); scrollToSection('fiyatlandirma'); }}>
              {c.nav.pricing}
            </a>
          </nav>

          <div className="landing-nav-actions">
            <button
              type="button"
              className="mkt-icon-toggle"
              onClick={() => setLang((prev) => (prev === 'tr' ? 'en' : 'tr'))}
              title="Türkçe / English"
              aria-label="Dil Değiştir"
            >
              <Globe size={13} />
              <span>{lang === 'tr' ? 'EN' : 'TR'}</span>
            </button>

            <button
              type="button"
              className="mkt-icon-toggle"
              onClick={onToggleTheme}
              title={theme === 'dark' ? 'Light Mode' : 'Dark Mode'}
              aria-label="Tema Değiştir"
            >
              {theme === 'dark' ? <Sun size={13} /> : <Moon size={13} />}
            </button>

            {tenant ? (
              <button
                type="button"
                className="btn btn-secondary mkt-btn mkt-btn-sm"
                onClick={() => onEnterStudio('dashboard')}
              >
                <ShieldCheck size={14} style={{ color: 'var(--ok)' }} />
                <span>{c.nav.commandCenter}</span>
              </button>
            ) : (
              <button type="button" className="btn btn-secondary mkt-btn mkt-btn-sm" onClick={onOpenAuth}>
                <LogIn size={14} />
                <span>{c.nav.signIn}</span>
              </button>
            )}

            <button
              type="button"
              className="btn btn-primary mkt-btn mkt-btn-sm"
              onClick={() => scrollToSection('tarayici')}
            >
              <span>{c.nav.primaryCta}</span>
            </button>
          </div>
        </div>
      </header>

      <main id="top">
        {/* 2. OUTCOME-DRIVEN HERO + FRAMED INTERACTIVE 3D PREVIEW */}
        <section className="landing-hero">
          <div className="landing-hero-grid">
            <div className="landing-hero-copy">
              <div className="mkt-urgency-badge">
                <Clock size={14} />
                <span>{c.hero.urgencyBadge}</span>
              </div>

              <h1 className="landing-headline">{c.hero.headline}</h1>
              <p className="landing-lead">{c.hero.lead}</p>

              <div className="landing-cta-row">
                <button
                  type="button"
                  className="btn btn-primary mkt-btn mkt-btn-lg"
                  onClick={() => scrollToSection('tarayici')}
                >
                  <ScanSearch size={17} />
                  <span>{c.hero.primaryCta}</span>
                </button>
                <button
                  type="button"
                  className="btn btn-secondary mkt-btn mkt-btn-lg"
                  onClick={() => {
                    setDemoSuccess(null);
                    setDemoError(null);
                    setShowDemoModal(true);
                  }}
                >
                  <Calendar size={17} />
                  <span>{c.hero.secondaryCta}</span>
                </button>
              </div>

              <button type="button" className="mkt-inline-link" onClick={() => onEnterStudio('studio')}>
                {c.hero.studioLink}
              </button>

              <div className="mkt-hero-stats">
                {c.hero.stats.map((st) => (
                  <div key={st.label} className="mkt-hero-stat-item">
                    <strong>{st.value}</strong>
                    <span>{st.label}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="landing-3d-frame">
              <div className="landing-preset-header">
                <div>
                  <div className="mkt-preview-eyebrow">{c.hero.previewEyebrow}</div>
                  <div style={{ fontSize: 13.5, fontWeight: 600, marginTop: 2 }}>{c.hero.previewTitle}</div>
                </div>
                <span className="pill ok">{lang === 'tr' ? selectedPreset.badgeTr : selectedPreset.badgeEn}</span>
              </div>

              <div className="landing-preset-tabs" role="tablist" aria-label="Machine Presets">
                {MACHINE_PRESETS.map((preset) => {
                  const active = preset.id === selectedPreset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      className={`landing-preset-btn ${active ? 'active' : ''}`}
                      onClick={() => setSelectedPresetId(preset.id)}
                    >
                      <span className="landing-preset-title">{lang === 'tr' ? preset.labelTr : preset.labelEn}</span>
                      <span className="landing-preset-sub">{lang === 'tr' ? preset.subTr : preset.subEn}</span>
                    </button>
                  );
                })}
              </div>

              <div className="landing-twin-canvas-wrap">
                <MachineDigitalTwin3D vector={selectedPreset.vector} dag={compiledDag} theme={theme} />
              </div>

              <div className="landing-dag-readout">
                <div className="mkt-readout-row">
                  <div>
                    <div className="mkt-readout-label">{c.hero.activeDirectivesLabel}</div>
                    <div className="landing-pill-wrap">
                      {compiledDag.docDirectives.map((d) => (
                        <span key={d.code} className="pill ok" title={lang === 'tr' ? d.reasonTr : d.reasonEn}>
                          <CheckCircle2 size={11} />
                          <span>{d.code}</span>
                        </span>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="mkt-readout-label">{c.hero.excludedConflictsLabel}</div>
                    <div className="landing-pill-wrap">
                      {compiledDag.excludedDirectives.length > 0 ? (
                        compiledDag.excludedDirectives.map((d) => (
                          <span key={d.code} className="pill warn" title={lang === 'tr' ? d.reasonTr : d.reasonEn}>
                            <XCircle size={11} />
                            <span>{d.code}</span>
                          </span>
                        ))
                      ) : (
                        <span className="pill">{c.hero.noConflictText}</span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="landing-dag-footer">
                  <div className="landing-pill-wrap">
                    <span className="pill accent">
                      {c.hero.safetyLabel}: {compiledDag.iso13849.requiredPlr.toUpperCase()}
                    </span>
                    <span className="pill cyan">
                      {c.hero.pressureLabel}: {compiledDag.pedClassification.category}
                    </span>
                    <span className="pill">
                      <Lock size={11} />
                      <span>
                        {compiledDag.evidenceLocks.length} {c.hero.locksLabel}
                      </span>
                    </span>
                  </div>

                  <button
                    type="button"
                    className="btn btn-primary mkt-btn mkt-btn-sm"
                    onClick={() => onOpenPresetInStudio(selectedPreset.vector)}
                  >
                    <span>{c.hero.openMachineCta}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 3. BUSINESS IMPACT STRIP */}
        <section className="mkt-impact-strip" aria-label="Business Outcomes">
          <div className="landing-container mkt-impact-grid">
            {c.impactStrip.map((item) => (
              <div key={item.label} className="mkt-impact-card">
                <div className="mkt-impact-val">{item.value}</div>
                <div className="mkt-impact-label">{item.label}</div>
                <div className="mkt-impact-sub">{item.sub}</div>
              </div>
            ))}
          </div>
        </section>

        {/* 4. INTERACTIVE PERSONA TABS */}
        <section id="cozumler" className="landing-section">
          <div className="landing-container">
            <div className="mkt-section-header">
              <div className="mkt-eyebrow">{c.personasSection.eyebrow}</div>
              <h2>{c.personasSection.title}</h2>
              <p className="mkt-section-sub">{c.personasSection.subtitle}</p>
            </div>

            <div className="mkt-persona-tabs" role="tablist" aria-label={c.personasSection.title}>
              {c.personasSection.items.map((item) => {
                const Icon =
                  item.key === 'oem' ? Factory : item.key === 'consultancy' ? Building2 : UtensilsCrossed;
                const isActive = item.key === selectedPersona.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    className={`mkt-persona-tab ${isActive ? 'active' : ''}`}
                    onClick={() => setActivePersona(item.key)}
                  >
                    <Icon size={16} />
                    <span>{item.tabLabel}</span>
                  </button>
                );
              })}
            </div>

            <div className="mkt-persona-panel">
              <div>
                <div className="mkt-eyebrow">{selectedPersona.eyebrow}</div>
                <h3>{selectedPersona.headline}</h3>
                <p className="mkt-persona-summary">{selectedPersona.summary}</p>

                <div className="mkt-persona-pain">
                  <strong>{c.personasSection.painLabel}</strong>
                  <span>{selectedPersona.painPoint}</span>
                </div>

                <ul className="mkt-persona-list">
                  {selectedPersona.solutionPoints.map((pt) => (
                    <li key={pt}>
                      <CheckCircle2 size={16} />
                      <span>{pt}</span>
                    </li>
                  ))}
                </ul>

                <button
                  type="button"
                  className="btn btn-primary mkt-btn"
                  onClick={() => onEnterStudio(selectedPersona.ctaTab)}
                >
                  <span>{selectedPersona.ctaLabel}</span>
                </button>
              </div>

              <div className="mkt-persona-metric-box">
                <div className="mkt-eyebrow">{c.personasSection.gainLabel}</div>
                <div className="mkt-persona-metric-num">{selectedPersona.metricValue}</div>
                <div className="mkt-persona-metric-label">{selectedPersona.metricLabel}</div>
              </div>
            </div>
          </div>
        </section>

        {/* 5. FREE INTERACTIVE GAP SCANNER (HIGH-VALUE LEAD MAGNET) */}
        <section id="tarayici" className="landing-section landing-section-alt">
          <div className="landing-container">
            <div className="mkt-section-header mkt-section-header-split">
              <div>
                <div className="mkt-eyebrow" style={{ color: 'var(--ok)' }}>
                  {c.scannerSection.eyebrow}
                </div>
                <h2>{c.scannerSection.title}</h2>
                <p className="mkt-section-sub">{c.scannerSection.subtitle}</p>
              </div>
              <button
                type="button"
                className="btn btn-secondary mkt-btn mkt-btn-sm"
                onClick={() => onEnterStudio('scanner')}
              >
                <span>{c.scannerSection.fullScreenCta}</span>
              </button>
            </div>

            <div className="landing-scanner-grid">
              <div className="mkt-card">
                <div className="panel-title">
                  <span className="panel-title-left">
                    <ScanSearch size={17} style={{ color: 'var(--cyan)' }} />
                    <span>{c.scannerSection.inputTitle}</span>
                  </span>
                  <button
                    type="button"
                    className="btn btn-secondary mkt-btn mkt-btn-sm"
                    onClick={() => setScanText(SAMPLE_LEGACY_FLAWED_DOC_TEXT)}
                  >
                    <RotateCcw size={13} />
                    <span>{c.scannerSection.loadSampleBtn}</span>
                  </button>
                </div>

                <div className="field">
                  <label htmlFor="landing-scanner-textarea">{c.scannerSection.inputLabel}</label>
                  <textarea
                    id="landing-scanner-textarea"
                    rows={10}
                    className="mono"
                    style={{ fontSize: 12.5, lineHeight: '19px' }}
                    value={scanText}
                    onChange={(e) => setScanText(e.target.value)}
                  />
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', justifyContent: 'space-between' }}>
                  <button
                    type="button"
                    className="btn btn-primary mkt-btn"
                    disabled={scanning}
                    onClick={handleRunEmbeddedScan}
                  >
                    <Zap size={15} />
                    <span>{scanning ? c.scannerSection.scanningBtn : c.scannerSection.scanBtn}</span>
                  </button>
                  <span className="mono-label">
                    {SUPERSEDED_STANDARDS_REGISTRY.length} {lang === 'tr' ? 'MÜLGA STANDART KONTROLÜ' : 'OBSOLETE STANDARD CHECKS'}
                  </span>
                </div>

                {scanError ? (
                  <div className="alert danger" style={{ marginTop: 12 }}>
                    {scanError}
                  </div>
                ) : null}
              </div>

              <div className="mkt-card">
                <div className="panel-title">
                  <span className="panel-title-left">
                    <ShieldAlert size={17} style={{ color: 'var(--warn)' }} />
                    <span>{c.scannerSection.resultTitle}</span>
                  </span>
                  {scanDurationMs !== null ? (
                    <span className="pill ok">{scanDurationMs} ms</span>
                  ) : (
                    <span className="pill">{c.scannerSection.waitingBadge}</span>
                  )}
                </div>

                {scanReport ? (
                  <div>
                    <div className="landing-scan-summary">
                      <HealthGaugeSvg
                        score={scanReport.complianceHealthScore}
                        subtitle={c.scannerSection.scoreSubtitle}
                      />
                      <div style={{ flex: 1, minWidth: 180 }}>
                        <div className="mkt-readout-label">{c.scannerSection.scoreSubtitle}</div>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 6 }}>
                          <span className="pill danger">
                            {c.scannerSection.criticalLabel}: {scanReport.criticalCount}
                          </span>
                          <span className="pill warn">
                            {c.scannerSection.majorLabel}: {scanReport.majorCount}
                          </span>
                          <span className="pill accent">
                            {c.scannerSection.warningLabel}: {scanReport.warningCount}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="landing-findings-list">
                      {scanReport.findings.map((finding) => (
                        <div key={finding.findingId} className="landing-finding-card">
                          <div className="landing-finding-head">
                            <span
                              className={`pill ${
                                finding.severity === 'critical'
                                  ? 'danger'
                                  : finding.severity === 'major'
                                    ? 'warn'
                                    : 'accent'
                              }`}
                            >
                              {finding.severity === 'critical' ? <AlertOctagon size={11} /> : <AlertTriangle size={11} />}
                              <span>{finding.severity.toUpperCase()}</span>
                            </span>
                            <code className="mono">{finding.detectedToken}</code>
                            <span className="mono-label">{finding.legalReference}</span>
                          </div>
                          <div className="landing-finding-fix">
                            {lang === 'tr' ? finding.replacementOrFixTr : finding.replacementOrFixEn}
                          </div>
                        </div>
                      ))}
                    </div>

                    <div style={{ marginTop: 14, display: 'flex', justifyContent: 'flex-end' }}>
                      <button
                        type="button"
                        className="btn btn-primary mkt-btn mkt-btn-sm"
                        onClick={() => onOpenPresetInStudio(inferPresetPatchFromScan(scanText, scanReport))}
                      >
                        <span>{c.scannerSection.transferCta}</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="landing-scan-empty">
                    <FileCheck2 size={34} style={{ color: 'var(--cyan)' }} />
                    <div style={{ fontWeight: 700, fontSize: 16 }}>{c.scannerSection.emptyTitle}</div>
                    <p style={{ color: 'var(--ink2)', fontSize: 14, lineHeight: '21px', maxWidth: 420 }}>
                      {c.scannerSection.emptyDesc}
                    </p>
                    <button type="button" className="btn btn-primary mkt-btn" onClick={handleRunEmbeddedScan}>
                      <span>{c.scannerSection.emptyCta}</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* 6. 3-STEP WORKFLOW + VISUAL SCHEMATICS + DELIVERABLES */}
        <section id="nasil-calisir" className="landing-section">
          <div className="landing-container">
            <div className="mkt-section-header mkt-section-header-split">
              <div>
                <div className="mkt-eyebrow">{c.workflowSection.eyebrow}</div>
                <h2>{c.workflowSection.title}</h2>
                <p className="mkt-section-sub">{c.workflowSection.subtitle}</p>
              </div>
              <button
                type="button"
                className="btn btn-secondary mkt-btn mkt-btn-sm"
                onClick={() => onEnterStudio('studio')}
              >
                <span>{c.workflowSection.inspectStudioCta}</span>
              </button>
            </div>

            <div className="mkt-steps-grid">
              {c.workflowSection.steps.map((st) => (
                <div key={st.step} className="mkt-step-card">
                  <div className="mkt-step-top">
                    <span className="mkt-step-num">{st.step}</span>
                    <span className="pill accent">{st.badge}</span>
                  </div>
                  <h3>{st.title}</h3>
                  <p>{st.desc}</p>
                </div>
              ))}
            </div>

            <div className="pipeline-visuals-grid">
              <div className="landing-visual-card">
                <div className="landing-visual-img-wrap">
                  <img
                    src="/images/pipeline-cad-schematic.svg"
                    alt={
                      lang === 'tr'
                        ? 'Endüstriyel makine CAD ve hijyenik bölge şeması'
                        : 'Industrial machine CAD and hygienic zone engineering diagram'
                    }
                  />
                </div>
                <div className="landing-visual-caption">
                  <span className="pill cyan">{c.workflowSection.visualLeftBadge}</span>
                  <span>{c.workflowSection.visualLeftMeta}</span>
                </div>
              </div>

              <div className="landing-visual-card">
                <div className="landing-visual-img-wrap">
                  <img
                    src="/images/dpp-ce-nameplate-seal.svg"
                    alt={
                      lang === 'tr'
                        ? 'Dijital Ürün Pasaportu QR CE tip etiketi'
                        : 'Digital Product Passport QR CE nameplate label'
                    }
                  />
                </div>
                <div className="landing-visual-caption">
                  <span className="pill ok">{c.workflowSection.visualRightBadge}</span>
                  <span>{c.workflowSection.visualRightMeta}</span>
                </div>
              </div>
            </div>

            <div className="mkt-deliverables-box">
              <div className="mkt-deliverables-head">
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <PackageCheck size={20} style={{ color: 'var(--ok)' }} />
                  <div>
                    <strong style={{ fontSize: 16 }}>{c.workflowSection.deliverablesHeading}</strong>
                    <div style={{ fontSize: 13.5, color: 'var(--ink2)' }}>{c.workflowSection.deliverablesSub}</div>
                  </div>
                </div>
                <span className="pill ok">{c.workflowSection.deliverablesBadge}</span>
              </div>
              <div className="mkt-deliverables-grid">
                {c.workflowSection.deliverables.map((item) => (
                  <div key={item.title} className="mkt-deliverable-item">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                      <span className="mkt-deliverable-title">{item.title}</span>
                    </div>
                    <div className="mkt-deliverable-desc">{item.desc}</div>
                    <div>
                      <span className="pill cyan">{item.tag}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* 7. COMPARISON & COMPACT 2026-2029 REGULATORY DEADLINES */}
        <section id="karsilastirma" className="landing-section landing-section-alt">
          <div className="landing-container">
            <div className="mkt-section-header">
              <div className="mkt-eyebrow">{c.comparisonSection.eyebrow}</div>
              <h2>{c.comparisonSection.title}</h2>
              <p className="mkt-section-sub">{c.comparisonSection.subtitle}</p>
            </div>

            <div className="mkt-card" style={{ padding: 0, overflow: 'hidden' }}>
              <div className="comparison-table-wrap">
                <table className="comparison-table">
                  <thead>
                    <tr>
                      <th>{c.comparisonSection.headers.criterion}</th>
                      <th>{c.comparisonSection.headers.llm}</th>
                      <th>{c.comparisonSection.headers.word}</th>
                      <th className="col-highlight">{c.comparisonSection.headers.isohaccp}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {c.comparisonSection.rows.map((row) => (
                      <tr key={row.criterion}>
                        <td className="criterion-cell">{row.criterion}</td>
                        <td className="muted-cell">
                          <span className="cmp-badge danger">
                            <XCircle size={13} />
                            <span>{c.comparisonSection.badges.risky}</span>
                          </span>
                          <div>{row.llm}</div>
                        </td>
                        <td className="muted-cell">
                          <span className="cmp-badge warn">
                            <AlertTriangle size={13} />
                            <span>{c.comparisonSection.badges.manual}</span>
                          </span>
                          <div>{row.wordQms}</div>
                        </td>
                        <td className="col-highlight">
                          <span className="cmp-badge ok">
                            <CheckCircle2 size={13} />
                            <span>{c.comparisonSection.badges.verified}</span>
                          </span>
                          <div>{row.compiler}</div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div style={{ marginTop: 48 }}>
              <div className="mkt-section-header" style={{ marginBottom: 18 }}>
                <div className="mkt-eyebrow" style={{ color: 'var(--warn)' }}>
                  {c.deadlinesSection.eyebrow}
                </div>
                <h2 style={{ fontSize: 'clamp(22px, 2.2vw, 28px)' }}>{c.deadlinesSection.title}</h2>
                <p className="mkt-section-sub">{c.deadlinesSection.subtitle}</p>
              </div>

              <div className="mkt-deadlines-grid">
                {c.deadlinesSection.cards.map((card) => (
                  <div key={card.title} className="mkt-deadline-card">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                      <span className={`pill ${card.tone}`}>{card.countdownBadge}</span>
                    </div>
                    <div className="mono-label">{card.dateLabel}</div>
                    <h3>{card.title}</h3>
                    <p>{card.desc}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* 8. ENTERPRISE TRUST PILLARS */}
        <section id="guvenlik" className="landing-section">
          <div className="landing-container">
            <div className="mkt-section-header">
              <div className="mkt-eyebrow">{c.trustSection.eyebrow}</div>
              <h2>{c.trustSection.title}</h2>
              <p className="mkt-section-sub">{c.trustSection.subtitle}</p>
            </div>

            <div className="mkt-trust-grid">
              {c.trustSection.pillars.map((pillar) => (
                <div key={pillar.title} className="mkt-trust-card">
                  <div>
                    <span className="pill ok">{pillar.badge}</span>
                  </div>
                  <h3>{pillar.title}</h3>
                  <p>{pillar.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 9. INTERACTIVE ROI CALCULATOR & TRANSPARENT PRICING */}
        <section id="fiyatlandirma" className="landing-section landing-section-alt">
          <div className="landing-container">
            <div className="mkt-section-header mkt-section-header-split">
              <div>
                <div className="mkt-eyebrow" style={{ color: 'var(--ok)' }}>
                  {c.pricingSection.eyebrow}
                </div>
                <h2>{c.pricingSection.title}</h2>
                <p className="mkt-section-sub">{c.pricingSection.subtitle}</p>
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                <button type="button" className="btn btn-secondary mkt-btn mkt-btn-sm" onClick={handleDownloadRoiQuote}>
                  <FileCheck2 size={14} />
                  <span>{c.pricingSection.downloadQuoteBtn}</span>
                </button>
                <span className="pill accent">{c.pricingSection.singleCreditPill}</span>
              </div>
            </div>

            <div className="roi-box">
              <div className="roi-controls">
                <div className="roi-slider-block">
                  <div className="roi-slider-head">
                    <label htmlFor="roi-files" className="mkt-readout-label" style={{ marginBottom: 0 }}>
                      {c.pricingSection.roiMonthlyFilesLabel}
                    </label>
                    <strong style={{ color: 'var(--cyan)', fontSize: 15 }}>
                      {monthlyFiles} {c.pricingSection.roiMonthlyFilesUnit}
                    </strong>
                  </div>
                  <input
                    id="roi-files"
                    type="range"
                    min={1}
                    max={20}
                    step={1}
                    value={monthlyFiles}
                    onChange={(e) => setMonthlyFiles(Number(e.target.value))}
                  />
                </div>

                <div className="roi-slider-block">
                  <div className="roi-slider-head">
                    <label htmlFor="roi-cost" className="mkt-readout-label" style={{ marginBottom: 0 }}>
                      {c.pricingSection.roiConsultantCostLabel}
                    </label>
                    <strong style={{ color: 'var(--warn)', fontSize: 15 }}>
                      ${consultantCostUsd} {c.pricingSection.roiConsultantCostUnit}
                    </strong>
                  </div>
                  <input
                    id="roi-cost"
                    type="range"
                    min={300}
                    max={1500}
                    step={50}
                    value={consultantCostUsd}
                    onChange={(e) => setConsultantCostUsd(Number(e.target.value))}
                  />
                </div>
              </div>

              <div className="roi-metrics">
                <div className="roi-metric-card">
                  <div className="mkt-readout-label">{c.pricingSection.roiMonthlySavingsLabel}</div>
                  <div className="roi-metric-val" style={{ color: 'var(--ok)' }}>
                    ${monthlyNetSavings.toLocaleString('en-US')}
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--ink2)' }}>
                    {c.pricingSection.roiAfterPlanLabel} (${recommendedMonthlyPlanCost}/mo)
                  </div>
                </div>
                <div className="roi-metric-card">
                  <div className="mkt-readout-label">{c.pricingSection.roiAnnualSavingsLabel}</div>
                  <div className="roi-metric-val" style={{ color: 'var(--cyan)' }}>
                    ${annualNetSavings.toLocaleString('en-US')}
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--ink2)' }}>
                    {c.pricingSection.roiCurrentSpendLabel}: ${(currentMonthlySpend * 12).toLocaleString('en-US')}/yr
                  </div>
                </div>
                <div className="roi-metric-card">
                  <div className="mkt-readout-label">{c.pricingSection.roiHoursSavedLabel}</div>
                  <div className="roi-metric-val">
                    {hoursSavedPerMonth} {c.pricingSection.roiHoursUnit}
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--ink2)' }}>{c.pricingSection.roiHoursPerFileNote}</div>
                </div>
              </div>
            </div>

            <div className="pricing-grid">
              {c.pricingSection.plans.map((plan) => (
                <div key={plan.id} className={`pricing-card ${plan.featured ? 'pricing-card-featured' : ''}`}>
                  <div>
                    <div className="pricing-tier-head">
                      <span className="mono-label" style={plan.featured ? { color: 'var(--cyan)' } : undefined}>
                        {plan.eyebrow}
                      </span>
                      <span className={`pill ${plan.featured ? 'ok' : plan.id === 'enterprise' ? 'cyan' : ''}`}>
                        {plan.badge}
                      </span>
                    </div>
                    <h3>{plan.name}</h3>
                    <div className="pricing-price">
                      <span className="pricing-amount">{plan.price}</span>
                      <span style={{ fontSize: 13, color: 'var(--ink2)' }}>{plan.period}</span>
                    </div>
                    <p className="pricing-desc">{plan.desc}</p>
                    <ul className="pricing-features">
                      {plan.features.map((feat) => (
                        <li key={feat}>
                          <CheckCircle2 size={15} style={{ color: 'var(--ok)' }} />
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <button
                      type="button"
                      className={`btn mkt-btn ${plan.featured ? 'btn-primary' : plan.id === 'enterprise' ? 'btn-cyan' : 'btn-secondary'}`}
                      onClick={() => onEnterStudio(plan.id === 'free' ? 'scanner' : 'billing')}
                    >
                      <span>{plan.primaryCta}</span>
                    </button>
                    {plan.secondaryCta ? (
                      <button
                        type="button"
                        className="btn btn-secondary mkt-btn"
                        onClick={() => {
                          setDemoSuccess(null);
                          setDemoError(null);
                          setShowDemoModal(true);
                        }}
                      >
                        <Calendar size={14} />
                        <span>{plan.secondaryCta}</span>
                      </button>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 10. CLOSING HIGH-CONTRAST CONVERSION BANNER */}
        <section className="landing-section">
          <div className="landing-container">
            <div className="mkt-closing-banner">
              <div>
                <div className="mkt-eyebrow">
                  <Sparkles size={13} style={{ verticalAlign: 'middle', marginRight: 6 }} />
                  {c.closingBanner.eyebrow}
                </div>
                <h2>{c.closingBanner.title}</h2>
                <p>{c.closingBanner.subtitle}</p>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
                <button
                  type="button"
                  className="btn btn-primary mkt-btn mkt-btn-lg"
                  onClick={() => onEnterStudio('studio')}
                >
                  <span>{c.closingBanner.primaryCta}</span>
                </button>
                <button
                  type="button"
                  className="btn btn-secondary mkt-btn mkt-btn-lg"
                  onClick={() => {
                    setDemoSuccess(null);
                    setDemoError(null);
                    setShowDemoModal(true);
                  }}
                >
                  <span>{c.closingBanner.secondaryCta}</span>
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* 11. FOCUSED BUYER FAQ ACCORDION */}
        <section id="sss" className="landing-section landing-section-alt">
          <div className="landing-container">
            <div className="mkt-section-header mkt-section-header-split">
              <div>
                <div className="mkt-eyebrow">{c.faqSection.eyebrow}</div>
                <h2>{c.faqSection.title}</h2>
                <p className="mkt-section-sub">{c.faqSection.subtitle}</p>
              </div>
              <span className="pill">
                {c.faqSection.items.length} {c.faqSection.countLabel}
              </span>
            </div>

            <div className="faq-list">
              {c.faqSection.items.map((item, idx) => {
                const isOpen = openFaqIndex === idx;
                return (
                  <div key={item.q} className={`faq-item ${isOpen ? 'is-open' : ''}`}>
                    <button
                      type="button"
                      className="faq-trigger"
                      aria-expanded={isOpen}
                      onClick={() => setOpenFaqIndex((prev) => (prev === idx ? null : idx))}
                    >
                      <span className="faq-q-wrap">
                        <span className="faq-num">0{idx + 1}</span>
                        <span className="faq-question">{item.q}</span>
                      </span>
                      <ChevronDown size={17} className={`faq-chevron ${isOpen ? 'rotated' : ''}`} />
                    </button>
                    {isOpen ? (
                      <div className="faq-answer">
                        <p>{item.a}</p>
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </main>

      {/* 12. CALM EXECUTIVE FOOTER */}
      <footer className="landing-footer">
        <div className="landing-container landing-footer-inner">
          <div className="landing-footer-top">
            <div>
              <div style={{ marginBottom: 12 }}>
                <BrandLogo subtitle={c.brandSubtitle} />
              </div>
              <p className="landing-footer-notice">{c.footer.notice}</p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 14 }}>
                <button type="button" className="btn btn-secondary mkt-btn mkt-btn-sm" onClick={() => onOpenLegal?.('kvkk')}>
                  {c.footer.legalLinks.kvkk}
                </button>
                <button type="button" className="btn btn-secondary mkt-btn mkt-btn-sm" onClick={() => onOpenLegal?.('dpa')}>
                  {c.footer.legalLinks.dpa}
                </button>
                <button type="button" className="btn btn-secondary mkt-btn mkt-btn-sm" onClick={() => onOpenLegal?.('msa-sla')}>
                  {c.footer.legalLinks.msa}
                </button>
                <button type="button" className="btn btn-secondary mkt-btn mkt-btn-sm" onClick={() => onOpenLegal?.('privacy')}>
                  {c.footer.legalLinks.privacy}
                </button>
                <button type="button" className="btn btn-secondary mkt-btn mkt-btn-sm" onClick={() => onOpenLegal?.('etk')}>
                  {c.footer.legalLinks.etk}
                </button>
                <button type="button" className="btn btn-cyan mkt-btn mkt-btn-sm" onClick={() => onOpenStatus?.()}>
                  <Activity size={13} />
                  <span>{c.footer.legalLinks.status}</span>
                </button>
              </div>
            </div>

            <div>
              <div className="mkt-eyebrow" style={{ marginBottom: 10 }}>
                {c.footer.quickTitle}
              </div>
              <div className="landing-footer-links">
                <button type="button" className="btn btn-secondary mkt-btn mkt-btn-sm" onClick={() => onEnterStudio('dashboard')}>
                  <span>{c.footer.quickLinks.dashboard}</span>
                  <ArrowRight size={13} />
                </button>
                <button type="button" className="btn btn-secondary mkt-btn mkt-btn-sm" onClick={() => onEnterStudio('scanner')}>
                  <span>{c.footer.quickLinks.scanner}</span>
                  <ArrowRight size={13} />
                </button>
                <button type="button" className="btn btn-primary mkt-btn mkt-btn-sm" onClick={() => onEnterStudio('studio')}>
                  <span>{c.footer.quickLinks.studio}</span>
                  <ArrowRight size={13} />
                </button>
                <button type="button" className="btn btn-secondary mkt-btn mkt-btn-sm" onClick={() => onEnterStudio('ledger')}>
                  <span>{c.footer.quickLinks.ledger}</span>
                  <ArrowRight size={13} />
                </button>
              </div>
            </div>
          </div>

          <div className="landing-footer-bottom">
            <span>© {new Date().getFullYear()} ISOHACCP Industrial Compliance Suite</span>
            <span>{c.footer.bottomRight}</span>
          </div>
        </div>
      </footer>

      {/* DEMO REQUEST MODAL */}
      {showDemoModal ? (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={c.demoModal.title}
        >
          <div className="modal-card" style={{ maxWidth: 480 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <div>
                <div className="mkt-eyebrow" style={{ marginBottom: 2 }}>
                  {c.demoModal.eyebrow}
                </div>
                <h3>{c.demoModal.title}</h3>
              </div>
              <button
                type="button"
                className="btn btn-secondary mkt-btn mkt-btn-sm"
                onClick={() => setShowDemoModal(false)}
                aria-label={c.demoModal.closeBtn}
              >
                <X size={14} />
              </button>
            </div>

            <form onSubmit={handleSubmitDemo} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <span className="mkt-readout-label" style={{ marginBottom: 0 }}>
                  {c.demoModal.emailLabel}
                </span>
                <input
                  type="email"
                  className="input-control"
                  required
                  value={demoEmail}
                  onChange={(e) => setDemoEmail(e.target.value)}
                  placeholder="muhendislik@firma.com.tr"
                />
              </label>
              <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <span className="mkt-readout-label" style={{ marginBottom: 0 }}>
                  {c.demoModal.companyLabel}
                </span>
                <input
                  type="text"
                  className="input-control"
                  value={demoCompany}
                  onChange={(e) => setDemoCompany(e.target.value)}
                  placeholder="Anadolu Makine San. A.Ş."
                />
              </label>
              <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <span className="mkt-readout-label" style={{ marginBottom: 0 }}>
                  {c.demoModal.phoneLabel}
                </span>
                <input
                  type="tel"
                  className="input-control"
                  value={demoPhone}
                  onChange={(e) => setDemoPhone(e.target.value)}
                  placeholder="+90 212 000 00 00"
                />
              </label>
              <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <span className="mkt-readout-label" style={{ marginBottom: 0 }}>
                  {c.demoModal.notesLabel}
                </span>
                <textarea
                  className="input-control"
                  rows={3}
                  value={demoNotes}
                  onChange={(e) => setDemoNotes(e.target.value)}
                  placeholder={c.demoModal.notesPlaceholder}
                />
              </label>

              {demoError ? (
                <div className="pill danger" style={{ padding: '6px 10px' }}>
                  {demoError}
                </div>
              ) : null}
              {demoSuccess ? (
                <div className="pill ok" style={{ padding: '8px 10px' }}>
                  {demoSuccess}
                </div>
              ) : null}

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 6 }}>
                <button
                  type="button"
                  className="btn btn-secondary mkt-btn mkt-btn-sm"
                  onClick={() => setShowDemoModal(false)}
                >
                  {c.demoModal.closeBtn}
                </button>
                <button type="submit" className="btn btn-primary mkt-btn mkt-btn-sm" disabled={demoSubmitting}>
                  {demoSubmitting ? c.demoModal.submittingBtn : c.demoModal.submitBtn}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
