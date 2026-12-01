// Zonificación del territorio (pisos ecológicos), vocación turística y layout espacial determinístico de oferentes.
// Mundo 3D: x ∈ [-HW, HW] (oeste→este), z ∈ [-HD, HD] (norte=cumbre → sur=valle).
import { norm } from './parse';

export const HW = 9, HD = 5.6;
export const ZONES = {
  montana: { label: 'Alta Montaña', z: [-HD + 0.6, -2.3] },
  ladera: { label: 'Veredas y Corredores', z: [-2.0, 1.3] },
  valle: { label: 'Casco Urbano', z: [1.7, HD - 0.7] },
};
export const ZONE_FILTERS = [['all', 'Todo Manaure'], ['montana', 'Alta Montaña'], ['ladera', 'Veredas y Corredores'], ['valle', 'Casco Urbano']];

export const CATS = [
  { id: 'all', label: 'Todos', emoji: '✨' },
  { id: 'glamping', label: 'Glamping y Alojamiento', emoji: '⛺', rx: /alojamiento|glamping|hostal|hotel|ecolodge|lodge|caba[nñ]a|hospedaje|campestre|posada|finca hostal|domo|camping/ },
  { id: 'eco', label: 'Ecoturismo y Senderismo', emoji: '🌿', rx: /ecoturis|senderis|sendero|caminata|trekking|guian|guia|naturaleza|rural|agroturis|eco ?tour|cascada|rio|pozo|charco/ },
  { id: 'aventura', label: 'Parapente y Aventura', emoji: '🪂', rx: /parapente|aventura|deporte|vuelo|voladero|moto|cuatrimoto|ciclo|bici|torrentismo|rappel|canopy|extremo/ },
  { id: 'aves', label: 'Aviturismo', emoji: '🦜', rx: /\baves?\b|avistamiento|aviturismo|birding|ornitolog|pajaro/ },
  { id: 'mirador', label: 'Miradores y Café', emoji: '☕', rx: /mirador|cafe|gastronom|restaurante|comida|cocina|cafeter|panoram|vista|noche estrellada|astro/ },
];

const RX_MONTANA = /sabana rubia|paramo|sobola|zona de montana|montana|mirador|cumbre|alto\b|altura|voladero|parapente|periplo|los pinos|otero|palmas glamping|mashiramo|casa la virgen|cerro|filo|cuchilla/;
const RX_LADERA = /vereda|tierra grata|san antonio|via |km\s*\d|kilometro|finca|ecolodge|tucan|la danta|villa adelaida|corredor|rivera|ribera|rio|quebrada|sendero/;
const RX_VALLE = /casco urbano|urbano|centro|calle|carrera|cra\.?|cl\.?\s*\d|barrio|plaza|parque principal|corptur|corporacion|mantur|manayra|trinitarias|alcaldia|municipio de manaure$/;

/** Piso ecológico a partir de ubicación + nombre + tipo (texto). */
const KNOWN = [
  ['montana', /periplo|voladero|los pinos|mirador otero|palmas glamping|mashiramo|casa la virgen|sabana rubia|sobola/],
  ['ladera', /tierra grata|tucan|la danta|villa adelaida/],
  ['valle', /corptur|mantur|manayra|trinitarias/],
];
export function zoneOf({ title = '', location = '', tipo = '' }) {
  const loc = norm(location), all = norm(`${title} ${location} ${tipo}`);
  const known = KNOWN.find(([, rx]) => rx.test(norm(title))); if (known) return known[0];
  if (RX_VALLE.test(norm(title)) || (RX_VALLE.test(loc) && !RX_MONTANA.test(loc))) return 'valle';
  if (RX_MONTANA.test(loc) || RX_MONTANA.test(norm(title))) return 'montana';
  if (RX_LADERA.test(all)) return 'ladera';
  if (RX_MONTANA.test(all)) return 'montana';
  return 'ladera';
}
export const isArticulador = (t) => /corptur|corporacion (de )?turis|mantur|\bred de turismo|asociacion de turismo/.test(norm(t));

/** Vocación → tótem 3D. */
export function vocationOf({ title = '', tipo = '', category = '', productos = [] }) {
  const t = norm(`${title} ${tipo} ${category} ${productos.map((p) => `${p.nombre} ${p.categoria}`).join(' ')}`);
  if (isArticulador(title)) return 'articulador_dti';
  if (/parapente|voladero|aventura|deporte|moto|cuatrimoto|torrentismo|canopy/.test(norm(`${title} ${tipo}`))) return 'aventura_deportes';
  if (/glamping|alojamiento|hostal|hotel|ecolodge|lodge|caba[nñ]a|hospedaje|campestre|posada|domo/.test(norm(`${title} ${tipo}`))) return 'alojamiento_glamping';
  if (/mirador|cafe|gastronom|restaurante|cocina/.test(t)) return 'mirador_gastronomia';
  if (/glamping|alojamiento|hostal|hotel/.test(t)) return 'alojamiento_glamping';
  if (/parapente|aventura/.test(t)) return 'aventura_deportes';
  return 'ecoturismo_guianza';
}
export const VOCATION = {
  alojamiento_glamping: { label: 'Glamping y Alojamiento', color: '#d9a043', emoji: '⛺' },
  aventura_deportes: { label: 'Parapente y Aventura', color: '#e8825f', emoji: '🪂' },
  ecoturismo_guianza: { label: 'Ecoturismo y Guianza', color: '#5fbf86', emoji: '🧭' },
  mirador_gastronomia: { label: 'Miradores y Gastronomía', color: '#c9693f', emoji: '☕' },
  articulador_dti: { label: 'Articulador DTI', color: '#f5f2e9', emoji: '🏛️' },
};

/** Categorías de la barra (puede pertenecer a varias). */
export function catsOf(op) {
  const t = norm(`${op.title} ${op.tipo} ${op.category} ${op.shortDescription} ${(op.productos ?? []).map((p) => `${p.nombre} ${p.categoria} ${p.descripcion}`).join(' ')}`);
  const out = CATS.filter((c) => c.rx && c.rx.test(t)).map((c) => c.id);
  const voc = { alojamiento_glamping: 'glamping', aventura_deportes: 'aventura', ecoturismo_guianza: 'eco', mirador_gastronomia: 'mirador' }[op.vocacion];
  if (voc && !out.includes(voc)) out.push(voc);
  return out;
}

/** "10.43, -73.02" · "10°25'N 73°01'W" · "lat: 10.4 lng: -73.0" → {lat,lng} | null (solo rango Cesar/Perijá). */
export function parseCoords(v) {
  const s = String(v ?? '');
  const dms = [...s.matchAll(/(\d{1,2})\s*[°º]\s*(\d{1,2})\s*['′]\s*(?:(\d{1,2}(?:[.,]\d+)?)\s*["″])?\s*([NSEWO])/gi)];
  let lat, lng;
  if (dms.length >= 2) {
    const conv = (m) => (+m[1] + +m[2] / 60 + (+String(m[3] ?? 0).replace(',', '.') || 0) / 3600) * (/[SWO]/i.test(m[4]) ? -1 : 1);
    lat = conv(dms[0]); lng = conv(dms[1]);
  } else {
    let n = (s.match(/-?\d{1,3}\.\d+/g) ?? []).map(Number);
    if (n.length < 2) n = (s.match(/-?\d{1,3},\d{3,}/g) ?? []).map((x) => Number(x.replace(',', '.')));
    if (n.length < 2) return null;
    [lat, lng] = Math.abs(n[0]) <= 15 ? [n[0], n[1]] : [n[1], n[0]];
  }
  if (lng > 70) lng = -lng;
  return lat > 8 && lat < 12.5 && lng < -71.5 && lng > -75 ? { lat, lng } : null;
}

const hash = (s) => {
  let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); }
  h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16; // avalancha (fmix32)
  return (h >>> 0) / 4294967295;
};

/**
 * Posiciones (x,z) determinísticas y sin colisiones. Coordenadas reales → bbox de los datos; si no, banda del piso ecológico.
 * Articuladores al centro del valle. Relajación por repulsión (distancia mínima `minD`).
 */
export function layoutOperators(ops, minD = 2.05) {
  const geo = ops.filter((o) => o.coords);
  let bb = null;
  if (geo.length >= 2) {
    const la = geo.map((o) => o.coords.lat), ln = geo.map((o) => o.coords.lng);
    bb = { la0: Math.min(...la), la1: Math.max(...la), ln0: Math.min(...ln), ln1: Math.max(...ln) };
    if (bb.la1 - bb.la0 < 0.01) { bb.la0 -= 0.01; bb.la1 += 0.01; }
    if (bb.ln1 - bb.ln0 < 0.01) { bb.ln0 -= 0.01; bb.ln1 += 0.01; }
  }
  const art = ops.filter((o) => o.vocacion === 'articulador_dti');
  // Reparto estratificado en x por piso ecológico (orden estable por hash) → cubre todo el ancho del valle/serranía.
  const slot = new Map();
  for (const zk of Object.keys(ZONES)) {
    const zs = ops.filter((o) => !(o.coords && bb) && o.vocacion !== 'articulador_dti' && (ZONES[o.zona] ? o.zona : 'ladera') === zk).sort((a, b) => hash(a.id) - hash(b.id));
    zs.forEach((o, i) => slot.set(o.id, (i + 0.5) / zs.length));
  }
  const P = ops.map((o) => {
    const h1 = hash(o.id), h2 = hash(`${o.id}#z`);
    if (o.vocacion === 'articulador_dti') { const k = art.indexOf(o); return { o, x: (k - (art.length - 1) / 2) * 2.6, z: 2.6 + (k % 2) * 0.6, fixed: k === 0, band: ZONES.valle.z }; }
    if (o.coords && bb) return { o, x: -HW + 1 + ((o.coords.lng - bb.ln0) / (bb.ln1 - bb.ln0)) * (2 * HW - 2), z: -HD + 0.8 + ((bb.la1 - o.coords.lat) / (bb.la1 - bb.la0)) * (2 * HD - 1.6), band: [-HD + 0.6, HD - 0.6] };
    const band = ZONES[o.zona]?.z ?? ZONES.ladera.z;
    const sx = slot.get(o.id) ?? h1;
    return { o, x: -HW + 1.4 + sx * (2 * HW - 2.8) + (h1 - 0.5) * 0.8, z: band[0] + h2 * (band[1] - band[0]), band };
  });
  // Repulsión determinística
  for (let it = 0; it < 80; it++) {
    for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) {
      const a = P[i], b = P[j]; let dx = b.x - a.x, dz = b.z - a.z; let d = Math.hypot(dx, dz);
      if (d >= minD) continue;
      if (d < 1e-4) { dx = hash(`${a.o.id}${b.o.id}`) - 0.5; dz = 0.3; d = Math.hypot(dx, dz); }
      const push = (minD - d) / 2, ux = dx / d, uz = dz / d;
      if (!a.fixed) { a.x -= ux * push; a.z -= uz * push * 0.6; }
      if (!b.fixed) { b.x += ux * push; b.z += uz * push * 0.6; }
    }
    P.forEach((p) => { p.x = Math.max(-HW + 0.9, Math.min(HW - 0.9, p.x)); p.z = Math.max(p.band[0], Math.min(p.band[1], p.z)); });
  }
  return new Map(P.map((p) => [p.o.id, { x: p.x, z: p.z }]));
}
