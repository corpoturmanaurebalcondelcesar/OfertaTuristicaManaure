import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { isMorphing } from '../../lib/viewTransitions';
import { ChevronLeft, ChevronRight, Clock, MapPin, Users, X } from 'lucide-react';
import SmartImg from '../ui/SmartImg';
import Contacto, { cop, priceLabel } from '../ui/Contacto';
import AudioBirdPlayer from './AudioBirdPlayer';
import { PRIORITY, useAmbientClaim } from '../../hooks/useAmbientPalette';
import { useScrollLock } from '../../lib/lenis';

const FOCUSABLE = 'a[href],button:not([disabled]),input,video[controls],audio[controls],[tabindex]:not([tabindex="-1"])';

function Offers({ offers }) {
  if (!offers?.length) return null;
  return (
    <div>
      <h3 className="hud-label t-accent">Ofertas y tarifas</h3>
      <ul className="mt-3 space-y-3">
        {offers.map((o) => (
          <li key={o.id} className="glass-chip rounded-2xl p-4">
            <div className="flex items-start justify-between gap-3">
              <p className="font-display font-bold t-main">{o.title}</p>
              <p className="shrink-0 text-right text-sm font-semibold t-accent">{o.price ? cop.format(o.price) : o.priceText}</p>
            </div>
            {(o.duration || o.capacity) && <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs t-muted">
              {o.duration && <span className="inline-flex items-center gap-1"><Clock size={13} aria-hidden="true" />{o.duration}</span>}
              {o.capacity && <span className="inline-flex items-center gap-1"><Users size={13} aria-hidden="true" />{o.capacity}</span>}
            </p>}
            {o.description && <p className="mt-2 text-sm leading-relaxed t-muted">{o.description}</p>}
            {o.includes.length > 0 && <ul className="mt-2 flex flex-wrap gap-1.5">{o.includes.map((x) => <li key={x} className="rounded-full px-2.5 py-0.5 text-[11px] t-main" style={{ background: 'rgb(var(--amb-accent-rgb) / 0.14)' }}>{x}</li>)}</ul>}
            {o.excludes.length > 0 && <p className="mt-2 text-xs t-muted"><strong className="t-main">No incluye:</strong> {o.excludes.join(', ')}</p>}
            {o.requirements && <p className="mt-1 text-xs t-muted"><strong className="t-main">Requisitos:</strong> {o.requirements}</p>}
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function MediaGalleryModal({ item, onClose }) {
  const [i, setI] = useState(0);
  const dlg = useRef(null), closeRef = useRef(null);
  const files = item?.files ?? [], n = files.length;
  const cur = files[Math.min(i, Math.max(n - 1, 0))];
  useEffect(() => { setI(0); }, [item]);
  useAmbientClaim('modal', cur, PRIORITY.modal, !!item);
  useScrollLock(!!item); // el fondo de toda la app adopta la paleta del medio abierto

  const go = useCallback((d) => setI((x) => (n ? (x + d + n) % n : 0)), [n]);
  useEffect(() => {
    if (!item) return;
    const prev = document.activeElement;
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus();
    const onKey = (e) => {
      if (e.key === 'Escape') return onClose();
      if (e.key === 'Tab' && dlg.current) {
        const f = [...dlg.current.querySelectorAll(FOCUSABLE)].filter((x) => x.offsetParent !== null);
        if (!f.length) return;
        const first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); } else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
        return;
      }
      if (n > 1 && !/INPUT|VIDEO|AUDIO/.test(document.activeElement?.tagName ?? '')) { if (e.key === 'ArrowRight') go(1); if (e.key === 'ArrowLeft') go(-1); }
    };
    window.addEventListener('keydown', onKey);
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = ''; prev?.focus?.(); };
  }, [item, onClose, go, n]);

  const price = item ? priceLabel(item) : '';
  return (
    <AnimatePresence custom={isMorphing()}>
      {item && (
        <motion.div initial={isMorphing() ? false : { opacity: 0 }} animate={{ opacity: 1 }} exit="exit" variants={{ exit: (vt) => ({ opacity: 0, transition: { duration: vt ? 0 : 0.25 } }) }} transition={{ duration: 0.25 }} data-lenis-prevent className="fixed inset-0 z-[90] grid place-items-center p-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:p-6" style={{ background: 'rgb(var(--amb-bg-rgb) / 0.78)', backdropFilter: 'blur(6px)' }} onClick={onClose}>
          <motion.div ref={dlg} role="dialog" aria-modal="true" aria-labelledby="modal-title" onClick={(e) => e.stopPropagation()} initial={isMorphing() ? false : { opacity: 0, y: 24, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit="exit" variants={{ exit: (vt) => (vt ? { opacity: 0, transition: { duration: 0 } } : { opacity: 0, y: 16, scale: 0.98 }) }} transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }} className="glass-strong grid max-h-[94dvh] w-full max-w-6xl overflow-y-auto overscroll-contain lg:overflow-hidden rounded-[2rem] lg:grid-cols-[1.25fr_1fr]">
            <div className="flex min-h-0 flex-col gap-3 p-3 sm:p-4">
              <div className="relative grid min-h-[34dvh] flex-1 place-items-center overflow-hidden rounded-2xl bg-black/40">
                {n > 0 ? (
                  <AnimatePresence mode="wait">
                    <motion.div key={cur?.url} initial={isMorphing() ? false : { opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }} className="grid h-full w-full place-items-center">
                      {cur?.type === 'video' ? <video data-vt-target="" src={`${cur.url}#t=0.1`} controls playsInline preload="metadata" aria-label={`${item.title}, video ${i + 1} de ${n}`} className="max-h-[62dvh] w-full object-contain" /> : <SmartImg vtTarget media={cur} fallback={item} lazy={false} alt={`${item.title}, foto ${i + 1} de ${n}`} className="max-h-[62dvh] w-auto max-w-full object-contain" />}
                    </motion.div>
                  </AnimatePresence>
                ) : <SmartImg vtTarget fallback={item} lazy={false} alt={item.title} className="max-h-[62dvh] w-auto max-w-full object-contain" />}
                {n > 1 && (<>
                  <button type="button" onClick={() => go(-1)} aria-label="Anterior" className="glass-chip ring-focus absolute left-3 top-1/2 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-full t-main"><ChevronLeft aria-hidden="true" /></button>
                  <button type="button" onClick={() => go(1)} aria-label="Siguiente" className="glass-chip ring-focus absolute right-3 top-1/2 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-full t-main"><ChevronRight aria-hidden="true" /></button>
                  <p aria-live="polite" className="glass-chip hud-label absolute bottom-3 right-3 rounded-full px-3 py-1 t-main">{i + 1} / {n}</p>
                </>)}
              </div>
              {n > 1 && (
                <ul className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
                  {files.map((f, k) => (
                    <li key={f.url} className="shrink-0">
                      <button type="button" onClick={() => setI(k)} aria-label={`Ir al medio ${k + 1}`} aria-current={k === i} className={`ring-focus block h-16 w-16 overflow-hidden rounded-xl transition ${k === i ? 'opacity-100' : 'opacity-55 hover:opacity-90'}`} style={{ outline: k === i ? '2px solid rgb(var(--amb-accent-rgb))' : '2px solid transparent', outlineOffset: 2 }}>
                        <SmartImg media={f} fallback={item} alt="" badge className="h-full w-full object-cover" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div className="min-h-0 space-y-5 overflow-y-auto p-5 sm:p-7">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="hud-label t-accent">{item.narrativeTag}</p>
                  <h2 id="modal-title" className="mt-1 font-display text-3xl font-extrabold leading-tight t-main">{item.title}</h2>
                  <p className="hud-label mt-1 t-muted">{item.category}</p>
                </div>
                <button ref={closeRef} type="button" onClick={onClose} aria-label="Cerrar" className="glass-chip ring-focus grid h-10 w-10 shrink-0 place-items-center rounded-full t-main"><X size={18} aria-hidden="true" /></button>
              </div>
              {item.shortDescription && <p className="leading-relaxed t-main" style={{ opacity: 0.92 }}>{item.shortDescription}</p>}
              {item.longDescription && <p className="text-sm leading-relaxed t-muted">{item.longDescription}</p>}
              <ul className="space-y-2 text-sm t-muted">
                {item.location && <li className="flex items-center gap-2"><MapPin size={16} className="shrink-0 t-accent" aria-hidden="true" />{item.location}</li>}
                {item.capacity && <li className="flex items-center gap-2"><Users size={16} className="shrink-0 t-accent" aria-hidden="true" />{item.capacity}</li>}
                {price && !item.offers?.length && <li className="font-semibold t-accent">{price}</li>}
              </ul>
              <Offers offers={item.offers} />
              {item.audio && <AudioBirdPlayer audio={item.audio} title={item.title} />}
              <Contacto item={item} />
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
