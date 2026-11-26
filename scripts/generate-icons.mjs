import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const iconsDir = path.resolve(process.cwd(), 'src-tauri/icons');
fs.mkdirSync(iconsDir, { recursive: true });

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) {
      c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0);
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function makeRgbaPng(size) {
  const raw = Buffer.alloc(size * (1 + size * 4));
  for (let y = 0; y < size; y++) {
    const rowStart = y * (1 + size * 4);
    raw[rowStart] = 0;
    for (let x = 0; x < size; x++) {
      const px = rowStart + 1 + x * 4;
      const border = x < 2 || y < 2 || x >= size - 2 || y >= size - 2;
      const shield =
        x >= size * 0.22 &&
        x <= size * 0.78 &&
        y >= size * 0.18 &&
        y <= size * 0.82 &&
        (y < size * 0.56 || Math.abs(x - size / 2) <= (size * 0.82 - y) * 1.1);
      const checkRing =
        Math.hypot(x - size / 2, y - size / 2) <= size * 0.16 &&
        Math.hypot(x - size / 2, y - size / 2) >= size * 0.1;

      if (border) {
        raw[px] = 15; raw[px + 1] = 23; raw[px + 2] = 42; raw[px + 3] = 255;
      } else if (checkRing) {
        raw[px] = 249; raw[px + 1] = 115; raw[px + 2] = 22; raw[px + 3] = 255;
      } else if (shield) {
        raw[px] = 6; raw[px + 1] = 182; raw[px + 2] = 212; raw[px + 3] = 255;
      } else {
        raw[px] = 9; raw[px + 1] = 13; raw[px + 2] = 22; raw[px + 3] = 255;
      }
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  const idat = zlib.deflateSync(raw);
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', idat),
    pngChunk('IEND', Buffer.alloc(0))
  ]);
}

function makeIcoFromPng(pngBuf, size) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(1, 4);

  const entry = Buffer.alloc(16);
  entry[0] = size === 256 ? 0 : size;
  entry[1] = size === 256 ? 0 : size;
  entry[2] = 0;
  entry[3] = 0;
  entry.writeUInt16LE(1, 4);
  entry.writeUInt16LE(32, 6);
  entry.writeUInt32LE(pngBuf.length, 8);
  entry.writeUInt32LE(22, 12);

  return Buffer.concat([header, entry, pngBuf]);
}

const png32 = makeRgbaPng(32);
const png128 = makeRgbaPng(128);
const ico = makeIcoFromPng(png32, 32);

fs.writeFileSync(path.join(iconsDir, '32x32.png'), png32);
fs.writeFileSync(path.join(iconsDir, '128x128.png'), png128);
fs.writeFileSync(path.join(iconsDir, 'icon.ico'), ico);
console.log('Generated deterministic Tauri icons in src-tauri/icons');
