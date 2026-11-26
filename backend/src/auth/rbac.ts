export type CustomerRole =
  | 'owner'
  | 'tenant_owner'
  | 'tenant_admin'
  | 'lead_engineer'
  | 'legal_signer'
  | 'consultant_specialist'
  | 'viewer_auditor';

export type CustomerPermission =
  | 'dashboard.read'
  | 'draft.read'
  | 'draft.compile'
  | 'bom.parse'
  | 'evidence.unlock'
  | 'draft.sign'
  | 'draft.download'
  | 'clients.read'
  | 'clients.manage'
  | 'billing.read'
  | 'billing.manage'
  | 'ledger.read'
  | 'team.read'
  | 'team.manage'
  | 'support.grant';

export type StaffRole =
  | 'staff_super_admin'
  | 'staff_compliance_engineer'
  | 'staff_finance_ops'
  | 'staff_support_specialist'
  | 'staff_internal_auditor'
  | 'staff_csm'
  | 'staff_sales_ae'
  | 'staff_revops_analyst'
  | 'staff_marketing_growth'
  | 'staff_legal_counsel'
  | 'staff_security_ops';

export type StaffPermission =
  | 'staff.overview.read'
  | 'staff.users.read'
  | 'staff.users.manage'
  | 'staff.customers.read'
  | 'staff.customers.status'
  | 'staff.billing.adjust'
  | 'staff.support.notes'
  | 'staff.support.inspect_granted_draft'
  | 'staff.rules.read'
  | 'staff.rules.manage'
  | 'staff.audit.read'
  | 'staff.tickets.manage'
  | 'staff.analytics.read'
  | 'staff.leads.read';

const ALL_CUSTOMER_PERMISSIONS: readonly CustomerPermission[] = [
  'dashboard.read',
  'draft.read',
  'draft.compile',
  'bom.parse',
  'evidence.unlock',
  'draft.sign',
  'draft.download',
  'clients.read',
  'clients.manage',
  'billing.read',
  'billing.manage',
  'ledger.read',
  'team.read',
  'team.manage',
  'support.grant'
];

export const CUSTOMER_ROLE_PERMISSIONS: Record<CustomerRole, readonly CustomerPermission[]> = {
  owner: ALL_CUSTOMER_PERMISSIONS,
  tenant_owner: ALL_CUSTOMER_PERMISSIONS,
  tenant_admin: [
    'dashboard.read',
    'draft.read',
    'draft.compile',
    'bom.parse',
    'evidence.unlock',
    'draft.download',
    'clients.read',
    'clients.manage',
    'billing.read',
    'billing.manage',
    'ledger.read',
    'team.read',
    'team.manage',
    'support.grant'
  ],
  lead_engineer: [
    'dashboard.read',
    'draft.read',
    'draft.compile',
    'bom.parse',
    'evidence.unlock',
    'draft.download',
    'clients.read',
    'ledger.read'
  ],
  legal_signer: [
    'dashboard.read',
    'draft.read',
    'draft.sign',
    'draft.download',
    'clients.read',
    'ledger.read',
    'team.read',
    'support.grant'
  ],
  consultant_specialist: [
    'dashboard.read',
    'draft.read',
    'draft.compile',
    'bom.parse',
    'evidence.unlock',
    'draft.download',
    'clients.read',
    'clients.manage',
    'ledger.read'
  ],
  viewer_auditor: [
    'dashboard.read',
    'draft.read',
    'clients.read',
    'ledger.read',
    'team.read',
    'billing.read'
  ]
};

export const STAFF_ROLE_PERMISSIONS: Record<StaffRole, readonly StaffPermission[]> = {
  staff_super_admin: [
    'staff.overview.read',
    'staff.users.read',
    'staff.users.manage',
    'staff.customers.read',
    'staff.customers.status',
    'staff.billing.adjust',
    'staff.support.notes',
    'staff.support.inspect_granted_draft',
    'staff.rules.read',
    'staff.rules.manage',
    'staff.audit.read',
    'staff.tickets.manage',
    'staff.analytics.read',
    'staff.leads.read'
  ],
  staff_compliance_engineer: [
    'staff.overview.read',
    'staff.customers.read',
    'staff.support.notes',
    'staff.support.inspect_granted_draft',
    'staff.rules.read',
    'staff.rules.manage',
    'staff.audit.read',
    'staff.tickets.manage'
  ],
  staff_finance_ops: [
    'staff.overview.read',
    'staff.customers.read',
    'staff.customers.status',
    'staff.billing.adjust',
    'staff.support.notes',
    'staff.audit.read',
    'staff.analytics.read'
  ],
  staff_support_specialist: [
    'staff.overview.read',
    'staff.customers.read',
    'staff.support.notes',
    'staff.support.inspect_granted_draft',
    'staff.rules.read',
    'staff.tickets.manage'
  ],
  staff_internal_auditor: [
    'staff.overview.read',
    'staff.users.read',
    'staff.customers.read',
    'staff.rules.read',
    'staff.audit.read',
    'staff.analytics.read'
  ],
  staff_csm: [
    'staff.overview.read',
    'staff.customers.read',
    'staff.support.notes',
    'staff.support.inspect_granted_draft',
    'staff.tickets.manage',
    'staff.analytics.read'
  ],
  staff_sales_ae: [
    'staff.overview.read',
    'staff.customers.read',
    'staff.support.notes',
    'staff.analytics.read',
    'staff.leads.read'
  ],
  staff_revops_analyst: [
    'staff.overview.read',
    'staff.customers.read',
    'staff.analytics.read',
    'staff.leads.read'
  ],
  staff_marketing_growth: [
    'staff.overview.read',
    'staff.analytics.read',
    'staff.leads.read'
  ],
  staff_legal_counsel: [
    'staff.overview.read',
    'staff.customers.read',
    'staff.rules.read',
    'staff.audit.read'
  ],
  staff_security_ops: [
    'staff.overview.read',
    'staff.users.read',
    'staff.customers.read',
    'staff.customers.status',
    'staff.audit.read'
  ]
};

export interface RoleCatalogEntry<R extends string, P extends string> {
  role: R;
  titleTr: string;
  descriptionTr: string;
  permissions: readonly P[];
}

export const CUSTOMER_ROLE_CATALOG: readonly RoleCatalogEntry<CustomerRole, CustomerPermission>[] = [
  {
    role: 'tenant_owner',
    titleTr: 'Kurumsal Hesap Sahibi (Tacir)',
    descriptionTr:
      'Tüm şirket yetkilerine, faturalamaya, ekip yönetimine, destek erişim onayına ve TTK m.18 Clickwrap imzasına tam yetkilidir.',
    permissions: CUSTOMER_ROLE_PERMISSIONS.tenant_owner
  },
  {
    role: 'tenant_admin',
    titleTr: 'Şirket Yöneticisi',
    descriptionTr:
      'Ekip üyeleri, faturalama, destek erişim izinleri ve teknik dosya derlemelerini yönetir; yasal Clickwrap imzası atamaz.',
    permissions: CUSTOMER_ROLE_PERMISSIONS.tenant_admin
  },
  {
    role: 'lead_engineer',
    titleTr: 'Baş Mühendis / Uyumluluk Uzmanı',
    descriptionTr:
      '3D CAD derlemesi yapar, BOM yükler, akredite laboratuvar kanıt kilitlerini açar; Clickwrap imzalayamaz ve ödeme yapamaz.',
    permissions: CUSTOMER_ROLE_PERMISSIONS.lead_engineer
  },
  {
    role: 'legal_signer',
    titleTr: 'Hukuki İmza Yetkilisi',
    descriptionTr:
      'Derlenmiş taslakları ve denetim zincirini inceler, TTK m.18 / TBK m.115 Clickwrap imzasını mühürler ve uzman destek izni açar.',
    permissions: CUSTOMER_ROLE_PERMISSIONS.legal_signer
  },
  {
    role: 'consultant_specialist',
    titleTr: 'Danışman / Başdenetçi Uzmanı',
    descriptionTr:
      'Danışmanlık müşteri firmaları tanımlar, müşterilere özel teknik taslak derler ve kanıt kilitlerini açar.',
    permissions: CUSTOMER_ROLE_PERMISSIONS.consultant_specialist
  },
  {
    role: 'viewer_auditor',
    titleTr: 'Salt-Okunur İç Denetçi / İzleyici',
    descriptionTr:
      'Taslakları, uyumluluk kararlarını ve SHA-256 denetim defterini salt-okunur inceler; değişiklik, derleme veya indirme yapamaz.',
    permissions: CUSTOMER_ROLE_PERMISSIONS.viewer_auditor
  }
];

export const STAFF_ROLE_CATALOG: readonly RoleCatalogEntry<StaffRole, StaffPermission>[] = [
  {
    role: 'staff_super_admin',
    titleTr: 'Sistem Baş Yöneticisi (Super Admin)',
    descriptionTr:
      'İç çalışan hesapları, müşteri hesap durumu, fatura/kredi düzeltmeleri, kural kataloğu, bilet kuyruğu ve BI metriklerine tam yetkilidir.',
    permissions: STAFF_ROLE_PERMISSIONS.staff_super_admin
  },
  {
    role: 'staff_compliance_engineer',
    titleTr: 'Uyumluluk & Kural Mühendisi',
    descriptionTr:
      'AST kurallarını, OJEU onay kuyruğunu, destek biletlerini ve yalnızca müşteri onaylı Mod 2 taslakları salt-okunur inceler.',
    permissions: STAFF_ROLE_PERMISSIONS.staff_compliance_engineer
  },
  {
    role: 'staff_finance_ops',
    titleTr: 'Finans & Abonelik Operasyonları',
    descriptionTr:
      'Kurumsal müşteri kredi/paket düzeltmelerini, havale/proforma aktivasyonunu, BI gelir özetini ve hesap durumunu yönetir.',
    permissions: STAFF_ROLE_PERMISSIONS.staff_finance_ops
  },
  {
    role: 'staff_support_specialist',
    titleTr: 'Teknik Destek Uzmanı',
    descriptionTr:
      'Müşteri meta verilerini görür, P1/P2/P3 destek biletlerini yanıtlar ve süreli destek izni verilen taslağı inceler.',
    permissions: STAFF_ROLE_PERMISSIONS.staff_support_specialist
  },
  {
    role: 'staff_internal_auditor',
    titleTr: 'İç Denetim & Güvenlik Müfettişi',
    descriptionTr:
      'Çalışan dizinini, müşteri meta verilerini, BI özetini ve staff_audit_ledger zincirini salt-okunur denetler.',
    permissions: STAFF_ROLE_PERMISSIONS.staff_internal_auditor
  },
  {
    role: 'staff_csm',
    titleTr: 'Müşteri Başarı Yöneticisi (CSM)',
    descriptionTr:
      'Müşteri sağlık skorunu, QBR raporlarını ve destek biletlerini yöneterek yenileme/benimsemeyi güvenceye alır.',
    permissions: STAFF_ROLE_PERMISSIONS.staff_csm
  },
  {
    role: 'staff_sales_ae',
    titleTr: 'Kurumsal Satış Temsilcisi (AE)',
    descriptionTr:
      'PLG tarayıcı lead havuzunu, kurumsal müşteri adaylarını ve ticari dönüşüm özetini takip eder.',
    permissions: STAFF_ROLE_PERMISSIONS.staff_sales_ae
  },
  {
    role: 'staff_revops_analyst',
    titleTr: 'Gelir Operasyonları & Veri Analisti (RevOps)',
    descriptionTr:
      'MRR/ARR, kohort dönüşümleri, UTM kaynak performansı ve SLA raporlarını analiz eder.',
    permissions: STAFF_ROLE_PERMISSIONS.staff_revops_analyst
  },
  {
    role: 'staff_marketing_growth',
    titleTr: 'Büyüme & Pazarlama Uzmanı',
    descriptionTr:
      'PLG tarayıcı lead akışını, UTM kampanya performansını ve dönüşüm metriklerini izler.',
    permissions: STAFF_ROLE_PERMISSIONS.staff_marketing_growth
  },
  {
    role: 'staff_legal_counsel',
    titleTr: 'Hukuk & Mevzuat Müşaviri',
    descriptionTr:
      'OJEU standart kataloğunu, müşteri sözleşme/kayıt meta verilerini ve denetim izlerini inceler.',
    permissions: STAFF_ROLE_PERMISSIONS.staff_legal_counsel
  },
  {
    role: 'staff_security_ops',
    titleTr: 'Güvenlik Operasyonları (SecOps)',
    descriptionTr:
      'Hesap askıya alma, çalışan erişim denetimi ve güvenlik olay inceleme süreçlerini yürütür.',
    permissions: STAFF_ROLE_PERMISSIONS.staff_security_ops
  }
];

export function isValidCustomerRole(role: string): role is CustomerRole {
  return role in CUSTOMER_ROLE_PERMISSIONS;
}

export function isValidStaffRole(role: string): role is StaffRole {
  return role in STAFF_ROLE_PERMISSIONS;
}

export function getCustomerPermissions(role: string): CustomerPermission[] {
  if (isValidCustomerRole(role)) {
    return [...CUSTOMER_ROLE_PERMISSIONS[role]];
  }
  return [];
}

export function hasCustomerPermission(role: string, permission: CustomerPermission): boolean {
  if (!isValidCustomerRole(role)) return false;
  return CUSTOMER_ROLE_PERMISSIONS[role].includes(permission);
}

export function getStaffPermissions(role: string): StaffPermission[] {
  if (isValidStaffRole(role)) {
    return [...STAFF_ROLE_PERMISSIONS[role]];
  }
  return [];
}

export function hasStaffPermission(role: string, permission: StaffPermission): boolean {
  if (!isValidStaffRole(role)) return false;
  return STAFF_ROLE_PERMISSIONS[role].includes(permission);
}
