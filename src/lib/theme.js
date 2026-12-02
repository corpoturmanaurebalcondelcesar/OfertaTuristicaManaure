// Ciclo día/noche: 'auto' (6:00–18:00 día, hora local del dispositivo), 'day' o 'night'.
// Escribe <html data-theme="day|night">, color-scheme y <meta name="theme-color">. Sin dependencias ni re-render por frame.
const KEY = 'corptur:tema';
const MODES = ['auto', 'day', 'night'];
const listeners = new Set();
let pref = 'auto', resolved = 'day', timer = 0;

const byClock = (d = new Date()) => { const h = d.getHours(); return h >= 6 && h < 18 ? 'day' : 'night'; };
const read = () => { try { const v = localStorage.getItem(KEY); return MODES.includes(v) ? v : 'auto'; } catch { return 'auto'; } };

function apply() {
  const next = pref === 'auto' ? byClock() : pref;
  const changed = next !== resolved;
  resolved = next;
  const html = document.documentElement;
  html.dataset.theme = next;
  html.style.colorScheme = next === 'day' ? 'light' : 'dark';
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', next === 'day' ? '#f8fafc' : '#0b1220');
  if (changed) listeners.forEach((f) => f());
}

/** Llamar antes de montar React (evita el destello del tema equivocado). */
export function initTheme() {
  if (typeof document === 'undefined') return;
  pref = read(); resolved = null; apply();
  clearInterval(timer);
  timer = setInterval(() => { if (pref === 'auto') apply(); }, 60_000); // cambio automático al amanecer/anochecer
  document.addEventListener('visibilitychange', () => { if (!document.hidden && pref === 'auto') apply(); });
}
export const getTheme = () => resolved;
export const getThemePref = () => pref;
export function setThemePref(v) {
  pref = MODES.includes(v) ? v : 'auto';
  try { localStorage.setItem(KEY, pref); } catch { /* modo privado */ }
  const before = resolved; apply();
  if (before === resolved) listeners.forEach((f) => f()); // notifica también el cambio de preferencia
}
export const cycleTheme = () => setThemePref(MODES[(MODES.indexOf(pref) + 1) % MODES.length]);
export const subscribeTheme = (f) => { listeners.add(f); return () => listeners.delete(f); };
