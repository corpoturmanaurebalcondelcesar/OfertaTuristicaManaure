// Texto que aparece por letras o palabras. Adaptado de React Bits «SplitText» (variante JS + Tailwind, reactbits.dev, MIT + Commons Clause):
// · sin @gsap/react (no está instalado): gsap.context() + revert() en useEffect, como indica la guía oficial de GSAP para React;
// · el disparo lo controla `play` (lo decide el capítulo activo del relato fijado) en lugar de un ScrollTrigger propio;
// · efecto "blur" de React Bits (opacidad + desenfoque + subida) y respeto de prefers-reduced-motion.
import { useEffect, useRef, useState } from 'react';
import { gsap } from 'gsap';
import { SplitText as GSAPSplitText } from 'gsap/SplitText';

gsap.registerPlugin(GSAPSplitText);

const fontsLoaded = () => typeof document === 'undefined' || !document.fonts || document.fonts.status === 'loaded';

/** @param {{ text: string, tag?: string, className?: string, id?: string, splitType?: 'chars'|'words', delay?: number, duration?: number, play?: boolean }} p */
export default function SplitText({ text, tag: Tag = 'p', className = '', id, splitType = 'chars', delay = 45, duration = 0.9, play = true }) {
  const ref = useRef(null);
  const [fonts, setFonts] = useState(fontsLoaded);
  useEffect(() => {
    if (fonts) return;
    let on = true; document.fonts.ready.then(() => on && setFonts(true));
    return () => { on = false; };
  }, [fonts]);
  useEffect(() => {
    const el = ref.current;
    if (!el || !play || !fonts || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const ctx = gsap.context(() => {
      // aria: 'auto' → el contenedor conserva el texto completo para lectores de pantalla; las piezas quedan aria-hidden
      const split = new GSAPSplitText(el, { type: splitType === 'chars' ? 'words,chars' : 'words', aria: 'auto' });
      const em = parseFloat(getComputedStyle(el).fontSize) || 16;
      gsap.fromTo(splitType === 'chars' ? split.chars : split.words,
        { opacity: 0, y: em * 0.35, filter: `blur(${Math.round(em * 1.4) / 10}px)` },
        { opacity: 1, y: 0, filter: 'blur(0px)', duration, ease: 'power3.out', stagger: delay / 1000, clearProps: 'transform,filter' });
    }, el);
    return () => ctx.revert(); // deshace la división y deja el texto original
  }, [text, play, fonts, splitType, delay, duration]);
  return <Tag ref={ref} id={id} className={className}>{text}</Tag>;
}
