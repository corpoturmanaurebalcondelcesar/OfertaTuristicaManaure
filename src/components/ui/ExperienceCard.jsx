import { useState } from 'react';
import { motion, useMotionTemplate, useMotionValue, useReducedMotion, useSpring } from 'framer-motion';
import { Images, MapPin, Music2, Play } from 'lucide-react';
import SmartImg from './SmartImg';
import { priceLabel, waLink } from './Contacto';
import { Instagram, WhatsApp } from './Marcas';
import { AudioChip } from '../media/AudioBirdPlayer';
import { safeHref } from '../../lib/safe';
import { mediaCounts } from '../../lib/media';
import useImagePalette from '../../hooks/useImagePalette';
import { useAmbientHover } from '../../hooks/useAmbientPalette';

export default function ExperienceCard({ item, onOpen, index = 0 }) {
  const reduce = useReducedMotion();
  const [active, setActive] = useState(false);
  const hover = useAmbientHover(`card:${item.id}`, item.cover);
  const pal = useImagePalette(item.cover, active); // glow propio de la tarjeta, solo al hover/foco
  const { photos, videos } = mediaCounts(item), price = priceLabel(item);
  const wa = safeHref(item.links?.whatsapp || (item.contact?.whatsapp ? waLink(item) : '')), ig = safeHref(item.links?.instagram || item.contact?.instagram || '');
  const rx = useSpring(useMotionValue(0), { stiffness: 220, damping: 22 }), ry = useSpring(useMotionValue(0), { stiffness: 220, damping: 22 });
  const transform = useMotionTemplate`perspective(900px) rotateX(${rx}deg) rotateY(${ry}deg)`;
  const move = (e) => { if (reduce || e.pointerType !== 'mouse') return; const r = e.currentTarget.getBoundingClientRect(); ry.set(((e.clientX - r.left) / r.width - 0.5) * 7); rx.set(-((e.clientY - r.top) / r.height - 0.5) * 7); };
  const leave = () => { rx.set(0); ry.set(0); };
  return (
    <motion.article data-item-id={item.id} layout initial={{ opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.96 }} viewport={{ once: true, margin: '-40px' }} transition={{ duration: 0.5, delay: Math.min(index, 5) * 0.05, ease: [0.22, 1, 0.36, 1] }}>
      <motion.div style={{ transform, '--cg': pal.accent.join(' ') }} onPointerMove={move} onPointerLeave={leave} className="glass group flex h-full flex-col overflow-hidden rounded-3xl transition-[box-shadow,border-color] duration-500 hover:border-[rgb(var(--cg)/0.65)] hover:shadow-[0_28px_80px_-28px_rgb(var(--cg)/0.85)]">
        <button type="button" onClick={() => onOpen(item)} aria-label={`Ver detalle de ${item.title}`}
          onPointerEnter={(e) => { setActive(true); hover.onPointerEnter(e); }} onPointerLeave={(e) => { setActive(false); hover.onPointerLeave(e); }}
          onFocus={(e) => { setActive(true); hover.onFocus(e); }} onBlur={(e) => { setActive(false); hover.onBlur(e); }}
          className="ring-focus block w-full flex-1 text-left">
          <div data-vt={item.id} className="relative aspect-[4/3] overflow-hidden bg-black/30">
            <SmartImg media={item.cover} fallback={item} alt={`${item.title}, Manaure`} badge className="h-full w-full object-cover transition duration-700 group-hover:scale-[1.06]" />
            <span className="pointer-events-none absolute inset-0" style={{ background: 'linear-gradient(to top, rgb(var(--amb-bg-rgb) / 0.75), transparent 55%)' }} />
            <span className="glass-chip hud-label absolute left-3 top-3 rounded-full px-3 py-1.5 t-accent">{item.narrativeTag}</span>
            <span className="absolute bottom-3 right-3 flex gap-2 text-xs t-main">
              {photos > 1 && <span className="glass-chip flex items-center gap-1 rounded-full px-2.5 py-1"><Images size={13} aria-hidden="true" />{photos}</span>}
              {videos > 0 && <span className="glass-chip flex items-center gap-1 rounded-full px-2.5 py-1"><Play size={13} aria-hidden="true" />{videos > 1 ? videos : 'Video'}</span>}
              {item.audio && <span className="glass-chip flex items-center gap-1 rounded-full px-2.5 py-1"><Music2 size={13} aria-hidden="true" />Canto</span>}
            </span>
            {price && <span className="bg-accent absolute bottom-3 left-3 rounded-full px-3 py-1 text-xs font-semibold">{price}</span>}
          </div>
          <div className="space-y-2 p-5">
            <p className="hud-label t-muted">{item.category}</p>
            <h3 className="font-display text-xl font-bold leading-snug t-main">{item.title}</h3>
            {item.shortDescription && <p className="line-clamp-3 text-sm leading-relaxed t-muted">{item.shortDescription}</p>}
            {item.location && <p className="flex items-center gap-1.5 text-xs t-muted"><MapPin size={13} className="shrink-0 t-accent" aria-hidden="true" /><span className="truncate">{item.location}</span></p>}
          </div>
        </button>
        {item.audio && <AudioChip audio={item.audio} title={item.title} className="glass-chip mx-5 mb-5 rounded-2xl p-2.5 pr-3.5" />}
        {(wa || ig) && (
          <div className="flex gap-2 px-5 pb-5">
            {wa && <a href={wa} target="_blank" rel="noopener noreferrer" aria-label={`WhatsApp de ${item.title}`} className="ring-focus tap inline-flex flex-1 items-center justify-center gap-2 rounded-full px-4 text-sm font-semibold text-white" style={{ background: 'var(--dti-wa)' }}><WhatsApp width={17} height={17} />WhatsApp</a>}
            {ig && <a href={ig} target="_blank" rel="noopener noreferrer" aria-label={`Instagram de ${item.title}`} className="glass-chip ring-focus tap inline-flex flex-1 items-center justify-center gap-2 rounded-full px-4 text-sm font-semibold t-main"><Instagram width={16} height={16} />Instagram</a>}
          </div>
        )}
      </motion.div>
    </motion.article>
  );
}
