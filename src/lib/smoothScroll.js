// Desplazamiento a secciones: Lenis si está activo; si no (reduced-motion), scroll nativo instantáneo.
import { lenisScrollTo, prefersReduced } from './lenis';

/** Avisa a las secciones con pestañas (Operadores | Productos, Atractivos) que se va a mostrar un ancla. */
const reveal = (el) => el?.id && window.dispatchEvent(new CustomEvent('dti:reveal', { detail: { anchor: el.id } }));

/** Desplaza a un elemento dejando espacio para la barra fija superior. Misma firma que v11. */
export function scrollToEl(el, { offset = -88, immediate = false } = {}) {
  if (!el) return;
  reveal(el);
  // Destino numérico (igual que v11): Lenis con un elemento sumaría además su scroll-margin-top
  scrollToY(el.getBoundingClientRect().top + window.scrollY + offset, { immediate });
}

/** Desplaza a una posición absoluta (px) del documento. */
export function scrollToY(y, { immediate = false } = {}) {
  const top = Math.max(0, y);
  if (!lenisScrollTo(top, immediate || prefersReduced())) window.scrollTo({ top, behavior: 'auto' });
}
