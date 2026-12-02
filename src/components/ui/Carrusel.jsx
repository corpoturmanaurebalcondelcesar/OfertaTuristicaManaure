import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useMotionValue, useReducedMotion, useSpring, useTransform } from 'framer-motion';
import { ArrowDown, ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import SmartImg from './SmartImg';
import { PRIORITY, useAmbientClaim } from '../../hooks/useAmbientPalette';

const pad = (n) => String(n).padStart(2, '0');
const SLIDE_MS = 6500;
const EASE = [0.76, 0, 0.24, 1];
export const slideImage = (s) => s.files?.find((f) => f.type === 'image') ?? s.cover;

/** Título con revelado por máscara palabra a palabra. */
function Reveal({ text, className, delay = 0, reduce }) {
  return (
    <span className={className} aria-label={text}>
      {text.split(' ').map((w, i) => (
        <span key={`${w}${i}`} aria-hidden="true" className="inline-block overflow-hidden pb-[0.12em] align-bottom">
          <motion.span className="inline-block" initial={reduce ? { opacity: 0 } : { y: '110%', rotate: 4 }} animate={reduce ? { opacity: 1 } : { y: 0, rotate: 0 }} exit={reduce ? { opacity: 0 } : { y: '-110%', transition: { duration: 0.35, ease: EASE } }}
            transition={{ duration: 0.9, ease: EASE, delay: delay + i * 0.07 }}>{w}&nbsp;</motion.span>
        </span>
      ))}
    </span>
  );
}

/**
 * Carrusel de portada: foto a pantalla completa con transición de cortina diagonal + Ken Burns, parallax al puntero,
 * HUD técnico, título con revelado, barras de progreso tipo "historias", riel 3D de miniaturas y gesto de deslizar.
 * Cada diapositiva tiñe el fondo global (paleta + foto difusa).
 */
export default function Carrusel({ slides, children }) {
  const n = slides.length, reduce = useReducedMotion();
  const [[i, dir], setState] = useState([0, 1]);
  const [paused, setPaused] = useState(false), [hover, setHover] = useState(false), [visible, setVisible] = useState(true);
  const root = useRef(null);
  const go = useCallback((d) => setState(([x]) => [n ? (x + d + n) % n : 0, d]), [n]);
  const to = useCallback((k) => setState(([x]) => [k, k >= x ? 1 : -1]), []);
  useEffect(() => { if (i >= n && n) setState([0, 1]); }, [i, n]);
  const running = !paused && !hover && visible && !reduce && n > 1;
  useEffect(() => { if (!running) return; const t = setTimeout(() => go(1), SLIDE_MS); return () => clearTimeout(t); }, [i, running, go]);
  useEffect(() => {
    const el = root.current; if (!el || !('IntersectionObserver' in window)) return;
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting && !document.hidden), { threshold: 0.2 }); io.observe(el);
    const v = () => setVisible(!document.hidden); document.addEventListener('visibilitychange', v);
    return () => { io.disconnect(); document.removeEventListener('visibilitychange', v); };
  }, []);
  // Precarga la siguiente foto
  useEffect(() => { const nx = slides[(i + 1) % n]; const u = nx && slideImage(nx)?.url; if (u) { const im = new Image(); im.src = u; } }, [i, n, slides]);

  const s = slides[i];
  useAmbientClaim('hero', s && slideImage(s), PRIORITY.hero, !!s);

  // Parallax al puntero (solo mouse)
  const mx = useMotionValue(0), my = useMotionValue(0);
  const sx = useSpring(mx, { stiffness: 60, damping: 18 }), sy = useSpring(my, { stiffness: 60, damping: 18 });
  const px = useTransform(sx, (v) => `${v * -1.6}%`), py = useTransform(sy, (v) => `${v * -1.6}%`);
  const hx = useTransform(sx, (v) => v * 10), hy = useTransform(sy, (v) => v * 10);
  const onMove = (e) => { if (reduce || e.pointerType !== 'mouse') return; const r = e.currentTarget.getBoundingClientRect(); mx.set((e.clientX - r.left) / r.width - 0.5); my.set((e.clientY - r.top) / r.height - 0.5); };

  const curtain = {
    enter: (d) => (reduce ? { opacity: 0 } : { clipPath: d > 0 ? 'polygon(100% 0, 100% 0, 85% 100%, 85% 100%)' : 'polygon(15% 0, 15% 0, 0 100%, 0 100%)' }),
    center: reduce ? { opacity: 1 } : { clipPath: 'polygon(-20% 0, 120% 0, 120% 100%, -20% 100%)' },
  };
  if (!s) return <section id="inicio" className="min-h-[100svh]" />;
  return (
    <section ref={root} id="inicio" aria-roledescription="carrusel" aria-label="Atractivos de Manaure, Balcón del Cesar" className="relative isolate flex min-h-[100svh] overflow-hidden"
      onPointerMove={onMove} onPointerLeave={() => { mx.set(0); my.set(0); }} onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}
      onKeyDown={(e) => { if (e.key === 'ArrowRight') go(1); else if (e.key === 'ArrowLeft') go(-1); }}>

      {/* Escenario: cortina diagonal + Ken Burns + parallax; arrastre horizontal para cambiar */}
      <motion.div className="absolute inset-[-3%] -z-10" style={{ x: px, y: py }}>
        <AnimatePresence initial={false} custom={dir}>
          <motion.div key={s.id} custom={dir} variants={curtain} initial="enter" animate="center" exit={{ zIndex: 0, transition: { duration: 1.2 } }} transition={{ duration: 1.15, ease: EASE }}
            className="absolute inset-0 z-10" drag={n > 1 ? 'x' : false} dragConstraints={{ left: 0, right: 0 }} dragElastic={0.08} onDragEnd={(_, { offset, velocity }) => (Math.abs(offset.x) > 60 || Math.abs(velocity.x) > 400) && go(offset.x < 0 ? 1 : -1)}>
            <motion.div className="h-full w-full" initial={{ scale: reduce ? 1 : 1.18, filter: reduce ? 'none' : 'blur(8px) saturate(1.4)' }} animate={{ scale: 1.04, filter: 'blur(0px) saturate(1.05)' }} transition={{ scale: { duration: reduce ? 0 : SLIDE_MS / 1000 + 1.4, ease: 'linear' }, filter: { duration: 1.2 } }}>
              <SmartImg media={slideImage(s)} fallback={s} lazy={false} alt={s.title} className="h-full w-full object-cover" />
            </motion.div>
          </motion.div>
        </AnimatePresence>
      </motion.div>

      {/* Velos y HUD */}
      <div className="pointer-events-none absolute inset-0 -z-10" style={{ background: 'linear-gradient(to top, rgb(var(--amb-bg-rgb) / .96) 0%, rgb(var(--amb-bg-rgb) / .35) 42%, rgb(var(--amb-bg-rgb) / .1) 65%, rgb(var(--amb-bg-rgb) / .55) 100%), linear-gradient(90deg, rgb(var(--amb-bg-rgb) / .6), transparent 55%)' }} />
      <div className="amb-grid pointer-events-none absolute inset-0 -z-10 opacity-50" />
      <motion.div aria-hidden="true" className="pointer-events-none absolute inset-4 -z-10 hidden sm:block sm:inset-8" style={{ x: hx, y: hy }}>
        {['left-0 top-0 border-l border-t', 'right-0 top-0 border-r border-t', 'left-0 bottom-0 border-l border-b', 'right-0 bottom-0 border-r border-b'].map((c) => <span key={c} className={`absolute h-7 w-7 ${c}`} style={{ borderColor: 'rgb(var(--amb-accent-rgb) / .7)' }} />)}
      </motion.div>
      {!reduce && <motion.span key={`scan-${s.id}`} aria-hidden="true" className="pointer-events-none absolute inset-x-0 -z-10 h-px" style={{ background: 'linear-gradient(90deg, transparent, rgb(var(--amb-accent-rgb) / .9), transparent)', boxShadow: '0 0 18px rgb(var(--amb-accent-rgb))' }} initial={{ top: '0%', opacity: 1 }} animate={{ top: '100%', opacity: 0 }} transition={{ duration: 1.3, ease: 'easeInOut' }} />}

      <div className="mx-auto flex w-full max-w-7xl flex-col justify-end gap-6 px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-28 sm:px-6 sm:pb-10 lg:flex-row lg:items-end lg:justify-between lg:px-8">
        <div className="max-w-2xl" aria-live={running ? 'off' : 'polite'}>
          <p className="hud-label flex flex-wrap items-center gap-x-3 gap-y-1 t-accent">
            <span className="tabular-nums">{pad(i + 1)} / {pad(n)}</span><span className="h-px w-8" style={{ background: 'rgb(var(--amb-accent-rgb))' }} />
            <AnimatePresence mode="wait"><motion.span key={s.id} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 8 }} transition={{ duration: 0.4 }}>{s.zona} · {s.narrativeTag}</motion.span></AnimatePresence>
          </p>
          <h1 className="mt-3 font-display text-[3.1rem] font-bold leading-[0.92] tracking-tight t-main sm:text-7xl lg:text-8xl">
            <AnimatePresence mode="wait"><Reveal key={s.id} text={s.title} reduce={reduce} delay={0.25} /></AnimatePresence>
          </h1>
          <AnimatePresence mode="wait">
            <motion.p key={s.id} className="mt-3 max-w-xl text-base leading-relaxed t-main sm:text-lg" style={{ opacity: 0.92 }} initial={{ opacity: 0, y: 12, filter: 'blur(6px)' }} animate={{ opacity: 0.92, y: 0, filter: 'blur(0px)' }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.6, delay: 0.45 }}>{s.shortDescription}</motion.p>
          </AnimatePresence>
          {children && <div className="mt-5">{children}</div>}

          {/* Progreso tipo historias */}
          {n > 1 && (
            <div className="mt-6 flex items-center gap-3">
              <div className="flex flex-1 gap-1.5" role="tablist" aria-label="Diapositivas">
                {slides.map((x, k) => (
                  <button key={x.id} type="button" role="tab" aria-selected={k === i} aria-label={`${k + 1}: ${x.title}`} onClick={() => to(k)} tabIndex={k === i ? 0 : -1} className="ring-focus group pointer-events-none relative h-11 flex-1 sm:pointer-events-auto">
                    <span className="absolute inset-x-0 top-1/2 h-[3px] -translate-y-1/2 overflow-hidden rounded-full bg-white/20 transition group-hover:bg-white/35">
                      {k < i && <span className="absolute inset-0" style={{ background: 'rgb(var(--amb-accent-rgb))' }} />}
                      {k === i && <motion.span key={`${s.id}-${running}`} className="absolute inset-y-0 left-0" style={{ background: 'rgb(var(--amb-accent-rgb))', boxShadow: '0 0 10px rgb(var(--amb-accent-rgb))' }} initial={{ width: running ? '0%' : '100%' }} animate={{ width: '100%' }} transition={{ duration: running ? SLIDE_MS / 1000 : 0, ease: 'linear' }} />}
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

        {/* Riel 3D de miniaturas (escritorio) */}
        {n > 1 && (
          <ul className="hidden h-[420px] w-56 shrink-0 lg:block" style={{ perspective: '1100px' }} aria-label="Siguientes atractivos">
            {[-1, 0, 1, 2, 3].map((d) => {
              const k = (i + d + n) % n, p = slides[k];
              return (
                <motion.li key={p.id} className="absolute w-56" style={{ transformStyle: 'preserve-3d', zIndex: 10 - Math.abs(d) }} initial={false}
                  animate={{ y: d * 96 + 120, rotateX: d * -14, z: -Math.abs(d) * 90, opacity: d < 0 ? 0 : 1 - Math.max(0, d - 1) * 0.3, scale: d === 0 ? 1.04 : 0.92 }}
                  transition={{ duration: 0.9, ease: EASE }}>
                  <button type="button" tabIndex={d < 0 ? -1 : 0} onClick={() => to(k)} aria-label={`Ir a ${p.title}`} aria-current={d === 0 ? 'true' : undefined}
                    className="ring-focus group relative block h-24 w-full overflow-hidden rounded-2xl text-left" style={{ boxShadow: d === 0 ? '0 0 0 2px rgb(var(--amb-accent-rgb)), 0 20px 50px -20px rgb(var(--amb-accent-rgb) / .7)' : '0 0 0 1px rgb(255 255 255 / .15)' }}>
                    <SmartImg media={slideImage(p)} alt="" className="absolute inset-0 h-full w-full object-cover transition duration-700 group-hover:scale-110" />
                    <span className="absolute inset-0" style={{ background: 'linear-gradient(90deg, rgb(var(--amb-bg-rgb) / .9), transparent 80%)' }} />
                    <span className="absolute inset-y-0 left-3 flex flex-col justify-center">
                      <span className="hud-label !text-[0.55rem] t-accent">{pad(k + 1)}</span>
                      <span className="font-display text-lg font-bold leading-tight t-main">{p.title}</span>
                    </span>
                  </button>
                </motion.li>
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
              <button type="button" onClick={() => to(k)} aria-label={`Ir a ${p.title}`} aria-current={k === i ? 'true' : undefined} className="ring-focus relative block h-14 w-20 min-w-[44px] overflow-hidden rounded-xl transition"
                style={{ boxShadow: k === i ? '0 0 0 2px rgb(var(--amb-accent-rgb))' : '0 0 0 1px rgb(255 255 255 / .2)', opacity: k === i ? 1 : 0.65 }}>
                <SmartImg media={slideImage(p)} alt="" className="h-full w-full object-cover" />
              </button>
            </li>
          ))}
        </ul>
      )}

      <a href="#territorio" aria-label="Ir al mapa del territorio" className="glass-chip ring-focus absolute bottom-4 left-1/2 hidden h-11 w-11 -translate-x-1/2 place-items-center rounded-full t-main lg:grid">
        <motion.span animate={reduce ? undefined : { y: [0, 4, 0] }} transition={{ duration: 1.8, repeat: Infinity }}><ArrowDown size={18} aria-hidden="true" /></motion.span>
      </a>
    </section>
  );
}
