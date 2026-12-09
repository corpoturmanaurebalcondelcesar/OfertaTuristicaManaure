import { useMemo, useRef, useState } from 'react';
import CategoryFilter from './CategoryFilter';
import ExperienceCard from './ExperienceCard';
import { PRIORITY, useAmbientClaim } from '../../hooks/useAmbientPalette';
import useInView from '../../hooks/useInView';

/** Sección de catálogo: encabezado, filtro por categoría y grilla de tarjetas (sin animaciones de entrada).
 *  headless: solo filtro + grilla dentro de un <div> (panel de pestañas); panelProps se aplican a ese contenedor. */
export default function CatalogSection({ id, index, eyebrow, title, intro, items, onOpen, filterable = true, headless = false, panelProps, children }) {
  const ref = useRef(null);
  const inView = useInView(ref, 0.25);
  const [cat, setCat] = useState(null);
  const cats = useMemo(() => [...new Set(items.map((x) => x.category))], [items]);
  const shown = cat && cats.includes(cat) ? items.filter((x) => x.category === cat) : items;
  useAmbientClaim(`sec:${id}`, items.find((x) => x.cover)?.cover, PRIORITY.section, inView);
  if (!items.length) return null;
  const Root = headless ? 'div' : 'section';
  const rootProps = headless ? { id, ...panelProps } : { id, 'aria-labelledby': `${id}-t`, className: 'mx-auto max-w-7xl scroll-mt-24 px-4 py-14 sm:px-6 md:py-20 lg:px-8' };
  return (
    <Root ref={ref} {...rootProps}>
      {!headless && (
        <header className="max-w-3xl">
          <p className="hud-label t-accent">{index ? `${String(index).padStart(2, '0')} — ` : ''}{eyebrow}</p>
          <h2 id={`${id}-t`} className="mt-3 font-display text-[2.4rem] font-bold leading-[1.02] tracking-tight t-main sm:text-6xl">{title}</h2>
          {intro && <p className="mt-4 max-w-2xl text-lg leading-relaxed t-muted">{intro}</p>}
        </header>
      )}
      {children}
      {filterable && cats.length > 1 && <div className="mt-8"><CategoryFilter categories={cats} value={cat} onChange={setCat} /></div>}
      <div className="mt-8 grid gap-4 sm:grid-cols-2 sm:gap-6 lg:grid-cols-3">
        {shown.map((it) => <ExperienceCard key={it.id} item={it} onOpen={onOpen} />)}
      </div>
    </Root>
  );
}
