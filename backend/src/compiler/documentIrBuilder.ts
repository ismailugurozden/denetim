import {
  evaluatePhase2Regimes,
  type DagCompilationResult,
  type DirectiveDecision,
  type DocumentIR,
  type DocumentSectionIR,
  type EvidenceLock,
  type ProductParameterVector
} from '@isohaccp/compiler-core';

const DRAFT_WATERMARK_TR =
  'ÖN TASLAK (DRAFT) — RESMİ UYGUNLUK BEYANI DEĞİLDİR — ONAYSIZ MÜHENDİSLİK ÇIKTISI';
const DRAFT_WATERMARK_EN =
  'PRELIMINARY DRAFT — NOT A LEGALLY BINDING DECLARATION — UNAPPROVED ENGINEERING OUTPUT';

const LEGAL_DISCLAIMER_TR =
  'YASAL SORUMLULUK SINIRLAMASI (TBK m.115-116, 7223 Sayılı Kanun & EU Blue Guide): İşbu doküman, imalatçı tarafından sağlanan teknik parametreler esas alınarak deterministik uyumluluk derleyicisi tarafından üretilmiş ÖN TASLAK niteliğindedir. Nihai CE işaretlemesi, AB Uygunluk Beyanı (DoC) imzalanması, akredite laboratuvar testlerinin tamamlanması ve Onaylanmış Kuruluş uygunluk değerlendirmesinden münhasıran imalatçı sorumludur. Açık kanıt kilitleri ([..._GEREKLİ]) kapatılmadan ürün piyasaya arz edilemez.';

const LEGAL_DISCLAIMER_EN =
  'STATUTORY LIABILITY FIREWALL (Turkish Code of Obligations Art. 115-116, Law No. 7223 & EU Blue Guide): This document is a PRELIMINARY DRAFT generated deterministically from manufacturer-supplied engineering parameters. The manufacturer retains sole statutory responsibility for final CE marking, executing the EU Declaration of Conformity, completing accredited laboratory tests, and obtaining Notified Body conformity assessment. Placing on the market is prohibited while evidence locks ([..._GEREKLİ]) remain unresolved.';

function formatBoolTr(val: boolean): string {
  return val ? 'Evet' : 'Hayır';
}

function formatBoolEn(val: boolean): string {
  return val ? 'Yes' : 'No';
}

function formatDirectiveStatusTr(status: DirectiveDecision['status']): string {
  switch (status) {
    case 'active_in_doc':
      return "DoC'da Aktif";
    case 'excluded_by_mutual_exclusion':
      return 'Karşılıklı Dışlama (Hariç)';
    case 'not_applicable':
      return 'Uygulanmaz';
  }
}

function formatDirectiveStatusEn(status: DirectiveDecision['status']): string {
  switch (status) {
    case 'active_in_doc':
      return 'Active in DoC';
    case 'excluded_by_mutual_exclusion':
      return 'Excluded (Mutual Exclusion)';
    case 'not_applicable':
      return 'Not Applicable';
  }
}

function formatLockStatusTr(lock: EvidenceLock): string {
  return lock.status === 'unlocked' ? 'AÇIK (DOĞRULANDI)' : 'KİLİTLİ (BEKLEMEDE)';
}

function formatLockStatusEn(lock: EvidenceLock): string {
  return lock.status === 'unlocked' ? 'UNLOCKED (VERIFIED)' : 'LOCKED (PENDING)';
}

function buildCoverSection(
  vector: ProductParameterVector,
  dag: DagCompilationResult,
  compiledAtUtc: string,
  draftVersion: string,
  unresolvedLockCount: number
): DocumentSectionIR {
  const totalLocks = dag.evidenceLocks.length;
  const unlockedCount = totalLocks - unresolvedLockCount;

  const metaRows: Array<{ tr: string[]; en: string[] }> = [
    { tr: ['Ürün Adı', vector.productName], en: ['Product Name', vector.productName] },
    { tr: ['Model Kodu / Seri Ön Eki', `${vector.modelCode} / ${vector.serialPrefix}`], en: ['Model Code / Serial Prefix', `${vector.modelCode} / ${vector.serialPrefix}`] },
    { tr: ['İmalatçı Unvanı', vector.manufacturerName], en: ['Manufacturer Name', vector.manufacturerName] },
    { tr: ['İmalatçı VKN', vector.manufacturerVkn], en: ['Manufacturer Tax ID (VKN)', vector.manufacturerVkn] },
    { tr: ['İmalatçı Adresi', vector.manufacturerAddress], en: ['Manufacturer Address', vector.manufacturerAddress] },
    {
      tr: ['Yetkili Temsilci (AB/TR)', vector.authorizedRepresentative || 'Belirtilmedi (İmalatçı Doğrudan Sorumlu)'],
      en: ['Authorized Representative', vector.authorizedRepresentative || 'Not specified (Manufacturer directly liable)']
    },
    { tr: ['Piyasaya Arz Tarihi', vector.marketDate], en: ['Target Market Placement Date', vector.marketDate] },
    { tr: ['Derleme Zamanı (UTC)', compiledAtUtc], en: ['Compiled At (UTC)', compiledAtUtc] },
    { tr: ['Taslak Sürüm Kimliği', draftVersion], en: ['Draft Version ID', draftVersion] },
    { tr: ['Çıktı Dili', vector.outputLanguage.toUpperCase()], en: ['Output Language', vector.outputLanguage.toUpperCase()] },
    { tr: ['Girdi Yükü SHA-256', dag.inputSha256], en: ['Input Payload SHA-256', dag.inputSha256] },
    { tr: ['Kural Paketi Sürüm / SHA-256', `${dag.rulePackVersion} / ${dag.rulePackSha256}`], en: ['RulePack Version / SHA-256', `${dag.rulePackVersion} / ${dag.rulePackSha256}`] },
    {
      tr: ['Kanıt Kilitleri Durumu', `${unresolvedLockCount} Kilitli / ${unlockedCount} Açık (Toplam ${totalLocks})`],
      en: ['Evidence Lock Status', `${unresolvedLockCount} Locked / ${unlockedCount} Unlocked (Total ${totalLocks})`]
    },
    {
      tr: ['Onaylanmış Kuruluş Zorunluluğu', dag.notifiedBodyMandatory ? '[ONAYLANMIŞ_KURULUŞ_ZORUNLU] Evet' : 'Hayır (İmalatçı İç Kontrolü / Modül A)'],
      en: ['Notified Body Mandatory', dag.notifiedBodyMandatory ? '[ONAYLANMIŞ_KURULUŞ_ZORUNLU] Yes' : 'No (Internal Production Control / Module A)']
    }
  ];

  return {
    sectionId: 'sec-01-cover-legal',
    headingTr: '1. Kapak, Kriptografik İzlenebilirlik ve Yasal Taslak Güvenlik Duvarı',
    headingEn: '1. Cover, Cryptographic Traceability & Legal Draft Firewall',
    paragraphsTr: [
      `${vector.productName} (${vector.modelCode}) ürünü için deterministik mevzuat uyumluluk derlemesi ${compiledAtUtc} tarihinde UTC zaman damgası ile tamamlanmıştır.`,
      `YASAL TASLAK BEYANI (TBK m.115-116, 7223 Sayılı Ürün Güvenliği ve Teknik Düzenlemeler Kanunu ve EU Blue Guide 2022): Bu teknik dosya taslağı, yalnızca imalatçı tarafından beyan edilen parametrelere göre deterministik kurallar uygulanarak oluşturulmuştur. Ağır kusur ve kanundan doğan emredici hükümler saklı kalmak üzere mühendislik danışmanlığı/yazılım çıktısı nihai uygunluk beyanı yerine geçmez; 7223 S.K. m.7 uyarınca piyasaya arz öncesi tüm zorunlu test ve belgelendirme yükümlülükleri imalatçıya aittir.`,
      `Denetim İzi Özeti: Girdi SHA-256 = ${dag.inputSha256} | Kural Paketi SHA-256 = ${dag.rulePackSha256} | Kapatılmamış Kanıt Kilidi Sayısı = ${unresolvedLockCount}.`
    ],
    paragraphsEn: [
      `Deterministic regulatory compliance compilation for ${vector.productName} (${vector.modelCode}) was completed at ${compiledAtUtc} UTC.`,
      `LEGAL DRAFT FIREWALL (Turkish Code of Obligations Art. 115-116, Law No. 7223 on Product Safety and Technical Regulations & EU Blue Guide 2022): This technical file draft has been compiled deterministically solely from manufacturer-declared parameters. Without prejudice to mandatory statutory provisions, software-generated compliance drafts do not constitute a signed EU Declaration of Conformity; under Law No. 7223 Art. 7, all pre-market testing and certification duties remain exclusively with the manufacturer.`,
      `Audit Trail Summary: Input SHA-256 = ${dag.inputSha256} | RulePack SHA-256 = ${dag.rulePackSha256} | Unresolved Evidence Locks = ${unresolvedLockCount}.`
    ],
    table: {
      headersTr: ['Teknik & Hukuki Parametre', 'Derlenen Değer / Kriptografik Özet'],
      headersEn: ['Technical & Legal Parameter', 'Compiled Value / Cryptographic Digest'],
      rows: metaRows
    }
  };
}

function buildEuDocSection(
  vector: ProductParameterVector,
  dag: DagCompilationResult
): DocumentSectionIR {
  const allDirectives: DirectiveDecision[] = [...dag.docDirectives, ...dag.excludedDirectives];
  const directiveRows: Array<{ tr: string[]; en: string[] }> =
    allDirectives.length > 0
      ? allDirectives.map((d) => ({
          tr: [d.code, d.nameTr, formatDirectiveStatusTr(d.status), d.legalBasis, d.reasonTr],
          en: [d.code, d.nameEn, formatDirectiveStatusEn(d.status), d.legalBasis, d.reasonEn]
        }))
      : [
          {
            tr: ['N/A', 'Aktif veya Hariç Tutulan Direktif Kaydı Yok', 'Uygulanmaz', '-', 'Girdi vektörü herhangi bir AB direktifi tetiklemedi.'],
            en: ['N/A', 'No Active or Excluded Directives', 'Not Applicable', '-', 'Input vector triggered no EU directives.']
          }
        ];

  const standardsList =
    dag.technicalFileStandards.length > 0
      ? dag.technicalFileStandards.join(', ')
      : 'Girdi profili için ek harmonize standart listesi atanmadı.';
  const standardsListEn =
    dag.technicalFileStandards.length > 0
      ? dag.technicalFileStandards.join(', ')
      : 'No additional harmonized standards assigned for this input profile.';

  const activeCodes = dag.docDirectives.map((d) => d.code).join(', ') || 'Yok / None';
  const excludedCodes = dag.excludedDirectives.map((d) => d.code).join(', ') || 'Yok / None';

  return {
    sectionId: 'sec-02-eu-doc',
    headingTr: '2. AB Uygunluk Beyanı (EU DoC) Taslağı ve Karşılıklı Dışlama Matrisi',
    headingEn: '2. EU Declaration of Conformity (DoC) Draft & Mutual Exclusion Matrix',
    paragraphsTr: [
      `768/2008/EC Sayılı Karar Ek III ve 7223 Sayılı Kanun uyarınca imalatçı ${vector.manufacturerName} (VKN: ${vector.manufacturerVkn}), ${vector.productName} (${vector.modelCode}) ürününün aşağıda "DoC'da Aktif" olarak listelenen AB direktiflerine uygunluğunu taslak olarak değerlendirmiştir. [ONAY_GEREKLİ] Tüm kanıt kilitleri kapatılmadan işbu AB Uygunluk Beyanı imzalanamaz.`,
      `Karşılıklı Dışlama (Mutual Exclusion) Kuralı: EU Blue Guide §2.1, Makine Rehberi §90 ve RED Rehberi uyarınca Makine Direktifi/Yönetmeliği (2006/42/EC veya (EU) 2023/1230) kapsamındaki ürünlerde LVD (2014/35/EU) DoC üzerinde ayrıca beyan edilmez (emniyet hedefleri Ek I §1.5.1 kapsamındadır). Benzer şekilde RED (2014/53/EU) kapsamındaki radyo ekipmanlarında LVD (2014/35/EU) ve EMC (2014/30/EU) Madde 3(1)(a)-(b) içine emildiği için DoC'dan hariç tutulur.`,
      `DoC Aktif Direktifler: ${activeCodes} | Hariç Tutulan / Uygulanmaz Direktifler: ${excludedCodes}.`,
      `Teknik Dosyada Referans Alınan Harmonize ve Teknik Standartlar: ${standardsList}.`
    ],
    paragraphsEn: [
      `Pursuant to Decision No 768/2008/EC Annex III and Law No. 7223, manufacturer ${vector.manufacturerName} (Tax ID: ${vector.manufacturerVkn}) has compiled this draft EU Declaration of Conformity for ${vector.productName} (${vector.modelCode}) covering the active directives listed below. [ONAY_GEREKLİ] This DoC must not be signed until all evidence locks are resolved.`,
      `Mutual Exclusion Rule: Per EU Blue Guide §2.1, Machinery Guide §90, and the RED Guide, machinery within the scope of 2006/42/EC or Regulation (EU) 2023/1230 MUST NOT list LVD (2014/35/EU) separately on the DoC (electrical safety objectives are absorbed under Annex I §1.5.1). Likewise, radio equipment under RED (2014/53/EU) absorbs LVD and EMC under Article 3(1)(a)-(b) and excludes them from the DoC.`,
      `Active DoC Directives: ${activeCodes} | Excluded / Not Applicable Directives: ${excludedCodes}.`,
      `Harmonized & Technical Standards Referenced in Technical File: ${standardsListEn}.`
    ],
    table: {
      headersTr: ['Direktif Kodu', 'Mevzuat Adı', 'DoC Statüsü', 'Hukuki Dayanak', 'Deterministik Gerekçe (LVD/EMC Dışlama Dahil)'],
      headersEn: ['Directive Code', 'Legislation Title', 'DoC Status', 'Legal Basis', 'Deterministic Rationale (incl. LVD/EMC Exclusion)'],
      rows: directiveRows
    }
  };
}

function buildIso12100And13849Section(dag: DagCompilationResult): DocumentSectionIR {
  const s = dag.iso13849;
  const rows: Array<{ tr: string[]; en: string[] }> =
    dag.iso12100Matrix.length > 0
      ? dag.iso12100Matrix.map((h) => ({
          tr: [
            h.hazardId,
            `${h.hazardGroupTr} (${h.source})`,
            `${h.initialRiskScore} (${h.initialRiskLevel})`,
            `1) ${h.step1InherentlySafeTr} | 2) ${h.step2SafeguardingTr} | 3) ${h.step3InformationForUseTr}`,
            `${h.residualRiskScore} (${h.residualRiskLevel})`,
            h.normativeRef
          ],
          en: [
            h.hazardId,
            `${h.hazardGroupEn} (${h.source})`,
            `${h.initialRiskScore} (${h.initialRiskLevel})`,
            `1) ${h.step1InherentlySafeEn} | 2) ${h.step2SafeguardingEn} | 3) ${h.step3InformationForUseEn}`,
            `${h.residualRiskScore} (${h.residualRiskLevel})`,
            h.normativeRef
          ]
        }))
      : [
          {
            tr: [
              'HZ-000',
              'Mekanik/Elektriksel Tehlike Tetiklenmedi',
              '1 (LOW)',
              'Girdi vektöründe hareketli parça veya yüksek gerilim/basınç parametreleri düşük risk eşiğin altındadır.',
              '1 (LOW)',
              'EN ISO 12100:2010'
            ],
            en: [
              'HZ-000',
              'No Mechanical/Electrical Hazard Triggered',
              '1 (LOW)',
              'Moving parts, high voltage, or pressure parameters in the input vector are below elevated risk thresholds.',
              '1 (LOW)',
              'EN ISO 12100:2010'
            ]
          }
        ];

  return {
    sectionId: 'sec-03-iso12100-13849',
    headingTr: '3. EN ISO 12100 Risk Değerlendirme Matrisi ve EN ISO 13849-1 Emniyet Fonksiyonu (PLr)',
    headingEn: '3. EN ISO 12100 Risk Assessment Matrix & EN ISO 13849-1 Safety Function (PLr)',
    paragraphsTr: [
      `EN ISO 12100:2010 Madde 6 uyarınca 3 adımlı yinelemeli risk azaltma metodolojisi uygulanmıştır: (1) Tasarımla Doğal Güvenlik, (2) Teknik Koruyucular ve Tamamlayıcı Koruma Önlemleri, (3) Kullanım Bilgileri ve Uyarılar.`,
      `EN ISO 13849-1:2023 Kontrol Sistemlerinin Emniyete İlişkin Kısımları (SRP/CS) Değerlendirmesi — Emniyet Fonksiyonu: "${s.safetyFunctionName}". Girdi Risk Grafiği Parametreleri: Şiddet=${s.severity}, Maruziyet Sıklığı=${s.frequency}, Tehlikeden Kaçınma Olasılığı=${s.possibility}.`,
      `Hesaplanan Gerekli Performans Seviyesi: PLr = ${s.requiredPlr.toUpperCase()} | Önerilen Mimari Kategori: Kategori ${s.recommendedCategory} | Minimum MTTFd >= ${s.minMttfdYears} yıl | Minimum DCavg >= %${s.minDcAvgPercent}. Gerekçe: ${s.rationaleTr} [TEST_RAPORU_GEREKLİ]`
    ],
    paragraphsEn: [
      `Pursuant to EN ISO 12100:2010 Clause 6, the 3-step iterative risk reduction methodology has been applied: (1) Inherently safe design measures, (2) Safeguarding and complementary protective measures, (3) Information for use.`,
      `EN ISO 13849-1:2023 Safety-Related Parts of Control Systems (SRP/CS) Assessment — Safety Function: "${s.safetyFunctionName}". Risk Graph Parameters: Severity=${s.severity}, Frequency=${s.frequency}, Possibility of Avoidance=${s.possibility}.`,
      `Computed Required Performance Level: PLr = ${s.requiredPlr.toUpperCase()} | Recommended Architecture Category: Category ${s.recommendedCategory} | Minimum MTTFd >= ${s.minMttfdYears} years | Minimum DCavg >= ${s.minDcAvgPercent}%. Rationale: ${s.rationaleEn} [TEST_RAPORU_GEREKLİ]`
    ],
    table: {
      headersTr: ['Tehlike ID', 'Tehlike Grubu ve Kaynak', 'İlk Risk', '3 Adımlı Risk Azaltma Önlemleri', 'Kalıntı Risk', 'Normatif Referans'],
      headersEn: ['Hazard ID', 'Hazard Group & Source', 'Initial Risk', '3-Step Risk Reduction Measures', 'Residual Risk', 'Normative Ref'],
      rows
    }
  };
}

function buildHaccpSection(
  vector: ProductParameterVector,
  dag: DagCompilationResult
): DocumentSectionIR {
  const plan = dag.haccpPlan;

  if (!plan.applicable) {
    return {
      sectionId: 'sec-04-haccp-hygiene',
      headingTr: '4. Gıda Güvenliği / HACCP Planı ve EN 1672-2 Hijyenik Tasarım (Uygulanmaz / N/A)',
      headingEn: '4. Food Safety / HACCP Plan & EN 1672-2 Hygienic Design (Not Applicable / N/A)',
      paragraphsTr: [
        `Uygulanmazlık (N/A) Gerekçesi: İmalatçı girdi vektöründe foodContact=${formatBoolTr(vector.foodContact)} ve isFoodProcessFacility=${formatBoolTr(vector.isFoodProcessFacility)} olarak beyan edilmiştir. Bu nedenle ekipman gıda ile temas eden veya gıda işleme tesisi sınıfında yer almadığından (EC) 852/2004, Codex HACCP CXC 1-1969, ISO 22000:2018 §8.5 ve EN 1672-2 hijyenik tasarım gereklilikleri bu dosya için UYGULANMAZ (N/A) olarak kayıt altına alınmıştır.`,
        `Ürünün ileride gıda proses hattında kullanılması öngörülürse, gıda temas malzemesi migrasyon testleri ((EC) 1935/2004) ve Ra <= 0.8 µm yüzey pürüzlülüğü doğrulaması yapılarak yeniden derleme yapılmalıdır.`
      ],
      paragraphsEn: [
        `Non-Applicability (N/A) Justification: The manufacturer declared foodContact=${formatBoolEn(vector.foodContact)} and isFoodProcessFacility=${formatBoolEn(vector.isFoodProcessFacility)}. Consequently, Regulation (EC) No 852/2004, Codex HACCP CXC 1-1969, ISO 22000:2018 §8.5, and EN 1672-2 hygienic design obligations are formally documented as NOT APPLICABLE (N/A) for this compilation.`,
        `Should the equipment later be deployed in food processing lines, recompilation with food-contact migration tests ((EC) 1935/2004) and Ra <= 0.8 µm surface roughness verification is mandatory.`
      ],
      table: {
        headersTr: ['Hijyen / Gıda Güvenliği Kriteri', 'Durum', 'Normatif Dayanak'],
        headersEn: ['Hygiene / Food Safety Criterion', 'Status', 'Normative Basis'],
        rows: [
          {
            tr: ['Gıda Teması (foodContact)', formatBoolTr(vector.foodContact), '(EC) No 1935/2004 & (EU) 10/2011'],
            en: ['Food Contact (foodContact)', formatBoolEn(vector.foodContact), '(EC) No 1935/2004 & (EU) 10/2011']
          },
          {
            tr: ['Gıda İşleme Tesisi (isFoodProcessFacility)', formatBoolTr(vector.isFoodProcessFacility), 'Codex CXC 1-1969 / ISO 22000:2018'],
            en: ['Food Process Facility (isFoodProcessFacility)', formatBoolEn(vector.isFoodProcessFacility), 'Codex CXC 1-1969 / ISO 22000:2018']
          },
          {
            tr: ['Hijyen Bölgesi Sınıflandırması', plan.hygieneZoneClassification, 'EN 1672-2:2020 & EHEDG Doc. 8'],
            en: ['Hygiene Zone Classification', plan.hygieneZoneClassification, 'EN 1672-2:2020 & EHEDG Doc. 8']
          }
        ]
      }
    };
  }

  const stepRows: Array<{ tr: string[]; en: string[] }> =
    plan.evaluatedSteps.length > 0
      ? plan.evaluatedSteps.map((st) => ({
          tr: [
            `${st.stepId} — ${st.processStep}`,
            `${st.hazardType.toUpperCase()}: ${st.hazardDescription}`,
            String(st.riskScore),
            `${st.classification} (${st.decisionPath})`,
            st.criticalLimitText,
            `İzleme: ${st.monitoringMethod} | Düzeltici Faaliyet: ${st.correctiveAction}`,
            st.verificationRecordLock
          ],
          en: [
            `${st.stepId} — ${st.processStep}`,
            `${st.hazardType.toUpperCase()}: ${st.hazardDescription}`,
            String(st.riskScore),
            `${st.classification} (${st.decisionPath})`,
            st.criticalLimitText,
            `Monitoring: ${st.monitoringMethod} | Corrective Action: ${st.correctiveAction}`,
            st.verificationRecordLock
          ]
        }))
      : [
          {
            tr: [
              'HACCP-00',
              'Henüz proses adımı girilmedi',
              '-',
              'PRP',
              'Gıda temas proses adımları tanımlanmalıdır',
              '[KANIT_GEREKLİ] Akış şeması ve tehlike analizi adımlarını ekleyin',
              '[KANIT_GEREKLİ]'
            ],
            en: [
              'HACCP-00',
              'No process steps provided yet',
              '-',
              'PRP',
              'Food contact process steps must be defined',
              '[KANIT_GEREKLİ] Supply process flow steps and hazard analysis inputs',
              '[KANIT_GEREKLİ]'
            ]
          }
        ];

  return {
    sectionId: 'sec-04-haccp-hygiene',
    headingTr: '4. Gıda Güvenliği / HACCP CCP & OPRP Planı ve EN 1672-2 Hijyenik Tasarım',
    headingEn: '4. Food Safety / HACCP CCP & OPRP Plan & EN 1672-2 Hygienic Design',
    paragraphsTr: [
      `Codex Alimentarius HACCP (CXC 1-1969 Rev. 2022), ISO 22000:2018 §8.5, (EC) 852/2004 ve EN 1672-2:2020 kapsamında hijyenik tasarım ve tehlike kontrol planı derlenmiştir.`,
      `Hijyenik Tasarım Parametreleri — Bölge Sınıfı: ${plan.hygieneZoneClassification} | Maksimum Yüzey Pürüzlülüğü: Ra <= ${plan.surfaceRoughnessRequirementRaUm} µm | Malzeme Gereksinimi: ${plan.materialRequirement} | İşlem Sıcaklığı: ${vector.processTempC} °C.`,
      `Karar Ağacı (Q1-Q4) Özeti: CCP Sayısı = ${plan.ccpCount} | OPRP Sayısı = ${plan.oprpCount} | PRP Sayısı = ${plan.prpCount}. [SERTİFİKA_GEREKLİ]`
    ],
    paragraphsEn: [
      `Hygienic design and hazard control plan compiled under Codex Alimentarius HACCP (CXC 1-1969 Rev. 2022), ISO 22000:2018 §8.5, (EC) 852/2004, and EN 1672-2:2020.`,
      `Hygienic Design Requirements — Zone Classification: ${plan.hygieneZoneClassification} | Maximum Surface Roughness: Ra <= ${plan.surfaceRoughnessRequirementRaUm} µm | Material Requirement: ${plan.materialRequirement} | Process Temperature: ${vector.processTempC} °C.`,
      `Decision Tree (Q1-Q4) Summary: CCP Count = ${plan.ccpCount} | OPRP Count = ${plan.oprpCount} | PRP Count = ${plan.prpCount}. [SERTİFİKA_GEREKLİ]`
    ],
    table: {
      headersTr: ['Adım / Proses', 'Tehlike Türü & Tanımı', 'Risk Skoru', 'Sınıf (Q1-Q4)', 'Kritik Limit', 'İzleme & Düzeltici Faaliyet', 'Doğrulama Kilidi'],
      headersEn: ['Step / Process', 'Hazard Type & Description', 'Risk Score', 'Class (Q1-Q4)', 'Critical Limit', 'Monitoring & Corrective Action', 'Verification Lock'],
      rows: stepRows
    }
  };
}

function buildIso9001Section(dag: DagCompilationResult): DocumentSectionIR {
  const iso = dag.iso9001Gaps;

  const clauseRows: Array<{ tr: string[]; en: string[] }> =
    iso.clauses.length > 0
      ? iso.clauses.map((c) => ({
          tr: [
            c.clause,
            c.titleTr,
            c.is2026NewOrRevised ? 'Evet (2026 Revizyonu)' : 'Mevcut Madde',
            c.status === 'compliant' ? 'UYUMLU' : 'BOŞLUK TESPİT EDİLDİ',
            c.requiredEvidenceLock ? `${c.actionTr} ${c.requiredEvidenceLock}` : c.actionTr
          ],
          en: [
            c.clause,
            c.titleEn,
            c.is2026NewOrRevised ? 'Yes (2026 Revision)' : 'Core Clause',
            c.status === 'compliant' ? 'COMPLIANT' : 'GAP DETECTED',
            c.requiredEvidenceLock ? `${c.actionEn} ${c.requiredEvidenceLock}` : c.actionEn
          ]
        }))
      : [
          {
            tr: ['4.1-10.3', 'ISO 9001:2026 Kapsam Dışı (isoScope=false)', '-', 'UYGULANMAZ', 'İmalatçı Kalite Yönetim Sistemi kapsamını devre dışı bıraktı.'],
            en: ['4.1-10.3', 'ISO 9001:2026 Out of Scope (isoScope=false)', '-', 'NOT APPLICABLE', 'Manufacturer excluded Quality Management System scope.']
          }
        ];

  return {
    sectionId: 'sec-05-iso9001-2026',
    headingTr: '5. ISO 9001:2026 Geçiş ve Boşluk Analizi Matrisi (Madde 4.1–10.3)',
    headingEn: '5. ISO 9001:2026 Transition & Gap Analysis Matrix (Clauses 4.1–10.3)',
    paragraphsTr: [
      `ISO 9001:2026 revizyonu (ISO 9001:2015/Amd 1:2024 İklim Değişikliği Maddeleri 4.1/4.2, Kalite Kültürü ve Etik Davranış Madde 5.1, Dijital İzlenebilirlik ve Risk Temelli İç Tetkik Hedefleri Madde 9.2.2 dahil) için zorunlu geçiş son tarihi ${iso.transitionDeadline} olarak sabitlenmiştir.`,
      `Kapsam Durumu: ${iso.applicable ? 'Aktif' : 'Kapsam Dışı'} | Hazırlık Oranı: %${iso.readinessPercent} | Değerlendirilen Madde Sayısı: ${iso.totalClausesEvaluated} | Tespit Edilen Boşluk: ${iso.gapCount}.`
    ],
    paragraphsEn: [
      `The mandatory 3-year transition deadline for ISO 9001:2026 (incorporating ISO 9001:2015/Amd 1:2024 Climate Change Clauses 4.1/4.2, Quality Culture & Ethical Behaviour Clause 5.1, Digital Traceability, and Risk-Based Internal Audit Objectives Clause 9.2.2) is ${iso.transitionDeadline}.`,
      `Scope Status: ${iso.applicable ? 'Applicable' : 'Out of Scope'} | Readiness Score: ${iso.readinessPercent}% | Clauses Evaluated: ${iso.totalClausesEvaluated} | Gaps Detected: ${iso.gapCount}.`
    ],
    table: {
      headersTr: ['Madde', 'Başlık', '2026 Revizyonu', 'Durum', 'Gerekli Aksiyon & Kanıt Kilidi'],
      headersEn: ['Clause', 'Title', '2026 Revision', 'Status', 'Required Action & Evidence Lock'],
      rows: clauseRows
    }
  };
}

function buildPedAtexBomSection(
  vector: ProductParameterVector,
  dag: DagCompilationResult
): DocumentSectionIR {
  const ped = dag.pedClassification;

  const summaryRows: Array<{ tr: string[]; en: string[] }> = [
    {
      tr: ['PED 2014/68/EU Uygulanabilirlik & Kategori', `${ped.applicable ? 'Evet' : 'Hayır'} — Kategori: ${ped.category} (PS=${ped.psBar} bar, V=${ped.volumeL} L, PS·V=${ped.psTimesV} bar·L)`, ped.rationaleTr],
      en: ['PED 2014/68/EU Applicability & Category', `${ped.applicable ? 'Yes' : 'No'} — Category: ${ped.category} (PS=${ped.psBar} bar, V=${ped.volumeL} L, PS·V=${ped.psTimesV} bar·L)`, ped.rationaleEn]
    },
    {
      tr: ['ATEX 2014/34/EU Patlayıcı Ortam Sınıfı', vector.atexZone, vector.atexZone === 'none' ? 'ATEX bölgesi dışında kullanım beyan edildi.' : '[ONAYLANMIŞ_KURULUŞ_ZORUNLU] EN IEC 60079-0 / EN ISO 80079-36 ateşleme tehlike analizi gereklidir.'],
      en: ['ATEX 2014/34/EU Explosive Atmosphere Zone', vector.atexZone, vector.atexZone === 'none' ? 'Declared for non-ATEX atmosphere operation.' : '[ONAYLANMIŞ_KURULUŞ_ZORUNLU] EN IEC 60079-0 / EN ISO 80079-36 ignition hazard assessment required.']
    },
    {
      tr: ['Elektrik & Kontrol Mimarisi', `AC: ${vector.voltageAc} V | DC: ${vector.voltageDc} V | ${vector.frequencyHz} Hz | ${vector.powerKw} kW | ${vector.ipRating}`, `Elektronik Kontrol: ${formatBoolTr(vector.hasElectronicControl)} | Yazılım/Firmware: ${formatBoolTr(vector.hasSoftwareOrFirmware)}`],
      en: ['Electrical & Control Architecture', `AC: ${vector.voltageAc} V | DC: ${vector.voltageDc} V | ${vector.frequencyHz} Hz | ${vector.powerKw} kW | ${vector.ipRating}`, `Electronic Control: ${formatBoolEn(vector.hasElectronicControl)} | Software/Firmware: ${formatBoolEn(vector.hasSoftwareOrFirmware)}`]
    },
    {
      tr: ['Radyo / Kablosuz & Siber Dayanıklılık (CRA)', `Radyo Modülü: ${formatBoolTr(vector.hasRadioModule)} (${vector.radioProtocols.join(', ') || 'Yok'})`, vector.hasRadioModule ? 'RED 2014/53/EU & Delegated Reg. (EU) 2022/30' : 'Kablosuz haberleşme modülü beyan edilmedi.'],
      en: ['Radio / Wireless & Cyber Resilience (CRA)', `Radio Module: ${formatBoolEn(vector.hasRadioModule)} (${vector.radioProtocols.join(', ') || 'None'})`, vector.hasRadioModule ? 'RED 2014/53/EU & Delegated Reg. (EU) 2022/30' : 'No wireless transceiver module declared.']
    }
  ];

  const bomRows: Array<{ tr: string[]; en: string[] }> = vector.bomRows.map((row) => {
    const flagsTr: string[] = [];
    const flagsEn: string[] = [];
    if (row.safetyComponent) {
      flagsTr.push('Emniyet Bileşeni');
      flagsEn.push('Safety Component');
    }
    if (row.foodContactSurface) {
      flagsTr.push('Gıda Teması');
      flagsEn.push('Food Contact');
    }
    if (row.isRadioTransceiver) {
      flagsTr.push('Radyo Alıcı-Verici');
      flagsEn.push('Radio Transceiver');
    }
    if (row.hasMovingElement) {
      flagsTr.push('Hareketli Parça');
      flagsEn.push('Moving Element');
    }
    const specs: string[] = [];
    if (row.material) specs.push(row.material);
    if (row.voltageAcV !== undefined) specs.push(`${row.voltageAcV}VAC`);
    if (row.voltageDcV !== undefined) specs.push(`${row.voltageDcV}VDC`);
    if (row.pressureBar !== undefined) specs.push(`${row.pressureBar} bar`);
    if (row.temperatureC !== undefined) specs.push(`${row.temperatureC} °C`);

    return {
      tr: [
        row.partCode,
        `${row.name} (${row.quantity} ${row.unit})`,
        row.category,
        specs.join(', ') || '-',
        flagsTr.join(', ') || 'Standart'
      ],
      en: [
        row.partCode,
        `${row.name} (${row.quantity} ${row.unit})`,
        row.category,
        specs.join(', ') || '-',
        flagsEn.join(', ') || 'Standard'
      ]
    };
  });

  const tableHeadersTr =
    bomRows.length > 0
      ? ['Parça Kodu / Parametre', 'Bileşen Adı & Miktar / Değer', 'Kategori', 'Malzeme & Teknik Değerler', 'Uyumluluk Bayrakları / Not']
      : ['Alt Sistem / Parametre', 'Değer / Sınıflandırma', 'Teknik & Normatif Değerlendirme'];

  const tableHeadersEn =
    bomRows.length > 0
      ? ['Part Code / Parameter', 'Component & Qty / Value', 'Category', 'Material & Ratings', 'Compliance Flags / Note']
      : ['Subsystem / Parameter', 'Value / Classification', 'Technical & Normative Evaluation'];

  const combinedRows: Array<{ tr: string[]; en: string[] }> =
    bomRows.length > 0
      ? [
          ...summaryRows.map((r) => ({
            tr: [r.tr[0], r.tr[1], 'SİSTEM ÖZETİ', '-', r.tr[2]],
            en: [r.en[0], r.en[1], 'SYSTEM SUMMARY', '-', r.en[2]]
          })),
          ...bomRows
        ]
      : summaryRows;

  return {
    sectionId: 'sec-06-ped-atex-bom',
    headingTr: '6. Basınçlı Ekipmanlar (PED), ATEX ve Malzeme Listesi (BOM) Teknik Özeti',
    headingEn: '6. Pressure Equipment (PED), ATEX & Bill of Materials (BOM) Technical Summary',
    paragraphsTr: [
      `Basınçlı Ekipmanlar Direktifi (2014/68/EU): Akışkan Grubu=${vector.fluidGroup}, Maksimum İzin Verilebilir Basınç PS=${ped.psBar} bar, Hacim V=${ped.volumeL} L, PS·V=${ped.psTimesV} bar·L -> Sınıflandırma: ${ped.category} (Onaylanmış Kuruluş Zorunlu: ${formatBoolTr(ped.notifiedBodyRequired)}). ${ped.rationaleTr}`,
      `ATEX (2014/34/EU) Bölge Sınıfı: ${vector.atexZone}. Toplam Malzeme Listesi (BOM) Kalemi: ${vector.bomRows.length}.`
    ],
    paragraphsEn: [
      `Pressure Equipment Directive (2014/68/EU): Fluid Group=${vector.fluidGroup}, Max Allowable Pressure PS=${ped.psBar} bar, Volume V=${ped.volumeL} L, PS·V=${ped.psTimesV} bar·L -> Classification: ${ped.category} (Notified Body Required: ${formatBoolEn(ped.notifiedBodyRequired)}). ${ped.rationaleEn}`,
      `ATEX (2014/34/EU) Zone Classification: ${vector.atexZone}. Total Bill of Materials (BOM) Items: ${vector.bomRows.length}.`
    ],
    table: {
      headersTr: tableHeadersTr,
      headersEn: tableHeadersEn,
      rows: combinedRows
    }
  };
}

function buildEvidenceLocksSection(dag: DagCompilationResult): DocumentSectionIR {
  const total = dag.evidenceLocks.length;
  const locked = dag.evidenceLocks.filter((l) => l.status === 'locked').length;
  const unlocked = total - locked;

  const lockRows: Array<{ tr: string[]; en: string[] }> =
    dag.evidenceLocks.length > 0
      ? dag.evidenceLocks.map((lock) => {
          const refPartsTr: string[] = [];
          const refPartsEn: string[] = [];
          if (lock.reportReference) {
            refPartsTr.push(`Rapor No: ${lock.reportReference}`);
            refPartsEn.push(`Report No: ${lock.reportReference}`);
          }
          if (lock.accreditedLab) {
            refPartsTr.push(`Lab: ${lock.accreditedLab}`);
            refPartsEn.push(`Lab: ${lock.accreditedLab}`);
          }
          if (lock.issuedDate) {
            refPartsTr.push(`Tarih: ${lock.issuedDate}`);
            refPartsEn.push(`Date: ${lock.issuedDate}`);
          }
          if (lock.verifiedByEngineer) {
            refPartsTr.push(`Doğrulayan: ${lock.verifiedByEngineer}`);
            refPartsEn.push(`Verified by: ${lock.verifiedByEngineer}`);
          }

          return {
            tr: [
              lock.lockId,
              `[${lock.prefix}]`,
              `${lock.normativeCode} (${lock.clauseCode})`,
              formatLockStatusTr(lock),
              lock.promptTr,
              refPartsTr.join(' | ') || 'Henüz laboratuvar/sertifika referansı girilmedi'
            ],
            en: [
              lock.lockId,
              `[${lock.prefix}]`,
              `${lock.normativeCode} (${lock.clauseCode})`,
              formatLockStatusEn(lock),
              lock.promptEn,
              refPartsEn.join(' | ') || 'No laboratory/certificate reference supplied yet'
            ]
          };
        })
      : [
          {
            tr: ['LOCK-000', '[KANIT_GEREKLİ]', 'Genel', 'KİLİTLİ (BEKLEMEDE)', 'Nihai imalatçı doğrulama kaydı bekleniyor.', '-'],
            en: ['LOCK-000', '[KANIT_GEREKLİ]', 'General', 'LOCKED (PENDING)', 'Final manufacturer verification record pending.', '-']
          }
        ];

  return {
    sectionId: 'sec-07-evidence-locks',
    headingTr: '7. Zorunlu Kanıt Kilitleri Listesi (Kilitli ve Açık Doğrulama Kapıları)',
    headingEn: '7. Mandatory Evidence Locks Register (Locked & Unlocked Verification Gates)',
    paragraphsTr: [
      `Deterministik uyumluluk motoru tarafından aşağıdaki zorunlu kanıt geçitleri tanımlanmıştır: [TEST_RAPORU_GEREKLİ], [KANIT_GEREKLİ], [SERTİFİKA_GEREKLİ], [ONAY_GEREKLİ], [ONAYLANMIŞ_KURULUŞ_ZORUNLU].`,
      `Özet: Toplam ${total} kanıt kilidinden ${unlocked} adedi akredite rapor/sertifika numarası ile AÇIK (UNLOCKED) duruma getirilmiş, ${locked} adedi ise KİLİTLİ (LOCKED) durumdadır.`
    ],
    paragraphsEn: [
      `The deterministic compliance engine enforces the following mandatory evidence gates: [TEST_RAPORU_GEREKLİ], [KANIT_GEREKLİ], [SERTİFİKA_GEREKLİ], [ONAY_GEREKLİ], [ONAYLANMIŞ_KURULUŞ_ZORUNLU].`,
      `Summary: Out of ${total} total evidence locks, ${unlocked} are UNLOCKED with accredited report/certificate references and ${locked} remain LOCKED pending verification.`
    ],
    table: {
      headersTr: ['Kilit ID', 'Kanıt Geçidi Rozeti', 'Mevzuat / Madde', 'Durum', 'Gereklilik Açıklaması', 'Laboratuvar / Rapor Referansı'],
      headersEn: ['Lock ID', 'Evidence Gate Badge', 'Normative / Clause', 'Status', 'Requirement Description', 'Lab / Report Reference'],
      rows: lockRows
    }
  };
}

const PHASE2_DOMAIN_LABELS_TR: Record<string, string> = {
  iso_ims: 'ISO Entegre Yönetim (14001/45001/27001/13485/50001)',
  ce_extended: 'Genişletilmiş AB CE (CPR/MDR/PPE/Oyuncak)',
  gfsi_food: 'GFSI Gıda & Helal/Kosher (FSSC/BRCGS/IFS/SQF/GAP)',
  sectoral_global: 'Sektörel & Bölgesel (IATF/AS9100/REACH/FDA/UKCA)'
};

const PHASE2_DOMAIN_LABELS_EN: Record<string, string> = {
  iso_ims: 'ISO Integrated Management (14001/45001/27001/13485/50001)',
  ce_extended: 'Extended EU CE (CPR/MDR/PPE/Toys)',
  gfsi_food: 'GFSI Retail Food & Halal/Kosher',
  sectoral_global: 'Sectoral & Regional (IATF/AS9100/REACH/FDA/UKCA)'
};

function buildPhase2GlobalRegimesSection(
  vector: ProductParameterVector,
  dag: DagCompilationResult
): DocumentSectionIR | null {
  const phase2Rules = dag.triggeredRules.filter(
    (r) =>
      r.domain === 'iso_ims' ||
      r.domain === 'ce_extended' ||
      r.domain === 'gfsi_food' ||
      r.domain === 'sectoral_global'
  );
  if (phase2Rules.length === 0) {
    return null;
  }

  const regimeAssessments = evaluatePhase2Regimes(vector);
  const assessmentLinesTr = regimeAssessments.map(
    (a) =>
      `• ${a.regimeCode} (${a.regimeNameTr}): ${a.classificationTr}. Uygunluk Yolu: ${a.conformityRouteTr} Standartlar: ${a.mandatoryStandards.join(', ')}.`
  );
  const assessmentLinesEn = regimeAssessments.map(
    (a) =>
      `• ${a.regimeCode} (${a.regimeNameEn}): ${a.classificationEn}. Conformity Route: ${a.conformityRouteEn} Standards: ${a.mandatoryStandards.join(', ')}.`
  );

  const rows: Array<{ tr: string[]; en: string[] }> = phase2Rules.map((r) => ({
    tr: [
      r.id,
      PHASE2_DOMAIN_LABELS_TR[r.domain] ?? r.domain,
      `${r.normativeCode} (${r.clauseCode})`,
      r.titleTr,
      r.evidenceLockPrefix ? `[${r.evidenceLockPrefix}]` : 'BİLGİ',
      r.evidenceLockPromptTr ?? r.structuralHeadingTr
    ],
    en: [
      r.id,
      PHASE2_DOMAIN_LABELS_EN[r.domain] ?? r.domain,
      `${r.normativeCode} (${r.clauseCode})`,
      r.titleEn,
      r.evidenceLockPrefix ? `[${r.evidenceLockPrefix}]` : 'INFO',
      r.evidenceLockPromptEn ?? r.structuralHeadingEn
    ]
  }));

  return {
    sectionId: 'sec-08-phase2-regimes',
    headingTr: '8. Faz 2 Küresel Standartlar, Sektörel ve Bölgesel Uyumluluk Matrisi',
    headingEn: '8. Phase 2 Global Standards, Sectoral & Regional Compliance Matrix',
    paragraphsTr: [
      `Seçilen uluslararası yönetim sistemi, genişletilmiş AB CE, GFSI perakende gıda ve sektörel/bölgesel ihracat kapsamları uyarınca toplam ${phase2Rules.length} ek Faz 2 AST kuralı deterministik olarak tetiklenmiştir.`,
      ...assessmentLinesTr,
      `Her bir kural maddesi aşağıdaki tabloda zorunlu kanıt geçidi ve uyum gereksinimi ile ilişkilendirilmiştir.`
    ],
    paragraphsEn: [
      `Based on selected international management system, extended EU CE, GFSI retail food, and sectoral/regional export scopes, ${phase2Rules.length} additional Phase 2 AST rules triggered deterministically.`,
      ...assessmentLinesEn,
      `Each normative requirement is mapped below to its mandatory evidence gate and verification deliverable.`
    ],
    table: {
      headersTr: ['Kural ID', 'Sertifikasyon Ailesi', 'Standart / Madde', 'Gereklilik Başlığı', 'Kanıt Kapısı', 'Doğrulama Çıktısı'],
      headersEn: ['Rule ID', 'Certification Family', 'Standard / Clause', 'Requirement Title', 'Evidence Gate', 'Verification Deliverable'],
      rows
    }
  };
}

/**
 * Builds a deterministic, richly structured DocumentIR from validated product parameters,
 * compiled DAG results, and a caller-supplied UTC timestamp.
 */
export function buildDocumentIR(
  vector: ProductParameterVector,
  dag: DagCompilationResult,
  compiledAtUtc: string
): DocumentIR {
  const unresolvedLockCount = dag.evidenceLocks.filter((lock) => lock.status === 'locked').length;
  const draftVersion = `DRAFT-${dag.rulePackVersion}-${dag.inputSha256.slice(0, 8).toUpperCase()}`;

  const sections: DocumentSectionIR[] = [
    buildCoverSection(vector, dag, compiledAtUtc, draftVersion, unresolvedLockCount),
    buildEuDocSection(vector, dag),
    buildIso12100And13849Section(dag),
    buildHaccpSection(vector, dag),
    buildIso9001Section(dag),
    buildPedAtexBomSection(vector, dag),
    buildEvidenceLocksSection(dag)
  ];

  const phase2Section = buildPhase2GlobalRegimesSection(vector, dag);
  if (phase2Section) {
    sections.push(phase2Section);
  }

  return {
    draftVersion,
    compiledAtUtc,
    outputLanguage: vector.outputLanguage,
    productName: vector.productName,
    modelCode: vector.modelCode,
    manufacturerName: vector.manufacturerName,
    manufacturerVkn: vector.manufacturerVkn,
    brandLogoBase64: vector.brandLogoBase64,
    inputPayloadSha256: dag.inputSha256,
    rulePackSha256: dag.rulePackSha256,
    watermarkTextTr: DRAFT_WATERMARK_TR,
    watermarkTextEn: DRAFT_WATERMARK_EN,
    legalDisclaimerTr: LEGAL_DISCLAIMER_TR,
    legalDisclaimerEn: LEGAL_DISCLAIMER_EN,
    unresolvedLockCount,
    sections
  };
}
