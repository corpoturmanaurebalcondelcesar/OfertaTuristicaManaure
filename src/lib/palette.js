// Extracción de paleta desde una foto/video y derivación de tokens "ambient" con contraste garantizado, por tema:
// · noche: fondos oscuros teñidos con el tono de la foto; texto casi blanco (≥ 9:1) y acentos ≥ 7:1 (AAA).
// · día:   amanecer en la montaña (cielo de alba, horizonte ámbar, cordillera); superficies blancas; contraste medido contra todo el cielo.
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const rgbToHsl = ([r, g, b]) => {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  if (!d) return [0, 0, l];
  const s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
  const h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h / 6, s, l];
};
export const hslToRgb = ([h, s, l]) => {
  h = ((h % 1) + 1) % 1;
  if (!s) { const v = Math.round(l * 255); return [v, v, v]; }
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
  const f = (t) => { t = (t + 1) % 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < 1 / 2 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; };
  return [f(h + 1 / 3), f(h), f(h - 1 / 3)].map((v) => Math.round(v * 255));
};
const lin = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
export const luminance = ([r, g, b]) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
export const contrast = (a, b) => { const x = luminance(a), y = luminance(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
export const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
export const toHex = (c) => `#${c.map((v) => v.toString(16).padStart(2, '0')).join('')}`;

export function ensureContrast(fg, bg, min) {
  let [h, s, l] = rgbToHsl(fg), c = fg;
  const dir = luminance(bg) < 0.5 ? 1 : -1;
  for (let i = 0; i < 60 && contrast(c, bg) < min; i++) { l = clamp(l + dir * 0.015, 0, 1); c = hslToRgb([h, s, l]); }
  return c;
}

const BUCKETS = 24;
function analyze(data) {
  const bk = Array.from({ length: BUCKETS }, () => ({ w: 0, c: [0, 0, 0] }));
  let n = 0, sl = 0, ss = 0; const avg = [0, 0, 0];
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 128) continue;
    const px = [data[i], data[i + 1], data[i + 2]], [h, s, l] = rgbToHsl(px);
    n++; sl += l; ss += s; avg[0] += px[0]; avg[1] += px[1]; avg[2] += px[2];
    const w = s ** 1.5 * (1 - Math.abs(2 * l - 1)) + 0.01;
    const b = bk[Math.floor(h * BUCKETS) % BUCKETS];
    b.w += w; b.c[0] += px[0] * w; b.c[1] += px[1] * w; b.c[2] += px[2] * w;
  }
  if (!n) return null;
  const score = bk.map((b, i) => b.w + 0.5 * (bk[(i + 1) % BUCKETS].w + bk[(i + BUCKETS - 1) % BUCKETS].w));
  const top = score.indexOf(Math.max(...score));
  const gather = (i) => {
    let w = 0; const c = [0, 0, 0];
    for (const j of [i - 1, i, i + 1]) { const b = bk[(j + BUCKETS) % BUCKETS]; w += b.w; c[0] += b.c[0]; c[1] += b.c[1]; c[2] += b.c[2]; }
    return w ? rgbToHsl(c.map((v) => v / w)) : null;
  };
  const dist = (a, b) => { const d = Math.abs(a - b); return Math.min(d, BUCKETS - d); };
  let sec = -1;
  score.forEach((v, i) => { if (dist(i, top) >= 3 && v >= score[top] * 0.3 && (sec < 0 || v > score[sec])) sec = i; });
  const gray = ss / n < 0.08;
  return { dom: gray ? [rgbToHsl(avg.map((v) => v / n))[0], 0.18, 0.4] : gather(top), sec: sec >= 0 && !gray ? gather(sec) : null, avgL: sl / n };
}

const TEXT = [244, 247, 245];
const BASE_DAY = [246, 239, 233]; // crema de alba (superficies "bg": chips, paneles de datos, velo de portada)
const WHITE = [255, 255, 255];
/** Colores efectivos del cielo de amanecer (src/index.css · .amb-dawn): cielo alto, rosado, durazno, horizonte ámbar
 *  y la cordillera cercana compuesta sobre el horizonte (la superficie más oscura que puede quedar detrás de un texto). */
export const DAWN = { top: [215, 221, 233], rose: [235, 226, 228], peach: [246, 220, 196], amber: [240, 204, 160], ridge: [214, 190, 172] };
/**
 * Paleta de día (amanecer en la montaña) con el matiz de la foto.
 * El contraste se garantiza contra el fondo "bg" y contra TODAS las superficies del amanecer (cielo, horizonte ámbar,
 * cordillera, resplandores): texto ≥ 13:1 sobre bg y ≥ 9.5:1 en el peor punto · apagado ≥ 7:1 / ≥ 5.6:1 ·
 * acentos ≥ 5.5:1 / ≥ 4.6:1 (AA en todo el fondo, AAA sobre tarjetas y paneles).
 */
export function derivePaletteDay({ dom, sec }) {
  const [dh, ds] = dom;
  const sh = sec ? sec[0] : (dh + 0.09) % 1, ss = sec ? sec[1] : ds;
  const bg = mix(BASE_DAY, hslToRgb([dh, 0.35, 0.92]), 0.05);
  const bg2 = WHITE;
  const glow1 = hslToRgb([dh, 0.42, 0.88]), glow2 = hslToRgb([sh, 0.45, 0.9]), glow3 = hslToRgb([(dh + 0.12) % 1, 0.3, 0.92]);
  const surfaces = [bg, bg2, ...Object.values(DAWN), mix(DAWN.peach, glow1, 0.35), mix(DAWN.amber, glow2, 0.35)];
  const worst = (fg) => surfaces.reduce((m, x) => Math.min(m, contrast(fg, x)), Infinity);
  const fit = (c, onBg, onAll) => {
    for (let i = 0; i < 80 && (contrast(c, bg) < onBg || worst(c) < onAll); i++) { const [h, s, l] = rgbToHsl(c); c = hslToRgb([h, s, clamp(l - 0.01, 0, 1)]); }
    return c;
  };
  const text = fit(hslToRgb([dh, 0.28, 0.11]), 13, 9.5);
  const muted = fit(hslToRgb([dh, 0.16, 0.3]), 7, 5.6);
  const accent = fit(hslToRgb([dh, clamp(ds * 1.1, 0.55, 0.85), 0.34]), 5.5, 4.6);
  const accent2 = fit(hslToRgb([sh, clamp(ss * 1.1, 0.55, 0.85), 0.34]), 5.5, 4.6);
  const onAccent = contrast(WHITE, accent) >= 4.5 ? WHITE : [12, 18, 14];
  return { bg, bg2, glow1, glow2, glow3, accent, accent2, onAccent, text, muted };
}
export function derivePalette({ dom, sec, avgL = 0.4 }) {
  const [dh, ds] = dom;
  const sh = sec ? sec[0] : (dh + 0.09) % 1, ss = sec ? sec[1] : ds;
  const bg = hslToRgb([dh, clamp(ds * 0.6, 0.22, 0.55), 0.055]);
  const bg2 = hslToRgb([dh, clamp(ds * 0.55, 0.2, 0.5), 0.1]);
  let l1 = avgL > 0.55 ? 0.4 : 0.36, l2 = 0.33;
  const g1 = () => hslToRgb([dh, clamp(ds * 1.1, 0.45, 0.9), l1]);
  const g2 = () => hslToRgb([sh, clamp(ss * 1.05, 0.4, 0.85), l2]);
  for (let i = 0; i < 30 && (contrast(TEXT, mix(bg2, g1(), 0.5)) < 9 || contrast(TEXT, mix(bg2, g2(), 0.5)) < 9); i++) { l1 -= 0.015; l2 -= 0.015; }
  const glow1 = g1(), glow2 = g2(), glow3 = hslToRgb([(dh + 0.12) % 1, 0.5, 0.26]);
  const worst = [mix(bg2, glow1, 0.5), mix(bg2, glow2, 0.5)].sort((a, b) => luminance(b) - luminance(a))[0];
  const accent = ensureContrast(hslToRgb([dh, clamp(ds * 1.1, 0.6, 0.95), 0.62]), worst, 7);
  const accent2 = ensureContrast(hslToRgb([sh, clamp(ss * 1.1, 0.55, 0.9), 0.62]), worst, 7);
  const muted = ensureContrast(mix(TEXT, bg2, 0.32), worst, 5.5);
  const dark = [5, 12, 9];
  const onAccent = contrast(dark, accent) >= contrast([255, 255, 255], accent) ? dark : [255, 255, 255];
  return { bg, bg2, glow1, glow2, glow3, accent, accent2, onAccent, text: TEXT, muted };
}
const DEFAULT_STATS = { dom: [160 / 360, 0.6, 0.4], sec: [38 / 360, 0.7, 0.5], avgL: 0.4 };
export const DEFAULTS = { night: derivePalette(DEFAULT_STATS), day: derivePaletteDay(DEFAULT_STATS) };
export const DEFAULT_PALETTE = DEFAULTS.night;
/**
 * Color fijo de datos (piso térmico, UICN, vocación…) legible como TEXTO en el tema dado:
 * día → oscurecido hasta ≥ 4.8:1 sobre blanco; noche → aclarado hasta ≥ 4.8:1 sobre la superficie oscura.
 * El color original se conserva para puntos, bordes y fondos translúcidos.
 */
const inkCache = new Map();
export function inkFor(hex, theme = 'day') {
  const k = `${hex}|${theme}`; if (inkCache.has(k)) return inkCache.get(k);
  const m = String(hex).match(/^#?([0-9a-f]{6})$/i); if (!m) return hex;
  const c = [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16));
  const out = toHex(ensureContrast(c, theme === 'day' ? WHITE : [20, 44, 32], 4.8));
  inkCache.set(k, out); return out;
}
/** Paleta para un análisis de foto y un tema ('day' | 'night'). */
export const paletteFor = (stats, theme = 'night') => (stats ? (theme === 'day' ? derivePaletteDay(stats) : derivePalette(stats)) : DEFAULTS[theme] ?? DEFAULTS.night);
export const mixPalettes = (a, b, t) => Object.fromEntries(Object.keys(b).map((k) => [k, mix(a[k], b[k], t)]));

const REMAP = { glow1: 'glow-1', glow2: 'glow-2', glow3: 'glow-3', accent2: 'accent-2', onAccent: 'on-accent', bg2: 'bg-2' };
/** Escribe --amb-*-rgb y los alias --ambient-primary / --ambient-secondary / --ambient-glow ("r g b"). */
export function applyPaletteVars(p, el = document.documentElement) {
  for (const k in p) el.style.setProperty(`--amb-${REMAP[k] ?? k}-rgb`, p[k].join(' '));
  el.style.setProperty('--ambient-primary', p.accent.join(' '));
  el.style.setProperty('--ambient-secondary', p.accent2.join(' '));
  el.style.setProperty('--ambient-glow', p.glow1.join(' '));
}

const SIZE = 40, cache = new Map();
const withTimeout = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]);
const loadImage = (url) => new Promise((res, rej) => { const img = new Image(); img.crossOrigin = 'anonymous'; img.decoding = 'async'; img.onload = () => res(img); img.onerror = () => rej(new Error('img')); img.src = url; });
const loadVideoFrame = (url) => new Promise((res, rej) => {
  const v = document.createElement('video');
  v.muted = true; v.playsInline = true; v.preload = 'metadata'; v.crossOrigin = 'anonymous';
  const done = (fn, x) => { v.removeAttribute('src'); v.load(); fn(x); };
  v.onloadedmetadata = () => { v.currentTime = Math.min(0.5, (v.duration || 1) / 2); };
  v.onseeked = () => done(res, v); v.onerror = () => done(rej, new Error('video')); v.src = url;
});

/** Análisis cromático de { url, type } (se cachea por URL; el tema solo cambia la derivación). null si no se puede leer. */
export function getStats(ref) {
  if (!ref?.url) return Promise.resolve(null);
  if (cache.has(ref.url)) return cache.get(ref.url);
  const task = (async () => {
    const src = await withTimeout(ref.type === 'video' ? loadVideoFrame(ref.url) : loadImage(ref.url), 9000);
    const c = document.createElement('canvas'); c.width = c.height = SIZE;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    const w = src.naturalWidth || src.videoWidth || SIZE, h = src.naturalHeight || src.videoHeight || SIZE, s = Math.max(SIZE / w, SIZE / h);
    ctx.drawImage(src, (SIZE - w * s) / 2, (SIZE - h * s) / 2, w * s, h * s);
    return analyze(ctx.getImageData(0, 0, SIZE, SIZE).data);
  })().catch(() => { cache.delete(ref.url); return null; });
  cache.set(ref.url, task);
  return task;
}

/** Paleta de { url, type } para un tema. Si no se puede leer (CORS, red) devuelve la predeterminada del tema. */
export const getPalette = async (ref, theme = 'night') => paletteFor(await getStats(ref), theme);
