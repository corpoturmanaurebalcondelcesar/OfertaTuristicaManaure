import { useEffect, useRef, useState } from 'react';
import { AlertCircle, Pause, Play } from 'lucide-react';
import { resolveFile } from '../../lib/fotos';

const fmt = (s) => (Number.isFinite(s) ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}` : '0:00');
const BARS = [0.5, 0.9, 0.6, 1, 0.7, 0.85, 0.45, 0.95, 0.6, 0.8, 0.5, 0.9];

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
  const toggle = () => { const x = el.current; if (!x) return; if (x.paused) { window.dispatchEvent(new CustomEvent('corptur:audio', { detail: x })); x.play().catch(() => setError(true)); } else x.pause(); };
  return (
    <figure className={`glass rounded-2xl p-4 ${className}`}>
      <figcaption className="hud-label mb-3 t-muted">Canto · <span className="t-main normal-case tracking-normal">{title}</span></figcaption>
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
