// Desplazamiento a secciones con scroll nativo (CSS scroll-behavior). Sin bucles de animación propios.
const reduce = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** Desplaza a un elemento dejando espacio para la barra fija superior. */
export function scrollToEl(el, { offset = -88, immediate = false } = {}) {
  if (!el) return;
  const y = el.getBoundingClientRect().top + window.scrollY + offset;
  window.scrollTo({ top: Math.max(0, y), behavior: immediate || reduce() ? 'auto' : 'smooth' });
}
