/**
 * Deterministic PKZIP timestamp normalization for OOXML (.docx) archives.
 *
 * Rewrites MS-DOS modification time and date fields across both Central Directory
 * File Headers (signature 0x02014b50) and Local File Headers (signature 0x04034b50)
 * so that identical document payloads compiled at different wall-clock times yield
 * byte-identical ZIP/DOCX buffers.
 */

const LOCAL_FILE_HEADER_SIG = 0x04034b50;
const CENTRAL_DIR_HEADER_SIG = 0x02014b50;
const EOCD_SIGNATURE = 0x06054b50;
const MIN_EOCD_SIZE = 22;
const MAX_ZIP_COMMENT_BYTES = 65535;

/**
 * Converts a UTC ISO-8601 timestamp string into packed MS-DOS 16-bit time and date.
 */
function encodeDosDateTimeUtc(utcIsoTimestamp: string): { dosTime: number; dosDate: number } {
  const parsed = new Date(utcIsoTimestamp);
  if (Number.isNaN(parsed.getTime())) {
    throw new Error(`Invalid UTC ISO timestamp for ZIP normalization: "${utcIsoTimestamp}"`);
  }

  // DOS time/date supports years 1980..2107. Clamp deterministically.
  const year = Math.max(1980, Math.min(2107, parsed.getUTCFullYear()));
  const month = parsed.getUTCMonth() + 1; // 1..12
  const day = parsed.getUTCDate(); // 1..31
  const hours = parsed.getUTCHours(); // 0..23
  const minutes = parsed.getUTCMinutes(); // 0..59
  const secondsDiv2 = Math.floor(parsed.getUTCSeconds() / 2); // 0..29 (2-second resolution)

  const dosTime = ((hours & 0x1f) << 11) | ((minutes & 0x3f) << 5) | (secondsDiv2 & 0x1f);
  const dosDate = (((year - 1980) & 0x7f) << 9) | ((month & 0x0f) << 5) | (day & 0x1f);

  return { dosTime: dosTime >>> 0, dosDate: dosDate >>> 0 };
}

/**
 * Locates the End of Central Directory (EOCD) record offset in a PKZIP buffer.
 */
function findEocdOffset(buf: Buffer): number {
  if (buf.length < MIN_EOCD_SIZE) {
    throw new Error(`Buffer too small (${buf.length} bytes) to be a valid PKZIP archive.`);
  }

  const minOffset = Math.max(0, buf.length - MIN_EOCD_SIZE - MAX_ZIP_COMMENT_BYTES);
  for (let offset = buf.length - MIN_EOCD_SIZE; offset >= minOffset; offset--) {
    if (buf.readUInt32LE(offset) === EOCD_SIGNATURE) {
      const commentLen = buf.readUInt16LE(offset + 20);
      if (offset + MIN_EOCD_SIZE + commentLen === buf.length) {
        return offset;
      }
    }
  }

  throw new Error('PKZIP End of Central Directory (0x06054b50) signature not found.');
}

/**
 * Normalizes all ZIP entry timestamps in `zipBuffer` to the given `utcIsoTimestamp`.
 * Returns a new normalized Buffer without mutating the input Buffer.
 */
export function normalizeZipTimestamps(zipBuffer: Buffer, utcIsoTimestamp: string): Buffer {
  const { dosTime, dosDate } = encodeDosDateTimeUtc(utcIsoTimestamp);
  const dosTimeDate = (((dosDate & 0xffff) << 16) | (dosTime & 0xffff)) >>> 0;

  const out = Buffer.from(zipBuffer);
  const eocdOffset = findEocdOffset(out);

  const totalEntries = out.readUInt16LE(eocdOffset + 10);
  const cdSize = out.readUInt32LE(eocdOffset + 12);
  const cdOffset = out.readUInt32LE(eocdOffset + 16);

  if (cdOffset + cdSize > eocdOffset) {
    throw new Error('Invalid PKZIP Central Directory bounds.');
  }

  let cursor = cdOffset;
  for (let i = 0; i < totalEntries; i++) {
    if (cursor + 46 > eocdOffset) {
      throw new Error(`Truncated Central Directory entry at index ${i}.`);
    }

    const sig = out.readUInt32LE(cursor);
    if (sig !== CENTRAL_DIR_HEADER_SIG) {
      throw new Error(`Expected Central Directory signature 0x02014b50 at offset ${cursor}, got 0x${sig.toString(16)}.`);
    }

    // Central Directory File Header: time at +12..+13, date at +14..+15
    out.writeUInt32LE(dosTimeDate, cursor + 12);

    const fileNameLen = out.readUInt16LE(cursor + 28);
    const extraLen = out.readUInt16LE(cursor + 30);
    const commentLen = out.readUInt16LE(cursor + 32);
    const localHeaderOffset = out.readUInt32LE(cursor + 42);

    if (localHeaderOffset + 30 > cdOffset) {
      throw new Error(`Invalid Local File Header offset ${localHeaderOffset} for entry ${i}.`);
    }

    const localSig = out.readUInt32LE(localHeaderOffset);
    if (localSig !== LOCAL_FILE_HEADER_SIG) {
      throw new Error(
        `Expected Local File Header signature 0x04034b50 at offset ${localHeaderOffset}, got 0x${localSig.toString(16)}.`
      );
    }

    // Local File Header: time at +10..+11, date at +12..+13
    out.writeUInt32LE(dosTimeDate, localHeaderOffset + 10);

    cursor += 46 + fileNameLen + extraLen + commentLen;
  }

  return out;
}
