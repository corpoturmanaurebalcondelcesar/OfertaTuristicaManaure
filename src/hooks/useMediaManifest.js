import { useMemo } from 'react';
import { useCatalog } from '../lib/sheets';
// Catálogo unificado (Sheet + respaldo local) y categorías disponibles.
export default function useMediaManifest() {
  const c = useCatalog();
  return useMemo(() => ({ ...c, all: c.items, categories: [...new Set(c.items.map((x) => x.category))] }), [c]);
}
