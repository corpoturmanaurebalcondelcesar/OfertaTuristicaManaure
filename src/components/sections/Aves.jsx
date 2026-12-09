import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useReducedMotion } from 'framer-motion';
import { Home, Minus, Pause, Play, Plus } from 'lucide-react';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useSection } from '../../lib/sheets';
import { createAvesScene } from '../../lib/avesScene';
import { PISOS_AVES, PISO, UICN } from '../../lib/aves';
import AveDrawer from '../ui/AveDrawer';
import SmartImg from '../ui/SmartImg';
import SheetStatus from '../ui/SheetStatus';
import { PRIORITY, useAmbientClaim } from '../../hooks/useAmbientPalette';
import { scrollToEl } from '../../lib/smoothScroll';
import { subscribeTheme } from '../../lib/theme';
import { AudioChip } from '../media/AudioBirdPlayer';
import { SceneCard, useSceneCard } from '../ui/SceneCard';
import '../../lib/lenis'; // registra ScrollTrigger (sincronizado con Lenis)

const mq = (q) => typeof window !== 'undefined' && window.matchMedia?.(q).matches;
function useMedia(q) {
  const [m, setM] = useState(() => mq(q));
  useEffect(() => { const l = window.matchMedia(q), f = () => setM(l.matches); f(); l.addEventListener?.('change', f); return () => l.removeEventListener?.('change', f); }, [q]);
  return m;
}
const UICN_ORDER = ['CR', 'EN', 'VU', 'NT', 'LC', 'DD'];

/**
 * Aviturismo 3D: montaña del Perijá por pisos altitudinales con un punto de avistamiento por especie (pestaña "Aves" del Sheet).
 * Filtros por piso, conservación (UICN) y familia (si la hoja trae esas columnas); selector rápido de especies; ficha con foto, datos y canto.
 */
export default function Aves({ onOpen }) {
  const reduce = useReducedMotion();
  const aves = useSection('Aves');
  const isMobile = useMedia('(max-width: 767px)');
  const canvas = useRef(null), overlay = useRef(null), api = useRef(null), section = useRef(null), rail = useRef(null), stageRef = useRef(null);
  const [ready, setReady] = useState(false), [failed, setFailed] = useState(false), [started, setStarted] = useState(false);
  const card = useSceneCard(api);
  const [piso, setPiso] = useState('all'), [uicn, setUicn] = useState('all'), [familia, setFamilia] = useState('all');
  const [sel, setSel] = useState(null), [auto, setAuto] = useState(!reduce);

  const pisos = useMemo(() => PISOS_AVES.filter((p) => aves.some((a) => a.piso === p.id)), [aves]);
  const uicns = useMemo(() => UICN_ORDER.filter((c) => aves.some((a) => a.uicn === c)), [aves]);
  const familias = useMemo(() => [...new Set(aves.map((a) => a.family).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es')), [aves]);
  const visibles = useMemo(() => aves.filter((a) => (piso === 'all' || a.piso === piso) && (uicn === 'all' || a.uicn === uicn) && (familia === 'all' || a.family === familia)), [aves, piso, uicn, familia]);
  const selAve = useMemo(() => aves.find((a) => a.id === sel) ?? null, [aves, sel]);
  const filtering = piso !== 'all' || uicn !== 'all' || familia !== 'all';
  useAmbientClaim('aves:sel', selAve?.cover, PRIORITY.hover, !!selAve?.cover);

  // Motor 3D: se crea una vez y se libera por completo al desmontar (geometrías, materiales, texturas, contexto WebGL).
  const cb = useRef({});
  cb.current = {
    pick: (id) => { card.close(); setSel(id); setStarted(true); api.current?.focusBird(id); },
    // Táctil: tap → tarjeta (foto, canto, ver ficha). Escritorio: hover → tarjeta; clic → ficha completa.
    tap: (id) => { setStarted(true); if (mq('(pointer: coarse)')) card.show(id, true); else cb.current.pick(id); },
    hover: (id) => (id ? card.show(id) : card.hideSoon()),
  };
  useEffect(() => {
    let s;
    try {
      s = createAvesScene(canvas.current, {
        reduced: !!reduce, isMobile: mq('(max-width: 767px)') || mq('(pointer: coarse)'), coarse: mq('(pointer: coarse)'), font: getComputedStyle(document.body).fontFamily,
        onHover: (id) => cb.current.hover(id), onPick: (id) => cb.current.tap(id), onEmpty: () => card.close(), onCamera: () => card.place(), overlay: overlay.current,
      });
      api.current = s; s.syncTheme(); setReady(true);
    } catch (e) { console.warn('[Aves] WebGL no disponible', e); setFailed(true); }
    return () => { s?.dispose(); api.current = null; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Datos en vivo → puntos de avistamiento (solo se reconstruye si cambian especies, piso o foto)
  const sig = aves.map((a) => `${a.id}:${a.piso}:${a.alt?.min ?? ''}:${a.uicn}:${a.cover?.url ?? ''}`).join('|');
  useEffect(() => { if (ready) api.current?.setBirds(aves); }, [ready, sig]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { api.current?.setReduced(!!reduce); }, [reduce]);
  useEffect(() => subscribeTheme(() => setTimeout(() => api.current?.syncTheme(), 950)), []); // bruma acorde al tema tras la transición de paleta
  useEffect(() => { api.current?.setAutoRotate(auto && !reduce); }, [auto, reduce]);
  useEffect(() => { if (sel && !aves.some((a) => a.id === sel)) setSel(null); }, [aves, sel]); // especie retirada de la hoja

  // Filtros → atenuar/encuadrar. Solo un cambio de filtro mueve la cámara (no la llegada de datos nuevos).
  const lastFilter = useRef('all|all|all');
  useEffect(() => {
    if (!ready) return;
    api.current?.setFocus(filtering ? new Set(visibles.map((a) => a.id)) : null);
    const key = `${piso}|${uicn}|${familia}`;
    if (key === lastFilter.current) return;
    lastFilter.current = key; setStarted(true); card.close();
    // Solo piso: la cámara recorre la ladera hasta esa franja (valle → páramo). Otros filtros: encuadre de las especies.
    if (piso !== 'all' && uicn === 'all' && familia === 'all') api.current?.pisoCam(piso);
    else filtering ? api.current?.frameBirds(visibles.map((a) => a.id)) : api.current?.home();
  }, [piso, uicn, familia, ready, sig]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { api.current?.setSelected(sel); api.current?.setSheet(!!sel); }, [sel]);
  useEffect(() => { // el chip de la especie activa queda a la vista en el selector rápido
    if (!sel || !rail.current) return;
    rail.current.querySelector(`[data-ave="${CSS.escape(sel)}"]`)?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: reduce ? 'auto' : 'smooth' });
  }, [sel, reduce]);

  // Entrada: descenso desde el aire hacia la montaña, una sola vez, al entrar en pantalla (ScrollTrigger + Lenis)
  useEffect(() => {
    if (!ready || !stageRef.current) return;
    const st = ScrollTrigger.create({ trigger: stageRef.current, start: 'top 70%', once: true, onEnter: () => { if (!startedRef.current) { setStarted(true); api.current?.descend(); } } });
    return () => st.kill();
  }, [ready]);

  // Buscador → seleccionar especie
  useEffect(() => {
    const f = (e) => {
      const id = e.detail; setPiso('all'); setUicn('all'); setFamilia('all'); setSel(id); setStarted(true);
      scrollToEl(section.current);
      setTimeout(() => api.current?.focusBird(id), reduce ? 0 : 600);
    };
    window.addEventListener('aves:select', f); return () => window.removeEventListener('aves:select', f);
  }, [reduce]);

  const startedRef = useRef(started); startedRef.current = started;
  const select = (id) => { card.close(); setSel(id); setStarted(true); api.current?.focusBird(id); };
  const close = useCallback(() => { setSel(null); filtering ? api.current?.frameBirds(visibles.map((a) => a.id)) : api.current?.home(); }, [filtering, visibles]);
  const cardAve = card.card && aves.find((a) => a.id === card.card.id);
  const ctl = 'glass-chip ring-focus tap grid place-items-center rounded-full t-main transition hover:brightness-125';
  const chip = (on) => `ring-focus tap shrink-0 rounded-full px-4 text-sm font-semibold transition ${on ? 'bg-accent' : 'glass-chip t-main hover:brightness-125'}`;

  return (
    <section ref={section} id="aves" aria-labelledby="aves-t" className="relative mx-auto max-w-7xl scroll-mt-24 px-3 py-14 sm:px-6 md:py-20 lg:px-8">
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4 px-1">
        <div className="max-w-3xl">
          <p className="hud-label t-accent">Aviturismo · Serranía del Perijá</p>
          <h2 id="aves-t" className="mt-3 font-display text-[2.4rem] font-bold leading-[1.02] tracking-tight t-main sm:text-6xl">El catálogo alado de la Serranía</h2>
          <p className="mt-4 text-base leading-relaxed t-muted sm:text-lg">
            {aves.length} especies ubicadas en su piso altitudinal, del valle al páramo. Gira la montaña, toca un punto de avistamiento y escucha su canto.
          </p>
        </div>
        <SheetStatus compact />
      </header>

      {/* Filtros (solo los que la hoja permite) */}
      <div className="flex flex-col gap-2.5 md:flex-row md:flex-wrap md:items-center">
        <nav aria-label="Piso térmico" className="no-scrollbar snap-chips -mx-3 flex gap-2 overflow-x-auto px-3 md:mx-0 md:px-0">
          <button type="button" onClick={() => setPiso('all')} aria-pressed={piso === 'all'} className={chip(piso === 'all')}>Todos los pisos</button>
          {pisos.map((p) => (
            <button key={p.id} type="button" onClick={() => setPiso(p.id)} aria-pressed={piso === p.id} className={chip(piso === p.id)}>
              <span className="mr-1.5 inline-block h-2 w-2 rounded-full align-middle" style={{ background: p.color }} aria-hidden="true" />{p.label}
            </button>
          ))}
        </nav>
        <div className="flex flex-wrap gap-2 md:ml-auto">
          {uicns.length > 1 && (
            <label className="glass-chip tap inline-flex items-center gap-2 rounded-full pl-4 pr-2 text-sm t-main">
              <span className="t-muted">Conservación</span>
              <select value={uicn} onChange={(e) => setUicn(e.target.value)} className="tap bg-transparent font-semibold t-main outline-none">
                <option value="all" className="text-black">Todas</option>
                {uicns.map((c) => <option key={c} value={c} className="text-black">{c} · {UICN[c].label}</option>)}
              </select>
            </label>
          )}
          {familias.length > 1 && (
            <label className="glass-chip tap inline-flex items-center gap-2 rounded-full pl-4 pr-2 text-sm t-main">
              <span className="t-muted">Familia</span>
              <select value={familia} onChange={(e) => setFamilia(e.target.value)} className="tap max-w-[11rem] bg-transparent font-semibold t-main outline-none">
                <option value="all" className="text-black">Todas</option>
                {familias.map((f) => <option key={f} value={f} className="text-black">{f}</option>)}
              </select>
            </label>
          )}
        </div>
      </div>

      <div className="relative mt-3">
        <div ref={stageRef} className="glass-strong scene-stage relative h-[min(80svh,780px)] min-h-[460px] overflow-hidden rounded-[2rem]">
          <canvas ref={canvas} tabIndex={0} role="img" aria-label="Montaña 3D de aviturismo de la Serranía del Perijá. Desliza horizontalmente para girar; toca un punto para ver la especie. Teclado: flechas, más, menos y cero."
            className="absolute inset-0 h-full w-full outline-none" />
          {/* Fotos externas que no admiten CORS (no pueden ir como textura WebGL): las sincroniza la escena sobre cada burbuja */}
          <div ref={overlay} aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden" />

          {/* Escala de pisos altitudinales */}
          {!failed && (
            <ol className="pointer-events-none absolute left-3 top-3 hidden flex-col-reverse gap-1.5 sm:flex" aria-label="Pisos altitudinales">
              {PISOS_AVES.map((p) => (
                <li key={p.id} className={`glass-chip flex items-center gap-2 rounded-full px-3 py-1.5 text-xs transition-opacity ${piso === 'all' || piso === p.id ? 'opacity-100' : 'opacity-40'}`}>
                  <span className="h-2.5 w-2.5 rounded-full" style={{ background: p.color }} aria-hidden="true" />
                  <span className="font-semibold t-main">{p.label}</span><span className="hidden t-muted lg:inline">{p.sub}</span>
                </li>
              ))}
            </ol>
          )}

          {/* Controles (≥ 44 px) */}
          {!failed && (
            <div className="absolute right-3 top-3 flex flex-col gap-2">
              {[[Plus, 'Acercar', () => api.current?.zoom(0.78)], [Minus, 'Alejar', () => api.current?.zoom(1.28)], [Home, 'Vista general', () => api.current?.home()]].map(([I, l, f]) => (
                <button key={l} type="button" onClick={() => { setStarted(true); f(); }} aria-label={l} title={l} className={ctl}><I size={19} aria-hidden="true" /></button>
              ))}
              {!reduce && <button type="button" onClick={() => setAuto((v) => !v)} aria-pressed={auto} aria-label={auto ? 'Detener giro automático' : 'Activar giro automático'} title={auto ? 'Detener giro' : 'Girar'} className={ctl}>{auto ? <Pause size={18} aria-hidden="true" /> : <Play size={18} aria-hidden="true" />}</button>}
            </div>
          )}

          {/* Tarjeta flotante del ave: foto existente, canto y acceso a la ficha */}
          <SceneCard ref={card.ref} label={cardAve ? `Especie: ${cardAve.title}` : 'Especie'} onClose={card.close} onPointerEnter={card.keep} onPointerLeave={() => !card.card?.pinned && card.hideSoon()}>
            {cardAve && (
              <>
                <div className="flex items-center gap-3">
                  <SmartImg media={cardAve.cover} fallback={cardAve} alt="" className="h-14 w-14 shrink-0 rounded-xl object-cover" />
                  <div className="min-w-0">
                    <p className="font-display text-lg font-bold leading-tight t-main">{cardAve.title}</p>
                    {cardAve.scientific && <p className="truncate text-xs italic t-accent">{cardAve.scientific}</p>}
                    <p className="text-xs t-muted">{PISO[cardAve.piso]?.label}{cardAve.uicn ? ` · ${cardAve.uicn}` : ''}</p>
                  </div>
                </div>
                {cardAve.audio && <AudioChip audio={cardAve.audio} title={cardAve.title} className="mt-2" />}
                <button type="button" onClick={() => cb.current.pick(cardAve.id)} className="ring-focus tap mt-1 w-full rounded-full text-sm font-semibold t-accent underline-offset-4 hover:underline">Ver ficha completa</button>
              </>
            )}
          </SceneCard>

          {/* Selector rápido de especies (HUD inferior) */}
          {!failed && (
            <ul ref={rail} aria-label="Especies" className="no-scrollbar snap-chips absolute inset-x-0 bottom-3 z-10 flex gap-2 overflow-x-auto px-3">
              {visibles.map((a) => (
                <li key={a.id}>
                  <button type="button" data-ave={a.id} onClick={() => select(a.id)} aria-pressed={sel === a.id} aria-label={`${a.title}${a.scientific ? `, ${a.scientific}` : ''}`}
                    className={`ring-focus flex min-h-[48px] items-center gap-2 rounded-full py-1 pl-1 pr-3.5 text-left text-sm transition ${sel === a.id ? 'bg-accent' : 'glass-chip t-main hover:brightness-125'}`}>
                    <SmartImg media={a.cover} fallback={a} alt="" className="h-10 w-10 shrink-0 rounded-full object-cover" />
                    <span className="max-w-[10rem] truncate font-semibold">{a.title}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}

          {/* Sin WebGL: lista accesible equivalente */}
          {failed && (
            <ul className="absolute inset-0 grid auto-rows-min gap-2 overflow-y-auto p-4 sm:grid-cols-2 lg:grid-cols-3">
              {visibles.map((a) => (
                <li key={a.id}>
                  <button type="button" onClick={() => setSel(a.id)} className="glass-chip ring-focus flex w-full items-center gap-3 rounded-2xl p-2 text-left">
                    <SmartImg media={a.cover} fallback={a} alt="" className="h-16 w-16 shrink-0 rounded-xl object-cover" />
                    <span className="min-w-0"><span className="block font-display text-lg font-bold t-main">{a.title}</span><span className="block truncate text-sm italic t-accent">{a.scientific}</span></span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <AveDrawer ave={selAve} onClose={close} onGallery={onOpen} placement={isMobile ? 'fixed' : 'absolute'} />
      </div>
    </section>
  );
}
