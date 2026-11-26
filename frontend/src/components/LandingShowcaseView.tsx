import { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertOctagon,
  AlertTriangle,
  ArrowRight,
  Box,
  Calendar,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  Cpu,
  CreditCard,
  Database,
  FileCheck2,
  FileCode2,
  FileUp,
  Globe,
  Lock,
  LogIn,
  Moon,
  PackageCheck,
  RotateCcw,
  Scale,
  ScanSearch,
  ShieldAlert,
  ShieldCheck,
  Sun,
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
  GLOBAL_CERTIFICATION_COVERAGE_CATALOG,
  RULE_PACK_V2026_11,
  SUPERSEDED_STANDARDS_REGISTRY
} from '@isohaccp/rule-packs';
import { apiClient, type TenantProfile } from '../api/client';
import { DEFAULT_PRODUCT_PRESET, SAMPLE_LEGACY_FLAWED_DOC_TEXT } from '../samples/industrialSamples';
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
  label: string;
  subtitle: string;
  badge: string;
  vector: ProductParameterVector;
}

const MACHINE_PRESETS: MachinePresetOption[] = [
  {
    id: 'cnc',
    code: 'CNC-5AX-PRO',
    label: 'CNC İşleme (EN ISO 16090-1)',
    subtitle: '400V AC · Polikarbonat Kabin · STO/SLS · Wi-Fi 6 / CRA',
    badge: 'CNC · C-TİPİ',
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
    label: 'Plastik Enjeksiyon (EN ISO 20430)',
    subtitle: 'PL e Kalıp Kapısı · 240°C Kovan · Nozul Sıçrama Siperi',
    badge: 'ENJEKSİYON · PL e',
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
    label: 'Paketleme Hattı (EN 415-1 / 10)',
    subtitle: 'Isıtmalı Çene · Film Nip Koruması · EN ISO 13857 Tünel',
    badge: 'PAKETLEME · C-TİPİ',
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
    label: 'Konveyör (EN 619:2022)',
    subtitle: 'Tambur Nip Koruması · İpli Acil Stop · Hat Transfer',
    badge: 'KONVEYÖR · C-TİPİ',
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
    label: 'Gıda Hattı (EN 453/454/1672)',
    subtitle: 'Ra ≤ 0.8 µm · CIP · NSF H1 · HACCP CCP · IP66/69K',
    badge: 'HACCP + GIDA',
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

interface ComparisonRow {
  criterion: string;
  llm: string;
  wordQms: string;
  compiler: string;
}

const COMPARISON_ROWS: ComparisonRow[] = [
  {
    criterion: 'Halüsinasyon Riski',
    llm: 'Yüksek — Uydurma EN madde numarası ve tutarsız yasal atıf üretir.',
    wordQms: 'Manuel Kopyala-Yapıştır — Eski revizyonlar fark edilmeden dosyada kalır.',
    compiler: `0.00% Deterministik — ${RULE_PACK_V2026_11.ruleCount} deterministik mevzuat kuralı aynı girdide aynı SHA-256 çıktısını üretir.`
  },
  {
    criterion: 'Mülga Direktif Engeli (2006/42/EC → (EU) 2023/1230)',
    llm: 'Tarihe göre ayrım yapmaz; yürürlükten kalkacak 2006/42/EC ve LVD’yi DoC’ye yazar.',
    wordQms: 'Şablona bağlıdır; piyasa tarihine göre otomatik direktif dışlaması yapmaz.',
    compiler: 'Karşılıklı Dışlama Karar Motoru — 2027-01-20 sonrası 2006/42/EC’yi ve Makine+LVD çakışmasını bloklar.'
  },
  {
    criterion: 'Birim / SI Dönüşümü & BOM Ayrıştırma',
    llm: 'PSI / Bar veya kW / HP dönüşümünde tutarsızlık ve bağlam penceresi kaybı yaşar.',
    wordQms: 'Excel sütunları elle kontrol edilir; hata gümrük denetiminde ortaya çıkar.',
    compiler: 'Web Worker SI Normalizasyonu — CSV/XLSX BOM otomatik olarak Bar, °C, Vac, Vdc birimlerine çevrilir.'
  },
  {
    criterion: '3D CAD & Gümrük QR DPP',
    llm: 'Metin tabanlıdır; 3D hijyenik bölge veya vektörel CE tip etiketi üretemez.',
    wordQms: 'Statik bitmap görseller; (EU) 2023/1230 §1.7.3 QR pasaport ve SBOM üretmez.',
    compiler: 'WebGL 3D Dijital İkiz + SVG QR Tip Etiketi + CycloneDX 1.5 SBOM tek pakette derlenir.'
  },
  {
    criterion: 'Air-Gapped (İnternetsiz) Çalışma',
    llm: 'Bulut API bağımlıdır; fabrika Ar-Ge BOM verisini dış sunucuya gönderir.',
    wordQms: 'Yerel çalışır ancak merkezi kural güncelliği ve hash defteri yoktur.',
    compiler: 'Rust Tauri 2.0 + Yerel SQLite WAL ile %100 internetsiz savunma ve sanayi modunda çalışır.'
  },
  {
    criterion: 'SHA-256 Adli Kanıt Zinciri',
    llm: 'İzlenebilir denetim izi veya değiştirilemez imza kaydı oluşturmaz.',
    wordQms: 'Dosya adında “son_v3_final.docx” karmaşası; adli bütünlük kanıtı yoktur.',
    compiler: 'PostgreSQL RLS + TBK m.115 Clickwrap + SHA-256 zincirli kamu doğrulama defteri.'
  },
  {
    criterion: 'OJEU Mevzuat Değişim Takibi',
    llm: 'Yeni AB Resmi Gazete baskılarından habersizdir; eski taslakları işaretlemez.',
    wordQms: 'Hangi müşteri dosyasının mülga standartta kaldığı manuel aranır.',
    compiler: 'OJEU Sync Kuyruğu + Staff onaylı sürüm yükseltme ve eski taslaklarda otomatik needs_review bayrağı.'
  },
  {
    criterion: 'Tedarikçi PDF Kanıt Kapatma (/05_Kanitlar)',
    llm: 'Gerçek laboratuvar test raporlarını kilitleyemez ve ZIP klasörüne mühürlemez.',
    wordQms: 'E-postada kaybolan PDF ekleri; kilit kapanma oranı (%) ölçülemez.',
    compiler: 'Tek kullanımlık /upload-evidence/:token portalı, canlı Hazırlık % ve /05_Kanitlar/ PDF arşivi.'
  }
];

const PIPELINE_STAGES = [
  {
    step: '01',
    title: 'BOM & C-Tipi Parametre Normalizasyonu',
    desc: 'CSV/XLSX ürün ağacı ve Makine Alt Sınıfı (C-Tipi) parametreleri Web Worker üzerinden SI birimlerine ve EN C-tipi sınıfa normalize edilir.',
    spec: 'SCHEMA + C-TYPE + SI'
  },
  {
    step: '02',
    title: 'Karşılıklı Dışlama & OJEU Karar Motoru',
    desc: '2006/42/EC ↔ (EU) 2023/1230, Makine ↔ LVD ve RED ↔ EMC çakışmaları çözülür; OJEU mevzuat fark motoru onaylı revizyonları takip eder.',
    spec: 'MUTUAL EXCLUSION'
  },
  {
    step: '03',
    title: '5 Mühendislik Hesaplayıcı + C-Tipi Risk',
    desc: 'EN ISO 12100 + C-tipi ön-tanımlı tehlike matrisi (CNC/Paketleme/Enjeksiyon/Konveyör/Gıda), EN ISO 13849 PLr, PED, HACCP ve ISO 9001:2026.',
    spec: '5 CALCS + 15 C-HAZARDS'
  },
  {
    step: '04',
    title: '6 Katmanlı Gümrük & /05_Kanitlar Kasası',
    desc: 'Tek pakette .docx, 4 katmanlı .pdf, QR nameplate.svg, CycloneDX 1.5 SBOM, /05_Kanitlar/*.pdf test raporları ve SHA-256 .zip arşivi.',
    spec: '6-LAYER EXPORT VAULT'
  }
];

const EXPORT_ARTIFACTS = [
  { file: 'teknik-dosya-doc.docx', desc: 'Çift dilli AB Uygunluk Beyanı & C-Tipi EN ISO 12100/13849 Teknik Dosya' },
  { file: 'muhurlu-rapor.pdf', desc: '4 katmanlı hukuki filigran + XMP/SHA-256 + Evidence Lock durum özeti' },
  { file: 'nameplate.svg', desc: '(EU) 2023/1230 §1.7.3 uyumlu vektörel CE Tip Etiketi & Gümrük QR' },
  { file: 'sbom-cyclonedx-1.5.json', desc: '(EU) 2024/2847 CRA & RED EN 18031 yazılım bileşen listesi' },
  { file: '05_Kanitlar/*.pdf', desc: 'Doğrudan veya tedarikçi portalından yüklenen gerçek PDF test raporları' },
  { file: 'gumruk-paketi.zip', desc: 'SHA-256 manifestosu + gerçek PDF kanıtlarıyla mühürlenmiş .zip arşivi' }
];

const FAQ_ITEMS = [
  {
    q: '20 Ocak 2027’de yürürlüğe girecek (EU) 2023/1230 Makine Tüzüğü için ne değişiyor?',
    a: '20 Ocak 2027 itibarıyla 2006/42/EC Makine Direktifi tamamen yürürlükten kalkar ve geçiş süresi olmaksızın (EU) 2023/1230 Tüzüğü zorunlu hale gelir. Dijital talimatlar, yapay zeka/yazılım emniyeti, siber dayanıklılık ve yeni Ek I (eski Ek IV) yüksek riskli makine sınıflandırması zorunludur. Derleyicimiz piyasaya arz tarihini kontrol ederek 2027-01-20 ve sonrası için 2006/42/EC kullanımını otomatik engeller.'
  },
  {
    q: 'Makine + LVD ve RED + EMC direktifleri neden aynı anda AB Uygunluk Beyanında (DoC) yer alamaz?',
    a: '(EU) 2023/1230 Ek III §1.5.1 (ve 2006/42/EC Ek I §1.5.1) uyarınca makinelerin elektriksel emniyet hedefleri Makine mevzuatı tarafından absorbe edilir; bu yüzden 2014/35/EU (LVD) DoC üzerinde yazılamaz, Teknik Dosyada EN 60204-1 uygulanır. Benzer şekilde dahili Wi-Fi/BLE modülü olan ekipmanlarda 2014/53/EU (RED) Madde 3.1(a)/(b) gereği LVD ve EMC DoC’den dışlanır. Decision DAG bu çakışmaları yasal maddeleriyle birlikte engeller.'
  },
  {
    q: 'Neden yapay zeka (LLM / ChatGPT) yerine Deterministik Kural Motoru kullanıyorsunuz?',
    a: `Olasılıksal dil modelleri standart numaralarını (ör. mülga EN 954-1, EN 1050, EN 60950-1) uydurabilir veya aynı makine için her seferinde farklı sonuç üretebilir. ISOHACCP Compliance Compiler sıfır LLM tokeni kullanır; katı şema doğrulama + ${RULE_PACK_V2026_11.ruleCount} deterministik kural düğümü sayesinde aynı girdi vektörü daima matematiksel olarak birebir aynı mevzuat kararını ve SHA-256 hash özetini verir.`
  },
  {
    q: 'Tek kullanımlık tedarikçi PDF linki (/upload-evidence/:token) nasıl çalışır ve hukuki sorumluluk kime aittir?',
    a: 'Stüdyodaki her [TEST_RAPORU_GEREKLİ] ve [SERTİFİKA_GEREKLİ] kilidi için doğrudan PDF yükleyebilir ya da akredite laboratuvar/tedarikçiye tek kullanımlık kriptografik yükleme linki gönderebilirsiniz. Yüklenen PDF dosyasının SHA-256 özeti kalıcı Adli Denetim Zincirine bağlanır, "Piyasaya Arz Hazırlığı %" canlı güncellenir ve belge .zip paketindeki /05_Kanitlar/ klasörüne eklenir. Clickwrap beyanımız gereği yüklenen raporların teknik doğruluğu ve akreditasyon sorumluluğu münhasıran müşteriye (imalatçıya) aittir.'
  },
  {
    q: 'OJEU Değişim İzleyicisi eski standart baskılarını otomatik canlıya mı alır?',
    a: 'Hayır. Güvenlik ve hukuki tutarlılık gereği OJEU tarama sonuçları doğrudan canlı kural motorunu değiştirmez; izole Operasyon Konsolundaki "Mevzuat Güncelleme Kuyruğu" ekranında listelenir. Yetkili denetim onayı verildiğinde Kural Paketi sürümü yükseltilir ve etkilenen eski müşteri taslaklarında otomatik "Mevzuat İncelemesi Gerekli" uyarı bayrağı yanar.'
  },
  {
    q: 'Hangi C-Tipi makine kategorileri için ön-tanımlı EN ISO 12100 risk matrisi ve 3D dijital ikiz mevcut?',
    a: 'V5.1 Kütüphanesiyle CNC / Takım Tezgahları (EN ISO 16090-1), Paketleme Makineleri (EN 415 serisi), Plastik Enjeksiyon (EN ISO 20430), Konveyörler (EN 619) ve Gıda İşleme Hatları (EN 453 / EN 454 / EN 1672-2) için Makine Alt Sınıfı (C-Tipi) seçildiği anda 3D WebGL mekanik alt montajları ve DOCX EN ISO 12100 risk tablosu satırları deterministik olarak otomatik detaylanır.'
  },
  {
    q: 'Air-Gapped (internetsiz) Rust Tauri 2.0 modu nasıl çalışır?',
    a: `Savunma sanayi, otomotiv ana sanayi ve gizli Ar-Ge tesisleri için geliştirilen masaüstü Tauri 2.0 + yerel SQLite WAL modunda tüm BOM ayrıştırma, 3D CAD rendering, Ed25519 imzalı ${RULE_PACK_V2026_11.ruleCount} deterministik kural ve 6 katmanlı arşiv üretimi tamamen kullanıcının yerel makinesinde çalışır; hiçbir teknik veri dış ağa çıkmaz.`
  },
  {
    q: 'Platform Onaylanmış Kuruluş (Notified Body) yerine geçer mi?',
    a: 'Hayır. Platformumuz 7223 sayılı Ürün Güvenliği ve Teknik Düzenlemeler Kanunu ile (EU) 2023/1230 kapsamında imalatçının kendi iç teknik dosya hazırlık ve uygunluk ön taslak derleme sürecini deterministik hale getiren mühendislik aracıdır. PED Cat III/IV veya Ek I yüksek risk durumlarında zorunlu Onaylanmış Kuruluş kilidi (Evidence Lock) açar ve nihai hukuki sorumluluk TBK m.115–116 çerçevesinde clickwrap imzacısı tacire aittir.'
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

function HealthGaugeSvg({ score }: { score: number }) {
  const clamped = Math.max(0, Math.min(100, score));
  const r = 38;
  const circ = 2 * Math.PI * r;
  const offset = circ - (clamped / 100) * circ;
  const stroke = clamped >= 75 ? 'var(--ok)' : clamped >= 50 ? 'var(--warn)' : 'var(--danger)';

  return (
    <svg width="96" height="96" viewBox="0 0 96 96" role="img" aria-label={`Uyumluluk Sağlık Skoru ${clamped}`}>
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
        fontFamily="Google Sans Code, monospace"
        fontSize="9"
        fill="var(--mute)"
      >
        / 100 SKOR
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

  async function handleSubmitDemo(e: React.FormEvent) {
    e.preventDefault();
    if (!demoEmail.trim()) {
      setDemoError(lang === 'tr' ? 'Lütfen kurumsal e-posta adresinizi girin.' : 'Please enter your work email.');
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
          ? `Demo talebiniz kaydedildi (Referans: ${res.leadId.slice(0, 8)}). Çözüm mühendisi ekibimiz en kısa sürede dönüş yapacaktır.`
          : `Demo request captured (Ref: ${res.leadId.slice(0, 8)}). Our solutions engineering team will follow up shortly.`
      );
      setDemoEmail('');
      setDemoCompany('');
      setDemoPhone('');
      setDemoNotes('');
    } catch (err) {
      setDemoError(err instanceof Error ? err.message : 'Talep kaydedilemedi.');
    } finally {
      setDemoSubmitting(false);
    }
  }

  const selectedPreset = useMemo(
    () => MACHINE_PRESETS.find((p) => p.id === selectedPresetId) ?? MACHINE_PRESETS[0],
    [selectedPresetId]
  );

  // Real deterministic in-browser DAG compilation (zero mock data)
  const compiledDag: DagCompilationResult = useMemo(() => {
    return compileComplianceDag(
      selectedPreset.vector,
      RULE_PACK_V2026_11.rules,
      RULE_PACK_V2026_11.version,
      RULE_PACK_V2026_11.sha256
    );
  }, [selectedPreset]);

  const machineryDaysLeft = computeDaysRemaining('2027-01-20T00:00:00Z', nowMs);
  const iso9001DaysLeft = computeDaysRemaining('2029-09-30T00:00:00Z', nowMs);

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
    const tierName = monthlyFiles <= 4 ? 'Danışman & Başdenetçi Pro ($79/mo)' : 'İhracatçı Fabrika & Enterprise ($249/mo)';
    const html = `<!DOCTYPE html><html lang="${lang}"><head><meta charset="utf-8"/><title>ISOHACCP 1-Page ROI & Commercial Quote</title><style>body{font-family:system-ui,sans-serif;max-width:780px;margin:2rem auto;padding:1.5rem;color:#0f172a;line-height:1.5}h1{margin-bottom:4px}table{width:100%;border-collapse:collapse;margin:1rem 0}th,td{border:1px solid #cbd5e1;padding:10px;text-align:left}th{background:#f1f5f9}.hi{font-size:22px;font-weight:700;color:#059669}@media print{.noprint{display:none}}</style></head><body><h1>ISOHACCP Compliance Compiler V6.0 — ${lang === 'tr' ? '1 Sayfalık ROI & Ticari Teklif Özeti' : '1-Page ROI & Commercial Proposal'}</h1><p>${lang === 'tr' ? 'Oluşturulma' : 'Generated'}: ${new Date().toLocaleDateString(lang === 'tr' ? 'tr-TR' : 'en-US')} · RulePack: ${RULE_PACK_V2026_11.version} (${RULE_PACK_V2026_11.ruleCount} ${lang === 'tr' ? 'kural' : 'rules'})</p><hr/><table><tr><th>${lang === 'tr' ? 'Parametre' : 'Parameter'}</th><th>${lang === 'tr' ? 'Değer' : 'Value'}</th></tr><tr><td>${lang === 'tr' ? 'Aylık Teknik Dosya Hacmi' : 'Monthly Technical Files'}</td><td>${monthlyFiles} / ${lang === 'tr' ? 'ay' : 'mo'}</td></tr><tr><td>${lang === 'tr' ? 'Mevcut Danışmanlık Birim Maliyeti' : 'Current External Cost per File'}</td><td>$${consultantCostUsd} USD</td></tr><tr><td>${lang === 'tr' ? 'Önerilen ISOHACCP Paketi' : 'Recommended Tier'}</td><td><strong>${tierName}</strong></td></tr><tr><td>${lang === 'tr' ? 'Aylık Net Tasarruf' : 'Monthly Net Savings'}</td><td class="hi">$${monthlyNetSavings.toLocaleString('en-US')} USD</td></tr><tr><td>${lang === 'tr' ? 'Yıllık Net Tasarruf' : 'Annual Net Savings'}</td><td class="hi">$${annualNetSavings.toLocaleString('en-US')} USD</td></tr><tr><td>${lang === 'tr' ? 'Kazanılan Mühendislik Saati' : 'Engineering Hours Saved'}</td><td>${hoursSavedPerMonth} ${lang === 'tr' ? 'saat / ay (~20.5 sa/dosya)' : 'hrs / month (~20.5 hrs/file)'}</td></tr></table><p style="font-size:12px;color:#475569">${lang === 'tr' ? 'Not: Türkiye faturalarında +%20 KDV uygulanır; AB geçerli VAT ID sahipleri için 0% Reverse Charge geçerlidir.' : 'Note: 20% KDV applies for Turkey billing entities; 0% Reverse Charge applies for verified EU VAT IDs.'}</p></body></html>`;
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
      setScanError('Lütfen taranacak bir Uygunluk Beyanı veya teknik prosedür metni girin.');
      return;
    }
    setScanning(true);
    setScanError(null);
    const t0 = performance.now();
    try {
      const report = await apiClient.analyzeGapText('landing-ornek-beyan.txt', scanText);
      const elapsed = Math.max(1, Math.round(performance.now() - t0));
      setScanReport(report);
      setScanDurationMs(elapsed);
    } catch (err) {
      setScanError(
        err instanceof Error
          ? `${err.message} — Canlı tarama için backend servisinin (/api/v1/scanner/analyze) aktif olduğundan emin olun.`
          : 'Tarama servisine ulaşılamadı.'
      );
    } finally {
      setScanning(false);
    }
  }

  return (
    <div className="landing-shell">
      {/* a) STICKY TOP MARKETING NAV */}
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
            <BrandLogo subtitle="COMPLIANCE COMPILER V5.1" />
          </a>

          <nav className="landing-nav-links" aria-label={lang === 'tr' ? 'Sayfa İçi Gezinme' : 'In-page Navigation'}>
            <a href="#v5-moduller" onClick={(e) => { e.preventDefault(); scrollToSection('v5-moduller'); }}>
              {lang === 'tr' ? 'V5.1 Modüller' : 'V5.1 Modules'}
            </a>
            <a href="#mimari" onClick={(e) => { e.preventDefault(); scrollToSection('mimari'); }}>
              {lang === 'tr' ? 'Mimari' : 'Architecture'}
            </a>
            <a href="#regulasyon-takvimi" onClick={(e) => { e.preventDefault(); scrollToSection('regulasyon-takvimi'); }}>
              {lang === 'tr' ? 'Takvim' : 'Deadlines'}
            </a>
            <a href="#kapsama-matrisi" onClick={(e) => { e.preventDefault(); scrollToSection('kapsama-matrisi'); }}>
              {lang === 'tr' ? 'Kapsam' : 'Coverage'}
            </a>
            <a href="#karsilastirma" onClick={(e) => { e.preventDefault(); scrollToSection('karsilastirma'); }}>
              {lang === 'tr' ? 'Karşılaştırma' : 'Comparison'}
            </a>
            <a href="#tarayici" onClick={(e) => { e.preventDefault(); scrollToSection('tarayici'); }}>
              {lang === 'tr' ? 'Boşluk Tarayıcı' : 'Gap Scanner'}
            </a>
            <a href="#guvenlik" onClick={(e) => { e.preventDefault(); scrollToSection('guvenlik'); }}>
              {lang === 'tr' ? 'Güvenlik' : 'Security'}
            </a>
            <a href="#fiyatlandirma" onClick={(e) => { e.preventDefault(); scrollToSection('fiyatlandirma'); }}>
              {lang === 'tr' ? 'Fiyatlandırma' : 'Pricing'}
            </a>
            <a href="#sss" onClick={(e) => { e.preventDefault(); scrollToSection('sss'); }}>
              {lang === 'tr' ? 'SSS' : 'FAQ'}
            </a>
          </nav>

          <div className="landing-nav-actions">
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setLang((prev) => (prev === 'tr' ? 'en' : 'tr'))}
              title="Türkçe / English"
              aria-label="Dil Değiştir"
            >
              <Globe size={13} strokeWidth={2} />
              <span>{lang === 'tr' ? 'TR → EN' : 'EN → TR'}</span>
            </button>

            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={onToggleTheme}
              title="Dark CAD Studio / Light Blueprint Paper"
              aria-label="Tema Değiştir"
            >
              {theme === 'dark' ? <Sun size={13} strokeWidth={2} /> : <Moon size={13} strokeWidth={2} />}
              <span>{theme === 'dark' ? 'Dark CAD' : 'Light Paper'}</span>
            </button>

            {tenant ? (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => onEnterStudio('dashboard')}
                title={`${tenant.companyName} (VKN: ${tenant.vkn})`}
              >
                <ShieldCheck size={13} strokeWidth={2} style={{ color: 'var(--ok)' }} />
                <span>{tenant.vkn} · {lang === 'tr' ? 'Komuta Merkezi' : 'Command Center'}</span>
              </button>
            ) : (
              <button type="button" className="btn btn-secondary btn-sm" onClick={onOpenAuth}>
                <LogIn size={13} strokeWidth={2} />
                <span>{lang === 'tr' ? 'Giriş Yap' : 'Sign In'}</span>
              </button>
            )}

            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => onEnterStudio('studio')}
            >
              <span>{lang === 'tr' ? '3D Stüdyoyu Aç →' : 'Open 3D Studio →'}</span>
            </button>
          </div>
        </div>
      </header>

      <main id="top">
        {/* b) SPLIT HERO + LIVE INTERACTIVE 3D CAD DIGITAL TWIN SHOWCASE */}
        <section className="landing-hero">
          <div className="landing-hero-grid">
            <div className="landing-hero-copy">
              <div className="landing-kicker-row">
                <span className="pill ok">
                  <span className="live-dot" />
                  <span>
                    {lang === 'tr'
                      ? `0.00% HALÜSİNASYON · DETERMINİSTİK MEVZUAT MOTORU · ${RULE_PACK_V2026_11.ruleCount} KURAL`
                      : `0.00% HALLUCINATION · DETERMINISTIC COMPLIANCE ENGINE · ${RULE_PACK_V2026_11.ruleCount} RULES`}
                  </span>
                </span>
                <span className="pill cyan">
                  <Activity size={12} />
                  <span>RULEPACK {RULE_PACK_V2026_11.version}</span>
                </span>
              </div>

              <h1 className="landing-headline">
                {lang === 'tr'
                  ? 'Teknik Dosyaları Promptla Değil, Deterministik Motorla Derleyin.'
                  : 'Compile Technical Files with a Deterministic Engine — Not Prompts.'}
              </h1>

              <p className="landing-lead">
                {lang === 'tr' ? (
                  <>
                    İmalatçı ve başdenetçiler için sıfır LLM riskiyle çalışan endüstriyel uyumluluk derleyicisi.{' '}
                    <strong>(EU) 2023/1230 Makine Tüzüğü</strong>, <strong>RED + CRA EN 18031</strong>,{' '}
                    <strong>PED 2014/68/EU</strong>, <strong>HACCP CCP/OPRP</strong> ve{' '}
                    <strong>ISO 9001:2026</strong> teknik dosyalarını canlı 3D dijital ikiz ve SHA-256 kanıt zinciriyle
                    üretin.
                  </>
                ) : (
                  <>
                    Zero-hallucination industrial compliance compiler for OEMs and lead auditors. Generate{' '}
                    <strong>(EU) 2023/1230 Machinery Regulation</strong>, <strong>RED + CRA EN 18031</strong>,{' '}
                    <strong>PED 2014/68/EU</strong>, <strong>HACCP</strong>, and <strong>ISO 9001:2026</strong>{' '}
                    dossiers backed by a live 3D WebGL twin and SHA-256 audit ledger.
                  </>
                )}
              </p>

              <div className="landing-cta-row">
                <button
                  type="button"
                  className="btn btn-primary landing-cta-lg"
                  onClick={() => onEnterStudio('studio')}
                >
                  <Box size={16} />
                  <span>{lang === 'tr' ? '3D Stüdyoyu Aç →' : 'Launch 3D Studio →'}</span>
                </button>
                <button
                  type="button"
                  className="btn btn-cyan landing-cta-lg"
                  onClick={() => scrollToSection('tarayici')}
                >
                  <ScanSearch size={16} />
                  <span>{lang === 'tr' ? 'Ücretsiz Boşluk Tara' : 'Free Gap Scan'}</span>
                </button>
                <button
                  type="button"
                  className="btn btn-secondary landing-cta-lg"
                  onClick={() => { setDemoSuccess(null); setDemoError(null); setShowDemoModal(true); }}
                >
                  <Calendar size={16} />
                  <span>{lang === 'tr' ? 'Kurumsal Demo İste' : 'Request Demo'}</span>
                </button>
              </div>

              <div className="landing-hero-specs">
                <div className="landing-spec-chip">
                  <span className="mono-label">ZORUNLU DÖNÜŞÜM</span>
                  <strong>2006/42/EC → (EU) 2023/1230</strong>
                </div>
                <div className="landing-spec-chip">
                  <span className="mono-label">MÜHENDİSLİK ÇEKİRDEĞİ</span>
                  <strong>ISO 12100 · 13849 PLr · PED · HACCP</strong>
                </div>
                <div className="landing-spec-chip">
                  <span className="mono-label">C-TİPİ + KANIT KİLİDİ</span>
                  <strong>5 Makine Sınıfı + /05_Kanitlar PDF</strong>
                </div>
              </div>
            </div>

            {/* Right: Interactive 5-Preset C-Type 3D CAD Twin + Real In-Browser DAG Compilation */}
            <div className="landing-3d-frame">
              <div className="landing-preset-header">
                <div>
                  <div className="mono-label" style={{ color: 'var(--cyan)' }}>
                    CANLI WEBGL 3D CAD + GERÇEK ZAMANLI DAG DERLEMESİ
                  </div>
                  <div style={{ fontSize: 13.5, fontWeight: 600, marginTop: 2 }}>
                    {selectedPreset.vector.productName} ({selectedPreset.code})
                  </div>
                </div>
                <span className="pill ok">{selectedPreset.badge}</span>
              </div>

              <div className="landing-preset-tabs" role="tablist" aria-label="Makine Ön Ayarları">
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
                      <span className="landing-preset-title">{preset.label}</span>
                      <span className="landing-preset-sub">{preset.subtitle}</span>
                    </button>
                  );
                })}
              </div>

              <div className="landing-twin-canvas-wrap">
                <MachineDigitalTwin3D vector={selectedPreset.vector} dag={compiledDag} theme={theme} />
              </div>

              {/* Real Compiled Directive Pills & Excluded Mutual-Exclusion Pills */}
              <div className="landing-dag-readout">
                <div className="landing-dag-group">
                  <div className="mono-label">DoC ÜZERİNDE AKTİF DİREKTİFLER ({compiledDag.docDirectives.length})</div>
                  <div className="landing-pill-wrap">
                    {compiledDag.docDirectives.map((d) => (
                      <span key={d.code} className="pill ok" title={d.reasonTr}>
                        <CheckCircle2 size={11} />
                        <span>{d.code}</span>
                      </span>
                    ))}
                  </div>
                </div>

                <div className="landing-dag-group">
                  <div className="mono-label">KARŞILIKLI DIŞLAMA İLE HARİÇ TUTULANLAR ({compiledDag.excludedDirectives.length})</div>
                  <div className="landing-pill-wrap">
                    {compiledDag.excludedDirectives.map((d) => (
                      <span key={d.code} className="pill warn" title={d.reasonTr}>
                        <XCircle size={11} />
                        <span>{d.code}</span>
                      </span>
                    ))}
                  </div>
                </div>

                <div className="landing-dag-footer">
                  <div className="landing-pill-wrap">
                    <span className="pill accent">
                      PLr={compiledDag.iso13849.requiredPlr.toUpperCase()} (Kat {compiledDag.iso13849.recommendedCategory})
                    </span>
                    <span className="pill cyan">
                      PED: {compiledDag.pedClassification.category}
                    </span>
                    <span className="pill">
                      <Lock size={11} />
                      <span>{compiledDag.evidenceLocks.length} Kanıt Kilidi</span>
                    </span>
                    <span className="pill ok">
                      <span>{compiledDag.triggeredRules.length} AST · {compiledDag.iso12100Matrix.length} Risk Satırı</span>
                    </span>
                  </div>

                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => onOpenPresetInStudio(selectedPreset.vector)}
                  >
                    <span>Bu Makineyi Stüdyoda Düzenle →</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* c) LIVE REGULATORY COUNTDOWN & DETERMINISTIC TELEMETRY STRIP */}
        <section className="landing-strip" aria-label="Canlı Mevzuat Sayacı ve Deterministik Telemetri">
          <div className="landing-container landing-strip-grid">
            <div className="landing-strip-card">
              <div className="mono-label" style={{ color: 'var(--warn)', display: 'flex', alignItems: 'center', gap: 6 }}>
                <CalendarClock size={13} />
                <span>{lang === 'tr' ? '(EU) 2023/1230 MAKİNE TÜZÜĞÜ YÜRÜRLÜĞÜ' : '(EU) 2023/1230 MACHINERY REGULATION'}</span>
              </div>
              <div className="landing-strip-value">
                <span>{machineryDaysLeft}</span>
                <span className="landing-strip-unit">{lang === 'tr' ? 'GÜN KALDI · 20 OCAK 2027' : 'DAYS LEFT · 20 JAN 2027'}</span>
              </div>
              <div className="mono-label">{lang === 'tr' ? '2006/42/EC GEÇİŞ SÜRESİZ MÜLGA OLUR' : '2006/42/EC REPEALED WITHOUT TRANSITION'}</div>
            </div>

            <div className="landing-strip-card">
              <div className="mono-label" style={{ color: 'var(--cyan)', display: 'flex', alignItems: 'center', gap: 6 }}>
                <CalendarClock size={13} />
                <span>{lang === 'tr' ? 'ISO 9001:2026 GEÇİŞ SON TARİHİ' : 'ISO 9001:2026 TRANSITION DEADLINE'}</span>
              </div>
              <div className="landing-strip-value">
                <span>{iso9001DaysLeft}</span>
                <span className="landing-strip-unit">{lang === 'tr' ? 'GÜN KALDI · 30 EYLÜL 2029 (IAF)' : 'DAYS LEFT · 30 SEP 2029 (IAF)'}</span>
              </div>
              <div className="mono-label">{lang === 'tr' ? 'İKLİM DEĞİŞİKLİĞİ & KALİTE KÜLTÜRÜ MADDELERİ' : 'CLIMATE CHANGE & QUALITY CULTURE CLAUSES'}</div>
            </div>

            <div className="landing-strip-stat">
              <div className="mono-label">{lang === 'tr' ? 'MEVZUAT KURAL MOTORU' : 'REGULATORY RULE ENGINE'}</div>
              <div className="landing-strip-num">{RULE_PACK_V2026_11.ruleCount} {lang === 'tr' ? 'Deterministik Kural' : 'Deterministic Rules'}</div>
              <div className="mono-label">SHA-256: {RULE_PACK_V2026_11.sha256.slice(0, 14)}…</div>
            </div>

            <div className="landing-strip-stat">
              <div className="mono-label">{lang === 'tr' ? 'STANDART KORUMA KALKANI' : 'OBSOLETE STANDARD SHIELD'}</div>
              <div className="landing-strip-num">{SUPERSEDED_STANDARDS_REGISTRY.length} {lang === 'tr' ? 'Mülga Standart Tuzağı' : 'Superseded Traps'}</div>
              <div className="mono-label">{lang === 'tr' ? '< 100 ms Deterministik Tarama · SHA-256 Zinciri' : '< 100 ms Deterministic Scan · SHA-256 Chain'}</div>
            </div>
          </div>
        </section>

        {/* c1b) V6.0 COMMERCIAL MODULES SHOWCASE (OJEU + SUPPLIER PDF PORTAL + 11-CLASS C-TYPE LIBRARY) */}
        <section id="v5-moduller" className="landing-section">
          <div className="landing-container">
            <div className="landing-section-head">
              <div>
                <div className="mono-label" style={{ color: 'var(--cyan)' }}>
                  00A · {lang === 'tr' ? 'V6.0 TİCARİ MODÜL MİMARİSİ' : 'V6.0 COMMERCIAL MODULE ARCHITECTURE'} ({RULE_PACK_V2026_11.version})
                </div>
                <h2>
                  {lang === 'tr'
                    ? 'Mevzuat Takibi, Tedarikçi PDF Portalı ve 11 Sınıf C-Tipi Makine Zekâsı Tek Çatıda'
                    : 'OJEU Regulatory Watch, Supplier PDF Vault & 11-Class C-Type Intelligence'}
                </h2>
              </div>
              <button type="button" className="btn btn-primary btn-sm" onClick={() => onEnterStudio('studio')}>
                <span>{lang === 'tr' ? 'Modülleri Stüdyoda Dene →' : 'Try Modules in Studio →'}</span>
              </button>
            </div>

            <div className="grid-3" style={{ gap: 16 }}>
              <div className="panel" style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <span className="pill warn">
                    <Scale size={12} /> MODÜL 02 · OJEU WATCH
                  </span>
                  <span className="mono-label">STAFF ONAYLI SYNC</span>
                </div>
                <h3 style={{ fontSize: 17 }}>Mevzuat &amp; OJEU Değişim İzleyicisi</h3>
                <p style={{ fontSize: 13, color: 'var(--ink2)', lineHeight: '20px' }}>
                  Harmonise standart baskı ve mülga tarihlerini deterministik olarak denetler. Değişiklikler asla
                  otomatik canlıya alınmaz; <strong>Staff Kontrol Konsolu</strong> onay kuyruğunda bekletilir. Onay sonrası
                  sürüm yükselir ve etkilenen eski taslaklarda <code>needs_review</code> uyarısı yanar.
                </p>
                <div className="landing-pill-wrap" style={{ marginTop: 'auto' }}>
                  <span className="pill">OJEU Otomatik İzleme</span>
                  <span className="pill">Revizyon Uyarı Bayrağı</span>
                </div>
              </div>

              <div className="panel" style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <span className="pill cyan">
                    <FileUp size={12} /> MODÜL 03 · KANIT PORTALI
                  </span>
                  <span className="mono-label">SHA-256 + /05_Kanitlar</span>
                </div>
                <h3 style={{ fontSize: 17 }}>Kanıt PDF &amp; Tek Kullanımlık Tedarikçi Linki</h3>
                <p style={{ fontSize: 13, color: 'var(--ink2)', lineHeight: '20px' }}>
                  Her <code>[TEST_RAPORU_GEREKLİ]</code> kilidine doğrudan PDF yükleyin veya akredite laboratuvar için{' '}
                  <code>/upload-evidence/:token</code> linki üretin. PDF SHA-256 özeti denetim zincirine işlenir,{' '}
                  <strong>Piyasaya Arz Hazırlığı %</strong> anında artar ve raporlar Clickwrap sonrası <code>.zip</code>{' '}
                  içindeki <code>/05_Kanitlar/</code> klasörüne mühürlenir.
                </p>
                <div className="landing-pill-wrap" style={{ marginTop: 'auto' }}>
                  <span className="pill ok">İzole Kanıt Kasası</span>
                  <span className="pill">Tek Kullanımlık Token</span>
                </div>
              </div>

              <div className="panel" style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <span className="pill ok">
                    <Cpu size={12} /> MODÜL 05 · C-TİPİ KÜTÜPHANE
                  </span>
                  <span className="mono-label">33 KURAL + 33 RİSK SATIRI</span>
                </div>
                <h3 style={{ fontSize: 17 }}>
                  {lang === 'tr' ? '11 Sınıf C-Tipi Makine & 3D Tehlike Matrisi' : '11-Class C-Type Machinery & 3D Hazard Matrix'}
                </h3>
                <p style={{ fontSize: 13, color: 'var(--ink2)', lineHeight: '20px' }}>
                  {lang === 'tr' ? (
                    <>
                      CNC (<code>EN ISO 16090-1</code>), Paketleme (<code>EN 415</code>), Enjeksiyon (
                      <code>EN ISO 20430</code>), Konveyör (<code>EN 619</code>), Gıda (<code>EN 453/454/1672-2</code>),
                      Robot/Cobot (<code>EN ISO 10218</code>), Pres, Parçalayıcı, Pompa, Santrifüj ve Ticari Cihaz
                      seçildiğinde 3D WebGL ikizi ve <code>.docx</code> EN ISO 12100 matrisi otomatik detaylanır.
                    </>
                  ) : (
                    <>
                      Covers all 11 Type-C harmonized machinery families (CNC, Packaging, Injection, Conveyor, Food Line,
                      Robot/Cobot, Press, Shredder, Liquid Pump, Centrifuge &amp; Commercial Appliance) with 3D WebGL
                      sub-assemblies and pre-populated EN ISO 12100 hazard matrices.
                    </>
                  )}
                </p>
                <div className="landing-pill-wrap" style={{ marginTop: 'auto' }}>
                  <span className="pill">Makine Alt Sınıfı (C-Tipi)</span>
                  <span className="pill">3D WebGL C-Tipi Montaj</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* c2) 2026-2029 LIVE REGULATORY CALENDAR & 4-REGULATION DETAIL ANALYSIS */}
        <section id="regulasyon-takvimi" className="landing-section landing-section-alt">
          <div className="landing-container">
            <div className="landing-section-head">
              <div>
                <div className="mono-label" style={{ color: 'var(--warn)' }}>
                  00B · 26 KASIM 2026 İTİBARIYLA CANLI REGÜLASYON TAKVİMİ (2026–2029)
                </div>
                <h2>2026–2029 Zorunlu Mevzuat Geçişleri &amp; Detay Analizi</h2>
              </div>
              <span className="pill warn">RESMİ AB &amp; ISO KAYNAKLARI · HUKUKİ MÜŞAVİRLİK YERİNE GEÇMEZ</span>
            </div>

            <div className="grid-4" style={{ gap: 12, marginBottom: 16 }}>
              <div className="panel" style={{ padding: 14, borderColor: 'var(--danger)' }}>
                <div className="mono-label" style={{ color: 'var(--danger)' }}>MAKİNE TÜZÜĞÜ · GEÇİŞ DÖNEMİ YOK</div>
                <div style={{ fontSize: 24, fontWeight: 800, margin: '4px 0' }}>{machineryDaysLeft} GÜN</div>
                <div style={{ fontSize: 12, color: 'var(--ink2)' }}>20 Ocak 2027 (EU) 2023/1230 zorunlu yürürlük</div>
              </div>
              <div className="panel" style={{ padding: 14 }}>
                <div className="mono-label" style={{ color: 'var(--warn)' }}>CRA AZAMİ İDARİ PARA CEZASI</div>
                <div style={{ fontSize: 24, fontWeight: 800, margin: '4px 0' }}>€15M / %2,5</div>
                <div style={{ fontSize: 12, color: 'var(--ink2)' }}>Madde 64(2) küresel ciro cezası · 11 Eyl 2026 aktif</div>
              </div>
              <div className="panel" style={{ padding: 14 }}>
                <div className="mono-label" style={{ color: 'var(--cyan)' }}>ISO 9001:2026 GEÇİŞ BİTİŞ (IAF)</div>
                <div style={{ fontSize: 24, fontWeight: 800, margin: '4px 0' }}>30.09.2029</div>
                <div style={{ fontSize: 12, color: 'var(--ink2)' }}>16 Eylül 2026 yayım → ISO 9001:2015 iptal sonu</div>
              </div>
              <div className="panel" style={{ padding: 14, borderColor: 'var(--ok)' }}>
                <div className="mono-label" style={{ color: 'var(--ok)' }}>CPR (EU) 2024/3110 YÜRÜRLÜK</div>
                <div style={{ fontSize: 24, fontWeight: 800, margin: '4px 0' }}>08.01.2026</div>
                <div style={{ fontSize: 12, color: 'var(--ink2)' }}>Yapı malzemelerinde DoPC + EN 15804 GWP + DPP</div>
              </div>
            </div>

            <div className="panel" style={{ padding: 14, marginBottom: 18 }}>
              <div className="mono-label" style={{ color: 'var(--cyan)', marginBottom: 10 }}>
                ZAMAN ÇİZELGESİ · 2026 – 2029 DÖRT ANA DÜZENLEMENİN KRİTİK TARİH HARİTASI
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 10 }}>
                <div style={{ padding: 10, borderRadius: 6, background: 'var(--bg)', border: '1px solid var(--ok)' }}>
                  <div className="mono-label" style={{ color: 'var(--ok)' }}>08 OCA 2026 · YÜRÜRLÜKTE</div>
                  <div style={{ fontWeight: 700, fontSize: 13 }}>CPR 2024/3110</div>
                  <div style={{ fontSize: 11.5, color: 'var(--ink2)' }}>DoPC + GWP EPD + Yapı DPP</div>
                </div>
                <div style={{ padding: 10, borderRadius: 6, background: 'var(--bg)', border: '1px solid var(--warn)' }}>
                  <div className="mono-label" style={{ color: 'var(--warn)' }}>11 EYL 2026 · AKTİF</div>
                  <div style={{ fontWeight: 700, fontSize: 13 }}>CRA Md. 14 Bildirim</div>
                  <div style={{ fontSize: 11.5, color: 'var(--ink2)' }}>24 Saat Zafiyet Bildirimi</div>
                </div>
                <div style={{ padding: 10, borderRadius: 6, background: 'var(--bg)', border: '1px solid var(--cyan)' }}>
                  <div className="mono-label" style={{ color: 'var(--cyan)' }}>16 EYL 2026 · YAYIMLANDI</div>
                  <div style={{ fontWeight: 700, fontSize: 13 }}>ISO 9001:2026 (6. Baskı)</div>
                  <div style={{ fontSize: 11.5, color: 'var(--ink2)' }}>İklim, Kültür, Risk/Fırsat</div>
                </div>
                <div style={{ padding: 10, borderRadius: 6, background: 'var(--bg)', border: '1px solid var(--danger)' }}>
                  <div className="mono-label" style={{ color: 'var(--danger)' }}>20 OCA 2027 · {machineryDaysLeft} GÜN</div>
                  <div style={{ fontWeight: 700, fontSize: 13 }}>Makine (EU) 2023/1230</div>
                  <div style={{ fontSize: 11.5, color: 'var(--ink2)' }}>2006/42/EC Süresiz İptal</div>
                </div>
                <div style={{ padding: 10, borderRadius: 6, background: 'var(--bg)', border: '1px solid var(--hair-strong)' }}>
                  <div className="mono-label">11 ARA 2027 · TAM CE</div>
                  <div style={{ fontWeight: 700, fontSize: 13 }}>CRA Tam CE Şartı</div>
                  <div style={{ fontSize: 11.5, color: 'var(--ink2)' }}>Ek I + Ek VII + CycloneDX SBOM</div>
                </div>
                <div style={{ padding: 10, borderRadius: 6, background: 'var(--bg)', border: '1px solid var(--hair-strong)' }}>
                  <div className="mono-label">30 EYL 2029 · IAF SON</div>
                  <div style={{ fontWeight: 700, fontSize: 13 }}>ISO Geçiş Bitişi</div>
                  <div style={{ fontSize: 11.5, color: 'var(--ink2)' }}>ISO 9001:2015 Belgeler İptal</div>
                </div>
              </div>
            </div>

            <div className="grid-2" style={{ gap: 14, marginBottom: 16 }}>
              <div className="panel" style={{ padding: 16 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                  <span className="pill danger">01 · EN ACİL ({machineryDaysLeft} GÜN)</span>
                  <span className="mono-label">(EU) 2023/1230 MAKİNE</span>
                </div>
                <h3 style={{ fontSize: 16, marginBottom: 8 }}>AB Makine Tüzüğü — Ek III §1.1.9 &amp; Ek I AI Emniyeti</h3>
                <ul style={{ fontSize: 12.5, color: 'var(--ink2)', lineHeight: '20px', paddingLeft: 16, margin: 0 }}>
                  <li>
                    <strong>Siber Müdahale Koruması (§1.1.9 / §1.2.1):</strong> Ağ bağlantılı makinelerde yazılım bütünlüğü ve
                    erişim kontrol kilidi (<code>MACH-021</code>).
                  </li>
                  <li>
                    <strong>Uyarlanabilir AI Emniyeti (Ek I Part A):</strong> <code>hasAdaptiveAI=true</code> seçildiğinde otomatik{' '}
                    <strong>Modül B / Onaylanmış Kuruluş Zorunlu</strong> kilidi (<code>MACH-022</code>).
                  </li>
                  <li>
                    <strong>Dijital Kullanım Kılavuzu:</strong> <code>03_CE_Nameplate_DPP.svg</code> QR etiketiyle 10 yıl doğrulama.
                  </li>
                </ul>
              </div>

              <div className="panel" style={{ padding: 16 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                  <span className="pill warn">02 · BİLDİRİM AKTİF</span>
                  <span className="mono-label">CRA (EU) 2024/2847</span>
                </div>
                <h3 style={{ fontSize: 16, marginBottom: 8 }}>Siber Dayanıklılık Yasası — 24s ENISA &amp; CycloneDX SBOM</h3>
                <ul style={{ fontSize: 12.5, color: 'var(--ink2)', lineHeight: '20px', paddingLeft: 16, margin: 0 }}>
                  <li>
                    <strong>11 Eyl 2026 Aktif (Md. 14):</strong> İstismar edilen zafiyetlerde 24 saat erken uyarı &amp; CVD politikası
                    (<code>RAD-017</code>).
                  </li>
                  <li>
                    <strong>11 Ara 2027 Tam CE:</strong> Ek I/VII uyumu ve <code>04_CRA_Software_BOM.cdx.json</code> (CycloneDX v1.5
                    şema doğrulamalı SBOM, <code>RAD-016</code>).
                  </li>
                  <li>
                    <strong>Md. 64(2) Yaptırım:</strong> İhlallerde <strong>€15M</strong> veya küresel cironun <strong>%2,5</strong>&apos;i ceza.
                  </li>
                </ul>
              </div>

              <div className="panel" style={{ padding: 16 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                  <span className="pill cyan">03 · 16 EYL 2026 YAYIM</span>
                  <span className="mono-label">ISO 9001:2026 (6. BASKI)</span>
                </div>
                <h3 style={{ fontSize: 16, marginBottom: 8 }}>ISO 9001:2026 Revizyonu (30 Eyl 2029 IAF Geçiş Sonu)</h3>
                <ul style={{ fontSize: 12.5, color: 'var(--ink2)', lineHeight: '20px', paddingLeft: 16, margin: 0 }}>
                  <li>
                    <strong>Md. 4.1 İklim Bağlamı:</strong> İklim değişikliğinin kalite süreçlerine etkisi (<code>QMS-001</code>).
                  </li>
                  <li>
                    <strong>Md. 5.1.1 Kalite Kültürü &amp; Etik:</strong> Üst yönetim kültür liderliği kanıtı (<code>QMS-004</code>).
                  </li>
                  <li>
                    <strong>Md. 6.1.2 &amp; 6.1.3:</strong> Riskler ve fırsatların ayrılmış kaydı (<code>QMS-006</code>) &amp;{' '}
                    <strong>Md. 9.2</strong> iç denetim değerlendirmesi (<code>QMS-023</code>).
                  </li>
                </ul>
              </div>

              <div className="panel" style={{ padding: 16 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                  <span className="pill ok">04 · 08 OCA 2026 YÜRÜRLÜK</span>
                  <span className="mono-label">CPR (EU) 2024/3110</span>
                </div>
                <h3 style={{ fontSize: 16, marginBottom: 8 }}>AB Yapı Malzemeleri Tüzüğü — DoPC, GWP EPD &amp; DPP</h3>
                <ul style={{ fontSize: 12.5, color: 'var(--ink2)', lineHeight: '20px', paddingLeft: 16, margin: 0 }}>
                  <li>
                    <strong>Ek V DoPC:</strong> Eski 305/2011 DoP yerine Performans ve Uygunluk Beyanı (<code>CEX-001</code>).
                  </li>
                  <li>
                    <strong>EN 15804+A2 Çevresel GWP:</strong> Demir-çelik, çimento, cam ve yapı elemanlarında LCA beyanı (<code>CEX-003</code>).
                  </li>
                  <li>
                    <strong>Construction DPP:</strong> Kalıcı QR veri taşıyıcısı &amp; 10 yıllık dijital izlenebilirlik (<code>CEX-004</code>).
                  </li>
                </ul>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
              <span style={{ fontSize: 12.5, color: 'var(--ink2)' }}>
                &ldquo;Statik Word şablonları dönemi kapandı; her ürün için dijital pasaport, CycloneDX SBOM ve deterministik AST beyan taslağı gerekiyor.&rdquo;
              </span>
              <button type="button" className="btn btn-primary btn-sm" onClick={() => onEnterStudio('studio')}>
                <span>Stüdyoda AI &amp; Regülasyon Kilitlerini Test Et →</span>
              </button>
            </div>
          </div>
        </section>

        {/* d) 3-COLUMN COMPARISON MATRIX */}
        <section id="karsilastirma" className="landing-section">
          <div className="landing-container">
            <div className="landing-section-head">
              <div>
                <div className="mono-label" style={{ color: 'var(--cyan)' }}>
                  01 · MÜHENDİSLİK KARŞILAŞTIRMA MATRİSİ
                </div>
                <h2>Neden Genel LLM’ler ve Word Şablonları Gümrükte Risk Yaratır?</h2>
              </div>
              <span className="pill ok">SIFIR OLASILIKSAL TAHMİN · %100 DOĞRULANABİLİR</span>
            </div>

            <div className="panel" style={{ padding: 0, overflow: 'hidden' }}>
              <div className="comparison-table-wrap">
                <table className="comparison-table">
                  <thead>
                    <tr>
                      <th>Denetim &amp; Mühendislik Kriteri</th>
                      <th>ChatGPT / Genel LLM</th>
                      <th>Word / Klasik QMS</th>
                      <th className="col-highlight">ISOHACCP Deterministik Derleyici</th>
                    </tr>
                  </thead>
                  <tbody>
                    {COMPARISON_ROWS.map((row) => (
                      <tr key={row.criterion}>
                        <td className="criterion-cell">{row.criterion}</td>
                        <td className="muted-cell">
                          <span className="cmp-badge danger">
                            <XCircle size={13} />
                            <span>Riskli</span>
                          </span>
                          <div>{row.llm}</div>
                        </td>
                        <td className="muted-cell">
                          <span className="cmp-badge warn">
                            <AlertTriangle size={13} />
                            <span>Manuel</span>
                          </span>
                          <div>{row.wordQms}</div>
                        </td>
                        <td className="col-highlight">
                          <span className="cmp-badge ok">
                            <CheckCircle2 size={13} />
                            <span>Deterministik</span>
                          </span>
                          <div>{row.compiler}</div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </section>

        {/* d2) GLOBAL 4-FAMILY CERTIFICATION COVERAGE MATRIX */}
        <section id="kapsama-matrisi" className="landing-section">
          <div className="landing-container">
            <div className="landing-section-head">
              <div>
                <div className="mono-label" style={{ color: 'var(--cyan)' }}>
                  01B · KÜRESEL SERTİFİKASYON KAPSAMA MATRİSİ · 4 AİLE · {RULE_PACK_V2026_11.ruleCount} AST KURALI
                </div>
                <h2>Tek Derleyiciyle 4 Küresel Standart Ailesi</h2>
              </div>
              <button type="button" className="btn btn-primary btn-sm" onClick={() => onEnterStudio('studio')}>
                <span>Stüdyoda Faz 2 Paketlerini Dene →</span>
              </button>
            </div>

            <div className="panel" style={{ padding: 0, overflow: 'hidden' }}>
              <div className="comparison-table-wrap">
                <table className="comparison-table">
                  <thead>
                    <tr>
                      <th>Sertifikasyon Ailesi</th>
                      <th>Dünyadaki Toplam Kapsam</th>
                      <th>Çekirdek (V1–V3) Kapsamı</th>
                      <th className="col-highlight">V6.0 Aktif Standartlar &amp; Canlı AST Sayısı</th>
                    </tr>
                  </thead>
                  <tbody>
                    {GLOBAL_CERTIFICATION_COVERAGE_CATALOG.map((row) => (
                      <tr key={row.id}>
                        <td className="criterion-cell">
                          <div>{row.familyTr}</div>
                          <div style={{ marginTop: 6 }}>
                            <span className="cmp-badge ok">
                              <CheckCircle2 size={12} />
                              <span>
                                {row.statusLabelTr} · {row.liveRuleCount} KURAL
                              </span>
                            </span>
                          </div>
                        </td>
                        <td className="muted-cell">{row.worldScopeTr}</td>
                        <td className="muted-cell">{row.coreStandardsTr}</td>
                        <td className="col-highlight">{row.phase2StandardsTr}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </section>

        {/* e) 4-STAGE PIPELINE & 5-FILE EXPORT VAULT */}
        <section id="mimari" className="landing-section landing-section-alt">
          <div className="landing-container">
            <div className="landing-section-head">
              <div>
                <div className="mono-label" style={{ color: 'var(--cyan)' }}>
                  02 · DERLEYİCİ MİMARİSİ &amp; 6-KATMANLI GÜMRÜK KASASI
                </div>
                <h2>4 Aşamalı Deterministik Boru Hattından Tek Tıkla 6 Çıktı</h2>
              </div>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => onEnterStudio('studio')}>
                <span>IDE’de İncele →</span>
              </button>
            </div>

            <div className="pipeline-visuals-grid">
              <div className="landing-visual-card">
                <div className="landing-visual-img-wrap">
                  <img
                    src="/images/pipeline-cad-schematic.svg"
                    alt="Endüstriyel makine CAD kesit ve hijyenik bölge mühendislik görseli"
                  />
                  <div className="landing-visual-caption">
                    <span className="pill cyan">CAD &amp; HİJYENİK BÖLGE EŞLEMESİ</span>
                    <span>EN 1672-2 Ra ≤ 0.8 µm · EN ISO 12100</span>
                  </div>
                </div>
              </div>

              <div className="landing-visual-card">
                <div className="landing-visual-img-wrap">
                  <img
                    src="/images/dpp-ce-nameplate-seal.svg"
                    alt="Dijital Ürün Pasaportu QR tip etiketi ve SHA-256 gümrük mührü"
                  />
                  <div className="landing-visual-caption">
                    <span className="pill ok">DİJİTAL ÜRÜN PASAPORTU (DPP)</span>
                    <span>(EU) 2023/1230 §1.7.3 QR + SHA-256 Mühür</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="pipeline-grid">
              {PIPELINE_STAGES.map((stage) => (
                <div key={stage.step} className="panel pipeline-card">
                  <div className="pipeline-card-top">
                    <span className="pipeline-step-num">{stage.step}</span>
                    <span className="pill accent">{stage.spec}</span>
                  </div>
                  <h3>{stage.title}</h3>
                  <p>{stage.desc}</p>
                </div>
              ))}
            </div>

            <div className="panel vault-strip">
              <div className="vault-strip-head">
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <PackageCheck size={18} style={{ color: 'var(--ok)' }} />
                  <div>
                    <div className="mono-label">6 KATMANLI GÜMRÜK, KANIT &amp; DENETİM PAKETİ</div>
                    <strong style={{ fontSize: 15 }}>Her Derlemede Otomatik Üretilen Teslimat &amp; /05_Kanitlar Arşivi</strong>
                  </div>
                </div>
                <span className="pill ok">TEK TIKLA .ZIP ARŞİVİ</span>
              </div>
              <div className="vault-files-grid">
                {EXPORT_ARTIFACTS.map((art) => (
                  <div key={art.file} className="vault-file-item">
                    <div className="vault-file-name mono">
                      <FileCode2 size={13} style={{ color: 'var(--cyan)' }} />
                      <span>{art.file}</span>
                    </div>
                    <div className="vault-file-desc">{art.desc}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* f) LIVE EMBEDDED PLG GAP SCANNER WIDGET */}
        <section id="tarayici" className="landing-section">
          <div className="landing-container">
            <div className="landing-section-head">
              <div>
                <div className="mono-label" style={{ color: 'var(--ok)' }}>
                  03 · CANLI PLG MEVZUAT BOŞLUK TARAYICISI (ÜYELİK GEREKTİRMEZ)
                </div>
                <h2>Mevcut DoC veya ISO Prosedürünüzü Gerçek Motorla Anında Tarayın</h2>
              </div>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => onEnterStudio('scanner')}>
                <span>Tam Ekran Dosya Yükleyicisi (.PDF / .DOCX) →</span>
              </button>
            </div>

            <div className="landing-scanner-grid">
              <div className="panel">
                <div className="panel-title">
                  <span className="panel-title-left">
                    <ScanSearch size={16} style={{ color: 'var(--cyan)' }} />
                    <span>Uygunluk Beyanı / Teknik Prosedür Metni</span>
                  </span>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => setScanText(SAMPLE_LEGACY_FLAWED_DOC_TEXT)}
                  >
                    <RotateCcw size={12} />
                    <span>Örnek Hatalı Beyanı Yükle</span>
                  </button>
                </div>

                <div className="field">
                  <label htmlFor="landing-scanner-textarea">
                    Mülga Direktif ve Eski Standart Tespiti İçin Metni Düzenleyin veya Yapıştırın
                  </label>
                  <textarea
                    id="landing-scanner-textarea"
                    rows={11}
                    className="mono"
                    style={{ fontSize: 12, lineHeight: '18px' }}
                    value={scanText}
                    onChange={(e) => setScanText(e.target.value)}
                  />
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', justifyContent: 'space-between' }}>
                  <button
                    type="button"
                    className="btn btn-primary"
                    disabled={scanning}
                    onClick={handleRunEmbeddedScan}
                  >
                    <Zap size={14} />
                    <span>{scanning ? 'AST Motoru Tarıyor...' : 'Gerçek Motorla Boşluk Tara (< 100ms)'}</span>
                  </button>
                  <span className="mono-label">
                    POST /api/v1/scanner/analyze · {SUPERSEDED_STANDARDS_REGISTRY.length} Mülga Standart Kaydı
                  </span>
                </div>

                {scanError ? (
                  <div className="alert danger" style={{ marginTop: 12 }}>
                    {scanError}
                  </div>
                ) : null}
              </div>

              <div className="panel">
                <div className="panel-title">
                  <span className="panel-title-left">
                    <ShieldAlert size={16} style={{ color: 'var(--warn)' }} />
                    <span>Canlı Tarama Bulguları</span>
                  </span>
                  {scanDurationMs !== null ? (
                    <span className="pill ok">TARAMA SÜRESİ: {scanDurationMs} ms</span>
                  ) : (
                    <span className="pill">SONUÇ BEKLENİYOR</span>
                  )}
                </div>

                {scanReport ? (
                  <div>
                    <div className="landing-scan-summary">
                      <HealthGaugeSvg score={scanReport.complianceHealthScore} />
                      <div style={{ flex: 1, minWidth: 180 }}>
                        <div className="mono-label">TESPİT EDİLEN MEVZUAT AÇIKLARI</div>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
                          <span className="pill danger">KRİTİK: {scanReport.criticalCount}</span>
                          <span className="pill warn">MAJÖR: {scanReport.majorCount}</span>
                          <span className="pill accent">UYARI: {scanReport.warningCount}</span>
                        </div>
                        <div className="mono-label" style={{ marginTop: 8 }}>
                          TARANAN KARAKTER: {scanReport.extractedChars} · ÖNERİLEN KATMAN: {scanReport.recommendedTier.toUpperCase()}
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
                          <div className="landing-finding-fix">{finding.replacementOrFixTr}</div>
                        </div>
                      ))}
                    </div>

                    <div style={{ marginTop: 14, display: 'flex', justifyContent: 'flex-end' }}>
                      <button
                        type="button"
                        className="btn btn-cyan"
                        onClick={() => onOpenPresetInStudio(inferPresetPatchFromScan(scanText, scanReport))}
                      >
                        <span>Bulguları 3D Stüdyoya Aktar →</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="landing-scan-empty">
                    <FileCheck2 size={32} style={{ color: 'var(--cyan)' }} />
                    <div style={{ fontWeight: 600, fontSize: 15 }}>
                      Canlı Deterministik Tarama Hazır
                    </div>
                    <p style={{ color: 'var(--ink2)', fontSize: 13, maxWidth: 400 }}>
                      Soldaki örnek eski AB Uygunluk Beyanı içinde <code>2006/42/EC</code>, <code>EN 954-1</code>,{' '}
                      <code>EN 1050</code>, <code>EN 60950-1</code> ve <code>ISO 9001:2015</code> gibi tuzaklar yer alır.
                      Gerçek motorla tarayarak düzeltme önerilerini görün.
                    </p>
                    <button type="button" className="btn btn-primary btn-sm" onClick={handleRunEmbeddedScan}>
                      <span>Hemen Örneği Tara →</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* g) SECURITY & ARCHITECTURE SECTION */}
        <section id="guvenlik" className="landing-section landing-section-alt">
          <div className="landing-container">
            <div className="landing-section-head">
              <div>
                <div className="mono-label" style={{ color: 'var(--cyan)' }}>
                  04 · KURUMSAL GÜVENLİK &amp; 4 KATMANLI HUKUKİ KALKAN
                </div>
                <h2>Çok Kiracılı PostgreSQL RLS, Air-Gapped Tauri 2.0 &amp; Adli Kilit Mimarisi</h2>
              </div>
              <span className="pill ok">ZERO-TRUST VERİ İZOLASYONU</span>
            </div>

            <div className="security-grid">
              <div className="panel">
                <div className="panel-title">
                  <span className="panel-title-left">
                    <Database size={16} style={{ color: 'var(--cyan)' }} />
                    <span>PostgreSQL RLS vs Air-Gapped Local SQLite</span>
                  </span>
                  <span className="pill cyan">ÇİFT DAĞITIM MODU</span>
                </div>
                <p style={{ color: 'var(--ink2)', fontSize: 13.5, marginBottom: 12 }}>
                  Bulut SaaS modunda taslaklar, kanıt PDF kasası ve tek kullanımlık tedarikçi tokenleri dahil her tacir
                  verisi Çok Kiracılı Veri İzolasyonu (PostgreSQL <code>FORCE ROW LEVEL SECURITY</code> +{' '}
                  <code>NOBYPASSRLS</code>) ile Tenant ID bazında korunur; OJEU kuyruğu ise izole personel
                  veritabanından yönetilir.
                </p>
                <div className="landing-pill-wrap">
                  <span className="pill ok">FORCE ROW LEVEL SECURITY</span>
                  <span className="pill ok">NOBYPASSRLS ROLE</span>
                  <span className="pill accent">RUST TAURI 2.0 + SQLITE WAL</span>
                </div>
              </div>

              <div className="panel">
                <div className="panel-title">
                  <span className="panel-title-left">
                    <CreditCard size={16} style={{ color: 'var(--ok)' }} />
                    <span>HMAC-SHA256 Replay Korumalı Faturalandırma</span>
                  </span>
                  <span className="pill ok">IDEMPOTENT LEDGER</span>
                </div>
                <p style={{ color: 'var(--ink2)', fontSize: 13.5, marginBottom: 12 }}>
                  Ödeme webhook’ları ve kredi düşümleri HMAC-SHA256 imza doğrulaması, zaman damgası penceresi ve
                  replay-nonce kontrolüyle korunur. Her taslak derleme ve kredi hareketi atomik işlemle muhasebe
                  defterine işlenir.
                </p>
                <div className="landing-pill-wrap">
                  <span className="pill cyan">HMAC-SHA256 WEBHOOK</span>
                  <span className="pill">REPLAY NONCE GUARD</span>
                  <span className="pill">ATOMİK KREDİ DEFTERİ</span>
                </div>
              </div>

              <div className="panel security-firewall-wide">
                <div className="panel-title">
                  <span className="panel-title-left">
                    <ShieldCheck size={16} style={{ color: 'var(--warn)' }} />
                    <span>4 Katmanlı Hukuki Kalkan (7223 S.K. &amp; TBK m.115–116)</span>
                  </span>
                  <span className="pill warn">İMZASIZ ÇIKTI ENGELİ</span>
                </div>
                <div className="firewall-layers-grid">
                  <div className="firewall-layer">
                    <div className="mono-label">KATMAN 01 · VERİTABANI</div>
                    <strong>PostgreSQL Append-Only Tetikleyicileri</strong>
                    <span>Mühürlenen denetim kayıtlarında UPDATE ve DELETE işlemleri veritabanı trigger’ı ile engellenir.</span>
                  </div>
                  <div className="firewall-layer">
                    <div className="mono-label">KATMAN 02 · API KAPISI</div>
                    <strong>HTTP 403 Clickwrap Kilidi</strong>
                    <span>Tacir VKN + IP + Clickwrap sözleşme imzası tamamlanmadan .docx/.pdf/.zip indirme uçları açılmaz.</span>
                  </div>
                  <div className="firewall-layer">
                    <div className="mono-label">KATMAN 03 · BELGE KORUMASI</div>
                    <strong>4 Katmanlı PDF Filigranı</strong>
                    <span>Taslak PDF çıktıları üretici VKN, zaman damgası, SHA-256 özeti ve yasal uyarı filigranı taşır.</span>
                  </div>
                  <div className="firewall-layer">
                    <div className="mono-label">KATMAN 04 · KAMU PORTALI</div>
                    <strong>Maskelenmiş VKN SHA-256 Doğrulama</strong>
                    <span>Gümrük ve müşteri denetçileri <code>GET /api/v1/public/verify/:hash</code> üzerinden zincir bütünlüğünü doğrular.</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* h) INTERACTIVE ROI CALCULATOR + 3 COMMERCIAL PLANS */}
        <section id="fiyatlandirma" className="landing-section">
          <div className="landing-container">
            <div className="landing-section-head">
              <div>
                <div className="mono-label" style={{ color: 'var(--ok)' }}>
                  05 · {lang === 'tr' ? 'ROI HESAPLAYICI & ŞEFFAF TİCARİ PAKETLER' : 'ROI CALCULATOR & TRANSPARENT PRICING'}
                </div>
                <h2>
                  {lang === 'tr'
                    ? 'Mühendislik Maliyetinizi ve Danışmanlık Bütçenizi Hesaplayın'
                    : 'Calculate Your Engineering Cost & Compliance ROI'}
                </h2>
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                <button type="button" className="btn btn-secondary btn-sm" onClick={handleDownloadRoiQuote}>
                  <FileCheck2 size={13} />
                  <span>{lang === 'tr' ? '1-Sayfa ROI & Teklif İndir (HTML)' : 'Download 1-Page ROI Quote'}</span>
                </button>
                <span className="pill accent">
                  {lang === 'tr' ? 'TEKİL DOSYA KREDİSİ: $49 / DOSYA' : 'SINGLE EXPORT CREDIT: $49'}
                </span>
              </div>
            </div>

            <div className="panel roi-box">
              <div className="roi-controls">
                <div className="roi-slider-block">
                  <div className="roi-slider-head">
                    <label htmlFor="roi-files" className="mono-label">
                      AYLIK DERLENEN TEKNİK DOSYA ADEDİ
                    </label>
                    <strong className="mono" style={{ color: 'var(--cyan)', fontSize: 16 }}>
                      {monthlyFiles} dosya / ay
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
                  <div className="roi-range-labels mono-label">
                    <span>1 dosya</span>
                    <span>10 dosya</span>
                    <span>20 dosya</span>
                  </div>
                </div>

                <div className="roi-slider-block">
                  <div className="roi-slider-head">
                    <label htmlFor="roi-cost" className="mono-label">
                      MEVCUT DANIŞMANLIK DOSYA MALİYETİ
                    </label>
                    <strong className="mono" style={{ color: 'var(--warn)', fontSize: 16 }}>
                      ${consultantCostUsd} / dosya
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
                  <div className="roi-range-labels mono-label">
                    <span>$300</span>
                    <span>$900</span>
                    <span>$1,500</span>
                  </div>
                </div>
              </div>

              <div className="roi-metrics">
                <div className="roi-metric-card">
                  <div className="mono-label">AYLIK NET TASARRUF</div>
                  <div className="roi-metric-val" style={{ color: 'var(--ok)' }}>
                    ${monthlyNetSavings.toLocaleString('en-US')}
                  </div>
                  <div className="mono-label">ÖNERİLEN PAKET (${recommendedMonthlyPlanCost}/AY) SONRASI</div>
                </div>
                <div className="roi-metric-card">
                  <div className="mono-label">YILLIK NET TASARRUF</div>
                  <div className="roi-metric-val" style={{ color: 'var(--cyan)' }}>
                    ${annualNetSavings.toLocaleString('en-US')}
                  </div>
                  <div className="mono-label">MEVCUT HARCAMA: ${(currentMonthlySpend * 12).toLocaleString('en-US')}/YIL</div>
                </div>
                <div className="roi-metric-card">
                  <div className="mono-label">KAZANILAN MÜHENDİSLİK SAATİ</div>
                  <div className="roi-metric-val">
                    {hoursSavedPerMonth} saat / ay
                  </div>
                  <div className="mono-label">DOSYA BAŞINA ~20.5 SAAT ZAMAN KAZANCI</div>
                </div>
              </div>
            </div>

            <div className="pricing-grid">
              <div className="panel pricing-card">
                <div>
                  <div className="pricing-tier-head">
                    <span className="mono-label">{lang === 'tr' ? 'BAŞLANGIÇ & TEŞHİS' : 'DIAGNOSTICS & PLG'}</span>
                    <span className="pill">PLG</span>
                  </div>
                  <h3>{lang === 'tr' ? 'Ücretsiz PLG Tarayıcı' : 'Free Compliance Scanner'}</h3>
                  <div className="pricing-price">
                    <span className="pricing-amount">$0</span>
                    <span className="mono-label">{lang === 'tr' ? '/ SÜRESİZ' : '/ FOREVER'}</span>
                  </div>
                  <p className="pricing-desc">
                    {lang === 'tr'
                      ? 'Mevcut AB Uygunluk Beyanlarınızdaki mülga standartları ve 2027 uyum risklerini saniyeler içinde tespit edin.'
                      : 'Detect withdrawn standards and 2027 Machinery Regulation risks inside existing EU DoCs within seconds.'}
                  </p>
                  <ul className="pricing-features">
                    <li>
                      <CheckCircle2 size={14} style={{ color: 'var(--ok)' }} />
                      <span>{lang === 'tr' ? 'Sınırsız metin, .docx ve .pdf boşluk taraması' : 'Unlimited text, .docx & .pdf gap scanning'}</span>
                    </li>
                    <li>
                      <CheckCircle2 size={14} style={{ color: 'var(--ok)' }} />
                      <span>{SUPERSEDED_STANDARDS_REGISTRY.length} {lang === 'tr' ? 'mülga EN/ISO standart dedektörü' : 'superseded EN/ISO standard detectors'}</span>
                    </li>
                    <li>
                      <CheckCircle2 size={14} style={{ color: 'var(--ok)' }} />
                      <span>{lang === 'tr' ? 'Canlı 3D CAD önizleme & direktif simülasyonu' : 'Live 3D CAD preview & directive simulation'}</span>
                    </li>
                  </ul>
                </div>
                <button type="button" className="btn btn-secondary" onClick={() => onEnterStudio('scanner')}>
                  <span>{lang === 'tr' ? 'Ücretsiz Tarayıcıyı Başlat →' : 'Launch Free Scanner →'}</span>
                </button>
              </div>

              <div className="panel pricing-card pricing-card-featured">
                <div>
                  <div className="pricing-tier-head">
                    <span className="mono-label" style={{ color: 'var(--cyan)' }}>{lang === 'tr' ? 'EN ÇOK TERCİH EDİLEN' : 'MOST POPULAR'}</span>
                    <span className="pill ok">{lang === 'tr' ? 'DANIŞMANLIK / PRO' : 'CONSULTANT / PRO'}</span>
                  </div>
                  <h3>{lang === 'tr' ? 'Danışman & Başdenetçi Pro' : 'Consultant & Lead Auditor Pro'}</h3>
                  <div className="pricing-price">
                    <span className="pricing-amount">$79</span>
                    <span className="mono-label">{lang === 'tr' ? '/ AY · + TEKİL $49 SEÇENEĞİ' : '/ MO · OR $49 SINGLE'}</span>
                  </div>
                  <p className="pricing-desc">
                    {lang === 'tr'
                      ? 'Bağımsız ISO/CE danışmanları ve butik belgelendirme ofisleri için sınırsız taslak derleme ve çoklu müşteri çalışma alanı.'
                      : 'Unlimited technical file compilations and multi-client EU VAT / VKN workspaces for CE & ISO consultancies.'}
                  </p>
                  <ul className="pricing-features">
                    <li>
                      <CheckCircle2 size={14} style={{ color: 'var(--ok)' }} />
                      <span>{lang === 'tr' ? '6-katmanlı gümrük paketi (.docx, .pdf, .svg, SBOM, /05_Kanitlar, .zip)' : '6-layer customs vault (.docx, .pdf, .svg, SBOM, /05_Kanitlar, .zip)'}</span>
                    </li>
                    <li>
                      <CheckCircle2 size={14} style={{ color: 'var(--ok)' }} />
                      <span>{lang === 'tr' ? '11 C-Tipi makine kütüphanesi & EN ISO 12100 / 13849 / PED / HACCP' : '11 Type-C machinery classes & EN ISO 12100 / 13849 / PED / HACCP'}</span>
                    </li>
                    <li>
                      <CheckCircle2 size={14} style={{ color: 'var(--ok)' }} />
                      <span>{lang === 'tr' ? 'Doğrudan PDF kanıt yükleme, tek kullanımlık tedarikçi portalı & /05_Kanitlar ZIP' : 'Direct & single-use supplier PDF portal bundled into /05_Kanitlar ZIP'}</span>
                    </li>
                    <li>
                      <CheckCircle2 size={14} style={{ color: 'var(--ok)' }} />
                      <span>{lang === 'tr' ? 'OJEU değişim uyarıları, White-Label firma logosu, SHA-256 defter & QR doğrulama' : 'OJEU alerts, White-Label company logo, SHA-256 ledger & QR verifier'}</span>
                    </li>
                  </ul>
                </div>
                <button type="button" className="btn btn-primary" onClick={() => onEnterStudio('billing')}>
                  <span>{lang === 'tr' ? 'Pro Paketini Seç →' : 'Choose Pro Plan →'}</span>
                </button>
              </div>

              <div className="panel pricing-card">
                <div>
                  <div className="pricing-tier-head">
                    <span className="mono-label">{lang === 'tr' ? 'ÇOKLU FABRİKA & DENETİM' : 'MULTI-PLANT & ERP API'}</span>
                    <span className="pill cyan">{lang === 'tr' ? 'FABRİKA / KURUMSAL' : 'FACTORY / ENTERPRISE'}</span>
                  </div>
                  <h3>{lang === 'tr' ? 'İhracatçı Fabrika & Kurumsal' : 'Export Factory & Enterprise'}</h3>
                  <div className="pricing-price">
                    <span className="pricing-amount">$249</span>
                    <span className="mono-label">{lang === 'tr' ? '/ AY' : '/ MO'}</span>
                  </div>
                  <p className="pricing-desc">
                    {lang === 'tr'
                      ? 'Çoklu ürün hattı olan makine, elektronik ve gıda üreticileri için sınırsız BOM derleme, X-API-Key ERP ve Air-Gapped dağıtım.'
                      : 'Unlimited BOM compiles, X-API-Key ERP automation, SLA support & Air-Gapped desktop deployment for OEMs.'}
                  </p>
                  <ul className="pricing-features">
                    <li>
                      <CheckCircle2 size={14} style={{ color: 'var(--ok)' }} />
                      <span>{lang === 'tr' ? 'Sınırsız koltuk & çoklu tesis VKN/VAT çalışma alanı' : 'Unlimited seats & multi-plant EU VAT / VKN workspaces'}</span>
                    </li>
                    <li>
                      <CheckCircle2 size={14} style={{ color: 'var(--ok)' }} />
                      <span>{lang === 'tr' ? 'X-API-Key ERP REST API, White-Label çıktı & SLA destek' : 'X-API-Key ERP REST API, White-Label outputs & SLA support'}</span>
                    </li>
                    <li>
                      <CheckCircle2 size={14} style={{ color: 'var(--ok)' }} />
                      <span>{lang === 'tr' ? 'Air-Gapped Rust Tauri 2.0 yerel SQLite WAL dağıtımı' : 'Air-Gapped Rust Tauri 2.0 local SQLite WAL desktop bundle'}</span>
                    </li>
                  </ul>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <button type="button" className="btn btn-cyan" onClick={() => onEnterStudio('billing')}>
                    <span>{lang === 'tr' ? 'Fabrika Paketini İncele →' : 'Explore Factory Plan →'}</span>
                  </button>
                  <button type="button" className="btn btn-secondary" onClick={() => { setDemoSuccess(null); setDemoError(null); setShowDemoModal(true); }}>
                    <Calendar size={14} />
                    <span>{lang === 'tr' ? 'Kurumsal Demo & Teklif İste' : 'Request Enterprise Demo'}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* i) INTERACTIVE FAQ ACCORDION */}
        <section id="sss" className="landing-section landing-section-alt">
          <div className="landing-container">
            <div className="landing-section-head">
              <div>
                <div className="mono-label" style={{ color: 'var(--cyan)' }}>
                  06 · {lang === 'tr' ? 'SIKÇA SORULAN MÜHENDİSLİK VE MEVZUAT SORULARI' : 'ENGINEERING & REGULATORY FAQ'}
                </div>
                <h2>
                  {lang === 'tr'
                    ? 'Denetim, Hukuki Sorumluluk ve Mimari Hakkında Net Yanıtlar'
                    : 'Clear Answers on Conformity, Liability & Architecture'}
                </h2>
              </div>
              <span className="pill">{FAQ_ITEMS.length} {lang === 'tr' ? 'DETAYLI YANIT' : 'DETAILED ANSWERS'}</span>
            </div>

            <div className="faq-list">
              {FAQ_ITEMS.map((item, idx) => {
                const isOpen = openFaqIndex === idx;
                return (
                  <div key={item.q} className={`panel faq-item ${isOpen ? 'is-open' : ''}`}>
                    <button
                      type="button"
                      className="faq-trigger"
                      aria-expanded={isOpen}
                      onClick={() => setOpenFaqIndex((prev) => (prev === idx ? null : idx))}
                    >
                      <span className="faq-q-wrap">
                        <span className="mono faq-num">0{idx + 1}</span>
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

      {/* j) EXECUTIVE FOOTER */}
      <footer className="landing-footer">
        <div className="landing-container landing-footer-inner">
          <div className="landing-footer-top">
            <div>
              <div style={{ marginBottom: 10 }}>
                <BrandLogo subtitle="COMPLIANCE COMPILER V5.1 · (EU) 2023/1230 · RED + CRA · PED · HACCP · ISO 9001:2026" />
              </div>
              <p className="landing-footer-notice">
                Bu platform deterministik bir teknik dosya ön taslak derleyicisidir; Onaylanmış Kuruluş (Notified Body)
                yerine geçmez. Nihai AB Uygunluk Beyanı ve saha doğrulaması 7223 sayılı Ürün Güvenliği ve Teknik
                Düzenlemeler Kanunu ile TBK m.115–116 uyarınca clickwrap imzacısı imalatçı tacirin sorumluluğundadır.
              </p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => onOpenLegal?.('kvkk')}>
                  KVKK Aydınlatma
                </button>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => onOpenLegal?.('dpa')}>
                  DPA Sözleşmesi
                </button>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => onOpenLegal?.('msa-sla')}>
                  MSA &amp; SLA
                </button>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => onOpenLegal?.('privacy')}>
                  Gizlilik Politikası
                </button>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => onOpenLegal?.('etk')}>
                  ETK / Ticari İleti
                </button>
                <button type="button" className="btn btn-cyan btn-sm" onClick={() => onOpenStatus?.()}>
                  <Activity size={12} />
                  <span>Sistem Durumu</span>
                </button>
              </div>
            </div>

            <div className="landing-footer-nav">
              <div className="mono-label" style={{ marginBottom: 8 }}>STÜDYO MODÜLLERİNE HIZLI GEÇİŞ</div>
              <div className="landing-footer-links">
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => onEnterStudio('dashboard')}>
                  <span>Komuta Merkezi</span>
                  <ArrowRight size={12} />
                </button>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => onEnterStudio('scanner')}>
                  <span>Boşluk Tarayıcısı</span>
                  <ArrowRight size={12} />
                </button>
                <button type="button" className="btn btn-primary btn-sm" onClick={() => onEnterStudio('studio')}>
                  <span>3D Derleyici IDE</span>
                  <ArrowRight size={12} />
                </button>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => onEnterStudio('ledger')}>
                  <span>SHA-256 Defter</span>
                  <ArrowRight size={12} />
                </button>
              </div>
            </div>
          </div>

          <div className="landing-footer-bottom mono-label">
            <span>© {new Date().getFullYear()} ISOHACCP Compliance Compiler · RULE PACK {RULE_PACK_V2026_11.version} · SHA-256 {RULE_PACK_V2026_11.sha256.slice(0, 16)}…</span>
            <span>0.00% LLM HALÜSİNASYONU · SWISS-INDUSTRIAL DARK CAD &amp; LIGHT BLUEPRINT</span>
          </div>
        </div>
      </footer>

      {showDemoModal ? (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={lang === 'tr' ? 'Kurumsal Demo ve Teklif Talebi' : 'Enterprise Demo Request'}
        >
          <div className="modal-card" style={{ maxWidth: 480 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <div>
                <div className="mono-label" style={{ color: 'var(--cyan)' }}>
                  {lang === 'tr' ? 'ÇÖZÜM MÜHENDİSLİĞİ & KURUMSAL DEMO' : 'SOLUTIONS ENGINEERING & DEMO'}
                </div>
                <h3 style={{ marginTop: 2 }}>
                  {lang === 'tr' ? 'Kurumsal Demo & Teknik Teklif İste' : 'Request Enterprise Demo & Quote'}
                </h3>
              </div>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setShowDemoModal(false)}
                aria-label="Kapat"
              >
                <X size={14} />
              </button>
            </div>

            <form onSubmit={handleSubmitDemo} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <span className="mono-label">{lang === 'tr' ? 'KURUMSAL E-POSTA *' : 'WORK EMAIL *'}</span>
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
                <span className="mono-label">{lang === 'tr' ? 'FİRMA ÜNVANI' : 'COMPANY NAME'}</span>
                <input
                  type="text"
                  className="input-control"
                  value={demoCompany}
                  onChange={(e) => setDemoCompany(e.target.value)}
                  placeholder="Anadolu Makine San. A.Ş."
                />
              </label>
              <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <span className="mono-label">{lang === 'tr' ? 'TELEFON (OPSİYONEL)' : 'PHONE (OPTIONAL)'}</span>
                <input
                  type="tel"
                  className="input-control"
                  value={demoPhone}
                  onChange={(e) => setDemoPhone(e.target.value)}
                  placeholder="+90 212 000 00 00"
                />
              </label>
              <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <span className="mono-label">{lang === 'tr' ? 'MAKİNE / STANDART NOTU' : 'MACHINERY / COMPLIANCE SCOPE'}</span>
                <textarea
                  className="input-control"
                  rows={3}
                  value={demoNotes}
                  onChange={(e) => setDemoNotes(e.target.value)}
                  placeholder="(EU) 2023/1230 + PED + Air-Gapped Tauri kurulum talebi"
                />
              </label>

              {demoError ? (
                <div className="pill danger" style={{ padding: '6px 10px' }}>{demoError}</div>
              ) : null}
              {demoSuccess ? (
                <div className="pill ok" style={{ padding: '8px 10px' }}>{demoSuccess}</div>
              ) : null}

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 6 }}>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => setShowDemoModal(false)}>
                  {lang === 'tr' ? 'Kapat' : 'Close'}
                </button>
                <button type="submit" className="btn btn-primary btn-sm" disabled={demoSubmitting}>
                  {demoSubmitting
                    ? (lang === 'tr' ? 'Gönderiliyor…' : 'Sending…')
                    : (lang === 'tr' ? 'Demo Talebi Gönder →' : 'Submit Demo Request →')}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
