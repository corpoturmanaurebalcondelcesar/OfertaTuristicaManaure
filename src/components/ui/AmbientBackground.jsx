import { useEffect, useState } from 'react';
import { useAmbientPalette } from '../../hooks/useAmbientPalette';
import { cssUrl } from '../../lib/safe';

const wide = () => typeof window !== 'undefined' && window.matchMedia?.('(min-width: 1024px) and (prefers-reduced-motion: no-preference)').matches;

/**
 * Fondo global ligero (solo CSS: sin JS por frame).
 * · Día: amanecer en la montaña (gradientes de alba, sol en el horizonte, bruma y dos cordilleras en SVG), estático.
 * · Noche: cielo profundo con dos capas de estrellas (deriva + parpadeo suave).
 * Las capas se cruzan por opacidad según html[data-theme]; los tonos siguen la paleta de la foto activa (--amb-*).
 * En escritorio, la foto activa aparece muy difuminada (crossfade CSS de dos capas, sin animar filtros).
 */
export default function AmbientBackground() {
  const { bg } = useAmbientPalette();
  const [photo, setPhoto] = useState({ a: null, b: null, front: 'a' });
  const [show, setShow] = useState(wide);
  useEffect(() => { const m = window.matchMedia('(min-width: 1024px) and (prefers-reduced-motion: no-preference)'), f = () => setShow(m.matches); m.addEventListener?.('change', f); return () => m.removeEventListener?.('change', f); }, []);
  useEffect(() => { if (show) setPhoto((p) => (p[p.front] === bg ? p : p.front === 'a' ? { ...p, b: bg, front: 'b' } : { ...p, a: bg, front: 'a' })); }, [bg, show]);
  const layer = (k) => (
    <div className="amb-photo" data-on={photo.front === k && !!photo[k]} style={{ backgroundImage: photo[k] ? cssUrl(photo[k]) : 'none' }} />
  );
  return (
    <div aria-hidden="true" className="amb-sky pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <div className="amb-day">
        <div className="amb-ridge amb-ridge--far" />
        <div className="amb-mist" />
        <div className="amb-ridge amb-ridge--near" />
      </div>
      <div className="amb-night">
        <div className="amb-stars amb-stars--far" />
        <div className="amb-stars amb-stars--near" />
      </div>
      <div className="amb-glows" />
      {show && <>{layer('a')}{layer('b')}</>}
      <div className="amb-alt" />
    </div>
  );
}
