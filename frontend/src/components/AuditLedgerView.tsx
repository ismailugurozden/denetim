import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  FileCheck,
  Hash,
  KeyRound,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Upload
} from 'lucide-react';
import { apiClient, type PublicVerifyResponse } from '../api/client';
import {
  getAirGappedStatus,
  isTauriRuntime,
  listAirGappedLedger,
  verifyAirGappedLedger,
  verifySignedRulepackOffline,
  type AirGappedStatusPayload
} from '../api/tauriBridge';
import type { AuditLedgerEntry } from '@isohaccp/compiler-core';

interface AuditLedgerViewProps {
  isAuthenticated: boolean;
  initialVerifyHash?: string | null;
  onRequireAuth: () => void;
}

const MATCHED_FIELD_LABELS: Record<NonNullable<PublicVerifyResponse['matchedField']>, string> = {
  ledger_record_hash: 'Defter Zincir Mührü (ledger_record_hash)',
  docx_sha256: 'Word Teknik Dosya Özeti (docx_sha256)',
  pdf_sha256: 'PDF Teknik Dosya Özeti (pdf_sha256)',
  input_payload_sha256: 'Parametrik Girdi Özeti (input_payload_sha256)'
};

async function computeWebCryptoSha256(file: File): Promise<string> {
  const buffer = await file.arrayBuffer();
  const digest = await crypto.subtle.digest('SHA-256', buffer);
  const bytes = new Uint8Array(digest);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function AuditLedgerView({ isAuthenticated, initialVerifyHash, onRequireAuth }: AuditLedgerViewProps) {
  const [entries, setEntries] = useState<AuditLedgerEntry[]>([]);
  const [verification, setVerification] = useState<{
    valid: boolean;
    totalRecords: number;
    brokenSequenceId?: number;
    reason?: string;
    engine: string;
    verifiedAtUtc: string;
  } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Public Customs & Auditor Verifier state (works without auth)
  const [hashInput, setHashInput] = useState('');
  const [hashedFileName, setHashedFileName] = useState<string | null>(null);
  const [publicResult, setPublicResult] = useState<PublicVerifyResponse | null>(null);
  const [publicLoading, setPublicLoading] = useState(false);
  const [publicErr, setPublicErr] = useState<string | null>(null);
  const [sealDragging, setSealDragging] = useState(false);
  const [sealImgFailed, setSealImgFailed] = useState(false);
  const [airGapStatus, setAirGapStatus] = useState<AirGappedStatusPayload | null>(null);

  async function loadLedger() {
    if (isTauriRuntime()) {
      void Promise.all([getAirGappedStatus(), verifySignedRulepackOffline(), listAirGappedLedger(25)]).then(
        ([statusRes, _packRes, offlineRows]) => {
          if (statusRes) setAirGapStatus(statusRes);
          if (!isAuthenticated && offlineRows && offlineRows.length > 0) {
            setEntries(
              offlineRows.map((row) => ({
                sequenceId: row.sequence_id,
                tenantId: 'airgapped-local',
                compiledDraftId: row.model_code,
                signerTaxId: row.signer_tax_id,
                clickwrapVersion: 'AIRGAPPED-LOCAL-WAL',
                signerIp: '127.0.0.1',
                inputPayloadSha256: row.input_payload_sha256,
                rulePackSha256: row.rule_pack_sha256,
                docxSha256: '-',
                pdfSha256: '-',
                prevLedgerHash: row.prev_ledger_hash,
                ledgerRecordHash: row.ledger_record_hash,
                recordedAt: row.recorded_at
              }))
            );
          }
        }
      );
    }
    if (!isAuthenticated) return;
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.getAuditLedger();
      setEntries(res.entries);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadLedger();
  }, [isAuthenticated]);

  useEffect(() => {
    if (initialVerifyHash && initialVerifyHash.trim().length >= 8) {
      setHashInput(initialVerifyHash.trim());
      void runPublicVerify(initialVerifyHash);
    }
     
  }, [initialVerifyHash]);

  async function handleVerifyChain() {
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.verifyAuditLedger();
      if (isTauriRuntime()) {
        const tauriRes = await verifyAirGappedLedger();
        if (tauriRes && !tauriRes.valid) {
          setVerification({ ...res, valid: false, reason: 'Air-gapped SQLite WAL doğrulaması başarısız!' });
          return;
        }
      }
      setVerification(res);
    } catch (e) {
      if (isTauriRuntime()) {
        try {
          const tauriRes = await verifyAirGappedLedger();
          if (tauriRes) {
            setVerification({
              valid: tauriRes.valid,
              totalRecords: tauriRes.total_records,
              engine: 'tauri-sqlite-wal',
              verifiedAtUtc: new Date().toISOString(),
              reason: tauriRes.valid
                ? 'Air-gapped yerel SQLite WAL SHA-256 zinciri doğrulandı.'
                : 'Air-gapped SQLite WAL doğrulaması başarısız!'
            });
            return;
          }
        } catch {
          // Fall through to standard error handler
        }
      }
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }

  async function runPublicVerify(candidateHash: string) {
    const clean = candidateHash.trim().toLowerCase();
    if (!clean) return;
    setPublicLoading(true);
    setPublicErr(null);
    try {
      const res = await apiClient.publicVerifyHash(clean);
      setPublicResult(res);
    } catch (e) {
      setPublicResult(null);
      setPublicErr(e instanceof Error ? e.message : String(e));
    } finally {
      setPublicLoading(false);
    }
  }

  async function handleVerifyFile(file: File) {
    setPublicErr(null);
    setHashedFileName(file.name);
    setPublicLoading(true);
    try {
      const sha256Hex = await computeWebCryptoSha256(file);
      setHashInput(sha256Hex);
      const res = await apiClient.publicVerifyHash(sha256Hex);
      setPublicResult(res);
    } catch (e) {
      setPublicResult(null);
      setPublicErr(e instanceof Error ? e.message : String(e));
    } finally {
      setPublicLoading(false);
    }
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="mono-label">
            BÖLÜM 03 · AÇIK GÜMRÜK DOĞRULAMA PORTALI &amp; SALT-EKLENEBİLİR SHA-256 DEFTERİ
          </div>
          <h1>SHA-256 Denetim Defteri &amp; Açık Doğrulama</h1>
        </div>
        {isAuthenticated ? (
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-secondary" onClick={loadLedger} disabled={loading}>
              <RefreshCw size={13} />
              <span>Defteri Yenile</span>
            </button>
            <button type="button" className="btn btn-primary" onClick={handleVerifyChain} disabled={loading}>
              <ShieldCheck size={14} />
              <span>{loading ? 'Zincir Doğrulanıyor...' : 'Zincir Bütünlüğünü Doğrula'}</span>
            </button>
          </div>
        ) : null}
      </div>

      {/* TOP: PUBLIC CRYPTOGRAPHIC CUSTOMS & AUDITOR PORTAL (NO AUTH REQUIRED) */}
      {airGapStatus ? (
        <div className="alert success" style={{ marginBottom: 14 }}>
          <ShieldCheck size={14} />{' '}
          <span>
            <strong>Air-Gapped Rust WAL Aktif:</strong> {airGapStatus.engine} · Kural Paketi:{' '}
            {airGapStatus.rulepack_rule_count} kural (Ed25519:{' '}
            {airGapStatus.rulepack_ed25519_verified ? 'DOĞRULANDI' : 'BEKLENİYOR'}) · Yerel Kayıt:{' '}
            {airGapStatus.total_records}
          </span>
        </div>
      ) : null}
      <section className="panel" style={{ marginBottom: 22 }} aria-label="Açık Kriptografik Doğrulama Portalı">
        <div className="panel-title">
          <span className="panel-title-left">
            <KeyRound size={16} style={{ color: 'var(--cyan)' }} />
            <span>Açık Kriptografik Doğrulama Portalı (Gümrük &amp; Denetçi Erişimi)</span>
          </span>
          <span className="pill ok">ÜYELİKSİZ DOĞRULAMA · WEBCRYPTO SHA-256</span>
        </div>

        <div className="grid-2" style={{ alignItems: 'center' }}>
          <div style={{ display: 'flex', gap: 16, alignItems: 'center' }}>
            <div
              style={{
                width: 96,
                height: 96,
                borderRadius: 8,
                overflow: 'hidden',
                border: '1px solid var(--hair)',
                background: 'var(--bg)',
                flexShrink: 0,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              {!sealImgFailed ? (
                <img
                  src="/images/dpp-ce-nameplate-seal.svg"
                  alt="Dijital Ürün Pasaportu SHA-256 Kriptografik Mührü"
                  style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                  onError={() => setSealImgFailed(true)}
                />
              ) : (
                <ShieldCheck size={38} style={{ color: 'var(--cyan)' }} />
              )}
            </div>
            <div>
              <div className="mono-label" style={{ color: 'var(--cyan)' }}>
                DIGITAL PRODUCT PASSPORT (DPP) · ZERO-KNOWLEDGE VERIFIER
              </div>
              <h3 style={{ fontSize: 18, marginTop: 4, marginBottom: 6 }}>
                Dosya veya 64-Haneli SHA-256 Özeti ile Anında Mühür Doğrulayın
              </h3>
              <p style={{ fontSize: 13, color: 'var(--ink2)' }}>
                Yüklediğiniz <code>.docx</code> veya <code>.pdf</code> dosyası sunucuya gönderilmez; tarayıcınızda{' '}
                <code>crypto.subtle.digest(&apos;SHA-256&apos;)</code> ile özeti hesaplanır ve yalnızca 64 karakterlik
                hash değeri merkezi defterden sorgulanır.
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div
              className={`dropzone ${sealDragging ? 'dragging' : ''}`}
              onDragOver={(e) => {
                e.preventDefault();
                setSealDragging(true);
              }}
              onDragLeave={() => setSealDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setSealDragging(false);
                const f = e.dataTransfer.files?.[0];
                if (f) handleVerifyFile(f);
              }}
            >
              <Upload size={18} style={{ color: 'var(--cyan)' }} />
              <label htmlFor="public-verify-file" style={{ fontSize: 12.5, fontWeight: 600, cursor: 'pointer' }}>
                Doğrulanacak .DOCX / .PDF Dosyasını Sürükle veya Seç
              </label>
              <input
                id="public-verify-file"
                type="file"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleVerifyFile(f);
                }}
              />
              {hashedFileName ? (
                <div className="mono-label" style={{ color: 'var(--ok)' }}>
                  WebCrypto SHA-256 Hesaplandı: {hashedFileName}
                </div>
              ) : null}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                runPublicVerify(hashInput);
              }}
              style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}
            >
              <div className="field" style={{ flex: 1, marginBottom: 0, minWidth: 220 }}>
                <input
                  type="text"
                  className="mono"
                  value={hashInput}
                  onChange={(e) => setHashInput(e.target.value)}
                  placeholder="64 karakter SHA-256 hexadecimal hash yapıştırın..."
                  aria-label="SHA-256 Hash Girdisi"
                />
              </div>
              <button type="submit" className="btn btn-primary" disabled={publicLoading || !hashInput.trim()}>
                <Search size={13} />
                <span>{publicLoading ? 'Sorgulanıyor...' : 'Mühür Doğrula'}</span>
              </button>
            </form>
          </div>
        </div>

        {publicErr ? <div className="alert danger">{publicErr}</div> : null}

        {publicResult ? (
          publicResult.verified ? (
            <div className="panel-elevated" style={{ marginTop: 16, borderColor: 'var(--ok)' }}>
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 10,
                  marginBottom: 12
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--ok)', fontWeight: 700 }}>
                  <CheckCircle2 size={18} />
                  <span>DOĞRULANMIŞ GÜMRÜK &amp; DENETÇİ SERTİFİKASI (KAYIT #{publicResult.sequenceId})</span>
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <span className={`pill ${publicResult.chainIntact ? 'ok' : 'danger'}`}>
                    {publicResult.chainIntact
                      ? `ZİNCİR BÜTÜNLÜĞÜ TAM (${publicResult.totalChainRecords} KAYIT)`
                      : 'ZİNCİR BÜTÜNLÜK UYARISI'}
                  </span>
                  <span className="pill cyan">
                    {publicResult.matchedField
                      ? MATCHED_FIELD_LABELS[publicResult.matchedField]
                      : publicResult.matchedField}
                  </span>
                </div>
              </div>

              <div className="grid-4" style={{ marginBottom: 12 }}>
                <div className="stat-box">
                  <div className="mono-label">MASKELİ TACİR VKN</div>
                  <div className="val" style={{ fontSize: 18 }}>
                    {publicResult.maskedSignerVkn}
                  </div>
                </div>
                <div className="stat-box">
                  <div className="mono-label">CLICKWRAP SÜRÜMÜ</div>
                  <div className="val" style={{ fontSize: 15 }}>
                    {publicResult.clickwrapVersion}
                  </div>
                </div>
                <div className="stat-box">
                  <div className="mono-label">MÜHÜR TARİHİ (UTC)</div>
                  <div className="val" style={{ fontSize: 14 }}>
                    {publicResult.recordedAt}
                  </div>
                </div>
                <div className="stat-box">
                  <div className="mono-label">SIRA NO</div>
                  <div className="val" style={{ fontSize: 18 }}>
                    #{publicResult.sequenceId}
                  </div>
                </div>
              </div>

              <div className="mono" style={{ fontSize: 11, lineHeight: '18px', color: 'var(--ink2)', wordBreak: 'break-all' }}>
                <div>• Ledger Record SHA-256: {publicResult.ledgerRecordHash}</div>
                <div>• Input Payload SHA-256: {publicResult.inputPayloadSha256}</div>
                <div>• RulePack SHA-256: {publicResult.rulePackSha256}</div>
                <div>• DOCX SHA-256: {publicResult.docxSha256}</div>
                <div>• PDF SHA-256: {publicResult.pdfSha256}</div>
              </div>
            </div>
          ) : (
            <div className="alert danger" style={{ marginTop: 14 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <ShieldAlert size={16} />
                <strong>GEÇERSİZ / MÜDAHALE EDİLMİŞ — EŞLEŞEN KRİPTOGRAFİK MÜHÜR BULUNAMADI</strong>
              </div>
              <div className="mono" style={{ fontSize: 11, marginTop: 4 }}>
                Sorgulanan Hash: {publicResult.queriedHash} · Sistem Zincir Durumu:{' '}
                {publicResult.chainIntact ? 'GEÇERLİ' : 'HATALI'} ({publicResult.totalChainRecords} kayıt)
              </div>
            </div>
          )
        ) : null}
      </section>

      {/* BOTTOM: TENANT APPEND-ONLY LEDGER */}
      {!isAuthenticated ? (
        <div className="panel">
          <div className="panel-title">
            <span className="panel-title-left">
              <Hash size={16} style={{ color: 'var(--accent)' }} />
              <span>Kurumsal Salt-Eklenebilir SHA-256 Denetim Defteri</span>
            </span>
            <span className="pill">POSTGRESQL RLS + TRG_IMMUTABLE_AUDIT_LEDGER</span>
          </div>
          <p style={{ marginBottom: 14, color: 'var(--ink2)' }}>
            Şirketinize ait tüm imzalanmış Clickwrap ve teknik dosya mühür kayıtlarını listelemek ve zincir bütünlüğü
            doğrulaması çalıştırmak için B2B tacir hesabınızla oturum açın.
          </p>
          <button type="button" className="btn btn-primary" onClick={onRequireAuth}>
            B2B Tacir Girişi / Kayıt
          </button>
        </div>
      ) : (
        <>
          {error ? <div className="alert danger">{error}</div> : null}

          {verification ? (
            <div className={`alert ${verification.valid ? 'ok' : 'danger'}`}>
              <strong>{verification.valid ? '✓ KRİPTOGRAFİK ZİNCİR GEÇERLİ' : '✕ ZİNCİR BÜTÜNLÜK HATASI'}</strong> ·{' '}
              Motor: <code>{verification.engine}</code> · Toplam Kayıt: {verification.totalRecords} · Doğrulama:{' '}
              {verification.verifiedAtUtc}
              {verification.reason ? ` (${verification.reason})` : ''}
            </div>
          ) : null}

          <div className="panel">
            <div className="panel-title">
              <span className="panel-title-left">
                <FileCheck size={16} style={{ color: 'var(--ok)' }} />
                <span>İmzalanmış Clickwrap &amp; Taslak Hash Kayıtları ({entries.length})</span>
              </span>
              <span className="pill accent">APPEND-ONLY LEDGER</span>
            </div>

            {entries.length === 0 ? (
              <div className="alert accent">
                Henüz imzalanmış Clickwrap kaydı yok. 3D Derleyici IDE sekmesinden bir taslak derleyip Clickwrap ile
                imzaladığınızda burada değiştirilemez SHA-256 zincir kaydı oluşur.
              </div>
            ) : (
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Seq</th>
                    <th>İmzalayan VKN &amp; IP</th>
                    <th>Taslak / Clickwrap</th>
                    <th>Girdi &amp; Kural SHA-256</th>
                    <th>DOCX / PDF SHA-256</th>
                    <th>Zincir Hash (Prev → Record)</th>
                  </tr>
                </thead>
                <tbody>
                  {entries.map((entry) => (
                    <tr key={entry.sequenceId}>
                      <td className="mono">#{entry.sequenceId}</td>
                      <td className="mono" style={{ fontSize: 11 }}>
                        <div>VKN: {entry.signerTaxId}</div>
                        <div>IP: {entry.signerIp}</div>
                        <div>{entry.recordedAt}</div>
                      </td>
                      <td className="mono" style={{ fontSize: 11 }}>
                        <div>{entry.compiledDraftId.slice(0, 8)}…</div>
                        <div>{entry.clickwrapVersion}</div>
                      </td>
                      <td className="mono" style={{ fontSize: 11 }}>
                        <div>IN: {entry.inputPayloadSha256.slice(0, 14)}…</div>
                        <div>RP: {entry.rulePackSha256.slice(0, 14)}…</div>
                      </td>
                      <td className="mono" style={{ fontSize: 11 }}>
                        <div>DOCX: {entry.docxSha256.slice(0, 14)}…</div>
                        <div>PDF: {entry.pdfSha256.slice(0, 14)}…</div>
                      </td>
                      <td className="mono" style={{ fontSize: 11 }}>
                        <div>PREV: {entry.prevLedgerHash.slice(0, 14)}…</div>
                        <div style={{ color: 'var(--ok)', display: 'flex', alignItems: 'center', gap: 6 }}>
                          <span>REC: {entry.ledgerRecordHash.slice(0, 14)}…</span>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            style={{ padding: '2px 6px', fontSize: 10 }}
                            onClick={() => {
                              setHashInput(entry.ledgerRecordHash);
                              runPublicVerify(entry.ledgerRecordHash);
                            }}
                          >
                            Doğrula
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </>
      )}
    </div>
  );
}
