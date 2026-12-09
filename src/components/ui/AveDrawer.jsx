import { useEffect, useMemo, useRef, useState } from 'react';
import { Binoculars, BookOpen, Clapperboard, ExternalLink, Feather, Globe, Images, Leaf, MapPin, Mic, MicOff, NotebookPen, ShieldAlert, Sparkles, X } from 'lucide-react';
import SmartImg from './SmartImg';
import { AudioChip } from '../media/AudioBirdPlayer';
import BirdVideo from '../media/BirdVideo';
import { PISO, UICN, fichaDe, referencias } from '../../lib/aves';
import { inkFor } from '../../lib/palette';
import { safeHref } from '../../lib/safe';
import useTheme from '../../hooks/useTheme';
import { useScrollLock } from '../../lib/lenis';

const narrow = () => typeof window !== 'undefined' && !window.matchMedia?.('(min-width: 768px)').matches;

const ICONO = { verla: MapPin, biologia: Feather, conservacion: ShieldAlert, taxonomia: BookOpen, notas: NotebookPen, otros: Leaf, fuente: Sparkles };

/** Encabezado de bloque de la ficha (icono + título en mayúsculas compactas). */
const Titulo = ({ icon: I, children, id }) => (
  <h4 id={id} className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.14em] t-muted"><I size={15} className="t-accent" aria-hidden="true" />{children}</h4>
);

/**
 * Ficha de especie para el turista. Organiza TODOS los datos de la fila de la hoja "Aves":
 * cabecera (nombres) · etiquetas (piso, UICN, endemismo, estatus, familia) · foto/galería · canto · video de muestra ·
 * descripción · ficha por secciones (dónde verla, biología, conservación, taxonomía, notas, otros datos, fuente) · páginas oficiales.
 * < 768px: bottom sheet (deslizar para cerrar) · ≥ 768px: panel lateral.
 */
export default function AveDrawer({ ave, onClose, onGallery, placement = 'absolute' }) {
  const open = !!ave, closeRef = useRef(null), drag = useRef(null), panel = useRef(null), body = useRef(null), openedAt = useRef(0);
  const { theme } = useTheme();
  useScrollLock(open && (placement === 'fixed' || narrow())); // bloquea la página solo cuando la ficha la cubre
  const [audioFail, setAudioFail] = useState(false);
  useEffect(() => { if (open) openedAt.current = performance.now(); setAudioFail(false); body.current?.scrollTo?.({ top: 0 }); }, [open, ave?.id]);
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
  const ficha = useMemo(() => fichaDe(ave), [ave]);
  const descs = useMemo(() => (Array.isArray(ave?.campos) ? ave.campos.filter((c) => c.g === 'desc') : ave?.shortDescription ? [{ label: 'Descripción', value: ave.shortDescription }] : []), [ave]);
  const oficiales = useMemo(() => (ave?.links ?? []).filter((l) => safeHref(l.url)), [ave]);
  const refs = useMemo(() => {
    const hosts = new Set(oficiales.map((l) => l.site));
    return referencias(ave?.scientific).filter((r) => !hosts.has(r.label));
  }, [ave, oficiales]);
  const videos = ave?.videos ?? [];
  const cantoPage = oficiales.find((l) => l.kind === 'canto');
  const tag = (color, extra = {}) => ({ background: `${color}22`, color: inkFor(color, theme), boxShadow: `inset 0 0 0 1px ${color}66`, ...extra });

  return (
    <>
      <div aria-hidden="true" onPointerDown={(e) => { if (e.timeStamp - openedAt.current > 350) onClose(); }}
        className={`fixed inset-0 z-[68] bg-black/45 transition-opacity duration-300 md:hidden ${open ? 'opacity-100' : 'pointer-events-none opacity-0'}`} />
      <aside ref={panel} data-lenis-prevent role="dialog" aria-modal="false" aria-label={ave ? `Ficha de ${ave.title}` : 'Ficha de especie'} data-open={open} inert={open ? undefined : ''}
        className={`dti-panel fixed inset-x-0 bottom-0 z-[70] flex max-h-[80dvh] flex-col rounded-t-[1.75rem] md:left-auto md:max-h-none md:w-[440px] md:rounded-none md:rounded-l-[1.75rem] ${pos} ${open ? 'translate-y-0 md:translate-x-0' : 'translate-y-full md:translate-y-0 md:translate-x-full'}`}
        style={{ background: 'rgb(var(--amb-bg-2-rgb) / .985)', boxShadow: '0 -20px 60px -20px rgb(var(--shadow-rgb) / .55)', borderTop: '1px solid rgb(var(--line-rgb) / var(--line-a))', borderLeft: '1px solid rgb(var(--line-rgb) / var(--line-a))' }}>
        {ave && (
          <>
            <div className="shrink-0 touch-none border-b px-5 pb-3 pt-2 md:pt-4" style={{ borderColor: 'rgb(var(--line-rgb) / .1)' }} onPointerDown={ds} onPointerMove={dm} onPointerUp={de} onPointerCancel={de}>
              <span className="mx-auto mb-2 block h-1.5 w-12 rounded-full bg-[rgb(var(--amb-text-rgb)/0.3)] md:hidden" aria-hidden="true" />
              <div className="flex items-start gap-3">
                <div className="min-w-0 flex-1">
                  <p className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold" style={tag(piso.color)}><Binoculars size={13} aria-hidden="true" />{piso.label}</p>
                  <h3 className="mt-2 font-display text-[1.9rem] font-bold leading-[1.05] t-main">{ave.title}</h3>
                  {ave.scientific && <p className="mt-0.5 font-display text-lg italic t-accent">{ave.scientific}</p>}
                  {(ave.english || ave.otherNames) && (
                    <p className="mt-1 text-sm t-muted">
                      {ave.english && <span lang="en">{ave.english}</span>}{ave.english && ave.otherNames && ' · '}{ave.otherNames && <span>También: {ave.otherNames}</span>}
                    </p>
                  )}
                </div>
                <button ref={closeRef} type="button" onClick={onClose} aria-label="Cerrar ficha" className="ring-focus tap grid shrink-0 place-items-center rounded-full t-main" style={{ background: 'rgb(var(--amb-text-rgb) / .08)', boxShadow: 'inset 0 0 0 1px rgb(var(--line-rgb) / .12)' }}><X size={20} aria-hidden="true" /></button>
              </div>
            </div>

            <div ref={body} className="no-scrollbar min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain px-5 pb-6 pt-4">
              <ul className="flex flex-wrap gap-1.5" aria-label="Características">
                {uicn && <li className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold" style={tag(uicn.color)} title="Estado de conservación (UICN)"><span className="font-mono">{ave.uicn}</span>{uicn.label}</li>}
                {ave.endemica && <li className="rounded-full px-2.5 py-1 text-xs font-semibold" style={tag('#d9a043')}>{ave.endemica === 'casi' ? 'Casi endémica' : 'Endémica'}</li>}
                {ave.migratoria && <li className="rounded-full px-2.5 py-1 text-xs font-medium t-main" style={{ background: 'rgb(var(--amb-text-rgb) / .07)', boxShadow: 'inset 0 0 0 1px rgb(var(--line-rgb) / .12)' }}>{ave.migratoria}</li>}
                {ave.family && <li className="rounded-full px-2.5 py-1 text-xs font-medium t-main" style={{ background: 'rgb(var(--amb-text-rgb) / .07)', boxShadow: 'inset 0 0 0 1px rgb(var(--line-rgb) / .12)' }}>Familia {ave.family}</li>}
              </ul>

              <button type="button" onClick={() => onGallery?.(ave)} className="ring-focus group relative block w-full overflow-hidden rounded-2xl" aria-label={`Ampliar fotos de ${ave.title}`}>
                <SmartImg vtTarget media={ave.cover} fallback={ave} alt={`${ave.title}${ave.scientific ? ` (${ave.scientific})` : ''}`} className="aspect-[4/3] w-full object-cover transition duration-500 group-hover:scale-105" />
                <span className="absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-full bg-black/70 px-2.5 py-1 text-xs font-semibold text-white"><Images size={13} aria-hidden="true" />{fotos > 1 ? `${fotos} fotos` : 'Ampliar'}</span>
              </button>

              {/* Escuchar su canto */}
              <section aria-labelledby="ave-canto">
                <Titulo icon={Mic} id="ave-canto">Escuchar su canto</Titulo>
                <AudioChip audio={ave.audio} title={ave.title} onError={() => setAudioFail(true)} className="data-panel rounded-2xl p-2.5 pr-3.5"
                  fallback={(
                    <p role="status" className="data-panel flex items-start gap-2.5 rounded-2xl p-3 text-sm t-muted">
                      <MicOff size={17} className="mt-0.5 shrink-0" aria-hidden="true" />
                      <span>{audioFail || ave.audio ? 'No se pudo cargar la grabación (revisa tu conexión).' : 'Aún no hay grabación del canto de esta especie en la hoja.'}</span>
                    </p>
                  )} />
                {cantoPage && <a href={cantoPage.url} target="_blank" rel="noopener noreferrer" className="ring-focus mt-2 inline-flex items-center gap-1.5 text-sm font-semibold underline-offset-4 hover:underline t-accent">Ficha de la grabación en {cantoPage.site}<ExternalLink size={14} aria-hidden="true" /><span className="sr-only"> (se abre en una pestaña nueva)</span></a>}
              </section>

              {/* Video de muestra (solo si la hoja lo trae) */}
              {videos.length > 0 && (
                <section aria-labelledby="ave-video" className="space-y-3">
                  <Titulo icon={Clapperboard} id="ave-video">{videos.length > 1 ? 'Videos de muestra' : 'Video de muestra'}</Titulo>
                  {videos.map((v) => <BirdVideo key={v.url} video={v} title={ave.title} poster={ave.cover} />)}
                </section>
              )}

              {descs.length > 0 && (
                <section aria-label="Descripción" className="space-y-2">
                  {descs.map((d, i) => <p key={i} className="text-[15px] leading-relaxed t-main">{descs.length > 1 && <strong className="font-semibold">{d.label}: </strong>}{d.value}</p>)}
                </section>
              )}

              {ficha.map((sec) => (
                <section key={sec.id} aria-labelledby={`ave-${sec.id}`}>
                  <Titulo icon={ICONO[sec.id] ?? Leaf} id={`ave-${sec.id}`}>{sec.titulo}</Titulo>
                  <dl className="data-panel rounded-2xl px-4">
                    {sec.filas.map((f, i, all) => (
                      <div key={`${f.label}-${i}`} className={`grid gap-0.5 py-2.5 ${all.length === 1 && f.label.toLowerCase() === sec.titulo.toLowerCase() ? '' : 'sm:grid-cols-[8.5rem_1fr] sm:gap-3'}`} style={i ? { borderTop: '1px solid rgb(var(--line-rgb) / .1)' } : undefined}>
                        {/* Si la sección tiene un solo dato con el mismo nombre (p. ej. Fuente), la etiqueta queda solo para lectores de pantalla */}
                        <dt className={sec.filas.length === 1 && f.label.toLowerCase() === sec.titulo.toLowerCase() ? 'sr-only' : 'text-xs font-semibold uppercase tracking-wide t-muted sm:pt-0.5'}>{f.label}</dt>
                        <dd className="text-sm leading-relaxed t-main" style={f.code && UICN[f.code] ? { color: inkFor(UICN[f.code].color, theme), fontWeight: 600 } : undefined}>{f.value}</dd>
                      </div>
                    ))}
                  </dl>
                </section>
              ))}

              {/* Páginas oficiales registradas en la hoja + referencias avifaunísticas */}
              {(oficiales.some((l) => l.kind !== 'canto') || refs.length > 0) && (
                <section aria-labelledby="ave-links" className="space-y-2">
                  <Titulo icon={Globe} id="ave-links">Visitar páginas oficiales</Titulo>
                  {oficiales.filter((l) => l.kind !== 'canto').length > 0 && (
                    <ul className="space-y-2">
                      {oficiales.filter((l) => l.kind !== 'canto').map((l) => (
                        <li key={l.url}>
                          <a href={l.url} target="_blank" rel="noopener noreferrer" className="data-panel ring-focus tap flex items-center gap-3 rounded-2xl px-3.5 py-2.5 transition hover:brightness-110">
                            {l.kind === 'mapa' ? <MapPin size={18} className="shrink-0 t-accent" aria-hidden="true" /> : <Globe size={18} className="shrink-0 t-accent" aria-hidden="true" />}
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-sm font-semibold t-main">{!l.label || l.label === l.site ? l.site : l.label.toLowerCase().includes(l.site.toLowerCase()) ? l.label : `${l.label} · ${l.site}`}</span>
                              <span className="block truncate text-xs t-muted">{l.url.replace(/^https?:\/\/(www\.)?/, '')}</span>
                            </span>
                            <ExternalLink size={16} className="shrink-0 t-muted" aria-hidden="true" /><span className="sr-only">(se abre en una pestaña nueva)</span>
                          </a>
                        </li>
                      ))}
                    </ul>
                  )}
                  {refs.length > 0 && (
                    <>
                      <p className="pt-1 text-xs t-muted">Referencias avifaunísticas · búsqueda por <em>{ave.scientific}</em></p>
                      <ul className="flex flex-wrap gap-2">
                        {refs.map((r) => (
                          <li key={r.url}>
                            <a href={r.url} target="_blank" rel="noopener noreferrer" title={r.note} className="glass-chip ring-focus tap inline-flex items-center gap-1.5 rounded-full px-3.5 text-sm font-semibold t-main transition hover:brightness-125">
                              {r.label}<ExternalLink size={13} className="t-muted" aria-hidden="true" /><span className="sr-only"> — {r.note} (se abre en una pestaña nueva)</span>
                            </a>
                          </li>
                        ))}
                      </ul>
                    </>
                  )}
                </section>
              )}
            </div>
          </>
        )}
      </aside>
    </>
  );
}
