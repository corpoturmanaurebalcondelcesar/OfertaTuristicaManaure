// CMS headless: lee en vivo el Google Sheet público "SI OfertaTuristica" (Google Visualization API → CSV, sin API keys),
// con caché en localStorage (carga instantánea) y respaldo local (src/data) si la red o la hoja fallan.
import { useMemo, useSyncExternalStore } from 'react';
import { parseCSV, toObjects } from './parse';
import { producto, buildCatalog, buildContent, finalize, mergeCatalog, normalizeLocal, sameBusiness } from './catalog';
import { OPERADORES_RESPALDO } from '../data/oferta';
import { attractions } from '../data/attractions';
import { buildAves } from './aves';
import { AVES_RESPALDO } from './fallback';
import { sportsServices } from '../data/sportsServices';
import { magicalPlaces } from '../data/magicalPlaces';
import { heroSlides } from '../data/hero';
import { SECTION_ORDER } from '../data/sections';

const E = import.meta.env ?? {};
export const SHEET_ID = E.VITE_SHEET_ID || '1JwhIIdMvPJdJQhKNM4PeBbRZy-E6y4UVIoXRlwaUdeE';
const TIMEOUT = 7000, REFRESH = 60_000 /* tiempo real: relectura cada minuto con la pestaña visible */, KEY = 'corptur:dti:v5';

// Cada pestaña se pide por NOMBRE y, si falla o no trae las columnas esperadas, por gid (gviz devuelve la 1.ª hoja si el nombre no existe).
const TABS = {
  ops: { names: [E.VITE_TAB_OPERADORES || 'Oferentes'], gid: E.VITE_GID_OPERADORES ?? '2126561797', gid2: '0', url: E.VITE_URL_OPERADORES, rx: /id_operador|nombre_del_establecimiento/ },
  prods: { names: [E.VITE_TAB_OFERTA || 'ProductosOfrecidos', 'Productos Ofrecidos'], gid: E.VITE_GID_OFERTA ?? '', url: E.VITE_URL_OFERTA, rx: /nombre_producto/ },
  // Opcional: contenido editorial de las secciones (atractivos, deportes, realismo mágico, portada)
  catalogo: { names: [E.VITE_TAB_CATALOGO || 'Catalogo', 'Catálogo', 'CatalogoWeb', 'Contenido'], gid: E.VITE_GID_CATALOGO ?? '', url: E.VITE_URL_CATALOGO, rx: (h) => /(^|\s)seccion(\s|$)/.test(h) && /(^|\s)(titulo|nombre)(\s|$)/.test(h) && !/id_operador|nombre_del_establecimiento|nombre_producto/.test(h) },
  // Aves del Perijá (vista 3D de aviturismo). El nombre manda; gid como respaldo. Debe traer columnas de especie (no de operadores).
  aves: { names: [E.VITE_TAB_AVES || 'Aves'], gid: E.VITE_GID_AVES ?? '1114895098', url: E.VITE_URL_AVES, rx: (h) => /(nombre|comun|especie|ave)/.test(h) && /(cientific|familia|uicn|iucn|conservacion|canto|piso|altitud|endemi)/.test(h) && !/id_operador|nombre_del_establecimiento|nombre_producto/.test(h) },
  precios: { names: [E.VITE_TAB_PRECIOS || 'Precios'], gid: E.VITE_GID_PRECIOS ?? '', url: E.VITE_URL_PRECIOS, rx: /id_precio|preciounitario|precio_unitario/ },
};
// URL estable (sin parámetro anticaché): la frescura la garantizan `cache: 'no-store'` y la estrategia NetworkFirst del Service Worker,
// y así la última respuesta guardada sirve como respaldo sin señal.
const gviz = (q) => `https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?tqx=out:csv&headers=1&${q}`;

async function fetchCSV(url, rx) {
  const ac = new AbortController(), to = setTimeout(() => ac.abort(), TIMEOUT);
  try {
    const r = await fetch(url, { signal: ac.signal, cache: 'no-store' });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const t = await r.text();
    if (t.length > 5_000_000) throw new Error('Respuesta demasiado grande'); // defensa ante respuestas anómalas
    if (/^\s*<(!doctype|html)/i.test(t)) throw new Error('La hoja no es pública (Google devolvió una página HTML)');
    const rows = toObjects(parseCSV(t));
    const head = rows.length ? Object.keys(rows[0]).join(' ') : '';
    if (rx && (!rows.length || !(typeof rx === 'function' ? rx(head) : rx.test(head)))) throw new Error('columnas no encontradas');
    return rows;
  } finally { clearTimeout(to); }
}
async function fetchTab(tab) {
  const tries = [tab.url, ...tab.names.map((n) => gviz(`sheet=${encodeURIComponent(n)}`)), tab.gid !== '' && gviz(`gid=${encodeURIComponent(tab.gid)}`), tab.gid2 != null && gviz(`gid=${tab.gid2}`)].filter(Boolean);
  let err;
  for (const u of tries) { try { return await fetchCSV(u, u === tab.url ? null : tab.rx); } catch (e) { err = e; } }
  throw err ?? new Error('pestaña no encontrada');
}

const LOCAL = [...attractions, ...sportsServices, ...magicalPlaces].map(normalizeLocal);
// Items locales que son negocios (están en el directorio de respaldo): si la hoja ya no los trae, se retiran de la web.
const BUSINESS = new Set(LOCAL.filter((it) => it.section === 'ServiciosDeportivos' && OPERADORES_RESPALDO.some((o) => sameBusiness(o.nombre, it.title))).map((it) => it.id));
const FALLBACK = buildCatalog(OPERADORES_RESPALDO, []);
const HERO_LOCAL = finalize(heroSlides.map((h) => normalizeLocal({ ...h, section: 'HeroManaure', category: 'Inicio' })));

// Stale-While-Revalidate: localStorage (persistente) con espejo en sessionStorage si la cuota/modo privado falla.
const store = () => { try { localStorage.setItem('__t', '1'); localStorage.removeItem('__t'); return localStorage; } catch { try { return sessionStorage; } catch { return null; } } };
const readCache = () => { try { const c = JSON.parse(store()?.getItem(KEY)); return Array.isArray(c?.remote) && c.remote.length ? { ...c, content: Array.isArray(c.content) ? c.content : [], aves: Array.isArray(c.aves) ? c.aves : null } : null; } catch { return null; } };
const writeCache = (remote, content, aves) => { try { store()?.setItem(KEY, JSON.stringify({ t: Date.now(), remote, content, aves })); } catch { /* cuota o modo privado */ } };
// Aves: pestaña "Aves" > filas Seccion=Aves de la pestaña Catalogo > respaldo local (src/lib/fallback.js)
const AVES_LOCAL = buildAves(AVES_RESPALDO);

/** Une catálogo local + remoto y reparte por sección. Exportada para pruebas. */
export function compute(remote, meta = {}, content = [], avesLive = null) {
  // 1) Secciones con filas en la pestaña Catalogo → manda la hoja; 2) negocios locales que la hoja retiró → fuera; 3) resto → respaldo local.
  const cmsSections = new Set(content.map((c) => c.section));
  const liveNames = remote.filter((r) => r.kind === 'oferente').map((r) => r.title);
  const base = [
    ...LOCAL.filter((it) => !cmsSections.has(it.section) && (!BUSINESS.has(it.id) || liveNames.some((n) => sameBusiness(n, it.title)))),
    ...content.filter((c) => c.section !== 'HeroManaure' && c.section !== 'Aves'),
    ...(avesLive?.length ? avesLive : content.some((c) => c.section === 'Aves') ? content.filter((c) => c.section === 'Aves').map((c) => ({ ...c, kind: 'ave', piso: c.piso ?? 'andino' })) : AVES_LOCAL),
  ];
  const items = finalize(mergeCatalog(base, remote));
  const bySection = Object.fromEntries(SECTION_ORDER.map((s) => [s, []]));
  items.forEach((it) => it.section && (bySection[it.section] ??= []).push(it)); // sin sección (p. ej. hospedajes) → solo como operador
  const hero = bySection.HeroManaure.filter((h) => h.cover);
  const operators = items.filter((it) => it.kind === 'oferente').map((o) => ({ ...o, productos: o.productos ?? [], cats: o.cats ?? [], links: o.links ?? { whatsapp: '', instagram: '', bookingOrWeb: '', otros: [] } }));
  // Lista plana de productos (hoja ProductosOfrecidos): los de cada operador + los que no tienen operador enlazado
  const productos = [
    ...operators.flatMap((o) => o.productos.map((p) => ({ ...p, uid: `${o.id}::${p.id}`, operador: o.title, opId: o.id, links: o.links, zona: o.zona, location: o.location, cover: o.cover, vocacion: o.vocacion }))),
    ...items.filter((it) => it.kind === 'oferta').flatMap((it) => (it.offers ?? []).map((of) => ({ ...producto(of), uid: it.id, operador: it.narrativeTag, opId: null, links: it.links ?? {}, cover: it.cover, item: it }))),
  ];
  return { origin: 'respaldo', loading: false, error: '', updatedAt: 0, ...meta, items, bySection, hero: content.some((c) => c.section === 'HeroManaure') ? finalize(content.filter((c) => c.section === 'HeroManaure')) : [...HERO_LOCAL, ...hero],
    cmsSections: [...cmsSections], avesOrigin: avesLive?.length ? (meta.origin === 'respaldo' ? 'cache' : meta.origin) : 'respaldo', operators, productos, ops: remote, dup: remote.dup ?? 0 };
}

const cached = typeof window !== 'undefined' ? readCache() : null;
let content = cached?.content ?? [], aves = cached?.aves ?? null;
let snap = compute(cached?.remote ?? FALLBACK, { origin: cached ? 'cache' : 'respaldo', loading: true, updatedAt: cached?.t ?? 0 }, content, aves);
const subs = new Set();
const set = (patch, remote) => { snap = remote ? compute(remote, { ...snap, ...patch }, content, aves) : { ...snap, ...patch }; subs.forEach((f) => f()); };

let started = false, last = 0, inflight = null, lastSig = '';
function load() { inflight ??= loadOnce().finally(() => { inflight = null; }); return inflight; }
const isOffline = () => typeof navigator !== 'undefined' && navigator.onLine === false;
async function loadOnce() {
  last = Date.now();
  // Offline-first: sin red no se espera a ningún timeout; se sirve al instante la última copia guardada (cualquier antigüedad)
  // o el respaldo incluido en la app. Al volver la red ('online') se relee la hoja.
  if (isOffline()) return set({ loading: false, error: '' });
  const [o, p, pr, cm, av] = await Promise.allSettled([fetchTab(TABS.ops), fetchTab(TABS.prods), fetchTab(TABS.precios), fetchTab(TABS.catalogo), fetchTab(TABS.aves)]);
  if (av.status === 'rejected') console.warn('[sheets] Aves no disponible; se usa caché/respaldo:', av.reason?.message ?? av.reason);
  if (o.status === 'rejected') {
    console.warn('[sheets] Oferentes no disponible; se usa caché/respaldo:', o.reason);
    if (av.status === 'fulfilled') { const list = buildAves(av.value); if (list.length) { aves = list; return set({ loading: false, error: String(o.reason?.message ?? o.reason) }, snap.ops); } }
    return set({ loading: false, error: String(o.reason?.message ?? o.reason) });
  }
  // Si la red cayó durante la petición, la respuesta pudo venir de la caché del Service Worker: se marca 'cache'
  const offline = isOffline();
  const meta = offline ? { origin: 'cache', updatedAt: snap.updatedAt || Date.now() } : { origin: 'hoja', updatedAt: Date.now() };
  const sig = JSON.stringify([o.value, p.value, pr.value, cm.value, av.value]);
  if (sig === lastSig) return set({ loading: false, error: '', ...meta }); // sin cambios: no recalcula
  lastSig = sig;
  const remote = buildCatalog(o.value, p.status === 'fulfilled' ? p.value : [], pr.status === 'fulfilled' ? pr.value : []);
  if (!remote.length) return set({ loading: false, error: 'La hoja no devolvió oferentes activos' });
  content = cm.status === 'fulfilled' ? buildContent(cm.value) : [];
  if (av.status === 'fulfilled') { const list = buildAves(av.value); aves = list.length ? list : null; } // si falla, se conserva la última versión
  if (!offline) writeCache(remote, content, aves);
  set({ ...meta, loading: false, error: p.status === 'rejected' ? 'ProductosOfrecidos no disponible' : '' }, remote);
}
function start() {
  if (started || typeof window === 'undefined') return;
  started = true; load();
  setInterval(() => { if (document.visibilityState === 'visible' && !inflight && !isOffline()) load(); }, REFRESH);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && Date.now() - last > 15_000 && !inflight) load(); });
  window.addEventListener('online', () => { set({ loading: true }); load(); });
  window.addEventListener('offline', () => set({ loading: false }));
}
const subscribe = (f) => { subs.add(f); start(); return () => subs.delete(f); };
const getSnap = () => snap;

/** { items, bySection, hero, operators, productos, origin: 'hoja'|'cache'|'respaldo', loading, error, updatedAt } */
export const useCatalog = () => useSyncExternalStore(subscribe, getSnap, getSnap);
export const useSection = (id) => { const c = useCatalog(); return useMemo(() => c.bySection[id] ?? [], [c, id]); };
export const refreshCatalog = () => { set({ loading: true }); return load(); };
