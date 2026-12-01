import CatalogSection from '../ui/CatalogSection';
import { useSection } from '../../lib/sheets';
export default function ServiciosDeportivos({ onOpen }) {
  return <CatalogSection id="deportes" index={5} eyebrow="Servicios deportivos" title="Adrenalina en la montaña" onOpen={onOpen} items={useSection('ServiciosDeportivos')} intro="Parapente, senderismo, camping y aventura con operadores locales." />;
}
