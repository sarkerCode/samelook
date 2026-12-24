// Preset model: create from analysis, defaults, sample presets, palette helpers.

import {
  clamp, normalizeHex, hslToHex, mix, lighten, darken, colorDist, deepClone, uid,
} from './util.js';

export const RATIOS = {
  '1:1': { label: 'Square · 1:1', w: 1080, h: 1080 },
  '4:5': { label: 'Portrait · 4:5', w: 1080, h: 1350 },
  '3:4': { label: 'Portrait · 3:4', w: 1080, h: 1440 },
  '2:3': { label: 'Portrait · 2:3', w: 1080, h: 1620 },
  '16:9': { label: 'Landscape · 16:9', w: 1920, h: 1080 },
  '9:16': { label: 'Story · 9:16', w: 1080, h: 1920 },
  custom: { label: 'Custom size', w: 1080, h: 1080 },
};

export function randomSeed() {
  return Math.floor(1000 + Math.random() * 899000);
}

function nearestRatio(w, h) {
  const r = w / h;
  let best = 'custom', bestDiff = Infinity;
  for (const [key, def] of Object.entries(RATIOS)) {
    if (key === 'custom') continue;
    const diff = Math.abs(def.w / def.h - r) / r;
    if (diff < bestDiff) { bestDiff = diff; best = key; }
  }
  if (bestDiff <= 0.045) return { ratioKey: best, width: RATIOS[best].w, height: RATIOS[best].h };
  const width = 1080;
  const height = clamp(Math.round(width * h / w), 360, 3000);
  return { ratioKey: 'custom', width, height };
}

export function createPresetFromAnalysis(analysis, meta = {}) {
  const c = analysis.colors;
  const L = analysis.layout;
  const size = nearestRatio(meta.imageWidth || 1080, meta.imageHeight || 1080);
  const style = analysis.style || 'gradient';

  return {
    id: uid('preset'),
    name: '',
    createdAt: Date.now(),
    source: {
      fileName: meta.fileName || 'image',
      imageWidth: meta.imageWidth || 0,
      imageHeight: meta.imageHeight || 0,
      styleGuess: style,
      styleConfidence: analysis.styleConfidence,
      mood: analysis.mood,
      summary: analysis.summary,
      palette: c.palette || [],
      features: analysis.features || {},
    },
    colors: {
      bg: c.bg,
      inner: c.inner,
      outer: c.outer,
      accent: c.accent,
      text: c.text,
    },
    style,
    layout: {
      visualX: L.visualX,
      visualY: L.visualY,
      visualSize: L.visualSize,
      textY: L.textY,
      textAlign: L.textAlign || 'center',
      titleSize: L.titleSize || 0.085,
      font: L.font || 'sans',
      uppercase: !!L.uppercase,
      border: !!L.border,
      borderColor: L.borderColor || c.accent,
      banner: !!L.banner,
      bannerPos: L.bannerPos || 'top',
      bannerColor: L.bannerColor || null,
      patternAngle: L.patternAngle ?? 0,
    },
    title: 'YOUR TITLE',
    subtitle: 'NEW COLLECTION',
    density: style === 'noise' ? 1.15 : 1,
    seed: randomSeed(),
    gradientBg: true,
    grain: true,
    grainAmount: 0.22,
    width: size.width,
    height: size.height,
    ratioKey: size.ratioKey,
  };
}

export function normalizePreset(raw) {
  const p = deepClone(raw || {});
  p.id = p.id || uid('preset');
  p.name = typeof p.name === 'string' ? p.name : '';
  p.style = p.style || 'gradient';
  p.title = typeof p.title === 'string' ? p.title : 'YOUR TITLE';
  p.subtitle = typeof p.subtitle === 'string' ? p.subtitle : '';
  p.colors = Object.assign(
    { bg: '#101322', inner: '#5b5bf0', outer: '#2b1e6f', accent: '#ff5c8a', text: '#ffffff' },
    p.colors || {},
  );
  for (const k of ['bg', 'inner', 'outer', 'accent', 'text']) {
    p.colors[k] = normalizeHex(p.colors[k]) || '#888888';
  }
  const L = Object.assign({
    visualX: 0.5, visualY: 0.5, visualSize: 0.5,
    textY: 0.82, textAlign: 'center', titleSize: 0.085, font: 'sans',
    uppercase: true, border: false, borderColor: p.colors.accent,
    banner: false, bannerPos: 'top', bannerColor: null, patternAngle: 0,
  }, p.layout || {});
  L.visualX = clamp(Number(L.visualX) || 0.5, 0.08, 0.92);
  L.visualY = clamp(Number(L.visualY) || 0.5, 0.08, 0.92);
  L.visualSize = clamp(Number(L.visualSize) || 0.5, 0.2, 0.8);
  L.textY = clamp(Number(L.textY) || 0.82, 0.04, 0.96);
  L.titleSize = clamp(Number(L.titleSize) || 0.085, 0.025, 0.2);
  L.font = ['sans', 'display', 'serif', 'light'].includes(L.font) ? L.font : 'sans';
  L.textAlign = ['left', 'center', 'right'].includes(L.textAlign) ? L.textAlign : 'center';
  L.patternAngle = clamp(Number(L.patternAngle) || 0, 0, 180);
  L.borderColor = normalizeHex(L.borderColor) || p.colors.accent;
  L.bannerColor = normalizeHex(L.bannerColor) || null;
  p.layout = L;
  p.density = clamp(Number(p.density) || 1, 0.4, 2);
  p.seed = (Number(p.seed) >>> 0) || randomSeed();
  p.gradientBg = p.gradientBg !== false;
  p.grain = p.grain !== false;
  p.grainAmount = clamp(Number.isFinite(Number(p.grainAmount)) ? Number(p.grainAmount) : 0.22, 0, 1);
  p.effect = typeof p.effect === 'string' && p.effect ? p.effect : null;
  p.width = clamp(Math.round(Number(p.width) || 1080), 320, 4096);
  p.height = clamp(Math.round(Number(p.height) || 1080), 320, 4096);
  p.ratioKey = p.ratioKey || 'custom';
  p.source = p.source || null;
  return p;
}

export function duplicatePreset(preset, name) {
  const copy = deepClone(preset);
  copy.id = uid('preset');
  copy.name = name || (preset.name ? preset.name + ' copy' : 'Untitled preset');
  copy.createdAt = Date.now();
  return copy;
}

export function uniqueName(base, existingNames) {
  const names = new Set(existingNames.map((n) => n.toLowerCase()));
  if (!names.has(base.toLowerCase())) return base;
  let i = 2;
  while (names.has(`${base} ${i}`.toLowerCase())) i++;
  return `${base} ${i}`;
}

// A fresh, harmonious palette (keeps the dark/light feel of the current one).
export function randomPalette(current, useLight = null) {
  const h = Math.random() * 360;
  const dark = useLight === null
    ? (current && current.bg ? (current.bg && isDark(current.bg)) : Math.random() < 0.55)
    : !useLight;
  const bg = dark
    ? hslToHex(h + Math.random() * 30, 0.3 + Math.random() * 0.25, 0.08 + Math.random() * 0.06)
    : hslToHex(h + Math.random() * 30, 0.22 + Math.random() * 0.25, 0.9 + Math.random() * 0.05);
  const inner = hslToHex(h + 15 + Math.random() * 35, 0.62 + Math.random() * 0.22, dark ? 0.42 + Math.random() * 0.14 : 0.4 + Math.random() * 0.12);
  const outer = hslToHex(h - 25 - Math.random() * 40, 0.62 + Math.random() * 0.2, dark ? 0.25 + Math.random() * 0.1 : 0.3 + Math.random() * 0.12);
  const accent = hslToHex(h + 140 + Math.random() * 80, 0.78 + Math.random() * 0.15, dark ? 0.56 + Math.random() * 0.08 : 0.44 + Math.random() * 0.08);
  const text = dark ? hslToHex(h, 0.12, 0.95) : hslToHex(h, 0.2, 0.1);
  return { bg, inner, outer, accent, text };
}

function isDark(hex) {
  const h = String(hex).replace('#', '');
  if (h.length < 6) return true;
  const r = parseInt(h.slice(0, 2), 16), g = parseInt(h.slice(2, 4), 16), b = parseInt(h.slice(4, 6), 16);
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) < 140;
}

export function builtInSamples() {
  const samples = [];

  samples.push(normalizePreset({
    id: 'sample-neon-waves',
    name: 'Sample · Neon waves',
    style: 'waves',
    colors: { bg: '#0e0b28', inner: '#6d5dfc', outer: '#1f8fff', accent: '#ff4d7d', text: '#ffffff' },
    layout: {
      visualX: 0.55, visualY: 0.4, visualSize: 0.52, textY: 0.83, textAlign: 'left',
      titleSize: 0.1, font: 'display', uppercase: true, border: false, banner: false,
      bannerPos: 'top', bannerColor: null, patternAngle: 0,
    },
    title: 'FUTURE SOUND',
    subtitle: 'LIVE SESSION · 2026',
    density: 1.15, seed: 20261, gradientBg: true, grain: true, grainAmount: 0.22,
    width: 1080, height: 1350, ratioKey: '4:5',
  }));

  samples.push(normalizePreset({
    id: 'sample-sunset-orbs',
    name: 'Sample · Sunset orbs',
    style: 'orbs',
    colors: { bg: '#f7efe6', inner: '#ff7a45', outer: '#ffb199', accent: '#3d2c8d', text: '#2a1a3e' },
    layout: {
      visualX: 0.5, visualY: 0.46, visualSize: 0.58, textY: 0.87, textAlign: 'center',
      titleSize: 0.11, font: 'display', uppercase: true, border: true, borderColor: '#3d2c8d',
      banner: false, bannerPos: 'top', bannerColor: null, patternAngle: 0,
    },
    title: 'SLOW SUMMER',
    subtitle: 'A SEASON IN COLOR',
    density: 1.1, seed: 87412, gradientBg: true, grain: true, grainAmount: 0.16,
    width: 1080, height: 1080, ratioKey: '1:1',
  }));

  samples.push(normalizePreset({
    id: 'sample-bauhaus-grid',
    name: 'Sample · Bauhaus grid',
    style: 'geometric',
    colors: { bg: '#f3efe4', inner: '#1f4fd8', outer: '#f2b705', accent: '#e6482e', text: '#161616' },
    layout: {
      visualX: 0.5, visualY: 0.38, visualSize: 0.56, textY: 0.86, textAlign: 'center',
      titleSize: 0.12, font: 'display', uppercase: true, border: true, borderColor: '#161616',
      banner: false, bannerPos: 'top', bannerColor: null, patternAngle: 0,
    },
    title: 'DESIGN WEEK',
    subtitle: 'EXHIBITION · HALL 4',
    density: 1.2, seed: 55109, gradientBg: false, grain: true, grainAmount: 0.18,
    width: 1080, height: 1440, ratioKey: '3:4',
  }));

  return samples;
}
