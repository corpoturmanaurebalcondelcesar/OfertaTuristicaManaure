import { useMemo } from 'react';
import { Map as MapIcon, List } from 'lucide-react';
import Carrusel, { slideImage } from '../ui/Carrusel';
import useDTIData from '../../hooks/useDTIData';

const go = (view) => () => window.dispatchEvent(new CustomEvent('dti:view', { detail: view }));

export default function HeroManaure() {
  const { hero, stats } = useDTIData(); // atractivos de src/data/hero.js (+ filas del Sheet con Seccion = HeroManaure)
  const slides = useMemo(() => hero.filter((s) => slideImage(s)), [hero]);
  return (
    <Carrusel slides={slides}>
      <div className="flex flex-wrap gap-2">
        <a href="#territorio" onClick={go('mapa')} className="bg-accent ring-focus tap inline-flex flex-1 items-center justify-center gap-2 rounded-full px-5 text-[15px] font-semibold sm:flex-none"><MapIcon size={18} aria-hidden="true" />Mapa 3D</a>
        <a href="#territorio" onClick={go('lista')} className="glass-chip ring-focus tap inline-flex flex-1 items-center justify-center gap-2 rounded-full px-5 text-[15px] font-semibold t-main sm:flex-none"><List size={18} aria-hidden="true" />Directorio ({stats.oferentes})</a>
      </div>
    </Carrusel>
  );
}
