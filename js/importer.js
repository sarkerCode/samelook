// Preset import: read preset JSON files and put each preset in a studio category.
// Categories: JPG Studio, PNG Studio, Poster-Set Studio, Seamless Pattern Studio, or all studios.

import { clamp, normalizeHex, uid, deepClone, luminance } from './util.js';
import { uniqueName, normalizePreset, RATIOS } from './preset.js';
import { STYLES } from './generate.js';

export const STUDIOS = [
  { id: 'jpg', label: 'JPG Studio' },
  { id: 'png', label: 'PNG Studio' },
  { id: 'set', label: 'Poster-Set Studio' },
  { id: 'seamless', label: 'Seamless Pattern Studio' },
  { id: 'all', label: 'All studios' },
];

export const STUDIO_LABELS = Object.fromEntries(STUDIOS.map((s) => [s.id, s.label]));

const STUDIO_ALIASES = {
  jpg: 'jpg', 'jpg studio': 'jpg', jpgstudio: 'jpg', 'jpg-studio': 'jpg',
  png: 'png', 'png studio': 'png', pngstudio: 'png', 'png-studio': 'png',
  set: 'set', 'set studio': 'set', poster: 'set', posterset: 'set', 'poster set': 'set',
  'poster-set': 'set', 'poster set studio': 'set', 'posterset studio': 'set',
  seamless: 'seamless', 'seamless studio': 'seamless', seamlessstudio: 'seamless',
  'seamless pattern studio': 'seamless', 'seamless-pattern-studio': 'seamless', pattern: 'seamless',
  all: 'all', any: 'all', every: 'all', 'all studios': 'all', studio: 'all', maker: 'all',
  'preset maker': 'all', 'preset-maker': 'all',
};

// Turn a category name from a file or a menu into a studio key. Returns null if unknown.
export function normalizeStudio(value) {
  if (typeof value !== 'string') return null;
  const raw = value.trim().toLowerCase().replace(/[_\s]+/g, ' ');
  if (STUDIO_ALIASES[raw]) return STUDIO_ALIASES[raw];
  const dashed = raw.replace(/\s+/g, '-');
  return STUDIO_ALIASES[dashed] || null;
}

// Poster Preset Studio pattern id -> SameLook style id.
const PATTERN_TO_STYLE = {
  glowOrbs: 'glowOrbs', pearlOrbs: 'orbs', polyRings: 'orbs', glassBento: 'glassBlobs',
  meshGlow: 'mesh', cosmicDust: 'bokeh', lensArcs: 'aurora', flowField: 'aurora',
  vortex: 'hypnoSwirl', spiral: 'hypnoSwirl', opTunnel: 'portalFrames',
  rings: 'rings', ripple: 'rings', contour: 'rings', solarOrbit: 'rings',
  sunburst: 'sunburst', starPoly: 'starburst', lunarFestive: 'starburst', celestialGold: 'starburst',
  pinwheel: 'pinwheel', steppedBlades: 'fanBlades', helix: 'slinky', slinkyTorus: 'slinky',
  diagTLBR: 'stripes', diagTRBL: 'stripes', vertical: 'stripes', sportStripes: 'stripes',
  prismEqualizer: 'stripes', groovyWaves: 'groovyWaves', wave: 'waves', sCurveTrack: 'waves',
  neonRibbons: 'ribbonLines', cyberRibs: 'ribbonLines', ribbonSteps: 'ribbonLines', lissajous: 'ribbonLines',
  halftone: 'halftone', halftoneSweep: 'halftone', burstDots: 'halftone',
  facets: 'triMosaic', voronoi: 'triMosaic', terrazzo: 'confetti', confetti: 'confetti',
  warpedChecker: 'checkerWave', chevron: 'geometric', crosshatch: 'geometric', weave: 'geometric',
  capsuleGrid: 'geometric', bauhausSplit: 'geometric', honeycomb: 'geometric', circuit: 'geometric',
  fourCorner: 'geometric',
};

const VALID_STYLES = new Set(STYLES.map((s) => s.id));

// Poster text style -> SameLook layout values.
const TEXT_LAYOUTS = {
  minimal: { textAlign: 'left', textY: 0.88, visualX: 0.5, visualY: 0.44, titleSize: 0.085, font: 'sans' },
  modern: { textAlign: 'left', textY: 0.14, visualX: 0.5, visualY: 0.52, titleSize: 0.085, font: 'display' },
  centered: { textAlign: 'center', textY: 0.85, visualX: 0.5, visualY: 0.45, titleSize: 0.1, font: 'display' },
  badge: { textAlign: 'center', textY: 0.92, visualX: 0.5, visualY: 0.5, titleSize: 0.09, font: 'display' },
  sidebar: { textAlign: 'left', textY: 0.9, visualX: 0.55, visualY: 0.45, titleSize: 0.06, font: 'light' },
};

function ratioKeyFor(w, h) {
  const r = w / h;
  let best = 'custom';
  let bestDiff = Infinity;
  for (const [key, def] of Object.entries(RATIOS)) {
    if (key === 'custom') continue;
    const diff = Math.abs(def.w / def.h - r) / r;
    if (diff < bestDiff) { bestDiff = diff; best = key; }
  }
  return bestDiff <= 0.045 ? best : 'custom';
}

function isSamelookPreset(raw) {
  return !!(raw && typeof raw === 'object' && raw.colors && typeof raw.colors === 'object'
    && (typeof raw.style === 'string' || raw.layout || typeof raw.density === 'number' || raw.seed !== undefined));
}

function isStudioPreset(raw) {
  return !!(raw && typeof raw === 'object' && typeof raw.pattern === 'string'
    && (raw.bgColor || raw.lineInner || raw.lineOuter || raw.accentColor));
}

// Make a SameLook preset from a Poster Preset Studio preset (colours, pattern, seed, text).
export function convertStudioPreset(raw) {
  const width = clamp(Math.round(Number(raw.width) || 1080), 320, 4096);
  const height = clamp(Math.round(Number(raw.height) || 1350), 320, 4096);
  const bg = normalizeHex(raw.bgColor) || '#101322';
  const inner = normalizeHex(raw.lineInner) || normalizeHex(raw.accentColor) || '#5b5bf0';
  const outer = normalizeHex(raw.lineOuter) || normalizeHex(raw.bgColor2) || '#2b1e6f';
  const accent = normalizeHex(raw.accentColor) || normalizeHex(raw.lineOuter) || '#ff5c8a';
  const text = luminance(bg) < 0.35 ? '#ffffff' : '#14161c';
  const style = VALID_STYLES.has(PATTERN_TO_STYLE[raw.pattern]) ? PATTERN_TO_STYLE[raw.pattern] : 'gradient';
  const lay = TEXT_LAYOUTS[raw.posterStyle] || TEXT_LAYOUTS.centered;
  const density = clamp(0.5 + (Number(raw.density) || 8) * 0.04, 0.4, 2);
  const title = String(raw.title || raw.name || 'YOUR TITLE').trim().slice(0, 40).toUpperCase();
  const subtitle = String(raw.eyebrow || raw.label || '').trim().slice(0, 60);

  return {
    name: String(raw.name || 'Imported preset').slice(0, 60),
    style,
    colors: { bg, inner, outer, accent, text },
    layout: {
      visualX: lay.visualX, visualY: lay.visualY, visualSize: 0.52,
      textY: lay.textY, textAlign: lay.textAlign, titleSize: lay.titleSize,
      font: lay.font, uppercase: true, border: false, borderColor: accent,
      banner: false, bannerPos: 'top', bannerColor: null, patternAngle: 0,
    },
    title: title || 'YOUR TITLE',
    subtitle,
    density,
    seed: Number(raw.seed) || undefined,
    gradientBg: !!raw.bgGradient,
    grain: true,
    grainAmount: 0.18,
    width,
    height,
    ratioKey: ratioKeyFor(width, height),
    source: { kind: 'poster-preset-studio', from: String(raw.id || '') },
  };
}

// Read the text of one preset JSON file.
// Accepts: an array, { presets: [...] }, one preset, or a saved-list entry { name, studio, preset }.
// Each preset can hold its own "studio" (or "target") field; that wins over the menu choice.
// Returns { entries: [...saved-list entries], skipped: number, error: string|null }.
export function parsePresetsFile(text, defaultStudio = 'jpg', opts = {}) {
  let data;
  try {
    data = JSON.parse(String(text));
  } catch {
    return { entries: [], skipped: 0, error: 'The file is not valid JSON.' };
  }

  let list;
  if (Array.isArray(data)) list = data;
  else if (data && typeof data === 'object') {
    if (Array.isArray(data.presets)) list = data.presets;
    else if (Array.isArray(data.recipes)) list = data.recipes;
    else if (data.preset && typeof data.preset === 'object' && typeof data.colors !== 'object') list = [data];
    else if (data.colors || data.pattern) list = [data];
    else list = [];
  } else {
    list = [];
  }

  const fallbackStudio = normalizeStudio(defaultStudio) || 'jpg';
  const names = Array.isArray(opts.existingNames) ? [...opts.existingNames] : [];
  const makeId = typeof opts.makeId === 'function' ? opts.makeId : () => uid('preset');
  const entries = [];
  let skipped = 0;

  for (const item of list) {
    if (!item || typeof item !== 'object') { skipped++; continue; }
    const wrapped = item.preset && typeof item.preset === 'object' && typeof item.colors !== 'object';
    const inner = wrapped ? item.preset : item;

    let preset = null;
    if (isSamelookPreset(inner)) {
      preset = deepClone(inner);
    } else if (isStudioPreset(inner)) {
      preset = convertStudioPreset(inner);
    }
    if (!preset) { skipped++; continue; }

    const studio = normalizeStudio(pickStudioField(item))
      || normalizeStudio(pickStudioField(inner))
      || fallbackStudio;

    const baseName = String(item.name || preset.name || 'Imported preset').trim().slice(0, 48) || 'Imported preset';
    const name = uniqueName(baseName, names);
    names.push(name);
    const id = makeId();
    preset.id = id;
    preset.name = name;

    entries.push({
      id,
      name,
      savedAt: Date.now(),
      studio,
      preset: normalizePreset(preset),
    });
  }

  return { entries, skipped, error: null };
}

function pickStudioField(obj) {
  if (!obj || typeof obj !== 'object') return null;
  return obj.studio || obj.target || obj.targetStudio || obj.studioTarget || obj.category || null;
}
