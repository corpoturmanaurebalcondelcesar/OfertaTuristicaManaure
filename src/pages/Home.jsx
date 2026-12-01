import { lazy, Suspense, useCallback, useState } from 'react';
import Navbar from '../components/layout/Navbar';
import Footer from '../components/layout/Footer';
import HeroManaure from '../components/sections/HeroManaure';
import AtractivosTuristicos from '../components/sections/AtractivosTuristicos';
import Aves from '../components/sections/Aves';
import OfertaAlojamientos from '../components/sections/OfertaAlojamientos';
import ServiciosDeportivos from '../components/sections/ServiciosDeportivos';
import LugaresRealismoMagico from '../components/sections/LugaresRealismoMagico';
import MediaGalleryModal from '../components/media/MediaGalleryModal';

const TerritorioDTI = lazy(() => import('../components/sections/TerritorioDTI')); // three + gsap se cargan aparte (FCP rápido en 3G/4G)

function SkeletonSerrano() {
  return (
    <section id="territorio" aria-busy="true" aria-label="Cargando el mapa del territorio" className="px-3 py-14 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl space-y-4">
        <div className="h-4 w-56 animate-pulse rounded-full bg-white/10" />
        <div className="h-12 w-full max-w-xl animate-pulse rounded-2xl bg-white/10" />
        <div className="grid grid-cols-2 gap-2.5 md:grid-cols-4">{[0, 1, 2, 3].map((i) => <div key={i} className="h-24 animate-pulse rounded-2xl bg-white/[.07]" />)}</div>
        <div className="relative h-[min(78svh,760px)] min-h-[440px] overflow-hidden rounded-[2rem] bg-white/[.05]">
          <svg viewBox="0 0 400 200" preserveAspectRatio="none" className="absolute inset-x-0 bottom-0 h-2/3 w-full opacity-40" aria-hidden="true"><path d="M0 200 L0 120 L60 70 L110 105 L170 40 L230 95 L290 55 L350 100 L400 75 L400 200 Z" fill="#143222" /><path d="M0 200 L0 150 L80 120 L160 140 L240 115 L320 135 L400 120 L400 200 Z" fill="#1f4a31" /></svg>
        </div>
      </div>
    </section>
  );
}

export default function Home() {
  const [sel, setSel] = useState(null);
  const close = useCallback(() => setSel(null), []);
  return (
    <>
      <a href="#territorio" className="bg-accent fixed left-3 top-3 z-[60] -translate-y-20 rounded-full px-4 py-2 text-sm font-semibold focus:translate-y-0">Saltar al contenido</a>
      <Navbar />
      <main>
        <HeroManaure />
        <Suspense fallback={<SkeletonSerrano />}>
          <TerritorioDTI onOpen={setSel} />
        </Suspense>
        <AtractivosTuristicos onOpen={setSel} />
        <Aves onOpen={setSel} />
        <OfertaAlojamientos onOpen={setSel} />
        <ServiciosDeportivos onOpen={setSel} />
        <LugaresRealismoMagico onOpen={setSel} />
      </main>
      <Footer />
      <MediaGalleryModal item={sel} onClose={close} />
    </>
  );
}
