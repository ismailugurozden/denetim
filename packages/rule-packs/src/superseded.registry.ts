import type { SupersededStandardEntry } from './types.js';

export const SUPERSEDED_STANDARDS_REGISTRY: SupersededStandardEntry[] = [
  {
    obsoleteCode: 'EN 954-1',
    titleTr: 'Makinelerde Güvenlik — Kumanda Sistemlerinin Güvenlikle İlgili Kısımları (Kategoriler)',
    replacementCode: 'EN ISO 13849-1:2023',
    withdrawalDate: '2011-12-31',
    reasonTr:
      'EN 954-1 yalnızca deterministik kategori yaklaşımı içerdiği ve olasılıksal arıza/yazılım güvenliğini kapsamadığı için yürürlükten kaldırılmıştır; 2012 sonrası uygunluk varsayımı (Presumption of Conformity) geçersizdir.',
    reasonEn:
      'Withdrawn because EN 954-1 lacked probabilistic MTTFd, DCavg, and software safety metrics; presumption of conformity ceased after 2011-12-31.',
    severity: 'critical'
  },
  {
    obsoleteCode: 'EN 1050',
    titleTr: 'Makinelerde Güvenlik — Risk Değerlendirmesi İlkeleri',
    replacementCode: 'EN ISO 12100:2010',
    withdrawalDate: '2007-11-30',
    reasonTr:
      'EN 1050 ve EN ISO 14121-1 birleştirilerek EN ISO 12100:2010 standardında toplanmıştır.',
    reasonEn:
      'EN 1050 was superseded via EN ISO 14121-1 and consolidated into EN ISO 12100:2010.',
    severity: 'critical'
  },
  {
    obsoleteCode: 'EN 292-1',
    titleTr: 'Makinelerde Güvenlik — Temel Kavramlar ve Tasarım Genel İlkeleri Bölüm 1',
    replacementCode: 'EN ISO 12100:2010',
    withdrawalDate: '2004-04-30',
    reasonTr:
      'EN 292-1 önce EN ISO 12100-1 ile, ardından birleştirilmiş EN ISO 12100:2010 ile yürürlükten kaldırılmıştır.',
    reasonEn:
      'Withdrawn and superseded first by EN ISO 12100-1 and then consolidated into EN ISO 12100:2010.',
    severity: 'critical'
  },
  {
    obsoleteCode: 'EN 292-2',
    titleTr: 'Makinelerde Güvenlik — Teknik İlkeler ve Özellikler Bölüm 2',
    replacementCode: 'EN ISO 12100:2010',
    withdrawalDate: '2004-04-30',
    reasonTr:
      'EN 292-2 önce EN ISO 12100-2 ile, ardından tek çatı EN ISO 12100:2010 ile yürürlükten kaldırılmıştır.',
    reasonEn:
      'Withdrawn and superseded first by EN ISO 12100-2 and then consolidated into EN ISO 12100:2010.',
    severity: 'critical'
  },
  {
    obsoleteCode: 'EN 294',
    titleTr: 'Makinelerde Güvenlik — Üst Uzuvların Tehlike Bölgelerine Erişimini Önleyen Güvenlik Mesafeleri',
    replacementCode: 'EN ISO 13857:2019',
    withdrawalDate: '2008-09-30',
    reasonTr:
      'EN 294 (üst uzuv) ve EN 811 (alt uzuv) standartları EN ISO 13857 altında birleştirilmiştir.',
    reasonEn:
      'EN 294 (upper limbs) and EN 811 (lower limbs) were merged into EN ISO 13857.',
    severity: 'major'
  },
  {
    obsoleteCode: 'EN 811',
    titleTr: 'Makinelerde Güvenlik — Alt Uzuvların Tehlike Bölgelerine Erişimini Önleyen Güvenlik Mesafeleri',
    replacementCode: 'EN ISO 13857:2019',
    withdrawalDate: '2008-09-30',
    reasonTr:
      'EN 811 yürürlükten kaldırılmış ve alt/üst uzuv güvenlik mesafeleri EN ISO 13857 standardına taşınmıştır.',
    reasonEn:
      'Withdrawn and integrated into EN ISO 13857 covering both upper and lower limb reach distances.',
    severity: 'major'
  },
  {
    obsoleteCode: 'EN 1088',
    titleTr: 'Makinelerde Güvenlik — Koruyucularla İlişkili Kilitleme Düzenekleri',
    replacementCode: 'EN ISO 14119:2025',
    withdrawalDate: '2015-04-30',
    reasonTr:
      'EN 1088 yürürlükten kaldırılmış olup yerini önce 2013 sürümü, güncel olarak ise Tip 5 ve hata maskelemeyi kapsayan EN ISO 14119:2025 almıştır.',
    reasonEn:
      'Superseded by EN ISO 14119 (current edition EN ISO 14119:2025) with actuator coding, anti-defeat, and fault-masking rules.',
    severity: 'critical'
  },
  {
    obsoleteCode: 'EN 418',
    titleTr: 'Makinelerde Güvenlik — Acil Durdurma Donanımı, Fonksiyonel Hususlar',
    replacementCode: 'EN ISO 13850:2015',
    withdrawalDate: '2007-06-30',
    reasonTr:
      'EN 418 yürürlükten kaldırılmış; Stop Cat 0/1 ilkeleri EN ISO 13850:2015 ile güncellenmiştir.',
    reasonEn:
      'Withdrawn and superseded by EN ISO 13850:2015 defining updated emergency stop design principles.',
    severity: 'critical'
  },
  {
    obsoleteCode: 'EN 953',
    titleTr: 'Makinelerde Güvenlik — Koruyucular (Sabit ve Hareketli Koruyucuların Tasarım/Yapım Kuralları)',
    replacementCode: 'EN ISO 14120:2015',
    withdrawalDate: '2016-05-31',
    reasonTr:
      'EN 953 yerine tutulmuş bağlantı elemanı (captive fastener) ve darbe testlerini güncelleyen EN ISO 14120:2015 getirilmiştir.',
    reasonEn:
      'Superseded by EN ISO 14120:2015 strengthening captive fastener and guard impact retention criteria.',
    severity: 'major'
  },
  {
    obsoleteCode: 'EN 982',
    titleTr: 'Makinelerde Güvenlik — Akışkan Gücü Sistemleri İçin Güvenlik Kuralları — Hidrolik',
    replacementCode: 'EN ISO 4413:2010',
    withdrawalDate: '2011-05-31',
    reasonTr:
      'EN 982 yürürlükten kaldırılmış ve uluslararası uyumlu EN ISO 4413:2010 ile değiştirilmiştir.',
    reasonEn:
      'Withdrawn and replaced by internationally harmonized EN ISO 4413:2010 for hydraulic fluid power safety.',
    severity: 'major'
  },
  {
    obsoleteCode: 'EN 983',
    titleTr: 'Makinelerde Güvenlik — Akışkan Gücü Sistemleri İçin Güvenlik Kuralları — Pnömatik',
    replacementCode: 'EN ISO 4414:2010',
    withdrawalDate: '2011-05-31',
    reasonTr:
      'EN 983 yürürlükten kaldırılmış ve EN ISO 4414:2010 standardı yürürlüğe alınmıştır.',
    reasonEn:
      'Withdrawn and replaced by EN ISO 4414:2010 for pneumatic fluid power safety.',
    severity: 'major'
  },
  {
    obsoleteCode: 'EN 60950-1',
    titleTr: 'Bilgi Teknolojisi Cihazları — Güvenlik Bölüm 1: Genel Gerekler',
    replacementCode: 'EN IEC 62368-1:2020+A11:2020',
    withdrawalDate: '2020-12-20',
    reasonTr:
      'EN 60950-1 ve EN 60065 standartlarının LVD/RED uyumluluk varsayımı 20.12.2020 tarihinde sona ermiş, yerini tehlike tabanlı EN IEC 62368-1 almıştır.',
    reasonEn:
      'Presumption of conformity ceased on 2020-12-20; replaced by hazard-based safety standard EN IEC 62368-1.',
    severity: 'critical'
  },
  {
    obsoleteCode: 'EN 60065',
    titleTr: 'Ses, Görüntü ve Benzeri Elektronik Cihazlar — Güvenlik Gerekleri',
    replacementCode: 'EN IEC 62368-1:2020+A11:2020',
    withdrawalDate: '2020-12-20',
    reasonTr:
      'EN 60065 20.12.2020 itibarıyla yürürlükten kalkmış ve EN IEC 62368-1 ile birleştirilmiştir.',
    reasonEn:
      'Withdrawn on 2020-12-20 and merged with EN 60950-1 into EN IEC 62368-1.',
    severity: 'critical'
  },
  {
    obsoleteCode: 'EN 55022',
    titleTr: 'Bilgi Teknolojisi Cihazları — Radyo Bozulma Karakteristikleri (Emisyon)',
    replacementCode: 'EN 55032:2015+A11:2020',
    withdrawalDate: '2017-03-05',
    reasonTr:
      'EN 55022 ve EN 55013 emisyon standartları EN 55032 (Multimedya Ekipmanı EMC Emisyonu) ile ikame edilmiştir.',
    reasonEn:
      'EN 55022 ceased presumption of conformity and was replaced by multimedia EMC emission standard EN 55032.',
    severity: 'critical'
  },
  {
    obsoleteCode: 'EN 55024',
    titleTr: 'Bilgi Teknolojisi Cihazları — Bağışıklık Karakteristikleri',
    replacementCode: 'EN 55035:2017+A11:2020',
    withdrawalDate: '2022-07-28',
    reasonTr:
      'EN 55024 ve EN 55020 bağışıklık standartları EN 55035 ile değiştirilmiştir.',
    reasonEn:
      'EN 55024 was superseded by multimedia EMC immunity standard EN 55035.',
    severity: 'critical'
  },
  {
    obsoleteCode: 'EN 50581',
    titleTr: 'Tehlikeli Maddelerin Kısıtlanmasına İlişkin Elektrikli/Elektronik Ürün Değerlendirmesi Teknik Dokümantasyonu',
    replacementCode: 'EN IEC 63000:2018',
    withdrawalDate: '2021-11-18',
    reasonTr:
      'RoHS teknik dokümantasyon standardı EN 50581, AB Resmi Gazetesi uyarınca 18.11.2021 tarihinde EN IEC 63000:2018 ile ikame edilmiştir.',
    reasonEn:
      'EN 50581 ceased RoHS presumption of conformity on 2021-11-18 and was replaced by EN IEC 63000:2018.',
    severity: 'major'
  },
  {
    obsoleteCode: 'EN 61000-6-3:2007',
    titleTr: 'EMC Konut, Ticari ve Hafif Sanayi Ortamları İçin Emisyon Standardı (2007 Sürümü)',
    replacementCode: 'EN IEC 61000-6-3:2021',
    withdrawalDate: '2024-03-30',
    reasonTr:
      '2007+A1:2011 sürümü güncellenmiş olup yeni AB OJEU listelerinde EN IEC 61000-6-3:2021 esas alınmaktadır.',
    reasonEn:
      '2007+A1:2011 edition superseded by EN IEC 61000-6-3:2021 with updated frequency/measurement boundaries.',
    severity: 'major'
  },
  {
    obsoleteCode: 'EN 61000-6-1:2007',
    titleTr: 'EMC Konut, Ticari ve Hafif Sanayi Ortamları İçin Bağışıklık Standardı (2007 Sürümü)',
    replacementCode: 'EN IEC 61000-6-1:2019',
    withdrawalDate: '2022-01-31',
    reasonTr:
      'EN 61000-6-1:2007 sürümü yerini 6 GHz üst frekans bağışıklığını içeren EN IEC 61000-6-1:2019 sürümüne bırakmıştır.',
    reasonEn:
      'EN 61000-6-1:2007 was replaced by EN IEC 61000-6-1:2019 extending radiated immunity up to 6 GHz.',
    severity: 'major'
  },
  {
    obsoleteCode: 'EN 61000-6-2:2005',
    titleTr: 'EMC Endüstriyel Ortamlar İçin Bağışıklık Standardı (2005 Sürümü)',
    replacementCode: 'EN IEC 61000-6-2:2019',
    withdrawalDate: '2022-02-28',
    reasonTr:
      'EN 61000-6-2:2005 yürürlükten kaldırılmış; EN IEC 61000-6-2:2019 ile 6 GHz RF bağışıklık testleri eklenmiştir.',
    reasonEn:
      'EN 61000-6-2:2005 superseded by EN IEC 61000-6-2:2019 adding high-frequency RF immunity bands.',
    severity: 'major'
  },
  {
    obsoleteCode: 'EN 61000-6-4:2007',
    titleTr: 'EMC Endüstriyel Ortamlar İçin Emisyon Standardı (2007 Sürümü)',
    replacementCode: 'EN IEC 61000-6-4:2019',
    withdrawalDate: '2022-02-28',
    reasonTr:
      'EN 61000-6-4:2007+A1:2011 sürümü EN IEC 61000-6-4:2019 ile güncellenmiştir.',
    reasonEn:
      'EN 61000-6-4:2007+A1:2011 superseded by EN IEC 61000-6-4:2019.',
    severity: 'major'
  },
  {
    obsoleteCode: '2006/42/EC',
    titleTr: 'Makine Emniyeti Direktifi (20 Ocak 2027 İtibarıyla Mülga)',
    replacementCode: 'Regulation (EU) 2023/1230',
    withdrawalDate: '2027-01-20',
    reasonTr:
      '20 Ocak 2027 tarihinden itibaren 2006/42/EC yürürlükten kalkar; AB genelinde doğrudan bağlayıcı (EU) 2023/1230 Makine Tüzüğü (siber güvenlik ve AI dahil) zorunludur.',
    reasonEn:
      'Repealed effective 2027-01-20; replaced by directly applicable Machinery Regulation (EU) 2023/1230 covering cybersecurity and AI safety.',
    severity: 'critical'
  },
  {
    obsoleteCode: '2006/95/EC',
    titleTr: 'Eski Alçak Gerilim Direktifi (LVD)',
    replacementCode: '2014/35/EU',
    withdrawalDate: '2016-04-20',
    reasonTr:
      'Yeni Yasama Çerçevesi (NLF) uyumu kapsamında 2006/95/EC 20.04.2016 tarihinde 2014/35/EU ile yürürlükten kaldırılmıştır.',
    reasonEn:
      'Repealed on 2016-04-20 under the New Legislative Framework (NLF) and replaced by Directive 2014/35/EU.',
    severity: 'critical'
  },
  {
    obsoleteCode: '2004/108/EC',
    titleTr: 'Eski Elektromanyetik Uyumluluk Direktifi (EMC)',
    replacementCode: '2014/30/EU',
    withdrawalDate: '2016-04-20',
    reasonTr:
      '2004/108/EC 20.04.2016 tarihinde yürürlükten kalkmış ve 2014/30/EU ile değiştirilmiştir.',
    reasonEn:
      'Repealed on 2016-04-20 and replaced by Directive 2014/30/EU.',
    severity: 'critical'
  },
  {
    obsoleteCode: '1999/5/EC',
    titleTr: 'Eski R&TTE Telsiz ve Telekomünikasyon Terminal Ekipmanları Direktifi',
    replacementCode: '2014/53/EU (RED)',
    withdrawalDate: '2017-06-13',
    reasonTr:
      '1999/5/EC Direktifi 2014/53/EU (RED) ile yürürlükten kaldırılmıştır; geçiş süresi 13.06.2017 tarihinde bitmiştir.',
    reasonEn:
      'R&TTE Directive 1999/5/EC was repealed by Radio Equipment Directive 2014/53/EU (transition ended 2017-06-13).',
    severity: 'critical'
  },
  {
    obsoleteCode: '97/23/EC',
    titleTr: 'Eski Basınçlı Ekipmanlar Direktifi (PED)',
    replacementCode: '2014/68/EU',
    withdrawalDate: '2016-07-19',
    reasonTr:
      '97/23/EC 19.07.2016 itibarıyla yürürlükten kalkmış ve 2014/68/EU PED Direktifi ile ikame edilmiştir.',
    reasonEn:
      'Repealed on 2016-07-19 and replaced by Pressure Equipment Directive 2014/68/EU.',
    severity: 'critical'
  },
  {
    obsoleteCode: '94/9/EC',
    titleTr: 'Eski Muhtemel Patlayıcı Ortam Teçhizat Direktifi (ATEX)',
    replacementCode: '2014/34/EU',
    withdrawalDate: '2016-04-20',
    reasonTr:
      '94/9/EC 20.04.2016 tarihinde yürürlükten kalkmış ve 2014/34/EU ATEX Direktifi ile yenilenmiştir.',
    reasonEn:
      'Repealed on 2016-04-20 and replaced by ATEX Directive 2014/34/EU.',
    severity: 'critical'
  },
  {
    obsoleteCode: '2011/65/EU (without 2015/863)',
    titleTr: 'Ftalat Eklenmemiş RoHS 2 Atıfı (Yalnızca 6 Madde)',
    replacementCode: '2011/65/EU + (EU) 2015/863 (RoHS 3)',
    withdrawalDate: '2019-07-22',
    reasonTr:
      '22.07.2019 tarihinden itibaren DEHP, BBP, DBP ve DIBP ftalatlarını kısıtlayan (EU) 2015/863 değişikliği DoC beyanlarında zorunludur.',
    reasonEn:
      'Since 2019-07-22, RoHS declarations must include Delegated Directive (EU) 2015/863 adding 4 restricted phthalates.',
    severity: 'major'
  },
  {
    obsoleteCode: 'ISO 9001:2008',
    titleTr: 'Kalite Yönetim Sistemleri — 2008 Sürümü',
    replacementCode: 'ISO 9001:2026',
    withdrawalDate: '2018-09-15',
    reasonTr:
      'ISO 9001:2008 belgelerinin geçerliliği 15.09.2018 tarihinde sona ermiştir; güncel hedef ISO 9001:2026 geçişidir.',
    reasonEn:
      'ISO 9001:2008 certification expired on 2018-09-15; systems must align with ISO 9001:2026.',
    severity: 'critical'
  },
  {
    obsoleteCode: 'ISO 9001:2015',
    titleTr: 'Kalite Yönetim Sistemleri — 2015 Sürümü (2026 Revizyonuna Geçiş)',
    replacementCode: 'ISO 9001:2026',
    withdrawalDate: '2029-09-30',
    reasonTr:
      'ISO 9001:2026 (16.09.2026) yayımlanmasıyla 3 yıllık IAF geçiş penceresi (son tarih 30.09.2029) başlamıştır; iklim değişikliği, kalite kültürü, etik davranış ve risk/fırsat ayrımı maddeleri eklenmiştir.',
    reasonEn:
      'Entering 3-year IAF transition to ISO 9001:2026 (deadline 2029-09-30) adding climate change context, quality culture, ethical behavior, and separated risk/opportunity controls.',
    severity: 'major'
  },
  {
    obsoleteCode: 'ISO 22000:2005',
    titleTr: 'Gıda Güvenliği Yönetim Sistemleri — 2005 Sürümü',
    replacementCode: 'ISO 22000:2018',
    withdrawalDate: '2021-06-29',
    reasonTr:
      'ISO 22000:2005 yüksek seviye yapı (HLS), çift PDCA döngüsü ve OPRP/CCP net ayrımı getiren ISO 22000:2018 ile ikame edilmiştir.',
    reasonEn:
      'ISO 22000:2005 expired after COVID extension on 2021-06-29 and was replaced by ISO 22000:2018 (HLS & dual PDCA).',
    severity: 'critical'
  },
  {
    obsoleteCode: 'OHSAS 18001',
    titleTr: 'İş Sağlığı ve Güvenliği Yönetim Sistemi Standardı',
    replacementCode: 'ISO 45001:2018',
    withdrawalDate: '2021-09-30',
    reasonTr:
      'BS OHSAS 18001 yürürlükten kaldırılmış ve ISO 45001:2018 geçiş süreci 30.09.2021 tarihinde tamamlanmıştır.',
    reasonEn:
      'BS OHSAS 18001 was withdrawn and migrated to ISO 45001:2018 (migration window closed 2021-09-30).',
    severity: 'critical'
  },
  {
    obsoleteCode: 'EN 1672-2:2005+A1:2009',
    titleTr: 'Gıda İşleme Makineleri — Hijyen Gereklilikleri (Eski Sürüm)',
    replacementCode: 'EN 1672-2:2020',
    withdrawalDate: '2021-11-30',
    reasonTr:
      'EN 1672-2:2005+A1:2009 geri çekilmiş; EN 1672-2:2020 sürümü hijyenik bölgeleme ve CIP/temizlenebilirlik kriterlerini güncellemiştir.',
    reasonEn:
      'Withdrawn and replaced by EN 1672-2:2020 updating hygienic zone definitions, surface finish and cleanability checks.',
    severity: 'critical'
  },
  {
    obsoleteCode: 'EN 300 328 V2.1.1',
    titleTr: '2.4 GHz Geniş Bant Veri İletim Sistemleri (Eski V1.8.1 / V2.1.1)',
    replacementCode: 'ETSI EN 300 328 V2.2.2',
    withdrawalDate: '2021-08-06',
    reasonTr:
      'ETSI EN 300 328 V1.8.1 ve V2.1.1 sürümlerinin RED Art. 3.2 uyumluluk varsayımı 06.08.2021 tarihinde sona ermiştir; güncellenmiş alıcı bloklama testi içeren V2.2.2 zorunludur.',
    reasonEn:
      'RED Art. 3.2 presumption of conformity for V1.8.1/V2.1.1 ended 2021-08-06; V2.2.2 with stricter receiver blocking limits is mandatory.',
    severity: 'critical'
  },
  {
    obsoleteCode: 'EN 301 489-1 V1.9.2',
    titleTr: 'Radyo Ekipmanları İçin Ortak EMC Standardı (Eski R&TTE Sürümü)',
    replacementCode: 'ETSI EN 301 489-1 V2.2.3',
    withdrawalDate: '2019-11-30',
    reasonTr:
      'V1.9.2 eski 1999/5/EC dönemine ait olup RED 2014/53/EU altında V2.2.3 kullanılmalıdır.',
    reasonEn:
      'V1.9.2 dates back to repealed R&TTE; RED 2014/53/EU assessments require ETSI EN 301 489-1 V2.2.3.',
    severity: 'critical'
  },
  {
    obsoleteCode: 'EN 60204-1:2006',
    titleTr: 'Makinelerin Elektrik Donanımı — 2006 Sürümü',
    replacementCode: 'EN 60204-1:2018',
    withdrawalDate: '2021-09-14',
    reasonTr:
      'EN 60204-1:2006+A1:2009 sürümünün OJEU uyumluluk varsayımı 14.09.2021 tarihinde sona ermiş; yerini PDS/VFD ve EMC gereksinimlerini güncelleyen EN 60204-1:2018 almıştır.',
    reasonEn:
      'Presumption of conformity for 2006+A1:2009 ended 2021-09-14; replaced by EN 60204-1:2018 with updated PDS/EMC and Cl. 18 test rules.',
    severity: 'critical'
  },
  {
    obsoleteCode: 'EN 60335-1:2012',
    titleTr: 'Ev ve Benzeri Yerlerde Kullanılan Elektrikli Cihazlar Güvenliği — 2012 Sürümü',
    replacementCode: 'EN IEC 60335-1:2023',
    withdrawalDate: '2026-11-28',
    reasonTr:
      'EN 60335-1:2012 ve ek tadilleri yerini uzaktan erişim, yazılım ve batarya güvenliğini içeren EN IEC 60335-1:2023 standardına bırakmaktadır.',
    reasonEn:
      'Superseded by EN IEC 60335-1:2023 incorporating remote operation, software, and battery safety updates.',
    severity: 'major'
  },
  {
    obsoleteCode: 'EN 61439-1:2011',
    titleTr: 'Alçak Gerilim Anahtarlama ve Kontrol Düzenleri — 2011 Sürümü',
    replacementCode: 'EN IEC 61439-1:2021',
    withdrawalDate: '2024-06-30',
    reasonTr:
      'EN 61439-1:2011 geri çekilmiş; termal/kısa devre ve elektronik devre doğrulaması için EN IEC 61439-1:2021 yürürlüğe girmiştir.',
    reasonEn:
      'Withdrawn and superseded by EN IEC 61439-1:2021 updating assembly design and routine verification rules.',
    severity: 'major'
  },
  {
    obsoleteCode: 'EN 62061:2005',
    titleTr: 'Programlanabilir Elektronik Güvenlik Kumanda Sistemlerinin Fonksiyonel Güvenliği — 2005 Sürümü',
    replacementCode: 'EN IEC 62061:2021',
    withdrawalDate: '2024-05-31',
    reasonTr:
      'EN 62061:2005+A1+A2 yürürlükten kaldırılmış; siber güvenlik ve yeni mimari kurallarını içeren EN IEC 62061:2021 ile ikame edilmiştir.',
    reasonEn:
      'Withdrawn and replaced by EN IEC 62061:2021 aligning functional safety with security considerations.',
    severity: 'major'
  },
  {
    obsoleteCode: 'EN ISO 13849-1:2015',
    titleTr: 'Kumanda Sistemlerinin Güvenlikle İlgili Kısımları (SRP/CS) — 2015 Sürümü',
    replacementCode: 'EN ISO 13849-1:2023',
    withdrawalDate: '2026-05-15',
    reasonTr:
      'EN ISO 13849-1:2015 revize edilerek güvenlik fonksiyonu spesifikasyonu, yazılım ve EMC bağışıklığını netleştiren EN ISO 13849-1:2023 yayımlanmıştır.',
    reasonEn:
      'Revised and superseded by EN ISO 13849-1:2023 clarifying safety function specification, software validation, and EMC.',
    severity: 'major'
  },
  {
    obsoleteCode: 'EN 13445-1:2014',
    titleTr: 'Ateşle Temas Etmeyen Basınçlı Kaplar — 2014 Sürümü',
    replacementCode: 'EN 13445-1:2021',
    withdrawalDate: '2021-12-31',
    reasonTr:
      'EN 13445:2014 serisi güncellenmiş olup PED uyumluluk varsayımı için 2021 baskısı ve güncel değişiklikleri referans alınmalıdır.',
    reasonEn:
      'EN 13445:2014 series superseded by the 2021 edition for PED 2014/68/EU conformity presumption.',
    severity: 'major'
  },
  {
    obsoleteCode: 'EN 10204:1991',
    titleTr: 'Metalik Ürünler — Muayene Belgelerinin Tipleri (Eski 3.1.B / 3.1.C Kodları)',
    replacementCode: 'EN 10204:2004',
    withdrawalDate: '2005-04-30',
    reasonTr:
      'Eski 3.1.B belgesi EN 10204:2004 ile kaldırılmış ve doğrudan Tip 3.1 olarak adlandırılmıştır; 3.1.A/3.1.C ise 3.2 olmuştur.',
    reasonEn:
      'EN 10204:1991 codes (3.1.B/3.1.A/3.1.C) were withdrawn in EN 10204:2004 and replaced by Type 3.1 and Type 3.2.',
    severity: 'major'
  },
  // V4.0 Phase 2 Superseded Standards (ISO IMS, Extended AB CE, GFSI & Sectoral)
  {
    obsoleteCode: 'ISO/IEC 27001:2013',
    titleTr: 'Bilgi Güvenliği Yönetim Sistemi (114 Kontrollü Eski Sürüm)',
    replacementCode: 'ISO/IEC 27001:2022',
    withdrawalDate: '2025-10-31',
    reasonTr:
      'ISO/IEC 27001:2013 geçiş süresi 31 Ekim 2025 itibarıyla dolmuştur; 4 tema altında 93 Ek-A kontrolü içeren ISO/IEC 27001:2022 zorunludur.',
    reasonEn:
      'ISO/IEC 27001:2013 transition window closed on 2025-10-31; organizations must transition to ISO/IEC 27001:2022 (93 Annex A controls).',
    severity: 'critical'
  },
  {
    obsoleteCode: 'ISO 14001:2004',
    titleTr: 'Çevre Yönetim Sistemi — Eski 2004 Sürümü',
    replacementCode: 'ISO 14001:2015+Amd 1:2024',
    withdrawalDate: '2018-09-15',
    reasonTr:
      'ISO 14001:2004 yaşam döngüsü ve iklim değişikliği ekini içeren ISO 14001:2015+Amd 1:2024 ile yürürlükten kalkmıştır.',
    reasonEn:
      'Superseded by ISO 14001:2015+Amd 1:2024 introducing lifecycle perspective and climate change context.',
    severity: 'critical'
  },
  {
    obsoleteCode: 'ISO 50001:2011',
    titleTr: 'Enerji Yönetim Sistemi — Eski 2011 Sürümü',
    replacementCode: 'ISO 50001:2018',
    withdrawalDate: '2021-08-21',
    reasonTr:
      'ISO 50001:2011 yürürlükten kalkmış ve EnPI normalizasyonu ile EnB metodolojisini güçlendiren ISO 50001:2018 ile ikame edilmiştir.',
    reasonEn:
      'Withdrawn and superseded by ISO 50001:2018 aligning with Annex SL and stronger EnPI/EnB normalization.',
    severity: 'major'
  },
  {
    obsoleteCode: '93/42/EEC',
    titleTr: 'Eski Tıbbi Cihaz Direktifi (MDD 93/42/EEC)',
    replacementCode: 'Regulation (EU) 2017/745 (MDR)',
    withdrawalDate: '2021-05-26',
    reasonTr:
      '93/42/EEC (MDD) yerini doğrudan yürürlüğe giren ve EUDAMED/PRRC/CER kurallarını sıkılaştıran MDR (AB) 2017/745 tüzüğüne bırakmıştır.',
    reasonEn:
      'Repealed Directive 93/42/EEC (MDD) replaced by Regulation (EU) 2017/745 (MDR) with mandatory UDI/PRRC and clinical evaluation.',
    severity: 'critical'
  },
  {
    obsoleteCode: '89/686/EEC',
    titleTr: 'Eski Kişisel Koruyucu Donanım Direktifi (KKD)',
    replacementCode: 'Regulation (EU) 2016/425 (PPE)',
    withdrawalDate: '2019-04-21',
    reasonTr:
      '89/686/EEC Direktifi yürürlükten kalkmış ve yerini 5 yıllık sertifika geçerliliği getiren (AB) 2016/425 PPE Tüzüğüne bırakmıştır.',
    reasonEn:
      'Repealed Directive 89/686/EEC replaced by PPE Regulation (EU) 2016/425.',
    severity: 'critical'
  },
  {
    obsoleteCode: 'Regulation (EU) No 305/2011',
    titleTr: 'Eski Yapı Malzemeleri Tüzüğü (CPR 305/2011)',
    replacementCode: 'Regulation (EU) 2024/3110 (CPR)',
    withdrawalDate: '2026-01-08',
    reasonTr:
      'Eski 305/2011 CPR yerini DoPC, çevresel GWP sürdürülebilirlik göstergeleri ve Construction DPP getiren (AB) 2024/3110 tüzüğüne bırakmaktadır.',
    reasonEn:
      'Being superseded by CPR (EU) 2024/3110 adding DoPC, mandatory LCA GWP sustainability metrics, and Construction DPP.',
    severity: 'major'
  },
  {
    obsoleteCode: 'ISO/TS 16949:2009',
    titleTr: 'Eski Otomotiv KYS Teknik Şartnamesi',
    replacementCode: 'IATF 16949:2016',
    withdrawalDate: '2018-09-14',
    reasonTr:
      'ISO/TS 16949:2009 geçerliliğini yitirmiştir; IATF 16949:2016 ve güncel AIAG-VDA çekirdek araçları zorunludur.',
    reasonEn:
      'Obsolete automotive standard superseded cleanly by IATF 16949:2016.',
    severity: 'critical'
  },
  {
    obsoleteCode: 'AS9100C',
    titleTr: 'Eski Havacılık Kalite Yönetim Standardı Revizyon C',
    replacementCode: 'AS9100D / EN 9100:2018',
    withdrawalDate: '2018-09-15',
    reasonTr:
      'AS9100C yürürlükten kaldırılmış olup sahte parça önleme ve ürün güvenliği maddelerini içeren AS9100D / EN 9100:2018 geçerlidir.',
    reasonEn:
      'AS9100C is obsolete and replaced by AS9100D / EN 9100:2018 including counterfeit parts and product safety.',
    severity: 'critical'
  },
  {
    obsoleteCode: 'BRCGS Issue 8',
    titleTr: 'BRCGS Gıda Güvenliği Eski 8. Sürüm',
    replacementCode: 'BRCGS Food Safety Issue 9',
    withdrawalDate: '2023-02-01',
    reasonTr:
      'BRCGS Issue 8 denetimleri sona ermiştir; 1 Şubat 2023 sonrası tüm denetimler gıda kültürü aksiyonlarını genişleten Issue 9 üzerinden yapılır.',
    reasonEn:
      'BRCGS Food Safety Issue 8 is retired; audits from Feb 2023 onward require Issue 9 compliance.',
    severity: 'major'
  },
  {
    obsoleteCode: 'IFS Food v7',
    titleTr: 'IFS Food Eski 7. Versiyon',
    replacementCode: 'IFS Food Version 8',
    withdrawalDate: '2024-01-01',
    reasonTr:
      'IFS Food v7 yerini 1 Ocak 2024 itibarıyla zorunlu olan ve B-puanını sapma olarak puanlayan IFS Food v8 standardına bırakmıştır.',
    reasonEn:
      'IFS Food v7 retired and replaced by IFS Food Version 8 mandatory from January 2024.',
    severity: 'major'
  },
  {
    obsoleteCode: 'FSSC 22000 v5.1',
    titleTr: 'FSSC 22000 Eski 5.1 Versiyonu',
    replacementCode: 'FSSC 22000 Version 6.0',
    withdrawalDate: '2025-03-31',
    reasonTr:
      'FSSC 22000 v5.1 geçişi 31 Mart 2025 tarihinde kapanmıştır; yeni denetimlerde gıda kaybı/israfı ve v6 gereklilikleri zorunludur.',
    reasonEn:
      'FSSC 22000 v5.1 transition closed 2025-03-31; FSSC 22000 v6.0 is mandatory for all audits.',
    severity: 'major'
  },
  {
    obsoleteCode: 'EN ISO 14119:2013',
    titleTr: 'Kilitleme Düzenekleri Eski 2013 Baskısı',
    replacementCode: 'EN ISO 14119:2025',
    withdrawalDate: '2025-06-30',
    reasonTr:
      'EN ISO 14119:2013 yerini Tip 5 anahtar transfer sistemleri ve hata maskeleme (fault masking) gereksinimlerini ekleyen EN ISO 14119:2025 (ISO 14119:2024) baskısına bırakmıştır.',
    reasonEn:
      'Superseded by EN ISO 14119:2025 (adopting ISO 14119:2024) incorporating Type 5 key-transfer systems and fault-masking rules.',
    severity: 'major'
  },
  {
    obsoleteCode: 'EN ISO 13855:2010',
    titleTr: 'Güvenlik Mesafeleri Eski 2010 Baskısı',
    replacementCode: 'EN ISO 13855:2024',
    withdrawalDate: '2024-12-31',
    reasonTr:
      'EN ISO 13855:2010 revize edilerek güncel yaklaşma hızı ve dinamik algılama bölgelerini kapsayan EN ISO 13855:2024 yürürlüğe girmiştir.',
    reasonEn:
      'Revised and replaced by EN ISO 13855:2024 updating approach speeds and positioning of safeguards.',
    severity: 'major'
  },
  {
    obsoleteCode: 'EN 13480-1:2017',
    titleTr: 'Metalik Endüstriyel Boru Hatları Eski 2017 Baskısı',
    replacementCode: 'EN 13480-1:2024',
    withdrawalDate: '2024-09-30',
    reasonTr:
      'EN 13480 serisi 2024 yılında temel revizyondan geçirilmiş olup PED teknik dosyalarında güncel EN 13480-1..-5:2024 serisi kullanılmalıdır.',
    reasonEn:
      'Superseded by the 2024 consolidated revision EN 13480-1..-5:2024 under PED 2014/68/EU.',
    severity: 'major'
  },
  {
    obsoleteCode: 'ETSI EN 301 893 V2.1.1',
    titleTr: '5 GHz RLAN Uyumlaştırılmış Standart Eski V2.1.1 Sürümü',
    replacementCode: 'ETSI EN 301 893 V2.2.1',
    withdrawalDate: '2025-05-01',
    reasonTr:
      '5 GHz RLAN/Wi-Fi modüllerinde RED kapsamındaki uyumluluk karinesi Decision (EU) 2025/893 ile ETSI EN 301 893 V2.2.1 sürümüne güncellenmiştir.',
    reasonEn:
      'Harmonised reference under RED updated to ETSI EN 301 893 V2.2.1 via Implementing Decision (EU) 2025/893.',
    severity: 'major'
  },
  {
    obsoleteCode: 'ETSI EN 301 489-17 V3.2.4',
    titleTr: 'Geniş Bant Veri İletim Ekipmanları EMC Eski V3.2.4 Sürümü',
    replacementCode: 'ETSI EN 301 489-17 V3.3.1',
    withdrawalDate: '2025-05-01',
    reasonTr:
      'Decision (EU) 2025/893 ile geniş bant kablosuz EMC standardı güncel ETSI EN 301 489-17 V3.3.1 sürümüne yükseltilmiştir.',
    reasonEn:
      'Harmonised RED EMC reference updated to ETSI EN 301 489-17 V3.3.1 via Implementing Decision (EU) 2025/893.',
    severity: 'major'
  },
  {
    obsoleteCode: 'SQF Code Edition 9',
    titleTr: 'SQF Gıda Güvenliği Kodu Eski 9. Baskı',
    replacementCode: 'SQF Code Edition 10',
    withdrawalDate: '2027-01-02',
    reasonTr:
      'SQF Code Edition 10 Mart 2026 itibarıyla yayımlanmıştır; 2 Ocak 2027 tarihinden itibaren tüm zorunlu SQF denetimleri Edition 10 üzerinden yürütülecektir.',
    reasonEn:
      'SQF Code Edition 10 was published in March 2026 with mandatory audit transition on January 2, 2027.',
    severity: 'major'
  }
];
