// CMS headless: lee en vivo el Google Sheet público "SI OfertaTuristica" (Google Visualization API → CSV, sin API keys),
// con caché en localStorage (carga instantánea) y respaldo local (src/data) si la red o la hoja fallan.
import { useMemo, useSyncExternalStore } from 'react';
import { parseCSV, toObjects } from './parse';
import { producto, buildCatalog, finalize, mergeCatalog, normalizeLocal } from './catalog';
import { OPERADORES_RESPALDO } from '../data/oferta';
import { attractions, birds } from '../data/attractions';
import { accommodations } from '../data/accommodations';
import { sportsServices } from '../data/sportsServices';
import { magicalPlaces } from '../data/magicalPlaces';
import { heroSlides } from '../data/hero';
import { SECTION_ORDER } from '../data/sections';

const E = import.meta.env ?? {};
export const SHEET_ID = E.VITE_SHEET_ID || '1JwhIIdMvPJdJQhKNM4PeBbRZy-E6y4UVIoXRlwaUdeE';
const TIMEOUT = 8000, REFRESH = 60_000 /* tiempo real: relectura cada minuto con la pestaña visible */, KEY = 'corptur:dti:v3', MAX_AGE = 24 * 3600_000;

// Cada pestaña se pide por NOMBRE y, si falla o no trae las columnas esperadas, por gid (gviz devuelve la 1.ª hoja si el nombre no existe).
const TABS = {
  ops: { names: [E.VITE_TAB_OPERADORES || 'Oferentes'], gid: E.VITE_GID_OPERADORES ?? '2126561797', gid2: '0', url: E.VITE_URL_OPERADORES, rx: /id_operador|nombre_del_establecimiento/ },
  prods: { names: [E.VITE_TAB_OFERTA || 'ProductosOfrecidos', 'Productos Ofrecidos'], gid: E.VITE_GID_OFERTA ?? '', url: E.VITE_URL_OFERTA, rx: /nombre_producto/ },
  precios: { names: [E.VITE_TAB_PRECIOS || 'Precios'], gid: E.VITE_GID_PRECIOS ?? '', url: E.VITE_URL_PRECIOS, rx: /id_precio|preciounitario|precio_unitario/ },
};
const gviz = (q) => `https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?tqx=out:csv&headers=1&${q}&_=${Date.now()}`;

async function fetchCSV(url, rx) {
  const ac = new AbortController(), to = setTimeout(() => ac.abort(), TIMEOUT);
  try {
    const r = await fetch(url, { signal: ac.signal, cache: 'no-store' });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const t = await r.text();
    if (/^\s*<(!doctype|html)/i.test(t)) throw new Error('La hoja no es pública (Google devolvió una página HTML)');
    const rows = toObjects(parseCSV(t));
    if (rx && (!rows.length || !rx.test(Object.keys(rows[0]).join(' ')))) throw new Error('columnas no encontradas');
    return rows;
  } finally { clearTimeout(to); }
}
async function fetchTab(tab) {
  const tries = [tab.url, ...tab.names.map((n) => gviz(`sheet=${encodeURIComponent(n)}`)), tab.gid !== '' && gviz(`gid=${encodeURIComponent(tab.gid)}`), tab.gid2 != null && gviz(`gid=${tab.gid2}`)].filter(Boolean);
  let err;
  for (const u of tries) { try { return await fetchCSV(u, u === tab.url ? null : tab.rx); } catch (e) { err = e; } }
  throw err ?? new Error('pestaña no encontrada');
}

const LOCAL = [...attractions, ...birds, ...accommodations, ...sportsServices, ...magicalPlaces].map(normalizeLocal);
const FALLBACK = buildCatalog(OPERADORES_RESPALDO, []);
const HERO_LOCAL = finalize(heroSlides.map((h) => normalizeLocal({ ...h, section: 'HeroManaure', category: 'Inicio' })));

// Stale-While-Revalidate: localStorage (persistente) con espejo en sessionStorage si la cuota/modo privado falla.
const store = () => { try { localStorage.setItem('__t', '1'); localStorage.removeItem('__t'); return localStorage; } catch { try { return sessionStorage; } catch { return null; } } };
const readCache = () => { try { const c = JSON.parse(store()?.getItem(KEY)); return Array.isArray(c?.remote) && c.remote.length && Date.now() - c.t < MAX_AGE ? c : null; } catch { return null; } };
const writeCache = (remote) => { try { store()?.setItem(KEY, JSON.stringify({ t: Date.now(), remote })); } catch { /* cuota o modo privado */ } };

/** Une catálogo local + remoto y reparte por sección. Exportada para pruebas. */
export function compute(remote, meta = {}) {
  const items = finalize(mergeCatalog(LOCAL, remote));
  const bySection = Object.fromEntries(SECTION_ORDER.map((s) => [s, []]));
  items.forEach((it) => (bySection[it.section] ??= []).push(it));
  const hero = bySection.HeroManaure.filter((h) => h.cover);
  const operators = items.filter((it) => it.kind === 'oferente').map((o) => ({ ...o, productos: o.productos ?? [], cats: o.cats ?? [], links: o.links ?? { whatsapp: '', instagram: '', bookingOrWeb: '', otros: [] } }));
  // Lista plana de productos (hoja ProductosOfrecidos): los de cada operador + los que no tienen operador enlazado
  const productos = [
    ...operators.flatMap((o) => o.productos.map((p) => ({ ...p, uid: `${o.id}::${p.id}`, operador: o.title, opId: o.id, links: o.links, zona: o.zona, location: o.location, cover: o.cover, vocacion: o.vocacion }))),
    ...items.filter((it) => it.kind === 'oferta').flatMap((it) => (it.offers ?? []).map((of) => ({ ...producto(of), uid: it.id, operador: it.narrativeTag, opId: null, links: it.links ?? {}, cover: it.cover, item: it }))),
  ];
  return { origin: 'respaldo', loading: false, error: '', updatedAt: 0, ...meta, items, bySection, hero: [...HERO_LOCAL, ...hero], operators, productos, ops: remote, dup: remote.dup ?? 0 };
}

const cached = typeof window !== 'undefined' ? readCache() : null;
let snap = compute(cached?.remote ?? FALLBACK, { origin: cached ? 'cache' : 'respaldo', loading: true, updatedAt: cached?.t ?? 0 });
const subs = new Set();
const set = (patch, remote) => { snap = remote ? compute(remote, { ...snap, ...patch }) : { ...snap, ...patch }; subs.forEach((f) => f()); };

let started = false, last = 0, inflight = null, lastSig = '';
function load() { inflight ??= loadOnce().finally(() => { inflight = null; }); return inflight; }
async function loadOnce() {
  last = Date.now();
  const [o, p, pr] = await Promise.allSettled([fetchTab(TABS.ops), fetchTab(TABS.prods), fetchTab(TABS.precios)]);
  if (o.status === 'rejected') {
    console.warn('[sheets] Oferentes no disponible; se usa caché/respaldo:', o.reason);
    return set({ loading: false, error: String(o.reason?.message ?? o.reason) });
  }
  const sig = JSON.stringify([o.value, p.value, pr.value]);
  if (sig === lastSig) return set({ loading: false, error: '', updatedAt: Date.now(), origin: 'hoja' }); // sin cambios: no recalcula
  lastSig = sig;
  const remote = buildCatalog(o.value, p.status === 'fulfilled' ? p.value : [], pr.status === 'fulfilled' ? pr.value : []);
  if (!remote.length) return set({ loading: false, error: 'La hoja no devolvió oferentes activos' });
  writeCache(remote);
  set({ origin: 'hoja', loading: false, updatedAt: Date.now(), error: p.status === 'rejected' ? 'ProductosOfrecidos no disponible' : '' }, remote);
}
function start() {
  if (started || typeof window === 'undefined') return;
  started = true; load();
  setInterval(() => { if (document.visibilityState === 'visible' && !inflight) load(); }, REFRESH);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && Date.now() - last > 15_000 && !inflight) load(); });
  window.addEventListener('online', () => load());
}
const subscribe = (f) => { subs.add(f); start(); return () => subs.delete(f); };
const getSnap = () => snap;

/** { items, bySection, hero, origin: 'hoja'|'cache'|'respaldo', loading, error, updatedAt } */
export const useCatalog = () => useSyncExternalStore(subscribe, getSnap, getSnap);
export const useSection = (id) => { const c = useCatalog(); return useMemo(() => c.bySection[id] ?? [], [c, id]); };
export const refreshCatalog = () => { set({ loading: true }); return load(); };
