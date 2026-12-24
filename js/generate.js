// Vector poster generator. Takes a preset and returns a complete SVG string.
// The poster uses the preset colours, layout, text settings and pattern style.

import { mulberry32, clamp, mix, mixHsl, lighten, darken, shiftHue, contrastRatio } from './util.js';
import { EXTRA_STYLES, EXTRA_RECIPES, ANGLE_STYLES } from './recipes.js';
import { EFFECT_DRAWERS } from './effects.js';

const BASE_STYLES = [
  { id: 'gradient', label: 'Gradient glow' },
  { id: 'waves', label: 'Layered waves' },
  { id: 'orbs', label: '3D orbs' },
  { id: 'mesh', label: 'Mesh gradient' },
  { id: 'geometric', label: 'Geometric shapes', hard: true },
  { id: 'stripes', label: 'Stripes', hard: true },
  { id: 'rings', label: 'Moire rings', hard: true },
  { id: 'noise', label: 'Grain texture' },
];

export const STYLES = [...BASE_STYLES, ...EXTRA_STYLES];
export const STYLE_LABELS = Object.fromEntries(STYLES.map((s) => [s.id, s.label]));
export const STYLE_HAS_ANGLE = new Set(ANGLE_STYLES);
export const HARD_STYLE_IDS = new Set(STYLES.filter((s) => s.hard).map((s) => s.id));

// Recipe family name for a style id (used by the Poster-Set recipe mix).
export function styleGroupOf(id) {
  const s = STYLES.find((x) => x.id === id);
  return s ? (s.group || 'Classic patterns') : 'Classic patterns';
}

// <option> list with one <optgroup> per recipe family.
export function styleOptionsHTML() {
  const groups = new Map();
  for (const s of STYLES) {
    const g = s.group || 'Classic patterns';
    if (!groups.has(g)) groups.set(g, []);
    groups.get(g).push(s);
  }
  return [...groups].map(([g, list]) =>
    `<optgroup label="${g}">` + list.map((s) => `<option value="${s.id}">${s.label}</option>`).join('') + '</optgroup>',
  ).join('');
}

export const FONT_OPTIONS = [
  { id: 'sans', label: 'Bold sans' },
  { id: 'display', label: 'Display black' },
  { id: 'serif', label: 'Classic serif' },
  { id: 'light', label: 'Light modern' },
];

const FONTS = {
  sans: { family: "Arial, Helvetica, sans-serif", weight: 700, factor: 0.64 },
  display: { family: "'Arial Black', Impact, 'Helvetica Neue', sans-serif", weight: 900, factor: 0.8 },
  serif: { family: "Georgia, 'Times New Roman', serif", weight: 700, factor: 0.72 },
  light: { family: "'Helvetica Neue', Arial, sans-serif", weight: 300, factor: 0.57 },
};

const esc = (s) => String(s == null ? '' : s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&apos;');

const f1 = (n) => (Math.round(n * 10) / 10).toString();
const f2 = (n) => (Math.round(n * 100) / 100).toString();

// ---------------------------------------------------------------------------
// Public: generate poster SVG
// ---------------------------------------------------------------------------
export function generateSVG(preset, opts = {}) {
  const p = preset;
  const ratio = p.height / p.width;
  const W = 1000;
  const H = Math.round(W * ratio);
  const outW = Math.round(opts.width || p.width || 1080);
  const outH = Math.round(opts.height || outW * ratio);
  const c = p.colors;
  const L = p.layout;
  const rng = mulberry32((p.seed >>> 0) || 1);
  const density = clamp(p.density ?? 1, 0.4, 2);
  const minDim = Math.min(W, H);
  const R = clamp(L.visualSize ?? 0.5, 0.2, 0.8) * minDim;
  const cx = clamp(L.visualX, 0.08, 0.92) * W;
  const cy = clamp(L.visualY, 0.08, 0.92) * H;

  const g = { W, H, cx, cy, R, minDim, c, density, rng, angle: L.patternAngle ?? 0 };

  let defs = '';
  let body = '';

  // Background
  if (p.gradientBg) {
    defs += `<linearGradient id="bgGrad" x1="0" y1="0" x2="1" y2="1">` +
      `<stop offset="0" stop-color="${mix(c.bg, c.inner, 0.18)}"/>` +
      `<stop offset="0.55" stop-color="${c.bg}"/>` +
      `<stop offset="1" stop-color="${mix(c.bg, c.outer, 0.52)}"/>` +
      `</linearGradient>`;
    body += `<rect width="${W}" height="${H}" fill="url(#bgGrad)"/>`;
  } else {
    body += `<rect width="${W}" height="${H}" fill="${c.bg}"/>`;
  }

  // Pattern
  let pattern = { defs: '', svg: '' };
  switch (p.style) {
    case 'waves': pattern = patWaves(g); break;
    case 'orbs': pattern = patOrbs(g); break;
    case 'mesh': pattern = patMesh(g); break;
    case 'geometric': pattern = patGeometric(g); break;
    case 'stripes': pattern = patStripes(g); break;
    case 'rings': pattern = patRings(g); break;
    case 'noise': pattern = patNoise(g); break;
    case 'gradient': pattern = patGradient(g); break;
    default:
      pattern = EXTRA_RECIPES[p.style] ? EXTRA_RECIPES[p.style](g) : patGradient(g);
      break;
  }
  defs += pattern.defs;
  body += pattern.svg;

  // Banner (title band)
  let textBlock = { defs: '', svg: '' };
  if (L.banner) {
    const ban = renderBanner(p, g);
    body += ban.svg;
    textBlock = { defs: '', svg: ban.text };
  }

  // Border frame (over the banner, under the text)
  if (L.border) {
    const inset = minDim * 0.028;
    const col = L.borderColor || c.accent;
    body += `<rect x="${f1(inset)}" y="${f1(inset)}" width="${f1(W - inset * 2)}" height="${f1(H - inset * 2)}" rx="${f1(minDim * 0.018)}" fill="none" stroke="${col}" stroke-width="${f1(Math.max(3, minDim * 0.008))}"/>`;
  }

  // Free text block
  if (!L.banner) {
    textBlock = renderFreeText(p, g);
    defs += textBlock.defs;
  }
  body += textBlock.svg;

  // Grain overlay
  if (p.grain && p.grainAmount > 0.015) {
    const amt = clamp(p.grainAmount, 0, 1);
    const seed = ((p.seed >>> 0) % 89) + 3;
    defs += `<filter id="grainF" x="0" y="0" width="100%" height="100%">` +
      `<feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="${seed}" stitchTiles="stitch" result="t"/>` +
      `<feColorMatrix in="t" type="saturate" values="0"/>` +
      `</filter>`;
    body += `<rect width="${W}" height="${H}" filter="url(#grainF)" opacity="${f2(0.1 + amt * 0.3)}" style="mix-blend-mode:overlay" pointer-events="none"/>`;
  }

  // Finish effect overlay (on top of the whole design)
  if (p.effect && EFFECT_DRAWERS[p.effect]) {
    const fx = EFFECT_DRAWERS[p.effect](g);
    defs += fx.defs;
    body += `<g pointer-events="none">${fx.svg}</g>`;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${outW}" height="${outH}" viewBox="0 0 ${W} ${H}">` +
    `<defs>${defs}</defs>${body}</svg>`;
}

// ---------------------------------------------------------------------------
// Text helpers
// ---------------------------------------------------------------------------
function estWidth(text, size, factor, trackEm) {
  return [...String(text)].length * (factor + trackEm) * size;
}

function fitTitleSize(text, size, factor, trackEm, maxW) {
  if (!text) return size;
  const w = estWidth(text, size, factor, trackEm);
  return w > maxW ? size * (maxW / w) : size;
}

function fontAttrs(f) {
  return `font-family="${f.family}" font-weight="${f.weight}"`;
}

function renderBanner(p, g) {
  const { W, H, c, minDim } = g;
  const L = p.layout;
  const f = FONTS[L.font] || FONTS.sans;
  const titleText = L.uppercase ? String(p.title || '').toUpperCase() : String(p.title || '');
  const subText = String(p.subtitle || '').trim();
  const margin = W * 0.075;
  const maxW = W - margin * 2 - W * 0.03;
  const titleTrack = L.font === 'display' ? 0.015 : 0;
  let fs = clamp(L.titleSize, 0.025, 0.2) * minDim;
  fs = fitTitleSize(titleText, fs, f.factor * (L.uppercase ? 1.05 : 1), titleTrack, maxW);
  let subSize = clamp(fs * 0.3, minDim * 0.012, minDim * 0.05);
  const subTrack = 0.22;
  if (subText) {
    const sw = estWidth(subText, subSize, 0.63, subTrack);
    if (sw > maxW) subSize *= maxW / sw;
  }
  const contentH = fs * 0.95 + (subText ? subSize * 1.75 : 0);
  const bannerH = clamp(contentH * 1.5, H * 0.09, H * 0.3);
  const y0 = L.bannerPos === 'bottom' ? H - bannerH : 0;
  const fill = L.bannerColor || c.accent;
  const textColor = contrastRatio(c.text, fill) >= 2.0
    ? c.text
    : (contrastRatio('#ffffff', fill) > contrastRatio('#141414', fill) ? '#ffffff' : '#141414');

  const blockTop = y0 + (bannerH - contentH) / 2;
  const titleBase = blockTop + fs * 0.8;
  const subBase = titleBase + fs * 0.14 + subSize * 1.35;
  const x = W / 2;

  let svg = `<rect x="0" y="${f1(y0)}" width="${W}" height="${f1(bannerH)}" fill="${fill}"/>`;
  let text = '';
  if (titleText) {
    text += `<text x="${f1(x)}" y="${f1(titleBase)}" fill="${textColor}" ${fontAttrs(f)} font-size="${f2(fs)}" letter-spacing="${f2(fs * titleTrack)}" text-anchor="middle">${esc(titleText)}</text>`;
  }
  if (subText) {
    text += `<text x="${f1(x)}" y="${f1(subBase)}" fill="${textColor}" fill-opacity="0.86" font-family="Arial, Helvetica, sans-serif" font-weight="600" font-size="${f2(subSize)}" letter-spacing="${f2(subSize * subTrack)}" text-anchor="middle">${esc(subText)}</text>`;
  }
  return { svg, text };
}

function renderFreeText(p, g) {
  const { W, H, c, minDim } = g;
  const L = p.layout;
  const f = FONTS[L.font] || FONTS.sans;
  const titleText = L.uppercase ? String(p.title || '').toUpperCase() : String(p.title || '');
  const subText = String(p.subtitle || '').trim();
  const margin = W * 0.075;
  const maxW = W - margin * 2;
  const titleTrack = L.font === 'display' ? 0.015 : L.font === 'light' ? 0.01 : 0;
  let fs = clamp(L.titleSize, 0.025, 0.2) * minDim;
  fs = fitTitleSize(titleText, fs, f.factor * (L.uppercase ? 1.05 : 1), titleTrack, maxW * 0.98);
  let subSize = clamp(fs * 0.3, minDim * 0.012, minDim * 0.05);
  const subTrack = 0.22;
  if (subText) {
    const sw = estWidth(subText, subSize, 0.63, subTrack);
    if (sw > maxW) subSize *= maxW / sw;
  }
  const blockH = fs + (subText ? subSize * 1.6 : 0);
  const centerY = clamp(L.textY, 0.02, 1) * H;
  let top = centerY - blockH / 2;
  top = clamp(top, H * 0.045, Math.max(H * 0.045, H * 0.955 - blockH));
  const titleBase = top + fs * 0.82;
  const subBase = top + fs * 1.02 + subSize * 0.95;

  let x, anchor;
  if (L.textAlign === 'left') { x = margin; anchor = 'start'; }
  else if (L.textAlign === 'right') { x = W - margin; anchor = 'end'; }
  else { x = W / 2; anchor = 'middle'; }

  let svg = '';
  let defs = '';
  // For hard-edged patterns, put a soft wash behind the title when it overlaps the pattern.
  if (HARD_STYLE_IDS.has(p.style)) {
    const scrimTop = top - fs * 0.5;
    const scrimBottom = top + blockH + fs * 0.35;
    if (scrimBottom > g.cy - g.R * 1.02 && scrimTop < g.cy + g.R * 1.02) {
      defs += `<linearGradient id="textScrim" x1="0" y1="0" x2="0" y2="1">` +
        `<stop offset="0" stop-color="${c.bg}" stop-opacity="0"/>` +
        `<stop offset="0.24" stop-color="${c.bg}" stop-opacity="0.74"/>` +
        `<stop offset="0.8" stop-color="${c.bg}" stop-opacity="0.74"/>` +
        `<stop offset="1" stop-color="${c.bg}" stop-opacity="0"/>` +
        `</linearGradient>`;
      svg += `<rect x="0" y="${f1(scrimTop)}" width="${W}" height="${f1(scrimBottom - scrimTop)}" fill="url(#textScrim)"/>`;
    }
  }
  if (titleText) {
    svg += `<text x="${f1(x)}" y="${f1(titleBase)}" fill="${c.text}" ${fontAttrs(f)} font-size="${f2(fs)}" letter-spacing="${f2(fs * titleTrack)}" text-anchor="${anchor}">${esc(titleText)}</text>`;
  }
  if (subText && L.font !== 'display') {
    svg += `<text x="${f1(x)}" y="${f1(subBase)}" fill="${c.text}" fill-opacity="0.86" font-family="Arial, Helvetica, sans-serif" font-weight="600" font-size="${f2(subSize)}" letter-spacing="${f2(subSize * subTrack)}" text-anchor="${anchor}">${esc(subText)}</text>`;
  } else if (subText) {
    svg += `<text x="${f1(x)}" y="${f1(subBase)}" fill="${c.text}" fill-opacity="0.86" font-family="Arial, Helvetica, sans-serif" font-weight="700" font-size="${f2(subSize)}" letter-spacing="${f2(subSize * subTrack)}" text-anchor="${anchor}">${esc(subText)}</text>`;
  }
  return { defs, svg };
}

// ---------------------------------------------------------------------------
// Pattern: gradient glow
// ---------------------------------------------------------------------------
function patGradient(g) {
  const { cx, cy, R, c, rng, density } = g;
  let defs = '';
  let svg = '';

  // Soft halo
  defs += `<radialGradient id="gHalo" cx="50%" cy="50%" r="50%">` +
    `<stop offset="0%" stop-color="${lighten(mix(c.inner, c.accent, 0.2), 0.1)}" stop-opacity="0.95"/>` +
    `<stop offset="55%" stop-color="${c.inner}" stop-opacity="0.55"/>` +
    `<stop offset="100%" stop-color="${c.outer}" stop-opacity="0"/>` +
    `</radialGradient>`;
  svg += `<circle cx="${f1(cx)}" cy="${f1(cy)}" r="${f1(R * 1.05)}" fill="url(#gHalo)"/>`;

  // Sweep ribbon behind the core
  const bandLen = R * 2.1, bandH = R * 0.16;
  svg += `<g transform="rotate(-24 ${f1(cx)} ${f1(cy)})">` +
    `<rect x="${f1(cx - bandLen / 2)}" y="${f1(cy - bandH / 2)}" width="${f1(bandLen)}" height="${f1(bandH)}" rx="${f1(bandH / 2)}" fill="${c.accent}" opacity="0.9"/>` +
    `<rect x="${f1(cx - bandLen * 0.4)}" y="${f1(cy + bandH * 1.25)}" width="${f1(bandLen * 0.8)}" height="${f1(bandH * 0.42)}" rx="${f1(bandH * 0.21)}" fill="${lighten(c.inner, 0.35)}" opacity="0.55"/>` +
    `</g>`;

  // Core sphere
  const coreR = R * 0.5;
  defs += `<radialGradient id="gCore" cx="35%" cy="28%" r="82%">` +
    `<stop offset="0%" stop-color="${lighten(c.inner, 0.5)}"/>` +
    `<stop offset="45%" stop-color="${c.inner}"/>` +
    `<stop offset="100%" stop-color="${mix(c.inner, c.outer, 0.65)}"/>` +
    `</radialGradient>`;
  svg += `<circle cx="${f1(cx)}" cy="${f1(cy + R * 0.02)}" r="${f1(coreR)}" fill="url(#gCore)"/>`;

  // Orbit rings
  const ringCount = Math.round(2 + density * 2);
  for (let i = 0; i < ringCount; i++) {
    const rr = R * (0.66 + i * 0.13);
    svg += `<circle cx="${f1(cx)}" cy="${f1(cy)}" r="${f1(rr)}" fill="none" stroke="${lighten(c.text, 0.1)}" stroke-opacity="${f2(0.22 - i * 0.04)}" stroke-width="${f1(Math.max(2, R * 0.012))}"/>`;
  }

  // Small sparkles
  const dots = Math.round(8 + density * 8);
  for (let i = 0; i < dots; i++) {
    const a = rng() * Math.PI * 2;
    const d = R * (0.68 + rng() * 0.55);
    const x = clamp(cx + Math.cos(a) * d, 20, g.W - 20);
    const y = clamp(cy + Math.sin(a) * d, 20, g.H - 20);
    const s = R * (0.008 + rng() * 0.022);
    svg += `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(s)}" fill="${i % 3 === 0 ? c.accent : lighten(c.text, 0.2)}" opacity="${f2(0.4 + rng() * 0.45)}"/>`;
  }
  return { defs, svg };
}

// ---------------------------------------------------------------------------
// Pattern: layered waves
// ---------------------------------------------------------------------------
function patWaves(g) {
  const { W, H, cx, cy, R, c, rng, density } = g;
  const layers = Math.round(6 + density * 4);
  const amp = R * (0.14 + rng() * 0.05);
  const freq = 1.05 + rng() * 0.65;
  const phase = rng() * Math.PI * 2;
  const ramp = [
    mix(c.outer, c.bg, 0.3), c.outer, mixHsl(c.outer, c.inner, 0.55), c.inner,
    mixHsl(c.inner, c.accent, 0.5), c.accent, mix(c.accent, c.bg, 0.28),
  ];

  let svg = '';
  // Sun / moon disc above the waves (uses the inner colour, like the source sun)
  const defs = `<radialGradient id="sunHalo" cx="50%" cy="50%" r="50%">` +
    `<stop offset="0%" stop-color="${lighten(c.inner, 0.1)}" stop-opacity="0.42"/>` +
    `<stop offset="55%" stop-color="${c.inner}" stop-opacity="0.16"/>` +
    `<stop offset="100%" stop-color="${c.inner}" stop-opacity="0"/>` +
    `</radialGradient>`;
  const sunX = clamp(cx + R * 0.16, R * 0.22, W - R * 0.22);
  const sunY = Math.max(R * 0.3 + H * 0.03, cy - R * 0.74);
  svg += `<circle cx="${f1(sunX)}" cy="${f1(sunY)}" r="${f1(R * 0.5)}" fill="url(#sunHalo)"/>`;
  svg += `<circle cx="${f1(sunX)}" cy="${f1(sunY)}" r="${f1(R * 0.17)}" fill="${lighten(c.inner, 0.1)}"/>`;
  svg += `<circle cx="${f1(sunX)}" cy="${f1(sunY)}" r="${f1(R * 0.24)}" fill="none" stroke="${c.inner}" stroke-opacity="0.38" stroke-width="${f1(Math.max(2, R * 0.012))}"/>`;

  const span = R * 1.15;
  const step = span / layers;
  const startY = cy - R * 0.5;
  const N = 40;
  for (let i = 0; i < layers; i++) {
    const y0 = startY + i * step;
    const a = amp * (0.8 + rng() * 0.5);
    const ph = phase + i * 0.62;
    let d = `M 0 ${H}`;
    for (let k = 0; k <= N; k++) {
      const x = (k / N) * W;
      const y = y0 +
        a * Math.sin(freq * 2 * Math.PI * (x / W) + ph) +
        a * 0.38 * Math.sin(freq * 2.7 * 2 * Math.PI * (x / W) + phase * 1.6 + i * 0.35);
      d += ` L ${f1(x)} ${f1(y)}`;
    }
    d += ` L ${W} ${H} Z`;
    const ci = Math.min(ramp.length - 1, Math.round((i / Math.max(1, layers - 1)) * (ramp.length - 1)));
    svg += `<path d="${d}" fill="${ramp[ci]}"/>`;
  }
  return { defs, svg };
}

// ---------------------------------------------------------------------------
// Pattern: 3D orbs
// ---------------------------------------------------------------------------
function patOrbs(g) {
  const { W, H, cx, cy, R, c, rng, density } = g;
  const count = Math.round(3 + density * 3);
  const palette = [c.accent, c.outer, mix(c.inner, c.accent, 0.5), shiftHue(c.accent, 28), shiftHue(c.inner, -25), mix(c.outer, c.accent, 0.5)];
  const mainR = R * 0.46;
  const orbs = [{ x: cx, y: cy, r: mainR, col: c.inner }];
  const marginX = 0.08 * W, marginY = 0.08 * H;
  for (let i = 0; i < count - 1; i++) {
    const ang = rng() * Math.PI * 2;
    const dist = R * (0.58 + rng() * 0.42);
    const r = R * (0.13 + rng() * 0.22);
    const x = clamp(cx + Math.cos(ang) * dist, marginX + r, W - marginX - r);
    const y = clamp(cy + Math.sin(ang) * dist, marginY + r, H - marginY - r);
    orbs.push({ x, y, r, col: palette[i % palette.length] });
  }
  orbs.sort((a, b) => b.r - a.r);

  let defs = '';
  let svg = '';
  orbs.forEach((o, i) => {
    defs += `<radialGradient id="orb${i}" cx="34%" cy="28%" r="80%">` +
      `<stop offset="0%" stop-color="${lighten(o.col, 0.58)}"/>` +
      `<stop offset="36%" stop-color="${lighten(o.col, 0.12)}"/>` +
      `<stop offset="72%" stop-color="${o.col}"/>` +
      `<stop offset="100%" stop-color="${darken(o.col, 0.42)}"/>` +
      `</radialGradient>`;
    // Shadow
    svg += `<ellipse cx="${f1(o.x + o.r * 0.14)}" cy="${f1(o.y + o.r * 0.97)}" rx="${f1(o.r * 0.82)}" ry="${f1(o.r * 0.17)}" fill="${darken(c.bg, 0.5)}" opacity="0.26"/>`;
    svg += `<circle cx="${f1(o.x)}" cy="${f1(o.y)}" r="${f1(o.r)}" fill="url(#orb${i})"/>`;
    // Specular highlight
    const hx = o.x - o.r * 0.33, hy = o.y - o.r * 0.42;
    svg += `<ellipse cx="${f1(hx)}" cy="${f1(hy)}" rx="${f1(o.r * 0.21)}" ry="${f1(o.r * 0.13)}" fill="#ffffff" opacity="0.55" transform="rotate(-28 ${f1(hx)} ${f1(hy)})"/>`;
    // Thin rim light
    svg += `<circle cx="${f1(o.x)}" cy="${f1(o.y)}" r="${f1(o.r * 0.97)}" fill="none" stroke="${lighten(o.col, 0.5)}" stroke-opacity="0.22" stroke-width="${f1(Math.max(1.5, o.r * 0.03))}"/>`;
  });

  // Floating dust
  for (let i = 0; i < 14; i++) {
    const a = rng() * Math.PI * 2;
    const d = R * (0.2 + rng() * 0.95);
    const x = clamp(cx + Math.cos(a) * d, 16, W - 16);
    const y = clamp(cy + Math.sin(a) * d, 16, H - 16);
    svg += `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(2 + rng() * 4)}" fill="${lighten(c.text, 0.2)}" opacity="${f2(0.18 + rng() * 0.3)}"/>`;
  }
  return { defs, svg };
}

// ---------------------------------------------------------------------------
// Pattern: mesh gradient
// ---------------------------------------------------------------------------
function patMesh(g) {
  const { cx, cy, R, c, rng, density } = g;
  const blur = Math.max(30, R * 0.2);
  const defs = `<filter id="meshBlur" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="${f1(blur)}"/></filter>`;
  const cols = [
    lighten(c.inner, 0.06), lighten(c.outer, 0.12), lighten(c.accent, 0.2),
    shiftHue(c.accent, 30, 1.1, 0.1), shiftHue(c.inner, -28, 1.1, 0.08), shiftHue(c.outer, -26, 1.08, 0.1),
    mixHsl(c.inner, c.accent, 0.5), lighten(c.accent, 0.3), lighten(mixHsl(c.outer, c.accent, 0.5), 0.12),
  ];
  const blobs = Math.round(8 + density * 5);
  let svg = `<g filter="url(#meshBlur)">`;
  svg += `<ellipse cx="${f1(cx)}" cy="${f1(cy)}" rx="${f1(R * 0.72)}" ry="${f1(R * 0.68)}" fill="${mix(c.outer, c.inner, 0.55)}" opacity="0.95"/>`;
  for (let i = 0; i < blobs; i++) {
    const ang = (i / blobs) * Math.PI * 2 + rng() * 0.9;
    const dist = R * (0.14 + rng() * 0.62);
    const x = cx + Math.cos(ang) * dist;
    const y = cy + Math.sin(ang) * dist * 0.94;
    const rx = R * (0.4 + rng() * 0.36);
    const ry = R * (0.36 + rng() * 0.32);
    svg += `<ellipse cx="${f1(x)}" cy="${f1(y)}" rx="${f1(rx)}" ry="${f1(ry)}" fill="${cols[i % cols.length]}" opacity="0.92" transform="rotate(${Math.round(rng() * 180)} ${f1(x)} ${f1(y)})"/>`;
  }
  svg += `</g>`;
  // Crisp ring accents for a designed look
  svg += `<circle cx="${f1(cx)}" cy="${f1(cy)}" r="${f1(R * 1.0)}" fill="none" stroke="${lighten(c.text, 0.2)}" stroke-opacity="0.18" stroke-width="2.5"/>`;
  svg += `<circle cx="${f1(cx)}" cy="${f1(cy)}" r="${f1(R * 1.08)}" fill="none" stroke="${lighten(c.text, 0.2)}" stroke-opacity="0.09" stroke-width="2"/>`;
  return { defs, svg };
}

// ---------------------------------------------------------------------------
// Pattern: geometric shapes
// ---------------------------------------------------------------------------
function patGeometric(g) {
  const { W, H, cx, cy, R, c, rng, density } = g;
  const n = clamp(Math.round(2 + density * 1.8), 2, 5);
  const side = Math.min(R * 2.1, W * 0.84, H * 0.84);
  const cell = side / n;
  const x0 = clamp(cx - side / 2, W * 0.06, W * 0.94 - side);
  const y0 = clamp(cy - side / 2, H * 0.06, H * 0.94 - side);
  const cols = [
    c.inner, c.outer, c.accent, c.text,
    shiftHue(c.accent, -22, 1, 0.04), shiftHue(c.outer, 18, 1, 0.05),
    lighten(c.accent, 0.24), darken(c.outer, 0.12), lighten(c.inner, 0.2),
  ];

  let svg = '';
  // Soft backdrop panel to group the composition
  svg += `<rect x="${f1(x0)}" y="${f1(y0)}" width="${f1(side)}" height="${f1(side)}" rx="${f1(side * 0.06)}" fill="${mix(c.bg, c.outer, 0.28)}" opacity="0.5"/>`;

  const pad = cell * 0.07;
  const mid = Math.floor(n / 2);
  for (let gy = 0; gy < n; gy++) {
    for (let gx = 0; gx < n; gx++) {
      const cxp = x0 + gx * cell + cell / 2;
      const cyp = y0 + gy * cell + cell / 2;
      const isCenter = gx === mid && gy === mid && n % 2 === 1;
      if (!isCenter && rng() < 0.13) continue;
      const s = cell - pad * 2;
      const x = cxp - s / 2, y = cyp - s / 2;
      const shape = isCenter ? 0 : Math.floor(rng() * 7);
      const col = isCenter ? c.inner : cols[Math.floor(rng() * cols.length)];
      switch (shape) {
        case 0:
          svg += `<circle cx="${f1(cxp)}" cy="${f1(cyp)}" r="${f1(s / 2)}" fill="${col}"/>`;
          break;
        case 1: {
          const rot = [0, 90, 180, 270][Math.floor(rng() * 4)];
          svg += `<path d="M ${f1(x)} ${f1(y + s)} A ${f1(s / 2)} ${f1(s / 2)} 0 0 1 ${f1(x + s)} ${f1(y + s)} Z" fill="${col}" transform="rotate(${rot} ${f1(cxp)} ${f1(cyp)})"/>`;
          break;
        }
        case 2:
          svg += `<rect x="${f1(x)}" y="${f1(y)}" width="${f1(s)}" height="${f1(s)}" rx="${f1(s * 0.04)}" fill="${col}"/>`;
          break;
        case 3: {
          const rot = [0, 90, 180, 270][Math.floor(rng() * 4)];
          svg += `<path d="M ${f1(cxp)} ${f1(y)} L ${f1(x + s)} ${f1(y + s)} L ${f1(x)} ${f1(y + s)} Z" fill="${col}" transform="rotate(${rot} ${f1(cxp)} ${f1(cyp)})"/>`;
          break;
        }
        case 4:
          svg += `<circle cx="${f1(cxp)}" cy="${f1(cyp)}" r="${f1(s / 2 - s * 0.13)}" fill="none" stroke="${col}" stroke-width="${f1(s * 0.15)}"/>`;
          break;
        case 5: {
          const rot = [0, 90, 180, 270][Math.floor(rng() * 4)];
          svg += `<path d="M ${f1(x)} ${f1(y)} L ${f1(x + s)} ${f1(y)} A ${f1(s)} ${f1(s)} 0 0 1 ${f1(x)} ${f1(y + s)} Z" fill="${col}" transform="rotate(${rot} ${f1(cxp)} ${f1(cyp)})"/>`;
          break;
        }
        default: {
          for (let k = 0; k < 3; k++) {
            svg += `<rect x="${f1(x)}" y="${f1(y + k * (s / 3) + s * 0.03)}" width="${f1(s)}" height="${f1(s / 3 - s * 0.06)}" rx="${f1(s * 0.02)}" fill="${col}"/>`;
          }
          break;
        }
      }
    }
  }
  return { defs: '', svg };
}

// ---------------------------------------------------------------------------
// Pattern: stripes
// ---------------------------------------------------------------------------
function patStripes(g) {
  const { W, H, cx, cy, R, c, rng, density, angle } = g;
  const side = Math.min(R * 2.05, W * 0.86, H * 0.86);
  const x0 = clamp(cx - side / 2, W * 0.05, W * 0.95 - side);
  const y0 = clamp(cy - side / 2, H * 0.05, H * 0.95 - side);
  const pcx = x0 + side / 2, pcy = y0 + side / 2;
  const cols = [c.inner, c.accent, mix(c.inner, c.outer, 0.55), c.outer, mix(c.accent, c.inner, 0.35)];

  let defs = `<clipPath id="stripeClip"><rect x="${f1(x0)}" y="${f1(y0)}" width="${f1(side)}" height="${f1(side)}" rx="${f1(side * 0.07)}"/></clipPath>`;
  const big = side * 3;
  const base = Math.max(10, side * 0.075 / density);
  let stripes = '';
  let x = pcx - big / 2;
  let idx = Math.floor(rng() * cols.length);
  let guard = 0;
  while (x < pcx + big / 2 && guard < 400) {
    const w = base * (0.62 + rng() * 0.8);
    stripes += `<rect x="${f1(x)}" y="${f1(pcy - big / 2)}" width="${f1(w + 0.8)}" height="${f1(big)}" fill="${cols[idx % cols.length]}"/>`;
    x += w;
    idx++;
    guard++;
  }
  let svg = `<g clip-path="url(#stripeClip)"><g transform="rotate(${f1(angle)} ${f1(pcx)} ${f1(pcy)})">${stripes}</g></g>`;
  // Centre badge
  const badge = side * 0.21;
  svg += `<circle cx="${f1(pcx)}" cy="${f1(pcy)}" r="${f1(badge)}" fill="${c.bg}"/>`;
  svg += `<circle cx="${f1(pcx)}" cy="${f1(pcy)}" r="${f1(badge - side * 0.018)}" fill="none" stroke="${c.accent}" stroke-width="${f1(side * 0.022)}"/>`;
  svg += `<circle cx="${f1(pcx)}" cy="${f1(pcy)}" r="${f1(badge * 0.28)}" fill="${c.accent}"/>`;
  // Panel outline
  svg += `<rect x="${f1(x0)}" y="${f1(y0)}" width="${f1(side)}" height="${f1(side)}" rx="${f1(side * 0.07)}" fill="none" stroke="${lighten(c.text, 0.15)}" stroke-opacity="0.22" stroke-width="2.5"/>`;
  return { defs, svg };
}

// ---------------------------------------------------------------------------
// Pattern: moire rings
// ---------------------------------------------------------------------------
function patRings(g) {
  const { cx, cy, R, c, rng, density } = g;
  const count = Math.round(9 + density * 9);
  const maxR = R * 1.04;
  const step = maxR / count;
  const cols = [c.inner, c.accent, c.outer, mix(c.inner, c.accent, 0.5), c.text];
  let svg = `<circle cx="${f1(cx)}" cy="${f1(cy)}" r="${f1(maxR)}" fill="${mix(c.inner, c.bg, 0.62)}" opacity="0.7"/>`;
  const off = maxR * 0.032;
  for (let i = 0; i < count; i++) {
    const rr = step * (i + 0.58);
    const col = cols[i % cols.length];
    const sw = Math.max(2.5, step * (0.3 + rng() * 0.3));
    const ox = cx + (i % 2 === 0 ? -off : off);
    const oy = cy + (i % 2 === 0 ? off * 0.5 : -off * 0.5);
    svg += `<circle cx="${f1(ox)}" cy="${f1(oy)}" r="${f1(rr)}" fill="none" stroke="${col}" stroke-width="${f1(sw)}" opacity="0.94"/>`;
  }
  svg += `<circle cx="${f1(cx)}" cy="${f1(cy)}" r="${f1(step * 0.5)}" fill="${c.accent}"/>`;
  return { defs: '', svg };
}

// ---------------------------------------------------------------------------
// Pattern: grain texture / noise
// ---------------------------------------------------------------------------
function patNoise(g) {
  const { W, H, cx, cy, R, c, rng, density } = g;
  const blur = Math.max(34, R * 0.24);
  const defs = `<filter id="noiseBlur" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="${f1(blur)}"/></filter>`;
  const cols = [c.inner, c.accent, c.outer, shiftHue(c.accent, 26, 1, 0.02)];
  let svg = `<g filter="url(#noiseBlur)">`;
  for (let i = 0; i < 5; i++) {
    const ang = (i / 5) * Math.PI * 2 + rng() * 0.8;
    const x = cx + Math.cos(ang) * R * 0.3;
    const y = cy + Math.sin(ang) * R * 0.3;
    svg += `<ellipse cx="${f1(x)}" cy="${f1(y)}" rx="${f1(R * (0.55 + rng() * 0.2))}" ry="${f1(R * (0.5 + rng() * 0.2))}" fill="${cols[i % cols.length]}" opacity="0.88"/>`;
  }
  svg += `</g>`;

  // Crisp vector grain dots inside the visual area
  const dots = Math.round(240 * density);
  const dotCols = [c.text, c.accent, mix(c.text, c.inner, 0.5), c.inner];
  svg += `<g>`;
  for (let i = 0; i < dots; i++) {
    const a = rng() * Math.PI * 2;
    const d = Math.sqrt(rng()) * R * 1.02;
    const x = clamp(cx + Math.cos(a) * d, 4, W - 8);
    const y = clamp(cy + Math.sin(a) * d, 4, H - 8);
    const s = 1.4 + rng() * 3.8;
    svg += `<rect x="${f1(x)}" y="${f1(y)}" width="${f1(s)}" height="${f1(s)}" fill="${dotCols[i % dotCols.length]}" opacity="${f2(0.25 + rng() * 0.55)}"/>`;
  }
  svg += `</g>`;
  svg += `<circle cx="${f1(cx)}" cy="${f1(cy)}" r="${f1(R * 0.42)}" fill="none" stroke="${lighten(c.text, 0.1)}" stroke-opacity="0.35" stroke-width="2.5"/>`;
  return { defs, svg };
}
