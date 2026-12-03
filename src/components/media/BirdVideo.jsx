import { useEffect, useRef, useState } from 'react';
import { ExternalLink, Play, WifiOff, X } from 'lucide-react';
import SmartImg from '../ui/SmartImg';
import { pauseAll, playExclusive } from './AudioBirdPlayer';
import { safeHref, safeMediaUrl } from '../../lib/safe';

const online = () => typeof navigator === 'undefined' || navigator.onLine !== false;

/**
 * Video de muestra de una especie (dentro de la ficha, sin bloquear la página).
 * · `file`: <video> nativo (archivo local de public/Fotos, .mp4/.webm directo o CDN de Macaulay).
 * · `embed`: YouTube (youtube-nocookie), Vimeo o Google Drive en <iframe> aislado, que solo se crea al pulsar ▶.
 * · `link`: página externa sin reproductor incrustable → botón seguro que abre una pestaña nueva.
 * Sin conexión, los videos remotos muestran un aviso en lugar de un reproductor vacío.
 */
export default function BirdVideo({ video, title, poster, fallback }) {
  const [open, setOpen] = useState(false), [failed, setFailed] = useState(false), [net, setNet] = useState(online);
  const vid = useRef(null);
  useEffect(() => { setOpen(false); setFailed(false); }, [video?.url]);
  useEffect(() => {
    const f = () => setNet(online());
    window.addEventListener('online', f); window.addEventListener('offline', f);
    return () => { window.removeEventListener('online', f); window.removeEventListener('offline', f); };
  }, []);
  // Un solo sonido a la vez: el video nativo entra al bus de cantos
  useEffect(() => {
    const onOther = (e) => { if (e.detail !== vid.current) vid.current?.pause(); };
    window.addEventListener('corptur:audio', onOther);
    return () => window.removeEventListener('corptur:audio', onOther);
  }, []);
  if (!video?.url) return null;
  // Defensa en profundidad (la caché local podría alterarse): solo reproductores conocidos y URLs de medio seguras
  const embedOk = /^https:\/\/(www\.youtube-nocookie\.com\/embed\/|player\.vimeo\.com\/video\/|drive\.google\.com\/file\/d\/)/.test(video.embed ?? '');
  if (video.kind === 'embed' && !embedOk) return null;
  if (video.kind === 'file' && !safeMediaUrl(video.url)) return null;

  const page = safeHref(video.page || video.url);
  const external = page && (
    <a href={page} target="_blank" rel="noopener noreferrer" className="ring-focus inline-flex items-center gap-1.5 text-sm font-semibold underline-offset-4 hover:underline t-accent">
      Ver en {video.provider || 'el sitio original'}<ExternalLink size={14} aria-hidden="true" /><span className="sr-only"> (se abre en una pestaña nueva)</span>
    </a>
  );

  if (video.kind === 'link') {
    return (
      <a href={page} target="_blank" rel="noopener noreferrer" className="data-panel ring-focus tap flex items-center gap-3 rounded-2xl p-3 transition hover:brightness-110">
        <span className="bg-accent grid h-11 w-11 shrink-0 place-items-center rounded-full"><Play size={18} className="ml-0.5" aria-hidden="true" /></span>
        <span className="min-w-0 flex-1"><span className="block text-sm font-semibold t-main">Ver video de {title}</span><span className="block truncate text-xs t-muted">{video.provider} · se abre en una pestaña nueva</span></span>
        <ExternalLink size={16} className="shrink-0 t-muted" aria-hidden="true" />
      </a>
    );
  }

  if (!video.local && !net) {
    return (
      <p role="status" className="data-panel flex items-center gap-2.5 rounded-2xl p-3 text-sm t-muted">
        <WifiOff size={17} className="shrink-0" aria-hidden="true" />El video de muestra necesita conexión a internet.
      </p>
    );
  }
  if (failed) return fallback ?? <div className="data-panel space-y-1 rounded-2xl p-3 text-sm t-muted"><p>No se pudo reproducir el video aquí.</p>{external}</div>;

  const cover = safeMediaUrl(video.poster) ? { url: video.poster, type: 'image', remote: true } : poster;
  if (!open) {
    return (
      <div className="space-y-2">
        <button type="button" onClick={() => { pauseAll(); setOpen(true); }} aria-label={`Reproducir video de muestra de ${title}`}
          className="ring-focus group relative block aspect-video w-full overflow-hidden rounded-2xl bg-black">
          {video.kind === 'file' && !cover
            ? <video src={`${video.url}#t=0.1`} muted playsInline preload="metadata" aria-hidden="true" tabIndex={-1} className="h-full w-full object-cover opacity-80" />
            : <SmartImg media={cover} fallback={{ title, section: 'Aves' }} alt="" className="h-full w-full object-cover opacity-80 transition duration-500 group-hover:scale-105" />}
          <span className="absolute inset-0 grid place-items-center">
            <span className="grid h-16 w-16 place-items-center rounded-full bg-black/65 text-white shadow-lg ring-2 ring-white/80 transition group-hover:scale-105"><Play size={26} className="ml-1" aria-hidden="true" /></span>
          </span>
          <span className="absolute bottom-2 left-2 rounded-full bg-black/70 px-2.5 py-1 text-xs font-semibold text-white">{video.provider || 'Video'}</span>
        </button>
        {video.kind === 'embed' && external}
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <div className="relative aspect-video w-full overflow-hidden rounded-2xl bg-black">
        {video.kind === 'embed' ? (
          <iframe src={video.embed} title={`Video de muestra de ${title} (${video.provider})`} loading="lazy" referrerPolicy="strict-origin-when-cross-origin"
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen
            sandbox="allow-scripts allow-same-origin allow-presentation allow-popups allow-popups-to-escape-sandbox"
            className="absolute inset-0 h-full w-full border-0" />
        ) : (
          <video ref={vid} src={safeMediaUrl(video.url)} controls autoPlay playsInline preload="metadata" aria-label={`Video de muestra de ${title}`}
            onPlay={(e) => { playExclusive(e.currentTarget).catch(() => {}); }} onError={() => setFailed(true)} className="absolute inset-0 h-full w-full object-contain" />
        )}
        <button type="button" onClick={() => { vid.current?.pause(); setOpen(false); }} aria-label="Cerrar video"
          className="ring-focus absolute right-2 top-2 grid h-11 w-11 place-items-center rounded-full bg-black/65 text-white"><X size={18} aria-hidden="true" /></button>
      </div>
      {external}
    </div>
  );
}
