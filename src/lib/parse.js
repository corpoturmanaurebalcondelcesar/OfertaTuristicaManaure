import { safeText } from './safe';
// Funciones puras (sin React ni entorno) para leer y limpiar las hojas de Google Sheets.
export const norm = (s) => String(s ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
/** Encabezado → clave: "1.7 Tipo de servicio turístico" → "1_7_tipo_de_servicio_turistico". */
export const key = (h) => norm(h).replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
export const slug = (s = '') => norm(s).replace(/[_\s]+/g, '-').replace(/[^a-z0-9-]/g, '').replace(/-+/g, '-').replace(/^-|-$/g, '');

/** CSV: comillas, comillas escapadas, saltos de línea dentro de celdas, CRLF y BOM. Descarta filas vacías. */
export function parseCSV(t) {
  t = String(t).replace(/^﻿/, '');
  const rows = []; let r = [], c = '', q = false;
  for (let i = 0; i < t.length; i++) {
    const ch = t[i];
    if (q) { if (ch === '"') { if (t[i + 1] === '"') { c += '"'; i++; } else q = false; } else c += ch; }
    else if (ch === '"') q = true;
    else if (ch === ',') { r.push(c); c = ''; }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && t[i + 1] === '\n') i++; r.push(c); c = ''; rows.push(r); r = []; }
    else c += ch;
  }
  if (c !== '' || r.length) { r.push(c); rows.push(r); }
  return rows.filter((x) => x.some((v) => v.trim() !== ''));
}

/**
 * Filas → objetos con claves normalizadas (duplicadas: clave_2, clave_3…).
 * El arreglo resultante lleva `headers` (no enumerable): { clave → encabezado original } para mostrar
 * cada columna con el nombre exacto que tiene en la hoja (tildes, mayúsculas, unidades).
 */
export function toObjects(rows) {
  if (rows.length < 2) return [];
  const seen = {}, labels = {};
  const head = rows[0].map((h) => {
    const k0 = key(h) || 'col'; seen[k0] = (seen[k0] || 0) + 1;
    const k = seen[k0] > 1 ? `${k0}_${seen[k0]}` : k0;
    labels[k] = safeText(h, 120).replace(/\s+/g, ' ').trim();
    return k;
  });
  const out = rows.slice(1).map((r) => Object.fromEntries(head.map((k, i) => [k, (r[i] ?? '').trim()])));
  Object.defineProperty(out, 'headers', { value: labels, enumerable: false });
  return out;
}

// Relleno que no es dato ("Por diligenciar", "No reportado", #N/A, #REF!, #ERROR!…) → vacío.
const JUNK = /^(por (diligenciar|evaluar|verificar)\b.*|no reportad[oa]\b.*|pendiente\b.*|sin (dato|datos|informacion)\b.*|n\/?a|null|undefined|cargando|loading|-+|#(error!?|n\/a|ref!|value!|name\?|div\/0!|null!?|num!)\S*)$/;
export const limpiar = (v) => { const s = safeText(v).replace(/\s+/g, ' ').trim(); return !s || JUNK.test(norm(s)) ? '' : s; };

/** Primer valor no vacío cuya clave de columna cumple alguna regex (por orden de prioridad). */
export const colv = (row, rxs) => {
  for (const rx of rxs) for (const k in row) if (rx.test(k)) { const v = limpiar(row[k]); if (v) return v; }
  return '';
};
/** Texto crudo (sin limpiar) de las columnas que cumplen la regex. */
export const colRaw = (row, rxs) => rxs.map((rx) => Object.keys(row).filter((k) => rx.test(k)).map((k) => row[k]).join(' ')).find((s) => s.trim()) ?? '';

export function safeUrl(u) {
  u = String(u ?? '').trim(); if (!u) return '';
  if (!/^https?:\/\//i.test(u)) u = `https://${u}`;
  try { const x = new URL(u); return /^https?:$/.test(x.protocol) ? x.href : ''; } catch { return ''; }
}
/** Enlace seguro: http(s), mailto: o tel:; '' si el valor no es ninguno. */
export function linkOf(v) {
  v = String(v ?? '').trim(); if (!v) return '';
  if (/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(v)) return `mailto:${v}`;
  if (/^\+?[\d\s().-]{7,}$/.test(v) && v.replace(/\D/g, '').length >= 7) return `tel:${v.replace(/[^\d+]/g, '')}`;
  if (/\s/.test(v)) return '';
  if (/^https?:\/\//i.test(v) || /^(www\.)?[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}(\/\S*)?$/i.test(v)) return safeUrl(v);
  return '';
}
export const webOf = (v) => { const h = linkOf(v); return /^https?:/.test(h) ? h : ''; };
export const urlsIn = (t) => String(t ?? '').match(/https?:\/\/[^\s,;|"<>]+/gi) ?? [];
export const redIn = (t, dom) => urlsIn(t).find((u) => new RegExp(`(^|[./])${dom}`, 'i').test(u)) ?? '';

/** Número de WhatsApp (solo dígitos, con 57) desde enlace wa.me / api.whatsapp.com o un celular suelto. */
export function waNumber(...vals) {
  for (const raw of vals) {
    let s = String(raw ?? ''); if (!s.trim()) continue;
    try { s = decodeURIComponent(s); } catch { /* texto crudo */ }
    const m = s.match(/phone=\+?(\d{10,15})/) || s.match(/wa\.me\/\+?(\d{10,15})/) || s.match(/(?:\+?57)?[\s-]*(3\d{2})[\s.-]*(\d{3})[\s.-]*(\d{4})/);
    if (!m) continue;
    const d = m.length > 2 ? m[1] + m[2] + m[3] : m[1];
    return d.length === 10 ? `57${d}` : d;
  }
  return '';
}

/** "$ 65.000", "65,000", "$65.000,50", "Desde 80.000" → entero COP (o null). */
export function parsePrecio(v) {
  const m = String(v ?? '').match(/\d[\d.,]*/);
  if (!m) return null;
  let s = m[0].replace(/[.,]+$/, '');
  const d = s.lastIndexOf('.'), c = s.lastIndexOf(',');
  if (d > -1 && c > -1) { const dec = Math.max(d, c); s = `${s.slice(0, dec).replace(/[.,]/g, '')}.${s.slice(dec + 1)}`; }
  else if (d > -1 || c > -1) {
    const p = s.split(d > -1 ? '.' : ',');
    s = p.length > 2 || p[1].length === 3 ? p.join('') : `${p[0]}.${p[1]}`;
  }
  const n = parseFloat(s);
  return Number.isFinite(n) ? Math.round(n) : null;
}
export const lista = (t) => String(t ?? '').split(/[|;\n]/).map((s) => s.trim()).filter(Boolean);
export const unique = (a) => [...new Set(a)];

/** Consolida duplicados por clave: conserva el primero y rellena sus campos vacíos con los de los repetidos. */
export function mergeBy(list, keyFn, extend = () => {}) {
  const m = new Map(); let dup = 0;
  for (const x of list) {
    const k = keyFn(x); if (!k.replace('|', '')) continue;
    const p = m.get(k);
    if (!p) { m.set(k, { ...x }); continue; }
    dup++;
    for (const f in x) if ((p[f] === '' || p[f] == null || (Array.isArray(p[f]) && !p[f].length)) && x[f]) p[f] = x[f];
    extend(p, x);
  }
  return { list: [...m.values()], dup };
}

/* ───────────── Canales digitales (deep-links móviles) ───────────── */
export const WA_TEXT = (nombre) => `Hola ${nombre || ''}, los vi en el portal Destino Turístico Inteligente de Manaure Balcón del Cesar y quiero más información.`.replace(/\s+,/, ',');

/** Celular colombiano → 57XXXXXXXXXX (10 dígitos iniciando en 3, con o sin 57). '' si no es móvil válido. */
export function celularCO(v) {
  const groups = String(v ?? '').split(/[/|;,]| y | o /i);
  for (const g of groups) {
    let d = g.replace(/\D/g, '');
    if (d.startsWith('0057')) d = d.slice(2);
    if (d.length === 12 && d.startsWith('573')) return d;
    if (d.length === 10 && d.startsWith('3')) return `57${d}`;
  }
  return '';
}
const BARE = /(?:https?:\/\/)?(?:www\.)?(?:wa\.me|api\.whatsapp\.com|web\.whatsapp\.com|chat\.whatsapp\.com|instagram\.com|instagr\.am|facebook\.com|fb\.com|m\.facebook\.com|tiktok\.com|youtube\.com|youtu\.be|airbnb\.[a-z.]+|hotelsync\.[a-z.]+|tripadvisor\.[a-z.]+|booking\.com)\/?[^\s,;|"<>]*/gi;
// Dominios que no son canal del oferente (fotos, formularios, mapas, hojas internas).
const NO_CANAL = /(^|\.)(google\.[a-z.]+|goo\.gl|gstatic\.com|googleusercontent\.com|forms\.gle|drive\.google|docs\.google|maps\.app\.goo\.gl|bit\.ly\/?$|appsheet\.com|imgur\.com|wikipedia\.org)$/i;
const IMG = /\.(jpe?g|png|webp|gif|avif|heic|mp4|mov|pdf)(\?|#|$)/i;
const httpify = (u) => (/^https?:\/\//i.test(u) ? u : `https://${u.replace(/^\/+/, '')}`);
const host = (u) => { try { return new URL(u).hostname.replace(/^www\./, '').toLowerCase(); } catch { return ''; } };

/** wa.me / api.whatsapp.com/send?phone= → https://wa.me/<num>?text=… (abre la app nativa en iOS/Android). */
export function normalizeWhatsapp(u, nombre) {
  let s = String(u ?? ''); try { s = decodeURIComponent(s); } catch { /* crudo */ }
  if (/chat\.whatsapp\.com\//i.test(s)) return httpify(s.split(/[?#]/)[0]); // grupo/comunidad: se conserva
  const num = (s.match(/phone=\+?(\d{10,15})/i) || s.match(/wa\.me\/\+?(\d{10,15})/i) || [])[1];
  if (!num) return '';
  const n = num.length === 10 && num.startsWith('3') ? `57${num}` : num;
  const txt = (s.match(/[?&]text=([^&#]*)/i) || [])[1];
  return `https://wa.me/${n}?text=${encodeURIComponent(txt ? txt.replace(/\+/g, ' ') : WA_TEXT(nombre))}`;
}
/** Perfil de Instagram limpio (sin igsh/utm/hl). */
export function normalizeInstagram(u) {
  try {
    const x = new URL(httpify(u)); if (!/(^|\.)instagr(am\.com|\.am)$/i.test(x.hostname)) return '';
    const path = x.pathname.replace(/\/+$/, '');
    if (!path || path === '/') return '';
    return `https://www.instagram.com${path}/`;
  } catch { return ''; }
}
const cleanUrl = (u) => { try { const x = new URL(httpify(u)); [...x.searchParams.keys()].forEach((k) => /^(utm_|fbclid|igsh|igshid|si|mibextid|ref|hl)/i.test(k) && x.searchParams.delete(k)); return x.href; } catch { return ''; } };

/**
 * Escanea TODA la fila (columnas explícitas primero, luego el resto por si el CSV viene corrido) y clasifica canales:
 * { whatsapp, instagram, bookingOrWeb, otros[], phone }. Fallback: celular de "1.4 Teléfono de contacto" → wa.me con texto.
 */
export function extractSocialLinks(row = {}, { nombre = '', phone = '' } = {}) {
  const PRI = /whatsapp|instagram|sitio_web|^web$|airbnb|facebook|tiktok|youtube|reserva|booking|link|enlace|redes/;
  const entries = Object.entries(row).sort(([a], [b]) => (PRI.test(b) ? 1 : 0) - (PRI.test(a) ? 1 : 0));
  const links = { whatsapp: '', instagram: '', bookingOrWeb: '', otros: [], phone: '' };
  const seen = new Set();
  for (const [k, raw] of entries) {
    const v = limpiar(raw); if (!v) continue;
    const found = [...urlsIn(v), ...(v.match(BARE) ?? [])];
    // Columna explícita con un dominio sin protocolo (ej. "miweb.com")
    if (/sitio_web|^web$|reserva|booking/.test(k) && !found.length) { const w = webOf(v); if (w) found.push(w); }
    if (/whatsapp/.test(k) && !found.length) { const n = celularCO(v); if (n) found.push(`https://wa.me/${n}`); }
    for (const f of found) {
      const u = httpify(f.replace(/[).,;]+$/, '')), h = host(u), id = u.toLowerCase().replace(/^https?:\/\/(www\.)?/, '').replace(/\/+$/, '');
      if (!h || seen.has(id)) continue; seen.add(id);
      if (/(^|\.)(wa\.me|whatsapp\.com)$/.test(h)) { links.whatsapp ||= normalizeWhatsapp(u, nombre); continue; }
      if (/(^|\.)instagr(am\.com|\.am)$/.test(h)) { links.instagram ||= normalizeInstagram(u); continue; }
      if (/(^|\.)(facebook\.com|fb\.com|tiktok\.com|youtube\.com|youtu\.be)$/.test(h)) { const c = cleanUrl(u); if (c && !links.otros.includes(c)) links.otros.push(c); continue; }
      if (/(^|\.)(airbnb\.|hotelsync\.|tripadvisor\.|booking\.com)/.test(h)) { links.bookingOrWeb ||= cleanUrl(u); continue; }
      if (NO_CANAL.test(h) || IMG.test(u)) continue;
      // Dominio propio: solo desde columnas de canal (evita tomar enlaces sueltos de observaciones como web oficial).
      if (PRI.test(k) || /web|url|sitio|pagina/.test(k)) links.bookingOrWeb ||= cleanUrl(u);
    }
  }
  const tel = String(phone ?? '').trim();
  if (!links.whatsapp) { const n = celularCO(tel); if (n) links.whatsapp = `https://wa.me/${n}?text=${encodeURIComponent(WA_TEXT(nombre))}`; }
  links.phone = /\d{7}/.test(tel.replace(/\D/g, '')) ? tel.split(/[/|;]/)[0].trim() : '';
  return links;
}
