import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowDown, ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import SmartImg from './SmartImg';
import { PRIORITY, useAmbientClaim } from '../../hooks/useAmbientPalette';

const pad = (n) => String(n).padStart(2, '0');
const SLIDE_MS = 6500;
export const slideImage = (s) => s.files?.find((f) => f.type === 'image') ?? s.cover;
const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/**
 * Portada ligera: fotos apiladas con fundido CSS (opacity), barras de progreso con animación CSS,
 * miniaturas y gesto de deslizar. Sin blur animado, parallax ni bucles JS: solo un temporizador por diapositiva,
 * que se detiene fuera de pantalla, con la pestaña oculta o al pausar. Cada diapositiva tiñe el fondo global.
 */
export default function Carrusel({ slides, children }) {
  const n = slides.length;
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false), [hover, setHover] = useState(false), [visible, setVisible] = useState(true), [reduce] = useState(reducedMotion);
  const root = useRef(null), touch = useRef(null);
  const go = useCallback((d) => setI((x) => (n ? (x + d + n) % n : 0)), [n]);
  useEffect(() => { if (i >= n && n) setI(0); }, [i, n]);
  const running = !paused && !hover && visible && !reduce && n > 1;
  useEffect(() => { if (!running) return; const t = setTimeout(() => go(1), SLIDE_MS); return () => clearTimeout(t); }, [i, running, go]);
  useEffect(() => {
    const el = root.current; if (!el || !('IntersectionObserver' in window)) return;
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting && !document.hidden), { threshold: 0.2 }); io.observe(el);
    const v = () => setVisible(!document.hidden); document.addEventListener('visibilitychange', v);
    return () => { io.disconnect(); document.removeEventListener('visibilitychange', v); };
  }, []);

  const s = slides[i];
  useAmbientClaim('hero', s && slideImage(s), PRIORITY.hero, !!s);
  if (!s) return <section id="inicio" className="min-h-[100svh]" />;

  const onTouchStart = (e) => { touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY }; };
  const onTouchEnd = (e) => {
    const t = touch.current; touch.current = null; if (!t || n < 2) return;
    const dx = e.changedTouches[0].clientX - t.x, dy = e.changedTouches[0].clientY - t.y;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) go(dx < 0 ? 1 : -1);
  };

  return (
    <section ref={root} id="inicio" aria-roledescription="carrusel" aria-label="Atractivos de Manaure, Balcón del Cesar" className="relative isolate flex min-h-[100svh] overflow-hidden"
      onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)} onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}
      onKeyDown={(e) => { if (e.key === 'ArrowRight') go(1); else if (e.key === 'ArrowLeft') go(-1); }}>

      {/* Fotos apiladas: solo la activa (y la siguiente, precargada) se pintan; fundido por opacity */}
      <div className="absolute inset-0 -z-10">
        {slides.map((x, k) => {
          const near = k === i || k === (i + 1) % n || k === (i - 1 + n) % n;
          return (
            <div key={x.id} className="hero-slide" data-on={k === i} aria-hidden={k !== i}>
              {near && <SmartImg media={slideImage(x)} fallback={x} lazy={k !== i} alt={k === i ? x.title : ''} className="h-full w-full object-cover" />}
            </div>
          );
        })}
      </div>

      {/* Velo para legibilidad (sigue el tema: claro de día, oscuro de noche) */}
      <div className="pointer-events-none absolute inset-0 -z-10" style={{ background: 'linear-gradient(to top, rgb(var(--amb-bg-rgb) / .96) 0%, rgb(var(--amb-bg-rgb) / .45) 40%, rgb(var(--amb-bg-rgb) / .08) 66%, rgb(var(--amb-bg-rgb) / .5) 100%), linear-gradient(90deg, rgb(var(--amb-bg-rgb) / .65), transparent 58%)' }} />

      <div className="mx-auto flex w-full max-w-7xl flex-col justify-end gap-6 px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-28 sm:px-6 sm:pb-10 lg:flex-row lg:items-end lg:justify-between lg:px-8">
        <div className="max-w-2xl" aria-live={running ? 'off' : 'polite'}>
          <p className="hud-label flex flex-wrap items-center gap-x-3 gap-y-1 t-accent">
            <span className="tabular-nums">{pad(i + 1)} / {pad(n)}</span><span className="h-px w-8" style={{ background: 'rgb(var(--amb-accent-rgb))' }} />
            <span key={s.id} className="hero-fade">{s.zona} · {s.narrativeTag}</span>
          </p>
          <h1 key={`t-${s.id}`} className="hero-fade mt-3 font-display text-[3.1rem] font-bold leading-[0.92] tracking-tight t-main sm:text-7xl lg:text-8xl">{s.title}</h1>
          <p key={`d-${s.id}`} className="hero-fade mt-3 max-w-xl text-base leading-relaxed t-main sm:text-lg" style={{ opacity: 0.92 }}>{s.shortDescription}</p>
          {children && <div className="mt-5">{children}</div>}

          {n > 1 && (
            <div className="mt-6 flex items-center gap-3">
              <div className="flex flex-1 gap-1.5" role="tablist" aria-label="Diapositivas">
                {slides.map((x, k) => (
                  <button key={x.id} type="button" role="tab" aria-selected={k === i} aria-label={`${k + 1}: ${x.title}`} onClick={() => setI(k)} tabIndex={k === i ? 0 : -1}
                    className="ring-focus group pointer-events-none relative h-11 flex-1 sm:pointer-events-auto">
                    <span className="absolute inset-x-0 top-1/2 h-[3px] -translate-y-1/2 overflow-hidden rounded-full" style={{ background: 'rgb(var(--amb-text-rgb) / .2)' }}>
                      {k < i && <span className="absolute inset-0" style={{ background: 'rgb(var(--amb-accent-rgb))' }} />}
                      {k === i && <span key={`${s.id}-${running}`} className={`hero-progress absolute inset-y-0 left-0 ${running ? 'is-running' : ''}`} style={{ '--slide-ms': `${SLIDE_MS}ms`, background: 'rgb(var(--amb-accent-rgb))' }} />}
                    </span>
                  </button>
                ))}
              </div>
              <button type="button" onClick={() => setPaused((p) => !p)} aria-label={paused ? 'Reanudar' : 'Pausar'} className="glass-chip ring-focus tap grid place-items-center rounded-full t-main">{paused ? <Play size={17} aria-hidden="true" /> : <Pause size={17} aria-hidden="true" />}</button>
              <button type="button" onClick={() => go(-1)} aria-label="Anterior" className="glass-chip ring-focus tap hidden place-items-center rounded-full t-main sm:grid"><ChevronLeft aria-hidden="true" /></button>
              <button type="button" onClick={() => go(1)} aria-label="Siguiente" className="glass-chip ring-focus tap hidden place-items-center rounded-full t-main sm:grid"><ChevronRight aria-hidden="true" /></button>
            </div>
          )}
        </div>

        {/* Miniaturas (escritorio): lista vertical simple, sin perspectiva 3D */}
        {n > 1 && (
          <ul className="hidden w-56 shrink-0 space-y-2 lg:block" aria-label="Siguientes atractivos">
            {[0, 1, 2, 3].map((d) => {
              const k = (i + d) % n, p = slides[k];
              return (
                <li key={p.id}>
                  <button type="button" onClick={() => setI(k)} aria-label={`Ir a ${p.title}`} aria-current={d === 0 ? 'true' : undefined}
                    className="ring-focus group relative block h-20 w-full overflow-hidden rounded-2xl text-left transition-[opacity,box-shadow] duration-300"
                    style={{ opacity: d === 0 ? 1 : 0.78, boxShadow: d === 0 ? '0 0 0 2px rgb(var(--amb-accent-rgb))' : '0 0 0 1px rgb(var(--amb-text-rgb) / .15)' }}>
                    <SmartImg media={slideImage(p)} alt="" className="absolute inset-0 h-full w-full object-cover" />
                    <span className="absolute inset-0" style={{ background: 'linear-gradient(90deg, rgb(0 0 0 / .65), transparent 80%)' }} />
                    <span className="absolute inset-y-0 left-3 flex flex-col justify-center text-white">
                      <span className="hud-label !text-[0.55rem] opacity-80">{pad(k + 1)}</span>
                      <span className="font-display text-lg font-bold leading-tight">{p.title}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Miniaturas táctiles (móvil/tablet) */}
      {n > 1 && (
        <ul className="no-scrollbar snap-chips absolute inset-x-0 top-[calc(env(safe-area-inset-top)+5.25rem)] flex gap-2 overflow-x-auto px-4 lg:hidden" aria-label="Atractivos">
          {slides.map((p, k) => (
            <li key={p.id}>
              <button type="button" onClick={() => setI(k)} aria-label={`Ir a ${p.title}`} aria-current={k === i ? 'true' : undefined} className="ring-focus relative block h-14 w-20 min-w-[44px] overflow-hidden rounded-xl transition-opacity"
                style={{ boxShadow: k === i ? '0 0 0 2px rgb(var(--amb-accent-rgb))' : '0 0 0 1px rgb(var(--amb-text-rgb) / .2)', opacity: k === i ? 1 : 0.65 }}>
                <SmartImg media={slideImage(p)} alt="" className="h-full w-full object-cover" />
              </button>
            </li>
          ))}
        </ul>
      )}

      <a href="#territorio" aria-label="Ir al mapa del territorio" className="glass-chip ring-focus absolute bottom-4 left-1/2 hidden h-11 w-11 -translate-x-1/2 place-items-center rounded-full t-main lg:grid">
        <ArrowDown size={18} aria-hidden="true" />
      </a>
    </section>
  );
}
