export type LandingLang = 'tr' | 'en';
export type PersonaKey = 'oem' | 'consultancy' | 'food_process';

export interface LandingStatsInput {
  ruleCount: number;
  supersededCount: number;
  machineryDaysLeft: number;
  iso9001DaysLeft: number;
}

export interface PersonaItem {
  key: PersonaKey;
  tabLabel: string;
  eyebrow: string;
  headline: string;
  summary: string;
  painPoint: string;
  solutionPoints: string[];
  metricValue: string;
  metricLabel: string;
  ctaLabel: string;
  ctaTab: 'studio' | 'scanner' | 'billing';
}

export interface WorkflowStepItem {
  step: string;
  title: string;
  desc: string;
  badge: string;
}

export interface DeliverableCardItem {
  title: string;
  desc: string;
  tag: string;
}

export interface ComparisonRowItem {
  criterion: string;
  llm: string;
  wordQms: string;
  compiler: string;
}

export interface DeadlineCardItem {
  dateLabel: string;
  countdownBadge: string;
  tone: 'danger' | 'warn' | 'cyan' | 'ok';
  title: string;
  desc: string;
}

export interface TrustPillarItem {
  title: string;
  desc: string;
  badge: string;
}

export interface PricingPlanItem {
  id: 'free' | 'pro' | 'enterprise';
  badge: string;
  eyebrow: string;
  name: string;
  price: string;
  period: string;
  desc: string;
  features: string[];
  primaryCta: string;
  secondaryCta?: string;
  featured?: boolean;
}

export interface FaqItemCopy {
  q: string;
  a: string;
}

export interface LandingCopy {
  brandSubtitle: string;
  nav: {
    solutions: string;
    scanner: string;
    howItWorks: string;
    pricing: string;
    signIn: string;
    commandCenter: string;
    primaryCta: string;
  };
  hero: {
    urgencyBadge: string;
    headline: string;
    lead: string;
    primaryCta: string;
    secondaryCta: string;
    studioLink: string;
    stats: Array<{ value: string; label: string }>;
    previewEyebrow: string;
    previewTitle: string;
    activeDirectivesLabel: string;
    excludedConflictsLabel: string;
    noConflictText: string;
    safetyLabel: string;
    pressureLabel: string;
    locksLabel: string;
    openMachineCta: string;
  };
  impactStrip: Array<{ value: string; label: string; sub: string }>;
  personasSection: {
    eyebrow: string;
    title: string;
    subtitle: string;
    painLabel: string;
    gainLabel: string;
    items: PersonaItem[];
  };
  scannerSection: {
    eyebrow: string;
    title: string;
    subtitle: string;
    fullScreenCta: string;
    inputTitle: string;
    loadSampleBtn: string;
    inputLabel: string;
    scanBtn: string;
    scanningBtn: string;
    resultTitle: string;
    waitingBadge: string;
    scoreSubtitle: string;
    criticalLabel: string;
    majorLabel: string;
    warningLabel: string;
    transferCta: string;
    emptyTitle: string;
    emptyDesc: string;
    emptyCta: string;
    emptyError: string;
    serviceError: string;
  };
  workflowSection: {
    eyebrow: string;
    title: string;
    subtitle: string;
    inspectStudioCta: string;
    steps: WorkflowStepItem[];
    deliverablesHeading: string;
    deliverablesSub: string;
    deliverablesBadge: string;
    deliverables: DeliverableCardItem[];
    visualLeftBadge: string;
    visualLeftMeta: string;
    visualRightBadge: string;
    visualRightMeta: string;
  };
  comparisonSection: {
    eyebrow: string;
    title: string;
    subtitle: string;
    headers: {
      criterion: string;
      llm: string;
      word: string;
      isohaccp: string;
    };
    badges: {
      risky: string;
      manual: string;
      verified: string;
    };
    rows: ComparisonRowItem[];
  };
  deadlinesSection: {
    eyebrow: string;
    title: string;
    subtitle: string;
    cards: DeadlineCardItem[];
  };
  trustSection: {
    eyebrow: string;
    title: string;
    subtitle: string;
    pillars: TrustPillarItem[];
  };
  pricingSection: {
    eyebrow: string;
    title: string;
    subtitle: string;
    downloadQuoteBtn: string;
    singleCreditPill: string;
    roiMonthlyFilesLabel: string;
    roiMonthlyFilesUnit: string;
    roiConsultantCostLabel: string;
    roiConsultantCostUnit: string;
    roiMonthlySavingsLabel: string;
    roiAfterPlanLabel: string;
    roiAnnualSavingsLabel: string;
    roiCurrentSpendLabel: string;
    roiHoursSavedLabel: string;
    roiHoursUnit: string;
    roiHoursPerFileNote: string;
    plans: PricingPlanItem[];
  };
  closingBanner: {
    eyebrow: string;
    title: string;
    subtitle: string;
    primaryCta: string;
    secondaryCta: string;
  };
  faqSection: {
    eyebrow: string;
    title: string;
    subtitle: string;
    countLabel: string;
    items: FaqItemCopy[];
  };
  footer: {
    notice: string;
    legalLinks: {
      kvkk: string;
      dpa: string;
      msa: string;
      privacy: string;
      etk: string;
      status: string;
    };
    quickTitle: string;
    quickLinks: {
      dashboard: string;
      scanner: string;
      studio: string;
      ledger: string;
    };
    bottomRight: string;
  };
  demoModal: {
    eyebrow: string;
    title: string;
    emailLabel: string;
    companyLabel: string;
    phoneLabel: string;
    notesLabel: string;
    notesPlaceholder: string;
    closeBtn: string;
    submitBtn: string;
    submittingBtn: string;
    emailRequiredError: string;
  };
}

export function getLandingCopy(lang: LandingLang, stats: LandingStatsInput): LandingCopy {
  if (lang === 'en') {
    return {
      brandSubtitle: 'INDUSTRIAL CE & COMPLIANCE SUITE',
      nav: {
        solutions: 'Solutions',
        scanner: 'Gap Scanner',
        howItWorks: 'How It Works',
        pricing: 'Pricing',
        signIn: 'Sign In',
        commandCenter: 'Command Center',
        primaryCta: 'Free Gap Scan'
      },
      hero: {
        urgencyBadge: `20 Jan 2027 EU Machinery Mandate · ${stats.machineryDaysLeft} days left`,
        headline: 'Prepare EU CE & Machinery Technical Files in 15 Minutes — Not 3 Weeks.',
        lead:
          'Zero AI guesswork. Enter your machine parameters once to compile current EU/ISO declarations, hazard matrices, supplier test report requests, and customs-ready export dossiers.',
        primaryCta: 'Run Free Gap Scan',
        secondaryCta: 'Request Enterprise Demo',
        studioLink: 'Try interactive 3D Studio directly →',
        stats: [
          { value: `${stats.ruleCount}`, label: 'Verified EU & ISO compliance rules' },
          { value: '11', label: 'Specialized Type-C machine families' },
          { value: '0%', label: 'Generative AI hallucination risk' }
        ],
        previewEyebrow: 'LIVE PRODUCT PREVIEW',
        previewTitle: 'Select a machine type to preview required EU files & hazard locks',
        activeDirectivesLabel: 'Required EU Directives & Regulations',
        excludedConflictsLabel: 'Auto-Prevented Overlap Conflicts',
        noConflictText: 'No conflicting directives',
        safetyLabel: 'Safety Level',
        pressureLabel: 'Pressure Class',
        locksLabel: 'Required Lab/Test Files',
        openMachineCta: 'Configure This Machine →'
      },
      impactStrip: [
        {
          value: '3 Wks → 15 Min',
          label: 'Faster Dossier Preparation',
          sub: 'Replace copy-paste Word editing with structured rule compilation'
        },
        {
          value: 'Up to 85%',
          label: 'Lower Consulting Spend',
          sub: 'Save €1,200–€3,500 per machine model on routine documentation'
        },
        {
          value: '20 Jan 2027',
          label: 'Machinery Regulation Ready',
          sub: 'Automatic cutoff enforcement from 2006/42/EC to (EU) 2023/1230'
        },
        {
          value: 'Online + Air-Gapped',
          label: 'Complete IP Protection',
          sub: 'Isolated cloud workspaces or 100% offline desktop bundle for defense R&D'
        }
      ],
      personasSection: {
        eyebrow: 'WHO IT IS BUILT FOR',
        title: 'Tailored Workflows for Manufacturers, Consultancies & Food Lines',
        subtitle: 'Select your team profile to see how ISOHACCP removes bottlenecks before customs or audits.',
        painLabel: 'The Costly Bottleneck Today',
        gainLabel: 'With ISOHACCP',
        items: [
          {
            key: 'oem',
            tabLabel: 'Machinery Manufacturers',
            eyebrow: 'FOR EXPORTING OEMS & R&D TEAMS',
            headline: 'Never delay an export shipment over outdated standards or missing test files.',
            summary:
              'When machines change voltage, PLr safety controls, or wireless telemetry, teams accidentally ship obsolete 2006/42/EC + LVD templates. ISOHACCP enforces valid EU directives automatically.',
            painPoint: 'Weeks spent waiting on external drafts, risky standard mix-ups, and missing supplier certificates at customs.',
            solutionPoints: [
              'Pre-built EN ISO 12100 hazard matrices for CNC, presses, packaging, injection, conveyors & robotics',
              'Live 3D guard, interlock, and hygiene-zone visualization tied directly to risk tables',
              'Single-use supplier portal links so component vendors upload signed PDF lab reports into one vault'
            ],
            metricValue: '15 Min',
            metricLabel: 'First draft & gap checklist ready',
            ctaLabel: 'Open 3D Engineering Studio →',
            ctaTab: 'studio'
          },
          {
            key: 'consultancy',
            tabLabel: 'CE & ISO Consultancies',
            eyebrow: 'FOR LEAD AUDITORS & CERTIFICATION OFFICES',
            headline: 'Deliver 5x more client technical files without losing audit traceability.',
            summary:
              'Manage multiple manufacturing clients under separate EU VAT / Tax ID workspaces, apply client-specific white-label logos to reports, and track exactly which old dossiers need revision when EU Official Journal rules change.',
            painPoint: 'Senior engineers buried in repetitive formatting instead of high-value conformity assessments.',
            solutionPoints: [
              'Dedicated multi-client workspaces with role-based engineer and legal signer permissions',
              'White-label company branding automatically embedded onto exported Word & PDF cover pages',
              'Automatic review alerts whenever an EU harmonized standard revision impacts a past client file'
            ],
            metricValue: '20.5 hrs',
            metricLabel: 'Average engineering time saved per dossier',
            ctaLabel: 'See Consultancy Plan ($79/mo) →',
            ctaTab: 'billing'
          },
          {
            key: 'food_process',
            tabLabel: 'Food & Process Lines',
            eyebrow: 'FOR FOOD MACHINERY & HACCP PROCESSORS',
            headline: 'Unify Hygienic Machine Design, Pressure Rules & HACCP CCP Plans in One File.',
            summary:
              'Exporting pasteurizers, mixers, or cold-chain machinery means satisfying EN 1672-2 hygiene zones, pressure vessel limits, and ISO 22000 / GFSI audits simultaneously—without contradicting documentation.',
            painPoint: 'Mechanical safety, food-contact materials (AISI 316L / Ra ≤ 0.8 µm), and HACCP files managed in separate silos.',
            solutionPoints: [
              'Built-in hygiene zone mapping across food-contact, splash, and non-food zones',
              'Automated HACCP CCP/OPRP hazard schedules aligned with EN 453 / EN 454 / EN 1672-2 rules',
              'One export package linking cleaning validation, material certificates, and CE Declaration of Conformity'
            ],
            metricValue: '4 Regimes',
            metricLabel: 'Machinery + Hygienic + Pressure + HACCP unified',
            ctaLabel: 'Scan Your Current File Free →',
            ctaTab: 'scanner'
          }
        ]
      },
      scannerSection: {
        eyebrow: 'FREE 30-SECOND DIAGNOSTIC · NO SIGN-UP REQUIRED',
        title: 'Scan Your Current EU DoC or Quality Procedure for Hidden Audit Traps',
        subtitle:
          'Paste a draft declaration below or upload your PDF/Word file. Our deterministic engine flags repealed standards and 2027 compliance gaps in milliseconds.',
        fullScreenCta: 'Upload Full PDF / Word File →',
        inputTitle: 'Declaration or Technical Document Text',
        loadSampleBtn: 'Load Sample Flawed DoC',
        inputLabel: 'Paste your text or edit the flawed EU declaration example below',
        scanBtn: 'Scan Document Now',
        scanningBtn: 'Analyzing Document…',
        resultTitle: 'Audit Gap Report',
        waitingBadge: 'READY TO SCAN',
        scoreSubtitle: 'COMPLIANCE SCORE',
        criticalLabel: 'CRITICAL',
        majorLabel: 'MAJOR',
        warningLabel: 'NOTICE',
        transferCta: 'Fix in 3D Studio →',
        emptyTitle: 'See What Inspectors Catch Before They Flag You',
        emptyDesc:
          'The sample declaration on the left intentionally mixes 2006/42/EC with LVD, cites withdrawn EN 954-1 / EN 1050 / EN 60950-1, and misses ISO 9001:2026 updates. Click below to test it live.',
        emptyCta: 'Run Sample Diagnostic →',
        emptyError: 'Please paste a Declaration of Conformity or technical procedure text first.',
        serviceError: 'Unable to reach the live scan service.'
      },
      workflowSection: {
        eyebrow: 'HOW IT WORKS & WHAT YOU GET',
        title: 'From Machine Specs to Customs-Ready Technical Dossier in 3 Steps',
        subtitle: 'No prompt engineering, no fragile templates. Every download contains real engineering artifacts.',
        inspectStudioCta: 'Launch Studio →',
        steps: [
          {
            step: '01',
            title: 'Describe Your Machine or Upload BOM',
            desc: 'Pick from 11 specialized machinery classes or import an Excel/CSV parts list. Imperial units automatically convert to EU SI metrics.',
            badge: '3D + BOM Intake'
          },
          {
            step: '02',
            title: 'Collect Lab & Supplier Evidence Online',
            desc: 'See exact required test reports right away. Send one-time secure upload links to laboratories or suppliers—every PDF feeds your live Readiness %.',
            badge: 'Evidence Vault'
          },
          {
            step: '03',
            title: 'Download Your Complete Export Package',
            desc: 'Lock with corporate sign-off and download one structured ZIP bundle containing bilingual declarations, risk tables, QR nameplate, and attached PDFs.',
            badge: 'Ready for Customs'
          }
        ],
        deliverablesHeading: 'Everything Inside One Structured Export Package',
        deliverablesSub: 'Prepared in Turkish, English, or Bilingual TR/EN format with optional company logo',
        deliverablesBadge: 'ONE-CLICK ARCHIVE',
        deliverables: [
          {
            title: 'Bilingual EU Technical File (.DOCX)',
            desc: 'Editable EU Declaration of Conformity, applicable directives, and pre-filled EN ISO 12100 risk matrix.',
            tag: 'Editable Word'
          },
          {
            title: 'Audit-Sealed Compliance Report (.PDF)',
            desc: 'Controlled summary PDF carrying manufacturer Tax/VAT ID, timestamp seal, and missing-evidence checklist.',
            tag: 'PDF Summary'
          },
          {
            title: 'Digital CE Nameplate & QR Passport (.SVG)',
            desc: 'Print-ready vector nameplate compliant with (EU) 2023/1230 traceability and public QR verification.',
            tag: 'Print-Ready Label'
          },
          {
            title: 'Cyber & Software Inventory (SBOM)',
            desc: 'Standard CycloneDX 1.5 software bill of materials covering firmware, PLC, and CRA vulnerability readiness.',
            tag: 'EU CRA Ready'
          },
          {
            title: 'Organized Lab & Test Evidence Folder',
            desc: 'All supplier certificates and accredited test PDFs collected cleanly inside one verified evidence folder.',
            tag: 'Real PDFs Bundled'
          },
          {
            title: 'Tamper-Evident Verification Manifest',
            desc: 'Cryptographic SHA-256 fingerprint allowing buyers and customs inspectors to confirm file authenticity online.',
            tag: 'Public Verifier'
          }
        ],
        visualLeftBadge: '3D CAD & HYGIENE ZONE MAPPING',
        visualLeftMeta: 'Mechanical guards & food-zone tolerances visually verified',
        visualRightBadge: 'DIGITAL PRODUCT PASSPORT',
        visualRightMeta: 'Scannable QR nameplate + verifiable authenticity record'
      },
      comparisonSection: {
        eyebrow: 'WHY DETERMINISTIC SOFTWARE WINS',
        title: 'Why Generic AI Chatbots & Word Templates Fail EU Customs Inspections',
        subtitle: 'Compliance teams need repeatable legal certainty—not creative probability or forgotten spreadsheets.',
        headers: {
          criterion: 'Audit Requirement',
          llm: 'Generic AI (ChatGPT)',
          word: 'Manual Word / Excel',
          isohaccp: 'ISOHACCP Compiler'
        },
        badges: {
          risky: 'High Audit Risk',
          manual: 'Slow & Fragile',
          verified: 'Deterministic'
        },
        rows: [
          {
            criterion: 'Standard Accuracy & Repeatability',
            llm: 'Frequently invents repealed EN numbers (EN 954-1, EN 1050) and changes output each run.',
            wordQms: 'Copy-pasted files carry old directives forward across years without warning.',
            compiler: `0% hallucination — ${stats.ruleCount} locked engineering rules produce identical output every time.`
          },
          {
            criterion: '2006/42/EC → (EU) 2023/1230 & Overlap Rules',
            llm: 'Mixes Machinery + LVD or RED + EMC illegally on the same EU Declaration of Conformity.',
            wordQms: 'Relies entirely on human memory for market-date cutoffs and mutual exclusions.',
            compiler: 'Automatically prevents conflicting directives and blocks 2006/42/EC after 20 Jan 2027.'
          },
          {
            criterion: 'Supplier Lab PDF Collection',
            llm: 'Cannot store test PDFs or verify whether required laboratory evidence was delivered.',
            wordQms: 'Certificates buried in email threads with zero live readiness tracking.',
            compiler: 'One-time supplier upload portal updates Readiness % live and bundles PDFs into export ZIP.'
          },
          {
            criterion: 'R&D & Defense Data Privacy',
            llm: 'Uploads proprietary machine BOMs and schematics to third-party cloud model APIs.',
            wordQms: 'Local files lack centralized revision alerts, audit trails, or multi-plant controls.',
            compiler: 'Strict multi-tenant cloud isolation plus optional 100% offline Air-Gapped desktop mode.'
          },
          {
            criterion: 'Regulatory Change Alerts',
            llm: 'No visibility into which previously shipped products are impacted by EU updates.',
            wordQms: 'Requires manually opening dozens of historical folders one by one.',
            compiler: 'Human-reviewed EU journal sync flags impacted past drafts automatically.'
          }
        ]
      },
      deadlinesSection: {
        eyebrow: 'REGULATORY TIMELINE (2026–2029)',
        title: 'Four Mandatory Deadlines Driving Immediate Action',
        subtitle: 'Waiting until shipment day costs container holds, distributor penalties, and emergency re-testing.',
        cards: [
          {
            dateLabel: '20 JAN 2027 · NO TRANSITION',
            countdownBadge: `${stats.machineryDaysLeft} DAYS LEFT`,
            tone: 'danger',
            title: 'EU Machinery Regulation (2023/1230)',
            desc: 'Replaces 2006/42/EC completely. Adds cybersecurity safety, AI/software controls, digital manuals, and stricter high-risk machine rules.'
          },
          {
            dateLabel: '11 SEP 2026 ACTIVE · DEC 2027 FULL',
            countdownBadge: 'UP TO €15M FINE',
            tone: 'warn',
            title: 'Cyber Resilience Act (2024/2847)',
            desc: 'Connected industrial equipment requires 24-hour vulnerability reporting, CycloneDX software inventory (SBOM), and CE cyber compliance.'
          },
          {
            dateLabel: 'PUBLISHED SEP 2026 · ENDS SEP 2029',
            countdownBadge: `${stats.iso9001DaysLeft} DAYS LEFT`,
            tone: 'cyan',
            title: 'ISO 9001:2026 (6th Edition)',
            desc: 'Mandates climate-change context, quality culture leadership, and separated risk vs. opportunity governance ahead of the IAF cutoff.'
          },
          {
            dateLabel: 'IN FORCE SINCE 08 JAN 2026',
            countdownBadge: 'MANDATORY NOW',
            tone: 'ok',
            title: 'Construction Products (2024/3110)',
            desc: 'Replaces old DoP with Performance & Conformity Declaration (DoPC), lifecycle environmental data, and digital product passports.'
          }
        ]
      },
      trustSection: {
        eyebrow: 'ENTERPRISE SECURITY & GOVERNANCE',
        title: 'Engineered for Strict R&D Confidentiality & Legal Accountability',
        subtitle: 'Built so factory owners, defense contractors, and legal counsel can trust every export.',
        pillars: [
          {
            badge: 'ZERO CROSS-CUSTOMER LEAKS',
            title: 'Strict Tenant & Role Isolation',
            desc: 'Customer technical files sit in a dedicated database physically isolated from internal staff operations. Support engineers cannot inspect your drafts unless you grant time-limited permission.'
          },
          {
            badge: 'OFFLINE DESKTOP MODE',
            title: 'Air-Gapped Factory & Defense Ready',
            desc: 'Need zero external internet access? Run the signed offline desktop edition locally inside secure R&D rooms—BOM parsing, 3D preview, and compilation never leave your workstation.'
          },
          {
            badge: 'TAMPER-EVIDENT AUDIT TRAIL',
            title: 'Verified Corporate Sign-Off & Legal Clarity',
            desc: 'Exports unlock only after authorized manufacturer sign-off and leave an immutable verification record. Clearly scoped as an engineering compiler—preserving full manufacturer authority under EU & Turkish product safety law.'
          }
        ]
      },
      pricingSection: {
        eyebrow: 'ROI CALCULATOR & TRANSPARENT PRICING',
        title: 'See What In-House Technical File Compilation Saves You Every Year',
        subtitle: 'Start scanning for free today, pay $49 for a single dossier, or scale across all plants with flat monthly pricing.',
        downloadQuoteBtn: 'Download 1-Page ROI Proposal',
        singleCreditPill: 'Pay-As-You-Go Credit: $49 / file',
        roiMonthlyFilesLabel: 'Technical Files Prepared Per Month',
        roiMonthlyFilesUnit: 'files / mo',
        roiConsultantCostLabel: 'Current External Consultant Cost per File',
        roiConsultantCostUnit: '/ file',
        roiMonthlySavingsLabel: 'Monthly Net Savings',
        roiAfterPlanLabel: 'After recommended plan',
        roiAnnualSavingsLabel: 'Annual Net Savings',
        roiCurrentSpendLabel: 'Current spend',
        roiHoursSavedLabel: 'Engineering Time Reclaimed',
        roiHoursUnit: 'hrs / mo',
        roiHoursPerFileNote: '~20.5 hours saved per technical dossier',
        plans: [
          {
            id: 'free',
            badge: 'FREE FOREVER',
            eyebrow: 'DIAGNOSTICS',
            name: 'Free Gap Scanner',
            price: '$0',
            period: '/ forever',
            desc: 'Check existing EU Declarations and quality procedures for repealed standards before an audit catches them.',
            features: [
              'Unlimited text, Word & PDF gap scanning',
              `${stats.supersededCount} automated obsolete standard checks`,
              'Live 3D machine preview & directive check'
            ],
            primaryCta: 'Start Free Scan →'
          },
          {
            id: 'pro',
            badge: 'MOST POPULAR',
            eyebrow: 'CONSULTANT & PRO OEM',
            name: 'Lead Auditor & Pro',
            price: '$79',
            period: '/ month · or $49 single file',
            desc: 'Built for CE consultants and agile OEMs preparing recurring CE, HACCP, and ISO technical dossiers.',
            features: [
              'Complete 6-part customs export bundle (.docx, .pdf, QR label, SBOM, PDF vault, .zip)',
              'All 11 Type-C machinery risk matrices & 3D assembly views',
              'One-time supplier/lab PDF portal + white-label company logo',
              'EU regulatory change flags & public QR verification link'
            ],
            primaryCta: 'Choose Pro Plan →',
            featured: true
          },
          {
            id: 'enterprise',
            badge: 'MULTI-PLANT & ERP',
            eyebrow: 'ENTERPRISE FACTORY',
            name: 'Export Factory & Air-Gapped',
            price: '$249',
            period: '/ month',
            desc: 'For multi-line factories requiring unlimited seats, ERP automation APIs, SLA support, and offline desktop builds.',
            features: [
              'Unlimited engineers & multi-plant company workspaces',
              'REST API integration for ERP/PLM automation & priority SLA',
              'Signed offline Air-Gapped desktop license for sensitive R&D'
            ],
            primaryCta: 'Explore Factory Plan →',
            secondaryCta: 'Book Live Architecture Demo'
          }
        ]
      },
      closingBanner: {
        eyebrow: 'READY BEFORE THE 2027 CUTOFF',
        title: 'Test Your First Machine or Declaration in Under 60 Seconds.',
        subtitle:
          'No credit card required. Scan an existing EU DoC for hidden repealed standards or configure your machine live in 3D.',
        primaryCta: 'Launch 3D Studio Free →',
        secondaryCta: 'Request Guided Demo'
      },
      faqSection: {
        eyebrow: 'BUYER FAQ',
        title: 'Straight Answers on Legal Scope, Security & Accuracy',
        subtitle: 'Everything engineering directors and compliance officers ask before adopting ISOHACCP.',
        countLabel: 'Key Questions Answered',
        items: [
          {
            q: 'Does ISOHACCP replace a Notified Body (e.g., TÜV, Bureau Veritas)?',
            a: 'No—and no software can legally replace a Notified Body. Under (EU) 2023/1230 and Turkish Law No. 7223, internal technical file preparation is the manufacturer’s duty. When your machine parameters require third-party conformity assessment (e.g., PED Cat III/IV or Annex I Part A), ISOHACCP explicitly flags mandatory Notified Body locks and helps organize the exact dossier those auditors require.'
          },
          {
            q: 'Why don’t you generate technical files with ChatGPT / LLMs?',
            a: `General language models hallucinate repealed standard numbers (such as EN 954-1 or EN 1050) and can list conflicting directives on the same Declaration of Conformity. ISOHACCP runs zero generative AI tokens during rule evaluation—${stats.ruleCount} audited rules guarantee identical output every time for identical specs.`
          },
          {
            q: 'How does supplier PDF test report collection work?',
            a: 'Every missing test report or certificate creates a clear Evidence Lock inside the Studio. You can upload PDFs directly or email a single-use encrypted portal link to your accredited test lab or component supplier. Once uploaded, your Readiness % updates live and the PDF is automatically packed into the final ZIP export.'
          },
          {
            q: 'Are old dossiers silently overwritten when EU standards change?',
            a: 'Never. Proposed EU Official Journal changes are held in a human-reviewed regulatory queue first. When approved, existing customer drafts using older rules receive a clear "Review Recommended" alert without altering your previously signed archive.'
          },
          {
            q: 'Can we run ISOHACCP completely offline inside our factory or R&D network?',
            a: 'Yes. Enterprise Factory plans include our signed offline desktop edition running locally on your workstation—zero cloud dependency, zero external data transmission.'
          }
        ]
      },
      footer: {
        notice:
          'ISOHACCP is a deterministic compliance engineering compiler—not a Notified Body. Final product conformity, field testing, and EU Declarations of Conformity remain the legal responsibility of the signing manufacturer under applicable EU & Turkish product safety regulations.',
        legalLinks: {
          kvkk: 'KVKK Notice',
          dpa: 'Data Processing (DPA)',
          msa: 'MSA & SLA',
          privacy: 'Privacy Policy',
          etk: 'Commercial Notices',
          status: 'System Status'
        },
        quickTitle: 'DIRECT WORKSPACE ACCESS',
        quickLinks: {
          dashboard: 'Command Center',
          scanner: 'Gap Scanner',
          studio: '3D Engineering Studio',
          ledger: 'Verification Ledger'
        },
        bottomRight: 'DETERMINISTIC INDUSTRIAL COMPLIANCE · CLOUD & AIR-GAPPED'
      },
      demoModal: {
        eyebrow: 'SOLUTIONS ENGINEERING',
        title: 'Request a Live Demo & Custom Quote',
        emailLabel: 'Work Email *',
        companyLabel: 'Company Name',
        phoneLabel: 'Phone (Optional)',
        notesLabel: 'Machine Types / Target Markets',
        notesPlaceholder: 'e.g. CNC machines, (EU) 2023/1230 readiness, offline desktop deployment',
        closeBtn: 'Close',
        submitBtn: 'Request Demo →',
        submittingBtn: 'Submitting…',
        emailRequiredError: 'Please enter a valid work email address.'
      }
    };
  }

  // TURKISH HIGH-CONVERTING COPY
  return {
    brandSubtitle: 'CE & MAKİNE TEKNİK DOSYA',
    nav: {
      solutions: 'Çözümler',
      scanner: 'Boşluk Tarayıcı',
      howItWorks: 'Nasıl Çalışır',
      pricing: 'Fiyatlandırma',
      signIn: 'Giriş Yap',
      commandCenter: 'Komuta Merkezi',
      primaryCta: 'Ücretsiz Dosya Tara'
    },
    hero: {
      urgencyBadge: `20 Ocak 2027 (EU) 2023/1230 Yürürlüğü · ${stats.machineryDaysLeft} gün kaldı`,
      headline: 'CE ve Makine Teknik Dosyalarını 3 Hafta Değil, 15 Dakikada Hazırlayın.',
      lead:
        'Yapay zekâ uydurmasına ve eski Word şablonlarına yer yok. Makine parametrelerinizi girin; güncel AB/ISO beyanları, EN ISO 12100 risk matrisi, tedarikçi test raporu portalı ve gümrüğe hazır teknik dosya tek pakette çıksın.',
      primaryCta: 'Ücretsiz Boşluk Tara',
      secondaryCta: 'Canlı Demo İste',
      studioLink: 'Veya doğrudan 3D Stüdyoyu ücretsiz deneyin →',
      stats: [
        { value: `${stats.ruleCount}`, label: 'Güncel AB & ISO kuralı' },
        { value: '11', label: 'Özel C-Tipi makine sınıfı' },
        { value: '%0', label: 'Yapay zekâ uydurma riski' }
      ],
      previewEyebrow: 'CANLI ÜRÜN ÖNİZLEMESİ',
      previewTitle: 'Makine tipini seçin — zorunlu AB direktiflerini ve risk kilitlerini anında görün',
      activeDirectivesLabel: 'Beyana Yazılacak Zorunlu Direktifler',
      excludedConflictsLabel: 'Otomatik Önlenen Mevzuat Çakışmaları',
      noConflictText: 'Çakışan direktif yok',
      safetyLabel: 'Emniyet Seviyesi',
      pressureLabel: 'Basınç Sınıfı',
      locksLabel: 'Gerekli Test / Kanıt Dosyası',
      openMachineCta: 'Bu Makineyle Başla →'
    },
    impactStrip: [
      {
        value: '3 Hafta → 15 Dk',
        label: 'Daha Hızlı Dosya Hazırlığı',
        sub: 'Kopyala-yapıştır Word mesaisini dakikalara indirin'
      },
      {
        value: '%85’e Varan',
        label: 'Dış Danışmanlık Tasarrufu',
        sub: 'Makine modeli başına €1.200–€3.500 rutin yazım maliyetinden kurtulun'
      },
      {
        value: '20 Ocak 2027',
        label: 'Yeni Makine Tüzüğüne Hazır',
        sub: '2006/42/EC → (EU) 2023/1230 geçiş tarihinde sıfır gümrük hatası'
      },
      {
        value: 'Bulut + Çevrimdışı',
        label: 'Tam Ar-Ge Veri Gizliliği',
        sub: 'Fabrikalar arası tam izolasyon veya %100 internetsiz masaüstü sürüm'
      }
    ],
    personasSection: {
      eyebrow: 'KİMLER İÇİN TASARLANDI?',
      title: 'İmalatçılar, CE Danışmanları ve Gıda Hatları İçin Net İş Akışları',
      subtitle: 'Ekibinizin rolünü seçin; ihracat ve denetim öncesi darboğazları nasıl ortadan kaldırdığımızı görün.',
      painLabel: 'Bugünkü Maliyet & Risk',
      gainLabel: 'ISOHACCP ile Kazanç',
      items: [
        {
          key: 'oem',
          tabLabel: 'Makine İmalatçıları',
          eyebrow: 'İHRACATÇI MAKİNE ÜRETİCİLERİ & AR-GE EKİPLERİ',
          headline: 'Eski standart veya eksik test raporu yüzünden tırınız gümrükte beklemesin.',
          summary:
            'Makinenin gerilimi, PLr emniyet devresi veya Wi-Fi modülü değiştiğinde eski Word beyanları fark edilmeden kullanılmaya devam eder. ISOHACCP teknik değişikliği doğrudan güncel AB tüzüğüne bağlar.',
          painPoint: 'Haftalar süren dış danışman bekleyişi, beyanda LVD/EMC çakışmaları ve kaybolan laboratuvar raporları.',
          solutionPoints: [
            'CNC, pres, paketleme, enjeksiyon, konveyör ve robotik için hazır EN ISO 12100 risk matrisleri',
            'Emniyet kapısı, ışık perdesi ve hijyen bölgelerini gösteren canlı 3D makine önizlemesi',
            'Tedarikçi ve akredite laboratuvarların test PDF’lerini doğrudan klasöre yüklediği tek kullanımlık linkler'
          ],
          metricValue: '15 Dk',
          metricLabel: 'İlk taslak & eksik test raporu listesi',
          ctaLabel: '3D Mühendislik Stüdyosunu Aç →',
          ctaTab: 'studio'
        },
        {
          key: 'consultancy',
          tabLabel: 'CE & ISO Danışmanları',
          eyebrow: 'BAŞDENETÇİLER & BELGELENDİRME OFİSLERİ',
          headline: 'Denetim kalitesinden ödün vermeden 5 kat daha fazla müşteri dosyası teslim edin.',
          summary:
            'Her üretici müşterinizi kendi VKN / AB VAT çalışma alanında yönetin, çıktılara müşteri veya kendi ofis logonuzu ekleyin; AB Resmi Gazetesi değiştiğinde hangi eski dosyanın güncelleneceğini otomatik görün.',
          painPoint: 'Kıdemli mühendislerin zamanını çalan tekrarlı tablo düzenleme ve revizyon takibi.',
          solutionPoints: [
            'Çoklu müşteri çalışma alanı ile mühendis ve yasal imza yetkilerini ayırma',
            'Word ve PDF kapak sayfalarına otomatik kendi firma logonuzu (White-Label) ekleme',
            'Harmonize standartlar güncellendiğinde etkilenen eski müşteri taslaklarında otomatik uyarı alma'
          ],
          metricValue: '20.5 saat',
          metricLabel: 'Dosya başına kazanılan mühendislik süresi',
          ctaLabel: 'Danışman Pro Paketini Gör ($79/ay) →',
          ctaTab: 'billing'
        },
        {
          key: 'food_process',
          tabLabel: 'Gıda & Proses Hatları',
          eyebrow: 'GIDA MAKİNELERİ & HACCP PROSES TESİSLERİ',
          headline: 'Hijyenik Tasarım, Basınçlı Ekipman ve HACCP Planlarını Tek Dosyada Birleştirin.',
          summary:
            'Pastörizatör, mikser veya dolum hattı ihraç ederken EN 1672-2 hijyen kuralları, basınç limitleri ve ISO 22000 / GFSI beklentileri birbiriyle çelişmeden aynı teknik dosyada toplanır.',
          painPoint: 'Mekanik emniyet, gıda temas malzemesi (AISI 316L / Ra ≤ 0.8 µm) ve HACCP dosyalarının ayrı dünyalarda tutulması.',
          solutionPoints: [
            'Gıda temas, sıçrama ve kuru alanlar için otomatik hijyen bölgesi ayrımı',
            'EN 453 / EN 454 / EN 1672-2 ve HACCP CCP/OPRP kontrol tablolarının otomatik oluşturulması',
            'CE Uygunluk Beyanı, temizlik validasyonu ve malzeme sertifikalarını tek pakette arşivleme'
          ],
          metricValue: '4 Mevzuat',
          metricLabel: 'Makine + Hijyen + Basınç + HACCP bir arada',
          ctaLabel: 'Mevcut Dosyanızı Ücretsiz Tarayın →',
          ctaTab: 'scanner'
        }
      ]
    },
    scannerSection: {
      eyebrow: 'ÜCRETSİZ 30 SANİYELİK TEŞHİS · ÜYELİK GEREKTİRMEZ',
      title: 'Mevcut AB Uygunluk Beyanınızdaki Gizli Denetim Tuzaklarını Hemen Yakalayın',
      subtitle:
        'Aşağıdaki örnek beyanı taratın veya kendi metninizi/PDF’inizi yükleyin. Sistemimiz yürürlükten kalkmış standartları ve 2027 uyum açıklarını milisaniyeler içinde listeler.',
      fullScreenCta: 'Tam Ekran PDF / Word Yükle →',
      inputTitle: 'Uygunluk Beyanı veya Teknik Prosedür Metni',
      loadSampleBtn: 'Örnek Hatalı Beyanı Yükle',
      inputLabel: 'Tarama için metni düzenleyin veya kendi Uygunluk Beyanınızı yapıştırın',
      scanBtn: 'Dosyayı Şimdi Tara',
      scanningBtn: 'Taranıyor…',
      resultTitle: 'Mevzuat Açık Raporu',
      waitingBadge: 'TARAMAYA HAZIR',
      scoreSubtitle: 'UYUMLULUK SKORU',
      criticalLabel: 'KRİTİK',
      majorLabel: 'MAJÖR',
      warningLabel: 'UYARI',
      transferCta: '3D Stüdyoda Düzelt →',
      emptyTitle: 'Denetçi Görmeden Önce Eksikleri Siz Görün',
      emptyDesc:
        'Soldaki örnek beyan bilerek 2006/42/EC + LVD çakışması, mülga EN 954-1 / EN 1050 / EN 60950-1 atıfları ve eski ISO 9001:2015 ibareleri içerir. Gerçek sonucu görmek için hemen taratın.',
      emptyCta: 'Örnek Beyanı Tarat →',
      emptyError: 'Lütfen taranacak bir Uygunluk Beyanı veya teknik metin girin.',
      serviceError: 'Canlı tarama servisine şu anda ulaşılamadı.'
    },
    workflowSection: {
      eyebrow: 'NASIL ÇALIŞIR & NE ALIRSINIZ?',
      title: '3 Adımda Makine Verisinden Gümrüğe Hazır Teknik Dosya Paketine',
      subtitle: 'Prompt yazmak veya biçimlendirmeyle uğraşmak yok. İndirdiğiniz paketin içinde gerçek mühendislik çıktıları vardır.',
      inspectStudioCta: 'Stüdyoyu Aç →',
      steps: [
        {
          step: '01',
          title: 'Makine Özelliklerini veya Excel BOM’u Girin',
          desc: '11 özel makine sınıfından birini seçin ya da ürün ağacınızı yükleyin. PSI/HP gibi yabancı birimler otomatik AB standart birimlerine çevrilir.',
          badge: '3D + BOM Girişi'
        },
        {
          step: '02',
          title: 'Laboratuvar ve Tedarikçi PDF’lerini Toplayın',
          desc: 'Hangi test raporunun zorunlu olduğunu anında görün. Laboratuvara tek kullanımlık güvenli yükleme linki atın; gelen her PDF Hazırlık % oranını yükseltsin.',
          badge: 'Kanıt Kasası'
        },
        {
          step: '03',
          title: 'Gümrük & Müşteri Denetimine Hazır Paketi İndirin',
          desc: 'Yetkili yönetici onayıyla çift dilli beyanı, risk tablosunu, QR tip etiketini ve ekli PDF raporlarını tek düzenli ZIP klasöründe indirin.',
          badge: 'Teslime Hazır'
        }
      ],
      deliverablesHeading: 'Tek İndirmede Elinize Geçen Somut Teslimatlar',
      deliverablesSub: 'Türkçe, İngilizce veya Çift Dilli (TR/EN) formatta — opsiyonel kendi şirket logonuzla',
      deliverablesBadge: 'TEK TIKLA ARŞİV',
      deliverables: [
        {
          title: 'Çift Dilli AB Teknik Dosyası (.DOCX)',
          desc: 'Düzenlenebilir AB Uygunluk Beyanı, geçerli mevzuat gerekçeleri ve C-tipi EN ISO 12100 risk değerlendirme tablosu.',
          tag: 'Word Çıktı'
        },
        {
          title: 'Mühürlü Uyumluluk Özeti (.PDF)',
          desc: 'Firma VKN, zaman damgası ve varsa eksik test raporu kontrol listesini taşıyan kurumsal özet rapor.',
          tag: 'PDF Özet'
        },
        {
          title: 'Dijital CE Tip Etiketi & QR Pasaport (.SVG)',
          desc: '(EU) 2023/1230 dijital izlenebilirliğe uygun, basıma hazır vektörel makine plakası ve doğrulama karekodu.',
          tag: 'Baskıya Hazır'
        },
        {
          title: 'Siber Dayanıklılık & Yazılım Listesi (SBOM)',
          desc: 'PLC, firmware ve ağ bağlantılı makineler için AB CRA uyumlu standart yazılım bileşen dökümü.',
          tag: 'AB CRA Uyumlu'
        },
        {
          title: 'Düzenli Kanıt & Test Klasörü (/05_Kanitlar)',
          desc: 'Doğrudan veya tedarikçi portalından gelen gerçek akredite test PDF’lerinin düzenli arşivlendiği klasör.',
          tag: 'Gerçek PDF Ekli'
        },
        {
          title: 'Çevrimiçi Doğrulanabilir Özet Kaydı',
          desc: 'Müşterinizin veya gümrük denetçisinin dosyanın değiştirilmediğini karekodla doğrulayabildiği SHA-256 kaydı.',
          tag: 'Kamu Doğrulama'
        }
      ],
      visualLeftBadge: '3D MAKİNE & HİJYEN BÖLGESİ',
      visualLeftMeta: 'Koruma muhafazaları ve hijyen toleransları görsel olarak eşlenir',
      visualRightBadge: 'DİJİTAL ÜRÜN PASAPORTU',
      visualRightMeta: 'Taranabilir CE tip etiketi ve doğrulanabilir mühür kaydı'
    },
    comparisonSection: {
      eyebrow: 'NEDEN DETERMİNİSTİK YAZILIM?',
      title: 'Genel Yapay Zekâlar ve Word Şablonları Neden Gümrükte Risk Yaratır?',
      subtitle: 'Denetimde tahmin değil tekrarlanabilir kesinlik gerekir; eski şablonlar ise yeni tarihleri yakalayamaz.',
      headers: {
        criterion: 'Denetim İhtiyacı',
        llm: 'ChatGPT / Genel AI',
        word: 'Manuel Word / Excel',
        isohaccp: 'ISOHACCP Derleyici'
      },
      badges: {
        risky: 'Yüksek Risk',
        manual: 'Yavaş & Kırılgan',
        verified: 'Deterministik'
      },
      rows: [
        {
          criterion: 'Standart Doğruluğu & Tutarlılık',
          llm: 'Yürürlükten kalkmış EN numaralarını (EN 954-1, EN 1050) gerçekmiş gibi uydurabilir.',
          wordQms: 'Eski dosyadan kopyala-yapıştır yapılırken mülga maddeler gözden kaçar.',
          compiler: `%0 uydurma — ${stats.ruleCount} kilitli kural aynı makine için her seferinde birebir aynı sonucu verir.`
        },
        {
          criterion: '2006/42/EC → 2023/1230 & Çakışma Kontrolü',
          llm: 'Makine + LVD veya RED + EMC direktiflerini hatalı biçimde aynı beyana yazar.',
          wordQms: 'Piyasaya arz tarihine göre hangi yönetmeliğin geçerli olduğunu tamamen insan kontrolüne bırakır.',
          compiler: '20 Ocak 2027 sonrası 2006/42/EC kullanımını ve hatalı direktif birleşimlerini otomatik engeller.'
        },
        {
          criterion: 'Tedarikçi Test Raporu Toplama',
          llm: 'Gerçek laboratuvar PDF’lerini saklayamaz ve eksiklik yüzdesini takip edemez.',
          wordQms: 'Test raporları e-posta eklerinde dağılır, denetim günü aranır.',
          compiler: 'Tek kullanımlık tedarikçi yükleme linki Hazırlık % oranını günceller ve PDF’i ZIP’e ekler.'
        },
        {
          criterion: 'Fabrika & Savunma Veri Gizliliği',
          llm: 'Ürün reçetenizi (BOM) ve tasarım verinizi dış yapay zekâ sunucularına gönderir.',
          wordQms: 'Dosyalar masaüstünde dağılır; kurumsal yetki ve denetim izi oluşmaz.',
          compiler: 'Tam izole kurumsal bulut + sıfır internetli Ar-Ge odaları için Air-Gapped masaüstü sürüm.'
        },
        {
          criterion: 'AB Resmi Gazete Değişim Takibi',
          llm: 'Yeni yönetmelik çıktığında geçmiş dosyalarınızın hangisinin etkilendiğini bilmez.',
          wordQms: 'Eski müşteri klasörlerini tek tek açıp elle kontrol etmek gerekir.',
          compiler: 'Denetçi onaylı mevzuat güncellemesinde etkilenen eski taslaklar otomatik işaretlenir.'
        }
      ]
    },
    deadlinesSection: {
      eyebrow: 'KRİTİK REGÜLASYON TAKVİMİ (2026–2029)',
      title: 'İhracatçıyı Bugünden Hazırlığa Zorlayan 4 Resmî Tarih',
      subtitle: 'Sevkiyat haftasını beklemek tır bekletme, idari para cezası ve acil yeniden test maliyeti demektir.',
      cards: [
        {
          dateLabel: '20 OCAK 2027 · GEÇİŞ SÜRESİ YOK',
          countdownBadge: `${stats.machineryDaysLeft} GÜN KALDI`,
          tone: 'danger',
          title: 'AB Makine Tüzüğü (2023/1230)',
          desc: '2006/42/EC kesin olarak iptal olur. Siber müdahale koruması, yapay zekâ emniyeti, dijital talimat ve yeni Ek I kuralları zorunludur.'
        },
        {
          dateLabel: '11 EYL 2026 · ARA 2027 CE',
          countdownBadge: '€15M AZAMİ CEZA',
          tone: 'warn',
          title: 'Siber Dayanıklılık (CRA 2024/2847)',
          desc: 'Ağ bağlantılı endüstriyel cihazlar için 24 saatlik zafiyet bildirimi, CycloneDX yazılım dökümü (SBOM) ve siber CE şartı gelir.'
        },
        {
          dateLabel: '16 EYL 2026 · EYL 2029 SON',
          countdownBadge: `${stats.iso9001DaysLeft} GÜN KALDI`,
          tone: 'cyan',
          title: 'ISO 9001:2026 (6. Baskı)',
          desc: 'İklim değişikliği bağlamı, kalite kültürü liderliği ve ayrıştırılmış risk/fırsat yönetimi için IAF geçiş süreci işlemektedir.'
        },
        {
          dateLabel: '08 OCA 2026 · YÜRÜRLÜKTE',
          countdownBadge: 'ŞİMDİ ZORUNLU',
          tone: 'ok',
          title: 'Yapı Malzemeleri (CPR 2024/3110)',
          desc: 'Eski DoP yerine Performans ve Uygunluk Beyanı (DoPC), çevresel etki verileri (EPD) ve dijital ürün pasaportu zorunludur.'
        }
      ]
    },
    trustSection: {
      eyebrow: 'KURUMSAL GÜVENLİK & HUKUKİ ÇERÇEVE',
      title: 'Ar-Ge Mahremiyeti ve Kurumsal Hesap Verebilirlik İçin Tasarlandı',
      subtitle: 'Fabrika sahipleri, savunma sanayi tedarikçileri ve hukuk müşavirliklerinin güvenle onaylayacağı mimari.',
      pillars: [
        {
          badge: 'TAM MÜŞTERİ İZOLASYONU',
          title: 'Sıfır Veri Sızıntısı & Çift İzole Altyapı',
          desc: 'Müşteri teknik dosyaları iç operasyon veritabanından fiziksel olarak ayrılmıştır. Destek ekibi bile sizin süreli açık izniniz olmadan taslak içeriğinizi göremez.'
        },
        {
          badge: 'İNTERNETSİZ ÇALIŞMA',
          title: 'Savunma & Gizli Ar-Ge İçin Air-Gapped Sürüm',
          desc: 'BOM listenizi buluta çıkarmak istemiyorsanız, dijital imzalı yerel masaüstü uygulamamız internetsiz bilgisayarlarda tüm hesaplamaları cihaz içinde tamamlar.'
        },
        {
          badge: 'ŞEFFAF HUKUKİ SINIR',
          title: 'Yetkili İmalatçı Onayı & Değiştirilemez Kayıt',
          desc: 'Nihai paket yalnızca yetkili imalatçı onayı sonrası açılır ve kamu karekoduyla doğrulanabilir kayıt bırakır. Platform bir mühendislik derleyicisidir; 7223 S.K. kapsamındaki imalatçı sorumluluğu açık ve nettir.'
        }
      ]
    },
    pricingSection: {
      eyebrow: 'TASARRUF HESAPLAYICI & ŞEFFAF PAKETLER',
      title: 'Teknik Dosyayı Kurum İçinde Derlemenin Yıllık Kazancını Hesaplayın',
      subtitle: 'Bugün ücretsiz taramayla başlayın, tek dosya için $49 ödeyin ya da sabit aylık planla tüm fabrikanızı standartlaştırın.',
      downloadQuoteBtn: '1 Sayfalık ROI & Teklif Özeti İndir',
      singleCreditPill: 'Kullandığın Kadar Öde: $49 / dosya',
      roiMonthlyFilesLabel: 'Aylık Hazırlanan Teknik Dosya Adedi',
      roiMonthlyFilesUnit: 'dosya / ay',
      roiConsultantCostLabel: 'Mevcut Dış Danışmanlık Dosya Maliyeti',
      roiConsultantCostUnit: '/ dosya',
      roiMonthlySavingsLabel: 'Aylık Net Tasarruf',
      roiAfterPlanLabel: 'Önerilen paket sonrası',
      roiAnnualSavingsLabel: 'Yıllık Net Tasarruf',
      roiCurrentSpendLabel: 'Mevcut harcama',
      roiHoursSavedLabel: 'Kazanılan Mühendislik Saati',
      roiHoursUnit: 'saat / ay',
      roiHoursPerFileNote: 'Dosya başına ~20.5 saat zaman tasarrufu',
      plans: [
        {
          id: 'free',
          badge: 'SÜRESİZ ÜCRETSİZ',
          eyebrow: 'TEŞHİS & TARAMA',
          name: 'Ücretsiz Boşluk Tarayıcı',
          price: '$0',
          period: '/ süresiz',
          desc: 'Mevcut AB Uygunluk Beyanlarınızdaki mülga standartları ve 2027 uyum açıklarını saniyeler içinde görün.',
          features: [
            'Sınırsız metin, Word ve PDF boşluk taraması',
            `${stats.supersededCount} otomatik yürürlükten kalkmış standart dedektörü`,
            'Canlı 3D makine önizleme & direktif simülasyonu'
          ],
          primaryCta: 'Ücretsiz Tarayıcıyı Başlat →'
        },
        {
          id: 'pro',
          badge: 'EN ÇOK TERCİH EDİLEN',
          eyebrow: 'DANIŞMAN & PRO',
          name: 'Danışman & Başdenetçi Pro',
          price: '$79',
          period: '/ ay · veya $49 tekil dosya',
          desc: 'Düzenli CE, HACCP ve ISO teknik dosyası üreten imalatçılar ve danışmanlık ofisleri için tam paket.',
          features: [
            '6 parçalı gümrük arşivi (.docx, .pdf, QR etiket, SBOM, kanıt klasörü, .zip)',
            '11 C-Tipi makine risk matrisi ve canlı 3D montaj önizlemesi',
            'Tek kullanımlık tedarikçi PDF portalı & kendi logonuzu ekleme (White-Label)',
            'AB mevzuat güncelleme uyarıları & kamu QR doğrulama bağlantısı'
          ],
          primaryCta: 'Pro Paketini Seç →',
          featured: true
        },
        {
          id: 'enterprise',
          badge: 'ÇOKLU FABRİKA & ERP',
          eyebrow: 'KURUMSAL FABRİKA',
          name: 'İhracatçı Fabrika & Air-Gapped',
          price: '$249',
          period: '/ ay',
          desc: 'Çoklu üretim hattı, ERP entegrasyonu, öncelikli destek ve internetsiz masaüstü kurulumu isteyen fabrikalar için.',
          features: [
            'Sınırsız ekip üyesi ve çoklu tesis çalışma alanı',
            'ERP/PLM entegrasyonu için API erişimi & öncelikli mühendislik desteği',
            'Savunma ve gizli Ar-Ge için imzalı çevrimdışı (Air-Gapped) masaüstü sürüm'
          ],
          primaryCta: 'Fabrika Paketini İncele →',
          secondaryCta: 'Canlı Mimari Demo İste'
        }
      ]
    },
    closingBanner: {
      eyebrow: '2027 GEÇİŞİNDE GEÇ KALMAYIN',
      title: 'İlk Makinenizi veya Mevcut Beyanınızı 60 Saniyede Test Edin.',
      subtitle:
        'Kredi kartı gerekmez. Eski AB Uygunluk Beyanınızdaki gizli riskleri tarayın ya da kendi makinenizi 3D Stüdyoda hemen kurun.',
      primaryCta: '3D Stüdyoyu Ücretsiz Aç →',
      secondaryCta: 'Uzmanla Canlı Demo Planla'
    },
    faqSection: {
      eyebrow: 'SIKÇA SORULAN SORULAR',
      title: 'Hukuki Kapsam, Güvenlik ve Doğruluk Hakkında Net Yanıtlar',
      subtitle: 'İmalatçı yöneticileri ve kalite direktörlerinin karar vermeden önce sorduğu başlıca sorular.',
      countLabel: 'Temel Soru & Yanıt',
      items: [
        {
          q: 'ISOHACCP Onaylanmış Kuruluş (TÜV, Bureau Veritas vb.) yerine geçer mi?',
          a: 'Hayır; hiçbir yazılım Onaylanmış Kuruluşun yerini alamaz. (EU) 2023/1230 ve 7223 sayılı Kanun gereği iç teknik dosya hazırlığı imalatçının kendi sorumluluğudur. Makinenizde üçüncü taraf incelemesi (ör. yüksek riskli Ek I veya PED Cat III/IV) gerekiyorsa sistemimiz zorunlu Onaylanmış Kuruluş kilidini açıkça işaretler ve o denetime hazır dosyayı derler.'
        },
        {
          q: 'Neden teknik dosyaları ChatGPT veya yapay zekâ ile yazmıyorsunuz?',
          a: `Genel dil modelleri yürürlükten kalkmış EN standart numaralarını (ör. EN 954-1 veya EN 1050) gerçekmiş gibi uydurabilir ve aynı beyanda çelişen yönetmelikleri bir arada yazabilir. ISOHACCP kural değerlendirmesinde sıfır üretken yapay zekâ kullanır; ${stats.ruleCount} kilitli kural her seferinde aynı girdiye birebir aynı sonucu verir.`
        },
        {
          q: 'Tedarikçiden veya laboratuvardan test raporu PDF toplama nasıl işler?',
          a: 'Stüdyodaki her zorunlu test/sertifika gereksinimi için doğrudan PDF yükleyebilir veya laboratuvarınıza tek kullanımlık şifreli yükleme linki gönderebilirsiniz. Yükleme tamamlandığında Piyasaya Arz Hazırlığı % oranı canlı artar ve PDF otomatik olarak son ZIP klasörüne eklenir.'
        },
        {
          q: 'AB standartları güncellendiğinde eski imzalı dosyalarım otomatik değişir mi?',
          a: 'Asla değişmez. AB Resmi Gazete değişiklikleri önce uzman onay kuyruğunda incelenir. Onaylandığında mevcut imzalı arşiviniz bozulmaz; yalnızca etkilenen eski taslaklarınızda "Mevzuat İncelemesi Önerilir" uyarısı görünür.'
        },
        {
          q: 'Savunma veya gizli Ar-Ge tesisimizde tamamen internetsiz çalıştırabilir miyiz?',
          a: 'Evet. Kurumsal Fabrika paketimiz internet bağlantısı olmadan doğrudan bilgisayarınızda çalışan dijital imzalı yerel masaüstü uygulamasını da kapsar; hiçbir ürün ağacı veya çizim dış ağa çıkmaz.'
        }
      ]
    },
    footer: {
      notice:
        'Bu platform deterministik bir uyumluluk mühendisliği derleyicisidir; Onaylanmış Kuruluş yerine geçmez. Nihai ürün uygunluğu, saha testleri ve AB Uygunluk Beyanı 7223 sayılı Kanun ile TBK m.115–116 uyarınca yetkili imalatçının sorumluluğundadır.',
      legalLinks: {
        kvkk: 'KVKK Aydınlatma',
        dpa: 'DPA Sözleşmesi',
        msa: 'MSA & SLA',
        privacy: 'Gizlilik Politikası',
        etk: 'ETK / Ticari İleti',
        status: 'Sistem Durumu'
      },
      quickTitle: 'PLATFORM MODÜLLERİ',
      quickLinks: {
        dashboard: 'Komuta Merkezi',
        scanner: 'Boşluk Tarayıcısı',
        studio: '3D Mühendislik Stüdyosu',
        ledger: 'Doğrulama Defteri'
      },
      bottomRight: 'DETERMİNİSTİK ENDÜSTRİYEL UYUMLULUK · BULUT & AIR-GAPPED'
    },
    demoModal: {
      eyebrow: 'ÇÖZÜM MÜHENDİSLİĞİ',
      title: 'Canlı Demo & Kurumsal Teklif İsteyin',
      emailLabel: 'Kurumsal E-Posta *',
      companyLabel: 'Firma Ünvanı',
      phoneLabel: 'Telefon (Opsiyonel)',
      notesLabel: 'Makine Grubu / Hedef Pazar Notu',
      notesPlaceholder: 'Örn. CNC makineler, (EU) 2023/1230 geçişi veya internetsiz masaüstü kurulumu',
      closeBtn: 'Kapat',
      submitBtn: 'Demo Talebi Gönder →',
      submittingBtn: 'Gönderiliyor…',
      emailRequiredError: 'Lütfen geçerli bir kurumsal e-posta adresi girin.'
    }
  };
}
