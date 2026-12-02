// Ambientación cromática: las variables CSS --amb-* (y --ambient-primary/secondary/glow) transicionan suavemente
// hacia la paleta de la foto "activa", derivada para el tema actual (día claro / noche oscura).
// Prioridad: hero (1) < sección visible (2) < hover/foco de tarjeta (3) < modal (5).
// Sin framer-motion: interpolación con requestAnimationFrame solo durante la transición (≈0,9 s), luego reposo.
import { createContext, createElement, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { DEFAULTS, applyPaletteVars, getStats, mixPalettes, paletteFor } from '../lib/palette';
import { getTheme, subscribeTheme } from '../lib/theme';

export const PRIORITY = { hero: 1, section: 2, hover: 3, modal: 5 };
const Ctx = createContext({ claim() {}, release() {}, bg: null, setAltitude() {} });

/** Altitud normalizada 0 (valle) … 1 (páramo) → variable CSS --amb-alt que tiñe la atmósfera del fondo (sin re-render). */
const setAltitude = (p) => { if (typeof document !== 'undefined') document.documentElement.style.setProperty('--amb-alt', String(Math.max(0, Math.min(1, p)).toFixed(3))); };
const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const ease = (t) => 1 - Math.pow(1 - t, 3);

export function AmbientProvider({ children }) {
  const claims = useRef(new Map());
  const seq = useRef(0);
  const current = useRef(DEFAULTS[getTheme() ?? 'day'] ?? DEFAULTS.day);
  const raf = useRef(0);
  const topKey = useRef('');
  const [bg, setBg] = useState(null); // foto activa (solo imágenes) para la capa difusa del fondo global

  const go = useCallback((target) => {
    cancelAnimationFrame(raf.current);
    const from = current.current;
    if (reducedMotion()) { current.current = target; applyPaletteVars(target); return; }
    const t0 = performance.now(), D = 900;
    const step = (now) => {
      const t = Math.min(1, (now - t0) / D), p = mixPalettes(from, target, ease(t));
      current.current = p; applyPaletteVars(p);
      if (t < 1) raf.current = requestAnimationFrame(step);
    };
    raf.current = requestAnimationFrame(step);
  }, []);

  const resolve = useCallback(async (force = false) => {
    let top = null;
    for (const c of claims.current.values()) if (!top || c.priority > top.priority || (c.priority === top.priority && c.seq > top.seq)) top = c;
    const theme = getTheme() ?? 'day';
    const k = `${top?.url ?? 'default'}|${theme}`;
    if (k === topKey.current && !force) return;
    topKey.current = k;
    setBg(top?.type === 'image' ? top.url : null);
    const stats = top ? await getStats(top) : null;
    if (topKey.current === k) go(paletteFor(stats, theme));
  }, [go]);

  useEffect(() => {
    applyPaletteVars(current.current);
    resolve(true);
    const off = subscribeTheme(() => resolve(true)); // día ↔ noche: misma foto, paleta re-derivada
    return () => { off(); cancelAnimationFrame(raf.current); };
  }, [resolve]);

  const claim = useCallback((id, ref, priority) => {
    if (ref?.url) claims.current.set(id, { url: ref.url, type: ref.type, priority, seq: ++seq.current }); else claims.current.delete(id);
    resolve();
  }, [resolve]);
  const release = useCallback((id) => { claims.current.delete(id); resolve(); }, [resolve]);
  const value = useMemo(() => ({ claim, release, bg, setAltitude }), [claim, release, bg]);
  return createElement(Ctx.Provider, { value }, children);
}
export const useAmbientPalette = () => useContext(Ctx);

/** Reclama el fondo mientras `ref` exista (y `enabled`); lo suelta al desmontar o cambiar. */
export function useAmbientClaim(id, ref, priority = PRIORITY.section, enabled = true) {
  const { claim, release } = useContext(Ctx);
  const url = ref?.url, type = ref?.type;
  useEffect(() => {
    if (!enabled || !url) return;
    claim(id, { url, type }, priority);
    return () => release(id);
  }, [id, url, type, priority, enabled, claim, release]);
}

/** Handlers para tarjetas: hover/foco tiñen el fondo con la foto de la tarjeta. */
export function useAmbientHover(id, ref) {
  const { claim, release } = useContext(Ctx);
  const on = useCallback(() => claim(id, ref, PRIORITY.hover), [claim, id, ref]);
  const off = useCallback(() => release(id), [release, id]);
  useEffect(() => off, [off]);
  return { onPointerEnter: on, onPointerLeave: off, onFocus: on, onBlur: off };
}
