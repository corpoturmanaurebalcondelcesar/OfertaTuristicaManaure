import { useEffect, useMemo, useState } from 'react';
import { Play } from 'lucide-react';
import { driveId, fotoAlt, resolveFile } from '../../lib/fotos';

/** Medio local (imagen o video) o remoto. Acepta `media` ({url,type}) ya resuelto, o `folder` + `name` (con/sin extensión). Los videos muestran su primer cuadro. */
export default function SmartImg({ media, folder, name, alt = '', className = '', lazy = true, controls = false, badge = false }) {
  const m = useMemo(() => media ?? resolveFile(folder, name), [media, folder, name]);
  const [src, setSrc] = useState(m?.url);
  const [failed, setFailed] = useState(false);
  useEffect(() => { setSrc(m?.url); setFailed(false); }, [m?.url]);
  const retry = () => { const id = m?.remote && driveId(m.name); if (id && src === m.url) setSrc(fotoAlt(id)); else setFailed(true); };
  if (!m || failed) return <div role="img" aria-label={alt || 'Sin imagen'} className={`grid place-items-center bg-white/5 text-xs t-muted ${className}`}>Sin imagen</div>;
  if (m.type === 'video') return (
    <span className={controls ? 'relative block h-full w-full' : `relative block overflow-hidden ${className}`}>
      <video src={`${src}#t=0.1`} muted playsInline preload="metadata" controls={controls} aria-label={alt} onError={retry} className={controls ? className : 'h-full w-full object-cover'} />
      {badge && !controls && <span className="pointer-events-none absolute inset-0 grid place-items-center"><span className="glass-chip grid h-12 w-12 place-items-center rounded-full"><Play size={20} className="ml-0.5 t-main" aria-hidden="true" /></span></span>}
    </span>
  );
  return <img src={src} alt={alt} loading={lazy ? 'lazy' : 'eager'} decoding="async" onError={retry} className={className} />;
}
