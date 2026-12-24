// Extra seamless tile types for the Seamless Pattern Studio.
// Every drawer uses the same contract as the classic ones in patterns.js:
//   draw(pat, pal, rng, sh, bgOn, out, wrap)
// wrap(x, y, bx, by, cb) draws the shape and every wrapped copy that touches the tile,
// so every type repeats with no seam.

import { clamp } from './util.js';

const T = 1000;
const f2 = (n) => Math.round(n * 100) / 100;

// ---------------------------------------------------------------------------
// Small shapes, centred on 0,0 with radius about S. None of them uses rng.
// ---------------------------------------------------------------------------
const SHAPES = {
  flower(S, col, acc) {
    let s = '';
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * 360;
      const r = a * Math.PI / 180;
      const x = f2(Math.cos(r) * S * 0.52), y = f2(Math.sin(r) * S * 0.52);
      s += `<ellipse cx="${x}" cy="${y}" rx="${f2(S * 0.42)}" ry="${f2(S * 0.3)}" transform="rotate(${f2(a)} ${x} ${y})" fill="${col}"/>`;
    }
    return s + `<circle r="${f2(S * 0.27)}" fill="${acc}"/>`;
  },
  daisy(S, col, acc) {
    let s = '';
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * 360;
      const r = a * Math.PI / 180;
      const x = f2(Math.cos(r) * S * 0.5), y = f2(Math.sin(r) * S * 0.5);
      s += `<ellipse cx="${x}" cy="${y}" rx="${f2(S * 0.48)}" ry="${f2(S * 0.15)}" transform="rotate(${f2(a)} ${x} ${y})" fill="${col}"/>`;
    }
    return s + `<circle r="${f2(S * 0.3)}" fill="${acc}"/><circle r="${f2(S * 0.13)}" fill="${col}"/>`;
  },
  dotflower(S, col, acc) {
    let s = '';
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      s += `<circle cx="${f2(Math.cos(a) * S * 0.56)}" cy="${f2(Math.sin(a) * S * 0.56)}" r="${f2(S * 0.3)}" fill="${col}"/>`;
    }
    return s + `<circle r="${f2(S * 0.3)}" fill="${acc}"/>`;
  },
  heart(S, col, acc) {
    return `<path d="M 0 ${f2(S * 0.86)} C ${f2(-S * 1.32)} ${f2(S * 0.12)}, ${f2(-S * 0.64)} ${f2(-S * 0.96)}, 0 ${f2(-S * 0.3)} C ${f2(S * 0.64)} ${f2(-S * 0.96)}, ${f2(S * 1.32)} ${f2(S * 0.12)}, 0 ${f2(S * 0.86)} Z" fill="${col}"/>` +
      `<ellipse cx="${f2(-S * 0.42)}" cy="${f2(-S * 0.34)}" rx="${f2(S * 0.16)}" ry="${f2(S * 0.1)}" fill="#ffffff" opacity="0.4" transform="rotate(-32 ${f2(-S * 0.42)} ${f2(-S * 0.34)})"/><circle r="${f2(S * 0.1)}" fill="${acc}" opacity="0.0"/>`;
  },
  star(S, col, acc) {
    let d = '';
    for (let i = 0; i < 10; i++) {
      const a = (-90 + i * 36) * Math.PI / 180;
      const rr = i % 2 ? S * 0.42 : S;
      d += (i ? 'L' : 'M') + ` ${f2(Math.cos(a) * rr)} ${f2(Math.sin(a) * rr)} `;
    }
    return `<path d="${d}Z" fill="${col}"/><circle r="${f2(S * 0.16)}" fill="${acc}"/>`;
  },
  sparkle(S, col, acc) {
    const q = S * 0.28;
    return `<path d="M 0 ${f2(-S)} Q ${f2(q)} ${f2(-q)} ${f2(S)} 0 Q ${f2(q)} ${f2(q)} 0 ${f2(S)} Q ${f2(-q)} ${f2(q)} ${f2(-S)} 0 Q ${f2(-q)} ${f2(-q)} 0 ${f2(-S)} Z" fill="${col}"/><circle r="${f2(S * 0.15)}" fill="${acc}"/>`;
  },
  snow(S, col, acc) {
    let s = `<circle r="${f2(S * 0.84)}" fill="${acc}" opacity="0.9"/>`;
    for (let i = 0; i < 6; i++) {
      const a = (i * 60) * Math.PI / 180;
      const x = Math.cos(a), y = Math.sin(a);
      s += `<line x1="0" y1="0" x2="${f2(x * S * 0.78)}" y2="${f2(y * S * 0.78)}" stroke="${col}" stroke-width="${f2(S * 0.13)}" stroke-linecap="round"/>`;
      for (const sg of [-1, 1]) {
        const a2 = a + sg * 0.85;
        s += `<line x1="${f2(x * S * 0.46)}" y1="${f2(y * S * 0.46)}" x2="${f2(x * S * 0.46 + Math.cos(a2) * S * 0.24)}" y2="${f2(y * S * 0.46 + Math.sin(a2) * S * 0.24)}" stroke="${col}" stroke-width="${f2(S * 0.1)}" stroke-linecap="round"/>`;
      }
    }
    return s + `<circle r="${f2(S * 0.16)}" fill="${col}"/>`;
  },
  tree(S, col, acc) {
    return `<rect x="${f2(-S * 0.13)}" y="${f2(S * 0.55)}" width="${f2(S * 0.26)}" height="${f2(S * 0.38)}" rx="${f2(S * 0.05)}" fill="${acc}"/>` +
      `<path d="M 0 ${f2(-S)} L ${f2(S * 0.56)} ${f2(-S * 0.18)} L ${f2(S * 0.28)} ${f2(-S * 0.18)} L ${f2(S * 0.82)} ${f2(S * 0.62)} L ${f2(-S * 0.82)} ${f2(S * 0.62)} L ${f2(-S * 0.28)} ${f2(-S * 0.18)} L ${f2(-S * 0.56)} ${f2(-S * 0.18)} Z" fill="${col}"/>` +
      `<circle cx="0" cy="${f2(S * 0.28)}" r="${f2(S * 0.1)}" fill="${acc}"/>`;
  },
  bow(S, col, acc) {
    return `<path d="M 0 0 C ${f2(-S * 0.5)} ${f2(-S * 0.75)}, ${f2(-S * 1.05)} ${f2(-S * 0.5)}, ${f2(-S * 0.95)} ${f2(S * 0.05)} C ${f2(-S * 0.85)} ${f2(S * 0.5)}, ${f2(-S * 0.3)} ${f2(S * 0.3)}, 0 0 Z" fill="${col}"/>` +
      `<path d="M 0 0 C ${f2(S * 0.5)} ${f2(-S * 0.75)}, ${f2(S * 1.05)} ${f2(-S * 0.5)}, ${f2(S * 0.95)} ${f2(S * 0.05)} C ${f2(S * 0.85)} ${f2(S * 0.5)}, ${f2(S * 0.3)} ${f2(S * 0.3)}, 0 0 Z" fill="${col}"/>` +
      `<path d="M ${f2(-S * 0.16)} ${f2(S * 0.08)} L ${f2(-S * 0.4)} ${f2(S * 0.85)} L ${f2(-S * 0.08)} ${f2(S * 0.68)} Z" fill="${acc}"/>` +
      `<path d="M ${f2(S * 0.16)} ${f2(S * 0.08)} L ${f2(S * 0.4)} ${f2(S * 0.85)} L ${f2(S * 0.08)} ${f2(S * 0.68)} Z" fill="${acc}"/>` +
      `<circle r="${f2(S * 0.2)}" fill="${acc}"/>`;
  },
  leaf(S, col, acc) {
    return `<path d="M 0 ${f2(S * 0.9)} C ${f2(-S * 0.85)} ${f2(S * 0.2)}, ${f2(-S * 0.6)} ${f2(-S * 0.75)}, 0 ${f2(-S)} C ${f2(S * 0.6)} ${f2(-S * 0.75)}, ${f2(S * 0.85)} ${f2(S * 0.2)}, 0 ${f2(S * 0.9)} Z" fill="${col}"/>` +
      `<line x1="0" y1="${f2(S * 0.82)}" x2="0" y2="${f2(-S * 0.78)}" stroke="${acc}" stroke-width="${f2(S * 0.09)}" stroke-linecap="round"/>` +
      `<line x1="0" y1="${f2(-S * 0.1)}" x2="${f2(S * 0.34)}" y2="${f2(-S * 0.42)}" stroke="${acc}" stroke-width="${f2(S * 0.07)}" stroke-linecap="round"/>` +
      `<line x1="0" y1="${f2(S * 0.18)}" x2="${f2(-S * 0.34)}" y2="${f2(-S * 0.14)}" stroke="${acc}" stroke-width="${f2(S * 0.07)}" stroke-linecap="round"/>`;
  },
  sprig(S, col, acc) {
    let s = `<path d="M 0 ${f2(S * 0.95)} Q ${f2(-S * 0.16)} 0 0 ${f2(-S * 0.9)}" fill="none" stroke="${acc}" stroke-width="${f2(S * 0.08)}" stroke-linecap="round"/>`;
    for (let i = 0; i < 5; i++) {
      const y = -0.62 + i * 0.36;
      const side = i % 2 ? 1 : -1;
      s += `<ellipse cx="${f2(side * S * 0.34)}" cy="${f2(y * S)}" rx="${f2(S * 0.36)}" ry="${f2(S * 0.17)}" fill="${i === 4 ? acc : col}" transform="rotate(${side * -34} ${f2(side * S * 0.34)} ${f2(y * S)})"/>`;
    }
    return s + `<circle cx="0" cy="${f2(-S * 0.78)}" r="${f2(S * 0.17)}" fill="${acc}"/>`;
  },
  strawberry(S, col, acc) {
    let s = `<path d="M 0 ${f2(S * 0.92)} C ${f2(-S * 0.95)} ${f2(S * 0.32)}, ${f2(-S * 0.86)} ${f2(-S * 0.56)}, 0 ${f2(-S * 0.52)} C ${f2(S * 0.86)} ${f2(-S * 0.56)}, ${f2(S * 0.95)} ${f2(S * 0.32)}, 0 ${f2(S * 0.92)} Z" fill="${col}"/>` +
      `<path d="M 0 ${f2(-S * 0.5)} L ${f2(-S * 0.5)} ${f2(-S * 0.8)} L ${f2(-S * 0.14)} ${f2(-S * 0.62)} L 0 ${f2(-S * 0.9)} L ${f2(S * 0.14)} ${f2(-S * 0.62)} L ${f2(S * 0.5)} ${f2(-S * 0.8)} L 0 ${f2(-S * 0.5)} Z" fill="${acc}"/>`;
    for (const [x, y] of [[-0.3, 0.05], [0.2, -0.05], [0, 0.35], [-0.22, 0.55], [0.3, 0.4]]) {
      s += `<ellipse cx="${f2(x * S)}" cy="${f2(y * S)}" rx="${f2(S * 0.05)}" ry="${f2(S * 0.085)}" fill="${acc}"/>`;
    }
    return s;
  },
  lemon(S, col, acc) {
    return `<ellipse rx="${f2(S * 0.9)}" ry="${f2(S * 0.58)}" fill="${col}"/><ellipse rx="${f2(S * 0.64)}" ry="${f2(S * 0.36)}" fill="${acc}" opacity="0.55"/>` +
      `<ellipse cx="${f2(-S * 0.2)}" cy="${f2(-S * 0.22)}" rx="${f2(S * 0.26)}" ry="${f2(S * 0.1)}" fill="#ffffff" opacity="0.45" transform="rotate(-22 ${f2(-S * 0.2)} ${f2(-S * 0.22)})"/>`;
  },
  cherry(S, col, acc) {
    return `<path d="M ${f2(-S * 0.34)} ${f2(S * 0.2)} Q ${f2(-S * 0.1)} ${f2(-S * 0.6)} ${f2(S * 0.12)} ${f2(-S * 0.86)} Q ${f2(S * 0.3)} ${f2(-S * 0.5)} ${f2(S * 0.42)} ${f2(S * 0.18)}" fill="none" stroke="${acc}" stroke-width="${f2(S * 0.09)}" stroke-linecap="round"/>` +
      `<circle cx="${f2(-S * 0.38)}" cy="${f2(S * 0.42)}" r="${f2(S * 0.38)}" fill="${col}"/><circle cx="${f2(S * 0.42)}" cy="${f2(S * 0.42)}" r="${f2(S * 0.38)}" fill="${col}"/>` +
      `<ellipse cx="${f2(S * 0.52)}" cy="${f2(-S * 0.82)}" rx="${f2(S * 0.32)}" ry="${f2(S * 0.14)}" fill="${acc}" transform="rotate(-24 ${f2(S * 0.52)} ${f2(-S * 0.82)})"/>`;
  },
  apple(S, col, acc) {
    return `<path d="M 0 ${f2(-S * 0.5)} C ${f2(S * 0.7)} ${f2(-S * 0.95)}, ${f2(S * 1.05)} ${f2(S * 0.1)}, ${f2(S * 0.5)} ${f2(S * 0.72)} C ${f2(S * 0.1)} ${f2(S * 1.02)}, ${f2(-S * 0.1)} ${f2(S * 1.02)}, ${f2(-S * 0.5)} ${f2(S * 0.72)} C ${f2(-S * 1.05)} ${f2(S * 0.1)}, ${f2(-S * 0.7)} ${f2(-S * 0.95)}, 0 ${f2(-S * 0.5)} Z" fill="${col}"/>` +
      `<path d="M 0 ${f2(-S * 0.52)} Q ${f2(S * 0.08)} ${f2(-S * 0.9)} ${f2(S * 0.28)} ${f2(-S * 0.94)}" fill="none" stroke="${acc}" stroke-width="${f2(S * 0.12)}" stroke-linecap="round"/>` +
      `<ellipse cx="${f2(S * 0.48)}" cy="${f2(-S * 0.78)}" rx="${f2(S * 0.34)}" ry="${f2(S * 0.16)}" fill="${acc}" transform="rotate(-18 ${f2(S * 0.48)} ${f2(-S * 0.78)})"/>`;
  },
  melon(S, col, acc) {
    return `<path d="M ${f2(-S * 0.95)} 0 A ${f2(S * 0.95)} ${f2(S * 0.95)} 0 0 1 ${f2(S * 0.95)} 0 Z" fill="${col}"/>` +
      `<path d="M ${f2(-S * 0.8)} ${f2(-S * 0.04)} A ${f2(S * 0.8)} ${f2(S * 0.8)} 0 0 1 ${f2(S * 0.8)} ${f2(-S * 0.04)}" fill="none" stroke="${acc}" stroke-width="${f2(S * 0.13)}"/>` +
      `<circle cx="${f2(-S * 0.32)}" cy="${f2(S * 0.36)}" r="${f2(S * 0.09)}" fill="#111111" opacity="0.7"/><circle cx="0" cy="${f2(S * 0.5)}" r="${f2(S * 0.09)}" fill="#111111" opacity="0.7"/><circle cx="${f2(S * 0.32)}" cy="${f2(S * 0.36)}" r="${f2(S * 0.09)}" fill="#111111" opacity="0.7"/>`;
  },
  pineapple(S, col, acc) {
    let s = `<ellipse cx="0" cy="${f2(S * 0.16)}" rx="${f2(S * 0.58)}" ry="${f2(S * 0.72)}" fill="${col}"/>`;
    for (let i = -2; i <= 2; i++) {
      s += `<line x1="${f2(-S * 0.52)}" y1="${f2(i * 0.24 * S + S * 0.16)}" x2="${f2(S * 0.52)}" y2="${f2(i * 0.24 * S + S * 0.16)}" stroke="${acc}" stroke-width="${f2(S * 0.05)}" opacity="0.7"/>`;
    }
    for (let i = -1; i <= 1; i++) {
      s += `<line x1="${f2(i * 0.3 * S)}" y1="${f2(-S * 0.46)}" x2="${f2(i * 0.3 * S)}" y2="${f2(S * 0.8)}" stroke="${acc}" stroke-width="${f2(S * 0.05)}" opacity="0.7"/>`;
    }
    for (let i = 0; i < 5; i++) {
      const a = (-90 + (i - 2) * 22) * Math.PI / 180;
      s += `<path d="M 0 ${f2(-S * 0.52)} Q ${f2(Math.cos(a) * S * 0.34)} ${f2(-S * 0.52 + Math.sin(a) * S * 0.2)} ${f2(Math.cos(a) * S * 0.72)} ${f2(-S * 0.52 + Math.sin(a) * S * 0.62)}" fill="none" stroke="${acc}" stroke-width="${f2(S * 0.12)}" stroke-linecap="round"/>`;
    }
    return s;
  },
  orange(S, col, acc) {
    let s = `<circle r="${f2(S * 0.88)}" fill="${col}"/><circle r="${f2(S * 0.74)}" fill="${acc}" opacity="0.6"/>`;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI;
      s += `<line x1="${f2(-Math.cos(a) * S * 0.72)}" y1="${f2(-Math.sin(a) * S * 0.72)}" x2="${f2(Math.cos(a) * S * 0.72)}" y2="${f2(Math.sin(a) * S * 0.72)}" stroke="${col}" stroke-width="${f2(S * 0.08)}"/>`;
    }
    return s + `<circle r="${f2(S * 0.14)}" fill="${col}"/>`;
  },
  gift(S, col, acc) {
    return `<rect x="${f2(-S * 0.74)}" y="${f2(-S * 0.34)}" width="${f2(S * 1.48)}" height="${f2(S * 1.12)}" rx="${f2(S * 0.1)}" fill="${col}"/>` +
      `<rect x="${f2(-S * 0.84)}" y="${f2(-S * 0.58)}" width="${f2(S * 1.68)}" height="${f2(S * 0.32)}" rx="${f2(S * 0.08)}" fill="${acc}"/>` +
      `<rect x="${f2(-S * 0.13)}" y="${f2(-S * 0.58)}" width="${f2(S * 0.26)}" height="${f2(S * 1.36)}" fill="${acc}"/>` +
      `<ellipse cx="${f2(-S * 0.34)}" cy="${f2(-S * 0.76)}" rx="${f2(S * 0.34)}" ry="${f2(S * 0.2)}" fill="none" stroke="${acc}" stroke-width="${f2(S * 0.11)}"/>` +
      `<ellipse cx="${f2(S * 0.34)}" cy="${f2(-S * 0.76)}" rx="${f2(S * 0.34)}" ry="${f2(S * 0.2)}" fill="none" stroke="${acc}" stroke-width="${f2(S * 0.11)}"/>`;
  },
  ornament(S, col, acc) {
    return `<rect x="${f2(-S * 0.18)}" y="${f2(-S * 0.98)}" width="${f2(S * 0.36)}" height="${f2(S * 0.26)}" rx="${f2(S * 0.06)}" fill="${acc}"/>` +
      `<circle cy="${f2(S * 0.14)}" r="${f2(S * 0.8)}" fill="${col}"/>` +
      `<path d="M ${f2(-S * 0.62)} ${f2(S * 0.1)} Q 0 ${f2(S * 0.5)} ${f2(S * 0.62)} ${f2(S * 0.1)}" fill="none" stroke="${acc}" stroke-width="${f2(S * 0.14)}"/>` +
      `<ellipse cx="${f2(-S * 0.32)}" cy="${f2(-S * 0.18)}" rx="${f2(S * 0.16)}" ry="${f2(S * 0.26)}" fill="#ffffff" opacity="0.5" transform="rotate(24 ${f2(-S * 0.32)} ${f2(-S * 0.18)})"/>`;
  },
  cane(S, col, acc) {
    const d = `M ${f2(S * 0.3)} ${f2(S * 0.92)} L ${f2(S * 0.3)} ${f2(-S * 0.34)} A ${f2(S * 0.46)} ${f2(S * 0.46)} 0 0 0 ${f2(-S * 0.62)} ${f2(-S * 0.34)}`;
    return `<path d="${d}" fill="none" stroke="${col}" stroke-width="${f2(S * 0.4)}" stroke-linecap="round"/>` +
      `<path d="${d}" fill="none" stroke="${acc}" stroke-width="${f2(S * 0.4)}" stroke-dasharray="${f2(S * 0.2)} ${f2(S * 0.24)}" opacity="0.85"/>`;
  },
  cloud(S, col, acc) {
    return `<g fill="${col}"><circle cx="${f2(-S * 0.46)}" cy="${f2(S * 0.1)}" r="${f2(S * 0.42)}"/><circle cx="0" cy="${f2(-S * 0.12)}" r="${f2(S * 0.56)}"/><circle cx="${f2(S * 0.5)}" cy="${f2(S * 0.12)}" r="${f2(S * 0.4)}"/><rect x="${f2(-S * 0.62)}" y="${f2(S * 0.1)}" width="${f2(S * 1.24)}" height="${f2(S * 0.4)}" rx="${f2(S * 0.2)}"/></g>` +
      `<circle cx="${f2(-S * 0.22)}" cy="${f2(S * 0.02)}" r="${f2(S * 0.05)}" fill="${acc}"/><circle cx="${f2(S * 0.22)}" cy="${f2(S * 0.02)}" r="${f2(S * 0.05)}" fill="${acc}"/>`;
  },
  sun(S, col, acc) {
    let s = `<circle r="${f2(S * 0.52)}" fill="${col}"/>`;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      s += `<line x1="${f2(Math.cos(a) * S * 0.66)}" y1="${f2(Math.sin(a) * S * 0.66)}" x2="${f2(Math.cos(a) * S * 0.96)}" y2="${f2(Math.sin(a) * S * 0.96)}" stroke="${acc}" stroke-width="${f2(S * 0.13)}" stroke-linecap="round"/>`;
    }
    return s + `<circle r="${f2(S * 0.26)}" fill="${acc}" opacity="0.8"/>`;
  },
  moon(S, col, acc) {
    return `<path d="M ${f2(S * 0.2)} ${f2(-S * 0.9)} A ${f2(S * 0.9)} ${f2(S * 0.9)} 0 1 0 ${f2(S * 0.72)} ${f2(S * 0.62)} A ${f2(S * 0.72)} ${f2(S * 0.72)} 0 1 1 ${f2(S * 0.2)} ${f2(-S * 0.9)} Z" fill="${col}"/>` +
      `<path d="M ${f2(S * 0.44)} ${f2(-S * 0.44)} l ${f2(S * 0.1)} ${f2(S * 0.24)} l ${f2(S * 0.24)} ${f2(S * 0.1)} l ${f2(-S * 0.24)} ${f2(S * 0.1)} l ${f2(-S * 0.1)} ${f2(S * 0.24)} l ${f2(-S * 0.1)} ${f2(-S * 0.24)} l ${f2(-S * 0.24)} ${f2(-S * 0.1)} l ${f2(S * 0.24)} ${f2(-S * 0.1)} Z" fill="${acc}"/>`;
  },
  drop(S, col, acc) {
    return `<path d="M 0 ${f2(-S * 0.95)} C ${f2(S * 0.78)} ${f2(-S * 0.1)}, ${f2(S * 0.68)} ${f2(S * 0.88)}, 0 ${f2(S * 0.88)} C ${f2(-S * 0.68)} ${f2(S * 0.88)}, ${f2(-S * 0.78)} ${f2(-S * 0.1)}, 0 ${f2(-S * 0.95)} Z" fill="${col}"/>` +
      `<ellipse cx="${f2(-S * 0.22)}" cy="${f2(S * 0.28)}" rx="${f2(S * 0.14)}" ry="${f2(S * 0.26)}" fill="${acc}" opacity="0.7" transform="rotate(18 ${f2(-S * 0.22)} ${f2(S * 0.28)})"/>`;
  },
  butterfly(S, col, acc) {
    return `<ellipse cx="${f2(-S * 0.42)}" cy="${f2(-S * 0.28)}" rx="${f2(S * 0.46)}" ry="${f2(S * 0.36)}" fill="${col}" transform="rotate(-28 ${f2(-S * 0.42)} ${f2(-S * 0.28)})"/>` +
      `<ellipse cx="${f2(S * 0.42)}" cy="${f2(-S * 0.28)}" rx="${f2(S * 0.46)}" ry="${f2(S * 0.36)}" fill="${col}" transform="rotate(28 ${f2(S * 0.42)} ${f2(-S * 0.28)})"/>` +
      `<ellipse cx="${f2(-S * 0.34)}" cy="${f2(S * 0.34)}" rx="${f2(S * 0.32)}" ry="${f2(S * 0.28)}" fill="${acc}" transform="rotate(24 ${f2(-S * 0.34)} ${f2(S * 0.34)})"/>` +
      `<ellipse cx="${f2(S * 0.34)}" cy="${f2(S * 0.34)}" rx="${f2(S * 0.32)}" ry="${f2(S * 0.28)}" fill="${acc}" transform="rotate(-24 ${f2(S * 0.34)} ${f2(S * 0.34)})"/>` +
      `<rect x="${f2(-S * 0.09)}" y="${f2(-S * 0.62)}" width="${f2(S * 0.18)}" height="${f2(S * 1.24)}" rx="${f2(S * 0.09)}" fill="${acc}"/>`;
  },
  smiley(S, col, acc) {
    return `<circle r="${f2(S * 0.88)}" fill="${col}"/><circle cx="${f2(-S * 0.3)}" cy="${f2(-S * 0.18)}" r="${f2(S * 0.11)}" fill="${acc}"/><circle cx="${f2(S * 0.3)}" cy="${f2(-S * 0.18)}" r="${f2(S * 0.11)}" fill="${acc}"/>` +
      `<path d="M ${f2(-S * 0.42)} ${f2(S * 0.22)} Q 0 ${f2(S * 0.66)} ${f2(S * 0.42)} ${f2(S * 0.22)}" fill="none" stroke="${acc}" stroke-width="${f2(S * 0.11)}" stroke-linecap="round"/>`;
  },
  balloon(S, col, acc) {
    return `<path d="M 0 ${f2(S * 0.5)} Q ${f2(S * 0.2)} ${f2(S * 0.78)} ${f2(-S * 0.08)} ${f2(S * 0.96)}" fill="none" stroke="${acc}" stroke-width="${f2(S * 0.07)}" stroke-linecap="round"/>` +
      `<ellipse cy="${f2(-S * 0.16)}" rx="${f2(S * 0.62)}" ry="${f2(S * 0.76)}" fill="${col}"/>` +
      `<path d="M ${f2(-S * 0.14)} ${f2(S * 0.54)} L ${f2(S * 0.14)} ${f2(S * 0.54)} L 0 ${f2(S * 0.72)} Z" fill="${col}"/>` +
      `<ellipse cx="${f2(-S * 0.22)}" cy="${f2(-S * 0.42)}" rx="${f2(S * 0.14)}" ry="${f2(S * 0.24)}" fill="#ffffff" opacity="0.42" transform="rotate(22 ${f2(-S * 0.22)} ${f2(-S * 0.42)})"/>`;
  },
  shell(S, col, acc) {
    return `<path d="M 0 ${f2(S * 0.82)} L ${f2(-S * 0.86)} ${f2(S * 0.1)} A ${f2(S * 0.9)} ${f2(S * 0.9)} 0 0 1 ${f2(S * 0.86)} ${f2(S * 0.1)} Z" fill="${col}"/>` +
      `<path d="M 0 ${f2(S * 0.82)} L 0 ${f2(-S * 0.72)} M 0 ${f2(S * 0.82)} L ${f2(-S * 0.5)} ${f2(-S * 0.32)} M 0 ${f2(S * 0.82)} L ${f2(S * 0.5)} ${f2(-S * 0.32)}" fill="none" stroke="${acc}" stroke-width="${f2(S * 0.09)}" stroke-linecap="round"/>` +
      `<circle cx="0" cy="${f2(S * 0.72)}" r="${f2(S * 0.16)}" fill="${acc}"/>`;
  },
  fish(S, col, acc) {
    return `<ellipse cx="${f2(-S * 0.08)}" rx="${f2(S * 0.72)}" ry="${f2(S * 0.44)}" fill="${col}"/>` +
      `<path d="M ${f2(S * 0.5)} 0 L ${f2(S * 0.98)} ${f2(-S * 0.42)} L ${f2(S * 0.98)} ${f2(S * 0.42)} Z" fill="${acc}"/>` +
      `<circle cx="${f2(-S * 0.42)}" cy="${f2(-S * 0.1)}" r="${f2(S * 0.09)}" fill="${acc}"/>` +
      `<path d="M ${f2(-S * 0.2)} ${f2(-S * 0.42)} Q 0 ${f2(-S * 0.78)} ${f2(S * 0.22)} ${f2(-S * 0.4)} Z" fill="${acc}" opacity="0.85"/>`;
  },
  paw(S, col, acc) {
    return `<ellipse cy="${f2(S * 0.3)}" rx="${f2(S * 0.45)}" ry="${f2(S * 0.38)}" fill="${col}"/>` +
      `<ellipse cx="${f2(-S * 0.62)}" cy="${f2(-S * 0.26)}" rx="${f2(S * 0.2)}" ry="${f2(S * 0.26)}" fill="${acc}"/>` +
      `<ellipse cx="${f2(-S * 0.22)}" cy="${f2(-S * 0.62)}" rx="${f2(S * 0.2)}" ry="${f2(S * 0.27)}" fill="${acc}"/>` +
      `<ellipse cx="${f2(S * 0.22)}" cy="${f2(-S * 0.62)}" rx="${f2(S * 0.2)}" ry="${f2(S * 0.27)}" fill="${acc}"/>` +
      `<ellipse cx="${f2(S * 0.62)}" cy="${f2(-S * 0.26)}" rx="${f2(S * 0.2)}" ry="${f2(S * 0.26)}" fill="${acc}"/>`;
  },
  note(S, col, acc) {
    return `<ellipse cx="${f2(-S * 0.34)}" cy="${f2(S * 0.52)}" rx="${f2(S * 0.34)}" ry="${f2(S * 0.26)}" fill="${col}" transform="rotate(-18 ${f2(-S * 0.34)} ${f2(S * 0.52)})"/>` +
      `<ellipse cx="${f2(S * 0.42)}" cy="${f2(S * 0.32)}" rx="${f2(S * 0.34)}" ry="${f2(S * 0.26)}" fill="${col}" transform="rotate(-18 ${f2(S * 0.42)} ${f2(S * 0.32)})"/>` +
      `<rect x="${f2(-S * 0.1)}" y="${f2(-S * 0.5)}" width="${f2(S * 0.14)}" height="${f2(S * 1.06)}" fill="${acc}"/>` +
      `<rect x="${f2(S * 0.62)}" y="${f2(-S * 0.72)}" width="${f2(S * 0.14)}" height="${f2(S * 1.06)}" fill="${acc}"/>` +
      `<path d="M ${f2(-S * 0.04)} ${f2(-S * 0.5)} L ${f2(S * 0.76)} ${f2(-S * 0.74)} L ${f2(S * 0.76)} ${f2(-S * 0.42)} L ${f2(-S * 0.04)} ${f2(-S * 0.18)} Z" fill="${acc}"/>`;
  },
  clover(S, col, acc) {
    let s = '';
    for (let i = 0; i < 4; i++) {
      const a = (i * 90 + 45) * Math.PI / 180;
      s += `<circle cx="${f2(Math.cos(a) * S * 0.4)}" cy="${f2(Math.sin(a) * S * 0.4)}" r="${f2(S * 0.4)}" fill="${col}"/>`;
    }
    return s + `<circle r="${f2(S * 0.2)}" fill="${acc}"/><path d="M 0 ${f2(S * 0.2)} Q ${f2(S * 0.1)} ${f2(S * 0.66)} ${f2(S * 0.34)} ${f2(S * 0.9)}" fill="none" stroke="${acc}" stroke-width="${f2(S * 0.1)}" stroke-linecap="round"/>`;
  },
  anchor(S, col, acc) {
    return `<circle cy="${f2(-S * 0.76)}" r="${f2(S * 0.24)}" fill="none" stroke="${col}" stroke-width="${f2(S * 0.14)}"/>` +
      `<line x1="0" y1="${f2(-S * 0.52)}" x2="0" y2="${f2(S * 0.84)}" stroke="${col}" stroke-width="${f2(S * 0.16)}" stroke-linecap="round"/>` +
      `<line x1="${f2(-S * 0.42)}" y1="${f2(-S * 0.22)}" x2="${f2(S * 0.42)}" y2="${f2(-S * 0.22)}" stroke="${acc}" stroke-width="${f2(S * 0.14)}" stroke-linecap="round"/>` +
      `<path d="M ${f2(-S * 0.62)} ${f2(S * 0.3)} Q ${f2(-S * 0.5)} ${f2(S * 0.88)} 0 ${f2(S * 0.86)} Q ${f2(S * 0.5)} ${f2(S * 0.88)} ${f2(S * 0.62)} ${f2(S * 0.3)}" fill="none" stroke="${acc}" stroke-width="${f2(S * 0.15)}" stroke-linecap="round"/>`;
  },
  skull(S, col, acc) {
    return `<path d="M 0 ${f2(-S * 0.9)} C ${f2(S * 0.82)} ${f2(-S * 0.9)}, ${f2(S * 0.86)} ${f2(S * 0.1)}, ${f2(S * 0.5)} ${f2(S * 0.32)} L ${f2(S * 0.46)} ${f2(S * 0.8)} L ${f2(-S * 0.46)} ${f2(S * 0.8)} L ${f2(-S * 0.5)} ${f2(S * 0.32)} C ${f2(-S * 0.86)} ${f2(S * 0.1)}, ${f2(-S * 0.82)} ${f2(-S * 0.9)}, 0 ${f2(-S * 0.9)} Z" fill="${col}"/>` +
      `<circle cx="${f2(-S * 0.3)}" cy="${f2(-S * 0.16)}" r="${f2(S * 0.2)}" fill="${acc}"/><circle cx="${f2(S * 0.3)}" cy="${f2(-S * 0.16)}" r="${f2(S * 0.2)}" fill="${acc}"/><path d="M 0 ${f2(S * 0.1)} l ${f2(S * 0.1)} ${f2(S * 0.2)} l ${f2(-S * 0.2)} 0 Z" fill="${acc}"/>` +
      `<rect x="${f2(-S * 0.05)}" y="${f2(S * 0.52)}" width="${f2(S * 0.1)}" height="${f2(S * 0.28)}" fill="${acc}"/>`;
  },
  bat(S, col, acc) {
    return `<path d="M 0 ${f2(-S * 0.24)} C ${f2(-S * 0.14)} ${f2(-S * 0.5)}, ${f2(-S * 0.3)} ${f2(-S * 0.62)}, ${f2(-S * 0.5)} ${f2(-S * 0.46)} C ${f2(-S * 0.52)} ${f2(-S * 0.18)}, ${f2(-S * 0.74)} ${f2(-S * 0.1)}, ${f2(-S * 0.98)} ${f2(-S * 0.4)} C ${f2(-S * 0.86)} ${f2(S * 0.1)}, ${f2(-S * 0.66)} ${f2(S * 0.3)}, ${f2(-S * 0.52)} ${f2(S * 0.16)} C ${f2(-S * 0.42)} ${f2(S * 0.46)}, ${f2(-S * 0.28)} ${f2(S * 0.56)}, ${f2(-S * 0.12)} ${f2(S * 0.36)} L 0 ${f2(S * 0.5)} L ${f2(S * 0.12)} ${f2(S * 0.36)} C ${f2(S * 0.28)} ${f2(S * 0.56)}, ${f2(S * 0.42)} ${f2(S * 0.46)}, ${f2(S * 0.52)} ${f2(S * 0.16)} C ${f2(S * 0.66)} ${f2(S * 0.3)}, ${f2(S * 0.86)} ${f2(S * 0.1)}, ${f2(S * 0.98)} ${f2(-S * 0.4)} C ${f2(S * 0.74)} ${f2(-S * 0.1)}, ${f2(S * 0.52)} ${f2(-S * 0.18)}, ${f2(S * 0.5)} ${f2(-S * 0.46)} C ${f2(S * 0.3)} ${f2(-S * 0.62)}, ${f2(S * 0.14)} ${f2(-S * 0.5)}, 0 ${f2(-S * 0.24)} Z" fill="${col}"/>` +
      `<circle cx="${f2(-S * 0.1)}" cy="${f2(-S * 0.06)}" r="${f2(S * 0.07)}" fill="${acc}"/><circle cx="${f2(S * 0.1)}" cy="${f2(-S * 0.06)}" r="${f2(S * 0.07)}" fill="${acc}"/>`;
  },
  umbrella(S, col, acc) {
    return `<path d="M ${f2(-S * 0.9)} ${f2(S * 0.1)} A ${f2(S * 0.9)} ${f2(S * 0.9)} 0 0 1 ${f2(S * 0.9)} ${f2(S * 0.1)} Z" fill="${col}"/>` +
      `<path d="M ${f2(-S * 0.45)} ${f2(S * 0.02)} A ${f2(S * 0.45)} ${f2(S * 0.45)} 0 0 1 ${f2(S * 0.45)} ${f2(S * 0.02)} Z" fill="${acc}"/>` +
      `<line x1="0" y1="${f2(S * 0.1)}" x2="0" y2="${f2(S * 0.76)}" stroke="${acc}" stroke-width="${f2(S * 0.1)}" stroke-linecap="round"/>` +
      `<path d="M 0 ${f2(S * 0.76)} Q 0 ${f2(S * 0.98)} ${f2(S * 0.24)} ${f2(S * 0.9)}" fill="none" stroke="${acc}" stroke-width="${f2(S * 0.1)}" stroke-linecap="round"/>`;
  },
  mushroom(S, col, acc) {
    return `<path d="M ${f2(-S * 0.86)} ${f2(S * 0.1)} A ${f2(S * 0.86)} ${f2(S * 0.86)} 0 0 1 ${f2(S * 0.86)} ${f2(S * 0.1)} Z" fill="${col}"/>` +
      `<rect x="${f2(-S * 0.28)}" y="${f2(S * 0.1)}" width="${f2(S * 0.56)}" height="${f2(S * 0.72)}" rx="${f2(S * 0.2)}" fill="${acc}"/>` +
      `<circle cx="${f2(-S * 0.36)}" cy="${f2(-S * 0.2)}" r="${f2(S * 0.14)}" fill="${acc}"/><circle cx="${f2(S * 0.22)}" cy="${f2(-S * 0.32)}" r="${f2(S * 0.11)}" fill="${acc}"/><circle cx="${f2(S * 0.42)}" cy="${f2(-S * 0.06)}" r="${f2(S * 0.1)}" fill="${acc}"/>`;
  },
  snowman(S, col, acc) {
    return `<circle cy="${f2(S * 0.44)}" r="${f2(S * 0.46)}" fill="${col}"/><circle cy="${f2(-S * 0.2)}" r="${f2(S * 0.34)}" fill="${col}"/>` +
      `<rect x="${f2(-S * 0.3)}" y="${f2(-S * 0.86)}" width="${f2(S * 0.6)}" height="${f2(S * 0.14)}" rx="${f2(S * 0.04)}" fill="${acc}"/><rect x="${f2(-S * 0.2)}" y="${f2(-S * 0.98)}" width="${f2(S * 0.4)}" height="${f2(S * 0.32)}" rx="${f2(S * 0.05)}" fill="${acc}"/>` +
      `<path d="M ${f2(-S * 0.32)} ${f2(-S * 0.02)} Q 0 ${f2(S * 0.14)} ${f2(S * 0.32)} ${f2(-S * 0.02)}" fill="none" stroke="${acc}" stroke-width="${f2(S * 0.12)}"/>` +
      `<circle cx="${f2(-S * 0.12)}" cy="${f2(-S * 0.26)}" r="${f2(S * 0.05)}" fill="${acc}"/><circle cx="${f2(S * 0.12)}" cy="${f2(-S * 0.26)}" r="${f2(S * 0.05)}" fill="${acc}"/><path d="M 0 ${f2(-S * 0.2)} l ${f2(S * 0.22)} ${f2(S * 0.1)} l ${f2(-S * 0.22)} ${f2(S * 0.08)} Z" fill="${acc}"/>`;
  },
  holly(S, col, acc) {
    return `<ellipse cx="${f2(-S * 0.32)}" cy="${f2(-S * 0.16)}" rx="${f2(S * 0.56)}" ry="${f2(S * 0.24)}" fill="${col}" transform="rotate(-32 ${f2(-S * 0.32)} ${f2(-S * 0.16)})"/>` +
      `<ellipse cx="${f2(S * 0.32)}" cy="${f2(-S * 0.16)}" rx="${f2(S * 0.56)}" ry="${f2(S * 0.24)}" fill="${col}" transform="rotate(32 ${f2(S * 0.32)} ${f2(-S * 0.16)})"/>` +
      `<circle cx="${f2(-S * 0.2)}" cy="${f2(S * 0.34)}" r="${f2(S * 0.22)}" fill="${acc}"/><circle cx="${f2(S * 0.2)}" cy="${f2(S * 0.34)}" r="${f2(S * 0.22)}" fill="${acc}"/><circle cy="${f2(S * 0.62)}" r="${f2(S * 0.22)}" fill="${acc}"/>`;
  },
  bell(S, col, acc) {
    return `<path d="M ${f2(-S * 0.7)} ${f2(S * 0.48)} C ${f2(-S * 0.7)} ${f2(-S * 0.5)}, ${f2(-S * 0.34)} ${f2(-S * 0.8)}, 0 ${f2(-S * 0.8)} C ${f2(S * 0.34)} ${f2(-S * 0.8)}, ${f2(S * 0.7)} ${f2(-S * 0.5)}, ${f2(S * 0.7)} ${f2(S * 0.48)} Z" fill="${col}"/>` +
      `<rect x="${f2(-S * 0.8)}" y="${f2(S * 0.42)}" width="${f2(S * 1.6)}" height="${f2(S * 0.2)}" rx="${f2(S * 0.1)}" fill="${acc}"/>` +
      `<circle cy="${f2(S * 0.76)}" r="${f2(S * 0.18)}" fill="${acc}"/><circle cy="${f2(-S * 0.9)}" r="${f2(S * 0.13)}" fill="${acc}"/>` +
      `<path d="M ${f2(-S * 0.36)} ${f2(-S * 0.1)} Q 0 ${f2(S * 0.14)} ${f2(S * 0.36)} ${f2(-S * 0.1)}" fill="none" stroke="${acc}" stroke-width="${f2(S * 0.12)}"/>`;
  },
  quatrefoil(S, col, acc) {
    let s = '';
    for (const [x, y] of [[-0.4, 0], [0.4, 0], [0, -0.4], [0, 0.4]]) s += `<circle cx="${f2(x * S)}" cy="${f2(y * S)}" r="${f2(S * 0.42)}" fill="${col}"/>`;
    return s + `<circle r="${f2(S * 0.24)}" fill="${acc}"/>`;
  },
  diamond(S, col, acc) {
    return `<path d="M 0 ${f2(-S)} L ${f2(S * 0.76)} 0 L 0 ${f2(S)} L ${f2(-S * 0.76)} 0 Z" fill="${col}"/><path d="M 0 ${f2(-S * 0.5)} L ${f2(S * 0.38)} 0 L 0 ${f2(S * 0.5)} L ${f2(-S * 0.38)} 0 Z" fill="${acc}"/>`;
  },
};

// ---------------------------------------------------------------------------
// Toss drawer: scatter a shape on a jittered grid (wrapped, so always seamless).
// ---------------------------------------------------------------------------
function drawToss(pat, pal, rng, sh, bgOn, out, wrap, shape, opts = {}) {
  const n = clamp(Math.round(pat.count) || 6, 2, 14);
  const s = T / n;
  const sc = clamp(Number(pat.scale) || 1, 0.45, 1.6);
  const cols = [pal.c1, pal.c3, pal.c2, pal.c1, pal.c4, pal.c3];
  const accs = [pal.c3, pal.c4, pal.c1, pal.c2];
  const S = Math.min(s * (opts.size || 0.4) * sc, s * 0.62);
  const jit = (opts.jit ?? 0.16) * s;
  const vary = opts.vary ?? 0.1;
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const cx = (i + 0.5) * s + (rng() - 0.5) * 2 * jit;
      const cy = (j + 0.5) * s + (rng() - 0.5) * 2 * jit;
      const ci = Math.floor(rng() * cols.length);
      const col = cols[ci], acc = accs[(ci + Math.floor(rng() * accs.length)) % accs.length];
      let rr = 0;
      if (opts.rot === 1) rr = rng() * 360;
      else if (opts.rot === 2) rr = Math.floor(rng() * 4) * 90;
      else if (opts.rot === 3) rr = (rng() - 0.5) * 44;
      const ss = S * (1 - vary + rng() * 2 * vary);
      const body = shape(ss, col, acc, pal.c4);
      wrap(cx, cy, ss * 1.4, ss * 1.4, (px, py) => {
        out.push(`<g transform="translate(${f2(px)} ${f2(py)}) rotate(${f2(rr)})">${body}</g>`);
      });
      if (opts.dots && bgOn) {
        const dx = cx + s * 0.5, dy = cy + s * 0.5, dr = Math.max(1.5, s * 0.045 * sc);
        wrap(dx, dy, dr, dr, (px, py) => out.push(`<circle cx="${f2(px)}" cy="${f2(py)}" r="${f2(dr)}" fill="${pal.c4}" opacity="0.8"/>`));
      }
    }
  }
}

const toss = (shape, opts) => (pat, pal, rng, sh, bgOn, out, wrap) => drawToss(pat, pal, rng, sh, bgOn, out, wrap, SHAPES[shape], opts);

// ---------------------------------------------------------------------------
// Structural drawers (all fill the tile, so edges always match)
// ---------------------------------------------------------------------------
function drawStripes(pat, pal, rng, sh, bgOn, out, mode) {
  const m = Math.max(2, Math.round(pat.count) || 6);
  const sc = clamp(Number(pat.scale) || 1, 0.45, 1.6);
  const cols = [pal.c1, pal.c3, pal.c2, pal.c1, pal.c4];
  if (mode === 'vertical' || mode === 'horizontal') {
    const w = T / m;
    for (let i = 0; i < m; i++) {
      const col = cols[(i + sh) % cols.length];
      const hair = w * 0.09 * sc;
      if (mode === 'vertical') {
        out.push(`<rect x="${f2(i * w)}" y="0" width="${f2(w + 0.6)}" height="${T}" fill="${col}"/>`);
        out.push(`<rect x="${f2(i * w + w * 0.46)}" y="0" width="${f2(hair)}" height="${T}" fill="${pal.c4}" opacity="0.75"/>`);
      } else {
        out.push(`<rect x="0" y="${f2(i * w)}" width="${T}" height="${f2(w + 0.6)}" fill="${col}"/>`);
        out.push(`<rect x="0" y="${f2(i * w + w * 0.46)}" width="${T}" height="${f2(hair)}" fill="${pal.c4}" opacity="0.75"/>`);
      }
    }
    return;
  }
  // Diagonal stripes: lines x + y = const, period p divides T so the tile repeats.
  const p = T / m;
  const sw = p * 0.7071 * 0.72;
  for (let i = -1; i <= m + 1; i++) {
    const u = (i + 0.5) * p;
    const col = cols[((i % cols.length) + cols.length) % cols.length];
    out.push(`<line x1="${f2(u - T * 1.6)}" y1="${f2(T * 1.6)}" x2="${f2(T * 1.6)}" y2="${f2(u - T * 1.6)}" stroke="${col}" stroke-width="${f2(sw)}"/>`);
    out.push(`<line x1="${f2(u - T * 1.6)}" y1="${f2(T * 1.6)}" x2="${f2(T * 1.6)}" y2="${f2(u - T * 1.6)}" stroke="${pal.c4}" stroke-width="${f2(sw * 0.08)}" opacity="0.7"/>`);
  }
}

function drawGingham(pat, pal, rng, sh, bgOn, out, withHearts) {
  const m = Math.max(2, Math.round(pat.count) || 6);
  const w = T / m;
  for (let i = 0; i < m; i++) {
    out.push(`<rect x="${f2(i * w + w * 0.25)}" y="0" width="${f2(w * 0.5)}" height="${T}" fill="${pal.c1}" opacity="0.55"/>`);
    out.push(`<rect x="0" y="${f2(i * w + w * 0.25)}" width="${T}" height="${f2(w * 0.5)}" fill="${pal.c3}" opacity="0.5"/>`);
    out.push(`<rect x="${f2(i * w + w * 0.25)}" y="${f2(i * w + w * 0.25)}" width="${f2(w * 0.5)}" height="${f2(w * 0.5)}" fill="${pal.c2}" opacity="0.55"/>`);
  }
  if (withHearts) {
    const n = 2 * m;
    const s = T / n;
    out.length = Math.max(0, out.length); // keep bands, add hearts on top
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      if ((i + j) % 2) continue;
      const cx = (i + 0.5) * s, cy = (j + 0.5) * s, S = s * 0.34;
      out.push(`<g transform="translate(${f2(cx)} ${f2(cy)})">${SHAPES.heart(S, pal.c4, pal.c3)}</g>`);
    }
  }
}

function drawPlaid(pat, pal, rng, sh, bgOn, out) {
  const m = Math.max(2, Math.round(pat.count) || 6);
  const w = T / m;
  for (let i = 0; i < m; i++) {
    out.push(`<rect x="${f2(i * w + w * 0.12)}" y="0" width="${f2(w * 0.62)}" height="${T}" fill="${pal.c1}" opacity="${i % 2 ? 0.4 : 0.62}"/>`);
    out.push(`<rect x="0" y="${f2(i * w + w * 0.12)}" width="${T}" height="${f2(w * 0.62)}" fill="${pal.c2}" opacity="${i % 2 ? 0.4 : 0.62}"/>`);
    out.push(`<rect x="${f2(i * w + w * 0.84)}" y="0" width="${f2(w * 0.06)}" height="${T}" fill="${pal.c3}"/>`);
    out.push(`<rect x="${f2(i * w + w * 0.02)}" y="0" width="${f2(w * 0.035)}" height="${T}" fill="${pal.c4}" opacity="0.85"/>`);
    out.push(`<rect x="0" y="${f2(i * w + w * 0.84)}" width="${T}" height="${f2(w * 0.06)}" fill="${pal.c3}"/>`);
    out.push(`<rect x="0" y="${f2(i * w + w * 0.02)}" width="${T}" height="${f2(w * 0.035)}" fill="${pal.c4}" opacity="0.85"/>`);
  }
}

function drawChevron(pat, pal, rng, sh, bgOn, out) {
  let m = Math.max(2, Math.round(pat.count) || 6);
  m += m % 2;
  const wb = T / m;
  const cols = [pal.c1, pal.c3, pal.c2, pal.c4];
  for (let i = 0; i < m; i++) {
    const x0 = i * wb, col = cols[(i + sh) % 2 === 0 ? (i + sh) % cols.length : ((i + sh + 1) % cols.length)];
    out.push(`<path d="M ${f2(x0)} 0 L ${f2(x0 + wb)} 0 L ${f2(x0 + 2 * wb)} ${f2(T / 2)} L ${f2(x0 + wb)} ${T} L ${f2(x0)} ${T} L ${f2(x0 + wb)} ${f2(T / 2)} Z" fill="${col}"/>`);
    out.push(`<path d="M ${f2(x0 + wb * 0.5)} 0 L ${f2(x0 + wb * 0.62)} 0 L ${f2(x0 + wb * 1.62)} ${f2(T / 2)} L ${f2(x0 + wb * 1.5)} ${f2(T / 2)} Z" fill="${pal.c4}" opacity="0.22"/>`);
  }
}

function drawChecker(pat, pal, rng, sh, bgOn, out, wrap) {
  let m = Math.max(2, Math.round(pat.count) || 6);
  m += m % 2;
  const s = T / m;
  for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) {
    const even = (i + j + sh) % 2 === 0;
    out.push(`<rect x="${f2(i * s)}" y="${f2(j * s)}" width="${f2(s + 0.6)}" height="${f2(s + 0.6)}" fill="${even ? pal.c1 : pal.c3}"/>`);
    const r = s * 0.16;
    wrap((i + 0.5) * s, (j + 0.5) * s, r, r, (px, py) => out.push(`<circle cx="${f2(px)}" cy="${f2(py)}" r="${f2(r)}" fill="${even ? pal.c4 : pal.c2}"/>`));
  }
}

function drawArgyle(pat, pal, rng, sh, bgOn, out, wrap) {
  const n = clamp(Math.round(pat.count) || 6, 2, 12);
  const s = T / n;
  const w = s * 0.5, h = s * 0.72;
  for (let j = -1; j <= n; j++) for (let i = -1; i <= n; i++) {
    const cx = i * w, cy = j * h + ((i % 2) ? h / 2 : 0);
    const col = [pal.c1, pal.c3, pal.c2][(((i + 2 * j + sh) % 3) + 3) % 3];
    wrap(cx, cy, w, h, (px, py) => {
      out.push(`<path d="M ${f2(px)} ${f2(py - h)} L ${f2(px + w)} ${f2(py)} L ${f2(px)} ${f2(py + h)} L ${f2(px - w)} ${f2(py)} Z" fill="${col}"/>`);
      out.push(`<path d="M ${f2(px)} ${f2(py - h)} L ${f2(px + w)} ${f2(py)} L ${f2(px)} ${f2(py + h)} L ${f2(px - w)} ${f2(py)} Z" fill="none" stroke="${pal.c4}" stroke-width="${f2(s * 0.03)}" opacity="0.8"/>`);
      out.push(`<line x1="${f2(px - w)}" y1="${f2(py)}" x2="${f2(px + w)}" y2="${f2(py)}" stroke="${pal.c4}" stroke-width="${f2(s * 0.025)}" opacity="0.6"/>`);
    });
  }
}

function drawShippo(pat, pal, rng, sh, bgOn, out, wrap) {
  const n = clamp(Math.round(pat.count) || 6, 2, 12);
  const s = T / n;
  const r = s * 0.71;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const col = [pal.c1, pal.c3, pal.c2][(i + j + sh) % 3];
    wrap(i * s, j * s, r, r, (px, py) => {
      out.push(`<circle cx="${f2(px)}" cy="${f2(py)}" r="${f2(r)}" fill="none" stroke="${col}" stroke-width="${f2(s * 0.16)}"/>`);
      out.push(`<circle cx="${f2(px)}" cy="${f2(py)}" r="${f2(r * 0.62)}" fill="none" stroke="${pal.c4}" stroke-width="${f2(s * 0.05)}" opacity="0.8"/>`);
    });
    const cr = s * 0.13;
    wrap((i + 0.5) * s, (j + 0.5) * s, cr, cr, (px, py) => out.push(`<circle cx="${f2(px)}" cy="${f2(py)}" r="${f2(cr)}" fill="${pal.c4}"/>`));
  }
}

function drawScales(pat, pal, rng, sh, bgOn, out, wrap) {
  const n = clamp(Math.round(pat.count) || 6, 3, 12);
  const cols = Math.max(2, n);
  const r = Math.max(18, T / cols / 2);
  const rows = Math.max(2, Math.round(T / (r * 0.9)));
  const h = T / rows;
  for (let j = 0; j < rows; j++) {
    const off = (j % 2) * r;
    for (let i = -1; i <= cols; i++) {
      const cx = i * 2 * r + off + r, cy = j * h + h;
      const col = [pal.c1, pal.c3, pal.c2][(((i + j + sh) % 3) + 3) % 3];
      wrap(cx, cy, r, r, (px, py) => {
        out.push(`<path d="M ${f2(px - r)} ${f2(py)} A ${f2(r)} ${f2(r)} 0 0 1 ${f2(px + r)} ${f2(py)} Z" fill="${col}"/>`);
        out.push(`<path d="M ${f2(px - r * 0.66)} ${f2(py)} A ${f2(r * 0.66)} ${f2(r * 0.66)} 0 0 1 ${f2(px + r * 0.66)} ${f2(py)}" fill="none" stroke="${pal.c4}" stroke-width="${f2(r * 0.08)}" opacity="0.75"/>`);
        out.push(`<path d="M ${f2(px - r * 0.34)} ${f2(py)} A ${f2(r * 0.34)} ${f2(r * 0.34)} 0 0 1 ${f2(px + r * 0.34)} ${f2(py)}" fill="none" stroke="${pal.c4}" stroke-width="${f2(r * 0.07)}" opacity="0.55"/>`);
      });
    }
  }
}

function drawQuatrefoil(pat, pal, rng, sh, bgOn, out, wrap) {
  const n = clamp(Math.round(pat.count) || 6, 2, 14);
  const s = T / n;
  const S = Math.min(s * 0.46 * clamp(Number(pat.scale) || 1, 0.45, 1.6), s * 0.6);
  const cols = [pal.c1, pal.c3, pal.c2];
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const cx = (i + 0.5) * s, cy = (j + 0.5) * s;
    const col = cols[(i + j + sh) % cols.length], acc = cols[(i + j + sh + 1) % cols.length];
    const body = SHAPES.quatrefoil(S, col, acc);
    wrap(cx, cy, S * 1.3, S * 1.3, (px, py) => out.push(`<g transform="translate(${f2(px)} ${f2(py)})">${body}</g>`));
    const dr = s * 0.06;
    wrap(i * s, j * s, dr, dr, (px, py) => out.push(`<circle cx="${f2(px)}" cy="${f2(py)}" r="${f2(dr)}" fill="${pal.c4}"/>`));
  }
}

function drawOgee(pat, pal, rng, sh, bgOn, out) {
  const k = Math.max(2, Math.round(pat.count) || 6);
  const w = T / k;
  const A = w * 0.34;
  const N = 60;
  for (let dir = 0; dir < 2; dir++) {
    for (let i = 0; i <= k; i++) {
      const col = [pal.c1, pal.c3, pal.c2][(i + dir + sh) % 3];
      let d = '';
      for (let t = 0; t <= N; t++) {
        const y = (t / N) * T;
        const x = i * w + A * Math.sin((2 * Math.PI * y * k) / T + (dir ? Math.PI : 0));
        d += (t ? 'L' : 'M') + ` ${f2(x)} ${f2(y)} `;
      }
      out.push(`<path d="${d}" fill="none" stroke="${col}" stroke-width="${f2(w * (dir ? 0.14 : 0.1))}" stroke-linecap="round"/>`);
    }
  }
  for (let j = 0; j < k; j++) for (let i = 0; i < k; i++) {
    const cx = (i + 0.5) * w, cy = (j + 0.5) * w, r = w * 0.12;
    out.push(`<circle cx="${f2(cx)}" cy="${f2(cy)}" r="${f2(r)}" fill="${pal.c4}"/>`);
    out.push(`<circle cx="${f2(cx)}" cy="${f2(cy)}" r="${f2(r * 0.5)}" fill="${pal.c3}"/>`);
  }
}

function drawTriangleLattice(pat, pal, rng, sh, bgOn, out) {
  const n = Math.max(2, Math.round(pat.count) || 6);
  const s = T / n;
  const cols = [pal.c1, pal.c2, pal.c3, pal.c4];
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = i * s, y = j * s;
    const cA = cols[(i + j + sh) % 4], cB = cols[(i + j + sh + 1) % 4], cC = cols[(i + j + sh + 2) % 4];
    const flip = (i + j) % 2 === 0;
    out.push(`<path d="M ${f2(x)} ${f2(y)} L ${f2(x + s)} ${f2(y)} L ${f2(x)} ${f2(y + s)} Z" fill="${flip ? cA : cB}"/>`);
    out.push(`<path d="M ${f2(x + s)} ${f2(y)} L ${f2(x + s)} ${f2(y + s)} L ${f2(x)} ${f2(y + s)} Z" fill="${flip ? cB : cA}"/>`);
    out.push(`<path d="M ${f2(x)} ${f2(y + s)} L ${f2(x + s)} ${f2(y)} L ${f2(x + s * 0.5)} ${f2(y + s * 0.5)} Z" fill="${cC}" opacity="0.9"/>`);
    out.push(`<line x1="${f2(x)}" y1="${f2(y)}" x2="${f2(x + s)}" y2="${f2(y + s)}" stroke="${pal.c4}" stroke-width="${f2(Math.max(1.5, s * 0.03))}" opacity="0.6"/>`);
  }
}

function drawMosaic(pat, pal, rng, sh, bgOn, out) {
  let n = Math.max(2, Math.round(pat.count) || 6);
  const s = T / n;
  const cols = [pal.c1, pal.c2, pal.c3, pal.c4];
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = i * s, y = j * s, k = (i + j * 2 + sh) % 4;
    out.push(`<path d="M ${f2(x)} ${f2(y)} L ${f2(x + s)} ${f2(y)} L ${f2(x)} ${f2(y + s)} Z" fill="${cols[k]}"/>`);
    out.push(`<path d="M ${f2(x + s)} ${f2(y)} L ${f2(x + s)} ${f2(y + s)} L ${f2(x)} ${f2(y + s)} Z" fill="${cols[(k + 1) % 4]}"/>`);
    const q = s * 0.5, r = s * 0.22;
    out.push(`${k % 2 ? `<rect` : `<circle`} ${k % 2 ? `x="${f2(x + s * 0.28)}" y="${f2(y + s * 0.28)}" width="${f2(s * 0.44)}" height="${f2(s * 0.44)}" rx="${f2(s * 0.08)}"` : `cx="${f2(x + q)}" cy="${f2(y + q)}" r="${f2(r * 1.1)}"`} fill="${cols[(k + 2) % 4]}" opacity="0.92"/>`);
  }
}

function drawHalftone(pat, pal, rng, sh, bgOn, out, wrap) {
  const n = clamp(Math.round(pat.count) || 6, 3, 16);
  const s = T / n;
  const cols = [pal.c1, pal.c3, pal.c2];
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const wv = 0.5 + 0.5 * Math.sin(2 * Math.PI * (i * 2 + j * 3) / n + sh);
    const r = Math.min(s * 0.46 * clamp(Number(pat.scale) || 1, 0.45, 1.6), s * 0.48) * (0.22 + 0.78 * wv);
    const col = cols[Math.floor(wv * 2.99)];
    wrap((i + 0.5) * s, (j + 0.5) * s, r, r, (px, py) => out.push(`<circle cx="${f2(px)}" cy="${f2(py)}" r="${f2(r)}" fill="${col}"/>`));
  }
}

function drawSwirl(pat, pal, rng, sh, bgOn, out, wrap) {
  const n = clamp(Math.round(pat.count) || 6, 2, 10);
  const s = T / n;
  const cols = [pal.c1, pal.c3, pal.c2];
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const col = cols[(i + j + sh) % 3];
    const rot = rng() * 360;
    const R = s * 0.46 * clamp(Number(pat.scale) || 1, 0.45, 1.6);
    let d = '';
    const turns = 2.4, N = 44;
    for (let t = 0; t <= N; t++) {
      const a = (t / N) * turns * Math.PI * 2, r = (t / N) * R;
      d += (t ? 'L' : 'M') + ` ${f2(Math.cos(a) * r)} ${f2(Math.sin(a) * r)} `;
    }
    wrap((i + 0.5) * s, (j + 0.5) * s, R, R, (px, py) => out.push(`<path d="${d}" transform="translate(${f2(px)} ${f2(py)}) rotate(${f2(rot)})" fill="none" stroke="${col}" stroke-width="${f2(Math.max(2, R * 0.11))}" stroke-linecap="round"/>`));
  }
}

function drawOpArt(pat, pal, rng, sh, bgOn, out, wrap) {
  const n = clamp(Math.round(pat.count) || 6, 2, 10);
  const s = T / n;
  const cols = [pal.c1, pal.c3, pal.c2, pal.c4];
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const R = s * 0.5 * clamp(Number(pat.scale) || 1, 0.45, 1.6);
    for (let k = 0; k < 5; k++) {
      const r = R * (1 - k * 0.2);
      const col = cols[(k + i + j + sh) % cols.length];
      wrap((i + 0.5) * s, (j + 0.5) * s, R, R, (px, py) => out.push(`<circle cx="${f2(px)}" cy="${f2(py)}" r="${f2(r)}" fill="none" stroke="${col}" stroke-width="${f2(R * 0.13)}"/>`));
    }
  }
}

function drawMedallion(pat, pal, rng, sh, bgOn, out, wrap) {
  const n = clamp(Math.round(pat.count) || 6, 2, 8);
  const s = T / n;
  const cols = [pal.c1, pal.c3, pal.c2];
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const cx = (i + 0.5) * s, cy = (j + 0.5) * s;
    const R = Math.min(s * 0.5 * clamp(Number(pat.scale) || 1, 0.45, 1.6), s * 0.6);
    const col = cols[(i + j + sh) % 3], acc = cols[(i + j + sh + 1) % 3];
    wrap(cx, cy, R * 1.3, R * 1.3, (px, py) => {
      let svg = `<circle cx="${f2(px)}" cy="${f2(py)}" r="${f2(R)}" fill="${pal.bg}" opacity="${bgOn ? '0.0' : '0'}"/>`;
      svg += `<circle cx="${f2(px)}" cy="${f2(py)}" r="${f2(R)}" fill="none" stroke="${col}" stroke-width="${f2(R * 0.1)}"/>`;
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2, rr = R * 0.56;
        svg += `<ellipse cx="${f2(px + Math.cos(a) * rr)}" cy="${f2(py + Math.sin(a) * rr)}" rx="${f2(R * 0.3)}" ry="${f2(R * 0.14)}" transform="rotate(${f2(a * 180 / Math.PI)} ${f2(px + Math.cos(a) * rr)} ${f2(py + Math.sin(a) * rr)})" fill="${col}"/>`;
      }
      svg += `<circle cx="${f2(px)}" cy="${f2(py)}" r="${f2(R * 0.3)}" fill="${acc}"/>`;
      return out.push(svg);
    });
    const dr = s * 0.07;
    wrap(i * s, j * s, dr, dr, (px, py) => out.push(`<circle cx="${f2(px)}" cy="${f2(py)}" r="${f2(dr)}" fill="${acc}"/><circle cx="${f2(px)}" cy="${f2(py)}" r="${f2(dr * 0.45)}" fill="${pal.c4}"/>`));
  }
}

function drawMandala(pat, pal, rng, sh, bgOn, out, wrap) {
  const cols = [pal.c1, pal.c3, pal.c2, pal.c4];
  const R = T * 0.46;
  const rings = 3;
  for (let ring = 0; ring < rings; ring++) {
    const rr = R * (1 - ring * 0.26);
    const k = 12 + ring * 6 + (Math.round(pat.count) || 6);
    const col = cols[(ring + sh) % cols.length], acc = cols[(ring + sh + 1) % cols.length];
    for (let i = 0; i < k; i++) {
      const a = (i / k) * Math.PI * 2 + ring * 0.2;
      const x = 500 + Math.cos(a) * rr * 0.78, y = 500 + Math.sin(a) * rr * 0.78;
      wrap(x, y, rr * 0.3, rr * 0.3, (px, py) => {
        out.push(`<ellipse cx="${f2(px)}" cy="${f2(py)}" rx="${f2(rr * 0.24)}" ry="${f2(rr * 0.1)}" fill="${ring % 2 ? acc : col}" transform="rotate(${f2(a * 180 / Math.PI)} ${f2(px)} ${f2(py)})"/>`);
      });
    }
    wrap(500, 500, rr, rr, (px, py) => out.push(`<circle cx="${f2(px)}" cy="${f2(py)}" r="${f2(rr)}" fill="none" stroke="${acc}" stroke-width="${f2(R * 0.022)}"/>`));
    wrap(500, 500, rr * 0.3, rr * 0.3, (px, py) => out.push(`<circle cx="${f2(px)}" cy="${f2(py)}" r="${f2(rr * 0.28)}" fill="${ring % 2 ? col : acc}"/>`));
  }
  wrap(500, 500, R * 0.2, R * 0.2, (px, py) => out.push(`<circle cx="${f2(px)}" cy="${f2(py)}" r="${f2(R * 0.16)}" fill="${pal.c4}"/>`));
}

function drawSunTile(pat, pal, rng, sh, bgOn, out, wrap) {
  const n = clamp(Math.round(pat.count) || 6, 2, 10);
  const s = T / n;
  const cols = [pal.c1, pal.c3, pal.c2, pal.c4];
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const cx = (i + 0.5) * s, cy = (j + 0.5) * s;
    const R = s * 0.48 * clamp(Number(pat.scale) || 1, 0.45, 1.6);
    const cA = cols[(i + j + sh) % 4], cB = cols[(i + j + sh + 2) % 4];
    wrap(cx, cy, R, R, (px, py) => {
      out.push(`<circle cx="${f2(px)}" cy="${f2(py)}" r="${f2(R)}" fill="${cB}" opacity="0.9"/>`);
      for (let k = 0; k < 10; k++) {
        const a0 = (k / 10) * Math.PI * 2, a1 = ((k + 0.7) / 10) * Math.PI * 2;
        out.push(`<path d="M ${f2(px)} ${f2(py)} L ${f2(px + Math.cos(a0) * R)} ${f2(py + Math.sin(a0) * R)} A ${f2(R)} ${f2(R)} 0 0 1 ${f2(px + Math.cos(a1) * R)} ${f2(py + Math.sin(a1) * R)} Z" fill="${cA}" opacity="0.82" transform="rotate(${f2((i + j) * 17)} ${f2(px)} ${f2(py)})"/>`);
      }
      out.push(`<circle cx="${f2(px)}" cy="${f2(py)}" r="${f2(R * 0.32)}" fill="${pal.c4}"/>`);
    });
  }
}

function drawHoneycomb(pat, pal, rng, sh, bgOn, out, wrap) {
  const n = clamp(Math.round(pat.count) || 6, 2, 10);
  const s = T / n;
  const cols = [pal.c1, pal.c3, pal.c2];
  const hex = (R) => {
    let d = '';
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
      d += (i ? 'L' : 'M') + ` ${f2(Math.cos(a) * R)} ${f2(Math.sin(a) * R)} `;
    }
    return d + 'Z';
  };
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const off = (j % 2) * s * 0.5;
    const wrapX = (i * s + off) % T;
    const R = s * 0.46 * clamp(Number(pat.scale) || 1, 0.45, 1.6);
    const col = cols[(i + j + sh) % 3];
    wrap(wrapX, (j + 0.5) * s, R, R, (px, py) => {
      out.push(`<path d="${hex(R)}" transform="translate(${f2(px)} ${f2(py)})" fill="${col}"/>`);
      out.push(`<path d="${hex(R * 0.56)}" transform="translate(${f2(px)} ${f2(py)})" fill="${pal.c4}" opacity="0.85"/>`);
    });
  }
}

// ---------------------------------------------------------------------------
// Registry
// ---------------------------------------------------------------------------
const G = {
  geo: 'Geometric', floral: 'Floral', retro: 'Retro', kids: 'Kids', love: 'Love',
  fruit: 'Fruit', winter: 'Winter & Christmas', jp: 'Japanese', orn: 'Ornament & Folk',
  fun: 'Nature & Fun', spooky: 'Spooky & Nautical',
};

export const TILE_TYPES = [
  // Geometric
  { id: 'stripesV', label: 'Vertical stripes', group: G.geo },
  { id: 'stripesH', label: 'Horizontal stripes', group: G.geo },
  { id: 'stripesD', label: 'Diagonal stripes', group: G.geo },
  { id: 'gingham', label: 'Gingham check', group: G.geo },
  { id: 'plaid', label: 'Plaid / tartan', group: G.geo },
  { id: 'chevron', label: 'Zigzag chevron', group: G.geo },
  { id: 'checker', label: 'Checker dots', group: G.geo },
  { id: 'argyle', label: 'Argyle diamonds', group: G.geo },
  { id: 'quatrefoil', label: 'Quatrefoil tiles', group: G.geo },
  { id: 'shippo', label: 'Shippo rings', group: G.geo },
  { id: 'honeycomb', label: 'Honeycomb tiles', group: G.geo },
  { id: 'mosaic', label: 'Mosaic tiles', group: G.geo },
  { id: 'halftone', label: 'Halftone dots wave', group: G.geo },
  { id: 'opArt', label: 'Op-art rings', group: G.geo },
  { id: 'swirl', label: 'Swirl tiles', group: G.geo },
  { id: 'sunTile', label: 'Sunburst tiles', group: G.geo },
  // Floral
  { id: 'flowerToss', label: 'Flower toss', group: G.floral },
  { id: 'daisyToss', label: 'Daisy toss', group: G.floral },
  { id: 'dotFlower', label: 'Dot flower tiles', group: G.floral },
  { id: 'sprigToss', label: 'Leaf sprig toss', group: G.floral },
  { id: 'leafToss', label: 'Leaf toss', group: G.floral },
  { id: 'flowerGingham', label: 'Flowers on gingham', group: G.floral },
  // Retro
  { id: 'retroDaisy', label: 'Groovy daisies', group: G.retro },
  { id: 'atomicStar', label: 'Atomic stars', group: G.retro },
  { id: 'sparkleToss', label: 'Mid-century sparkles', group: G.retro },
  { id: 'flowerPlaid', label: 'Flowers on plaid', group: G.retro },
  // Kids
  { id: 'smileyToss', label: 'Smiley toss', group: G.kids },
  { id: 'balloonToss', label: 'Balloon toss', group: G.kids },
  { id: 'cloudToss', label: 'Cloud toss', group: G.kids },
  { id: 'butterflyToss', label: 'Butterfly toss', group: G.kids },
  // Love
  { id: 'heartToss', label: 'Heart toss', group: G.love },
  { id: 'heartGingham', label: 'Hearts on gingham', group: G.love },
  { id: 'bowToss', label: 'Bows toss', group: G.love },
  { id: 'heartPlaid', label: 'Hearts on plaid', group: G.love },
  // Fruit
  { id: 'strawberryToss', label: 'Strawberry toss', group: G.fruit },
  { id: 'lemonToss', label: 'Lemon toss', group: G.fruit },
  { id: 'cherryToss', label: 'Cherry toss', group: G.fruit },
  { id: 'melonToss', label: 'Watermelon toss', group: G.fruit },
  { id: 'pineappleToss', label: 'Pineapple toss', group: G.fruit },
  { id: 'orangeToss', label: 'Orange slice toss', group: G.fruit },
  { id: 'appleToss', label: 'Apple toss', group: G.fruit },
  // Winter & Christmas
  { id: 'snowToss', label: 'Snowflake toss', group: G.winter },
  { id: 'snowmanToss', label: 'Snowman toss', group: G.winter },
  { id: 'treeToss', label: 'Pine tree toss', group: G.winter },
  { id: 'hollyToss', label: 'Holly berry toss', group: G.winter },
  { id: 'giftToss', label: 'Gift box toss', group: G.winter },
  { id: 'ornamentToss', label: 'Bauble ornament toss', group: G.winter },
  { id: 'caneToss', label: 'Candy cane toss', group: G.winter },
  { id: 'bellToss', label: 'Bell toss', group: G.winter },
  { id: 'dropToss', label: 'Raindrop toss', group: G.winter },
  // Japanese
  { id: 'scales', label: 'Seigaiha wave scales', group: G.jp },
  { id: 'triangleLattice', label: 'Asanoha star lattice', group: G.jp },
  { id: 'ogee', label: 'Ogee wave lattice', group: G.jp },
  { id: 'moonToss', label: 'Moon and stars toss', group: G.jp },
  // Ornament & folk
  { id: 'medallion', label: 'Medallion rosettes', group: G.orn },
  { id: 'mandala', label: 'Mandala tile', group: G.orn },
  { id: 'diamondToss', label: 'Diamond tile toss', group: G.orn },
  { id: 'cloverToss', label: 'Lucky clover toss', group: G.orn },
  // Nature & fun
  { id: 'sunToss', label: 'Sun toss', group: G.fun },
  { id: 'shellToss', label: 'Seashell toss', group: G.fun },
  { id: 'fishToss', label: 'Fish toss', group: G.fun },
  { id: 'leafFunToss', label: 'Leaf toss (fun)', group: G.fun },
  { id: 'umbrellaToss', label: 'Umbrella toss', group: G.fun },
  { id: 'mushroomToss', label: 'Mushroom toss', group: G.fun },
  { id: 'pawToss', label: 'Paw print toss', group: G.fun },
  { id: 'noteToss', label: 'Music note toss', group: G.fun },
  // Spooky & nautical
  { id: 'skullToss', label: 'Skull toss', group: G.spooky },
  { id: 'batToss', label: 'Bat toss', group: G.spooky },
  { id: 'anchorToss', label: 'Anchor toss', group: G.spooky },
  { id: 'webToss', label: 'Spiderweb tiles', group: G.spooky },
];

export const TILE_DRAWERS = {
  stripesV: (pat, pal, rng, sh, bgOn, out) => drawStripes(pat, pal, rng, sh, bgOn, out, 'vertical'),
  stripesH: (pat, pal, rng, sh, bgOn, out) => drawStripes(pat, pal, rng, sh, bgOn, out, 'horizontal'),
  stripesD: (pat, pal, rng, sh, bgOn, out) => drawStripes(pat, pal, rng, sh, bgOn, out, 'diagonal'),
  gingham: (pat, pal, rng, sh, bgOn, out) => drawGingham(pat, pal, rng, sh, bgOn, out, false),
  plaid: (pat, pal, rng, sh, bgOn, out) => drawPlaid(pat, pal, rng, sh, bgOn, out),
  chevron: (pat, pal, rng, sh, bgOn, out) => drawChevron(pat, pal, rng, sh, bgOn, out),
  checker: drawChecker,
  argyle: drawArgyle,
  quatrefoil: drawQuatrefoil,
  shippo: drawShippo,
  scales: drawScales,
  ogee: drawOgee,
  triangleLattice: drawTriangleLattice,
  mosaic: drawMosaic,
  halftone: drawHalftone,
  swirl: drawSwirl,
  opArt: drawOpArt,
  medallion: drawMedallion,
  mandala: drawMandala,
  sunTile: drawSunTile,
  honeycomb: drawHoneycomb,

  flowerToss: toss('flower', { size: 0.4, rot: 1 }),
  daisyToss: toss('daisy', { size: 0.42, rot: 1 }),
  dotFlower: toss('dotflower', { size: 0.4 }),
  sprigToss: toss('sprig', { size: 0.38, rot: 3 }),
  leafToss: toss('leaf', { size: 0.36, rot: 1 }),
  retroDaisy: toss('daisy', { size: 0.44, rot: 2 }),
  atomicStar: toss('sparkle', { size: 0.38, rot: 2 }),
  sparkleToss: toss('star', { size: 0.34, rot: 1 }),
  smileyToss: toss('smiley', { size: 0.38, rot: 3 }),
  balloonToss: toss('balloon', { size: 0.38, rot: 3 }),
  cloudToss: toss('cloud', { size: 0.42 }),
  butterflyToss: toss('butterfly', { size: 0.38, rot: 3 }),
  heartToss: toss('heart', { size: 0.34, rot: 3 }),
  bowToss: toss('bow', { size: 0.36, rot: 3 }),
  strawberryToss: toss('strawberry', { size: 0.36, rot: 3 }),
  lemonToss: toss('lemon', { size: 0.38, rot: 1 }),
  cherryToss: toss('cherry', { size: 0.36, rot: 3 }),
  melonToss: toss('melon', { size: 0.36, rot: 3 }),
  pineappleToss: toss('pineapple', { size: 0.38, rot: 3 }),
  orangeToss: toss('orange', { size: 0.36, rot: 1 }),
  appleToss: toss('apple', { size: 0.36, rot: 3 }),
  snowToss: toss('snow', { size: 0.4, rot: 1 }),
  snowmanToss: toss('snowman', { size: 0.4 }),
  treeToss: toss('tree', { size: 0.4 }),
  hollyToss: toss('holly', { size: 0.38, rot: 3 }),
  giftToss: toss('gift', { size: 0.38, rot: 3 }),
  ornamentToss: toss('ornament', { size: 0.36 }),
  caneToss: toss('cane', { size: 0.4, rot: 3 }),
  bellToss: toss('bell', { size: 0.38, rot: 3 }),
  dropToss: toss('drop', { size: 0.34, rot: 3 }),
  moonToss: toss('moon', { size: 0.4 }),
  diamondToss: toss('diamond', { size: 0.32 }),
  cloverToss: toss('clover', { size: 0.36, rot: 1 }),
  sunToss: toss('sun', { size: 0.38, rot: 1 }),
  shellToss: toss('shell', { size: 0.38, rot: 3 }),
  fishToss: toss('fish', { size: 0.4, rot: 3 }),
  leafFunToss: toss('leaf', { size: 0.36, rot: 1 }),
  umbrellaToss: toss('umbrella', { size: 0.38, rot: 3 }),
  mushroomToss: toss('mushroom', { size: 0.36 }),
  pawToss: toss('paw', { size: 0.36, rot: 3 }),
  noteToss: toss('note', { size: 0.38, rot: 3 }),
  skullToss: toss('skull', { size: 0.36, rot: 3 }),
  batToss: toss('bat', { size: 0.4, rot: 3 }),
  anchorToss: toss('anchor', { size: 0.38, rot: 3 }),
  webToss: (pat, pal, rng, sh, bgOn, out, wrap) => {
    const n = clamp(Math.round(pat.count) || 6, 2, 8);
    const s = T / n;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const cx = (i + 0.5) * s + (j % 2 ? s * 0.5 : 0), cy = (j + 0.5) * s;
      const R = s * 0.5 * clamp(Number(pat.scale) || 1, 0.45, 1.6);
      const col = [pal.c1, pal.c3, pal.c2][(i + j + sh) % 3];
      wrap(cx, cy, R, R, (px, py) => {
        let d = '';
        for (let k = 0; k < 8; k++) d += `M ${f2(px)} ${f2(py)} L ${f2(px + Math.cos(k * Math.PI / 4) * R)} ${f2(py + Math.sin(k * Math.PI / 4) * R)} `;
        for (let ring = 1; ring <= 3; ring++) {
          const rr = R * ring / 3.2;
          for (let k = 0; k < 8; k++) {
            const a0 = k * Math.PI / 4, a1 = (k + 1) * Math.PI / 4;
            d += `M ${f2(px + Math.cos(a0) * rr)} ${f2(py + Math.sin(a0) * rr)} Q ${f2(px + Math.cos((a0 + a1) / 2) * rr * 0.82)} ${f2(py + Math.sin((a0 + a1) / 2) * rr * 0.82)} ${f2(px + Math.cos(a1) * rr)} ${f2(py + Math.sin(a1) * rr)} `;
          }
        }
        out.push(`<path d="${d}" fill="none" stroke="${col}" stroke-width="${f2(Math.max(2, R * 0.055))}" stroke-linecap="round"/>`);
      });
    }
  },
  // Combo patterns: bands first, then a tossed motif on top.
  flowerGingham: (pat, pal, rng, sh, bgOn, out, wrap) => {
    drawGingham(pat, pal, rng, sh, bgOn, out, false);
    drawToss({ ...pat, count: Math.max(3, Math.round(pat.count * 1.4)) }, pal, rng, sh, bgOn, out, wrap, SHAPES.daisy, { size: 0.26, rot: 1, dots: false });
  },
  flowerPlaid: (pat, pal, rng, sh, bgOn, out, wrap) => {
    drawPlaid(pat, pal, rng, sh, bgOn, out);
    drawToss({ ...pat, count: Math.max(3, Math.round(pat.count * 1.4)) }, pal, rng, sh, bgOn, out, wrap, SHAPES.flower, { size: 0.26, rot: 1, dots: false });
  },
  heartGingham: (pat, pal, rng, sh, bgOn, out) => drawGingham(pat, pal, rng, sh, bgOn, out, true),
  heartPlaid: (pat, pal, rng, sh, bgOn, out, wrap) => {
    drawPlaid(pat, pal, rng, sh, bgOn, out);
    drawToss({ ...pat, count: Math.max(3, Math.round(pat.count * 1.4)) }, pal, rng, sh, bgOn, out, wrap, SHAPES.heart, { size: 0.24, rot: 3, dots: false });
  },
};
