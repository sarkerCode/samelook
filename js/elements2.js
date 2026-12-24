// Extra transparent PNG elements for the PNG Studio.
// Same contract as the drawers in elements.js: draw(g) gets the raw colours
// { c, gloss, shadow, complexity, rng } and returns { defs, body }.
// body is drawn around 0,0 inside a unit circle (radius about 1).

import { clamp, lighten, darken, mix, shiftHue } from './util.js';

const f2 = (n) => Math.round(n * 1000) / 1000;
const rot = (n) => Math.round(n * 10) / 10;

function pal(c) {
  return {
    bg: c.bg, inner: c.inner, outer: c.outer, accent: c.accent, text: c.text,
    light: lighten(c.text, 0.1),
    deep: darken(mix(c.outer, c.bg, 0.5), 0.15),
    soft: mix(c.inner, c.text, 0.45),
    glow: mix(c.accent, c.text, 0.3),
  };
}

const lin = (id, c1, c2, x1, y1, x2, y2, o1 = 1, o2 = 1) =>
  `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${f2(x1)}" y1="${f2(y1)}" x2="${f2(x2)}" y2="${f2(y2)}">` +
  `<stop offset="0" stop-color="${c1}" stop-opacity="${o1}"/><stop offset="1" stop-color="${c2}" stop-opacity="${o2}"/></linearGradient>`;

const rad = (id, stops) => `<radialGradient id="${id}" cx="0.5" cy="0.5" r="0.5">` +
  stops.map(([o, col, op]) => `<stop offset="${o}" stop-color="${col}" stop-opacity="${op}"/>`).join('') + `</radialGradient>`;

const dropSh = (id, strong) =>
  `<filter id="${id}" x="-45%" y="-45%" width="190%" height="190%"><feDropShadow dx="${strong ? 0.05 : 0.035}" dy="${strong ? 0.085 : 0.06}" stdDeviation="${strong ? 0.068 : 0.05}" flood-color="#0a1020" flood-opacity="${strong ? 0.34 : 0.26}"/></filter>`;

const star4 = (S, q) => `M 0 ${f2(-S)} Q ${f2(q)} ${f2(-q)} ${f2(S)} 0 Q ${f2(q)} ${f2(q)} 0 ${f2(S)} Q ${f2(-q)} ${f2(q)} ${f2(-S)} 0 Q ${f2(-q)} ${f2(-q)} 0 ${f2(-S)} Z`;

// ---------------------------------------------------------------------------
function drawFlare(g) {
  const { c, gloss, complexity, rng } = g;
  const p = pal(c);
  const defs = [], body = [];
  const cols = [p.accent, p.inner, p.glow, p.outer];
  defs.push(rad('flCore', [[0, '#ffffff', 0.98], [0.3, lighten(cols[0], 0.3), 0.8], [1, cols[0], 0]]));
  const cx = (rng() - 0.5) * 0.2, cy = (rng() - 0.5) * 0.2;
  body.push(`<circle cx="${f2(cx)}" cy="${f2(cy)}" r="0.72" fill="url(#flCore)" opacity="0.85"/>`);
  body.push(`<circle cx="${f2(cx)}" cy="${f2(cy)}" r="0.3" fill="url(#flCore)"/>`);
  for (let i = 0; i < 4; i++) {
    const a = i * 90 + 45, long = i % 2 === 0 ? 1 : 0.72;
    const col = cols[i % cols.length];
    const ray = `M 0 ${f2(-1.52 * long)} L ${f2(0.05)} 0 L 0 ${f2(0.78 * long)} L ${f2(-0.05)} 0 Z`;
    body.push(`<path d="${ray}" fill="${col}" opacity="0.92" transform="rotate(${rot(a)} ${f2(cx * 0.4)} ${f2(cy * 0.4)})"/>`);
    body.push(`<path d="${ray}" fill="${col}" opacity="0.78" transform="rotate(${rot(a + 45)} ${f2(cx * 0.4)} ${f2(cy * 0.4)}) scale(0.5)"/>`);
  }
  const n = Math.round(3 + complexity * 3);
  for (let i = 0; i < n; i++) {
    const t = (i + 1) / (n + 1);
    const x = -0.85 + t * 1.7, y = 0.7 - t * 1.4;
    const r = 0.05 + rng() * 0.08;
    defs.push(rad('flD' + i, [[0, lighten(cols[i % 3], 0.3), 0.9], [0.7, cols[i % 3], 0.5], [1, cols[i % 3], 0]]));
    body.push(`<circle cx="${f2(x)}" cy="${f2(y)}" r="${f2(r * 1.8)}" fill="url(#flD${i})"/>`);
    if (gloss) body.push(`<circle cx="${f2(x - r * 0.3)}" cy="${f2(y - r * 0.3)}" r="${f2(r * 0.25)}" fill="#fff" opacity="0.8"/>`);
  }
  body.push(`<circle r="0.42" fill="none" stroke="${p.glow}" stroke-opacity="0.4" stroke-width="0.02"/>`);
  body.push(`<circle r="0.56" fill="none" stroke="${p.inner}" stroke-opacity="0.22" stroke-width="0.012"/>`);
  return { defs: defs.join(''), body: body.join('') };
}

function drawGlowOrb(g) {
  const { c, gloss, rng, complexity } = g;
  const p = pal(c);
  const defs = [], body = [];
  defs.push(rad('goHalo', [[0, p.inner, 0.85], [0.42, p.accent, 0.4], [1, p.outer, 0]]));
  defs.push(`<radialGradient id="goCore" cx="0.38" cy="0.34" r="0.68"><stop offset="0" stop-color="${lighten(p.inner, 0.72)}"/><stop offset="0.42" stop-color="${lighten(p.inner, 0.16)}"/><stop offset="1" stop-color="${darken(p.inner, 0.3)}"/></radialGradient>`);
  defs.push(`<radialGradient id="goShine" cx="0.34" cy="0.3" r="0.5"><stop offset="0" stop-color="#fff" stop-opacity="0.85"/><stop offset="0.5" stop-color="#fff" stop-opacity="0.2"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>`);
  body.push(`<circle r="0.98" fill="url(#goHalo)"/>`);
  body.push(`<circle r="0.56" fill="${p.accent}" opacity="0.5"/>`);
  body.push(`<circle r="0.4" fill="url(#goCore)"/>`);
  if (gloss) {
    body.push(`<circle r="0.4" fill="url(#goShine)"/>`);
    body.push(`<ellipse cx="-0.14" cy="-0.17" rx="0.09" ry="0.055" fill="#fff" opacity="0.75" transform="rotate(-30 -0.14 -0.17)"/>`);
  }
  const n = Math.round(4 + complexity * 4);
  for (let i = 0; i < n; i++) {
    const a = rng() * Math.PI * 2, d = 0.62 + rng() * 0.3, r = 0.02 + rng() * 0.035;
    body.push(`<circle cx="${f2(Math.cos(a) * d)}" cy="${f2(Math.sin(a) * d)}" r="${f2(r)}" fill="${i % 2 ? p.glow : p.accent}" opacity="${f2(0.5 + rng() * 0.45)}"/>`);
  }
  return { defs: defs.join(''), body: body.join('') };
}

function drawBokeh(g) {
  const { c, rng, complexity } = g;
  const p = pal(c);
  const cols = [p.inner, p.accent, p.outer, p.glow, p.soft, shiftHue(p.accent, 30)];
  const defs = [], body = [];
  const n = Math.round(9 + complexity * 8);
  for (let i = 0; i < n; i++) {
    const x = (rng() - 0.5) * 1.5, y = (rng() - 0.5) * 1.5;
    const r = 0.08 + Math.pow(rng(), 1.8) * 0.34;
    const col = cols[Math.floor(rng() * cols.length)];
    const op = 0.3 + rng() * 0.45;
    defs.push(rad('bk' + i, [[0, lighten(col, 0.3), op], [0.74, col, op * 0.75], [0.93, lighten(col, 0.4), Math.min(1, op * 1.2)], [1, col, 0]]));
    body.push(`<circle cx="${f2(x)}" cy="${f2(y)}" r="${f2(r)}" fill="url(#bk${i})"/>`);
  }
  return { defs: defs.join(''), body: body.join('') };
}

function drawGlitter(g) {
  const { c, rng, complexity } = g;
  const p = pal(c);
  const cols = ['#ffffff', p.glow, p.accent, p.inner, lighten(p.accent, 0.4)];
  const defs = [rad('glHalo', [[0, p.accent, 0.4], [1, p.accent, 0]])];
  const body = [`<circle r="0.95" fill="url(#glHalo)"/>`];
  const n = Math.round(26 + complexity * 22);
  for (let i = 0; i < n; i++) {
    const a = rng() * Math.PI * 2, d = Math.sqrt(rng()) * 0.92;
    const x = Math.cos(a) * d, y = Math.sin(a) * d;
    const col = cols[Math.floor(rng() * cols.length)];
    if (rng() < 0.45) {
      const S = 0.035 + Math.pow(rng(), 2) * 0.11;
      body.push(`<path d="${star4(S, S * 0.2)}" transform="translate(${f2(x)} ${f2(y)}) rotate(${rot(rng() * 45)})" fill="${col}" opacity="${f2(0.6 + rng() * 0.4)}"/>`);
    } else {
      body.push(`<circle cx="${f2(x)}" cy="${f2(y)}" r="${f2(0.008 + Math.pow(rng(), 2) * 0.032)}" fill="${col}" opacity="${f2(0.5 + rng() * 0.5)}"/>`);
    }
  }
  for (let i = 0; i < 3; i++) {
    const a = rng() * Math.PI * 2, d = rng() * 0.6;
    const x = Math.cos(a) * d, y = Math.sin(a) * d;
    body.push(`<circle cx="${f2(x)}" cy="${f2(y)}" r="0.24" fill="url(#glHalo)" opacity="0.8"/>`);
    body.push(`<path d="${star4(0.2, 0.035)}" transform="translate(${f2(x)} ${f2(y)})" fill="#ffffff" opacity="0.95"/>`);
  }
  return { defs: defs.join(''), body: body.join('') };
}

function drawFirework(g) {
  const { c, rng, complexity } = g;
  const p = pal(c);
  const cols = [p.accent, p.inner, p.glow, p.outer, lighten(p.accent, 0.3)];
  const defs = [], body = [];
  const bursts = [{ x: 0, y: 0.06, R: 0.82 }, { x: -0.46, y: 0.42, R: 0.4 }, { x: 0.46, y: -0.44, R: 0.36 }];
  const nb = complexity >= 1.4 ? 3 : 2;
  bursts.slice(0, nb).forEach((b, bi) => {
    const rays = Math.round(18 + (bi === 0 ? 10 : 0));
    const col = cols[bi % cols.length], col2 = cols[(bi + 1) % cols.length];
    for (let i = 0; i < rays; i++) {
      const a = (i / rays) * Math.PI * 2 + (rng() - 0.5) * 0.1;
      const r0 = b.R * 0.16, r1 = b.R * (0.72 + rng() * 0.28);
      const x0 = b.x + Math.cos(a) * r0, y0 = b.y + Math.sin(a) * r0;
      const x1 = b.x + Math.cos(a) * r1, y1 = b.y + Math.sin(a) * r1;
      const mx = b.x + Math.cos(a + 0.22) * r1 * 0.86, my = b.y + Math.sin(a + 0.22) * r1 * 0.86;
      body.push(`<path d="M ${f2(x0)} ${f2(y0)} Q ${f2(mx)} ${f2(my)} ${f2(x1)} ${f2(y1)}" fill="none" stroke="${i % 3 === 0 ? col2 : col}" stroke-width="${f2(b.R * 0.045)}" stroke-linecap="round" opacity="0.95"/>`);
      body.push(`<circle cx="${f2(x1)}" cy="${f2(y1)}" r="${f2(b.R * 0.038)}" fill="${lighten(col, 0.4)}"/>`);
    }
    body.push(`<circle cx="${f2(b.x)}" cy="${f2(b.y)}" r="${f2(b.R * 0.14)}" fill="url(#fwCore)" opacity="0.9"/>`);
  });
  defs.push(rad('fwCore', [[0, '#ffffff', 0.95], [0.5, p.glow, 0.6], [1, p.accent, 0]]));
  for (let i = 0; i < 18; i++) {
    const a = rng() * Math.PI * 2, d = 0.15 + rng() * 0.85;
    body.push(`<circle cx="${f2(Math.cos(a) * d)}" cy="${f2(Math.sin(a) * d)}" r="${f2(0.012 + rng() * 0.02)}" fill="${cols[i % cols.length]}" opacity="${f2(0.5 + rng() * 0.4)}"/>`);
  }
  return { defs: defs.join(''), body: body.join('') };
}

function drawFire(g) {
  const { c, rng, complexity } = g;
  const p = pal(c);
  const defs = [], body = [];
  const hot = lighten(mix(p.accent, '#ffd76a', 0.55), 0.1);
  defs.push(`<linearGradient id="fiOut" x1="0.5" y1="1" x2="0.5" y2="0"><stop offset="0" stop-color="${p.outer}"/><stop offset="0.45" stop-color="${p.accent}"/><stop offset="1" stop-color="${hot}"/></linearGradient>`);
  defs.push(`<linearGradient id="fiIn" x1="0.5" y1="1" x2="0.5" y2="0"><stop offset="0" stop-color="${p.accent}"/><stop offset="0.5" stop-color="${hot}"/><stop offset="1" stop-color="#fff3c4"/></linearGradient>`);
  defs.push(rad('fiGlow', [[0, hot, 0.45], [0.6, p.accent, 0.18], [1, p.outer, 0]]));
  body.push(`<ellipse cy="0.1" rx="0.9" ry="0.95" fill="url(#fiGlow)"/>`);
  const tongue = (w, top, lean, col) => `M 0 0.78 C ${f2(-w)} 0.62, ${f2(-w * 0.95)} 0.25, ${f2(-w * 0.35)} 0.05 C ${f2(-w * 0.3)} -0.22, ${f2(lean - w * 0.16)} ${f2(top * 0.86)}, ${f2(lean)} ${f2(-top)} C ${f2(lean + w * 0.26)} ${f2(-top * 0.5)}, ${f2(w * 0.5)} ${f2(-top * 0.2)}, ${f2(w * 0.55)} 0.08 C ${f2(w * 1.05)} 0.3, ${f2(w * 0.95)} 0.62, 0 0.78 Z`;
  body.push(`<path d="${tongue(0.46, 0.86, 0.1 + (rng() - 0.5) * 0.12, hot)}" fill="url(#fiOut)"/>`);
  body.push(`<path d="${tongue(0.3, 0.66, -0.06 + (rng() - 0.5) * 0.1, hot)}" fill="url(#fiIn)" opacity="0.95"/>`);
  if (complexity >= 1) body.push(`<path d="${tongue(0.16, 0.44, 0.03, hot)}" fill="#fff6d8" opacity="0.9"/>`);
  if (complexity >= 1.3) {
    body.push(`<path d="${tongue(0.2, 0.52, 0.36, hot)}" fill="url(#fiOut)" opacity="0.85" transform="translate(0.28 -0.12) rotate(16)"/>`);
    body.push(`<path d="${tongue(0.18, 0.46, -0.36, hot)}" fill="url(#fiOut)" opacity="0.85" transform="translate(-0.3 -0.06) rotate(-18)"/>`);
  }
  const sparks = Math.round(8 + complexity * 8);
  for (let i = 0; i < sparks; i++) {
    const a = -Math.PI / 2 + (rng() - 0.5) * 2.2, d = 0.45 + rng() * 0.45, r = 0.014 + rng() * 0.03;
    body.push(`<circle cx="${f2(Math.cos(a) * d)}" cy="${f2(Math.sin(a) * d - 0.05)}" r="${f2(r)}" fill="${i % 2 ? hot : p.glow}" opacity="${f2(0.55 + rng() * 0.4)}"/>`);
  }
  return { defs: defs.join(''), body: body.join('') };
}

function drawRain(g) {
  const { c, rng, complexity } = g;
  const p = pal(c);
  const cols = [p.inner, p.glow, p.accent, lighten(p.inner, 0.35)];
  const defs = [], body = [];
  defs.push(lin('rnG', lighten(p.inner, 0.3), p.inner, -0.5, -0.5, 0.5, 0.5, 0.9, 0.15));
  const n = Math.round(16 + complexity * 14);
  for (let i = 0; i < n; i++) {
    const x = (rng() - 0.5) * 1.7, y = (rng() - 0.5) * 1.5;
    const len = 0.12 + rng() * 0.3;
    const col = cols[Math.floor(rng() * cols.length)];
    body.push(`<line x1="${f2(x)}" y1="${f2(y)}" x2="${f2(x + len * 0.42)}" y2="${f2(y + len)}" stroke="${col}" stroke-width="${f2(0.014 + rng() * 0.02)}" stroke-linecap="round" opacity="${f2(0.45 + rng() * 0.5)}"/>`);
  }
  for (let i = 0; i < 7; i++) {
    const x = (rng() - 0.5) * 1.4, y = (rng() - 0.5) * 1.2;
    body.push(`<path d="M ${f2(x)} ${f2(y - 0.09)} C ${f2(x + 0.08)} ${f2(y + 0.01)}, ${f2(x + 0.065)} ${f2(y + 0.09)}, ${f2(x)} ${f2(y + 0.09)} C ${f2(x - 0.065)} ${f2(y + 0.09)}, ${f2(x - 0.08)} ${f2(y + 0.01)}, ${f2(x)} ${f2(y - 0.09)} Z" fill="url(#rnG)"/>`);
  }
  for (let i = 0; i < 3; i++) {
    const y = (rng() - 0.5) * 1.2;
    body.push(`<ellipse cx="${f2((rng() - 0.5) * 0.6)}" cy="${f2(y)}" rx="${f2(0.16 + rng() * 0.1)}" ry="0.018" fill="none" stroke="${p.glow}" stroke-width="0.02" opacity="0.6"/>`);
  }
  return { defs: defs.join(''), body: body.join('') };
}

function drawSnow(g) {
  const { c, rng, complexity } = g;
  const p = pal(c);
  const cols = [lighten(p.inner, 0.55), '#ffffff', p.glow, lighten(p.accent, 0.45)];
  const defs = [rad('snHalo', [[0, p.inner, 0.3], [1, p.inner, 0]])];
  const body = [`<circle r="0.95" fill="url(#snHalo)"/>`];
  const flake = (S, col, sw) => {
    let s = '';
    for (let i = 0; i < 6; i++) {
      const a = i * Math.PI / 3, x = Math.cos(a), y = Math.sin(a);
      s += `<line x1="0" y1="0" x2="${f2(x * S)}" y2="${f2(y * S)}" stroke="${col}" stroke-width="${f2(sw)}" stroke-linecap="round"/>`;
      for (const sg of [-1, 1]) {
        const a2 = a + sg * 0.9;
        s += `<line x1="${f2(x * S * 0.58)}" y1="${f2(y * S * 0.58)}" x2="${f2(x * S * 0.58 + Math.cos(a2) * S * 0.3)}" y2="${f2(y * S * 0.58 + Math.sin(a2) * S * 0.3)}" stroke="${col}" stroke-width="${f2(sw * 0.8)}" stroke-linecap="round"/>`;
      }
    }
    return s;
  };
  const n = Math.round(7 + complexity * 6);
  for (let i = 0; i < n; i++) {
    const x = (rng() - 0.5) * 1.5, y = (rng() - 0.5) * 1.5, S = 0.07 + rng() * 0.15, col = cols[Math.floor(rng() * cols.length)];
    body.push(`<g transform="translate(${f2(x)} ${f2(y)}) rotate(${rot(rng() * 60)})">${flake(S, col, S * 0.13)}<circle r="${f2(S * 0.14)}" fill="${col}"/></g>`);
  }
  for (let i = 0; i < 26; i++) {
    body.push(`<circle cx="${f2((rng() - 0.5) * 1.6)}" cy="${f2((rng() - 0.5) * 1.6)}" r="${f2(0.008 + rng() * 0.022)}" fill="#ffffff" opacity="${f2(0.4 + rng() * 0.55)}"/>`);
  }
  return { defs: defs.join(''), body: body.join('') };
}

function drawSmoke(g) {
  const { c, rng, complexity } = g;
  const p = pal(c);
  const cols = [p.inner, p.accent, p.outer, p.soft, p.glow];
  const defs = [`<filter id="smBlur" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="0.09"/></filter>`];
  const body = [];
  body.push(`<g filter="url(#smBlur)">`);
  const n = Math.round(6 + complexity * 4);
  for (let i = 0; i < n; i++) {
    const t = i / Math.max(1, n - 1);
    const x = (rng() - 0.5) * 0.8 + Math.sin(t * 4) * 0.28;
    const y = 0.7 - t * 1.35 + (rng() - 0.5) * 0.15;
    const r = 0.16 + Math.sin(t * Math.PI) * 0.3 + rng() * 0.08;
    body.push(`<circle cx="${f2(x)}" cy="${f2(y)}" r="${f2(r)}" fill="${cols[i % cols.length]}" opacity="${f2(0.45 + rng() * 0.25)}"/>`);
  }
  body.push(`</g>`);
  const curls = Math.round(2 + complexity * 2);
  for (let i = 0; i < curls; i++) {
    const x = (rng() - 0.5) * 0.6, w = 0.1 + rng() * 0.12;
    let d = `M ${f2(x)} 0.78`;
    for (let k = 1; k <= 5; k++) d += ` Q ${f2(x + (k % 2 ? w : -w))} ${f2(0.78 - k * 0.26)} ${f2(x + (rng() - 0.5) * 0.16)} ${f2(0.78 - k * 0.27)}`;
    body.push(`<path d="${d}" fill="none" stroke="${lighten(p.glow, 0.25)}" stroke-width="0.022" stroke-linecap="round" opacity="0.55"/>`);
  }
  return { defs: defs.join(''), body: body.join('') };
}

function drawSplash(g) {
  const { c, rng, complexity, gloss } = g;
  const p = pal(c);
  const defs = [], body = [];
  defs.push(`<linearGradient id="spFill" x1="0.2" y1="0" x2="0.8" y2="1"><stop offset="0" stop-color="${lighten(p.inner, 0.35)}"/><stop offset="0.5" stop-color="${p.inner}"/><stop offset="1" stop-color="${p.accent}"/></linearGradient>`);
  defs.push(`<linearGradient id="spDrop" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${lighten(p.accent, 0.4)}"/><stop offset="1" stop-color="${p.accent}"/></linearGradient>`);
  const pts = [];
  const N = 12, ph = rng() * 6.28;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2;
    const wob = 1 + Math.sin(i * 2.3 + ph) * 0.16 + (rng() - 0.5) * 0.18;
    pts.push([Math.cos(a) * 0.48 * wob, Math.sin(a) * 0.48 * wob]);
  }
  // smooth closed blob path through the jittered points
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const m0 = mid(pts[N - 1], pts[0]);
  let d = `M ${f2(m0[0])} ${f2(m0[1])}`;
  for (let i = 0; i < N; i++) {
    const a = pts[i], b = pts[(i + 1) % N], mm = mid(a, b);
    d += ` Q ${f2(a[0])} ${f2(a[1])} ${f2(mm[0])} ${f2(mm[1])}`;
  }
  d += ' Z';
  body.push(`<path d="${d}" fill="url(#spFill)"/>`);
  if (gloss) body.push(`<ellipse cx="-0.16" cy="-0.2" rx="0.16" ry="0.08" fill="#fff" opacity="0.5" transform="rotate(-28 -0.16 -0.2)"/>`);
  const drops = Math.round(8 + complexity * 8);
  for (let i = 0; i < drops; i++) {
    const a = rng() * Math.PI * 2, dist = 0.56 + rng() * 0.4, r = 0.02 + Math.pow(rng(), 1.6) * 0.09;
    const x = Math.cos(a) * dist, y = Math.sin(a) * dist;
    const stretch = 1 + rng() * 1.2;
    body.push(`<ellipse cx="${f2(x)}" cy="${f2(y)}" rx="${f2(r * 0.75)}" ry="${f2(r * stretch)}" fill="${i % 3 ? 'url(#spDrop)' : 'url(#spFill)'}" transform="rotate(${rot(a * 57.3 + 90)} ${f2(x)} ${f2(y)})"/>`);
    if (gloss && r > 0.05) body.push(`<circle cx="${f2(x - r * 0.25)}" cy="${f2(y - r * 0.3)}" r="${f2(r * 0.22)}" fill="#fff" opacity="0.75"/>`);
  }
  for (let i = 0; i < 2; i++) {
    const y = 0.66 + i * 0.16;
    body.push(`<ellipse cx="0" cy="${f2(y)}" rx="${f2(0.5 - i * 0.16)}" ry="${f2(0.06 - i * 0.02)}" fill="none" stroke="${p.glow}" stroke-width="0.022" opacity="${0.55 - i * 0.2}"/>`);
  }
  return { defs: defs.join(''), body: body.join('') };
}

function drawStreak(g) {
  const { c, rng, complexity } = g;
  const p = pal(c);
  const cols = [p.inner, p.accent, p.glow, p.outer, '#ffffff'];
  const defs = [`<filter id="stBlur" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="0.05"/></filter>`];
  const body = [];
  const lines = [];
  const n = Math.round(6 + complexity * 5);
  for (let i = 0; i < n; i++) {
    const y = -0.62 + (i / Math.max(1, n - 1)) * 1.24 + (rng() - 0.5) * 0.08;
    const len = 0.7 + rng() * 0.7, x0 = -len / 2 + (rng() - 0.5) * 0.3;
    const w = 0.02 + Math.pow(rng(), 2) * 0.07;
    const col = cols[Math.floor(rng() * cols.length)];
    const gid = 'stG' + i;
    defs.push(lin(gid, col, col, x0, 0, x0 + len, 0, 0, 1));
    lines.push(`<rect x="${f2(x0)}" y="${f2(y - w / 2)}" width="${f2(len)}" height="${f2(w)}" rx="${f2(w / 2)}" fill="url(#${gid})" transform="rotate(-28)"/>`);
  }
  body.push(`<g filter="url(#stBlur)" opacity="0.9">${lines.join('')}</g>`);
  body.push(`<g transform="rotate(-28)">${lines.join('').replace(/stroke-linecap="round"/g, '')}</g>`);
  for (let i = 0; i < 9; i++) {
    const x = (rng() - 0.5) * 1.3, y = (rng() - 0.5) * 1.3, r = 0.015 + rng() * 0.035;
    body.push(`<circle cx="${f2(x)}" cy="${f2(y)}" r="${f2(r)}" fill="${cols[i % cols.length]}" opacity="${f2(0.4 + rng() * 0.5)}"/>`);
  }
  return { defs: defs.join(''), body: body.join('') };
}

function drawBurst(g) {
  const { c, rng, complexity, gloss } = g;
  const p = pal(c);
  const defs = [], body = [];
  const rays = Math.round(18 + complexity * 10);
  const cols = [p.accent, p.inner, p.outer, p.glow];
  for (let layer = 0; layer < 2; layer++) {
    let d = '';
    const R = layer === 0 ? 0.96 : 0.68, r2 = R * (0.58 - layer * 0.06);
    for (let i = 0; i < rays * 2; i++) {
      const a = (i / (rays * 2)) * Math.PI * 2 + layer * 0.12;
      const rr = i % 2 === 0 ? R * (0.86 + rng() * 0.14) : r2;
      d += (i ? 'L' : 'M') + ` ${f2(Math.cos(a) * rr)} ${f2(Math.sin(a) * rr)} `;
    }
    body.push(`<path d="${d}Z" fill="${cols[layer]}"/>`);
  }
  defs.push(rad('buCore', [[0, lighten(p.accent, 0.55), 1], [0.55, p.accent, 0.95], [1, p.accent, 0]]));
  body.push(`<circle r="0.42" fill="${p.outer}" opacity="0.9"/>`);
  body.push(`<circle r="0.34" fill="url(#buCore)"/>`);
  if (gloss) body.push(`<ellipse cx="-0.1" cy="-0.12" rx="0.1" ry="0.055" fill="#fff" opacity="0.65" transform="rotate(-30 -0.1 -0.12)"/>`);
  for (let i = 0; i < 10; i++) {
    const a = rng() * Math.PI * 2, d = 0.45 + rng() * 0.45;
    body.push(`<circle cx="${f2(Math.cos(a) * d)}" cy="${f2(Math.sin(a) * d)}" r="${f2(0.02 + rng() * 0.03)}" fill="${i % 2 ? p.glow : p.inner}"/>`);
  }
  return { defs: defs.join(''), body: body.join('') };
}

function drawStar(g) {
  const { c, rng, gloss, complexity } = g;
  const p = pal(c);
  const defs = [], body = [];
  const pts = [];
  for (let i = 0; i < 10; i++) {
    const a = (-90 + i * 36) * Math.PI / 180;
    const rr = i % 2 ? 0.46 : 0.88;
    pts.push([Math.cos(a) * rr, Math.sin(a) * rr]);
  }
  let d = '';
  pts.forEach((q, i) => { d += (i ? 'L' : 'M') + ` ${f2(q[0])} ${f2(q[1])} `; });
  defs.push(`<linearGradient id="saFill" x1="0.1" y1="0" x2="0.9" y2="1"><stop offset="0" stop-color="${lighten(p.accent, 0.45)}"/><stop offset="0.5" stop-color="${p.accent}"/><stop offset="1" stop-color="${darken(p.outer, 0.1)}"/></linearGradient>`);
  defs.push(`<linearGradient id="saSide" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${lighten(p.glow, 0.2)}" stop-opacity="0.9"/><stop offset="1" stop-color="${p.accent}" stop-opacity="0"/></linearGradient>`);
  if (gloss) defs.push(rad('saShine', [[0, '#fff', 0.8], [0.6, '#fff', 0.15], [1, '#fff', 0]]));
  body.push(`<path d="${d}Z" fill="url(#saFill)" transform="rotate(${rot(-8 + rng() * 16)})"/>`);
  body.push(`<path d="M 0 ${f2(-0.88)} L 0 0 L ${f2(0.84 * Math.cos(-0.3))} ${f2(-0.84 * Math.sin(0.3))} Z" fill="url(#saSide)" opacity="0.55"/>`);
  if (gloss) body.push(`<ellipse cx="-0.2" cy="-0.25" rx="0.26" ry="0.12" fill="url(#saShine)" transform="rotate(-32 -0.2 -0.25)"/>`);
  if (complexity >= 1.2) {
    for (let i = 0; i < 3; i++) {
      const a = rng() * Math.PI * 2, dist = 0.72 + rng() * 0.2;
      body.push(`<path d="${star4(0.1 + rng() * 0.06, 0.03)}" transform="translate(${f2(Math.cos(a) * dist)} ${f2(Math.sin(a) * dist)})" fill="${p.glow}" opacity="0.9"/>`);
    }
  }
  return { defs: defs.join(''), body: body.join('') };
}

function drawHeart3D(g) {
  const { c, gloss, rng, complexity } = g;
  const p = pal(c);
  const defs = [], body = [];
  defs.push(`<linearGradient id="heFill" x1="0.15" y1="0" x2="0.85" y2="1"><stop offset="0" stop-color="${lighten(p.accent, 0.5)}"/><stop offset="0.45" stop-color="${p.accent}"/><stop offset="1" stop-color="${darken(p.accent, 0.32)}"/></linearGradient>`);
  if (gloss) defs.push(rad('heShine', [[0, '#fff', 0.85], [0.55, '#fff', 0.2], [1, '#fff', 0]]));
  const heart = (S, x, y, r) => `<path d="M ${f2(x)} ${f2(y + S * 0.84)} C ${f2(x - S * 1.3)} ${f2(y + S * 0.1)}, ${f2(x - S * 0.64)} ${f2(y - S * 0.94)}, ${f2(x)} ${f2(y - S * 0.3)} C ${f2(x + S * 0.64)} ${f2(y - S * 0.94)}, ${f2(x + S * 1.3)} ${f2(y + S * 0.1)}, ${f2(x)} ${f2(y + S * 0.84)} Z" fill="url(#heFill)" transform="rotate(${rot(r)} ${f2(x)} ${f2(y)})"/>`;
  body.push(heart(0.7, 0, 0, -6 + rng() * 12));
  if (gloss) body.push(`<ellipse cx="-0.28" cy="-0.3" rx="0.2" ry="0.09" fill="url(#heShine)" transform="rotate(-34 -0.28 -0.3)"/>`);
  if (complexity >= 1) {
    body.push(heart(0.24, 0.62, -0.56, 14));
    body.push(heart(0.18, -0.64, 0.52, -16));
  }
  if (complexity >= 1.4) body.push(heart(0.13, 0.5, 0.62, 8));
  for (let i = 0; i < 4; i++) {
    const a = rng() * Math.PI * 2, d = 0.7 + rng() * 0.2;
    body.push(`<path d="${star4(0.07, 0.02)}" transform="translate(${f2(Math.cos(a) * d)} ${f2(Math.sin(a) * d)})" fill="${p.glow}"/>`);
  }
  return { defs: defs.join(''), body: body.join('') };
}

function drawNeon(g) {
  const { c, gloss, rng, complexity } = g;
  const p = pal(c);
  const defs = [], body = [];
  const cols = [p.accent, p.inner, p.glow];
  defs.push(`<filter id="neBlur" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="0.06"/></filter>`);
  defs.push(`<filter id="neBlur2" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="0.018"/></filter>`);
  defs.push(`<filter id="neGlow" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="0.11"/></filter>`);
  const shapes = [];
  shapes.push({ d: `<circle r="0.66" fill="none"/>`, col: cols[0], w: 0.06 });
  shapes.push({ d: `<rect x="-0.46" y="-0.32" width="0.92" height="0.64" rx="0.16" fill="none" transform="rotate(${rot(-10 + rng() * 20)})"/>`, col: cols[1], w: 0.055 });
  if (complexity >= 0.8) shapes.push({ d: `<path d="M -0.62 0.5 L -0.1 -0.46 L 0.18 -0.36 L 0.62 -0.52" fill="none" stroke-linejoin="round" stroke-linecap="round"/>`, col: cols[2], w: 0.05 });
  if (complexity >= 1.3) shapes.push({ d: `<path d="M 0.42 -0.5 l 0.05 0.24 l 0.22 0.1 l -0.22 0.1 l -0.05 0.24 l -0.05 -0.24 l -0.22 -0.1 l 0.22 -0.1 Z" fill="none" stroke-linejoin="round"/>`, col: cols[0], w: 0.035 });
  for (const s of shapes) {
    body.push(`<g filter="url(#neGlow)" opacity="0.85" stroke="${s.col}" stroke-width="${f2(s.w * 2.4)}">${s.d}</g>`);
    body.push(`<g filter="url(#neBlur)" opacity="0.9" stroke="${s.col}" stroke-width="${f2(s.w * 1.3)}">${s.d}</g>`);
    body.push(`<g filter="url(#neBlur2)" stroke="${lighten(s.col, 0.55)}" stroke-width="${f2(s.w * 0.7)}">${s.d}</g>`);
    body.push(`<g stroke="#ffffff" stroke-opacity="0.85" stroke-width="${f2(s.w * 0.25)}" filter="url(#neBlur2)">${s.d}</g>`);
  }
  if (gloss) body.push(`<ellipse cx="-0.16" cy="0.5" rx="0.2" ry="0.03" fill="${p.accent}" opacity="0.35" filter="url(#neBlur)"/>`);
  return { defs: defs.join(''), body: body.join('') };
}

function drawWire(g) {
  const { c, gloss, rng, complexity } = g;
  const p = pal(c);
  const defs = [], body = [];
  defs.push(lin('wrG', lighten(p.inner, 0.4), p.accent, -0.8, -0.8, 0.8, 0.8));
  defs.push(lin('wrG2', p.glow, p.outer, -0.8, 0.8, 0.8, -0.8));
  const R = 0.72;
  const parts = [];
  parts.push(`<circle r="${R}" fill="none" stroke="url(#wrG)" stroke-width="0.03"/>`);
  const lat = Math.round(3 + complexity * 2);
  for (let i = 1; i <= lat; i++) {
    const y = -R + (2 * R * i) / (lat + 1), rx = Math.sqrt(Math.max(0, R * R - y * y));
    parts.push(`<ellipse cy="${f2(y)}" rx="${f2(rx)}" ry="${f2(rx * 0.22)}" fill="none" stroke="url(#wrG2)" stroke-width="0.02" opacity="0.9"/>`);
  }
  const lon = Math.round(5 + complexity * 2);
  for (let i = 0; i < lon; i++) {
    const a = (i / lon) * Math.PI;
    parts.push(`<ellipse rx="${f2(Math.abs(Math.cos(a)) * R)}" ry="${R}" fill="none" stroke="url(#wrG)" stroke-width="${f2(Math.abs(Math.cos(a)) < 0.2 ? 0.018 : 0.014)}" opacity="${f2(0.55 + 0.35 * Math.abs(Math.cos(a)))}"/>`);
  }
  body.push(`<g transform="rotate(${rot(-12 + rng() * 24)})">${parts.join('')}</g>`);
  // glowing nodes on the sphere
  for (let i = 0; i < 5; i++) {
    const a = rng() * Math.PI * 2, b = (rng() - 0.5) * 1.1;
    const x = Math.cos(a) * Math.cos(b) * R, y = Math.sin(b) * R;
    body.push(`<circle cx="${f2(x)}" cy="${f2(y)}" r="${f2(0.035 + rng() * 0.025)}" fill="${i % 2 ? p.glow : p.accent}"/>`);
    if (gloss) body.push(`<circle cx="${f2(x)}" cy="${f2(y)}" r="${f2(0.08)}" fill="${p.glow}" opacity="0.25"/>`);
  }
  return { defs: defs.join(''), body: body.join('') };
}

function drawTorus(g) {
  const { c, gloss, shadow, rng, complexity } = g;
  const p = pal(c);
  const defs = [], body = [];
  defs.push(`<linearGradient id="toG" x1="0.1" y1="0" x2="0.9" y2="1"><stop offset="0" stop-color="${lighten(p.inner, 0.55)}"/><stop offset="0.45" stop-color="${p.inner}"/><stop offset="1" stop-color="${darken(p.accent, 0.2)}"/></linearGradient>`);
  defs.push(`<linearGradient id="toG2" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${lighten(p.accent, 0.5)}"/><stop offset="0.55" stop-color="${p.accent}"/><stop offset="1" stop-color="${darken(p.outer, 0.2)}"/></linearGradient>`);
  if (shadow) defs.push(dropSh('toSh', true));
  if (gloss) defs.push(rad('toShine', [[0, '#fff', 0.8], [0.6, '#fff', 0.15], [1, '#fff', 0]]));
  const tilt = rot(-16 + rng() * 18);
  body.push(`<g${shadow ? ' filter="url(#toSh)"' : ''} transform="rotate(${tilt})">`);
  body.push(`<ellipse rx="0.78" ry="0.56" fill="none" stroke="url(#toG)" stroke-width="0.34"/>`);
  body.push(`<ellipse rx="0.78" ry="0.56" fill="none" stroke="url(#toG2)" stroke-width="0.1" stroke-dasharray="0.5 2.9" stroke-dashoffset="-1.2" opacity="0.9"/>`);
  if (gloss) {
    body.push(`<path d="M -0.68 -0.2 A 0.78 0.56 0 0 1 -0.1 -0.55" fill="none" stroke="url(#toShine)" stroke-width="0.075" stroke-linecap="round"/>`);
    body.push(`<path d="M 0.3 0.43 A 0.78 0.56 0 0 1 0.76 0.05" fill="none" stroke="${lighten(p.accent, 0.6)}" stroke-width="0.045" stroke-linecap="round" opacity="0.7"/>`);
  }
  body.push(`</g>`);
  if (complexity >= 1.3) {
    body.push(`<circle cx="${f2(0.62 + rng() * 0.16)}" cy="${f2(-0.56 - rng() * 0.14)}" r="0.16" fill="url(#toG2)"/>`);
    if (gloss) body.push(`<circle cx="0.57" cy="-0.62" r="0.05" fill="#fff" opacity="0.7"/>`);
  }
  return { defs: defs.join(''), body: body.join('') };
}

function drawDotSphere(g) {
  const { c, rng, complexity } = g;
  const p = pal(c);
  const defs = [], body = [];
  defs.push(`<clipPath id="dsClip"><circle r="0.8"/></clipPath>`);
  defs.push(rad('dsGlow', [[0, p.inner, 0.5], [0.7, p.outer, 0.25], [1, p.outer, 0]]));
  body.push(`<circle r="0.98" fill="url(#dsGlow)"/>`);
  const base = Math.round(13 + complexity * 5);
  let dots = '';
  for (let j = -base; j <= base; j++) {
    for (let i = -base; i <= base; i++) {
      const x = (i / base) * 0.8, y = (j / base) * 0.8;
      const d2 = x * x + y * y;
      if (d2 > 0.8 * 0.8) continue;
      const z = Math.sqrt(Math.max(0, 0.64 - d2));
      const light = 0.3 + 0.7 * Math.max(0, (x * -0.45 + y * -0.55 + z * 0.7) / 0.8);
      const r = (0.8 / base) * 0.46 * clamp(light + 0.15, 0.25, 1.05);
      const col = light > 0.55 ? lighten(p.inner, (light - 0.55) * 0.9) : mix(p.outer, p.inner, light * 1.4);
      dots += `<circle cx="${f2(x)}" cy="${f2(y)}" r="${f2(r)}" fill="${col}" opacity="${f2(0.55 + light * 0.45)}"/>`;
    }
  }
  body.push(`<g clip-path="url(#dsClip)">${dots}</g>`);
  for (let i = 0; i < 4; i++) {
    const a = rng() * Math.PI * 2, d = 0.86 + rng() * 0.1;
    body.push(`<circle cx="${f2(Math.cos(a) * d)}" cy="${f2(Math.sin(a) * d)}" r="${f2(0.015 + rng() * 0.02)}" fill="${p.glow}"/>`);
  }
  return { defs: defs.join(''), body: body.join('') };
}

function drawLeaf(g) {
  const { c, rng, complexity, gloss } = g;
  const p = pal(c);
  const defs = [], body = [];
  defs.push(`<linearGradient id="lfA" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${lighten(p.inner, 0.45)}"/><stop offset="1" stop-color="${p.inner}"/></linearGradient>`);
  defs.push(`<linearGradient id="lfB" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${lighten(p.accent, 0.4)}"/><stop offset="1" stop-color="${p.accent}"/></linearGradient>`);
  defs.push(`<linearGradient id="lfC" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${lighten(p.outer, 0.35)}"/><stop offset="1" stop-color="${p.outer}"/></linearGradient>`);
  const leaf = (x, y, ang, len, col, wid) => {
    const a = ang * Math.PI / 180;
    return `<g transform="translate(${f2(x)} ${f2(y)}) rotate(${rot(ang)})"><path d="M 0 0 C ${f2(len * 0.3)} ${f2(-wid)}, ${f2(len * 0.8)} ${f2(-wid * 0.8)}, ${f2(len)} 0 C ${f2(len * 0.8)} ${f2(wid * 0.8)}, ${f2(len * 0.3)} ${f2(wid)}, 0 0 Z" fill="${col}"/>` +
      (gloss ? `<line x1="${f2(len * 0.08)}" y1="0" x2="${f2(len * 0.9)}" y2="0" stroke="#ffffff" stroke-opacity="0.5" stroke-width="${f2(wid * 0.12)}" stroke-linecap="round"/>` : '') + `</g>`;
  };
  const stemA = -62 + (rng() - 0.5) * 12;
  body.push(`<path d="M -0.1 0.86 C -0.06 0.4, -0.02 0, 0.04 -0.5" fill="none" stroke="${p.outer}" stroke-width="0.05" stroke-linecap="round" transform="rotate(${rot(-8)})"/>`);
  const leaves = Math.round(5 + complexity * 3);
  for (let i = 0; i < leaves; i++) {
    const t = i / Math.max(1, leaves - 1);
    const side = i % 2 ? 1 : -1;
    const y = 0.72 - t * 1.3;
    const x = (rng() - 0.5) * 0.08 - side * 0.02;
    const ang = -90 + side * (52 + t * 24) + (rng() - 0.5) * 10;
    const len = 0.44 + (1 - t) * 0.26 + rng() * 0.08;
    body.push(leaf(x + side * 0.04, y, ang, len, [ 'url(#lfA)', 'url(#lfB)', 'url(#lfC)' ][i % 3], len * 0.3));
  }
  body.push(leaf(0.02, -0.56, -86 + (rng() - 0.5) * 8, 0.5, 'url(#lfA)', 0.15));
  for (let i = 0; i < 3; i++) {
    const x = -0.42 + i * 0.3 + (rng() - 0.5) * 0.1, y = 0.62 + (rng() - 0.5) * 0.12;
    body.push(`<circle cx="${f2(x)}" cy="${f2(y)}" r="0.09" fill="url(#lfB)"/>`);
    if (gloss) body.push(`<circle cx="${f2(x - 0.03)}" cy="${f2(y - 0.03)}" r="0.028" fill="#fff" opacity="0.7"/>`);
  }
  return { defs: defs.join(''), body: body.join('') };
}

function drawBloom(g) {
  const { c, rng, complexity, gloss, shadow } = g;
  const p = pal(c);
  const defs = [], body = [];
  if (shadow) defs.push(dropSh('bmSh', true));
  defs.push(rad('bmCore', [[0, lighten(p.accent, 0.6), 1], [0.6, p.accent, 1], [1, darken(p.accent, 0.3), 1]]));
  const cols = [p.inner, p.accent, p.outer, p.glow];
  const layers = 3;
  body.push(`<g${shadow ? ' filter="url(#bmSh)"' : ''}>`);
  for (let j = layers - 1; j >= 0; j--) {
    const rr = 0.86 - j * 0.2;
    const k = Math.round(10 + complexity * 4) - j * 2;
    const col = cols[j % cols.length];
    const gid = 'bmG' + j;
    defs.push(`<radialGradient id="${gid}" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="${lighten(col, 0.4)}"/><stop offset="1" stop-color="${col}"/></radialGradient>`);
    for (let i = 0; i < k; i++) {
      const a = (i / k) * 360 + j * (180 / k) + rng() * 4;
      const d = rr * 0.62;
      body.push(`<ellipse cx="0" cy="${f2(-d)}" rx="${f2(rr * 0.17)}" ry="${f2(rr * 0.4)}" fill="url(#${gid})" transform="rotate(${f2(a)})"/>`);
    }
  }
  body.push(`<circle r="0.24" fill="url(#bmCore)"/>`);
  if (gloss) body.push(`<ellipse cx="-0.07" cy="-0.08" rx="0.07" ry="0.035" fill="#fff" opacity="0.65" transform="rotate(-30 -0.07 -0.08)"/>`);
  body.push(`</g>`);
  for (let i = 0; i < 3; i++) {
    const a = rng() * Math.PI * 2, d = 0.84 + rng() * 0.1;
    body.push(`<circle cx="${f2(Math.cos(a) * d)}" cy="${f2(Math.sin(a) * d)}" r="${f2(0.035 + rng() * 0.03)}" fill="${cols[i % 3]}"/>`);
  }
  return { defs: defs.join(''), body: body.join('') };
}

function drawBubble(g) {
  const { c, rng, complexity, gloss } = g;
  const p = pal(c);
  const defs = [], body = [];
  defs.push(rad('bbFill', [[0, p.inner, 0.06], [0.62, p.inner, 0.14], [0.9, p.accent, 0.38], [1, p.glow, 0.7]]));
  defs.push(`<linearGradient id="bbRim" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff" stop-opacity="0.95"/><stop offset="0.45" stop-color="${lighten(p.accent, 0.5)}" stop-opacity="0.5"/><stop offset="1" stop-color="${p.inner}" stop-opacity="0.8"/></linearGradient>`);
  const bubble = (x, y, R) => {
    let s = `<circle cx="${f2(x)}" cy="${f2(y)}" r="${f2(R)}" fill="url(#bbFill)"/>`;
    s += `<circle cx="${f2(x)}" cy="${f2(y)}" r="${f2(R * 0.985)}" fill="none" stroke="url(#bbRim)" stroke-width="${f2(Math.max(0.012, R * 0.05))}"/>`;
    if (gloss) {
      s += `<ellipse cx="${f2(x - R * 0.4)}" cy="${f2(y - R * 0.44)}" rx="${f2(R * 0.22)}" ry="${f2(R * 0.12)}" fill="#fff" opacity="0.9" transform="rotate(-34 ${f2(x - R * 0.4)} ${f2(y - R * 0.44)})"/>`;
      s += `<circle cx="${f2(x + R * 0.42)}" cy="${f2(y + R * 0.46)}" r="${f2(R * 0.07)}" fill="#fff" opacity="0.6"/>`;
      s += `<path d="M ${f2(x + R * 0.2)} ${f2(y - R * 0.82)} A ${f2(R * 0.86)} ${f2(R * 0.86)} 0 0 1 ${f2(x + R * 0.8)} ${f2(y - R * 0.2)}" fill="none" stroke="#ffffff" stroke-opacity="0.55" stroke-width="${f2(R * 0.045)}" stroke-linecap="round"/>`;
    }
    return s;
  };
  const R = 0.6 + rng() * 0.06;
  body.push(bubble(-0.08, 0.06, R));
  const n = Math.round(2 + complexity * 3);
  for (let i = 0; i < n; i++) {
    const a = rng() * Math.PI * 2, d = 0.62 + rng() * 0.24, r = 0.1 + rng() * 0.16;
    const x = -0.08 + Math.cos(a) * d, y = 0.06 + Math.sin(a) * d;
    if (Math.hypot(x, y) + r > 0.98) continue;
    body.push(bubble(x, y, r));
  }
  return { defs: defs.join(''), body: body.join('') };
}

function drawMeshWave(g) {
  const { c, rng, complexity } = g;
  const p = pal(c);
  const defs = [], body = [];
  const N = Math.round(4 + complexity * 2);
  const cols = [lighten(p.inner, 0.35), p.inner, p.accent, p.outer, lighten(p.accent, 0.3), p.glow];
  const ph = rng() * 6.28;
  const pt = (i, j) => {
    const u = i / N, v = j / N;
    const x = -0.86 + u * 1.72;
    const y = -0.5 + v * 1.0 + 0.22 * Math.sin(u * 5 + v * 2.2 + ph) * (0.5 + v);
    return [x, y];
  };
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const a = pt(i, j), b = pt(i + 1, j), d = pt(i, j + 1), e = pt(i + 1, j + 1);
    const tri = (q1, q2, q3, k) => `<path d="M ${f2(q1[0])} ${f2(q1[1])} L ${f2(q2[0])} ${f2(q2[1])} L ${f2(q3[0])} ${f2(q3[1])} Z" fill="${cols[(k + (i + j) * 2) % cols.length]}" stroke="${cols[(k + 1) % cols.length]}" stroke-width="0.008" stroke-opacity="0.5"/>`;
    body.push(tri(a, b, e, i + j + 1));
    body.push(tri(a, e, d, i + j + 3));
  }
  for (let i = 0; i <= N; i++) {
    const q = pt(i, N);
    body.push(`<circle cx="${f2(q[0])}" cy="${f2(q[1] + 0.05)}" r="0.025" fill="${p.glow}" opacity="0.8"/>`);
  }
  return { defs: defs.join(''), body: body.join('') };
}

function drawRibbon(g) {
  const { c, rng, gloss, complexity } = g;
  const p = pal(c);
  const defs = [], body = [];
  const cols = [[lighten(p.inner, 0.4), p.inner, p.outer], [lighten(p.accent, 0.42), p.accent, darken(p.outer, 0.1)], [lighten(p.glow, 0.4), p.glow, p.inner]];
  const arms = complexity >= 1.3 ? 3 : 2;
  for (let k = 0; k < arms; k++) {
    const [c1, c2, c3] = cols[k % cols.length];
    const gid = 'rbG' + k;
    const y0 = -0.5 + k * 0.46 + (rng() - 0.5) * 0.1;
    defs.push(`<linearGradient id="${gid}" gradientUnits="userSpaceOnUse" x1="-0.9" y1="${f2(y0)}" x2="0.9" y2="${f2(y0 + 0.3)}"><stop offset="0" stop-color="${c3}"/><stop offset="0.45" stop-color="${c2}"/><stop offset="1" stop-color="${c1}"/></linearGradient>`);
    for (const [dy, h, op] of [[0, 0.26, 1], [-0.055, 0.13, 0.55]]) {
      const d = `M -0.96 ${f2(y0 + 0.2 + dy)} C -0.5 ${f2(y0 - 0.42 + dy)}, -0.1 ${f2(y0 + 0.46 + dy)}, 0.28 ${f2(y0 - 0.02 + dy)} S 0.78 ${f2(y0 - 0.6 + dy)}, 1.0 ${f2(y0 - 0.18 + dy)} L 1.0 ${f2(y0 - 0.18 + dy + h)} C 0.78 ${f2(y0 - 0.6 + dy + h)}, 0.52 ${f2(y0 - 0.02 + dy + h)}, 0.28 ${f2(y0 - 0.02 + dy + h)} S -0.5 ${f2(y0 - 0.42 + dy + h)}, -0.96 ${f2(y0 + 0.2 + dy + h)} Z`;
      body.push(`<path d="${d}" fill="url(#${gid})" opacity="${op}"/>`);
    }
    if (gloss) body.push(`<path d="M -0.86 ${f2(y0 + 0.14)} C -0.48 ${f2(y0 - 0.38)}, -0.1 ${f2(y0 + 0.44)}, 0.28 ${f2(y0 - 0.05)} S 0.76 ${f2(y0 - 0.58)}, 0.94 ${f2(y0 - 0.24)}" fill="none" stroke="#ffffff" stroke-opacity="0.5" stroke-width="0.022" stroke-linecap="round"/>`);
  }
  for (let i = 0; i < 4; i++) {
    const x = (rng() - 0.5) * 1.4, y = (rng() - 0.5) * 1.4;
    body.push(`<path d="${star4(0.06, 0.02)}" transform="translate(${f2(x)} ${f2(y)})" fill="${p.glow}" opacity="0.85"/>`);
  }
  return { defs: defs.join(''), body: body.join('') };
}

function drawMoon(g) {
  const { c, rng, complexity, gloss } = g;
  const p = pal(c);
  const defs = [], body = [];
  defs.push(`<linearGradient id="mnFill" x1="0.1" y1="0" x2="0.9" y2="1"><stop offset="0" stop-color="${lighten(p.accent, 0.55)}"/><stop offset="0.5" stop-color="${p.accent}"/><stop offset="1" stop-color="${darken(p.outer, 0.05)}"/></linearGradient>`);
  defs.push(rad('mnGlow', [[0, p.glow, 0.5], [0.6, p.accent, 0.18], [1, p.outer, 0]]));
  defs.push(`<clipPath id="mnClip"><path d="M 0.12 -0.86 A 0.86 0.86 0 1 0 0.74 0.56 A 0.68 0.68 0 1 1 0.12 -0.86 Z"/></clipPath>`);
  body.push(`<circle r="0.98" fill="url(#mnGlow)"/>`);
  defs.push(`<linearGradient id="mnCrater" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${darken(p.outer, 0.2)}" stop-opacity="0.5"/><stop offset="1" stop-color="${p.accent}" stop-opacity="0.1"/></linearGradient>`);
  body.push(`<g transform="rotate(${rot(-14 + rng() * 10)})">`);
  body.push(`<path d="M 0.12 -0.86 A 0.86 0.86 0 1 0 0.74 0.56 A 0.68 0.68 0 1 1 0.12 -0.86 Z" fill="url(#mnFill)"/>`);
  body.push(`<g clip-path="url(#mnClip)"><circle cx="-0.42" cy="-0.3" r="0.2" fill="url(#mnCrater)"/><circle cx="-0.5" cy="0.28" r="0.14" fill="url(#mnCrater)"/><circle cx="-0.14" cy="0.56" r="0.11" fill="url(#mnCrater)"/></g>`);
  if (gloss) body.push(`<path d="M -0.5 -0.52 A 0.78 0.78 0 0 1 -0.1 -0.76" fill="none" stroke="#ffffff" stroke-opacity="0.6" stroke-width="0.035" stroke-linecap="round"/>`);
  body.push(`</g>`);
  const stars = Math.round(4 + complexity * 4);
  for (let i = 0; i < stars; i++) {
    const a = -0.9 + rng() * 1.4, d = 0.5 + rng() * 0.36;
    const x = Math.cos(a) * d + 0.2, y = Math.sin(a) * d;
    const S = 0.05 + rng() * 0.07;
    body.push(`<path d="${star4(S, S * 0.22)}" transform="translate(${f2(x)} ${f2(y)})" fill="${lighten(p.glow, 0.35)}"/>`);
    body.push(`<circle cx="${f2(x)}" cy="${f2(y)}" r="${f2(S * 1.9)}" fill="${p.glow}" opacity="0.25"/>`);
  }
  return { defs: defs.join(''), body: body.join('') };
}

function drawBadge(g) {
  const { c, rng, complexity, gloss, shadow } = g;
  const p = pal(c);
  const defs = [], body = [];
  const pts = Math.round(20 + complexity * 10);
  const starPts = (R, r2, rotDeg) => {
    let d = '';
    for (let i = 0; i < pts * 2; i++) {
      const a = (i / (pts * 2)) * Math.PI * 2 + rotDeg * Math.PI / 180;
      const rr = i % 2 === 0 ? R : r2;
      d += (i ? 'L' : 'M') + ` ${f2(Math.cos(a) * rr)} ${f2(Math.sin(a) * rr)} `;
    }
    return d + 'Z';
  };
  if (shadow) defs.push(dropSh('bgSh', true));
  defs.push(`<radialGradient id="bgFill" cx="0.4" cy="0.34" r="0.72"><stop offset="0" stop-color="${lighten(p.accent, 0.45)}"/><stop offset="0.55" stop-color="${p.accent}"/><stop offset="1" stop-color="${darken(p.outer, 0.15)}"/></radialGradient>`);
  defs.push(`<radialGradient id="bgIn" cx="0.42" cy="0.36" r="0.7"><stop offset="0" stop-color="${lighten(p.inner, 0.35)}"/><stop offset="1" stop-color="${darken(p.inner, 0.25)}"/></radialGradient>`);
  body.push(`<g${shadow ? ' filter="url(#bgSh)"' : ''} transform="rotate(${rot(-8 + rng() * 16)})">`);
  body.push(`<path d="${starPts(0.94, 0.74, 0)}" fill="url(#bgFill)"/>`);
  body.push(`<circle r="0.64" fill="${p.outer}" opacity="0.9"/>`);
  body.push(`<circle r="0.58" fill="url(#bgIn)"/>`);
  body.push(`<circle r="0.58" fill="none" stroke="${lighten(p.accent, 0.4)}" stroke-width="0.035" stroke-dasharray="0.06 0.09" opacity="0.9"/>`);
  if (gloss) {
    body.push(`<path d="M -0.46 -0.28 A 0.54 0.54 0 0 1 -0.06 -0.54" fill="none" stroke="#ffffff" stroke-opacity="0.55" stroke-width="0.05" stroke-linecap="round"/>`);
    body.push(`<ellipse cx="-0.14" cy="-0.16" rx="0.16" ry="0.08" fill="#fff" opacity="0.3" transform="rotate(-30 -0.14 -0.16)"/>`);
  }
  body.push(`</g>`);
  return { defs: defs.join(''), body: body.join('') };
}

function drawConfetti(g) {
  const { c, rng, complexity, gloss } = g;
  const p = pal(c);
  const cols = [p.inner, p.accent, p.outer, p.glow, '#ffffff', lighten(p.inner, 0.35)];
  const defs = [rad('cfGlow', [[0, p.accent, 0.35], [1, p.accent, 0]])];
  const body = [`<circle r="0.95" fill="url(#cfGlow)"/>`];
  const n = Math.round(26 + complexity * 24);
  for (let i = 0; i < n; i++) {
    const a = rng() * Math.PI * 2, d = 0.12 + Math.sqrt(rng()) * 0.8;
    const x = Math.cos(a) * d, y = Math.sin(a) * d;
    const sz = 0.035 + Math.pow(rng(), 1.4) * 0.075;
    const col = cols[Math.floor(rng() * cols.length)];
    const kind = Math.floor(rng() * 4);
    const tr = `translate(${f2(x)} ${f2(y)}) rotate(${rot(rng() * 360)})`;
    if (kind === 0) body.push(`<circle r="${f2(sz)}" transform="${tr}" fill="${col}"/>`);
    else if (kind === 1) body.push(`<rect x="${f2(-sz)}" y="${f2(-sz * 0.45)}" width="${f2(sz * 2)}" height="${f2(sz * 0.9)}" rx="${f2(sz * 0.2)}" transform="${tr}" fill="${col}"/>`);
    else if (kind === 2) body.push(`<path d="M 0 ${f2(-sz)} L ${f2(sz)} ${f2(sz * 0.8)} L ${f2(-sz)} ${f2(sz * 0.8)} Z" transform="${tr}" fill="${col}"/>`);
    else body.push(`<path d="M ${f2(-sz)} 0 q ${f2(sz * 0.5)} ${f2(-sz)} ${f2(sz)} 0 q ${f2(sz * 0.5)} ${f2(sz)} ${f2(sz)} 0" fill="none" stroke="${col}" stroke-width="${f2(Math.max(0.02, sz * 0.32))}" stroke-linecap="round" transform="${tr}"/>`);
  }
  if (gloss) {
    for (let i = 0; i < 4; i++) {
      const a = rng() * Math.PI * 2, d = 0.3 + rng() * 0.45;
      body.push(`<path d="${star4(0.12 + rng() * 0.06, 0.03)}" transform="translate(${f2(Math.cos(a) * d)} ${f2(Math.sin(a) * d)})" fill="#ffffff" opacity="0.9"/>`);
    }
  }
  return { defs: defs.join(''), body: body.join('') };
}

export const EXTRA_ELEMENTS = [
  { id: 'glowOrb', label: 'Glow orb', group: 'Light & glow' },
  { id: 'flare', label: 'Lens flare', group: 'Light & glow' },
  { id: 'bokeh', label: 'Bokeh lights', group: 'Light & glow' },
  { id: 'glitter', label: 'Glitter sparkles', group: 'Light & glow' },
  { id: 'streak', label: 'Light streaks', group: 'Light & glow' },
  { id: 'bubble', label: 'Soap bubbles', group: 'Light & glow' },
  { id: 'moon', label: 'Moon and stars', group: 'Light & glow' },
  { id: 'dotSphere', label: 'Halftone sphere', group: 'Light & glow' },
  { id: 'firework', label: 'Firework burst', group: 'Party & energy' },
  { id: 'fire', label: 'Flame', group: 'Party & energy' },
  { id: 'burst', label: 'Comic burst', group: 'Party & energy' },
  { id: 'confetti', label: 'Confetti burst', group: 'Party & energy' },
  { id: 'ribbon', label: 'Flowing ribbons', group: 'Party & energy' },
  { id: 'star', label: '3D star', group: 'Party & energy' },
  { id: 'heart3d', label: '3D heart', group: 'Party & energy' },
  { id: 'rain', label: 'Rain drops', group: 'Weather & nature' },
  { id: 'snow', label: 'Snowflakes', group: 'Weather & nature' },
  { id: 'smoke', label: 'Smoke cloud', group: 'Weather & nature' },
  { id: 'splash', label: 'Paint splash', group: 'Weather & nature' },
  { id: 'leaf', label: 'Leaf sprig', group: 'Weather & nature' },
  { id: 'bloom', label: 'Flower bloom', group: 'Weather & nature' },
  { id: 'neon', label: 'Neon tube shapes', group: 'Neon & 3D' },
  { id: 'wire', label: 'Wireframe sphere', group: 'Neon & 3D' },
  { id: 'torus', label: '3D ring / torus', group: 'Neon & 3D' },
  { id: 'meshWave', label: 'Low-poly mesh wave', group: 'Neon & 3D' },
  { id: 'badge', label: 'Starburst badge', group: 'Neon & 3D' },
];

export const EXTRA_ELEMENT_DRAWERS = {
  glowOrb: drawGlowOrb, flare: drawFlare, bokeh: drawBokeh, glitter: drawGlitter, streak: drawStreak,
  bubble: drawBubble, moon: drawMoon, dotSphere: drawDotSphere,
  firework: drawFirework, fire: drawFire, burst: drawBurst, confetti: drawConfetti, ribbon: drawRibbon,
  star: drawStar, heart3d: drawHeart3D,
  rain: drawRain, snow: drawSnow, smoke: drawSmoke, splash: drawSplash, leaf: drawLeaf, bloom: drawBloom,
  neon: drawNeon, wire: drawWire, torus: drawTorus, meshWave: drawMeshWave, badge: drawBadge,
};
