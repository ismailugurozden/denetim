import { resolve } from 'node:path';
import { buildApp } from './app.js';
import type { ArtifactStorageMode } from './storage/artifactStorage.js';

async function main(): Promise<void> {
  const port = Number(process.env.PORT || 3001);
  const host = process.env.HOST || '127.0.0.1';
  const dbMode = process.env.DB_MODE === 'sqlite' ? 'sqlite' : 'postgres';
  const staffDbMode = process.env.STAFF_DB_MODE === 'sqlite' ? 'sqlite' : dbMode;
  const storageMode = (process.env.STORAGE_MODE || 'db') as ArtifactStorageMode;

  const dataDir =
    process.env.DATA_DIR ||
    (dbMode === 'sqlite'
      ? resolve(process.cwd(), 'data/isohaccp-customer.sqlite')
      : resolve(process.cwd(), 'data/customer-pglite'));

  const staffDataDir =
    process.env.STAFF_DATA_DIR ||
    (staffDbMode === 'sqlite'
      ? resolve(process.cwd(), 'data/isohaccp-staff.sqlite')
      : resolve(process.cwd(), 'data/staff-pglite'));

  const { app, db, staffDb } = await buildApp({
    dbMode,
    dataDir,
    connectionString: process.env.DATABASE_URL,
    jwtSecret: process.env.JWT_SECRET,
    paymentWebhookSecret: process.env.PAYMENT_WEBHOOK_SECRET,
    staffDbMode,
    staffDataDir,
    staffConnectionString: process.env.STAFF_DATABASE_URL,
    staffJwtSecret: process.env.STAFF_JWT_SECRET,
    totpEncryptionKey: process.env.TOTP_ENCRYPTION_KEY,
    publicVerifyBaseUrl: process.env.PUBLIC_VERIFY_BASE_URL,
    rateLimitMax: process.env.RATE_LIMIT_MAX ? Number(process.env.RATE_LIMIT_MAX) : undefined,
    authRateLimitMax: process.env.AUTH_RATE_LIMIT_MAX ? Number(process.env.AUTH_RATE_LIMIT_MAX) : undefined,
    scannerRateLimitMax: process.env.SCANNER_RATE_LIMIT_MAX
      ? Number(process.env.SCANNER_RATE_LIMIT_MAX)
      : undefined,
    verifyRateLimitMax: process.env.VERIFY_RATE_LIMIT_MAX ? Number(process.env.VERIFY_RATE_LIMIT_MAX) : undefined,
    enforceStaff2fa: process.env.ENFORCE_STAFF_2FA === 'true',
    storageMode,
    storageLocalDir: process.env.STORAGE_LOCAL_DIR,
    logger: true
  });

  const shutdown = async (signal: string) => {
    app.log.info(`Shutting down gracefully on ${signal}...`);
    await app.close();
    process.exit(0);
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));

  await app.listen({ port, host });
  app.log.info(
    `Compliance Compiler Backend listening on http://${host}:${port} (customerDb=${db.engineName}, staffDb=${staffDb.engineName})`
  );
}

main().catch((err) => {
  console.error('Fatal backend startup error:', err);
  process.exit(1);
});
