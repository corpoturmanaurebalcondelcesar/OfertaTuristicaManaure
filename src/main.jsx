import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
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
