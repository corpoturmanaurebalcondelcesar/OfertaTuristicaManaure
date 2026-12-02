// Hook central del DTI: única fuente de verdad (Google Sheet → caché SWR → respaldo local).
import { useMemo } from 'react';
import { refreshCatalog, useCatalog } from '../lib/sheets';
import useOnline from './useOnline';

/** Indicadores públicos calculados desde la hoja. */
export function dtiStats(operators) {
  const experiencias = operators.reduce((s, o) => s + (o.productos?.length ?? 0), 0);
  const capacidad = operators.reduce((s, o) => s + (o.capMax || 0), 0);
  const urbano = operators.filter((o) => o.zona === 'valle').length;
  return { oferentes: operators.length, experiencias, capacidad, urbano, rural: operators.length - urbano, conWhatsapp: operators.filter((o) => o.links?.whatsapp).length };
}

/**
 * { operators: OperatorDTI[], items, bySection, hero, stats, origin: 'hoja'|'cache'|'respaldo', loading, error, updatedAt, refresh,
 *   offline: boolean, source: 'vivo'|'guardado'|'respaldo' }
 * Offline-first: nunca bloquea; sin red sirve la última copia guardada o el respaldo incluido en la app.
 * OperatorDTI: { id, title, tipo, category, location, vinculo, capMax, coords, zona, vocacion, cats[], links{whatsapp,instagram,bookingOrWeb,otros[]}, productos[], cover, files }
 */
export default function useDTIData() {
  const c = useCatalog();
  const online = useOnline();
  const stats = useMemo(() => dtiStats(c.operators), [c.operators]);
  const source = c.origin === 'hoja' && online ? 'vivo' : c.origin === 'respaldo' ? 'respaldo' : 'guardado';
  return useMemo(() => ({ ...c, stats, offline: !online, source, refresh: refreshCatalog }), [c, stats, online, source]);
}
