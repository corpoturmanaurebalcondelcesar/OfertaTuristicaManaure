import { useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useInView } from 'framer-motion';
import CategoryFilter from './CategoryFilter';
import ExperienceCard from './ExperienceCard';
import { PRIORITY, useAmbientClaim } from '../../hooks/useAmbientPalette';

export default function CatalogSection({ id, index, eyebrow, title, intro, items, onOpen, filterable = true, children }) {
  const ref = useRef(null);
  const inView = useInView(ref, { amount: 0.25 });
  const [cat, setCat] = useState(null);
  const cats = useMemo(() => [...new Set(items.map((x) => x.category))], [items]);
  const shown = cat && cats.includes(cat) ? items.filter((x) => x.category === cat) : items;
  useAmbientClaim(`sec:${id}`, items.find((x) => x.cover)?.cover, PRIORITY.section, inView);
  if (!items.length) return null;
  return (
    <section ref={ref} id={id} aria-labelledby={`${id}-t`} className="mx-auto max-w-7xl scroll-mt-24 px-4 py-14 sm:px-6 md:py-20 lg:px-8">
      <motion.header initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '-60px' }} transition={{ duration: 0.6 }} className="max-w-3xl">
        <p className="hud-label t-accent">{index ? `${String(index).padStart(2, '0')} — ` : ''}{eyebrow}</p>
        <h2 id={`${id}-t`} className="mt-3 font-display text-[2.4rem] font-bold leading-[1.02] tracking-tight t-main sm:text-6xl">{title}</h2>
        {intro && <p className="mt-4 max-w-2xl text-lg leading-relaxed t-muted">{intro}</p>}
      </motion.header>
      {children}
      {filterable && cats.length > 1 && <div className="mt-8"><CategoryFilter categories={cats} value={cat} onChange={setCat} /></div>}
      <motion.div layout className="mt-8 grid gap-4 sm:grid-cols-2 sm:gap-6 lg:grid-cols-3">
        <AnimatePresence mode="popLayout">{shown.map((it, i) => <ExperienceCard key={it.id} item={it} index={i} onOpen={onOpen} />)}</AnimatePresence>
      </motion.div>
    </section>
  );
}
