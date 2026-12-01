import { useEffect, useState } from 'react';
import { DEFAULT_PALETTE, getPalette } from '../lib/palette';

/** Paleta de una foto/video { url, type }. `enabled=false` evita calcularla (p. ej. solo al hover). */
export default function useImagePalette(ref, enabled = true) {
  const url = ref?.url, type = ref?.type;
  const [palette, setPalette] = useState(DEFAULT_PALETTE);
  useEffect(() => {
    if (!enabled || !url) return;
    let alive = true;
    getPalette({ url, type }).then((p) => alive && setPalette(p));
    return () => { alive = false; };
  }, [url, type, enabled]);
  return palette;
}
