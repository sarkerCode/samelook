// Image analysis: palette, mood, layout heuristics and a style guess.
// Runs fully in the browser on a small downscaled copy of the image.

import {
  clamp, rgbToHex, rgbToHsl, hexToHsl, mix, lighten, darken, shiftHue,
  luminance, contrastRatio, colorDist, mulberry32,
} from './util.js';

const STYLE_GUESS_LABELS = {
  gradient: 'Gradient glow',
  waves: 'Layered waves',
  orbs: '3D orbs',
  mesh: 'Mesh gradient',
  geometric: 'Geometric shapes',
  stripes: 'Stripes',
  rings: 'Moire rings',
  noise: 'Grain texture',
};

export { STYLE_GUESS_LABELS };

export function analyzeImageData(imageData) {
  const { data, width: W, height: H } = imageData;
  const n = W * H;

  // ---------- 1. Pixel arrays and global stats ----------
  const R = new Uint8Array(n), G = new Uint8Array(n), B = new Uint8Array(n);
  const L = new Float32Array(n), Sat = new Float32Array(n);
  let sumL = 0, sumL2 = 0, sumSat = 0;

  for (let i = 0; i < n; i++) {
    const k = i * 4;
    const r = data[k], g = data[k + 1], b = data[k + 2];
    R[i] = r; G[i] = g; B[i] = b;
    const l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    L[i] = l;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
    const hl = (mx + mn) / 510;
    const s = mx === mn ? 0 : (hl > 0.5 ? (mx - mn) / (510 - mx - mn) : (mx - mn) / (mx + mn));
    Sat[i] = s;
    sumL += l; sumL2 += l * l; sumSat += s;
  }
  const meanL = sumL / n;
  const stdL = Math.sqrt(Math.max(0, sumL2 / n - meanL * meanL));
  const brightness = clamp(meanL / 255, 0, 1);
  const saturation = clamp(sumSat / n, 0, 1);
  const contrast = clamp(stdL / 72, 0, 1);

  // ---------- 2. Edges (Sobel on luma) ----------
  const mag = new Float32Array(n);
  let sumMag = 0, sumH = 0, sumV = 0, sumD = 0, sumA = 0, edgeCount = 0, strongEdges = 0, softEdges = 0;
  const rowEdge = new Float32Array(H);
  const colEdge = new Float32Array(W);
  const orientBins = new Float64Array(12);
  const ORIENT_MIN = 15;
  for (let y = 1; y < H - 1; y++) {
    let rowSum = 0;
    for (let x = 1; x < W - 1; x++) {
      const i = y * W + x;
      const gx = (L[i - W + 1] + 2 * L[i + 1] + L[i + W + 1]) - (L[i - W - 1] + 2 * L[i - 1] + L[i + W - 1]);
      const gy = (L[i + W - 1] + 2 * L[i + W] + L[i + W + 1]) - (L[i - W - 1] + 2 * L[i - W] + L[i - W + 1]);
      const m = Math.sqrt(gx * gx + gy * gy);
      mag[i] = m;
      rowSum += m;
      colEdge[x] += m;
      sumMag += m;
      sumH += Math.abs(gy);
      sumV += Math.abs(gx);
      sumA += Math.abs(gx) + Math.abs(gy);
      sumD += Math.max(Math.abs(gx + gy), Math.abs(gx - gy));
      edgeCount++;
      if (m > 45) strongEdges++;
      if (m > 3 && m < 30) softEdges++;
      if (m > ORIENT_MIN) {
        let a = Math.atan2(gy, gx);
        if (a < 0) a += Math.PI;
        const bin = Math.min(11, Math.floor((a / Math.PI) * 12));
        orientBins[bin] += m;
      }
    }
    rowEdge[y] = rowSum / Math.max(1, W - 2);
  }
  const meanMag = sumMag / Math.max(1, edgeCount);
  const edge = clamp(meanMag / 110, 0, 1);
  const edgeFrac = strongEdges / Math.max(1, edgeCount);
  const sharpDensity = clamp(edgeFrac / 0.35, 0, 1);
  const smoothFrac = clamp(softEdges / Math.max(1, edgeCount), 0, 1);
  const bias = (sumH - sumV) / (sumH + sumV + 1e-6); // + = horizontal bands, - = vertical bands
  const diagBias = (sumD - sumA) / (sumD + sumA + 1e-6);
  // How spread the edge directions are (0 = one direction only, 1 = all directions).
  let orientEntropy = 0;
  {
    const total = orientBins.reduce((a, b) => a + b, 0);
    if (total > 0) {
      for (const v of orientBins) {
        const pr = v / total;
        if (pr > 0) orientEntropy -= pr * Math.log2(pr);
      }
      orientEntropy /= Math.log2(12);
    }
  }

  // Grain / noise: median leftover against a 3x3 blur. Flat vector areas give ~0-2,
  // photo grain and noise textures give much more.
  const resHist = new Uint32Array(256);
  let resCount = 0;
  for (let y = 1; y < H - 1; y++) {
    for (let x = 1; x < W - 1; x++) {
      const i = y * W + x;
      const avg = (L[i] + L[i - 1] + L[i + 1] + L[i - W] + L[i + W] +
        L[i - W - 1] + L[i - W + 1] + L[i + W - 1] + L[i + W + 1]) / 9;
      const r = Math.min(255, Math.round(Math.abs(L[i] - avg)));
      resHist[r]++;
      resCount++;
    }
  }
  let resMedian = 0, resAcc = 0;
  for (let k = 0; k < 256; k++) {
    resAcc += resHist[k];
    if (resAcc >= resCount * 0.5) { resMedian = k; break; }
  }
  const grainScore = clamp((resMedian - 2.5) / 6, 0, 1);

  // ---------- 3. Dominant colour clusters (k-means) ----------
  const K = 7;
  const rng = mulberry32(1337);
  const centers = [];
  // k-means++ style init on all pixels
  const firstIdx = Math.floor(rng() * n);
  centers.push([R[firstIdx], G[firstIdx], B[firstIdx]]);
  const minD = new Float32Array(n).fill(Infinity);
  const dist2 = (i, c) => {
    const dr = R[i] - c[0], dg = G[i] - c[1], db = B[i] - c[2];
    return dr * dr + dg * dg + db * db;
  };
  for (let c = 1; c < K; c++) {
    const last = centers[c - 1];
    let total = 0;
    for (let i = 0; i < n; i++) {
      const d = dist2(i, last);
      if (d < minD[i]) minD[i] = d;
      total += minD[i];
    }
    if (total <= 0) break;
    let pick = rng() * total, chosen = 0;
    for (let i = 0; i < n; i++) {
      pick -= minD[i];
      if (pick <= 0) { chosen = i; break; }
    }
    centers.push([R[chosen], G[chosen], B[chosen]]);
  }
  const kCount = centers.length;
  const sums = centers.map(() => [0, 0, 0, 0]);
  let assign = new Uint8Array(n);
  for (let iter = 0; iter < 8; iter++) {
    for (let c = 0; c < kCount; c++) { sums[c][0] = sums[c][1] = sums[c][2] = sums[c][3] = 0; }
    for (let i = 0; i < n; i++) {
      let best = 0, bestD = Infinity;
      for (let c = 0; c < kCount; c++) {
        const dr = R[i] - centers[c][0], dg = G[i] - centers[c][1], db = B[i] - centers[c][2];
        const d = dr * dr + dg * dg + db * db;
        if (d < bestD) { bestD = d; best = c; }
      }
      assign[i] = best;
      const s = sums[best];
      s[0] += R[i]; s[1] += G[i]; s[2] += B[i]; s[3]++;
    }
    for (let c = 0; c < kCount; c++) {
      const s = sums[c];
      if (s[3] > 0) centers[c] = [s[0] / s[3], s[1] / s[3], s[2] / s[3]];
    }
  }
  const clusterCount = new Array(kCount).fill(0);
  for (let i = 0; i < n; i++) clusterCount[assign[i]]++;
  const clusters = centers.map((c, i) => {
    const r = Math.round(c[0]), g = Math.round(c[1]), b = Math.round(c[2]);
    const hex = rgbToHex(r, g, b);
    const hsl = rgbToHsl(r, g, b);
    return {
      idx: i, r, g, b, hex, weight: clusterCount[i] / n,
      sat: hsl.s, lum: luminance(hex), hue: hsl.h,
    };
  }).filter((c) => c.weight > 0);
  // Keep a stable mapping from original index to cluster object
  const clusterByIdx = new Map(clusters.map((c) => [c.idx, c]));
  const sorted = [...clusters].sort((a, b) => b.weight - a.weight);
  const palette = sorted.slice(0, 8).map((c) => c.hex);

  // Re-assign pixel to nearest kept cluster (in case empty clusters were dropped)
  const keptIdx = sorted.map((c) => c.idx);
  for (let i = 0; i < n; i++) {
    if (!clusterByIdx.has(assign[i])) {
      // nearest kept
      let best = keptIdx[0], bestD = Infinity;
      for (const ci of keptIdx) {
        const cc = clusterByIdx.get(ci);
        const d = (R[i] - cc.r) ** 2 + (G[i] - cc.g) ** 2 + (B[i] - cc.b) ** 2;
        if (d < bestD) { bestD = d; best = ci; }
      }
      assign[i] = best;
    }
  }

  // ---------- 4. Zone dominance helpers ----------
  const zoneCounts = (pred) => {
    const counts = new Map();
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        if (!pred(x, y)) continue;
        const ci = assign[y * W + x];
        counts.set(ci, (counts.get(ci) || 0) + 1);
      }
    }
    return counts;
  };
  const topOf = (counts, excludeIdxs = []) => {
    let best = null, bestC = -1;
    for (const [ci, c] of counts) {
      if (excludeIdxs.includes(ci)) continue;
      if (c > bestC) { bestC = c; best = ci; }
    }
    return best;
  };
  const colorOf = (ci) => clusterByIdx.get(ci).hex;

  // Background = most common colour in the outer ring.
  const ringPred = (x, y) => x < W * 0.09 || x >= W * 0.91 || y < H * 0.09 || y >= H * 0.91;
  const ringCounts = zoneCounts(ringPred);
  const ringTop = topOf(ringCounts);
  // prefer the most common overall if it is very close to the ring colour
  const bgIdx = ringTop !== null ? ringTop : sorted[0].idx;
  let bg = colorOf(bgIdx);

  // Inner = dominant colour near the centre (different from bg if possible).
  const centerPred = (x, y) => Math.abs(x / W - 0.5) < 0.27 && Math.abs(y / H - 0.5) < 0.27;
  const centerCounts = zoneCounts(centerPred);
  const centerMain = topOf(centerCounts);
  let innerIdx = centerMain !== null ? centerMain : (sorted[1] || sorted[0]).idx;
  if (colorDist(colorOf(innerIdx), bg) < 34) {
    const alt = sorted.find((c) => colorDist(c.hex, bg) >= 34 && c.idx !== innerIdx);
    if (alt) innerIdx = alt.idx;
  }
  let inner = colorOf(innerIdx);
  if (colorDist(inner, bg) < 26) {
    inner = brightness > 0.5 ? darken(bg, 0.22) : lighten(bg, 0.2);
  }

  // Outer = strong colour around the edges, else another distinct palette colour.
  let outerIdx = topOf(ringCounts, [bgIdx]);
  if (outerIdx === null || colorDist(colorOf(outerIdx), bg) < 40 || colorDist(colorOf(outerIdx), inner) < 26) {
    const alt = sorted.find((c) => colorDist(c.hex, bg) >= 40 && colorDist(c.hex, inner) >= 26);
    if (alt) outerIdx = alt.idx;
  }
  let outer = outerIdx !== null ? colorOf(outerIdx) : null;
  if (!outer || colorDist(outer, bg) < 30) {
    outer = mix(bg, inner, 0.55);
    if (colorDist(outer, bg) < 24) outer = shiftHue(inner, 18, 1, brightness > 0.5 ? -0.12 : 0.12);
  }
  if (colorDist(outer, inner) < 20) outer = mix(outer, bg, 0.35);

  // Accent = the most colourful / eye-catching cluster that is distinct.
  const usedForAccent = new Set([bgIdx, innerIdx, outerIdx]);
  let accentCand = null, accentScore = -1;
  for (const c of sorted) {
    if (c.weight < 0.015) continue;
    const distinct = colorDist(c.hex, bg) > 45 && colorDist(c.hex, inner) > 30 && colorDist(c.hex, outer) > 28;
    if (!distinct) continue;
    const score = c.sat * 1.6 + Math.min(c.weight, 0.25) * 2 + (usedForAccent.has(c.idx) ? -0.6 : 0);
    if (score > accentScore) { accentScore = score; accentCand = c; }
  }
  let accent = accentCand ? accentCand.hex : null;
  if (!accent) {
    const maxSat = Math.max(...sorted.map((c) => c.sat));
    if (maxSat < 0.2) {
      // Near-monochrome image: use a strong neutral as accent.
      const neutrals = sorted.filter((c) => colorDist(c.hex, bg) > 60).sort((a, b) => Math.abs(a.lum - 0.5) - Math.abs(b.lum - 0.5));
      accent = neutrals.length ? neutrals[0].hex : (contrastRatio('#ffffff', bg) > contrastRatio('#111111', bg) ? '#ffffff' : '#111111');
    } else {
      accent = shiftHue(inner, 150, 1.15, 0.02);
    }
  }
  if (colorDist(accent, bg) < 38) accent = lighten(accent, 0.25);

  // Provisional text colour: highest contrast palette colour against bg.
  let textCand = sorted.slice().sort((a, b) => contrastRatio(b.hex, bg) - contrastRatio(a.hex, bg))[0];
  let textFallback = textCand ? textCand.hex : (luminance(bg) > 0.4 ? '#111111' : '#ffffff');
  const autoText = () => {
    const white = '#ffffff', black = '#141414';
    const wc = contrastRatio(white, bg), bc = contrastRatio(black, bg);
    if (wc >= 3.2 && wc >= bc) return white;
    if (bc >= 3.2) return black;
    return textCand && contrastRatio(textCand.hex, bg) > Math.max(wc, bc) ? textCand.hex : (wc > bc ? white : black);
  };
  if (contrastRatio(textFallback, bg) < 2.6) textFallback = autoText();

  // ---------- 5. Border / banner detection ----------
  // Border frame: outer thin ring has a consistent colour that differs from the next ring.
  const ringMode = (pred) => {
    const counts = new Map();
    let total = 0;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (!pred(x, y)) continue;
      const ci = assign[y * W + x];
      counts.set(ci, (counts.get(ci) || 0) + 1);
      total++;
    }
    let best = null, bestC = 0;
    for (const [ci, c] of counts) if (c > bestC) { bestC = c; best = ci; }
    return { ci: best, coverage: total ? bestC / total : 0, hex: best !== null ? colorOf(best) : bg };
  };
  const outer1 = ringMode((x, y) => x < Math.max(2, 0.014 * W) || x >= W - Math.max(2, 0.014 * W) || y < Math.max(2, 0.014 * H) || y >= H - Math.max(2, 0.014 * H));
  const outer2 = ringMode((x, y) => {
    const inX = x >= 0.022 * W && x < 0.05 * W || x >= W - 0.05 * W && x < W - 0.022 * W;
    const inY = y >= 0.022 * H && y < 0.05 * H || y >= H - 0.05 * H && y < H - 0.022 * H;
    const inside = x >= 0.022 * W && x < W - 0.022 * W && y >= 0.022 * H && y < H - 0.022 * H;
    return inside && (inX || inY);
  });
  const border = outer1.coverage > 0.62 && outer2.coverage > 0.45 && colorDist(outer1.hex, outer2.hex) > 42;
  const borderColor = border ? outer1.hex : null;

  // Banner: a flat coloured band touching the top or bottom edge.
  const rowMode = [];
  for (let y = 0; y < H; y++) {
    const counts = new Map();
    for (let x = 0; x < W; x++) {
      const ci = assign[y * W + x];
      counts.set(ci, (counts.get(ci) || 0) + 1);
    }
    let best = null, bestC = 0;
    for (const [ci, c] of counts) if (c > bestC) { bestC = c; best = ci; }
    rowMode.push({ ci: best, cov: bestC / W, hex: colorOf(best) });
  }
  const findBannerRun = (fromStart) => {
    const limit = Math.floor(H * 0.26);
    let y = fromStart ? 0 : H - 1;
    const step = fromStart ? 1 : -1;
    let runStart = -1, runEnd = -1, distinct = [];
    for (let k = 0; k < limit; k++, y += step) {
      const rm = rowMode[y];
      const isBand = rm.cov > 0.52 && colorDist(rm.hex, bg) > 55;
      if (isBand) {
        if (runStart < 0) { runStart = y; runEnd = y; distinct = [rm.ci]; }
        else { runEnd = y; if (!distinct.includes(rm.ci)) distinct.push(rm.ci); }
      } else if (runStart >= 0) break;
    }
    if (runStart < 0) return null;
    const y0 = Math.min(runStart, runEnd), y1 = Math.max(runStart, runEnd);
    const height = (y1 - y0 + 1) / H;
    if (height < 0.035 || height > 0.26) return null;
    // dominant colour of the run
    const counts = new Map();
    for (let yy = y0; yy <= y1; yy++) for (let x = 0; x < W; x++) {
      const ci = assign[yy * W + x];
      counts.set(ci, (counts.get(ci) || 0) + 1);
    }
    let best = null, bestC = 0;
    for (const [ci, c] of counts) if (c > bestC) { bestC = c; best = ci; }
    return { y0, y1, height, hex: colorOf(best) };
  };
  const topBanner = findBannerRun(true);
  const bottomBanner = findBannerRun(false);
  let banner = false, bannerPos = 'top', bannerColor = null;
  const pickBanner = (topBanner && bottomBanner) ? (topBanner.height >= bottomBanner.height ? { ...topBanner, pos: 'top' } : { ...bottomBanner, pos: 'bottom' })
    : topBanner ? { ...topBanner, pos: 'top' } : bottomBanner ? { ...bottomBanner, pos: 'bottom' } : null;
  if (pickBanner) { banner = true; bannerPos = pickBanner.pos; bannerColor = pickBanner.hex; }

  // ---------- 6. Title band detection ----------
  const smoothRow = new Float32Array(H);
  for (let y = 0; y < H; y++) {
    let s = 0, c = 0;
    for (let d = -1; d <= 1; d++) { const yy = y + d; if (yy >= 0 && yy < H) { s += rowEdge[yy]; c++; } }
    smoothRow[y] = s / c;
  }
  const rowMean = smoothRow.reduce((a, b) => a + b, 0) / H;
  const rowStd = Math.sqrt(smoothRow.reduce((a, b) => a + (b - rowMean) ** 2, 0) / H);
  const thr = rowMean + Math.max(rowStd * 0.85, rowMean * 0.55);
  const bands = [];
  let runS = -1;
  for (let y = 0; y <= H; y++) {
    const on = y < H && smoothRow[y] > thr;
    if (on && runS < 0) runS = y;
    if (!on && runS >= 0) { bands.push([runS, y - 1]); runS = -1; }
  }
  // Merge tiny gaps (<= 2 rows)
  const merged = [];
  for (const b of bands) {
    if (merged.length && b[0] - merged[merged.length - 1][1] <= 2) merged[merged.length - 1][1] = b[1];
    else merged.push([...b]);
  }

  let title = null;
  for (const [y0, y1] of merged) {
    const bh = y1 - y0 + 1;
    const hr = bh / H;
    if (hr < 0.02 || hr > 0.34) continue;
    let bandSum = 0;
    for (let y = y0; y <= y1; y++) bandSum += smoothRow[y];
    const bandMeanEdge = bandSum / bh;
    const strength = bandMeanEdge / (rowMean + 1e-3);
    const centerY = (y0 + y1) / 2 / H;
    const inTop = centerY < 0.36;
    const inBottom = centerY > 0.64;
    const inMid = centerY >= 0.36 && centerY <= 0.64;
    // Column spread of edges inside the band
    const colE = new Float32Array(W);
    let colMax = 0, bandMagSum = 0, bandMagN = 0;
    for (let y = y0; y <= y1; y++) for (let x = 1; x < W - 1; x++) {
      const m = mag[y * W + x];
      colE[x] += m;
      if (colE[x] > colMax) colMax = colE[x];
      bandMagSum += m; bandMagN++;
    }
    let activeCols = 0;
    for (let x = 0; x < W; x++) if (colE[x] > colMax * 0.22) activeCols++;
    const spanFrac = activeCols / W;
    const bandMeanMagPix = bandMagSum / Math.max(1, bandMagN);

    // Estimate number of text lines in the band by finding dips.
    let lines = 1;
    if (hr > 0.075) {
      let inGap = false, gapLen = 0, subCount = 1;
      for (let y = y0; y <= y1; y++) {
        if (smoothRow[y] < bandMeanEdge * 0.45) {
          if (!inGap) { inGap = true; gapLen = 1; } else gapLen++;
        } else {
          if (inGap && gapLen >= 1) subCount++;
          inGap = false; gapLen = 0;
        }
      }
      lines = clamp(subCount, 1, 4);
    }
    const lineH = bh / lines;
    const titleSizeRatio = clamp((lineH / H) * 1.08, 0.035, 0.15);
    const regionPref = inTop || inBottom ? 1 : 0.72;
    const score = strength * (0.55 + Math.min(hr / 0.1, 1) * 0.5) * (0.55 + 0.45 * spanFrac) * regionPref * (0.75 + Math.min(bandMeanMagPix / 120, 0.5));
    // Ink colour: strongest edge pixels vote for the nearest palette cluster.
    // Pick the most contrasting cluster among the main vote getters (text colour).
    const idxs = [];
    for (let y = y0; y <= y1; y++) for (let x = 1; x < W - 1; x++) {
      const i = y * W + x;
      if (mag[i] > bandMeanMagPix * 1.15) idxs.push(i);
    }
    const votes = new Map();
    for (const i of idxs) {
      const ci = assign[i];
      votes.set(ci, (votes.get(ci) || 0) + 1);
    }
    let maxVote = 0;
    for (const v of votes.values()) if (v > maxVote) maxVote = v;
    let inkHex = autoText();
    let bestInkContrast = 0;
    for (const [ci, v] of votes) {
      if (v < maxVote * 0.22) continue;
      const hex = colorOf(ci);
      const cr = contrastRatio(hex, bg);
      if (cr >= 2.3 && cr > bestInkContrast) { bestInkContrast = cr; inkHex = hex; }
    }
    // Column centroid for alignment
    let cSum = 0, cW = 0;
    for (let x = 0; x < W; x++) { cSum += colE[x] * x; cW += colE[x]; }
    const cxRel = cW > 0 ? cSum / cW / W : 0.5;
    const align = cxRel < 0.41 ? 'left' : cxRel > 0.59 ? 'right' : 'center';

    const cand = {
      score, y0, y1, hr, lines, centerY, strength, spanFrac, inkHex, align,
      titleSizeRatio, uppercase: titleSizeRatio >= 0.058 || lines === 1,
    };
    if (!title || cand.score > title.score) title = cand;
  }

  const rowInTitle = (y) => title && y >= title.y0 - 2 && y <= title.y1 + 2;

  // Clear-side ratio: how much quieter the top / bottom thirds are compared with the middle.
  // Curved wave compositions often have one calm edge; grid-like geometric posters do not.
  const rowAvgRange = (a, b) => {
    let s = 0, c = 0;
    const yStart = Math.floor(a * H), yEnd = Math.ceil(b * H);
    for (let y = Math.max(1, yStart); y < Math.min(H - 1, yEnd); y++) {
      if (rowInTitle(y)) continue;
      s += rowEdge[y]; c++;
    }
    return c ? s / c : 0;
  };
  const topE = rowAvgRange(0, 0.3), midE = rowAvgRange(0.3, 0.72), botE = rowAvgRange(0.72, 1);
  const clearSide = midE > 0.5 ? clamp(1 - Math.min(topE, botE) / midE, 0, 1) : 0;

  // ---------- 7. Main visual position & size ----------
  const GX = 8, GY = 8;
  const cells = new Float32Array(GX * GY);
  const cellW = W / GX, cellH = H / GY;
  for (let y = 0; y < H; y++) {
    if (rowInTitle(y)) continue;
    const gy = Math.min(GY - 1, Math.floor(y / cellH));
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      const gx = Math.min(GX - 1, Math.floor(x / cellW));
      cells[gy * GX + gx] += mag[i] + 34 * Sat[i];
    }
  }
  let maxCell = 0;
  for (let i = 0; i < cells.length; i++) if (cells[i] > maxCell) maxCell = cells[i];
  let wSum = 0, xw = 0, yw = 0, activeCells = 0;
  for (let gy = 0; gy < GY; gy++) for (let gx = 0; gx < GX; gx++) {
    const v = cells[gy * GX + gx];
    if (v > maxCell * 0.52) {
      activeCells++;
      wSum += v;
      xw += (gx + 0.5) / GX * v;
      yw += (gy + 0.5) / GY * v;
    }
  }
  let visualX = wSum > 0 ? xw / wSum : 0.5;
  let visualY = wSum > 0 ? yw / wSum : 0.5;
  // Snap values close to the centre to exact centre.
  if (Math.abs(visualX - 0.5) < 0.045) visualX = 0.5;
  if (Math.abs(visualY - 0.5) < 0.045) visualY = 0.5;
  visualX = clamp(visualX, 0.16, 0.84);
  visualY = clamp(visualY, 0.16, 0.84);
  let emptyCells = 0;
  for (let i = 0; i < cells.length; i++) if (cells[i] < maxCell * 0.12) emptyCells++;
  const emptySpace = emptyCells / (GX * GY);
  const coverage = activeCells / (GX * GY);
  const visualSize = clamp(0.33 + coverage * 0.42, 0.34, 0.66);

  // ---------- 8. Pattern style guess ----------
  // Colour diversity: count distinct hues among meaningful clusters.
  const hueList = [];
  for (const c of sorted) {
    if (c.weight < 0.035 || c.sat < 0.12) continue;
    let distinct = true;
    for (const h of hueList) {
      const d = Math.abs(h - c.hue);
      if (Math.min(d, 360 - d) < 20) { distinct = false; break; }
    }
    if (distinct) hueList.push(c.hue);
  }
  const colorDiv = clamp((hueList.length - 1) / 4, 0, 1);

  // Specular highlights (round bright blobs, outside the title / banner area) for the orbs guess.
  const excludeRow = new Uint8Array(H);
  for (let y = 0; y < H; y++) {
    if (title && y >= title.y0 - 2 && y <= title.y1 + 2) excludeRow[y] = 1;
    if (banner && pickBanner) {
      if (bannerPos === 'top' && y <= pickBanner.y1 + 3) excludeRow[y] = 1;
      if (bannerPos === 'bottom' && y >= pickBanner.y0 - 3) excludeRow[y] = 1;
    }
  }
  // Local bright spots: pixels clearly brighter than their 7x7 neighbourhood.
  const tmpBlur = new Float32Array(n), blurL = new Float32Array(n);
  const BR = 3;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      let s = 0, c = 0;
      for (let k = -BR; k <= BR; k++) { const xx = x + k; if (xx >= 0 && xx < W) { s += L[y * W + xx]; c++; } }
      tmpBlur[y * W + x] = s / c;
    }
  }
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      let s = 0, c = 0;
      for (let k = -BR; k <= BR; k++) { const yy = y + k; if (yy >= 0 && yy < H) { s += tmpBlur[yy * W + x]; c++; } }
      blurL[y * W + x] = s / c;
    }
  }
  const hiMask = new Uint8Array(n);
  for (let y = 1; y < H - 1; y++) {
    if (excludeRow[y]) continue;
    for (let x = 1; x < W - 1; x++) {
      const i = y * W + x;
      if (L[i] > 110 && L[i] - blurL[i] > 16) hiMask[i] = 1;
    }
  }
  let roundBlobs = 0;
  const stack = [];
  for (let i = 0; i < n; i++) {
    if (hiMask[i] !== 1) continue;
    stack.length = 0;
    stack.push(i);
    hiMask[i] = 2;
    let count = 0, minX = W, maxX = 0, minY = H, maxY = 0;
    while (stack.length) {
      const j = stack.pop();
      const x = j % W, y = (j - x) / W;
      count++;
      if (x < minX) minX = x; if (x > maxX) maxX = x;
      if (y < minY) minY = y; if (y > maxY) maxY = y;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const xx = x + dx, yy = y + dy;
        if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
        const k = yy * W + xx;
        if (hiMask[k] === 1) { hiMask[k] = 2; stack.push(k); }
      }
    }
    const bw = maxX - minX + 1, bh = maxY - minY + 1;
    const aspect = Math.min(bw, bh) / Math.max(bw, bh);
    const extent = count / (bw * bh);
    if (count >= Math.max(4, n * 0.00015) && aspect >= 0.45 && extent >= 0.45) roundBlobs++;
  }
  const highlights = clamp((roundBlobs - 1) / 6, 0, 1);

  // Radial edge profile for the rings guess.
  const RB = 14;
  const radial = new Float32Array(RB), radialN = new Float32Array(RB);
  const vcx = visualX * W, vcy = visualY * H;
  const maxRad = 0.5 * Math.min(W, H);
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    const d = Math.hypot(x - vcx, y - vcy);
    if (d >= maxRad) continue;
    const b = Math.min(RB - 1, Math.floor(d / maxRad * RB));
    radial[b] += mag[y * W + x];
    radialN[b]++;
  }
  for (let b = 0; b < RB; b++) radial[b] = radialN[b] > 0 ? radial[b] / radialN[b] : 0;
  const radMean = radial.reduce((a, b) => a + b, 0) / RB;
  let peaks = 0;
  for (let b = 1; b < RB - 1; b++) {
    if (radial[b] > radial[b - 1] && radial[b] >= radial[b + 1] && radial[b] > radMean * 1.12) peaks++;
  }
  const ringsScore = clamp((peaks - 2) / 4, 0, 1);

  const satAvg = saturation;
  const noGrain = 1 - grainScore;
  const ab = Math.max(Math.abs(bias), Math.abs(diagBias));
  const scores = {
    gradient: (1 - edge) * 0.9 + (1 - colorDiv) * 0.4 + noGrain * 0.25 + (1 - sharpDensity) * 0.9 + 0.15,
    waves: (1 - ab) * 0.35 + sharpDensity * 0.25 + edge * 0.2 + noGrain * 0.2 + orientEntropy * 0.25 + clearSide * 1.0 + (1 - colorDiv) * 0.15 + 0.1,
    orbs: highlights * 1.4 + smoothFrac * 0.55 + satAvg * 0.3 + noGrain * 0.15 + (1 - edge) * 0.2 - ab * 0.2 + 0.1,
    mesh: colorDiv * 1.15 + (1 - edge) * 0.35 + smoothFrac * 0.45 + noGrain * 0.25 + satAvg * 0.2 + (1 - sharpDensity) * 0.3 + (1 - clearSide) * 0.2,
    geometric: sharpDensity * 0.85 + (1 - ab) * 0.25 + colorDiv * 0.55 + edge * 0.2 + (1 - smoothFrac) * 0.4 + (1 - clearSide) * 0.25 + noGrain * 0.15 + 0.1,
    stripes: ab * 1.7 + (1 - colorDiv) * 0.5 + noGrain * 0.2 + 0.1 - edge * 0.1,
    rings: ringsScore * 1.7 + (1 - ab) * 0.25 + (1 - colorDiv) * 0.1 + 0.1,
    noise: grainScore * 2.2 + (1 - colorDiv) * 0.3 - edge * 0.1,
  };
  let style = 'gradient', bestScore = -Infinity, secondScore = -Infinity;
  for (const [k, v] of Object.entries(scores)) {
    if (v > bestScore) { secondScore = bestScore; bestScore = v; style = k; }
    else if (v > secondScore) secondScore = v;
  }
  const confidence = clamp(0.5 + (bestScore - secondScore) * 0.45, 0.35, 0.95);

  // Stripe angle hint from orientation bias.
  const patternAngle = bias > 0.22 ? 0 : bias < -0.22 ? 90 : 32;

  // ---------- 9. Assemble layout + text ----------
  let layout;
  if (title) {
    layout = {
      visualX, visualY, visualSize,
      textY: clamp(title.centerY, 0.1, 0.92),
      textAlign: title.align,
      titleSize: +title.titleSizeRatio.toFixed(3),
      font: title.titleSizeRatio >= 0.062 ? 'display' : 'sans',
      uppercase: !!title.uppercase,
      border, borderColor,
      banner, bannerPos, bannerColor,
      patternAngle,
    };
    textFallback = title.inkHex;
  } else {
    // Fallback: common poster layout — visual up top or centred, title bottom-left.
    const y = visualY > 0.56 ? 0.1 : 0.82;
    layout = {
      visualX, visualY, visualSize,
      textY: 0.82,
      textAlign: visualX > 0.56 ? 'left' : 'center',
      titleSize: 0.085,
      font: 'display',
      uppercase: true,
      border, borderColor,
      banner, bannerPos, bannerColor,
      patternAngle,
    };
    textFallback = autoText();
  }
  // If a banner was found, the title is inside it.
  if (banner && !title) {
    layout.font = 'display';
    layout.titleSize = clamp(layout.titleSize, 0.06, 0.11);
    layout.textAlign = 'center';
  }
  let text = title ? pickTitleColor(textFallback, bg) : textFallback;
  // Final safety for text contrast
  if (contrastRatio(text, bg) < 2.1) {
    const alt = autoText();
    if (contrastRatio(alt, bg) > contrastRatio(text, bg)) text = alt;
  }

  const colors = {
    bg, inner, outer, accent, text,
    borderColor: borderColor || accent,
    bannerColor: bannerColor || null,
    palette,
  };

  // Mood + summary strings for the UI.
  const mood = {
    brightness: +brightness.toFixed(3),
    saturation: +saturation.toFixed(3),
    contrast: +contrast.toFixed(3),
    brightnessLabel: brightness < 0.3 ? 'Dark' : brightness < 0.62 ? 'Balanced' : 'Light',
    saturationLabel: saturation < 0.2 ? 'Muted' : saturation < 0.5 ? 'Balanced' : 'Vivid',
    contrastLabel: contrast < 0.22 ? 'Soft contrast' : contrast < 0.5 ? 'Medium contrast' : 'High contrast',
  };

  const vLabel = (v) => (v < 0.38 ? 'Left' : v > 0.62 ? 'Right' : 'Center');
  const hLabel = (v) => (v < 0.38 ? 'Top' : v > 0.62 ? 'Bottom' : 'Middle');
  const summary = {
    styleLabel: STYLE_GUESS_LABELS[style],
    confidence: +confidence.toFixed(2),
    moodText: `${mood.brightnessLabel} · ${mood.saturationLabel} · ${mood.contrastLabel}`,
    visualText: `${hLabel(visualY)} ${vLabel(visualX)}`.replace('Middle Center', 'Center') + ` · ${Math.round(visualSize * 100)}% size`,
    textText: title
      ? `${hLabel(title.centerY)} · ${title.align} aligned · ${(title.titleSizeRatio * 100).toFixed(1)}% size${title.lines > 1 ? ` · ~${title.lines} lines` : ''}`
      : 'No clear title found · placed bottom',
    frameText: `${border ? 'Border frame' : 'No border'} · ${banner ? `Banner at ${bannerPos}` : 'No banner'}`,
  };

  return {
    colors, mood, style, styleConfidence: +confidence.toFixed(2), layout, summary,
    features: { edge, edgeFrac, sharpDensity, smoothFrac, bias, diagBias, colorDiv, grainScore, highlights, roundBlobs, ringsScore, peaks, emptySpace, orientEntropy, clearSide },
  };
}

function pickTitleColor(ink, bg) {
  // If the ink colour is too close to the background, use a readable neutral.
  if (contrastRatio(ink, bg) >= 2.4) return ink;
  return contrastRatio('#ffffff', bg) > contrastRatio('#111111', bg) ? '#ffffff' : '#141414';
}
