// Finish effects for posters: full-canvas overlays drawn on top of the design.
// Each drawer gets g = { W, H, c, density, rng } and returns { defs, svg }.

import { clamp, lighten, darken, mix, shiftHue } from './util.js';

const f2 = (n) => Math.round(n * 100) / 100;

export const EFFECTS = [
  { id: 'filmLeak', label: 'Olive film leak', group: 'Light leaks & glow' },
  { id: 'lightTrails', label: 'Neon light trails', group: 'Light leaks & glow' },
  { id: 'bokeh', label: 'Warm bokeh overlay', group: 'Light leaks & glow' },
  { id: 'prism', label: 'Prism light streaks', group: 'Light leaks & glow' },
  { id: 'glitter', label: 'Glitter sweep', group: 'Light leaks & glow' },
  { id: 'sparkles', label: 'Sparkle dust', group: 'Light leaks & glow' },
  { id: 'vignette', label: 'Soft vignette', group: 'Light leaks & glow' },
  { id: 'halftone', label: 'Halftone chevron fade', group: 'Texture & print' },
  { id: 'paper', label: 'Old paper grain', group: 'Texture & print' },
  { id: 'watercolor', label: 'Watercolor splash', group: 'Texture & print' },
  { id: 'glassBands', label: 'Glass light bands', group: 'Texture & print' },
  { id: 'dust', label: 'Dust and specks', group: 'Texture & print' },
  { id: 'glitch', label: 'Glitch noise', group: 'Texture & print' },
  { id: 'neonEdge', label: 'Neon corner glow', group: 'Texture & print' },
  { id: 'speedLines', label: 'Speed lines', group: 'Motion & weather' },
  { id: 'rain', label: 'Rain streaks', group: 'Motion & weather' },
  { id: 'snow', label: 'Falling snow', group: 'Motion & weather' },
];

export const EFFECT_LABELS = Object.fromEntries(EFFECTS.map((e) => [e.id, e.label]));
export const EFFECT_IDS = EFFECTS.map((e) => e.id);

function effectOptionsHTML() {
  const groups = new Map();
  for (const e of EFFECTS) {
    const k = e.group || 'Effects';
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(e);
  }
  return groups.size ? [...groups].map(([k, list]) =>
    `<optgroup label="${k}">` + list.map((e) => `<option value="${e.id}">${e.label}</option>`).join('') + '</optgroup>',
  ).join('') : '';
}
export { effectOptionsHTML };

const radGrad = (id, col, a = 0.8) =>
  `<radialGradient id="${id}" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="${col}" stop-opacity="${a}"/><stop offset="0.55" stop-color="${col}" stop-opacity="${f2(a * 0.45)}"/><stop offset="1" stop-color="${col}" stop-opacity="0"/></radialGradient>`;

const blurF = (id, sd) =>
  `<filter id="${id}" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="${sd}"/></filter>`;

// ---------------------------------------------------------------------------
function fxFilmLeak(g) {
  const { W, H, c, rng } = g;
  const cols = [mix(c.accent, '#d8a83a', 0.8), '#e8c25a', mix(c.inner, '#f08a3a', 0.75), mix('#b0b84a', c.bg, 0.4)];
  const defs = [blurF('efLeakBlur', W * 0.035)];
  const svg = [];
  svg.push(`<g filter="url(#efLeakBlur)" style="mix-blend-mode:screen">`);
  for (let i = 0; i < 7; i++) {
    const fromLeft = i % 2 === 0;
    const x = fromLeft ? -W * 0.04 + rng() * W * 0.2 : W * 0.84 + rng() * W * 0.2;
    const y = H * (0.02 + (i / 6) * 0.96 + (rng() - 0.5) * 0.1);
    const col = cols[i % cols.length];
    const rx = W * (0.2 + rng() * 0.22), ry = H * (0.14 + rng() * 0.18);
    defs.push(radGrad('efLeak' + i, col, 0.75 + rng() * 0.2));
    svg.push(`<ellipse cx="${f2(x)}" cy="${f2(y)}" rx="${f2(rx)}" ry="${f2(ry)}" fill="url(#efLeak${i})" transform="rotate(${f2(-30 + rng() * 60)} ${f2(x)} ${f2(y)})"/>`);
  }
  // one wide diagonal streak through the frame
  defs.push(radGrad('efLeakBig', cols[1], 0.5));
  svg.push(`<ellipse cx="${f2(W * 0.5)}" cy="${f2(H * 0.3)}" rx="${f2(W * 0.62)}" ry="${f2(H * 0.16)}" fill="url(#efLeakBig)" transform="rotate(${f2(-32 - rng() * 14)} ${f2(W * 0.5)} ${f2(H * 0.5)})"/>`);
  svg.push(`</g>`);
  // thin vertical film scratches
  for (let i = 0; i < 4; i++) {
    const x = W * (0.1 + rng() * 0.8);
    svg.push(`<rect x="${f2(x)}" y="${f2(H * rng() * 0.3)}" width="${f2(W * 0.003)}" height="${f2(H * (0.15 + rng() * 0.5))}" fill="#fff3cf" opacity="${f2(0.1 + rng() * 0.12)}"/>`);
  }
  return { defs: defs.join(''), svg: svg.join('') };
}

function fxLightTrails(g) {
  const { W, H, c, rng } = g;
  const cols = [c.accent, c.inner, lighten(c.accent, 0.4), shiftHue(c.inner, 40), '#ffffff'];
  const defs = [blurF('efTrailBlur', W * 0.008), blurF('efTrailSoft', W * 0.024)];
  const lines = [];
  const n = 7;
  for (let i = 0; i < n; i++) {
    const y = H * (0.08 + (i / (n - 1)) * 0.84) + (rng() - 0.5) * H * 0.06;
    const col = cols[i % cols.length];
    const amp = H * (0.04 + rng() * 0.07);
    const x0 = -W * 0.05, x1 = W * 1.05;
    const d = `M ${f2(x0)} ${f2(y)} C ${f2(W * 0.3)} ${f2(y - amp)}, ${f2(W * 0.6)} ${f2(y + amp)}, ${f2(x1)} ${f2(y - amp * 0.5)}`;
    const w = W * (0.006 + rng() * 0.01);
    lines.push({ d, col, w });
  }
  const svg = [];
  svg.push(`<g style="mix-blend-mode:screen" fill="none" stroke-linecap="round">`);
  svg.push(`<g filter="url(#efTrailSoft)" opacity="0.8">${lines.map((l) => `<path d="${l.d}" stroke="${l.col}" stroke-width="${f2(l.w * 3)}"/>`).join('')}</g>`);
  svg.push(`<g filter="url(#efTrailBlur)">${lines.map((l) => `<path d="${l.d}" stroke="${l.col}" stroke-width="${f2(l.w)}"/>`).join('')}</g>`);
  svg.push(`<g>${lines.map((l) => `<path d="${l.d}" stroke="${lighten(l.col, 0.5)}" stroke-width="${f2(l.w * 0.3)}"/>`).join('')}</g>`);
  svg.push(`</g>`);
  for (let i = 0; i < 10; i++) {
    const x = W * rng(), y = H * rng();
    defs.push(radGrad('efTGlow' + i, cols[i % cols.length], 0.9));
    svg.push(`<circle cx="${f2(x)}" cy="${f2(y)}" r="${f2(W * (0.012 + rng() * 0.02))}" fill="url(#efTGlow${i})" style="mix-blend-mode:screen"/>`);
  }
  return { defs: defs.join(''), svg: svg.join('') };
}

function fxBokeh(g) {
  const { W, H, c, rng, density } = g;
  const cols = [lighten(c.accent, 0.25), lighten(c.inner, 0.2), lighten(c.outer, 0.35), '#ffe9b8', c.text];
  const defs = [], svg = [];
  const n = Math.round(16 * clamp(density, 0.7, 1.4));
  svg.push(`<g style="mix-blend-mode:screen">`);
  for (let i = 0; i < n; i++) {
    const x = W * rng(), y = H * rng();
    const r = Math.min(W, H) * (0.025 + Math.pow(rng(), 1.8) * 0.12);
    const col = cols[Math.floor(rng() * cols.length)];
    const op = 0.16 + rng() * 0.26;
    defs.push(`<radialGradient id="efBk${i}" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="${col}" stop-opacity="${f2(op)}"/><stop offset="0.72" stop-color="${col}" stop-opacity="${f2(op * 0.8)}"/><stop offset="0.92" stop-color="${lighten(col, 0.35)}" stop-opacity="${f2(op * 1.35)}"/><stop offset="1" stop-color="${col}" stop-opacity="0"/></radialGradient>`);
    svg.push(`<circle cx="${f2(x)}" cy="${f2(y)}" r="${f2(r)}" fill="url(#efBk${i})"/>`);
  }
  svg.push(`</g>`);
  return { defs: defs.join(''), svg: svg.join('') };
}

function fxPrism(g) {
  const { W, H, c, rng } = g;
  const spec = ['#ff5c7a', '#ffb44d', '#ffe96b', '#6be08a', '#57b8ff', '#8c6bff'];
  const defs = [blurF('efPrismBlur', W * 0.012), blurF('efPrismSoft', W * 0.04)];
  const bands = [];
  const ang = -28 + rng() * 20;
  const cx = W * (0.35 + rng() * 0.3), cy = H * (0.35 + rng() * 0.3);
  for (let i = 0; i < spec.length; i++) {
    const off = (i - 2.5) * W * 0.03;
    bands.push(`<rect x="${f2(-W * 0.9)}" y="${f2(off)}" width="${f2(W * 1.8)}" height="${f2(W * 0.022)}" fill="${mix(spec[i], c.accent, 0.15)}"/>`);
  }
  const grp = `<g transform="translate(${f2(cx)} ${f2(cy)}) rotate(${f2(ang)})" style="mix-blend-mode:screen">${bands.join('')}</g>`;
  const svg = `<g opacity="0.55">${grp.replace('<g ', '<g filter="url(#efPrismSoft)" ')}</g>` +
    `<g opacity="0.8" filter="url(#efPrismBlur)">${grp.replace(/<g /, '<g ')}</g>`;
  return { defs: defs.join(''), svg };
}

function fxGlitter(g) {
  const { W, H, c, rng, density } = g;
  const cols = ['#ffffff', lighten(c.accent, 0.35), lighten(c.inner, 0.3), '#ffe9a8'];
  const defs = [radGrad('efGlBand', lighten(c.accent, 0.5), 0.3)];
  const svg = [];
  svg.push(`<ellipse cx="${f2(W * 0.5)}" cy="${f2(H * 0.42)}" rx="${f2(W * 0.6)}" ry="${f2(H * 0.3)}" fill="url(#efGlBand)" style="mix-blend-mode:screen" transform="rotate(-18 ${f2(W * 0.5)} ${f2(H * 0.42)})"/>`);
  const n = Math.round(70 * clamp(density, 0.7, 1.4));
  const S = Math.min(W, H);
  for (let i = 0; i < n; i++) {
    // denser near a diagonal sweep band
    const t = rng();
    const bx = W * (t * 1.1 - 0.05) + (rng() - 0.5) * W * 0.16;
    const by = H * (0.62 - t * 0.55) + (rng() - 0.5) * H * 0.22;
    const x = rng() < 0.75 ? bx : W * rng(), y = rng() < 0.75 ? by : H * rng();
    const s = S * (0.004 + Math.pow(rng(), 2.4) * 0.022);
    const col = cols[Math.floor(rng() * cols.length)];
    if (rng() < 0.5) {
      svg.push(`<path d="M 0 ${f2(-s)} Q ${f2(s * 0.18)} ${f2(-s * 0.18)} ${f2(s)} 0 Q ${f2(s * 0.18)} ${f2(s * 0.18)} 0 ${f2(s)} Q ${f2(-s * 0.18)} ${f2(s * 0.18)} ${f2(-s)} 0 Q ${f2(-s * 0.18)} ${f2(-s * 0.18)} 0 ${f2(-s)} Z" transform="translate(${f2(x)} ${f2(y)}) rotate(${f2(rng() * 45)})" fill="${col}" opacity="${f2(0.5 + rng() * 0.5)}"/>`);
    } else {
      svg.push(`<circle cx="${f2(x)}" cy="${f2(y)}" r="${f2(s * 0.35)}" fill="${col}" opacity="${f2(0.4 + rng() * 0.5)}"/>`);
    }
  }
  return { defs: defs.join(''), svg: svg.join('') };
}

function fxSparkles(g) {
  const { W, H, c, rng, density } = g;
  const cols = ['#ffffff', lighten(c.accent, 0.4), lighten(c.inner, 0.35)];
  const defs = [], svg = [];
  const S = Math.min(W, H);
  const n = Math.round(16 * clamp(density, 0.7, 1.4));
  for (let i = 0; i < n; i++) {
    const x = W * (0.04 + rng() * 0.92), y = H * (0.04 + rng() * 0.92);
    const s = S * (0.014 + Math.pow(rng(), 2) * 0.05);
    const col = cols[i % cols.length];
    const op = 0.55 + rng() * 0.45;
    defs.push(radGrad('efSpG' + i, col, 0.55));
    svg.push(`<circle cx="${f2(x)}" cy="${f2(y)}" r="${f2(s * 2.2)}" fill="url(#efSpG${i})"/>`);
    svg.push(`<path d="M 0 ${f2(-s)} Q ${f2(s * 0.14)} ${f2(-s * 0.14)} ${f2(s)} 0 Q ${f2(s * 0.14)} ${f2(s * 0.14)} 0 ${f2(s)} Q ${f2(-s * 0.14)} ${f2(s * 0.14)} ${f2(-s)} 0 Q ${f2(-s * 0.14)} ${f2(-s * 0.14)} 0 ${f2(-s)} Z" transform="translate(${f2(x)} ${f2(y)})" fill="${col}" opacity="${f2(op)}"/>`);
    if (rng() < 0.5) svg.push(`<circle cx="${f2(x)}" cy="${f2(y)}" r="${f2(s * 0.2)}" fill="#ffffff"/>`);
  }
  return { defs: defs.join(''), svg: svg.join('') };
}

function fxVignette(g) {
  const { W, H, c } = g;
  const defs = [`<radialGradient id="efVig" cx="0.5" cy="0.5" r="0.75"><stop offset="0.45" stop-color="${darken(c.bg, 0.5)}" stop-opacity="0"/><stop offset="0.8" stop-color="${darken(c.bg, 0.5)}" stop-opacity="0.3"/><stop offset="1" stop-color="${darken(c.bg, 0.5)}" stop-opacity="0.62"/></radialGradient>`];
  return { defs: defs.join(''), svg: `<rect width="${W}" height="${H}" fill="url(#efVig)"/>` };
}

function fxHalftone(g) {
  const { W, H, c, rng } = g;
  const col = c.accent;
  const svg = [];
  const n = 22;
  const step = W / n;
  // dots fade in towards the bottom-left and bottom-right corners, with a chevron wave
  for (let j = 0; j < Math.round(n * H / W); j++) {
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1), v = j / Math.round(n * H / W);
      const edge = clamp(Math.hypot((u - 0.5) * 1.3, (v - 0.5) * 1.2) * 1.55, 0, 1);
      const wave = 0.55 + 0.45 * Math.cos((u * 6 + Math.abs(v - 0.5) * 5 + rng() * 0.15) * Math.PI);
      const r = step * 0.42 * clamp(wave * edge, 0, 1);
      if (r < step * 0.05) continue;
      const x = (i + (j % 2 ? 0.5 : 0)) * step, y = j * step * 0.9;
      svg.push(`<circle cx="${f2(x)}" cy="${f2(y)}" r="${f2(r)}" fill="${col}" opacity="${f2(0.1 + 0.32 * wave * edge)}"/>`);
    }
  }
  return { defs: '', svg: `<g>${svg.join('')}</g>` };
}

function fxPaper(g) {
  const { W, H, c, rng } = g;
  const dark = c.bg;
  const seed = Math.floor(rng() * 80) + 4;
  const defs = [
    `<filter id="efPaper" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.035 0.045" numOctaves="4" seed="${seed}" stitchTiles="stitch" result="n"/><feColorMatrix in="n" type="saturate" values="0"/></filter>`,
    `<filter id="efPaperFine" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.7" numOctaves="2" seed="${seed + 3}" stitchTiles="stitch" result="n"/><feColorMatrix in="n" type="saturate" values="0"/></filter>`,
  ];
  const svg = `<rect width="${W}" height="${H}" filter="url(#efPaper)" opacity="0.26" style="mix-blend-mode:overlay"/>` +
    `<rect width="${W}" height="${H}" filter="url(#efPaperFine)" opacity="0.16" style="mix-blend-mode:overlay"/>` +
    `<rect width="${W}" height="${H}" fill="${mix(dark, '#c8a66a', 0.28)}" opacity="0.1" style="mix-blend-mode:soft-light"/>`;
  return { defs: defs.join(''), svg };
}

function fxWatercolor(g) {
  const { W, H, c, rng } = g;
  const cols = [c.accent, c.inner, c.outer, lighten(c.accent, 0.3), shiftHue(c.inner, 50)];
  const defs = [blurF('efWcBlur', W * 0.022), blurF('efWcSoft', W * 0.006)];
  const svg = [];
  const S = Math.min(W, H);
  svg.push(`<g filter="url(#efWcBlur)" style="mix-blend-mode:soft-light">`);
  const n = 7;
  for (let i = 0; i < n; i++) {
    const x = W * (0.08 + rng() * 0.84), y = H * (0.08 + rng() * 0.84);
    const r = S * (0.12 + rng() * 0.16);
    const col = cols[i % cols.length];
    let pts = '';
    for (let k = 0; k < 9; k++) {
      const a = (k / 9) * Math.PI * 2;
      const rr = r * (0.7 + rng() * 0.5);
      pts += (k ? 'L' : 'M') + ` ${f2(x + Math.cos(a) * rr)} ${f2(y + Math.sin(a) * rr)} `;
    }
    svg.push(`<path d="${pts}Z" fill="${col}" opacity="${f2(0.35 + rng() * 0.3)}"/>`);
  }
  svg.push(`</g>`);
  svg.push(`<g fill="none" stroke-linecap="round" style="mix-blend-mode:soft-light" opacity="0.5">`);
  for (let i = 0; i < 6; i++) {
    const x = W * rng(), y = H * rng(), r = S * (0.05 + rng() * 0.14);
    svg.push(`<path d="M ${f2(x - r)} ${f2(y)} q ${f2(r * 0.5)} ${f2(-r * 0.6)} ${f2(r)} 0 t ${f2(r)} 0" stroke="${cols[i % cols.length]}" stroke-width="${f2(S * 0.012 * (0.6 + rng()))}" opacity="0.5"/>`);
  }
  svg.push(`</g>`);
  return { defs: defs.join(''), svg: svg.join('') };
}

function fxGlassBands(g) {
  const { W, H, c, rng } = g;
  const defs = [blurF('efGlBlur', W * 0.008)];
  const svg = [];
  const n = 4;
  const ang = 24 + rng() * 16;
  const parts = [];
  for (let i = 0; i < n; i++) {
    const x = -W * 0.2 + (i / n) * W * 1.3 + rng() * W * 0.08;
    const w = W * (0.04 + rng() * 0.08);
    parts.push(`<rect x="${f2(x)}" y="${f2(-H * 0.3)}" width="${f2(w)}" height="${f2(H * 1.6)}" fill="${i % 2 ? '#ffffff' : lighten(c.inner, 0.4)}" opacity="${f2(0.1 + rng() * 0.12)}"/>`);
  }
  svg.push(`<g transform="rotate(${f2(ang)} ${f2(W / 2)} ${f2(H / 2)})" filter="url(#efGlBlur)" style="mix-blend-mode:screen">${parts.join('')}</g>`);
  // crisp highlight edge
  svg.push(`<g transform="rotate(${f2(ang)} ${f2(W / 2)} ${f2(H / 2)})">${parts.slice(0, 2).map((s) => s.replace(/opacity="[^"]+"/, 'opacity="0.3"')).join('')}</g>`);
  return { defs: defs.join(''), svg: svg.join('') };
}

function fxDust(g) {
  const { W, H, c, rng, density } = g;
  const cols = ['#ffffff', lighten(c.text, 0.2), '#f4e3c2', darken(c.bg, 0.4)];
  const svg = [];
  const n = Math.round(110 * clamp(density, 0.7, 1.4));
  for (let i = 0; i < n; i++) {
    const x = W * rng(), y = H * rng();
    const r = Math.max(0.6, Math.min(W, H) * (0.0008 + Math.pow(rng(), 3) * 0.006));
    const col = cols[Math.floor(rng() * cols.length)];
    svg.push(`<circle cx="${f2(x)}" cy="${f2(y)}" r="${f2(r)}" fill="${col}" opacity="${f2(0.12 + rng() * 0.4)}"/>`);
  }
  for (let i = 0; i < 5; i++) {
    const x = W * rng(), y = H * rng();
    svg.push(`<path d="M ${f2(x)} ${f2(y)} q ${f2((rng() - 0.5) * W * 0.05)} ${f2((rng() - 0.5) * H * 0.04)} ${f2((rng() - 0.5) * W * 0.08)} ${f2((rng() - 0.5) * H * 0.05)}" fill="none" stroke="${cols[0]}" stroke-width="${f2(Math.max(0.8, W * 0.0014))}" opacity="0.22" stroke-linecap="round"/>`);
  }
  return { defs: '', svg: svg.join('') };
}

function fxGlitch(g) {
  const { W, H, c, rng } = g;
  const cols = ['#ff3b6b', '#3bffd8', '#ffffff', c.accent, c.inner];
  const defs = [], svg = [];
  const n = Math.round(7 + rng() * 5);
  for (let i = 0; i < n; i++) {
    const y = H * rng();
    const h = Math.max(2, H * (0.002 + rng() * 0.014));
    const x = (rng() - 0.3) * W * 0.4;
    const w = W * (0.15 + rng() * 0.7);
    const col = cols[Math.floor(rng() * cols.length)];
    svg.push(`<rect x="${f2(x)}" y="${f2(y)}" width="${f2(w)}" height="${f2(h)}" fill="${col}" opacity="${f2(0.18 + rng() * 0.3)}" style="mix-blend-mode:screen"/>`);
    if (rng() < 0.5) svg.push(`<rect x="${f2(x + W * 0.03)}" y="${f2(y + h)}" width="${f2(w * 0.8)}" height="${f2(h * 0.5)}" fill="${cols[(i + 1) % cols.length]}" opacity="${f2(0.16 + rng() * 0.22)}" style="mix-blend-mode:screen"/>`);
  }
  for (let i = 0; i < 26; i++) {
    const x = W * rng(), y = H * rng(), s = Math.min(W, H) * (0.004 + rng() * 0.02);
    svg.push(`<rect x="${f2(x)}" y="${f2(y)}" width="${f2(s * (1 + rng() * 3))}" height="${f2(s * 0.5)}" fill="${cols[i % 3]}" opacity="${f2(0.25 + rng() * 0.35)}"/>`);
  }
  const seed = Math.floor(rng() * 50) + 2;
  defs.push(`<filter id="efGlNoise" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.8 0.02" numOctaves="2" seed="${seed}" stitchTiles="stitch" result="n"/><feColorMatrix in="n" type="saturate" values="0"/></filter>`);
  svg.push(`<rect width="${W}" height="${H}" filter="url(#efGlNoise)" opacity="0.2" style="mix-blend-mode:screen"/>`);
  return { defs: defs.join(''), svg: svg.join('') };
}

function fxNeonEdge(g) {
  const { W, H, c } = g;
  const defs = [blurF('efNeonBlur', W * 0.03), blurF('efNeonSoft', W * 0.012)];
  const cols = [[c.accent, 0, 0, 1, 1, 0], [c.inner, 1, 0, 1, 1, 0], [lighten(c.accent, 0.3), 0, 1, 0, 0, 1], [lighten(c.inner, 0.3), 1, 1, 0, 0, 1]];
  const svg = [`<g style="mix-blend-mode:screen">`];
  cols.forEach(([col, x0, y0, x1, y1], i) => {
    defs.push(`<linearGradient id="efNeon${i}" gradientUnits="userSpaceOnUse" x1="${f2(x0 * W)}" y1="${f2(y0 * H)}" x2="${f2(x0 ? W : W * 0.5)}" y2="${f2(y0 ? H : 0)}"><stop offset="0" stop-color="${col}" stop-opacity="0.85"/><stop offset="1" stop-color="${col}" stop-opacity="0"/></linearGradient>`);
    const r = W * (0.04 + i * 0.008);
    const d = i === 0 ? `M 0 ${f2(r)} A ${f2(r)} ${f2(r)} 0 0 1 ${f2(r)} 0` : i === 1 ? `M ${f2(W - r)} 0 A ${f2(r)} ${f2(r)} 0 0 1 ${W} ${f2(r)}` : i === 2 ? `M 0 ${f2(H - r)} A ${f2(r)} ${f2(r)} 0 0 1 ${f2(r)} ${H}` : `M ${f2(W - r)} ${H} A ${f2(r)} ${f2(r)} 0 0 1 ${W} ${f2(H - r)}`;
    svg.push(`<path d="${d}" fill="none" stroke="${col}" stroke-width="${f2(W * 0.016)}" filter="url(#efNeonBlur)" opacity="0.85"/>`);
    svg.push(`<path d="${d}" fill="none" stroke="${lighten(col, 0.5)}" stroke-width="${f2(W * 0.006)}" filter="url(#efNeonSoft)"/>`);
  });
  svg.push(`</g>`);
  return { defs: defs.join(''), svg: svg.join('') };
}

function fxSpeedLines(g) {
  const { W, H, c, rng } = g;
  const cols = [lighten(c.text, 0.3), c.accent, lighten(c.inner, 0.3)];
  const svg = [];
  const cx = W * (0.3 + rng() * 0.4), cy = H * (0.35 + rng() * 0.3);
  const n = 34;
  const R = Math.hypot(W, H);
  for (let i = 0; i < n; i++) {
    const a = rng() * Math.PI * 2;
    const r0 = R * (0.28 + rng() * 0.25), r1 = R * 1.1;
    const spread = 0.004 + rng() * 0.008;
    const x0 = cx + Math.cos(a) * r0, y0 = cy + Math.sin(a) * r0;
    const x1 = cx + Math.cos(a - spread) * r1, y1 = cy + Math.sin(a - spread) * r1;
    const x2 = cx + Math.cos(a + spread) * r1, y2 = cy + Math.sin(a + spread) * r1;
    const col = cols[Math.floor(rng() * cols.length)];
    svg.push(`<path d="M ${f2(x0)} ${f2(y0)} L ${f2(x1)} ${f2(y1)} L ${f2(x2)} ${f2(y2)} Z" fill="${col}" opacity="${f2(0.1 + rng() * 0.22)}"/>`);
  }
  return { defs: '', svg: `<g style="mix-blend-mode:screen">${svg.join('')}</g>` };
}

function fxRain(g) {
  const { W, H, c, rng, density } = g;
  const cols = [lighten(c.text, 0.3), lighten(c.inner, 0.4), lighten(c.accent, 0.35)];
  const svg = [];
  const n = Math.round(46 * clamp(density, 0.7, 1.4));
  for (let i = 0; i < n; i++) {
    const x = W * (rng() * 1.2 - 0.1), y = H * rng();
    const len = H * (0.05 + rng() * 0.13);
    const col = cols[Math.floor(rng() * cols.length)];
    svg.push(`<line x1="${f2(x)}" y1="${f2(y)}" x2="${f2(x + len * 0.3)}" y2="${f2(y + len)}" stroke="${col}" stroke-width="${f2(Math.max(1, W * (0.0012 + rng() * 0.002)))}" stroke-linecap="round" opacity="${f2(0.12 + rng() * 0.24)}"/>`);
  }
  return { defs: '', svg: svg.join('') };
}

function fxSnow(g) {
  const { W, H, c, rng, density } = g;
  const cols = ['#ffffff', lighten(c.text, 0.3), lighten(c.inner, 0.5)];
  const defs = [], svg = [];
  const n = Math.round(40 * clamp(density, 0.7, 1.4));
  for (let i = 0; i < n; i++) {
    const x = W * rng(), y = H * rng();
    const r = Math.min(W, H) * (0.003 + Math.pow(rng(), 2) * 0.014);
    const col = cols[i % cols.length];
    const op = 0.35 + rng() * 0.55;
    if (r > Math.min(W, H) * 0.008) {
      defs.push(radGrad('efSn' + i, col, op * 0.6));
      svg.push(`<circle cx="${f2(x)}" cy="${f2(y)}" r="${f2(r * 2.4)}" fill="url(#efSn${i})"/>`);
    }
    svg.push(`<circle cx="${f2(x)}" cy="${f2(y)}" r="${f2(r)}" fill="${col}" opacity="${f2(op)}"/>`);
  }
  return { defs: defs.join(''), svg: svg.join('') };
}

export const EFFECT_DRAWERS = {
  filmLeak: fxFilmLeak, lightTrails: fxLightTrails, bokeh: fxBokeh, prism: fxPrism,
  glitter: fxGlitter, sparkles: fxSparkles, vignette: fxVignette, halftone: fxHalftone,
  paper: fxPaper, watercolor: fxWatercolor, glassBands: fxGlassBands, dust: fxDust,
  glitch: fxGlitch, neonEdge: fxNeonEdge, speedLines: fxSpeedLines, rain: fxRain, snow: fxSnow,
};
