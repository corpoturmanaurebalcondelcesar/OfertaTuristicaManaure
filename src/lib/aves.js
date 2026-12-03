// Aves del Perijá: normalización de la pestaña "Aves" del Google Sheet (o del respaldo local) a fichas de especie.
// Encabezados flexibles (detección por contenido, no por posición). TODAS las columnas con dato se conservan:
//   · las reconocidas alimentan campos estructurados (piso, altitud, UICN, filtros, escena 3D, medios, enlaces);
//   · cada columna con texto se guarda además en `campos` con su encabezado ORIGINAL y su grupo temático,
//     y las que no encajan en ningún grupo se muestran igual en "Otros datos" (no se descarta ninguna columna válida).
import { limpiar, lista, norm, slug, urlsIn } from './parse';
import { finalize, normalizeLocal } from './catalog';
import { resolveFile } from './fotos';
import { safeHref } from './safe';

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

/* ───────── Clasificación de columnas (por clave normalizada del encabezado; el primer grupo que coincide gana) ───────── */
// [grupo, regex, etiqueta por defecto]. El orden importa: lo específico antes que lo genérico.
const RULES = [
  ['skip', /^(id|id_ave|codigo|cod|no|n|num|numero|item|consecutivo|marca_temporal|timestamp)$/, ''],
  ['estado', /^(estado|activo|visible|publicar|publicado|estado_de_publicacion)$/, 'Estado'],
  ['fuente', /fuente|credito|autor|fotograf|bibliog|^cita|referencia_bib|elaborad|derechos|licencia/, 'Fuente / créditos'],
  ['canto_desc', /descripcion_del_canto|tipo_de_canto|vocalizacion|^llamado|como_canta/, 'Canto'],
  ['video', /video|youtube|vimeo|^clip/, 'Video'],
  ['audio', /^(audio|canto|sonido|grabacion|url_audio|url_canto|archivo_de_audio|audio_canto|canto_audio)$|audio|canto|sonido|grabacion/, 'Canto'],
  ['foto', /^(foto|fotos|imagen|imagenes|image|url_foto|url_imagen|media|archivo|galeria)$|foto(?!graf)|imagen/, 'Fotos'],
  ['comun', /^(nombre_?comun|nombre_comun_del_ave|nombre|ave|especie_comun|nombre_del_ave|titulo|nombre_en_espanol|nombre_espanol)$|nombre_?comun/, 'Nombre común'],
  ['ingles', /ingles|english|nombre_en_ingles/, 'Nombre en inglés'],
  ['otros_nombres', /otros_nombres|nombre_local|nombres_locales|vernacul|^alias|tambien_conocid/, 'Otros nombres'],
  ['cientifico', /cientific|^especie_cientifica$|^taxon$|^especie$|binomial/, 'Nombre científico'],
  ['familia', /^familia/, 'Familia'],
  ['orden', /^orden(_taxonomico)?$/, 'Orden'],
  ['genero', /^genero$/, 'Género'],
  ['piso', /piso|ecosistema|^zona(_altitudinal|_de_vida)?$|franja|bioma/, 'Piso térmico'],
  ['altitud', /altitud|msnm|elevacion|rango_altitudinal|^altura/, 'Altitud'],
  ['uicn', /uicn|iucn|conservacion|categoria_de_amenaza|categoria_amenaza|libro_rojo|estado_de_amenaza/, 'Conservación (UICN)'],
  ['cites', /cites/, 'CITES'],
  ['amenazas', /amenaza/, 'Amenazas'],
  ['endemica', /endemi/, 'Endemismo'],
  ['migratoria', /migra|residen|estatus|^presencia$|abundancia/, 'Estatus'],
  ['curioso', /curios|sabias|^dato/, 'Dato curioso'],
  ['desc', /^descripcion|caracteristic|resena|^info(rmacion)?$|identificac|como_reconocer/, 'Descripción'],
  ['habitat', /^habitat/, 'Hábitat'],
  ['temporada', /temporada|epoca|mejor_hora|horario|^hora|mes(es)?_|estacion/, 'Temporada / mejor hora'],
  ['coords', /^(latitud|longitud|lat|lng|lon|coordenadas?|georreferencia|gps)/, 'Coordenadas'],
  ['lugar', /donde|lugar|sitio_de|^sitio$|^punto|avistamiento|ubicacion|localidad|ruta|vereda|sector/, 'Dónde verla'],
  ['tamano', /tamano|talla|longitud|medida|peso|envergadura/, 'Tamaño'],
  ['alimentacion', /aliment|dieta|^come|nutric/, 'Alimentación'],
  ['comportamiento', /comportam|habito|conducta|costumbre/, 'Comportamiento'],
  ['reproduccion', /reproduc|nido|anida|cria|puesta/, 'Reproducción'],
  ['observaciones', /observac|^notas?$|comentario|recomendac|consejo|tips?$/, 'Observaciones'],
  ['link', /pagina|web|url|enlace|link|ebird|xeno|macaulay|inaturalist|avibase|wiki|gbif|oficial|^sitio|mas_info|ficha|referencia/, 'Enlace'],
];
const DEFAULT_LABEL = Object.fromEntries(RULES.map(([g, , l]) => [g, l]));
const classify = (k) => (RULES.find(([, rx]) => rx.test(k)) ?? ['otros'])[0];

/** Grupos de la ficha (orden de presentación al turista). Los grupos de cabecera/medios no van en la tabla. */
export const FICHA_GRUPOS = [
  { id: 'verla', titulo: 'Dónde y cuándo verla', grupos: ['lugar', 'habitat', 'altitud', 'piso', 'temporada', 'coords'] },
  { id: 'biologia', titulo: 'Biología e identificación', grupos: ['tamano', 'canto_desc', 'alimentacion', 'comportamiento', 'reproduccion'] },
  { id: 'conservacion', titulo: 'Conservación', grupos: ['uicn', 'endemica', 'migratoria', 'cites', 'amenazas'] },
  { id: 'taxonomia', titulo: 'Taxonomía', grupos: ['cientifico', 'ingles', 'otros_nombres', 'orden', 'familia', 'genero'] },
  { id: 'notas', titulo: 'Notas para el observador', grupos: ['observaciones', 'curioso'] },
  { id: 'otros', titulo: 'Otros datos', grupos: ['otros'] },
  { id: 'fuente', titulo: 'Fuente', grupos: ['fuente'] },
];

const ACENTOS = { descripcion: 'descripción', habitat: 'hábitat', cientifico: 'científico', comun: 'común', conservacion: 'conservación', ubicacion: 'ubicación', observacion: 'observación', observaciones: 'observaciones', informacion: 'información', alimentacion: 'alimentación', reproduccion: 'reproducción', tamano: 'tamaño', pagina: 'página', endemica: 'endémica', epoca: 'época', categoria: 'categoría', taxonomico: 'taxonómico', genero: 'género', ingles: 'inglés', donde: 'dónde', mas: 'más', credito: 'crédito', creditos: 'créditos', video: 'video', termico: 'térmico' };
/** Clave normalizada → etiqueta legible ("1_2_nombre_cientifico" → "Nombre científico"). */
const prettify = (k) => {
  const w = String(k).replace(/^\d+(_\d+)*_/, '').split('_').filter(Boolean).map((x) => ACENTOS[x] ?? x).join(' ');
  return w ? w[0].toUpperCase() + w.slice(1) : '';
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
const fmtN = new Intl.NumberFormat('es-CO');
export const fmtAlt = (alt) => (alt ? `${fmtN.format(alt.min)}${alt.max !== alt.min ? ` – ${fmtN.format(alt.max)}` : ''} msnm` : '');

/* ───────── Medios y enlaces ───────── */
const AUDIO_FILE = /\.(mp3|wav|ogg|oga|opus|m4a|aac|flac)(\?|#|$)/i;
const VIDEO_FILE = /\.(mp4|webm|m4v|mov|ogv)(\?|#|$)/i;
const host = (u) => { try { return new URL(u).hostname.replace(/^www\./, '').toLowerCase(); } catch { return ''; } };
const httpify = (u) => (/^https?:\/\//i.test(u) ? u : `https://${u}`);

/** Sitios de referencia avifaunística reconocidos (etiqueta legible para el turista). */
const SITIOS = [
  [/(^|\.)ebird\.org$/, 'eBird'], [/(^|\.)xeno-canto\.org$/, 'xeno-canto'], [/(^|\.)macaulaylibrary\.org$/, 'Macaulay Library'],
  [/(^|\.)birdsoftheworld\.org$/, 'Birds of the World'], [/(^|\.)inaturalist\.org$/, 'iNaturalist'], [/(^|\.)avibase\.(bsc-eoc\.org|ca)$/, 'Avibase'],
  [/(^|\.)iucnredlist\.org$/, 'Lista Roja UICN'], [/(^|\.)gbif\.org$/, 'GBIF'], [/(^|\.)(sibcolombia\.net|biodiversidad\.co)$/, 'SiB Colombia'],
  [/(^|\.)humboldt\.org\.co$/, 'Instituto Humboldt'], [/(^|\.)asociacioncolombianadeornitologia\.org$|(^|\.)ornitologiacolombiana\.org$/, 'Asociación Colombiana de Ornitología'],
  [/(^|\.)audubon\.org$/, 'Audubon'], [/(^|\.)birdlife\.org$/, 'BirdLife'], [/(^|\.)wikipedia\.org$/, 'Wikipedia'], [/(^|\.)wikiaves\.com/, 'WikiAves'],
  [/(^|\.)parquesnacionales\.gov\.co$/, 'Parques Nacionales'], [/(^|\.)minambiente\.gov\.co$/, 'MinAmbiente'],
];
export const sitioDe = (u) => { const h = host(u); return (SITIOS.find(([rx]) => rx.test(h)) ?? [])[1] ?? h; };

/** Referencia de canto → { audio: ref reproducible | '', page: página para enlazar | '' }. */
function audioDe(ref) {
  const r = String(ref ?? '').trim(); if (!r) return { audio: '', page: '' };
  if (!/^https?:\/\//i.test(r) && !/^(www\.)?[a-z0-9-]+(\.[a-z0-9-]+)+\//i.test(r)) return { audio: r, page: '' }; // archivo local de public/Fotos
  const u = httpify(r), h = host(u);
  const xc = u.match(/xeno-canto\.org\/(\d{3,9})/i); // página de grabación → archivo descargable
  if (xc) return { audio: `https://xeno-canto.org/${xc[1]}/download`, page: `https://xeno-canto.org/${xc[1]}` };
  const ml = u.match(/macaulaylibrary\.org\/asset\/(\d{3,12})/i);
  if (ml) return { audio: `https://cdn.download.ams.birds.cornell.edu/api/v1/asset/${ml[1]}/audio`, page: `https://macaulaylibrary.org/asset/${ml[1]}` };
  if (AUDIO_FILE.test(u) || /(drive|docs)\.google\.com/.test(h) || /cdn\.download\.ams\.birds\.cornell\.edu/.test(h)) return { audio: u, page: '' };
  return { audio: '', page: u }; // página sin archivo directo (eBird, YouTube…): se ofrece como enlace
}

/** Referencia de video → { kind: 'file' | 'embed' | 'link', url, embed?, poster?, provider }. null si no es válida. */
export function videoDe(ref, folder = 'Aves') {
  const r = String(ref ?? '').trim(); if (!r) return null;
  if (!/^https?:\/\//i.test(r) && !/^(www\.)?[a-z0-9-]+(\.[a-z0-9-]+)+\//i.test(r)) { // archivo local (public/Fotos/…)
    const f = resolveFile(folder, r, { kind: 'video' });
    return f?.type === 'video' ? { kind: 'file', url: f.url, provider: 'Archivo local', local: true } : null;
  }
  const u = safeHref(httpify(r)); if (!/^https?:/.test(u)) return null;
  const h = host(u);
  const yt = u.match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([\w-]{11})/i);
  if (yt) return { kind: 'embed', url: `https://www.youtube.com/watch?v=${yt[1]}`, embed: `https://www.youtube-nocookie.com/embed/${yt[1]}?rel=0&modestbranding=1&playsinline=1`, poster: `https://i.ytimg.com/vi/${yt[1]}/hqdefault.jpg`, provider: 'YouTube' };
  const vm = u.match(/vimeo\.com\/(?:video\/)?(\d{6,12})/i);
  if (vm) return { kind: 'embed', url: `https://vimeo.com/${vm[1]}`, embed: `https://player.vimeo.com/video/${vm[1]}?dnt=1`, provider: 'Vimeo' };
  const dv = /(drive|docs)\.google\.com/.test(h) && (u.match(/\/d\/([\w-]{20,})/) || u.match(/[?&]id=([\w-]{20,})/));
  if (dv) return { kind: 'embed', url: `https://drive.google.com/file/d/${dv[1]}/view`, embed: `https://drive.google.com/file/d/${dv[1]}/preview`, poster: `https://lh3.googleusercontent.com/d/${dv[1]}=w800`, provider: 'Google Drive' };
  const mlv = u.match(/macaulaylibrary\.org\/asset\/(\d{3,12})/i);
  if (mlv) return { kind: 'file', url: `https://cdn.download.ams.birds.cornell.edu/api/v1/asset/${mlv[1]}/video`, page: u, provider: 'Macaulay Library' };
  if (VIDEO_FILE.test(u)) return { kind: 'file', url: u, provider: sitioDe(u) };
  return { kind: 'link', url: u, provider: sitioDe(u) };
}

/** Enlaces de referencia generados por nombre científico (búsqueda en sitios avifaunísticos de referencia). */
export function referencias(sci) {
  const s = String(sci ?? '').trim().split(/\s+/).slice(0, 2).join(' ');
  if (!/^[A-Z][a-z]+ [a-z-]+$/.test(s)) return [];
  const q = encodeURIComponent(s);
  return [
    { url: `https://xeno-canto.org/explore?query=${q}`, label: 'xeno-canto', note: 'Grabaciones de cantos' },
    { url: `https://www.inaturalist.org/taxa/search?q=${q}`, label: 'iNaturalist', note: 'Fotos y registros' },
    { url: `https://www.gbif.org/species/search?q=${q}`, label: 'GBIF', note: 'Distribución mundial' },
    { url: `https://www.iucnredlist.org/search?query=${q}&searchType=species`, label: 'Lista Roja UICN', note: 'Estado de conservación' },
  ];
}

/**
 * Fila (Sheet o respaldo) → item del catálogo con campos de especie.
 * `labels`: { clave → encabezado original } (lo aporta toObjects; en el respaldo local se deriva de la clave).
 * Devuelve null si no hay nombre o si la fila está marcada como inactiva/oculta.
 */
export function aveItem(r, i = 0, labels = {}) {
  const by = {}; let idRow = ''; // grupo → [{ k, label, value }]
  for (const k in r) {
    const value = limpiar(r[k]); if (!value) continue;
    // "Especie" es ambigua: binomio latino → nombre científico; si no, nombre común
    const g = k === 'especie' ? (/^[A-Z][a-z]+ [a-z-]+/.test(value) ? 'cientifico' : 'comun') : classify(k);
    if (g === 'skip') { if (/^(id|id_ave|codigo|cod)$/.test(k)) idRow ||= value; continue; }
    (by[g] ??= []).push({ k, label: labels[k] || prettify(k) || DEFAULT_LABEL[g], value, raw: String(r[k] ?? '') });
  }
  const first = (g) => by[g]?.[0]?.value ?? '';
  const title = first('comun'); if (!title) return null;
  if (/^(no|inactiv|ocult|borrador|false|0)/i.test(first('estado'))) return null;

  // Orden: si es numérico es la posición en la hoja, no el orden taxonómico
  const ordenTxt = (by.orden ?? []).find((c) => !/^\d+([.,]\d+)?$/.test(c.value))?.value ?? '';
  const ordenNum = parseFloat((by.orden ?? []).find((c) => /^\d+([.,]\d+)?$/.test(c.value))?.value?.replace(',', '.'));
  if (by.orden) by.orden = by.orden.filter((c) => c.value === ordenTxt);

  const alt = parseAltitud((by.altitud ?? []).map((c) => c.value).join(' ')), piso = normPiso(first('piso'), alt);
  const uicnCell = (by.uicn ?? []).find((c) => normUICN(c.value)), uicn = uicnCell ? normUICN(uicnCell.value) : '';
  const endRaw = first('endemica'), endemica = truthy(endRaw) ? 'si' : casi(endRaw) ? 'casi' : '';

  // Medios: fotos (todas las columnas de foto), canto (archivo/URL reproducible + páginas), videos
  const fotos = (by.foto ?? []).flatMap((c) => lista(c.raw));
  const cantos = (by.audio ?? []).flatMap((c) => lista(c.raw)).map(audioDe);
  const audioSrc = cantos.find((c) => c.audio)?.audio ?? '';
  const videos = [...new Map((by.video ?? []).flatMap((c) => lista(c.raw)).map((v) => videoDe(v)).filter(Boolean).map((v) => [v.url, v])).values()];

  // Enlaces oficiales: columnas de enlace + cualquier URL suelta en otras columnas de texto (no medios)
  const links = new Map();
  const addLink = (u, label, kind = 'hoja') => {
    const href = safeHref(httpify(String(u).replace(/[).,;]+$/, ''))); if (!/^https?:/.test(href)) return;
    const id = href.toLowerCase().replace(/^https?:\/\/(www\.)?/, '').replace(/\/+$/, '');
    if (!links.has(id)) links.set(id, { url: href, label, site: sitioDe(href), kind });
  };
  cantos.forEach((c) => c.page && addLink(c.page, 'Ficha del canto', 'canto'));
  for (const c of by.link ?? []) {
    const urls = urlsIn(c.raw).length ? urlsIn(c.raw) : lista(c.raw).filter((x) => /^(www\.)?[a-z0-9-]+(\.[a-z0-9-]+)+(\/\S*)?$/i.test(x));
    urls.forEach((u) => addLink(u, /^(enlace|link|url|pagina|web|pagina_web|sitio_web|mas_info|enlaces|links)$/.test(c.k) ? '' : c.label));
    if (!urls.length && !/^[a-z][a-z0-9+.-]*:/i.test(c.value)) (by.otros ??= []).push(c); // texto en una columna de enlace (p. ej. una cita): se muestra como dato; esquemas no permitidos se descartan
  }
  // Texto de las demás columnas: las URL sueltas pasan a enlaces y no se repiten como texto
  const campos = [];
  for (const [g, cells] of Object.entries(by)) {
    if (['comun', 'estado', 'foto', 'audio', 'video', 'link'].includes(g)) continue;
    for (const c of cells) {
      const urls = urlsIn(c.value);
      urls.forEach((u) => addLink(u, c.label));
      // Solo si había URL se limpian los separadores sobrantes (un "-72.98" de longitud conserva su signo)
      const txt = urls.length ? urls.reduce((t, u) => t.replace(u, ''), c.value).replace(/\s{2,}/g, ' ').replace(/^[\s,;:|]+|[\s,;:|-]+$/g, '').trim() : c.value;
      if (txt) campos.push({ g, label: c.label, value: txt });
    }
  }

  // Coordenadas → enlace al mapa (solo si hay latitud y longitud válidas)
  const num = (rx) => parseFloat(String((by.coords ?? []).find((c) => rx.test(c.k))?.value ?? '').replace(',', '.'));
  const lat = num(/^lat/), lng = num(/^(lng|lon)/);
  if (Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 && (lat || lng)) addLink(`https://www.google.com/maps/search/?api=1&query=${lat},${lng}`, 'Punto de avistamiento en el mapa', 'mapa');
  const desc = campos.filter((c) => c.g === 'desc');
  return normalizeLocal({
    id: `ave-${slug(idRow || title)}`, kind: 'ave', section: 'Aves', order: Number.isFinite(ordenNum) ? ordenNum : i,
    title, scientific: first('cientifico'), english: first('ingles'), otherNames: first('otros_nombres'),
    family: first('familia'), orderTax: ordenTxt, piso, alt, uicn, endemica, migratoria: first('migratoria'),
    habitat: first('habitat'), lugar: first('lugar'), temporada: first('temporada'),
    category: first('familia') || 'Aves del Perijá', narrativeTag: endemica === 'si' ? 'Endémica' : PISO[piso].label,
    shortDescription: desc[0]?.value ?? '', longDescription: desc.slice(1).map((c) => c.value).join(' '), location: first('lugar'),
    folder: 'Aves', media: fotos.length ? fotos : [title], audioSrc,
    campos, videos, links: [...links.values()],
  });
}

/** Filas → aves (sin duplicados por nombre), ordenadas por piso y luego por el orden de la hoja. */
export function buildAves(rows = []) {
  const labels = rows.headers ?? {}, seen = new Set(), ord = PISOS_AVES.map((p) => p.id);
  return rows.map((r, i) => aveItem(r, i, labels)).filter((a) => a && !seen.has(norm(a.title)) && seen.add(norm(a.title)))
    .sort((a, b) => ord.indexOf(a.piso) - ord.indexOf(b.piso) || a.order - b.order);
}
export const finalizeAves = (list) => finalize(list);

/**
 * Ficha para la vista de detalle: secciones con filas { label, value } en el orden de FICHA_GRUPOS.
 * Tolerante a caché antigua (sin `campos`): reconstruye desde los campos clásicos.
 */
export function fichaDe(ave) {
  if (!ave) return [];
  const campos = Array.isArray(ave.campos) ? ave.campos : [
    ave.lugar && { g: 'lugar', label: 'Dónde verla', value: ave.lugar }, ave.habitat && { g: 'habitat', label: 'Hábitat', value: ave.habitat },
    ave.temporada && { g: 'temporada', label: 'Temporada / mejor hora', value: ave.temporada },
    ave.scientific && { g: 'cientifico', label: 'Nombre científico', value: ave.scientific }, ave.family && { g: 'familia', label: 'Familia', value: ave.family },
    ave.orderTax && { g: 'orden', label: 'Orden', value: ave.orderTax },
  ].filter(Boolean);
  const out = [];
  for (const sec of FICHA_GRUPOS) {
    let filas = campos.filter((c) => sec.grupos.includes(c.g)).sort((a, b) => sec.grupos.indexOf(a.g) - sec.grupos.indexOf(b.g));
    // Valores normalizados más legibles para el turista (el texto original queda como detalle si aporta algo distinto)
    filas = filas.map((c) => {
      if (c.g === 'altitud' && ave.alt) { const f = fmtAlt(ave.alt); return { ...c, value: norm(c.value).replace(/\D/g, '') === norm(f).replace(/\D/g, '') ? f : `${f} · ${c.value}` }; }
      if (c.g === 'uicn') { const k = normUICN(c.value); return k && UICN[k] ? { ...c, value: `${k} · ${UICN[k].label}`, code: k } : c; }
      if (c.g === 'endemica') return { ...c, value: truthy(c.value) ? 'Endémica' : casi(c.value) ? 'Casi endémica' : /^no$/i.test(c.value) ? 'No endémica' : c.value };
      return c;
    });
    // Varias columnas de altitud (mínima/máxima) → una sola fila legible; latitud + longitud → "Coordenadas"
    if (filas.filter((c) => c.g === 'altitud').length > 1 && ave.alt) filas = [...filas.filter((c) => c.g !== 'altitud'), { g: 'altitud', label: 'Altitud', value: fmtAlt(ave.alt) }];
    const co = filas.filter((c) => c.g === 'coords');
    if (co.length === 2 && co.every((c) => /^-?\d+([.,]\d+)?$/.test(c.value))) filas = [...filas.filter((c) => c.g !== 'coords'), { g: 'coords', label: 'Coordenadas', value: co.map((c) => c.value.replace(',', '.')).join(', ') }];
    filas.sort((a, b) => sec.grupos.indexOf(a.g) - sec.grupos.indexOf(b.g));
    if (sec.id === 'verla' && ave.alt && !filas.some((c) => c.g === 'altitud')) filas.push({ g: 'altitud', label: 'Altitud', value: fmtAlt(ave.alt) });
    if (sec.id === 'verla' && !filas.some((c) => c.g === 'piso')) filas.push({ g: 'piso', label: 'Piso térmico', value: `${PISO[ave.piso]?.label ?? ''} · ${PISO[ave.piso]?.sub ?? ''}` });
    if (sec.id === 'taxonomia') filas = filas.filter((c) => c.g !== 'cientifico' || c.value !== ave.scientific || campos.filter((x) => x.g === 'cientifico').length > 1); // ya está en la cabecera
    if (filas.length) out.push({ ...sec, filas });
  }
  return out;
}
