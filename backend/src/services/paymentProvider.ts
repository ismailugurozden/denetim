import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import type { BillingPlanSpec } from '../routes/billing.routes.js';

export type PaymentProviderMode = 'stripe' | 'iyzico' | 'sandbox' | 'disabled';

export interface CheckoutSessionInput {
  plan: BillingPlanSpec;
  tenantId: string;
  customerEmail: string;
  customerName?: string;
  customerAddress?: string;
  customerCity?: string;
  customerCountry?: string;
  customerTaxId?: string;
  customerIp?: string;
  billingInterval?: 'monthly' | 'annual';
  netAmountUsd?: number;
  vatRate?: number;
  vatAmountUsd?: number;
  grossAmountUsd?: number;
  successUrl: string;
  cancelUrl: string;
  callbackUrl?: string;
  billingSigningSecret: string;
}

export interface CheckoutSessionOutcome {
  mode: 'redirect' | 'sandbox' | 'disabled';
  provider: PaymentProviderMode;
  paymentReference: string;
  checkoutUrl?: string;
  checkoutToken?: string;
  expiresAt?: number;
  message: string;
}

export function verifyStripeWebhookSignature(
  rawPayload: string,
  stripeSignatureHeader: string,
  webhookSecret: string,
  toleranceSeconds = 300
): boolean {
  const parts = stripeSignatureHeader.split(',').map((s) => s.trim());
  const timestampPart = parts.find((p) => p.startsWith('t='));
  const v1Parts = parts.filter((p) => p.startsWith('v1='));
  if (!timestampPart || v1Parts.length === 0) {
    return false;
  }

  const timestampSec = Number(timestampPart.slice(2));
  if (!Number.isFinite(timestampSec)) {
    return false;
  }

  const nowSec = Math.floor(Date.now() / 1000);
  if (Math.abs(nowSec - timestampSec) > toleranceSeconds) {
    return false;
  }

  const expectedSig = createHmac('sha256', webhookSecret)
    .update(`${timestampSec}.${rawPayload}`, 'utf8')
    .digest('hex');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');

  return v1Parts.some((v1) => {
    const providedBuf = Buffer.from(v1.slice(3).trim(), 'utf8');
    return expectedBuf.length === providedBuf.length && timingSafeEqual(expectedBuf, providedBuf);
  });
}

export class PaymentProviderService {
  public readonly mode: PaymentProviderMode;
  private readonly stripeSecretKey?: string;
  private readonly iyzicoApiKey?: string;
  private readonly iyzicoSecretKey?: string;
  private readonly iyzicoBaseUrl: string;

  constructor() {
    this.stripeSecretKey = process.env.STRIPE_SECRET_KEY?.trim() || undefined;
    this.iyzicoApiKey = process.env.IYZICO_API_KEY?.trim() || undefined;
    this.iyzicoSecretKey = process.env.IYZICO_SECRET_KEY?.trim() || undefined;
    this.iyzicoBaseUrl = (process.env.IYZICO_BASE_URL?.trim() || 'https://api.iyzipay.com').replace(
      /\/+$/,
      ''
    );

    if (this.stripeSecretKey) {
      this.mode = 'stripe';
    } else if (this.iyzicoApiKey && this.iyzicoSecretKey) {
      this.mode = 'iyzico';
    } else if (process.env.NODE_ENV !== 'production' || process.env.ALLOW_SANDBOX_CHECKOUT === 'true') {
      this.mode = 'sandbox';
    } else {
      this.mode = 'disabled';
    }
  }

  async createCheckoutSession(input: CheckoutSessionInput): Promise<CheckoutSessionOutcome> {
    const paymentReference = `PAY-${randomUUID().toUpperCase()}`;

    const interval = input.billingInterval === 'annual' ? 'annual' : 'monthly';
    const netAmount = input.netAmountUsd ?? (interval === 'annual' && input.plan.id !== 'single_credit_49'
      ? Number((input.plan.priceUsd * 12 * 0.8).toFixed(2))
      : input.plan.priceUsd);
    const vatRate = input.vatRate ?? 20;
    const vatAmount = input.vatAmountUsd ?? Number(((netAmount * vatRate) / 100).toFixed(2));
    const grossAmount = input.grossAmountUsd ?? Number((netAmount + vatAmount).toFixed(2));

    if (this.mode === 'stripe' && this.stripeSecretKey) {
      const form = new URLSearchParams();
      form.set('mode', input.plan.id === 'single_credit_49' ? 'payment' : 'subscription');
      form.set('success_url', input.successUrl);
      form.set('cancel_url', input.cancelUrl);
      form.set('customer_email', input.customerEmail);
      form.set('client_reference_id', input.tenantId);
      form.set('metadata[tenantId]', input.tenantId);
      form.set('metadata[planId]', input.plan.id);
      form.set('metadata[paymentReference]', paymentReference);
      form.set('metadata[billingInterval]', interval);
      form.set('metadata[netAmountUsd]', netAmount.toFixed(2));
      form.set('metadata[vatRate]', String(vatRate));
      form.set('metadata[vatAmountUsd]', vatAmount.toFixed(2));
      form.set('metadata[grossAmountUsd]', grossAmount.toFixed(2));
      form.set('line_items[0][quantity]', '1');
      form.set('line_items[0][price_data][currency]', 'usd');
      form.set('line_items[0][price_data][unit_amount]', String(Math.round(grossAmount * 100)));
      form.set('line_items[0][price_data][product_data][name]', `${input.plan.nameTr} (${interval === 'annual' ? 'Yıllık' : 'Aylık'} · KDV %${vatRate} dahil)`);
      if (input.plan.id !== 'single_credit_49') {
        form.set('line_items[0][price_data][recurring][interval]', interval === 'annual' ? 'year' : 'month');
        form.set('subscription_data[metadata][tenantId]', input.tenantId);
        form.set('subscription_data[metadata][planId]', input.plan.id);
        form.set('subscription_data[metadata][paymentReference]', paymentReference);
        form.set('subscription_data[metadata][billingInterval]', interval);
      }

      const resp = await fetch('https://api.stripe.com/v1/checkout/sessions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.stripeSecretKey}`,
          'Content-Type': 'application/x-www-form-urlencoded'
        },
        body: form.toString(),
        signal: AbortSignal.timeout(20_000)
      });

      if (!resp.ok) {
        throw new Error(`Stripe Checkout oturumu acilamadi (${resp.status}): ${await resp.text()}`);
      }
      const session = (await resp.json()) as { url?: string };
      if (!session.url) {
        throw new Error('Stripe Checkout yanitinda yonlendirme URL alani eksik.');
      }

      return {
        mode: 'redirect',
        provider: 'stripe',
        paymentReference,
        checkoutUrl: session.url,
        message: 'Stripe odeme sayfasina yonlendiriliyor...'
      };
    }

    if (this.mode === 'iyzico' && this.iyzicoApiKey && this.iyzicoSecretKey) {
      const uriPath = '/payment/iyzipos/checkoutform/initialize/auth/ecom';
      const rndKey = randomUUID();
      const rawName = (input.customerName || input.customerEmail.split('@')[0] || 'Kurumsal Yetkili').trim();
      const nameParts = rawName.split(/\s+/);
      const buyerName = nameParts[0] || 'Kurumsal';
      const buyerSurname = nameParts.slice(1).join(' ') || 'Yetkili';
      const regAddress = (input.customerAddress || 'Organize Sanayi Bolgesi, Turkiye').trim();
      const resolvedCity = (input.customerCity || 'Istanbul').trim();
      const resolvedCountry = input.customerCountry === 'TR' || !input.customerCountry ? 'Turkey' : input.customerCountry;
      const digitsOnlyTax = (input.customerTaxId || '').replace(/\D/g, '');
      const iyzicoIdentity = digitsOnlyTax.length === 11 ? digitsOnlyTax : digitsOnlyTax.length === 10 ? `${digitsOnlyTax}0` : '11111111110';
      const priceStr = grossAmount.toFixed(2);
      const bodyObj = {
        locale: 'tr',
        conversationId: paymentReference,
        price: priceStr,
        paidPrice: priceStr,
        currency: 'USD',
        basketId: `${input.tenantId}:${input.plan.id}:${interval}`,
        paymentGroup: 'PRODUCT',
        callbackUrl: input.callbackUrl || input.successUrl,
        buyer: {
          id: input.tenantId,
          name: buyerName,
          surname: buyerSurname,
          email: input.customerEmail,
          identityNumber: iyzicoIdentity,
          registrationAddress: regAddress,
          ip: input.customerIp || '127.0.0.1',
          city: resolvedCity,
          country: resolvedCountry
        },
        shippingAddress: {
          contactName: rawName,
          city: resolvedCity,
          country: resolvedCountry,
          address: regAddress
        },
        billingAddress: {
          contactName: rawName,
          city: resolvedCity,
          country: resolvedCountry,
          address: regAddress
        },
        basketItems: [
          {
            id: input.plan.id,
            name: `${input.plan.nameTr} (${interval})`,
            category1: 'Compliance SaaS',
            itemType: 'VIRTUAL',
            price: priceStr
          }
        ]
      };
      const payloadJson = JSON.stringify(bodyObj);
      const signature = createHmac('sha256', this.iyzicoSecretKey)
        .update(`${rndKey}${uriPath}${payloadJson}`, 'utf8')
        .digest('hex');
      const authHeader = Buffer.from(
        `apiKey:${this.iyzicoApiKey}&randomKey:${rndKey}&signature:${signature}`,
        'utf8'
      ).toString('base64');

      const resp = await fetch(`${this.iyzicoBaseUrl}${uriPath}`, {
        method: 'POST',
        headers: {
          Authorization: `IYZWSv2 ${authHeader}`,
          'Content-Type': 'application/json'
        },
        body: payloadJson,
        signal: AbortSignal.timeout(20_000)
      });

      if (!resp.ok) {
        throw new Error(`iyzico Checkout Form baslatilamadi (${resp.status}): ${await resp.text()}`);
      }
      const data = (await resp.json()) as { paymentPageUrl?: string; status?: string; errorMessage?: string };
      if (!data.paymentPageUrl) {
        throw new Error(data.errorMessage || 'iyzico yanitinda paymentPageUrl bulunamadi.');
      }

      return {
        mode: 'redirect',
        provider: 'iyzico',
        paymentReference,
        checkoutUrl: data.paymentPageUrl,
        message: 'iyzico Checkout Form sayfasina yonlendiriliyor...'
      };
    }

    if (this.mode === 'sandbox') {
      const expiresAt = Date.now() + 15 * 60 * 1000;
      const checkoutToken = createHmac('sha256', input.billingSigningSecret)
        .update(`${input.tenantId}|${input.plan.id}|${paymentReference}|${expiresAt}`, 'utf8')
        .digest('hex');

      return {
        mode: 'sandbox',
        provider: 'sandbox',
        paymentReference,
        checkoutToken,
        expiresAt,
        message: 'Gelistirme / Sandbox odeme oturumu olusturuldu.'
      };
    }

    return {
      mode: 'disabled',
      provider: 'disabled',
      paymentReference,
      message:
        'Canli odeme saglayicisi (STRIPE_SECRET_KEY veya IYZICO_API_KEY/IYZICO_SECRET_KEY) henuz yapilandirilmadi. Fatura / kredi tanimlamasi icin satis veya destek ekibiyle iletisime gecin.'
    };
  }

  async verifyIyzicoCheckoutToken(token: string): Promise<{
    ok: boolean;
    paymentReference?: string;
    basketId?: string;
    error?: string;
  }> {
    if (!this.iyzicoApiKey || !this.iyzicoSecretKey) {
      return { ok: false, error: 'IYZICO_NOT_CONFIGURED' };
    }
    const cleanToken = token.trim();
    if (!cleanToken) {
      return { ok: false, error: 'Gecersiz iyzico odeme tokeni.' };
    }

    const uriPath = '/payment/iyzipos/checkoutform/auth/ecom/detail';
    const rndKey = randomUUID();
    const payloadJson = JSON.stringify({
      locale: 'tr',
      conversationId: `VERIFY-${rndKey}`,
      token: cleanToken
    });
    const signature = createHmac('sha256', this.iyzicoSecretKey)
      .update(`${rndKey}${uriPath}${payloadJson}`, 'utf8')
      .digest('hex');
    const authHeader = Buffer.from(
      `apiKey:${this.iyzicoApiKey}&randomKey:${rndKey}&signature:${signature}`,
      'utf8'
    ).toString('base64');

    const resp = await fetch(`${this.iyzicoBaseUrl}${uriPath}`, {
      method: 'POST',
      headers: {
        Authorization: `IYZWSv2 ${authHeader}`,
        'Content-Type': 'application/json'
      },
      body: payloadJson,
      signal: AbortSignal.timeout(20_000)
    });

    if (!resp.ok) {
      return { ok: false, error: `iyzico dogrulama HTTP ${resp.status}` };
    }

    const data = (await resp.json()) as {
      status?: string;
      paymentStatus?: string;
      paymentId?: string;
      conversationId?: string;
      basketId?: string;
      errorMessage?: string;
    };

    if (data.status !== 'success' || data.paymentStatus !== 'SUCCESS') {
      return {
        ok: false,
        error: data.errorMessage || `iyzico odeme basarisiz (${data.paymentStatus ?? data.status ?? 'unknown'})`
      };
    }

    return {
      ok: true,
      paymentReference: (data.conversationId || data.paymentId || `IYZ-${cleanToken.slice(0, 24)}`).trim(),
      basketId: data.basketId?.trim()
    };
  }
}

export function createPaymentProviderFromEnv(): PaymentProviderService {
  return new PaymentProviderService();
}
