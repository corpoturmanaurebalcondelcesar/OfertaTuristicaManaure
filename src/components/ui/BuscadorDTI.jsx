import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, CornerDownLeft, MapPin, Search, X } from 'lucide-react';
import SmartImg from './SmartImg';
import useDTIData from '../../hooks/useDTIData';
import { INTENTS, QUICK, buildIndex, fold, search } from '../../lib/search';
import { SECTIONS } from '../../data/sections';
import { VOCATION } from '../../lib/zonas';
import { PRIORITY, useAmbientClaim } from '../../hooks/useAmbientPalette';

export const openSearch = (q = '') => window.dispatchEvent(new CustomEvent('dti:search', { detail: q }));
const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);

function Mark({ text, q }) {
  const terms = fold(q).split(/\s+/).filter((t) => t.length > 1);
  if (!terms.length) return text;
  const f = fold(text), marks = new Array(text.length).fill(false);
  terms.forEach((t) => { let i = f.indexOf(t); while (i >= 0) { for (let k = i; k < i + t.length; k++) marks[k] = true; i = f.indexOf(t, i + 1); } });
  const out = []; let buf = '', on = marks[0];
  [...text].forEach((ch, i) => { if (marks[i] !== on) { out.push(on ? <mark key={i} className="rounded bg-transparent t-accent">{buf}</mark> : buf); buf = ''; on = marks[i]; } buf += ch; });
  out.push(on ? <mark key="e" className="rounded bg-transparent t-accent">{buf}</mark> : buf);
  return out;
}

/** Paleta de búsqueda turística (Ctrl/⌘+K). `onPick(item)` decide a dónde llevar al visitante. */
export default function BuscadorDTI({ onPick }) {
  const reduce = useReducedMotion();
  const { items } = useDTIData();
  const index = useMemo(() => buildIndex(items), [items]);
  const [open, setOpen] = useState(false), [q, setQ] = useState(''), [intent, setIntent] = useState(null), [act, setAct] = useState(0);
  const input = useRef(null), list = useRef(null), lastFocus = useRef(null);
  const it = INTENTS.find((x) => x.id === intent);
  const results = useMemo(() => search(index, q, { filter: it?.filter, limit: 30 }), [index, q, it]);
  useEffect(() => setAct(0), [q, intent]);
  useAmbientClaim('search', results[act]?.it.cover, PRIORITY.modal, open && !!results[act]); // el fondo sigue al resultado activo

  useEffect(() => {
    const k = (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setOpen((v) => !v); } else if (e.key === '/' && !/input|textarea|select/i.test(document.activeElement?.tagName)) { e.preventDefault(); setOpen(true); } };
    const o = (e) => { setOpen(true); if (e.detail) setQ(e.detail); };
    window.addEventListener('keydown', k); window.addEventListener('dti:search', o);
    return () => { window.removeEventListener('keydown', k); window.removeEventListener('dti:search', o); };
  }, []);
  useEffect(() => {
    if (!open) { lastFocus.current?.focus?.({ preventScroll: true }); return; }
    lastFocus.current = document.activeElement;
    const html = document.documentElement, prev = html.style.overflow; html.style.overflow = 'hidden';
    const t = setTimeout(() => input.current?.focus(), 30);
    return () => { html.style.overflow = prev; clearTimeout(t); };
  }, [open]);
  useEffect(() => { list.current?.querySelector(`[data-i="${act}"]`)?.scrollIntoView({ block: 'nearest' }); }, [act]);

  const close = () => setOpen(false);
  const pick = (item) => { close(); setTimeout(() => onPick?.(item), reduce ? 0 : 180); };
  const onKey = (e) => {
    if (e.key === 'Escape') { e.preventDefault(); if (q || intent) { setQ(''); setIntent(null); } else close(); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); setAct((a) => Math.min(a + 1, results.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setAct((a) => Math.max(a - 1, 0)); }
    else if (e.key === 'Enter' && results[act]) { e.preventDefault(); pick(results[act].it); }
    else if (e.key === 'Backspace' && !q && intent) setIntent(null);
  };
  const empty = !q.trim() && !intent;

  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-[95] flex items-start justify-center px-3 pt-[max(0.75rem,env(safe-area-inset-top))] sm:px-6 sm:pt-[12vh]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: reduce ? 0 : 0.22 }}>
          <div aria-hidden="true" onClick={close} className="absolute inset-0" style={{ background: 'rgb(var(--amb-bg-rgb) / .55)', backdropFilter: 'blur(14px) saturate(1.3)', WebkitBackdropFilter: 'blur(14px) saturate(1.3)' }} />
          <motion.div role="dialog" aria-modal="true" aria-label="Buscar en Manaure" onKeyDown={onKey}
            className="glass-strong relative flex max-h-[min(80dvh,680px)] w-full max-w-2xl flex-col overflow-hidden rounded-[1.75rem]"
            style={{ boxShadow: '0 40px 120px -30px rgb(0 0 0 / .8), 0 0 0 1px rgb(var(--amb-accent-rgb) / .25)' }}
            initial={reduce ? { opacity: 0 } : { opacity: 0, y: -16, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={reduce ? { opacity: 0 } : { opacity: 0, y: -10, scale: 0.98 }} transition={{ type: 'spring', stiffness: 420, damping: 34 }}>
            {/* Entrada */}
            <div className="flex items-center gap-3 border-b border-white/10 px-4 py-3 sm:px-5">
              <Search size={20} className="shrink-0 t-accent" aria-hidden="true" />
              {it && <button type="button" onClick={() => setIntent(null)} className="bg-accent ring-focus inline-flex shrink-0 items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold" aria-label={`Quitar filtro ${it.label}`}>{it.emoji} {it.label}<X size={12} aria-hidden="true" /></button>}
              <input ref={input} value={q} onChange={(e) => setQ(e.target.value)} role="combobox" aria-expanded="true" aria-controls="dti-results" aria-activedescendant={results[act] ? `r-${act}` : undefined} aria-autocomplete="list"
                placeholder={it ? 'Afina la búsqueda…' : '¿Qué quieres vivir en Manaure?'} className="min-w-0 flex-1 bg-transparent py-1.5 text-base t-main outline-none placeholder:text-[rgb(var(--amb-muted-rgb))] sm:text-lg" autoComplete="off" spellCheck="false" enterKeyHint="search" />
              <button type="button" onClick={close} aria-label="Cerrar buscador" className="ring-focus tap grid shrink-0 place-items-center rounded-full t-muted hover:brightness-150 sm:hidden"><X size={20} aria-hidden="true" /></button>
              <kbd className="hidden shrink-0 rounded-md border border-white/15 px-1.5 py-0.5 font-mono text-[11px] t-muted sm:block">Esc</kbd>
            </div>

            <div ref={list} className="no-scrollbar min-h-0 flex-1 overflow-y-auto overscroll-contain p-3 sm:p-4">
              {empty && (
                <motion.div initial="h" animate="s" variants={{ s: { transition: { staggerChildren: reduce ? 0 : 0.04 } } }}>
                  <p className="hud-label px-1 t-muted">Explora por intención</p>
                  <ul className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {INTENTS.map((x) => (
                      <motion.li key={x.id} variants={{ h: { opacity: 0, y: 8 }, s: { opacity: 1, y: 0 } }}>
                        <button type="button" onClick={() => { setIntent(x.id); input.current?.focus(); }} className="glass-chip ring-focus flex w-full items-center gap-2.5 rounded-2xl px-3.5 py-3 text-left text-sm font-semibold t-main transition hover:-translate-y-0.5 hover:brightness-125">
                          <span className="text-xl" aria-hidden="true">{x.emoji}</span>{x.label}
                        </button>
                      </motion.li>
                    ))}
                  </ul>
                  <p className="hud-label mt-5 px-1 t-muted">Búsquedas populares</p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {QUICK.map((s) => <button key={s} type="button" onClick={() => setQ(s)} className="ring-focus rounded-full px-3 py-1.5 text-sm t-muted transition hover:brightness-150" style={{ background: 'rgb(255 255 255 / .06)' }}>{s}</button>)}
                  </div>
                </motion.div>
              )}

              {!empty && (
                results.length ? (
                  <ul id="dti-results" role="listbox" aria-label={`${results.length} resultados`} className="space-y-1">
                    {results.map(({ it: r }, i) => {
                      const v = VOCATION[r.vocacion], label = r.kind === 'oferente' ? (v?.label ?? 'Oferente') : (SECTIONS[r.section]?.label ?? r.category);
                      return (
                        <motion.li key={r.id} id={`r-${i}`} data-i={i} role="option" aria-selected={i === act} layout={!reduce}
                          initial={reduce ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.22, delay: reduce ? 0 : Math.min(i, 8) * 0.025 }}>
                          <button type="button" onClick={() => pick(r)} onMouseMove={() => setAct(i)} tabIndex={-1}
                            className="relative flex w-full items-center gap-3 rounded-2xl p-2 text-left transition-colors">
                            {i === act && <motion.span layoutId="search-active" className="absolute inset-0 rounded-2xl" style={{ background: 'rgb(var(--amb-accent-rgb) / .14)', boxShadow: 'inset 0 0 0 1px rgb(var(--amb-accent-rgb) / .35)' }} transition={{ type: 'spring', stiffness: 500, damping: 38 }} />}
                            <SmartImg media={r.cover} fallback={r} alt="" className="relative h-14 w-14 shrink-0 rounded-xl object-cover sm:h-16 sm:w-16" />
                            <span className="relative min-w-0 flex-1">
                              <span className="text-[11px] font-semibold uppercase tracking-wider t-accent">{label}</span>
                              <span className="block truncate font-display text-lg font-bold leading-tight t-main"><Mark text={r.title} q={q} /></span>
                              <span className="flex items-center gap-1 truncate text-sm t-muted">{r.location && <MapPin size={12} className="shrink-0" aria-hidden="true" />}{r.location || r.shortDescription}</span>
                            </span>
                            <span className="relative hidden shrink-0 t-muted sm:block">{i === act ? <CornerDownLeft size={16} aria-hidden="true" /> : <ArrowRight size={16} className="opacity-40" aria-hidden="true" />}</span>
                          </button>
                        </motion.li>
                      );
                    })}
                  </ul>
                ) : (
                  <div className="px-2 py-10 text-center">
                    <p className="font-display text-2xl font-bold t-main">Sin coincidencias</p>
                    <p className="mt-1 text-sm t-muted">Prueba con «aves», «dormir», «parapente» o explora por intención.</p>
                    <button type="button" onClick={() => { setQ(''); setIntent(null); }} className="glass-chip ring-focus mt-4 rounded-full px-4 py-2 text-sm font-semibold t-main">Ver sugerencias</button>
                  </div>
                )
              )}
            </div>
            <div className="hidden items-center justify-between border-t border-white/10 px-5 py-2.5 text-xs t-muted sm:flex">
              <span className="flex items-center gap-3"><span><kbd className="font-mono">↑↓</kbd> navegar</span><span><kbd className="font-mono">↵</kbd> abrir</span></span>
              <span><kbd className="font-mono">{isMac ? '⌘' : 'Ctrl'} K</kbd> buscar en cualquier momento</span>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
