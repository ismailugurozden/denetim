import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import type { FastifyInstance, preHandlerHookHandler } from 'fastify';
import { z } from 'zod';
import { requireCustomerPermission } from '../auth/security.js';
import { assertValidUuid, type DatabaseAdapter } from '../db/types.js';
import type { EmailService } from '../services/emailService.js';
import { getTierEntitlements } from '../services/entitlements.js';
import {
  createPaymentProviderFromEnv,
  verifyStripeWebhookSignature,
  type PaymentProviderService
} from '../services/paymentProvider.js';

export interface BillingPlanSpec {
  id: 'single_credit_49' | 'consultant_pro_79' | 'factory_249';
  nameTr: string;
  priceUsd: number;
  annualPriceUsd: number;
  billingCycle: string;
  creditsAdded: number;
  descriptionTr: string;
}

export const COMMERCIAL_PLANS: readonly BillingPlanSpec[] = [
  {
    id: 'single_credit_49',
    nameTr: '1. Tekil Ürün Taslak Kredisi',
    priceUsd: 49,
    annualPriceUsd: 49,
    billingCycle: 'Tek Seferlik / 1 Ürün Paketi',
    creditsAdded: 1,
    descriptionTr:
      'Yılda 1–2 yeni makine veya gıda ürünü çıkaran ihracatçı KOBİ’ler için 1 adet tam .docx & .pdf teknik dosya derleme kredisi.'
  },
  {
    id: 'consultant_pro_79',
    nameTr: '2. Danışman & Başdenetçi Pro',
    priceUsd: 79,
    annualPriceUsd: 758,
    billingCycle: 'Aylık ($79) veya Yıllık (%20 İndirimli $758/yıl)',
    creditsAdded: 9999,
    descriptionTr:
      'Bağımsız ISO/CE danışmanları için sınırsız taslak derleme, 10 ekip koltuğu ve 15 müşteri çalışma alanı.'
  },
  {
    id: 'factory_249',
    nameTr: '3. İhracatçı Fabrika & Kurumsal',
    priceUsd: 249,
    annualPriceUsd: 2390,
    billingCycle: 'Aylık ($249) veya Yıllık (%20 İndirimli $2.390/yıl)',
    creditsAdded: 9999,
    descriptionTr:
      'Çoklu ürün hattı olan üreticiler için sınırsız koltuk & müşteri, API Anahtarı (X-API-Key), ERP BOM & OJEU izleme.'
  }
];

const PlanIdEnum = z.enum(['single_credit_49', 'consultant_pro_79', 'factory_249']);
const BillingIntervalEnum = z.enum(['monthly', 'annual']).optional().default('monthly');

const CheckoutIntentSchema = z.object({
  planId: PlanIdEnum,
  billingInterval: BillingIntervalEnum
});

const CheckoutSchema = z.object({
  planId: PlanIdEnum,
  billingInterval: BillingIntervalEnum,
  paymentReference: z.string().min(8).max(120),
  checkoutToken: z.string().min(16).max(512),
  expiresAt: z.number().int().positive()
});

const PaymentWebhookSchema = z.object({
  tenantId: z.string().uuid('Gecersiz kiraci kimligi.'),
  planId: PlanIdEnum,
  billingInterval: BillingIntervalEnum,
  paymentReference: z.string().min(8).max(120)
});

function timingSafeHexEqual(expectedHex: string, providedRaw: string): boolean {
  const expectedBuf = Buffer.from(expectedHex, 'utf8');
  const providedBuf = Buffer.from(providedRaw.trim(), 'utf8');
  if (expectedBuf.length !== providedBuf.length) {
    return false;
  }
  return timingSafeEqual(expectedBuf, providedBuf);
}

function signCheckoutIntent(
  secret: string,
  tenantId: string,
  planId: string,
  paymentReference: string,
  expiresAt: number
): string {
  const payload = `${tenantId}|${planId}|${paymentReference}|${expiresAt}`;
  return createHmac('sha256', secret).update(payload, 'utf8').digest('hex');
}

function verifyCheckoutIntentSignature(
  secret: string,
  tenantId: string,
  planId: string,
  paymentReference: string,
  expiresAt: number,
  providedToken: string
): boolean {
  const expected = signCheckoutIntent(secret, tenantId, planId, paymentReference, expiresAt);
  return timingSafeHexEqual(expected, providedToken);
}

function verifyProviderWebhookSignature(
  secret: string,
  tenantId: string,
  planId: string,
  paymentReference: string,
  providedSignature: string
): boolean {
  const expected = createHmac('sha256', secret)
    .update(`${tenantId}|${planId}|${paymentReference}`, 'utf8')
    .digest('hex');
  return timingSafeHexEqual(expected, providedSignature);
}

function calculatePlanPricing(plan: BillingPlanSpec, interval: 'monthly' | 'annual', countryCode: string) {
  const netUsd =
    plan.id === 'single_credit_49'
      ? plan.priceUsd
      : interval === 'annual'
        ? plan.annualPriceUsd
        : plan.priceUsd;
  const isTurkey = !countryCode || countryCode.toUpperCase() === 'TR';
  const vatRate = isTurkey ? 20 : 0;
  const vatAmountUsd = Number(((netUsd * vatRate) / 100).toFixed(2));
  const grossAmountUsd = Number((netUsd + vatAmountUsd).toFixed(2));
  return { netUsd, vatRate, vatAmountUsd, grossAmountUsd };
}

export interface BillingRoutesDeps {
  db: DatabaseAdapter;
  jwtSecret: string;
  paymentWebhookSecret?: string;
  paymentProvider?: PaymentProviderService;
  publicAppBaseUrl?: string;
  requireAuth: preHandlerHookHandler;
  emailService?: EmailService;
}

export async function registerBillingRoutes(app: FastifyInstance, deps: BillingRoutesDeps): Promise<void> {
  const { db, jwtSecret, paymentWebhookSecret, requireAuth, publicAppBaseUrl, emailService } = deps;
  const configuredWebhookSecret = paymentWebhookSecret?.trim() || process.env.PAYMENT_WEBHOOK_SECRET?.trim() || '';
  const hasIsolatedProdSecret =
    configuredWebhookSecret.length >= 32 && configuredWebhookSecret !== jwtSecret;
  const billingSigningSecret = hasIsolatedProdSecret ? configuredWebhookSecret : `${jwtSecret}::billing-sandbox`;
  const paymentProvider = deps.paymentProvider ?? createPaymentProviderFromEnv();
  const appBaseUrl = (publicAppBaseUrl || 'http://127.0.0.1:5173').replace(/\/+$/, '');

  function ensureBillingSecretReady(): string | null {
    if (process.env.NODE_ENV === 'production' && !hasIsolatedProdSecret) {
      return 'PAYMENT_WEBHOOK_SECRET_NOT_CONFIGURED';
    }
    return null;
  }

  async function applyPaidBillingCredit(
    tenantId: string,
    plan: BillingPlanSpec,
    cleanRef: string,
    billingInterval: 'monthly' | 'annual' = 'monthly'
  ) {
    const res = await db.withTenant(tenantId, async (tx) => {
      const currentRes = await tx.query<{
        id: string;
        company_name: string;
        vkn: string;
        address: string;
        country_code: string | null;
        subscription_tier: string;
        draft_credits: number;
      }>(
        `SELECT id, company_name, vkn, address, country_code, subscription_tier, draft_credits
         FROM tenants
         WHERE id = $1
         FOR UPDATE`,
        [tenantId]
      );

      if (currentRes.rows.length === 0) {
        return { ok: false as const, status: 404 as const, error: 'Kiraci hesabi bulunamadi.' };
      }

      const dupCheck = await tx.query<{ id: string }>(
        'SELECT id FROM credit_ledger WHERE payment_reference = $1 LIMIT 1',
        [cleanRef]
      );
      if (dupCheck.rows.length > 0) {
        return { ok: false as const, status: 409 as const, error: 'Bu odeme referansi zaten islenmis.' };
      }

      const current = currentRes.rows[0];
      const currentCredits = Number(current.draft_credits);
      const pricing = calculatePlanPricing(plan, billingInterval, current.country_code || 'TR');
      const invoiceRef = `FAT-${cleanRef.replace(/[^A-Z0-9]/gi, '').slice(0, 10).toUpperCase()}`;

      let nextTier = current.subscription_tier;
      let nextCredits: number;
      let entryType = 'credit_purchase';

      if (plan.id === 'single_credit_49') {
        nextCredits = currentCredits + 1;
        if (current.subscription_tier === 'free_trial') {
          nextTier = 'single_credit_49';
        }
      } else {
        nextTier = plan.id;
        nextCredits = Math.max(currentCredits, plan.creditsAdded);
        entryType = 'subscription_upgrade';
      }

      const updRes = await tx.query<{
        id: string;
        company_name: string;
        vkn: string;
        address: string;
        country_code: string | null;
        subscription_tier: string;
        subscription_status: string | null;
        billing_interval: string | null;
        draft_credits: number;
      }>(
        `UPDATE tenants
         SET subscription_tier = $2, subscription_status = 'active', billing_interval = $3, draft_credits = $4
         WHERE id = $1
         RETURNING id, company_name, vkn, address, country_code, subscription_tier, subscription_status, billing_interval, draft_credits`,
        [tenantId, nextTier, billingInterval, nextCredits]
      );

      try {
        await tx.query(
          `INSERT INTO credit_ledger (
            tenant_id, entry_type, amount_usd, credit_delta, description, payment_reference,
            currency, vat_rate, vat_amount, gross_amount, invoice_reference
          ) VALUES ($1, $2, $3, $4, $5, $6, 'USD', $7, $8, $9, $10)`,
          [
            tenantId,
            entryType,
            pricing.netUsd,
            plan.creditsAdded,
            `${plan.nameTr} ($${pricing.netUsd} + KDV %${pricing.vatRate} = $${pricing.grossAmountUsd}) — ${billingInterval === 'annual' ? 'Yıllık' : 'Aylık'}`,
            cleanRef,
            pricing.vatRate,
            pricing.vatAmountUsd,
            pricing.grossAmountUsd,
            invoiceRef
          ]
        );
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        if (/23505|unique|duplicate key/i.test(msg)) {
          return { ok: false as const, status: 409 as const, error: 'Bu odeme referansi zaten islenmis.' };
        }
        throw err;
      }

      await tx.query(
        `INSERT INTO tenant_notifications (id, tenant_id, kind, title, body, resource_id)
         VALUES ($1, $2, 'payment_success', $3, $4, $5)`,
        [
          randomUUID(),
          tenantId,
          `Ödeme Onaylandı: ${plan.nameTr}`,
          `Makbuz No: ${invoiceRef} · Toplam $${pricing.grossAmountUsd.toFixed(2)} USD hesabınıza tanımlandı.`,
          invoiceRef
        ]
      );

      return { ok: true as const, tenant: updRes.rows[0], pricing, invoiceRef };
    });

    if (res.ok && emailService) {
      const ownerRes = await db
        .querySystem<{ email: string }>(
          `SELECT email FROM users WHERE tenant_id = $1 AND is_active = true ORDER BY created_at ASC LIMIT 1`,
          [tenantId]
        )
        .catch(() => ({ rows: [] as Array<{ email: string }> }));
      if (ownerRes.rows[0]?.email) {
        emailService
          .sendPaymentReceipt({
            to: ownerRes.rows[0].email,
            companyName: res.tenant.company_name,
            planName: plan.nameTr,
            netAmountUsd: res.pricing.netUsd,
            vatAmountUsd: res.pricing.vatAmountUsd,
            totalAmountUsd: res.pricing.grossAmountUsd,
            invoiceNo: res.invoiceRef,
            receiptDate: new Date().toISOString().slice(0, 10)
          })
          .catch(() => {});
      }
    }

    return res;
  }

  app.get('/api/v1/billing/plans', async (_request, reply) => {
    return reply.send({
      plans: COMMERCIAL_PLANS.map((p) => ({
        ...p,
        entitlements: getTierEntitlements(p.id)
      })),
      paymentProvider: {
        mode: paymentProvider.mode,
        ready: paymentProvider.mode === 'stripe' || paymentProvider.mode === 'iyzico'
      }
    });
  });

  app.post(
    '/api/v1/billing/proforma',
    { preHandler: [requireAuth, requireCustomerPermission('billing.manage')] },
    async (request, reply) => {
      const parsed = CheckoutIntentSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.status(400).send({ error: 'Gecersiz ticari paket secimi.' });
      }
      const plan = COMMERCIAL_PLANS.find((p) => p.id === parsed.data.planId)!;
      const interval = parsed.data.billingInterval;
      const tenantId = request.authUser!.tenantId;

      const tRes = await db.querySystem<{
        company_name: string;
        vkn: string;
        address: string;
        country_code: string | null;
      }>(`SELECT company_name, vkn, address, country_code FROM tenants WHERE id = $1 LIMIT 1`, [tenantId]);
      if (tRes.rows.length === 0) {
        return reply.status(404).send({ error: 'Kiraci bulunamadi.' });
      }
      const t = tRes.rows[0];
      const country = t.country_code || 'TR';
      const pricing = calculatePlanPricing(plan, interval, country);
      const invoiceNo = `PRF-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${randomUUID().slice(0, 6).toUpperCase()}`;

      const proformaHtml = `<!DOCTYPE html><html lang="tr"><head><meta charset="utf-8"/><title>${invoiceNo}</title></head><body style="font-family:system-ui,sans-serif;max-width:720px;margin:2rem auto;padding:1.5rem;border:1px solid #cbd5e1;border-radius:10px"><h1>PROFORMA FATURA / RESMİ TEKLİF</h1><p><strong>Belge No:</strong> ${invoiceNo} · <strong>Tarih:</strong> ${new Date().toISOString().slice(0, 10)}</p><hr/><h3>Alıcı (B2B Tacir)</h3><p><strong>${t.company_name}</strong><br/>VKN / KDV No: ${t.vkn} (${country})<br/>Adres: ${t.address}</p><h3>Hizmet Kalemi</h3><table style="width:100%;border-collapse:collapse;margin:1rem 0"><tr><th align="left">Paket</th><th align="right">Net (USD)</th><th align="right">KDV (%${pricing.vatRate})</th><th align="right">Genel Toplam</th></tr><tr><td>${plan.nameTr} (${interval === 'annual' ? 'Yıllık %20 İndirimli' : 'Aylık / Tek Seferlik'})</td><td align="right">$${pricing.netUsd.toFixed(2)}</td><td align="right">$${pricing.vatAmountUsd.toFixed(2)}</td><td align="right"><strong>$${pricing.grossAmountUsd.toFixed(2)}</strong></td></tr></table><p><small>${pricing.vatRate === 0 ? 'AB B2B Ters İbraz (Reverse Charge · KDV %0)' : '3065 sayılı KDVK uyarınca %20 KDV dahildir. Havale / EFT veya kurumsal kredi kartı onayı sonrası plan otomatik tanımlanır.'}</small></p></body></html>`;

      return reply.send({
        invoiceNo,
        issuedAt: new Date().toISOString(),
        planId: plan.id,
        planName: plan.nameTr,
        billingInterval: interval,
        buyer: {
          companyName: t.company_name,
          vkn: t.vkn,
          address: t.address,
          countryCode: country
        },
        netAmountUsd: pricing.netUsd,
        vatRate: pricing.vatRate,
        vatAmountUsd: pricing.vatAmountUsd,
        grossAmountUsd: pricing.grossAmountUsd,
        proformaHtml
      });
    }
  );

  app.post(
    '/api/v1/billing/checkout-session',
    { preHandler: [requireAuth, requireCustomerPermission('billing.manage')] },
    async (request, reply) => {
      const parsed = CheckoutIntentSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.status(400).send({ error: 'Gecersiz ticari paket secimi.' });
      }
      const plan = COMMERCIAL_PLANS.find((p) => p.id === parsed.data.planId)!;
      const interval = parsed.data.billingInterval;
      const authUser = request.authUser!;

      const secretErr = ensureBillingSecretReady();
      if (secretErr && paymentProvider.mode !== 'disabled') {
        return reply.status(503).send({
          code: secretErr,
          error: 'Uretim ortaminda PAYMENT_WEBHOOK_SECRET zorunludur.'
        });
      }

      const tenantInfo = await db.querySystem<{
        company_name: string;
        address: string;
        vkn: string;
        country_code: string | null;
      }>(`SELECT company_name, address, vkn, country_code FROM tenants WHERE id = $1 LIMIT 1`, [authUser.tenantId]);
      const tRow = tenantInfo.rows[0];
      const countryCode = tRow?.country_code || 'TR';
      const pricing = calculatePlanPricing(plan, interval, countryCode);

      const session = await paymentProvider.createCheckoutSession({
        plan,
        tenantId: authUser.tenantId,
        customerEmail: authUser.email,
        customerName: tRow?.company_name,
        customerAddress: tRow?.address,
        customerCountry: countryCode,
        customerTaxId: tRow?.vkn,
        customerIp: request.ip,
        billingInterval: interval,
        netAmountUsd: pricing.netUsd,
        vatRate: pricing.vatRate,
        vatAmountUsd: pricing.vatAmountUsd,
        grossAmountUsd: pricing.grossAmountUsd,
        successUrl: `${appBaseUrl}/?billing=success&plan=${plan.id}`,
        cancelUrl: `${appBaseUrl}/?billing=cancelled`,
        callbackUrl: `${appBaseUrl}/api/v1/billing/webhook/iyzico`,
        billingSigningSecret
      });

      return reply.send({
        planId: plan.id,
        billingInterval: interval,
        amountUsd: pricing.netUsd,
        vatRate: pricing.vatRate,
        vatAmountUsd: pricing.vatAmountUsd,
        grossAmountUsd: pricing.grossAmountUsd,
        ...session
      });
    }
  );

  app.post(
    '/api/v1/billing/checkout-intent',
    { preHandler: [requireAuth, requireCustomerPermission('billing.manage')] },
    async (request, reply) => {
      const secretErr = ensureBillingSecretReady();
      if (secretErr) {
        return reply.status(503).send({
          code: secretErr,
          error: 'Uretim ortaminda PAYMENT_WEBHOOK_SECRET (>= 32 karakter ve JWT_SECRET degerinden farkli) zorunludur.'
        });
      }
      const parsed = CheckoutIntentSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.status(400).send({ error: 'Gecersiz ticari paket secimi.' });
      }

      const plan = COMMERCIAL_PLANS.find((p) => p.id === parsed.data.planId)!;
      const tenantId = request.authUser!.tenantId;
      const paymentReference = `PAY-${randomUUID().toUpperCase()}`;
      const expiresAt = Date.now() + 15 * 60 * 1000;
      const checkoutToken = signCheckoutIntent(
        billingSigningSecret,
        tenantId,
        plan.id,
        paymentReference,
        expiresAt
      );

      return reply.send({
        planId: plan.id,
        amountUsd: plan.priceUsd,
        paymentReference,
        expiresAt,
        checkoutToken
      });
    }
  );

  app.post(
    '/api/v1/billing/checkout',
    { preHandler: [requireAuth, requireCustomerPermission('billing.manage')] },
    async (request, reply) => {
      const secretErr = ensureBillingSecretReady();
      if (secretErr) {
        return reply.status(503).send({
          code: secretErr,
          error: 'Uretim ortaminda PAYMENT_WEBHOOK_SECRET zorunludur.'
        });
      }
      if (process.env.NODE_ENV === 'production' && process.env.ALLOW_SANDBOX_CHECKOUT !== 'true') {
        return reply.status(403).send({
          code: 'PAYMENT_PROVIDER_REQUIRED',
          error:
            'Uretim ortaminda kredi yuklemesi yalnizca imzali odeme saglayici webhook (/api/v1/billing/webhook) uzerinden yapilir.'
        });
      }

      const parsed = CheckoutSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.status(400).send({ error: 'Gecersiz odeme veya kredi talebi.' });
      }

      const { planId, billingInterval, paymentReference, checkoutToken, expiresAt } = parsed.data;
      if (Date.now() > expiresAt) {
        return reply.status(400).send({ error: 'Odeme niyet belirtecinin (checkoutToken) suresi dolmus.' });
      }

      const plan = COMMERCIAL_PLANS.find((p) => p.id === planId)!;
      const cleanRef = paymentReference.trim();
      const tenantId = request.authUser!.tenantId;

      if (!verifyCheckoutIntentSignature(billingSigningSecret, tenantId, plan.id, cleanRef, expiresAt, checkoutToken)) {
        return reply.status(403).send({ error: 'Odeme oturumu imzasi (HMAC-SHA256) dogrulanamadi.' });
      }

      const txOutcome = await applyPaidBillingCredit(tenantId, plan, cleanRef, billingInterval);
      if (!txOutcome.ok) {
        return reply.status(txOutcome.status).send({ error: txOutcome.error });
      }

      return reply.send({
        tenant: {
          id: txOutcome.tenant.id,
          companyName: txOutcome.tenant.company_name,
          vkn: txOutcome.tenant.vkn,
          address: txOutcome.tenant.address,
          countryCode: txOutcome.tenant.country_code || 'TR',
          subscriptionTier: txOutcome.tenant.subscription_tier,
          subscriptionStatus: txOutcome.tenant.subscription_status || 'active',
          billingInterval: txOutcome.tenant.billing_interval || 'monthly',
          draftCredits: Number(txOutcome.tenant.draft_credits),
          entitlements: getTierEntitlements(txOutcome.tenant.subscription_tier)
        },
        message: `${plan.nameTr} basariyla aktive edildi (${txOutcome.invoiceRef}).`
      });
    }
  );

  app.post('/api/v1/billing/webhook', async (request, reply) => {
    const secretErr = ensureBillingSecretReady();
    if (secretErr) {
      return reply.status(503).send({
        code: secretErr,
        error: 'PAYMENT_WEBHOOK_SECRET yapilandirilmadigi icin webhook reddedildi.'
      });
    }

    const parsed = PaymentWebhookSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({ error: parsed.error.issues[0]?.message || 'Webhook verisi gecersiz.' });
    }

    const sigHeader = String(request.headers['x-payment-signature'] || '');
    if (!sigHeader) {
      return reply.status(401).send({ error: 'X-Payment-Signature basligi eksik.' });
    }

    const { tenantId, planId, billingInterval, paymentReference } = parsed.data;
    const cleanRef = paymentReference.trim();
    if (!verifyProviderWebhookSignature(billingSigningSecret, tenantId, planId, cleanRef, sigHeader)) {
      return reply.status(403).send({ error: 'Webhook HMAC-SHA256 imzasi dogrulanamadi.' });
    }

    const plan = COMMERCIAL_PLANS.find((p) => p.id === planId)!;
    const txOutcome = await applyPaidBillingCredit(tenantId, plan, cleanRef, billingInterval);
    if (!txOutcome.ok) {
      return reply.status(txOutcome.status).send({ error: txOutcome.error });
    }

    return reply.send({
      ok: true,
      tenantId: txOutcome.tenant.id,
      subscriptionTier: txOutcome.tenant.subscription_tier,
      draftCredits: Number(txOutcome.tenant.draft_credits),
      paymentReference: cleanRef
    });
  });

  await app.register(async function stripeWebhookScope(scoped) {
    scoped.addContentTypeParser('application/json', { parseAs: 'string' }, (_req, body, done) => {
      done(null, body);
    });

    scoped.post('/api/v1/billing/webhook/stripe', async (request, reply) => {
      const stripeWebhookSecret =
        process.env.STRIPE_WEBHOOK_SECRET?.trim() ||
        (hasIsolatedProdSecret ? configuredWebhookSecret : '');

      if (!stripeWebhookSecret) {
        return reply.status(503).send({
          code: 'STRIPE_WEBHOOK_SECRET_NOT_CONFIGURED',
          error: 'STRIPE_WEBHOOK_SECRET yapilandirilmadigi icin Stripe webhook reddedildi.'
        });
      }

      const rawBody = typeof request.body === 'string' ? request.body : JSON.stringify(request.body ?? {});
      const sigHeader = String(request.headers['stripe-signature'] || '');
      if (!sigHeader || !verifyStripeWebhookSignature(rawBody, sigHeader, stripeWebhookSecret)) {
        return reply.status(403).send({ error: 'Stripe-Signature HMAC-SHA256 dogrulanamadi.' });
      }

      let event: {
        id?: string;
        type?: string;
        data?: {
          object?: {
            id?: string;
            amount_refunded?: number;
            client_reference_id?: string;
            metadata?: {
              tenantId?: string;
              planId?: string;
              paymentReference?: string;
              billingInterval?: string;
            };
          };
        };
      };
      try {
        event = JSON.parse(rawBody);
      } catch {
        return reply.status(400).send({ error: 'Gecersiz Stripe JSON payload.' });
      }

      const obj = event.data?.object;
      const tenantIdRaw = obj?.metadata?.tenantId || obj?.client_reference_id || '';
      const planIdRaw = obj?.metadata?.planId || '';

      if (
        event.type === 'customer.subscription.deleted' ||
        event.type === 'invoice.payment_failed' ||
        event.type === 'charge.refunded'
      ) {
        let tenantId: string;
        try {
          tenantId = assertValidUuid(tenantIdRaw, 'tenantId');
        } catch {
          return reply.send({ ok: true, ignoredMissingTenant: true, eventType: event.type });
        }
        const evRef = `STRIPE-${event.type}-${obj?.id || event.id || randomUUID()}`;
        await db.withTenant(tenantId, async (tx) => {
          const dup = await tx.query<{ id: string }>(
            'SELECT id FROM credit_ledger WHERE payment_reference = $1 LIMIT 1',
            [evRef]
          );
          if (dup.rows.length > 0) return;

          if (event.type === 'customer.subscription.deleted') {
            await tx.query(
              `UPDATE tenants
               SET subscription_tier = 'free_trial', subscription_status = 'canceled', draft_credits = 0
               WHERE id = $1`,
              [tenantId]
            );
            await tx.query(
              `INSERT INTO credit_ledger (tenant_id, entry_type, amount_usd, credit_delta, description, payment_reference)
               VALUES ($1, 'subscription_canceled', 0, 0, 'Stripe abonelik iptali (customer.subscription.deleted)', $2)`,
              [tenantId, evRef]
            );
            await tx.query(
              `INSERT INTO tenant_notifications (id, tenant_id, kind, title, body, resource_id)
               VALUES ($1, $2, 'billing_canceled', 'Abonelik İptal Edildi', 'Aboneliğiniz sona erdiği için hesabınız Starter katmanına alındı.', $3)`,
              [randomUUID(), tenantId, evRef]
            );
          } else if (event.type === 'invoice.payment_failed') {
            await tx.query(
              `UPDATE tenants SET subscription_status = 'past_due' WHERE id = $1`,
              [tenantId]
            );
            await tx.query(
              `INSERT INTO tenant_notifications (id, tenant_id, kind, title, body, resource_id)
               VALUES ($1, $2, 'billing_past_due', 'Ödeme Tahsilatı Başarısız', 'Abonelik yenileme ödemesi tahsil edilemedi. Kart bilgilerinizi güncelleyin.', $3)`,
              [randomUUID(), tenantId, evRef]
            );
          } else if (event.type === 'charge.refunded') {
            const refundUsd = Number(((obj?.amount_refunded ?? 0) / 100).toFixed(2));
            await tx.query(
              `UPDATE tenants SET subscription_status = 'refunded', draft_credits = 0 WHERE id = $1`,
              [tenantId]
            );
            await tx.query(
              `INSERT INTO credit_ledger (tenant_id, entry_type, amount_usd, credit_delta, description, payment_reference)
               VALUES ($1, 'refund', $2, -1, 'Stripe ödeme iadesi (charge.refunded)', $3)`,
              [tenantId, -Math.abs(refundUsd), evRef]
            );
          }
        });
        return reply.send({ ok: true, handledEventType: event.type, tenantId });
      }

      if (event.type !== 'checkout.session.completed' && event.type !== 'invoice.paid') {
        return reply.send({ ok: true, ignoredEventType: event.type ?? 'unknown' });
      }

      // Use unique invoice ID on invoice.paid renewals so month-2 doesn't collide with month-1 metadata.paymentReference
      const paymentRef =
        event.type === 'invoice.paid'
          ? (obj?.id || event.id || obj?.metadata?.paymentReference || '').trim()
          : (obj?.metadata?.paymentReference || obj?.id || event.id || '').trim();

      let tenantId: string;
      try {
        tenantId = assertValidUuid(tenantIdRaw, 'tenantId');
      } catch {
        return reply.status(400).send({ error: 'Stripe event icindeki tenantId UUID formatinda degil.' });
      }

      const parsedPlan = PlanIdEnum.safeParse(planIdRaw);
      if (!parsedPlan.success || !paymentRef) {
        return reply.status(400).send({ error: 'Stripe event metadata (tenantId/planId/paymentReference) eksik.' });
      }

      const interval = obj?.metadata?.billingInterval === 'annual' ? 'annual' : 'monthly';
      const plan = COMMERCIAL_PLANS.find((p) => p.id === parsedPlan.data)!;
      const txOutcome = await applyPaidBillingCredit(tenantId, plan, paymentRef, interval);
      if (!txOutcome.ok) {
        if (txOutcome.status === 409) {
          return reply.status(200).send({
            ok: true,
            alreadyProcessed: true,
            paymentReference: paymentRef
          });
        }
        return reply.status(txOutcome.status).send({ error: txOutcome.error });
      }

      return reply.send({
        ok: true,
        tenantId: txOutcome.tenant.id,
        subscriptionTier: txOutcome.tenant.subscription_tier,
        draftCredits: Number(txOutcome.tenant.draft_credits),
        paymentReference: paymentRef
      });
    });
  });

  await app.register(async function iyzicoWebhookScope(scoped) {
    scoped.addContentTypeParser(
      'application/x-www-form-urlencoded',
      { parseAs: 'string' },
      (_req, body, done) => {
        const params = new URLSearchParams(String(body || ''));
        done(null, { token: params.get('token') ?? '' });
      }
    );

    scoped.post('/api/v1/billing/webhook/iyzico', async (request, reply) => {
      const bodyObj = (request.body ?? {}) as { token?: string };
      const token = typeof bodyObj.token === 'string' ? bodyObj.token.trim() : '';
      const prefersJson = String(request.headers.accept || '').includes('application/json');

      if (!token) {
        return reply.status(400).send({ error: 'iyzico callback token alani eksik.' });
      }

      const verified = await paymentProvider.verifyIyzicoCheckoutToken(token);
      if (!verified.ok || !verified.basketId || !verified.paymentReference) {
        if (!prefersJson) {
          return reply.redirect(`${appBaseUrl}/?billing=cancelled`, 303);
        }
        return reply.status(403).send({ error: verified.error || 'iyzico odeme dogrulamasi basarisiz.' });
      }

      const [tenantIdRaw, planIdRaw, intervalRaw] = verified.basketId.split(':');
      let tenantId: string;
      try {
        tenantId = assertValidUuid(tenantIdRaw || '', 'tenantId');
      } catch {
        return reply.status(400).send({ error: 'iyzico basketId icinde gecerli tenantId yok.' });
      }

      const parsedPlan = PlanIdEnum.safeParse(planIdRaw);
      if (!parsedPlan.success) {
        return reply.status(400).send({ error: 'iyzico basketId icinde gecerli planId yok.' });
      }

      const interval = intervalRaw === 'annual' ? 'annual' : 'monthly';
      const plan = COMMERCIAL_PLANS.find((p) => p.id === parsedPlan.data)!;
      const txOutcome = await applyPaidBillingCredit(tenantId, plan, verified.paymentReference, interval);
      if (!txOutcome.ok) {
        if (txOutcome.status === 409) {
          if (!prefersJson) {
            return reply.redirect(`${appBaseUrl}/?billing=success&plan=${plan.id}`, 303);
          }
          return reply.status(200).send({
            ok: true,
            alreadyProcessed: true,
            paymentReference: verified.paymentReference
          });
        }
        return reply.status(txOutcome.status).send({ error: txOutcome.error });
      }

      if (!prefersJson) {
        return reply.redirect(`${appBaseUrl}/?billing=success&plan=${plan.id}`, 303);
      }

      return reply.send({
        ok: true,
        tenantId: txOutcome.tenant.id,
        subscriptionTier: txOutcome.tenant.subscription_tier,
        draftCredits: Number(txOutcome.tenant.draft_credits),
        paymentReference: verified.paymentReference
      });
    });
  });

  app.get(
    '/api/v1/billing/ledger',
    { preHandler: [requireAuth, requireCustomerPermission('billing.read')] },
    async (request, reply) => {
      const tenantId = request.authUser!.tenantId;

      const rows = await db.withTenant(tenantId, async (tx) => {
        const res = await tx.query<{
          id: string;
          entry_type: string;
          amount_usd: string | number;
          credit_delta: number;
          description: string;
          payment_reference: string | null;
          currency: string | null;
          vat_rate: string | number | null;
          vat_amount: string | number | null;
          gross_amount: string | number | null;
          invoice_reference: string | null;
          created_at: string | Date;
        }>(
          `SELECT id, entry_type, amount_usd, credit_delta, description, payment_reference,
                  currency, vat_rate, vat_amount, gross_amount, invoice_reference, created_at
           FROM credit_ledger
           ORDER BY created_at DESC`
        );
        return res.rows;
      });

      return reply.send({
        entries: rows.map((r) => ({
          id: r.id,
          entryType: r.entry_type,
          amountUsd: Number(r.amount_usd),
          creditDelta: Number(r.credit_delta),
          description: r.description,
          paymentReference: r.payment_reference,
          currency: r.currency || 'USD',
          vatRate: Number(r.vat_rate ?? 20),
          vatAmount: Number(r.vat_amount ?? 0),
          grossAmount: Number(r.gross_amount ?? r.amount_usd),
          invoiceReference: r.invoice_reference || null,
          createdAt: r.created_at instanceof Date ? r.created_at.toISOString() : String(r.created_at)
        }))
      });
    }
  );
}
