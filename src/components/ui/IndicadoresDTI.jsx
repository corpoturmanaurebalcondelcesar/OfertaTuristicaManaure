import { motion } from 'framer-motion';

const fmt = new Intl.NumberFormat('es-CO');
/** Banda de indicadores DTI calculados en vivo desde la hoja (2×2 en móvil, 4 en escritorio). */
export default function IndicadoresDTI({ stats }) {
  const M = [
    [fmt.format(stats.oferentes), 'Oferentes activos'],
    [fmt.format(stats.experiencias), 'Experiencias caracterizadas'],
    [stats.capacidad ? fmt.format(stats.capacidad) : '—', 'Capacidad instalada (personas)'],
    [`${stats.rural} · ${stats.urbano}`, 'Cobertura veredal · urbana'],
  ];
  return (
    <dl className="grid grid-cols-2 gap-2.5 md:grid-cols-4 md:gap-4">
      {M.map(([v, l], i) => (
        <motion.div key={l} initial={{ opacity: 0, y: 12 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.06 }} className="glass rounded-2xl p-4 md:p-5">
          <dt className="text-xs leading-snug t-muted md:text-sm">{l}</dt>
          <dd className="mt-1 font-display text-3xl font-bold tabular-nums t-main md:text-4xl">{v}</dd>
        </motion.div>
      ))}
    </dl>
  );
}
