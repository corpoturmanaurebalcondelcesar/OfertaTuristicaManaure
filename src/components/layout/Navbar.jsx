import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Menu, Moon, Search, Sun, SunMoon, X } from 'lucide-react';
import useTheme from '../../hooks/useTheme';
import { cycleTheme } from '../../lib/theme';
import { openSearch } from '../ui/BuscadorDTI';
import useDTIData from '../../hooks/useDTIData';

// 4 secciones: [id del ancla, sección del Sheet que debe tener filas (null = siempre), etiqueta].
// Productos vive como pestaña de Operadores; Aventura · Vallenato · Realismo mágico como pestañas de Atractivos.
export const NAV = [
  ['territorio', null, 'Territorio DTI'],
  ['operadores', null, 'Operadores'],
  ['aves', 'Aves', 'Aves'],
  ['atractivos', null, 'Atractivos'],
];
export const navLinks = (bySection) => NAV.filter(([, sec]) => !sec || bySection[sec]?.length);

const THEME_UI = {
  auto: [SunMoon, 'Tema automático (día de 6:00 a 18:00). Cambiar a día'],
  day: [Sun, 'Tema día. Cambiar a noche'],
  night: [Moon, 'Tema noche. Cambiar a automático'],
};
/** Ciclo día/noche: automático → día → noche. */
function ThemeButton() {
  const { pref, theme } = useTheme();
  const [Icon, label] = THEME_UI[pref] ?? THEME_UI.auto;
  return (
    <button type="button" onClick={cycleTheme} aria-label={label} title={`${label} · ahora: ${theme === 'day' ? 'día' : 'noche'}`}
      className="ring-focus tap grid shrink-0 place-items-center rounded-full t-main transition hover:brightness-125" style={{ background: 'rgb(var(--amb-text-rgb) / .08)', boxShadow: 'inset 0 0 0 1px rgb(var(--amb-text-rgb) / .12)' }}>
      <Icon size={18} aria-hidden="true" />
    </button>
  );
}

export default function Navbar() {
  const { bySection, stats } = useDTIData();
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
  return (
    <header className="fixed inset-x-0 top-0 z-40 px-3 sm:px-6" style={{ paddingTop: 'max(0.75rem, env(safe-area-inset-top))', viewTransitionName: 'dti-nav' }}>
      <nav aria-label="Principal" className={`${scrolled || open ? 'glass-strong' : 'glass'} mx-auto flex max-w-7xl items-center gap-3 rounded-full py-1.5 pl-5 pr-1.5 transition-all duration-500`}>
        <a href="#inicio" className="ring-focus flex shrink-0 flex-col leading-none" aria-label="Manaure, inicio" onClick={() => setOpen(false)}>
          <span className="font-display text-xl font-bold t-main">Manaure</span>
          <span className="hud-label !text-[0.55rem] t-accent">Balcón del Cesar</span>
        </a>
        <ul className="ml-auto hidden min-w-0 items-center gap-1 text-sm md:flex">
          {links.map(([id, , label]) => (
            <li key={id}>
              <a href={`#${id}`} aria-current={active === id ? 'true' : undefined} className="ring-focus relative block whitespace-nowrap rounded-full px-3 py-3 font-medium t-muted transition hover:brightness-150 lg:px-4">
                {active === id && <motion.span layoutId="nav-pill" className="absolute inset-0 rounded-full" style={{ background: 'rgb(var(--amb-accent-rgb) / 0.18)', boxShadow: 'inset 0 0 0 1px rgb(var(--amb-accent-rgb) / 0.4)' }} transition={{ type: 'spring', stiffness: 400, damping: 34 }} />}
                <span className={`relative ${active === id ? 't-main' : ''}`}>{label}</span>
              </a>
            </li>
          ))}
        </ul>
        <button type="button" onClick={() => { setOpen(false); openSearch(); }} aria-label="Buscar experiencias, lugares y oferentes (asistente turístico)" aria-keyshortcuts="Control+K Meta+K"
          className="ring-focus tap ml-auto inline-flex shrink-0 items-center gap-2 rounded-full px-3 text-sm t-muted transition hover:brightness-150 md:ml-2 lg:pr-2" style={{ background: 'rgb(var(--amb-text-rgb) / .08)', boxShadow: 'inset 0 0 0 1px rgb(var(--amb-text-rgb) / .12)' }}>
          <Search size={18} className="t-main" aria-hidden="true" /><span className="hidden xl:inline">Asistente</span>
          <kbd className="hidden rounded-md border border-[rgb(var(--amb-text-rgb)/0.15)] px-1.5 font-mono text-[10px] xl:inline">Ctrl K</kbd>
        </button>
        <ThemeButton />
        <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-controls="menu-movil" aria-label={open ? 'Cerrar menú' : 'Abrir menú'} className="ring-focus tap grid place-items-center rounded-full t-main md:hidden" style={{ background: 'rgb(var(--amb-text-rgb) / .1)' }}>
          {open ? <X size={22} aria-hidden="true" /> : <Menu size={22} aria-hidden="true" />}
        </button>
      </nav>
      <AnimatePresence>
        {open && (
          <motion.div id="menu-movil" data-lenis-prevent initial={{ opacity: 0, y: -8, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -8, scale: 0.98 }} transition={{ duration: 0.2 }}
            className="glass-strong mx-auto mt-2 max-h-[calc(100dvh-6.5rem)] max-w-7xl overflow-y-auto overscroll-contain rounded-3xl p-2 md:hidden">
            <ul>
              {links.map(([id, , label]) => (
                <li key={id}><a href={`#${id}`} onClick={() => setOpen(false)} aria-current={active === id ? 'true' : undefined} className={`ring-focus flex min-h-[48px] items-center rounded-2xl px-4 text-base font-medium ${active === id ? 't-main' : 't-muted'}`} style={active === id ? { background: 'rgb(var(--amb-accent-rgb) / .16)' } : undefined}>{label}</a></li>
              ))}
            </ul>
            <p className="border-t border-[rgb(var(--amb-text-rgb)/0.1)] px-4 pb-1 pt-3 text-sm t-muted">{stats.oferentes} oferentes · {stats.experiencias} experiencias</p>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
