import type { FastifyInstance, preHandlerHookHandler } from 'fastify';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { z } from 'zod';
import { validateTaxOrVatId } from '@isohaccp/compiler-core';
import type { DatabaseAdapter } from '../db/types.js';
import { getCustomerPermissions } from '../auth/rbac.js';
import {
  buildSessionCookieOptions,
  CUSTOMER_SESSION_COOKIE,
  hashPasswordAsync,
  signJwt,
  verifyPasswordAsync
} from '../auth/security.js';
import type { EmailService } from '../services/emailService.js';
import { checkSeatLimit, getTierEntitlements } from '../services/entitlements.js';

const RegisterSchema = z.object({
  email: z.string().email('Gecerli bir kurumsal e-posta adresi girin.'),
  password: z.string().min(8, 'Parola en az 8 karakter olmalidir.'),
  fullName: z.string().min(2, 'Yetkili ad soyad en az 2 karakter olmalidir.').max(160),
  companyName: z.string().min(2, 'Sirket/ticaret unvani en az 2 karakter olmalidir.').max(255),
  vkn: z.string().min(1, 'Vergi Kimlik Numarasi (VKN) veya AB KDV No zorunludur.'),
  address: z.string().min(5, 'Merkez/fabrika adresi en az 5 karakter olmalidir.').max(500),
  countryCode: z.string().min(2).max(2).optional().default('TR'),
  utmSource: z.string().max(100).optional(),
  utmMedium: z.string().max(100).optional(),
  utmCampaign: z.string().max(100).optional(),
  acceptedTtk18: z.boolean(),
  acceptedTbk115: z.boolean()
});

const LoginSchema = z.object({
  email: z.string().email('Gecerli bir e-posta adresi girin.'),
  password: z.string().min(1, 'Parola bos birakilamaz.')
});

const AcceptInviteSchema = z.object({
  inviteCode: z.string().min(6, 'Gecerli bir davet kodu girin.').max(64),
  password: z.string().min(8, 'Parola en az 8 karakter olmalidir.'),
  acceptedTtk18: z.boolean(),
  acceptedTbk115: z.boolean()
});

const VerifyEmailSchema = z.object({
  token: z.string().min(12, 'Gecerli bir e-posta dogrulama kodu girin.').max(128)
});

const ForgotPasswordSchema = z.object({
  email: z.string().email('Gecerli bir kurumsal e-posta girin.')
});

const ResetPasswordSchema = z.object({
  token: z.string().min(12, 'Gecerli bir sifre sifirlama kodu girin.').max(128),
  newPassword: z.string().min(8, 'Yeni parola en az 8 karakter olmalidir.')
});

const AcceptLegalSchema = z.object({
  acceptedTtk18: z.boolean(),
  acceptedTbk115: z.boolean()
});

function sha256Hex(raw: string): string {
  return createHash('sha256').update(raw, 'utf8').digest('hex');
}

export interface AuthRoutesDeps {
  db: DatabaseAdapter;
  jwtSecret: string;
  requireAuth: preHandlerHookHandler;
  emailService?: EmailService;
  publicAppBaseUrl?: string;
  authRateLimitMax?: number;
}

export async function registerAuthRoutes(app: FastifyInstance, deps: AuthRoutesDeps): Promise<void> {
  const {
    db,
    jwtSecret,
    requireAuth,
    emailService,
    publicAppBaseUrl = 'http://127.0.0.1:5173',
    authRateLimitMax = 20
  } = deps;
  const appBase = publicAppBaseUrl.replace(/\/+$/, '');
  const authRateConfig = { rateLimit: { max: authRateLimitMax, timeWindow: '1 minute' } };

  async function issueEmailVerifyToken(
    userId: string,
    email: string,
    fullName: string,
    onWarn?: (err: unknown) => void
  ): Promise<void> {
    const rawToken = randomBytes(24).toString('hex');
    const expiresAt = new Date(Date.now() + 24 * 3600_000).toISOString();
    await db.querySystem(
      `INSERT INTO auth_tokens (id, user_id, token_type, token_hash, expires_at)
       VALUES ($1, $2, 'email_verify', $3, $4::timestamptz)`,
      [randomUUID(), userId, sha256Hex(rawToken), expiresAt]
    );
    if (emailService) {
      await emailService
        .sendEmailVerification({
          to: email,
          fullName,
          token: rawToken,
          verifyUrl: `${appBase}/#/verify-email/${rawToken}`
        })
        .catch((err) => {
          onWarn?.(err);
        });
    }
  }

  app.post('/api/v1/auth/register', { config: authRateConfig }, async (request, reply) => {
    const parsed = RegisterSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({
        error: parsed.error.issues[0]?.message || 'Kayit verileri gecersiz.'
      });
    }

    const body = parsed.data;
    const countryCode = body.countryCode.trim().toUpperCase();
    const vknResult = validateTaxOrVatId(body.vkn, countryCode);
    if (!vknResult.valid) {
      return reply.status(400).send({
        error: `6102 s. TTK m.18/2 B2B Vergi/KDV No Dogrulama Hatasi: ${vknResult.reasonTr}`
      });
    }

    if (!body.acceptedTtk18 || !body.acceptedTbk115) {
      return reply.status(400).send({
        error:
          'Kayit tamamlanamadi: 6102 sayili TTK Madde 18/2 Basiretli Tacir beyani ve 6098 sayili TBK Madde 115-116 sorumsuzluk kaydinin acikca onaylanmasi zorunludur.'
      });
    }

    const normalizedEmail = body.email.trim().toLowerCase();
    const existingEmail = await db.querySystem<{ id: string }>(
      'SELECT id FROM users WHERE LOWER(email) = $1 LIMIT 1',
      [normalizedEmail]
    );
    if (existingEmail.rows.length > 0) {
      return reply.status(409).send({
        error: 'Bu e-posta adresi ile kayitli bir kullanici zaten mevcut.'
      });
    }

    const existingVkn = await db.querySystem<{ id: string }>(
      'SELECT id FROM tenants WHERE vkn = $1 LIMIT 1',
      [vknResult.normalized]
    );
    if (existingVkn.rows.length > 0) {
      return reply.status(409).send({
        error: `VKN/KDV ${vknResult.normalized} ile kayitli bir kurumsal kiraci (tenant) zaten mevcut.`
      });
    }

    const passwordHash = await hashPasswordAsync(body.password);
    const nowIso = new Date().toISOString();

    const tenantRes = await db.querySystem<{
      id: string;
      company_name: string;
      vkn: string;
      address: string;
      country_code: string;
      subscription_tier: string;
      subscription_status: string;
      billing_interval: string;
      draft_credits: number;
    }>(
      `INSERT INTO tenants (
        company_name, vkn, address, country_code, utm_source, utm_medium, utm_campaign,
        subscription_tier, subscription_status, billing_interval, draft_credits, is_active
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, 'free_trial', 'active', 'monthly', 1, true)
       RETURNING id, company_name, vkn, address, country_code, subscription_tier, subscription_status, billing_interval, draft_credits`,
      [
        body.companyName.trim(),
        vknResult.normalized,
        body.address.trim(),
        countryCode,
        body.utmSource?.trim() || null,
        body.utmMedium?.trim() || null,
        body.utmCampaign?.trim() || null
      ]
    );
    const tenant = tenantRes.rows[0];

    const userRes = await db.querySystem<{
      id: string;
      email: string;
      full_name: string;
      role: string;
    }>(
      `INSERT INTO users (
        tenant_id, email, password_hash, full_name, role,
        accepted_ttk18, accepted_tbk115, accepted_at, must_accept_legal, last_login_at, last_active_at
      ) VALUES ($1, $2, $3, $4, 'owner', true, true, $5, false, $5, $5)
      RETURNING id, email, full_name, role`,
      [tenant.id, normalizedEmail, passwordHash, body.fullName.trim(), nowIso]
    );
    const user = userRes.rows[0];

    await db.withTenant(tenant.id, async (tx) => {
      await tx.query(
        `INSERT INTO credit_ledger (tenant_id, entry_type, amount_usd, credit_delta, description)
         VALUES ($1, 'trial_grant', 0, 1, $2)`,
        [tenant.id, 'B2B Tacir Kaydi (TTK m.18/2 + TBK m.115-116) — 1 Ucretsiz Taslak Kredisi']
      );
    });

    await issueEmailVerifyToken(user.id, user.email, user.full_name, (err) => {
      request.log.warn({ err, email: user.email }, 'Verification email dispatch failed');
    });

    const token = signJwt(
      {
        userId: user.id,
        tenantId: tenant.id,
        vkn: tenant.vkn,
        email: user.email,
        role: user.role,
        tokenVersion: 1
      },
      jwtSecret
    );

    reply.setCookie(CUSTOMER_SESSION_COOKIE, token, buildSessionCookieOptions(60 * 60 * 24 * 7, '/api'));

    return reply.status(201).send({
      token,
      user: {
        id: user.id,
        email: user.email,
        fullName: user.full_name,
        role: user.role,
        emailVerified: false,
        mustAcceptLegal: false,
        permissions: getCustomerPermissions(user.role)
      },
      tenant: {
        id: tenant.id,
        companyName: tenant.company_name,
        vkn: tenant.vkn,
        address: tenant.address,
        countryCode: tenant.country_code || 'TR',
        subscriptionTier: tenant.subscription_tier,
        subscriptionStatus: tenant.subscription_status || 'active',
        billingInterval: tenant.billing_interval || 'monthly',
        draftCredits: Number(tenant.draft_credits),
        entitlements: getTierEntitlements(tenant.subscription_tier)
      }
    });
  });

  app.post('/api/v1/auth/login', { config: authRateConfig }, async (request, reply) => {
    const parsed = LoginSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({ error: 'E-posta ve parola formati gecersiz.' });
    }

    const normalizedEmail = parsed.data.email.trim().toLowerCase();
    const res = await db.querySystem<{
      user_id: string;
      email: string;
      password_hash: string;
      full_name: string;
      role: string;
      token_version: number;
      email_verified: boolean | number;
      must_accept_legal: boolean | number;
      user_active: boolean | number;
      tenant_id: string;
      company_name: string;
      vkn: string;
      address: string;
      country_code: string | null;
      subscription_tier: string;
      subscription_status: string | null;
      billing_interval: string | null;
      draft_credits: number;
      is_active: boolean | number;
    }>(
      `SELECT
        u.id AS user_id,
        u.email,
        u.password_hash,
        u.full_name,
        u.role,
        u.token_version,
        u.email_verified,
        u.must_accept_legal,
        u.is_active AS user_active,
        t.id AS tenant_id,
        t.company_name,
        t.vkn,
        t.address,
        t.country_code,
        t.subscription_tier,
        t.subscription_status,
        t.billing_interval,
        t.draft_credits,
        t.is_active
      FROM users u
      JOIN tenants t ON t.id = u.tenant_id
      WHERE LOWER(u.email) = $1
      LIMIT 1`,
      [normalizedEmail]
    );

    if (res.rows.length === 0) {
      return reply.status(401).send({ error: 'E-posta veya parola hatali.' });
    }

    const row = res.rows[0];
    const passValid = await verifyPasswordAsync(parsed.data.password, row.password_hash);
    if (!passValid) {
      return reply.status(401).send({ error: 'E-posta veya parola hatali.' });
    }

    if (!row.is_active) {
      return reply.status(403).send({ error: 'Kurumsal hesap pasif durumdadir.' });
    }
    if (!row.user_active) {
      return reply.status(403).send({ error: 'Kullanici hesabiniz kurumsal yonetici tarafindan pasife alinmistir.' });
    }

    const nowIso = new Date().toISOString();
    await db
      .querySystem(`UPDATE users SET last_login_at = $1, last_active_at = $1 WHERE id = $2`, [nowIso, row.user_id])
      .catch(() => {});

    const token = signJwt(
      {
        userId: row.user_id,
        tenantId: row.tenant_id,
        vkn: row.vkn,
        email: row.email,
        role: row.role,
        tokenVersion: Number(row.token_version ?? 1)
      },
      jwtSecret
    );

    reply.setCookie(CUSTOMER_SESSION_COOKIE, token, buildSessionCookieOptions(60 * 60 * 24 * 7, '/api'));

    return reply.send({
      token,
      user: {
        id: row.user_id,
        email: row.email,
        fullName: row.full_name,
        role: row.role,
        emailVerified: Boolean(row.email_verified),
        mustAcceptLegal: Boolean(row.must_accept_legal),
        permissions: getCustomerPermissions(row.role)
      },
      tenant: {
        id: row.tenant_id,
        companyName: row.company_name,
        vkn: row.vkn,
        address: row.address,
        countryCode: row.country_code || 'TR',
        subscriptionTier: row.subscription_tier,
        subscriptionStatus: row.subscription_status || 'active',
        billingInterval: row.billing_interval || 'monthly',
        draftCredits: Number(row.draft_credits),
        entitlements: getTierEntitlements(row.subscription_tier)
      }
    });
  });

  app.post('/api/v1/auth/accept-legal', { preHandler: requireAuth }, async (request, reply) => {
    const parsed = AcceptLegalSchema.safeParse(request.body);
    if (!parsed.success || !parsed.data.acceptedTtk18 || !parsed.data.acceptedTbk115) {
      return reply.status(400).send({
        error: 'TTK m.18/2 ve TBK m.115-116 hukuki onay kutularinin ikisi de isaretlenmelidir.'
      });
    }

    const authUser = request.authUser!;
    await db.querySystem(
      `UPDATE users
       SET accepted_ttk18 = true, accepted_tbk115 = true, accepted_at = $1, must_accept_legal = false
       WHERE id = $2`,
      [new Date().toISOString(), authUser.userId]
    );

    return reply.send({ ok: true, mustAcceptLegal: false });
  });

  app.post('/api/v1/auth/accept-invite', { config: authRateConfig }, async (request, reply) => {
    const parsed = AcceptInviteSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({ error: parsed.error.issues[0]?.message || 'Davet verileri gecersiz.' });
    }
    const body = parsed.data;
    if (!body.acceptedTtk18 || !body.acceptedTbk115) {
      return reply.status(400).send({
        error: 'TTK m.18/2 ve TBK m.115-116 beyanlari onaylanmadan ekip hesabi aktive edilemez.'
      });
    }

    const code = body.inviteCode.trim().toUpperCase();
    const invRes = await db.querySystem<{
      id: string;
      tenant_id: string;
      email: string;
      full_name: string;
      role: string;
      invited_by_user_id: string;
      status: string;
      expires_at: string | Date;
      company_name: string;
      vkn: string;
      address: string;
      country_code: string | null;
      subscription_tier: string;
      subscription_status: string | null;
      billing_interval: string | null;
      draft_credits: number;
      is_active: boolean | number;
    }>(
      `SELECT
        i.id,
        i.tenant_id,
        i.email,
        i.full_name,
        i.role,
        i.invited_by_user_id,
        i.status,
        i.expires_at,
        t.company_name,
        t.vkn,
        t.address,
        t.country_code,
        t.subscription_tier,
        t.subscription_status,
        t.billing_interval,
        t.draft_credits,
        t.is_active
      FROM tenant_invitations i
      JOIN tenants t ON t.id = i.tenant_id
      WHERE UPPER(i.invite_code) = $1
      LIMIT 1`,
      [code]
    );

    if (invRes.rows.length === 0) {
      return reply.status(404).send({ error: 'Gecersiz veya bulunamayan davet kodu.' });
    }

    const inv = invRes.rows[0];
    if (inv.status !== 'pending') {
      return reply.status(409).send({ error: 'Bu davet kodu daha once kullanilmis veya iptal edilmistir.' });
    }
    const expMs = inv.expires_at instanceof Date ? inv.expires_at.getTime() : Date.parse(String(inv.expires_at));
    if (Number.isFinite(expMs) && Date.now() > expMs) {
      return reply.status(410).send({ error: 'Davet kodunun suresi dolmustur.' });
    }
    if (!inv.is_active) {
      return reply.status(403).send({ error: 'Kurumsal hesap pasif oldugundan davet kabul edilemiyor.' });
    }

    const normalizedEmail = inv.email.trim().toLowerCase();
    const existingEmail = await db.querySystem<{ id: string }>(
      'SELECT id FROM users WHERE LOWER(email) = $1 LIMIT 1',
      [normalizedEmail]
    );
    if (existingEmail.rows.length > 0) {
      return reply.status(409).send({ error: 'Bu e-posta adresi ile kayitli bir kullanici zaten mevcut.' });
    }

    const seatLimit = await checkSeatLimit(db, inv.tenant_id);
    if (!seatLimit.allowed) {
      return reply.status(402).send({
        code: 'TIER_LIMIT_EXCEEDED',
        error: `KOLTUK LIMITI ASILDI: "${seatLimit.planTier}" planinda maksimum ${seatLimit.maxSeats} aktif kullanici yer alabilir.`
      });
    }

    const userId = randomUUID();
    const passwordHash = await hashPasswordAsync(body.password);
    const nowIso = new Date().toISOString();

    await db.querySystem(
      `INSERT INTO users (
        id, tenant_id, email, password_hash, full_name, role, is_active, email_verified, email_verified_at,
        invited_by_user_id, accepted_ttk18, accepted_tbk115, accepted_at, must_accept_legal, last_login_at, last_active_at
      ) VALUES ($1, $2, $3, $4, $5, $6, true, true, $7, $8, true, true, $7, false, $7, $7)`,
      [userId, inv.tenant_id, normalizedEmail, passwordHash, inv.full_name, inv.role, nowIso, inv.invited_by_user_id]
    );

    await db.withTenant(inv.tenant_id, async (tx) => {
      await tx.query(
        `UPDATE tenant_invitations
         SET status = 'accepted', accepted_at = NOW()
         WHERE id = $1`,
        [inv.id]
      );
    });

    const token = signJwt(
      {
        userId,
        tenantId: inv.tenant_id,
        vkn: inv.vkn,
        email: normalizedEmail,
        role: inv.role,
        tokenVersion: 1
      },
      jwtSecret
    );

    reply.setCookie(CUSTOMER_SESSION_COOKIE, token, buildSessionCookieOptions(60 * 60 * 24 * 7, '/api'));

    return reply.status(201).send({
      token,
      user: {
        id: userId,
        email: normalizedEmail,
        fullName: inv.full_name,
        role: inv.role,
        emailVerified: true,
        mustAcceptLegal: false,
        permissions: getCustomerPermissions(inv.role)
      },
      tenant: {
        id: inv.tenant_id,
        companyName: inv.company_name,
        vkn: inv.vkn,
        address: inv.address,
        countryCode: inv.country_code || 'TR',
        subscriptionTier: inv.subscription_tier,
        subscriptionStatus: inv.subscription_status || 'active',
        billingInterval: inv.billing_interval || 'monthly',
        draftCredits: Number(inv.draft_credits),
        entitlements: getTierEntitlements(inv.subscription_tier)
      }
    });
  });

  app.post('/api/v1/auth/verify-email', { config: authRateConfig }, async (request, reply) => {
    const parsed = VerifyEmailSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({ error: parsed.error.issues[0]?.message || 'Dogrulama kodu gecersiz.' });
    }

    const tokenHash = sha256Hex(parsed.data.token.trim());
    const tokRes = await db.querySystem<{
      id: string;
      user_id: string;
      expires_at: string | Date;
      used_at: string | Date | null;
    }>(
      `SELECT id, user_id, expires_at, used_at
       FROM auth_tokens
       WHERE token_hash = $1 AND token_type = 'email_verify'
       LIMIT 1`,
      [tokenHash]
    );

    if (tokRes.rows.length === 0) {
      return reply.status(400).send({ error: 'Gecersiz veya bulunamayan e-posta dogrulama kodu.' });
    }
    const tok = tokRes.rows[0];
    if (tok.used_at) {
      return reply.status(400).send({ error: 'Bu e-posta dogrulama kodu daha once kullanilmis.' });
    }
    const expMs = tok.expires_at instanceof Date ? tok.expires_at.getTime() : Date.parse(String(tok.expires_at));
    if (Number.isFinite(expMs) && Date.now() > expMs) {
      return reply.status(410).send({ error: 'E-posta dogrulama kodunun suresi dolmustur.' });
    }

    await db.querySystem('UPDATE users SET email_verified = true, email_verified_at = NOW() WHERE id = $1', [
      tok.user_id
    ]);
    await db.querySystem('UPDATE auth_tokens SET used_at = NOW() WHERE id = $1', [tok.id]);

    return reply.send({ ok: true, emailVerified: true, message: 'Kurumsal e-posta adresiniz dogrulandi.' });
  });

  app.post('/api/v1/auth/resend-verification', { config: authRateConfig, preHandler: requireAuth }, async (request, reply) => {
    const authUser = request.authUser!;
    const uRes = await db.querySystem<{ full_name: string; email_verified: boolean | number }>(
      'SELECT full_name, email_verified FROM users WHERE id = $1 LIMIT 1',
      [authUser.userId]
    );
    if (uRes.rows.length === 0) {
      return reply.status(404).send({ error: 'Kullanici bulunamadi.' });
    }
    if (uRes.rows[0].email_verified) {
      return reply.send({ ok: true, emailVerified: true, message: 'E-posta adresiniz zaten dogrulanmis.' });
    }
    await issueEmailVerifyToken(authUser.userId, authUser.email, uRes.rows[0].full_name, (err) => {
      request.log.warn({ err, email: authUser.email }, 'Resend verification email failed');
    });
    return reply.send({
      ok: true,
      emailVerified: false,
      deliveryMode: emailService?.mode ?? 'local-outbox',
      message: 'Yeni e-posta dogrulama baglantisi gonderildi.'
    });
  });

  app.post('/api/v1/auth/forgot-password', { config: authRateConfig }, async (request, reply) => {
    const parsed = ForgotPasswordSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({ error: parsed.error.issues[0]?.message || 'E-posta gecersiz.' });
    }

    const email = parsed.data.email.trim().toLowerCase();
    const uRes = await db.querySystem<{
      id: string;
      full_name: string;
      is_active: boolean | number;
    }>('SELECT id, full_name, is_active FROM users WHERE LOWER(email) = $1 LIMIT 1', [email]);

    if (uRes.rows.length > 0 && Boolean(uRes.rows[0].is_active)) {
      const user = uRes.rows[0];
      const rawToken = randomBytes(24).toString('hex');
      const expiresAt = new Date(Date.now() + 30 * 60_000).toISOString();
      await db.querySystem(
        `INSERT INTO auth_tokens (id, user_id, token_type, token_hash, expires_at)
         VALUES ($1, $2, 'password_reset', $3, $4::timestamptz)`,
        [randomUUID(), user.id, sha256Hex(rawToken), expiresAt]
      );
      if (emailService) {
        await emailService
          .sendPasswordReset({
            to: email,
            fullName: user.full_name,
            token: rawToken,
            resetUrl: `${appBase}/#/reset-password/${rawToken}`
          })
          .catch((err) => {
            request.log.warn({ err, email }, 'Password reset email dispatch failed');
          });
      }
    }

    return reply.send({
      ok: true,
      deliveryMode: emailService?.mode ?? 'local-outbox',
      message: 'Hesap mevcutsa parola sifirlama baglantisi kurumsal e-posta adresinize gonderildi.'
    });
  });

  app.post('/api/v1/auth/reset-password', { config: authRateConfig }, async (request, reply) => {
    const parsed = ResetPasswordSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({ error: parsed.error.issues[0]?.message || 'Parola sifirlama verileri gecersiz.' });
    }

    const tokenHash = sha256Hex(parsed.data.token.trim());
    const tokRes = await db.querySystem<{
      id: string;
      user_id: string;
      expires_at: string | Date;
      used_at: string | Date | null;
    }>(
      `SELECT id, user_id, expires_at, used_at
       FROM auth_tokens
       WHERE token_hash = $1 AND token_type = 'password_reset'
       LIMIT 1`,
      [tokenHash]
    );

    if (tokRes.rows.length === 0) {
      return reply.status(400).send({ error: 'Gecersiz veya bulunamayan parola sifirlama kodu.' });
    }
    const tok = tokRes.rows[0];
    if (tok.used_at) {
      return reply.status(400).send({ error: 'Bu parola sifirlama kodu daha once kullanilmis.' });
    }
    const expMs = tok.expires_at instanceof Date ? tok.expires_at.getTime() : Date.parse(String(tok.expires_at));
    if (Number.isFinite(expMs) && Date.now() > expMs) {
      return reply.status(410).send({ error: 'Parola sifirlama kodunun suresi dolmustur.' });
    }

    const nextHash = await hashPasswordAsync(parsed.data.newPassword);
    await db.querySystem(
      'UPDATE users SET password_hash = $1, token_version = token_version + 1 WHERE id = $2',
      [nextHash, tok.user_id]
    );
    await db.querySystem('UPDATE auth_tokens SET used_at = NOW() WHERE id = $1', [tok.id]);

    return reply.send({
      ok: true,
      message: 'Parolaniz basariyla guncellendi ve onceki tum oturumlar iptal edildi. Yeni parolaniz ile giris yapabilirsiniz.'
    });
  });

  app.post('/api/v1/auth/logout', async (_request, reply) => {
    reply.clearCookie(CUSTOMER_SESSION_COOKIE, { path: '/api' });
    return reply.send({ ok: true });
  });

  app.post('/api/v1/auth/logout-all', { preHandler: requireAuth }, async (request, reply) => {
    const authUser = request.authUser!;
    await db.querySystem('UPDATE users SET token_version = token_version + 1 WHERE id = $1', [authUser.userId]);
    reply.clearCookie(CUSTOMER_SESSION_COOKIE, { path: '/api' });
    return reply.send({
      ok: true,
      message: 'Tum cihazlardaki oturumlar (JWT) guvenlik gerekcesiyle iptal edildi.'
    });
  });

  app.get('/api/v1/auth/me', { preHandler: requireAuth }, async (request, reply) => {
    const authUser = request.authUser!;
    const res = await db.querySystem<{
      user_id: string;
      email: string;
      full_name: string;
      role: string;
      email_verified: boolean | number;
      must_accept_legal: boolean | number;
      tenant_id: string;
      company_name: string;
      vkn: string;
      address: string;
      country_code: string | null;
      subscription_tier: string;
      subscription_status: string | null;
      billing_interval: string | null;
      draft_credits: number;
    }>(
      `SELECT
        u.id AS user_id,
        u.email,
        u.full_name,
        u.role,
        u.email_verified,
        u.must_accept_legal,
        t.id AS tenant_id,
        t.company_name,
        t.vkn,
        t.address,
        t.country_code,
        t.subscription_tier,
        t.subscription_status,
        t.billing_interval,
        t.draft_credits
      FROM users u
      JOIN tenants t ON t.id = u.tenant_id
      WHERE u.id = $1 AND t.id = $2
      LIMIT 1`,
      [authUser.userId, authUser.tenantId]
    );

    if (res.rows.length === 0) {
      return reply.status(404).send({ error: 'Kullanici veya kiraci bulunamadi.' });
    }

    const row = res.rows[0];
    return reply.send({
      user: {
        id: row.user_id,
        email: row.email,
        fullName: row.full_name,
        role: row.role,
        emailVerified: Boolean(row.email_verified),
        mustAcceptLegal: Boolean(row.must_accept_legal),
        permissions: getCustomerPermissions(row.role)
      },
      tenant: {
        id: row.tenant_id,
        companyName: row.company_name,
        vkn: row.vkn,
        address: row.address,
        countryCode: row.country_code || 'TR',
        subscriptionTier: row.subscription_tier,
        subscriptionStatus: row.subscription_status || 'active',
        billingInterval: row.billing_interval || 'monthly',
        draftCredits: Number(row.draft_credits),
        entitlements: getTierEntitlements(row.subscription_tier)
      }
    });
  });
}
