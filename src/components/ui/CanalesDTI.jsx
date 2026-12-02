import { Globe, Phone } from 'lucide-react';
import { Instagram, WhatsApp } from './Marcas';
import { safeHref } from '../../lib/safe';

const base = 'ring-focus tap inline-flex items-center justify-center gap-2 rounded-full font-semibold transition active:scale-[0.98]';
/** Botones de conversión: WhatsApp (primario) · Instagram · Reservar/Web. size: 'lg' (drawer) | 'sm' (tarjetas). */
export default function CanalesDTI({ op, size = 'lg', className = '' }) {
  const L = op.links ?? {}, l = { whatsapp: safeHref(L.whatsapp), instagram: safeHref(L.instagram), bookingOrWeb: safeHref(L.bookingOrWeb), phone: L.phone }, pad = size === 'lg' ? 'px-5 py-3 text-[15px]' : 'px-3.5 py-2 text-sm';
  const web = l.bookingOrWeb, isBooking = /airbnb|hotelsync|tripadvisor|booking/i.test(web || '');
  const tel = !l.whatsapp && l.phone ? l.phone.replace(/[^\d+]/g, '') : '';
  if (!l.whatsapp && !l.instagram && !web && !tel) return null;
  return (
    <div className={`flex flex-wrap gap-2 ${className}`}>
      {l.whatsapp && (
        <a href={l.whatsapp} target="_blank" rel="noopener noreferrer" aria-label={`Escribir por WhatsApp a ${op.title}`} className={`${base} ${pad} min-w-[8.5rem] flex-1 text-white shadow-lg`} style={{ background: 'var(--dti-wa)', boxShadow: '0 10px 30px -12px rgb(31 157 85 / .8)' }}>
          <WhatsApp width={size === 'lg' ? 20 : 17} height={size === 'lg' ? 20 : 17} />WhatsApp
        </a>
      )}
      {l.instagram && (
        <a href={l.instagram} target="_blank" rel="noopener noreferrer" aria-label={`Instagram de ${op.title}`} className={`${base} ${pad} min-w-[8.5rem] flex-1 t-main`} style={{ background: 'rgb(var(--amb-text-rgb) / .1)', boxShadow: 'inset 0 0 0 1px rgb(var(--amb-text-rgb) / .28)' }}>
          <Instagram width={size === 'lg' ? 19 : 16} height={size === 'lg' ? 19 : 16} />Instagram
        </a>
      )}
      {web && size === 'lg' && (
        <a href={web} target="_blank" rel="noopener noreferrer" className={`${base} ${pad} basis-full t-main underline-offset-4 hover:underline`}>
          <Globe size={18} aria-hidden="true" />{isBooking ? 'Reservar' : 'Sitio web'}
        </a>
      )}
      {tel && safeHref(`tel:${tel}`) && <a href={safeHref(`tel:${tel}`)} className={`${base} ${pad} flex-1 t-main`} style={{ background: 'rgb(var(--amb-text-rgb) / .1)' }}><Phone size={17} aria-hidden="true" />Llamar</a>}
    </div>
  );
}
