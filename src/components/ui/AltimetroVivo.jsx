import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useMotionValue, useMotionValueEvent, useReducedMotion, useScroll, useSpring, useTransform } from 'framer-motion';
import { Mountain } from 'lucide-react';
import { useAmbientPalette } from '../../hooks/useAmbientPalette';

// Ascenso narrativo: cada sección de la página es un "piso" de la Serranía del Perijá (msnm aproximados).
const STOPS = [
  ['inicio', 750], ['territorio', 950], ['operadores', 1200], ['productos', 1450], ['atractivos', 1700],
  ['aves', 2100], ['alojamientos', 2300], ['deportes', 2450], ['magia', 2700],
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

/** Altitud continua según la posición de scroll: interpola entre las secciones visibles. */
function altitudeAt(y) {
  const mid = y + window.innerHeight * 0.45;
  const pts = STOPS.map(([id, alt]) => { const el = document.getElementById(id); return el ? { top: el.getBoundingClientRect().top + window.scrollY, alt } : null; }).filter(Boolean);
  if (!pts.length) return ALT_MIN;
  if (mid <= pts[0].top) return pts[0].alt;
  for (let i = 0; i < pts.length - 1; i++) if (mid < pts[i + 1].top) return pts[i].alt + ((mid - pts[i].top) / Math.max(1, pts[i + 1].top - pts[i].top)) * (pts[i + 1].alt - pts[i].alt);
  return pts.at(-1).alt;
}

/** Altímetro lateral (escritorio) / píldora compacta (móvil). Sin re-render por frame: cifras y barra son MotionValues. */
export default function AltimetroVivo() {
  const reduce = useReducedMotion();
  const { setAltitude } = useAmbientPalette();
  const { scrollY } = useScroll();
  const raw = useMotionValue(ALT_MIN);
  const alt = useSpring(raw, reduce ? { stiffness: 1000, damping: 100 } : { stiffness: 70, damping: 20, mass: 0.6 });
  const pct = useTransform(alt, [ALT_MIN, ALT_MAX], [0, 1]);
  const fill = useTransform(pct, (p) => `${(p * 100).toFixed(1)}%`);
  const markerY = useTransform(pct, (p) => `${(1 - p) * 100}%`);
  const label = useTransform(alt, (a) => `${fmt.format(Math.round(a / 10) * 10)}`);
  const [piso, setPiso] = useState(PISOS[0]), [show, setShow] = useState(false), [locked, setLocked] = useState(false);

  const update = (y) => { raw.set(altitudeAt(y)); setShow(y > window.innerHeight * 0.55); };
  useMotionValueEvent(scrollY, 'change', update);
  useMotionValueEvent(alt, 'change', (a) => { setAltitude((a - ALT_MIN) / (ALT_MAX - ALT_MIN)); const p = pisoOf(a); setPiso((cur) => (cur[0] === p[0] ? cur : p)); });
  useEffect(() => { update(window.scrollY); const r = () => update(window.scrollY); window.addEventListener('resize', r); return () => window.removeEventListener('resize', r); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { // se oculta mientras un modal/buscador/mapa a pantalla completa bloquea la página
    const html = document.documentElement, mo = new MutationObserver(() => setLocked(html.style.overflow === 'hidden'));
    mo.observe(html, { attributes: true, attributeFilter: ['style'] }); return () => mo.disconnect();
  }, []);
  const visible = show && !locked;

  return (
    <AnimatePresence>
      {visible && (
        <motion.aside key="alt" role="status" aria-live="off" aria-label={`Altitud aproximada: ${piso[1]}`} className="pointer-events-none fixed z-30"
          initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 12 }} transition={{ duration: reduce ? 0 : 0.4 }}>
          {/* Escritorio: riel vertical en el borde derecho */}
          <div className="fixed right-4 top-1/2 hidden -translate-y-1/2 items-center gap-3 2xl:right-6 2xl:flex">
            <div className="text-right">
              <p className="hud-label !text-[0.55rem] t-muted">Altitud</p>
              <p className="font-display text-2xl font-bold leading-none tabular-nums t-main"><motion.span>{label}</motion.span><span className="ml-1 text-xs font-sans font-medium t-muted">msnm</span></p>
              <motion.div key={piso[1]} initial={reduce ? false : { opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }} className="ml-auto mt-1 max-w-[7.5rem]">
                <p className="text-xs font-semibold t-accent">{piso[1]}</p><p className="text-[11px] leading-tight t-muted">{piso[2]}</p>
              </motion.div>
            </div>
            <div className="relative h-[38vh] w-[3px] rounded-full bg-white/12" aria-hidden="true">
              <motion.span className="absolute inset-x-0 bottom-0 rounded-full" style={{ height: fill, background: 'linear-gradient(to top, rgb(var(--amb-accent-rgb)), rgb(225 235 240 / .9))' }} />
              {[1000, 1500, 2000, 2500].map((m) => <span key={m} className="absolute -left-1.5 h-px w-[15px] bg-white/25" style={{ bottom: `${((m - ALT_MIN) / (ALT_MAX - ALT_MIN)) * 100}%` }} />)}
              <motion.span className="absolute -left-[5px] grid h-[13px] w-[13px] -translate-y-1/2 place-items-center rounded-full" style={{ top: markerY, background: 'rgb(var(--amb-accent-rgb))', boxShadow: '0 0 0 4px rgb(var(--amb-accent-rgb) / .2), 0 0 16px rgb(var(--amb-accent-rgb))' }} />
            </div>
          </div>
          {/* Móvil / tablet: píldora compacta bajo la barra de navegación */}
          <div className="glass-chip fixed left-1/2 top-[calc(max(0.75rem,env(safe-area-inset-top))+4.1rem)] flex -translate-x-1/2 items-center gap-2 whitespace-nowrap rounded-full px-3 py-1.5 text-xs 2xl:hidden" style={{ background: 'rgb(var(--amb-bg-rgb) / .72)' }}>
            <Mountain size={13} className="t-accent" aria-hidden="true" />
            <span className="font-semibold tabular-nums t-main"><motion.span>{label}</motion.span> msnm</span>
            <span className="h-3 w-px bg-white/20" aria-hidden="true" />
            <span className="t-muted">{piso[1]}</span>
            <span className="relative h-1 w-10 overflow-hidden rounded-full bg-white/15" aria-hidden="true"><motion.span className="absolute inset-y-0 left-0 rounded-full" style={{ width: fill, background: 'rgb(var(--amb-accent-rgb))' }} /></span>
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
