import { useMemo } from 'react';
import { Map as MapIcon, List } from 'lucide-react';
import Carrusel, { slideImage } from '../ui/Carrusel';
import useDTIData from '../../hooks/useDTIData';

const go = (view) => () => window.dispatchEvent(new CustomEvent('dti:view', { detail: view }));

export default function HeroManaure() {
  const { hero, stats } = useDTIData(); // filas con Seccion = HeroManaure en el Sheet (o diapositivas locales de src/data/hero.js)
  const slides = useMemo(() => hero.filter((s) => slideImage(s)), [hero]);
  return (
    <Carrusel slides={slides}>
      <p className="hud-label t-accent">CORPTUR · Destino Turístico Inteligente</p>
      <h1 className="mt-2 font-display text-[3.6rem] font-bold leading-[0.95] tracking-tight t-main sm:text-8xl">Manaure</h1>
      <p className="mt-1 font-display text-2xl italic t-accent-2 sm:text-3xl">Balcón del Cesar · Serranía del Perijá</p>
      <div className="mt-5 flex flex-wrap gap-2">
        <a href="#territorio" onClick={go('mapa')} className="bg-accent ring-focus tap inline-flex flex-1 items-center justify-center gap-2 rounded-full px-5 text-[15px] font-semibold sm:flex-none"><MapIcon size={18} aria-hidden="true" />Mapa vivo 3D</a>
        <a href="#territorio" onClick={go('lista')} className="glass-chip ring-focus tap inline-flex flex-1 items-center justify-center gap-2 rounded-full px-5 text-[15px] font-semibold t-main sm:flex-none"><List size={18} aria-hidden="true" />Directorio ({stats.oferentes})</a>
      </div>
    </Carrusel>
  );
}
