// Image match engine.
// Draws each poster recipe with the preset colours and layout at a small size,
// compares the result with the uploaded image, and ranks recipes by similarity.

import { generateSVG, STYLES } from './generate.js';

const COMPARE_W = 44;
const GRID = 12;

// Sobel edge strength for each pixel of an RGBA buffer, scaled to 0..1.
export function edgeMap(data, w, h) {
  const l = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) {
    const k = i * 4;
    l[i] = (0.2126 * data[k] + 0.7152 * data[k + 1] + 0.0722 * data[k + 2]) / 255;
  }
  const out = new Float32Array(w * h);
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      const gx = (l[i - w + 1] + 2 * l[i + 1] + l[i + w + 1]) - (l[i - w - 1] + 2 * l[i - 1] + l[i + w - 1]);
      const gy = (l[i + w - 1] + 2 * l[i + w] + l[i + w + 1]) - (l[i - w - 1] + 2 * l[i - w] + l[i - w + 1]);
      out[i] = Math.min(1, Math.hypot(gx, gy) / 4);
    }
  }
  return out;
}

// Soften an edge map with a 3x3 box blur, so small shifts do not count as a mismatch.
function smoothEdges(map, w, h) {
  const out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let s = 0, c = 0;
      for (let dy = -1; dy <= 1; dy++) {
        const yy = y + dy;
        if (yy < 0 || yy >= h) continue;
        for (let dx = -1; dx <= 1; dx++) {
          const xx = x + dx;
          if (xx < 0 || xx >= w) continue;
          s += map[yy * w + xx];
          c++;
        }
      }
      out[y * w + x] = s / c;
    }
  }
  return out;
}

// Similarity 0..1 between two RGBA buffers of the same size.
// Part 1: colour layout (average colour of small cells). Part 2: edge layout
// (Sobel edges, smoothed). Edges carry more weight, because they describe the
// shapes of the pattern.
export function similarity(a, b, w, h) {
  const gx = Math.min(GRID, w);
  const gy = Math.max(2, Math.round((GRID * h) / w));
  let colorSum = 0, cells = 0;
  for (let cy = 0; cy < gy; cy++) {
    const y0 = Math.floor((cy * h) / gy), y1 = Math.max(y0 + 1, Math.floor(((cy + 1) * h) / gy));
    for (let cx = 0; cx < gx; cx++) {
      const x0 = Math.floor((cx * w) / gx), x1 = Math.max(x0 + 1, Math.floor(((cx + 1) * w) / gx));
      let ar = 0, ag = 0, ab = 0, br = 0, bg = 0, bb = 0, cnt = 0;
      for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
        const k = (y * w + x) * 4;
        ar += a[k]; ag += a[k + 1]; ab += a[k + 2];
        br += b[k]; bg += b[k + 1]; bb += b[k + 2];
        cnt++;
      }
      const dr = (ar - br) / cnt, dg = (ag - bg) / cnt, db = (ab - bb) / cnt;
      colorSum += Math.min(1, Math.sqrt((2 * dr * dr + 4 * dg * dg + 3 * db * db) / 9) / 255);
      cells++;
    }
  }
  const colorSim = Math.max(0, 1 - colorSum / Math.max(1, cells));
  const ea = smoothEdges(edgeMap(a, w, h), w, h);
  const eb = smoothEdges(edgeMap(b, w, h), w, h);
  let diffSum = 0, magSum = 0;
  for (let i = 0; i < w * h; i++) {
    diffSum += Math.abs(ea[i] - eb[i]);
    magSum += ea[i] + eb[i];
  }
  const edgeSim = magSum > 1e-6 ? Math.max(0, 1 - diffSum / magSum) : 0.5;
  return Math.max(0, Math.min(1, 0.46 * colorSim + 0.54 * edgeSim));
}

// Fingerprint of an image: a small set of numbers that describe the pattern
// kind (not the exact picture). Two images of the same recipe kind get close
// fingerprints even when colours, seed or layout differ a little.
export function fingerprint(px, w, h) {
  const n = w * h;
  const clamp01 = (v) => Math.max(0, Math.min(1, v));
  const lum = new Float32Array(n);
  let sumSat = 0;
  for (let i = 0; i < n; i++) {
    const k = i * 4;
    const r = px[k], g = px[k + 1], b = px[k + 2];
    lum[i] = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
    sumSat += mx === 0 ? 0 : (mx - mn) / mx;
  }
  const E = new Float32Array(n);
  let sumE = 0, strong = 0, soft = 0, cx = 0, cy = 0, sumW = 0;
  const orient = new Float64Array(8);
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      const gx = (lum[i - w + 1] + 2 * lum[i + 1] + lum[i + w + 1]) - (lum[i - w - 1] + 2 * lum[i - 1] + lum[i + w - 1]);
      const gy = (lum[i + w - 1] + 2 * lum[i + w] + lum[i + w + 1]) - (lum[i - w - 1] + 2 * lum[i - w] + lum[i - w + 1]);
      const m = Math.min(1, Math.hypot(gx, gy) / 4);
      E[i] = m;
      sumE += m;
      if (m > 0.22) strong++;
      else if (m > 0.03) soft++;
      cx += x * m; cy += y * m; sumW += m;
      if (m > 0.05) {
        let a = Math.atan2(gy, gx);
        if (a < 0) a += Math.PI;
        orient[Math.min(7, Math.floor((a / Math.PI) * 8))] += m;
      }
    }
  }
  const meanE = sumE / n;
  // Edge energy near the border against edge energy everywhere: full-bleed or centred.
  let bSum = 0, bN = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (x < w * 0.12 || x >= w * 0.88 || y < h * 0.12 || y >= h * 0.88) {
      bSum += E[y * w + x];
      bN++;
    }
  }
  const borderRatio = clamp01((bSum / Math.max(1, bN)) / (meanE + 0.004) / 2.5);
  const oSum = orient.reduce((a, b) => a + b, 0) || 1;
  const orientArr = Array.from(orient, (v) => v / oSum);

  // Radial and angular edge profiles around the edge centroid.
  const gx0 = sumW > 1e-6 ? cx / sumW : w / 2;
  const gy0 = sumW > 1e-6 ? cy / sumW : h / 2;
  const RB = 6, AB = 12;
  const rad = new Float64Array(RB), radN = new Float64Array(RB);
  const ang = new Float64Array(AB), angN = new Float64Array(AB);
  const maxR = 0.72 * Math.min(w, h);
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const dx = x - gx0, dy = y - gy0;
    const d = Math.hypot(dx, dy);
    const m = E[y * w + x];
    if (d < maxR) {
      const rb = Math.min(RB - 1, Math.floor((d / maxR) * RB));
      rad[rb] += m;
      radN[rb]++;
    }
    let a = Math.atan2(dy, dx);
    if (a < 0) a += Math.PI * 2;
    const ab = Math.min(AB - 1, Math.floor((a / (Math.PI * 2)) * AB));
    ang[ab] += m;
    angN[ab]++;
  }
  const variation = (vals, counts) => {
    let s = 0, s2 = 0, c = 0;
    for (let i = 0; i < vals.length; i++) {
      if (!counts[i]) continue;
      const v = vals[i] / counts[i];
      s += v;
      s2 += v * v;
      c++;
    }
    if (!c) return 0;
    const mean = s / c;
    const sd = Math.sqrt(Math.max(0, s2 / c - mean * mean));
    return clamp01(sd / (mean + 0.004) / 2.2);
  };
  const radialVar = variation(rad, radN);
  const angularVar = variation(ang, angN);

  // Repeat period: strongest autocorrelation of luma at short lags in x or y.
  let mL = 0;
  for (let i = 0; i < n; i++) mL += lum[i];
  mL /= n;
  let varL = 0;
  for (let i = 0; i < n; i++) varL += (lum[i] - mL) * (lum[i] - mL);
  varL /= n;
  let period = 0;
  if (varL > 1e-5) {
    for (const dir of [0, 1]) {
      for (let lag = 2; lag <= 10; lag++) {
        const x0 = dir === 0 ? lag : 0, y0 = dir === 1 ? lag : 0;
        let s = 0, c = 0;
        for (let y = 0; y + y0 < h; y++) for (let x = 0; x + x0 < w; x += 2) {
          s += (lum[y * w + x] - mL) * (lum[(y + y0) * w + (x + x0)] - mL);
          c++;
        }
        const corr = c ? s / c / varL : 0;
        if (corr > period) period = corr;
      }
    }
  }
  return {
    meanE,
    strongFrac: strong / n,
    softFrac: soft / n,
    borderRatio,
    orient: orientArr,
    radialVar,
    angularVar,
    period: clamp01(period),
    sat: sumSat / n,
    smooth: clamp01(1 - meanE * 3),
  };
}

// Similarity 0..1 between two fingerprints.
export function featureSimilarity(A, B, weights) {
  const W = Object.assign({ edge: 0.2, border: 0.22, orient: 0.24, radial: 0.1, angular: 0.14, period: 0.1 }, weights || {});
  const ratio = (a, b) => Math.max(0, 1 - Math.abs(a - b) / (Math.max(a, b) + 1e-6));
  let tv = 0;
  for (let i = 0; i < 8; i++) tv += Math.abs(A.orient[i] - B.orient[i]);
  const orient = Math.max(0, 1 - tv / 2);
  const parts = {
    edge: ratio(A.meanE, B.meanE),
    border: ratio(A.borderRatio, B.borderRatio),
    orient,
    radial: ratio(A.radialVar, B.radialVar),
    angular: ratio(A.angularVar, B.angularVar),
    period: ratio(A.period, B.period),
  };
  let total = 0, wSum = 0;
  for (const k of Object.keys(W)) {
    total += W[k] * parts[k];
    wSum += W[k];
  }
  return wSum > 0 ? total / wSum : 0;
}

function loadSvgImage(svg) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('SVG render failed'));
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  });
}

// Draw an image on a canvas, cropped to fill it (keeps the centre).
function drawCover(ctx, img, w, h) {
  const sw = img.naturalWidth || img.width || w;
  const sh = img.naturalHeight || img.height || h;
  const sr = sw / sh, dr = w / h;
  let cw, ch, sx, sy;
  if (sr > dr) { ch = sh; cw = sh * dr; sx = (sw - cw) / 2; sy = 0; }
  else { cw = sw; ch = sw / dr; sx = 0; sy = (sh - ch) / 2; }
  ctx.drawImage(img, sx, sy, cw, ch, 0, 0, w, h);
}

// Small JPEG copy of the uploaded image for the side-by-side preview.
export function sourceThumbData(sourceImg, maxSide = 240) {
  const sw = sourceImg.naturalWidth || sourceImg.width;
  const sh = sourceImg.naturalHeight || sourceImg.height;
  const scale = Math.min(1, maxSide / Math.max(sw, sh));
  const w = Math.max(8, Math.round(sw * scale));
  const h = Math.max(8, Math.round(sh * scale));
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(sourceImg, 0, 0, w, h);
  return cv.toDataURL('image/jpeg', 0.85);
}

// Try every recipe. Returns [{ style, label, score }] from best to worst.
export async function matchRecipes(preset, sourceImg, opts = {}) {
  const w = COMPARE_W;
  const h = Math.max(16, Math.round((w * preset.height) / preset.width));
  const srcCv = document.createElement('canvas');
  srcCv.width = w;
  srcCv.height = h;
  const sctx = srcCv.getContext('2d', { willReadFrequently: true });
  drawCover(sctx, sourceImg, w, h);
  const srcPx = sctx.getImageData(0, 0, w, h).data;
  const srcFp = fingerprint(srcPx, w, h);

  const genCv = document.createElement('canvas');
  genCv.width = w;
  genCv.height = h;
  const gctx = genCv.getContext('2d', { willReadFrequently: true });
  const svgW = 180;
  const svgH = Math.max(60, Math.round((svgW * preset.height) / preset.width));

  const results = [];
  const total = STYLES.length;
  for (let i = 0; i < total; i++) {
    const s = STYLES[i];
    if (opts.onProgress) opts.onProgress(i, total, s.label);
    // Give the page a moment to repaint the progress text.
    await new Promise((r) => setTimeout(r, 0));
    try {
      const cand = { ...preset, style: s.id };
      const svg = generateSVG(cand, { width: svgW, height: svgH });
      const img = await loadSvgImage(svg);
      gctx.clearRect(0, 0, w, h);
      drawCover(gctx, img, w, h);
      const px = gctx.getImageData(0, 0, w, h).data;
      // Half picture match (colours and layout) + half pattern match (shape fingerprint).
      const pixel = similarity(srcPx, px, w, h);
      const shape = featureSimilarity(srcFp, fingerprint(px, w, h));
      results.push({ style: s.id, label: s.label, score: 0.4 * pixel + 0.6 * shape });
    } catch (err) {
      console.warn('Match failed for', s.id, err);
    }
  }
  if (opts.onProgress) opts.onProgress(total, total, '');
  results.sort((a, b) => b.score - a.score);
  return results;
}
