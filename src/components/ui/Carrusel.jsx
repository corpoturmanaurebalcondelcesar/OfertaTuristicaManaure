import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowDown, ChevronLeft, ChevronRight } from 'lucide-react';
import SmartImg from './SmartImg';
import { PRIORITY, useAmbientClaim } from '../../hooks/useAmbientPalette';

const pad = (n) => String(n).padStart(2, '0');
const SLIDE_MS = 7000;
export const slideImage = (s) => s.files.find((f) => f.type === 'image') ?? s.cover; // solo imágenes (los videos pesan decenas de MB)

/** Carrusel de portada (estilo Despliegue-listo): foto a pantalla completa, contador 01/NN, miniaturas siguientes. Tiñe el fondo global con la foto activa. */
export default function Carrusel({ slides, children }) {
  const n = slides.length, reduce = useReducedMotion();
  const [i, setI] = useState(0), [pause, setPause] = useState(false);
  const go = useCallback((d) => setI((x) => (n ? (x + d + n) % n : 0)), [n]);
  useEffect(() => { if (i >= n) setI(0); }, [i, n]);
  useEffect(() => { if (pause || reduce || n < 2) return; const t = setTimeout(() => go(1), SLIDE_MS); return () => clearTimeout(t); }, [i, pause, reduce, n, go]);
  const s = slides[i];
  useAmbientClaim('hero', s && slideImage(s), PRIORITY.hero, !!s);
  const next = n > 1 ? [1, 2, 3].filter((d) => d < n).map((d) => ({ s: slides[(i + d) % n], k: (i + d) % n })) : [];
  return (
    <section id="inicio" aria-roledescription="carrusel" aria-label="Manaure, Balcón del Cesar" className="relative isolate flex min-h-[100svh] overflow-hidden"
      onMouseEnter={() => setPause(true)} onMouseLeave={() => setPause(false)} onFocus={() => setPause(true)} onBlur={() => setPause(false)} onKeyDown={(e) => { if (e.key === 'ArrowRight') go(1); else if (e.key === 'ArrowLeft') go(-1); }}>
      <AnimatePresence mode="popLayout">
        {s && (
          <motion.div key={s.id} className="absolute inset-0 -z-10" initial={{ opacity: 0, scale: reduce ? 1 : 1.1 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={{ duration: reduce ? 0.2 : 1.4, ease: 'easeOut' }}
            drag={n > 1 ? 'x' : false} dragConstraints={{ left: 0, right: 0 }} dragElastic={0.12} onDragEnd={(_, { offset }) => Math.abs(offset.x) > 60 && go(offset.x < 0 ? 1 : -1)}>
            <SmartImg media={slideImage(s)} lazy={false} alt="" className="h-full w-full object-cover" />
          </motion.div>
        )}
      </AnimatePresence>
      <div className="pointer-events-none absolute inset-0 -z-10" style={{ background: 'linear-gradient(to top, rgb(var(--amb-bg-rgb) / 0.95) 0%, rgb(var(--amb-bg-rgb) / 0.35) 45%, rgb(var(--amb-bg-rgb) / 0.55) 100%)' }} />
      <div className="amb-grid pointer-events-none absolute inset-0 -z-10 opacity-60" />
      <div className="mx-auto flex w-full max-w-7xl flex-col justify-end gap-10 px-4 pb-10 pt-28 sm:pb-14 sm:pt-32 sm:px-6 lg:flex-row lg:items-end lg:justify-between lg:px-8">
        <div className="glass-strong max-w-xl rounded-[2rem] p-5 sm:p-8">
          {children}
          <div aria-live={pause ? 'polite' : 'off'} className="mt-4 min-h-[7.5rem] sm:min-h-[9.5rem]">
            <AnimatePresence mode="wait">
              {s && (
                <motion.div key={s.id} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.45 }}>
                  <p className="font-script text-4xl leading-tight t-accent-2 sm:text-5xl">{s.title}</p>
                  <p className="hud-label mt-2 t-muted">{s.narrativeTag}</p>
                  {s.shortDescription && <p className="mt-3 leading-relaxed t-main" style={{ opacity: 0.9 }}>{s.shortDescription}</p>}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
          {n > 1 && (
            <div className="mt-6 flex items-center gap-4">
              <span className="font-display text-2xl font-extrabold tabular-nums t-main" aria-label={`Imagen ${i + 1} de ${n}`}>{pad(i + 1)}<span className="mx-2 inline-block h-px w-8 align-middle" style={{ background: 'rgb(var(--amb-accent-rgb))' }} /><span className="t-muted">{pad(n)}</span></span>
              <div className="relative h-1 flex-1 overflow-hidden rounded-full" style={{ background: 'rgb(255 255 255 / 0.14)' }} aria-hidden="true">
                <motion.span key={`${s?.id}-${pause}`} className="absolute inset-y-0 left-0 rounded-full" style={{ background: 'rgb(var(--amb-accent-rgb))' }} initial={{ width: reduce || pause ? '100%' : '0%' }} animate={{ width: '100%' }} transition={{ duration: reduce || pause ? 0 : SLIDE_MS / 1000, ease: 'linear' }} />
              </div>
              <button type="button" onClick={() => go(-1)} aria-label="Anterior" className="glass-chip ring-focus grid h-11 w-11 place-items-center rounded-full t-main transition hover:brightness-125"><ChevronLeft aria-hidden="true" /></button>
              <button type="button" onClick={() => go(1)} aria-label="Siguiente" className="glass-chip ring-focus grid h-11 w-11 place-items-center rounded-full t-main transition hover:brightness-125"><ChevronRight aria-hidden="true" /></button>
            </div>
          )}
        </div>
        {next.length > 0 && (
          <ul className="hidden gap-4 lg:flex">
            {next.map(({ s: p, k }) => (
              <li key={p.id}>
                <button type="button" onClick={() => setI(k)} aria-label={`Ir a ${p.title}`} className="glass ring-focus group relative block h-64 w-40 overflow-hidden rounded-2xl text-left xl:w-48">
                  <SmartImg media={slideImage(p)} alt="" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" />
                  <span className="absolute inset-0" style={{ background: 'linear-gradient(to top, rgb(var(--amb-bg-rgb) / 0.92), transparent 60%)' }} />
                  <span className="absolute inset-x-3 bottom-3 font-display text-sm font-bold t-main">{p.title}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <a href="#territorio" aria-label="Ir al mapa del territorio" className="glass-chip ring-focus absolute bottom-4 left-1/2 hidden h-10 w-10 -translate-x-1/2 place-items-center rounded-full t-main sm:grid">
        <motion.span animate={reduce ? undefined : { y: [0, 4, 0] }} transition={{ duration: 1.8, repeat: Infinity }}><ArrowDown size={18} aria-hidden="true" /></motion.span>
      </a>
    </section>
  );
}
