// Extra poster recipes. Each recipe draws one visual pattern for a poster.
// A recipe gets the shared drawing context g and returns { defs, svg }.
//   g = { W, H, cx, cy, R, minDim, c, density, rng, angle }
// c = colours { bg, inner, outer, accent, text }.

import { clamp, mix, mixHsl, lighten, darken, shiftHue } from './util.js';

const f1 = (n) => (Math.round(n * 10) / 10).toString();
const f2 = (n) => (Math.round(n * 100) / 100).toString();

// Soft closed blob path (smooth curve through jittered points on a circle).
function blobPath(cx, cy, r, rng, n = 8, jitter = 0.22) {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const rr = r * (1 - jitter + rng() * jitter * 2);
    pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]);
  }
  const mid = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
  const m0 = mid(pts[n - 1], pts[0]);
  let d = `M ${f1(m0[0])} ${f1(m0[1])}`;
  for (let i = 0; i < n; i++) {
    const p = pts[i], q = pts[(i + 1) % n], mp = mid(p, q);
    d += ` Q ${f1(p[0])} ${f1(p[1])} ${f1(mp[0])} ${f1(mp[1])}`;
  }
  return d + ' Z';
}

// ---------------------------------------------------------------------------
// Glow & light
// ---------------------------------------------------------------------------

// Soft luminous orbs with a bright core. Good for night, music and tech posters.
function glowOrbs(g) {
  const { W, H, cx, cy, R, c, rng, density } = g;
  const n = Math.round(4 + density * 4);
  const cols = [c.inner, c.accent, c.outer, shiftHue(c.accent, 30, 1.05, 0.06), shiftHue(c.inner, -30, 1.05, 0.06)];
  let defs = '', svg = '';
  svg += `<rect width="${W}" height="${H}" fill="${darken(c.bg, 0.3)}" opacity="0.4"/>`;
  for (let i = 0; i < n; i++) {
    const a = rng() * Math.PI * 2;
    const d = R * (0.2 + rng() * 0.72);
    const x = clamp(cx + Math.cos(a) * d, W * 0.05, W * 0.95);
    const y = clamp(cy + Math.sin(a) * d * 0.95, H * 0.05, H * 0.95);
    const rr = R * (0.26 + rng() * 0.36);
    const col = cols[i % cols.length];
    defs += `<radialGradient id="go${i}" cx="50%" cy="50%" r="50%">` +
      `<stop offset="0%" stop-color="${lighten(col, 0.3)}" stop-opacity="0.95"/>` +
      `<stop offset="45%" stop-color="${col}" stop-opacity="0.7"/>` +
      `<stop offset="80%" stop-color="${col}" stop-opacity="0.26"/>` +
      `<stop offset="100%" stop-color="${col}" stop-opacity="0"/>` +
      `</radialGradient>`;
    svg += `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(rr * 1.5)}" fill="url(#go${i})"/>`;
  }
  const mx = clamp(cx, R * 0.5, W - R * 0.5), my = clamp(cy, R * 0.5, H - R * 0.5);
  defs += `<radialGradient id="goHalo" cx="50%" cy="50%" r="50%">` +
    `<stop offset="0%" stop-color="${c.inner}" stop-opacity="0.85"/>` +
    `<stop offset="55%" stop-color="${c.accent}" stop-opacity="0.32"/>` +
    `<stop offset="100%" stop-color="${c.outer}" stop-opacity="0"/>` +
    `</radialGradient>` +
    `<radialGradient id="goCore" cx="42%" cy="36%" r="62%">` +
    `<stop offset="0%" stop-color="${lighten(c.inner, 0.68)}"/>` +
    `<stop offset="45%" stop-color="${lighten(c.inner, 0.14)}"/>` +
    `<stop offset="100%" stop-color="${c.inner}"/>` +
    `</radialGradient>`;
  svg += `<circle cx="${f1(mx)}" cy="${f1(my)}" r="${f1(R * 0.8)}" fill="url(#goHalo)"/>`;
  svg += `<circle cx="${f1(mx)}" cy="${f1(my)}" r="${f1(R * 0.3)}" fill="url(#goCore)"/>`;
  const dots = Math.round(8 + density * 10);
  for (let i = 0; i < dots; i++) {
    const a = rng() * Math.PI * 2, d = R * rng() * 1.1;
    const x = clamp(mx + Math.cos(a) * d, 14, W - 14), y = clamp(my + Math.sin(a) * d, 14, H - 14);
    svg += `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(R * (0.008 + rng() * 0.022))}" fill="${i % 3 === 0 ? c.accent : lighten(c.text, 0.2)}" opacity="${f2(0.4 + rng() * 0.45)}"/>`;
  }
  return { defs, svg };
}

// Cluster of glossy bubbles with highlights and soft shadows.
function bubbles(g) {
  const { W, H, cx, cy, R, c, rng, density } = g;
  const cols = [c.inner, c.accent, c.outer, mixHsl(c.inner, c.accent, 0.5), shiftHue(c.accent, 24, 1.05, 0.05), lighten(c.inner, 0.22)];
  const n = Math.round(4 + density * 4);
  const orbs = [{ x: clamp(cx, R * 0.4, W - R * 0.4), y: clamp(cy, R * 0.4, H - R * 0.4), r: R * 0.32, col: c.inner }];
  for (let i = 0; i < n - 1; i++) {
    const a = rng() * Math.PI * 2;
    const d = R * (0.46 + rng() * 0.36);
    const r = R * (0.11 + rng() * 0.14);
    orbs.push({
      x: clamp(orbs[0].x + Math.cos(a) * d, r + 8, W - r - 8),
      y: clamp(orbs[0].y + Math.sin(a) * d, r + 8, H - r - 8),
      r, col: cols[(i + 1) % cols.length],
    });
  }
  orbs.sort((a, b) => b.r - a.r);
  let defs = '', svg = '';
  orbs.forEach((o, i) => {
    defs += `<radialGradient id="bc${i}" cx="34%" cy="28%" r="82%">` +
      `<stop offset="0%" stop-color="#ffffff" stop-opacity="0.92"/>` +
      `<stop offset="22%" stop-color="${lighten(o.col, 0.42)}"/>` +
      `<stop offset="62%" stop-color="${o.col}"/>` +
      `<stop offset="100%" stop-color="${darken(o.col, 0.34)}"/>` +
      `</radialGradient>`;
    svg += `<ellipse cx="${f1(o.x + o.r * 0.1)}" cy="${f1(o.y + o.r * 0.96)}" rx="${f1(o.r * 0.78)}" ry="${f1(o.r * 0.16)}" fill="${darken(c.bg, 0.5)}" opacity="0.22"/>`;
    svg += `<circle cx="${f1(o.x)}" cy="${f1(o.y)}" r="${f1(o.r)}" fill="url(#bc${i})"/>`;
    svg += `<ellipse cx="${f1(o.x - o.r * 0.3)}" cy="${f1(o.y - o.r * 0.38)}" rx="${f1(o.r * 0.24)}" ry="${f1(o.r * 0.14)}" fill="#ffffff" opacity="0.62" transform="rotate(-30 ${f1(o.x - o.r * 0.3)} ${f1(o.y - o.r * 0.38)})"/>`;
    svg += `<circle cx="${f1(o.x)}" cy="${f1(o.y)}" r="${f1(o.r * 0.96)}" fill="none" stroke="${lighten(o.col, 0.55)}" stroke-opacity="0.4" stroke-width="${f1(Math.max(1.5, o.r * 0.035))}"/>`;
  });
  return { defs, svg };
}

// Wide blurred colour ribbons across the whole canvas, like northern lights.
function aurora(g) {
  const { W, H, c, rng, density, minDim } = g;
  const blur = Math.max(22, minDim * 0.05);
  const defs = `<filter id="aurBlur" x="-25%" y="-25%" width="150%" height="150%"><feGaussianBlur stdDeviation="${f1(blur)}"/></filter>`;
  const cols = [c.inner, c.accent, c.outer, mixHsl(c.inner, c.accent, 0.5), shiftHue(c.accent, 38, 1.1, 0.08), shiftHue(c.inner, -34, 1.05, 0.08), lighten(c.outer, 0.2)];
  const n = Math.round(5 + density * 4);
  let bands = '';
  for (let i = 0; i < n; i++) {
    const t = n > 1 ? i / (n - 1) : 0.5;
    const yb = H * (0.06 + t * 0.88) + (rng() - 0.5) * H * 0.05;
    const amp = H * (0.08 + rng() * 0.1);
    const sw = H * (0.09 + rng() * 0.09);
    const d = `M ${f1(-W * 0.1)} ${f1(yb)} C ${f1(W * 0.25)} ${f1(yb - amp)}, ${f1(W * 0.55)} ${f1(yb + amp)}, ${f1(W * 0.78)} ${f1(yb - amp * 0.55)} S ${f1(W * 1.02)} ${f1(yb + amp * 0.35)}, ${f1(W * 1.1)} ${f1(yb)}`;
    bands += `<path d="${d}" fill="none" stroke="${cols[i % cols.length]}" stroke-width="${f1(sw)}" stroke-linecap="round" opacity="0.86"/>`;
  }
  // A few thin bright streaks on top of the soft bands.
  let streaks = '';
  const sn = Math.round(3 + density * 2);
  for (let i = 0; i < sn; i++) {
    const yb = H * (0.15 + rng() * 0.7);
    const amp = H * (0.05 + rng() * 0.08);
    const d = `M ${f1(W * 0.02)} ${f1(yb)} C ${f1(W * 0.3)} ${f1(yb - amp)}, ${f1(W * 0.6)} ${f1(yb + amp)}, ${f1(W * 0.98)} ${f1(yb - amp * 0.4)}`;
    streaks += `<path d="${d}" fill="none" stroke="${lighten(cols[i % cols.length], 0.55)}" stroke-width="${f1(Math.max(2, minDim * 0.006))}" stroke-linecap="round" opacity="0.5"/>`;
  }
  const svg = `<rect width="${W}" height="${H}" fill="${mix(c.outer, c.bg, 0.45)}"/>` +
    `<g filter="url(#aurBlur)">${bands}</g>${streaks}`;
  return { defs, svg };
}

// Soft out-of-focus light discs over the whole background.
function bokeh(g) {
  const { W, H, c, rng, density, minDim } = g;
  const cols = [c.inner, c.accent, c.outer, shiftHue(c.accent, 30, 1.05, 0.08), shiftHue(c.inner, -30, 1.05, 0.08), lighten(c.inner, 0.3)];
  const n = Math.round(16 + density * 18);
  const base = Math.floor(rng() * cols.length);
  let defs = '', svg = '';
  for (let i = 0; i < n; i++) {
    const x = rng() * W, y = rng() * H;
    const rr = minDim * (0.018 + Math.pow(rng(), 2.2) * 0.14);
    const col = cols[(base + i) % cols.length];
    const op = 0.25 + rng() * 0.45;
    defs += `<radialGradient id="bk${i}" cx="50%" cy="50%" r="50%">` +
      `<stop offset="0%" stop-color="${lighten(col, 0.25)}" stop-opacity="${f2(op)}"/>` +
      `<stop offset="72%" stop-color="${col}" stop-opacity="${f2(op * 0.75)}"/>` +
      `<stop offset="92%" stop-color="${lighten(col, 0.35)}" stop-opacity="${f2(Math.min(1, op * 1.15))}"/>` +
      `<stop offset="100%" stop-color="${col}" stop-opacity="0"/>` +
      `</radialGradient>`;
    svg += `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(rr)}" fill="url(#bk${i})"/>`;
  }
  return { defs, svg };
}

// Smooth gel-like shapes with gradient fill and white highlight.
function glassBlobs(g) {
  const { W, H, cx, cy, R, c, rng, density } = g;
  const cols = [c.inner, c.accent, c.outer, mixHsl(c.inner, c.accent, 0.5), shiftHue(c.accent, 28, 1.08, 0.06), shiftHue(c.inner, -30, 1.05, 0.05)];
  const n = Math.round(4 + density * 3);
  const list = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + rng() * 0.8;
    const d = R * (i === 0 ? 0 : 0.34 + rng() * 0.34);
    list.push({
      x: clamp(cx + Math.cos(a) * d, W * 0.15, W * 0.85),
      y: clamp(cy + Math.sin(a) * d * 0.95, H * 0.15, H * 0.85),
      r: R * (i === 0 ? 0.46 : 0.2 + rng() * 0.18),
      col: cols[i % cols.length],
      rot: -30 + rng() * 60,
    });
  }
  list.sort((a, b) => a.r - b.r);
  let defs = '', svg = '';
  list.forEach((b, i) => {
    const path = blobPath(b.x, b.y, b.r, rng, 7, 0.2);
    defs += `<linearGradient id="gb${i}" x1="0" y1="0" x2="1" y2="1">` +
      `<stop offset="0%" stop-color="${lighten(b.col, 0.45)}" stop-opacity="0.95"/>` +
      `<stop offset="45%" stop-color="${b.col}" stop-opacity="0.9"/>` +
      `<stop offset="100%" stop-color="${darken(b.col, 0.3)}" stop-opacity="0.95"/>` +
      `</linearGradient>`;
    svg += `<g transform="rotate(${f1(b.rot)} ${f1(b.x)} ${f1(b.y)})">` +
      `<path d="${path}" fill="url(#gb${i})"/>` +
      `<path d="${path}" fill="none" stroke="${lighten(b.col, 0.6)}" stroke-opacity="0.5" stroke-width="${f1(Math.max(2, b.r * 0.035))}"/>` +
      `<ellipse cx="${f1(b.x - b.r * 0.3)}" cy="${f1(b.y - b.r * 0.42)}" rx="${f1(b.r * 0.3)}" ry="${f1(b.r * 0.13)}" fill="#ffffff" opacity="0.5"/>` +
      `</g>`;
  });
  return { defs, svg };
}

// ---------------------------------------------------------------------------
// Retro & groovy
// ---------------------------------------------------------------------------

// Thick wavy colour bands from top to bottom, 70s poster style.
function groovyWaves(g) {
  const { W, H, c, rng, density } = g;
  const n = Math.round(5 + density * 3);
  const ramp = [c.outer, c.inner, c.accent, mixHsl(c.inner, c.accent, 0.5), mix(c.outer, c.accent, 0.5), lighten(c.accent, 0.2), mix(c.bg, c.inner, 0.3), c.inner];
  const bh = H / n;
  const phase = rng() * Math.PI * 2;
  const freq = 1.1 + rng() * 0.6;
  const N = 26;
  let svg = '';
  for (let i = 0; i < n; i++) {
    const yc = (i + 0.5) * bh;
    const amp = bh * 0.34;
    let d = '';
    for (let k = 0; k <= N; k++) {
      const t = k / N;
      const x = -W * 0.06 + t * W * 1.12;
      const y = yc + amp * Math.sin(freq * 2 * Math.PI * t + phase + i * 0.5) + amp * 0.35 * Math.sin(freq * 2.7 * 2 * Math.PI * t + i);
      d += (k === 0 ? 'M' : 'L') + ` ${f1(x)} ${f1(y)}`;
    }
    const col = ramp[i % ramp.length];
    svg += `<path d="${d}" fill="none" stroke="${col}" stroke-width="${f1(bh * 1.3)}"/>`;
    svg += `<path d="${d}" fill="none" stroke="${lighten(col, 0.5)}" stroke-opacity="0.3" stroke-width="${f1(Math.max(2, bh * 0.04))}"/>`;
  }
  return { defs: '', svg };
}

// Rays that shoot out from the main visual point.
function sunburst(g) {
  const { W, H, cx, cy, R, c, density, angle } = g;
  const n = Math.max(12, Math.round(12 + density * 12) * 2);
  const cols = [c.accent, c.inner, mixHsl(c.inner, c.accent, 0.5), c.outer];
  const far = Math.hypot(W, H) * 1.2;
  let rays = '';
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI * 2;
    const a1 = ((i + 0.62) / n) * Math.PI * 2;
    const x0 = cx + Math.cos(a0) * far, y0 = cy + Math.sin(a0) * far;
    const x1 = cx + Math.cos(a1) * far, y1 = cy + Math.sin(a1) * far;
    rays += `<path d="M ${f1(cx)} ${f1(cy)} L ${f1(x0)} ${f1(y0)} L ${f1(x1)} ${f1(y1)} Z" fill="${cols[i % cols.length]}"/>`;
  }
  const defs = `<radialGradient id="sbCore" cx="46%" cy="40%" r="62%">` +
    `<stop offset="0%" stop-color="${lighten(c.inner, 0.5)}"/>` +
    `<stop offset="55%" stop-color="${c.inner}"/>` +
    `<stop offset="100%" stop-color="${mix(c.inner, c.outer, 0.6)}"/>` +
    `</radialGradient>`;
  const X = clamp(cx, R * 0.5, W - R * 0.5), Y = clamp(cy, R * 0.5, H - R * 0.5);
  let svg = `<rect width="${W}" height="${H}" fill="${c.bg}"/>` +
    `<g transform="rotate(${f1(angle)} ${f1(cx)} ${f1(cy)})">${rays}</g>`;
  svg += `<circle cx="${f1(X)}" cy="${f1(Y)}" r="${f1(R * 0.46)}" fill="url(#sbCore)"/>`;
  svg += `<circle cx="${f1(X)}" cy="${f1(Y)}" r="${f1(R * 0.58)}" fill="none" stroke="${c.accent}" stroke-opacity="0.6" stroke-width="${f1(Math.max(2, R * 0.018))}"/>`;
  return { defs, svg };
}

// Nested rainbow arches that rise from a horizon line.
function retroArch(g) {
  const { W, H, cx, cy, R, c, density } = g;
  const n = Math.round(5 + density * 3);
  const ramp = [c.outer, c.accent, c.inner, mixHsl(c.inner, c.accent, 0.5), mix(c.outer, c.inner, 0.5), lighten(c.accent, 0.22), lighten(c.inner, 0.3)];
  const baseW = Math.min(R * 2.05, W * 0.84);
  const baseH = Math.min(R * 1.7, H * 0.7);
  const baseY = clamp(cy + baseH * 0.52, baseH * 0.6, H * 0.94);
  let svg = `<rect x="0" y="${f1(baseY - H * 0.008)}" width="${W}" height="${f1(H * 0.016)}" fill="${c.accent}" opacity="0.6"/>`;
  for (let i = 0; i < n; i++) {
    const f = 1 - i / (n * 1.16);
    const w = baseW * f, h = baseH * f;
    const x = cx - w / 2;
    const top = baseY - h;
    const r = w / 2;
    const d = `M ${f1(x)} ${f1(baseY)} L ${f1(x)} ${f1(top + r)} A ${f1(r)} ${f1(r)} 0 0 1 ${f1(x + w)} ${f1(top + r)} L ${f1(x + w)} ${f1(baseY)} Z`;
    svg += `<path d="${d}" fill="${ramp[i % ramp.length]}"/>`;
  }
  return { defs: '', svg };
}

// Petals that spin around one point in two layers.
function pinwheel(g) {
  const { W, H, cx, cy, R, c, density, angle } = g;
  const n = Math.max(6, Math.round(8 + density * 4));
  const cols = [c.inner, c.accent, c.outer, mixHsl(c.inner, c.accent, 0.5), shiftHue(c.accent, 22, 1.05, 0.05)];
  const X = clamp(cx, R * 0.9, W - R * 0.9), Y = clamp(cy, R * 0.9, H - R * 0.9);
  let defs = '', svg = '';
  for (let layer = 0; layer < 2; layer++) {
    const rr = R * (layer === 0 ? 1.0 : 0.68);
    for (let i = 0; i < n; i++) {
      const a = angle + layer * (180 / n) + (i * 360) / n;
      const col = cols[(i + layer) % cols.length];
      defs += `<radialGradient id="pw${layer}_${i}" cx="50%" cy="50%" r="50%">` +
        `<stop offset="0%" stop-color="${lighten(col, 0.28)}"/><stop offset="100%" stop-color="${col}"/></radialGradient>`;
      const p = `M ${f1(X)} ${f1(Y - rr * 0.12)} C ${f1(X + rr * 0.42)} ${f1(Y - rr * 0.55)}, ${f1(X + rr * 0.2)} ${f1(Y - rr * 0.95)}, ${f1(X)} ${f1(Y - rr)} C ${f1(X - rr * 0.2)} ${f1(Y - rr * 0.95)}, ${f1(X - rr * 0.42)} ${f1(Y - rr * 0.55)}, ${f1(X)} ${f1(Y - rr * 0.12)} Z`;
      svg += `<g transform="rotate(${f1(a)} ${f1(X)} ${f1(Y)})"><path d="${p}" fill="url(#pw${layer}_${i})" opacity="${layer === 0 ? 0.95 : 0.86}"/></g>`;
    }
  }
  svg += `<circle cx="${f1(X)}" cy="${f1(Y)}" r="${f1(R * 0.16)}" fill="${c.bg}"/>`;
  svg += `<circle cx="${f1(X)}" cy="${f1(Y)}" r="${f1(R * 0.1)}" fill="${c.accent}"/>`;
  return { defs, svg };
}

// Rounded petals in three rings, like a retro flower.
function daisyBloom(g) {
  const { W, H, cx, cy, R, c, density, angle } = g;
  const X = clamp(cx, R, W - R), Y = clamp(cy, R, H - R);
  const base = Math.round(9 + density * 5);
  const cols = [c.outer, c.accent, c.inner];
  let defs = '', svg = '';
  for (let j = 0; j < 3; j++) {
    const rr = R * (1 - j * 0.22);
    const k = base + j * 2;
    const col = cols[j % cols.length];
    for (let i = 0; i < k; i++) {
      const a = angle + (i * 360) / k + j * (180 / k);
      const gid = `db${j}_${i}`;
      defs += `<radialGradient id="${gid}" cx="50%" cy="50%" r="50%">` +
        `<stop offset="0%" stop-color="${lighten(col, 0.25)}"/><stop offset="100%" stop-color="${col}"/></radialGradient>`;
      svg += `<ellipse cx="${f1(X)}" cy="${f1(Y - 0.575 * rr)}" rx="${f1(rr * 0.18)}" ry="${f1(rr * 0.425)}" fill="url(#${gid})" transform="rotate(${f1(a)} ${f1(X)} ${f1(Y)})"/>`;
    }
  }
  svg += `<circle cx="${f1(X)}" cy="${f1(Y)}" r="${f1(R * 0.2)}" fill="${c.bg}"/>`;
  svg += `<circle cx="${f1(X)}" cy="${f1(Y)}" r="${f1(R * 0.14)}" fill="${c.accent}"/>`;
  return { defs, svg };
}

// Thin flowing lines across the whole poster.
function ribbonLines(g) {
  const { W, H, c, rng, density, angle } = g;
  const n = Math.round(12 + density * 12);
  const cols = [c.inner, c.accent, lighten(c.text, 0.15), c.outer, mixHsl(c.inner, c.accent, 0.5)];
  const amp = H * (0.05 + rng() * 0.05);
  const big = Math.hypot(W, H);
  let svg = `<g transform="rotate(${f1(angle)} ${f1(W / 2)} ${f1(H / 2)})">`;
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    const y = -H * 0.15 + t * H * 1.3;
    const a = amp * (0.7 + rng() * 0.6);
    const d = `M ${f1(-W * 0.3)} ${f1(y)} C ${f1(W * 0.1)} ${f1(y - a)} ${f1(W * 0.35)} ${f1(y + a)} ${f1(W * 0.55)} ${f1(y + a * 0.4)} S ${f1(W * 0.85)} ${f1(y - a * 0.7)} ${f1(W * 1.32)} ${f1(y + a * 0.3)}`;
    const col = cols[(i + Math.floor(rng() * 2)) % cols.length];
    const bold = i === Math.floor(n / 2);
    svg += `<path d="${d}" fill="none" stroke="${col}" stroke-width="${f1(big * (bold ? 0.008 : 0.003 + rng() * 0.002))}" stroke-linecap="round" opacity="${bold ? 0.95 : 0.72}"/>`;
  }
  svg += `</g>`;
  return { defs: '', svg };
}

// ---------------------------------------------------------------------------
// Op & pattern
// ---------------------------------------------------------------------------

// Dot grid where dots grow and shrink in a wave.
function halftone(g) {
  const { W, H, cx, cy, R, c, density, angle, rng } = g;
  const side = Math.min(R * 2.05, W * 0.88, H * 0.88);
  const X = clamp(cx, side / 2 + W * 0.05, W - side / 2 - W * 0.05);
  const Y = clamp(cy, side / 2 + H * 0.05, H - side / 2 - H * 0.05);
  const x0 = X - side / 2, y0 = Y - side / 2;
  const n = Math.round(9 + density * 8);
  const cell = side / n;
  const cols = [c.inner, c.accent, c.outer, lighten(c.accent, 0.25)];
  const phase = rng() * Math.PI * 2;
  const defs = `<clipPath id="htClip"><rect x="${f1(x0)}" y="${f1(y0)}" width="${f1(side)}" height="${f1(side)}" rx="${f1(side * 0.06)}"/></clipPath>`;
  let dots = '';
  for (let gy = 0; gy < n; gy++) for (let gx = 0; gx < n; gx++) {
    const u = (gx + 0.5) / n, v = (gy + 0.5) / n;
    const wave = 0.5 + 0.5 * Math.sin((u * 0.9 + v * 0.6) * Math.PI * 3.2 + phase);
    const rr = cell * (0.08 + 0.4 * wave);
    const col = cols[Math.min(cols.length - 1, Math.floor(wave * cols.length))];
    dots += `<circle cx="${f1(x0 + (gx + 0.5) * cell)}" cy="${f1(y0 + (gy + 0.5) * cell)}" r="${f1(rr)}" fill="${col}"/>`;
  }
  let svg = `<rect x="${f1(x0)}" y="${f1(y0)}" width="${f1(side)}" height="${f1(side)}" rx="${f1(side * 0.06)}" fill="${mix(c.bg, c.outer, 0.35)}" opacity="0.55"/>`;
  svg += `<g clip-path="url(#htClip)"><g transform="rotate(${f1(angle)} ${f1(X)} ${f1(Y)})">${dots}</g></g>`;
  svg += `<rect x="${f1(x0)}" y="${f1(y0)}" width="${f1(side)}" height="${f1(side)}" rx="${f1(side * 0.06)}" fill="none" stroke="${lighten(c.text, 0.15)}" stroke-opacity="0.2" stroke-width="2"/>`;
  return { defs, svg };
}

// Checkerboard with rounded tiles that ride a sine wave.
function checkerWave(g) {
  const { W, H, cx, cy, R, c, density, rng } = g;
  const side = Math.min(R * 2.1, W * 0.88, H * 0.88);
  const X = clamp(cx, side / 2 + W * 0.05, W - side / 2 - W * 0.05);
  const Y = clamp(cy, side / 2 + H * 0.05, H - side / 2 - H * 0.05);
  const x0 = X - side / 2, y0 = Y - side / 2;
  let n = Math.round(5 + density * 3);
  if (n % 2) n += 1;
  const cell = side / n;
  const cols = [c.inner, c.accent];
  const phase = rng() * 6.28;
  const defs = `<clipPath id="cwClip"><rect x="${f1(x0)}" y="${f1(y0)}" width="${f1(side)}" height="${f1(side)}" rx="${f1(side * 0.05)}"/></clipPath>`;
  let tiles = '';
  const pad = cell * 0.055;
  const s = cell - pad * 2;
  for (let gy = 0; gy < n; gy++) for (let gx = 0; gx < n; gx++) {
    const px = x0 + (gx + 0.5) * cell;
    const py = y0 + (gy + 0.5) * cell + Math.sin((gx / n) * Math.PI * 2 + phase + gy * 0.42) * cell * 0.3;
    const col = cols[(gx + gy) % 2 === 0 ? 0 : 1];
    const rot = Math.sin(gx * 0.9 + gy * 0.35 + phase) * 14;
    tiles += `<rect x="${f1(px - s / 2)}" y="${f1(py - s / 2)}" width="${f1(s)}" height="${f1(s)}" rx="${f1(s * 0.26)}" fill="${col}" transform="rotate(${f1(rot)} ${f1(px)} ${f1(py)})"/>`;
  }
  let svg = `<rect x="${f1(x0)}" y="${f1(y0)}" width="${f1(side)}" height="${f1(side)}" rx="${f1(side * 0.05)}" fill="${c.bg}"/>`;
  svg += `<g clip-path="url(#cwClip)">${tiles}</g>`;
  svg += `<rect x="${f1(x0)}" y="${f1(y0)}" width="${f1(side)}" height="${f1(side)}" rx="${f1(side * 0.05)}" fill="none" stroke="${lighten(c.text, 0.15)}" stroke-opacity="0.2" stroke-width="2"/>`;
  return { defs, svg };
}

// Dashed rings that turn a little each step, so the eye reads a spiral.
function hypnoSwirl(g) {
  const { W, H, cx, cy, R, c, density, angle } = g;
  const X = clamp(cx, R * 0.6, W - R * 0.6), Y = clamp(cy, R * 0.6, H - R * 0.6);
  const count = Math.round(14 + density * 10);
  const maxR = R * 1.02;
  const step = maxR / count;
  const cols = [c.inner, c.accent, c.outer, mixHsl(c.inner, c.accent, 0.5), lighten(c.inner, 0.25)];
  let svg = `<circle cx="${f1(X)}" cy="${f1(Y)}" r="${f1(maxR)}" fill="${mix(c.bg, c.outer, 0.3)}" opacity="0.7"/>`;
  for (let i = 0; i < count; i++) {
    const r = step * (i + 0.55);
    const col = cols[i % cols.length];
    const seg = (2 * Math.PI * r) / 4;
    svg += `<circle cx="${f1(X)}" cy="${f1(Y)}" r="${f1(r)}" fill="none" stroke="${col}" stroke-width="${f1(step * 0.92)}" stroke-dasharray="${f1(seg)} ${f1(seg)}" transform="rotate(${f1(angle + i * (360 / count) * 1.6)} ${f1(X)} ${f1(Y)})"/>`;
  }
  svg += `<circle cx="${f1(X)}" cy="${f1(Y)}" r="${f1(step * 0.55)}" fill="${c.accent}"/>`;
  return { defs: '', svg };
}

// Stack of thick oval coils that climbs in an S curve.
function slinky(g) {
  const { W, H, cx, cy, R, c, density } = g;
  const n = Math.round(9 + density * 6);
  const cols = [c.inner, c.accent, c.outer, mixHsl(c.inner, c.accent, 0.5), lighten(c.accent, 0.2), lighten(c.outer, 0.15)];
  const X = clamp(cx, R, W - R), Y = clamp(cy, R * 1.05, H - R * 1.05);
  const rx = R * 0.5, ry = R * 0.17;
  const sw = Math.max(6, (R * 0.1) / Math.sqrt(density));
  let svg = '';
  for (let i = 0; i < n; i++) {
    const t = n > 1 ? i / (n - 1) : 0.5;
    const px = X + Math.cos(t * Math.PI * 1.15) * R * 0.55 - R * 0.1;
    const py = Y + R * 0.92 - t * R * 1.86;
    const col = cols[i % cols.length];
    svg += `<ellipse cx="${f1(px)}" cy="${f1(py)}" rx="${f1(rx)}" ry="${f1(ry)}" fill="none" stroke="${darken(col, 0.35)}" stroke-width="${f1(sw + 4)}"/>`;
    svg += `<ellipse cx="${f1(px)}" cy="${f1(py)}" rx="${f1(rx)}" ry="${f1(ry)}" fill="none" stroke="${col}" stroke-width="${f1(sw)}"/>`;
    svg += `<ellipse cx="${f1(px)}" cy="${f1(py)}" rx="${f1(rx)}" ry="${f1(ry)}" fill="none" stroke="${lighten(col, 0.45)}" stroke-opacity="0.5" stroke-width="${f1(Math.max(2, sw * 0.22))}"/>`;
  }
  return { defs: '', svg };
}

// Round fan of coloured blades with a hub in the middle.
function fanBlades(g) {
  const { W, H, cx, cy, R, c, density, angle } = g;
  const X = clamp(cx, R * 1.02, W - R * 1.02), Y = clamp(cy, R * 1.02, H - R * 1.02);
  const n = Math.round(10 + density * 8);
  const cols = [c.inner, c.accent, c.outer, mixHsl(c.inner, c.accent, 0.5), lighten(c.inner, 0.22), lighten(c.accent, 0.25)];
  const far = R * 1.02;
  const span = (360 / n) * 0.64;
  let blades = '';
  for (let i = 0; i < n; i++) {
    const a0 = (i * 360) / n;
    const r0 = (Math.PI * a0) / 180, r1 = (Math.PI * (a0 + span)) / 180;
    const x0 = X + Math.cos(r0) * far, y0 = Y + Math.sin(r0) * far;
    const x1 = X + Math.cos(r1) * far, y1 = Y + Math.sin(r1) * far;
    blades += `<path d="M ${f1(X)} ${f1(Y)} L ${f1(x0)} ${f1(y0)} A ${f1(far)} ${f1(far)} 0 0 1 ${f1(x1)} ${f1(y1)} Z" fill="${cols[i % cols.length]}"/>`;
  }
  let svg = `<circle cx="${f1(X)}" cy="${f1(Y)}" r="${f1(far)}" fill="${mix(c.bg, c.outer, 0.3)}"/>`;
  svg += `<g transform="rotate(${f1(angle)} ${f1(X)} ${f1(Y)})">${blades}</g>`;
  svg += `<circle cx="${f1(X)}" cy="${f1(Y)}" r="${f1(R * 0.2)}" fill="${c.bg}"/>`;
  svg += `<circle cx="${f1(X)}" cy="${f1(Y)}" r="${f1(R * 0.12)}" fill="${c.accent}"/>`;
  return { defs: '', svg };
}

// Panel of triangles in one smooth colour flow, like low-poly art.
function triMosaic(g) {
  const { W, H, cx, cy, R, c, rng, density } = g;
  const side = Math.min(R * 2.05, W * 0.88, H * 0.88);
  const X = clamp(cx, side / 2 + W * 0.05, W - side / 2 - W * 0.05);
  const Y = clamp(cy, side / 2 + H * 0.05, H - side / 2 - H * 0.05);
  const x0 = X - side / 2, y0 = Y - side / 2;
  const n = Math.round(4 + density * 3);
  const cell = side / n;
  const cols = [c.inner, c.accent, c.outer, mixHsl(c.inner, c.accent, 0.5), lighten(c.outer, 0.18), darken(c.inner, 0.18)];
  const defs = `<clipPath id="tmClip"><rect x="${f1(x0)}" y="${f1(y0)}" width="${f1(side)}" height="${f1(side)}" rx="${f1(side * 0.05)}"/></clipPath>`;
  const ph = rng() * 6.28;
  let svg = `<g clip-path="url(#tmClip)"><rect x="${f1(x0)}" y="${f1(y0)}" width="${f1(side)}" height="${f1(side)}" fill="${mix(c.bg, c.outer, 0.3)}"/>`;
  for (let gy = 0; gy < n; gy++) for (let gx = 0; gx < n; gx++) {
    const u = (gx + 0.5) / n, v = (gy + 0.5) / n;
    const wv = Math.sin(u * 3.1 + v * 2.2 + ph) + Math.sin(u * 1.7 - v * 3.4) * 0.6;
    const base = clamp(wv * 0.28 + 0.38, 0, 0.9);
    const xa = x0 + gx * cell, ya = y0 + gy * cell;
    const p = [[xa, ya], [xa + cell, ya], [xa + cell, ya + cell], [xa, ya + cell]];
    const diag = rng() < 0.5;
    const tris = diag
      ? [[p[0], p[1], p[2]], [p[0], p[2], p[3]]]
      : [[p[0], p[1], p[3]], [p[1], p[2], p[3]]];
    for (let ti = 0; ti < 2; ti++) {
      const tri = tris[ti];
      const ci = Math.floor(clamp(base + (ti ? 0.1 : -0.04) + (rng() - 0.5) * 0.08, 0, 0.999) * cols.length);
      svg += `<path d="M ${f1(tri[0][0])} ${f1(tri[0][1])} L ${f1(tri[1][0])} ${f1(tri[1][1])} L ${f1(tri[2][0])} ${f1(tri[2][1])} Z" fill="${cols[ci]}"/>`;
    }
  }
  svg += `</g>`;
  svg += `<rect x="${f1(x0)}" y="${f1(y0)}" width="${f1(side)}" height="${f1(side)}" rx="${f1(side * 0.05)}" fill="none" stroke="${lighten(c.text, 0.15)}" stroke-opacity="0.2" stroke-width="2"/>`;
  return { defs, svg };
}

// Squares that turn and shrink toward the middle, like a retro tunnel.
function portalFrames(g) {
  const { W, H, cx, cy, R, c, density, angle } = g;
  const X = clamp(cx, R * 0.95, W - R * 0.95), Y = clamp(cy, R * 0.95, H - R * 0.95);
  const n = Math.round(6 + density * 4);
  const base = Math.min(R * 1.9, W * 0.88, H * 0.88);
  const ramp = [c.outer, c.accent, c.inner, mixHsl(c.inner, c.accent, 0.5), lighten(c.accent, 0.22), lighten(c.inner, 0.3), lighten(c.outer, 0.25), c.accent];
  let svg = '';
  for (let i = 0; i < n; i++) {
    const s = base * (1 - (i / n) * 0.84);
    const rot = angle + i * (i % 2 ? -7 : 7) * (1 + i * 0.06);
    svg += `<rect x="${f1(X - s / 2)}" y="${f1(Y - s / 2)}" width="${f1(s)}" height="${f1(s)}" rx="${f1(s * 0.16)}" fill="${ramp[i % ramp.length]}" transform="rotate(${f1(rot)} ${f1(X)} ${f1(Y)})"/>`;
  }
  svg += `<circle cx="${f1(X)}" cy="${f1(Y)}" r="${f1(base * 0.045)}" fill="${c.bg}"/>`;
  return { defs: '', svg };
}

// Wavy horizontal stripes that fill the whole poster.
function zebraWaves(g) {
  const { W, H, c, rng, density, angle } = g;
  const n = Math.round(8 + density * 5);
  const ramp = [c.outer, c.inner, c.accent, mixHsl(c.inner, c.accent, 0.5), mix(c.outer, c.accent, 0.45), lighten(c.accent, 0.22), c.inner, mix(c.bg, c.inner, 0.35)];
  const phase = rng() * 6.28, freq = 1 + rng() * 0.5;
  const sh = H / n;
  const amp = sh * 0.78;
  const N = 30;
  let bands = '';
  for (let i = 0; i < n; i++) {
    let d = '';
    for (let k = 0; k <= N; k++) {
      const t = k / N;
      const x = -W * 0.2 + t * W * 1.4;
      const y = i * sh + amp * Math.sin(freq * 2 * Math.PI * t + phase + i * 0.42);
      d += (k === 0 ? 'M' : 'L') + ` ${f1(x)} ${f1(y)}`;
    }
    for (let k = N; k >= 0; k--) {
      const t = k / N;
      const x = -W * 0.2 + t * W * 1.4;
      const y = (i + 1) * sh + amp * Math.sin(freq * 2 * Math.PI * t + phase + (i + 1) * 0.42);
      d += ` L ${f1(x)} ${f1(y)}`;
    }
    bands += `<path d="${d} Z" fill="${ramp[i % ramp.length]}"/>`;
  }
  const svg = `<g transform="rotate(${f1(angle)} ${f1(W / 2)} ${f1(H / 2)})">${bands}</g>`;
  return { defs: '', svg };
}

// ---------------------------------------------------------------------------
// Playful
// ---------------------------------------------------------------------------

// Three layers of pointed stars that make a badge.
function starburst(g) {
  const { W, H, cx, cy, R, c, density, angle } = g;
  const X = clamp(cx, R * 0.95, W - R * 0.95), Y = clamp(cy, R * 0.95, H - R * 0.95);
  const fills = [c.accent, c.inner, lighten(c.outer, 0.12)];
  const star = (pts, ro, ri, rot, fill) => {
    let d = '';
    for (let i = 0; i < pts * 2; i++) {
      const a = rot + (i * Math.PI) / pts;
      const rr = i % 2 === 0 ? ro : ri;
      const px = X + Math.cos(a) * rr, py = Y + Math.sin(a) * rr;
      d += (i === 0 ? 'M' : 'L') + ` ${f1(px)} ${f1(py)}`;
    }
    return `<path d="${d} Z" fill="${fill}"/>`;
  };
  let svg = '';
  for (let j = 0; j < 3; j++) {
    const pts = Math.round(10 + density * 6) + j * 3;
    const ro = R * (1 - j * 0.24);
    const ri = ro * (0.62 - j * 0.04);
    svg += star(pts, ro, ri, ((angle + j * 9) * Math.PI) / 180, fills[j % fills.length]);
  }
  svg += `<circle cx="${f1(X)}" cy="${f1(Y)}" r="${f1(R * 0.17)}" fill="${c.bg}"/>`;
  svg += `<circle cx="${f1(X)}" cy="${f1(Y)}" r="${f1(R * 0.1)}" fill="${c.accent}"/>`;
  return { defs: '', svg };
}

// Isometric stack of cubes with light, mid and dark faces.
function cubes3d(g) {
  const { W, H, cx, cy, R, c, density } = g;
  const n = Math.max(2, Math.round(3 + density * 2));
  const side = Math.min(R * 2.2, W * 0.86, H * 0.86);
  const a = (side * 0.92) / (2 * (n - 1));
  const s = Math.min(a / 0.866, (side * 0.8) / (n + 1));
  const ax = s * 0.866, ay = s * 0.5;
  const Xc = clamp(cx, side / 2 + W * 0.06, W - side / 2 - W * 0.06);
  const Yc = clamp(cy, side / 2 + H * 0.06, H - side / 2 - H * 0.06);
  const X0 = Xc, Y0 = Yc - s / 2;
  const cols = [c.inner, c.accent, c.outer, mixHsl(c.inner, c.accent, 0.5), shiftHue(c.accent, 25, 1.05, 0.05), lighten(c.outer, 0.2)];
  let svg = `<ellipse cx="${f1(Xc)}" cy="${f1(Yc + side * 0.02)}" rx="${f1(side * 0.48)}" ry="${f1(side * 0.4)}" fill="${mix(c.bg, c.outer, 0.25)}" opacity="0.5"/>`;
  const cubes = [];
  for (let r = 0; r < n; r++) for (let q = 0; q < n; q++) {
    const ci = clamp(Math.floor((0.5 + 0.5 * Math.sin((q - r) * 0.85 + (q + r) * 0.5)) * cols.length * 0.999), 0, cols.length - 1);
    cubes.push({ q, r, col: cols[ci], depth: q + r });
  }
  cubes.sort((u, v) => u.depth - v.depth);
  for (const cb of cubes) {
    const px = X0 + (cb.q - cb.r) * ax;
    const py = Y0 + (cb.q + cb.r - (n - 1)) * ay;
    const col = cb.col;
    svg += `<path d="M ${f1(px)} ${f1(py - ay)} L ${f1(px + ax)} ${f1(py)} L ${f1(px)} ${f1(py + ay)} L ${f1(px - ax)} ${f1(py)} Z" fill="${lighten(col, 0.28)}"/>`;
    svg += `<path d="M ${f1(px - ax)} ${f1(py)} L ${f1(px)} ${f1(py + ay)} L ${f1(px)} ${f1(py + ay + s)} L ${f1(px - ax)} ${f1(py + s)} Z" fill="${darken(col, 0.12)}"/>`;
    svg += `<path d="M ${f1(px + ax)} ${f1(py)} L ${f1(px)} ${f1(py + ay)} L ${f1(px)} ${f1(py + ay + s)} L ${f1(px + ax)} ${f1(py + s)} Z" fill="${darken(col, 0.34)}"/>`;
  }
  return { defs: '', svg };
}

// Small shapes thrown across the whole poster, like party confetti.
function confetti(g) {
  const { W, H, c, rng, density, minDim } = g;
  const n = Math.round(26 + density * 26);
  const cols = [c.inner, c.accent, c.outer, lighten(c.inner, 0.3), lighten(c.accent, 0.25), mixHsl(c.inner, c.accent, 0.5), c.text];
  let svg = '';
  const mx = W * 0.05, my = H * 0.05;
  for (let i = 0; i < n; i++) {
    const x = mx + rng() * (W - mx * 2), y = my + rng() * (H - my * 2);
    const sz = minDim * (0.012 + Math.pow(rng(), 1.6) * 0.034);
    const col = cols[Math.floor(rng() * cols.length)];
    const rot = Math.floor(rng() * 360);
    const kind = Math.floor(rng() * 4);
    const op = f2(0.75 + rng() * 0.25);
    if (kind === 0) {
      svg += `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(sz)}" fill="${col}" opacity="${op}"/>`;
    } else if (kind === 1) {
      svg += `<rect x="${f1(x - sz)}" y="${f1(y - sz * 0.45)}" width="${f1(sz * 2)}" height="${f1(sz * 0.9)}" rx="${f1(sz * 0.2)}" fill="${col}" opacity="${op}" transform="rotate(${rot} ${f1(x)} ${f1(y)})"/>`;
    } else if (kind === 2) {
      svg += `<path d="M ${f1(x)} ${f1(y - sz)} L ${f1(x + sz)} ${f1(y + sz * 0.8)} L ${f1(x - sz)} ${f1(y + sz * 0.8)} Z" fill="${col}" opacity="${op}" transform="rotate(${rot} ${f1(x)} ${f1(y)})"/>`;
    } else {
      const d = `M ${f1(x - sz)} ${f1(y)} q ${f1(sz * 0.5)} ${f1(-sz)} ${f1(sz)} 0 q ${f1(sz * 0.5)} ${f1(sz)} ${f1(sz)} 0`;
      svg += `<path d="${d}" fill="none" stroke="${col}" stroke-width="${f1(Math.max(3, sz * 0.34))}" stroke-linecap="round" opacity="${op}" transform="rotate(${rot} ${f1(x)} ${f1(y)})"/>`;
    }
  }
  return { defs: '', svg };
}

// ---------------------------------------------------------------------------
// Registry
// ---------------------------------------------------------------------------
export const EXTRA_STYLES = [
  { id: 'glowOrbs', label: 'Glow orbs', group: 'Glow & light' },
  { id: 'bubbles', label: 'Bubble cluster', group: 'Glow & light' },
  { id: 'aurora', label: 'Aurora ribbons', group: 'Glow & light' },
  { id: 'bokeh', label: 'Bokeh lights', group: 'Glow & light' },
  { id: 'glassBlobs', label: 'Glass blobs', group: 'Glow & light' },
  { id: 'groovyWaves', label: 'Groovy waves', group: 'Retro & groovy', hard: true },
  { id: 'sunburst', label: 'Sunburst rays', group: 'Retro & groovy', hard: true },
  { id: 'retroArch', label: 'Retro arches', group: 'Retro & groovy', hard: true },
  { id: 'pinwheel', label: 'Pinwheel petals', group: 'Retro & groovy' },
  { id: 'daisyBloom', label: 'Daisy bloom', group: 'Retro & groovy' },
  { id: 'ribbonLines', label: 'Ribbon lines', group: 'Retro & groovy' },
  { id: 'halftone', label: 'Halftone dots', group: 'Op & pattern', hard: true },
  { id: 'checkerWave', label: 'Wavy checker', group: 'Op & pattern', hard: true },
  { id: 'hypnoSwirl', label: 'Hypno swirl', group: 'Op & pattern', hard: true },
  { id: 'slinky', label: 'Slinky coils', group: 'Op & pattern' },
  { id: 'fanBlades', label: 'Fan blades', group: 'Op & pattern', hard: true },
  { id: 'triMosaic', label: 'Triangle mosaic', group: 'Op & pattern', hard: true },
  { id: 'portalFrames', label: 'Portal frames', group: 'Op & pattern', hard: true },
  { id: 'zebraWaves', label: 'Wavy stripes', group: 'Op & pattern', hard: true },
  { id: 'starburst', label: 'Starburst badge', group: 'Playful', hard: true },
  { id: 'cubes3d', label: 'Cube stack', group: 'Playful', hard: true },
  { id: 'confetti', label: 'Confetti party', group: 'Playful' },
];

export const EXTRA_RECIPES = {
  glowOrbs, bubbles, aurora, bokeh, glassBlobs,
  groovyWaves, sunburst, retroArch, pinwheel, daisyBloom, ribbonLines,
  halftone, checkerWave, hypnoSwirl, slinky, fanBlades, triMosaic, portalFrames, zebraWaves,
  starburst, cubes3d, confetti,
};

// Styles that use the stripe angle slider (degrees).
export const ANGLE_STYLES = ['stripes', 'sunburst', 'pinwheel', 'daisyBloom', 'ribbonLines', 'halftone', 'hypnoSwirl', 'fanBlades', 'portalFrames', 'zebraWaves', 'starburst'];
