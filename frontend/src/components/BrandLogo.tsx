import React from 'react';

interface BrandLogoProps {
  size?: number;
  showText?: boolean;
  subtitle?: string;
}

export function BrandLogo({ size = 28, showText = true, subtitle = 'COMPLIANCE COMPILER' }: BrandLogoProps) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <rect width="36" height="36" rx="9" fill="#0F172A" />
        <path
          d="M18 5L29 9.5V17.5C29 24.4 24.3 30.2 18 32C11.7 30.2 7 24.4 7 17.5V9.5L18 5Z"
          fill="#1E293B"
          stroke="#06B6D4"
          strokeWidth="1.6"
        />
        <circle cx="18" cy="18" r="5.5" stroke="#F97316" strokeWidth="2" />
        <path d="M15.5 18L17.3 19.8L21 16" stroke="#10B981" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      {showText ? (
        <span style={{ display: 'inline-flex', flexDirection: 'column', lineHeight: 1.1 }}>
          <span style={{ fontFamily: 'Bricolage Grotesque, sans-serif', fontWeight: 700, fontSize: 15, letterSpacing: '-0.02em' }}>
            ISOHACCP
          </span>
          <span className="mono-label" style={{ fontSize: 9.5, color: 'var(--cyan)' }}>
            {subtitle}
          </span>
        </span>
      ) : null}
    </span>
  );
}
