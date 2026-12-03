import { useEffect, useRef, useState } from 'react';
import { AlertCircle, Pause, Play } from 'lucide-react';
import { resolveFile } from '../../lib/fotos';

const fmt = (s) => (Number.isFinite(s) ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}` : '0:00');
const BARS = [0.5, 0.9, 0.6, 1, 0.7, 0.85, 0.45, 0.95, 0.6, 0.8, 0.5, 0.9];

/* Bus global: un solo canto a la vez en toda la página (reproductores y chips). También se pausa al ocultar la pestaña. */
let current = null;
const warmed = new Set();
export function playExclusive(el) {
  if (current && current !== el) current.pause();
  current = el;
  window.dispatchEvent(new CustomEvent('corptur:audio', { detail: el }));
  // Modo avión: pide el archivo completo (sin Range) una vez para que el Service Worker lo guarde (CacheFirst)
  // Solo archivos propios (public/Fotos): los cantos externos no se descargan por fetch (CORS/CSP) y se reproducen en streaming.
  const src = el.currentSrc || el.src;
  if (src && el.tagName !== 'VIDEO' && navigator.serviceWorker?.controller && !warmed.has(src) && new URL(src, location.href).origin === location.origin) { warmed.add(src); fetch(src).catch(() => warmed.delete(src)); }
  return el.play();
}
/** Pausa cualquier canto en curso (p. ej. al abrir un video embebido, que no comparte el bus). */
export const pauseAll = () => { current?.pause(); };
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (document.hidden) current?.pause(); });

/** Reproductor integrado en la tarjeta del ave: play/pausa, ecualizador, progreso con búsqueda y tiempo.
 *  Si el ave no tiene audio (o el archivo no carga) muestra `fallback` (por defecto nada). Comparte el bus global: un canto a la vez. */
export function AudioChip({ audio, title, className = '', fallback = null, onError }) {
  const el = useRef(null);
  const [playing, setPlaying] = useState(false), [error, setError] = useState(false), [t, setT] = useState(0), [dur, setDur] = useState(0);
  useEffect(() => () => el.current?.pause(), []);
  useEffect(() => { setError(false); setT(0); setDur(0); setPlaying(false); }, [audio?.url]);
  useEffect(() => { if (error) onError?.(); }, [error]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!audio?.url || error) return fallback;
  const stop = (e) => e.stopPropagation();
  const toggle = (e) => { stop(e); e.preventDefault(); const x = el.current; if (!x) return; if (x.paused) playExclusive(x).catch(() => setError(true)); else x.pause(); };
  const pct = dur ? Math.min(100, (t / dur) * 100) : 0;
  return (
    <div className={`flex items-center gap-3 ${className}`} onClick={stop}>
      <audio ref={el} src={audio.url} preload="metadata" onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => { setPlaying(false); setT(0); }}
        onTimeUpdate={(e) => setT(e.currentTarget.currentTime)} onLoadedMetadata={(e) => setDur(e.currentTarget.duration)} onError={() => setError(true)} />
      <button type="button" onClick={toggle} aria-pressed={playing} aria-label={playing ? `Pausar canto de ${title}` : `Escuchar canto de ${title}`}
        className={`ring-focus tap grid shrink-0 place-items-center rounded-full transition active:scale-95 ${playing ? 'bg-accent' : 'glass-chip t-main hover:brightness-125'}`}
        style={playing ? { boxShadow: '0 0 0 6px rgb(var(--amb-accent-rgb) / .18)' } : undefined}>
        {playing ? <Pause size={18} aria-hidden="true" /> : <Play size={18} className="ml-0.5" aria-hidden="true" />}
      </button>
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="flex items-center gap-2 font-semibold t-main">
            <span className="flex h-3.5 items-end gap-0.5" aria-hidden="true">{BARS.slice(0, 5).map((h, i) => <span key={i} className="eq-bar w-[3px] rounded-full" style={{ height: `${h * 100}%`, background: 'rgb(var(--amb-accent-rgb))', opacity: playing ? 1 : 0.45, animationDelay: `${i * 0.1}s`, animationPlayState: playing ? 'running' : 'paused' }} />)}</span>
            {playing ? 'Sonando' : 'Canto'}
          </span>
          <span className="font-mono tabular-nums t-muted">{fmt(t)} / {fmt(dur)}</span>
        </div>
        <div className="relative -my-2 mt-0 h-11">
          <span className="absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 rounded-full bg-[rgb(var(--amb-text-rgb)/0.15)]" aria-hidden="true" />
          <span className="absolute left-0 top-1/2 h-1 -translate-y-1/2 rounded-full" style={{ width: `${pct}%`, background: 'rgb(var(--amb-accent-rgb))' }} aria-hidden="true" />
          <input type="range" min={0} max={dur || 0} step={0.1} value={Math.min(t, dur || 0)} aria-label={`Posición del canto de ${title}`} aria-valuetext={`${fmt(t)} de ${fmt(dur)}`}
            onChange={(e) => { if (el.current) el.current.currentTime = +e.target.value; setT(+e.target.value); }} className="ring-focus absolute inset-0 w-full cursor-pointer opacity-0" />
        </div>
      </div>
    </div>
  );
}

/** Reproductor accesible del canto de un ave. `audio` = { url } ya resuelto, o `src` = nombre/enlace (con o sin extensión). */
export default function AudioBirdPlayer({ audio, src, folder = '', title, className = '' }) {
  const a = audio ?? resolveFile(folder, src, { kind: 'audio' });
  const el = useRef(null);
  const [playing, setPlaying] = useState(false);
  const [t, setT] = useState(0);
  const [dur, setDur] = useState(0);
  const [error, setError] = useState(false);
  useEffect(() => { // solo un canto suena a la vez
    const onOther = (e) => { if (e.detail !== el.current) el.current?.pause(); };
    window.addEventListener('corptur:audio', onOther);
    return () => window.removeEventListener('corptur:audio', onOther);
  }, []);
  useEffect(() => () => el.current?.pause(), []);
  if (!a?.url) return null;
  const toggle = () => { const x = el.current; if (!x) return; if (x.paused) playExclusive(x).catch(() => setError(true)); else x.pause(); };
  return (
    <figure className={`glass rounded-2xl p-4 transition-shadow duration-500 ${className}`} style={playing ? { boxShadow: '0 0 0 1px rgb(var(--amb-accent-rgb) / .6), 0 18px 50px -20px rgb(var(--amb-accent-rgb) / .8)' } : undefined}>
      <figcaption className="hud-label mb-3 flex items-center gap-2 t-muted">{playing && <span className="h-2 w-2 animate-pulse rounded-full" style={{ background: 'rgb(var(--amb-accent-rgb))' }} aria-hidden="true" />}{playing ? 'Sonando' : 'Canto'} · <span className="t-main normal-case tracking-normal">{title}</span></figcaption>
      <audio ref={el} src={a.url} preload="none" onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => { setPlaying(false); setT(0); }} onTimeUpdate={(e) => setT(e.currentTarget.currentTime)} onLoadedMetadata={(e) => setDur(e.currentTarget.duration)} onError={() => setError(true)} />
      {error ? <p role="alert" className="flex items-center gap-2 text-sm t-muted"><AlertCircle size={16} aria-hidden="true" />No se pudo cargar el audio.</p> : (
        <div className="flex items-center gap-4">
          <button type="button" onClick={toggle} aria-label={playing ? `Pausar canto de ${title}` : `Reproducir canto de ${title}`} className="bg-accent ring-focus grid h-12 w-12 shrink-0 place-items-center rounded-full transition hover:scale-105 active:scale-95">
            {playing ? <Pause size={20} aria-hidden="true" /> : <Play size={20} className="ml-0.5" aria-hidden="true" />}
          </button>
          <div className="min-w-0 flex-1">
            <div className="mb-2 flex h-8 items-end gap-1" aria-hidden="true">
              {BARS.map((h, i) => <span key={i} className="eq-bar w-1.5 flex-1 rounded-full" style={{ height: `${h * 100}%`, background: 'rgb(var(--amb-accent-rgb))', opacity: playing ? 0.95 : 0.35, animationDelay: `${i * 0.08}s`, animationPlayState: playing ? 'running' : 'paused' }} />)}
            </div>
            <div className="flex items-center gap-3">
              <input type="range" className="seek ring-focus w-full" min={0} max={dur || 0} step={0.1} value={Math.min(t, dur || 0)} aria-label="Posición del audio" aria-valuetext={`${fmt(t)} de ${fmt(dur)}`} onChange={(e) => { if (el.current) el.current.currentTime = +e.target.value; setT(+e.target.value); }} />
              <span className="font-mono text-xs tabular-nums t-muted">{fmt(t)} / {fmt(dur)}</span>
            </div>
          </div>
        </div>
      )}
    </figure>
  );
}
