import { useMemo, useState } from 'react';
import { ChevronRight, Clock, Search, Users } from 'lucide-react';
import useDTIData from '../../hooks/useDTIData';
import SmartImg from '../ui/SmartImg';
import SheetStatus from '../ui/SheetStatus';
import TerritorioDrawer from '../ui/TerritorioDrawer';
import { WhatsApp } from '../ui/Marcas';
import { fold } from '../../lib/search';
import { safeHref } from '../../lib/safe';

const waProducto = (p) => {
  const u = safeHref(p.links?.whatsapp); if (!u) return '';
  const base = u.split('?')[0];
  return safeHref(`${base}?text=${encodeURIComponent(`Hola ${p.operador}, vi «${p.nombre}» en el portal DTI de Manaure Balcón del Cesar y quiero más información.`)}`);
};

/** Productos ofrecidos: hoja "ProductosOfrecidos" unida a su operador, en lista estructurada y filtrable. */
export default function ProductosOfrecidos({ embedded = false }) {
  const { productos, operators, loading } = useDTIData();
  const [cat, setCat] = useState('Todos'), [q, setQ] = useState(''), [sel, setSel] = useState(null), [all, setAll] = useState(false);
  const cats = useMemo(() => ['Todos', ...[...new Set(productos.map((p) => p.categoria).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es'))], [productos]);
  const list = useMemo(() => {
    const f = fold(q.trim());
    return productos.filter((p) => (cat === 'Todos' || p.categoria === cat) && (!f || fold(`${p.nombre} ${p.operador} ${p.categoria} ${p.descripcion}`).includes(f)));
  }, [productos, cat, q]);
  const shown = all ? list : list.slice(0, 12);
  const selOp = operators.find((o) => o.id === sel) ?? null;
  if (!productos.length && !loading) return null;
  // Incrustado: <div> sin encabezado propio (lo da la pestaña); el ancla #productos queda en Operadores, siempre presente
  const Root = embedded ? 'div' : 'section';
  const rootProps = embedded ? {} : { id: 'productos', 'aria-labelledby': 'productos-t', className: 'mx-auto max-w-7xl scroll-mt-24 px-4 py-14 sm:px-6 md:py-20 lg:px-8' };
  return (
    <Root {...rootProps}>
      {embedded ? <p className="text-lg leading-relaxed t-muted">{productos.length} planes y servicios de los operadores locales, con tarifa, duración y cupos.</p> : (
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-3xl">
          <p className="hud-label t-accent">Oferta caracterizada</p>
          <h2 id="productos-t" className="mt-3 font-display text-[2.4rem] font-bold leading-[1.02] tracking-tight t-main sm:text-6xl">Productos ofrecidos</h2>
          <p className="mt-4 text-lg leading-relaxed t-muted">{productos.length} planes y servicios de los operadores locales, con tarifa, duración y cupos.</p>
        </div>
        <SheetStatus />
      </header>
      )}

      <div className="mt-8 flex flex-col gap-3 md:flex-row md:items-center">
        <label className="glass-chip flex min-h-[44px] items-center gap-2 rounded-full px-4 md:w-72">
          <Search size={17} className="t-muted" aria-hidden="true" /><span className="sr-only">Filtrar productos</span>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filtrar por nombre u operador" className="min-w-0 flex-1 bg-transparent py-2 text-sm t-main outline-none placeholder:text-[rgb(var(--amb-muted-rgb))]" />
        </label>
        <nav aria-label="Categorías de producto" className="no-scrollbar snap-chips -mx-4 flex flex-1 gap-2 overflow-x-auto px-4 md:mx-0 md:px-0">
          {cats.map((c) => <button key={c} type="button" onClick={() => setCat(c)} aria-pressed={cat === c} className={`ring-focus tap shrink-0 rounded-full px-4 text-sm font-semibold transition ${cat === c ? 'bg-accent' : 'glass-chip t-main hover:brightness-125'}`}>{c}</button>)}
        </nav>
      </div>

      {loading && !productos.length ? <div className="mt-6 h-64 animate-pulse rounded-3xl bg-[rgb(var(--amb-text-rgb)/0.06)]" aria-busy="true" /> : (
        <div className="glass mt-6 overflow-hidden rounded-3xl">
          <div className="hidden grid-cols-[minmax(0,2.4fr)_minmax(0,1fr)_9.5rem_9.5rem] gap-4 border-b border-[rgb(var(--amb-text-rgb)/0.1)] px-5 py-3 text-xs font-semibold uppercase tracking-wider t-muted lg:grid">
            <span>Producto</span><span>Duración · cupos</span><span className="text-right">Tarifa</span><span />
          </div>
          <ul className="divide-y divide-[rgb(var(--amb-text-rgb)/0.1)]">
            
              {shown.map((p) => {
                const wa = waProducto(p);
                return (
                  <li key={p.uid}
                    className="grid gap-3 px-4 py-4 transition-colors hover:bg-[rgb(var(--amb-text-rgb)/0.03)] sm:px-5 sm:grid-cols-[minmax(0,1fr)_auto] lg:grid-cols-[minmax(0,2.4fr)_minmax(0,1fr)_9.5rem_9.5rem] lg:items-center lg:gap-4">
                    <button type="button" onClick={() => p.opId && setSel(p.opId)} disabled={!p.opId} className="ring-focus flex min-w-0 items-start gap-3 rounded-xl text-left">
                      <SmartImg media={p.cover} fallback={{ title: `${p.nombre} ${p.categoria}`, id: p.uid }} alt="" className="h-14 w-14 shrink-0 rounded-xl object-cover" />
                      <span className="min-w-0">
                        {p.categoria && <span className="mb-1 inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold t-main" style={{ background: 'rgb(var(--amb-accent-rgb) / .18)' }}>{p.categoria}</span>}
                        <span className="block font-display text-lg font-bold leading-snug t-main">{p.nombre}</span>
                        <span className="block text-sm t-accent">{p.operador}</span>
                        {p.descripcion && <span className="mt-0.5 line-clamp-2 block text-sm t-muted">{p.descripcion}</span>}
                      </span>
                    </button>
                    <p className="flex flex-wrap gap-x-3 gap-y-1 text-sm t-muted sm:col-start-1 lg:col-start-auto lg:flex-col lg:gap-1">
                      {p.duracion && <span className="inline-flex items-center gap-1.5"><Clock size={14} aria-hidden="true" />{p.duracion}</span>}
                      {p.capacidad && <span className="inline-flex items-center gap-1.5"><Users size={14} aria-hidden="true" />{p.capacidad}</span>}
                      {!p.duracion && !p.capacidad && <span>—</span>}
                    </p>
                    <p className="whitespace-nowrap text-base font-semibold t-accent sm:col-start-2 sm:row-start-1 sm:text-right lg:col-start-auto lg:row-start-auto">{p.tarifa}{p.unidad && p.precio ? <span className="block text-xs font-normal t-muted">por {p.unidad}</span> : null}</p>
                    <div className="flex gap-2 sm:col-start-2 sm:justify-end lg:col-start-auto">
                      {wa && <a href={wa} target="_blank" rel="noopener noreferrer" aria-label={`Consultar ${p.nombre} por WhatsApp`} className="ring-focus tap inline-flex flex-1 items-center justify-center gap-1.5 rounded-full px-3.5 text-sm font-semibold text-white sm:flex-none" style={{ background: 'var(--dti-wa)' }}><WhatsApp width={16} height={16} />Consultar</a>}
                      {p.opId && <button type="button" onClick={() => setSel(p.opId)} aria-label={`Ver operador ${p.operador}`} className="glass-chip ring-focus tap grid place-items-center rounded-full t-main"><ChevronRight size={18} aria-hidden="true" /></button>}
                    </div>
                  </li>
                );
              })}
            
          </ul>
          {!list.length && <p className="p-6 t-muted">Sin productos para este filtro.</p>}
        </div>
      )}
      {list.length > 12 && <button type="button" onClick={() => setAll((v) => !v)} className="glass-chip ring-focus tap mt-4 rounded-full px-5 text-sm font-semibold t-main">{all ? 'Ver menos' : `Ver los ${list.length} productos`}</button>}
      <TerritorioDrawer op={selOp} onClose={() => setSel(null)} placement="fixed" />
    </Root>
  );
}
