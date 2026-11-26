export interface DecodedBrandLogo {
  bytes: Buffer;
  type: 'png' | 'jpg';
}

const MAX_LOGO_BYTES = 512 * 1024;

/**
 * Safely decodes an optional base64 / Data-URI brand logo (PNG or JPEG <= 512 KB).
 * Returns null cleanly on empty or malformed payloads without throwing.
 */
export function decodeBrandLogo(raw?: string | null): DecodedBrandLogo | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const base64Body = trimmed.replace(/^data:image\/(?:png|jpeg|jpg);base64,/i, '').replace(/\s+/g, '');
  if (!base64Body || base64Body.length > 720_000) return null;

  let buf: Buffer;
  try {
    buf = Buffer.from(base64Body, 'base64');
  } catch {
    return null;
  }

  if (buf.byteLength < 12 || buf.byteLength > MAX_LOGO_BYTES) {
    return null;
  }

  const isPng = buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
  if (isPng) {
    return { bytes: buf, type: 'png' };
  }

  const isJpg = buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  if (isJpg) {
    return { bytes: buf, type: 'jpg' };
  }

  return null;
}
