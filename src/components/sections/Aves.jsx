import CatalogSection from '../ui/CatalogSection';
import AudioBirdPlayer from '../media/AudioBirdPlayer';
import SmartImg from '../ui/SmartImg';
import { useSection } from '../../lib/sheets';
export default function Aves({ onOpen }) {
  const items = useSection('Aves'), singers = items.filter((x) => x.audio);
  return (
    <CatalogSection id="aves" index={3} eyebrow="Aves del Perijá" title="El catálogo alado de la Serranía" onOpen={onOpen} items={items} filterable={false} intro="Colibríes, tangaras y quetzales: especies que habitan los bosques de niebla sobre Manaure.">
      {singers.length > 0 && (
        <div className="mt-8 grid gap-4 md:grid-cols-2">
          {singers.map((b) => (
            <div key={b.id} className="flex items-center gap-4">
              <SmartImg media={b.cover} fallback={b} alt={b.title} className="hidden h-24 w-24 shrink-0 rounded-2xl object-cover sm:block" />
              <AudioBirdPlayer audio={b.audio} title={b.title} className="flex-1" />
            </div>
          ))}
        </div>
      )}
    </CatalogSection>
  );
}
