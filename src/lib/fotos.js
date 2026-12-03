import { safeMediaUrl } from './safe';
// Resolución de medios de public/Fotos (GitHub Pages y localhost) + enlaces de Drive/URL externas.
// El manifiesto lo genera vite.config.js con los nombres REALES; aquí se normalizan espacios, tildes, mayúsculas,
// guiones y extensiones para que lo escrito en el Sheet coincida con el archivo.
import manifest from 'virtual:fotos-manifest';

export const BASE = import.meta.env?.BASE_URL ?? '/';
export const FOTOS_DIR = 'Fotos';
export const nk = (s = '') => String(s).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '');
const EXT_RX = /\.(jpe?g|png|webp|avif|gif|svg|mp4|m4v|webm|mov|mp3|ogg|wav|m4a|aac)$/i;
const stemOf = (n) => String(n).replace(EXT_RX, '');
const ORDER = { image: 0, video: 1, audio: 2 };

/** URL pública de una ruta relativa a Fotos/ (base de Vite + encodeURI para espacios y tildes). */
export const fotoUrl = (rel) => encodeURI(`${BASE}${FOTOS_DIR}/${rel}`);

const FILES = manifest.map(({ p, t }) => {
  const i = p.lastIndexOf('/');
  const folder = i < 0 ? '' : p.slice(0, i), file = p.slice(i + 1);
  return { path: p, folder, file, type: t, fk: nk(folder), sk: nk(stemOf(file)), url: fotoUrl(p) };
});
const FOLDER_KEYS = [...new Set(FILES.map((f) => f.fk).filter(Boolean))];
const pub = (f) => ({ url: f.url, type: f.type, name: stemOf(f.file), path: f.path, folder: f.folder });
/** URLs de todos los audios locales (cantos) para precalentar la caché offline. */
export const audioUrls = () => FILES.filter((f) => f.type === 'audio').map((f) => f.url);
export const allFolders = () => [...new Set(FILES.map((f) => f.folder).filter(Boolean))];

export const unsplash = (id, w = 1200) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=${w}&q=75`;
export const isRemote = (s = '') => /^https?:\/\//i.test(String(s).trim());
/** ID de cualquier enlace de Drive (file/d/ID, open?id=, uc?id=, thumbnail?id=, lh3 /d/ID) o ID suelto. */
export const driveId = (ref = '') => {
  const s = String(ref).trim();
  if (/^[\w-]{25,}$/.test(s)) return s;
  if (!/(drive|docs)\.google\.com|googleusercontent\.com/.test(s)) return null;
  return (s.match(/\/d\/([\w-]{20,})/) || s.match(/[?&]id=([\w-]{20,})/))?.[1] ?? null;
};
const remoteType = (u) => (/\.(mp4|webm|mov|m4v)(\?|$)/i.test(u) ? 'video' : /\.(mp3|ogg|wav|m4a|aac)(\?|$)/i.test(u) ? 'audio' : 'image');
export const driveThumb = (id, w = 1600) => `https://lh3.googleusercontent.com/d/${id}=w${w}`;
export const fotoAlt = (ref, w = 1600) => { const id = driveId(ref); return id ? `https://drive.google.com/thumbnail?id=${id}&sz=w${w}` : ''; };

const pickBest = (arr, kind) => {
  const pool = kind ? arr.filter((f) => f.type === kind) : arr;
  return [...(pool.length ? pool : arr)].sort((a, b) => ORDER[a.type] - ORDER[b.type])[0];
};
const folderMatches = (folder) => {
  const k = nk(folder); if (!k) return [];
  const exact = FOLDER_KEYS.filter((f) => f === k);
  return exact.length ? exact : FOLDER_KEYS.filter((f) => f.length >= 4 && (f.startsWith(k) || k.startsWith(f)));
};

/** Archivos de una carpeta ('' = raíz de Fotos/). */
export function listFolder(folder, kinds = ['image', 'video']) {
  const fks = folder ? folderMatches(folder) : [''];
  return FILES.filter((f) => fks.includes(f.fk) && kinds.includes(f.type))
    .sort((a, b) => ORDER[a.type] - ORDER[b.type] || a.file.localeCompare(b.file, 'es', { numeric: true })).map(pub);
}

/** (carpeta, nombre) → archivo real. `name`: con/sin extensión, otra extensión (.jpg vs .jpeg/.mp4), otra tilde/mayúscula, "Carpeta/Archivo" o enlace. */
export function resolveFile(folder, name, { kind } = {}) {
  let n = String(name ?? '').trim(); if (!n) return null;
  // ID de Drive suelto (≥ 25 caracteres) solo si no es el nombre de un archivo local (p. ej. "Chingolo-comun-Zonotrichia-capensis")
  const id = driveId(n) && (isRemote(n) || !FILES.some((x) => x.sk === nk(stemOf(n.split('/').pop())))) ? driveId(n) : null;
  // Audio en Drive: descarga directa (el reproductor la transmite); imágenes → miniatura lh3.
  if (id) return kind === 'audio' ? { url: `https://drive.google.com/uc?export=download&id=${id}`, type: 'audio', name: id, remote: true } : { url: driveThumb(id), type: 'image', name: id, remote: true };
  if (isRemote(n)) {
    const u = safeMediaUrl(n); if (!u) return null;
    // Sin extensión reconocible y pedido como audio (p. ej. xeno-canto …/download, CDN de Macaulay) → se trata como audio.
    const t = kind === 'audio' && !/\.(jpe?g|png|webp|avif|gif|svg|mp4|webm|mov|m4v)(\?|$)/i.test(n) ? 'audio' : remoteType(n);
    return { url: u, type: t, name: n, remote: true };
  }
  let f = folder ?? '';
  if (n.includes('/')) { const parts = n.split('/').filter(Boolean); n = parts.pop(); f = parts.join('/'); }
  const key = nk(stemOf(n)); if (!key) return null;
  const fks = f ? folderMatches(f) : [];
  const inFolder = fks.length ? FILES.filter((x) => fks.includes(x.fk)) : f ? [] : FILES.filter((x) => x.fk === '');
  for (const pool of [inFolder, FILES]) {
    const exact = pool.filter((x) => x.sk === key);
    if (exact.length) return pub(pickBest(exact, kind));
  }
  if (key.length >= 5) for (const pool of [inFolder, FILES]) {
    const loose = pool.filter((x) => x.sk.length >= 5 && (x.sk.startsWith(key) || key.startsWith(x.sk)))
      .sort((a, b) => Math.abs(a.sk.length - key.length) - Math.abs(b.sk.length - key.length));
    if (loose.length) return pub(pickBest(loose.filter((x) => x.sk === loose[0].sk), kind));
  }
  return null;
}

/** Referencias (archivos, carpetas, enlaces) → archivos reales sin repetidos. */
export function resolveRefs(folder, refs, opts) {
  const out = [];
  for (const r of [].concat(refs ?? [])) {
    const f = resolveFile(folder, r, opts);
    if (f) out.push(f); else if (!isRemote(r) && folderMatches(r).length) out.push(...listFolder(r));
  }
  return [...new Map(out.map((f) => [f.url, f])).values()];
}

const GENERIC = new Set(['aves', 'quehacermanaure', 'puntosnfc']);
const SKIP = new Set(['images', 'sit2']);
/** Deduce medios desde un título ("Periplo SAS" → carpeta Periplo; "Finca Hostal La Danta" → LaDanta). */
export function inferMedia(text) {
  const t = nk(text); if (t.length < 4) return null;
  const folder = allFolders().find((f) => { const k = nk(f); return !GENERIC.has(k) && k.length >= 5 && t.includes(k); });
  if (folder) return { folder, files: listFolder(folder) };
  const hit = FILES.filter((f) => f.type !== 'audio' && f.sk.length >= 5 && !SKIP.has(f.sk) && t.includes(f.sk));
  if (hit.length) { const k = hit[0].sk; return { folder: hit[0].folder, files: hit.filter((f) => f.sk === k).map(pub) }; }
  return null;
}

export const foto = (ref, w = 1600) => {
  if (!ref) return '';
  const id = driveId(ref); if (id) return driveThumb(id, w);
  if (isRemote(ref)) return ref;
  return resolveFile('', ref)?.url ?? fotoUrl(ref);
};

/* ───────── Audios de aves: emparejamiento robusto por nombre ───────── */
const AUDIO_EXT = /\.(mp3|wav|ogg|m4a|aac|oga|opus)$/i;
const STOP_AUDIO = new Set(['canto', 'audio', 'sonido', 'del', 'de', 'la', 'el', 'los', 'las', 'y']);
const toks = (s) => String(s ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length >= 3 && !STOP_AUDIO.has(w));
/**
 * Ave → archivo de audio cuyo nombre corresponde (ignora mayúsculas, tildes, espacios/guiones/guiones bajos y extensión).
 * Coincide por nombre común completo, por nombre científico (Género especie) o por todas las palabras clave del nombre.
 */
export function findAudio({ title = '', shortDescription = '', folder = '' } = {}) {
  const audios = FILES.filter((f) => f.type === 'audio' || AUDIO_EXT.test(f.file));
  if (!audios.length || !title) return null;
  const inFolder = folder ? audios.filter((a) => folderMatches(folder).includes(a.fk)) : [];
  const tk = nk(title), tt = toks(title);
  const sci = (`${title} ${shortDescription}`.match(/\b([A-Z][a-z]{3,})\s([a-z]{4,})\b/) || []).slice(1).join(' ');
  const sk = nk(sci);
  for (const pool of [inFolder, audios]) {
    const hit = pool.find((a) => a.sk === tk) || pool.find((a) => tk.length >= 5 && (a.sk.startsWith(tk) || a.sk.includes(tk)))
      || (sk && pool.find((a) => a.sk.includes(sk)))
      || (tt.length && pool.find((a) => { const at = new Set(toks(a.file)); return tt.every((w) => at.has(w) || [...at].some((x) => x.startsWith(w) || w.startsWith(x))); }));
    if (hit) return pub(hit);
  }
  return null;
}
