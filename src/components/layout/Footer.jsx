import { MessageCircle } from 'lucide-react';
import useDTIData from '../../hooks/useDTIData';
import { navLinks } from './Navbar';
import { WA } from '../ui/Contacto';

const ORIGIN = { hoja: 'Datos en vivo de la hoja SI OfertaTuristica', cache: 'Datos en caché del navegador', respaldo: 'Datos locales de respaldo' };
export default function Footer() {
  const { bySection, origin, updatedAt } = useDTIData();
  const hora = updatedAt ? new Date(updatedAt).toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' }) : '';
  return (
    <footer className="mx-auto max-w-7xl px-4 pb-10 pt-6 sm:px-6 lg:px-8">
      <div className="glass rounded-[2rem] p-6 sm:p-10">
        <div className="grid gap-10 md:grid-cols-[1.4fr_1fr_1fr]">
          <div>
            <p className="hud-label t-accent">Corpotur Manaure</p>
            <p className="mt-2 font-script text-4xl t-main">Balcón del Cesar</p>
            <p className="mt-3 max-w-sm text-sm leading-relaxed t-muted">Montaña, río, café y vallenato en la Serranía del Perijá. Confirma precios y disponibilidad con cada oferente.</p>
          </div>
          <nav aria-label="Secciones">
            <p className="hud-label t-muted">Explora</p>
            <ul className="mt-3 space-y-2 text-sm">{navLinks(bySection).map(([id, , label]) => <li key={id}><a href={`#${id}`} className="ring-focus t-main hover:underline">{label}</a></li>)}</ul>
          </nav>
          <div>
            <p className="hud-label t-muted">Contacto</p>
            {WA && <a href={`https://wa.me/${WA}?text=${encodeURIComponent('Hola Corpotur, quiero información sobre Manaure.')}`} target="_blank" rel="noopener noreferrer" className="bg-accent ring-focus mt-3 inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold transition hover:brightness-110"><MessageCircle size={16} aria-hidden="true" />Escríbenos</a>}
          </div>
        </div>
        <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t pt-5 text-xs t-muted border-amb">
          <p>© {new Date().getFullYear()} Corpotur Manaure, Balcón del Cesar.</p>
          <p className="font-mono">{ORIGIN[origin]}{hora && origin === 'hoja' ? ` · ${hora}` : ''}</p>
        </div>
      </div>
    </footer>
  );
}
