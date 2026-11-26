import { GitBranch } from 'lucide-react';
import type { DagCompilationResult, ProductParameterVector } from '@isohaccp/compiler-core';

interface DecisionDagSvgProps {
  vector: ProductParameterVector;
  dag: DagCompilationResult | null;
  theme?: 'dark' | 'light';
}

export function DecisionDagSvg({ vector, dag, theme = 'dark' }: DecisionDagSvgProps) {
  const activeCount = dag?.docDirectives.length ?? 0;
  const excludedCount = dag?.excludedDirectives.length ?? 0;
  const lvdExcluded = dag?.excludedDirectives.some((d) => d.code.includes('2014/35/EU')) ?? false;
  const emcExcluded = dag?.excludedDirectives.some((d) => d.code.includes('2014/30/EU')) ?? false;

  const isDark = theme === 'dark';
  const palette = isDark
    ? {
        canvasBg: '#090D16',
        cardBg: '#111827',
        cardActiveBg: '#172033',
        cardIdleBg: '#0F172A',
        border: '#243049',
        borderActive: '#3B82F6',
        borderCyan: '#06B6D4',
        ink: '#F1F5F9',
        ink2: '#94A3B8',
        mute: '#64748B',
        accentText: '#60A5FA',
        cyan: '#06B6D4',
        danger: '#EF4444',
        ok: '#10B981'
      }
    : {
        canvasBg: '#F8FAFC',
        cardBg: '#FFFFFF',
        cardActiveBg: '#EFF6FF',
        cardIdleBg: '#F8FAFC',
        border: '#CBD5E1',
        borderActive: '#2563EB',
        borderCyan: '#0891B2',
        ink: '#0F172A',
        ink2: '#334155',
        mute: '#64748B',
        accentText: '#1D4ED8',
        cyan: '#0891B2',
        danger: '#DC2626',
        ok: '#059669'
      };

  const nodeCActive = vector.foodContact || vector.maxPressureBar > 0.5 || vector.atexZone !== 'none';

  return (
    <div className="panel" style={{ marginBottom: 0 }}>
      <div className="panel-title">
        <span className="panel-title-left">
          <GitBranch size={16} strokeWidth={2} style={{ color: 'var(--cyan)' }} />
          <span>Canlı Karşılıklı Dışlama Karar Ağacı (Mutual-Exclusion DAG)</span>
        </span>
        <span className="pill accent">
          DoC Aktif: {activeCount} · Dışlanan: {excludedCount}
        </span>
      </div>

      <svg
        viewBox="0 0 880 250"
        width="100%"
        style={{
          display: 'block',
          maxWidth: '100%',
          height: 'auto',
          background: palette.canvasBg,
          borderRadius: 6,
          border: `1px solid ${palette.border}`
        }}
        role="img"
        aria-label="Karşılıklı Dışlama Karar Ağacı"
      >
        <defs>
          <pattern id={`dagGrid-${theme}`} width="20" height="20" patternUnits="userSpaceOnUse">
            <path
              d="M 20 0 L 0 0 0 20"
              fill="none"
              stroke={palette.border}
              strokeOpacity="0.35"
              strokeWidth="0.6"
            />
          </pattern>
        </defs>
        <rect x="0" y="0" width="880" height="250" fill={`url(#dagGrid-${theme})`} />

        {/* Input Vector Node */}
        <rect
          x="10"
          y="16"
          width="212"
          height="218"
          rx="6"
          fill={palette.cardBg}
          stroke={palette.borderCyan}
          strokeWidth="1.5"
        />
        <text x="22" y="38" fontFamily="Google Sans Code, monospace" fontSize="10.5" fontWeight="600" fill={palette.cyan}>
          GİRDİ VEKTÖRÜ (SI / ZOD)
        </text>
        <text x="22" y="64" fontFamily="Google Sans Flex, sans-serif" fontSize="11.5" fill={palette.ink}>
          • hasMovingParts: {String(vector.hasMovingParts)}
        </text>
        <text x="22" y="88" fontFamily="Google Sans Flex, sans-serif" fontSize="11.5" fill={palette.ink}>
          • Vac/Vdc: {vector.voltageAc}V / {vector.voltageDc}V
        </text>
        <text x="22" y="112" fontFamily="Google Sans Flex, sans-serif" fontSize="11.5" fill={palette.ink}>
          • hasRadioModule: {String(vector.hasRadioModule)}
        </text>
        <text x="22" y="136" fontFamily="Google Sans Flex, sans-serif" fontSize="11.5" fill={palette.ink}>
          • maxPressure: {vector.maxPressureBar} bar
        </text>
        <text x="22" y="160" fontFamily="Google Sans Flex, sans-serif" fontSize="11.5" fill={palette.ink}>
          • foodContact: {String(vector.foodContact)}
        </text>
        <text x="22" y="184" fontFamily="Google Sans Flex, sans-serif" fontSize="11.5" fill={palette.ink}>
          • marketDate: {vector.marketDate}
        </text>
        <text x="22" y="208" fontFamily="Google Sans Flex, sans-serif" fontSize="11.5" fill={palette.ink}>
          • isoScope: {String(vector.isoScope)}
        </text>

        {/* Left Wires */}
        <path
          d="M 222 54 L 278 54"
          stroke={vector.hasMovingParts ? palette.borderActive : palette.border}
          strokeWidth="2"
          fill="none"
        />
        <path
          d="M 222 125 L 278 125"
          stroke={vector.hasRadioModule ? palette.borderCyan : palette.border}
          strokeWidth="2"
          fill="none"
        />
        <path
          d="M 222 198 L 278 198"
          stroke={nodeCActive ? palette.ok : palette.border}
          strokeWidth="2"
          fill="none"
        />

        {/* Node A */}
        <rect
          x="278"
          y="20"
          width="298"
          height="64"
          rx="6"
          fill={vector.hasMovingParts ? palette.cardActiveBg : palette.cardIdleBg}
          stroke={vector.hasMovingParts ? palette.borderActive : palette.border}
          strokeWidth="1.5"
        />
        <text x="292" y="42" fontFamily="Google Sans Code, monospace" fontSize="10.5" fontWeight="600" fill={palette.accentText}>
          DÜĞÜM A · MAKİNE &amp; LVD DIŞLAMASI
        </text>
        <text x="292" y="62" fontFamily="Google Sans Flex, sans-serif" fontSize="11.5" fill={palette.ink2}>
          {vector.hasMovingParts
            ? `${vector.marketDate >= '2027-01-20' ? '(EU) 2023/1230' : '2006/42/EC'} aktif · LVD DoC hariç`
            : 'Hareketli aksam yok · LVD bağımsız'}
        </text>

        {/* Node B */}
        <rect
          x="278"
          y="93"
          width="298"
          height="64"
          rx="6"
          fill={vector.hasRadioModule ? palette.cardActiveBg : palette.cardIdleBg}
          stroke={vector.hasRadioModule ? palette.borderCyan : palette.border}
          strokeWidth="1.5"
        />
        <text x="292" y="115" fontFamily="Google Sans Code, monospace" fontSize="10.5" fontWeight="600" fill={palette.cyan}>
          DÜĞÜM B · RED 3.1(a/b) &amp; CRA KAPSAMI
        </text>
        <text x="292" y="135" fontFamily="Google Sans Flex, sans-serif" fontSize="11.5" fill={palette.ink2}>
          {vector.hasRadioModule
            ? 'RED + CRA aktif · LVD & EMC absorbe edildi'
            : 'Radyo modülü yok · EMC/LVD ayrı kontrol'}
        </text>

        {/* Node C */}
        <rect
          x="278"
          y="166"
          width="298"
          height="64"
          rx="6"
          fill={nodeCActive ? palette.cardActiveBg : palette.cardIdleBg}
          stroke={nodeCActive ? palette.ok : palette.border}
          strokeWidth="1.5"
        />
        <text x="292" y="188" fontFamily="Google Sans Code, monospace" fontSize="10.5" fontWeight="600" fill={palette.ok}>
          DÜĞÜM C · GIDA HACCP &amp; PED/ATEX
        </text>
        <text x="292" y="208" fontFamily="Google Sans Flex, sans-serif" fontSize="11.5" fill={palette.ink2}>
          {vector.foodContact ? 'EN 1672-2 + CCP aktif' : 'Gıda dışı'} ·{' '}
          {vector.maxPressureBar > 0.5 ? `PED (${vector.maxPressureBar} bar)` : 'Basınç < 0.5 bar'}
        </text>

        {/* Right Wires */}
        <line x1="576" y1="52" x2="622" y2="52" stroke={palette.borderActive} strokeWidth="1.5" />
        <line x1="576" y1="125" x2="622" y2="125" stroke={palette.borderCyan} strokeWidth="1.5" />
        <line x1="576" y1="198" x2="622" y2="198" stroke={palette.ok} strokeWidth="1.5" />

        {/* Output Node */}
        <rect
          x="622"
          y="16"
          width="248"
          height="218"
          rx="6"
          fill={palette.cardBg}
          stroke={palette.borderActive}
          strokeWidth="1.8"
        />
        <text x="636" y="38" fontFamily="Google Sans Code, monospace" fontSize="10.5" fontWeight="600" fill={palette.accentText}>
          DERLENECEK ÇIKTI PAKETİ
        </text>
        <text x="636" y="64" fontFamily="Google Sans Flex, sans-serif" fontSize="11.5" fill={palette.ink}>
          1. DoC Direktifleri: {activeCount} adet
        </text>
        <text
          x="636"
          y="88"
          fontFamily="Google Sans Flex, sans-serif"
          fontSize="11.5"
          fill={lvdExcluded ? palette.danger : palette.mute}
        >
          • LVD DoC Dışlama: {lvdExcluded ? 'EVET (Hariç)' : 'Hayır'}
        </text>
        <text
          x="636"
          y="112"
          fontFamily="Google Sans Flex, sans-serif"
          fontSize="11.5"
          fill={emcExcluded ? palette.danger : palette.mute}
        >
          • EMC DoC Dışlama: {emcExcluded ? 'EVET (RED 3.1b)' : 'Hayır'}
        </text>
        <text x="636" y="136" fontFamily="Google Sans Flex, sans-serif" fontSize="11.5" fill={palette.ink}>
          2. Tetiklenen AST Kural: {dag?.triggeredRules.length ?? 0}
        </text>
        <text x="636" y="160" fontFamily="Google Sans Flex, sans-serif" fontSize="11.5" fill={palette.ink}>
          3. Zorunlu Kanıt Kilidi: {dag?.evidenceLocks.length ?? 0}
        </text>
        <text x="636" y="184" fontFamily="Google Sans Flex, sans-serif" fontSize="11.5" fill={palette.ink}>
          4. ISO 13849 PLr: {dag?.iso13849.requiredPlr.toUpperCase() ?? '-'}
        </text>
        <text x="636" y="210" fontFamily="Google Sans Code, monospace" fontSize="10.5" fill={palette.cyan}>
          KURAL SHA: {dag?.rulePackSha256.slice(0, 12) ?? '...'}
        </text>
      </svg>
    </div>
  );
}
