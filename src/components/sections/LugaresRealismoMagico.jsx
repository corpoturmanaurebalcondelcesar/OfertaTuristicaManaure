import CatalogSection from '../ui/CatalogSection';
import { useSection } from '../../lib/sheets';
export default function LugaresRealismoMagico({ onOpen }) {
  return <CatalogSection id="magia" index={6} eyebrow="Realismo mágico" title="Lugares llenos de magia" onOpen={onOpen} items={useSection('LugaresRealismoMagico')} filterable={false} intro="Donde la niebla, las estrellas y la sierra parecen escritas por García Márquez." />;
}
