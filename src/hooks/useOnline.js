import { useSyncExternalStore } from 'react';
// Estado de red del navegador (online/offline) como store externo: sin re-render innecesarios.
const sub = (f) => { window.addEventListener('online', f); window.addEventListener('offline', f); return () => { window.removeEventListener('online', f); window.removeEventListener('offline', f); }; };
export default function useOnline() {
  return useSyncExternalStore(sub, () => navigator.onLine, () => true);
}
