import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useReducedMotion } from 'framer-motion';
import { ChevronDown, Compass, Home, Layers, List, LocateFixed, Map as MapIcon, Maximize2, Minimize2, Minus, Plus, Hand } from 'lucide-react';
import useDTIData from '../../hooks/useDTIData';
import { createDtiScene } from '../../lib/dtiScene';
import { CATS, VOCATION, ZONES, ZONE_FILTERS } from '../../lib/zonas';
import TerritorioDrawer from '../ui/TerritorioDrawer';
import IndicadoresDTI from '../ui/IndicadoresDTI';
import CanalesDTI from '../ui/CanalesDTI';
import SmartImg from '../ui/SmartImg';
import SheetStatus from '../ui/SheetStatus';
import { scrollToEl } from '../../lib/smoothScroll';
import { subscribeTheme } from '../../lib/theme';
import { morph } from '../../lib/viewTransitions';
import { inkFor } from '../../lib/palette';
import useTheme from '../../hooks/useTheme';
import { PRIORITY, useAmbientClaim } from '../../hooks/useAmbientPalette';
import GlobeIntro from '../ui/GlobeIntro';
import { SceneCard, useSceneCard } from '../ui/SceneCard';

const INTRO_KEY = 'dti:intro-territorio'; // sessionStorage: intro espacial ya vista en esta sesión
const introSeen = () => { try { return sessionStorage.getItem(INTRO_KEY) === '1'; } catch { return false; } };
const markIntro = () => { try { sessionStorage.setItem(INTRO_KEY, '1'); } catch { /* modo privado */ } };

const mq = (q) => typeof window !== 'undefined' && window.matchMedia?.(q).matches;
function useMedia(q) {
  const [m, setM] = useState(() => mq(q));
  useEffect(() => { const l = window.matchMedia(q), f = () => setM(l.matches); f(); l.addEventListener?.('change', f); return () => l.removeEventListener?.('change', f); }, [q]);
  return m;
}
const desde = (op) => { const p = op.productos.map((x) => x.precio).filter(Boolean); return p.length ? `Desde ${new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(Math.min(...p))}` : ''; };

function CategoryBar({ cat, setCat, className = '' }) {
  return (
    <nav aria-label="Categorías turísticas" className={`no-scrollbar snap-chips flex gap-2 overflow-x-auto ${className}`}>
      {CATS.map((c) => (
        <button key={c.id} type="button" onClick={() => setCat(c.id)} aria-pressed={cat === c.id}
          className={`ring-focus tap shrink-0 rounded-full px-4 text-sm font-semibold transition ${cat === c.id ? 'bg-accent shadow-lg' : 'glass-chip t-main hover:brightness-125'}`}>
          <span aria-hidden="true">{c.emoji} </span>{c.label}
        </button>
      ))}
    </nav>
  );
}

function OperatorCard({ op, onSelect }) {
  const v = VOCATION[op.vocacion] ?? VOCATION.ecoturismo_guianza, price = desde(op), { theme } = useTheme();
  return (
    <li className="glass flex flex-col overflow-hidden rounded-3xl">
      <button type="button" onClick={() => onSelect(op.id)} className="ring-focus flex gap-3 p-3 text-left">
        <span data-vt={`tl:${op.id}`} className="block h-24 w-24 shrink-0 overflow-hidden rounded-2xl sm:h-28 sm:w-28"><SmartImg media={op.cover} fallback={op} alt="" className="h-full w-full object-cover" /></span>
        <span className="min-w-0 flex-1 py-0.5">
          <span className="text-xs font-semibold" style={{ color: inkFor(v.color, theme) }}><span aria-hidden="true">{v.emoji} </span>{v.label}</span>
          <span className="mt-0.5 block font-display text-xl font-bold leading-tight t-main">{op.title}</span>
          <span className="mt-1 block truncate text-sm t-muted">{ZONES[op.zona]?.label}{op.location ? ` · ${op.location}` : ''}</span>
          <span className="mt-1 block text-sm t-muted">{op.productos.length ? `${op.productos.length} experiencia${op.productos.length > 1 ? 's' : ''}` : 'Consultar experiencias'}{price && <strong className="t-accent"> · {price}</strong>}</span>
        </span>
      </button>
      <CanalesDTI op={op} size="sm" className="mt-auto px-3 pb-3" />
    </li>
  );
}

export default function TerritorioDTI({ onOpen }) {
  const reduce = useReducedMotion();
  const { operators, stats } = useDTIData();
  const isMobile = useMedia('(max-width: 767px)'), coarse = useMedia('(pointer: coarse)');
  const canvas = useRef(null), api = useRef(null), compass = useRef(null), stage = useRef(null), section = useRef(null);
  const [view, setView] = useState('mapa'), [zone, setZone] = useState('all'), [cat, setCat] = useState('all'), [voc, setVoc] = useState('all');
  const [sel, setSel] = useState(null), [explore, setExplore] = useState(false), [started, setStarted] = useState(false);
  const [failed, setFailed] = useState(false), [ready, setReady] = useState(false), [touched, setTouched] = useState(false);
  const [legend, setLegend] = useState(() => !mq('(max-width: 767px)'));
  // Intro espacial: 'globe' (planeta) → 'fading' (fundido cruzado al mapa) → 'done'. Segunda visita de la sesión: directo al mapa.
  const [intro, setIntro] = useState(() => (introSeen() ? 'done' : 'globe'));
  const introRef = useRef(intro); introRef.current = intro;
  const card = useSceneCard(api);

  const filtering = cat !== 'all' || zone !== 'all' || voc !== 'all';
  const visibleOps = useMemo(() => operators.filter((o) => (cat === 'all' || o.cats.includes(cat)) && (zone === 'all' || o.zona === zone) && (voc === 'all' || o.vocacion === voc)), [operators, cat, zone, voc]);
  const vocs = useMemo(() => Object.entries(VOCATION).map(([id, v]) => ({ id, ...v, n: operators.filter((o) => o.vocacion === id).length })).filter((v) => v.n), [operators]);
  const selOp = useMemo(() => operators.find((o) => o.id === sel) ?? null, [operators, sel]);
  useAmbientClaim('dti:sel', selOp?.cover, PRIORITY.hover, !!selOp?.cover);

  // Motor 3D: se crea una vez; se libera completo al desmontar.
  const cb = useRef({});
  cb.current = {
    pick: (id) => { card.close(); setSel(id); setTouched(true); setStarted(true); if (mq('(max-width: 767px)')) setExplore(true); api.current?.focusNode(id); },
    // Táctil: el tap muestra la tarjeta flotante (WhatsApp/Instagram/Ver ficha); en escritorio el clic abre la ficha como siempre.
    tap: (id) => { setTouched(true); setStarted(true); if (mq('(pointer: coarse)')) card.show(id, true); else cb.current.pick(id); },
    hover: (id) => (id ? card.show(id) : card.hideSoon()),
  };
  useEffect(() => {
    let s;
    try {
      s = createDtiScene(canvas.current, {
        reduced: !!reduce, isMobile: mq('(max-width: 767px)') || mq('(pointer: coarse)'), coarse: mq('(pointer: coarse)'), font: getComputedStyle(document.body).fontFamily,
        onHover: (id) => cb.current.hover(id), onPick: (id) => cb.current.tap(id), onEmpty: () => card.close(),
        onCamera: (th) => { if (compass.current) compass.current.style.transform = `rotate(${-th}rad)`; card.place(); },
      });
      api.current = s; s.syncTheme(); setReady(true);
    } catch (e) { console.warn('[TerritorioDTI] WebGL no disponible', e); setFailed(true); setView('lista'); setIntro('done'); }
    return () => { s?.dispose(); api.current = null; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const sig = operators.map((o) => `${o.id}:${o.vocacion}:${o.zona}`).join('|');
  useEffect(() => { if (ready) api.current?.setOperators(operators); }, [ready, sig]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { api.current?.setReduced(!!reduce); }, [reduce]);
  useEffect(() => subscribeTheme(() => setTimeout(() => api.current?.syncTheme(), 950)), []);
  // Mientras el globo cubre el mapa, el territorio no dibuja (un solo contexto WebGL activo en móviles).
  useEffect(() => { api.current?.setPaused(intro === 'globe'); }, [intro, ready]);
  // Fundido cruzado globo → mapa (0,8 s, ver .globe-intro): al terminar se desmonta el globo y se libera su WebGL.
  useEffect(() => { if (intro !== 'fading') return; const t = setTimeout(() => setIntro('done'), 850); return () => clearTimeout(t); }, [intro]);
  // Segunda visita: mini-aterrizaje de 1 s la primera vez que el mapa entra en pantalla.
  useEffect(() => {
    if (!ready || intro !== 'done' || started || !stage.current) return;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return; io.disconnect(); setStarted(true);
      if (!reduce) { api.current?.aerial(0); api.current?.home(1); }
    }, { threshold: 0.35 });
    io.observe(stage.current); return () => io.disconnect();
  }, [ready, intro]); // eslint-disable-line react-hooks/exhaustive-deps

  /** Fin del aterrizaje: el mapa arranca en vista aérea y baja a la vista 3D mientras el globo se funde. */
  const landed = useCallback(() => {
    markIntro(); setStarted(true);
    api.current?.setPaused(false); api.current?.aerial(0); api.current?.home(reduce ? 0 : 2.2);
    setIntro(reduce ? 'done' : 'fading');
  }, [reduce]);
  const skipIntro = useCallback(() => {
    if (introRef.current === 'done') return;
    markIntro(); setStarted(true); setIntro('done'); api.current?.setPaused(false); api.current?.home(reduce ? 0 : 0.8);
  }, [reduce]);

  // Filtros → foco/brillo + encuadre GSAP
  const first = useRef(true);
  useEffect(() => {
    if (!ready) return;
    api.current?.setFocus({ ids: filtering ? new Set(visibleOps.map((o) => o.id)) : null, boost: cat !== 'all' || voc !== 'all' });
    if (first.current) { first.current = false; return; }
    if (view === 'mapa') { setStarted(true); filtering ? api.current?.frameNodes(visibleOps.map((o) => o.id)) : api.current?.home(); }
  }, [cat, zone, voc, ready, sig]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { api.current?.setSelected(sel); api.current?.setSheet(!!sel && view === 'mapa'); }, [sel, view]);

  // Modo Explorar (pantalla completa): bloquea el scroll de la página y habilita giro libre + pinch; Atrás (Android) lo cierra.
  useEffect(() => {
    api.current?.setExplore(explore);
    if (!explore) return;
    const html = document.documentElement, prev = html.style.overflow; html.style.overflow = 'hidden';
    history.pushState({ dtiExplore: true }, '');
    const pop = () => setExplore(false), key = (e) => { if (e.key === 'Escape' && !document.querySelector('.dti-panel[data-open="true"]')) setExplore(false); };
    window.addEventListener('popstate', pop); window.addEventListener('keydown', key);
    return () => { html.style.overflow = prev; window.removeEventListener('popstate', pop); window.removeEventListener('keydown', key); if (history.state?.dtiExplore) history.back(); };
  }, [explore]);
  // Buscador → ficha del oferente (mapa o lista). Si el globo está en pantalla, se salta la intro.
  useEffect(() => {
    const f = (e) => {
      const id = e.detail; skipIntro(); card.close(); setCat('all'); setZone('all'); setVoc('all'); setSel(id); setTouched(true);
      scrollToEl(section.current);
      if (view === 'mapa' && api.current) { setStarted(true); setTimeout(() => api.current?.focusNode(id), reduce ? 0 : 600); }
    };
    window.addEventListener('dti:select', f); return () => window.removeEventListener('dti:select', f);
  }, [view, reduce, skipIntro]); // eslint-disable-line react-hooks/exhaustive-deps
  // "Directorio" desde el Hero
  useEffect(() => { const f = (e) => { setView(e.detail === 'lista' ? 'lista' : 'mapa'); scrollToEl(section.current); }; window.addEventListener('dti:view', f); return () => window.removeEventListener('dti:view', f); }, [reduce]);

  const close = useCallback(() => { setSel(null); if (view === 'mapa') { filtering ? api.current?.frameNodes(visibleOps.map((o) => o.id)) : api.current?.home(); } }, [view, visibleOps, filtering]);
  const recenter = () => { setStarted(true); sel ? api.current?.focusNode(sel) : filtering ? api.current?.frameNodes(visibleOps.map((o) => o.id)) : api.current?.home(); };
  const selectFromList = (id) => morph(() => setSel(id), { from: `[data-vt="tl:${CSS.escape(id)}"]` });
  const cardOp = card.card && operators.find((o) => o.id === card.card.id);
  const ctl = 'glass-chip ring-focus tap grid place-items-center rounded-full t-main transition hover:brightness-125';
  const placement = !isMobile && view === 'mapa' && !explore ? 'absolute' : 'fixed';
  const { theme } = useTheme();

  return (
    <section ref={section} id="territorio" tabIndex={-1} aria-labelledby="territorio-h" className="relative scroll-mt-20 px-3 py-14 outline-none sm:px-6 md:py-20 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <header className="mb-6 max-w-3xl px-1">
          <p className="hud-label t-accent">Gemelo territorial · Destino Turístico Inteligente</p>
          <h2 id="territorio-h" className="mt-2 font-display text-[2.4rem] font-bold leading-[1.02] t-main sm:text-6xl">El mapa vivo de la Serranía del Perijá</h2>
          <p className="mt-3 text-base leading-relaxed t-muted sm:text-lg">Cada tótem es un oferente activo de Manaure, ubicado en su piso ecológico. Tócalo para ver sus experiencias y escribirle directo por WhatsApp.</p>
        </header>

        <SheetStatus compact className="mb-4" />
        <IndicadoresDTI stats={stats} />

        {/* Barra superior: vista, zona, totales */}
        <div className="mt-5 flex flex-wrap items-center gap-2">
          <div role="tablist" aria-label="Vista" className="glass-chip flex rounded-full p-1">
            {[['mapa', MapIcon, 'Mapa 3D'], ['lista', List, 'Lista rápida']].map(([v, I, l]) => (
              <button key={v} role="tab" type="button" aria-selected={view === v} disabled={v === 'mapa' && failed} onClick={() => setView(v)}
                className={`ring-focus tap inline-flex items-center gap-1.5 rounded-full px-4 text-sm font-semibold transition disabled:opacity-40 ${view === v ? 'bg-accent' : 't-main'}`}><I size={16} aria-hidden="true" />{l}</button>
            ))}
          </div>
          <label className="glass-chip tap inline-flex items-center gap-2 rounded-full pl-4 pr-2 text-sm t-main">
            <span className="sr-only">Zona territorial</span>
            <select value={zone} onChange={(e) => setZone(e.target.value)} className="tap bg-transparent pr-1 font-semibold t-main outline-none">
              {ZONE_FILTERS.map(([v, l]) => <option key={v} value={v} className="text-black">{l}</option>)}
            </select>
          </label>
          <p role="status" className="ml-auto inline-flex items-center gap-1.5 text-sm t-muted">
            <span><strong className="t-main">{stats.oferentes}</strong> oferentes · <strong className="t-main">{stats.experiencias}</strong> experiencias</span>
          </p>
        </div>

        <div className={`relative mt-3 ${view === 'mapa' ? '' : 'hidden'}`}>
          {/* Escenario 3D */}
          <div ref={stage} className={explore ? 'fixed inset-0 z-[60] h-[100dvh] w-full' : 'glass-strong scene-stage relative h-[min(78svh,760px)] min-h-[440px] overflow-hidden rounded-[2rem]'}
            style={explore ? { background: 'rgb(var(--amb-bg-rgb))' } : undefined}>
            <canvas ref={canvas} tabIndex={0} role="img" data-lenis-prevent={explore || undefined} aria-label="Mapa 3D de oferentes turísticos de Manaure. Desliza horizontalmente para girar; toca un tótem para ver su ficha. Teclado: flechas, más, menos y cero."
              className="absolute inset-0 h-full w-full outline-none" />
            {failed && <div className="absolute inset-0 grid place-items-center p-8 text-center t-muted">Este dispositivo no puede mostrar el mapa 3D. Usa la lista rápida.</div>}

            {/* Brújula */}
            <div className="glass-chip pointer-events-none absolute left-3 grid h-12 w-12 place-items-center rounded-full" style={{ top: explore ? 'max(0.75rem, env(safe-area-inset-top))' : '0.75rem' }} aria-hidden="true">
              <div id="cmp" ref={compass} className="relative grid place-items-center"><Compass size={24} className="t-accent" /><span className="absolute -top-3 text-[10px] font-bold t-main">N</span></div>
            </div>

            {/* Controles (≥44px) */}
            <div className="absolute right-3 flex flex-col gap-2" style={{ top: explore ? 'max(0.75rem, env(safe-area-inset-top))' : '0.75rem' }}>
              <button type="button" onClick={() => { setExplore((v) => !v); setStarted(true); }} aria-pressed={explore} aria-label={explore ? 'Salir de pantalla completa' : 'Explorar 3D en pantalla completa'} title={explore ? 'Salir' : 'Explorar 3D'} className={explore ? ctl : ctl.replace('glass-chip ', 'bg-accent ')}>{explore ? <Minimize2 size={19} aria-hidden="true" /> : <Maximize2 size={19} aria-hidden="true" />}</button>
              {[[Plus, 'Acercar', () => api.current?.zoom(0.78)], [Minus, 'Alejar', () => api.current?.zoom(1.28)], [LocateFixed, 'Recentrar', recenter], [Home, 'Vista inicial 3D', () => api.current?.home()], [Layers, 'Vista aérea 2D', () => api.current?.aerial()]].map(([I, l, f]) => (
                <button key={l} type="button" onClick={() => { setStarted(true); f(); }} aria-label={l} title={l} className={ctl}><I size={19} aria-hidden="true" /></button>
              ))}
            </div>

            {/* Leyenda de vocaciones (filtro) */}
            {!failed && vocs.length > 1 && (
              <div className={`absolute left-3 z-10 max-w-[calc(100%-5.5rem)] ${explore ? 'bottom-[calc(max(0.75rem,env(safe-area-inset-bottom))+3.5rem)]' : 'bottom-[4.25rem]'}`}>
                <button type="button" onClick={() => setLegend((v) => !v)} aria-expanded={legend} aria-controls="dti-leyenda" className="glass-chip ring-focus tap inline-flex items-center gap-1.5 rounded-full px-3.5 text-sm font-semibold t-main">
                  Leyenda{voc !== 'all' && <span className="h-2 w-2 rounded-full" style={{ background: VOCATION[voc]?.color }} aria-hidden="true" />}<ChevronDown size={15} className={`transition-transform ${legend ? 'rotate-180' : ''}`} aria-hidden="true" />
                </button>
                <ul id="dti-leyenda" hidden={!legend} aria-label="Vocaciones: toca para filtrar" className="glass-strong mt-2 space-y-0.5 rounded-2xl p-1.5">
                  {vocs.map((v) => (
                    <li key={v.id}>
                      <button type="button" aria-pressed={voc === v.id} onClick={() => { setVoc((x) => (x === v.id ? 'all' : v.id)); setSel(null); card.close(); }}
                        className={`ring-focus flex min-h-[40px] w-full items-center gap-2 rounded-xl px-2.5 text-left text-sm transition ${voc === v.id ? 'bg-[rgb(var(--amb-accent-rgb)/0.16)] t-main' : 't-muted hover:brightness-125'}`}>
                        <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: v.color, boxShadow: 'inset 0 0 0 1px rgb(0 0 0 / .25)' }} aria-hidden="true" />
                        <span className="min-w-0 flex-1 truncate font-medium" style={voc === v.id ? { color: inkFor(v.color, theme) } : undefined}><span aria-hidden="true">{v.emoji} </span>{v.label}</span>
                        <span className="font-mono text-xs tabular-nums">{v.n}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Tarjeta flotante del tótem (hover en escritorio, tap en táctil) */}
            <SceneCard ref={card.ref} label={cardOp ? `Oferente: ${cardOp.title}` : 'Oferente'} onClose={card.close} onPointerEnter={card.keep} onPointerLeave={() => !card.card?.pinned && card.hideSoon()}>
              {cardOp && (
                <>
                  <p className="text-xs font-semibold" style={{ color: inkFor((VOCATION[cardOp.vocacion] ?? VOCATION.ecoturismo_guianza).color, theme) }}><span aria-hidden="true">{VOCATION[cardOp.vocacion]?.emoji} </span>{VOCATION[cardOp.vocacion]?.label}</p>
                  <p className="mt-0.5 font-display text-xl font-bold leading-tight t-main">{cardOp.title}</p>
                  <p className="mt-0.5 truncate text-xs t-muted">{ZONES[cardOp.zona]?.label}{cardOp.location ? ` · ${cardOp.location}` : ''}</p>
                  <CanalesDTI op={cardOp} size="sm" className="mt-2.5" />
                  <button type="button" onClick={() => cb.current.pick(cardOp.id)} className="ring-focus tap mt-1.5 w-full rounded-full text-sm font-semibold t-accent underline-offset-4 hover:underline">Ver ficha completa</button>
                </>
              )}
            </SceneCard>

            {coarse && !explore && !touched && started && intro === 'done' && (
              <p className="glass-chip pointer-events-none absolute left-1/2 top-3 inline-flex -translate-x-1/2 items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-2 text-xs t-main"><Hand size={14} aria-hidden="true" />Desliza ↔ para girar · toca un tótem</p>
            )}

            {!failed && intro !== 'done' && view === 'mapa' && (
              <GlobeIntro reduced={!!reduce} isMobile={isMobile || coarse} fading={intro === 'fading'} onLanded={landed} onSkip={skipIntro} />
            )}

            <CategoryBar cat={cat} setCat={(c) => { setCat(c); setSel(null); card.close(); }} className={`absolute inset-x-0 z-10 px-3 ${explore ? 'bottom-safe' : 'bottom-3'}`} />
          </div>
          <TerritorioDrawer op={view === 'mapa' ? selOp : null} onClose={close} onGallery={onOpen} placement={placement} />
        </div>

        {/* Lista rápida */}
        {view === 'lista' && (
          <div className="mt-3">
            <CategoryBar cat={cat} setCat={setCat} className="-mx-3 px-3 pb-2 sm:mx-0 sm:px-0" />
            {visibleOps.length ? (
              <ul className="mt-3 grid gap-3 md:grid-cols-2 xl:grid-cols-3">{visibleOps.map((op) => <OperatorCard key={op.id} op={op} onSelect={selectFromList} />)}</ul>
            ) : <p className="mt-6 t-muted">No hay oferentes en esta combinación de zona y categoría.</p>}
            <TerritorioDrawer op={selOp} onClose={() => morph(() => setSel(null), { to: selOp && `[data-vt="tl:${CSS.escape(selOp.id)}"]` })} onGallery={onOpen} placement="fixed" />
          </div>
        )}
      </div>
    </section>
  );
}
