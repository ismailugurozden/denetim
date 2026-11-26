import Fastify, { type FastifyInstance } from 'fastify';
import cookie from '@fastify/cookie';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import multipart from '@fastify/multipart';
import rateLimit from '@fastify/rate-limit';
import { createRequireAuth } from './auth/security.js';
import { PostgresDatabaseAdapter } from './db/postgresAdapter.js';
import { SqliteDatabaseAdapter } from './db/sqliteAdapter.js';
import { StaffDatabaseAdapter } from './db/staffDatabaseAdapter.js';
import type { DatabaseAdapter } from './db/types.js';
import { registerAuthRoutes } from './routes/auth.routes.js';
import { registerBillingRoutes } from './routes/billing.routes.js';
import { registerClientsRoutes } from './routes/clients.routes.js';
import { registerCompilerRoutes } from './routes/compiler.routes.js';
import { registerEnterpriseRoutes } from './routes/enterprise.routes.js';
import { registerLedgerRoutes } from './routes/ledger.routes.js';
import { registerLegalRoutes } from './routes/legal.routes.js';
import { registerPublicVerifyRoutes } from './routes/publicVerify.routes.js';
import { registerScannerRoutes } from './routes/scanner.routes.js';
import { registerStaffRoutes } from './routes/staff.routes.js';
import { registerTeamRoutes } from './routes/team.routes.js';
import { EmailService } from './services/emailService.js';
import { getActiveRulePackMetadata } from './services/ojeuSyncService.js';
import {
  createPaymentProviderFromEnv,
  type PaymentProviderService
} from './services/paymentProvider.js';
import {
  createArtifactStorageFromEnv,
  type ArtifactStorageAdapter,
  type ArtifactStorageMode
} from './storage/artifactStorage.js';

export interface BuildAppOptions {
  dbMode?: 'postgres' | 'sqlite';
  dataDir?: string;
  connectionString?: string;
  jwtSecret?: string;
  paymentWebhookSecret?: string;
  staffDbMode?: 'postgres' | 'sqlite';
  staffDataDir?: string;
  staffConnectionString?: string;
  staffJwtSecret?: string;
  totpEncryptionKey?: string;
  corsOrigins?: string[];
  publicVerifyBaseUrl?: string;
  rateLimitMax?: number;
  authRateLimitMax?: number;
  scannerRateLimitMax?: number;
  verifyRateLimitMax?: number;
  enforceStaff2fa?: boolean;
  emailService?: EmailService;
  artifactStorage?: ArtifactStorageAdapter;
  storageMode?: ArtifactStorageMode;
  storageLocalDir?: string;
  paymentProvider?: PaymentProviderService;
  logger?: boolean | Record<string, unknown>;
}

export interface BuiltApp {
  app: FastifyInstance;
  db: DatabaseAdapter;
  staffDb: StaffDatabaseAdapter;
  emailService: EmailService;
  artifactStorage: ArtifactStorageAdapter;
  paymentProvider: PaymentProviderService;
}

const DEFAULT_DEV_JWT_SECRET = 'isohaccp-deterministic-compiler-dev-secret-2026';
const DEFAULT_DEV_STAFF_JWT_SECRET = 'isohaccp-internal-staff-control-plane-secret-2026';

const DEFAULT_DEV_CORS_ORIGINS = [
  'http://127.0.0.1:5173',
  'http://localhost:5173',
  'http://127.0.0.1:5174',
  'http://localhost:5174',
  'tauri://localhost',
  'http://tauri.localhost'
];

function resolveAllowedCorsOrigins(explicit?: string[]): Set<string> {
  if (explicit && explicit.length > 0) {
    return new Set(explicit.map((s) => s.trim().replace(/\/+$/, '')).filter(Boolean));
  }
  const envRaw = process.env.CORS_ORIGINS;
  const fromEnv = envRaw
    ? envRaw
        .split(',')
        .map((s) => s.trim().replace(/\/+$/, ''))
        .filter(Boolean)
    : [];

  if (process.env.NODE_ENV === 'production') {
    return new Set(fromEnv);
  }
  return new Set([...DEFAULT_DEV_CORS_ORIGINS, ...fromEnv]);
}

export async function buildApp(opts: BuildAppOptions = {}): Promise<BuiltApp> {
  const dbMode = opts.dbMode ?? (process.env.DB_MODE === 'sqlite' ? 'sqlite' : 'postgres');
  const staffDbMode = opts.staffDbMode ?? (process.env.STAFF_DB_MODE === 'sqlite' ? 'sqlite' : dbMode);

  const configuredSecret = opts.jwtSecret || process.env.JWT_SECRET;
  if (process.env.NODE_ENV === 'production' && (!configuredSecret || configuredSecret.length < 32)) {
    throw new Error('CRITICAL: Production ortaminda en az 32 karakterli JWT_SECRET zorunludur.');
  }
  const jwtSecret = configuredSecret || DEFAULT_DEV_JWT_SECRET;

  const configuredStaffSecret = opts.staffJwtSecret || process.env.STAFF_JWT_SECRET;
  if (
    process.env.NODE_ENV === 'production' &&
    (!configuredStaffSecret || configuredStaffSecret.length < 32 || configuredStaffSecret === jwtSecret)
  ) {
    throw new Error(
      'CRITICAL: Production ortaminda JWT_SECRET degerinden farkli ve en az 32 karakterli STAFF_JWT_SECRET zorunludur.'
    );
  }
  const staffJwtSecret = configuredStaffSecret || DEFAULT_DEV_STAFF_JWT_SECRET;

  const configuredTotpKey = (opts.totpEncryptionKey || process.env.TOTP_ENCRYPTION_KEY || '').trim();
  if (
    process.env.NODE_ENV === 'production' &&
    (!configuredTotpKey ||
      configuredTotpKey.length < 32 ||
      configuredTotpKey === jwtSecret ||
      configuredTotpKey === staffJwtSecret)
  ) {
    throw new Error(
      'CRITICAL: Production ortaminda JWT_SECRET ve STAFF_JWT_SECRET degerlerinden farkli ve en az 32 karakterli TOTP_ENCRYPTION_KEY zorunludur.'
    );
  }

  const publicVerifyBaseUrl = (
    opts.publicVerifyBaseUrl ||
    process.env.PUBLIC_VERIFY_BASE_URL ||
    (process.env.NODE_ENV === 'production' ? 'https://verify.isohaccp.com' : 'http://127.0.0.1:5173')
  ).replace(/\/+$/, '');

  const db: DatabaseAdapter =
    dbMode === 'sqlite'
      ? new SqliteDatabaseAdapter(opts.dataDir || ':memory:')
      : new PostgresDatabaseAdapter({
          connectionString: opts.connectionString,
          dataDir: opts.dataDir
        });

  const staffDb = new StaffDatabaseAdapter({
    mode: staffDbMode,
    connectionString: opts.staffConnectionString,
    dataDir: opts.staffDataDir ?? (staffDbMode === 'sqlite' ? ':memory:' : 'memory://')
  });

  const emailService = opts.emailService ?? new EmailService();
  const artifactStorage =
    opts.artifactStorage ??
    createArtifactStorageFromEnv({ mode: opts.storageMode, localDir: opts.storageLocalDir });
  const paymentProvider = opts.paymentProvider ?? createPaymentProviderFromEnv();

  await db.init();
  await staffDb.init();

  const pinoRedactPaths = [
    'req.headers.authorization',
    'req.headers.cookie',
    'req.headers["x-api-key"]',
    'req.body.password',
    'req.body.currentPassword',
    'req.body.newPassword',
    'req.body.token',
    'res.headers["set-cookie"]'
  ];
  const resolvedLogger =
    opts.logger === true
      ? { level: process.env.LOG_LEVEL || 'info', redact: { paths: pinoRedactPaths, censor: '[REDACTED]' } }
      : typeof opts.logger === 'object' && opts.logger !== null
        ? { ...opts.logger, redact: { paths: pinoRedactPaths, censor: '[REDACTED]' } }
        : process.env.NODE_ENV === 'production' && opts.logger === undefined
          ? { level: process.env.LOG_LEVEL || 'info', redact: { paths: pinoRedactPaths, censor: '[REDACTED]' } }
          : false;

  const app = Fastify({
    logger: resolvedLogger,
    bodyLimit: 25 * 1024 * 1024,
    trustProxy: process.env.NODE_ENV === 'production'
  });

  app.setErrorHandler((err, request, reply) => {
    const fastifyErr = err as { statusCode?: number; code?: string; message?: string };
    const statusCode =
      typeof fastifyErr.statusCode === 'number' && fastifyErr.statusCode >= 400 && fastifyErr.statusCode < 600
        ? fastifyErr.statusCode
        : 500;
    request.log.error({ err: { message: fastifyErr.message, code: fastifyErr.code, statusCode }, requestId: request.id }, 'Unhandled route error');
    const safeMessage =
      statusCode >= 500 && process.env.NODE_ENV === 'production'
        ? 'Sunucu ic hatasi olustu. Lutfen destek ekibine requestId ile basvurun.'
        : fastifyErr.message || 'Beklenmeyen sunucu hatasi.';
    return reply.status(statusCode).send({
      error: safeMessage,
      code: fastifyErr.code || (statusCode >= 500 ? 'INTERNAL_SERVER_ERROR' : 'REQUEST_ERROR'),
      requestId: request.id
    });
  });

  await app.register(cookie);

  await app.register(helmet, {
    global: true,
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'none'"],
        frameAncestors: ["'none'"]
      }
    },
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    frameguard: { action: 'deny' },
    hsts: process.env.NODE_ENV === 'production'
  });

  const globalMax = opts.rateLimitMax ?? Number(process.env.RATE_LIMIT_MAX || 300);
  const authRateLimitMax = opts.authRateLimitMax ?? Number(process.env.AUTH_RATE_LIMIT_MAX || 25);
  const enforceStaff2fa = opts.enforceStaff2fa ?? process.env.ENFORCE_STAFF_2FA === 'true';

  await app.register(rateLimit, {
    global: true,
    max: globalMax,
    timeWindow: '1 minute',
    addHeadersOnExceeding: {
      'x-ratelimit-limit': true,
      'x-ratelimit-remaining': true,
      'x-ratelimit-reset': true
    },
    addHeaders: {
      'x-ratelimit-limit': true,
      'x-ratelimit-remaining': true,
      'x-ratelimit-reset': true,
      'retry-after': true
    }
  });

  const allowedOrigins = resolveAllowedCorsOrigins(opts.corsOrigins);
  await app.register(cors, {
    origin: (origin, cb) => {
      if (!origin) {
        cb(null, true);
        return;
      }
      const normalized = origin.trim().replace(/\/+$/, '');
      if (allowedOrigins.has(normalized)) {
        cb(null, true);
      } else {
        cb(null, false);
      }
    },
    credentials: true,
    exposedHeaders: ['X-Document-Sha256', 'Content-Disposition']
  });

  await app.register(multipart, {
    limits: {
      fileSize: 25 * 1024 * 1024,
      files: 1
    }
  });

  app.addHook('onClose', async () => {
    await Promise.all([db.close(), staffDb.close()]);
  });

  app.get('/api/v1/health', async () => {
    const activePack = await getActiveRulePackMetadata(staffDb);
    return {
      status: 'ok',
      engine: db.engineName,
      staffEngine: staffDb.engineName,
      emailMode: emailService.mode,
      storageMode: artifactStorage.mode,
      paymentMode: paymentProvider.mode,
      publicVerifyBaseUrl,
      ruleCount: activePack.ruleCount,
      rulePackVersion: activePack.version,
      rulePackSha256: activePack.sha256,
      rulePackRevisionCount: activePack.revisionCount
    };
  });

  const requireAuth = createRequireAuth(jwtSecret, db);

  await registerScannerRoutes(app, { scannerRateLimitMax: opts.scannerRateLimitMax });
  await registerAuthRoutes(app, {
    db,
    jwtSecret,
    requireAuth,
    emailService,
    publicAppBaseUrl: publicVerifyBaseUrl,
    authRateLimitMax
  });
  await registerTeamRoutes(app, {
    db,
    requireAuth,
    emailService,
    publicAppBaseUrl: publicVerifyBaseUrl
  });
  await registerBillingRoutes(app, {
    db,
    jwtSecret,
    paymentWebhookSecret: opts.paymentWebhookSecret ?? process.env.PAYMENT_WEBHOOK_SECRET,
    paymentProvider,
    publicAppBaseUrl: publicVerifyBaseUrl,
    requireAuth,
    emailService
  });
  await registerClientsRoutes(app, { db, requireAuth });
  await registerCompilerRoutes(app, { db, staffDb, requireAuth, artifactStorage });
  await registerLegalRoutes(app, { db, staffDb, emailService, requireAuth, publicVerifyBaseUrl, artifactStorage });
  await registerEnterpriseRoutes(app, { db, staffDb, requireAuth, emailService, publicVerifyBaseUrl });
  await registerLedgerRoutes(app, { db, requireAuth });
  await registerPublicVerifyRoutes(app, { db, verifyRateLimitMax: opts.verifyRateLimitMax });
  await registerStaffRoutes(app, {
    customerDb: db,
    staffDb,
    staffJwtSecret,
    totpEncryptionKey: configuredTotpKey || undefined,
    authRateLimitMax,
    enforceStaff2fa,
    emailService,
    publicVerifyBaseUrl
  });

  return { app, db, staffDb, emailService, artifactStorage, paymentProvider };
}
