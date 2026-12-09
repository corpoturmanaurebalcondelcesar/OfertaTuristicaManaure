// Secciones del sitio y reglas para ubicar cada fila del Google Sheet. Una columna "Seccion" con el ID (o un alias) manda sobre cualquier regla.
import { nk } from '../lib/fotos';

export const SECTIONS = {
  HeroManaure: { label: 'Inicio', aliases: ['hero', 'inicio', 'portada', 'carrusel', 'banner'] },
  AtractivosTuristicos: { label: 'Atractivos turísticos', aliases: ['atractivos', 'atractivo', 'turismo', 'patrimonio', 'lugares'] },
  Aves: { label: 'Aves del Perijá', aliases: ['ave', 'avistamiento', 'ornitologia', 'avesdelperija'] },
  ServiciosDeportivos: { label: 'Servicios deportivos', aliases: ['deportes', 'deportivos', 'deporte', 'aventura', 'serviciosdeportivos'] },
  LugaresRealismoMagico: { label: 'Realismo mágico', aliases: ['realismomagico', 'magia', 'magico', 'lugaresmagicos', 'lugaresconmagia'] },
  Vallenato: { label: 'Vallenato', aliases: ['vallenato', 'musicavallenata'] }, // pestaña de Atractivos; filas del Sheet con Seccion = Vallenato
};
export const SECTION_ORDER = Object.keys(SECTIONS);
const INDEX = Object.entries(SECTIONS).flatMap(([id, s]) => [[nk(id), id], ...s.aliases.map((a) => [nk(a), id])]);
export const normalizeSection = (raw) => { const k = nk(raw); return k ? INDEX.find(([a]) => a === k)?.[1] ?? null : null; };

const RULES = [
  ['Aves', /\b(aves?|ornitolog\w*|pajaros?)\b/],
  ['LugaresRealismoMagico', /realismo|magic[oa]/],
  // Hospedajes: sin sección de catálogo propia; se publican solo como operadores (mapa, directorio, buscador)
  [null, /alojamiento|glamping|hostal|hotel|ecolodge|cabana|hospedaje|campestre|posada/],
  ['ServiciosDeportivos', /aventura|parapente|deporte|senderismo|trekking|camping|cuatrimoto|motos?\b|canopy|paintball|torrentismo|ciclo/],
];
export function inferSection(text) {
  const t = String(text ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  const hit = RULES.find(([, rx]) => rx.test(t));
  return hit ? hit[0] : 'AtractivosTuristicos';
}
export function canonCategory(tipo) {
  const t = String(tipo ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  if (!t) return '';
  if (/alojamiento|glamping|hostal|hotel|ecolodge|campestre/.test(t)) return 'Alojamiento';
  if (/parapente|aventura|deporte/.test(t)) return 'Aventura';
  if (/agencia|gremio|plataforma|comunitario/.test(t)) return 'Aliados y operadores';
  if (/ecotur|operador/.test(t)) return 'Ecoturismo';
  if (/mirador|sitio tur|centro tur|recreacion|gastronom/.test(t)) return 'Miradores y recreación';
  return String(tipo).split('/')[0].trim();
}
