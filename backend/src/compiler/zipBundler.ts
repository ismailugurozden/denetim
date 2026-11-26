import zlib from 'node:zlib';

const LOCAL_FILE_HEADER_SIG = 0x04034b50;
const CENTRAL_DIR_HEADER_SIG = 0x02014b50;
const EOCD_SIGNATURE = 0x06054b50;
const VERSION_MADE_BY = 0x0314; // UNIX + PKZIP 2.0
const VERSION_NEEDED = 20; // PKZIP 2.0
const UTF8_FLAG = 0x0800;
const METHOD_DEFLATE = 8;

const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function computeCrc32(buf: Buffer): number {
  const nativeCrc32 = (zlib as unknown as { crc32?: (data: Uint8Array) => number }).crc32;
  if (typeof nativeCrc32 === 'function') {
    return nativeCrc32(buf) >>> 0;
  }

  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc = CRC32_TABLE[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function encodeDosDateTimeUtc(utcIsoTimestamp: string): { dosTime: number; dosDate: number } {
  const parsed = new Date(utcIsoTimestamp);
  if (Number.isNaN(parsed.getTime())) {
    throw new Error(`Invalid UTC ISO timestamp for deterministic ZIP: "${utcIsoTimestamp}"`);
  }

  const year = Math.max(1980, Math.min(2107, parsed.getUTCFullYear()));
  const month = parsed.getUTCMonth() + 1;
  const day = parsed.getUTCDate();
  const hours = parsed.getUTCHours();
  const minutes = parsed.getUTCMinutes();
  const secondsDiv2 = Math.floor(parsed.getUTCSeconds() / 2);

  const dosTime = ((hours & 0x1f) << 11) | ((minutes & 0x3f) << 5) | (secondsDiv2 & 0x1f);
  const dosDate = (((year - 1980) & 0x7f) << 9) | ((month & 0x0f) << 5) | (day & 0x1f);

  return { dosTime: dosTime >>> 0, dosDate: dosDate >>> 0 };
}

/**
 * Pure Node PKZIP deterministic archive builder using zlib DEFLATE + CRC32.
 * Entries are sorted lexicographically by name and stamped with a fixed MS-DOS UTC timestamp
 * so identical inputs always produce byte-identical ZIP buffers.
 */
export function createDeterministicZip(
  entries: Array<{ name: string; data: Buffer }>,
  compiledAtUtc: string
): Buffer {
  const { dosTime, dosDate } = encodeDosDateTimeUtc(compiledAtUtc);

  const sortedEntries = [...entries]
    .map((entry) => ({
      name: entry.name.replace(/\\/g, '/'),
      data: entry.data
    }))
    .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));

  const localParts: Buffer[] = [];
  const centralDirParts: Buffer[] = [];
  let offset = 0;

  for (const entry of sortedEntries) {
    const nameBuf = Buffer.from(entry.name, 'utf8');
    const uncompressed = entry.data;
    const compressed = zlib.deflateRawSync(uncompressed, { level: 6 });
    const crc = computeCrc32(uncompressed);

    const localHeader = Buffer.allocUnsafe(30 + nameBuf.length);
    localHeader.writeUInt32LE(LOCAL_FILE_HEADER_SIG, 0);
    localHeader.writeUInt16LE(VERSION_NEEDED, 4);
    localHeader.writeUInt16LE(UTF8_FLAG, 6);
    localHeader.writeUInt16LE(METHOD_DEFLATE, 8);
    localHeader.writeUInt16LE(dosTime, 10);
    localHeader.writeUInt16LE(dosDate, 12);
    localHeader.writeUInt32LE(crc, 14);
    localHeader.writeUInt32LE(compressed.length, 18);
    localHeader.writeUInt32LE(uncompressed.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28); // extra field length
    nameBuf.copy(localHeader, 30);

    const localHeaderOffset = offset;
    localParts.push(localHeader, compressed);
    offset += localHeader.length + compressed.length;

    const centralHeader = Buffer.allocUnsafe(46 + nameBuf.length);
    centralHeader.writeUInt32LE(CENTRAL_DIR_HEADER_SIG, 0);
    centralHeader.writeUInt16LE(VERSION_MADE_BY, 4);
    centralHeader.writeUInt16LE(VERSION_NEEDED, 6);
    centralHeader.writeUInt16LE(UTF8_FLAG, 8);
    centralHeader.writeUInt16LE(METHOD_DEFLATE, 10);
    centralHeader.writeUInt16LE(dosTime, 12);
    centralHeader.writeUInt16LE(dosDate, 14);
    centralHeader.writeUInt32LE(crc, 16);
    centralHeader.writeUInt32LE(compressed.length, 20);
    centralHeader.writeUInt32LE(uncompressed.length, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30); // extra field length
    centralHeader.writeUInt16LE(0, 32); // file comment length
    centralHeader.writeUInt16LE(0, 34); // disk number start
    centralHeader.writeUInt16LE(0, 36); // internal file attributes
    centralHeader.writeUInt32LE((0o100644 << 16) >>> 0, 38); // external file attributes
    centralHeader.writeUInt32LE(localHeaderOffset, 42);
    nameBuf.copy(centralHeader, 46);

    centralDirParts.push(centralHeader);
  }

  const centralDirBuf = Buffer.concat(centralDirParts);
  const centralDirOffset = offset;

  const eocd = Buffer.allocUnsafe(22);
  eocd.writeUInt32LE(EOCD_SIGNATURE, 0);
  eocd.writeUInt16LE(0, 4); // disk number
  eocd.writeUInt16LE(0, 6); // start disk
  eocd.writeUInt16LE(sortedEntries.length, 8);
  eocd.writeUInt16LE(sortedEntries.length, 10);
  eocd.writeUInt32LE(centralDirBuf.length, 12);
  eocd.writeUInt32LE(centralDirOffset, 16);
  eocd.writeUInt16LE(0, 20); // comment length

  return Buffer.concat([...localParts, centralDirBuf, eocd]);
}
