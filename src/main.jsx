import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
// Fuentes alojadas en la app (subconjunto latino): funcionan sin internet y entran al precache del Service Worker
import '@fontsource/instrument-sans/latin-400.css';
import '@fontsource/instrument-sans/latin-500.css';
import '@fontsource/instrument-sans/latin-600.css';
import '@fontsource/cormorant-garamond/latin-500.css';
import '@fontsource/cormorant-garamond/latin-600.css';
import '@fontsource/cormorant-garamond/latin-700.css';
import '@fontsource/cormorant-garamond/latin-500-italic.css';
import '@fontsource/jetbrains-mono/latin-400.css';
import '@fontsource/jetbrains-mono/latin-500.css';
import '@fontsource/kaushan-script/latin-400.css';
import './index.css';
import { initTheme } from './lib/theme';

initTheme(); // tema día/noche antes del primer render (sin destello)
import { initPWA } from './lib/pwa';

initPWA(); // antes de React: no perder `beforeinstallprompt`

const el = document.getElementById('root');
// Si algo falla al cargar (importaciones, JS, CSS) se muestra aquí en vez de dejar la página en blanco.
const mostrarError = (e) => {
  const pre = document.createElement('pre');
  pre.style.cssText = 'margin:0;padding:16px;white-space:pre-wrap;color:#fca5a5;background:#0f172a;font:14px/1.5 monospace';
  pre.textContent = String(e?.stack || e?.message || e);
  document.body.prepend(pre);
};
window.addEventListener('error', (ev) => mostrarError(ev.error || ev.message));
window.addEventListener('unhandledrejection', (ev) => mostrarError(ev.reason));

import('./App.jsx')
  .then(({ default: App }) => createRoot(el).render(<StrictMode><App /></StrictMode>))
  .catch(mostrarError);
