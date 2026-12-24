// Poster-Set Studio logic: build a family of 4 posters from one preset.
// Pure functions only (no DOM), so the rules are easy to test.

import { clamp, deepClone, shiftHue, uid, mulberry32, normalizeHex } from './util.js';
import { normalizePreset, randomSeed } from './preset.js';
import { generateSVG, STYLES, styleGroupOf } from './generate.js';

export const RECIPE_MIXES = {
  same: { label: 'Same recipe for all 4' },
  group: { label: '4 recipes from one family' },
  all: { label: '4 recipes from all families' },
};

export const SET_MODES = {
  layouts: { label: 'Same colors, new layouts', short: 'Same colors · new layouts' },
  colors: { label: 'Same layout, new colors', short: 'Same layout · new colors' },
  mix: { label: 'New layouts + new colors', short: 'New layouts + new colors' },
};

export const PALETTE_LABELS = ['Original colors', 'Hue shift', 'Swapped + accent shift', 'Warm / cool flip'];
export const LAYOUT_LABELS = ['Base layout', 'Top-left visual', 'Right visual', 'Bottom visual'];

export const SHEET_BG = '#f1f2f5';
const SHEET_GAP_RATIO = 0.03;
export const SHEET_WIDTHS = [1600, 2000, 2400, 3000, 3600];
export const POSTER_WIDTHS = [800, 1080, 1400, 1600];

export function arrangementLabel(arr) {
  return arr === 'grid' ? '2×2 grid' : '1×4 row';
}

// ---------------------------------------------------------------------------
// Colour variants (same layout, new colors)
// ---------------------------------------------------------------------------
export function derivePalette(colors, variant, turn = 0) {
  const base = derivePaletteBase(colors, variant);
  const t = Math.round(Number(turn) || 0);
  if (t <= 0) return base;
  // Extra rounds rotate the whole palette again so big batches keep getting fresh colours.
  return {
    bg: shiftHue(base.bg, t * 24),
    inner: shiftHue(base.inner, t * 33),
    outer: shiftHue(base.outer, t * 41),
    accent: shiftHue(base.accent, t * 47),
    text: shiftHue(base.text, t * 5),
  };
}

function derivePaletteBase(colors, variant) {
  const c = { ...colors };
  if (variant === 1) {
    // Rotate every hue forward. Lightness and saturation stay the same, so text stays readable.
    return {
      bg: shiftHue(c.bg, 18),
      inner: shiftHue(c.inner, 38),
      outer: shiftHue(c.outer, 48),
      accent: shiftHue(c.accent, 58),
      text: shiftHue(c.text, 8),
    };
  }
  if (variant === 2) {
    // Swap inner and outer, push the accent to the opposite side of the colour wheel.
    return {
      bg: shiftHue(c.bg, -22),
      inner: c.outer,
      outer: c.inner,
      accent: shiftHue(c.accent, 150),
      text: shiftHue(c.text, -6),
    };
  }
  if (variant === 3) {
    // Cooler inner / outer, accent turned to a fresh hue, background slightly warmed.
    return {
      bg: shiftHue(c.bg, 26),
      inner: shiftHue(c.inner, -42),
      outer: shiftHue(c.outer, -58),
      accent: shiftHue(c.accent, 118),
      text: shiftHue(c.text, 12),
    };
  }
  return c;
}

// ---------------------------------------------------------------------------
// Layout variants (same colors, new layouts)
// ---------------------------------------------------------------------------
const LAYOUT_RECIPES = [
  null, // variant 0 = the base layout
  { visualX: 0.34, visualY: 0.36, sizeMul: 0.92, textY: 0.84, textAlign: 'left', flipBanner: true, angle: 90 },
  { visualX: 0.66, visualY: 0.42, sizeMul: 1.04, textY: 0.14, textAlign: 'left', flipBanner: false, angle: 32 },
  { visualX: 0.5, visualY: 0.62, sizeMul: 0.94, textY: 0.13, textAlign: 'center', flipBanner: true, angle: 145 },
];

export function layoutFor(baseLayout, variant) {
  const L = { ...baseLayout };
  if (variant === 0 || !LAYOUT_RECIPES[variant]) return L;
  const r = LAYOUT_RECIPES[variant];
  L.visualX = r.visualX;
  L.visualY = r.visualY;
  L.visualSize = clamp(baseLayout.visualSize * r.sizeMul, 0.3, 0.7);
  if (L.banner) {
    L.bannerPos = r.flipBanner ? (baseLayout.bannerPos === 'top' ? 'bottom' : 'top') : baseLayout.bannerPos;
  } else {
    L.textY = r.textY;
    L.textAlign = r.textAlign;
  }
  L.patternAngle = r.angle;
  return L;
}

// ---------------------------------------------------------------------------
// Set model
// ---------------------------------------------------------------------------
// Pick 4 recipe ids for the set. The first one is always the preset's own recipe.
function pickRecipes(baseStyle, mix, rng) {
  const base = STYLES.some((s) => s.id === baseStyle) ? baseStyle : 'gradient';
  if (mix !== 'group' && mix !== 'all') return [base, base, base, base];
  const grp = styleGroupOf(base);
  const pool = STYLES
    .filter((s) => s.id !== base && (mix === 'all' || (s.group || 'Classic patterns') === grp))
    .map((s) => s.id);
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const out = [base];
  if (pool.length >= 3) {
    out.push(pool[0], pool[1], pool[2]);
  } else {
    let k = 0;
    while (out.length < 4) {
      out.push(pool.length ? pool[k % pool.length] : base);
      k++;
    }
  }
  return out;
}

function dealSet(set) {
  const rng = mulberry32((set.baseSeed >>> 0) || 1);
  set.recipeStyles = pickRecipes(set.base.style, set.recipeMix, rng);
  const seeds = [];
  for (let i = 0; i < 4; i++) seeds.push(Math.floor(1000 + rng() * 899000));
  set.posterSeeds = seeds;
  const variants = [0, 1, 2, 3];
  for (let i = variants.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [variants[i], variants[j]] = [variants[j], variants[i]];
  }
  set.layoutVariants = variants;
  set.paletteVariants = [0, 1, 2, 3];
}

export function createSet(basePreset, sourceKey, mode = 'layouts', arrangement = 'row', recipeMix = 'same') {
  const base = normalizePreset(deepClone(basePreset));
  const set = {
    id: uid('set'),
    sourceKey: sourceKey || 'current',
    mode: SET_MODES[mode] ? mode : 'layouts',
    recipeMix: RECIPE_MIXES[recipeMix] ? recipeMix : 'same',
    recipeStyles: [],
    arrangement: arrangement === 'grid' ? 'grid' : 'row',
    base,
    baseSeed: randomSeed(),
    posterSeeds: [],
    layoutVariants: [0, 1, 2, 3],
    paletteVariants: [0, 1, 2, 3],
    title: base.title,
    subtitle: base.subtitle,
    font: base.layout.font,
    colors: { ...base.colors },
    width: base.width,
    height: base.height,
    ratioKey: base.ratioKey,
    sizeBy: 'sheet',
    sheetWidth: 3000,
    posterWidth: 1080,
    quality: 0.92,
  };
  dealSet(set);
  return set;
}

export function normalizeSet(raw) {
  if (!raw || typeof raw !== 'object' || !raw.base) return null;
  const base = normalizePreset(raw.base);
  const set = {
    id: typeof raw.id === 'string' ? raw.id : uid('set'),
    sourceKey: typeof raw.sourceKey === 'string' ? raw.sourceKey : 'current',
    mode: SET_MODES[raw.mode] ? raw.mode : 'layouts',
    recipeMix: RECIPE_MIXES[raw.recipeMix] ? raw.recipeMix : 'same',
    recipeStyles: Array.isArray(raw.recipeStyles) && raw.recipeStyles.length === 4 && raw.recipeStyles.every((s) => STYLES.some((x) => x.id === s))
      ? raw.recipeStyles.slice()
      : [],
    arrangement: raw.arrangement === 'grid' ? 'grid' : 'row',
    base,
    baseSeed: (Number(raw.baseSeed) >>> 0) || randomSeed(),
    posterSeeds: Array.isArray(raw.posterSeeds) && raw.posterSeeds.length === 4
      ? raw.posterSeeds.map((s) => (Number(s) >>> 0) || randomSeed())
      : [randomSeed(), randomSeed(), randomSeed(), randomSeed()],
    layoutVariants: Array.isArray(raw.layoutVariants) && raw.layoutVariants.length === 4 && raw.layoutVariants.every((v) => [0, 1, 2, 3].includes(v))
      ? raw.layoutVariants.slice()
      : [0, 1, 2, 3],
    paletteVariants: Array.isArray(raw.paletteVariants) && raw.paletteVariants.length === 4 && raw.paletteVariants.every((v) => [0, 1, 2, 3].includes(v))
      ? raw.paletteVariants.slice()
      : [0, 1, 2, 3],
    title: typeof raw.title === 'string' ? raw.title : base.title,
    subtitle: typeof raw.subtitle === 'string' ? raw.subtitle : base.subtitle,
    font: ['sans', 'display', 'serif', 'light'].includes(raw.font) ? raw.font : base.layout.font,
    colors: { ...base.colors },
    width: clamp(Math.round(Number(raw.width) || base.width), 320, 4096),
    height: clamp(Math.round(Number(raw.height) || base.height), 320, 4096),
    ratioKey: typeof raw.ratioKey === 'string' ? raw.ratioKey : 'custom',
    sizeBy: raw.sizeBy === 'poster' ? 'poster' : 'sheet',
    sheetWidth: SHEET_WIDTHS.includes(Number(raw.sheetWidth)) ? Number(raw.sheetWidth) : 3000,
    posterWidth: POSTER_WIDTHS.includes(Number(raw.posterWidth)) ? Number(raw.posterWidth) : 1080,
    quality: clamp(Number.isFinite(Number(raw.quality)) ? Number(raw.quality) : 0.92, 0.5, 1),
  };
  if (raw.colors && typeof raw.colors === 'object') {
    for (const k of ['bg', 'inner', 'outer', 'accent', 'text']) {
      const v = normalizeHex(raw.colors[k]);
      if (v) set.colors[k] = v;
    }
  }
  if (!set.recipeStyles.length) set.recipeStyles = pickRecipes(set.base.style, set.recipeMix, mulberry32(set.baseSeed));
  return set;
}

export function newSetSeed(set) {
  set.baseSeed = randomSeed();
  dealSet(set);
  return set;
}

// Change how many different recipes the set uses. New recipes, same layouts and colours.
export function applySetRecipeMix(set, mix) {
  set.recipeMix = RECIPE_MIXES[mix] ? mix : 'same';
  set.recipeStyles = pickRecipes(set.base.style, set.recipeMix, mulberry32((set.baseSeed >>> 0) || 1));
  return set;
}

export function shuffleSetPoster(set, index) {
  if (index < 0 || index > 3) return set;
  if (set.mode === 'colors') {
    // Shared pattern seed stays the same. New colors for this poster only.
    const cur = set.paletteVariants[index];
    const options = [0, 1, 2, 3].filter((v) => v !== cur);
    set.paletteVariants[index] = options[Math.floor(Math.random() * options.length)];
    return set;
  }
  set.posterSeeds[index] = randomSeed();
  if (set.mode === 'mix') {
    // New pattern, new layout and new colors for this poster only.
    const curL = set.layoutVariants[index];
    const lOpts = [0, 1, 2, 3].filter((v) => v !== curL);
    set.layoutVariants[index] = lOpts[Math.floor(Math.random() * lOpts.length)];
    const curP = set.paletteVariants[index];
    const pOpts = [0, 1, 2, 3].filter((v) => v !== curP);
    set.paletteVariants[index] = pOpts[Math.floor(Math.random() * pOpts.length)];
  } else {
    // Pick a different layout for this poster only.
    const cur = set.layoutVariants[index];
    const options = [0, 1, 2, 3].filter((v) => v !== cur);
    set.layoutVariants[index] = options[Math.floor(Math.random() * options.length)];
  }
  return set;
}

export function buildSetPosters(set) {
  const base = normalizePreset(set.base);
  const posters = [];
  for (let i = 0; i < 4; i++) {
    const p = deepClone(base);
    p.id = `${set.id || 'set'}_p${i + 1}`;
    p.name = `${set.title || 'Poster'} ${i + 1}`;
    p.title = set.title;
    p.subtitle = set.subtitle;
    p.style = (set.recipeStyles && set.recipeStyles[i]) || base.style;
    p.width = set.width;
    p.height = set.height;
    p.ratioKey = set.ratioKey;

    const paletteVariant = set.mode === 'layouts' ? 0 : (set.paletteVariants[i] ?? i);
    const layoutVariant = set.mode === 'colors' ? 0 : (set.layoutVariants[i] ?? 0);

    p.colors = derivePalette(set.colors, paletteVariant);
    p.layout = layoutFor({ ...base.layout, font: set.font }, layoutVariant);
    if (layoutVariant !== 0) {
      p.density = clamp(base.density * [1, 0.92, 1.08, 0.96][layoutVariant], 0.4, 2);
    }
    if (paletteVariant !== 0) {
      if (p.layout.border) p.layout.borderColor = p.colors.accent;
      if (p.layout.banner) p.layout.bannerColor = p.colors.accent;
    }
    // "Same layout, new colors": all 4 share one seed, so the pattern shape is identical.
    p.seed = set.mode === 'colors' ? set.posterSeeds[0] : set.posterSeeds[i];
    p.source = base.source || null;
    posters.push(normalizePreset(p));
  }
  return posters;
}

// ---------------------------------------------------------------------------
// Sheet size + sheet SVG
// ---------------------------------------------------------------------------
export function computeSheetDims(set) {
  const ratio = set.height / set.width;
  const cols = set.arrangement === 'row' ? 4 : 2;
  const rows = set.arrangement === 'row' ? 1 : 2;
  let pw;
  if (set.sizeBy === 'poster') {
    pw = clamp(Math.round(set.posterWidth), 200, 4000);
  } else {
    const target = clamp(Math.round(set.sheetWidth), 400, 8000);
    pw = Math.floor(target / (cols + (cols + 1) * SHEET_GAP_RATIO));
    const gap0 = Math.max(2, Math.round(pw * SHEET_GAP_RATIO));
    pw = Math.floor((target - (cols + 1) * gap0) / cols);
  }
  pw = Math.max(120, pw);
  const gap = Math.max(2, Math.round(pw * SHEET_GAP_RATIO));
  const ph = Math.max(120, Math.round(pw * ratio));
  const sheetW = cols * pw + (cols + 1) * gap;
  const sheetH = rows * ph + (rows + 1) * gap;
  const individualW = set.sizeBy === 'poster' ? pw : Math.max(1080, pw);
  const individualH = Math.round(individualW * ratio);
  return { posterW: pw, posterH: ph, gap, cols, rows, sheetW, sheetH, individualW, individualH };
}

function prefixSvgIds(svg, prefix) {
  const ids = [...svg.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]);
  let out = svg;
  for (const id of ids) {
    out = out.split(`id="${id}"`).join(`id="${prefix}${id}"`);
    out = out.split(`url(#${id})`).join(`url(#${prefix}${id})`);
  }
  return out;
}

// One SVG sheet with the 4 posters nested inside it (ids are prefixed to stay unique).
export function generateSheetSVG(posters, arrangement, opts = {}) {
  const pw = Math.round(opts.posterWidth || 480);
  const ratio = posters[0] ? posters[0].height / posters[0].width : 1;
  const ph = Math.round(opts.posterHeight || pw * ratio);
  const gap = Math.max(1, Math.round(opts.gap ?? pw * SHEET_GAP_RATIO));
  const cols = arrangement === 'row' ? 4 : 2;
  const rows = arrangement === 'row' ? 1 : 2;
  const W = cols * pw + (cols + 1) * gap;
  const H = rows * ph + (rows + 1) * gap;
  const bg = opts.background || SHEET_BG;

  let body = `<rect width="${W}" height="${H}" fill="${bg}"/>`;
  posters.forEach((p, i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = gap + col * (pw + gap);
    const y = gap + row * (ph + gap);
    const svg = prefixSvgIds(generateSVG(p, { width: pw, height: ph }), `p${i + 1}_`);
    const m = svg.match(/^<svg[^>]*viewBox="([^"]+)"[^>]*>([\s\S]*)<\/svg>$/);
    if (!m) return;
    body += `<svg x="${x}" y="${y}" width="${pw}" height="${ph}" viewBox="${m[1]}">${m[2]}</svg>`;
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${body}</svg>`;
}
