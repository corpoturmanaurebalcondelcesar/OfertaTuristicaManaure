import { motion } from 'framer-motion';
import { useId } from 'react';
export default function CategoryFilter({ categories, value, onChange }) {
  const uid = useId(), opts = ['Todas', ...categories];
  return (
    <div role="group" aria-label="Filtrar por categoría" className="flex flex-wrap gap-2">
      {opts.map((c) => {
        const active = (value ?? 'Todas') === c;
        return (
          <button key={c} type="button" aria-pressed={active} onClick={() => onChange(c === 'Todas' ? null : c)} className={`ring-focus tap relative rounded-full px-4 py-2 text-sm font-medium transition ${active ? '' : 'glass-chip t-muted hover:brightness-125'}`}>
            {active && <motion.span layoutId={`${uid}-pill`} className="bg-accent absolute inset-0 rounded-full" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />}
            <span className={`relative ${active ? 'font-semibold' : ''}`} style={active ? { color: 'rgb(var(--amb-on-accent-rgb))' } : undefined}>{c}</span>
          </button>
        );
      })}
    </div>
  );
}
