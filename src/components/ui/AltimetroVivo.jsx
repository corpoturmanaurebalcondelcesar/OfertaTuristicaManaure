import { useEffect, useRef, useState } from 'react';
import { Mountain } from 'lucide-react';
import { useAmbientPalette } from '../../hooks/useAmbientPalette';

// Ascenso narrativo: cada sección de la página es un "piso" de la Serranía del Perijá (msnm aproximados).
const STOPS = [
  ['inicio', 750], ['territorio', 950], ['operadores', 1200], ['productos', 1450], ['atractivos', 1700],
  ['aves', 2150], ['deportes', 2450], ['magia', 2700],
];
export const ALT_MIN = 750, ALT_MAX = 2700;
const PISOS = [
  [0, 'Valle del Cesar', 'Casco urbano · bosque seco'],
  [1000, 'Piso templado', 'Ladera cafetera'],
  [1700, 'Bosque andino', 'Bosque de niebla'],
  [2350, 'Alta montaña', 'Subpáramo y páramo del Perijá'],
];
const pisoOf = (a) => [...PISOS].reverse().find(([m]) => a >= m) ?? PISOS[0];
const fmt = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 0 });

/**
 * Altímetro lateral (≥1536 px) / píldora compacta. Ligero: un único listener pasivo de scroll agrupado con
 * requestAnimationFrame, posiciones de sección cacheadas (se recalculan con ResizeObserver, no en cada scroll)
 * y escritura directa en el DOM; React solo re-renderiza al cambiar de piso o de visibilidad.
 */
export default function AltimetroVivo() {
  const { setAltitude } = useAmbientPalette();
  const [piso, setPiso] = useState(PISOS[0]), [show, setShow] = useState(false), [locked, setLocked] = useState(false);
  const numD = useRef(null), numM = useRef(null), fill = useRef(null), marker = useRef(null), pill = useRef(null);

  useEffect(() => {
    let tops = [], raf = 0, shown = false, cur = ALT_MIN, target = ALT_MIN, anim = 0;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const measure = () => { tops = STOPS.map(([id, alt]) => { const el = document.getElementById(id); return el ? { top: el.getBoundingClientRect().top + window.scrollY, alt } : null; }).filter(Boolean); };
    const altAt = (y) => {
      const mid = y + window.innerHeight * 0.45;
      if (!tops.length) return ALT_MIN;
      if (mid <= tops[0].top) return tops[0].alt;
      for (let i = 0; i < tops.length - 1; i++) if (mid < tops[i + 1].top) return tops[i].alt + ((mid - tops[i].top) / Math.max(1, tops[i + 1].top - tops[i].top)) * (tops[i + 1].alt - tops[i].alt);
      return tops.at(-1).alt;
    };
    const paint = (a) => {
      const p = (a - ALT_MIN) / (ALT_MAX - ALT_MIN), txt = fmt.format(Math.round(a / 10) * 10);
      if (numD.current) numD.current.textContent = txt;
      if (numM.current) numM.current.textContent = txt;
      if (fill.current) fill.current.style.height = `${(p * 100).toFixed(1)}%`;
      if (marker.current) marker.current.style.top = `${((1 - p) * 100).toFixed(1)}%`;
      if (pill.current) pill.current.style.width = `${(p * 100).toFixed(1)}%`;
      setAltitude(p);
      const np = pisoOf(a); setPiso((c) => (c[0] === np[0] ? c : np));
    };
    // Suavizado corto hacia el objetivo (se detiene al llegar: sin bucle permanente)
    const ease = () => { cur += (target - cur) * 0.18; if (Math.abs(target - cur) < 1) cur = target; paint(cur); anim = cur !== target ? requestAnimationFrame(ease) : 0; };
    const onScroll = () => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        const y = window.scrollY, s = y > window.innerHeight * 0.55;
        if (s !== shown) { shown = s; setShow(s); }
        target = altAt(y);
        if (reduce) { cur = target; paint(cur); } else if (!anim) anim = requestAnimationFrame(ease);
      });
    };
    measure(); onScroll();
    const ro = new ResizeObserver(() => { measure(); onScroll(); }); ro.observe(document.body);
    window.addEventListener('scroll', onScroll, { passive: true });
    const html = document.documentElement, mo = new MutationObserver(() => setLocked(html.style.overflow === 'hidden'));
    mo.observe(html, { attributes: true, attributeFilter: ['style'] });
    return () => { window.removeEventListener('scroll', onScroll); ro.disconnect(); mo.disconnect(); cancelAnimationFrame(raf); cancelAnimationFrame(anim); };
  }, [setAltitude]);

  const visible = show && !locked;
  return (
    <aside role="status" aria-live="off" aria-label={`Altitud aproximada: ${piso[1]}`} aria-hidden={!visible}
      className="alt-fade pointer-events-none fixed z-30" data-on={visible}>
      {/* Escritorio amplio: riel vertical en el borde derecho */}
      <div className="fixed right-4 top-1/2 hidden -translate-y-1/2 items-center gap-3 2xl:right-6 2xl:flex">
        <div className="text-right">
          <p className="hud-label !text-[0.55rem] t-muted">Altitud</p>
          <p className="font-display text-2xl font-bold leading-none tabular-nums t-main"><span ref={numD}>750</span><span className="ml-1 font-sans text-xs font-medium t-muted">msnm</span></p>
          <div key={piso[1]} className="hero-fade ml-auto mt-1 max-w-[7.5rem]">
            <p className="text-xs font-semibold t-accent">{piso[1]}</p><p className="text-[11px] leading-tight t-muted">{piso[2]}</p>
          </div>
        </div>
        <div className="relative h-[38vh] w-[3px] rounded-full" style={{ background: 'rgb(var(--amb-text-rgb) / .14)' }} aria-hidden="true">
          <span ref={fill} className="absolute inset-x-0 bottom-0 rounded-full" style={{ height: '0%', background: 'linear-gradient(to top, rgb(var(--amb-accent-rgb)), rgb(var(--amb-accent-2-rgb)))' }} />
          {[1000, 1500, 2000, 2500].map((m) => <span key={m} className="absolute -left-1.5 h-px w-[15px]" style={{ bottom: `${((m - ALT_MIN) / (ALT_MAX - ALT_MIN)) * 100}%`, background: 'rgb(var(--amb-text-rgb) / .3)' }} />)}
          <span ref={marker} className="absolute -left-[5px] h-[13px] w-[13px] -translate-y-1/2 rounded-full" style={{ top: '100%', background: 'rgb(var(--amb-accent-rgb))', boxShadow: '0 0 0 4px rgb(var(--amb-accent-rgb) / .2)' }} />
        </div>
      </div>
      {/* Móvil, tablet y portátil: píldora compacta bajo la barra de navegación */}
      <div className="glass-chip fixed left-1/2 top-[calc(max(0.75rem,env(safe-area-inset-top))+4.1rem)] flex -translate-x-1/2 items-center gap-2 whitespace-nowrap rounded-full px-3 py-1.5 text-xs 2xl:hidden">
        <Mountain size={13} className="t-accent" aria-hidden="true" />
        <span className="font-semibold tabular-nums t-main"><span ref={numM}>750</span> msnm</span>
        <span className="h-3 w-px" style={{ background: 'rgb(var(--amb-text-rgb) / .2)' }} aria-hidden="true" />
        <span className="t-muted">{piso[1]}</span>
        <span className="relative h-1 w-10 overflow-hidden rounded-full" style={{ background: 'rgb(var(--amb-text-rgb) / .15)' }} aria-hidden="true"><span ref={pill} className="absolute inset-y-0 left-0 rounded-full" style={{ width: '0%', background: 'rgb(var(--amb-accent-rgb))' }} /></span>
      </div>
    </aside>
  );
}
