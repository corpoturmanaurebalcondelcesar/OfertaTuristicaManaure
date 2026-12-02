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
      onRegisterError(err) { console.warn('[pwa] registro del Service Worker falló', err); },
    })).catch(() => {});
  }
}

/** Muestra el diálogo nativo de instalación. Devuelve 'accepted' | 'dismissed' | 'unavailable'. */
export async function promptInstall() {
  const e = state.prompt; if (!e) return 'unavailable';
  e.prompt();
  const { outcome } = await e.userChoice.catch(() => ({ outcome: 'dismissed' }));
  state.prompt = null; if (outcome === 'accepted') state.installed = true; emit();
  return outcome;
}
