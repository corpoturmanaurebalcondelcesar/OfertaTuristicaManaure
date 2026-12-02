// Aves del Perijá: normalización de la pestaña "Aves" del Google Sheet (o del respaldo local) a fichas de especie.
// Encabezados flexibles (detección por contenido, no por posición). Columnas reconocidas:
//   Nombre común · Nombre científico · Familia · Orden · Piso térmico · Altitud (msnm) · Estado de conservación (UICN)
//   Endémica · Descripción · Hábitat · Dónde verla · Temporada / mejor hora · Foto · Audio / canto · Estado (Activo/Inactivo) · ID
import { colRaw, colv, lista, norm, slug } from './parse';
import { finalize, normalizeLocal } from './catalog';

/** Pisos altitudinales de la Serranía del Perijá (vertiente de Manaure). */
export const PISOS_AVES = [
  { id: 'valle', label: 'Valle cálido', sub: 'Bosque seco · < 1.000 msnm', min: 0, max: 1000, color: '#d9a043' },
  { id: 'templado', label: 'Piso templado', sub: 'Ladera cafetera · 1.000–1.800', min: 1000, max: 1800, color: '#8fbf5a' },
  { id: 'andino', label: 'Bosque andino', sub: 'Bosque de niebla · 1.800–2.700', min: 1800, max: 2700, color: '#4fae8a' },
  { id: 'paramo', label: 'Páramo', sub: 'Subpáramo y páramo · > 2.700', min: 2700, max: 3600, color: '#c9b46a' },
];
export const PISO = Object.fromEntries(PISOS_AVES.map((p) => [p.id, p]));

/** Categorías UICN (orden de amenaza ascendente). */
export const UICN = {
  LC: { label: 'Preocupación menor', color: '#5fbf86' },
  NT: { label: 'Casi amenazada', color: '#b8c74a' },
  VU: { label: 'Vulnerable', color: '#e0b23a' },
  EN: { label: 'En peligro', color: '#e8825f' },
  CR: { label: 'En peligro crítico', color: '#e0524a' },
  DD: { label: 'Datos insuficientes', color: '#9aa3a0' },
};

const F = {
  id: [/^(id|id_ave|codigo|cod)$/],
  comun: [/^(nombre_?comun|nombre_comun_del_ave|nombre|ave|especie_comun|nombre_del_ave|titulo)$/, /nombre_?comun/, /^especie$/],
  cientifico: [/cientific/, /^especie_cientifica$/, /^taxon$/],
  familia: [/^familia/], orden: [/^orden$/],
  piso: [/piso/, /ecosistema/, /^zona(_altitudinal)?$/, /franja/],
  altitud: [/altitud/, /msnm/, /elevacion/, /rango_altitudinal/],
  uicn: [/uicn|iucn/, /conservacion/, /amenaza/, /^estado_de_conservacion$/],
  endemica: [/endemi/],
  desc: [/^descripcion/, /caracteristicas/, /^dato/, /resena/, /^info/],
  habitat: [/^habitat/],
  lugar: [/donde/, /lugar/, /sitio/, /^punto/, /avistamiento/, /ubicacion/],
  temporada: [/temporada/, /epoca/, /mejor_hora/, /horario/],
  foto: [/^(foto|fotos|imagen|imagenes|image|url_foto|url_imagen|media|archivo)$/, /foto/, /imagen/],
  audio: [/^(audio|canto|sonido|url_audio|url_canto)$/, /canto/, /audio/],
  estado: [/^(estado|activo|visible|publicar|publicado)$/],
};

const pisoFromAlt = (a) => (PISOS_AVES.find((p) => a >= p.min && a < p.max) ?? PISOS_AVES.at(-1)).id;
/** "1.800–3.000 msnm" · "2500" · "1800 a 3000" → { min, max } (null si no hay cifras). */
export function parseAltitud(v) {
  const n = (String(v ?? '').replace(/(\d)[.,](\d{3})\b/g, '$1$2').match(/\d{3,4}/g) ?? []).map(Number).filter((x) => x >= 100 && x <= 5000);
  if (!n.length) return null;
  return { min: Math.min(...n), max: Math.max(...n) };
}
export function normPiso(txt, alt) {
  const t = norm(txt);
  if (/paramo|subparamo|frailej|altoandin|alta montana|cumbre/.test(t)) return 'paramo';
  if (/andin|niebla|nublad|montano alto|altimontan/.test(t)) return 'andino';
  if (/templad|cafeter|subandin|premontan|ladera/.test(t)) return 'templado';
  if (/valle|calido|seco|tropical|basal|bajo/.test(t)) return 'valle';
  if (alt) return pisoFromAlt((alt.min + alt.max) / 2);
  return 'andino';
}
export function normUICN(v) {
  const t = norm(v).toUpperCase(), w = norm(v);
  const code = (t.match(/\b(LC|NT|VU|EN|CR|DD)\b/) ?? [])[1];
  if (code) return code;
  if (/critic/.test(w)) return 'CR';
  if (/en peligro/.test(w)) return 'EN';
  if (/vulnerable/.test(w)) return 'VU';
  if (/casi amenaz/.test(w)) return 'NT';
  if (/preocupacion menor|menor preocupacion|no amenaz/.test(w)) return 'LC';
  if (/datos insuf/.test(w)) return 'DD';
  return '';
}
const truthy = (v) => /^(si|sí|yes|true|x|1|endemica|endemico|endémica|endémico)$/i.test(String(v ?? '').trim());
const casi = (v) => /casi|cuasi|near/i.test(String(v ?? ''));

/**
 * Fila (Sheet o respaldo) → item del catálogo con campos de especie.
 * Devuelve null si no hay nombre o si la fila está marcada como inactiva/oculta.
 */
export function aveItem(r, i = 0) {
  const P = (k) => colv(r, F[k]);
  const title = P('comun'); if (!title) return null;
  if (/^(no|inactiv|ocult|borrador|false|0)/i.test(P('estado'))) return null;
  const alt = parseAltitud(P('altitud')), piso = normPiso(P('piso'), alt);
  const uicn = normUICN(P('uicn')), endRaw = P('endemica');
  const endemica = truthy(endRaw) ? 'si' : casi(endRaw) ? 'casi' : '';
  const fotos = lista(colRaw(r, F.foto));
  return normalizeLocal({
    id: `ave-${slug(P('id') || title)}`, kind: 'ave', section: 'Aves', order: i,
    title, scientific: P('cientifico'), family: P('familia'), orderTax: P('orden'),
    piso, alt, uicn, endemica, habitat: P('habitat'), lugar: P('lugar'), temporada: P('temporada'),
    category: P('familia') || 'Aves del Perijá', narrativeTag: endemica === 'si' ? 'Endémica' : PISO[piso].label,
    shortDescription: P('desc'), location: P('lugar'),
    folder: 'Aves', media: fotos.length ? fotos : [title], audioSrc: lista(colRaw(r, F.audio))[0] ?? '',
  });
}
/** Filas → aves (sin duplicados por nombre), ordenadas por piso y luego por el orden de la hoja. */
export function buildAves(rows = []) {
  const seen = new Set(), ord = PISOS_AVES.map((p) => p.id);
  return rows.map(aveItem).filter((a) => a && !seen.has(norm(a.title)) && seen.add(norm(a.title)))
    .sort((a, b) => ord.indexOf(a.piso) - ord.indexOf(b.piso) || a.order - b.order);
}
export const finalizeAves = (list) => finalize(list);
