import { useEffect, useMemo, useState } from 'react';
import { Play } from 'lucide-react';
import { driveId, fotoAlt, resolveFile } from '../../lib/fotos';
import { fallbackFor } from '../../lib/fallback';
import { safeMediaUrl } from '../../lib/safe';

/** `fallback`: item del catálogo, texto o {url}: si no hay medio o falla al cargar, muestra la foto local más relacionada.
 *  Medio local (imagen o video) o remoto. Acepta `media` ({url,type}) ya resuelto, o `folder` + `name` (con/sin extensión). Los videos muestran su primer cuadro. */
export default function SmartImg({ media, folder, name, alt = '', className = '', lazy = true, controls = false, badge = false, fallback, vtTarget = false }) {
  const vt = vtTarget ? { 'data-vt-target': '' } : {};
  const fb = useMemo(() => (fallback?.url ? fallback : fallbackFor(fallback ?? (alt || name || folder || ''))), [fallback, alt, name, folder]);
  const m0 = useMemo(() => media ?? resolveFile(folder, name), [media, folder, name]);
  const [useFb, setUseFb] = useState(false);
  useEffect(() => setUseFb(false), [m0?.url]);
  const m = !m0 || useFb ? fb : m0;
  const [src, setSrc] = useState(safeMediaUrl(m?.url));
  const [failed, setFailed] = useState(false);
  useEffect(() => { setSrc(safeMediaUrl(m?.url)); setFailed(!safeMediaUrl(m?.url)); }, [m?.url]);
  const retry = () => { const id = m?.remote && driveId(m.name); if (id && src === m.url) setSrc(fotoAlt(id)); else if (!useFb && fb && m0 && fb.url !== m0.url) setUseFb(true); else setFailed(true); };
  // Último recurso (ni foto ni respaldo cargan): textura serrana, nunca un recuadro vacío
  if (!m || failed) return <div {...vt} role="img" aria-label={alt || 'Manaure'} className={className} style={{ background: 'radial-gradient(120% 90% at 20% 0%, rgb(var(--amb-glow-1-rgb) / .9), transparent 60%), linear-gradient(160deg, #1f4a31, #143222 60%, #0c1f16)' }} />;
  if (m.type === 'video') return (
    <span {...vt} className={controls ? 'relative block h-full w-full' : `relative block overflow-hidden ${className}`}>
      <video src={`${src}#t=0.1`} muted playsInline preload="metadata" controls={controls} aria-label={alt} onError={retry} className={controls ? className : 'h-full w-full object-cover'} />
      {badge && !controls && <span className="pointer-events-none absolute inset-0 grid place-items-center"><span className="glass-chip grid h-12 w-12 place-items-center rounded-full"><Play size={20} className="ml-0.5 t-main" aria-hidden="true" /></span></span>}
    </span>
  );
  return <img {...vt} src={src} alt={alt} loading={lazy ? 'lazy' : 'eager'} decoding="async" onError={retry} className={className} />;
}
