import { createHash, createHmac, randomUUID } from 'node:crypto';
import { promises as fs } from 'node:fs';
import path from 'node:path';

export type ArtifactStorageMode = 'db' | 'local' | 's3';

export interface PutArtifactParams {
  tenantId: string;
  sha256: string;
  extension: 'docx' | 'pdf';
  contentType: string;
  bytes: Buffer;
}

export interface GetArtifactParams {
  tenantId: string;
  sha256: string;
  extension: 'docx' | 'pdf';
}

export interface ArtifactStorageAdapter {
  readonly mode: ArtifactStorageMode;
  putObject(params: PutArtifactParams): Promise<string | null>;
  getObject(params: GetArtifactParams): Promise<Buffer | null>;
  deleteObject(params: GetArtifactParams): Promise<boolean>;
  purgeExpired?(maxAgeDays: number): Promise<number>;
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SHA256_REGEX = /^[a-f0-9]{64}$/i;

function assertSafeKeyParts(tenantId: string, sha256: string, extension: string): {
  tenant: string;
  digest: string;
  ext: 'docx' | 'pdf';
  objectKey: string;
} {
  const tenant = tenantId.trim().toLowerCase();
  const digest = sha256.trim().toLowerCase();
  if (!UUID_REGEX.test(tenant)) {
    throw new Error('Gecersiz storage tenantId formati.');
  }
  if (!SHA256_REGEX.test(digest)) {
    throw new Error('Gecersiz storage SHA-256 digest formati.');
  }
  if (extension !== 'docx' && extension !== 'pdf') {
    throw new Error('Yalnizca docx veya pdf nesneleri saklanabilir.');
  }
  return {
    tenant,
    digest,
    ext: extension,
    objectKey: `${tenant}/${digest}.${extension}`
  };
}

function verifyBufferIntegrity(bytes: Buffer, expectedSha256: string): void {
  const actual = createHash('sha256').update(bytes).digest('hex');
  if (actual !== expectedSha256.toLowerCase()) {
    throw Object.assign(
      new Error(`STORAGE_INTEGRITY_MISMATCH: beklenen=${expectedSha256}, okunan=${actual}`),
      { code: 'STORAGE_INTEGRITY_MISMATCH' }
    );
  }
}

/**
 * Default zero-config adapter: keeps binary artifacts inline in PostgreSQL/SQLite BYTEA.
 */
export class DbInlineStorageAdapter implements ArtifactStorageAdapter {
  public readonly mode: ArtifactStorageMode = 'db';

  async putObject(): Promise<string | null> {
    return null;
  }

  async getObject(): Promise<Buffer | null> {
    return null;
  }

  async deleteObject(): Promise<boolean> {
    return false;
  }
}

/**
 * Content-addressed local disk / PVC artifact store (<root>/<tenant>/<sha256>.<ext>)
 * with atomic writes, traversal guards, SHA-256 verification, and retention purging.
 */
export class LocalFilesystemStorageAdapter implements ArtifactStorageAdapter {
  public readonly mode: ArtifactStorageMode = 'local';
  private readonly rootDir: string;

  constructor(rootDir: string) {
    this.rootDir = path.resolve(rootDir);
  }

  private resolveSafePath(tenantId: string, sha256: string, extension: 'docx' | 'pdf'): {
    fullPath: string;
    objectKey: string;
    digest: string;
  } {
    const safe = assertSafeKeyParts(tenantId, sha256, extension);
    const fullPath = path.resolve(this.rootDir, safe.tenant, `${safe.digest}.${safe.ext}`);
    const rel = path.relative(this.rootDir, fullPath);
    if (rel.startsWith('..') || path.isAbsolute(rel)) {
      throw new Error('Path traversal attempt blocked in LocalFilesystemStorageAdapter.');
    }
    return { fullPath, objectKey: safe.objectKey, digest: safe.digest };
  }

  async putObject(params: PutArtifactParams): Promise<string> {
    const { fullPath, objectKey, digest } = this.resolveSafePath(
      params.tenantId,
      params.sha256,
      params.extension
    );
    verifyBufferIntegrity(params.bytes, digest);
    await fs.mkdir(path.dirname(fullPath), { recursive: true });
    const tmpPath = `${fullPath}.${process.pid}.${randomUUID()}.tmp`;
    await fs.writeFile(tmpPath, params.bytes);
    await fs.rename(tmpPath, fullPath);
    return objectKey;
  }

  async getObject(params: GetArtifactParams): Promise<Buffer | null> {
    const { fullPath, digest } = this.resolveSafePath(
      params.tenantId,
      params.sha256,
      params.extension
    );
    try {
      const bytes = await fs.readFile(fullPath);
      verifyBufferIntegrity(bytes, digest);
      return bytes;
    } catch (err) {
      if ((err as NodeJS.ErrnoException)?.code === 'ENOENT') {
        return null;
      }
      throw err;
    }
  }

  async deleteObject(params: GetArtifactParams): Promise<boolean> {
    const { fullPath } = this.resolveSafePath(params.tenantId, params.sha256, params.extension);
    try {
      await fs.unlink(fullPath);
      return true;
    } catch (err) {
      if ((err as NodeJS.ErrnoException)?.code === 'ENOENT') {
        return false;
      }
      throw err;
    }
  }

  async purgeExpired(maxAgeDays: number): Promise<number> {
    if (maxAgeDays <= 0) return 0;
    const cutoffMs = Date.now() - maxAgeDays * 86_400_000;
    let deletedCount = 0;

    let tenantDirs: string[];
    try {
      tenantDirs = await fs.readdir(this.rootDir);
    } catch {
      return 0;
    }

    for (const tenantDir of tenantDirs) {
      const tenantPath = path.join(this.rootDir, tenantDir);
      const statDir = await fs.stat(tenantPath).catch(() => null);
      if (!statDir?.isDirectory()) continue;

      const entries = await fs.readdir(tenantPath).catch(() => [] as string[]);
      for (const file of entries) {
        if (!file.endsWith('.pdf') && !file.endsWith('.docx')) continue;
        const filePath = path.join(tenantPath, file);
        const st = await fs.stat(filePath).catch(() => null);
        if (st && st.isFile() && st.mtimeMs < cutoffMs) {
          await fs.unlink(filePath).catch(() => {});
          deletedCount += 1;
        }
      }
    }

    return deletedCount;
  }
}

export interface S3StorageConfig {
  endpoint: string;
  bucket: string;
  region: string;
  accessKeyId: string;
  secretAccessKey: string;
  forcePathStyle?: boolean;
}

function sha256Hex(data: Uint8Array | string): string {
  return createHash('sha256').update(data).digest('hex');
}

function hmacSha256(key: Buffer | string, data: string): Buffer {
  return createHmac('sha256', key).update(data, 'utf8').digest();
}

/**
 * Dependency-free S3-compatible (AWS S3 / Cloudflare R2 / MinIO) storage adapter
 * authenticated via AWS Signature Version 4 over Node 22 fetch.
 */
export class S3CompatibleStorageAdapter implements ArtifactStorageAdapter {
  public readonly mode: ArtifactStorageMode = 's3';
  private readonly cfg: S3StorageConfig;

  constructor(cfg: S3StorageConfig) {
    this.cfg = {
      ...cfg,
      endpoint: cfg.endpoint.replace(/\/+$/, ''),
      region: cfg.region || 'auto'
    };
  }

  private buildUrlAndSignedHeaders(
    method: 'GET' | 'PUT' | 'DELETE',
    objectKey: string,
    payloadSha256: string,
    contentType?: string
  ): { url: string; headers: Record<string, string> } {
    const baseUrl = new URL(this.cfg.endpoint);
    const forcePathStyle = this.cfg.forcePathStyle ?? true;
    const targetUrl = forcePathStyle
      ? new URL(`${this.cfg.endpoint}/${this.cfg.bucket}/${objectKey}`)
      : new URL(`${baseUrl.protocol}//${this.cfg.bucket}.${baseUrl.host}/${objectKey}`);

    const now = new Date();
    const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
    const dateStamp = amzDate.slice(0, 8);

    const headersToSign: Record<string, string> = {
      host: targetUrl.host,
      'x-amz-content-sha256': payloadSha256,
      'x-amz-date': amzDate
    };
    if (contentType) {
      headersToSign['content-type'] = contentType;
    }

    const sortedKeys = Object.keys(headersToSign).sort();
    const canonicalHeaders = sortedKeys.map((k) => `${k}:${headersToSign[k]}\n`).join('');
    const signedHeaders = sortedKeys.join(';');

    const canonicalRequest = [
      method,
      targetUrl.pathname,
      '',
      canonicalHeaders,
      signedHeaders,
      payloadSha256
    ].join('\n');

    const scope = `${dateStamp}/${this.cfg.region}/s3/aws4_request`;
    const stringToSign = ['AWS4-HMAC-SHA256', amzDate, scope, sha256Hex(canonicalRequest)].join('\n');

    const kDate = hmacSha256(`AWS4${this.cfg.secretAccessKey}`, dateStamp);
    const kRegion = hmacSha256(kDate, this.cfg.region);
    const kService = hmacSha256(kRegion, 's3');
    const kSigning = hmacSha256(kService, 'aws4_request');
    const signature = createHmac('sha256', kSigning).update(stringToSign, 'utf8').digest('hex');

    return {
      url: targetUrl.toString(),
      headers: {
        ...headersToSign,
        Authorization: `AWS4-HMAC-SHA256 Credential=${this.cfg.accessKeyId}/${scope}, SignedHeaders=${signedHeaders}, Signature=${signature}`
      }
    };
  }

  async putObject(params: PutArtifactParams): Promise<string> {
    const safe = assertSafeKeyParts(params.tenantId, params.sha256, params.extension);
    verifyBufferIntegrity(params.bytes, safe.digest);
    const { url, headers } = this.buildUrlAndSignedHeaders(
      'PUT',
      safe.objectKey,
      safe.digest,
      params.contentType
    );
    const resp = await fetch(url, {
      method: 'PUT',
      headers,
      body: new Uint8Array(params.bytes),
      signal: AbortSignal.timeout(30_000)
    });
    if (!resp.ok) {
      throw new Error(`S3 PUT error (${resp.status})`);
    }
    return safe.objectKey;
  }

  async getObject(params: GetArtifactParams): Promise<Buffer | null> {
    const safe = assertSafeKeyParts(params.tenantId, params.sha256, params.extension);
    const emptyHash = sha256Hex('');
    const { url, headers } = this.buildUrlAndSignedHeaders('GET', safe.objectKey, emptyHash);
    const resp = await fetch(url, { method: 'GET', headers, signal: AbortSignal.timeout(30_000) });
    if (resp.status === 404) {
      return null;
    }
    if (!resp.ok) {
      throw new Error(`S3 GET error (${resp.status})`);
    }
    const buf = Buffer.from(await resp.arrayBuffer());
    verifyBufferIntegrity(buf, safe.digest);
    return buf;
  }

  async deleteObject(params: GetArtifactParams): Promise<boolean> {
    const safe = assertSafeKeyParts(params.tenantId, params.sha256, params.extension);
    const emptyHash = sha256Hex('');
    const { url, headers } = this.buildUrlAndSignedHeaders('DELETE', safe.objectKey, emptyHash);
    const resp = await fetch(url, { method: 'DELETE', headers, signal: AbortSignal.timeout(30_000) });
    return resp.ok;
  }
}

export interface ArtifactStorageEnvOptions {
  mode?: ArtifactStorageMode;
  localDir?: string;
}

export function createArtifactStorageFromEnv(opts: ArtifactStorageEnvOptions = {}): ArtifactStorageAdapter {
  const mode = (opts.mode ||
    (process.env.STORAGE_MODE as ArtifactStorageMode | undefined) ||
    'db') as ArtifactStorageMode;

  if (mode === 'local') {
    const localDir =
      opts.localDir || process.env.STORAGE_LOCAL_DIR || path.resolve(process.cwd(), 'data/artifacts');
    return new LocalFilesystemStorageAdapter(localDir);
  }

  if (mode === 's3') {
    const endpoint = process.env.S3_ENDPOINT?.trim() || '';
    const bucket = process.env.S3_BUCKET?.trim() || '';
    const accessKeyId = process.env.S3_ACCESS_KEY_ID?.trim() || '';
    const secretAccessKey = process.env.S3_SECRET_ACCESS_KEY?.trim() || '';
    const region = process.env.S3_REGION?.trim() || 'auto';

    if (!endpoint || !bucket || !accessKeyId || !secretAccessKey) {
      throw new Error(
        'CRITICAL: STORAGE_MODE=s3 secildiginde S3_ENDPOINT, S3_BUCKET, S3_ACCESS_KEY_ID ve S3_SECRET_ACCESS_KEY zorunludur.'
      );
    }

    return new S3CompatibleStorageAdapter({
      endpoint,
      bucket,
      region,
      accessKeyId,
      secretAccessKey,
      forcePathStyle: process.env.S3_FORCE_PATH_STYLE !== 'false'
    });
  }

  return new DbInlineStorageAdapter();
}
