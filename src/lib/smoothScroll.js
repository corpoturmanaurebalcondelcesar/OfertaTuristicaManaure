// Scroll suave (Lenis) sincronizado con requestAnimationFrame.
// - Se desactiva con prefers-reduced-motion y en pantallas táctiles (el scroll nativo del móvil ya es inercial).
// - Se pausa cuando algo bloquea el scroll de la página (modal, buscador, mapa a pantalla completa: html { overflow: hidden }).
// - Los contenedores con scroll propio llevan data-lenis-prevent para no ser secuestrados.
import Lenis from 'lenis';
import 'lenis/dist/lenis.css';

let lenis = null;
export const getLenis = () => lenis;

export function startSmoothScroll() {
  if (typeof window === 'undefined' || lenis) return () => {};
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const coarse = window.matchMedia('(pointer: coarse)').matches;
  if (reduce || coarse) return () => {};
  lenis = new Lenis({ duration: 1.1, easing: (t) => 1 - Math.pow(1 - t, 4), anchors: { offset: -88 }, prevent: (node) => !!node.closest?.('[data-lenis-prevent], [role="dialog"]') });
  let raf = requestAnimationFrame(function loop(t) { lenis?.raf(t); raf = requestAnimationFrame(loop); });
  // Pausa/reanuda según el bloqueo de scroll que ya aplican los modales
  const html = document.documentElement;
  const sync = () => (html.style.overflow === 'hidden' ? lenis?.stop() : lenis?.start());
  const mo = new MutationObserver(sync); mo.observe(html, { attributes: true, attributeFilter: ['style'] });
  // scrollIntoView del código existente: Lenis se resincroniza con el scroll nativo
  return () => { cancelAnimationFrame(raf); mo.disconnect(); lenis?.destroy(); lenis = null; };
}

/** Desplaza a un elemento usando Lenis si está activo (si no, scroll nativo). */
export function scrollToEl(el, { offset = -88, immediate = false } = {}) {
  if (!el) return;
  if (lenis) lenis.scrollTo(el, { offset, immediate });
  else el.scrollIntoView({ behavior: immediate || window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
}
