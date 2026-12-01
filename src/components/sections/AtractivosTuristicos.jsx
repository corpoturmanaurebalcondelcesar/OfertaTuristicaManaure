import CatalogSection from '../ui/CatalogSection';
import { useSection } from '../../lib/sheets';
export default function AtractivosTuristicos({ onOpen }) {
  return <CatalogSection id="atractivos" index={2} eyebrow="Atractivos turísticos" title="Plazas, aguas cristalinas y miradores" onOpen={onOpen} items={useSection('AtractivosTuristicos')} intro="Los lugares que no te puedes perder en Manaure, Balcón del Cesar." />;
}
