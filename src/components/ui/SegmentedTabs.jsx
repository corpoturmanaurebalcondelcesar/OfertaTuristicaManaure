import { useRef } from 'react';
import { motion } from 'framer-motion';

/**
 * Control segmentado accesible (patrón WAI-ARIA Tabs, activación automática):
 * role="tablist", tabindex itinerante, ←/→/Inicio/Fin. Los paneles van con id `${idBase}-panel-${tab.id}` y aria-labelledby `${idBase}-tab-${tab.id}`.
 * @param {{ tabs: {id: string, label: string, count?: number}[], value: string, onChange: (id: string) => void, idBase: string, label: string, className?: string }} p
 */
export default function SegmentedTabs({ tabs, value, onChange, idBase, label, className = '' }) {
  const list = useRef(null);
  const key = (e) => {
    const i = tabs.findIndex((t) => t.id === value), last = tabs.length - 1;
    const j = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: last }[e.key];
    if (j === undefined) return;
    e.preventDefault();
    const t = tabs[(j + tabs.length) % tabs.length]; onChange(t.id);
    list.current?.querySelector(`#${CSS.escape(`${idBase}-tab-${t.id}`)}`)?.focus();
  };
  return (
    <div ref={list} role="tablist" aria-label={label} onKeyDown={key} className={`glass-chip no-scrollbar inline-flex max-w-full gap-1 overflow-x-auto rounded-full p-1 ${className}`}>
      {tabs.map((t) => {
        const on = t.id === value;
        return (
          <button key={t.id} id={`${idBase}-tab-${t.id}`} role="tab" type="button" aria-selected={on} aria-controls={`${idBase}-panel-${t.id}`} tabIndex={on ? 0 : -1} onClick={() => onChange(t.id)}
            className={`ring-focus tap relative shrink-0 rounded-full px-4 text-sm font-semibold transition ${on ? '' : 't-main hover:brightness-125'}`}>
            {on && <motion.span layoutId={`${idBase}-seg`} className="bg-accent absolute inset-0 rounded-full" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />}
            <span className="relative" style={on ? { color: 'rgb(var(--amb-on-accent-rgb))' } : undefined}>{t.label}{t.count != null && <span className="ml-1.5 font-mono text-xs opacity-75">{t.count}</span>}</span>
          </button>
        );
      })}
    </div>
  );
}
