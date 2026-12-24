// Seamless tile patterns: vector SVG drawn in a 1000 x 1000 tile.
// Shapes that can cross a tile edge are also drawn at the wrapped copy on the other side,
// so the tile repeats with no visible seam.

import { mulberry32, clamp, mix, luminance } from './util.js';
import { TILE_TYPES, TILE_DRAWERS } from './tiles.js';

export const PATTERN_TYPES = [
  { id: 'geo', label: 'Geometric tile', group: 'Classic' },
  { id: 'wave', label: 'Waves / curved stripes', group: 'Classic' },
  { id: 'dots', label: 'Dots and circles', group: 'Classic' },
  { id: 'organic', label: 'Organic blobs', group: 'Classic' },
  { id: 'line', label: 'Line art / basket weave', group: 'Classic' },
  ...TILE_TYPES,
];
export const PATTERN_TYPE_LABELS = Object.fromEntries(PATTERN_TYPES.map((t) => [t.id, t.label]));
export const PATTERN_TYPE_IDS = PATTERN_TYPES.map((t) => t.id);

// <option> list with one <optgroup> per pattern family.
export function patternTypeOptionsHTML() {
  const groups = new Map();
  for (const t of PATTERN_TYPES) {
    const g = t.group || 'Classic';
    if (!groups.has(g)) groups.set(g, []);
    groups.get(g).push(t);
  }
  return [...groups].map(([g, list]) =>
    `<optgroup label="${g}">` + list.map((t) => `<option value="${t.id}">${t.label}</option>`).join('') + '</optgroup>',
  ).join('');
}

export const PATTERN_BG_MODES = [
  { id: 'solid', label: 'Solid color' },
  { id: 'gradient', label: 'Soft radial gradient' },
  { id: 'none', label: 'No background (transparent PNG)' },
];
export const PATTERN_BG_LABELS = Object.fromEntries(PATTERN_BG_MODES.map((b) => [b.id, b.label]));

const T = 1000;
const f2 = (n) => Math.round(n * 100) / 100;

function paletteOf(pat) {
  const c = (pat && pat.colors) || {};
  const bg = c.bg || '#ffffff';
  const bgDark = luminance(bg) < 0.42;
  return {
    bg,
    bgGrad: mix(bg, c.accent || bg, 0.34),
    bgDark,
    c1: c.inner || bg,
    c2: c.outer || bg,
    c3: c.accent || bg,
    c4: c.text || (bgDark ? '#ffffff' : '#111111'),
  };
}

// Call draw(px, py) for the shape and for each wrapped copy that can touch the tile.
// bx / by = how far the shape reaches from its centre (used to skip copies far outside).
function makeWrap(out) {
  return function wrap(x, y, bx, by, draw) {
    for (let dx = -T; dx <= T; dx += T) {
      const px = x + dx;
      if (px + bx < 0 || px - bx > T) continue;
      for (let dy = -T; dy <= T; dy += T) {
        const py = y + dy;
        if (py + by < 0 || py - by > T) continue;
        draw(px, py);
      }
    }
  };
}

// ---------------------------------------------------------------------------
// 1. Geometric tile: diamonds on a grid with cut-out centres and corner dots.
// ---------------------------------------------------------------------------
function drawGeo(pat, pal, rng, sh, bgOn, out, wrap) {
  const n = clamp(Math.round(pat.count) || 6, 2, 14);
  const s = T / n;
  const sc = clamp(Number(pat.scale) || 1, 0.45, 1.6);
  const cols = [pal.c1, pal.c2, pal.c3, pal.c1, pal.c3, pal.c2];

  // Corner dots on the grid lines (they cross the edges and wrap).
  const dr = s * 0.085 * sc;
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const cx = i * s;
      const cy = j * s;
      wrap(cx, cy, dr, dr, (px, py) => {
        out.push(`<circle cx="${f2(px)}" cy="${f2(py)}" r="${f2(dr)}" fill="${pal.c4}"/>`);
      });
    }
  }

  // Diamonds in the cells, with a smaller contrasting diamond inside.
  const R = Math.min(s * 0.47 * sc, s * 0.72);
  const diamond = (r) => `M 0 ${f2(-r)} L ${f2(r)} 0 L 0 ${f2(r)} L ${f2(-r)} 0 Z`;
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const cx = (i + 0.5) * s;
      const cy = (j + 0.5) * s;
      const idx = (i + j * 2 + sh) % cols.length;
      const col = cols[idx];
      const inner = cols[(idx + 2) % cols.length];
      wrap(cx, cy, R, R, (px, py) => {
        out.push(`<path d="${diamond(R)}" transform="translate(${f2(px)} ${f2(py)})" fill="${col}"/>`);
        if (R > s * 0.16) {
          if (bgOn) out.push(`<path d="${diamond(R * 0.46)}" transform="translate(${f2(px)} ${f2(py)})" fill="${pal.bg}"/>`);
          out.push(`<path d="${diamond(R * 0.26)}" transform="translate(${f2(px)} ${f2(py)})" fill="${bgOn ? inner : pal.c4}"/>`);
        }
      });
    }
  }
}

// ---------------------------------------------------------------------------
// 2. Waves / curved stripes: smooth sinusoid ribbons that flow across the tile.
//    Each ribbon is periodic across the tile width and has wrapped copies above/below.
// ---------------------------------------------------------------------------
function drawWave(pat, pal, rng, sh, bgOn, out) {
  const n = clamp(Math.round(pat.count) || 6, 2, 14);
  const sc = clamp(Number(pat.scale) || 1, 0.45, 1.6);
  const k = clamp(Math.round(n / 2) + 1, 3, 8); // ribbons across the tile
  const m = Math.max(1, Math.round(n * 0.75)); // full waves per tile width
  const strip = T / k;
  const A = Math.min(strip * 0.34 * sc, strip * 0.46);
  const w = Math.min(strip * 0.44 * sc, strip * 0.66);
  const cols = [pal.c1, pal.c3, pal.c2, pal.c3];
  const samples = 56;

  const ribbon = (base, phase, thick) => {
    const top = [];
    const bot = [];
    for (let i = 0; i <= samples; i++) {
      const x = (i / samples) * T;
      const y = base + A * Math.sin((2 * Math.PI * m * x) / T + phase);
      top.push(`${f2(x)} ${f2(y - thick / 2)}`);
      bot.push(`${f2(x)} ${f2(y + thick / 2)}`);
    }
    bot.reverse();
    return `M ${top.join(' L ')} L ${bot.join(' L ')} Z`;
  };

  // Thin background-coloured line inside every other ribbon for a "curved stripe" look.
  for (let b = 0; b < k; b++) {
    const base = (b + 0.5) * strip;
    const phase = rng() * Math.PI * 2;
    const col = cols[(b + sh) % cols.length];
    const thick = w * (b % 2 === 0 ? 1 : 0.56);
    for (const dy of [-T, 0, T]) {
      out.push(`<path d="${ribbon(base + dy, phase, thick)}" fill="${col}"/>`);
    }
    if (bgOn && b % 2 === 0 && thick > strip * 0.2) {
      const lw = thick * 0.1;
      for (const dy of [-T, 0, T]) {
        out.push(`<path d="${ribbon(base + dy, phase, lw)}" fill="${pal.bg}" opacity="0.85"/>`);
      }
    }
  }
}

// ---------------------------------------------------------------------------
// 3. Dots and circles: polka rows with solid dots and ring dots, half-offset rows.
// ---------------------------------------------------------------------------
function drawDots(pat, pal, rng, sh, bgOn, out, wrap) {
  const n = clamp(Math.round(pat.count) || 6, 3, 14);
  const s = T / n;
  const sc = clamp(Number(pat.scale) || 1, 0.45, 1.6);
  const r = Math.min(s * 0.36 * sc, s * 0.48);
  const rowCols = [pal.c1, pal.c3, pal.c2];

  for (let j = 0; j < n; j++) {
    const off = (j % 2) * 0.5;
    const col = rowCols[(j + sh) % rowCols.length];
    for (let i = 0; i < n; i++) {
      const cx = (i + 0.5 + off) * s;
      const cy = (j + 0.5) * s;
      const ring = (i + j + sh) % 2 === 0;
      wrap(cx, cy, r, r, (px, py) => {
        if (ring) {
          const sw = r * 0.42;
          out.push(`<circle cx="${f2(px)}" cy="${f2(py)}" r="${f2(r - sw / 2)}" fill="none" stroke="${col}" stroke-width="${f2(sw)}"/>`);
          if (bgOn) out.push(`<circle cx="${f2(px)}" cy="${f2(py)}" r="${f2(r * 0.24)}" fill="${pal.c4}"/>`);
        } else {
          out.push(`<circle cx="${f2(px)}" cy="${f2(py)}" r="${f2(r)}" fill="${col}"/>`);
          if (bgOn && r > s * 0.2) out.push(`<circle cx="${f2(px - r * 0.28)}" cy="${f2(py - r * 0.28)}" r="${f2(r * 0.2)}" fill="${pal.bg}" opacity="0.55"/>`);
        }
      });
    }
  }
}

// ---------------------------------------------------------------------------
// 4. Organic blobs: terrazzo-like pebbles and dots scattered over the tile.
// ---------------------------------------------------------------------------
function pebble(r, rng, pts = 6) {
  const P = [];
  for (let k = 0; k < pts; k++) {
    const a = (k / pts) * Math.PI * 2 + (rng() - 0.5) * 0.3;
    const rr = r * (0.72 + rng() * 0.42);
    P.push([Math.cos(a) * rr, Math.sin(a) * rr]);
  }
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const m0 = mid(P[pts - 1], P[0]);
  let d = `M ${f2(m0[0])} ${f2(m0[1])}`;
  for (let k = 0; k < pts; k++) {
    const p = P[k];
    const m = mid(p, P[(k + 1) % pts]);
    d += ` Q ${f2(p[0])} ${f2(p[1])} ${f2(m[0])} ${f2(m[1])}`;
  }
  return d + ' Z';
}

function drawOrganic(pat, pal, rng, sh, bgOn, out, wrap) {
  const n = clamp(Math.round(pat.count) || 6, 2, 14);
  const s = T / n;
  const sc = clamp(Number(pat.scale) || 1, 0.45, 1.6);
  const cols = [pal.c1, pal.c2, pal.c3, pal.c1, pal.c2, pal.c4];

  // Small dots first, then big pebbles on top.
  const smallCount = Math.round(n * n * 0.7);
  const dr = s * 0.09 * sc;
  for (let k = 0; k < smallCount; k++) {
    const x = rng() * T;
    const y = rng() * T;
    const rr = dr * (0.6 + rng() * 0.8);
    const col = bgOn ? (k % 3 === 0 ? pal.c3 : pal.c4) : pal.c4;
    wrap(x, y, rr, rr, (px, py) => {
      out.push(`<circle cx="${f2(px)}" cy="${f2(py)}" r="${f2(rr)}" fill="${col}"/>`);
    });
  }

  const count = Math.round(n * n * 0.8);
  for (let k = 0; k < count; k++) {
    const x = (rng() * 0.94 + 0.03) * T;
    const y = (rng() * 0.94 + 0.03) * T;
    const r = Math.min(s * 0.46 * sc, s * 0.6) * (0.62 + rng() * 0.5);
    const col = cols[(k + sh) % cols.length];
    const rot = f2(rng() * 360);
    const d = pebble(r, rng, 5 + Math.floor(rng() * 2));
    wrap(x, y, r * 1.3, r * 1.3, (px, py) => {
      out.push(`<path d="${d}" transform="translate(${f2(px)} ${f2(py)}) rotate(${rot})" fill="${col}"/>`);
    });
  }
}

// ---------------------------------------------------------------------------
// 5. Line art / basket weave: blocks of rounded stripes in alternating directions.
//    Blocks fill the tile exactly, so edges always match the next copy.
// ---------------------------------------------------------------------------
function drawLine(pat, pal, rng, sh, bgOn, out) {
  const n = clamp(Math.round(pat.count) || 6, 2, 14);
  const sc = clamp(Number(pat.scale) || 1, 0.45, 1.6);
  const blocks = Math.max(2, Math.round(n / 2));
  const B = T / blocks;
  const gap = B * 0.055;
  const lanes = clamp(Math.round(2 + 2 * sc), 2, 8);
  const th = B / lanes;
  const arr = [pal.c1, pal.c2, pal.c3];
  const rx = Math.min(th * 0.24, B * 0.05);

  for (let bj = 0; bj < blocks; bj++) {
    for (let bi = 0; bi < blocks; bi++) {
      const idx = (bi + bj * 2 + sh) % 3;
      const colA = arr[idx];
      const colB = arr[(idx + 1) % 3];
      const dirH = (bi + bj) % 2 === 0;
      for (let k = 0; k < lanes; k++) {
        const col = k % 2 === 0 ? colA : colB;
        if (dirH) {
          out.push(`<rect x="${f2(bi * B + gap / 2)}" y="${f2(bj * B + k * th + gap / 2)}" width="${f2(B - gap)}" height="${f2(th - gap)}" rx="${f2(rx)}" fill="${col}"/>`);
        } else {
          out.push(`<rect x="${f2(bi * B + k * th + gap / 2)}" y="${f2(bj * B + gap / 2)}" width="${f2(th - gap)}" height="${f2(B - gap)}" rx="${f2(rx)}" fill="${col}"/>`);
        }
      }
    }
  }
}

// idSuffix keeps gradient ids unique when several tiles share one SVG.
function buildPattern(pat, idSuffix = '') {
  const p = pat || {};
  const pal = paletteOf(p);
  const seed = (Number(p.seed) >>> 0) || 1;
  const rng = mulberry32((seed ^ 0x9e3779b9) >>> 0 || 1);
  const sh = Math.floor(rng() * 12);
  const type = PATTERN_TYPE_IDS.includes(p.type) ? p.type : PATTERN_TYPE_IDS[0];
  const bgMode = PATTERN_BG_LABELS[p.bgMode] ? p.bgMode : 'solid';
  const bgOn = bgMode !== 'none';

  let defs = '';
  let bgSvg = '';
  if (bgMode === 'gradient') {
    const gid = `seTileBg${idSuffix ? '_' + idSuffix : ''}`;
    defs = `<radialGradient id="${gid}" cx="50%" cy="50%" r="71%"><stop offset="0" stop-color="${pal.bg}"/><stop offset="1" stop-color="${pal.bgGrad}"/></radialGradient>`;
    bgSvg = `<rect x="0" y="0" width="${T}" height="${T}" fill="url(#${gid})"/>`;
  } else if (bgMode === 'solid') {
    bgSvg = `<rect x="0" y="0" width="${T}" height="${T}" fill="${pal.bg}"/>`;
  }

  const out = [];
  const wrap = makeWrap(out);
  const extra = TILE_DRAWERS[type];
  if (extra) extra(p, pal, rng, sh, bgOn, out, wrap);
  else if (type === 'wave') drawWave(p, pal, rng, sh, bgOn, out);
  else if (type === 'dots') drawDots(p, pal, rng, sh, bgOn, out, wrap);
  else if (type === 'organic') drawOrganic(p, pal, rng, sh, bgOn, out, wrap);
  else if (type === 'line') drawLine(p, pal, rng, sh, bgOn, out);
  else drawGeo(p, pal, rng, sh, bgOn, out, wrap);

  const rot = (((Math.round((Number(p.rotation) || 0) / 90) * 90) % 360) + 360) % 360;
  const body = out.join('');
  return { defs, bgSvg, body, rot };
}

function rotated(inner, rot) {
  return rot ? `<g transform="rotate(${rot} 500 500)">${inner}</g>` : inner;
}

// One tile. width / height in pixels (the SVG viewBox is always 1000 x 1000).
export function generatePatternSVG(pat, opts = {}) {
  const { defs, bgSvg, body, rot } = buildPattern(pat);
  const W = Math.max(1, Math.round(Number(opts.width) || 760));
  const H = Math.max(1, Math.round(Number(opts.height) || W));
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${T} ${T}">` +
    (defs ? `<defs>${defs}</defs>` : '') +
    bgSvg +
    rotated(body, rot) +
    `</svg>`
  );
}

// A 2 x 2 sheet of 4 variant tiles (a set). tilePx = pixel size of one tile.
export function generatePatternSetSheetSVG(variants, opts = {}) {
  const tiles = Array.isArray(variants) ? variants.slice(0, 4) : [];
  const tilePx = Math.max(64, Math.round(Number(opts.tilePx) || 512));
  const gap = Math.max(0, Math.round(opts.gap ?? tilePx * 0.03));
  const bg = opts.background || '#f1f2f5';
  const total = tilePx * 2 + gap * 3;
  let cells = `<rect width="${total}" height="${total}" fill="${bg}"/>`;
  tiles.forEach((pat, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const x = gap + col * (tilePx + gap);
    const y = gap + row * (tilePx + gap);
    const { defs, bgSvg, body, rot } = buildPattern(pat, `t${i + 1}`);
    const inner = bgSvg + rotated(body, rot);
    cells += `<svg x="${x}" y="${y}" width="${tilePx}" height="${tilePx}" viewBox="0 0 ${T} ${T}">` +
      (defs ? `<defs>${defs}</defs>` : '') + inner + `</svg>`;
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${total}" height="${total}" viewBox="0 0 ${total} ${total}">${cells}</svg>`;
}

// A sheet of repeats x repeats tiles. size = total sheet size in pixels.
export function generatePatternSheetSVG(pat, opts = {}) {
  const repeats = clamp(Math.round(Number(opts.repeats) || 3), 2, 4);
  const total = Math.max(repeats, Math.round(Number(opts.size) || 760));
  const tilePx = Math.floor(total / repeats);
  const { defs, bgSvg, body, rot } = buildPattern(pat);
  const cell = bgSvg + rotated(body, rot);
  let cells = '';
  for (let j = 0; j < repeats; j++) {
    for (let i = 0; i < repeats; i++) {
      cells += `<g transform="translate(${i * T} ${j * T})">${cell}</g>`;
    }
  }
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${tilePx * repeats}" height="${tilePx * repeats}" viewBox="0 0 ${T * repeats} ${T * repeats}">` +
    (defs ? `<defs>${defs}</defs>` : '') +
    cells +
    `</svg>`
  );
}
