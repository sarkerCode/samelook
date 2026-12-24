// JPG Studio logic: make a batch of poster variations from one preset.
// Pure functions only (no DOM), so the rules are easy to test.

import { clamp, deepClone, uid, slugify } from './util.js';
import { normalizePreset, randomSeed } from './preset.js';
import { STYLES } from './generate.js';
import { derivePalette, layoutFor } from './set.js';

export const JPG_MODES = {
  designs: { label: 'New designs, same colors', short: 'New designs · same colors' },
  colors: { label: 'New colors, same layout', short: 'New colors · same layout' },
  mix: { label: 'Mixed: new designs and new colors', short: 'Mixed designs + colors' },
};

export const BATCH_COUNTS = [4, 8, 12, 16];
const MIN_BATCH = 1;
const MAX_BATCH = 24;
export const OUTPUT_WIDTHS = [1080, 1440, 2160, 3000];
const MIN_OUT_W = 320;
const MAX_OUT_W = 6000;
export const DPI_OPTIONS = [72, 150, 300];
export const JPG_FORMATS = ['jpg', 'svg'];
export const JPG_SET_COUNT = 4;
export const JPG_SET_BG = '#000000';
export const JPG_SET_GAP_RATIO = 0.06;
export const JPG_SET_LAYOUT_LABELS = { row: 'Set image: 4 in a row', grid: 'Set image: 2 × 2 grid' };
export const JPG_SET_PIXEL_BUDGETS = [40e6, 30e6, 20e6, 14e6];
export const JPG_SET_MAX_SIDE = 16000;
const LAYOUT_NAMES = ['Base layout', 'Top-left visual', 'Right visual', 'Bottom visual'];
const PALETTE_NAMES = ['Original colors', 'Hue shift', 'Swapped + accent shift', 'Warm / cool flip'];

export function clampBatchCount(v) {
  const n = Math.round(Number(v));
  if (!Number.isFinite(n)) return 8;
  return clamp(n, MIN_BATCH, MAX_BATCH);
}

export function clampOutWidth(v) {
  const n = Math.round(Number(v));
  if (!Number.isFinite(n)) return 2160;
  return clamp(n, MIN_OUT_W, MAX_OUT_W);
}

function pickOther(cur, max) {
  const opts = [];
  for (let i = 0; i < max; i++) if (i !== cur) opts.push(i);
  return opts[Math.floor(Math.random() * opts.length)];
}

function makeItem(i) {
  const round = Math.floor(i / 4);
  return {
    seed: randomSeed(),
    layoutVariant: i % 4,
    paletteVariant: i % 4,
    paletteTurn: round,
  };
}

function fillItems(batch, from) {
  for (let i = from; i < batch.count; i++) batch.items.push(makeItem(i));
  if (batch.items.length > batch.count) batch.items.length = batch.count;
}

export function createBatch(basePreset, sourceKey, count = 8, mode = 'designs') {
  const base = normalizePreset(deepClone(basePreset));
  const batch = {
    id: uid('batch'),
    sourceKey: sourceKey || 'current',
    mode: JPG_MODES[mode] ? mode : 'designs',
    count: clampBatchCount(count),
    base,
    sharedSeed: randomSeed(),
    items: [],
    title: base.title,
    subtitle: base.subtitle,
    font: base.layout.font,
    style: STYLES.some((s) => s.id === base.style) ? base.style : 'gradient',
    colors: { ...base.colors },
    width: base.width,
    height: base.height,
    ratioKey: base.ratioKey,
    gradientBg: !!base.gradientBg,
    grainOn: base.grainAmount > 0.015 ? !!base.grain : true,
    grainAmount: clamp(Number(base.grainAmount) > 0.015 ? Number(base.grainAmount) : 0.25, 0.05, 0.8),
    effect: base.effect || 'none',
    outWidth: 2160,
    quality: 0.92,
    dpi: 300,
    format: 'jpg',
    setLayout: 'row',
    selected: 0,
  };
  fillItems(batch, 0);
  return batch;
}

export function normalizeBatch(raw) {
  if (!raw || typeof raw !== 'object' || !raw.base) return null;
  const base = normalizePreset(raw.base);
  let items = [];
  if (Array.isArray(raw.items) && raw.items.length) {
    items = raw.items.slice(0, MAX_BATCH).map((it, i) => ({
      seed: (Number(it && it.seed) >>> 0) || randomSeed(),
      layoutVariant: [0, 1, 2, 3].includes(Number(it && it.layoutVariant)) ? Number(it.layoutVariant) : i % 4,
      paletteVariant: [0, 1, 2, 3].includes(Number(it && it.paletteVariant)) ? Number(it.paletteVariant) : i % 4,
      paletteTurn: clamp(Math.round(Number(it && it.paletteTurn) || 0), 0, 6),
    }));
  }
  const count = items.length || clampBatchCount(raw.count);
  const batch = {
    id: typeof raw.id === 'string' ? raw.id : uid('batch'),
    sourceKey: typeof raw.sourceKey === 'string' ? raw.sourceKey : 'current',
    mode: JPG_MODES[raw.mode] ? raw.mode : 'designs',
    count: clampBatchCount(count),
    base,
    sharedSeed: (Number(raw.sharedSeed) >>> 0) || randomSeed(),
    items,
    title: typeof raw.title === 'string' ? raw.title : base.title,
    subtitle: typeof raw.subtitle === 'string' ? raw.subtitle : base.subtitle,
    font: ['sans', 'display', 'serif', 'light'].includes(raw.font) ? raw.font : base.layout.font,
    style: STYLES.some((s) => s.id === raw.style) ? raw.style : base.style,
    colors: { ...base.colors },
    width: clamp(Math.round(Number(raw.width) || base.width), 320, 4096),
    height: clamp(Math.round(Number(raw.height) || base.height), 320, 4096),
    ratioKey: typeof raw.ratioKey === 'string' ? raw.ratioKey : 'custom',
    gradientBg: raw.gradientBg !== false,
    grainOn: raw.grainOn !== false,
    grainAmount: clamp(Number.isFinite(Number(raw.grainAmount)) ? Number(raw.grainAmount) : 0.25, 0.05, 0.8),
    effect: typeof raw.effect === 'string' && raw.effect ? raw.effect : 'none',
    outWidth: clampOutWidth(raw.outWidth),
    quality: clamp(Number.isFinite(Number(raw.quality)) ? Number(raw.quality) : 0.92, 0.5, 1),
    dpi: DPI_OPTIONS.includes(Number(raw.dpi)) ? Number(raw.dpi) : 300,
    format: JPG_FORMATS.includes(raw.format) ? raw.format : 'jpg',
    setLayout: raw.setLayout === 'grid' ? 'grid' : 'row',
    selected: clamp(Math.round(Number(raw.selected) || 0), 0, Math.max(0, count - 1)),
  };
  if (raw.colors && typeof raw.colors === 'object') {
    for (const k of ['bg', 'inner', 'outer', 'accent', 'text']) {
      const v = typeof raw.colors[k] === 'string' ? raw.colors[k].toLowerCase() : null;
      if (v && /^#[0-9a-f]{6}$/.test(v)) batch.colors[k] = v;
    }
  }
  fillItems(batch, 0);
  return batch;
}

// Change how many posters the batch has. Existing posters stay the same.
export function setBatchCount(batch, count) {
  batch.count = clampBatchCount(count);
  if (batch.items.length > batch.count) batch.items.length = batch.count;
  fillItems(batch, batch.items.length);
  batch.selected = clamp(batch.selected, 0, batch.items.length - 1);
  return batch;
}

// Change the mode. The same variations stay in place, only the rules change.
export function setBatchMode(batch, mode) {
  if (JPG_MODES[mode]) batch.mode = mode;
  return batch;
}

// "New batch": new random version for every poster.
export function newBatchSeed(batch) {
  batch.sharedSeed = randomSeed();
  if (batch.mode === 'colors') {
    // Keep every poster's palette unique: rotate the 4 variants and keep the round.
    const shift = 1 + Math.floor(Math.random() * 3);
    batch.items.forEach((it, i) => {
      it.seed = randomSeed();
      it.paletteVariant = (i + shift) % 4;
      it.paletteTurn = Math.floor(i / 4);
    });
    return batch;
  }
  batch.items.forEach((it, i) => {
    it.seed = randomSeed();
    it.layoutVariant = pickOther(i % 4, 4);
    it.paletteVariant = pickOther(i % 4, 4);
  });
  return batch;
}

// Shuffle one poster only. The rest of the batch stays the same.
export function shuffleBatchItem(batch, index) {
  const it = batch.items[index];
  if (!it) return batch;
  if (batch.mode === 'colors') {
    // Same layout and pattern, new colors for this poster only.
    // Pick a palette that no other poster in the batch uses (closest rounds first).
    const used = new Set(batch.items.filter((_, j) => j !== index).map((x) => `${x.paletteVariant}:${x.paletteTurn}`));
    used.add(`${it.paletteVariant}:${it.paletteTurn}`);
    const cands = [];
    for (let t = 0; t <= 6; t++) {
      for (let v = 0; v < 4; v++) if (!used.has(`${v}:${t}`)) cands.push({ v, t });
    }
    if (!cands.length) return batch;
    const dist = (c) => Math.abs(c.t - it.paletteTurn);
    const minDist = Math.min(...cands.map(dist));
    const best = cands.filter((c) => dist(c) === minDist);
    const pick = best[Math.floor(Math.random() * best.length)];
    it.paletteVariant = pick.v;
    it.paletteTurn = pick.t;
    return batch;
  }
  it.seed = randomSeed();
  it.layoutVariant = pickOther(it.layoutVariant, 4);
  if (batch.mode === 'mix') it.paletteVariant = pickOther(it.paletteVariant, 4);
  return batch;
}

export function buildBatchPosters(batch) {
  const base = normalizePreset(batch.base);
  const posters = [];
  for (let i = 0; i < batch.items.length; i++) {
    const it = batch.items[i];
    const p = deepClone(base);
    p.id = `${batch.id || 'batch'}_v${i + 1}`;
    p.name = `${batch.title || 'Poster'} ${String(i + 1).padStart(2, '0')}`;
    p.title = batch.title;
    p.subtitle = batch.subtitle;
    p.style = batch.style;
    p.gradientBg = !!batch.gradientBg;
    p.grain = !!batch.grainOn;
    p.grainAmount = batch.grainOn ? batch.grainAmount : 0;
    p.effect = batch.effect && batch.effect !== 'none' ? batch.effect : null;
    p.width = batch.width;
    p.height = batch.height;
    p.ratioKey = batch.ratioKey;

    const paletteVariant = batch.mode === 'designs' ? 0 : (it.paletteVariant ?? 0);
    const paletteTurn = batch.mode === 'designs' ? 0 : (it.paletteTurn ?? 0);
    const layoutVariant = batch.mode === 'colors' ? 0 : (it.layoutVariant ?? 0);

    p.colors = derivePalette(batch.colors, paletteVariant, paletteTurn);
    p.layout = layoutFor({ ...base.layout, font: batch.font }, layoutVariant);
    if (layoutVariant !== 0) {
      p.density = clamp(base.density * [1, 0.92, 1.08, 0.96][layoutVariant], 0.4, 2);
    }
    if (paletteVariant !== 0 || paletteTurn !== 0) {
      if (p.layout.border) p.layout.borderColor = p.colors.accent;
      if (p.layout.banner) p.layout.bannerColor = p.colors.accent;
    }
    // "New colors, same layout": all posters share one seed, so the pattern shape is identical.
    p.seed = batch.mode === 'colors' ? batch.sharedSeed : (it.seed || randomSeed());
    p.source = base.source || null;
    posters.push(normalizePreset(p));
  }
  return posters;
}

export function batchItemLabel(batch, index) {
  const it = batch.items[index];
  if (!it) return '';
  const layoutVariant = batch.mode === 'colors' ? 0 : (it.layoutVariant ?? 0);
  const paletteVariant = batch.mode === 'designs' ? 0 : (it.paletteVariant ?? 0);
  const turn = batch.mode === 'designs' ? 0 : (it.paletteTurn ?? 0);
  if (batch.mode === 'designs') return LAYOUT_NAMES[layoutVariant] || 'Layout';
  if (batch.mode === 'colors') return (PALETTE_NAMES[paletteVariant] || 'Colors') + (turn > 0 ? ` · round ${turn + 1}` : '');
  return `${LAYOUT_NAMES[layoutVariant] || 'Layout'} · ${(PALETTE_NAMES[paletteVariant] || 'Colors').toLowerCase()}${turn > 0 ? ` · round ${turn + 1}` : ''}`;
}

export function batchDims(batch) {
  const w = clampOutWidth(batch.outWidth);
  const h = Math.max(1, Math.round(w * batch.height / batch.width));
  return { w, h };
}

export function printSizeText(w, h, dpi) {
  const d = Number(dpi) || 300;
  return `${(w / d).toFixed(1)} × ${(h / d).toFixed(1)} in at ${d} DPI`;
}

function slugForBatch(batch) {
  return slugify(batch.title || (batch.base && batch.base.name) || 'poster', 40, 'poster');
}

export function batchFileName(batch, index, w, h, fmt = 'jpg') {
  const f = JPG_FORMATS.includes(fmt) ? fmt : 'jpg';
  return `${slugForBatch(batch)}-${f}-${String(index + 1).padStart(2, '0')}-${w}x${h}.${f}`;
}

export function batchSheetLayout(batch) {
  return batch && batch.setLayout === 'grid' ? 'grid' : 'row';
}

// The 4-set image: the first 4 posters in a row or in a 2 x 2 grid.
// Same rules as the reference tool: black background and a gap of 6% of the shorter poster side.
export function batchSheetDims(batch, layout = batchSheetLayout(batch)) {
  const d = batchDims(batch);
  const cols = layout === 'grid' ? 2 : JPG_SET_COUNT;
  const rows = Math.ceil(JPG_SET_COUNT / cols);
  const gap = Math.max(1, Math.round(Math.min(d.w, d.h) * JPG_SET_GAP_RATIO));
  return {
    posterW: d.w,
    posterH: d.h,
    gap,
    cols,
    rows,
    w: cols * d.w + (cols + 1) * gap,
    h: rows * d.h + (rows + 1) * gap,
  };
}

// Pixel size for a raster set image, for one pixel budget.
// It never goes below the chosen output width and never over 16000 px on the long side.
export function batchSheetJpgSize(batch, layout = batchSheetLayout(batch), budget = JPG_SET_PIXEL_BUDGETS[0]) {
  const sd = batchSheetDims(batch, layout);
  const d = batchDims(batch);
  const longSide = Math.max(d.w, d.h);
  const sheetLong = Math.max(sd.w, sd.h);
  let k = Math.sqrt(budget / (sd.w * sd.h));
  k = Math.max(k, longSide / sheetLong);
  k = Math.min(k, JPG_SET_MAX_SIDE / sheetLong);
  return { w: Math.round(sd.w * k), h: Math.round(sd.h * k) };
}

export function batchSheetFileName(batch, layout, w, h, fmt = 'jpg') {
  const f = JPG_FORMATS.includes(fmt) ? fmt : 'jpg';
  const lay = layout === 'grid' ? 'grid' : 'row';
  return `${slugForBatch(batch)}-set-${lay}-${w}x${h}.${f}`;
}

export function batchZipName(batch, w, h, fmt = 'jpg') {
  const f = JPG_FORMATS.includes(fmt) ? fmt : 'jpg';
  return `${slugForBatch(batch)}-${f}-batch-${batch.items.length}-${w}x${h}.zip`;
}
