// Escena 3D de aviturismo: una montaña de la Serranía del Perijá con sus pisos altitudinales (valle → páramo),
// bosque instanciado por piso, bruma en el bosque de niebla, anillos de altitud y un "punto de avistamiento" por especie
// (percha + burbuja con la foto del ave). Three.js + GSAP, sin React.
// createAvesScene(canvas, opts) → { setBirds, setFocus, setSelected, focusBird, frameBirds, home, zoom, descend, pisoCam, screenOf, setAutoRotate, setReduced, dispose }
import * as THREE from 'three';
import { gsap } from 'gsap';
import { PISO, UICN } from './aves';
import { resolveFile } from './fotos';
import { fallbackFor } from './fallback';

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const hash2 = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
function vnoise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash2(xi, yi), b = hash2(xi + 1, yi), c = hash2(xi, yi + 1), d = hash2(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
const fbm = (x, y, o = 4) => { let a = 0.5, f = 1, s = 0, n = 0; for (let i = 0; i < o; i++) { s += a * vnoise(x * f, y * f); n += a; a *= 0.5; f *= 2.1; } return s / n; };

/* ───────── Relieve: cono montañoso con crestas; altura ∝ msnm ───────── */
const R = 10;                       // radio de la base
const PEAK = 6.4;                   // altura de la cumbre (≈ 3.400 msnm)
const ALT0 = 700, ALT1 = 3400;      // msnm representados en y ∈ [0, PEAK]
export const altToY = (a) => clamp((a - ALT0) / (ALT1 - ALT0), 0, 1) * PEAK;
const profile = (r) => PEAK * Math.pow(1 - sstep(0, R, r), 1.35);
function hOf(x, z) {
  const r = Math.hypot(x, z), ang = Math.atan2(z, x);
  const ridges = (fbm(Math.cos(ang) * 2.2 + 3, Math.sin(ang) * 2.2 - 1, 3) - 0.5) * 1.4 * sstep(1, 6, r) * (1 - sstep(7, R, r));
  const detail = (fbm(x * 0.55 + 7, z * 0.55 + 2, 3) - 0.5) * 0.35;
  return Math.max(0, profile(r) + ridges + detail);
}
/** Radio en el que la ladera alcanza la altura y (búsqueda binaria sobre el perfil). */
function rAtY(y) { let lo = 0, hi = R; for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; if (profile(m) > y) lo = m; else hi = m; } return (lo + hi) / 2; }
const pisoBounds = (id) => { const p = PISO[id] ?? PISO.andino; return [altToY(Math.max(p.min, ALT0)), altToY(Math.min(p.max, ALT1))]; };

/* ───────── Texturas canvas ───────── */
function glowTexture(rgb = '245,242,233') {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, `rgba(${rgb},1)`); gr.addColorStop(0.35, `rgba(${rgb},.42)`); gr.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function wrap(text, max = 20) {
  const words = String(text).split(/\s+/), lines = ['']; for (const w of words) { const l = lines[lines.length - 1]; if ((l + ' ' + w).trim().length > max && l) lines.push(w); else lines[lines.length - 1] = (l + ' ' + w).trim(); }
  if (lines.length > 2) { lines.length = 2; lines[1] = lines[1].replace(/.{0,2}$/, '…'); } return lines;
}
function labelTexture(text, font, sub = '') {
  const lines = wrap(text), h = 38 * lines.length + (sub ? 34 : 0) + 18, w = 380;
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
  g.textAlign = 'center'; g.lineJoin = 'round';
  g.font = `700 30px ${font}`; g.lineWidth = 9; g.strokeStyle = 'rgba(10,26,18,.92)'; g.fillStyle = '#f5f2e9';
  lines.forEach((l, i) => { g.strokeText(l, w / 2, 34 + i * 38); g.fillText(l, w / 2, 34 + i * 38); });
  if (sub) { g.font = `italic 500 24px ${font}`; g.lineWidth = 7; g.fillStyle = '#e9d9a8'; const y = 34 + lines.length * 38; g.strokeText(sub, w / 2, y); g.fillText(sub, w / 2, y); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return { t, ratio: w / h };
}
const isCross = (u) => { try { return new URL(u, location.href).origin !== location.origin; } catch { return false; } };
/**
 * Miniatura redonda con la FOTO REAL del ave (columna de foto/imagen_url de la hoja → archivo local → foto de respaldo).
 * · Prueba los candidatos en orden; las URL externas se piden con CORS (requisito de WebGL). Si la foto principal externa
 *   no permite CORS, avisa con `onCorsFail(url)` para mostrarla como capa HTML sincronizada (igual que las píldoras).
 * · Recorte circular centrado (ligeramente alto: cabeza del ave), aro del color UICN/piso y filete claro para nitidez.
 * · Mientras carga: disco del color del aro (sin íconos genéricos). Devuelve { t, cancel } para liberar al desmontar.
 */
function bubbleTexture(cands, ring, { size = 512, maxAniso = 4, onReady, onCorsFail } = {}) {
  const S = size, R = S / 2, RW = Math.round(S * 0.045), c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d'); g.imageSmoothingQuality = 'high';
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = maxAniso;
  const frame = () => {
    g.beginPath(); g.arc(R, R, R - RW / 2 - 1, 0, Math.PI * 2); g.lineWidth = RW; g.strokeStyle = ring; g.stroke();
    g.beginPath(); g.arc(R, R, R - RW - 1, 0, Math.PI * 2); g.lineWidth = Math.max(2, S / 128); g.strokeStyle = 'rgba(255,255,255,.85)'; g.stroke();
  };
  const placeholder = () => {
    g.clearRect(0, 0, S, S);
    const gr = g.createRadialGradient(R * 0.8, R * 0.7, R * 0.1, R, R, R); gr.addColorStop(0, `${ring}cc`); gr.addColorStop(1, '#1d3a2b');
    g.beginPath(); g.arc(R, R, R - RW, 0, Math.PI * 2); g.fillStyle = gr; g.fill(); frame(); t.needsUpdate = true;
  };
  const draw = (img) => {
    g.clearRect(0, 0, S, S); g.save(); g.beginPath(); g.arc(R, R, R - RW, 0, Math.PI * 2); g.clip();
    const iw = img.naturalWidth, ih = img.naturalHeight, k = Math.max(S / iw, S / ih), w = iw * k, h = ih * k;
    g.drawImage(img, (S - w) / 2, Math.min(0, (S - h) * 0.42), w, h); g.restore(); frame(); t.needsUpdate = true;
  };
  placeholder();
  let i = 0, dead = false, img = null;
  const next = () => {
    if (dead || i >= cands.length) return;
    const url = cands[i++], cross = isCross(url), first = i === 1;
    img = new Image(); img.decoding = 'async';
    if (cross) { img.crossOrigin = 'anonymous'; img.referrerPolicy = 'no-referrer'; }
    img.onload = () => { if (dead) return; try { draw(img); onReady?.(); } catch { next(); } };
    img.onerror = () => { if (dead) return; if (cross && first) onCorsFail?.(url); next(); };
    img.src = url;
  };
  next();
  return { t, cancel: () => { dead = true; if (img) { img.onload = img.onerror = null; img.src = ''; } } };
}

/* ───────── Escena ───────── */
export function createAvesScene(canvas, { reduced = false, isMobile = false, coarse = false, font = 'system-ui, sans-serif', onHover, onPick, onEmpty, onCamera, overlay = null } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !isMobile, alpha: true, powerPreference: isMobile ? 'low-power' : 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2));
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = !isMobile; renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x0c1f16, 30, 70);
  const cam = new THREE.PerspectiveCamera(42, 1, 0.1, 160);
  const V = { tx: 0, ty: 2.6, tz: 0, r: 30, th: 0.6, ph: 1.12 };
  let dirty = true, raf = 0, visible = true, disposed = false, auto = !reduced, idleUntil = 0;
  const redraw = () => { dirty = true; if (!raf && visible && !document.hidden && !disposed) raf = requestAnimationFrame(loop); };

  const hemi = new THREE.HemisphereLight(0xfff1d6, 0x143222, 1.1);
  const sun = new THREE.DirectionalLight(0xffdca8, 2.2); sun.position.set(-10, 18, 12);
  if (!isMobile) { sun.castShadow = true; sun.shadow.mapSize.set(1536, 1536); Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 1, far: 50 }); sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.03; }
  scene.add(hemi, sun);

  // Montaña con color por piso altitudinal
  const SEG = isMobile ? 120 : 200;
  // Malla polar densa (anillos × segmentos) para la montaña
  const rings = isMobile ? 60 : 90, segs = SEG, pos = [], col = [], idx = [];
  const C = {
    valle: new THREE.Color('#9c8a4a'), valle2: new THREE.Color('#6f8a3f'), templado: new THREE.Color('#5d8a48'), andino: new THREE.Color('#2b5536'),
    andino2: new THREE.Color('#1d3d29'), paramo: new THREE.Color('#7c7d45'), paramo2: new THREE.Color('#9c8a52'), rock: new THREE.Color('#857d6a'),
  };
  const tc = new THREE.Color();
  for (let i = 0; i <= rings; i++) {
    const r = ((R + 4) * i) / rings;
    for (let j = 0; j < segs; j++) {
      const a = (j / segs) * Math.PI * 2, x = Math.cos(a) * r, z = Math.sin(a) * r, h = hOf(x, z), n = fbm(x * 0.6, z * 0.6, 3);
      pos.push(x, h, z);
      const alt = ALT0 + (h / PEAK) * (ALT1 - ALT0);
      if (alt < 1000) tc.copy(C.valle).lerp(C.valle2, sstep(800, 1000, alt) * 0.7 + n * 0.2);
      else if (alt < 1800) tc.copy(C.valle2).lerp(C.templado, sstep(1000, 1250, alt)).lerp(C.andino, n * 0.25);
      else if (alt < 2700) tc.copy(C.andino).lerp(C.andino2, n);
      else tc.copy(C.paramo).lerp(C.paramo2, n).lerp(C.rock, sstep(3100, 3400, alt) * 0.6);
      const sl = Math.hypot(hOf(x + 0.2, z) - h, hOf(x, z + 0.2) - h) / 0.2; tc.lerp(C.rock, sstep(1.4, 2.6, sl) * 0.4);
      if (r > R) tc.multiplyScalar(0.7);
      col.push(tc.r, tc.g, tc.b);
    }
  }
  for (let i = 0; i < rings; i++) for (let j = 0; j < segs; j++) {
    const a = i * segs + j, b = i * segs + ((j + 1) % segs), c2 = (i + 1) * segs + j, d = (i + 1) * segs + ((j + 1) % segs);
    idx.push(a, c2, b, b, c2, d);
  }
  const mGeo = new THREE.BufferGeometry(); mGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); mGeo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); mGeo.setIndex(idx); mGeo.computeVertexNormals();
  const mountain = new THREE.Mesh(mGeo, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.95 })); mountain.receiveShadow = true; scene.add(mountain);

  // Vegetación instanciada por piso (árboles en templado/andino, frailejones en páramo)
  const makeColored = (g, c) => { const cc = new THREE.Color(c), a = new Float32Array(g.attributes.position.count * 3); for (let i = 0; i < a.length; i += 3) a.set([cc.r, cc.g, cc.b], i); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g.toNonIndexed(); };
  const treeGeo = (() => { const g1 = makeColored(new THREE.ConeGeometry(0.26, 0.7, 6).translate(0, 0.5, 0), '#2f6b3c'); const g2 = makeColored(new THREE.CylinderGeometry(0.04, 0.05, 0.2, 5).translate(0, 0.1, 0), '#5a3f28'); const m = new THREE.BufferGeometry(); const p1 = g1.attributes.position.array, p2 = g2.attributes.position.array, c1 = g1.attributes.color.array, c2b = g2.attributes.color.array; m.setAttribute('position', new THREE.BufferAttribute(Float32Array.from([...p1, ...p2]), 3)); m.setAttribute('color', new THREE.BufferAttribute(Float32Array.from([...c1, ...c2b]), 3)); m.computeVertexNormals(); g1.dispose(); g2.dispose(); return m; })();
  const fraiGeo = (() => { const g1 = makeColored(new THREE.CylinderGeometry(0.05, 0.06, 0.35, 5).translate(0, 0.17, 0), '#6b5a3a'); const g2 = makeColored(new THREE.SphereGeometry(0.15, 6, 4).scale(1, 0.6, 1).translate(0, 0.4, 0), '#a8b07a'); const m = new THREE.BufferGeometry(); m.setAttribute('position', new THREE.BufferAttribute(Float32Array.from([...g1.attributes.position.array, ...g2.attributes.position.array]), 3)); m.setAttribute('color', new THREE.BufferAttribute(Float32Array.from([...g1.attributes.color.array, ...g2.attributes.color.array]), 3)); m.computeVertexNormals(); g1.dispose(); g2.dispose(); return m; })();
  const vegMat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.9 });
  const NT = isMobile ? 420 : 950, NF = isMobile ? 120 : 260;
  const trees = new THREE.InstancedMesh(treeGeo, vegMat, NT), frais = new THREE.InstancedMesh(fraiGeo, vegMat, NF);
  trees.castShadow = !isMobile; frais.castShadow = !isMobile;
  const vegData = { trees: [], frais: [] };
  { let seed = 11; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let k = 0; (vegData.trees.length < NT || vegData.frais.length < NF) && k < (NT + NF) * 14; k++) {
      const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * (R - 0.3), x = Math.cos(a) * r, z = Math.sin(a) * r, h = hOf(x, z), alt = ALT0 + (h / PEAK) * (ALT1 - ALT0);
      if (alt > 2750 && alt < 3350 && vegData.frais.length < NF && rnd() < 0.6) vegData.frais.push({ x, z, y: h, s: 0.7 + rnd() * 0.6, r: rnd() * 6.28 });
      else if (alt > 950 && alt < 2850 && vegData.trees.length < NT && rnd() < (alt > 1800 ? 0.95 : 0.55)) vegData.trees.push({ x, z, y: h - 0.02, s: (alt > 1800 ? 0.75 : 0.6) + rnd() * 0.45, r: rnd() * 6.28, c: 0.75 + rnd() * 0.4 });
    } }
  const dm = new THREE.Object3D(), pc = new THREE.Color();
  const placeVeg = (clear = []) => {
    const near = (p) => clear.some((n) => Math.hypot(n.x - p.x, n.z - p.z) < 0.95);
    vegData.trees.forEach((p, i) => { dm.position.set(p.x, p.y, p.z); dm.rotation.set(0, p.r, 0); dm.scale.setScalar(near(p) ? 0 : p.s); dm.updateMatrix(); trees.setMatrixAt(i, dm.matrix); trees.setColorAt(i, pc.setScalar(p.c)); });
    vegData.frais.forEach((p, i) => { dm.position.set(p.x, p.y, p.z); dm.rotation.set(0, p.r, 0); dm.scale.setScalar(near(p) ? 0 : p.s); dm.updateMatrix(); frais.setMatrixAt(i, dm.matrix); });
    trees.count = vegData.trees.length; frais.count = vegData.frais.length;
    trees.instanceMatrix.needsUpdate = true; frais.instanceMatrix.needsUpdate = true; if (trees.instanceColor) trees.instanceColor.needsUpdate = true;
  };
  placeVeg(); scene.add(trees, frais);

  // Anillos de altitud (límites entre pisos) con rótulo en msnm
  const ringMats = [], ringObjs = [];
  [1000, 1800, 2700].forEach((alt) => {
    const y = altToY(alt), r = rAtY(y), pts = [];
    for (let k = 0; k <= 160; k++) { const a = (k / 160) * Math.PI * 2, x = Math.cos(a) * r, z = Math.sin(a) * r; pts.push(new THREE.Vector3(x, Math.max(hOf(x, z), y) + 0.05, z)); }
    const m = new THREE.LineDashedMaterial({ color: 0xf5f2e9, dashSize: 0.25, gapSize: 0.18, transparent: true, opacity: 0.38, depthWrite: false });
    const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), m); line.computeLineDistances(); scene.add(line); ringMats.push(m); ringObjs.push(line);
    const { t, ratio } = labelTexture(`${new Intl.NumberFormat('es-CO').format(alt)} msnm`, font);
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, opacity: 0.75, depthTest: false })); s.scale.set(1.9, 1.9 / ratio, 1); s.position.set(r + 0.6, y + 0.25, 0); s.renderOrder = 4; scene.add(s); ringObjs.push(s);
  });

  // Bruma del bosque de niebla
  const mistTex = glowTexture('235,240,240'), mists = [];
  { const y0 = altToY(2000), y1 = altToY(2600);
    for (let i = 0; i < (isMobile ? 7 : 13); i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: mistTex, transparent: true, opacity: 0.17, depthWrite: false })); const sc = 4 + hash2(i, 3) * 4; s.scale.set(sc, sc * 0.38, 1);
      s.userData = { a: (i / 13) * Math.PI * 2, y: y0 + hash2(i, 4) * (y1 - y0), v: 0.04 + hash2(i, 5) * 0.05 }; scene.add(s); mists.push(s);
    } }

  // Bandada decorativa alrededor de la cumbre
  const wingGeo = new THREE.BufferGeometry(); wingGeo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -0.06, 0, 0, 0.08, 0.32, 0, 0], 3));
  const flock = Array.from({ length: isMobile ? 3 : 5 }, (_, i) => {
    const m = new THREE.MeshBasicMaterial({ color: [0x2f7fd1, 0xe0b23a, 0x29a36a, 0xe0524a, 0xf5f2e9][i % 5], side: THREE.DoubleSide });
    const b = new THREE.Group(), l = new THREE.Mesh(wingGeo, m), r = new THREE.Mesh(wingGeo, m); r.scale.x = -1; b.add(l, r); b.scale.setScalar(1.3); scene.add(b);
    b.userData = { l, r, m, rad: 3 + hash2(i, 7) * 4, y: 4.5 + hash2(i, 6) * 2.4, sp: 0.18 + hash2(i, 5) * 0.2, ph: hash2(i, 4) * 6.28 };
    return b;
  });

  /* ───── Puntos de avistamiento (uno por especie) ───── */
  let birds = [], BY = new Map(), hits = [];
  const glowTex = glowTexture('217,160,67');
  const disposeObj = (o) => o.traverse((x) => { x.geometry?.dispose?.(); const m = x.material; if (m) (Array.isArray(m) ? m : [m]).forEach((mm) => { if (mm.map && mm.map !== glowTex && mm.map !== mistTex) mm.map.dispose(); mm.dispose(); }); });
  function clearBirds() {
    birds.forEach((b) => { b.cancel?.(); b.dom?.remove(); scene.remove(b.g); disposeObj(b.g); }); // texturas, cargas pendientes y capas HTML
    birds = []; BY = new Map(); hits = [];
  }
  /** Foto externa sin CORS: <img> HTML (como las píldoras) sobre la burbuja, en una capa que no recibe eventos. */
  function domBubble(b, url, ring) {
    if (!overlay || b.dom) return;
    const el = document.createElement('img');
    el.alt = ''; el.decoding = 'async'; el.referrerPolicy = 'no-referrer'; el.draggable = false; el.className = 'ave-bubble-dom';
    el.style.borderColor = ring; el.style.opacity = '0';
    el.onerror = () => { el.remove(); if (b.dom === el) b.dom = null; redraw(); };
    el.src = url; overlay.appendChild(el); b.dom = el; redraw();
  }
  const tmpV = new THREE.Vector3();
  /** Sincroniza las capas HTML con la burbuja 3D: posición, tamaño en perspectiva, opacidad y ocultación tras la montaña. */
  function placeDom() {
    const W = canvas.clientWidth, H = canvas.clientHeight, tanHalf = Math.tan((cam.fov * Math.PI) / 360);
    for (const b of birds) {
      const el = b.dom; if (!el) continue;
      b.bubble.getWorldPosition(tmpV);
      const d = tmpV.distanceTo(cam.position), px = (b.bubble.scale.x / (2 * d * tanHalf)) * H;
      tmpV.project(cam);
      const rl = Math.hypot(b.x, b.z), cx = cam.position.x - b.x, cz = cam.position.z - b.z, cl = Math.hypot(cx, cz) || 1;
      const facing = rl < 1.5 ? 1 : (b.x * cx + b.z * cz) / (rl * cl); // < 0: el punto está del otro lado de la montaña
      const op = tmpV.z < 1 && facing > -0.12 ? b.a * Math.min(1, (facing + 0.12) * 5) : 0;
      el.style.width = el.style.height = `${px.toFixed(1)}px`; el.style.borderWidth = `${Math.max(2, px * 0.045).toFixed(1)}px`;
      el.style.transform = `translate3d(${(((tmpV.x + 1) / 2) * W - px / 2).toFixed(1)}px, ${(((1 - tmpV.y) / 2) * H - px / 2).toFixed(1)}px, 0)`;
      el.style.opacity = op.toFixed(3);
    }
  }

  /** Posición determinística: altura según rango altitudinal (o el centro del piso), ángulo por proporción áurea. */
  function layout(list) {
    const byPiso = {}; list.forEach((a) => (byPiso[a.piso] ??= []).push(a));
    const out = new Map(), GOLD = Math.PI * (3 - Math.sqrt(5));
    Object.entries(byPiso).forEach(([pid, arr], pIdx) => {
      const [y0, y1] = pisoBounds(pid);
      arr.forEach((a, k) => {
        let y = a.alt ? altToY((a.alt.min + a.alt.max) / 2) : y0 + (y1 - y0) * (0.35 + 0.3 * hash2(k, pIdx));
        y = clamp(y, y0 + 0.15, y1 - 0.1);
        const ang = k * GOLD * 2.2 + pIdx * 1.3 + 0.4, r = rAtY(y) * 0.96;
        out.set(a.id, { x: Math.cos(ang) * r, z: Math.sin(ang) * r });
      });
    });
    // Separación mínima entre puntos (relajación)
    const P = list.map((a) => ({ id: a.id, ...out.get(a.id) }));
    for (let it = 0; it < 40; it++) for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) {
      const A = P[i], B = P[j]; const dx = B.x - A.x, dz = B.z - A.z, d = Math.hypot(dx, dz) || 0.001; if (d >= 1.5) continue;
      const push = (1.5 - d) / 2, ux = dx / d, uz = dz / d; A.x -= ux * push; A.z -= uz * push; B.x += ux * push; B.z += uz * push;
    }
    return new Map(P.map((p) => [p.id, p]));
  }

  function setBirds(list) {
    clearBirds();
    const L = layout(list);
    list.forEach((a) => {
      const p = L.get(a.id); if (!p) return;
      const y = hOf(p.x, p.z), ring = UICN[a.uicn]?.color ?? PISO[a.piso]?.color ?? '#d9a043';
      const root = new THREE.Group(); root.position.set(p.x, y, p.z);
      const body = new THREE.Group(); root.add(body);
      const poleM = new THREE.MeshStandardMaterial({ color: 0x6b4a2f, roughness: 0.8, transparent: true });
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 1.25, 6), poleM); pole.position.y = 0.62; pole.castShadow = !isMobile; body.add(pole);
      const baseM = new THREE.MeshBasicMaterial({ color: ring, transparent: true, opacity: 0.85 });
      const base = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.03, 6, 40), baseM); base.rotation.x = Math.PI / 2; base.position.y = 0.04; body.add(base);
      // Candidatos: fotos de la hoja (imagen_url, Drive, archivos de public/Fotos/Aves) y, al final, la foto de respaldo
      const imgs = (a.files ?? []).filter((f) => f.type === 'image' && f.url);
      // Respaldo local: foto de la especie en public/Fotos/Aves (por nombre) y, al final, la foto relacionada (nunca un ícono genérico)
      const local = resolveFile('Aves', a.title, { kind: 'image' }), fb = fallbackFor(a);
      const cands = [...new Set([...imgs.filter((f) => !f.fallback), local?.type === 'image' ? local : null, ...imgs.filter((f) => f.fallback), fb].filter(Boolean).map((f) => f.url))];
      const hold = {};
      const { t: tex, cancel } = bubbleTexture(cands, ring, { size: isMobile ? 320 : 512, maxAniso: Math.min(4, renderer.capabilities.getMaxAnisotropy()), onReady: redraw, onCorsFail: (url) => (hold.b ? domBubble(hold.b, url, ring) : (hold.pending = url)) });
      // Foto sin tono cinematográfico ni bruma: colores reales y nítidos
      const bubM = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false, fog: false });
      const bubble = new THREE.Sprite(bubM); bubble.scale.set(1.05, 1.05, 1); bubble.position.y = 1.65; bubble.renderOrder = 6; body.add(bubble);
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.35 })); glow.scale.set(2, 2, 1); glow.position.y = 1.65; body.add(glow);
      const { t, ratio } = labelTexture(a.title, font, a.scientific);
      const lblM = new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: false, opacity: 0 }); const lbl = new THREE.Sprite(lblM);
      const ls = isMobile ? 2.4 : 2.0; lbl.scale.set(ls, ls / ratio, 1); lbl.position.y = 2.55; lbl.renderOrder = 10; body.add(lbl);
      const hit = new THREE.Mesh(new THREE.SphereGeometry(coarse ? 0.95 : 0.7, 10, 8), new THREE.MeshBasicMaterial({ visible: false })); hit.position.y = 1.55; hit.userData.id = a.id; body.add(hit); hits.push(hit);
      scene.add(root);
      const b = { id: a.id, x: p.x, y, z: p.z, g: root, body, bubble, glow, lbl, mats: [poleM, baseM, bubM], a: 1, at: 1, lift: 0, lv: 0, ph: hash2(p.x, p.z) * 6.28, cancel, dom: null };
      hold.b = b; if (hold.pending) domBubble(b, hold.pending, ring);
      birds.push(b); BY.set(a.id, b);
    });
    placeVeg(birds);
    applyFocus(); redraw();
  }

  /* ───── Cámara ───── */
  const tanV = () => Math.tan((cam.fov * Math.PI) / 360), tanH = () => tanV() * cam.aspect;
  const homeR = () => (cam.aspect < 1
    ? clamp(Math.max((R - 1.5) / tanH(), (PEAK * 0.75 + 1.5) / tanV()) * 0.92, 13, 46) // vertical: se permite recortar las faldas, la cumbre y las aves quedan grandes
    : clamp(Math.max((R + 1) / tanH(), (PEAK * 0.75 + 1.5) / tanV()) * 1.08, 14, 52));
  const HOME = () => ({ tx: 0, ty: PEAK * 0.42, tz: 0, r: homeR(), ph: cam.aspect < 1 ? 1.08 : 1.12 });
  let sheet = false;
  // placeCam: solo posiciona (se usa dentro del bucle); applyCam: posiciona y pide un frame (eventos/tweens)
  const placeCam = () => {
    cam.position.set(V.tx + V.r * Math.sin(V.ph) * Math.sin(V.th), V.ty + V.r * Math.cos(V.ph), V.tz + V.r * Math.sin(V.ph) * Math.cos(V.th));
    cam.lookAt(V.tx, V.ty, V.tz); scene.fog.near = V.r * 0.9; scene.fog.far = V.r * 2.4;
    onCamera?.();
  };
  const applyCam = () => { placeCam(); redraw(); };
  const fly = (o, dur = 1.15) => {
    const t = { ...o }; if (t.ph != null) t.ph = clamp(t.ph, 0.15, 1.45); if (t.r != null) t.r = clamp(t.r, 4, 55);
    gsap.killTweensOf(V);
    if (reduced) { Object.assign(V, t); applyCam(); return; }
    gsap.to(V, { ...t, duration: dur, ease: 'power3.inOut', onUpdate: applyCam });
  };
  // Con la ficha abierta, el ave queda en la parte visible (arriba en móvil, a la izquierda en escritorio)
  const offset = (t) => {
    if (!sheet) return t;
    const th = t.th ?? V.th, r = t.r ?? V.r;
    if (cam.aspect < 1) return { ...t, ty: (t.ty ?? V.ty) - r * 0.16 };
    const s = r * 0.2; return { ...t, tx: t.tx + Math.cos(th) * s, tz: t.tz - Math.sin(th) * s };
  };
  let last = null;
  function focusBird(id) {
    const b = BY.get(id); if (!b) return; last = { id }; idleUntil = performance.now() + 15000;
    const th = Math.atan2(b.x, b.z); // la cámara mira la ladera del ave de frente
    fly(offset({ tx: b.x, ty: b.y + 1.5, tz: b.z, r: cam.aspect < 1 ? 9 : 7.5, th, ph: 1.12 }));
  }
  function frameBirds(ids) {
    const ps = ids.map((i) => BY.get(i)).filter(Boolean); last = { ids };
    if (!ps.length) return fly(HOME());
    if (ps.length === 1) return focusBird(ps[0].id);
    const cy = ps.reduce((s, b) => s + b.y, 0) / ps.length, ext = Math.max(...ps.map((b) => Math.hypot(b.x, b.z))) + 2, ey = Math.max(...ps.map((b) => Math.abs(b.y - cy))) + 2;
    fly(offset({ tx: 0, ty: cy + 0.8, tz: 0, r: clamp(Math.max(ext / tanH(), ey / tanV()) * 1.5, 10, homeR()), ph: 1.12 }));
  }

  /* ───── Foco / filtro ───── */
  let focusIds = null, sel = null, hover = null;
  function applyFocus() { birds.forEach((b) => { b.at = !focusIds || focusIds.has(b.id) ? 1 : 0.12; }); redraw(); }

  /* ───── Bucle ───── */
  let tPrev = 0; const t0 = performance.now();
  function frame(now) {
    const t = (now - t0) / 1000, dt = Math.min(0.1, tPrev ? (now - tPrev) / 1000 : 0.016); tPrev = now;
    const k = reduced ? 1 : 1 - Math.pow(0.002, dt);
    let moving = !reduced;
    if (auto && !reduced && now > idleUntil && !gsap.isTweening(V) && !drag && !sel) { V.th += dt * 0.06; placeCam(); }
    const showAll = V.r < (isMobile ? 13 : 22);
    birds.forEach((b) => {
      const isSel = sel === b.id, isHov = hover === b.id;
      b.a += (b.at - b.a) * k;
      const lift = isSel ? 0.35 : isHov ? 0.18 : 0; b.lift += (lift - b.lift) * k;
      b.body.position.y = b.lift + (reduced ? 0 : Math.sin(t * 1.2 + b.ph) * 0.05);
      const sc = 1 + (isSel ? 0.22 : 0) + (isHov ? 0.1 : 0); b.bubble.scale.setScalar(1.05 * sc);
      b.mats.forEach((m, i) => { m.opacity = (i === 1 ? 0.85 : 1) * b.a; });
      b.glow.material.opacity = (0.22 + (isSel ? 0.55 : isHov ? 0.3 : 0) + (reduced ? 0 : Math.sin(t * 2 + b.ph) * 0.06)) * b.a;
      const lv = (showAll && b.a > 0.5) || isSel || isHov ? 1 : 0; b.lv += (lv - b.lv) * k; b.lbl.material.opacity = b.lv * Math.max(b.a, isSel ? 1 : 0);
      if (Math.abs(b.at - b.a) > 0.01) moving = true;
    });
    if (!reduced) {
      mists.forEach((s) => { const u = s.userData, a = u.a + t * u.v, r = rAtY(u.y) + 0.6; s.position.set(Math.cos(a) * r, u.y + Math.sin(t * 0.3 + u.a) * 0.15, Math.sin(a) * r); });
      flock.forEach((b) => { const u = b.userData, a = t * u.sp + u.ph; b.position.set(Math.cos(a) * u.rad, u.y + Math.sin(a * 2) * 0.3, Math.sin(a) * u.rad); b.rotation.y = -a; const f = Math.sin(t * 9 + u.ph) * 0.55; u.l.rotation.z = f; u.r.rotation.z = -f; });
    } else {
      mists.forEach((s) => { const u = s.userData, r = rAtY(u.y) + 0.6; s.position.set(Math.cos(u.a) * r, u.y, Math.sin(u.a) * r); });
      flock.forEach((b) => { const u = b.userData; b.position.set(Math.cos(u.ph) * u.rad, u.y, Math.sin(u.ph) * u.rad); });
    }
    return moving;
  }
  function loop(now) {
    if (disposed) return;
    raf = -1; // dentro del frame: redraw() no agenda otro rAF (evita bucles duplicados)
    const animating = frame(now); dirty = false; raf = 0;
    renderer.render(scene, cam);
    if (overlay) placeDom();
    if ((animating || dirty) && visible && !document.hidden) raf = requestAnimationFrame(loop);
  }

  /* ───── Tamaño / visibilidad ───── */
  const resize = () => { const w = canvas.clientWidth || 1, h = canvas.clientHeight || 1; renderer.setSize(w, h, false); cam.aspect = w / h; cam.fov = cam.aspect < 0.8 ? 52 : 42; cam.updateProjectionMatrix(); applyCam(); };
  const ro = new ResizeObserver(resize); ro.observe(canvas);
  const io = new IntersectionObserver(([en]) => { visible = en.isIntersecting; if (visible) { tPrev = 0; redraw(); } else if (raf) { cancelAnimationFrame(raf); raf = 0; } }, { threshold: 0.01 }); io.observe(canvas);
  const onVis = () => { if (document.hidden) { cancelAnimationFrame(raf); raf = 0; } else { tPrev = 0; redraw(); } };
  document.addEventListener('visibilitychange', onVis);

  /* ───── Punteros: 1 dedo/arrastre gira; 2 dedos pinch-zoom; Ctrl/⌘ + rueda acerca; tap selecciona ───── */
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  const pick = (cx, cy) => { const r = canvas.getBoundingClientRect(); ndc.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1); ray.setFromCamera(ndc, cam); const h = ray.intersectObjects(hits, false).find((i) => (BY.get(i.object.userData.id)?.a ?? 0) > 0.3); return h ? h.object.userData.id : null; };
  const ptrs = new Map(); let drag = null, pinch = null;
  const dist = () => { const [a, b] = [...ptrs.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
  const touchIdle = () => { idleUntil = performance.now() + 9000; };
  const down = (e) => {
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY }); touchIdle();
    if (ptrs.size === 2) { pinch = { d: dist(), r: V.r }; drag = null; gsap.killTweensOf(V); return; }
    if (e.pointerType === 'mouse') canvas.setPointerCapture?.(e.pointerId);
    drag = { x: e.clientX, y: e.clientY, th: V.th, ph: V.ph, moved: false, touch: e.pointerType !== 'mouse' };
  };
  const move = (e) => {
    if (ptrs.has(e.pointerId)) ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch && ptrs.size === 2) { V.r = clamp(pinch.r * (pinch.d / Math.max(20, dist())), 4, 55); applyCam(); return; }
    if (drag) {
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (!drag.moved && Math.abs(dx) + Math.abs(dy) > 7) { drag.moved = true; gsap.killTweensOf(V); }
      if (drag.moved) { V.th = drag.th - dx * 0.0062; if (!drag.touch) V.ph = clamp(drag.ph - dy * 0.005, 0.15, 1.45); applyCam(); touchIdle(); }
      return;
    }
    if (e.pointerType !== 'mouse') return;
    const id = pick(e.clientX, e.clientY);
    if (id !== hover) { hover = id; canvas.style.cursor = id ? 'pointer' : 'grab'; redraw(); }
    const r = canvas.getBoundingClientRect(); onHover?.(id, e.clientX - r.left, e.clientY - r.top);
  };
  const up = (e) => {
    ptrs.delete(e.pointerId);
    if (pinch) { if (ptrs.size < 2) pinch = null; return; }
    const d = drag; drag = null; if (d && !d.moved) { const id = pick(e.clientX, e.clientY); if (id) onPick?.(id); else onEmpty?.(); }
  };
  const cancel = (e) => { ptrs.delete(e.pointerId); drag = null; if (ptrs.size < 2) pinch = null; };
  const leave = () => { if (hover) { hover = null; onHover?.(null, 0, 0); redraw(); } };
  const wheel = (e) => { if (!(e.ctrlKey || e.metaKey)) return; e.preventDefault(); touchIdle(); V.r = clamp(V.r * (1 + clamp(e.deltaY, -60, 60) * 0.0025), 4, 55); applyCam(); };
  const key = (e) => {
    const k = e.key; let used = true; touchIdle();
    if (k === 'ArrowLeft') V.th -= 0.12; else if (k === 'ArrowRight') V.th += 0.12; else if (k === 'ArrowUp') V.ph = clamp(V.ph - 0.08, 0.15, 1.45); else if (k === 'ArrowDown') V.ph = clamp(V.ph + 0.08, 0.15, 1.45);
    else if (k === '+' || k === '=') V.r = clamp(V.r * 0.88, 4, 55); else if (k === '-') V.r = clamp(V.r * 1.14, 4, 55); else if (k === '0') return fly(HOME()); else used = false;
    if (used) { e.preventDefault(); gsap.killTweensOf(V); applyCam(); }
  };
  canvas.addEventListener('pointerdown', down); canvas.addEventListener('pointermove', move); canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', cancel);
  canvas.addEventListener('pointerleave', leave); canvas.addEventListener('wheel', wheel, { passive: false }); canvas.addEventListener('keydown', key);
  canvas.style.cursor = 'grab'; canvas.style.touchAction = 'pan-y'; // el scroll vertical de la página nunca queda atrapado

  resize(); Object.assign(V, HOME(), { th: 0.6, r: homeR() * 1.25 }); applyCam();

  return {
    setBirds,
    intro: () => fly({ ...HOME(), th: V.th + 0.5 }, reduced ? 0 : 2.2),
    home: () => { last = null; fly({ ...HOME(), th: V.th }); },
    zoom: (f) => { touchIdle(); fly({ r: V.r * f }, 0.45); },
    focusBird, frameBirds,
    /** Entrada: la cámara desciende desde el aire (casi cenital, lejos) hasta la vista general de la montaña. */
    descend: () => {
      const h = HOME(); touchIdle();
      if (reduced) return fly(h);
      gsap.killTweensOf(V); Object.assign(V, { ...h, r: Math.min(h.r * 1.9, 55), ph: 0.15, th: V.th - 0.9 }); applyCam();
      gsap.to(V, { ...h, th: V.th + 0.9, duration: 2.6, ease: 'power3.inOut', onUpdate: applyCam });
    },
    /** Recorre la ladera: encuadra la franja altitudinal del piso (valle → páramo) con una cámara casi horizontal. */
    pisoCam: (id) => {
      const [y0, y1] = pisoBounds(id), ym = (y0 + y1) / 2, rr = rAtY(ym); last = null; touchIdle();
      fly({ tx: 0, ty: ym, tz: 0, r: clamp((rr + 1.5) / tanH(), 8, homeR()), ph: 1.28 });
    },
    /** Posición en pantalla (px relativos al canvas) de un ave: anclaje de la tarjeta flotante. */
    screenOf: (id) => { const b = BY.get(id); if (!b) return null; const v = new THREE.Vector3(b.x, b.y + 1.6, b.z).project(cam); return v.z < 1 ? { x: (v.x + 1) / 2 * canvas.clientWidth, y: (1 - v.y) / 2 * canvas.clientHeight } : null; },
    setFocus: (ids) => { focusIds = ids; applyFocus(); },
    setSelected: (id) => { sel = id; redraw(); },
    setSheet: (v) => { if (sheet === v) return; sheet = v; if (last?.id) focusBird(last.id); },
    setAutoRotate: (v) => { auto = v; redraw(); },
    setReduced: (v) => { reduced = v; redraw(); },
    pisoY: (id) => pisoBounds(id),
    /** Color de bruma = fondo del tema (claro de día, oscuro de noche). */
    syncTheme: () => { // día: bruma lejana y tenue (la montaña conserva silueta y contraste) · noche: bruma cercana del color del cielo
      const day = document.documentElement.dataset.theme !== 'night';
      const v = day ? [238, 226, 216] : getComputedStyle(document.documentElement).getPropertyValue('--amb-bg-rgb').trim().split(/\s+/).map(Number);
      if (v.length === 3 && v.every(Number.isFinite)) scene.fog.color.setRGB(v[0] / 255, v[1] / 255, v[2] / 255, THREE.SRGBColorSpace);
      scene.fog.near = day ? 44 : 30; scene.fog.far = day ? 120 : 70; renderer.toneMappingExposure = day ? 0.98 : 1.05; mists.forEach((s) => { s.material.opacity = day ? 0.07 : 0.17; }); redraw();
    },
    dispose() {
      disposed = true; cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); document.removeEventListener('visibilitychange', onVis);
      gsap.killTweensOf(V);
      canvas.removeEventListener('pointerdown', down); canvas.removeEventListener('pointermove', move); canvas.removeEventListener('pointerup', up); canvas.removeEventListener('pointercancel', cancel);
      canvas.removeEventListener('pointerleave', leave); canvas.removeEventListener('wheel', wheel); canvas.removeEventListener('keydown', key);
      clearBirds(); disposeObj(scene); treeGeo.dispose(); fraiGeo.dispose(); wingGeo.dispose(); glowTex.dispose(); mistTex.dispose();
      renderer.dispose(); renderer.forceContextLoss();
    },
  };
}
