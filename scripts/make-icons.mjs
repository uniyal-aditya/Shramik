import { deflateSync } from 'node:zlib';
import { writeFileSync, mkdirSync } from 'node:fs';

const NAVY = [23, 59, 101];
const NAVY_DARK = [13, 40, 84];
const GREEN = [23, 107, 58];
const GREEN_LIGHT = [60, 140, 88];
const SAFFRON = [233, 162, 59];
const WHITE = [255, 255, 255];

function crc32(buf) {
  let c = ~0;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return ~c >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function writePng(path, size, pixels) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  const raw = Buffer.alloc(size * (size * 4 + 1));
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0;
    for (let x = 0; x < size; x++) {
      const p = pixels[y * size + x];
      const offset = y * (size * 4 + 1) + 1 + x * 4;
      raw[offset] = p[0];
      raw[offset + 1] = p[1];
      raw[offset + 2] = p[2];
      raw[offset + 3] = p[3];
    }
  }
  const png = Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
  writeFileSync(path, png);
}

function render(size) {
  const px = new Array(size * size).fill(null).map(() => [...NAVY_DARK, 255]);
  const set = (x, y, color) => {
    if (x < 0 || y < 0 || x >= size || y >= size) return;
    px[y * size + x] = [...color, 255];
  };
  const rect = (x0, y0, x1, y1, color) => {
    for (let y = Math.round(y0); y < Math.round(y1); y++)
      for (let x = Math.round(x0); x < Math.round(x1); x++) set(x, y, color);
  };
  const circle = (cx, cy, r, color) => {
    for (let y = Math.round(cy - r); y <= cy + r; y++)
      for (let x = Math.round(cx - r); x <= cx + r; x++) {
        const dx = x - cx;
        const dy = y - cy;
        if (dx * dx + dy * dy <= r * r) set(x, y, color);
      }
  };

  rect(0, 0, size, size, NAVY);
  // field
  rect(0, size * 0.72, size, size, GREEN);
  for (let i = 0; i < 4; i++) {
    rect(size * (0.06 + i * 0.24), size * 0.73, size * (0.06 + i * 0.24) + size * 0.16, size, GREEN_LIGHT);
  }
  // sun
  circle(size * 0.79, size * 0.2, size * 0.075, SAFFRON);
  // tractor body
  rect(size * 0.2, size * 0.47, size * 0.66, size * 0.63, WHITE);
  rect(size * 0.46, size * 0.33, size * 0.68, size * 0.49, WHITE);
  rect(size * 0.51, size * 0.38, size * 0.63, size * 0.48, NAVY);
  rect(size * 0.24, size * 0.4, size * 0.28, size * 0.48, WHITE);
  // wheels
  circle(size * 0.31, size * 0.68, size * 0.115, WHITE);
  circle(size * 0.31, size * 0.68, size * 0.055, NAVY_DARK);
  circle(size * 0.66, size * 0.7, size * 0.085, WHITE);
  circle(size * 0.66, size * 0.7, size * 0.04, NAVY_DARK);

  return px;
}

mkdirSync('public/icons', { recursive: true });
for (const size of [180, 192, 512]) {
  writePng(`public/icons/icon-${size}.png`, size, render(size));
  console.log(`wrote public/icons/icon-${size}.png`);
}
