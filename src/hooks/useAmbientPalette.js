// Ambientación cromática: el fondo global (variables CSS --amb-*, --ambient-primary/secondary/glow) transiciona suavemente
// hacia la paleta de la foto "activa". Prioridad: hero (1) < sección visible (2) < hover/foco de tarjeta (3) < modal (5).
import { createContext, createElement, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { animate, useReducedMotion } from 'framer-motion';
import { DEFAULT_PALETTE, applyPaletteVars, getPalette, mixPalettes } from '../lib/palette';

export const PRIORITY = { hero: 1, section: 2, hover: 3, modal: 5 };
const Ctx = createContext({ claim() {}, release() {}, bg: null, setAltitude() {} });

/** Altitud normalizada 0 (valle) … 1 (páramo) → variable CSS --amb-alt que tiñe la atmósfera del fondo (sin re-render). */
const setAltitude = (p) => { if (typeof document !== 'undefined') document.documentElement.style.setProperty('--amb-alt', String(Math.max(0, Math.min(1, p)).toFixed(3))); };

export function AmbientProvider({ children }) {
  const reduce = useReducedMotion();
  const claims = useRef(new Map());
  const seq = useRef(0);
  const current = useRef(DEFAULT_PALETTE);
  const anim = useRef(null);
  const topKey = useRef('default');
  const [bg, setBg] = useState(null); // foto activa (solo imágenes) para la capa difusa del fondo global

  useEffect(() => { applyPaletteVars(DEFAULT_PALETTE); return () => anim.current?.stop(); }, []);

  const go = useCallback((target) => {
    anim.current?.stop();
    const from = current.current;
    if (reduce) { current.current = target; applyPaletteVars(target); return; }
    anim.current = animate(0, 1, {
      duration: 1.15, ease: [0.22, 1, 0.36, 1],
      onUpdate: (t) => { const p = mixPalettes(from, target, t); current.current = p; applyPaletteVars(p); },
      onComplete: () => { current.current = target; applyPaletteVars(target); },
    });
  }, [reduce]);

  const resolve = useCallback(async () => {
    let top = null;
    for (const c of claims.current.values()) if (!top || c.priority > top.priority || (c.priority === top.priority && c.seq > top.seq)) top = c;
    const k = top?.url ?? 'default';
    if (k === topKey.current) return;
    topKey.current = k;
    setBg(top?.type === 'image' ? top.url : null);
    const p = top ? await getPalette(top) : DEFAULT_PALETTE;
    if (topKey.current === k) go(p);
  }, [go]);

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
