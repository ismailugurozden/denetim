import { createHash, createHmac, randomBytes, scrypt, scryptSync, timingSafeEqual } from 'node:crypto';
import { isIP } from 'node:net';
import '@fastify/cookie';
import type { FastifyReply, FastifyRequest, preHandlerHookHandler } from 'fastify';
import { parseJsonColumn, type DatabaseAdapter } from '../db/types.js';
import { normalizeIpAddress } from '../db/types.js';
import type { StaffDatabaseAdapter } from '../db/staffDatabaseAdapter.js';
import {
  hasCustomerPermission,
  hasStaffPermission,
  isValidStaffRole,
  type CustomerPermission,
  type StaffPermission,
  type StaffRole
} from './rbac.js';

export const CUSTOMER_SESSION_COOKIE = 'cc_customer_session';
export const STAFF_SESSION_COOKIE = 'cc_staff_session';

export function buildSessionCookieOptions(maxAgeSeconds: number, path = '/api') {
  return {
    httpOnly: true,
    sameSite: 'strict' as const,
    secure: process.env.NODE_ENV === 'production',
    path,
    maxAge: maxAgeSeconds
  };
}

export interface AuthUser {
  userId: string;
  tenantId: string;
  vkn: string;
  email: string;
  role: string;
  tokenVersion?: number;
  realm?: 'customer';
  apiKeyScopes?: string[];
}

export interface JwtPayload extends AuthUser {
  iat: number;
  exp: number;
}

export interface StaffAuthUser {
  staffId: string;
  email: string;
  fullName: string;
  department: string;
  role: StaffRole;
  sessionId: string;
  realm: 'staff';
}

export interface StaffJwtPayload extends StaffAuthUser {
  iat: number;
  exp: number;
}

declare module 'fastify' {
  interface FastifyRequest {
    authUser?: AuthUser;
    staffUser?: StaffAuthUser;
  }
}

const SCRYPT_KEYLEN = 64;
const SCRYPT_PARAMS = { N: 16384, r: 8, p: 1 };

function scryptAsyncPromise(password: string, salt: string, keylen: number): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(password, salt, keylen, SCRYPT_PARAMS, (err, derived) => {
      if (err) reject(err);
      else resolve(derived);
    });
  });
}

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString('hex');
  const derived = scryptSync(password, salt, SCRYPT_KEYLEN, SCRYPT_PARAMS).toString('hex');
  return `${salt}:${derived}`;
}

export async function hashPasswordAsync(password: string): Promise<string> {
  const salt = randomBytes(16).toString('hex');
  const derived = (await scryptAsyncPromise(password, salt, SCRYPT_KEYLEN)).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const parts = stored.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;

  const expectedBuf = Buffer.from(expectedHex, 'hex');
  const actualBuf = scryptSync(password, salt, expectedBuf.length, SCRYPT_PARAMS);
  if (expectedBuf.length !== actualBuf.length) return false;
  return timingSafeEqual(expectedBuf, actualBuf);
}

export async function verifyPasswordAsync(password: string, stored: string): Promise<boolean> {
  const parts = stored.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;

  const expectedBuf = Buffer.from(expectedHex, 'hex');
  const actualBuf = await scryptAsyncPromise(password, salt, expectedBuf.length);
  if (expectedBuf.length !== actualBuf.length) return false;
  return timingSafeEqual(expectedBuf, actualBuf);
}

function toBase64Url(input: Buffer | string): string {
  const buf = typeof input === 'string' ? Buffer.from(input, 'utf8') : input;
  return buf.toString('base64url');
}

function fromBase64Url(input: string): Buffer {
  return Buffer.from(input, 'base64url');
}

export function signJwt(
  payload: AuthUser,
  secret: string,
  expiresInSeconds = 60 * 60 * 24 * 7
): string {
  const now = Math.floor(Date.now() / 1000);
  const fullPayload: JwtPayload = {
    ...payload,
    realm: 'customer',
    iat: now,
    exp: now + expiresInSeconds
  };

  const headerSegment = toBase64Url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payloadSegment = toBase64Url(JSON.stringify(fullPayload));
  const signingInput = `${headerSegment}.${payloadSegment}`;
  const sig = createHmac('sha256', secret).update(signingInput, 'utf8').digest('base64url');

  return `${signingInput}.${sig}`;
}

export function verifyJwt(token: string, secret: string): JwtPayload {
  const segments = token.split('.');
  if (segments.length !== 3) {
    throw new Error('Gecersiz JWT formati.');
  }

  const [headerSegment, payloadSegment, sigSegment] = segments;
  const signingInput = `${headerSegment}.${payloadSegment}`;
  const expectedSig = createHmac('sha256', secret).update(signingInput, 'utf8').digest();
  const actualSig = fromBase64Url(sigSegment);

  if (expectedSig.length !== actualSig.length || !timingSafeEqual(expectedSig, actualSig)) {
    throw new Error('JWT imzasi dogrulanamadi.');
  }

  const header = JSON.parse(fromBase64Url(headerSegment).toString('utf8')) as { alg?: string };
  if (header.alg !== 'HS256') {
    throw new Error('Desteklenmeyen JWT algoritmasi.');
  }

  const payload = JSON.parse(fromBase64Url(payloadSegment).toString('utf8')) as JwtPayload;
  const now = Math.floor(Date.now() / 1000);
  if (typeof payload.exp !== 'number' || payload.exp < now) {
    throw new Error('Oturum suresi dolmus. Lutfen tekrar giris yapin.');
  }

  if ((payload as { realm?: string }).realm === 'staff') {
    throw new Error('Ic personel oturumu musteri ucuna yetkili degildir.');
  }

  if (!payload.userId || !payload.tenantId || !payload.vkn || !payload.email) {
    throw new Error('Eksik JWT kimlik alanlari.');
  }

  return payload;
}

export function signStaffJwt(
  payload: Omit<StaffAuthUser, 'realm'>,
  secret: string,
  expiresInSeconds = 60 * 60 * 12
): string {
  const now = Math.floor(Date.now() / 1000);
  const fullPayload: StaffJwtPayload = {
    ...payload,
    realm: 'staff',
    iat: now,
    exp: now + expiresInSeconds
  };

  const headerSegment = toBase64Url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payloadSegment = toBase64Url(JSON.stringify(fullPayload));
  const signingInput = `${headerSegment}.${payloadSegment}`;
  const sig = createHmac('sha256', secret).update(signingInput, 'utf8').digest('base64url');

  return `${signingInput}.${sig}`;
}

export function verifyStaffJwt(token: string, secret: string): StaffJwtPayload {
  const segments = token.split('.');
  if (segments.length !== 3) {
    throw new Error('Gecersiz personel JWT formati.');
  }

  const [headerSegment, payloadSegment, sigSegment] = segments;
  const signingInput = `${headerSegment}.${payloadSegment}`;
  const expectedSig = createHmac('sha256', secret).update(signingInput, 'utf8').digest();
  const actualSig = fromBase64Url(sigSegment);

  if (expectedSig.length !== actualSig.length || !timingSafeEqual(expectedSig, actualSig)) {
    throw new Error('Personel JWT imzasi dogrulanamadi.');
  }

  const header = JSON.parse(fromBase64Url(headerSegment).toString('utf8')) as { alg?: string };
  if (header.alg !== 'HS256') {
    throw new Error('Desteklenmeyen JWT algoritmasi.');
  }

  const payload = JSON.parse(fromBase64Url(payloadSegment).toString('utf8')) as StaffJwtPayload;
  const now = Math.floor(Date.now() / 1000);
  if (typeof payload.exp !== 'number' || payload.exp < now) {
    throw new Error('Personel oturum suresi dolmus. Tekrar giris yapin.');
  }

  if (payload.realm !== 'staff' || !payload.staffId || !payload.sessionId || !isValidStaffRole(payload.role)) {
    throw new Error('Yalnizca ic personel realm tokeni kabul edilir.');
  }

  return payload;
}

function extractTokenFromHeaderOrCookie(request: FastifyRequest, cookieName: string): string | null {
  const authHeader = request.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const candidate = authHeader.slice(7).trim();
    if (candidate) return candidate;
  }
  const cookieVal = request.cookies?.[cookieName];
  if (typeof cookieVal === 'string' && cookieVal.trim()) {
    return cookieVal.trim();
  }
  return null;
}

export function createRequireAuth(jwtSecret: string, db?: DatabaseAdapter): preHandlerHookHandler {
  return async function requireAuth(request: FastifyRequest, reply: FastifyReply) {
    const rawApiKey = typeof request.headers['x-api-key'] === 'string' ? request.headers['x-api-key'].trim() : '';
    if (rawApiKey) {
      if (!db) {
        return reply.status(401).send({ error: 'API anahtari dogrulamasi icin veritabani baglantisi gerekli.' });
      }
      const keyHash = createHash('sha256').update(rawApiKey).digest('hex');
      const keyRes = await db.querySystem<{
        id: string;
        tenant_id: string;
        name: string;
        scopes_json: unknown;
        vkn: string;
        subscription_tier: string;
        tenant_active: boolean | number;
      }>(
        `SELECT k.id, k.tenant_id, k.name, k.scopes_json,
                t.vkn, t.subscription_tier, t.is_active AS tenant_active
         FROM tenant_api_keys k
         JOIN tenants t ON t.id = k.tenant_id
         WHERE k.key_hash = $1 AND k.revoked_at IS NULL
         LIMIT 1`,
        [keyHash]
      );
      if (keyRes.rows.length === 0) {
        return reply.status(401).send({ code: 'INVALID_API_KEY', error: 'Gecersiz veya iptal edilmis API anahtari.' });
      }
      const keyRow = keyRes.rows[0];
      if (!keyRow.tenant_active) {
        return reply.status(403).send({ error: 'Kurumsal hesap askiya alinmis (pasif) durumdadir.' });
      }
      if (keyRow.subscription_tier !== 'factory_249') {
        return reply.status(402).send({
          code: 'TIER_LIMIT_EXCEEDED',
          error: 'API Anahtari (X-API-Key) erisimi yalnizca Factory Enterprise ($249) planinda aktiftir.'
        });
      }
      const scopes = parseJsonColumn<string[]>(keyRow.scopes_json) ?? [];
      await db
        .querySystem(`UPDATE tenant_api_keys SET last_used_at = $1 WHERE id = $2`, [
          new Date().toISOString(),
          keyRow.id
        ])
        .catch(() => {});

      request.authUser = {
        userId: `apikey:${keyRow.id}`,
        tenantId: keyRow.tenant_id,
        vkn: keyRow.vkn,
        email: `api-key+${keyRow.id}@api.isohaccp.local`,
        role: 'lead_engineer',
        tokenVersion: 1,
        realm: 'customer',
        apiKeyScopes: scopes
      };
      return;
    }

    const token = extractTokenFromHeaderOrCookie(request, CUSTOMER_SESSION_COOKIE);
    if (!token) {
      return reply.status(401).send({
        error: 'Kimlik dogrulamasi gerekli (Oturum cerezi veya Bearer JWT eksik).'
      });
    }

    let verified: JwtPayload;
    try {
      verified = verifyJwt(token, jwtSecret);
    } catch (err) {
      return reply.status(401).send({
        error: err instanceof Error ? err.message : 'Gecersiz veya suresi dolmus oturum.'
      });
    }

    if (db) {
      const userRes = await db.querySystem<{
        role: string;
        token_version: number;
        user_active: boolean | number;
        tenant_active: boolean | number;
      }>(
        `SELECT u.role, u.token_version, u.is_active AS user_active, t.is_active AS tenant_active
         FROM users u
         JOIN tenants t ON t.id = u.tenant_id
         WHERE u.id = $1 AND u.tenant_id = $2
         LIMIT 1`,
        [verified.userId, verified.tenantId]
      );

      if (userRes.rows.length === 0) {
        return reply.status(401).send({ error: 'Kullanici veya kiraci hesabi bulunamadi.' });
      }

      const row = userRes.rows[0];
      if (!row.tenant_active) {
        return reply.status(403).send({ error: 'Kurumsal hesap askiya alinmis (pasif) durumdadir.' });
      }
      if (!row.user_active) {
        return reply.status(403).send({ error: 'Kullanici hesabiniz kurumsal yonetici tarafindan pasife alinmistir.' });
      }

      const dbTokenVersion = Number(row.token_version ?? 1);
      if (typeof verified.tokenVersion !== 'number' || verified.tokenVersion !== dbTokenVersion) {
        return reply.status(401).send({
          code: 'SESSION_REVOKED',
          error: 'Oturumunuz guvenlik nedeniyle iptal edildi. Lutfen tekrar giris yapin.'
        });
      }

      await db
        .querySystem(`UPDATE users SET last_active_at = $1 WHERE id = $2`, [
          new Date().toISOString(),
          verified.userId
        ])
        .catch(() => {});

      request.authUser = {
        userId: verified.userId,
        tenantId: verified.tenantId,
        vkn: verified.vkn,
        email: verified.email,
        role: row.role || verified.role || 'owner',
        tokenVersion: dbTokenVersion,
        realm: 'customer'
      };
      return;
    }

    request.authUser = {
      userId: verified.userId,
      tenantId: verified.tenantId,
      vkn: verified.vkn,
      email: verified.email,
      role: verified.role || 'owner',
      tokenVersion: verified.tokenVersion,
      realm: 'customer'
    };
  };
}

export function requireCustomerPermission(permission: CustomerPermission): preHandlerHookHandler {
  return async function checkCustomerPermission(request: FastifyRequest, reply: FastifyReply) {
    const authUser = request.authUser;
    if (!authUser) {
      return reply.status(401).send({ error: 'Musteri oturumu gerekli.' });
    }
    if (Array.isArray(authUser.apiKeyScopes)) {
      if (!authUser.apiKeyScopes.includes('*') && !authUser.apiKeyScopes.includes(permission)) {
        return reply.status(403).send({
          error: `API ANAHTARI KAPSAM ENGELI: Bu anahtar "${permission}" iznine sahip degildir.`,
          code: 'API_KEY_SCOPE_FORBIDDEN',
          requiredPermission: permission
        });
      }
      return;
    }
    if (!hasCustomerPermission(authUser.role, permission)) {
      return reply.status(403).send({
        error: `YETKI ENGELI (RBAC): "${authUser.role}" rolu bu islem (${permission}) icin yetkili degildir.`,
        code: 'CUSTOMER_RBAC_FORBIDDEN',
        requiredPermission: permission,
        currentRole: authUser.role
      });
    }
  };
}

const STAFF_2FA_ENROLLMENT_ALLOWLIST = new Set([
  '/api/v1/staff/auth/me',
  '/api/v1/staff/auth/logout',
  '/api/v1/staff/auth/2fa/setup',
  '/api/v1/staff/auth/2fa/enable',
  '/api/v1/staff/roles'
]);

export function createRequireStaffAuth(
  staffJwtSecret: string,
  staffDb: StaffDatabaseAdapter,
  enforceStaff2fa = false
): preHandlerHookHandler {
  return async function requireStaffAuth(request: FastifyRequest, reply: FastifyReply) {
    const token = extractTokenFromHeaderOrCookie(request, STAFF_SESSION_COOKIE);
    if (!token) {
      return reply.status(401).send({
        error: 'Ic personel kimlik dogrulamasi gerekli (Staff oturum cerezi veya Bearer JWT eksik).'
      });
    }

    let verified: StaffJwtPayload;
    try {
      verified = verifyStaffJwt(token, staffJwtSecret);
    } catch (err) {
      return reply.status(401).send({
        error: err instanceof Error ? err.message : 'Gecersiz veya suresi dolmus personel oturumu.'
      });
    }

    const sessRes = await staffDb.query<{
      staff_id: string;
      email: string;
      full_name: string;
      department: string;
      role: string;
      totp_enabled: boolean | number;
      user_active: boolean | number;
      revoked: boolean | number;
      expires_at: string | Date;
    }>(
      `SELECT
        u.id AS staff_id,
        u.email,
        u.full_name,
        u.department,
        u.role,
        u.totp_enabled,
        u.is_active AS user_active,
        s.revoked,
        s.expires_at
      FROM staff_sessions s
      JOIN staff_users u ON u.id = s.staff_user_id
      WHERE s.id = $1 AND u.id = $2
      LIMIT 1`,
      [verified.sessionId, verified.staffId]
    );

    if (sessRes.rows.length === 0) {
      return reply.status(401).send({ error: 'Personel oturumu bulunamadi.' });
    }

    const row = sessRes.rows[0];
    if (row.revoked) {
      return reply.status(401).send({ error: 'Personel oturumu sonlandirilmis.' });
    }
    if (!row.user_active || !isValidStaffRole(row.role)) {
      return reply.status(403).send({ error: 'Personel hesabi pasif veya rolu gecersiz.' });
    }

    const expTime = row.expires_at instanceof Date ? row.expires_at.getTime() : Date.parse(String(row.expires_at));
    if (Number.isFinite(expTime) && Date.now() > expTime) {
      return reply.status(401).send({ error: 'Personel veritabani oturum suresi dolmus.' });
    }

    if (enforceStaff2fa && !row.totp_enabled) {
      const pathOnly = (request.url || '').split('?')[0];
      if (!STAFF_2FA_ENROLLMENT_ALLOWLIST.has(pathOnly)) {
        return reply.status(403).send({
          code: 'STAFF_2FA_ENROLLMENT_REQUIRED',
          error:
            'Kurumsal guvenlik politikasi geregi 2FA (TOTP) etkinlestirilmeden ic konsol modullerine erisilemez.'
        });
      }
    }

    request.staffUser = {
      staffId: row.staff_id,
      email: row.email,
      fullName: row.full_name,
      department: row.department,
      role: row.role,
      sessionId: verified.sessionId,
      realm: 'staff'
    };
  };
}

export function requireStaffPermission(permission: StaffPermission): preHandlerHookHandler {
  return async function checkStaffPermission(request: FastifyRequest, reply: FastifyReply) {
    const staffUser = request.staffUser;
    if (!staffUser) {
      return reply.status(401).send({ error: 'Ic personel oturumu gerekli.' });
    }
    if (!hasStaffPermission(staffUser.role, permission)) {
      return reply.status(403).send({
        error: `IC PERSONEL YETKI ENGELI (RBAC): "${staffUser.role}" rolu "${permission}" yetkisine sahip degil.`,
        code: 'STAFF_RBAC_FORBIDDEN',
        requiredPermission: permission,
        currentRole: staffUser.role
      });
    }
  };
}

export function extractClientIp(request: FastifyRequest): string {
  // Rely on Fastify request.ip (trustProxy is enabled strictly in production behind reverse proxy)
  // rather than blindly reading spoofable X-Forwarded-For headers from untrusted clients.
  const normalized = normalizeIpAddress(request.ip);
  return isIP(normalized) !== 0 ? normalized : '127.0.0.1';
}
