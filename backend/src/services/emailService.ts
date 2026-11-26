import fs from 'node:fs';
import path from 'node:path';
import nodemailer, { type Transporter } from 'nodemailer';

export type EmailDeliveryMode = 'resend' | 'smtp' | 'local-outbox';

export type EmailKind =
  | 'email_verification'
  | 'password_reset'
  | 'team_invitation'
  | 'supplier_invite'
  | 'evidence_uploaded'
  | 'ojeu_needs_review'
  | 'payment_receipt'
  | 'ticket_reply';

export interface OutboxEmailRecord {
  kind: EmailKind;
  to: string;
  subject: string;
  text: string;
  html: string;
  token?: string;
  link?: string;
  mode: EmailDeliveryMode;
  sentAt: string;
}

export interface EmailServiceOptions {
  resendApiKey?: string;
  smtpHost?: string;
  smtpPort?: number;
  smtpSecure?: boolean;
  smtpUser?: string;
  smtpPass?: string;
  fromAddress?: string;
  storeOutboxTokens?: boolean;
  outboxLogPath?: string;
}

export class EmailService {
  public readonly mode: EmailDeliveryMode;
  private readonly fromAddress: string;
  private readonly resendApiKey?: string;
  private readonly storeOutboxTokens: boolean;
  private readonly transporter: Transporter | null = null;
  private readonly outbox: OutboxEmailRecord[] = [];
  private readonly outboxLogPath: string | null;

  constructor(opts: EmailServiceOptions = {}) {
    this.resendApiKey = opts.resendApiKey || process.env.RESEND_API_KEY || undefined;
    const smtpHost = opts.smtpHost || process.env.SMTP_HOST || undefined;
    this.fromAddress = opts.fromAddress || process.env.EMAIL_FROM || 'ISOHACCP Security <noreply@isohaccp.local>';
    this.storeOutboxTokens = opts.storeOutboxTokens ?? process.env.NODE_ENV !== 'production';
    const isTestEnv = process.env.NODE_ENV === 'test' || Boolean(process.env.VITEST);
    this.outboxLogPath =
      opts.outboxLogPath ?? (!isTestEnv ? path.resolve(process.cwd(), 'data', 'email-outbox.log') : null);

    if (this.resendApiKey) {
      this.mode = 'resend';
    } else if (smtpHost) {
      this.mode = 'smtp';
      const port = opts.smtpPort ?? Number(process.env.SMTP_PORT || 587);
      const secure = opts.smtpSecure ?? (process.env.SMTP_SECURE === 'true' || port === 465);
      const user = opts.smtpUser || process.env.SMTP_USER;
      const pass = opts.smtpPass || process.env.SMTP_PASS;
      this.transporter = nodemailer.createTransport({
        host: smtpHost,
        port,
        secure,
        auth: user && pass ? { user, pass } : undefined
      });
    } else {
      this.mode = 'local-outbox';
    }
  }

  getOutbox(): OutboxEmailRecord[] {
    return [...this.outbox];
  }

  clearOutbox(): void {
    this.outbox.length = 0;
  }

  private pushOutbox(record: OutboxEmailRecord): void {
    const safeRecord: OutboxEmailRecord = this.storeOutboxTokens
      ? record
      : {
          ...record,
          token: undefined,
          link: undefined,
          text: '[REDACTED IN PRODUCTION OUTBOX]',
          html: '[REDACTED IN PRODUCTION OUTBOX]'
        };
    this.outbox.push(safeRecord);
    if (this.outbox.length > 200) {
      this.outbox.shift();
    }
    if (this.outboxLogPath) {
      try {
        fs.mkdirSync(path.dirname(this.outboxLogPath), { recursive: true });
        fs.appendFileSync(this.outboxLogPath, `${JSON.stringify(safeRecord)}\n`, 'utf8');
      } catch {
        // Non-fatal file log error in restricted environments
      }
    }
  }

  private async dispatch(record: Omit<OutboxEmailRecord, 'mode' | 'sentAt'>): Promise<void> {
    const entry: OutboxEmailRecord = {
      ...record,
      mode: this.mode,
      sentAt: new Date().toISOString()
    };

    if (this.mode === 'resend' && this.resendApiKey) {
      const resp = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.resendApiKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          from: this.fromAddress,
          to: [record.to],
          subject: record.subject,
          html: record.html,
          text: record.text
        }),
        signal: AbortSignal.timeout(15_000)
      });
      if (!resp.ok) {
        const body = await resp.text();
        throw new Error(`Resend e-posta gonderim hatasi (${resp.status}): ${body}`);
      }
    } else if (this.mode === 'smtp' && this.transporter) {
      await this.transporter.sendMail({
        from: this.fromAddress,
        to: record.to,
        subject: record.subject,
        text: record.text,
        html: record.html
      });
    }

    this.pushOutbox(entry);
  }

  async sendEmailVerification(params: {
    to: string;
    fullName: string;
    token: string;
    verifyUrl: string;
  }): Promise<void> {
    const subject = 'ISOHACCP · Kurumsal E-Posta Adresinizi Doğrulayın';
    const text = `Merhaba ${params.fullName},\n\nHesabinizi dogrulamak icin asagidaki baglantiyi acin:\n${params.verifyUrl}\n\nDogrulama Kodu: ${params.token}`;
    const html = `<p>Merhaba <strong>${escapeHtml(params.fullName)}</strong>,</p><p>Kurumsal e-posta adresinizi doğrulamak için aşağıdaki bağlantıya tıklayın:</p><p><a href="${escapeHtml(params.verifyUrl)}">${escapeHtml(params.verifyUrl)}</a></p><p>Doğrulama Kodu: <code>${escapeHtml(params.token)}</code></p>`;

    await this.dispatch({
      kind: 'email_verification',
      to: params.to,
      subject,
      text,
      html,
      token: params.token,
      link: params.verifyUrl
    });
  }

  async sendPasswordReset(params: {
    to: string;
    fullName: string;
    token: string;
    resetUrl: string;
  }): Promise<void> {
    const subject = 'ISOHACCP · Parola Sıfırlama Talebi (30 Dakika Geçerli)';
    const text = `Merhaba ${params.fullName},\n\nParolanizi sifirlamak icin baglantiyi kullanin (30 dk gecerli):\n${params.resetUrl}\n\nSifirlama Kodu: ${params.token}`;
    const html = `<p>Merhaba <strong>${escapeHtml(params.fullName)}</strong>,</p><p>Parolanızı sıfırlamak için 30 dakika geçerli bağlantıyı kullanın:</p><p><a href="${escapeHtml(params.resetUrl)}">${escapeHtml(params.resetUrl)}</a></p><p>Sıfırlama Kodu: <code>${escapeHtml(params.token)}</code></p>`;

    await this.dispatch({
      kind: 'password_reset',
      to: params.to,
      subject,
      text,
      html,
      token: params.token,
      link: params.resetUrl
    });
  }

  async sendTeamInvitation(params: {
    to: string;
    fullName: string;
    companyName: string;
    role: string;
    inviteCode: string;
    appUrl: string;
  }): Promise<void> {
    const subject = `ISOHACCP · ${params.companyName} Ekip Daveti (${params.role})`;
    const text = `Merhaba ${params.fullName},\n\n${params.companyName} sizi "${params.role}" roluyle ISOHACCP platformuna davet etti.\nDavet Kodu: ${params.inviteCode}\nGiris Adresi: ${params.appUrl}`;
    const html = `<p>Merhaba <strong>${escapeHtml(params.fullName)}</strong>,</p><p><strong>${escapeHtml(params.companyName)}</strong> sizi <code>${escapeHtml(params.role)}</code> rolüyle davet etti.</p><p>Davet Kodu: <strong>${escapeHtml(params.inviteCode)}</strong></p><p><a href="${escapeHtml(params.appUrl)}">Portala Git</a></p>`;

    await this.dispatch({
      kind: 'team_invitation',
      to: params.to,
      subject,
      text,
      html,
      token: params.inviteCode,
      link: params.appUrl
    });
  }

  async sendSupplierUploadInvite(params: {
    to: string;
    supplierName?: string;
    companyName: string;
    productName: string;
    lockCode: string;
    uploadUrl: string;
    expiresAt: string;
  }): Promise<void> {
    const greeting = params.supplierName ? `Sayın ${params.supplierName}` : 'Sayın Tedarikçi / Laboratuvar Yetkilisi';
    const subject = `ISOHACCP · ${params.companyName} — Güvenli Kanıt Yükleme Talebi (${params.lockCode})`;
    const text = `${greeting},\n\n${params.companyName}, "${params.productName}" ürünü teknik dosyası için "${params.lockCode}" numaralı uyumluluk kilidine PDF test raporu/sertifika yüklemenizi talep etti.\nSon Geçerlilik: ${params.expiresAt}\nGüvenli Yükleme Linki: ${params.uploadUrl}`;
    const html = `<p>${escapeHtml(greeting)},</p><p><strong>${escapeHtml(params.companyName)}</strong>, <em>${escapeHtml(params.productName)}</em> ürünü için <code>${escapeHtml(params.lockCode)}</code> kanıt kilidine PDF belge yüklemenizi talep etti.</p><p><a href="${escapeHtml(params.uploadUrl)}">Güvenli Yükleme Portalını Aç</a></p><p><small>Son Geçerlilik: ${escapeHtml(params.expiresAt)}</small></p>`;

    await this.dispatch({
      kind: 'supplier_invite',
      to: params.to,
      subject,
      text,
      html,
      link: params.uploadUrl
    });
  }

  async sendEvidenceUploadedNotification(params: {
    to: string;
    productName: string;
    lockCode: string;
    fileName: string;
    fileSha256: string;
    portalUrl: string;
  }): Promise<void> {
    const subject = `ISOHACCP · Yeni Kanıt Yüklendi (${params.lockCode} · ${params.productName})`;
    const text = `"${params.productName}" ürünündeki "${params.lockCode}" kilidi için "${params.fileName}" belgesi yüklendi.\nSHA-256: ${params.fileSha256}\nStüdyo Bağlantısı: ${params.portalUrl}`;
    const html = `<p><strong>${escapeHtml(params.productName)}</strong> ürünündeki <code>${escapeHtml(params.lockCode)}</code> kilidine <strong>${escapeHtml(params.fileName)}</strong> belgesi yüklendi.</p><p>SHA-256: <code>${escapeHtml(params.fileSha256)}</code></p><p><a href="${escapeHtml(params.portalUrl)}">Teknik Dosyayı İncele</a></p>`;

    await this.dispatch({
      kind: 'evidence_uploaded',
      to: params.to,
      subject,
      text,
      html,
      link: params.portalUrl
    });
  }

  async sendOjeuNeedsReviewNotice(params: {
    to: string;
    companyName: string;
    standardCode: string;
    draftCount: number;
    rulePackVersion: string;
    portalUrl: string;
  }): Promise<void> {
    const subject = `ISOHACCP · Mevzuat Değişikliği Uyarısı (${params.standardCode})`;
    const text = `Sayın ${params.companyName} Yetkilisi,\n\nOJEU Resmi Gazetesi taramasında "${params.standardCode}" standardında değişiklik onaylandı (Kural Paketi: ${params.rulePackVersion}). ${params.draftCount} teknik dosyanız "needs_review" durumuna çekildi.\nDetaylar: ${params.portalUrl}`;
    const html = `<p>Sayın <strong>${escapeHtml(params.companyName)}</strong> Yetkilisi,</p><p><code>${escapeHtml(params.standardCode)}</code> standardındaki mevzuat değişikliği (Kural Paketi: <strong>${escapeHtml(params.rulePackVersion)}</strong>) onaylandı. <strong>${params.draftCount}</strong> teknik dosyanız yeniden doğrulama gerektiriyor.</p><p><a href="${escapeHtml(params.portalUrl)}">Paneli Aç</a></p>`;

    await this.dispatch({
      kind: 'ojeu_needs_review',
      to: params.to,
      subject,
      text,
      html,
      link: params.portalUrl
    });
  }

  async sendPaymentReceipt(params: {
    to: string;
    companyName: string;
    planName: string;
    netAmountUsd: number;
    vatAmountUsd: number;
    totalAmountUsd: number;
    invoiceNo: string;
    receiptDate: string;
  }): Promise<void> {
    const subject = `ISOHACCP · Ödeme Alındı / Proforma Makbuz (${params.invoiceNo})`;
    const text = `Sayın ${params.companyName},\n\n"${params.planName}" ödemeniz onaylandı.\nMakbuz No: ${params.invoiceNo}\nTarih: ${params.receiptDate}\nNet: $${params.netAmountUsd.toFixed(2)}\nKDV (%20): $${params.vatAmountUsd.toFixed(2)}\nToplam: $${params.totalAmountUsd.toFixed(2)}`;
    const html = `<p>Sayın <strong>${escapeHtml(params.companyName)}</strong>,</p><p><strong>${escapeHtml(params.planName)}</strong> ödemeniz işlendi.</p><ul><li>Makbuz: <code>${escapeHtml(params.invoiceNo)}</code></li><li>Tarih: ${escapeHtml(params.receiptDate)}</li><li>Net: $${params.netAmountUsd.toFixed(2)}</li><li>KDV (%20): $${params.vatAmountUsd.toFixed(2)}</li><li><strong>Toplam: $${params.totalAmountUsd.toFixed(2)}</strong></li></ul>`;

    await this.dispatch({
      kind: 'payment_receipt',
      to: params.to,
      subject,
      text,
      html
    });
  }

  async sendTicketReplyNotification(params: {
    to: string;
    ticketId: string;
    subject: string;
    authorType: 'staff' | 'customer';
    replyPreview: string;
    portalUrl: string;
  }): Promise<void> {
    const actor = params.authorType === 'staff' ? 'Teknik Destek Ekibi' : 'Müşteri Yetkilisi';
    const mailSubject = `ISOHACCP · Destek Talebi Güncellemesi (${params.ticketId})`;
    const text = `"${params.subject}" başlıklı destek talebine ${actor} yanıt ekledi:\n\n${params.replyPreview}\n\nGörüntüle: ${params.portalUrl}`;
    const html = `<p><strong>${escapeHtml(params.subject)}</strong> talebine <strong>${escapeHtml(actor)}</strong> yeni yanıt ekledi:</p><blockquote>${escapeHtml(params.replyPreview)}</blockquote><p><a href="${escapeHtml(params.portalUrl)}">Talebi Görüntüle</a></p>`;

    await this.dispatch({
      kind: 'ticket_reply',
      to: params.to,
      subject: mailSubject,
      text,
      html,
      link: params.portalUrl
    });
  }
}

function escapeHtml(raw: string): string {
  return raw
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}
