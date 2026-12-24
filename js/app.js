// SameLook app wiring: upload -> analysis -> preset -> live preview -> save / export.

import { analyzeImageData } from './analyze.js';
import {
  RATIOS, createPresetFromAnalysis, normalizePreset, randomSeed, duplicatePreset,
  uniqueName, randomPalette, builtInSamples,
} from './preset.js';
import { generateSVG, STYLES, STYLE_LABELS, FONT_OPTIONS, styleOptionsHTML, STYLE_HAS_ANGLE } from './generate.js';
import { effectOptionsHTML, EFFECT_LABELS } from './effects.js';
import { matchRecipes, sourceThumbData } from './matcher.js';
import {
  SET_MODES, RECIPE_MIXES, PALETTE_LABELS, LAYOUT_LABELS, SHEET_BG, SHEET_WIDTHS, POSTER_WIDTHS,
  createSet, normalizeSet, newSetSeed, applySetRecipeMix, shuffleSetPoster, buildSetPosters, computeSheetDims,
  generateSheetSVG, arrangementLabel,
} from './set.js';
import {
  JPG_MODES, BATCH_COUNTS, OUTPUT_WIDTHS, DPI_OPTIONS, clampBatchCount, clampOutWidth,
  createBatch, normalizeBatch, setBatchCount, setBatchMode, newBatchSeed, shuffleBatchItem,
  buildBatchPosters, batchItemLabel, batchDims, printSizeText, batchFileName, batchZipName,
  batchSheetDims, batchSheetJpgSize, batchSheetLayout, batchSheetFileName, JPG_SET_COUNT, JPG_SET_BG,
  JPG_SET_PIXEL_BUDGETS,
} from './jpgstudio.js';
import { setJpegDpi } from './jpeg.js';
import { ELEMENT_TYPES, ELEMENT_TYPE_LABELS, elementTypeOptionsHTML, generateElementSVG } from './elements.js';
import {
  PNG_WIDTHS, PNG_RATIOS, PNG_DPI_OPTIONS, PNG_BATCH_COUNTS, clampPngWidth, createElementState,
  normalizeElementState, applyElementSource, newElementSeed, elementDims,
  pngSingleName, pngBatchName, pngZipName,
} from './pngstudio.js';
import { setPngDpi } from './png.js';
import {
  PATTERN_TYPES, PATTERN_TYPE_LABELS, patternTypeOptionsHTML, PATTERN_BG_MODES, PATTERN_BG_LABELS,
  generatePatternSVG, generatePatternSheetSVG, generatePatternSetSheetSVG,
} from './patterns.js';
import {
  SEAMLESS_SIZES, SEAMLESS_DPI, SEAMLESS_ROTATIONS, SEAMLESS_BATCH_COUNT, SEAMLESS_SHEET_TILE_MAX,
  SEAMLESS_FORMATS, SEAMLESS_SET_BG, SEAMLESS_VARIANT_MODES, SEAMLESS_VARIANT_LABELS,
  clampTileSize, createPatternState, normalizePatternState, applyPatternSource, newPatternSeed,
  buildPatternVariants, patternVariantLabel, patternSetTotal,
  patternSingleName, patternSheetName, patternSetSheetName, patternBatchName, patternZipName,
} from './seamless.js';
import { createZipBytes } from './zip.js';
import { normalizeHex, clamp, deepClone, uid, mulberry32, slugify, seedList } from './util.js';
import { STUDIO_LABELS, normalizeStudio, parsePresetsFile } from './importer.js';

const SAVED_KEY = 'samelook.saved.v1';
const DRAFT_KEY = 'samelook.draft.v1';
const EXPORT_WIDTHS = [1080, 1600, 2160, 3000];
const COLOR_KEYS = { bg: 'Bg', inner: 'Inner', outer: 'Outer', accent: 'Accent', text: 'Text' };

const $ = (id) => document.getElementById(id);

const els = {
  btnSaveTop: $('btnSaveTop'),
  dropzone: $('dropzone'),
  fileInput: $('fileInput'),
  analysisCard: $('analysisCard'),
  analysisStyleBadge: $('analysisStyleBadge'),
  analysisSwatches: $('analysisSwatches'),
  analysisList: $('analysisList'),
  presetName: $('presetName'),
  btnSave: $('btnSave'),
  presetList: $('presetList'),
  presetCount: $('presetCount'),
  importStudio: $('importStudio'),
  btnImport: $('btnImport'),
  importFile: $('importFile'),
  stageMeta: $('stageMeta'),
  emptyState: $('emptyState'),
  previewImg: $('previewImg'),
  btnEmptyUpload: $('btnEmptyUpload'),
  btnSample: $('btnSample'),
  fRatio: $('fRatio'),
  fWidth: $('fWidth'),
  fHeight: $('fHeight'),
  segFormat: $('segFormat'),
  fExportWidth: $('fExportWidth'),
  qualityField: $('qualityField'),
  fQuality: $('fQuality'),
  vQuality: $('vQuality'),
  btnDownload: $('btnDownload'),
  exportHint: $('exportHint'),
  inspector: $('inspector'),
  stylePill: $('stylePill'),
  fTitle: $('fTitle'),
  fSubtitle: $('fSubtitle'),
  fFont: $('fFont'),
  fTitleSize: $('fTitleSize'),
  vTitleSize: $('vTitleSize'),
  segTextPos: $('segTextPos'),
  segAlign: $('segAlign'),
  fUpper: $('fUpper'),
  fStyle: $('fStyle'),
  fDensity: $('fDensity'),
  vDensity: $('vDensity'),
  fAngle: $('fAngle'),
  vAngle: $('vAngle'),
  angleField: $('angleField'),
  btnVariation: $('btnVariation'),
  vSeed: $('vSeed'),
  fGradient: $('fGradient'),
  fGrain: $('fGrain'),
  fGrainAmount: $('fGrainAmount'),
  vGrain: $('vGrain'),
  posGrid: $('posGrid'),
  fVisualSize: $('fVisualSize'),
  vVisualSize: $('vVisualSize'),
  fBorder: $('fBorder'),
  fBanner: $('fBanner'),
  segBannerPos: $('segBannerPos'),
  btnRandomColors: $('btnRandomColors'),
  btnSwap: $('btnSwap'),
  btnMatchImage: $('btnMatchImage'),
  matchCard: $('matchCard'),
  matchBadge: $('matchBadge'),
  matchSourceImg: $('matchSourceImg'),
  matchBestImg: $('matchBestImg'),
  matchBestLabel: $('matchBestLabel'),
  matchStatus: $('matchStatus'),
  matchList: $('matchList'),
  toast: $('toast'),
  cBg: $('cBg'), cInner: $('cInner'), cOuter: $('cOuter'), cAccent: $('cAccent'), cText: $('cText'),
  cBgHex: $('cBgHex'), cInnerHex: $('cInnerHex'), cOuterHex: $('cOuterHex'), cAccentHex: $('cAccentHex'), cTextHex: $('cTextHex'),
  // Poster-Set Studio
  makerWorkspace: $('makerWorkspace'),
  viewTabs: $('viewTabs'),
  setStudio: $('setStudio'),
  setSource: $('setSource'),
  setMode: $('setMode'),
  setRecipeMix: $('setRecipeMix'),
  setArrangement: $('setArrangement'),
  btnBuildSet: $('btnBuildSet'),
  btnReloadSource: $('btnReloadSource'),
  setSourceHint: $('setSourceHint'),
  setEditCard: $('setEditCard'),
  setModeBadge: $('setModeBadge'),
  setTitle: $('setTitle'),
  setSubtitle: $('setSubtitle'),
  setFont: $('setFont'),
  setRatio: $('setRatio'),
  setCustomSizeRow: $('setCustomSizeRow'),
  setWidth: $('setWidth'),
  setHeight: $('setHeight'),
  sBg: $('sBg'), sInner: $('sInner'), sOuter: $('sOuter'), sAccent: $('sAccent'), sText: $('sText'),
  sBgHex: $('sBgHex'), sInnerHex: $('sInnerHex'), sOuterHex: $('sOuterHex'), sAccentHex: $('sAccentHex'), sTextHex: $('sTextHex'),
  btnSetRandomColors: $('btnSetRandomColors'),
  btnSetSwap: $('btnSetSwap'),
  setMeta: $('setMeta'),
  setArrangementBadge: $('setArrangementBadge'),
  setEmpty: $('setEmpty'),
  setPreviewImg: $('setPreviewImg'),
  btnSetEmptyBuild: $('btnSetEmptyBuild'),
  setPostersCard: $('setPostersCard'),
  setPosters: $('setPosters'),
  setExportCard: $('setExportCard'),
  setExportBadge: $('setExportBadge'),
  setSizeBy: $('setSizeBy'),
  setSizeLabel: $('setSizeLabel'),
  setSizeValue: $('setSizeValue'),
  setQuality: $('setQuality'),
  setQualityVal: $('setQualityVal'),
  btnSheetJpg: $('btnSheetJpg'),
  btnSheetSvg: $('btnSheetSvg'),
  btnAllJpg: $('btnAllJpg'),
  setExportHint: $('setExportHint'),
  // JPG Studio
  jpgStudio: $('jpgStudio'),
  jpgSource: $('jpgSource'),
  jpgMode: $('jpgMode'),
  jpgCount: $('jpgCount'),
  jpgCountCustomRow: $('jpgCountCustomRow'),
  jpgCountCustom: $('jpgCountCustom'),
  btnBuildBatch: $('btnBuildBatch'),
  btnReloadBatchSource: $('btnReloadBatchSource'),
  jpgSourceHint: $('jpgSourceHint'),
  jpgEditCard: $('jpgEditCard'),
  jpgModeBadge: $('jpgModeBadge'),
  jpgTitle: $('jpgTitle'),
  jpgSubtitle: $('jpgSubtitle'),
  jpgFont: $('jpgFont'),
  jpgStyle: $('jpgStyle'),
  jpgEffect: $('jpgEffect'),
  jpgRatio: $('jpgRatio'),
  jpgCustomSizeRow: $('jpgCustomSizeRow'),
  jpgWidth: $('jpgWidth'),
  jpgHeight: $('jpgHeight'),
  jpgGradient: $('jpgGradient'),
  jBg: $('jBg'), jInner: $('jInner'), jOuter: $('jOuter'), jAccent: $('jAccent'), jText: $('jText'),
  jBgHex: $('jBgHex'), jInnerHex: $('jInnerHex'), jOuterHex: $('jOuterHex'), jAccentHex: $('jAccentHex'), jTextHex: $('jTextHex'),
  btnJpgRandomColors: $('btnJpgRandomColors'),
  btnJpgSwap: $('btnJpgSwap'),
  jpgPreviewMeta: $('jpgPreviewMeta'),
  jpgPreviewBadge: $('jpgPreviewBadge'),
  jpgEmpty: $('jpgEmpty'),
  jpgPreviewImg: $('jpgPreviewImg'),
  btnJpgEmptyBuild: $('btnJpgEmptyBuild'),
  jpgPreviewLabel: $('jpgPreviewLabel'),
  btnShuffleSelected: $('btnShuffleSelected'),
  btnDownloadOne: $('btnDownloadOne'),
  jpgGridCard: $('jpgGridCard'),
  jpgCountBadge: $('jpgCountBadge'),
  jpgGrid: $('jpgGrid'),
  jpgExportCard: $('jpgExportCard'),
  jpgExportBadge: $('jpgExportBadge'),
  jpgFormat: $('jpgFormat'),
  jpgOutWidth: $('jpgOutWidth'),
  jpgOutCustomRow: $('jpgOutCustomRow'),
  jpgOutCustom: $('jpgOutCustom'),
  jpgQualityField: $('jpgQualityField'),
  jpgQuality: $('jpgQuality'),
  jpgQualityVal: $('jpgQualityVal'),
  jpgDpiField: $('jpgDpiField'),
  jpgDpi: $('jpgDpi'),
  jpgGrainField: $('jpgGrainField'),
  jpgGrainOn: $('jpgGrainOn'),
  jpgGrain: $('jpgGrain'),
  jpgGrainVal: $('jpgGrainVal'),
  btnJpgAll: $('btnJpgAll'),
  btnJpgZip: $('btnJpgZip'),
  jpgSetLayout: $('jpgSetLayout'),
  jpgSetHint: $('jpgSetHint'),
  btnSetSvg: $('btnSetSvg'),
  btnSetJpg: $('btnSetJpg'),
  btnSetAllSvg: $('btnSetAllSvg'),
  btnSetAllJpg: $('btnSetAllJpg'),
  jpgExportHint: $('jpgExportHint'),
  // PNG Studio
  pngStudio: $('pngStudio'),
  pngSource: $('pngSource'),
  pngType: $('pngType'),
  pngRatio: $('pngRatio'),
  pngCustomSizeRow: $('pngCustomSizeRow'),
  pngWidth: $('pngWidth'),
  pngHeight: $('pngHeight'),
  pngShadow: $('pngShadow'),
  btnPngNew: $('btnPngNew'),
  pngSourceHint: $('pngSourceHint'),
  pngEditCard: $('pngEditCard'),
  pngModeBadge: $('pngModeBadge'),
  pngX: $('pngX'), pngY: $('pngY'), pngScale: $('pngScale'), pngRotation: $('pngRotation'), pngDensity: $('pngDensity'),
  vPngX: $('vPngX'), vPngY: $('vPngY'), vPngScale: $('vPngScale'), vPngRotation: $('vPngRotation'), vPngDensity: $('vPngDensity'),
  pngGloss: $('pngGloss'),
  pBg: $('pBg'), pInner: $('pInner'), pOuter: $('pOuter'), pAccent: $('pAccent'), pText: $('pText'),
  pBgHex: $('pBgHex'), pInnerHex: $('pInnerHex'), pOuterHex: $('pOuterHex'), pAccentHex: $('pAccentHex'), pTextHex: $('pTextHex'),
  btnPngRandomColors: $('btnPngRandomColors'),
  btnPngSwap: $('btnPngSwap'),
  pngMeta: $('pngMeta'),
  pngPreviewBadge: $('pngPreviewBadge'),
  pngStage: $('pngStage'),
  pngEmpty: $('pngEmpty'),
  btnPngUseSource: $('btnPngUseSource'),
  pngPreviewImg: $('pngPreviewImg'),
  pngPreviewLabel: $('pngPreviewLabel'),
  pngChecker: $('pngChecker'),
  pngExportCard: $('pngExportCard'),
  pngExportBadge: $('pngExportBadge'),
  pngOutWidth: $('pngOutWidth'),
  pngOutCustomRow: $('pngOutCustomRow'),
  pngOutCustom: $('pngOutCustom'),
  pngDpi: $('pngDpi'),
  pngBatchCount: $('pngBatchCount'),
  btnPngOne: $('btnPngOne'),
  btnPngBatch: $('btnPngBatch'),
  btnPngZip: $('btnPngZip'),
  pngExportHint: $('pngExportHint'),
  // Seamless Pattern Studio
  seamlessStudio: $('seamlessStudio'),
  seSource: $('seSource'),
  seType: $('seType'),
  seVariantMode: $('seVariantMode'),
  seCount: $('seCount'),
  seScale: $('seScale'),
  vSeCount: $('vSeCount'),
  vSeScale: $('vSeScale'),
  seBgMode: $('seBgMode'),
  seRotation: $('seRotation'),
  btnSeNew: $('btnSeNew'),
  seSourceHint: $('seSourceHint'),
  seEditCard: $('seEditCard'),
  seModeBadge: $('seModeBadge'),
  seBg: $('seBg'), seInner: $('seInner'), seOuter: $('seOuter'), seAccent: $('seAccent'), seText: $('seText'),
  seBgHex: $('seBgHex'), seInnerHex: $('seInnerHex'), seOuterHex: $('seOuterHex'), seAccentHex: $('seAccentHex'), seTextHex: $('seTextHex'),
  btnSeRandomColors: $('btnSeRandomColors'),
  btnSeSwap: $('btnSeSwap'),
  seMeta: $('seMeta'),
  sePreviewBadge: $('sePreviewBadge'),
  seEmpty: $('seEmpty'),
  btnSeUseSource: $('btnSeUseSource'),
  sePreviewImg: $('sePreviewImg'),
  sePreviewLabel: $('sePreviewLabel'),
  sePreviewHint: $('sePreviewHint'),
  seView: $('seView'),
  seExportCard: $('seExportCard'),
  seExportBadge: $('seExportBadge'),
  seSummary: $('seSummary'),
  seOutSize: $('seOutSize'),
  seOutCustomRow: $('seOutCustomRow'),
  seOutCustom: $('seOutCustom'),
  seFormat: $('seFormat'),
  seDpi: $('seDpi'),
  seDpiField: $('seDpiField'),
  seQualityRow: $('seQualityRow'),
  seQuality: $('seQuality'),
  seQualityVal: $('seQualityVal'),
  btnSeOne: $('btnSeOne'),
  btnSeSheet: $('btnSeSheet'),
  btnSeSetSheet: $('btnSeSetSheet'),
  btnSeBatch: $('btnSeBatch'),
  btnSeZip: $('btnSeZip'),
  seExportHint: $('seExportHint'),
};

const state = {
  preset: null,
  saved: [],
  format: 'jpg',
  exportWidth: 2160,
  quality: 0.92,
  extracted: null,
  set: null,
  batch: null,
  element: null,
  pattern: null,
  sourceImage: null,
  sourceThumb: '',
  match: null,
  matching: false,
};

let previewUrl = null;
let matchPreviewUrl = null;
let matchToken = 0;
let setPreviewUrl = null;
let jpgPreviewUrl = null;
let pngPreviewUrl = null;
let setBusy = false;
let jpgBusy = false;
let pngBusy = false;
let pngOutCustomMode = false;
let sePreviewUrl = null;
let seBusy = false;
let seOutCustomMode = false;
let draftTimer = null;
let toastTimer = null;

// ---------------------------------------------------------------------------
// Init
// ---------------------------------------------------------------------------
function init() {
  populateSelects();
  populateSetSelects();
  populateJpgSelects();
  setSeg(els.jpgCount, '8');
  populatePngSelects();
  populateSeSelects();
  loadSaved();
  bindEvents();
  bindSetEvents();
  bindJpgEvents();
  bindPngEvents();
  bindSeEvents();

  const draft = readDraft();
  if (draft && draft.preset) {
    state.preset = normalizePreset(draft.preset);
    state.format = ['svg', 'jpg', 'png'].includes(draft.format) ? draft.format : 'jpg';
    state.exportWidth = EXPORT_WIDTHS.includes(draft.exportWidth) ? draft.exportWidth : 2160;
    state.quality = clamp(Number(draft.quality) || 0.92, 0.5, 1);
    els.presetName.value = typeof draft.name === 'string' ? draft.name : '';
  }
  const restore = (raw, normalize) => {
    try { return raw ? normalize(raw) : null; } catch { return null; }
  };
  state.extracted = restore(draft && draft.extracted, normalizePreset);
  state.set = restore(draft && draft.set, normalizeSet);
  state.batch = restore(draft && draft.batch, normalizeBatch);
  state.element = restore(draft && draft.element, normalizeElementState);
  state.pattern = restore(draft && draft.pattern, normalizePatternState);
  seOutCustomMode = !!(state.pattern && !SEAMLESS_SIZES.includes(state.pattern.outSize));

  syncControls();
  renderPreview();
  renderAnalysisCard();
  renderPresetList();
  refreshSetSourceOptions();
  syncSetControls();
  renderSet();
  refreshJpgSourceOptions();
  syncJpgControls();
  renderJpg();
  refreshPngSourceOptions();
  syncPngControls();
  renderPng();
  refreshSeSourceOptions();
  syncSeControls();
  renderSe();
  setView('maker');
}

function populateSelects() {
  els.fStyle.innerHTML = styleOptionsHTML();
  els.fFont.innerHTML = FONT_OPTIONS.map((f) => `<option value="${f.id}">${f.label}</option>`).join('');
  els.fRatio.innerHTML = Object.entries(RATIOS).map(([k, v]) => `<option value="${k}">${v.label}</option>`).join('');
  els.fExportWidth.innerHTML = EXPORT_WIDTHS.map((w) => `<option value="${w}">${w} px</option>`).join('');
}

function populateSetSelects() {
  els.setMode.innerHTML = Object.entries(SET_MODES).map(([k, v]) => `<option value="${k}">${v.label}</option>`).join('');
  els.setRecipeMix.innerHTML = Object.entries(RECIPE_MIXES).map(([k, v]) => `<option value="${k}">${v.label}</option>`).join('');
  els.setFont.innerHTML = FONT_OPTIONS.map((f) => `<option value="${f.id}">${f.label}</option>`).join('');
  els.setRatio.innerHTML = Object.entries(RATIOS).map(([k, v]) => `<option value="${k}">${v.label}</option>`).join('');
}

function populateJpgSelects() {
  els.jpgMode.innerHTML = Object.entries(JPG_MODES).map(([k, v]) => `<option value="${k}">${v.label}</option>`).join('');
  els.jpgFont.innerHTML = FONT_OPTIONS.map((f) => `<option value="${f.id}">${f.label}</option>`).join('');
  els.jpgStyle.innerHTML = styleOptionsHTML();
  els.jpgEffect.innerHTML = '<option value="none">No effect</option>' + effectOptionsHTML();
  els.jpgRatio.innerHTML = Object.entries(RATIOS).map(([k, v]) => `<option value="${k}">${v.label}</option>`).join('');
  els.jpgOutWidth.innerHTML = OUTPUT_WIDTHS.map((w) => `<option value="${w}">${w} px</option>`).join('') + '<option value="custom">Custom…</option>';
}

function populatePngSelects() {
  els.pngType.innerHTML = elementTypeOptionsHTML();
  els.pngRatio.innerHTML = PNG_RATIOS.map((k) => `<option value="${k}">${RATIOS[k].label}</option>`).join('');
  els.pngOutWidth.innerHTML = PNG_WIDTHS.map((w) => `<option value="${w}">${w} px</option>`).join('') + '<option value="custom">Custom…</option>';
}

function populateSeSelects() {
  els.seType.innerHTML = patternTypeOptionsHTML();
  els.seVariantMode.innerHTML = SEAMLESS_VARIANT_MODES.map((m) => `<option value="${m.id}">${m.label}</option>`).join('');
  els.seBgMode.innerHTML = PATTERN_BG_MODES.map((b) => `<option value="${b.id}">${b.label}</option>`).join('');
  els.seOutSize.innerHTML = SEAMLESS_SIZES.map((w) => `<option value="${w}">${w} × ${w} px</option>`).join('') + '<option value="custom">Custom…</option>';
}

// ---------------------------------------------------------------------------
// Small UI helpers
// ---------------------------------------------------------------------------
function toast(msg) {
  els.toast.textContent = msg;
  els.toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => els.toast.classList.remove('show'), 2800);
}

function setSeg(container, value) {
  container.querySelectorAll('button').forEach((b) => {
    const on = b.dataset.v === value;
    b.classList.toggle('active', on);
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
  });
}

function segClick(container, handler) {
  container.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b || b.disabled) return;
    handler(b.dataset.v, b);
  });
}

function ratioKeyFor(w, h) {
  const r = w / h;
  for (const [key, def] of Object.entries(RATIOS)) {
    if (key === 'custom') continue;
    if (Math.abs(def.w / def.h - r) / r < 0.006) return key;
  }
  return 'custom';
}

function setControlsDisabled(root, disabled) {
  root.querySelectorAll('input, select, button').forEach((el) => { el.disabled = disabled; });
}

// Show an SVG string in an <img> and free the previous image URL when the new one loads.
function showSvg(img, oldUrl, svg) {
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }));
  const free = () => { if (oldUrl) URL.revokeObjectURL(oldUrl); };
  img.onload = free;
  img.onerror = free;
  img.src = url;
  return url;
}

// Fill a studio's "source preset" select from the current, extracted and saved presets.
// studio ('set', 'jpg', 'png', 'seamless') keeps only presets made for that studio plus shared ones.
function refreshSourceOptions(select, currentKey, updateButtons, studio) {
  const opts = [];
  if (state.preset) opts.push({ value: 'current', label: 'Current poster (with your edits)' });
  if (state.extracted) opts.push({ value: 'extracted', label: 'Last extracted from image' });
  for (const s of state.saved) {
    const tag = s.studio || 'all';
    if (studio && tag !== 'all' && tag !== studio) continue;
    opts.push({ value: 'saved:' + s.id, label: 'Saved: ' + s.name });
  }
  if (!opts.length) {
    select.innerHTML = '<option value="">No preset for this studio yet — import presets or save one in Preset Maker</option>';
    select.disabled = true;
  } else {
    const prev = select.value;
    select.innerHTML = opts.map((o) => `<option value="${escapeHtml(o.value)}">${escapeHtml(o.label)}</option>`).join('');
    const wanted = [prev, currentKey, 'current', 'extracted', opts[0].value];
    select.value = wanted.find((w) => w && opts.some((o) => o.value === w)) || opts[0].value;
    select.disabled = false;
  }
  updateButtons();
}

// Copy the model colors into the picker and hex inputs of one studio. prefix: c, s, j, p or se.
function syncColorInputs(prefix, colors) {
  for (const [key, cap] of Object.entries(COLOR_KEYS)) {
    const hex = colors[key];
    const cEl = els[prefix + cap];
    const hEl = els[prefix + cap + 'Hex'];
    if (cEl.value.toLowerCase() !== hex) cEl.value = hex;
    if (document.activeElement !== hEl && hEl.value.toLowerCase() !== hex) hEl.value = hex;
  }
}

// Apply function for one studio's color pickers. afterAccent runs when the accent color changes.
function makeColorApplier(prefix, getModel, render, afterAccent) {
  return (key, hex, normalizeInput = false) => {
    const m = getModel();
    if (!m) return;
    const norm = normalizeHex(hex);
    if (!norm) return;
    m.colors[key] = norm;
    if (afterAccent && key === 'accent') afterAccent(m, norm);
    const cap = COLOR_KEYS[key];
    const cEl = els[prefix + cap];
    const hEl = els[prefix + cap + 'Hex'];
    if (cEl.value.toLowerCase() !== norm) cEl.value = norm;
    if (document.activeElement !== hEl || normalizeInput) hEl.value = norm;
    render();
    scheduleDraftSave();
  };
}

// Bind the 5 color pickers and hex inputs of one studio. prefix: c, s, j, p or se.
function bindColorInputs(prefix, getModel, apply) {
  for (const [key, cap] of Object.entries(COLOR_KEYS)) {
    const cEl = els[prefix + cap];
    const hEl = els[prefix + cap + 'Hex'];
    cEl.addEventListener('input', () => apply(key, cEl.value, false));
    hEl.addEventListener('input', () => {
      const v = normalizeHex(hEl.value);
      if (v) apply(key, v, false);
    });
    hEl.addEventListener('change', () => {
      const m = getModel();
      if (!m) return;
      const v = normalizeHex(hEl.value);
      if (v) apply(key, v, true);
      else hEl.value = m.colors[key];
    });
  }
}

// Wire the "random palette" and "swap bg / accent" buttons of one studio.
function bindPalette(btnRandom, btnSwap, getModel, done, randomMsg, swapMsg) {
  btnRandom.addEventListener('click', () => {
    const m = getModel();
    if (!m) return;
    Object.assign(m.colors, randomPalette(m.colors));
    done(m);
    toast(randomMsg);
  });
  btnSwap.addEventListener('click', () => {
    const m = getModel();
    if (!m) return;
    [m.colors.bg, m.colors.accent] = [m.colors.accent, m.colors.bg];
    done(m);
    toast(swapMsg);
  });
}

// Change handler for a width + height pair that must stay between 320 and 4096 px.
function bindSizeInputs(wEl, hEl, getModel, applySize, done) {
  const onChange = () => {
    const m = getModel();
    if (!m) return;
    const w = Math.round(Number(wEl.value));
    const h = Math.round(Number(hEl.value));
    if (!Number.isFinite(w) || !Number.isFinite(h) || w < 320 || h < 320 || w > 4096 || h > 4096) {
      done();
      toast('Width and height must be between 320 and 4096 px.');
      return;
    }
    applySize(m, w, h);
    done();
  };
  wEl.addEventListener('change', onChange);
  hEl.addEventListener('change', onChange);
}

// Ratio select for the set, batch and element studios: sets the canvas size from the ratio table.
function bindRatioSelect(sel, getModel, done) {
  sel.addEventListener('change', () => {
    const m = getModel();
    if (!m) return;
    const key = sel.value;
    m.ratioKey = key;
    if (key !== 'custom' && RATIOS[key]) {
      m.width = RATIOS[key].w;
      m.height = RATIOS[key].h;
    }
    done();
  });
}

// ---------------------------------------------------------------------------
// Storage
// ---------------------------------------------------------------------------
function loadSaved() {
  state.saved = [];
  try {
    const raw = JSON.parse(localStorage.getItem(SAVED_KEY) || '[]');
    if (Array.isArray(raw)) {
      state.saved = raw
        .filter((e) => e && e.id && e.preset)
        .map((e) => ({
          id: String(e.id),
          name: String(e.name || 'Untitled preset'),
          savedAt: e.savedAt || Date.now(),
          studio: normalizeStudio(e.studio) || 'all',
          preset: normalizePreset({ ...e.preset, id: e.id, name: e.name || 'Untitled preset' }),
        }));
    }
  } catch (err) {
    console.warn('Could not read saved presets.', err);
    state.saved = [];
  }
}

function persistSaved() {
  try {
    localStorage.setItem(SAVED_KEY, JSON.stringify(state.saved));
    return true;
  } catch (err) {
    console.error(err);
    toast('Browser storage is full. Delete an old preset and try again.');
    return false;
  }
}

function readDraft() {
  try {
    const raw = JSON.parse(localStorage.getItem(DRAFT_KEY) || 'null');
    return raw && typeof raw === 'object' ? raw : null;
  } catch {
    return null;
  }
}

function scheduleDraftSave() {
  clearTimeout(draftTimer);
  draftTimer = setTimeout(saveDraft, 250);
}

function saveDraft() {
  try {
    if (!state.preset && !state.set && !state.batch && !state.element && !state.pattern) {
      localStorage.removeItem(DRAFT_KEY);
      return;
    }
    localStorage.setItem(DRAFT_KEY, JSON.stringify({
      preset: state.preset,
      format: state.format,
      exportWidth: state.exportWidth,
      quality: state.quality,
      name: els.presetName.value,
      extracted: state.extracted,
      set: state.set,
      batch: state.batch,
      element: state.element,
      pattern: state.pattern,
    }));
  } catch (err) {
    // Draft saving is best-effort (storage may be full).
  }
}

// ---------------------------------------------------------------------------
// Sync UI from state
// ---------------------------------------------------------------------------
function syncControls() {
  const p = state.preset;
  const has = !!p;

  setControlsDisabled(els.inspector, !has);
  els.btnSave.disabled = !has;
  els.btnSaveTop.disabled = !has;
  els.fRatio.disabled = !has;
  els.fWidth.disabled = !has;
  els.fHeight.disabled = !has;

  syncExportControls();

  if (!has) {
    els.stylePill.textContent = '—';
    els.stageMeta.textContent = 'No image yet';
    els.posGrid.querySelectorAll('button').forEach((b) => b.classList.remove('active'));
    updateMatchButton();
    return;
  }

  const L = p.layout;

  // Text
  if (document.activeElement !== els.fTitle) els.fTitle.value = p.title;
  if (document.activeElement !== els.fSubtitle) els.fSubtitle.value = p.subtitle;
  els.fFont.value = L.font;
  els.fTitleSize.value = String(Math.round(L.titleSize * 200) / 2);
  els.vTitleSize.textContent = (L.titleSize * 100).toFixed(1) + '%';
  setSeg(els.segTextPos, L.textY < 0.36 ? 'top' : L.textY > 0.64 ? 'bottom' : 'center');
  setSeg(els.segAlign, L.textAlign);
  els.fUpper.checked = !!L.uppercase;

  // Pattern & variation
  els.fStyle.value = p.style;
  els.fDensity.value = String(p.density);
  els.vDensity.textContent = p.density.toFixed(2) + '×';
  els.fAngle.value = String(Math.round(L.patternAngle));
  els.vAngle.textContent = Math.round(L.patternAngle) + '°';
  els.angleField.hidden = !STYLE_HAS_ANGLE.has(p.style);
  els.vSeed.textContent = '#' + p.seed;
  els.fGradient.checked = !!p.gradientBg;
  els.fGrain.checked = !!p.grain;
  els.fGrainAmount.value = String(p.grainAmount);
  els.fGrainAmount.disabled = !p.grain;
  els.vGrain.textContent = Math.round(p.grainAmount * 100) + '%';

  // Layout & frame
  els.posGrid.querySelectorAll('button').forEach((b) => {
    const bx = parseFloat(b.dataset.x), by = parseFloat(b.dataset.y);
    b.classList.toggle('active', Math.abs(bx - L.visualX) < 0.035 && Math.abs(by - L.visualY) < 0.035);
  });
  els.fVisualSize.value = String(L.visualSize);
  els.vVisualSize.textContent = Math.round(L.visualSize * 100) + '%';
  els.fBorder.checked = !!L.border;
  els.fBanner.checked = !!L.banner;
  setSeg(els.segBannerPos, L.bannerPos);
  els.segBannerPos.classList.toggle('is-muted', !L.banner);

  // Colors
  syncColorInputs('c', p.colors);

  // Canvas
  els.fRatio.value = p.ratioKey;
  els.fWidth.value = p.width;
  els.fHeight.value = p.height;
  updateMatchButton();
}

function syncExportControls() {
  const has = !!state.preset;
  const p = state.preset;

  setSeg(els.segFormat, state.format);
  els.fExportWidth.value = String(state.exportWidth);
  els.fQuality.value = String(state.quality);
  els.vQuality.textContent = Math.round(state.quality * 100) + '%';

  els.fExportWidth.disabled = !has || state.format === 'svg';
  els.fQuality.disabled = !has || state.format !== 'jpg';
  els.qualityField.classList.toggle('is-off', state.format !== 'jpg');
  els.btnDownload.disabled = !has;
  els.btnDownload.textContent = state.format === 'svg' ? 'Download SVG' : state.format === 'png' ? 'Download PNG' : 'Download JPG';

  if (!has) {
    els.exportHint.textContent = 'Upload an image to start. Then download SVG, JPG or PNG.';
    return;
  }
  if (state.format === 'svg') {
    els.exportHint.textContent = `SVG is vector and stays sharp at any size. Canvas viewBox: 1000 × ${Math.round(1000 * p.height / p.width)}. The SVG width and height follow the canvas size above.`;
  } else {
    const outW = state.exportWidth;
    const outH = Math.round(outW * p.height / p.width);
    const dpi = `At 300 DPI it prints about ${(outW / 300).toFixed(1)} × ${(outH / 300).toFixed(1)} in.`;
    els.exportHint.textContent = `Output: ${outW} × ${outH} px ${state.format.toUpperCase()}${state.format === 'jpg' ? ` at ${Math.round(state.quality * 100)}% quality` : ''}. ${dpi}`;
  }
}

// ---------------------------------------------------------------------------
// Rendering
// ---------------------------------------------------------------------------
function renderPreview() {
  const p = state.preset;
  if (!p) {
    els.previewImg.hidden = true;
    els.emptyState.hidden = false;
    els.stageMeta.textContent = 'No image yet';
    els.stylePill.textContent = '—';
    renderMatchCard();
    updateMatchButton();
    return;
  }

  let svg;
  try {
    // Use a large intrinsic size for the preview so it fills the stage.
    const previewW = 1000;
    const previewH = Math.round(1000 * p.height / p.width);
    svg = generateSVG(p, { width: previewW, height: previewH });
  } catch (err) {
    console.error(err);
    toast('Could not draw the poster. Try another pattern style.');
    return;
  }

  previewUrl = showSvg(els.previewImg, previewUrl, svg);
  els.previewImg.hidden = false;
  els.emptyState.hidden = true;

  els.stageMeta.textContent = `${STYLE_LABELS[p.style] || p.style} · ${p.width} × ${p.height} px · ${p.ratioKey === 'custom' ? 'custom size' : p.ratioKey}`;
  els.stylePill.textContent = STYLE_LABELS[p.style] || p.style;
  renderMatchCard();
  updateMatchButton();
}

function renderAnalysisCard() {
  const src = state.preset && state.preset.source;
  if (!src || !src.summary) {
    els.analysisCard.hidden = true;
    return;
  }
  const s = src.summary;
  els.analysisCard.hidden = false;
  const matched = matchForPreset() && state.preset.style
    ? state.match.results.find((r) => r.style === state.preset.style)
    : null;
  els.analysisStyleBadge.textContent = matched ? `${STYLE_LABELS[state.preset.style] || state.preset.style} · ${Math.round(matched.score * 100)}%` : (s.styleLabel || 'Preset');

  els.analysisSwatches.innerHTML = '';
  const pal = (src.palette && src.palette.length ? src.palette : Object.values(state.preset.colors)).slice(0, 10);
  for (const hex of pal) {
    const sp = document.createElement('span');
    sp.style.background = hex;
    sp.title = hex;
    els.analysisSwatches.appendChild(sp);
  }

  els.analysisList.innerHTML = '';
  const pct = src.styleConfidence ? `${Math.round(src.styleConfidence * 100)}%` : '';
  const rows = [
    ['Pattern', matched ? `${STYLE_LABELS[state.preset.style] || state.preset.style} · ${Math.round(matched.score * 100)}% image match` : `${s.styleLabel}${pct ? ` · ${pct} match` : ''}`],
    ['Mood', s.moodText],
    ['Main visual', s.visualText],
    ['Title area', s.textText],
    ['Frame', s.frameText],
    ['Source', `${src.fileName}${src.imageWidth ? ` · ${src.imageWidth} × ${src.imageHeight} px` : ''}`],
  ];
  for (const [k, v] of rows) {
    const dt = document.createElement('dt');
    dt.textContent = k;
    const dd = document.createElement('dd');
    dd.textContent = v;
    els.analysisList.append(dt, dd);
  }
}

// ---------------------------------------------------------------------------
// Image match engine (uploaded image -> best poster recipe)
// ---------------------------------------------------------------------------
function matchForPreset() {
  return !!(state.match && state.preset && state.match.presetId === state.preset.id && state.match.results && state.match.results.length);
}

function canMatch() {
  return !!(state.preset && state.sourceImage && state.extracted && state.preset.source && state.preset.id === state.extracted.id);
}

function updateMatchButton() {
  if (!els.btnMatchImage) return;
  els.btnMatchImage.disabled = !canMatch() || !!state.matching;
}

function renderMatchCard() {
  const p = state.preset;
  if (!p || !matchForPreset()) {
    els.matchCard.hidden = true;
    return;
  }
  const results = state.match.results;
  const best = results[0];
  const bestPct = Math.round(best.score * 100);
  els.matchCard.hidden = false;
  els.matchBadge.textContent = `${results.length} patterns tried`;
  if (state.sourceThumb && els.matchSourceImg.getAttribute('src') !== state.sourceThumb) {
    els.matchSourceImg.src = state.sourceThumb;
  }
  try {
    const pw = 520;
    const ph = Math.max(120, Math.round((pw * p.height) / p.width));
    matchPreviewUrl = showSvg(els.matchBestImg, matchPreviewUrl, generateSVG({ ...p, style: best.style }, { width: pw, height: ph }));
  } catch (err) {
    console.warn('Match preview failed', err);
  }
  els.matchBestLabel.textContent = `Best match: ${best.label} · ${bestPct}%`;
  const curLabel = STYLE_LABELS[p.style] || p.style;
  if (p.style === best.style) {
    els.matchStatus.textContent = `SameLook drew ${results.length} patterns with your colours and layout. “${best.label}” looks closest to your image (${bestPct}%). Press another pattern to switch.`;
  } else {
    els.matchStatus.textContent = `Closest pattern is “${best.label}” (${bestPct}%). Your poster now uses “${curLabel}”. Press any pattern below to use it.`;
  }
  els.matchList.innerHTML = '';
  const top = results.slice(0, 6);
  if (!top.some((r) => r.style === p.style)) {
    const mine = results.find((r) => r.style === p.style);
    if (mine) top.push(mine);
  }
  for (const r of top) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'match-chip' + (r.style === p.style ? ' active' : '');
    b.dataset.style = r.style;
    b.setAttribute('aria-pressed', r.style === p.style ? 'true' : 'false');
    b.innerHTML = `<span>${escapeHtml(r.label)}</span><b>${Math.round(r.score * 100)}%</b>`;
    els.matchList.appendChild(b);
  }
}

async function startMatch() {
  if (!canMatch() || state.matching) return;
  const p = state.preset;
  const src = state.sourceImage;
  const token = ++matchToken;
  const baseStyle = p.style;
  state.matching = true;
  updateMatchButton();
  els.matchCard.hidden = false;
  els.matchBadge.textContent = 'Matching…';
  els.matchBestLabel.textContent = 'Best match';
  els.matchStatus.textContent = `Comparing ${STYLES.length} patterns with your image…`;
  els.matchList.innerHTML = '';
  if (state.sourceThumb) els.matchSourceImg.src = state.sourceThumb;
  let results;
  try {
    results = await matchRecipes(p, src, {
      onProgress: (done, total) => {
        if (token !== matchToken) return;
        els.matchStatus.textContent = done >= total
          ? 'Sorting the closest patterns…'
          : `Comparing pattern ${done + 1} of ${total} with your image…`;
      },
    });
  } catch (err) {
    console.error(err);
    if (token !== matchToken) return;
    state.matching = false;
    els.matchCard.hidden = true;
    updateMatchButton();
    toast('Could not match this image. Pick a pattern by hand.');
    return;
  }
  if (token !== matchToken) return;
  state.matching = false;
  if (state.preset !== p || !results.length) {
    updateMatchButton();
    return;
  }
  state.match = { results, presetId: p.id };
  const best = results[0];
  // Keep the user's own pick if they changed the pattern while matching ran.
  if (p.style === baseStyle && p.style !== best.style) {
    p.style = best.style;
    syncControls();
  }
  renderPreview();
  renderAnalysisCard();
  scheduleDraftSave();
  toast(`Best match: ${best.label} (${Math.round(best.score * 100)}%).`);
}

function renderPresetList() {
  const list = els.presetList;
  list.innerHTML = '';
  els.presetCount.textContent = String(state.saved.length);

  if (!state.saved.length) {
    const p = document.createElement('p');
    p.className = 'preset-empty';
    p.textContent = 'No saved presets yet. Upload an image, adjust it, then press Save.';
    list.appendChild(p);
    refreshSetSourceOptions();
    refreshJpgSourceOptions();
    refreshPngSourceOptions();
    refreshSeSourceOptions();
    return;
  }

  for (const entry of state.saved) {
    const item = document.createElement('div');
    item.className = 'preset-item' + (state.preset && state.preset.id === entry.id ? ' active' : '');
    item.dataset.id = entry.id;

    const loadBtn = document.createElement('button');
    loadBtn.type = 'button';
    loadBtn.className = 'preset-load';
    loadBtn.dataset.act = 'load';
    loadBtn.title = 'Load preset';

    const img = document.createElement('img');
    img.className = 'preset-thumb';
    img.alt = '';
    img.loading = 'lazy';
    try {
      const norm = normalizePreset(entry.preset);
      const th = Math.max(60, Math.round(160 * norm.height / norm.width));
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(generateSVG(norm, { width: 160, height: th }));
    } catch (err) {
      console.warn('Thumbnail failed', err);
    }

    const info = document.createElement('span');
    info.className = 'preset-info';
    const strong = document.createElement('strong');
    strong.textContent = entry.name;
    const small = document.createElement('small');
    small.textContent = `${STYLE_LABELS[entry.preset.style] || entry.preset.style} · ${entry.preset.width}×${entry.preset.height}`;
    info.append(strong, small);
    const tag = entry.studio && entry.studio !== 'all' ? entry.studio : null;
    if (tag) {
      const chip = document.createElement('span');
      chip.className = 'preset-tag';
      chip.dataset.studio = tag;
      chip.textContent = STUDIO_LABELS[tag] || tag;
      chip.title = 'Shows in ' + (STUDIO_LABELS[tag] || tag);
      info.append(chip);
    }
    loadBtn.append(img, info);

    const acts = document.createElement('div');
    acts.className = 'preset-acts';

    const dup = document.createElement('button');
    dup.type = 'button';
    dup.dataset.act = 'dup';
    dup.title = 'Duplicate preset';
    dup.setAttribute('aria-label', 'Duplicate ' + entry.name);
    dup.innerHTML = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="8" y="8" width="12" height="12" rx="2"></rect><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"></path></svg>';

    const del = document.createElement('button');
    del.type = 'button';
    del.dataset.act = 'del';
    del.title = 'Delete preset';
    del.setAttribute('aria-label', 'Delete ' + entry.name);
    del.innerHTML = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16"></path><path d="M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"></path><path d="m6 7 1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12"></path><path d="M10 11v6M14 11v6"></path></svg>';

    acts.append(dup, del);
    item.append(loadBtn, acts);
    list.appendChild(item);
  }
  refreshSetSourceOptions();
  refreshJpgSourceOptions();
  refreshPngSourceOptions();
  refreshSeSourceOptions();
}

function commit(opts = {}) {
  if (!state.preset) return;
  renderPreview();
  if (opts.sync) syncControls();
  scheduleDraftSave();
}

// ---------------------------------------------------------------------------
// Preset actions
// ---------------------------------------------------------------------------
function saveCurrentPreset() {
  const p = state.preset;
  if (!p) {
    toast('Upload an image first.');
    return;
  }
  let name = els.presetName.value.trim();
  if (!name && p.name) name = p.name;
  if (!name) {
    els.presetName.focus();
    toast('Type a name for the preset first.');
    return;
  }
  name = name.slice(0, 48);

  const idx = state.saved.findIndex((s) => s.name.toLowerCase() === name.toLowerCase());
  const presetCopy = deepClone(p);
  presetCopy.name = name;

  let message;
  if (idx >= 0) {
    presetCopy.id = state.saved[idx].id;
    state.saved[idx] = { ...state.saved[idx], name, savedAt: Date.now(), preset: presetCopy };
    message = `Updated "${name}".`;
  } else {
    const id = uid('preset');
    presetCopy.id = id;
    state.saved.unshift({ id, name, savedAt: Date.now(), studio: 'all', preset: presetCopy });
    message = `Saved "${name}".`;
  }
  p.id = presetCopy.id;
  p.name = name;

  if (persistSaved()) {
    renderPresetList();
    scheduleDraftSave();
    toast(message);
  }
}

function loadSavedEntry(id) {
  const entry = state.saved.find((s) => s.id === id);
  if (!entry) return;
  const preset = normalizePreset(deepClone(entry.preset));
  preset.id = entry.id;
  preset.name = entry.name;
  state.preset = preset;
  els.presetName.value = entry.name;
  syncControls();
  renderPreview();
  renderAnalysisCard();
  renderPresetList();
  scheduleDraftSave();
  toast(`Loaded "${entry.name}".`);
}

function onPresetListClick(e) {
  const btn = e.target.closest('button[data-act]');
  if (!btn) return;
  const item = btn.closest('.preset-item');
  if (!item) return;
  const id = item.dataset.id;
  const act = btn.dataset.act;
  const entry = state.saved.find((s) => s.id === id);
  if (!entry) return;

  if (act === 'load') {
    loadSavedEntry(id);
  } else if (act === 'dup') {
    const name = uniqueName(entry.name + ' copy', state.saved.map((s) => s.name));
    const copyPreset = duplicatePreset(entry.preset, name);
    const copy = { id: uid('preset'), name, savedAt: Date.now(), studio: entry.studio || 'all', preset: copyPreset };
    copyPreset.id = copy.id;
    copyPreset.name = name;
    state.saved.unshift(copy);
    if (persistSaved()) {
      renderPresetList();
      scheduleDraftSave();
      toast(`Duplicated as "${name}".`);
    }
  } else if (act === 'del') {
    if (!window.confirm(`Delete preset "${entry.name}"? This cannot be undone.`)) return;
    state.saved = state.saved.filter((s) => s.id !== id);
    persistSaved();
    renderPresetList();
    scheduleDraftSave();
    toast(`Deleted "${entry.name}".`);
  }
}

// Import preset JSON files. Each preset goes to its own studio field, or to the menu choice.
async function handleImportFiles(fileList) {
  const files = Array.from(fileList || []);
  if (!files.length) return;
  const studio = normalizeStudio(els.importStudio.value) || 'jpg';
  const names = state.saved.map((s) => s.name);
  const added = [];
  let skipped = 0;
  let badFiles = 0;

  for (const file of files) {
    let text = '';
    try {
      text = await file.text();
    } catch {
      badFiles++;
      continue;
    }
    const res = parsePresetsFile(text, studio, { existingNames: names, makeId: () => uid('preset') });
    if (res.error) { badFiles++; continue; }
    for (const e of res.entries) added.push(e);
    names.push(...res.entries.map((e) => e.name));
    skipped += res.skipped;
  }

  if (added.length) {
    const before = state.saved;
    state.saved = [...added, ...state.saved];
    if (!persistSaved()) {
      state.saved = before;
    } else {
      renderPresetList();
      scheduleDraftSave();
    }
  }

  if (!added.length) {
    toast(badFiles && !skipped
      ? 'Could not read that file. Please pick a preset JSON file.'
      : 'No presets found in that file.');
    return;
  }
  const parts = [];
  if (badFiles) parts.push(`${badFiles} file${badFiles === 1 ? '' : 's'} could not be read`);
  if (skipped) parts.push(`${skipped} item${skipped === 1 ? '' : 's'} skipped`);
  toast(`Imported ${added.length} preset${added.length === 1 ? '' : 's'}.` + (parts.length ? ' ' + parts.join(', ') + '.' : ''));
}

function loadSample() {
  const samples = builtInSamples();
  const s = samples[Math.floor(Math.random() * samples.length)];
  const preset = normalizePreset(deepClone(s));
  state.preset = preset;
  els.presetName.value = s.name;
  syncControls();
  renderPreview();
  renderAnalysisCard();
  renderPresetList();
  scheduleDraftSave();
  toast(`Loaded "${s.name}". Tweak it or upload your own poster.`);
}

// ---------------------------------------------------------------------------
// Upload + analysis
// ---------------------------------------------------------------------------
function loadImageFromFile(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Image load failed')); };
    img.src = url;
  });
}

async function handleFile(file) {
  if (!file) return;
  const isImage = /^image\/(jpeg|jpg|png|webp)$/i.test(file.type || '') || /\.(jpe?g|png|webp)$/i.test(file.name || '');
  if (!isImage) {
    toast('Please choose a JPG, PNG or WebP image.');
    return;
  }
  if (file.size > 30 * 1024 * 1024) {
    toast('That image is larger than 30 MB. Please use a smaller file.');
    return;
  }

  els.dropzone.classList.add('busy');
  try {
    const img = await loadImageFromFile(file);
    const maxSide = 220;
    const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
    const aw = Math.max(8, Math.round(img.naturalWidth * scale));
    const ah = Math.max(8, Math.round(img.naturalHeight * scale));
    const canvas = document.createElement('canvas');
    canvas.width = aw;
    canvas.height = ah;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, 0, 0, aw, ah);
    const imageData = ctx.getImageData(0, 0, aw, ah);

    const analysis = analyzeImageData(imageData);
    const preset = createPresetFromAnalysis(analysis, {
      fileName: file.name,
      imageWidth: img.naturalWidth,
      imageHeight: img.naturalHeight,
    });

    state.preset = normalizePreset(preset);
    state.preset.name = '';
    state.extracted = normalizePreset(deepClone(preset));
    state.sourceImage = img;
    state.sourceThumb = sourceThumbData(img);
    state.match = null;
    state.matching = false;
    matchToken++;

    const base = (file.name || 'poster').replace(/\.[^.]+$/, '').replace(/[_\-.]+/g, ' ').replace(/\s+/g, ' ').trim();
    const suggested = base ? (base.charAt(0).toUpperCase() + base.slice(1)).slice(0, 36) : 'New preset';
    els.presetName.value = uniqueName(suggested, state.saved.map((s) => s.name));

    syncControls();
    renderPreview();
    renderAnalysisCard();
    renderPresetList();
    refreshSetSourceOptions();
    scheduleDraftSave();

    toast(`Preset extracted: ${analysis.summary.styleLabel.toLowerCase()}. Adjust it, then press Save.`);
    // Try every pattern and switch to the closest one.
    startMatch();
  } catch (err) {
    console.error(err);
    toast('Could not read that image. Try another JPG.');
  } finally {
    els.dropzone.classList.remove('busy');
  }
}

// ---------------------------------------------------------------------------
// Download
// ---------------------------------------------------------------------------
function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

// Render n files and download each as its own file, with a short pause between them.
// Returns the number of saved files, or -1 after showing an error toast.
async function downloadEach(n, progressBtn, renderFile, getName, hint) {
  let done = 0;
  try {
    for (let i = 0; i < n; i++) {
      if (progressBtn) progressBtn.textContent = `Saving ${i + 1} of ${n}…`;
      downloadBlob(await renderFile(i), getName(i));
      done++;
      await new Promise((r) => setTimeout(r, 450));
    }
    return done;
  } catch (err) {
    console.error(err);
    toast(`Saved ${done} of ${n} files. ${hint}`);
    return -1;
  }
}

// Render n files, pack them into one ZIP and download it.
async function downloadZip(n, progressBtn, renderFile, getName, zipName, unitLabel) {
  const files = [];
  for (let i = 0; i < n; i++) {
    progressBtn.textContent = `Packing ${i + 1} of ${n}…`;
    const blob = await renderFile(i);
    files.push({ name: getName(i), data: new Uint8Array(await blob.arrayBuffer()) });
  }
  const bytes = createZipBytes(files);
  downloadBlob(new Blob([bytes], { type: 'application/zip' }), zipName);
  toast(`ZIP downloaded: ${n} ${unitLabel} (${(bytes.length / 1048576).toFixed(1)} MB).`);
}

// Add the DPI value to a canvas JPEG or PNG and return the final Blob.
async function blobWithDpi(raw, format, dpi) {
  const bytes = new Uint8Array(await raw.arrayBuffer());
  const withDpi = format === 'jpg' ? setJpegDpi(bytes, dpi) : setPngDpi(bytes, dpi);
  return new Blob([withDpi], { type: format === 'jpg' ? 'image/jpeg' : 'image/png' });
}

function loadImageFromBlob(blob) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('SVG could not be rendered')); };
    img.src = url;
  });
}

function escapeHtml(text) {
  return String(text).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function svgToImage(svg) {
  return loadImageFromBlob(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }));
}

// Add fine film grain directly to the canvas pixels, so it is baked into the JPG file.
function applyCanvasGrain(ctx, w, h, amount, seed) {
  const amp = clamp(amount, 0, 1) * 60;
  if (amp <= 0.01) return;
  const rng = mulberry32((seed >>> 0) || 1);
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (rng() * 2 - 1) * amp;
    d[i] = clamp(d[i] + n, 0, 255);
    d[i + 1] = clamp(d[i + 1] + n, 0, 255);
    d[i + 2] = clamp(d[i + 2] + n, 0, 255);
  }
  ctx.putImageData(img, 0, 0);
}

// Shared raster export: draw one preset SVG on a canvas and return a JPG or PNG blob.
// opts.grain (0..1) adds film grain to the pixels and opts.grainSeed makes it repeatable.
async function renderPresetToBlob(preset, outW, format, quality, opts = {}) {
  const outH = Math.round(outW * preset.height / preset.width);
  const grain = format === 'jpg' ? clamp(Number(opts.grain) || 0, 0, 1) : 0;
  const src = grain > 0 ? { ...preset, grain: false } : preset;
  const svg = generateSVG(src, { width: outW, height: outH });
  const img = await svgToImage(svg);
  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = preset.colors.bg;
  ctx.fillRect(0, 0, outW, outH);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, outW, outH);
  if (grain > 0) applyCanvasGrain(ctx, outW, outH, grain, opts.grainSeed || 1);
  const mime = format === 'png' ? 'image/png' : 'image/jpeg';
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, mime, format === 'jpg' ? quality : undefined));
  if (!blob) throw new Error('Canvas export failed');
  return blob;
}

async function handleDownload() {
  const p = state.preset;
  if (!p) return;
  const fmt = state.format;
  const slug = slugify(p.name || els.presetName.value || 'poster', 40, 'poster');

  els.btnDownload.disabled = true;
  els.btnDownload.textContent = 'Preparing…';

  try {
    if (fmt === 'svg') {
      const svg = generateSVG(p, { width: p.width, height: p.height });
      downloadBlob(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }), `${slug}-${p.width}x${p.height}.svg`);
      toast('SVG downloaded.');
    } else {
      const outW = state.exportWidth;
      const outH = Math.round(outW * p.height / p.width);
      const blob = await renderPresetToBlob(p, outW, fmt, state.quality);
      downloadBlob(blob, `${slug}-${outW}x${outH}.${fmt === 'png' ? 'png' : 'jpg'}`);
      toast(`${fmt.toUpperCase()} downloaded (${outW} × ${outH} px).`);
    }
  } catch (err) {
    console.error(err);
    toast('Download failed. Try a smaller output width.');
  } finally {
    syncExportControls();
  }
}

// ---------------------------------------------------------------------------
// Poster-Set Studio
// ---------------------------------------------------------------------------
function setView(view) {
  const v = view === 'set' || view === 'jpg' || view === 'png' || view === 'seamless' ? view : 'maker';
  els.makerWorkspace.hidden = v !== 'maker';
  els.setStudio.hidden = v !== 'set';
  els.jpgStudio.hidden = v !== 'jpg';
  els.pngStudio.hidden = v !== 'png';
  els.seamlessStudio.hidden = v !== 'seamless';
  els.viewTabs.querySelectorAll('button').forEach((b) => {
    const on = b.dataset.view === v;
    b.classList.toggle('active', on);
    b.setAttribute('aria-selected', on ? 'true' : 'false');
  });
  els.btnSaveTop.hidden = v !== 'maker';
  if (v === 'set') {
    refreshSetSourceOptions();
    syncSetControls();
    renderSet();
  }
  if (v === 'jpg') {
    refreshJpgSourceOptions();
    syncJpgControls();
    renderJpg();
  }
  if (v === 'png') {
    refreshPngSourceOptions();
    syncPngControls();
    renderPng();
  }
  if (v === 'seamless') {
    refreshSeSourceOptions();
    syncSeControls();
    renderSe();
  }
  window.scrollTo({ top: 0, behavior: 'auto' });
}

function resolveSourcePreset(sourceKey) {
  if (sourceKey === 'current') return state.preset;
  if (sourceKey === 'extracted') return state.extracted;
  if (typeof sourceKey === 'string' && sourceKey.startsWith('saved:')) {
    const entry = state.saved.find((s) => s.id === sourceKey.slice(6));
    return entry ? entry.preset : null;
  }
  return null;
}

function refreshSetSourceOptions() {
  refreshSourceOptions(els.setSource, state.set && state.set.sourceKey, updateSetBuildButtons, 'set');
}

function updateSetBuildButtons() {
  const hasSource = !!resolveSourcePreset(els.setSource.value);
  const hasSet = !!state.set;
  els.btnBuildSet.disabled = !hasSource;
  els.btnBuildSet.textContent = hasSet ? 'New set' : 'Build set';
  els.btnReloadSource.disabled = !hasSource || !hasSet;
  els.btnSetEmptyBuild.disabled = !hasSource;
  els.btnSetEmptyBuild.textContent = hasSource ? 'Build set' : 'Upload a JPG in Preset Maker first';
  els.setSourceHint.textContent = hasSet
    ? '“New set” makes a new random version of all 4 posters. “Reload source” reads the chosen preset again.'
    : hasSource
      ? 'Pick a mode and arrangement, then press Build set.'
      : 'No preset yet. Go to Preset Maker, upload a JPG or load a saved preset.';
}

function buildSetFromSource(announce = true) {
  const sourceKey = els.setSource.value;
  const base = resolveSourcePreset(sourceKey);
  if (!base) {
    toast('Pick a preset first. Upload a JPG in Preset Maker or save a preset.');
    return false;
  }
  const mode = SET_MODES[els.setMode.value] ? els.setMode.value : 'layouts';
  const arrBtn = els.setArrangement.querySelector('button.active');
  const arrangement = arrBtn ? arrBtn.dataset.v : 'row';
  const recipeMix = RECIPE_MIXES[els.setRecipeMix.value] ? els.setRecipeMix.value : 'same';
  state.set = createSet(base, sourceKey, mode, arrangement, recipeMix);
  syncSetControls();
  renderSet();
  scheduleDraftSave();
  if (announce) toast('Set built: 4 posters.');
  return true;
}

function syncSetControls() {
  const s = state.set;
  const has = !!s;

  els.setMode.disabled = false;
  els.setArrangement.querySelectorAll('button').forEach((b) => { b.disabled = false; });
  setControlsDisabled(els.setEditCard, !has);
  setControlsDisabled(els.setExportCard, !has);
  updateSetBuildButtons();

  if (!has) {
    els.setModeBadge.textContent = '—';
    els.setArrangementBadge.textContent = '—';
    els.setExportBadge.textContent = '—';
    els.setMeta.textContent = 'No set yet';
    els.setPostersCard.hidden = true;
    els.setPosters.innerHTML = '';
    els.setCustomSizeRow.hidden = true;
    updateSetExportUI();
    return;
  }

  els.setMode.value = s.mode;
  if (els.setRecipeMix) els.setRecipeMix.value = s.recipeMix || 'same';
  setSeg(els.setArrangement, s.arrangement);
  els.setModeBadge.textContent = SET_MODES[s.mode].short;
  els.setArrangementBadge.textContent = arrangementLabel(s.arrangement);
  els.setExportBadge.textContent = arrangementLabel(s.arrangement);

  if (document.activeElement !== els.setTitle) els.setTitle.value = s.title;
  if (document.activeElement !== els.setSubtitle) els.setSubtitle.value = s.subtitle;
  els.setFont.value = s.font;
  els.setRatio.value = s.ratioKey;
  els.setCustomSizeRow.hidden = s.ratioKey !== 'custom';
  els.setWidth.value = s.width;
  els.setHeight.value = s.height;
  syncColorInputs('s', s.colors);

  setSeg(els.setSizeBy, s.sizeBy);
  els.setSizeLabel.textContent = s.sizeBy === 'sheet' ? 'Sheet width' : 'Poster width';
  const widths = s.sizeBy === 'sheet' ? SHEET_WIDTHS : POSTER_WIDTHS;
  els.setSizeValue.innerHTML = widths.map((w) => `<option value="${w}">${w} px</option>`).join('');
  els.setSizeValue.value = String(s.sizeBy === 'sheet' ? s.sheetWidth : s.posterWidth);
  els.setQuality.value = String(s.quality);
  els.setQualityVal.textContent = Math.round(s.quality * 100) + '%';

  updateSetExportUI();
}

function updateSetExportUI() {
  const s = state.set;
  const has = !!s;
  const busy = setBusy;
  els.btnSheetJpg.disabled = !has || busy;
  els.btnSheetSvg.disabled = !has || busy;
  els.btnAllJpg.disabled = !has || busy;
  els.btnSheetJpg.textContent = busy ? 'Preparing…' : 'Download sheet JPG';
  if (!has) {
    els.setExportHint.textContent = 'Build a set to export it.';
    return;
  }
  const d = computeSheetDims(s);
  const arr = arrangementLabel(s.arrangement);
  const q = Math.round(s.quality * 100);
  els.setExportHint.textContent = `Sheet: ${d.sheetW} × ${d.sheetH} px JPG at ${q}% quality (${arr}, gap ${d.gap} px). At 300 DPI the sheet prints about ${(d.sheetW / 300).toFixed(1)} × ${(d.sheetH / 300).toFixed(1)} in. Each poster on the sheet: ${d.posterW} × ${d.posterH} px. Separate poster files: ${d.individualW} × ${d.individualH} px.`;
}

function posterVariantText(s, i) {
  const layoutVariant = s.mode === 'colors' ? 0 : (s.layoutVariants[i] ?? 0);
  const paletteVariant = s.mode === 'layouts' ? 0 : (s.paletteVariants ? (s.paletteVariants[i] ?? i) : i);
  if (s.mode === 'layouts') return LAYOUT_LABELS[layoutVariant] || 'Layout';
  if (s.mode === 'colors') return PALETTE_LABELS[paletteVariant] || 'Colors';
  return `${LAYOUT_LABELS[layoutVariant] || 'Layout'} · ${PALETTE_LABELS[paletteVariant] || 'Colors'}`;
}

function renderSet() {
  const s = state.set;
  if (!s) {
    els.setPreviewImg.hidden = true;
    els.setEmpty.hidden = false;
    els.setPostersCard.hidden = true;
    els.setPosters.innerHTML = '';
    els.setMeta.textContent = 'No set yet';
    els.setModeBadge.textContent = '—';
    els.setArrangementBadge.textContent = '—';
    els.setExportBadge.textContent = '—';
    updateSetExportUI();
    updateSetBuildButtons();
    return;
  }

  const posters = buildSetPosters(s);
  const ratio = s.height / s.width;
  const arr = arrangementLabel(s.arrangement);
  const modeLabel = SET_MODES[s.mode].short;

  // Sheet preview
  try {
    const pw = 520;
    const ph = Math.round(pw * ratio);
    const svg = generateSheetSVG(posters, s.arrangement, {
      posterWidth: pw, posterHeight: ph, gap: Math.round(pw * 0.03), background: SHEET_BG,
    });
    setPreviewUrl = showSvg(els.setPreviewImg, setPreviewUrl, svg);
    els.setPreviewImg.hidden = false;
    els.setEmpty.hidden = true;
  } catch (err) {
    console.error(err);
    toast('Could not draw the set preview.');
  }

  els.setMeta.textContent = `${modeLabel} · ${arr} · ${s.width} × ${s.height} px · ${STYLE_LABELS[s.base.style] || s.base.style}`;
  els.setModeBadge.textContent = modeLabel;
  els.setArrangementBadge.textContent = arr;
  els.setExportBadge.textContent = arr;

  // Poster cards
  els.setPostersCard.hidden = false;
  els.setPosters.innerHTML = '';
  const thumbW = 320;
  const thumbH = Math.round(thumbW * ratio);
  posters.forEach((p, i) => {
    const card = document.createElement('div');
    card.className = 'set-poster';
    card.dataset.index = String(i);

    const img = document.createElement('img');
    img.className = 'set-poster-thumb';
    img.alt = `Poster ${i + 1}`;
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(generateSVG(p, { width: thumbW, height: thumbH }));

    const name = document.createElement('div');
    name.className = 'set-poster-name';
    name.textContent = `Poster ${i + 1}`;

    const meta = document.createElement('div');
    meta.className = 'set-poster-meta';
    meta.textContent = posterVariantText(s, i);

    const acts = document.createElement('div');
    acts.className = 'set-poster-acts';
    const shuffle = document.createElement('button');
    shuffle.type = 'button';
    shuffle.className = 'btn btn-soft';
    shuffle.dataset.act = 'shuffle';
    shuffle.textContent = 'Shuffle';
    shuffle.title = 'Shuffle this one';
    shuffle.setAttribute('aria-label', `Shuffle poster ${i + 1} only`);
    const mini = document.createElement('div');
    mini.className = 'set-poster-mini';
    const jpg = document.createElement('button');
    jpg.type = 'button';
    jpg.className = 'btn btn-ghost';
    jpg.dataset.act = 'jpg';
    jpg.textContent = 'JPG';
    jpg.title = `Download poster ${i + 1} as JPG`;
    const svgBtn = document.createElement('button');
    svgBtn.type = 'button';
    svgBtn.className = 'btn btn-ghost';
    svgBtn.dataset.act = 'svg';
    svgBtn.textContent = 'SVG';
    svgBtn.title = `Download poster ${i + 1} as SVG`;
    mini.append(jpg, svgBtn);
    acts.append(shuffle, mini);

    card.append(img, name, meta, acts);
    els.setPosters.appendChild(card);
  });

  updateSetExportUI();
  updateSetBuildButtons();
}

function setSlug() {
  const s = state.set;
  return slugify(s.title || (s.base && s.base.name) || 'poster-set', 40, 'poster-set');
}

function setBusyState(busy) {
  setBusy = busy;
  updateSetExportUI();
  els.setPosters.querySelectorAll('button').forEach((b) => { b.disabled = busy; });
}

async function downloadPosterFile(index, format) {
  const s = state.set;
  if (!s || setBusy) return;
  const posters = buildSetPosters(s);
  const p = posters[index];
  if (!p) return;
  const d = computeSheetDims(s);
  const slug = setSlug();
  setBusyState(true);
  try {
    if (format === 'svg') {
      const svg = generateSVG(p, { width: d.individualW, height: d.individualH });
      downloadBlob(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }), `${slug}-poster-${index + 1}-${d.individualW}x${d.individualH}.svg`);
      toast(`Poster ${index + 1} SVG downloaded.`);
    } else {
      const blob = await renderPresetToBlob(p, d.individualW, 'jpg', s.quality);
      downloadBlob(blob, `${slug}-poster-${index + 1}-${d.individualW}x${d.individualH}.jpg`);
      toast(`Poster ${index + 1} JPG downloaded (${d.individualW} × ${d.individualH} px).`);
    }
  } catch (err) {
    console.error(err);
    toast('Download failed. Try a smaller size.');
  } finally {
    setBusyState(false);
  }
}

async function downloadAllPostersJpg() {
  const s = state.set;
  if (!s || setBusy) return;
  const posters = buildSetPosters(s);
  const d = computeSheetDims(s);
  const slug = setSlug();
  setBusyState(true);
  const done = await downloadEach(posters.length, null,
    (i) => renderPresetToBlob(posters[i], d.individualW, 'jpg', s.quality),
    (i) => `${slug}-poster-${i + 1}-${d.individualW}x${d.individualH}.jpg`,
    'Try one poster at a time.');
  setBusyState(false);
  if (done === posters.length) toast(`${posters.length} JPG files downloaded (${d.individualW} × ${d.individualH} px each).`);
}

async function downloadSheetJpg() {
  const s = state.set;
  if (!s || setBusy) return;
  const posters = buildSetPosters(s);
  const d = computeSheetDims(s);
  const slug = setSlug();
  const arrTag = s.arrangement === 'row' ? '1x4' : '2x2';
  setBusyState(true);
  try {
    const canvas = document.createElement('canvas');
    canvas.width = d.sheetW;
    canvas.height = d.sheetH;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = SHEET_BG;
    ctx.fillRect(0, 0, d.sheetW, d.sheetH);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    for (let i = 0; i < posters.length; i++) {
      const svg = generateSVG(posters[i], { width: d.posterW, height: d.posterH });
      const img = await svgToImage(svg);
      const col = i % d.cols;
      const row = Math.floor(i / d.cols);
      const x = d.gap + col * (d.posterW + d.gap);
      const y = d.gap + row * (d.posterH + d.gap);
      ctx.drawImage(img, x, y, d.posterW, d.posterH);
    }
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', s.quality));
    if (!blob) throw new Error('Canvas export failed');
    downloadBlob(blob, `${slug}-sheet-${arrTag}-${d.sheetW}x${d.sheetH}.jpg`);
    toast(`Sheet JPG downloaded (${d.sheetW} × ${d.sheetH} px).`);
  } catch (err) {
    console.error(err);
    toast('Sheet download failed. Try a smaller sheet width.');
  } finally {
    setBusyState(false);
  }
}

function downloadSheetSvg() {
  const s = state.set;
  if (!s || setBusy) return;
  try {
    const posters = buildSetPosters(s);
    const d = computeSheetDims(s);
    const slug = setSlug();
    const arrTag = s.arrangement === 'row' ? '1x4' : '2x2';
    const svg = generateSheetSVG(posters, s.arrangement, {
      posterWidth: d.posterW, posterHeight: d.posterH, gap: d.gap, background: SHEET_BG,
    });
    downloadBlob(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }), `${slug}-sheet-${arrTag}-${d.sheetW}x${d.sheetH}.svg`);
    toast(`Sheet SVG downloaded (${d.sheetW} × ${d.sheetH}).`);
  } catch (err) {
    console.error(err);
    toast('Sheet SVG download failed.');
  }
}

function bindSetEvents() {
  els.viewTabs.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-view]');
    if (b) setView(b.dataset.view);
  });

  els.setSource.addEventListener('change', () => {
    if (state.set) {
      buildSetFromSource(false);
      toast('Set rebuilt from the new source.');
    } else {
      updateSetBuildButtons();
    }
  });

  els.setMode.addEventListener('change', () => {
    if (!state.set) return;
    state.set.mode = SET_MODES[els.setMode.value] ? els.setMode.value : 'layouts';
    syncSetControls();
    renderSet();
    scheduleDraftSave();
  });

  if (els.setRecipeMix) els.setRecipeMix.addEventListener('change', () => {
    if (!state.set) return;
    applySetRecipeMix(state.set, els.setRecipeMix.value);
    syncSetControls();
    renderSet();
    scheduleDraftSave();
  });

  segClick(els.setArrangement, (v) => {
    if (state.set) {
      state.set.arrangement = v === 'grid' ? 'grid' : 'row';
      syncSetControls();
      renderSet();
      scheduleDraftSave();
    } else {
      setSeg(els.setArrangement, v);
    }
  });

  els.btnBuildSet.addEventListener('click', () => {
    if (!state.set) {
      buildSetFromSource(true);
      return;
    }
    newSetSeed(state.set);
    syncSetControls();
    renderSet();
    scheduleDraftSave();
    toast('New set made. All 4 posters changed.');
  });

  els.btnReloadSource.addEventListener('click', () => {
    if (buildSetFromSource(false)) toast('Set rebuilt from the source preset.');
  });

  els.btnSetEmptyBuild.addEventListener('click', () => buildSetFromSource(true));

  // Set-wide text edits
  els.setTitle.addEventListener('input', () => {
    if (!state.set) return;
    state.set.title = els.setTitle.value;
    renderSet();
    scheduleDraftSave();
  });
  els.setSubtitle.addEventListener('input', () => {
    if (!state.set) return;
    state.set.subtitle = els.setSubtitle.value;
    renderSet();
    scheduleDraftSave();
  });
  els.setFont.addEventListener('change', () => {
    if (!state.set) return;
    state.set.font = els.setFont.value;
    renderSet();
    scheduleDraftSave();
  });
  const refreshSet = () => {
    syncSetControls();
    renderSet();
    scheduleDraftSave();
  };
  bindRatioSelect(els.setRatio, () => state.set, refreshSet);
  bindSizeInputs(els.setWidth, els.setHeight, () => state.set, (s, w, h) => {
    s.width = w;
    s.height = h;
    s.ratioKey = 'custom';
  }, refreshSet);

  // Set colors
  const applyColor = makeColorApplier('s', () => state.set, renderSet);
  bindColorInputs('s', () => state.set, applyColor);
  bindPalette(els.btnSetRandomColors, els.btnSetSwap, () => state.set, refreshSet,
    'New palette for the set.', 'Background and accent swapped for the set.');

  // Poster cards: shuffle / JPG / SVG
  els.setPosters.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-act]');
    if (!btn || !state.set) return;
    const card = btn.closest('.set-poster');
    if (!card) return;
    const index = parseInt(card.dataset.index, 10);
    const act = btn.dataset.act;
    if (act === 'shuffle') {
      shuffleSetPoster(state.set, index);
      renderSet();
      scheduleDraftSave();
      toast(`Poster ${index + 1} shuffled. The other 3 did not change.`);
    } else if (act === 'jpg') {
      downloadPosterFile(index, 'jpg');
    } else if (act === 'svg') {
      downloadPosterFile(index, 'svg');
    }
  });

  // Export controls
  segClick(els.setSizeBy, (v) => {
    const s = state.set;
    if (!s) return;
    s.sizeBy = v === 'poster' ? 'poster' : 'sheet';
    syncSetControls();
    renderSet();
    scheduleDraftSave();
  });
  els.setSizeValue.addEventListener('change', () => {
    const s = state.set;
    if (!s) return;
    const val = parseInt(els.setSizeValue.value, 10);
    if (s.sizeBy === 'sheet') s.sheetWidth = SHEET_WIDTHS.includes(val) ? val : 3000;
    else s.posterWidth = POSTER_WIDTHS.includes(val) ? val : 1080;
    updateSetExportUI();
    scheduleDraftSave();
  });
  els.setQuality.addEventListener('input', () => {
    const s = state.set;
    if (!s) return;
    s.quality = clamp(parseFloat(els.setQuality.value) || 0.92, 0.5, 1);
    els.setQualityVal.textContent = Math.round(s.quality * 100) + '%';
    updateSetExportUI();
    scheduleDraftSave();
  });
  els.btnSheetJpg.addEventListener('click', downloadSheetJpg);
  els.btnSheetSvg.addEventListener('click', downloadSheetSvg);
  els.btnAllJpg.addEventListener('click', downloadAllPostersJpg);
}

// ---------------------------------------------------------------------------
// JPG Studio
// ---------------------------------------------------------------------------
function refreshJpgSourceOptions() {
  refreshSourceOptions(els.jpgSource, state.batch && state.batch.sourceKey, updateJpgBuildButtons, 'jpg');
}

function updateJpgBuildButtons() {
  const hasSource = !!resolveSourcePreset(els.jpgSource.value);
  const hasBatch = !!state.batch;
  els.btnBuildBatch.disabled = !hasSource;
  els.btnBuildBatch.textContent = hasBatch ? 'New batch' : 'Build batch';
  els.btnReloadBatchSource.disabled = !hasSource || !hasBatch;
  els.btnJpgEmptyBuild.disabled = !hasSource;
  els.btnJpgEmptyBuild.textContent = hasSource ? 'Build batch' : 'Upload a JPG in Preset Maker first';
  els.jpgSourceHint.textContent = hasBatch
    ? '“New batch” makes a new random version of every poster. “Reload source” reads the chosen preset again.'
    : hasSource
      ? 'Pick a mode and how many posters, then press Build batch.'
      : 'No preset yet. Go to Preset Maker, upload a JPG or load a saved preset.';
}

// Which count button should look active for this batch (4, 8, 12, 16 or custom).
function countChoiceFor(count) {
  return BATCH_COUNTS.includes(count) ? String(count) : 'custom';
}

function buildBatchFromSource(announce = true) {
  const sourceKey = els.jpgSource.value;
  const base = resolveSourcePreset(sourceKey);
  if (!base) {
    toast('Pick a preset first. Upload a JPG in Preset Maker or save a preset.');
    return false;
  }
  const mode = JPG_MODES[els.jpgMode.value] ? els.jpgMode.value : 'designs';
  const active = els.jpgCount.querySelector('button.active');
  const choice = active ? active.dataset.v : '8';
  const count = choice === 'custom' ? clampBatchCount(els.jpgCountCustom.value) : clampBatchCount(Number(choice));
  state.batch = createBatch(base, sourceKey, count, mode);
  syncJpgControls();
  renderJpg();
  scheduleDraftSave();
  if (announce) toast(`Batch built: ${count} posters.`);
  return true;
}

function syncJpgControls() {
  const b = state.batch;
  const has = !!b;

  els.jpgMode.disabled = false;
  els.jpgCount.querySelectorAll('button').forEach((btn) => { btn.disabled = false; });
  els.jpgCountCustom.disabled = false;
  setControlsDisabled(els.jpgEditCard, !has);
  setControlsDisabled(els.jpgExportCard, !has);
  updateJpgBuildButtons();

  if (!has) {
    els.jpgModeBadge.textContent = '—';
    els.jpgPreviewBadge.textContent = '—';
    els.jpgExportBadge.textContent = '—';
    els.jpgPreviewMeta.textContent = 'No batch yet';
    els.jpgGridCard.hidden = true;
    els.jpgGrid.innerHTML = '';
    els.jpgCustomSizeRow.hidden = true;
    updateJpgExportUI();
    return;
  }

  els.jpgMode.value = b.mode;
  els.jpgModeBadge.textContent = JPG_MODES[b.mode].short;
  els.jpgExportBadge.textContent = `${b.items.length} posters`;

  const choice = countChoiceFor(b.items.length);
  setSeg(els.jpgCount, choice);
  els.jpgCountCustomRow.hidden = choice !== 'custom';
  if (document.activeElement !== els.jpgCountCustom) els.jpgCountCustom.value = b.items.length;

  if (document.activeElement !== els.jpgTitle) els.jpgTitle.value = b.title;
  if (document.activeElement !== els.jpgSubtitle) els.jpgSubtitle.value = b.subtitle;
  els.jpgFont.value = b.font;
  els.jpgStyle.value = b.style;
  els.jpgEffect.value = b.effect || 'none';
  els.jpgRatio.value = b.ratioKey;
  els.jpgCustomSizeRow.hidden = b.ratioKey !== 'custom';
  els.jpgWidth.value = b.width;
  els.jpgHeight.value = b.height;
  els.jpgGradient.checked = !!b.gradientBg;
  syncColorInputs('j', b.colors);

  setSeg(els.jpgFormat, b.format === 'svg' ? 'svg' : 'jpg');
  els.jpgSetLayout.value = batchSheetLayout(b);
  const isSvg = b.format === 'svg';
  els.jpgQualityField.hidden = isSvg;
  els.jpgDpiField.hidden = isSvg;
  els.jpgGrainField.hidden = isSvg;

  const widthKey = OUTPUT_WIDTHS.includes(b.outWidth) ? String(b.outWidth) : 'custom';
  els.jpgOutWidth.value = widthKey;
  els.jpgOutCustomRow.hidden = widthKey !== 'custom';
  if (document.activeElement !== els.jpgOutCustom) els.jpgOutCustom.value = b.outWidth;
  els.jpgQuality.value = String(b.quality);
  els.jpgQualityVal.textContent = Math.round(b.quality * 100) + '%';
  setSeg(els.jpgDpi, String(b.dpi));
  els.jpgGrainOn.checked = !!b.grainOn;
  els.jpgGrain.value = String(b.grainAmount);
  els.jpgGrainVal.textContent = Math.round(b.grainAmount * 100) + '%';
  els.jpgGrain.disabled = !has || !b.grainOn || jpgBusy;

  updateJpgExportUI();
}

function batchFormat(b) {
  return b && b.format === 'svg' ? 'svg' : 'jpg';
}

function batchMetaText(b, d) {
  const head = `${b.title || b.base.name || 'Poster'} · ${JPG_MODES[b.mode].short} · ${b.width} × ${b.height} px`;
  return batchFormat(b) === 'svg'
    ? `${head} · SVG (vector)`
    : `${head} · export ${d.w} × ${d.h} px at ${b.dpi} DPI`;
}

function updateJpgExportUI() {
  const b = state.batch;
  const has = !!b;
  const busy = jpgBusy;
  const fmt = batchFormat(b);
  const isSvg = fmt === 'svg';
  const upper = fmt.toUpperCase();
  const canSheet = has && b.items.length >= JPG_SET_COUNT;
  els.btnJpgAll.disabled = !has || busy;
  els.btnJpgZip.disabled = !has || busy;
  [els.btnSetSvg, els.btnSetJpg, els.btnSetAllSvg, els.btnSetAllJpg].forEach((btn) => { btn.disabled = !canSheet || busy; });
  els.btnDownloadOne.disabled = !has || busy;
  els.btnShuffleSelected.disabled = !has || busy;
  if (!has) {
    els.btnJpgAll.textContent = 'Download all as JPGs';
    els.btnJpgZip.textContent = 'Download ZIP';
    els.btnDownloadOne.textContent = 'Download this JPG';
    els.jpgExportHint.textContent = 'Build a batch to export it.';
    els.jpgSetHint.textContent = 'Set SVG / Set JPG holds the first 4 posters in one file. JPG uses the size, quality and grain from the JPG panel. SVG keeps the full design.';
    return;
  }
  const n = b.items.length;
  const d = batchDims(b);
  const lay = batchSheetLayout(b);
  const sd = batchSheetDims(b, lay);
  const sj = batchSheetJpgSize(b, lay);
  els.btnDownloadOne.textContent = `Download this ${upper} (${d.w}×${d.h})`;
  if (busy) {
    els.btnJpgAll.textContent = 'Saving…';
    els.btnJpgZip.textContent = 'Saving…';
    [els.btnSetSvg, els.btnSetJpg, els.btnSetAllSvg, els.btnSetAllJpg].forEach((btn) => { btn.textContent = 'Saving…'; });
  } else {
    els.btnJpgAll.textContent = `Download all ${n} as ${upper}s`;
    els.btnJpgZip.textContent = `Download ZIP (${n} ${upper} files)`;
    els.btnSetSvg.textContent = 'Set SVG';
    els.btnSetJpg.textContent = 'Set JPG';
    els.btnSetAllSvg.textContent = 'All 4 SVG';
    els.btnSetAllJpg.textContent = 'All 4 JPG';
  }
  els.jpgPreviewMeta.textContent = batchMetaText(b, d);
  els.jpgExportBadge.textContent = isSvg ? `${n} posters · SVG (vector)` : `${n} posters · ${b.dpi} DPI`;
  els.jpgSetHint.textContent = canSheet
    ? `Set SVG / Set JPG holds the first 4 posters in one ${lay === 'grid' ? '2 × 2 grid' : '4-in-a-row'} file. ` +
      `SVG: ${sd.w} × ${sd.h} px, vector, full design. JPG: about ${sj.w} × ${sj.h} px, with quality, grain and ${b.dpi} DPI from this panel. ` +
      `All 4 SVG / All 4 JPG saves the first 4 posters as 4 separate files.`
    : 'Set SVG / Set JPG needs at least 4 posters in the batch.';
  const sheetLine = canSheet
    ? `Set image: first 4 posters in ${lay === 'grid' ? 'a 2 × 2 grid' : '4 in a row'}.`
    : 'Set SVG / Set JPG needs at least 4 posters in the batch.';
  if (isSvg) {
    els.jpgExportHint.textContent =
      `${n} SVG files, vector (poster canvas ${b.width} × ${b.height} px, output ${d.w} × ${d.h} px). ` +
      `One file: ${batchFileName(b, 0, d.w, d.h, 'svg')} (then 02, 03 …). ` +
      `${sheetLine} ZIP gives all ${n} SVG files in one download (${batchZipName(b, d.w, d.h, 'svg')}).`;
    return;
  }
  const q = Math.round(b.quality * 100);
  const grain = b.grainOn ? ` Film grain: ${Math.round(b.grainAmount * 100)}% (baked into each JPG).` : ' Film grain: off.';
  els.jpgExportHint.textContent =
    `${n} JPG files, each ${d.w} × ${d.h} px at ${q}% quality. DPI in each file: ${b.dpi} → print size ${printSizeText(d.w, d.h, b.dpi)}.${grain} ` +
    `One file: ${batchFileName(b, 0, d.w, d.h)} (then 02, 03 …). ${sheetLine} ZIP gives all ${n} JPG files in one download (${batchZipName(b, d.w, d.h)}).`;
}

// Update only the big preview + selected ring (fast; used when a thumbnail is clicked).
function updateJpgPreview() {
  const b = state.batch;
  if (!b) return;
  const posters = buildBatchPosters(b);
  const sel = clamp(b.selected, 0, posters.length - 1);
  const p = posters[sel];
  const d = batchDims(b);
  const ratio = p.height / p.width;
  const pw = 640;
  const ph = Math.round(pw * ratio);
  const img = els.jpgPreviewImg;
  jpgPreviewUrl = showSvg(img, jpgPreviewUrl, generateSVG(p, { width: pw, height: ph }));
  img.hidden = false;
  img.alt = `Poster ${sel + 1} preview`;
  els.jpgEmpty.hidden = true;

  const nn = String(sel + 1).padStart(2, '0');
  els.jpgPreviewMeta.textContent = batchMetaText(b, d);
  els.jpgPreviewBadge.textContent = `Poster ${nn}/${b.items.length}`;
  els.jpgPreviewLabel.textContent = `Poster ${nn}: ${batchItemLabel(b, sel)}`;
  els.jpgGrid.querySelectorAll('.jpg-item').forEach((item) => {
    const on = Number(item.dataset.index) === sel;
    item.querySelector('.jpg-thumb').classList.toggle('selected', on);
    item.querySelector('.jpg-thumb').setAttribute('aria-pressed', on ? 'true' : 'false');
  });
  updateJpgExportUI();
}

function renderJpg() {
  const b = state.batch;
  if (!b) {
    els.jpgPreviewImg.hidden = true;
    els.jpgEmpty.hidden = false;
    els.jpgPreviewLabel.textContent = '—';
    els.jpgGridCard.hidden = true;
    els.jpgGrid.innerHTML = '';
    els.jpgPreviewMeta.textContent = 'No batch yet';
    els.jpgPreviewBadge.textContent = '—';
    els.jpgModeBadge.textContent = '—';
    els.jpgExportBadge.textContent = '—';
    updateJpgExportUI();
    updateJpgBuildButtons();
    return;
  }
  b.selected = clamp(b.selected, 0, b.items.length - 1);
  const all = buildBatchPosters(b);
  const sel = b.selected;
  const ratio = b.height / b.width;
  const thumbW = 320;
  const thumbH = Math.round(thumbW * ratio);

  els.jpgGridCard.hidden = false;
  els.jpgCountBadge.textContent = String(all.length);
  els.jpgGrid.innerHTML = '';
  const frag = document.createDocumentFragment();
  all.forEach((p, i) => {
    const nn = String(i + 1).padStart(2, '0');
    const item = document.createElement('div');
    item.className = 'jpg-item';
    item.dataset.index = String(i);

    const thumb = document.createElement('button');
    thumb.type = 'button';
    thumb.className = 'jpg-thumb' + (i === sel ? ' selected' : '');
    thumb.dataset.act = 'select';
    thumb.setAttribute('aria-pressed', i === sel ? 'true' : 'false');
    thumb.setAttribute('aria-label', `Show poster ${i + 1} larger`);
    const img = document.createElement('img');
    img.alt = `Poster ${nn}`;
    img.loading = 'lazy';
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(generateSVG(p, { width: thumbW, height: thumbH }));
    const num = document.createElement('span');
    num.className = 'jpg-thumb-num';
    num.textContent = nn;
    thumb.append(img, num);

    const row = document.createElement('div');
    row.className = 'jpg-item-row';
    const label = document.createElement('span');
    label.className = 'jpg-item-label';
    label.textContent = batchItemLabel(b, i);
    label.title = label.textContent;
    const shuffle = document.createElement('button');
    shuffle.type = 'button';
    shuffle.className = 'btn btn-soft jpg-item-shuffle';
    shuffle.dataset.act = 'shuffle';
    shuffle.textContent = 'Shuffle';
    shuffle.setAttribute('aria-label', `Shuffle poster ${i + 1} only`);
    row.append(label, shuffle);

    item.append(thumb, row);
    frag.appendChild(item);
  });
  els.jpgGrid.appendChild(frag);
  els.jpgModeBadge.textContent = JPG_MODES[b.mode].short;
  updateJpgPreview();
  updateJpgBuildButtons();
}

function selectJpgPoster(index) {
  const b = state.batch;
  if (!b) return;
  b.selected = clamp(index, 0, b.items.length - 1);
  updateJpgPreview();
  scheduleDraftSave();
}

function shuffleJpgOne(index) {
  const b = state.batch;
  if (!b || jpgBusy) return;
  const i = clamp(index, 0, b.items.length - 1);
  shuffleBatchItem(b, i);
  renderJpg();
  scheduleDraftSave();
  toast(`Poster ${String(i + 1).padStart(2, '0')} shuffled. The other posters did not change.`);
}

function setJpgBusy(busy) {
  jpgBusy = busy;
  setControlsDisabled(els.jpgEditCard, busy);
  setControlsDisabled(els.jpgExportCard, busy);
  els.jpgGrid.querySelectorAll('button').forEach((btn) => { btn.disabled = busy; });
  updateJpgExportUI();
  if (!busy && state.batch) syncJpgControls();
}

// Build one JPG blob with grain baked in and the chosen DPI written into the JFIF header.
async function renderBatchJpg(preset, outW, batch) {
  const opts = batch.grainOn ? { grain: batch.grainAmount, grainSeed: preset.seed } : {};
  const blob = await renderPresetToBlob(preset, outW, 'jpg', batch.quality, opts);
  return blobWithDpi(blob, 'jpg', batch.dpi);
}

// One batch poster as JPG or SVG.
async function renderBatchFile(preset, outW, batch, fmt) {
  if (fmt === 'svg') {
    const outH = Math.max(1, Math.round(outW * preset.height / preset.width));
    return svgBlob(generateSVG(preset, { width: outW, height: outH }));
  }
  return renderBatchJpg(preset, outW, batch);
}

async function downloadJpgOne(index) {
  const b = state.batch;
  if (!b || jpgBusy) return;
  const i = clamp(index, 0, b.items.length - 1);
  const d = batchDims(b);
  const fmt = batchFormat(b);
  setJpgBusy(true);
  try {
    const p = buildBatchPosters(b)[i];
    const blob = await renderBatchFile(p, d.w, b, fmt);
    downloadBlob(blob, batchFileName(b, i, d.w, d.h, fmt));
    toast(fmt === 'svg'
      ? `Poster ${String(i + 1).padStart(2, '0')} SVG downloaded (${d.w} × ${d.h} px, vector).`
      : `Poster ${String(i + 1).padStart(2, '0')} downloaded (${d.w} × ${d.h} px, ${b.dpi} DPI).`);
  } catch (err) {
    console.error(err);
    toast('Download failed. Try a smaller output width.');
  } finally {
    setJpgBusy(false);
  }
}

async function downloadAllBatchJpg() {
  const b = state.batch;
  if (!b || jpgBusy) return;
  const d = batchDims(b);
  const fmt = batchFormat(b);
  const all = buildBatchPosters(b);
  setJpgBusy(true);
  const done = await downloadEach(all.length, els.btnJpgAll,
    (i) => renderBatchFile(all[i], d.w, b, fmt),
    (i) => batchFileName(b, i, d.w, d.h, fmt),
    'Try a smaller output width.');
  setJpgBusy(false);
  if (done === all.length) {
    toast(fmt === 'svg'
      ? `${done} SVG files downloaded (${d.w} × ${d.h} px each, vector).`
      : `${done} JPG files downloaded (${d.w} × ${d.h} px, ${b.dpi} DPI each).`);
  }
}

async function downloadBatchZip() {
  const b = state.batch;
  if (!b || jpgBusy) return;
  const d = batchDims(b);
  const fmt = batchFormat(b);
  const all = buildBatchPosters(b);
  setJpgBusy(true);
  try {
    await downloadZip(all.length, els.btnJpgZip,
      (i) => renderBatchFile(all[i], d.w, b, fmt),
      (i) => batchFileName(b, i, d.w, d.h, fmt),
      batchZipName(b, d.w, d.h, fmt), `${fmt.toUpperCase()} files`);
  } catch (err) {
    console.error(err);
    toast(`ZIP download failed. Try a smaller output width or use “Download all as ${fmt.toUpperCase()}s”.`);
  } finally {
    setJpgBusy(false);
  }
}

// The 4-set image: first 4 posters in a row or a 2 x 2 grid. Black background, 6% gap.
function buildBatchSheetSvg(b, layout, sd, posters) {
  return generateSheetSVG(posters, layout, {
    posterWidth: sd.posterW, posterHeight: sd.posterH, gap: sd.gap, background: JPG_SET_BG,
  });
}

// Raster set JPG: draw the sheet on a canvas. Try the big pixel budgets first; step down if the browser fails.
async function renderBatchSheetJpg(b, layout, posters) {
  const sd = batchSheetDims(b, layout);
  const flat = b.grainOn ? posters.map((p) => ({ ...p, grain: false, grainAmount: 0 })) : posters;
  const svg = buildBatchSheetSvg(b, layout, sd, flat);
  const img = await svgToImage(svg);
  let lastErr = null;
  for (const budget of JPG_SET_PIXEL_BUDGETS) {
    const size = batchSheetJpgSize(b, layout, budget);
    try {
      const canvas = document.createElement('canvas');
      canvas.width = size.w;
      canvas.height = size.h;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas is not available');
      ctx.fillStyle = JPG_SET_BG;
      ctx.fillRect(0, 0, size.w, size.h);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, 0, 0, size.w, size.h);
      if (b.grainOn) applyCanvasGrain(ctx, size.w, size.h, b.grainAmount, (b.base && b.base.seed) || 1);
      let quality = b.quality;
      let raw = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
      if (!raw) throw new Error('Canvas export failed');
      if (raw.size > 42 * 1048576 && quality > 0.9) {
        quality = 0.9;
        raw = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
        if (!raw) throw new Error('Canvas export failed');
      }
      canvas.width = canvas.height = 0;
      return { blob: await blobWithDpi(raw, 'jpg', b.dpi), w: size.w, h: size.h };
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr || new Error('Set JPG export failed');
}

async function downloadSetSheet(fmt) {
  const b = state.batch;
  if (!b || jpgBusy) return;
  if (b.items.length < JPG_SET_COUNT) {
    toast('Set SVG / Set JPG needs at least 4 posters. Pick 4 or more.');
    return;
  }
  const layout = batchSheetLayout(b);
  const sd = batchSheetDims(b, layout);
  const posters = buildBatchPosters(b).slice(0, JPG_SET_COUNT);
  setJpgBusy(true);
  try {
    if (fmt === 'svg') {
      const svg = buildBatchSheetSvg(b, layout, sd, posters);
      downloadBlob(svgBlob(svg), batchSheetFileName(b, layout, sd.w, sd.h, 'svg'));
      toast(`Set SVG downloaded (${sd.w} × ${sd.h} px, vector, 4 posters).`);
      return;
    }
    const out = await renderBatchSheetJpg(b, layout, posters);
    downloadBlob(out.blob, batchSheetFileName(b, layout, out.w, out.h, 'jpg'));
    toast(`Set JPG downloaded (${out.w} × ${out.h} px, ${b.dpi} DPI, 4 posters).`);
  } catch (err) {
    console.error(err);
    toast('Set download failed. Try a smaller output width in this browser.');
  } finally {
    setJpgBusy(false);
  }
}

// Save the first 4 posters as 4 separate files (SVG or JPG).
async function downloadSetFiles(fmt) {
  const b = state.batch;
  if (!b || jpgBusy) return;
  if (b.items.length < JPG_SET_COUNT) {
    toast('Set SVG / Set JPG needs at least 4 posters. Pick 4 or more.');
    return;
  }
  const d = batchDims(b);
  const all = buildBatchPosters(b).slice(0, JPG_SET_COUNT);
  const btn = fmt === 'svg' ? els.btnSetAllSvg : els.btnSetAllJpg;
  setJpgBusy(true);
  const done = await downloadEach(JPG_SET_COUNT, btn,
    (i) => renderBatchFile(all[i], d.w, b, fmt),
    (i) => batchFileName(b, i, d.w, d.h, fmt),
    'Try a smaller output width.');
  setJpgBusy(false);
  if (done === JPG_SET_COUNT) {
    toast(fmt === 'svg'
      ? `4 SVG files downloaded (${d.w} × ${d.h} px each, vector).`
      : `4 JPG files downloaded (${d.w} × ${d.h} px, ${b.dpi} DPI each).`);
  }
}

function bindJpgEvents() {
  els.jpgSource.addEventListener('change', () => {
    if (state.batch) {
      buildBatchFromSource(false);
      toast('Batch rebuilt from the new source.');
    } else {
      updateJpgBuildButtons();
    }
  });

  els.jpgMode.addEventListener('change', () => {
    if (!state.batch) return;
    setBatchMode(state.batch, els.jpgMode.value);
    syncJpgControls();
    renderJpg();
    scheduleDraftSave();
  });

  // How many posters
  els.jpgCount.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-v]');
    if (!btn || btn.disabled) return;
    const choice = btn.dataset.v;
    if (choice === 'custom') {
      setSeg(els.jpgCount, 'custom');
      els.jpgCountCustomRow.hidden = false;
      if (state.batch) els.jpgCountCustom.value = state.batch.items.length;
      els.jpgCountCustom.focus();
      return;
    }
    els.jpgCountCustomRow.hidden = true;
    setSeg(els.jpgCount, choice);
    if (state.batch) {
      setBatchCount(state.batch, Number(choice));
      syncJpgControls();
      renderJpg();
      scheduleDraftSave();
      toast(`Batch now has ${state.batch.items.length} posters.`);
    }
  });
  els.jpgCountCustom.addEventListener('change', () => {
    const raw = Number(els.jpgCountCustom.value);
    const n = clampBatchCount(raw);
    els.jpgCountCustom.value = n;
    if (Number(raw) !== n) toast('Number of posters must be 1 to 24.');
    if (!state.batch) return;
    setBatchCount(state.batch, n);
    syncJpgControls();
    renderJpg();
    scheduleDraftSave();
  });

  els.btnBuildBatch.addEventListener('click', () => {
    if (!state.batch) {
      buildBatchFromSource(true);
      return;
    }
    newBatchSeed(state.batch);
    syncJpgControls();
    renderJpg();
    scheduleDraftSave();
    toast('New batch made. All posters changed.');
  });

  els.btnReloadBatchSource.addEventListener('click', () => {
    if (buildBatchFromSource(false)) toast('Batch rebuilt from the source preset.');
  });
  els.btnJpgEmptyBuild.addEventListener('click', () => buildBatchFromSource(true));

  // Shared edits
  els.jpgTitle.addEventListener('input', () => {
    if (!state.batch) return;
    state.batch.title = els.jpgTitle.value;
    renderJpg();
    scheduleDraftSave();
  });
  els.jpgSubtitle.addEventListener('input', () => {
    if (!state.batch) return;
    state.batch.subtitle = els.jpgSubtitle.value;
    renderJpg();
    scheduleDraftSave();
  });
  els.jpgFont.addEventListener('change', () => {
    if (!state.batch) return;
    state.batch.font = els.jpgFont.value;
    renderJpg();
    scheduleDraftSave();
  });
  els.jpgStyle.addEventListener('change', () => {
    if (!state.batch) return;
    state.batch.style = els.jpgStyle.value;
    renderJpg();
    scheduleDraftSave();
  });
  els.jpgEffect.addEventListener('change', () => {
    if (!state.batch) return;
    state.batch.effect = els.jpgEffect.value;
    renderJpg();
    scheduleDraftSave();
  });
  const refreshJpg = () => {
    syncJpgControls();
    renderJpg();
    scheduleDraftSave();
  };
  bindRatioSelect(els.jpgRatio, () => state.batch, refreshJpg);
  bindSizeInputs(els.jpgWidth, els.jpgHeight, () => state.batch, (b, w, h) => {
    b.width = w;
    b.height = h;
    b.ratioKey = 'custom';
  }, refreshJpg);
  els.jpgGradient.addEventListener('change', () => {
    if (!state.batch) return;
    state.batch.gradientBg = els.jpgGradient.checked;
    renderJpg();
    scheduleDraftSave();
  });

  // Colors
  const applyColor = makeColorApplier('j', () => state.batch, renderJpg);
  bindColorInputs('j', () => state.batch, applyColor);
  bindPalette(els.btnJpgRandomColors, els.btnJpgSwap, () => state.batch, refreshJpg,
    'New palette for the batch.', 'Background and accent swapped for the batch.');

  // Thumbnail grid + preview buttons
  els.jpgGrid.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-act]');
    if (!btn || btn.disabled || !state.batch) return;
    const item = btn.closest('.jpg-item');
    if (!item) return;
    const index = parseInt(item.dataset.index, 10);
    if (btn.dataset.act === 'select') selectJpgPoster(index);
    else if (btn.dataset.act === 'shuffle') shuffleJpgOne(index);
  });
  els.btnShuffleSelected.addEventListener('click', () => {
    if (state.batch) shuffleJpgOne(state.batch.selected);
  });
  els.btnDownloadOne.addEventListener('click', () => {
    if (state.batch) downloadJpgOne(state.batch.selected);
  });

  // Export settings
  segClick(els.jpgFormat, (v) => {
    const b = state.batch;
    if (!b) return;
    b.format = v === 'svg' ? 'svg' : 'jpg';
    setSeg(els.jpgFormat, b.format);
    syncJpgControls();
    updateJpgExportUI();
    scheduleDraftSave();
  });
  els.jpgOutWidth.addEventListener('change', () => {
    const b = state.batch;
    if (!b) return;
    if (els.jpgOutWidth.value === 'custom') {
      els.jpgOutCustomRow.hidden = false;
      b.outWidth = clampOutWidth(els.jpgOutCustom.value);
      els.jpgOutCustom.value = b.outWidth;
    } else {
      els.jpgOutCustomRow.hidden = true;
      b.outWidth = clampOutWidth(els.jpgOutWidth.value);
    }
    updateJpgExportUI();
    scheduleDraftSave();
  });
  els.jpgOutCustom.addEventListener('change', () => {
    const b = state.batch;
    if (!b) return;
    const raw = Number(els.jpgOutCustom.value);
    const w = clampOutWidth(raw);
    els.jpgOutCustom.value = w;
    if (Number(raw) !== w) toast('Output width must be 320 to 6000 px.');
    b.outWidth = w;
    updateJpgExportUI();
    scheduleDraftSave();
  });
  els.jpgQuality.addEventListener('input', () => {
    const b = state.batch;
    if (!b) return;
    b.quality = clamp(parseFloat(els.jpgQuality.value) || 0.92, 0.5, 1);
    els.jpgQualityVal.textContent = Math.round(b.quality * 100) + '%';
    updateJpgExportUI();
    scheduleDraftSave();
  });
  segClick(els.jpgDpi, (v) => {
    const b = state.batch;
    if (!b) return;
    const dpi = Number(v);
    b.dpi = DPI_OPTIONS.includes(dpi) ? dpi : 300;
    setSeg(els.jpgDpi, String(b.dpi));
    updateJpgExportUI();
    scheduleDraftSave();
  });
  els.jpgGrainOn.addEventListener('change', () => {
    const b = state.batch;
    if (!b) return;
    b.grainOn = els.jpgGrainOn.checked;
    els.jpgGrain.disabled = !b.grainOn;
    renderJpg();
    scheduleDraftSave();
  });
  els.jpgGrain.addEventListener('input', () => {
    const b = state.batch;
    if (!b) return;
    b.grainAmount = clamp(parseFloat(els.jpgGrain.value) || 0.25, 0.05, 0.8);
    els.jpgGrainVal.textContent = Math.round(b.grainAmount * 100) + '%';
    renderJpg();
    scheduleDraftSave();
  });
  els.btnJpgAll.addEventListener('click', downloadAllBatchJpg);
  els.btnJpgZip.addEventListener('click', downloadBatchZip);
  els.btnSetSvg.addEventListener('click', () => downloadSetSheet('svg'));
  els.btnSetJpg.addEventListener('click', () => downloadSetSheet('jpg'));
  els.btnSetAllSvg.addEventListener('click', () => downloadSetFiles('svg'));
  els.btnSetAllJpg.addEventListener('click', () => downloadSetFiles('jpg'));
  els.jpgSetLayout.addEventListener('change', () => {
    const b = state.batch;
    if (!b) return;
    b.setLayout = els.jpgSetLayout.value === 'grid' ? 'grid' : 'row';
    updateJpgExportUI();
    scheduleDraftSave();
  });
}

// ---------------------------------------------------------------------------
// Events
// ---------------------------------------------------------------------------
function bindEvents() {
  // ---- Upload ----
  els.dropzone.addEventListener('click', () => els.fileInput.click());
  els.dropzone.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      els.fileInput.click();
    }
  });
  els.fileInput.addEventListener('change', () => {
    const f = els.fileInput.files && els.fileInput.files[0];
    els.fileInput.value = '';
    if (f) handleFile(f);
  });
  els.btnEmptyUpload.addEventListener('click', () => els.fileInput.click());
  els.btnSample.addEventListener('click', loadSample);
  els.btnMatchImage.addEventListener('click', () => { startMatch(); });
  els.matchList.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-style]');
    if (!b || !state.preset) return;
    state.preset.style = b.dataset.style;
    commit({ sync: true });
    renderAnalysisCard();
    toast(`Pattern set to ${STYLE_LABELS[b.dataset.style] || b.dataset.style}.`);
  });

  ['dragenter', 'dragover'].forEach((ev) => els.dropzone.addEventListener(ev, (e) => {
    e.preventDefault();
    e.stopPropagation();
    els.dropzone.classList.add('drag');
  }));
  ['dragleave', 'dragend'].forEach((ev) => els.dropzone.addEventListener(ev, (e) => {
    e.preventDefault();
    els.dropzone.classList.remove('drag');
  }));
  els.dropzone.addEventListener('drop', (e) => {
    e.preventDefault();
    e.stopPropagation();
    els.dropzone.classList.remove('drag');
    const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
    if (f) handleFile(f);
  });
  // Stop the browser from opening a file dropped outside the drop zone.
  window.addEventListener('dragover', (e) => {
    if (e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('Files')) e.preventDefault();
  });
  window.addEventListener('drop', (e) => {
    if (e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('Files')) e.preventDefault();
  });

  // ---- Save / preset library ----
  els.btnSave.addEventListener('click', saveCurrentPreset);
  els.btnSaveTop.addEventListener('click', saveCurrentPreset);
  els.presetName.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      saveCurrentPreset();
    }
  });
  els.presetName.addEventListener('input', scheduleDraftSave);
  els.presetList.addEventListener('click', onPresetListClick);
  els.btnImport.addEventListener('click', () => els.importFile.click());
  els.importFile.addEventListener('change', async () => {
    const files = els.importFile.files;
    await handleImportFiles(files);
    els.importFile.value = '';
  });

  // ---- Text ----
  els.fTitle.addEventListener('input', () => {
    if (!state.preset) return;
    state.preset.title = els.fTitle.value;
    commit();
  });
  els.fSubtitle.addEventListener('input', () => {
    if (!state.preset) return;
    state.preset.subtitle = els.fSubtitle.value;
    commit();
  });
  els.fFont.addEventListener('change', () => {
    if (!state.preset) return;
    state.preset.layout.font = els.fFont.value;
    commit({ sync: true });
  });
  els.fTitleSize.addEventListener('input', () => {
    if (!state.preset) return;
    state.preset.layout.titleSize = clamp(parseFloat(els.fTitleSize.value) / 100, 0.025, 0.2);
    commit({ sync: true });
  });
  segClick(els.segTextPos, (v) => {
    if (!state.preset) return;
    state.preset.layout.textY = v === 'top' ? 0.12 : v === 'center' ? 0.5 : 0.86;
    commit({ sync: true });
  });
  segClick(els.segAlign, (v) => {
    if (!state.preset) return;
    state.preset.layout.textAlign = v;
    commit({ sync: true });
  });
  els.fUpper.addEventListener('change', () => {
    if (!state.preset) return;
    state.preset.layout.uppercase = els.fUpper.checked;
    commit({ sync: true });
  });

  // ---- Pattern & variation ----
  els.fStyle.addEventListener('change', () => {
    if (!state.preset) return;
    state.preset.style = els.fStyle.value;
    commit({ sync: true });
  });
  els.fDensity.addEventListener('input', () => {
    if (!state.preset) return;
    state.preset.density = clamp(parseFloat(els.fDensity.value), 0.4, 2);
    commit({ sync: true });
  });
  els.fAngle.addEventListener('input', () => {
    if (!state.preset) return;
    state.preset.layout.patternAngle = clamp(parseFloat(els.fAngle.value) || 0, 0, 180);
    commit({ sync: true });
  });
  els.btnVariation.addEventListener('click', () => {
    if (!state.preset) return;
    state.preset.seed = randomSeed();
    commit({ sync: true });
    toast('New variation.');
  });
  els.fGradient.addEventListener('change', () => {
    if (!state.preset) return;
    state.preset.gradientBg = els.fGradient.checked;
    commit({ sync: true });
  });
  els.fGrain.addEventListener('change', () => {
    if (!state.preset) return;
    state.preset.grain = els.fGrain.checked;
    commit({ sync: true });
  });
  els.fGrainAmount.addEventListener('input', () => {
    if (!state.preset) return;
    state.preset.grainAmount = clamp(parseFloat(els.fGrainAmount.value) || 0, 0, 1);
    commit({ sync: true });
  });

  // ---- Layout & frame ----
  els.posGrid.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b || b.disabled || !state.preset) return;
    state.preset.layout.visualX = parseFloat(b.dataset.x);
    state.preset.layout.visualY = parseFloat(b.dataset.y);
    commit({ sync: true });
  });
  els.fVisualSize.addEventListener('input', () => {
    if (!state.preset) return;
    state.preset.layout.visualSize = clamp(parseFloat(els.fVisualSize.value), 0.2, 0.8);
    commit({ sync: true });
  });
  els.fBorder.addEventListener('change', () => {
    if (!state.preset) return;
    const L = state.preset.layout;
    L.border = els.fBorder.checked;
    if (L.border && !L.borderColor) L.borderColor = state.preset.colors.accent;
    commit({ sync: true });
  });
  els.fBanner.addEventListener('change', () => {
    if (!state.preset) return;
    const L = state.preset.layout;
    L.banner = els.fBanner.checked;
    if (L.banner && !L.bannerColor) L.bannerColor = state.preset.colors.accent;
    commit({ sync: true });
  });
  segClick(els.segBannerPos, (v) => {
    if (!state.preset) return;
    const L = state.preset.layout;
    L.bannerPos = v;
    if (L.banner && !L.bannerColor) L.bannerColor = state.preset.colors.accent;
    commit({ sync: true });
  });

  // ---- Colors ----
  const applyColor = makeColorApplier('c', () => state.preset, renderPreview, (p, norm) => {
    if (p.layout.banner && p.layout.bannerColor) p.layout.bannerColor = norm;
    if (p.layout.border && p.layout.borderColor) p.layout.borderColor = norm;
  });
  bindColorInputs('c', () => state.preset, applyColor);
  bindPalette(els.btnRandomColors, els.btnSwap, () => state.preset, (p) => {
    if (p.layout.banner) p.layout.bannerColor = p.colors.accent;
    if (p.layout.border) p.layout.borderColor = p.colors.accent;
    commit({ sync: true });
  }, 'New palette.', 'Background and accent swapped.');

  // ---- Canvas size ----
  bindRatioSelect(els.fRatio, () => state.preset, () => commit({ sync: true }));
  bindSizeInputs(els.fWidth, els.fHeight, () => state.preset, (p, w, h) => {
    p.width = w;
    p.height = h;
    p.ratioKey = ratioKeyFor(w, h);
  }, () => commit({ sync: true }));

  // ---- Export ----
  segClick(els.segFormat, (v) => {
    state.format = v;
    syncExportControls();
    scheduleDraftSave();
  });
  els.fExportWidth.addEventListener('change', () => {
    state.exportWidth = parseInt(els.fExportWidth.value, 10) || 2160;
    syncExportControls();
    scheduleDraftSave();
  });
  els.fQuality.addEventListener('input', () => {
    state.quality = clamp(parseFloat(els.fQuality.value) || 0.92, 0.5, 1);
    syncExportControls();
    scheduleDraftSave();
  });
  els.btnDownload.addEventListener('click', handleDownload);

  // Brand link: do not jump to the top.
  const brand = document.querySelector('.brand');
  if (brand) brand.addEventListener('click', (e) => e.preventDefault());
}

// ---------------------------------------------------------------------------
// PNG Studio
// ---------------------------------------------------------------------------
function refreshPngSourceOptions() {
  refreshSourceOptions(els.pngSource, state.element && state.element.sourceKey, updatePngButtons, 'png');
}

function updatePngButtons() {
  const hasSource = !!resolveSourcePreset(els.pngSource.value);
  const hasEl = !!state.element;
  els.pngSource.disabled = !hasSource;
  els.btnPngUseSource.disabled = !hasSource;
  els.btnPngUseSource.textContent = hasSource ? 'Use this preset' : 'Upload a JPG in Preset Maker first';
  els.btnPngNew.disabled = !hasEl;
  els.pngType.disabled = !hasEl;
  els.pngSourceHint.textContent = hasEl
    ? '“New variation” changes the shape layout, orb positions and wave curves. Your colors stay the same.'
    : hasSource
      ? 'Pick a preset and an element type, then press “Use this preset”.'
      : 'No preset yet. Go to Preset Maker, upload a JPG or load a saved preset.';
}

function createPngFromSource(announce = true) {
  const sourceKey = els.pngSource.value;
  const base = resolveSourcePreset(sourceKey);
  if (!base) {
    toast('Pick a preset first. Upload a JPG in Preset Maker or save a preset.');
    return false;
  }
  state.element = createElementState(base, sourceKey);
  pngOutCustomMode = false;
  if (els.pngType.value) state.element.type = els.pngType.value;
  syncPngControls();
  renderPng();
  scheduleDraftSave();
  if (announce) toast('Element made. Pick a type or press “New variation”.');
  return true;
}

function applyPngSourceFromSelect() {
  const base = resolveSourcePreset(els.pngSource.value);
  if (!base) {
    updatePngButtons();
    return;
  }
  if (!state.element) {
    createPngFromSource(false);
    toast('Element made from this preset.');
    return;
  }
  applyElementSource(state.element, base, els.pngSource.value);
  pngOutCustomMode = false;
  syncPngControls();
  renderPng();
  scheduleDraftSave();
  toast('Colors and canvas size updated from the new source.');
}

function syncPngControls() {
  const el = state.element;
  const has = !!el;
  const hasSource = !!resolveSourcePreset(els.pngSource.value);
  els.pngSource.disabled = !hasSource;
  setControlsDisabled(els.pngEditCard, !has);
  setControlsDisabled(els.pngExportCard, !has);
  updatePngButtons();

  if (!has) {
    els.pngModeBadge.textContent = '—';
    els.pngPreviewBadge.textContent = '—';
    els.pngExportBadge.textContent = '—';
    els.pngMeta.textContent = 'No element yet';
    els.pngPreviewLabel.textContent = '—';
    els.pngCustomSizeRow.hidden = true;
    updatePngExportUI();
    return;
  }

  els.pngType.value = el.type;
  els.pngModeBadge.textContent = ELEMENT_TYPE_LABELS[el.type] || 'Element';
  els.pngRatio.value = el.ratioKey;
  els.pngCustomSizeRow.hidden = el.ratioKey !== 'custom';
  els.pngWidth.value = el.width;
  els.pngHeight.value = el.height;
  els.pngShadow.checked = !!el.shadow;
  els.pngGloss.checked = !!el.gloss;
  els.pngX.value = String(el.x);
  els.pngY.value = String(el.y);
  els.pngScale.value = String(el.scale);
  els.pngRotation.value = String(el.rotation);
  els.pngDensity.value = String(el.complexity);
  els.vPngX.textContent = Math.round(el.x * 100) + '%';
  els.vPngY.textContent = Math.round(el.y * 100) + '%';
  els.vPngScale.textContent = Math.round(el.scale * 100) + '%';
  els.vPngRotation.textContent = Math.round(el.rotation) + '°';
  els.vPngDensity.textContent = el.complexity.toFixed(2) + '×';
  syncColorInputs('p', el.colors);

  const widthKey = !pngOutCustomMode && PNG_WIDTHS.includes(el.outWidth) ? String(el.outWidth) : 'custom';
  els.pngOutWidth.value = widthKey;
  els.pngOutCustomRow.hidden = widthKey !== 'custom';
  if (document.activeElement !== els.pngOutCustom) els.pngOutCustom.value = el.outWidth;
  setSeg(els.pngDpi, String(el.dpi));
  setSeg(els.pngBatchCount, String(el.batchCount));
  els.pngChecker.checked = !!el.checker;
  els.pngStage.classList.toggle('checker', !!el.checker);
  updatePngExportUI();
}

function updatePngExportUI() {
  const el = state.element;
  const has = !!el;
  const busy = pngBusy;
  els.btnPngOne.disabled = !has || busy;
  els.btnPngBatch.disabled = !has || busy;
  els.btnPngZip.disabled = !has || busy;
  if (!has) {
    els.btnPngOne.textContent = 'Download this PNG';
    els.btnPngBatch.textContent = 'Download 4 PNGs';
    els.btnPngZip.textContent = 'Download ZIP (4 PNGs)';
    els.pngExportHint.textContent = 'Pick a preset to make an element.';
    return;
  }
  const d = elementDims(el);
  const n = el.batchCount;
  els.btnPngOne.textContent = busy ? 'Saving…' : `Download this PNG (${d.w}×${d.h})`;
  els.btnPngBatch.textContent = busy ? 'Saving…' : `Download ${n} PNGs`;
  els.btnPngZip.textContent = busy ? 'Saving…' : `Download ZIP (${n} PNGs)`;
  els.pngExportBadge.textContent = `${d.w} × ${d.h} px · ${el.dpi} DPI`;
  els.pngExportHint.textContent =
    `Transparent PNG: ${d.w} × ${d.h} px, ${el.dpi} DPI → print size ${printSizeText(d.w, d.h, el.dpi)}. ` +
    `One file: ${pngSingleName(el, d.w, d.h)}. Batch: ${n} variations as separate PNGs (${pngBatchName(el, 0, d.w, d.h)} …) or one ZIP (${pngZipName(el, n, d.w, d.h)}).`;
  els.pngMeta.textContent = `${ELEMENT_TYPE_LABELS[el.type] || 'Element'} · ${el.width} × ${el.height} px canvas · export ${d.w} × ${d.h} px at ${el.dpi} DPI`;
}

function renderPng() {
  const el = state.element;
  if (!el) {
    els.pngPreviewImg.hidden = true;
    els.pngEmpty.hidden = false;
    els.pngPreviewLabel.textContent = '—';
    els.pngMeta.textContent = 'No element yet';
    els.pngPreviewBadge.textContent = '—';
    els.pngModeBadge.textContent = '—';
    els.pngExportBadge.textContent = '—';
    updatePngExportUI();
    updatePngButtons();
    return;
  }
  const ratio = el.height / el.width;
  const pw = 760;
  const ph = Math.round(pw * ratio);
  try {
    const img = els.pngPreviewImg;
    pngPreviewUrl = showSvg(img, pngPreviewUrl, generateElementSVG(el, { width: pw, height: ph }));
    img.hidden = false;
    img.alt = `${ELEMENT_TYPE_LABELS[el.type] || 'Element'} preview on a transparent background`;
    els.pngEmpty.hidden = true;
    els.pngStage.classList.toggle('checker', !!el.checker);
  } catch (err) {
    console.error(err);
    toast('Could not draw the preview.');
  }
  els.pngPreviewBadge.textContent = `Seed ${el.seed}`;
  els.pngPreviewLabel.textContent = `${ELEMENT_TYPE_LABELS[el.type] || 'Element'} · ${el.rotation ? `rotated ${Math.round(el.rotation)}° · ` : ''}${el.shadow ? 'soft shadow' : 'no shadow'} · ${el.gloss ? 'gloss on' : 'gloss off'}`;
  els.pngModeBadge.textContent = ELEMENT_TYPE_LABELS[el.type] || 'Element';
  updatePngExportUI();
  updatePngButtons();
}

function setPngBusy(busy) {
  pngBusy = busy;
  setControlsDisabled(els.pngEditCard, busy);
  setControlsDisabled(els.pngExportCard, busy);
  els.pngSource.disabled = busy || !resolveSourcePreset(els.pngSource.value);
  els.pngType.disabled = busy;
  els.btnPngNew.disabled = busy;
  updatePngExportUI();
  if (!busy) syncPngControls();
}

// Draw the element on a clear canvas and return a PNG blob with DPI written in the pHYs chunk.
async function renderElementPng(el, seed, w, h) {
  const svg = generateElementSVG({ ...el, seed }, { width: w, height: h });
  const img = await svgToImage(svg);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, w, h);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, w, h);
  const raw = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!raw) throw new Error('Canvas export failed');
  return blobWithDpi(raw, 'png', el.dpi);
}

async function downloadPngOne() {
  const el = state.element;
  if (!el || pngBusy) return;
  const d = elementDims(el);
  setPngBusy(true);
  try {
    const blob = await renderElementPng(el, el.seed, d.w, d.h);
    downloadBlob(blob, pngSingleName(el, d.w, d.h));
    toast(`PNG downloaded (${d.w} × ${d.h} px, ${el.dpi} DPI, transparent).`);
  } catch (err) {
    console.error(err);
    toast('PNG download failed. Try a smaller output width.');
  } finally {
    setPngBusy(false);
  }
}

async function downloadPngBatch() {
  const el = state.element;
  if (!el || pngBusy) return;
  const d = elementDims(el);
  const n = el.batchCount;
  const seeds = seedList(el.seed, n);
  setPngBusy(true);
  const done = await downloadEach(n, els.btnPngBatch,
    (i) => renderElementPng(el, seeds[i], d.w, d.h),
    (i) => pngBatchName(el, i, d.w, d.h),
    'Try a smaller output width.');
  setPngBusy(false);
  if (done === n) toast(`${done} PNG files downloaded (${d.w} × ${d.h} px, ${el.dpi} DPI each).`);
}

async function downloadPngZip() {
  const el = state.element;
  if (!el || pngBusy) return;
  const d = elementDims(el);
  const n = el.batchCount;
  const seeds = seedList(el.seed, n);
  setPngBusy(true);
  try {
    await downloadZip(n, els.btnPngZip,
      (i) => renderElementPng(el, seeds[i], d.w, d.h),
      (i) => pngBatchName(el, i, d.w, d.h),
      pngZipName(el, n, d.w, d.h), 'PNG files');
  } catch (err) {
    console.error(err);
    toast('ZIP download failed. Try a smaller output width or “Download all”.');
  } finally {
    setPngBusy(false);
  }
}

function bindPngEvents() {
  els.pngSource.addEventListener('change', applyPngSourceFromSelect);

  els.pngType.addEventListener('change', () => {
    if (!state.element) return;
    state.element.type = ELEMENT_TYPES.some((t) => t.id === els.pngType.value) ? els.pngType.value : 'orb';
    renderPng();
    scheduleDraftSave();
  });

  els.btnPngNew.addEventListener('click', () => {
    if (!state.element) return;
    newElementSeed(state.element);
    renderPng();
    scheduleDraftSave();
    toast(`New variation made (seed ${state.element.seed}).`);
  });

  els.btnPngUseSource.addEventListener('click', () => createPngFromSource(true));

  const refreshPng = () => {
    syncPngControls();
    renderPng();
    scheduleDraftSave();
  };
  bindRatioSelect(els.pngRatio, () => state.element, refreshPng);
  bindSizeInputs(els.pngWidth, els.pngHeight, () => state.element, (el, w, h) => {
    el.width = w;
    el.height = h;
    el.ratioKey = 'custom';
  }, refreshPng);

  els.pngShadow.addEventListener('change', () => {
    if (!state.element) return;
    state.element.shadow = els.pngShadow.checked;
    renderPng();
    scheduleDraftSave();
  });
  els.pngGloss.addEventListener('change', () => {
    if (!state.element) return;
    state.element.gloss = els.pngGloss.checked;
    renderPng();
    scheduleDraftSave();
  });

  // Placement sliders
  const slider = (input, key, min, max, format) => {
    input.addEventListener('input', () => {
      const el = state.element;
      if (!el) return;
      const v = clamp(parseFloat(input.value), min, max);
      el[key] = v;
      format(v);
      renderPng();
      scheduleDraftSave();
    });
  };
  slider(els.pngX, 'x', 0.1, 0.9, (v) => { els.vPngX.textContent = Math.round(v * 100) + '%'; });
  slider(els.pngY, 'y', 0.1, 0.9, (v) => { els.vPngY.textContent = Math.round(v * 100) + '%'; });
  slider(els.pngScale, 'scale', 0.45, 1.1, (v) => { els.vPngScale.textContent = Math.round(v * 100) + '%'; });
  slider(els.pngRotation, 'rotation', -180, 180, (v) => { els.vPngRotation.textContent = Math.round(v) + '°'; });
  slider(els.pngDensity, 'complexity', 0.4, 2, (v) => { els.vPngDensity.textContent = v.toFixed(2) + '×'; });

  // Colors
  const applyColor = makeColorApplier('p', () => state.element, renderPng);
  bindColorInputs('p', () => state.element, applyColor);
  bindPalette(els.btnPngRandomColors, els.btnPngSwap, () => state.element, refreshPng,
    'New palette for the element.', 'Background and accent swapped.');

  els.pngChecker.addEventListener('change', () => {
    if (state.element) {
      state.element.checker = els.pngChecker.checked;
      scheduleDraftSave();
    }
    els.pngStage.classList.toggle('checker', els.pngChecker.checked);
  });

  // Export controls
  els.pngOutWidth.addEventListener('change', () => {
    const el = state.element;
    if (!el) return;
    if (els.pngOutWidth.value === 'custom') {
      pngOutCustomMode = true;
      els.pngOutCustom.value = el.outWidth;
    } else {
      pngOutCustomMode = false;
      el.outWidth = clampPngWidth(els.pngOutWidth.value);
    }
    syncPngControls();
    renderPng();
    scheduleDraftSave();
  });
  els.pngOutCustom.addEventListener('change', () => {
    const el = state.element;
    if (!el) return;
    const raw = Number(els.pngOutCustom.value);
    const w = clampPngWidth(raw);
    els.pngOutCustom.value = w;
    if (Number(raw) !== w) toast('Output width must be 320 to 6000 px.');
    el.outWidth = w;
    pngOutCustomMode = true;
    syncPngControls();
    renderPng();
    scheduleDraftSave();
  });
  segClick(els.pngDpi, (v) => {
    const el = state.element;
    if (!el) return;
    const dpi = Number(v);
    el.dpi = PNG_DPI_OPTIONS.includes(dpi) ? dpi : 300;
    setSeg(els.pngDpi, String(el.dpi));
    updatePngExportUI();
    scheduleDraftSave();
  });
  segClick(els.pngBatchCount, (v) => {
    const el = state.element;
    if (!el) return;
    const n = Number(v);
    el.batchCount = PNG_BATCH_COUNTS.includes(n) ? n : 4;
    setSeg(els.pngBatchCount, String(el.batchCount));
    updatePngExportUI();
    scheduleDraftSave();
  });
  els.btnPngOne.addEventListener('click', downloadPngOne);
  els.btnPngBatch.addEventListener('click', downloadPngBatch);
  els.btnPngZip.addEventListener('click', downloadPngZip);
}

// ---------------------------------------------------------------------------
// Seamless Pattern Studio
// ---------------------------------------------------------------------------
function refreshSeSourceOptions() {
  refreshSourceOptions(els.seSource, state.pattern && state.pattern.sourceKey, updateSeButtons, 'seamless');
}

function updateSeButtons() {
  const hasSource = !!resolveSourcePreset(els.seSource.value);
  const hasPat = !!state.pattern;
  els.seSource.disabled = !hasSource || seBusy;
  els.btnSeUseSource.disabled = !hasSource;
  els.btnSeUseSource.textContent = hasSource ? 'Use this preset' : 'Upload a JPG in Preset Maker first';
  els.btnSeNew.disabled = !hasPat || seBusy;
  els.seType.disabled = !hasPat || seBusy;
  els.seVariantMode.disabled = !hasPat || seBusy;
  els.seSourceHint.textContent = hasPat
    ? '“New variation” changes the positions, shapes and wave curves of the main tile and the 4-tile set. Your colors stay the same.'
    : hasSource
      ? 'Pick a preset and a pattern type, then press “Use this preset”.'
      : 'No preset yet. Go to Preset Maker, upload a JPG or load a saved preset.';
}

function createSeFromSource(announce = true) {
  const sourceKey = els.seSource.value;
  const base = resolveSourcePreset(sourceKey);
  if (!base) {
    toast('Pick a preset first. Upload a JPG in Preset Maker or save a preset.');
    return false;
  }
  state.pattern = createPatternState(base, sourceKey);
  if (els.seType.value) state.pattern.type = els.seType.value;
  seOutCustomMode = false;
  syncSeControls();
  renderSe();
  scheduleDraftSave();
  if (announce) toast('Seamless tile made. Pick a pattern type or press “New variation”.');
  return true;
}

function applySeSourceFromSelect() {
  const base = resolveSourcePreset(els.seSource.value);
  if (!base) {
    updateSeButtons();
    return;
  }
  if (!state.pattern) {
    createSeFromSource(false);
    toast('Seamless tile made from this preset.');
    return;
  }
  applyPatternSource(state.pattern, base, els.seSource.value);
  syncSeControls();
  renderSe();
  scheduleDraftSave();
  toast('Colors updated from the new source. Your pattern settings stay.');
}

function syncSeControls() {
  const pat = state.pattern;
  const has = !!pat;
  const hasSource = !!resolveSourcePreset(els.seSource.value);
  els.seSource.disabled = !hasSource || seBusy;
  setControlsDisabled(els.seEditCard, !has || seBusy);
  setControlsDisabled(els.seExportCard, !has || seBusy);
  updateSeButtons();
  setSeg(els.seView, has ? pat.view : 'tiled');

  if (!has) {
    els.seModeBadge.textContent = '—';
    els.sePreviewBadge.textContent = '—';
    els.seExportBadge.textContent = '—';
    els.seMeta.textContent = 'No tile yet';
    els.sePreviewLabel.textContent = '—';
    els.seSummary.textContent = '—';
    els.seOutCustomRow.hidden = true;
    updateSeExportUI();
    return;
  }

  els.seType.value = pat.type;
  els.seVariantMode.value = pat.variantMode;
  els.seModeBadge.textContent = PATTERN_TYPE_LABELS[pat.type] || 'Pattern';
  els.seBgMode.value = pat.bgMode;
  els.seCount.value = String(pat.count);
  els.seScale.value = String(pat.scale);
  els.vSeCount.textContent = String(pat.count);
  els.vSeScale.textContent = Math.round(pat.scale * 100) + '%';
  setSeg(els.seRotation, String(pat.rotation));
  setSeg(els.seFormat, pat.format);
  setSeg(els.seDpi, String(pat.dpi));
  els.seQuality.value = String(pat.quality);
  els.seQualityVal.textContent = Math.round(pat.quality * 100) + '%';
  els.seQualityRow.hidden = pat.format !== 'jpg';
  els.seDpiField.hidden = pat.format === 'svg';

  syncColorInputs('se', pat.colors);

  const sizeKey = !seOutCustomMode && SEAMLESS_SIZES.includes(pat.outSize) ? String(pat.outSize) : 'custom';
  els.seOutSize.value = sizeKey;
  els.seOutCustomRow.hidden = sizeKey !== 'custom';
  if (document.activeElement !== els.seOutCustom) els.seOutCustom.value = pat.outSize;
  updateSeExportUI();
}

function updateSeExportUI() {
  const pat = state.pattern;
  const has = !!pat;
  const busy = seBusy;
  els.btnSeOne.disabled = !has || busy;
  els.btnSeSheet.disabled = !has || busy;
  els.btnSeSetSheet.disabled = !has || busy;
  els.btnSeBatch.disabled = !has || busy;
  els.btnSeZip.disabled = !has || busy;
  if (!has) {
    els.btnSeOne.textContent = 'Download tile';
    els.btnSeSheet.textContent = 'Download 3×3 sheet';
    els.btnSeSetSheet.textContent = 'Download 4-set sheet';
    els.btnSeBatch.textContent = 'Download 4 tiles';
    els.btnSeZip.textContent = 'Download ZIP (4 tiles)';
    els.seExportHint.textContent = 'Pick a preset to make a tile.';
    return;
  }
  const size = clampTileSize(pat.outSize);
  const fmt = SEAMLESS_FORMATS.includes(pat.format) ? pat.format : 'png';
  const upper = fmt.toUpperCase();
  const isSvg = fmt === 'svg';
  const n = SEAMLESS_BATCH_COUNT;
  const tilePx = Math.min(size, SEAMLESS_SHEET_TILE_MAX);
  const sheetPx = tilePx * 3;
  const { total: setPx } = patternSetTotal(tilePx);
  els.btnSeOne.textContent = busy ? 'Saving…' : `Download tile (${size}×${size} ${upper})`;
  els.btnSeSheet.textContent = busy ? 'Saving…' : `Download 3×3 sheet (${sheetPx}×${sheetPx})`;
  els.btnSeSetSheet.textContent = busy ? 'Saving…' : `Download 4-set sheet (${setPx}×${setPx})`;
  els.btnSeBatch.textContent = busy ? 'Saving…' : `Download ${n} ${upper} tiles`;
  els.btnSeZip.textContent = busy ? 'Saving…' : `Download ZIP (${n} ${upper} tiles)`;
  els.seExportBadge.textContent = isSvg
    ? `${size} × ${size} px · SVG (vector)`
    : `${size} × ${size} px · ${pat.dpi} DPI · ${upper}`;
  els.seMeta.textContent = isSvg
    ? `${PATTERN_TYPE_LABELS[pat.type] || 'Pattern'} · seamless tile · ${size} × ${size} px · SVG`
    : `${PATTERN_TYPE_LABELS[pat.type] || 'Pattern'} · seamless tile · ${size} × ${size} px at ${pat.dpi} DPI`;
  els.seExportHint.textContent =
    (isSvg
      ? `Seamless SVG tile: ${size} × ${size} px, vector, scales to any size. `
      : `Seamless ${upper} tile: ${size} × ${size} px, ${pat.dpi} DPI → print size ${printSizeText(size, size, pat.dpi)}. `) +
    `One file: ${patternSingleName(pat, size, fmt)}. ` +
    `3×3 sheet: ${sheetPx} × ${sheetPx} px (${patternSheetName(pat, tilePx, fmt)}). ` +
    `4-tile set (${SEAMLESS_VARIANT_LABELS[pat.variantMode] || 'variants'}): sheet ${setPx} × ${setPx} px (${patternSetSheetName(pat, tilePx, fmt)}) ` +
    `or 4 files (${patternBatchName(pat, 0, size, fmt)} …), or one ZIP (${patternZipName(pat, n, size, fmt)}).` +
    (fmt === 'jpg' && pat.bgMode === 'none' ? ' JPG has no transparency, so the background color fills it.' : '');
}

function renderSe() {
  const pat = state.pattern;
  if (!pat) {
    els.sePreviewImg.hidden = true;
    els.seEmpty.hidden = false;
    els.sePreviewLabel.textContent = '—';
    els.seMeta.textContent = 'No tile yet';
    els.sePreviewBadge.textContent = '—';
    els.seModeBadge.textContent = '—';
    els.seExportBadge.textContent = '—';
    updateSeExportUI();
    updateSeButtons();
    return;
  }
  const view = pat.view === 'single' ? 'single' : pat.view === 'set' ? 'set' : 'tiled';
  const tiled = view === 'tiled';
  try {
    let svg;
    if (view === 'set') {
      svg = generatePatternSetSheetSVG(buildPatternVariants(pat), { tilePx: 360, gap: 14, background: SEAMLESS_SET_BG });
    } else if (tiled) {
      svg = generatePatternSheetSVG(pat, { size: 762, repeats: 3 });
    } else {
      svg = generatePatternSVG(pat, { width: 760, height: 760 });
    }
    const img = els.sePreviewImg;
    sePreviewUrl = showSvg(img, sePreviewUrl, svg);
    img.hidden = false;
    img.classList.toggle('se-single', view === 'single');
    img.alt = `${PATTERN_TYPE_LABELS[pat.type] || 'Seamless pattern'} ${view === 'set' ? '4-tile set preview' : tiled ? 'tiled 3 by 3 preview' : 'single tile preview'}`;
    els.seEmpty.hidden = true;
  } catch (err) {
    console.error(err);
    toast('Could not draw the preview.');
  }
  const label = PATTERN_TYPE_LABELS[pat.type] || 'Pattern';
  const size = clampTileSize(pat.outSize);
  const isSvg = pat.format === 'svg';
  els.sePreviewBadge.textContent = `Seed ${pat.seed}`;
  const viewLabel = view === 'set' ? `4-tile set · ${SEAMLESS_VARIANT_LABELS[pat.variantMode] || 'variants'}` : tiled ? 'tiled 3 × 3' : 'single tile';
  els.sePreviewLabel.textContent =
    `${label} · ${viewLabel} · ${pat.count} per row · ${pat.scale.toFixed(2)}× shapes · ${Math.round(pat.rotation)}° · ${PATTERN_BG_LABELS[pat.bgMode] || 'Solid color'}` +
    (view === 'set' ? ` — ${patternVariantLabel(pat, 0)}, ${patternVariantLabel(pat, 1)}, ${patternVariantLabel(pat, 2)}, ${patternVariantLabel(pat, 3)}` : '');
  els.seSummary.textContent = isSvg
    ? `${label} · seamless tile · ${size} × ${size} px · SVG (vector)`
    : `${label} · seamless tile · ${size} × ${size} px at ${pat.dpi} DPI · ${pat.format.toUpperCase()}`;
  els.seModeBadge.textContent = label;
  els.sePreviewHint.textContent = view === 'set'
    ? 'The 4-tile set shows the 4 tiles in 2 × 2. Tile 01 is the main tile. Pick “Set variation” on the left to choose how the 4 tiles differ.'
    : tiled
      ? 'The tiled preview repeats the tile 3 × 3. Every edge meets its own copy, so there is no seam.'
      : 'The single tile. Its edges match the opposite edge, so it repeats without a seam.';
  updateSeExportUI();
  updateSeButtons();
}

function setSeBusy(busy) {
  seBusy = busy;
  if (!busy) {
    syncSeControls();
    return;
  }
  setControlsDisabled(els.seEditCard, true);
  els.seSource.disabled = true;
  els.seType.disabled = true;
  els.seVariantMode.disabled = true;
  els.btnSeNew.disabled = true;
  setControlsDisabled(els.seExportCard, true);
  updateSeExportUI();
}

function svgBlob(svg) {
  return new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
}

// Draw a pattern SVG (px pixels square) on a canvas. Returns a JPG or PNG blob with the DPI in the file.
async function rasterizePatternSvg(svg, px, pat, format) {
  const img = await svgToImage(svg);
  const canvas = document.createElement('canvas');
  canvas.width = px;
  canvas.height = px;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  if (format === 'jpg' && pat.bgMode === 'none') {
    ctx.fillStyle = pat.colors.bg;
    ctx.fillRect(0, 0, px, px);
  }
  ctx.drawImage(img, 0, 0, px, px);
  const mime = format === 'jpg' ? 'image/jpeg' : 'image/png';
  const raw = await new Promise((resolve) => canvas.toBlob(resolve, mime, format === 'jpg' ? pat.quality : undefined));
  if (!raw) throw new Error('Canvas export failed');
  return blobWithDpi(raw, format, pat.dpi);
}

// One tile (repeats = 1) or a tile sheet (repeats = 3). Returns an SVG, JPG or PNG blob.
async function renderPatternBlob(pat, seed, px, format, repeats = 1) {
  const svg = repeats > 1
    ? generatePatternSheetSVG({ ...pat, seed }, { size: px, repeats })
    : generatePatternSVG({ ...pat, seed }, { width: px, height: px });
  if (format === 'svg') return svgBlob(svg);
  return rasterizePatternSvg(svg, px, pat, format);
}

// The 4 variant tiles on one 2 x 2 sheet. Returns an SVG, JPG or PNG blob.
async function renderPatternSetBlob(pat, size, format) {
  const tilePx = Math.min(size, SEAMLESS_SHEET_TILE_MAX);
  const { gap, total } = patternSetTotal(tilePx);
  const svg = generatePatternSetSheetSVG(buildPatternVariants(pat), { tilePx, gap, background: SEAMLESS_SET_BG });
  if (format === 'svg') return svgBlob(svg);
  return rasterizePatternSvg(svg, total, pat, format);
}

async function downloadSeOne() {
  const pat = state.pattern;
  if (!pat || seBusy) return;
  const size = clampTileSize(pat.outSize);
  const fmt = SEAMLESS_FORMATS.includes(pat.format) ? pat.format : 'png';
  setSeBusy(true);
  try {
    const blob = await renderPatternBlob(pat, pat.seed, size, fmt);
    downloadBlob(blob, patternSingleName(pat, size, fmt));
    toast(fmt === 'svg'
      ? `Seamless SVG tile downloaded (${size} × ${size} px, vector).`
      : `Seamless ${fmt.toUpperCase()} tile downloaded (${size} × ${size} px, ${pat.dpi} DPI).`);
  } catch (err) {
    console.error(err);
    toast('Tile download failed. Try a smaller tile size.');
  } finally {
    setSeBusy(false);
  }
}

async function downloadSeSheet() {
  const pat = state.pattern;
  if (!pat || seBusy) return;
  const size = clampTileSize(pat.outSize);
  const fmt = SEAMLESS_FORMATS.includes(pat.format) ? pat.format : 'png';
  const tilePx = Math.min(size, SEAMLESS_SHEET_TILE_MAX);
  setSeBusy(true);
  try {
    const blob = await renderPatternBlob(pat, pat.seed, tilePx * 3, fmt, 3);
    downloadBlob(blob, patternSheetName(pat, tilePx, fmt));
    toast(fmt === 'svg'
      ? `3×3 sheet SVG downloaded (${tilePx * 3} × ${tilePx * 3} px).`
      : `3×3 sheet downloaded (${tilePx * 3} × ${tilePx * 3} px, ${pat.dpi} DPI).`);
  } catch (err) {
    console.error(err);
    toast('Sheet download failed. Try a smaller tile size.');
  } finally {
    setSeBusy(false);
  }
}

async function downloadSeSetSheet() {
  const pat = state.pattern;
  if (!pat || seBusy) return;
  const size = clampTileSize(pat.outSize);
  const fmt = SEAMLESS_FORMATS.includes(pat.format) ? pat.format : 'png';
  const tilePx = Math.min(size, SEAMLESS_SHEET_TILE_MAX);
  const { total } = patternSetTotal(tilePx);
  setSeBusy(true);
  try {
    const blob = await renderPatternSetBlob(pat, size, fmt);
    downloadBlob(blob, patternSetSheetName(pat, tilePx, fmt));
    toast(fmt === 'svg'
      ? `4-set sheet SVG downloaded (${total} × ${total} px).`
      : `4-set sheet downloaded (${total} × ${total} px, ${pat.dpi} DPI).`);
  } catch (err) {
    console.error(err);
    toast('Set sheet download failed. Try a smaller tile size.');
  } finally {
    setSeBusy(false);
  }
}

async function downloadSeBatch() {
  const pat = state.pattern;
  if (!pat || seBusy) return;
  const size = clampTileSize(pat.outSize);
  const fmt = SEAMLESS_FORMATS.includes(pat.format) ? pat.format : 'png';
  const n = SEAMLESS_BATCH_COUNT;
  const variants = buildPatternVariants(pat);
  setSeBusy(true);
  const done = await downloadEach(n, els.btnSeBatch,
    (i) => renderPatternBlob(variants[i], variants[i].seed, size, fmt),
    (i) => patternBatchName(pat, i, size, fmt),
    'Try a smaller tile size.');
  setSeBusy(false);
  if (done === n) {
    toast(fmt === 'svg'
      ? `${done} seamless SVG tiles downloaded (${size} × ${size} px each).`
      : `${done} seamless ${fmt.toUpperCase()} tiles downloaded (${size} × ${size} px, ${pat.dpi} DPI each).`);
  }
}

async function downloadSeZip() {
  const pat = state.pattern;
  if (!pat || seBusy) return;
  const size = clampTileSize(pat.outSize);
  const fmt = SEAMLESS_FORMATS.includes(pat.format) ? pat.format : 'png';
  const n = SEAMLESS_BATCH_COUNT;
  const variants = buildPatternVariants(pat);
  setSeBusy(true);
  try {
    await downloadZip(n, els.btnSeZip,
      (i) => renderPatternBlob(variants[i], variants[i].seed, size, fmt),
      (i) => patternBatchName(pat, i, size, fmt),
      patternZipName(pat, n, size, fmt), `seamless ${fmt.toUpperCase()} tiles`);
  } catch (err) {
    console.error(err);
    toast('ZIP download failed. Try a smaller tile size.');
  } finally {
    setSeBusy(false);
  }
}

function bindSeEvents() {
  els.seSource.addEventListener('change', applySeSourceFromSelect);

  els.seType.addEventListener('change', () => {
    if (!state.pattern) return;
    state.pattern.type = PATTERN_TYPES.some((t) => t.id === els.seType.value) ? els.seType.value : 'geo';
    renderSe();
    scheduleDraftSave();
  });

  els.seVariantMode.addEventListener('change', () => {
    const pat = state.pattern;
    if (!pat) return;
    const v = els.seVariantMode.value;
    pat.variantMode = SEAMLESS_VARIANT_MODES.some((m) => m.id === v) ? v : 'designs';
    renderSe();
    scheduleDraftSave();
    toast(`4-tile set variation: ${SEAMLESS_VARIANT_LABELS[pat.variantMode]}.`);
  });

  els.btnSeNew.addEventListener('click', () => {
    if (!state.pattern) return;
    newPatternSeed(state.pattern);
    renderSe();
    scheduleDraftSave();
    toast(`New variation made (seed ${state.pattern.seed}).`);
  });

  els.btnSeUseSource.addEventListener('click', () => createSeFromSource(true));

  els.seCount.addEventListener('input', () => {
    const pat = state.pattern;
    if (!pat) return;
    const v = clamp(Math.round(parseFloat(els.seCount.value) || 6), 2, 14);
    pat.count = v;
    els.vSeCount.textContent = String(v);
    renderSe();
    scheduleDraftSave();
  });
  els.seScale.addEventListener('input', () => {
    const pat = state.pattern;
    if (!pat) return;
    const v = clamp(parseFloat(els.seScale.value) || 1, 0.45, 1.6);
    pat.scale = v;
    els.vSeScale.textContent = Math.round(v * 100) + '%';
    renderSe();
    scheduleDraftSave();
  });

  els.seBgMode.addEventListener('change', () => {
    const pat = state.pattern;
    if (!pat) return;
    pat.bgMode = PATTERN_BG_MODES.some((b) => b.id === els.seBgMode.value) ? els.seBgMode.value : 'solid';
    renderSe();
    scheduleDraftSave();
  });

  segClick(els.seRotation, (v) => {
    const pat = state.pattern;
    if (!pat) return;
    const r = Number(v);
    pat.rotation = SEAMLESS_ROTATIONS.includes(r) ? r : 0;
    setSeg(els.seRotation, String(pat.rotation));
    renderSe();
    scheduleDraftSave();
  });

  // Colors
  const applyColor = makeColorApplier('se', () => state.pattern, renderSe);
  bindColorInputs('se', () => state.pattern, applyColor);
  bindPalette(els.btnSeRandomColors, els.btnSeSwap, () => state.pattern, () => {
    syncSeControls();
    renderSe();
    scheduleDraftSave();
  }, 'New palette for the pattern.', 'Background and accent swapped.');

  // Preview mode
  segClick(els.seView, (v) => {
    const pat = state.pattern;
    if (!pat) return;
    pat.view = v === 'single' ? 'single' : v === 'set' ? 'set' : 'tiled';
    setSeg(els.seView, pat.view);
    renderSe();
    scheduleDraftSave();
  });

  // Export controls
  els.seOutSize.addEventListener('change', () => {
    const pat = state.pattern;
    if (!pat) return;
    if (els.seOutSize.value === 'custom') {
      seOutCustomMode = true;
      els.seOutCustom.value = pat.outSize;
    } else {
      seOutCustomMode = false;
      pat.outSize = clampTileSize(els.seOutSize.value);
    }
    syncSeControls();
    renderSe();
    scheduleDraftSave();
  });
  els.seOutCustom.addEventListener('change', () => {
    const pat = state.pattern;
    if (!pat) return;
    const raw = Number(els.seOutCustom.value);
    const w = clampTileSize(raw);
    els.seOutCustom.value = w;
    if (Number(raw) !== w) toast('Tile size must be 320 to 6000 px.');
    pat.outSize = w;
    seOutCustomMode = true;
    syncSeControls();
    renderSe();
    scheduleDraftSave();
  });
  segClick(els.seFormat, (v) => {
    const pat = state.pattern;
    if (!pat) return;
    pat.format = SEAMLESS_FORMATS.includes(v) ? v : 'png';
    syncSeControls();
    renderSe();
    scheduleDraftSave();
  });
  segClick(els.seDpi, (v) => {
    const pat = state.pattern;
    if (!pat) return;
    const dpi = Number(v);
    pat.dpi = SEAMLESS_DPI.includes(dpi) ? dpi : 300;
    setSeg(els.seDpi, String(pat.dpi));
    renderSe();
    scheduleDraftSave();
  });
  els.seQuality.addEventListener('input', () => {
    const pat = state.pattern;
    if (!pat) return;
    pat.quality = clamp(parseFloat(els.seQuality.value) || 0.92, 0.5, 1);
    els.seQualityVal.textContent = Math.round(pat.quality * 100) + '%';
    scheduleDraftSave();
  });

  els.btnSeOne.addEventListener('click', downloadSeOne);
  els.btnSeSheet.addEventListener('click', downloadSeSheet);
  els.btnSeSetSheet.addEventListener('click', downloadSeSetSheet);
  els.btnSeBatch.addEventListener('click', downloadSeBatch);
  els.btnSeZip.addEventListener('click', downloadSeZip);
}

init();
