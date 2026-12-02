import { useEffect, useRef } from 'react';
import { Binoculars, Clock, Images, MapPin, Mountain, Trees, X } from 'lucide-react';
import SmartImg from './SmartImg';
import { AudioChip } from '../media/AudioBirdPlayer';
import { PISO, UICN } from '../../lib/aves';

const fmt = new Intl.NumberFormat('es-CO');

/**
 * Ficha de especie (mismo lenguaje visual que TerritorioDrawer).
 * < 768px: bottom sheet (72dvh, handle, deslizar para cerrar) · ≥ 768px: panel lateral (absolute dentro del escenario o fixed).
 */
export default function AveDrawer({ ave, onClose, onGallery, placement = 'absolute' }) {
  const open = !!ave, closeRef = useRef(null), drag = useRef(null), panel = useRef(null), openedAt = useRef(0);
  useEffect(() => { if (open) openedAt.current = performance.now(); }, [open]);
  useEffect(() => {
    if (!open) return;
    const k = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    const t = setTimeout(() => closeRef.current?.focus({ preventScroll: true }), 80);
    return () => { window.removeEventListener('keydown', k); clearTimeout(t); };
  }, [open, onClose]);
  const ds = (e) => { if (e.target.closest('button, a')) return; drag.current = { y: e.clientY }; e.currentTarget.setPointerCapture?.(e.pointerId); };
  const dm = (e) => { if (!drag.current || !panel.current) return; panel.current.style.transform = `translateY(${Math.max(0, e.clientY - drag.current.y)}px)`; };
  const de = (e) => { if (!drag.current || !panel.current) return; const dy = e.clientY - drag.current.y; drag.current = null; panel.current.style.transform = ''; if (dy > 70) onClose(); };

  const piso = PISO[ave?.piso] ?? PISO.andino, uicn = UICN[ave?.uicn];
  const pos = placement === 'absolute' ? 'md:absolute md:inset-y-0 md:right-0' : 'md:fixed md:top-0 md:bottom-0 md:right-0';
  const fotos = ave?.files?.filter((f) => !f.fallback && f.type !== 'audio').length ?? 0;
  const datos = ave ? [
    [Mountain, 'Altitud', ave.alt ? `${fmt.format(ave.alt.min)}${ave.alt.max !== ave.alt.min ? ` – ${fmt.format(ave.alt.max)}` : ''} msnm` : piso.sub],
    [Trees, 'Hábitat', ave.habitat],
    [MapPin, 'Dónde verla', ave.lugar],
    [Clock, 'Temporada / mejor hora', ave.temporada],
  ].filter(([, , v]) => v) : [];

  return (
    <>
      <div aria-hidden="true" onPointerDown={(e) => { if (e.timeStamp - openedAt.current > 350) onClose(); }}
        className={`fixed inset-0 z-[68] bg-black/45 transition-opacity duration-300 md:hidden ${open ? 'opacity-100' : 'pointer-events-none opacity-0'}`} />
      <aside ref={panel} role="dialog" aria-modal="false" aria-label={ave ? `Ficha de ${ave.title}` : 'Ficha de especie'} data-open={open} inert={open ? undefined : ''}
        className={`dti-panel fixed inset-x-0 bottom-0 z-[70] flex max-h-[72dvh] flex-col rounded-t-[1.75rem] md:left-auto md:max-h-none md:w-[420px] md:rounded-none md:rounded-l-[1.75rem] ${pos} ${open ? 'translate-y-0 md:translate-x-0' : 'translate-y-full md:translate-y-0 md:translate-x-full'}`}
        style={{ background: 'rgb(var(--amb-bg-2-rgb) / .97)', boxShadow: '0 -20px 60px -20px rgb(0 0 0 / .7)', borderTop: '1px solid rgb(var(--amb-text-rgb) / .12)' }}>
        {ave && (
          <>
            <div className="shrink-0 touch-none px-5 pt-2 md:pt-4" onPointerDown={ds} onPointerMove={dm} onPointerUp={de} onPointerCancel={de}>
              <span className="mx-auto mb-2 block h-1.5 w-12 rounded-full bg-[rgb(var(--amb-text-rgb)/0.3)] md:hidden" aria-hidden="true" />
              <div className="flex items-start gap-3">
                <div className="min-w-0 flex-1">
                  <p className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold" style={{ background: `${piso.color}26`, color: piso.color }}><Binoculars size={13} aria-hidden="true" />{piso.label}</p>
                  <h3 className="mt-2 font-display text-[1.9rem] font-bold leading-[1.05] t-main">{ave.title}</h3>
                  {ave.scientific && <p className="mt-0.5 font-display text-lg italic t-accent">{ave.scientific}</p>}
                </div>
                <button ref={closeRef} type="button" onClick={onClose} aria-label="Cerrar ficha" className="ring-focus tap grid shrink-0 place-items-center rounded-full t-main" style={{ background: 'rgb(var(--amb-text-rgb) / .1)' }}><X size={20} aria-hidden="true" /></button>
              </div>
            </div>
            <div className="no-scrollbar min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-5 pb-5 pt-3">
              <ul className="flex flex-wrap gap-1.5" aria-label="Características">
                {uicn && <li className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold" style={{ background: `${uicn.color}24`, color: uicn.color, boxShadow: `inset 0 0 0 1px ${uicn.color}55` }} title="Estado de conservación (UICN)"><span className="font-mono">{ave.uicn}</span>{uicn.label}</li>}
                {ave.endemica && <li className="rounded-full px-2.5 py-1 text-xs font-semibold t-main" style={{ background: 'rgb(217 160 67 / .18)' }}>{ave.endemica === 'casi' ? 'Casi endémica' : 'Endémica'}</li>}
                {ave.family && <li className="rounded-full px-2.5 py-1 text-xs t-main" style={{ background: 'rgb(var(--amb-text-rgb) / .08)' }}>Familia {ave.family}</li>}
              </ul>

              <button type="button" onClick={() => onGallery?.(ave)} className="ring-focus group relative block w-full overflow-hidden rounded-2xl" aria-label={`Ampliar fotos de ${ave.title}`}>
                <SmartImg vtTarget media={ave.cover} fallback={ave} alt={`${ave.title}${ave.scientific ? ` (${ave.scientific})` : ''}`} className="aspect-[4/3] w-full object-cover transition duration-500 group-hover:scale-105" />
                <span className="absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-full bg-black/60 px-2.5 py-1 text-xs text-white"><Images size={13} aria-hidden="true" />{fotos > 1 ? fotos : 'Ampliar'}</span>
              </button>

              {ave.audio && <AudioChip audio={ave.audio} title={ave.title} className="glass-chip rounded-2xl p-2.5 pr-3.5" />}

              {ave.shortDescription && <p className="text-[15px] leading-relaxed t-main">{ave.shortDescription}</p>}

              {datos.length > 0 && (
                <dl className="space-y-2.5 rounded-2xl p-4" style={{ background: 'rgb(var(--amb-text-rgb) / .05)', boxShadow: 'inset 0 0 0 1px rgb(var(--amb-text-rgb) / .08)' }}>
                  {datos.map(([I, k, v]) => (
                    <div key={k} className="flex gap-2.5">
                      <I size={17} className="mt-0.5 shrink-0 t-accent" aria-hidden="true" />
                      <div><dt className="text-xs uppercase tracking-wider t-muted">{k}</dt><dd className="text-sm t-main">{v}</dd></div>
                    </div>
                  ))}
                </dl>
              )}
            </div>
          </>
        )}
      </aside>
    </>
  );
}
