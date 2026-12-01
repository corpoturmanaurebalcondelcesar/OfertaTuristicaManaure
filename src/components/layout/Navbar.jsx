import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CloudOff, Database, Menu, Radio, X } from 'lucide-react';
import useDTIData from '../../hooks/useDTIData';

export const NAV = [
  ['territorio', null, 'Territorio DTI'],
  ['atractivos', 'AtractivosTuristicos', 'Atractivos'],
  ['aves', 'Aves', 'Aves'],
  ['alojamientos', 'OfertaAlojamientos', 'Alojamientos'],
  ['deportes', 'ServiciosDeportivos', 'Aventura'],
  ['magia', 'LugaresRealismoMagico', 'Realismo mágico'],
];
const STATUS = {
  hoja: { Icon: Radio, text: 'En vivo', hint: 'Datos en vivo desde Google Sheets' },
  cache: { Icon: Database, text: 'Caché', hint: 'Datos en caché; actualizando desde Google Sheets' },
  respaldo: { Icon: CloudOff, text: 'Sin conexión', hint: 'Sin conexión con la hoja: se muestran datos locales' },
};
export const navLinks = (bySection) => NAV.filter(([, sec]) => !sec || bySection[sec]?.length);

export default function Navbar() {
  const { bySection, origin, loading, stats } = useDTIData();
  const [active, setActive] = useState('inicio'), [scrolled, setScrolled] = useState(false), [open, setOpen] = useState(false);
  const links = navLinks(bySection);
  useEffect(() => { const f = () => setScrolled(window.scrollY > 24); f(); window.addEventListener('scroll', f, { passive: true }); return () => window.removeEventListener('scroll', f); }, []);
  useEffect(() => {
    const els = ['inicio', ...links.map(([id]) => id)].map((id) => document.getElementById(id)).filter(Boolean);
    if (!('IntersectionObserver' in window) || !els.length) return;
    const io = new IntersectionObserver((es) => es.forEach((e) => e.isIntersecting && setActive(e.target.id)), { rootMargin: '-45% 0px -50% 0px' });
    els.forEach((e) => io.observe(e));
    return () => io.disconnect();
  }, [links.length]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!open) return; const k = (e) => e.key === 'Escape' && setOpen(false); window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, [open]);
  const st = STATUS[origin] ?? STATUS.respaldo;
  const Badge = ({ className = '' }) => (
    <span title={st.hint} role="status" aria-label={st.hint} className={`glass-chip hud-label inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-2 !text-[0.62rem] t-muted ${className}`}>
      <st.Icon size={12} className={loading && origin !== 'hoja' ? 'animate-pulse t-accent' : 't-accent'} aria-hidden="true" />{st.text}
    </span>
  );
  return (
    <header className="fixed inset-x-0 top-0 z-40 px-3 sm:px-6" style={{ paddingTop: 'max(0.75rem, env(safe-area-inset-top))' }}>
      <nav aria-label="Principal" className={`${scrolled || open ? 'glass-strong' : 'glass'} mx-auto flex max-w-7xl items-center gap-3 rounded-full py-1.5 pl-5 pr-1.5 transition-all duration-500`}>
        <a href="#inicio" className="ring-focus flex shrink-0 flex-col leading-none" aria-label="Manaure, inicio" onClick={() => setOpen(false)}>
          <span className="font-display text-xl font-bold t-main">Manaure</span>
          <span className="hud-label !text-[0.55rem] t-accent">Balcón del Cesar</span>
        </a>
        <ul className="ml-auto hidden min-w-0 items-center gap-1 text-sm lg:flex">
          {links.map(([id, , label]) => (
            <li key={id}>
              <a href={`#${id}`} aria-current={active === id ? 'true' : undefined} className="ring-focus relative block whitespace-nowrap rounded-full px-3.5 py-2.5 font-medium t-muted transition hover:brightness-150">
                {active === id && <motion.span layoutId="nav-pill" className="absolute inset-0 rounded-full" style={{ background: 'rgb(var(--amb-accent-rgb) / 0.18)', boxShadow: 'inset 0 0 0 1px rgb(var(--amb-accent-rgb) / 0.4)' }} transition={{ type: 'spring', stiffness: 400, damping: 34 }} />}
                <span className={`relative ${active === id ? 't-main' : ''}`}>{label}</span>
              </a>
            </li>
          ))}
        </ul>
        <Badge className="ml-auto hidden md:inline-flex lg:ml-0" />
        <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-controls="menu-movil" aria-label={open ? 'Cerrar menú' : 'Abrir menú'} className="ring-focus tap ml-auto grid place-items-center rounded-full t-main md:ml-0 lg:hidden" style={{ background: 'rgb(245 242 233 / .1)' }}>
          {open ? <X size={22} aria-hidden="true" /> : <Menu size={22} aria-hidden="true" />}
        </button>
      </nav>
      <AnimatePresence>
        {open && (
          <motion.div id="menu-movil" initial={{ opacity: 0, y: -8, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -8, scale: 0.98 }} transition={{ duration: 0.2 }}
            className="glass-strong mx-auto mt-2 max-w-7xl overflow-hidden rounded-3xl p-2 lg:hidden">
            <ul>
              {links.map(([id, , label]) => (
                <li key={id}><a href={`#${id}`} onClick={() => setOpen(false)} aria-current={active === id ? 'true' : undefined} className={`ring-focus flex min-h-[48px] items-center rounded-2xl px-4 text-base font-medium ${active === id ? 't-main' : 't-muted'}`} style={active === id ? { background: 'rgb(var(--amb-accent-rgb) / .16)' } : undefined}>{label}</a></li>
              ))}
            </ul>
            <div className="flex items-center justify-between gap-2 border-t border-white/10 px-3 pb-1 pt-3">
              <Badge />
              <span className="text-sm t-muted">{stats.oferentes} oferentes · {stats.experiencias} experiencias</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
