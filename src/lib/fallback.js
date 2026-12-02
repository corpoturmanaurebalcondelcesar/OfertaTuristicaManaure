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
  OfertaAlojamientos: ['Periplo/NocheEstrellada1', 'Plaza4', 'QueHacerManaure/LaDanta'],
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
