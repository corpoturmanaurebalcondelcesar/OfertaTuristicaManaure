import CatalogSection from '../ui/CatalogSection';
import { useSection } from '../../lib/sheets';
export default function OfertaAlojamientos({ onOpen }) {
  return <CatalogSection id="alojamientos" index={4} eyebrow="Dónde dormir" title="Alojamientos con vista a la sierra" onOpen={onOpen} items={useSection('OfertaAlojamientos')} intro="Glampings, fincas, hostales y cabañas para descansar en la montaña." />;
}
