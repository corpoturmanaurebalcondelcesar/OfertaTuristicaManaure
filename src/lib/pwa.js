// PWA: registro del Service Worker (solo build) y captura temprana de `beforeinstallprompt`.
const listeners = new Set();
const state = { prompt: null, installed: false, offlineReady: false };
const emit = () => listeners.forEach((f) => f({ ...state }));
export const pwaState = () => ({ ...state });
export const onPwa = (f) => { listeners.add(f); return () => listeners.delete(f); };

export const isStandalone = () => typeof window !== 'undefined' && (window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true);

export function initPWA() {
  if (typeof window === 'undefined') return;
  state.installed = isStandalone();
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); state.prompt = e; emit(); });
  window.addEventListener('appinstalled', () => { state.prompt = null; state.installed = true; emit(); });
  if (import.meta.env.PROD && 'serviceWorker' in navigator) {
    import('virtual:pwa-register').then(({ registerSW }) => registerSW({
      immediate: true,
      onOfflineReady() { state.offlineReady = true; emit(); },
      onRegisteredSW() { warmOffline(); },
      onRegisterError(err) { console.warn('[pwa] registro del Service Worker falló', err); },
    })).catch(() => {});
  }
}

/**
 * Refuerzo offline tras registrar el Service Worker (en reposo, sin competir con la carga inicial):
 * · pide almacenamiento persistente (el navegador no borra la caché por presión de espacio);
 * · descarga completos los cantos de aves (~0,7 MB) para que suenen en modo avión desde la primera visita.
 */
function warmOffline() {
  const idle = window.requestIdleCallback ?? ((f) => setTimeout(f, 2500));
  idle(async () => {
    try { await navigator.storage?.persist?.(); } catch { /* sin soporte */ }
    if (!navigator.onLine) return;
    try {
      await navigator.serviceWorker.ready;
      if (!navigator.serviceWorker.controller) await new Promise((r) => { navigator.serviceWorker.addEventListener('controllerchange', r, { once: true }); setTimeout(r, 5000); });
      if (!navigator.serviceWorker.controller) return; // sin control aún: se precalienta en la próxima visita
      const { audioUrls } = await import('./fotos');
      for (const url of audioUrls()) { try { await fetch(url, { priority: 'low' }); } catch { /* reintento en la próxima visita */ } }
    } catch { /* sin Service Worker */ }
  });
}

/** Muestra el diálogo nativo de instalación. Devuelve 'accepted' | 'dismissed' | 'unavailable'. */
export async function promptInstall() {
  const e = state.prompt; if (!e) return 'unavailable';
  e.prompt();
  const { outcome } = await e.userChoice.catch(() => ({ outcome: 'dismissed' }));
  state.prompt = null; if (outcome === 'accepted') state.installed = true; emit();
  return outcome;
}
