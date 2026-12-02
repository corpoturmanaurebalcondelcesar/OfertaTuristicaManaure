import { useSyncExternalStore } from 'react';
import { getTheme, getThemePref, subscribeTheme } from '../lib/theme';

/** { theme: 'day'|'night', pref: 'auto'|'day'|'night' } — se actualiza solo al cambiar (no por frame). */
export default function useTheme() {
  const theme = useSyncExternalStore(subscribeTheme, getTheme, () => 'day');
  const pref = useSyncExternalStore(subscribeTheme, getThemePref, () => 'auto');
  return { theme, pref };
}
