// PNG helpers: write a real DPI value into the PNG pHYs chunk.

import { crc32 } from './zip.js';

const PNG_SIG = [137, 80, 78, 71, 13, 10, 26, 10];

function u32(b, o) {
  return ((b[o] << 24) | (b[o + 1] << 16) | (b[o + 2] << 8) | b[o + 3]) >>> 0;
}

function putU32(arr, o, v) {
  const n = v >>> 0;
  arr[o] = (n >>> 24) & 255;
  arr[o + 1] = (n >>> 16) & 255;
  arr[o + 2] = (n >>> 8) & 255;
  arr[o + 3] = n & 255;
}

function typeStr(b, o) {
  return String.fromCharCode(b[o], b[o + 1], b[o + 2], b[o + 3]);
}

function isPng(b) {
  return b.length > 33 && PNG_SIG.every((v, i) => b[i] === v);
}

function pngPixelsPerMetre(dpi) {
  return Math.max(1, Math.round((Number(dpi) || 300) * 39.3701));
}

// Write DPI into the pHYs chunk. Adds the chunk after IHDR when the file has none.
export function setPngDpi(input, dpi) {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
  if (!isPng(bytes)) return bytes;
  const ppm = pngPixelsPerMetre(dpi);
  const data = new Uint8Array(9);
  putU32(data, 0, ppm);
  putU32(data, 4, ppm);
  data[8] = 1; // unit: metre

  let o = 8;
  let physAt = -1;
  let afterIhdr = -1;
  while (o + 12 <= bytes.length) {
    const len = u32(bytes, o);
    const type = typeStr(bytes, o + 4);
    if (type === 'IHDR') afterIhdr = o + 12 + len;
    else if (type === 'pHYs') { physAt = o; break; }
    else if (type === 'IEND') break;
    o += 12 + len;
  }

  if (physAt >= 0) {
    const out = bytes.slice();
    out.set(data, physAt + 8);
    putU32(out, physAt + 8 + 9, crc32(out.subarray(physAt + 4, physAt + 8 + 9)));
    return out;
  }
  if (afterIhdr < 0) return bytes;

  const chunk = new Uint8Array(12 + 9);
  putU32(chunk, 0, 9);
  chunk[4] = 0x70; chunk[5] = 0x48; chunk[6] = 0x59; chunk[7] = 0x73; // "pHYs"
  chunk.set(data, 8);
  putU32(chunk, 17, crc32(chunk.subarray(4, 17)));

  const out = new Uint8Array(bytes.length + chunk.length);
  out.set(bytes.subarray(0, afterIhdr), 0);
  out.set(chunk, afterIhdr);
  out.set(bytes.subarray(afterIhdr), afterIhdr + chunk.length);
  return out;
}
