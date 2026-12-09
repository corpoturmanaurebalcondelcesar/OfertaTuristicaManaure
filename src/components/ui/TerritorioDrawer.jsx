import { useEffect, useRef } from 'react';
import { Clock, ExternalLink, Images, MapPin, Users, X } from 'lucide-react';
import SmartImg from './SmartImg';
import CanalesDTI from './CanalesDTI';
import { Facebook, Tiktok, Youtube } from './Marcas';
import { VOCATION, ZONES } from '../../lib/zonas';
import { safeHref } from '../../lib/safe';
import { inkFor } from '../../lib/palette';
import useTheme from '../../hooks/useTheme';
import { useScrollLock } from '../../lib/lenis';

const narrow = () => typeof window !== 'undefined' && !window.matchMedia?.('(min-width: 768px)').matches;

const OTROS = [[/facebook|fb\.com/i, Facebook, 'Facebook'], [/tiktok/i, Tiktok, 'TikTok'], [/youtu/i, Youtube, 'YouTube']];

/**
 * Ficha de conversión del oferente. < 768px: bottom sheet (72dvh, handle, barra de acción fija al pulgar).
 * ≥ 768px: panel lateral (absolute dentro del mapa, o fixed en lista/explorar).
 */
export default function TerritorioDrawer({ op, onClose, onGallery, placement = 'absolute' }) {
  const open = !!op, closeRef = useRef(null), drag = useRef(null), panel = useRef(null), openedAt = useRef(0);
  const { theme } = useTheme();
  useScrollLock(open && (placement === 'fixed' || narrow())); // bloquea la página solo cuando la ficha la cubre
  useEffect(() => { if (open) openedAt.current = performance.now(); }, [open]);
  useEffect(() => { if (!open) return; const k = (e) => e.key === 'Escape' && onClose(); window.addEventListener('keydown', k); const t = setTimeout(() => closeRef.current?.focus({ preventScroll: true }), 80); return () => { window.removeEventListener('keydown', k); clearTimeout(t); }; }, [open, onClose]);
  // Deslizar hacia abajo el handle cierra el sheet
  const ds = (e) => { if (e.target.closest('button, a')) return; drag.current = { y: e.clientY }; e.currentTarget.setPointerCapture?.(e.pointerId); };
  const dm = (e) => { if (!drag.current || !panel.current) return; const dy = Math.max(0, e.clientY - drag.current.y); panel.current.style.transform = `translateY(${dy}px)`; };
  const de = (e) => { if (!drag.current || !panel.current) return; const dy = e.clientY - drag.current.y; drag.current = null; panel.current.style.transform = ''; if (dy > 70) onClose(); };
  const v = VOCATION[op?.vocacion] ?? VOCATION.ecoturismo_guianza;
  const pos = placement === 'absolute' ? 'md:absolute md:inset-y-0 md:right-0' : 'md:fixed md:top-0 md:bottom-0 md:right-0';
  return (
    <>
      {/* pointerdown (no click): el "click" sintético que sigue al tap que abrió la ficha no debe cerrarla */}
      <div aria-hidden="true" onPointerDown={(e) => { if (e.timeStamp - openedAt.current > 350) onClose(); }} className={`fixed inset-0 z-[68] bg-black/45 transition-opacity duration-300 md:hidden ${open ? 'opacity-100' : 'pointer-events-none opacity-0'}`} />
      <aside ref={panel} data-lenis-prevent role="dialog" aria-modal="false" aria-label={op ? `Ficha de ${op.title}` : 'Ficha del oferente'} data-open={open} inert={open ? undefined : ''}
        className={`dti-panel fixed inset-x-0 bottom-0 z-[70] flex max-h-[72dvh] flex-col rounded-t-[1.75rem] md:left-auto md:max-h-none md:w-[420px] md:rounded-none md:rounded-l-[1.75rem] ${pos} ${open ? 'translate-y-0 md:translate-x-0' : 'translate-y-full md:translate-y-0 md:translate-x-full'}`}
        style={{ background: 'rgb(var(--amb-bg-2-rgb) / .97)', boxShadow: '0 -20px 60px -20px rgb(var(--shadow-rgb) / .55)', borderTop: '1px solid rgb(var(--amb-text-rgb) / .12)' }}>
        {op && (
          <>
            <div className="shrink-0 touch-none px-5 pt-2 md:pt-4" onPointerDown={ds} onPointerMove={dm} onPointerUp={de} onPointerCancel={de}>
              <span className="mx-auto mb-2 block h-1.5 w-12 rounded-full bg-[rgb(var(--amb-text-rgb)/0.3)] md:hidden" aria-hidden="true" />
              <div className="flex items-start gap-3">
                <div className="min-w-0 flex-1">
                  <p className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold" style={{ background: `${v.color}26`, color: inkFor(v.color, theme) }}><span aria-hidden="true">{v.emoji}</span>{v.label}</p>
                  <h3 className="mt-2 font-display text-[1.9rem] font-bold leading-[1.05] t-main">{op.title}</h3>
                </div>
                <button ref={closeRef} type="button" onClick={onClose} aria-label="Cerrar ficha" className="ring-focus tap grid shrink-0 place-items-center rounded-full t-main" style={{ background: 'rgb(var(--amb-text-rgb) / .1)' }}><X size={20} aria-hidden="true" /></button>
              </div>
            </div>
            <div className="no-scrollbar min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-5 pb-4 pt-3">
              <ul className="space-y-1.5 text-[15px] t-muted">
                {op.location && <li className="flex gap-2"><MapPin size={17} className="mt-0.5 shrink-0 t-accent" aria-hidden="true" /><span>{op.location}<span className="t-main"> · {ZONES[op.zona]?.label}</span></span></li>}
                {op.capMax > 0 && <li className="flex gap-2"><Users size={17} className="mt-0.5 shrink-0 t-accent" aria-hidden="true" />Capacidad máxima: {op.capMax} personas</li>}
              </ul>
              {op.cover && (
                <button type="button" data-vt-target="" onClick={() => onGallery?.(op)} className="ring-focus group relative block w-full overflow-hidden rounded-2xl">
                  <SmartImg media={op.cover} fallback={op} alt={`Foto de ${op.title}`} className="aspect-[16/9] w-full object-cover transition duration-500 group-hover:scale-105" />
                  {op.files?.filter((f) => !f.fallback).length > 1 && <span className="absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-full bg-black/60 px-2.5 py-1 text-xs text-white"><Images size={13} aria-hidden="true" />{op.files.length}</span>}
                </button>
              )}
              {op.shortDescription && <p className="text-[15px] leading-relaxed t-main">{op.shortDescription}</p>}
              {op.vinculo && op.vinculo !== op.shortDescription && (
                <div className="rounded-2xl p-3.5" style={{ background: 'rgb(217 160 67 / .1)' }}><p className="hud-label t-accent">Vínculo comunitario</p><p className="mt-1 text-sm leading-relaxed t-main">{op.vinculo}</p></div>
              )}
              {op.productos?.length > 0 && (
                <section aria-label="Experiencias ofrecidas">
                  <h4 className="hud-label t-accent">Experiencias · {op.productos.length}</h4>
                  <ul className="mt-2 space-y-2.5">
                    {op.productos.map((p) => (
                      <li key={p.id} className="rounded-2xl p-4" style={{ background: 'rgb(var(--amb-text-rgb) / .06)', boxShadow: 'inset 0 0 0 1px rgb(var(--amb-text-rgb) / .08)' }}>
                        <div className="flex items-start justify-between gap-3">
                          <p className="font-display text-lg font-bold leading-snug t-main">{p.nombre}</p>
                          <p className="shrink-0 text-right text-sm font-semibold t-accent">{p.tarifa}{p.unidad && p.precio ? <span className="block text-[11px] font-normal t-muted">por {p.unidad}</span> : null}</p>
                        </div>
                        {(p.duracion || p.capacidad || p.categoria) && (
                          <p className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-xs t-muted">
                            {p.categoria && <span>{p.categoria}</span>}
                            {p.duracion && <span className="inline-flex items-center gap-1"><Clock size={12} aria-hidden="true" />{p.duracion}</span>}
                            {p.capacidad && <span className="inline-flex items-center gap-1"><Users size={12} aria-hidden="true" />{p.capacidad}</span>}
                          </p>
                        )}
                        {p.descripcion && <p className="mt-2 text-sm leading-relaxed t-muted">{p.descripcion}</p>}
                        {p.requisitos && <p className="mt-1.5 text-xs t-muted"><strong className="t-main">Requisitos:</strong> {p.requisitos}</p>}
                        {safeHref(p.link) && <a href={safeHref(p.link)} target="_blank" rel="noopener noreferrer" className="ring-focus mt-2 inline-flex items-center gap-1 text-xs font-semibold t-accent">Ver más<ExternalLink size={12} aria-hidden="true" /></a>}
                      </li>
                    ))}
                  </ul>
                </section>
              )}
              {op.links?.otros?.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {op.links.otros.map(safeHref).filter(Boolean).map((u) => { const [, I, lb] = OTROS.find(([rx]) => rx.test(u)) ?? [null, ExternalLink, 'Red social']; return <a key={u} href={u} target="_blank" rel="noopener noreferrer" className="ring-focus tap inline-flex items-center gap-1.5 rounded-full px-3.5 text-sm t-main" style={{ background: 'rgb(var(--amb-text-rgb) / .08)' }}><I width={15} height={15} />{lb}</a>; })}
                </div>
              )}
            </div>
            <CanalesDTI op={op} className="pb-safe shrink-0 border-t border-[rgb(var(--amb-text-rgb)/0.1)] px-5 pt-3" />
          </>
        )}
      </aside>
    </>
  );
}
