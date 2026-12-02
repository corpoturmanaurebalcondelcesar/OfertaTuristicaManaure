import { useMemo } from 'react';
import CatalogSection from '../ui/CatalogSection';
import { useSection } from '../../lib/sheets';
import { nk } from '../../lib/fotos';

const EXCLUIR = /chingolo/; // registro duplicado retirado del catálogo (también si llega desde la hoja)

/** Aves: solo las tarjetas grandes; el canto se reproduce dentro de cada tarjeta (ExperienceCard → AudioChip). */
export default function Aves({ onOpen }) {
  const raw = useSection('Aves');
  const items = useMemo(() => {
    const seen = new Set();
    return raw.filter((b) => { const k = nk(b.title); if (EXCLUIR.test(k) || seen.has(k)) return false; seen.add(k); return true; });
  }, [raw]);
  return (
    <CatalogSection id="aves" index={3} eyebrow="Aves del Perijá" title="El catálogo alado de la Serranía" onOpen={onOpen} items={items} filterable={false}
      intro="Colibríes, tangaras y quetzales de los bosques de niebla sobre Manaure. Toca ▶ en cada tarjeta para escuchar su canto." />
  );
}
