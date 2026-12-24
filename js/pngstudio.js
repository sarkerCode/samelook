// PNG Studio model: one transparent design element built from a preset palette.

import { clamp, deepClone, normalizeHex, uid, slugify } from './util.js';
import { normalizePreset, randomSeed } from './preset.js';
import { ELEMENT_TYPE_IDS } from './elements.js';

export const PNG_WIDTHS = [1080, 1440, 2160, 3000];
export const PNG_BATCH_COUNTS = [4, 8];
export const PNG_RATIOS = ['1:1', '4:5', '3:4', '9:16', '16:9', 'custom'];
export const PNG_DPI_OPTIONS = [72, 150, 300];
const MIN_PNG_W = 320;
const MAX_PNG_W = 6000;

export function clampPngWidth(v) {
  const n = Math.round(Number(v));
  if (!Number.isFinite(n)) return 2160;
  return clamp(n, MIN_PNG_W, MAX_PNG_W);
}

export function createElementState(basePreset, sourceKey) {
  const base = normalizePreset(deepClone(basePreset));
  return {
    id: uid('element'),
    sourceKey: sourceKey || 'current',
    base,
    type: ELEMENT_TYPE_IDS[0],
    colors: { ...base.colors },
    width: base.width,
    height: base.height,
    ratioKey: PNG_RATIOS.includes(base.ratioKey) ? base.ratioKey : 'custom',
    x: 0.5,
    y: 0.5,
    scale: 0.84,
    rotation: 0,
    complexity: 1,
    shadow: true,
    gloss: true,
    checker: true,
    seed: randomSeed(),
    outWidth: 2160,
    dpi: 300,
    batchCount: 4,
  };
}

export function normalizeElementState(raw) {
  if (!raw || typeof raw !== 'object' || !raw.base) return null;
  const base = normalizePreset(raw.base);
  const el = {
    id: typeof raw.id === 'string' ? raw.id : uid('element'),
    sourceKey: typeof raw.sourceKey === 'string' ? raw.sourceKey : 'current',
    base,
    type: ELEMENT_TYPE_IDS.includes(raw.type) ? raw.type : ELEMENT_TYPE_IDS[0],
    colors: { ...base.colors },
    width: clamp(Math.round(Number(raw.width) || base.width), 320, 4096),
    height: clamp(Math.round(Number(raw.height) || base.height), 320, 4096),
    ratioKey: PNG_RATIOS.includes(raw.ratioKey) ? raw.ratioKey : 'custom',
    x: clamp(Number.isFinite(Number(raw.x)) ? Number(raw.x) : 0.5, 0.08, 0.92),
    y: clamp(Number.isFinite(Number(raw.y)) ? Number(raw.y) : 0.5, 0.08, 0.92),
    scale: clamp(Number.isFinite(Number(raw.scale)) ? Number(raw.scale) : 0.84, 0.45, 1.1),
    rotation: clamp(Number.isFinite(Number(raw.rotation)) ? Number(raw.rotation) : 0, -180, 180),
    complexity: clamp(Number.isFinite(Number(raw.complexity)) ? Number(raw.complexity) : 1, 0.4, 2),
    shadow: raw.shadow !== false,
    gloss: raw.gloss !== false,
    checker: raw.checker !== false,
    seed: (Number(raw.seed) >>> 0) || randomSeed(),
    outWidth: clampPngWidth(raw.outWidth),
    dpi: PNG_DPI_OPTIONS.includes(Number(raw.dpi)) ? Number(raw.dpi) : 300,
    batchCount: PNG_BATCH_COUNTS.includes(Number(raw.batchCount)) ? Number(raw.batchCount) : 4,
  };
  if (raw.colors && typeof raw.colors === 'object') {
    for (const k of ['bg', 'inner', 'outer', 'accent', 'text']) {
      const v = normalizeHex(raw.colors[k]);
      if (v) el.colors[k] = v;
    }
  }
  return el;
}

// Point the element at a new preset: new colors and canvas size, same element settings.
export function applyElementSource(el, basePreset, sourceKey) {
  const base = normalizePreset(deepClone(basePreset));
  el.base = base;
  el.sourceKey = sourceKey || 'current';
  el.colors = { ...base.colors };
  el.width = base.width;
  el.height = base.height;
  el.ratioKey = PNG_RATIOS.includes(base.ratioKey) ? base.ratioKey : 'custom';
  return el;
}

export function newElementSeed(el) {
  el.seed = randomSeed();
  return el;
}

export function elementDims(el) {
  const w = clampPngWidth(el.outWidth);
  const h = Math.max(1, Math.round(w * el.height / el.width));
  return { w, h };
}

function slugForElement(el) {
  return slugify((el.base && el.base.name) || '', 36, `element-${(el.base && el.base.style) || 'shape'}`);
}

export function pngSingleName(el, w, h) {
  return `${slugForElement(el)}-png-${el.type}-${w}x${h}.png`;
}

export function pngBatchName(el, index, w, h) {
  return `${slugForElement(el)}-png-${el.type}-${String(index + 1).padStart(2, '0')}-${w}x${h}.png`;
}

export function pngZipName(el, count, w, h) {
  return `${slugForElement(el)}-png-${el.type}-batch-${count}-${w}x${h}.zip`;
}
