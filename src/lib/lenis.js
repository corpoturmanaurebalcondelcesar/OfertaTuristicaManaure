// Scroll suave único del sitio (Lenis) sincronizado con GSAP ScrollTrigger.
// Un solo driver: el ticker de GSAP llama lenis.raf(ms). Con prefers-reduced-motion no se crea Lenis (scroll nativo, saltos directos).
import Lenis from 'lenis';
import 'lenis/dist/lenis.css';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useEffect } from 'react';

gsap.registerPlugin(ScrollTrigger);

const RM = '(prefers-reduced-motion: reduce)';
export const prefersReduced = () => typeof window !== 'undefined' && !!window.matchMedia?.(RM).matches;

let lenis = null;
const raf = (t) => lenis?.raf(t * 1000); // GSAP entrega segundos; Lenis espera milisegundos

function create() {
  if (lenis || prefersReduced()) return;
  lenis = new Lenis({ autoRaf: false, anchors: { offset: -88 }, autoToggle: true, stopInertiaOnNavigate: true });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add(raf);
  if (applied) lenis.stop();
}
function destroy() {
  if (!lenis) return;
  gsap.ticker.remove(raf);
  lenis.destroy();
  lenis = null;
}

let started = false;
/** Inicializa una sola vez (idempotente). Reacciona a cambios de prefers-reduced-motion en caliente. */
export function initLenis() {
  if (started || typeof window === 'undefined') return;
  started = true;
  gsap.ticker.lagSmoothing(0); // sin esto, los scrubs se quedan atrás tras un frame largo
  create();
  window.matchMedia?.(RM).addEventListener?.('change', (e) => (e.matches ? destroy() : create()));
  // Secciones diferidas (lazy, datos del Sheet) cambian la altura del documento: recalcular disparadores.
  let t = 0;
  new ResizeObserver(() => { clearTimeout(t); t = setTimeout(() => ScrollTrigger.refresh(), 200); }).observe(document.body);
}

/* Bloqueo de scroll con contador (varios modales/drawers a la vez). lenis.stop() frena rueda/teclado;
   overflow:hidden en <html> frena además el gesto táctil nativo (Lenis no controla el touch).
   Si hay un desplazamiento programático en curso (p. ej. el buscador lleva a una sección y abre su ficha),
   el bloqueo espera a que termine: de lo contrario la página quedaría detenida a mitad de camino. */
let locks = 0, applied = false, busy = false, busyT = 0, prevOverflow = '';
function syncLock() {
  const html = document.documentElement;
  if (locks > 0 && !busy && !applied) { applied = true; prevOverflow = html.style.overflow; html.style.overflow = 'hidden'; lenis?.stop(); }
  else if (locks === 0 && applied) { applied = false; html.style.overflow = prevOverflow; lenis?.start(); }
}
export function useScrollLock(active) {
  useEffect(() => {
    if (!active) return;
    locks++; syncLock();
    return () => { locks--; syncLock(); };
  }, [active]);
}

/** Desplazamiento con Lenis. Devuelve false si no aplica (sin Lenis o con la página bloqueada): el llamador salta en nativo. */
export function lenisScrollTo(y, immediate = false) {
  if (!lenis) return false;
  // Parada sin dueño: autoToggle aún no detectó que el modal que puso overflow:hidden ya se cerró
  if (lenis.isStopped && !applied && document.documentElement.style.overflow !== 'hidden') lenis.start();
  if (lenis.isStopped) return false;
  const done = () => { clearTimeout(busyT); if (busy) { busy = false; syncLock(); } };
  busy = true; clearTimeout(busyT); busyT = setTimeout(done, 2500); // respaldo si el usuario interrumpe el desplazamiento
  lenis.scrollTo(y, { immediate, force: true, onComplete: done });
  return true;
}
