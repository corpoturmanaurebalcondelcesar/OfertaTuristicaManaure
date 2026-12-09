import { useEffect, useMemo, useState } from 'react';
import { useSection } from '../../lib/sheets';
import CatalogSection from '../ui/CatalogSection';
import SegmentedTabs from '../ui/SegmentedTabs';

/** Atractivos generales que pertenecen a la pestaña Vallenato (texto de la fila: nombre, etiqueta, categoría, descripción). */
const VALLENATO = /vallenat|acorde[oó]n|festival|m[uú]sica|cultura|juglar/i;
const isVallenato = (it) => VALLENATO.test(`${it.title} ${it.narrativeTag ?? ''} ${it.category ?? ''} ${it.shortDescription ?? ''}`);
/** Anclas internas que se conservan (enlaces viejos y buscador): #deportes → Aventura · #magia → Realismo mágico. */
const ANCHOR_TAB = { deportes: 'aventura', magia: 'magia', vallenato: 'vallenato' };

const TABS = [
  { id: 'aventura', label: 'Aventura', eyebrow: 'Servicios deportivos', intro: 'Parapente, senderismo, camping y aventura con operadores locales.', filterable: true },
  { id: 'vallenato', label: 'Vallenato', eyebrow: 'Música y cultura', intro: 'Acordeón, juglares y la tradición vallenata del Cesar.', filterable: true },
  { id: 'magia', label: 'Realismo mágico', eyebrow: 'Realismo mágico', intro: 'Donde la niebla, las estrellas y la sierra parecen escritas por García Márquez.', filterable: false },
  { id: 'todos', label: 'Todos', eyebrow: 'Atractivos turísticos', intro: 'Los lugares que no te puedes perder en Manaure, Balcón del Cesar.', filterable: true },
];

/**
 * Atractivos: una sola sección con pestañas Aventura · Vallenato · Realismo mágico · Todos.
 * Aventura = ServiciosDeportivos · Realismo mágico = LugaresRealismoMagico · Vallenato = filas Seccion=Vallenato + atractivos con /vallenat|…/ ·
 * Todos = resto de AtractivosTuristicos (no se pierde contenido). Pestaña sin items: se oculta.
 */
export default function Atractivos({ onOpen }) {
  const aventura = useSection('ServiciosDeportivos'), magia = useSection('LugaresRealismoMagico');
  const atr = useSection('AtractivosTuristicos'), vall = useSection('Vallenato');
  const items = useMemo(() => ({
    aventura, magia,
    vallenato: [...vall, ...atr.filter(isVallenato)],
    todos: atr.filter((it) => !isVallenato(it)),
  }), [aventura, magia, atr, vall]);
  const tabs = TABS.filter((t) => items[t.id].length).map((t) => ({ ...t, count: items[t.id].length }));
  const [tab, setTab] = useState(() => ANCHOR_TAB[location.hash.slice(1)] ?? null);
  const cur = tabs.find((t) => t.id === tab) ?? tabs[0];

  // Buscador / scrollToEl / anclas viejas: abrir la pestaña que contiene el item o la que indica el ancla
  useEffect(() => {
    const f = (e) => {
      const { anchor, tab: t, itemId } = e.detail ?? {};
      const byItem = itemId && Object.keys(items).find((k) => items[k].some((x) => x.id === itemId));
      const next = byItem || t || ANCHOR_TAB[anchor];
      if (next && (anchor === 'atractivos' || ANCHOR_TAB[anchor])) setTab(next);
    };
    window.addEventListener('dti:reveal', f); return () => window.removeEventListener('dti:reveal', f);
  }, [items]);

  if (!cur) return null;
  return (
    <section id="atractivos" aria-labelledby="atractivos-t" className="mx-auto max-w-7xl scroll-mt-24 px-4 py-14 sm:px-6 md:py-20 lg:px-8">
      <span id="deportes" className="block scroll-mt-24" aria-hidden="true" />
      <span id="magia" className="block scroll-mt-24" aria-hidden="true" />
      <header className="max-w-3xl">
        <p className="hud-label t-accent">Atractivos · {cur.eyebrow}</p>
        <h2 id="atractivos-t" className="mt-3 font-display text-[2.4rem] font-bold leading-[1.02] tracking-tight t-main sm:text-6xl">Atractivos turísticos de Manaure</h2>
        <p className="mt-4 max-w-2xl text-lg leading-relaxed t-muted">{cur.intro}</p>
      </header>
      {tabs.length > 1 && <SegmentedTabs tabs={tabs} value={cur.id} onChange={setTab} idBase="atractivos" label="Tipo de atractivo" className="mt-8" />}
      <CatalogSection key={cur.id} id={`atractivos-panel-${cur.id}`} headless onOpen={onOpen} items={items[cur.id]} filterable={cur.filterable}
        panelProps={tabs.length > 1 ? { role: 'tabpanel', 'aria-labelledby': `atractivos-tab-${cur.id}` } : undefined} />
    </section>
  );
}
