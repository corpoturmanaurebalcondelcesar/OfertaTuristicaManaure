import { useEffect, useMemo, useRef, useState } from 'react';
import { useReducedMotion } from 'framer-motion';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ArrowDown } from 'lucide-react';
import useDTIData from '../../hooks/useDTIData';
import { useSection } from '../../lib/sheets';
import { RELATO, RELATO_TITULO } from '../../data/relato';
import { scrollToEl, scrollToY } from '../../lib/smoothScroll';
import SmartImg from '../ui/SmartImg';
import SplitText from '../ui/SplitText';
import '../../lib/lenis'; // registra ScrollTrigger y su sincronía con Lenis

const nf = new Intl.NumberFormat('es-CO');
const realImage = (it) => it.files?.find((f) => f.type === 'image' && !f.fallback) ?? (it.cover?.type === 'image' && !it.cover.fallback ? it.cover : null);
const textOf = (it) => `${it.section ?? ''} ${it.title ?? ''} ${it.narrativeTag ?? ''} ${it.category ?? ''} ${it.shortDescription ?? ''}`.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** Una foto existente por capítulo (sin repetir), elegida por palabra clave sobre portada, catálogo y aves. */
function pickImages(pool) {
  const used = new Set();
  return RELATO.map((c) => {
    const rx = new RegExp(c.buscar.source.normalize('NFD').replace(/\p{M}/gu, ''), 'i'); // sin tildes, igual que textOf
    const it = pool.find((x) => { const img = realImage(x); return img && !used.has(img.url) && rx.test(textOf(x)); });
    const img = it && realImage(it); if (img) used.add(img.url);
    return img ? { media: img, alt: it.title } : null;
  });
}

function Fondo({ img }) {
  return img
    ? <SmartImg media={img.media} alt="" className="h-full w-full object-cover" />
    : <div className="h-full w-full" style={{ background: 'radial-gradient(120% 90% at 20% 10%, rgb(var(--amb-glow-1-rgb) / .9), transparent 60%), linear-gradient(160deg, rgb(var(--amb-accent-rgb) / .55), rgb(var(--amb-bg-2-rgb)) 70%)' }} />;
}

/** Contador 0 → valor al activarse el capítulo (instantáneo con reduced-motion). */
function Dato({ value, label, play, reduce }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    if (!play || reduce) { el.textContent = nf.format(value); return; }
    const o = { v: 0 }; const tw = gsap.to(o, { v: value, duration: 1.2, ease: 'power2.out', onUpdate: () => { el.textContent = nf.format(Math.round(o.v)); } });
    return () => tw.kill();
  }, [value, play, reduce]);
  if (!value) return null;
  return <p className="mt-5 flex items-baseline gap-3"><span ref={ref} className="font-display text-5xl font-bold tabular-nums t-accent sm:text-6xl">{nf.format(value)}</span><span className="text-sm font-semibold uppercase tracking-wider t-muted">{label}</span></p>;
}

function Texto({ c, i, n, active, stats, reduce }) {
  const on = active === i;
  return (
    <div className="relato-txt" data-active={on}>
      <p className="hud-label t-accent">Capítulo {String(i + 1).padStart(2, '0')} / {String(n).padStart(2, '0')}</p>
      <SplitText tag="h3" text={c.titulo} play={on} className="mt-2 font-display text-[3.4rem] font-bold leading-[0.95] tracking-tight t-main sm:text-8xl" />
      <p className="mt-4 max-w-xl text-lg leading-relaxed t-main sm:text-xl" style={{ opacity: 0.92 }}>{c.frase}</p>
      <Dato value={stats[c.stat] ?? 0} label={c.statLabel} play={on} reduce={reduce} />
    </div>
  );
}

const cta = (
  <a href="#territorio" onClick={(e) => { e.preventDefault(); scrollToEl(document.getElementById('territorio')); }}
    className="bg-accent ring-focus tap mt-8 inline-flex items-center gap-2 rounded-full px-6 font-semibold transition hover:brightness-110">
    Explorar el territorio<ArrowDown size={18} aria-hidden="true" />
  </a>
);

/**
 * Relato envolvente "Cesar, turismo de naturaleza": 4 capítulos (Ecológico · Montaña · Agua · Aventura).
 * Fijado con position: sticky (Lenis mueve el documento nativo) y ScrollTrigger con scrub para fotos, parallax 1.15 → 1 y capítulo activo.
 * Con prefers-reduced-motion: capítulos apilados, sin fijado ni parallax.
 */
export default function RelatoCesar() {
  const reduce = useReducedMotion();
  const { hero, stats } = useDTIData();
  const atr = useSection('AtractivosTuristicos'), dep = useSection('ServiciosDeportivos'), mag = useSection('LugaresRealismoMagico'), aves = useSection('Aves');
  // Orden de búsqueda: secciones temáticas primero (aves, deportes, atractivos), la portada al final
  const imgs = useMemo(() => pickImages([...aves, ...dep, ...atr, ...mag, ...hero]), [hero, atr, dep, mag, aves]);
  const root = useRef(null);
  const [active, setActive] = useState(0);
  const n = RELATO.length;

  useEffect(() => {
    if (reduce || !root.current) return;
    const ctx = gsap.context(() => {
      const zooms = gsap.utils.toArray('[data-zoom]'), layers = gsap.utils.toArray('[data-layer]');
      const tl = gsap.timeline({
        defaults: { ease: 'none' },
        scrollTrigger: {
          trigger: root.current, start: 'top top', end: 'bottom bottom', scrub: 0.6,
          onUpdate: (st) => { const i = Math.min(n - 1, Math.floor(st.progress * n + 0.08)); setActive((a) => (a === i ? a : i)); },
        },
      });
      zooms.forEach((z, i) => tl.fromTo(z, { scale: 1.15 }, { scale: 1, duration: 1 }, i));
      layers.forEach((l, i) => { if (i) tl.fromTo(l, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.25 }, i - 0.2); });
    }, root);
    return () => ctx.revert();
  }, [reduce, n]);

  const goTo = (i) => {
    const el = root.current; if (!el) return;
    const top = el.getBoundingClientRect().top + window.scrollY, seg = (el.offsetHeight - window.innerHeight) / n;
    scrollToY(top + seg * i + (i ? seg * 0.1 : 1));
  };

  if (reduce) {
    return (
      <section id="relato" aria-labelledby="relato-t" className="relative">
        <h2 id="relato-t" className="hud-label mx-auto max-w-7xl px-4 pt-14 t-accent sm:px-6 lg:px-8">{RELATO_TITULO}</h2>
        {RELATO.map((c, i) => (
          <article key={c.id} className="relative isolate mt-6 flex min-h-[70svh] items-end overflow-hidden">
            <div className="absolute inset-0 -z-20"><Fondo img={imgs[i]} /></div>
            <div className="hero-veil absolute inset-0 -z-10" />
            <div className="mx-auto w-full max-w-7xl px-4 pb-12 sm:px-6 lg:px-8"><Texto c={c} i={i} n={n} active={i} stats={stats} reduce /></div>
          </article>
        ))}
        <div className="mx-auto max-w-7xl px-4 pb-6 sm:px-6 lg:px-8">{cta}</div>
      </section>
    );
  }

  return (
    <section ref={root} id="relato" aria-labelledby="relato-t" className="relative" style={{ height: `${n * 100}svh` }}>
      <div className="sticky top-0 isolate h-[100svh] overflow-hidden">
        {RELATO.map((c, i) => (
          <div key={c.id} data-layer className="absolute inset-0 -z-20" style={i ? { visibility: 'hidden', opacity: 0 } : undefined}>
            <div data-zoom className="h-full w-full will-change-transform" style={{ transform: 'scale(1.15)' }}><Fondo img={imgs[i]} /></div>
          </div>
        ))}
        <div className="hero-veil absolute inset-0 -z-10" />

        <div className="mx-auto flex h-full max-w-7xl flex-col justify-end px-4 pb-[max(2.5rem,env(safe-area-inset-bottom))] pt-28 sm:px-6 lg:px-8">
          <h2 id="relato-t" className="hud-label t-accent">{RELATO_TITULO}</h2>
          <div className="relative mt-3 grid">
            {RELATO.map((c, i) => <Texto key={c.id} c={c} i={i} n={n} active={active} stats={stats} />)}
          </div>
          <div>{cta}</div>
        </div>

        {/* Progreso lateral: 4 puntos, cada uno lleva a su capítulo */}
        <nav aria-label="Capítulos del relato" className="absolute right-3 top-1/2 -translate-y-1/2 sm:right-6">
          <ol className="flex flex-col gap-1">
            {RELATO.map((c, i) => (
              <li key={c.id}>
                <button type="button" onClick={() => goTo(i)} aria-label={`Capítulo ${i + 1}: ${c.titulo}`} aria-current={active === i ? 'step' : undefined}
                  className="ring-focus tap group grid place-items-center rounded-full">
                  <span className="block rounded-full transition-all duration-300" style={{ width: 10, height: active === i ? 30 : 10, background: active === i ? 'rgb(var(--amb-accent-rgb))' : 'rgb(var(--amb-text-rgb) / .35)' }} aria-hidden="true" />
                </button>
              </li>
            ))}
          </ol>
        </nav>
      </div>
    </section>
  );
}
