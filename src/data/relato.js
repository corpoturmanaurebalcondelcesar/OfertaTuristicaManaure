// Relato "Cesar, turismo de naturaleza" (sección RelatoCesar, entre la portada y el mapa). Textos editables.
// · titulo + frase + etiqueta del dato: máximo 25 palabras por capítulo, tono institucional.
// · stat: clave de useDTIData().stats (oferentes, experiencias, capacidad, urbano, rural, conWhatsapp). Si vale 0, no se muestra.
// · buscar: palabras clave para elegir una foto YA EXISTENTE (portada, atractivos, deportes, realismo mágico, aves o filas del Sheet).
//   Sin coincidencia, el capítulo usa un degradado con los colores del tema (nunca una imagen nueva).
export const RELATO_TITULO = 'Cesar, turismo de naturaleza';

export const RELATO = [
  {
    id: 'ecologico', titulo: 'Ecológico',
    frase: 'Bosques de niebla y aves del Perijá: avistamiento con guías locales y turismo comunitario.',
    stat: 'oferentes', statLabel: 'oferentes turísticos activos',
    buscar: /\baves?\b|bosque|colibr|tangara|quetzal|metalura|avistamiento/,
  },
  {
    id: 'montana', titulo: 'Montaña',
    frase: 'Del casco urbano al páramo de Sabana Rubia: miradores, frailejones y amaneceres sobre el mar de nubes.',
    stat: 'rural', statLabel: 'oferentes en veredas y montaña',
    buscar: /mirador|p[aá]ramo|perij[aá]|frailej|cumbre|nubes|farallones/,
  },
  {
    id: 'agua', titulo: 'Agua',
    frase: 'Pozos de agua cristalina, ríos y balnearios naturales entre rocas y árboles.',
    stat: 'experiencias', statLabel: 'experiencias para reservar',
    buscar: /\br[ií]os?\b|pozo|chorro|balneario|cascada|charco|\bagua\b/,
  },
  {
    id: 'aventura', titulo: 'Aventura',
    frase: 'Parapente sobre el valle, senderismo y camping en la Serranía del Perijá con operadores locales.',
    stat: 'conWhatsapp', statLabel: 'operadores con WhatsApp directo',
    buscar: /parapente|senderismo|aventura|trekking|camping|voladero/,
  },
];
