import type { RuleDomain, RuleNode } from './types.js';

export interface CertificationFamilyCoverage {
  id: 'iso_management' | 'eu_ce_marking' | 'food_safety_haccp' | 'sectoral_regional';
  familyTr: string;
  familyEn: string;
  worldScopeTr: string;
  worldScopeEn: string;
  coreStandardsTr: string;
  phase2StandardsTr: string;
  domains: RuleDomain[];
  liveRuleCount: number;
  statusLabelTr: string;
}

/**
 * Dynamically derives the 4-family global certification matrix directly from the compiled AST RulePack
 * so rule counts never drift from the canonical rule catalog.
 */
export function buildGlobalCoverageCatalog(allRules: readonly RuleNode[]): CertificationFamilyCoverage[] {
  const countDomains = (domains: readonly RuleDomain[]): number =>
    allRules.filter((r) => domains.includes(r.domain)).length;

  return [
    {
      id: 'iso_management',
      familyTr: 'ISO Yönetim Sistemleri',
      familyEn: 'ISO Management Systems',
      worldScopeTr:
        "ISO'nun 25.000+ standardı içinde ~50–80 Yönetim Sistemi Standardı; pratikte sertifikalanan ~12 ana küresel çekirdek",
      worldScopeEn: '~50–80 Management System Standards (~12 widely certified global core frameworks)',
      coreStandardsTr: 'ISO 9001:2026 (Kalite · İklim & Etik) + ISO 22000:2018 (Gıda Güvenliği)',
      phase2StandardsTr:
        'ISO 14001:2015+Amd 1 (Çevre) · ISO 45001:2018+Amd 1 (İSG) · ISO/IEC 27001:2022 (BGYS 93 SoA) · ISO 13485:2016 (Tıbbi Cihaz KYS) · ISO 50001:2018 (Enerji)',
      domains: ['iso9001_2026', 'iso_ims'],
      liveRuleCount: countDomains(['iso9001_2026', 'iso_ims']),
      statusLabelTr: 'CANLI · AST AKTİF'
    },
    {
      id: 'eu_ce_marking',
      familyTr: 'AB CE İşaretlemesi',
      familyEn: 'EU CE Marking Directives & Regulations',
      worldScopeTr: "20+ ürün grubu altında 30'a yakın ayrı AB Yeni Yaklaşım direktif ve tüzüğü",
      worldScopeEn: '~30 EU New Legislative Framework Directives & Regulations across 20+ product sectors',
      coreStandardsTr:
        '2006/42/EC & (EU) 2023/1230 Makine · LVD · EMC · RED + CRA · RoHS 3 BOM · PED (2014/68/EU) · SPVD · ATEX (2014/34/EU)',
      phase2StandardsTr:
        'Yapı Malzemeleri CPR (EU) 2024/3110 (DoPC + EPD/DPP) · Tıbbi Cihaz MDR (EU) 2017/745 (GSPR + NB + UDI) · KKD PPE (EU) 2016/425 · Oyuncak 2009/48/EC (EN 71)',
      domains: ['machinery', 'electrical', 'radio_cyber', 'pressure_atex', 'ce_extended'],
      liveRuleCount: countDomains(['machinery', 'electrical', 'radio_cyber', 'pressure_atex', 'ce_extended']),
      statusLabelTr: 'CANLI · AST AKTİF'
    },
    {
      id: 'food_safety_haccp',
      familyTr: 'Gıda Güvenliği & HACCP',
      familyEn: 'Food Safety, Retail GFSI & Religious Schemes',
      worldScopeTr: 'Temel Codex HACCP üzerine kurulu 10+ GFSI onaylı küresel perakende & inanç sertifikasyon şeması',
      worldScopeEn: '10+ GFSI benchmarked global retail schemes plus religious certification frameworks',
      coreStandardsTr:
        'Codex HACCP (7 Prensip / Karar Ağacı) · EN 1672-2:2020 (Gıda Makinesi Hijyeni) · (EC) 1935/2004 & GMP 2023/2006',
      phase2StandardsTr:
        'FSSC 22000 v6 (TACCP/VACCP/Kültür) · BRCGS Issue 9 (4h Geri Çağırma) · IFS Food v8 (KO Denetimi) · SQF Ed. 9 & GLOBALG.A.P. v6 · Helal (OIC/SMIIC 1) & Kosher',
      domains: ['haccp_food', 'gfsi_food'],
      liveRuleCount: countDomains(['haccp_food', 'gfsi_food']),
      statusLabelTr: 'CANLI · AST AKTİF'
    },
    {
      id: 'sectoral_regional',
      familyTr: 'Sektörel & Bölgesel Özel Rejimler',
      familyEn: 'Sectoral & Regional Export Regimes',
      worldScopeTr: 'Otomotiv, havacılık/savunma, kimya (REACH/KKDİK) ve ABD/İngiltere pazar giriş rejimleri',
      worldScopeEn: '20+ mandatory sector and regional conformity regimes (Automotive, Aerospace, Chemical, US, UK)',
      coreStandardsTr: 'V1–V3 odak kapsamı dışında tutulmuştu (çekirdek CE/ISO önceliği)',
      phase2StandardsTr:
        'IATF 16949:2016 (APQP/PPAP/FMEA) · AS9100D (AS9102 FAI & Sahte Parça) · REACH & TR KKDİK (SVHC/SCIP/KDU GBF) · ABD FDA 21 CFR (Part 11/FSMA/QMSR) · UKCA (UK SI DoC)',
      domains: ['sectoral_global'],
      liveRuleCount: countDomains(['sectoral_global']),
      statusLabelTr: 'CANLI · AST AKTİF'
    }
  ];
}
