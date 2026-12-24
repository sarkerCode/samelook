// JPEG helpers: write a real DPI value into the JFIF header after canvas export.

// Patch the JFIF APP0 segment so Photoshop and stock sites see the right DPI.
// Returns a new Uint8Array. Adds a JFIF header if the file has none.
export function setJpegDpi(input, dpi) {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
  const d = Math.max(1, Math.min(65535, Math.round(Number(dpi) || 300)));
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return bytes;

  let i = 2;
  while (i + 4 <= bytes.length && bytes[i] === 0xff) {
    const marker = bytes[i + 1];
    if (marker === 0xda || marker === 0xd9) break; // start of scan or end of image
    const len = (bytes[i + 2] << 8) | bytes[i + 3];
    if (len < 2) break;
    // APP0 with "JFIF\0" identifier
    if (
      marker === 0xe0 && len >= 16 && bytes[i + 4] === 0x4a && bytes[i + 5] === 0x46 &&
      bytes[i + 6] === 0x49 && bytes[i + 7] === 0x46 && bytes[i + 8] === 0x00
    ) {
      const out = bytes.slice();
      out[i + 11] = 1; // units: dots per inch
      out[i + 12] = (d >> 8) & 0xff;
      out[i + 13] = d & 0xff;
      out[i + 14] = (d >> 8) & 0xff;
      out[i + 15] = d & 0xff;
      return out;
    }
    i += 2 + len;
  }

  // No JFIF header found: insert one right after SOI.
  const app0 = new Uint8Array([
    0xff, 0xe0, 0x00, 0x10,
    0x4a, 0x46, 0x49, 0x46, 0x00, // "JFIF\0"
    0x01, 0x01, // version 1.1
    0x01, // units: dots per inch
    (d >> 8) & 0xff, d & 0xff, // X density
    (d >> 8) & 0xff, d & 0xff, // Y density
    0x00, 0x00, // no thumbnail
  ]);
  const out = new Uint8Array(2 + app0.length + bytes.length - 2);
  out.set(bytes.subarray(0, 2), 0);
  out.set(app0, 2);
  out.set(bytes.subarray(2), 2 + app0.length);
  return out;
}
