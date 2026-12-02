// Motor de búsqueda turístico: índice ponderado sobre todo el catálogo (Sheet + respaldo local), sinónimos
// pensados desde la intención del visitante, coincidencia por prefijo y tolerancia a errores de tipeo.
import { SECTIONS } from '../data/sections';
import { VOCATION, ZONES } from './zonas';

export const fold = (s = '') => String(s).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const STOP = new Set('a al algo algun alguna como con cual cuales de del donde el en es esta este hay la las lo los me mi mas para por puedo que quiero se si sin su sus un una unos uno y ver hacer conocer busco buscar cerca manaure turistico turisticos turistica turisticas local locales mostrar muestrame todos todas lista dame tienen tiene ofrecen ofrece recomiendas recomienda hola gracias favor por'.split(' '));
const tokenize = (s) => fold(s).split(/[^a-z0-9ñ]+/).filter((w) => w.length > 1 && !STOP.has(w));

// Intención del turista → términos del catálogo
const SYN = {
  dormir: ['alojamiento', 'hostal', 'hotel', 'glamping', 'ecolodge', 'cabana', 'hospedaje', 'campestre', 'posada', 'camping'],
  hospedaje: ['alojamiento', 'hostal', 'hotel', 'glamping'], hotel: ['alojamiento', 'hostal'], quedarme: ['alojamiento', 'hostal', 'glamping'],
  acampar: ['camping', 'glamping', 'carpa', 'noche'], camping: ['glamping', 'carpa', 'noche'],
  aves: ['ave', 'pajaro', 'colibri', 'tangara', 'quetzal', 'avistamiento', 'canto'], pajaros: ['aves', 'ave', 'avistamiento'], birding: ['aves', 'avistamiento'], canto: ['aves', 'audio'],
  volar: ['parapente', 'vuelo', 'voladero'], parapente: ['vuelo', 'voladero', 'aventura'], aventura: ['parapente', 'deporte', 'extremo', 'paintball', 'moto'],
  deporte: ['deportes', 'deportivo', 'aventura', 'paintball', 'ciclismo'], deportes: ['deporte', 'deportivo', 'aventura'],
  caminar: ['sendero', 'senderismo', 'caminata', 'trekking', 'ruta'], caminata: ['sendero', 'senderismo', 'trekking'], senderismo: ['sendero', 'caminata', 'trekking'],
  naturaleza: ['ecoturismo', 'bosque', 'paramo', 'rio', 'sendero', 'eco', 'frailejon'], eco: ['ecoturismo', 'naturaleza'],
  rio: ['pozo', 'agua', 'charco', 'quebrada', 'bano'], banarse: ['pozo', 'rio', 'agua', 'charco', 'piscina'], agua: ['rio', 'pozo', 'charco'],
  comer: ['gastronomia', 'restaurante', 'cafe', 'comida', 'cocina'], comida: ['gastronomia', 'restaurante'], cafe: ['cafetero', 'finca', 'mirador'],
  estrellas: ['noche', 'estrellada', 'astroturismo', 'via lactea'], noche: ['estrellada', 'estrellas', 'camping'],
  magia: ['realismo', 'magico', 'leyenda'], magico: ['realismo', 'magia'], realismo: ['magico', 'magia'],
  vista: ['mirador', 'panoramica', 'nubes', 'cumbre'], mirador: ['vista', 'panoramica', 'balcon'], paramo: ['sabana', 'rubia', 'frailejon', 'montana'],
  pueblo: ['plaza', 'casco', 'urbano', 'iglesia'], plaza: ['parque', 'iglesia', 'centro', 'urbano'], familia: ['plaza', 'pozo', 'paintball', 'finca'],
};
const expand = (t) => [t, ...(SYN[t] ?? []), ...(t.endsWith('s') && t.length > 4 ? [t.slice(0, -1)] : [])];

const lev1 = (a, b) => { // ¿distancia de edición ≤ 1?
  if (a === b) return true; if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0, j = 0, e = 0;
  while (i < a.length && j < b.length) { if (a[i] === b[j]) { i++; j++; continue; } if (++e > 1) return false; if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++; } }
  return e + (a.length - i) + (b.length - j) <= 1;
};

const WEIGHTS = { title: 8, category: 4, tags: 3, place: 2.5, products: 2.5, text: 1 };
/** items → índice. Cada entrada guarda tokens por campo ponderado. */
export function buildIndex(items) {
  const seen = new Set();
  return items.filter((it) => it?.title && !seen.has(it.id) && seen.add(it.id)).map((it) => {
    const f = {
      title: it.title,
      category: [it.category, it.tipo, SECTIONS[it.section]?.label, VOCATION[it.vocacion]?.label].filter(Boolean).join(' '),
      tags: [it.narrativeTag, ...(it.cats ?? [])].filter(Boolean).join(' '),
      place: [it.location, it.municipio, ZONES[it.zona]?.label].filter(Boolean).join(' '),
      products: (it.productos ?? it.offers ?? []).map((p) => `${p.nombre ?? p.title ?? ''} ${p.categoria ?? ''}`).join(' '),
      text: [it.shortDescription, it.longDescription, it.vinculo].filter(Boolean).join(' '),
    };
    return { it, t: Object.fromEntries(Object.entries(f).map(([k, v]) => [k, [...new Set(tokenize(v))]])), titleFold: fold(it.title) };
  });
}

/** Coincidencias de un término sobre un arreglo de tokens: exacta 1 · prefijo 0.75 · error de tipeo 0.5. */
function termScore(term, toks) {
  let best = 0;
  for (const w of toks) {
    if (w === term) return 1;
    if (term.length >= 3 && w.startsWith(term)) best = Math.max(best, 0.75);
    else if (term.length >= 5 && lev1(term, w)) best = Math.max(best, 0.5);
  }
  return best;
}

/** query (+ filtro opcional por intención) → [{ it, score, hits }] ordenado. */
export function search(index, query, { filter, limit = 24 } = {}) {
  const terms = tokenize(query), q = fold(query).trim();
  const pool = filter ? index.filter((e) => filter(e.it)) : index;
  if (!terms.length) return filter ? pool.slice(0, limit).map((e) => ({ it: e.it, score: 0, hits: 0 })) : [];
  const out = [];
  for (const e of pool) {
    let score = 0, hits = 0;
    for (const t of terms) {
      let best = 0;
      expand(t).forEach((x, k) => {
        const syn = k === 0 ? 1 : 0.6;
        for (const [field, w] of Object.entries(WEIGHTS)) { const s = termScore(x, e.t[field]); if (s) best = Math.max(best, s * w * syn); }
      });
      if (best) { hits++; score += best; }
    }
    if (!hits) continue;
    if (e.titleFold.startsWith(q)) score += 10; else if (q.length > 2 && e.titleFold.includes(q)) score += 5;
    score *= hits / terms.length; // premia cubrir toda la consulta
    if (e.it.kind === 'oferente') score += 0.4; // contacto directo disponible
    out.push({ it: e.it, score, hits });
  }
  return out.sort((a, b) => b.hits - a.hits || b.score - a.score).slice(0, limit);
}

const inSec = (s) => (it) => it.section === s;
const has = (rx) => (it) => it.kind !== 'producto' && rx.test(fold(`${it.title} ${it.category} ${it.tipo ?? ''} ${it.narrativeTag ?? ''} ${(it.cats ?? []).join(' ')} ${it.vocacion ?? ''}`));
/** Exploración guiada por intención (antes de escribir). */
export const INTENTS = [
  { id: 'operadores', emoji: '🧭', label: 'Operadores turísticos', ask: '¿Qué operadores turísticos hay?', filter: (it) => it.kind === 'oferente', rx: /\b(operador(es)?|oferentes?|empresas?|prestadores?|agencias?)\b/ },
  { id: 'productos', emoji: '🛍️', label: 'Productos locales', ask: 'Ver productos locales', filter: (it) => it.kind === 'producto', rx: /\b(productos?|planes?|paquetes?|tours?|servicios?|tarifas?|precios?)\b/ },
  { id: 'aves', emoji: '🦜', label: 'Avistamiento de aves', ask: 'Avistamiento de aves', rx: /\b(aves?|pajaros?|avistamiento|aviturismo)\b/, filter: (it) => inSec('Aves')(it) || has(/\baves?\b|aviturismo/)(it) },
  { id: 'dormir', emoji: '⛺', label: 'Dónde dormir', ask: '¿Dónde alojarme?', rx: /\b(dormir|alojar(me|se)?|alojamientos?|hospedaje|hospedarme|quedarme|hotel(es)?|hostal(es)?)\b/, filter: (it) => inSec('OfertaAlojamientos')(it) || it.vocacion === 'alojamiento_glamping' },
  { id: 'magia', emoji: '✨', label: 'Realismo mágico', ask: 'Lugares de realismo mágico', rx: /\b(realismo|magico|magia)\b/, filter: inSec('LugaresRealismoMagico') },
  { id: 'naturaleza', emoji: '🌿', label: 'Naturaleza y aventura', ask: 'Planes de naturaleza y aventura', filter: (it) => has(/eco|naturaleza|sendero|paramo|pozo|rio|aventura|parapente|mirador/)(it) },
  { id: 'deportes', emoji: '🪂', label: 'Deportes', ask: 'Deportes y aventura', rx: /\b(deportes?|deportivos?)\b/, filter: (it) => inSec('ServiciosDeportivos')(it) || it.vocacion === 'aventura_deportes' },
  { id: 'whatsapp', emoji: '💬', label: 'Contacto directo', ask: '¿Con quién hablo por WhatsApp?', rx: /\b(whatsapp|contacto|contactar|escribir|llamar)\b/, filter: (it) => !!(it.links?.whatsapp || it.contact?.whatsapp) },
];
export const QUICK = ['parapente', 'glamping', 'pozo azul', 'noche estrellada', 'colibrí', 'plaza'];

/** Producto de la hoja → entrada indexable (se busca junto con oferentes y catálogo). */
export const productoItem = (p) => ({
  id: `prod:${p.uid}`, kind: 'producto', title: p.nombre, category: p.categoria || 'Producto', narrativeTag: p.operador,
  shortDescription: p.descripcion, location: p.location, zona: p.zona, cover: p.cover, opId: p.opId, tarifa: p.tarifa, links: p.links, item: p.item,
  productos: [{ nombre: p.operador, categoria: 'producto servicio plan tour' }],
});

/** Texto libre → { intent, rest }: separa la intención ("operadores de parapente") del término a buscar. */
export function detectIntent(q) {
  const f = fold(q);
  const hit = INTENTS.find((i) => i.rx?.test(f));
  if (!hit) return { intent: null, rest: q };
  const rest = f.replace(hit.rx, ' ').replace(/[¿?¡!.,]/g, ' ');
  return { intent: hit, rest: tokenize(rest).join(' ') };
}
