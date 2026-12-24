// PNG Studio drawing: transparent stock design elements built from one preset palette.
// Pure functions only (no DOM). Every element is SVG with no background rectangle.

import { mulberry32, clamp, normalizeHex, lighten, darken, mix, shiftHue } from './util.js';
import { EXTRA_ELEMENTS, EXTRA_ELEMENT_DRAWERS } from './elements2.js';

export const ELEMENT_TYPES = [
  { id: 'orb', label: '3D sphere / orb cluster', group: 'Classic 3D & glass' },
  { id: 'glass', label: 'Glassmorphism shapes', group: 'Classic 3D & glass' },
  { id: 'wave', label: 'Abstract wave / blob', group: 'Classic shapes' },
  { id: 'geo', label: 'Geometric shape group', group: 'Classic shapes' },
  ...EXTRA_ELEMENTS,
];
export const ELEMENT_TYPE_LABELS = Object.fromEntries(ELEMENT_TYPES.map((t) => [t.id, t.label]));
export const ELEMENT_TYPE_IDS = ELEMENT_TYPES.map((t) => t.id);

// <option> list with one <optgroup> per element family.
export function elementTypeOptionsHTML() {
  const groups = new Map();
  for (const t of ELEMENT_TYPES) {
    const g = t.group || 'Classic';
    if (!groups.has(g)) groups.set(g, []);
    groups.get(g).push(t);
  }
  return [...groups].map(([g, list]) =>
    `<optgroup label="${g}">` + list.map((t) => `<option value="${t.id}">${t.label}</option>`).join('') + '</optgroup>',
  ).join('');
}

const f2 = (n) => (Math.round(n * 1000) / 1000).toString();
const rot = (deg) => (Math.round(deg * 10) / 10).toString();

// Smooth path through points (Catmull-Rom turned into cubic Beziers).
function smoothPath(pts, close = false) {
  const n = pts.length;
  if (n < 2) return '';
  const get = (i) => (close ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))]);
  let d = `M ${f2(pts[0][0])} ${f2(pts[0][1])}`;
  const segs = close ? n : n - 1;
  for (let i = 0; i < segs; i++) {
    const p0 = get(i - 1), p1 = get(i), p2 = get(i + 1), p3 = get(i + 2);
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C ${f2(c1[0])} ${f2(c1[1])} ${f2(c2[0])} ${f2(c2[1])} ${f2(p2[0])} ${f2(p2[1])}`;
  }
  return d + (close ? ' Z' : '');
}

// Linear gradient in local user space (works for fills and strokes).
function lin(id, c1, c2, x1, y1, x2, y2, o1 = 1, o2 = 1) {
  return `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${f2(x1)}" y1="${f2(y1)}" x2="${f2(x2)}" y2="${f2(y2)}">` +
    `<stop offset="0" stop-color="${c1}" stop-opacity="${o1}"/>` +
    `<stop offset="1" stop-color="${c2}" stop-opacity="${o2}"/></linearGradient>`;
}

// Sphere gradient: light comes from the top-left.
function sphereGrad(id, color) {
  return `<radialGradient id="${id}" cx="0.5" cy="0.5" r="0.62" fx="0.32" fy="0.27">` +
    `<stop offset="0" stop-color="${lighten(color, 0.66)}"/>` +
    `<stop offset="0.3" stop-color="${lighten(color, 0.22)}"/>` +
    `<stop offset="0.68" stop-color="${color}"/>` +
    `<stop offset="1" stop-color="${darken(color, 0.46)}"/>` +
    `</radialGradient>`;
}

const shineGrad = (id) =>
  `<radialGradient id="${id}" cx="0.5" cy="0.5" r="0.5" fx="0.34" fy="0.3">` +
  `<stop offset="0" stop-color="#ffffff" stop-opacity="0.86"/>` +
  `<stop offset="0.42" stop-color="#ffffff" stop-opacity="0.3"/>` +
  `<stop offset="1" stop-color="#ffffff" stop-opacity="0"/>` +
  `</radialGradient>`;

const shadowFilter = (id, strong = false) =>
  `<filter id="${id}" x="-45%" y="-45%" width="190%" height="190%">` +
  `<feDropShadow dx="${strong ? 0.05 : 0.035}" dy="${strong ? 0.085 : 0.06}" stdDeviation="${strong ? 0.068 : 0.05}" flood-color="#0a1020" flood-opacity="${strong ? 0.34 : 0.26}"/>` +
  `</filter>`;

function pal(c) {
  return {
    bg: c.bg, inner: c.inner, outer: c.outer, accent: c.accent, text: c.text,
    light: lighten(c.text, 0.1),
    deep: darken(mix(c.outer, c.bg, 0.5), 0.15),
    soft: mix(c.inner, c.text, 0.45),
    glow: mix(c.accent, c.text, 0.3),
  };
}

// ---------------------------------------------------------------------------
// 1. 3D sphere / orb cluster
// ---------------------------------------------------------------------------
function drawOrb(g) {
  const { c, gloss, shadow, complexity, rng } = g;
  const p = pal(c);
  const defs = [];
  const body = [];
  const cols = [p.inner, p.accent, p.outer, p.soft, p.accent, p.inner, p.outer, p.glow];
  const count = Math.round(clamp(3 + complexity * 2.4, 3, 8));

  const spheres = [];
  const mainR = 0.48 + rng() * 0.05;
  spheres.push({ x: -0.13 + (rng() - 0.5) * 0.1, y: 0.15 + (rng() - 0.5) * 0.08, r: mainR, col: p.inner });
  const layout = [
    { ang: -2.36, dist: 0.58, r: 0.31 },
    { ang: -0.52, dist: 0.6, r: 0.25 },
    { ang: 2.52, dist: 0.55, r: 0.22 },
    { ang: 0.94, dist: 0.68, r: 0.15 },
    { ang: -1.46, dist: 0.78, r: 0.13 },
    { ang: 1.92, dist: 0.68, r: 0.16 },
    { ang: 0.18, dist: 0.5, r: 0.11 },
  ];
  for (let i = 1; i < count; i++) {
    const L = layout[i - 1];
    const ang = L.ang + (rng() - 0.5) * 0.42;
    const dist = L.dist * (0.88 + rng() * 0.2);
    const x = Math.cos(ang) * dist;
    const y = Math.sin(ang) * dist * 0.92;
    let r = L.r * (0.88 + rng() * 0.26) * (complexity < 0.7 ? 0.86 : 1);
    r = Math.min(r, 0.97 - Math.hypot(x, y));
    r = Math.max(0.06, r);
    spheres.push({ x, y, r, col: cols[i % cols.length] });
  }
  // draw large spheres first so small ones sit in front
  spheres.sort((a, b) => b.r - a.r);

  if (shadow) defs.push(shadowFilter('orbSh', true));
  if (gloss) defs.push(shineGrad('orbShine'));

  const parts = [];
  spheres.forEach((s, i) => {
    defs.push(sphereGrad('orbG' + i, s.col));
    parts.push(`<circle cx="${f2(s.x)}" cy="${f2(s.y)}" r="${f2(s.r)}" fill="url(#orbG${i})"/>`);
    if (gloss) {
      parts.push(`<circle cx="${f2(s.x)}" cy="${f2(s.y)}" r="${f2(s.r)}" fill="url(#orbShine)" opacity="0.9"/>`);
      // small extra specular dot
      const hx = s.x - s.r * 0.36, hy = s.y - s.r * 0.4;
      parts.push(`<ellipse cx="${f2(hx)}" cy="${f2(hy)}" rx="${f2(s.r * 0.17)}" ry="${f2(s.r * 0.1)}" fill="#ffffff" opacity="0.7" transform="rotate(-32 ${f2(hx)} ${f2(hy)})"/>`);
    }
  });
  // soft floor glow ellipse under the cluster for depth
  defs.push(`<radialGradient id="orbBase" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="${darken(p.outer, 0.35)}" stop-opacity="0.34"/><stop offset="1" stop-color="${darken(p.outer, 0.35)}" stop-opacity="0"/></radialGradient>`);
  body.push(`<ellipse cx="0" cy="0.82" rx="0.62" ry="0.14" fill="url(#orbBase)"/>`);
  body.push(`<g${shadow ? ' filter="url(#orbSh)"' : ''}>${parts.join('')}</g>`);
  return { defs: defs.join(''), body: body.join('') };
}

// ---------------------------------------------------------------------------
// 2. Glassmorphism shapes
// ---------------------------------------------------------------------------
function drawGlass(g) {
  const { c, gloss, shadow, complexity, rng } = g;
  const p = pal(c);
  const defs = [];
  const body = [];
  const cols = [p.inner, p.accent, p.outer, p.soft];

  // Soft coloured glow blobs behind the glass
  defs.push(`<filter id="glBlur" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="0.1"/></filter>`);
  const glows = [
    { x: -0.3, y: 0.16, r: 0.56, col: p.inner },
    { x: 0.34, y: -0.2, r: 0.48, col: p.accent },
    { x: 0.14, y: 0.4, r: 0.42, col: p.outer },
  ];
  if (complexity >= 1.3) glows.push({ x: -0.42, y: -0.34, r: 0.3, col: p.soft });
  body.push(`<g filter="url(#glBlur)" opacity="0.88">${glows.map((b) =>
    `<circle cx="${f2(b.x + (rng() - 0.5) * 0.1)}" cy="${f2(b.y + (rng() - 0.5) * 0.1)}" r="${f2(b.r)}" fill="${b.col}"/>`).join('')}</g>`);

  if (shadow) defs.push(shadowFilter('glSh'));
  if (gloss) defs.push(shineGrad('glShine'));

  // Glass shapes: [type, x, y, w, h, rotation, colour index]
  const cards = [
    { kind: 'card', x: -0.36, y: -0.2, w: 0.78, h: 0.56, r: -18, col: p.inner },
    { kind: 'card', x: 0.02, y: 0.0, w: 0.74, h: 0.48, r: 14, col: p.accent },
    { kind: 'pill', x: -0.3, y: 0.32, w: 0.62, h: 0.24, r: -8, col: p.outer },
    { kind: 'circle', x: 0.42, y: -0.34, d: 0.42, col: p.accent },
  ];
  if (complexity >= 0.8) cards.push({ kind: 'card', x: 0.26, y: 0.26, w: 0.44, h: 0.34, r: 24, col: p.soft });
  if (complexity >= 1.4) cards.push({ kind: 'circle', x: -0.48, y: -0.44, d: 0.24, col: p.outer });
  if (complexity >= 1.8) cards.push({ kind: 'pill', x: 0.2, y: -0.08, w: 0.44, h: 0.16, r: 6, col: p.inner });

  const parts = [];
  cards.forEach((k, i) => {
    const col = k.col || cols[i % cols.length];
    const idj = i === 0 ? 0 : (rng() - 0.5) * 0.05;
    const r = k.r + idj * 60;
    defs.push(
      `<linearGradient id="glG${i}" x1="0" y1="0" x2="1" y2="1">` +
      `<stop offset="0" stop-color="#ffffff" stop-opacity="0.66"/>` +
      `<stop offset="0.42" stop-color="${lighten(col, 0.5)}" stop-opacity="0.44"/>` +
      `<stop offset="1" stop-color="${col}" stop-opacity="0.3"/>` +
      `</linearGradient>`);
    let shape;
    let sheen = '';
    if (k.kind === 'card') {
      const x = k.x + (i === 0 ? 0 : (rng() - 0.5) * 0.06);
      const y = k.y + (i === 0 ? 0 : (rng() - 0.5) * 0.06);
      shape = `<rect x="${f2(-k.w / 2)}" y="${f2(-k.h / 2)}" width="${f2(k.w)}" height="${f2(k.h)}" rx="0.09" fill="url(#glG${i})" stroke="#ffffff" stroke-opacity="0.78" stroke-width="0.018"/>`;
      if (gloss) {
        sheen = `<path d="M ${f2(-k.w / 2 + 0.06)} ${f2(-k.h / 2 + 0.1)} L ${f2(-k.w / 2 + 0.06 + k.w * 0.52)} ${f2(-k.h / 2 + 0.1)}" stroke="#ffffff" stroke-opacity="0.6" stroke-width="0.016" stroke-linecap="round"/>` +
          `<path d="M ${f2(-k.w / 2 + 0.06)} ${f2(-k.h / 2 + 0.16)} L ${f2(-k.w / 2 + 0.06 + k.w * 0.26)} ${f2(-k.h / 2 + 0.16)}" stroke="#ffffff" stroke-opacity="0.35" stroke-width="0.012" stroke-linecap="round"/>`;
      }
      parts.push(`<g transform="translate(${f2(x)} ${f2(y)}) rotate(${rot(r)})">${shape}${sheen}</g>`);
    } else if (k.kind === 'pill') {
      shape = `<rect x="${f2(-k.w / 2)}" y="${f2(-k.h / 2)}" width="${f2(k.w)}" height="${f2(k.h)}" rx="${f2(k.h / 2)}" fill="url(#glG${i})" stroke="#ffffff" stroke-opacity="0.8" stroke-width="0.018"/>`;
      if (gloss) sheen = `<ellipse cx="${f2(-k.w * 0.18)}" cy="${f2(-k.h * 0.22)}" rx="${f2(k.w * 0.24)}" ry="${f2(k.h * 0.11)}" fill="#ffffff" opacity="0.5"/>`;
      parts.push(`<g transform="translate(${f2(k.x)} ${f2(k.y)}) rotate(${rot(r)})">${shape}${sheen}</g>`);
    } else {
      shape = `<circle r="${f2(k.d / 2)}" fill="url(#glG${i})" stroke="#ffffff" stroke-opacity="0.8" stroke-width="0.018"/>`;
      if (gloss) sheen = `<circle r="${f2(k.d / 2)}" fill="url(#glShine)" opacity="0.65"/>`;
      parts.push(`<g transform="translate(${f2(k.x)} ${f2(k.y)})">${shape}${sheen}</g>`);
    }
  });
  body.push(`<g${shadow ? ' filter="url(#glSh)"' : ''}>${parts.join('')}</g>`);
  return { defs: defs.join(''), body: body.join('') };
}

// ---------------------------------------------------------------------------
// 3. Abstract wave / blob shape
// ---------------------------------------------------------------------------
function waveBandPath(yBase, amp, freq, phase, thick) {
  const top = [], bot = [];
  const N = 10;
  for (let i = 0; i <= N; i++) {
    const x = -1.35 + (2.7 * i) / N;
    const y = yBase + amp * Math.sin(freq * x + phase);
    top.push([x, y]);
    bot.push([x, y + thick]);
  }
  const topPath = smoothPath(top);
  const botPath = smoothPath(bot.reverse()).replace(/^M/, 'L');
  return `${topPath} ${botPath} Z`;
}

function drawWave(g) {
  const { c, gloss, shadow, complexity, rng } = g;
  const p = pal(c);
  const defs = [];
  const body = [];

  // Organic blob outline
  const n = 9;
  const phase = rng() * Math.PI * 2;
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const wob = Math.sin(i * 1.9 + phase) * 0.1 + (rng() - 0.5) * 0.05;
    const r = clamp(0.84 + wob, 0.68, 0.98);
    pts.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  const blob = smoothPath(pts, true);
  const angle = rng() * 360;

  defs.push(`<clipPath id="blClip"><path d="${blob}"/></clipPath>`);
  defs.push(
    `<linearGradient id="blFill" gradientUnits="userSpaceOnUse" x1="${f2(-0.9 * Math.cos(angle * Math.PI / 180))}" y1="${f2(-0.9 * Math.sin(angle * Math.PI / 180))}" x2="${f2(0.9 * Math.cos(angle * Math.PI / 180))}" y2="${f2(0.9 * Math.sin(angle * Math.PI / 180))}">` +
    `<stop offset="0" stop-color="${lighten(p.inner, 0.2)}"/>` +
    `<stop offset="0.5" stop-color="${p.inner}"/>` +
    `<stop offset="1" stop-color="${p.outer}"/>` +
    `</linearGradient>`);
  defs.push(lin('blAccent', p.accent, lighten(p.accent, 0.28), -0.9, -0.6, 0.9, 0.7));
  defs.push(lin('blBand2', lighten(p.outer, 0.25), p.accent, -0.9, 0.6, 0.9, -0.4));
  defs.push(lin('blBand3', lighten(p.inner, 0.4), p.soft, -0.9, -0.2, 0.9, 0.5));
  if (shadow) defs.push(shadowFilter('blSh', true));
  if (gloss) defs.push(`<radialGradient id="blGloss" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#ffffff" stop-opacity="0.62"/><stop offset="0.6" stop-color="#ffffff" stop-opacity="0.16"/><stop offset="1" stop-color="#ffffff" stop-opacity="0"/></radialGradient>`);

  const inner = [];
  // Soft inner glow
  inner.push(`<circle cx="-0.28" cy="-0.34" r="0.72" fill="${lighten(p.inner, 0.55)}" opacity="0.45"/>`);
  // Main accent wave
  inner.push(`<path d="${waveBandPath(0.02, 0.2, 3.1, rng() * 6.28, 0.42)}" fill="url(#blAccent)" opacity="0.92"/>`);
  // Second wave
  inner.push(`<path d="${waveBandPath(0.34, 0.16, 3.6, rng() * 6.28, 0.36)}" fill="url(#blBand2)" opacity="0.85"/>`);
  if (complexity >= 0.8) {
    inner.push(`<path d="${waveBandPath(-0.42, 0.15, 2.7, rng() * 6.28, 0.26)}" fill="url(#blBand3)" opacity="0.7"/>`);
  }
  if (complexity >= 1.3) {
    inner.push(`<path d="${waveBandPath(0.5, 0.1, 4.2, rng() * 6.28, 0.22)}" fill="${lighten(p.accent, 0.35)}" opacity="0.42"/>`);
  }
  if (complexity >= 1.8) {
    inner.push(`<path d="${waveBandPath(-0.12, 0.1, 4.6, rng() * 6.28, 0.16)}" fill="#ffffff" opacity="0.22"/>`);
  }
  if (gloss) {
    inner.push(`<ellipse cx="-0.34" cy="-0.46" rx="0.44" ry="0.19" transform="rotate(-20 -0.34 -0.46)" fill="url(#blGloss)"/>`);
    inner.push(`<path d="${smoothPath([[-0.68, -0.3], [-0.5, -0.62], [-0.16, -0.76]])}" fill="none" stroke="#ffffff" stroke-opacity="0.55" stroke-width="0.03" stroke-linecap="round"/>`);
  }
  body.push(`<g${shadow ? ' filter="url(#blSh)"' : ''}><path d="${blob}" fill="url(#blFill)"/><g clip-path="url(#blClip)">${inner.join('')}</g>` +
    `<path d="${blob}" fill="none" stroke="#ffffff" stroke-opacity="0.28" stroke-width="0.016"/></g>`);

  // Floating droplets beside the blob
  const drops = complexity >= 1.1 ? 3 : 2;
  const dropCols = [p.accent, p.outer, p.soft];
  for (let i = 0; i < drops; i++) {
    const a = -0.9 + i * 0.62 + rng() * 0.35;
    const dist = 0.86 + rng() * 0.08;
    const dr = 0.055 + rng() * 0.035;
    defs.push(sphereGrad('blDrop' + i, dropCols[i % 3]));
    body.push(`<circle cx="${f2(Math.cos(a) * dist)}" cy="${f2(Math.sin(a) * dist)}" r="${f2(dr)}" fill="url(#blDrop${i})"/${''}>`);
    if (gloss) body.push(`<circle cx="${f2(Math.cos(a) * dist)}" cy="${f2(Math.sin(a) * dist)}" r="${f2(dr)}" fill="url(#blGloss)" opacity="0.7"/>`);
  }
  return { defs: defs.join(''), body: body.join('') };
}

// ---------------------------------------------------------------------------
// 4. Geometric shape group
// ---------------------------------------------------------------------------
function drawGeo(g) {
  const { c, gloss, shadow, complexity, rng } = g;
  const p = pal(c);
  const defs = [];
  const body = [];
  const parts = [];
  const jit = () => (rng() - 0.5) * 0.05;

  defs.push(lin('geoA', lighten(p.inner, 0.22), p.inner, -0.9, -0.9, 0.9, 0.9));
  defs.push(lin('geoB', lighten(p.accent, 0.2), darken(p.accent, 0.12), -0.9, -0.4, 0.9, 0.8));
  defs.push(lin('geoC', lighten(p.outer, 0.15), p.outer, -0.8, -0.8, 0.8, 0.8));
  defs.push(lin('geoD', p.soft, p.glow, -0.6, -0.6, 0.6, 0.6));
  if (shadow) defs.push(shadowFilter('geoSh'));
  if (gloss) defs.push(shineGrad('geoShine'));

  // Big open arc (ring with a gap) on the top-left
  {
    const cx = -0.08 + jit(), cy = -0.06 + jit(), r = 0.64;
    const a0 = (-210 + rng() * 14) * Math.PI / 180;
    const a1 = (30 + rng() * 14) * Math.PI / 180;
    const x0 = cx + Math.cos(a0) * r, y0 = cy + Math.sin(a0) * r;
    const x1 = cx + Math.cos(a1) * r, y1 = cy + Math.sin(a1) * r;
    parts.push(`<path d="M ${f2(x0)} ${f2(y0)} A ${r} ${r} 0 1 1 ${f2(x1)} ${f2(y1)}" fill="none" stroke="url(#geoA)" stroke-width="0.17" stroke-linecap="round"/>`);
    if (gloss) parts.push(`<path d="M ${f2(x0 - 0.02)} ${f2(y0 + 0.02)} A ${r} ${r} 0 0 1 ${f2(cx - r * 0.6)} ${f2(cy - r * 0.8)}" fill="none" stroke="#ffffff" stroke-opacity="0.5" stroke-width="0.035" stroke-linecap="round"/>`);
  }
  // Filled circle top-right
  {
    const x = 0.44 + jit(), y = -0.38 + jit(), r = 0.26;
    parts.push(`<circle cx="${f2(x)}" cy="${f2(y)}" r="${r}" fill="url(#geoB)"/>`);
    if (gloss) parts.push(`<circle cx="${f2(x)}" cy="${f2(y)}" r="${r}" fill="url(#geoShine)" opacity="0.7"/>`);
  }
  // Rounded triangle bottom-left
  {
    const x = -0.44 + jit(), y = 0.44 + jit(), s = 0.31, a = 14 + rng() * 20;
    parts.push(`<g transform="translate(${f2(x)} ${f2(y)}) rotate(${rot(a)})"><path d="M 0 ${f2(-s)} L ${f2(s * 0.94)} ${f2(s * 0.66)} Q ${f2(s * 0.94)} ${f2(s * 0.84)} ${f2(s * 0.74)} ${f2(s * 0.84)} L ${f2(-s * 0.74)} ${f2(s * 0.84)} Q ${f2(-s * 0.94)} ${f2(s * 0.84)} ${f2(-s * 0.94)} ${f2(s * 0.66)} Z" fill="url(#geoD)"/>` +
      (gloss ? `<ellipse cx="${f2(-s * 0.2)}" cy="${f2(-s * 0.25)}" rx="${f2(s * 0.3)}" ry="${f2(s * 0.13)}" fill="#ffffff" opacity="0.42" transform="rotate(-30 ${f2(-s * 0.2)} ${f2(-s * 0.25)})"/>` : '') + `</g>`);
  }
  // Half disc bottom-right
  {
    const x = 0.42 + jit(), y = 0.44 + jit(), r = 0.27, a = -24 + rng() * 24;
    parts.push(`<g transform="translate(${f2(x)} ${f2(y)}) rotate(${rot(a)})"><path d="M ${f2(-r)} 0 A ${r} ${r} 0 0 1 ${f2(r)} 0 Z" fill="url(#geoC)"/>` +
      (gloss ? `<path d="M ${f2(-r * 0.55)} ${f2(-r * 0.28)} A ${f2(r * 0.62)} ${f2(r * 0.62)} 0 0 1 ${f2(r * 0.1)} ${f2(-r * 0.6)}" fill="none" stroke="#ffffff" stroke-opacity="0.5" stroke-width="0.03" stroke-linecap="round"/>` : '') + `</g>`);
  }
  // Small ring
  {
    const x = -0.4 + jit(), y = -0.4 + jit(), r = 0.16;
    parts.push(`<circle cx="${f2(x)}" cy="${f2(y)}" r="${r}" fill="none" stroke="url(#geoD)" stroke-width="0.085"/>`);
  }
  // Extras driven by complexity: quarter disc, small squares, dots
  if (complexity >= 0.8) {
    const x = 0.02 + jit(), y = 0.3 + jit(), r = 0.16, a = 30 + rng() * 40;
    parts.push(`<g transform="translate(${f2(x)} ${f2(y)}) rotate(${rot(a)})"><path d="M 0 0 L ${r} 0 A ${r} ${r} 0 0 1 0 ${r} Z" fill="url(#geoB)"/></g>`);
  }
  if (complexity >= 1.2) {
    const x = 0.08 + jit(), y = -0.5 + jit();
    parts.push(`<rect x="${f2(x - 0.1)}" y="${f2(y - 0.1)}" width="0.2" height="0.2" rx="0.045" fill="url(#geoA)" transform="rotate(${rot(18 + rng() * 20)} ${f2(x)} ${f2(y)})"/>`);
  }
  if (complexity >= 1.5) {
    const dots = 3;
    for (let i = 0; i < dots; i++) {
      const a = 0.7 + i * 0.34 + rng() * 0.15;
      parts.push(`<circle cx="${f2(Math.cos(a) * 0.84)}" cy="${f2(Math.sin(a) * 0.84)}" r="${f2(0.045 + rng() * 0.012)}" fill="${i === 1 ? p.accent : p.inner}"/>`);
    }
  }
  if (complexity >= 1.8) {
    const x = -0.5 + jit(), y = 0.08 + jit();
    parts.push(`<rect x="${f2(x - 0.075)}" y="${f2(y - 0.075)}" width="0.15" height="0.15" rx="0.03" fill="url(#geoD)" transform="rotate(40 ${f2(x)} ${f2(y)})"/>`);
    parts.push(`<circle cx="${f2(0.66 + jit())}" cy="${f2(0.1 + jit())}" r="0.07" fill="none" stroke="url(#geoB)" stroke-width="0.035"/>`);
  }
  body.push(`<g${shadow ? ' filter="url(#geoSh)"' : ''}>${parts.join('')}</g>`);
  return { defs: defs.join(''), body: body.join('') };
}

const DRAWERS = { orb: drawOrb, glass: drawGlass, wave: drawWave, geo: drawGeo, ...EXTRA_ELEMENT_DRAWERS };

// Main entry: transparent SVG element (no background rectangle, no text).
export function generateElementSVG(el, opts = {}) {
  const ratio = (Number(el.height) || 1080) / (Number(el.width) || 1080);
  const W = 1000;
  const H = Math.round(W * ratio);
  const c = {
    bg: normalizeHex(el.colors && el.colors.bg) || '#101322',
    inner: normalizeHex(el.colors && el.colors.inner) || '#5b5bf0',
    outer: normalizeHex(el.colors && el.colors.outer) || '#2b1e6f',
    accent: normalizeHex(el.colors && el.colors.accent) || '#ff5c8a',
    text: normalizeHex(el.colors && el.colors.text) || '#ffffff',
  };
  const rng = mulberry32((Number(el.seed) >>> 0) || 1);
  const minDim = Math.min(W, H);
  const cx = clamp(Number(el.x) || 0.5, 0.08, 0.92) * W;
  const cy = clamp(Number(el.y) || 0.5, 0.08, 0.92) * H;
  const R = 0.5 * minDim * clamp(Number(el.scale) || 0.84, 0.4, 1.1);
  const rotation = clamp(Number(el.rotation) || 0, -180, 180);
  const g = {
    W, H, cx, cy, R, c,
    complexity: clamp(Number(el.complexity) || 1, 0.4, 2),
    shadow: el.shadow !== false,
    gloss: el.gloss !== false,
    rng,
  };
  const draw = DRAWERS[el.type] || drawOrb;
  const out = draw(g);
  const outW = Math.round(Number(opts.width) || Number(el.outWidth) || 1080);
  const outH = Math.round(Number(opts.height) || outW * ratio);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${outW}" height="${outH}" viewBox="0 0 ${W} ${H}">` +
    `<defs>${out.defs}</defs>` +
    `<g transform="translate(${f2(cx)} ${f2(cy)}) rotate(${rot(rotation)}) scale(${f2(R)})">${out.body}</g>` +
    `</svg>`;
}
