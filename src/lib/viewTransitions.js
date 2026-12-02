// View Transitions API: la foto de una tarjeta "vuela" hasta el modal/ficha y regresa al cerrar.
// Fallback transparente: sin soporte (Firefox/Safari antiguos) o con prefers-reduced-motion, el cambio es inmediato.
import { flushSync } from 'react-dom';

export const VT_NAME = 'dti-media';
let running = false;
/** true mientras una transición está en curso: los componentes omiten sus propias animaciones de entrada/salida. */
export const isMorphing = () => running;

const supported = () => typeof document !== 'undefined' && typeof document.startViewTransition === 'function' && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = (x) => (typeof x === 'string' ? document.querySelector(x) : x) ?? null;
const name = (el, v) => { if (el) el.style.viewTransitionName = v; };
const inView = (el) => { if (!el) return false; const r = el.getBoundingClientRect(); return r.bottom > 0 && r.top < window.innerHeight && r.width > 0; };

/**
 * Ejecuta `update` (cambio de estado React) dentro de una View Transition.
 * @param from elemento/selector origen (antes del cambio) · @param to elemento/selector destino (después del cambio).
 * Por defecto: abrir → destino `[data-vt-target]` (modal/ficha); cerrar → origen `[data-vt-target]`.
 */
export function morph(update, { from, to } = {}) {
  if (!supported() || running) { update(); return Promise.resolve(); }
  const src = from !== undefined ? $(from) : $('[data-vt-target]');
  const srcOk = inView(src);
  if (srcOk) name(src, VT_NAME);
  running = true;
  document.documentElement.classList.add('vt-running');
  let dst = null;
  const t = document.startViewTransition(() => {
    name(src, '');
    flushSync(update);
    dst = to !== undefined ? $(to) : $('[data-vt-target]');
    if (srcOk && inView(dst)) name(dst, VT_NAME); // sin par visible → solo fundido del documento
  });
  return t.finished.catch(() => {}).finally(() => {
    name(dst, ''); name(src, '');
    running = false;
    document.documentElement.classList.remove('vt-running');
  });
}
