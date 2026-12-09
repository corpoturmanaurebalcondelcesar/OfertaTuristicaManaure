import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { AlertTriangle, ArrowRight, MapPin, RefreshCw, RotateCcw, Send, Sparkles, X } from 'lucide-react';
import SmartImg from './SmartImg';
import useDTIData from '../../hooks/useDTIData';
import { INTENTS, QUICK, buildIndex, detectIntent, productoItem, search } from '../../lib/search';
import { SECTIONS } from '../../data/sections';
import { VOCATION } from '../../lib/zonas';
import { scrollToEl } from '../../lib/smoothScroll';

export const openSearch = (q = '') => window.dispatchEvent(new CustomEvent('dti:search', { detail: q }));
const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
const CHIPS = ['operadores', 'productos', 'aves', 'naturaleza', 'deportes', 'whatsapp'].map((id) => INTENTS.find((i) => i.id === id));
const WELCOME = { id: 'w', role: 'bot', text: '¡Hola! Soy tu guía del Destino Turístico Inteligente de Manaure. Pregúntame por operadores, planes, aves o qué hacer en la Serranía del Perijá.', chips: true };

const KIND = (r) => (r.kind === 'producto' ? 'producto' : r.kind === 'oferente' ? 'operador' : r.section === 'Aves' ? 'ave' : 'lugar');
const PLURAL = { producto: 'productos', operador: 'operadores', ave: 'aves', lugar: 'lugares' };
function summary(results, q, intent) {
  if (intent && !q) return `${intent.emoji} ${results.length === 1 ? 'Encontré 1 resultado' : `Encontré ${results.length} resultados`} en «${intent.label}»:`;
  const c = {}; results.forEach(({ it }) => { const k = KIND(it); c[k] = (c[k] ?? 0) + 1; });
  const parts = Object.entries(c).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${n} ${n === 1 ? k : PLURAL[k]}`);
  const list = parts.length > 1 ? `${parts.slice(0, -1).join(', ')} y ${parts.at(-1)}` : parts[0];
  return `Encontré ${list} para «${q}»${intent ? ` en ${intent.label.toLowerCase()}` : ''}:`;
}

function ResultCard({ r, onPick }) {
  const v = VOCATION[r.vocacion];
  const label = r.kind === 'producto' ? (r.category || 'Producto') : r.kind === 'oferente' ? (v?.label ?? 'Operador') : (SECTIONS[r.section]?.label ?? r.category);
  return (
    <button type="button" onClick={() => onPick(r)} className="glass-chip ring-focus group flex w-full items-center gap-3 rounded-2xl p-2 pr-3 text-left transition hover:brightness-125">
      <SmartImg media={r.cover} fallback={r} alt="" className="h-14 w-14 shrink-0 rounded-xl object-cover" />
      <span className="min-w-0 flex-1">
        <span className="text-[11px] font-semibold uppercase tracking-wider t-accent">{label}</span>
        <span className="block truncate font-display text-[17px] font-bold leading-tight t-main">{r.title}</span>
        <span className="flex items-center gap-1 truncate text-xs t-muted">
          {r.kind === 'producto' ? <>{r.narrativeTag}{r.tarifa && <strong className="ml-1 t-accent">· {r.tarifa}</strong>}</> : r.kind === 'ave' && r.scientific ? <em>{r.scientific}</em> : <>{r.location && <MapPin size={11} className="shrink-0" aria-hidden="true" />}{r.location || r.shortDescription}</>}
        </span>
      </span>
      <ArrowRight size={16} className="shrink-0 t-muted transition group-hover:translate-x-0.5" aria-hidden="true" />
    </button>
  );
}

function BotMsg({ m, onPick, onAsk, onRetry, reduce }) {
  const [more, setMore] = useState(false);
  const shown = more ? m.results : m.results?.slice(0, 5);
  return (
    <div className="flex items-start gap-2.5">
      <span className="bg-accent grid h-8 w-8 shrink-0 place-items-center rounded-full" aria-hidden="true"><Sparkles size={15} /></span>
      <div className="min-w-0 flex-1 space-y-2">
        {m.text && <p className="max-w-[95%] rounded-2xl rounded-tl-md px-3.5 py-2.5 text-[15px] leading-relaxed t-main" style={{ background: 'rgb(var(--amb-text-rgb) / .08)' }}>{m.text}</p>}
        {m.warn && (
          <p className="flex flex-wrap items-center gap-2 rounded-2xl px-3.5 py-2 text-sm t-muted" style={{ background: 'rgb(217 160 67 / .1)' }}>
            <AlertTriangle size={15} className="t-accent" aria-hidden="true" />{m.warn}
            <button type="button" onClick={onRetry} className="ring-focus inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold t-main" style={{ background: 'rgb(var(--amb-text-rgb) / .1)' }}><RefreshCw size={12} aria-hidden="true" />Reintentar</button>
          </p>
        )}
        {shown?.length > 0 && (
          <ul className="space-y-1.5">
            {shown.map(({ it }, i) => (
              <motion.li key={it.id} initial={reduce ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25, delay: reduce ? 0 : i * 0.05 }}><ResultCard r={it} onPick={onPick} /></motion.li>
            ))}
          </ul>
        )}
        {m.results?.length > 5 && <button type="button" onClick={() => setMore((v) => !v)} className="ring-focus rounded-full px-3 py-1.5 text-sm font-semibold t-accent">{more ? 'Ver menos' : `Ver los ${m.results.length} resultados`}</button>}
        {m.chips && (
          <div className="flex flex-wrap gap-1.5 pt-1">
            {(m.suggest ? QUICK.map((q) => ({ id: q, ask: q, emoji: '🔎' })) : CHIPS).map((c) => (
              <button key={c.id} type="button" onClick={() => onAsk(c.ask, c.id)} className="glass-chip ring-focus rounded-full px-3 py-2 text-sm font-semibold t-main transition hover:-translate-y-0.5 hover:brightness-125"><span aria-hidden="true">{c.emoji} </span>{c.ask}</button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/** Asistente turístico (buscador conversacional) sobre el catálogo vivo: Oferentes + ProductosOfrecidos + catálogo local. Ctrl/⌘+K. */
export default function BuscadorDTI({ onPick }) {
  const reduce = useReducedMotion();
  const { items, productos, loading, error, origin, refresh } = useDTIData();
  const index = useMemo(() => buildIndex([...items, ...productos.map(productoItem)]), [items, productos]);
  const [open, setOpen] = useState(false), [q, setQ] = useState(''), [msgs, setMsgs] = useState([WELCOME]), [typing, setTyping] = useState(false);
  const input = useRef(null), log = useRef(null), lastFocus = useRef(null), pending = useRef(null);
  const live = useRef({ index, loading, error, origin }); live.current = { index, loading, error, origin };

  useEffect(() => {
    const k = (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setOpen((v) => !v); } else if (e.key === '/' && !/input|textarea|select/i.test(document.activeElement?.tagName)) { e.preventDefault(); setOpen(true); } };
    const o = (e) => { setOpen(true); if (e.detail) setTimeout(() => ask(e.detail), 250); };
    window.addEventListener('keydown', k); window.addEventListener('dti:search', o);
    return () => { window.removeEventListener('keydown', k); window.removeEventListener('dti:search', o); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!open) { lastFocus.current?.focus?.({ preventScroll: true }); return; }
    lastFocus.current = document.activeElement;
    const html = document.documentElement, prev = html.style.overflow; html.style.overflow = 'hidden';
    const t = setTimeout(() => input.current?.focus(), 40);
    return () => { html.style.overflow = prev; clearTimeout(t); };
  }, [open]);
  useEffect(() => { const el = log.current; if (el) el.scrollTo({ top: el.scrollHeight, behavior: reduce ? 'auto' : 'smooth' }); }, [msgs, typing, reduce]);
  useEffect(() => () => clearTimeout(pending.current), []);
  // Teclado virtual (iOS/Android): el panel se ajusta al viewport visible para que el campo de texto no quede tapado
  const [vvh, setVvh] = useState(null);
  useEffect(() => {
    const vv = window.visualViewport; if (!open || !vv) return;
    const f = () => setVvh(window.innerWidth < 640 ? Math.round(vv.height) : null); f();
    vv.addEventListener('resize', f); vv.addEventListener('scroll', f);
    return () => { vv.removeEventListener('resize', f); vv.removeEventListener('scroll', f); };
  }, [open]);

  /** Responde con los datos vivos; si la hoja aún carga, espera hasta 4 s. */
  function answer(text, intentId) {
    const started = Date.now();
    const run = () => {
      const { index: ix, loading: ld, error: er, origin: or } = live.current;
      if (ld && or !== 'hoja' && Date.now() - started < 4000) { pending.current = setTimeout(run, 250); return; }
      const det = intentId ? { intent: INTENTS.find((i) => i.id === intentId), rest: '' } : detectIntent(text);
      const results = search(ix, det.rest, { filter: det.intent?.filter, limit: 60 });
      const warn = er && or !== 'hoja' ? 'No pude conectarme con la hoja de CORPTUR; te respondo con la última información guardada.' : '';
      const msg = results.length
        ? { role: 'bot', text: summary(results, det.rest, det.intent), results, warn }
        : { role: 'bot', text: `No encontré resultados para «${text}». Prueba con otra palabra o elige una de estas opciones:`, chips: true, suggest: true, warn };
      setTyping(false);
      setMsgs((m) => [...m.slice(-24), { id: `${Date.now()}b`, ...msg }]);
    };
    pending.current = setTimeout(run, reduce ? 0 : 450);
  }
  function ask(text, intentId) {
    const t = String(text ?? '').trim(); if (!t || typing) return;
    setMsgs((m) => [...m, { id: `${Date.now()}u`, role: 'user', text: t }]);
    setQ(''); setTyping(true); answer(t, intentId);
  }
  const close = () => setOpen(false);
  const pick = (r) => {
    close();
    const go = () => (r.kind === 'producto' ? (r.opId ? window.dispatchEvent(new CustomEvent('dti:select', { detail: r.opId })) : scrollToEl(document.getElementById('productos'))) : onPick?.(r));
    setTimeout(go, reduce ? 0 : 200);
  };
  const reset = () => { clearTimeout(pending.current); setTyping(false); setMsgs([WELCOME]); input.current?.focus(); };
  const syncing = loading && origin !== 'hoja';

  return (
    <AnimatePresence>
      {open && (
        <motion.div data-lenis-prevent className="fixed inset-0 z-[95] flex items-end justify-center sm:items-start sm:px-6 sm:pt-[8vh]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: reduce ? 0 : 0.22 }}>
          <div aria-hidden="true" onClick={close} className="absolute inset-0" style={{ background: 'rgb(var(--amb-bg-rgb) / .55)', backdropFilter: 'blur(14px) saturate(1.3)', WebkitBackdropFilter: 'blur(14px) saturate(1.3)' }} />
          <motion.div role="dialog" aria-modal="true" aria-label="Asistente turístico de Manaure" onKeyDown={(e) => e.key === 'Escape' && close()}
            className="glass-strong relative flex h-[88dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-[1.75rem] sm:h-[min(82dvh,720px)] sm:rounded-[1.75rem]"
            style={{ boxShadow: '0 40px 120px -30px rgb(0 0 0 / .8), 0 0 0 1px rgb(var(--amb-accent-rgb) / .25)', ...(vvh ? { height: Math.min(vvh * 0.94, window.innerHeight * 0.88), marginBottom: Math.max(0, window.innerHeight - vvh - (window.visualViewport?.offsetTop ?? 0)) } : null) }}
            initial={reduce ? { opacity: 0 } : { opacity: 0, y: 30, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={reduce ? { opacity: 0 } : { opacity: 0, y: 20, scale: 0.98 }} transition={{ type: 'spring', stiffness: 380, damping: 34 }}>
            <header className="flex items-center gap-3 border-b border-[rgb(var(--amb-text-rgb)/0.1)] px-4 py-3 sm:px-5">
              <span className="bg-accent grid h-10 w-10 shrink-0 place-items-center rounded-full" aria-hidden="true"><Sparkles size={18} /></span>
              <div className="min-w-0 flex-1">
                <p className="font-display text-xl font-bold leading-none t-main">Guía DTI Manaure</p>
                <p className="mt-1 flex items-center gap-1.5 text-xs t-muted">
                  <span className={`h-1.5 w-1.5 rounded-full ${syncing ? 'animate-pulse' : ''}`} style={{ background: error && origin !== 'hoja' ? '#e8825f' : 'rgb(var(--amb-accent-rgb))' }} aria-hidden="true" />
                  {syncing ? 'Consultando la hoja de CORPTUR…' : `${productos.length} productos · ${items.filter((i) => i.kind === 'oferente').length} operadores · catálogo del destino`}
                </p>
              </div>
              <button type="button" onClick={reset} aria-label="Nueva conversación" title="Nueva conversación" className="ring-focus tap grid shrink-0 place-items-center rounded-full t-muted hover:brightness-150"><RotateCcw size={18} aria-hidden="true" /></button>
              <button type="button" onClick={close} aria-label="Cerrar asistente" className="ring-focus tap grid shrink-0 place-items-center rounded-full t-muted hover:brightness-150"><X size={20} aria-hidden="true" /></button>
            </header>

            <div ref={log} role="log" aria-live="polite" aria-label="Conversación" className="no-scrollbar min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-3 py-4 sm:px-5">
              {msgs.map((m) => (
                <motion.div key={m.id} initial={reduce ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}>
                  {m.role === 'user'
                    ? <p className="bg-accent ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md px-3.5 py-2.5 text-[15px]">{m.text}</p>
                    : <BotMsg m={m} onPick={pick} onAsk={ask} onRetry={() => refresh()} reduce={reduce} />}
                </motion.div>
              ))}
              {typing && (
                <div className="flex items-center gap-2.5" role="status" aria-label="El asistente está escribiendo">
                  <span className="bg-accent grid h-8 w-8 place-items-center rounded-full" aria-hidden="true"><Sparkles size={15} /></span>
                  <span className="flex gap-1 rounded-2xl rounded-tl-md px-4 py-3.5" style={{ background: 'rgb(var(--amb-text-rgb) / .08)' }}>
                    {[0, 1, 2].map((i) => <motion.span key={i} className="h-2 w-2 rounded-full bg-[rgb(var(--amb-text-rgb)/0.7)]" animate={reduce ? undefined : { y: [0, -4, 0], opacity: [0.4, 1, 0.4] }} transition={{ duration: 0.9, repeat: Infinity, delay: i * 0.15 }} />)}
                  </span>
                  {syncing && <span className="text-xs t-muted">Leyendo la hoja…</span>}
                </div>
              )}
            </div>

            <form onSubmit={(e) => { e.preventDefault(); ask(q); }} className="flex items-center gap-2 border-t border-[rgb(var(--amb-text-rgb)/0.1)] px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 sm:px-5">
              <label htmlFor="dti-ask" className="sr-only">Escribe tu pregunta</label>
              <input id="dti-ask" ref={input} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ej.: ¿dónde puedo volar en parapente?" autoComplete="off" enterKeyHint="send"
                className="min-h-[46px] min-w-0 flex-1 rounded-full px-4 text-base t-main outline-none placeholder:text-[rgb(var(--amb-muted-rgb))]" style={{ background: 'rgb(var(--amb-bg-rgb) / .7)', boxShadow: 'inset 0 0 0 1px rgb(var(--amb-accent-rgb) / .3)' }} />
              <button type="submit" disabled={!q.trim() || typing} aria-label="Enviar pregunta" className="bg-accent ring-focus grid h-[46px] w-[46px] shrink-0 place-items-center rounded-full transition hover:brightness-110 disabled:opacity-50"><Send size={18} aria-hidden="true" /></button>
            </form>
            <p className="hidden pb-2 text-center text-[11px] t-muted sm:block"><kbd className="font-mono">{isMac ? '⌘' : 'Ctrl'} K</kbd> abre el asistente · <kbd className="font-mono">Esc</kbd> cierra</p>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
