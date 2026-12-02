import { Globe, Mail, MessageCircle, Phone } from 'lucide-react';
import { Airbnb, Facebook, Instagram, Tiktok, Youtube } from './Marcas';
import { safeHref } from '../../lib/safe';

export const cop = new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 });
export const WA = String(import.meta.env?.VITE_WHATSAPP ?? '').replace(/\D/g, '');
export const priceLabel = (it) => (it.price ? `${it.priceFrom ? 'Desde ' : ''}${cop.format(it.price)}` : it.priceText && it.priceText.length <= 28 ? it.priceText : '');
export const waLink = (item) => {
  if (item.links?.whatsapp) return safeHref(item.links.whatsapp);
  const n = item.contact?.whatsapp || WA; if (!n) return '';
  return safeHref(`https://wa.me/${String(n).replace(/\D/g, '')}?text=${encodeURIComponent(`Hola${item.title ? ` ${item.title}` : ''}, vi tu oferta en la web de Manaure Balcón del Cesar y quiero más información.`)}`);
};
const chip = 'glass-chip ring-focus inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-medium t-main transition hover:brightness-125';
const REDES = [['instagram', Instagram, 'Instagram'], ['facebook', Facebook, 'Facebook'], ['tiktok', Tiktok, 'TikTok'], ['youtube', Youtube, 'YouTube'], ['airbnb', Airbnb, 'Airbnb'], ['web', Globe, 'Sitio web']];

/** WhatsApp (del oferente o, si no hay, el de Corpotur) + redes, web, teléfono (tel:) y correo (mailto:). */
export default function Contacto({ item, compact = false }) {
  const raw = item.contact ?? {}, c = Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, k === 'phone' || k === 'whatsapp' ? v : safeHref(k === 'email' && v ? `mailto:${String(v).replace(/^mailto:/i, '')}` : v)])), wa = waLink(item);
  return (
    <div className="flex flex-wrap gap-2">
      {wa && <a href={wa} target="_blank" rel="noopener noreferrer" className="bg-accent ring-focus inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition hover:brightness-110"><MessageCircle size={14} aria-hidden="true" />WhatsApp</a>}
      {REDES.filter(([k]) => c[k] && (!compact || ['web', 'instagram'].includes(k))).map(([k, Icon, label]) => <a key={k} href={c[k]} target="_blank" rel="noopener noreferrer" className={chip}><Icon width={14} height={14} />{label}</a>)}
      {c.phone && !c.whatsapp && safeHref(`tel:${String(c.phone).split('/')[0].replace(/[^\d+]/g, '')}`) && <a href={safeHref(`tel:${String(c.phone).split('/')[0].replace(/[^\d+]/g, '')}`)} className={chip}><Phone size={14} aria-hidden="true" />Llamar</a>}
      {c.email && <a href={c.email} className={chip}><Mail size={14} aria-hidden="true" />Correo</a>}
    </div>
  );
}
