// Intro espacial del Territorio DTI: planeta Tierra procedural (sin texturas ni peticiones externas), atmósfera fresnel,
// estrellas y un marcador pulsante en Manaure. land() vuela Tierra → Colombia → Cesar → Manaure y termina en bruma.
// createGlobeScene(canvas, opts) → { flyTo(lat, lng), land(): Promise, dispose() }. Three.js + GSAP, sin React.
import * as THREE from 'three';
import { gsap } from 'gsap';
import { CESAR, COLOMBIA, LAND, LAND_H, LAND_W } from './geoData';

/** Manaure Balcón del Cesar (cabecera municipal, GeoNames 3792384). */
export const MANAURE = { lat: 10.3928, lng: -73.0325 };
const STOPS = { colombia: { lat: 4.6, lng: -74.1 }, cesar: { lat: 9.45, lng: -73.55 } };
const D2R = Math.PI / 180;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

/** lat/lng (grados) → punto sobre la esfera de radio r (convención de three.js para mapas equirectangulares). */
export function latLngToVec3(lat, lng, r = 1, out = new THREE.Vector3()) {
  const phi = (90 - lat) * D2R, th = (lng + 180) * D2R;
  return out.set(-r * Math.sin(phi) * Math.cos(th), r * Math.cos(phi), r * Math.sin(phi) * Math.sin(th));
}

/* ───────── Máscara de tierra (bits base64) y polígonos ───────── */
const MASK = Uint8Array.from(atob(LAND), (c) => c.charCodeAt(0));
const isLand = (lat, lng) => {
  const i = clamp(Math.floor((lng + 180) / (360 / LAND_W)), 0, LAND_W - 1), j = clamp(Math.floor((90 - lat) / (180 / LAND_H)), 0, LAND_H - 1), k = j * LAND_W + i;
  return (MASK[k >> 3] >> (k & 7)) & 1;
};
const inRing = (x, y, r) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [xi, yi] = r[i], [xj, yj] = r[j]; if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c; } return c; };
const bbox = (ring) => ring.reduce((b, [x, y]) => [Math.min(b[0], x), Math.min(b[1], y), Math.max(b[2], x), Math.max(b[3], y)], [180, 90, -180, -90]);

/* ───────── Shaders ───────── */
const DOT_VS = `attribute vec3 color; attribute float size; uniform float uScale, uMax; varying vec3 vColor; varying float vFace;
void main() { vColor = color; vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vFace = dot(normalize(normalMatrix * normalize(position)), normalize(-mv.xyz));
  gl_PointSize = min(uMax, size * uScale / -mv.z); gl_Position = projectionMatrix * mv; }`;
const DOT_FS = `uniform float uOpacity; varying vec3 vColor; varying float vFace;
void main() { float d = length(gl_PointCoord - 0.5); if (d > 0.5) discard;
  gl_FragColor = vec4(vColor, smoothstep(0.5, 0.18, d) * smoothstep(-0.02, 0.22, vFace) * uOpacity); }`;
const SPHERE_VS = `varying vec3 vN; varying vec3 vV; void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`;
const OCEAN_FS = `uniform vec3 uDeep, uShallow, uRim; varying vec3 vN; varying vec3 vV;
void main() { float f = 1.0 - max(dot(vN, vV), 0.0); vec3 c = mix(uDeep, uShallow, pow(f, 1.6)) + uRim * pow(f, 5.0) * 0.9; gl_FragColor = vec4(c, 1.0); }`;
const ATMO_FS = `uniform vec3 uGlow; uniform float uAlpha; varying vec3 vN; varying vec3 vV;
void main() { float i = pow(clamp(-dot(vN, vV) / 0.48, 0.0, 1.0), 3.0) * 0.6; gl_FragColor = vec4(uGlow, 1.0) * i * uAlpha; }`; // halo: máximo junto al planeta, 0 en el borde

function dotCloud(points, uniforms) {
  const g = new THREE.BufferGeometry(), n = points.length, pos = new Float32Array(n * 3), col = new Float32Array(n * 3), size = new Float32Array(n);
  const v = new THREE.Vector3(), c = new THREE.Color();
  points.forEach((p, i) => { latLngToVec3(p.lat, p.lng, p.r, v); pos.set([v.x, v.y, v.z], i * 3); c.set(p.color); col.set([c.r, c.g, c.b], i * 3); size[i] = p.size; });
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('size', new THREE.BufferAttribute(size, 1));
  const m = new THREE.ShaderMaterial({ vertexShader: DOT_VS, fragmentShader: DOT_FS, uniforms, transparent: true, depthWrite: false });
  return new THREE.Points(g, m);
}
const outline = (ring, r, color, opacity) => {
  const v = new THREE.Vector3(), pts = ring.map(([lng, lat]) => latLngToVec3(lat, lng, r, v).clone());
  return new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color, transparent: true, opacity, depthWrite: false }));
};

/**
 * @param {HTMLCanvasElement} canvas
 * @param {{ reduced?: boolean, isMobile?: boolean, label?: HTMLElement|null, mist?: HTMLElement|null, onPick?: () => void, onStage?: (s: string) => void }} opts
 *   label: etiqueta HTML que la escena posiciona sobre el marcador · mist: capa HTML de bruma que land() funde al final.
 */
export function createGlobeScene(canvas, { reduced = false, isMobile = false, label = null, mist = null, onPick, onStage } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !isMobile, alpha: true, powerPreference: isMobile ? 'low-power' : 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(40, 1, 0.005, 200);
  const globe = new THREE.Group(); scene.add(globe);
  const dotU = { uScale: { value: 600 }, uMax: { value: 8 }, uOpacity: { value: 0.9 } };
  const colU = { ...dotU, uOpacity: { value: 0.75 } }, cesU = { ...dotU, uOpacity: { value: 0.65 } };

  // Océano + atmósfera
  const ocean = new THREE.Mesh(new THREE.SphereGeometry(1, isMobile ? 48 : 72, isMobile ? 32 : 48), new THREE.ShaderMaterial({
    vertexShader: SPHERE_VS, fragmentShader: OCEAN_FS,
    uniforms: { uDeep: { value: new THREE.Color('#04101f') }, uShallow: { value: new THREE.Color('#0f3350') }, uRim: { value: new THREE.Color('#4fa3b8') } },
  }));
  globe.add(ocean);
  const atmoU = { uGlow: { value: new THREE.Color('#5cc3e0') }, uAlpha: { value: 1 } };
  const atmo = new THREE.Mesh(new THREE.SphereGeometry(1.14, 48, 32), new THREE.ShaderMaterial({ vertexShader: SPHERE_VS, fragmentShader: ATMO_FS, uniforms: atmoU, side: THREE.BackSide, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
  scene.add(atmo);

  // Continentes: puntos sobre una esfera de Fibonacci filtrados por la máscara de tierra
  const N = isMobile ? 9000 : 16000, landPts = [], golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < N; i++) {
    const y = 1 - ((i + 0.5) * 2) / N, rr = Math.sqrt(1 - y * y), th = i * golden, x = Math.cos(th) * rr, z = Math.sin(th) * rr;
    const lat = Math.asin(y) / D2R, lng = ((Math.atan2(z, -x) / D2R + 540) % 360) - 180;
    if (isLand(lat, lng)) landPts.push({ lat, lng, r: 1.002, size: 0.011, color: '#9fc7b1' });
  }
  const fill = (ring, step, r, size, color) => {
    const [x0, y0, x1, y1] = bbox(ring), out = [];
    for (let lat = y0; lat <= y1; lat += step) for (let lng = x0; lng <= x1; lng += step) if (inRing(lng, lat, ring)) out.push({ lat, lng, r, size, color });
    return out;
  };
  const landDots = dotCloud(landPts, dotU);
  const colDots = dotCloud(fill(COLOMBIA, isMobile ? 0.3 : 0.2, 1.003, 0.0045, '#f5f2e9'), colU);
  const cesDots = dotCloud(fill(CESAR, 0.05, 1.004, 0.0016, '#d9a043'), cesU);
  const colLine = outline(COLOMBIA, 1.0035, 0xf5f2e9, 0.35), cesLine = outline(CESAR, 1.0045, 0xd9a043, 0.25);
  globe.add(landDots, colDots, cesDots, colLine, cesLine);

  // Marcador pulsante en Manaure (orientado a la normal de la superficie)
  const mPos = latLngToVec3(MANAURE.lat, MANAURE.lng, 1.005);
  const marker = new THREE.Group(); marker.position.copy(mPos); marker.lookAt(mPos.clone().multiplyScalar(2)); globe.add(marker);
  const amber = new THREE.Color('#d9a043');
  marker.add(new THREE.Mesh(new THREE.CircleGeometry(0.012, 24), new THREE.MeshBasicMaterial({ color: amber, transparent: true, depthWrite: false })));
  const rings = [0, 0.5].map((ph) => { const m = new THREE.Mesh(new THREE.RingGeometry(0.014, 0.018, 48), new THREE.MeshBasicMaterial({ color: amber, transparent: true, depthWrite: false, side: THREE.DoubleSide })); m.userData.ph = ph; marker.add(m); return m; });
  const hit = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), new THREE.MeshBasicMaterial({ visible: false })); marker.add(hit);

  // Estrellas
  const starG = new THREE.BufferGeometry(), sp = new Float32Array((isMobile ? 700 : 1400) * 3), sv = new THREE.Vector3();
  for (let i = 0; i < sp.length; i += 3) { sv.randomDirection().multiplyScalar(60 + Math.random() * 40); sp.set([sv.x, sv.y, sv.z], i); }
  starG.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  const stars = new THREE.Points(starG, new THREE.PointsMaterial({ color: 0xffffff, size: isMobile ? 1.4 : 1.2, sizeAttenuation: false, transparent: true, opacity: 0.75, depthWrite: false }));
  scene.add(stars);

  /* ───── Cámara: C = { lat, lng, dist, tilt (° hacia el sur), look (0 centro → 1 superficie) } ───── */
  // sx/sy: desplazamiento del planeta en pantalla (fracción) para no quedar bajo la tarjeta de la intro; vuelve a 0 al aterrizar
  const C = { lat: reduced ? 10 : 14, lng: reduced ? -70 : -48, dist: 3.4, tilt: 0, look: 0, sx: 0, sy: 0 };
  const frameShift = () => { const w = canvas.clientWidth || 1; return w < 640 ? { sx: 0, sy: 0.2 } : { sx: 0.14, sy: 0 }; };
  let spin = 0, fitDist = 3.4, landing = false, tl = null;
  const cp = new THREE.Vector3(), tg = new THREE.Vector3(), wp = new THREE.Vector3(), camDir = new THREE.Vector3();
  const applyCam = () => {
    latLngToVec3(C.lat - C.tilt, C.lng, C.dist, cp); latLngToVec3(C.lat, C.lng, C.look, tg);
    cam.position.copy(cp); cam.lookAt(tg);
    const w = canvas.clientWidth || 1, h = canvas.clientHeight || 1;
    if (C.sx || C.sy) cam.setViewOffset(w, h, -C.sx * w, C.sy * h, w, h); else cam.clearViewOffset();
    atmoU.uAlpha.value = clamp((C.dist - 1.15) / 0.7, 0, 1);
    const s = clamp((C.dist - 1) / 2.2, 0.02, 1); marker.scale.setScalar(s); hit.scale.setScalar(1 / Math.max(s, 0.2));
  };

  /* ───── Etiqueta HTML sobre el marcador ───── */
  const placeLabel = () => {
    if (!label) return;
    marker.getWorldPosition(wp); camDir.copy(cam.position).sub(wp).normalize();
    const facing = wp.clone().normalize().dot(camDir), v = wp.project(cam);
    const show = facing > 0.15 && !landing && v.z < 1;
    label.style.transform = `translate3d(${((v.x + 1) / 2) * canvas.clientWidth}px, ${((1 - v.y) / 2) * canvas.clientHeight}px, 0)`;
    label.dataset.visible = show ? 'true' : 'false';
  };

  /* ───── Bucle (pausa fuera de pantalla o pestaña oculta; con reduced-motion solo dibuja cuando algo cambia) ───── */
  let raf = 0, visible = true, disposed = false, tPrev = 0;
  const t0 = performance.now();
  const frame = (now) => {
    const t = (now - t0) / 1000, dt = Math.min(0.1, tPrev ? (now - tPrev) / 1000 : 0.016); tPrev = now;
    if (!reduced && !landing && !drag) spin += dt * 0.05;
    globe.rotation.y = spin;
    rings.forEach((m) => { const k = reduced ? 0.4 : (t * 0.8 + m.userData.ph) % 1; m.scale.setScalar(1 + k * 2.6); m.material.opacity = 1 - k; });
    applyCam(); placeLabel();
    renderer.render(scene, cam);
  };
  const loop = (now) => { raf = 0; if (disposed) return; frame(now); if (!reduced && visible && !document.hidden) raf = requestAnimationFrame(loop); };
  const redraw = () => { if (!raf && !disposed && visible && !document.hidden) raf = requestAnimationFrame(loop); };

  const resize = () => {
    const w = canvas.clientWidth || 1, h = canvas.clientHeight || 1;
    renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix();
    const vf = cam.fov * D2R, hf = 2 * Math.atan(Math.tan(vf / 2) * cam.aspect);
    fitDist = 1.22 / Math.sin(Math.min(vf, hf) / 2);
    if (!landing && !tl) Object.assign(C, { dist: fitDist }, frameShift());
    const pr = renderer.getPixelRatio();
    dotU.uScale.value = (h * pr) / (2 * Math.tan(vf / 2)); dotU.uMax.value = 9 * pr;
    redraw();
  };
  const ro = new ResizeObserver(resize); ro.observe(canvas);
  const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) { tPrev = 0; redraw(); } else { cancelAnimationFrame(raf); raf = 0; } }, { threshold: 0.01 }); io.observe(canvas);
  const onVis = () => { if (document.hidden) { cancelAnimationFrame(raf); raf = 0; } else { tPrev = 0; redraw(); } };
  document.addEventListener('visibilitychange', onVis);

  /* ───── Puntero: arrastre horizontal gira el planeta; clic en el marcador = viajar ───── */
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  let drag = null;
  const down = (e) => { if (landing) return; drag = { x: e.clientX, s: spin, moved: false }; };
  const move = (e) => {
    if (!drag) return; const dx = e.clientX - drag.x;
    if (Math.abs(dx) > 6) drag.moved = true;
    if (drag.moved) { spin = drag.s + dx * 0.006; redraw(); }
  };
  const up = (e) => {
    const d = drag; drag = null; if (!d || d.moved || landing) return;
    const r = canvas.getBoundingClientRect(); ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, cam); if (ray.intersectObject(hit, false).length) onPick?.();
  };
  const cancel = () => { drag = null; };
  canvas.addEventListener('pointerdown', down); canvas.addEventListener('pointermove', move); canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', cancel);
  canvas.style.touchAction = 'pan-y'; // el scroll vertical de la página sigue funcionando

  /** Pasa el giro acumulado del planeta a la longitud de la cámara (misma vista) para volar en coordenadas del globo. */
  const foldSpin = () => { C.lng -= spin / D2R; spin = 0; globe.rotation.y = 0; };
  const nearLng = (lng) => { let d = ((lng - C.lng + 540) % 360) - 180; return C.lng + d; };

  function flyTo(lat, lng, { dist = C.dist, dur = 1.4 } = {}) {
    foldSpin(); tl?.kill();
    const to = { lat, lng: nearLng(lng), dist };
    if (reduced) { Object.assign(C, to); redraw(); return; }
    tl = gsap.timeline({ onUpdate: redraw, onComplete: () => { tl = null; } }).to(C, { ...to, duration: dur, ease: 'power3.inOut' });
  }

  /** Tierra → Colombia → Cesar → Manaure, con bruma al final. Resuelve al terminar (inmediato con reduced-motion). */
  function land() {
    landing = true; foldSpin(); tl?.kill(); if (label) label.dataset.visible = 'false';
    const fin = { lat: MANAURE.lat, lng: nearLng(MANAURE.lng), dist: 1.085, tilt: 3, look: 1, sx: 0, sy: 0 };
    if (reduced) { Object.assign(C, fin); if (mist) mist.style.opacity = '1'; onStage?.('manaure'); redraw(); return Promise.resolve(); }
    return new Promise((resolve) => {
      tl = gsap.timeline({ defaults: { ease: 'power3.inOut' }, onUpdate: redraw, onComplete: () => { tl = null; resolve(); } })
        .call(() => onStage?.('colombia'))
        .to(C, { lat: STOPS.colombia.lat, lng: nearLng(STOPS.colombia.lng), dist: Math.min(fitDist, 2.3), look: 0.2, sx: 0, sy: 0, duration: 1.7 })
        .to(colU.uOpacity, { value: 1, duration: 0.8 }, '<0.6').to(colLine.material, { opacity: 0.95, duration: 0.8 }, '<')
        .call(() => onStage?.('cesar'))
        .to(C, { lat: STOPS.cesar.lat, lng: STOPS.cesar.lng, dist: 1.42, look: 0.7, duration: 1.3 })
        .to(cesU.uOpacity, { value: 1, duration: 0.7 }, '<0.3').to(cesLine.material, { opacity: 1, duration: 0.7 }, '<')
        .call(() => onStage?.('manaure'))
        .to(C, { ...fin, duration: 1.4 })
        .to(dotU.uOpacity, { value: 0.35, duration: 1 }, '<');
      if (mist) tl.fromTo(mist, { opacity: 0 }, { opacity: 1, duration: 0.85, ease: 'power2.in' }, '-=0.85');
    });
  }

  resize(); applyCam(); redraw();

  return {
    flyTo, land,
    dispose() {
      disposed = true; cancelAnimationFrame(raf); tl?.kill(); ro.disconnect(); io.disconnect(); document.removeEventListener('visibilitychange', onVis);
      canvas.removeEventListener('pointerdown', down); canvas.removeEventListener('pointermove', move); canvas.removeEventListener('pointerup', up); canvas.removeEventListener('pointercancel', cancel);
      scene.traverse((o) => { o.geometry?.dispose?.(); const m = o.material; if (m) (Array.isArray(m) ? m : [m]).forEach((x) => x.dispose()); });
      renderer.dispose(); renderer.forceContextLoss();
    },
  };
}
