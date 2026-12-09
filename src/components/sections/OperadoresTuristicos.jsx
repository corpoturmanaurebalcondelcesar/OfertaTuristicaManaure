import { useEffect, useMemo, useRef, useState } from 'react';
import useInView from '../../hooks/useInView';
import { MapPin, Package, Users } from 'lucide-react';
import useDTIData from '../../hooks/useDTIData';
import SmartImg from '../ui/SmartImg';
import CanalesDTI from '../ui/CanalesDTI';
import TerritorioDrawer from '../ui/TerritorioDrawer';
import SheetStatus from '../ui/SheetStatus';
import { CATS, VOCATION, ZONES } from '../../lib/zonas';
import { PRIORITY, useAmbientClaim, useAmbientHover } from '../../hooks/useAmbientPalette';
import { morph } from '../../lib/viewTransitions';
import SegmentedTabs from '../ui/SegmentedTabs';
import ProductosOfrecidos from './ProductosOfrecidos';

function OperadorCard({ op, onSelect }) {
  const v = VOCATION[op.vocacion] ?? VOCATION.ecoturismo_guianza;
  const hover = useAmbientHover(`op:${op.id}`, op.cover);
  return (
    <li data-item-id={op.id} className="glass group flex flex-col overflow-hidden rounded-3xl">
      <button type="button" onClick={() => onSelect(op.id)} {...hover} className="ring-focus block flex-1 text-left">
        <div data-vt={`op:${op.id}`} className="relative aspect-[16/10] overflow-hidden">
          <SmartImg media={op.cover} fallback={op} alt={`${op.title}, Manaure`} className="h-full w-full object-cover transition duration-700 group-hover:scale-[1.05]" />
          <span className="pointer-events-none absolute inset-0" style={{ background: 'linear-gradient(to top, rgb(var(--amb-bg-rgb) / .85), transparent 60%)' }} />
          <span className="absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-black/55 px-3 py-1 text-xs font-semibold text-white backdrop-blur"><span aria-hidden="true">{v.emoji}</span>{v.label}</span>
          {op.productos.length > 0 && <span className="absolute bottom-3 right-3 inline-flex items-center gap-1 rounded-full bg-black/55 px-2.5 py-1 text-xs text-white backdrop-blur"><Package size={12} aria-hidden="true" />{op.productos.length}</span>}
        </div>
        <div className="space-y-2 p-5 pb-3">
          <h3 className="font-display text-2xl font-bold leading-tight t-main">{op.title}</h3>
          {op.tipo && <p className="text-sm t-accent">{op.tipo}</p>}
          <ul className="space-y-1 text-sm t-muted">
            {(op.location || op.zona) && <li className="flex gap-1.5"><MapPin size={15} className="mt-0.5 shrink-0" aria-hidden="true" />{[op.location, ZONES[op.zona]?.label].filter(Boolean).join(' · ')}</li>}
            {op.capMax > 0 && <li className="flex gap-1.5"><Users size={15} className="mt-0.5 shrink-0" aria-hidden="true" />Hasta {op.capMax} personas</li>}
          </ul>
          {op.shortDescription && <p className="line-clamp-2 text-[15px] leading-relaxed t-muted">{op.shortDescription}</p>}
          {op.productos.length > 0 && (
            <ul className="flex flex-wrap gap-1.5 pt-1" aria-label="Productos">
              {op.productos.slice(0, 3).map((p) => <li key={p.id} className="rounded-full px-2.5 py-1 text-xs t-main" style={{ background: 'rgb(var(--amb-accent-rgb) / .14)' }}>{p.nombre}</li>)}
              {op.productos.length > 3 && <li className="rounded-full px-2.5 py-1 text-xs t-muted" style={{ background: 'rgb(var(--amb-text-rgb) / .06)' }}>+{op.productos.length - 3}</li>}
            </ul>
          )}
        </div>
      </button>
      <CanalesDTI op={op} size="sm" className="mt-auto px-5 pb-5" />
    </li>
  );
}

/** Operadores turísticos: hoja "Oferentes" (solo activos), releída periódicamente. */
export default function OperadoresTuristicos() {
  const { operators, productos, loading, origin } = useDTIData();
  const ref = useRef(null), inView = useInView(ref, 0.2);
  const [cat, setCat] = useState('all'), [sel, setSel] = useState(null), [tab, setTab] = useState('operadores');
  // #productos (buscador, enlaces) abre la pestaña Productos
  useEffect(() => { const f = (e) => { if (e.detail?.anchor === 'productos') setTab('productos'); }; window.addEventListener('dti:reveal', f); return () => window.removeEventListener('dti:reveal', f); }, []);
  const tabs = [{ id: 'operadores', label: 'Operadores', count: operators.length }, ...(productos.length ? [{ id: 'productos', label: 'Productos', count: productos.length }] : [])];
  const list = useMemo(() => operators.filter((o) => cat === 'all' || o.cats.includes(cat)).sort((a, b) => a.title.localeCompare(b.title, 'es')), [operators, cat]);
  const selOp = operators.find((o) => o.id === sel) ?? null;
  const cats = CATS.filter((c) => c.id === 'all' || operators.some((o) => o.cats.includes(c.id)));
  useAmbientClaim('sec:operadores', list.find((o) => o.cover)?.cover, PRIORITY.section, inView);
  return (
    <section ref={ref} id="operadores" aria-labelledby="operadores-t" className="mx-auto max-w-7xl scroll-mt-24 px-4 py-14 sm:px-6 md:py-20 lg:px-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-3xl">
          <p className="hud-label t-accent">Directorio DTI</p>
          <h2 id="operadores-t" className="mt-3 font-display text-[2.4rem] font-bold leading-[1.02] tracking-tight t-main sm:text-6xl">Operadores turísticos</h2>
          <p className="mt-4 text-lg leading-relaxed t-muted">{operators.length} operadores activos de Manaure con contacto directo por WhatsApp, Instagram o web.</p>
        </div>
        <SheetStatus />
      </header>
      <span id="productos" className="block scroll-mt-24" aria-hidden="true" />
      {tabs.length > 1 && <SegmentedTabs tabs={tabs} value={tab} onChange={setTab} idBase="operadores" label="Operadores o productos" className="mt-8" />}
      {tab === 'productos' && tabs.length > 1 ? (
        <div id="operadores-panel-productos" role="tabpanel" aria-labelledby="operadores-tab-productos" className="mt-6"><ProductosOfrecidos embedded /></div>
      ) : (
      <div id="operadores-panel-operadores" {...(tabs.length > 1 ? { role: 'tabpanel', 'aria-labelledby': 'operadores-tab-operadores' } : {})}>
        <nav aria-label="Filtrar operadores" className="no-scrollbar snap-chips -mx-4 mt-8 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:px-0">
          {cats.map((c) => (
            <button key={c.id} type="button" onClick={() => setCat(c.id)} aria-pressed={cat === c.id} className={`ring-focus tap shrink-0 rounded-full px-4 text-sm font-semibold transition ${cat === c.id ? 'bg-accent' : 'glass-chip t-main hover:brightness-125'}`}><span aria-hidden="true">{c.emoji} </span>{c.label}</button>
          ))}
        </nav>
        {loading && !operators.length ? (
          <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true">{[0, 1, 2].map((i) => <li key={i} className="h-96 animate-pulse rounded-3xl bg-[rgb(var(--amb-text-rgb)/0.06)]" />)}</ul>
        ) : (
          <ul className="mt-8 grid gap-4 sm:grid-cols-2 sm:gap-6 lg:grid-cols-3">
            {list.map((op) => <OperadorCard key={op.id} op={op} onSelect={(id) => morph(() => setSel(id), { from: `[data-vt="op:${CSS.escape(id)}"]` })} />)}
          </ul>
        )}
        {!loading && !list.length && <p className="mt-8 t-muted">{origin === 'respaldo' ? 'No fue posible leer la hoja de operadores.' : 'No hay operadores en esta categoría.'}</p>}
      </div>
      )}
      <TerritorioDrawer op={selOp} onClose={() => morph(() => setSel(null), { to: selOp && `[data-vt="op:${CSS.escape(selOp.id)}"]` })} placement="fixed" />
    </section>
  );
}
