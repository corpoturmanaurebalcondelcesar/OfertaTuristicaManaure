import { useEffect, useRef, useState } from 'react';
import { Plane, SkipForward } from 'lucide-react';
import { createGlobeScene } from '../../lib/globeScene';

const STAGE_TXT = { colombia: 'Colombia', cesar: 'Departamento del Cesar', manaure: 'Manaure, Balcón del Cesar' };

/**
 * Intro espacial del mapa: planeta en el espacio → clic, Enter o toque en el marcador → aterrizaje en Manaure.
 * Se monta encima del canvas del territorio; `onLanded` llega al terminar la bruma, `onSkip` salta directo.
 * Si WebGL falla, avisa con onSkip (el mapa queda como antes).
 */
export default function GlobeIntro({ reduced, isMobile, fading, onLanded, onSkip }) {
  const canvas = useRef(null), label = useRef(null), mist = useRef(null), api = useRef(null);
  const [landing, setLanding] = useState(false), [stage, setStage] = useState('');
  const busy = useRef(false); // el onPick de la escena conserva la primera versión de travel: el candado va en un ref
  const cb = useRef({}); cb.current = { onLanded, onSkip };

  useEffect(() => {
    let s;
    try {
      s = createGlobeScene(canvas.current, { reduced, isMobile, label: label.current, mist: mist.current, onPick: () => travel(), onStage: setStage });
      api.current = s;
    } catch (e) { console.warn('[GlobeIntro] WebGL no disponible', e); cb.current.onSkip(); }
    return () => { s?.dispose(); api.current = null; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  function travel() {
    if (!api.current || busy.current) return;
    busy.current = true; setLanding(true);
    api.current.land().then(() => cb.current.onLanded());
  }

  return (
    <div className="globe-intro absolute inset-0 z-30 overflow-hidden" data-fading={fading || undefined}>
      <canvas ref={canvas} tabIndex={0} role="img" aria-label="Planeta Tierra visto desde el espacio con un marcador en Manaure, Balcón del Cesar. Pulsa Enter para viajar."
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); travel(); } }}
        className="absolute inset-0 h-full w-full outline-none focus-visible:outline-2 focus-visible:outline-offset-[-4px] focus-visible:outline-[rgb(var(--amb-accent-rgb))]" />

      {/* Etiqueta del marcador (la escena la traslada sobre Manaure y la oculta si queda detrás del planeta) */}
      <button ref={label} type="button" onClick={travel} data-visible="false" tabIndex={-1} aria-hidden="true"
        className="globe-label absolute left-0 top-0">
        <span className="globe-label-in whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold">Manaure · Balcón del Cesar</span>
      </button>

      <div ref={mist} aria-hidden="true" className="globe-mist pointer-events-none absolute inset-0 opacity-0" />
      <p role="status" className="sr-only">{landing ? `Aterrizando: ${STAGE_TXT[stage] ?? ''}` : ''}</p>

      {!landing && (
        <div className="absolute inset-x-3 bottom-3 flex flex-col items-stretch gap-3 sm:inset-x-auto sm:bottom-5 sm:left-5 sm:max-w-sm">
          <div className="glass-strong rounded-3xl p-5">
            <p className="hud-label t-accent">Vista desde el espacio</p>
            <p className="mt-2 font-display text-3xl font-bold leading-tight t-main">Viaja hasta Manaure, Balcón del Cesar</p>
            <p className="mt-2 text-[15px] leading-relaxed t-muted">Desciende sobre Colombia y el Cesar hasta la Serranía del Perijá.</p>
            <button type="button" onClick={travel} className="bg-accent ring-focus tap mt-4 inline-flex w-full items-center justify-center gap-2 rounded-full px-5 font-semibold transition hover:brightness-110">
              <Plane size={18} aria-hidden="true" />Viajar a Manaure
            </button>
          </div>
        </div>
      )}
      <button type="button" onClick={() => cb.current.onSkip()} className="glass-chip ring-focus tap absolute right-3 top-3 inline-flex items-center justify-center gap-2 rounded-full px-4 text-sm font-semibold t-main transition hover:brightness-125">
        <SkipForward size={16} aria-hidden="true" />Saltar intro
      </button>
    </div>
  );
}
