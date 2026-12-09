import { lazy, Suspense, useCallback, useRef, useState } from 'react';
import Navbar from '../components/layout/Navbar';
import Footer from '../components/layout/Footer';
import HeroManaure from '../components/sections/HeroManaure';
import RelatoCesar from '../components/sections/RelatoCesar';
import Atractivos from '../components/sections/Atractivos';
import MediaGalleryModal from '../components/media/MediaGalleryModal';
import OperadoresTuristicos from '../components/sections/OperadoresTuristicos';
import BuscadorDTI from '../components/ui/BuscadorDTI';
import AltimetroVivo from '../components/ui/AltimetroVivo';
import InstalarApp from '../components/ui/InstalarApp';
import { scrollToEl } from '../lib/smoothScroll';
import { morph } from '../lib/viewTransitions';

// Escenas 3D (three + gsap en un chunk compartido): se cargan aparte para un FCP rápido en 3G/4G
const TerritorioDTI = lazy(() => import('../components/sections/TerritorioDTI'));
const Aves = lazy(() => import('../components/sections/Aves'));

function SkeletonSerrano({ id = 'territorio', label = 'Cargando el mapa del territorio' }) {
  return (
    <section id={id} aria-busy="true" aria-label={label} className="px-3 py-14 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl space-y-4">
        <div className="h-4 w-56 animate-pulse rounded-full bg-[rgb(var(--amb-text-rgb)/0.1)]" />
        <div className="h-12 w-full max-w-xl animate-pulse rounded-2xl bg-[rgb(var(--amb-text-rgb)/0.1)]" />
        <div className="grid grid-cols-2 gap-2.5 md:grid-cols-4">{[0, 1, 2, 3].map((i) => <div key={i} className="h-24 animate-pulse rounded-2xl bg-[rgb(var(--amb-text-rgb)/0.07)]" />)}</div>
        <div className="relative h-[min(78svh,760px)] min-h-[440px] overflow-hidden rounded-[2rem] bg-[rgb(var(--amb-text-rgb)/0.05)]">
          <svg viewBox="0 0 400 200" preserveAspectRatio="none" className="absolute inset-x-0 bottom-0 h-2/3 w-full opacity-40" aria-hidden="true"><path d="M0 200 L0 120 L60 70 L110 105 L170 40 L230 95 L290 55 L350 100 L400 75 L400 200 Z" fill="#143222" /><path d="M0 200 L0 150 L80 120 L160 140 L240 115 L320 135 L400 120 L400 200 Z" fill="#1f4a31" /></svg>
        </div>
      </div>
    </section>
  );
}

// Sección del catálogo → [ancla, pestaña]. Las tres secciones de atractivos viven en #atractivos (pestañas internas).
const ANCHOR = {
  Aves: ['aves'],
  AtractivosTuristicos: ['atractivos'], // Todos o Vallenato: lo decide la pestaña que contiene el item
  Vallenato: ['atractivos', 'vallenato'],
  ServiciosDeportivos: ['atractivos', 'aventura'],
  LugaresRealismoMagico: ['atractivos', 'magia'],
};

export default function Home() {
  const [sel, setSel] = useState(null);
  const selRef = useRef(null); selRef.current = sel;
  // Abrir/cerrar la galería con View Transition: la foto de la tarjeta "vuela" al modal y regresa
  const open = useCallback((item) => morph(() => setSel(item), { from: item && `[data-vt="${CSS.escape(item.id)}"]` }), []);
  const close = useCallback(() => { const cur = selRef.current; morph(() => setSel(null), { to: cur && `[data-vt="${CSS.escape(cur.id)}"]` }); }, []);
  // Resultado del buscador: oferente → su ficha en el mapa (WhatsApp/Instagram); resto → sección + tarjeta resaltada + galería.
  const fromSearch = useCallback((item) => {
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    setSel(null); // cierra la galería abierta, si la hay
    if (item.kind === 'oferente') { window.dispatchEvent(new CustomEvent('dti:select', { detail: item.id })); return; }
    if (item.section === 'Aves') { window.dispatchEvent(new CustomEvent('aves:select', { detail: item.id })); return; }
    // Primero se abre la pestaña que contiene el item (Atractivos/Operadores); en el siguiente frame su tarjeta ya existe.
    const [anchor = 'territorio', tab] = ANCHOR[item.section] ?? [];
    window.dispatchEvent(new CustomEvent('dti:reveal', { detail: { anchor, tab, itemId: item.id } }));
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const card = document.querySelector(`[data-item-id="${CSS.escape(item.id)}"]`);
      const target = card ?? document.getElementById(anchor);
      scrollToEl(target, { offset: card ? -Math.max(88, (window.innerHeight - card.offsetHeight) / 2) : -88, immediate: reduce });
      if (card) { card.classList.remove('search-flash'); void card.offsetWidth; card.classList.add('search-flash'); setTimeout(() => card.classList.remove('search-flash'), 2400); }
      setTimeout(() => open(item), reduce ? 0 : card ? 750 : 500);
    }));
  }, [open]);
  return (
    <>
      <a href="#territorio" onClick={(e) => { e.preventDefault(); const t = document.getElementById('territorio'); scrollToEl(t, { immediate: true }); t?.focus({ preventScroll: true }); }}
        className="bg-accent fixed left-3 top-3 z-[60] -translate-y-20 rounded-full px-4 py-2 text-sm font-semibold focus:translate-y-0">Saltar al contenido</a>
      <Navbar />
      <main>
        <HeroManaure />
        <RelatoCesar />
        <Suspense fallback={<SkeletonSerrano />}>
          <TerritorioDTI onOpen={open} />
        </Suspense>
        <OperadoresTuristicos />
        <Suspense fallback={<SkeletonSerrano id="aves" label="Cargando la montaña de aves" />}>
          <Aves onOpen={open} />
        </Suspense>
        <Atractivos onOpen={open} />
      </main>
      <Footer />
      <MediaGalleryModal item={sel} onClose={close} />
      <BuscadorDTI onPick={fromSearch} />
      <AltimetroVivo />
      <InstalarApp />
    </>
  );
}
