import { useEffect, useState } from 'react';
import { Building2, CheckCircle2, KeyRound, LogIn, MailCheck, ShieldAlert, UserPlus, X } from 'lucide-react';
import { validateTaxOrVatId } from '@isohaccp/compiler-core';
import { apiClient, type AuthSession } from '../api/client';

interface AuthModalOrViewProps {
  initialMode?: 'register' | 'login' | 'invite' | 'forgot' | 'reset' | 'verify';
  initialResetToken?: string;
  onAuthenticated: (session: AuthSession) => void;
  onClose?: () => void;
}

const COUNTRY_OPTIONS = [
  { code: 'TR', label: 'Türkiye (10 Haneli VKN · %20 KDV)' },
  { code: 'DE', label: 'Almanya (DE VAT ID · %0 AB Ters İbraz)' },
  { code: 'FR', label: 'Fransa (FR VAT ID · %0 AB Ters İbraz)' },
  { code: 'NL', label: 'Hollanda (NL VAT ID · %0 AB Ters İbraz)' },
  { code: 'IT', label: 'İtalya (IT VAT ID · %0 AB Ters İbraz)' },
  { code: 'ES', label: 'İspanya (ES VAT ID · %0 AB Ters İbraz)' },
  { code: 'PL', label: 'Polonya (PL VAT ID · %0 AB Ters İbraz)' },
  { code: 'GB', label: 'Birleşik Krallık (GB VAT ID)' }
];

export function AuthModalOrView({
  initialMode = 'register',
  initialResetToken = '',
  onAuthenticated,
  onClose
}: AuthModalOrViewProps) {
  const [mode, setMode] = useState<'register' | 'login' | 'invite' | 'forgot' | 'reset' | 'verify'>(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [resetToken, setResetToken] = useState(initialResetToken);
  const [verifyCode, setVerifyCode] = useState('');
  const [fullName, setFullName] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [countryCode, setCountryCode] = useState('TR');
  const [vkn, setVkn] = useState('');
  const [address, setAddress] = useState('');
  const [acceptedTtk18, setAcceptedTtk18] = useState(false);
  const [acceptedTbk115, setAcceptedTbk115] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  useEffect(() => {
    if (initialResetToken) {
      setResetToken(initialResetToken);
    }
  }, [initialResetToken]);

  useEffect(() => {
    if (!onClose) return;
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const vknCheck = validateTaxOrVatId(vkn, countryCode);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setInfoMsg(null);
    setLoading(true);
    try {
      if (mode === 'register') {
        if (!vknCheck.valid) {
          throw new Error(vknCheck.reasonTr);
        }
        if (!acceptedTtk18 || !acceptedTbk115) {
          throw new Error('Devam etmek için TTK Madde 18/2 ve TBK Madde 115-116 hükümlerini onaylamalısınız.');
        }
        let utm: { utmSource?: string; utmMedium?: string; utmCampaign?: string } = {};
        try {
          const rawUtm = sessionStorage.getItem('isohaccp_utm');
          if (rawUtm) utm = JSON.parse(rawUtm);
        } catch {
          // ignore
        }
        const session = await apiClient.register({
          email,
          password,
          fullName,
          companyName,
          vkn: vknCheck.normalized,
          countryCode,
          address,
          ...utm,
          acceptedTtk18,
          acceptedTbk115
        });
        onAuthenticated(session);
      } else if (mode === 'invite') {
        if (!acceptedTtk18 || !acceptedTbk115) {
          throw new Error('Davet kabulü için TTK Madde 18/2 ve TBK Madde 115-116 beyanlarını onaylamalısınız.');
        }
        const session = await apiClient.acceptInvite({
          inviteCode,
          password,
          acceptedTtk18,
          acceptedTbk115
        });
        onAuthenticated(session);
      } else if (mode === 'forgot') {
        const res = await apiClient.forgotPassword(email);
        setInfoMsg(res.message);
        setMode('reset');
      } else if (mode === 'reset') {
        const res = await apiClient.resetPassword(resetToken, password);
        setInfoMsg(res.message);
        setPassword('');
        setMode('login');
      } else if (mode === 'verify') {
        const res = await apiClient.verifyEmail(verifyCode);
        setInfoMsg(res.message);
        setVerifyCode('');
        setMode('login');
      } else {
        const session = await apiClient.login(email, password);
        onAuthenticated(session);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="B2B Tacir Kimlik Doğrulama">
      <div className="modal-card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 16, gap: 12 }}>
          <div>
            <div className="mono-label" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <Building2 size={12} style={{ color: 'var(--cyan)' }} />
              <span>B2B TACİR ERİŞİMİ · 6102 S. TTK M.18/2</span>
            </div>
            <h2 style={{ marginTop: 4 }}>
              {mode === 'register'
                ? 'VKN / AB KDV Doğrulamalı Tacir Kaydı'
                : mode === 'invite'
                  ? 'Kurumsal Ekip Davetini Kabul Et'
                  : mode === 'forgot'
                    ? 'Kurumsal Parola Sıfırlama Talebi'
                    : mode === 'reset'
                      ? 'Yeni Kurumsal Parola Belirle'
                      : mode === 'verify'
                        ? 'E-Posta Doğrulama Kodu Gir'
                        : 'Kurumsal Hesap Girişi'}
            </h2>
          </div>
          {onClose ? (
            <button type="button" className="btn btn-secondary btn-sm" onClick={onClose}>
              <X size={13} />
              <span>Kapat</span>
            </button>
          ) : null}
        </div>

        <div className="subtabs">
          <button
            type="button"
            className={`subtab ${mode === 'register' ? 'active' : ''}`}
            onClick={() => {
              setMode('register');
              setError(null);
            }}
          >
            <UserPlus size={12} />
            <span>Yeni Tacir Kaydı</span>
          </button>
          <button
            type="button"
            className={`subtab ${mode === 'login' ? 'active' : ''}`}
            onClick={() => {
              setMode('login');
              setError(null);
            }}
          >
            <KeyRound size={12} />
            <span>Giriş Yap</span>
          </button>
          <button
            type="button"
            className={`subtab ${mode === 'invite' ? 'active' : ''}`}
            onClick={() => {
              setMode('invite');
              setError(null);
            }}
          >
            <KeyRound size={12} />
            <span>Davet Kodu</span>
          </button>
          <button
            type="button"
            className={`subtab ${mode === 'forgot' || mode === 'reset' ? 'active' : ''}`}
            onClick={() => {
              setMode('forgot');
              setError(null);
              setInfoMsg(null);
            }}
          >
            <KeyRound size={12} />
            <span>Şifre Sıfırla</span>
          </button>
          <button
            type="button"
            className={`subtab ${mode === 'verify' ? 'active' : ''}`}
            onClick={() => {
              setMode('verify');
              setError(null);
              setInfoMsg(null);
            }}
          >
            <MailCheck size={12} />
            <span>E-Posta Doğrula</span>
          </button>
        </div>

        {error ? <div className="alert danger">{error}</div> : null}
        {infoMsg ? <div className="alert ok">{infoMsg}</div> : null}

        <form onSubmit={handleSubmit}>
          {mode === 'register' ? (
            <>
              <div className="grid-2" style={{ gap: 12 }}>
                <div className="field">
                  <label htmlFor="auth-company">Ticaret Unvanı / Şirket Adı</label>
                  <input
                    id="auth-company"
                    type="text"
                    required
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    placeholder="Örn: Bursa Proses Makine A.Ş."
                  />
                </div>
                <div className="field">
                  <label htmlFor="auth-country">Vergi Bölgesi / Ülke</label>
                  <select
                    id="auth-country"
                    value={countryCode}
                    onChange={(e) => {
                      setCountryCode(e.target.value);
                      setVkn('');
                    }}
                  >
                    {COUNTRY_OPTIONS.map((c) => (
                      <option key={c.code} value={c.code}>{c.label}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="field">
                <label htmlFor="auth-vkn">
                  {countryCode === 'TR' ? '10 Haneli Vergi Kimlik No (VKN)' : `${countryCode} Kurumsal VAT ID`}
                </label>
                <input
                  id="auth-vkn"
                  type="text"
                  required
                  maxLength={countryCode === 'TR' ? 11 : 16}
                  value={vkn}
                  onChange={(e) =>
                    setVkn(
                      countryCode === 'TR'
                        ? e.target.value.replace(/\D/g, '')
                        : e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '')
                    )
                  }
                  placeholder={countryCode === 'TR' ? '1234567890' : `${countryCode}123456789`}
                />
                <span
                  className="mono-label"
                  style={{
                    color: vknCheck.valid ? 'var(--ok)' : 'var(--danger)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5
                  }}
                >
                  {vknCheck.valid ? <CheckCircle2 size={11} /> : <ShieldAlert size={11} />}
                  <span>
                    {vknCheck.valid ? `Doğrulandı (${vknCheck.normalized})` : vknCheck.reasonTr}
                  </span>
                </span>
              </div>
              <div className="grid-2" style={{ gap: 12 }}>
                <div className="field">
                  <label htmlFor="auth-fullname">Yetkili Mühendis / Temsilci Adı</label>
                  <input
                    id="auth-fullname"
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Ahmet Yılmaz"
                  />
                </div>
                <div className="field">
                  <label htmlFor="auth-address">Fabrika / Merkez Tebligat Adresi</label>
                  <input
                    id="auth-address"
                    type="text"
                    required
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Nilüfer OSB 14. Cad. Bursa"
                  />
                </div>
              </div>
            </>
          ) : null}

          {mode === 'invite' ? (
            <div className="grid-2" style={{ gap: 12 }}>
              <div className="field">
                <label htmlFor="auth-invite-code">Kurumsal Ekip Davet Kodu (INV-...)</label>
                <input
                  id="auth-invite-code"
                  type="text"
                  required
                  value={inviteCode}
                  onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                  placeholder="INV-A1B2C3D4"
                />
              </div>
              <div className="field">
                <label htmlFor="auth-invite-pass">Yeni Parola Belirleyin (En az 8 karakter)</label>
                <input
                  id="auth-invite-pass"
                  type="password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                />
              </div>
            </div>
          ) : mode === 'forgot' ? (
            <div className="field">
              <label htmlFor="auth-forgot-email">Kurumsal E-Posta Adresiniz</label>
              <input
                id="auth-forgot-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="muhendis@fabrika.com.tr"
              />
            </div>
          ) : mode === 'verify' ? (
            <div className="field">
              <label htmlFor="auth-verify-code">E-Posta Doğrulama Kodu</label>
              <input
                id="auth-verify-code"
                type="text"
                required
                minLength={12}
                value={verifyCode}
                onChange={(e) => setVerifyCode(e.target.value)}
                placeholder="E-postanızdaki 48 haneli doğrulama kodunu yapıştırın"
              />
            </div>
          ) : mode === 'reset' ? (
            <div className="grid-2" style={{ gap: 12 }}>
              <div className="field">
                <label htmlFor="auth-reset-token">Parola Sıfırlama Kodu</label>
                <input
                  id="auth-reset-token"
                  type="text"
                  required
                  minLength={12}
                  value={resetToken}
                  onChange={(e) => setResetToken(e.target.value)}
                  placeholder="E-postadaki sıfırlama kodu"
                />
              </div>
              <div className="field">
                <label htmlFor="auth-reset-pass">Yeni Parola (En az 8 karakter)</label>
                <input
                  id="auth-reset-pass"
                  type="password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                />
              </div>
            </div>
          ) : (
            <div className="grid-2" style={{ gap: 12 }}>
              <div className="field">
                <label htmlFor="auth-email">Kurumsal E-Posta</label>
                <input
                  id="auth-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="muhendis@fabrika.com.tr"
                />
              </div>
              <div className="field">
                <label htmlFor="auth-password">Parola (En az 8 karakter)</label>
                <input
                  id="auth-password"
                  type="password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                />
              </div>
            </div>
          )}

          {mode === 'register' || mode === 'invite' ? (
            <div style={{ marginTop: 8, marginBottom: 16 }}>
              <label className="check-row">
                <input
                  type="checkbox"
                  checked={acceptedTtk18}
                  onChange={(e) => setAcceptedTtk18(e.target.checked)}
                />
                <span>
                  <strong>6102 s. TTK Madde 18/2 Basiretli Tacir Beyanı:</strong> Platformun yalnızca B2B tacirlere
                  yönelik parametrik bir mühendislik taslak derleyicisi olduğunu; 7223 sayılı Kanun ve AB Mavi Rehber
                  uyarınca imalatçı sorumluluğunun devredilemez olduğunu kabul ediyorum.
                </span>
              </label>
              <label className="check-row">
                <input
                  type="checkbox"
                  checked={acceptedTbk115}
                  onChange={(e) => setAcceptedTbk115(e.target.checked)}
                />
                <span>
                  <strong>6098 s. TBK Madde 115–116 Sorumsuzluk ve Üst Sınır Kaydı:</strong> Sağlayıcının Onaylanmış
                  Kuruluş (Notified Body) olmadığını; ağır kusur ve kasıt halleri saklı kalmak kaydıyla hafif kusur ve
                  dolaylı zararların kapsam dışı olduğunu kabul ediyorum.
                </span>
              </label>
            </div>
          ) : null}

          <button
            type="submit"
            className="btn btn-primary"
            disabled={loading || (mode === 'register' && !vknCheck.valid)}
          >
            {mode === 'register' ? <UserPlus size={14} /> : <LogIn size={14} />}
            <span>
              {loading
                ? 'İşleniyor...'
                : mode === 'register'
                  ? 'Doğrula ve Tacir Hesabı Oluştur (1 Ücretsiz Kredi)'
                  : mode === 'forgot'
                    ? 'Sıfırlama Bağlantısı Gönder'
                    : mode === 'reset'
                      ? 'Yeni Parolayı Kaydet'
                      : mode === 'verify'
                        ? 'E-Postayı Doğrula'
                        : mode === 'invite'
                          ? 'Davet Koduyla Katıl'
                          : 'Giriş Yap'}
            </span>
          </button>
        </form>
      </div>
    </div>
  );
}
