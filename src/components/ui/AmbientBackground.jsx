import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { useAmbientPalette } from '../../hooks/useAmbientPalette';
import { cssUrl } from '../../lib/safe';
const blob = (extra) => ({ position: 'absolute', borderRadius: '9999px', filter: 'blur(90px)', willChange: 'transform', ...extra });
// Fondo global: base + resplandores radiales + malla de luz difusa + rejilla técnica + grano. Todo lee --amb-*.
export default function AmbientBackground() {
  const reduce = useReducedMotion();
  const { bg } = useAmbientPalette();
  const drift = (x, y, d) => (reduce ? {} : { animate: { x: [0, x, 0], y: [0, y, 0] }, transition: { duration: d, repeat: Infinity, ease: 'easeInOut' } });
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 overflow-hidden" style={{ background: 'rgb(var(--amb-bg-rgb))' }}>
      {/* Foto activa (carrusel, tarjeta, modal) muy difuminada: el fondo cambia con cada atractivo */}
      <AnimatePresence>
        {bg && (
          <motion.div key={bg} className="absolute inset-[-6%]" initial={{ opacity: 0, scale: 1.08 }} animate={{ opacity: 0.32, scale: 1 }} exit={{ opacity: 0 }} transition={{ duration: reduce ? 0 : 1.6, ease: [0.22, 1, 0.36, 1] }}
            style={{ backgroundImage: cssUrl(bg), backgroundSize: 'cover', backgroundPosition: 'center', filter: 'blur(60px) saturate(1.25)' }} />
        )}
      </AnimatePresence>
      <div className="absolute inset-0" style={{ background: ['radial-gradient(60% 55% at 12% 8%, rgb(var(--amb-glow-1-rgb) / 0.55), transparent 70%)', 'radial-gradient(55% 50% at 92% 22%, rgb(var(--amb-glow-2-rgb) / 0.45), transparent 70%)', 'radial-gradient(70% 60% at 50% 105%, rgb(var(--amb-glow-3-rgb) / 0.6), transparent 70%)'].join(',') }} />
      <motion.div style={blob({ left: '-10%', top: '18%', width: '46vw', height: '46vw', background: 'rgb(var(--amb-glow-1-rgb) / 0.35)' })} {...drift(70, 50, 38)} />
      <motion.div style={blob({ right: '-12%', top: '48%', width: '40vw', height: '40vw', background: 'rgb(var(--amb-glow-2-rgb) / 0.32)' })} {...drift(-60, -40, 46)} />
      <motion.div style={blob({ left: '30%', bottom: '-18%', width: '38vw', height: '30vw', background: 'rgb(var(--amb-glow-3-rgb) / 0.5)' })} {...drift(50, -30, 52)} />
      {/* Atmósfera por altitud (--amb-alt 0→1): calor dorado del valle → bruma fría del bosque de niebla y el páramo */}
      <div className="absolute inset-0 transition-[background] duration-700" style={{ background: [
        'radial-gradient(90% 60% at 50% 110%, rgb(217 160 67 / calc((1 - var(--amb-alt, 0)) * 0.16)), transparent 70%)',
        'linear-gradient(to bottom, rgb(196 214 226 / calc(var(--amb-alt, 0) * 0.13)), transparent 55%)',
        'radial-gradient(70% 45% at 80% 0%, rgb(225 235 240 / calc(var(--amb-alt, 0) * 0.1)), transparent 70%)',
      ].join(',') }} />
      <div className="amb-grid absolute inset-0" />
      <div className="amb-grain absolute inset-0" />
      <div className="absolute inset-x-0 bottom-0 h-1/3" style={{ background: 'linear-gradient(to top, rgb(var(--amb-bg-rgb) / 0.85), transparent)' }} />
    </div>
  );
}
