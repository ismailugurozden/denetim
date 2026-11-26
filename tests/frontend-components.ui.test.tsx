// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { BrandLogo } from '../frontend/src/components/BrandLogo';
import { LandingShowcaseView } from '../frontend/src/components/LandingShowcaseView';
import { LegalDocumentPage } from '../frontend/src/components/LegalAndStatusPages';
import { PlgScannerView } from '../frontend/src/components/PlgScannerView';

afterEach(() => {
  cleanup();
});

if (typeof globalThis.ResizeObserver === 'undefined') {
  globalThis.ResizeObserver = class ResizeObserver {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
  };
}

describe('Frontend React UI Component Tests', () => {
  it('renders BrandLogo cleanly with custom subtitle', () => {
    render(React.createElement(BrandLogo, { subtitle: 'COMPLIANCE V6.0' }));
    expect(screen.getByText('ISOHACCP')).toBeTruthy();
    expect(screen.getByText('COMPLIANCE V6.0')).toBeTruthy();
  });

  it('switches LegalDocumentPage between KVKK, DPA and MSA documents', () => {
    const onSelect = vi.fn();
    render(
      React.createElement(LegalDocumentPage, {
        slug: 'kvkk',
        onSelectLegal: onSelect,
        onNavigateHome: vi.fn()
      })
    );
    expect(screen.getByText('6698 Sayılı KVKK Aydınlatma Metni')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /DPA/i }));
    expect(onSelect).toHaveBeenCalledWith('dpa');
  });

  it('toggles LandingShowcaseView language TR <-> EN and opens/closes Demo Modal via Escape', () => {
    render(
      React.createElement(LandingShowcaseView, {
        theme: 'dark',
        onToggleTheme: vi.fn(),
        tenant: null,
        onEnterStudio: vi.fn(),
        onOpenPresetInStudio: vi.fn(),
        onOpenAuth: vi.fn(),
        onOpenLegal: vi.fn(),
        onOpenStatus: vi.fn()
      })
    );

    expect(screen.getByText(/3 Hafta Değil, 15 Dakikada/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Dil Değiştir' }));
    expect(screen.getByText(/15 Minutes — Not 3 Weeks/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: /CE & ISO Consultancies/i }));
    expect(screen.getByText(/Deliver 5x more client technical files/i)).toBeTruthy();

    fireEvent.click(screen.getAllByRole('button', { name: /Request Enterprise Demo/i })[0]);
    expect(screen.getByRole('dialog')).toBeTruthy();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('renders PlgScannerView gap scan controls cleanly', () => {
    render(
      React.createElement(PlgScannerView, {
        onTransferToStudio: vi.fn(),
        onRequireAuth: vi.fn(),
        isAuthenticated: false
      })
    );
    expect(screen.getByText(/30 Saniyede Yürürlükten Kalkmış EN & ISO Boşluk Analizi/i)).toBeTruthy();
    expect(screen.getByRole('button', { name: /Standart Güncelliğini ve Boşlukları Tara/i })).toBeTruthy();
  });
});
