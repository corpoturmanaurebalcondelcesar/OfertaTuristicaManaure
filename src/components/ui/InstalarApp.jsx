import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Download, Share, X } from 'lucide-react';
import { isStandalone, onPwa, promptInstall, pwaState } from '../../lib/pwa';

const KEY = 'corptur:install-dismissed';
const dismissed = () => { try { return Date.now() - Number(localStorage.getItem(KEY) || 0) < 14 * 86400_000; } catch { return false; } };
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) && !window.MSStream;

/** Botón discreto "Instalar App". Android/Chrome/Edge: diálogo nativo. iOS Safari: indicación Compartir → Añadir a inicio. */
export default function InstalarApp() {
  const [s, setS] = useState(pwaState), [hidden, setHidden] = useState(true), [iosHint, setIosHint] = useState(false);
  useEffect(() => onPwa(setS), []);
  useEffect(() => { const t = setTimeout(() => setHidden(dismissed()), 6000); return () => clearTimeout(t); }, []); // no interrumpe la llegada
  const ios = typeof navigator !== 'undefined' && isIOS() && !isStandalone();
  const show = !hidden && !s.installed && !isStandalone() && (s.prompt || ios);
  const close = () => { setHidden(true); setIosHint(false); try { localStorage.setItem(KEY, String(Date.now())); } catch { /* privado */ } };
  const install = async () => { if (s.prompt) { const r = await promptInstall(); if (r !== 'accepted') close(); } else setIosHint((v) => !v); };
  return (
    <AnimatePresence>
      {show && (
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 20 }} transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
          className="fixed bottom-[max(0.75rem,env(safe-area-inset-bottom))] right-3 z-[45] max-w-[calc(100vw-1.5rem)] sm:right-5">
          {iosHint && (
            <p className="glass-strong mb-2 max-w-xs rounded-2xl p-3 text-sm leading-snug t-main">
              En Safari toca <Share size={14} className="inline align-[-2px]" aria-label="Compartir" /> <strong>Compartir</strong> y luego <strong>«Añadir a pantalla de inicio»</strong>.
            </p>
          )}
          <div className="glass-strong flex items-center gap-1 rounded-full p-1 pl-1" style={{ boxShadow: '0 18px 50px -20px rgb(0 0 0 / .7)' }}>
            <button type="button" onClick={install} className="bg-accent ring-focus tap inline-flex items-center gap-2 rounded-full px-4 text-sm font-semibold"><Download size={16} aria-hidden="true" />Instalar App</button>
            <button type="button" onClick={close} aria-label="Ahora no" className="ring-focus tap grid place-items-center rounded-full t-muted hover:brightness-150"><X size={17} aria-hidden="true" /></button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
