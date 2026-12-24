// Seamless Pattern Studio model: one repeating tile built from a preset palette.

import { clamp, deepClone, normalizeHex, uid, slugify, seedList } from './util.js';
import { normalizePreset, randomSeed } from './preset.js';
import { PATTERN_TYPE_IDS, PATTERN_BG_MODES } from './patterns.js';
import { derivePalette, PALETTE_LABELS } from './set.js';

export const SEAMLESS_SIZES = [1024, 2048, 3000, 4096];
export const SEAMLESS_DPI = [72, 150, 300];
export const SEAMLESS_ROTATIONS = [0, 90, 180, 270];
export const SEAMLESS_BATCH_COUNT = 4;
export const SEAMLESS_SHEET_TILE_MAX = 1024;
export const SEAMLESS_FORMATS = ['png', 'jpg', 'svg'];
export const SEAMLESS_SET_GAP_RATIO = 0.03;
export const SEAMLESS_SET_BG = '#f1f2f5';

// How the 4 tiles in a set differ from each other.
export const SEAMLESS_VARIANT_MODES = [
  { id: 'designs', label: 'Same colors, new patterns' },
  { id: 'colors', label: 'New colors, same pattern' },
  { id: 'mix', label: 'New patterns + new colors' },
];
export const SEAMLESS_VARIANT_LABELS = Object.fromEntries(SEAMLESS_VARIANT_MODES.map((m) => [m.id, m.label]));
const MIN_TILE = 320;
const MAX_TILE = 6000;

export function clampTileSize(v) {
  const n = Math.round(Number(v));
  if (!Number.isFinite(n)) return 2048;
  return clamp(n, MIN_TILE, MAX_TILE);
}

export function createPatternState(basePreset, sourceKey) {
  const base = normalizePreset(deepClone(basePreset));
  return {
    id: uid('pattern'),
    sourceKey: sourceKey || 'current',
    base,
    type: PATTERN_TYPE_IDS[0],
    colors: { ...base.colors },
    count: 6,
    scale: 1,
    rotation: 0,
    bgMode: 'solid',
    view: 'tiled',
    variantMode: 'designs',
    seed: randomSeed(),
    outSize: 2048,
    dpi: 300,
    format: 'png',
    quality: 0.92,
  };
}

export function normalizePatternState(raw) {
  if (!raw || typeof raw !== 'object' || !raw.base) return null;
  const base = normalizePreset(raw.base);
  const pat = {
    id: typeof raw.id === 'string' ? raw.id : uid('pattern'),
    sourceKey: typeof raw.sourceKey === 'string' ? raw.sourceKey : 'current',
    base,
    type: PATTERN_TYPE_IDS.includes(raw.type) ? raw.type : PATTERN_TYPE_IDS[0],
    colors: { ...base.colors },
    count: clamp(Math.round(Number(raw.count) || 6), 2, 14),
    scale: clamp(Number.isFinite(Number(raw.scale)) ? Number(raw.scale) : 1, 0.45, 1.6),
    rotation: SEAMLESS_ROTATIONS.includes(Number(raw.rotation)) ? Number(raw.rotation) : 0,
    bgMode: PATTERN_BG_MODES.some((b) => b.id === raw.bgMode) ? raw.bgMode : 'solid',
    view: raw.view === 'single' ? 'single' : raw.view === 'set' ? 'set' : 'tiled',
    variantMode: SEAMLESS_VARIANT_MODES.some((m) => m.id === raw.variantMode) ? raw.variantMode : 'designs',
    seed: (Number(raw.seed) >>> 0) || randomSeed(),
    outSize: clampTileSize(raw.outSize),
    dpi: SEAMLESS_DPI.includes(Number(raw.dpi)) ? Number(raw.dpi) : 300,
    format: SEAMLESS_FORMATS.includes(raw.format) ? raw.format : 'png',
    quality: clamp(Number.isFinite(Number(raw.quality)) ? Number(raw.quality) : 0.92, 0.5, 1),
  };
  if (raw.colors && typeof raw.colors === 'object') {
    for (const k of ['bg', 'inner', 'outer', 'accent', 'text']) {
      const v = normalizeHex(raw.colors[k]);
      if (v) pat.colors[k] = v;
    }
  }
  return pat;
}

// Point the tile at a new preset: new colors, same pattern settings.
export function applyPatternSource(pat, basePreset, sourceKey) {
  const base = normalizePreset(deepClone(basePreset));
  pat.base = base;
  pat.sourceKey = sourceKey || 'current';
  pat.colors = { ...base.colors };
  return pat;
}

export function newPatternSeed(pat) {
  pat.seed = randomSeed();
  return pat;
}

// The 4 tiles of a set. Tile 0 is always the main tile.
// designs: new pattern for each tile, same colors.
// colors: same pattern for all tiles, new colors for each tile.
// mix: new pattern and new colors for each tile.
export function buildPatternVariants(pat) {
  const mode = SEAMLESS_VARIANT_MODES.some((m) => m.id === pat.variantMode) ? pat.variantMode : 'designs';
  const seeds = seedList((pat.seed >>> 0) || 1, SEAMLESS_BATCH_COUNT);
  const out = [];
  for (let i = 0; i < SEAMLESS_BATCH_COUNT; i++) {
    const v = deepClone(pat);
    v.id = `${pat.id || 'pattern'}_v${i + 1}`;
    v.variant = i;
    if (mode !== 'colors') v.seed = seeds[i];
    if (mode !== 'designs') v.colors = derivePalette(pat.colors, i);
    out.push(v);
  }
  return out;
}

export function patternVariantLabel(pat, index) {
  const mode = SEAMLESS_VARIANT_MODES.some((m) => m.id === pat.variantMode) ? pat.variantMode : 'designs';
  const n = String(index + 1).padStart(2, '0');
  const palette = PALETTE_LABELS[index] || 'New colors';
  if (mode === 'colors') return `${n} · ${palette}`;
  if (mode === 'mix') return `${n} · New pattern + ${palette.toLowerCase()}`;
  return `${n} · Pattern variation`;
}

export function patternSetTotal(tilePx) {
  const gap = Math.max(2, Math.round(tilePx * SEAMLESS_SET_GAP_RATIO));
  return { gap, total: tilePx * 2 + gap * 3 };
}

function slugForPattern(pat) {
  return slugify((pat.base && pat.base.name) || '', 36, `seamless-${(pat.base && pat.base.style) || 'pattern'}`);
}

export function patternSingleName(pat, size, fmt = 'png') {
  return `${slugForPattern(pat)}-seamless-${pat.type}-${size}x${size}.${fmt}`;
}

// tilePx = pixel size of one tile inside the 3 x 3 sheet.
export function patternSheetName(pat, tilePx, fmt = 'png') {
  const s = tilePx * 3;
  return `${slugForPattern(pat)}-seamless-${pat.type}-3x3-sheet-${s}x${s}.${fmt}`;
}

export function patternBatchName(pat, index, size, fmt = 'png') {
  return `${slugForPattern(pat)}-seamless-${pat.type}-${String(index + 1).padStart(2, '0')}-${size}x${size}.${fmt}`;
}

// tilePx = pixel size of one tile inside the 2 x 2 set sheet.
export function patternSetSheetName(pat, tilePx, fmt = 'png') {
  const { total } = patternSetTotal(tilePx);
  return `${slugForPattern(pat)}-seamless-${pat.type}-4set-sheet-${total}x${total}.${fmt}`;
}

export function patternZipName(pat, count, size, fmt = 'png') {
  return `${slugForPattern(pat)}-seamless-${pat.type}-batch-${count}-${size}x${size}.zip`;
}
