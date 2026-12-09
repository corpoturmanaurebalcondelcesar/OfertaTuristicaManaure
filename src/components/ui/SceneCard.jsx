import { forwardRef, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';

/**
 * Tarjeta flotante anclada a un objeto 3D (tótem u ave). Hover en escritorio (con retardo para poder entrar a la tarjeta),
 * tap en táctil (queda fija hasta cerrar). La escena informa la posición; aquí solo se escribe `transform` (sin re-render por frame).
 * @param {{ current: { screenOf(id: string): {x:number,y:number}|null } | null }} api
 */
export function useSceneCard(api) {
  const [card, setCard] = useState(null); // { id, pinned }
  const ref = useRef(null), timer = useRef(0), cur = useRef(null);
  cur.current = card;
  const place = useCallback(() => {
    const el = ref.current, c = cur.current; if (!el) return;
    if (!c) { if (el.dataset.visible !== 'false') el.dataset.visible = 'false'; return; } // sin tarjeta: ni lecturas de layout ni escrituras por frame
    const p = api.current?.screenOf(c.id), box = el.offsetParent;
    if (!p || !box) { el.dataset.visible = 'false'; return; }
    const w = el.offsetWidth / 2 + 8, x = Math.min(Math.max(p.x, w), box.clientWidth - w), y = Math.max(p.y, el.offsetHeight + 24);
    el.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    el.dataset.visible = 'true';
  }, [api]);
  useLayoutEffect(place, [card, place]);
  const show = useCallback((id, pinned = false) => { clearTimeout(timer.current); setCard((c) => (c?.id === id && c.pinned && !pinned ? c : { id, pinned })); }, []);
  const close = useCallback(() => { clearTimeout(timer.current); setCard(null); }, []);
  const hideSoon = useCallback(() => { clearTimeout(timer.current); timer.current = setTimeout(() => setCard((c) => (c?.pinned ? c : null)), 260); }, []);
  const keep = useCallback(() => clearTimeout(timer.current), []);
  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => { if (!card) return; const k = (e) => e.key === 'Escape' && close(); window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, [card, close]);
  return { card, ref, place, show, close, hideSoon, keep };
}

/** Contenedor visual de la tarjeta: se posiciona en (0,0) del escenario y la escena lo traslada.
 *  Ignora clics durante 400 ms tras aparecer: el "click" sintético que sigue al tap que la abrió no debe activar sus botones. */
export const SceneCard = forwardRef(function SceneCard({ label, onClose, onPointerEnter, onPointerLeave, children }, ref) {
  const shownAt = useRef(0);
  useLayoutEffect(() => { shownAt.current = performance.now(); }, [label]);
  const guard = (e) => { if (performance.now() - shownAt.current < 400) { e.preventDefault(); e.stopPropagation(); } };
  return (
    <div ref={ref} role="group" aria-label={label} data-visible="false" onPointerEnter={onPointerEnter} onPointerLeave={onPointerLeave} onClickCapture={guard}
      className="scene-card absolute left-0 top-0 z-20 w-[min(18rem,calc(100%-1.5rem))]">
      <div className="glass-strong relative -translate-x-1/2 -translate-y-[calc(100%+18px)] rounded-2xl p-3 pr-10 shadow-xl">
        <button type="button" onClick={onClose} aria-label="Cerrar tarjeta" className="ring-focus tap absolute right-0 top-0 grid place-items-center rounded-full t-muted hover:brightness-125"><X size={16} aria-hidden="true" /></button>
        {children}
      </div>
    </div>
  );
});
