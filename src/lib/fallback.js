// Foto de respaldo "más relacionada": nunca una tarjeta vacía. Reglas por palabras clave → sección → genérico.
// Determinístico (hash del id/título) para dar variedad sin que cambie entre renders.
import { nk, resolveFile } from './fotos';

const RULES = [
  [/\b(aves?|colibri|tangara|quetzal|avistamiento|birding|pajaro)/, ['Aves/Silfo colilargo', 'Aves/Quetzal cabecidorado', 'Aves/Tangara de capucha azul', 'Aves/Metalura del Perijá']],
  [/glamping|camping|carpa|domo|estrell|astro|noche/, ['Periplo/NocheEstrellada1', 'Periplo/NocheEstrellada2', 'Periplo/NocheEstrellada3']],
  [/parapente|voladero|vuelo|aventura|deporte|extremo|cuatrimoto|moto/, ['Periplo/Periplo9', 'Periplo/Periplo8', 'Periplo/Periplo11']],
  [/paintball|tactico/, ['QueHacerManaure/PaintBall']],
  [/mirador|nube|cumbre|cerro|filo|panoram|balcon/, ['Periplo/Periplo11', 'Periplo/Periplo10', 'Periplo/Periplo9']],
  [/paramo|frailej|sabana rubia|sobola|montana|sierra|perija/, ['Periplo/Periplo5', 'Periplo/Periplo3', 'Periplo/Periplo4']],
  [/rio|pozo|charco|cascada|agua|quebrada|bano|piscina|centro turistico|ecologic|villa/, ['QueHacerManaure/PozoAzul', 'QueHacerManaure/LaDanta']],
  [/eco ?tour|ecolodge|sendero|caminata|trekking|guia|naturaleza|tucan|tierra grata|bosque|finca|danta|rural|agro|cafe/, ['QueHacerManaure/LaDanta', 'Periplo/Periplo4', 'Periplo/Periplo6']],
  [/corptur|mantur|corporacion|alcaldia|plaza|parque|iglesia|centro|urbano|casco/, ['QueHacerManaure/PlazaManaure', 'Plaza4', 'QueHacerManaure/Plaza']],
  [/hostal|hotel|casa|campestre|posada|hospedaje|alojamiento|trinitarias|manayra/, ['Plaza4', 'QueHacerManaure/Quehacer2', 'Los pinos', 'QueHacerManaure/Quehacer1']],
  [/pinos|arbol|atardecer/, ['Los pinos', 'Plaza4']],
];
const BY_SECTION = {
  Aves: ['Aves/Silfo colilargo', 'Aves/Tangara de montaña ventriescarlata'],
  ServiciosDeportivos: ['Periplo/Periplo9', 'QueHacerManaure/PaintBall'],
  LugaresRealismoMagico: ['Periplo/NocheEstrellada3', 'Periplo/Periplo11'],
  AtractivosTuristicos: ['QueHacerManaure/Quehacer1', 'QueHacerManaure/PlazaManaure', 'QueHacerManaure/PozoAzul'],
};
const GENERIC = ['QueHacerManaure/PlazaManaure', 'Periplo/Periplo11', 'Periplo/Periplo5', 'QueHacerManaure/LaDanta', 'Periplo/NocheEstrellada2'];

const hash = (s) => { let h = 0; for (const c of String(s)) h = (Math.imul(h, 31) + c.charCodeAt(0)) | 0; return Math.abs(h); };
const pick = (pool, seed) => {
  const ok = pool.map((r) => resolveFile('', r, { kind: 'image' })).filter((f) => f?.type === 'image');
  return ok.length ? { ...ok[hash(seed) % ok.length], fallback: true } : null;
};
const textOf = (it) => {
  const s = typeof it === 'string' ? it : [it.title, it.category, it.tipo, it.narrativeTag, it.location, it.shortDescription, ...(it.productos ?? []).map((p) => `${p.nombre} ${p.categoria}`)].filter(Boolean).join(' ');
  return String(s).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
};

/** Item del catálogo (o texto libre) → foto local relacionada { url, type:'image', fallback:true }. */
export function fallbackFor(item) {
  const t = textOf(item ?? ''), seed = (typeof item === 'object' && (item.id || item.title)) || t;
  // Prioridad al título (lo más específico), luego al texto completo
  const title = typeof item === 'object' ? textOf(item.title ?? '') : t;
  for (const src of [title, t]) for (const [rx, pool] of RULES) if (rx.test(src)) { const f = pick(pool, seed); if (f) return f; }
  const sec = typeof item === 'object' && BY_SECTION[item.section];
  return (sec && pick(sec, seed)) || pick(GENERIC, seed || nk(t));
}

/* ───────── Respaldo de la pestaña "Aves" (sin red o si la hoja falla) ─────────
   Especies de la vertiente de Manaure en la Serranía del Perijá con foto local en public/Fotos/Aves/. */
export const AVES_RESPALDO = [
  { nombre_comun: 'Chamicero del Perijá (Canastero)', nombre_cientifico: 'Asthenes perijana', familia: 'Furnariidae', piso_termico: 'Páramo', altitud: '2.900–3.400 msnm', estado_de_conservacion: 'EN', endemica: 'Sí', descripcion: 'Ave discreta de matorrales de páramo; endémica de la Serranía del Perijá.', habitat: 'Matorral de páramo y bordes de bosque enano', donde_verla: 'Páramo de Sabana Rubia' },
  { nombre_comun: 'Metalura del Perijá', nombre_cientifico: 'Metallura iracunda', familia: 'Trochilidae', piso_termico: 'Páramo', altitud: '2.800–3.200 msnm', estado_de_conservacion: 'NT', endemica: 'Sí', descripcion: 'Colibrí brillante de los páramos, de cola rojiza metálica.', habitat: 'Bordes de bosque altoandino y páramo', donde_verla: 'Páramo de Sabana Rubia' },
  { nombre_comun: 'Tangara de montaña ventriescarlata', nombre_cientifico: 'Anisognathus igniventris', familia: 'Thraupidae', piso_termico: 'Páramo', altitud: '2.500–3.500 msnm', estado_de_conservacion: 'LC', descripcion: 'Vientre de fuego: habitante de los bosques nublados altos y el subpáramo.', habitat: 'Bosque altoandino y subpáramo' },
  { nombre_comun: 'Quetzal cabecidorado', nombre_cientifico: 'Pharomachrus auriceps', familia: 'Trogonidae', piso_termico: 'Bosque andino', altitud: '1.800–3.000 msnm', estado_de_conservacion: 'LC', descripcion: 'Verde esmeralda; una de las aves más buscadas por los observadores.', habitat: 'Bosque de niebla', donde_verla: 'Bosques de la vía a Sabana Rubia', temporada: 'Mañanas despejadas' },
  { nombre_comun: 'Gorrión-montés del Perijá', nombre_cientifico: 'Atlapetes nigrifrons', familia: 'Passerellidae', piso_termico: 'Bosque andino', altitud: '1.800–3.000 msnm', estado_de_conservacion: 'LC', endemica: 'Casi', descripcion: 'Plumaje amarillo y negro entre el follaje del sotobosque.', habitat: 'Bordes de bosque y matorrales' },
  { nombre_comun: 'Perdiz de monte frentinegra', nombre_cientifico: 'Odontophorus atrifrons', familia: 'Odontophoridae', piso_termico: 'Bosque andino', altitud: '1.800–3.000 msnm', estado_de_conservacion: 'VU', descripcion: 'Sigilosa: recorre en grupos el sotobosque húmedo.', habitat: 'Sotobosque de bosque de niebla' },
  { nombre_comun: 'Silfo colilargo', nombre_cientifico: 'Aglaiocercus kingii', familia: 'Trochilidae', piso_termico: 'Piso templado', altitud: '1.200–2.500 msnm', estado_de_conservacion: 'LC', descripcion: 'Colibrí de cola larga y vuelo veloz.', habitat: 'Bordes de bosque y jardines', donde_verla: 'Fincas y senderos de ladera' },
  { nombre_comun: 'Tangara de capucha azul', nombre_cientifico: 'Sporathraupis cyanocephala', familia: 'Thraupidae', piso_termico: 'Piso templado', altitud: '1.400–2.800 msnm', estado_de_conservacion: 'LC', descripcion: 'Plumaje azul y verde en bosques de montaña.', habitat: 'Bosque montano y bordes' },
];
