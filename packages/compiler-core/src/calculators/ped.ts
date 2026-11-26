import type { FluidGroup, PedClassificationResult } from '../schemas.js';

type PedCategory = PedClassificationResult['category'];

/**
 * Classifies unfired pressure vessels according to Directive 2014/68/EU (PED)
 * Article 4 & Annex II Tables 1–4.
 */
export function calculatePedCategory(
  psBar: number,
  volumeL: number,
  fluidGroup: FluidGroup
): PedClassificationResult {
  const safePs = Math.max(0, psBar);
  const safeVol = Math.max(0, volumeL);
  const psTimesV = Math.round(safePs * safeVol * 10000) / 10000;

  if (safePs <= 0.5 || safeVol <= 0) {
    return {
      applicable: false,
      psBar: safePs,
      volumeL: safeVol,
      psTimesV,
      category: 'NONE',
      notifiedBodyRequired: false,
      rationaleTr:
        safeVol <= 0
          ? `Basınçlı kap iç hacmi V=${safeVol} L olduğu için 2014/68/AB (PED) basınçlı kap sınıflandırması uygulanmaz.`
          : `Maksimum izin verilen basınç PS=${safePs} bar ≤ 0.5 bar olduğu için 2014/68/AB (PED) kapsamı dışındadır.`,
      rationaleEn:
        safeVol <= 0
          ? `Internal vessel volume V=${safeVol} L does not trigger 2014/68/EU (PED) pressure vessel classification.`
          : `Maximum allowable pressure PS=${safePs} bar ≤ 0.5 bar is outside Directive 2014/68/EU (PED) scope.`
    };
  }

  let category: PedCategory = 'SEP';

  switch (fluidGroup) {
    case 'group1_gas': {
      // Annex II Table 1 — Group 1 gases (dangerous fluids)
      if (safeVol <= 1) {
        if (safePs > 1000) {
          category = 'CAT_IV';
        } else if (safePs > 200) {
          category = 'CAT_III';
        } else {
          category = 'SEP';
        }
      } else {
        if (safePs > 1000 || psTimesV > 1000) {
          category = 'CAT_IV';
        } else if (psTimesV > 200) {
          category = 'CAT_III';
        } else if (psTimesV > 50) {
          category = 'CAT_II';
        } else if (psTimesV > 25) {
          category = 'CAT_I';
        } else {
          category = 'SEP';
        }
      }
      break;
    }
    case 'group2_gas': {
      // Annex II Table 2 — Group 2 gases (steam, compressed air, nitrogen, etc.)
      if (safeVol <= 1) {
        if (safePs > 3000) {
          category = 'CAT_IV';
        } else if (safePs > 1000) {
          category = 'CAT_III';
        } else {
          category = 'SEP';
        }
      } else {
        if (safePs > 4 && (safePs > 3000 || psTimesV > 3000)) {
          category = 'CAT_IV';
        } else if (psTimesV > 1000) {
          category = 'CAT_III';
        } else if (psTimesV > 200) {
          category = 'CAT_II';
        } else if (psTimesV > 50) {
          category = 'CAT_I';
        } else {
          category = 'SEP';
        }
      }
      break;
    }
    case 'group1_liquid': {
      // Annex II Table 3 — Group 1 liquids
      if (safeVol <= 1) {
        category = safePs > 500 ? 'CAT_II' : 'SEP';
      } else if (safePs > 500) {
        category = 'CAT_III';
      } else if (safePs > 10) {
        category = psTimesV > 200 ? 'CAT_II' : 'SEP';
      } else {
        category = psTimesV > 200 ? 'CAT_I' : 'SEP';
      }
      break;
    }
    case 'group2_liquid': {
      // Annex II Table 4 — Group 2 liquids (water, food oils, etc.)
      if (safePs > 1000) {
        category = safeVol > 10 ? 'CAT_II' : 'CAT_I';
      } else if (safePs > 10) {
        category = psTimesV > 10000 ? 'CAT_I' : 'SEP';
      } else {
        category = 'SEP';
      }
      break;
    }
  }

  const notifiedBodyRequired = category !== 'SEP' && category !== 'CAT_I';

  const groupLabels: Record<FluidGroup, { tr: string; en: string }> = {
    group1_gas: { tr: 'Grup 1 Gaz (Tehlikeli)', en: 'Group 1 Gas (Hazardous)' },
    group2_gas: { tr: 'Grup 2 Gaz (Buhar/Hava/Azot)', en: 'Group 2 Gas (Steam/Air/N2)' },
    group1_liquid: { tr: 'Grup 1 Sıvı (Tehlikeli)', en: 'Group 1 Liquid (Hazardous)' },
    group2_liquid: { tr: 'Grup 2 Sıvı (Su/Gıda Sıvısı)', en: 'Group 2 Liquid (Water/Food)' }
  };

  const label = groupLabels[fluidGroup];
  const nbNoteTr = notifiedBodyRequired
    ? 'Onaylanmış Kuruluş (Notified Body) uygunluk değerlendirmesi ZORUNLUDUR.'
    : category === 'SEP'
      ? 'Madde 4(3) İyi Mühendislik Uygulaması (SEP) kapsamındadır; PED altında CE işareti basılmaz.'
      : 'Kategori I için Modül A (iç üretim kontrolü) yeterlidir.';
  const nbNoteEn = notifiedBodyRequired
    ? 'Notified Body conformity assessment is MANDATORY.'
    : category === 'SEP'
      ? 'Falls under Article 4(3) Sound Engineering Practice (SEP); CE marking under PED is prohibited.'
      : 'Category I permits Module A (internal production control) without a Notified Body.';

  return {
    applicable: true,
    psBar: safePs,
    volumeL: safeVol,
    psTimesV,
    category,
    notifiedBodyRequired,
    rationaleTr: `2014/68/AB (PED) Ek II (${label.tr}) uyarınca PS=${safePs} bar, V=${safeVol} L (PS·V=${psTimesV} bar·L) için sınıf: ${category}. ${nbNoteTr}`,
    rationaleEn: `Per Directive 2014/68/EU (PED) Annex II (${label.en}) with PS=${safePs} bar, V=${safeVol} L (PS·V=${psTimesV} bar·L), classification is ${category}. ${nbNoteEn}`
  };
}
