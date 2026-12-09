// Gemelo territorial 3D de Manaure (Serranía del Perijá): terreno FBM, río y espejo de agua, pinos con viento,
// bruma, aves, parapente y un nodo-tótem por OFERENTE activo de la hoja. Three.js + GSAP, sin React.
// createDtiScene(canvas, opts) → API imperativa (setOperators, setFocus, focusNode, frameNodes, home, aerial, zoom, setSheet, setExplore, setPaused, dispose).
// Tótems que se solapan en pantalla se agrupan en un clúster (insignia con el número); tocarlo acerca la cámara.
import * as THREE from 'three';
import { gsap } from 'gsap';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { HD, HW, VOCATION, layoutOperators } from './zonas';

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;

/* ───────── Ruido (value noise + FBM), determinístico ───────── */
const hash2 = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
function vnoise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  return lerp(lerp(hash2(xi, yi), hash2(xi + 1, yi), u), lerp(hash2(xi, yi + 1), hash2(xi + 1, yi + 1), u), v);
}
const fbm = (x, y, o = 5) => { let a = 0.5, f = 1, s = 0, n = 0; for (let i = 0; i < o; i++) { s += a * vnoise(x * f, y * f); n += a; a *= 0.5; f *= 2.03; } return s / n; };

/* ───────── Relieve: cumbre al norte (z−), ladera, valle al sur (z+), río y espejo de agua ───────── */
export const riverX = (z) => -1.4 + Math.sin(z * 0.55 + 0.6) * 1.5;
const POND = { x: 5.7, z: 3.5, r: 1.35 };
function channel(x, z) {
  const ch = sstep(0.95, 0.22, Math.abs(x - riverX(z))) * sstep(-4.2, -2.4, z);
  const pd = sstep(POND.r + 0.5, POND.r - 0.4, Math.hypot(x - POND.x, (z - POND.z) * 1.3));
  return Math.max(ch, pd);
}
export function hOf(x, z) {
  const ridge = sstep(2.3, -4.6, z), n = fbm(x * 0.23 + 3.1, z * 0.23 - 1.7), d = fbm(x * 0.75 + 7, z * 0.75 + 2, 3);
  let h = 0.16 + ridge * 3.5 * (0.5 + 0.5 * n) + d * 0.32 * (0.25 + ridge);
  h += Math.max(0, -z - HD) * 0.55 + Math.pow(Math.max(0, Math.abs(x) - HW), 1.15) * 0.42 * (0.6 + n); // serranía exterior
  const c = channel(x, z);
  return lerp(h, -0.22, c * 0.92);
}
const WATER_Y = 0.02;

/* ───────── Texturas canvas ───────── */
function glowTexture(rgb = '245,242,233') {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, `rgba(${rgb},1)`); gr.addColorStop(0.35, `rgba(${rgb},.45)`); gr.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function wrap(text, max = 18) {
  const words = String(text).split(/\s+/), lines = ['']; for (const w of words) { const l = lines[lines.length - 1]; if ((l + ' ' + w).trim().length > max && l) lines.push(w); else lines[lines.length - 1] = (l + ' ' + w).trim(); }
  if (lines.length > 2) { lines.length = 2; lines[1] = lines[1].replace(/.{0,2}$/, '…'); } return lines;
}
function labelTexture(text, font) {
  const lines = wrap(text), h = 40 * lines.length + 22, w = 360;
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
  g.font = `700 32px ${font}`; g.textAlign = 'center'; g.lineJoin = 'round'; g.lineWidth = 9; g.strokeStyle = 'rgba(10,26,18,.92)'; g.fillStyle = '#f5f2e9';
  lines.forEach((l, i) => { g.strokeText(l, w / 2, 36 + i * 40); g.fillText(l, w / 2, 36 + i * 40); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return { t, ratio: w / h };
}

/* ───────── Tótems por vocación ───────── */
function std(color, o = {}) { return new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.08, flatShading: true, transparent: true, emissive: new THREE.Color(color), emissiveIntensity: 0.14, ...o }); }
function shape(voc, color) {
  const g = new THREE.Group(), spin = [], C = new THREE.Color(color), add = (geo, mat, y = 0, cfg) => { const m = new THREE.Mesh(geo, mat); m.position.y = y; m.castShadow = true; cfg?.(m); g.add(m); return m; };
  const forest = '#143222', amber = '#d9a043', mist = '#f5f2e9';
  switch (voc) {
    case 'alojamiento_glamping': {
      const domeGeo = new THREE.SphereGeometry(0.55, 7, 4, 0, Math.PI * 2, 0, Math.PI / 2);
      add(domeGeo, std(mist, { emissive: C, emissiveIntensity: 0.22 }), 0.1);
      const e = new THREE.LineSegments(new THREE.EdgesGeometry(domeGeo), new THREE.LineBasicMaterial({ color: C, transparent: true })); e.position.y = 0.1; e.scale.setScalar(1.01); g.add(e);
      add(new THREE.BoxGeometry(0.2, 0.28, 0.1), std(forest), 0.24, (m) => { m.position.z = 0.48; });
      break;
    }
    case 'aventura_deportes': {
      add(new THREE.ConeGeometry(0.52, 1.25, 4), std(color), 0.72, (m) => { m.rotation.y = Math.PI / 4; });
      add(new THREE.ConeGeometry(0.2, 0.32, 4), std(mist), 1.2, (m) => { m.rotation.y = Math.PI / 4; });
      const ring = add(new THREE.TorusGeometry(0.75, 0.028, 6, 48), new THREE.MeshBasicMaterial({ color: amber, transparent: true }), 0.95, (m) => { m.rotation.x = Math.PI / 2.3; });
      spin.push([ring, 'z', 1.6]);
      break;
    }
    case 'mirador_gastronomia': {
      add(new THREE.CylinderGeometry(0.11, 0.17, 0.55, 8), std('#6b4a2f'), 0.35);
      add(new THREE.CylinderGeometry(0.66, 0.6, 0.09, 10), std(color), 0.66);
      add(new THREE.TorusGeometry(0.62, 0.022, 4, 10), std(amber), 0.84, (m) => { m.rotation.x = Math.PI / 2; });
      add(new THREE.CylinderGeometry(0.025, 0.025, 0.5, 4), std(mist), 0.95);
      add(new THREE.ConeGeometry(0.4, 0.2, 10), std(mist, { emissive: C, emissiveIntensity: 0.18 }), 1.22);
      break;
    }
    case 'articulador_dti': {
      add(new THREE.CylinderGeometry(0.17, 0.34, 1.55, 10), std(mist), 0.85);
      add(new THREE.CylinderGeometry(0.2, 0.2, 0.12, 10), std(forest), 1.2);
      add(new THREE.SphereGeometry(0.21, 12, 8), new THREE.MeshStandardMaterial({ color: amber, emissive: new THREE.Color(amber), emissiveIntensity: 1.4, transparent: true }), 1.78);
      add(new THREE.ConeGeometry(0.26, 0.28, 10), std(forest), 2.04);
      const beacon = add(new THREE.TorusGeometry(0.5, 0.02, 6, 48), new THREE.MeshBasicMaterial({ color: amber, transparent: true }), 1.78, (m) => { m.rotation.x = Math.PI / 2; });
      spin.push([beacon, 'pulse', 1.4]);
      break;
    }
    default: { // ecoturismo_guianza: hito de sendero + brújula 3D
      add(new THREE.CylinderGeometry(0.045, 0.06, 1.05, 6), std('#7a5a3a'), 0.6);
      const comp = new THREE.Group(); comp.position.y = 1.18; g.add(comp);
      const ringM = std(amber); const ring = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.03, 6, 32), ringM); ring.rotation.x = Math.PI / 2; comp.add(ring);
      [0, 1, 2, 3].forEach((k) => { const c = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.18, 4), std(k === 0 ? amber : color)); const a = (k * Math.PI) / 2; c.position.set(Math.sin(a) * 0.44, 0, -Math.cos(a) * 0.44); c.rotation.x = -Math.PI / 2; c.rotation.z = -a; comp.add(c); });
      const needle = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.55, 4), std(color, { emissiveIntensity: 0.35 })); needle.rotation.x = -Math.PI / 2; const nh = new THREE.Group(); nh.add(needle); comp.add(nh);
      spin.push([nh, 'y', 0.5]);
      add(new THREE.BoxGeometry(0.5, 0.16, 0.04), std(forest), 0.72, (m) => { m.position.x = 0.22; });
    }
  }
  return { g, spin };
}

/* ───────── Escena ───────── */
export function createDtiScene(canvas, { reduced = false, isMobile = false, coarse = false, font = 'system-ui, sans-serif', onHover, onPick, onEmpty, onCamera } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !isMobile, alpha: true, powerPreference: isMobile ? 'low-power' : 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2));
  renderer.setClearColor(0x000000, 0);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x0c1f16, 30, 70);
  const cam = new THREE.PerspectiveCamera(45, 1, 0.1, 160);
  const V = { tx: 0, ty: 0.8, tz: 0.4, r: 44, th: 0.5, ph: 1.15 };
  const uT = { value: 0 };
  let dirty = true, raf = 0, visible = true, disposed = false, sheet = false, explore = false, paused = false, W = 1, H = 1;
  const redraw = () => { dirty = true; if (!raf && visible && !paused && !document.hidden && !disposed) raf = requestAnimationFrame(loop); };

  // Luz cálida de tarde serrana
  const hemi = new THREE.HemisphereLight(0xfff1d6, 0x143222, 1.05);
  const sun = new THREE.DirectionalLight(0xffdca8, 2.3); sun.position.set(-9, 16, 10); sun.castShadow = true;
  const sm = isMobile ? 1024 : 2048; sun.shadow.mapSize.set(sm, sm); Object.assign(sun.shadow.camera, { left: -17, right: 17, top: 13, bottom: -13, near: 1, far: 50 }); sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.03;
  scene.add(hemi, sun);

  // Terreno con color por altitud y pendiente
  const SEG = isMobile ? 110 : 200, TW = 34, TD = 26;
  const tGeo = new THREE.PlaneGeometry(TW, TD, SEG, Math.round(SEG * TD / TW)); tGeo.rotateX(-Math.PI / 2);
  const pos = tGeo.attributes.position, cols = new Float32Array(pos.count * 3);
  const PAL = { bed: new THREE.Color('#244033'), sand: new THREE.Color('#b8a575'), grass: new THREE.Color('#5d8a48'), forest: new THREE.Color('#2b5536'), deep: new THREE.Color('#1d3d29'), paramo: new THREE.Color('#6f7a45'), rock: new THREE.Color('#857d6a') };
  const tc = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i), h = hOf(x, z); pos.setY(i, h);
    const sl = Math.hypot(hOf(x + 0.2, z) - h, hOf(x, z + 0.2) - h) / 0.2, n = fbm(x * 0.6, z * 0.6, 3);
    if (h < WATER_Y + 0.05) tc.copy(PAL.bed);
    else if (h < 0.24 && channel(x, z) > 0.05) tc.copy(PAL.sand);
    else if (h < 1.0) tc.copy(PAL.grass).lerp(PAL.forest, sstep(0.2, 1.0, h) * 0.8 + n * 0.2);
    else if (h < 2.9) tc.copy(PAL.forest).lerp(PAL.deep, n);
    else tc.copy(PAL.paramo).lerp(PAL.rock, sstep(2.9, 4.6, h) * 0.7);
    tc.lerp(PAL.rock, sstep(1.1, 2.4, sl) * 0.55);
    cols.set([tc.r, tc.g, tc.b], i * 3);
  }
  tGeo.setAttribute('color', new THREE.BufferAttribute(cols, 3)); tGeo.computeVertexNormals();
  const terrain = new THREE.Mesh(tGeo, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.95 })); terrain.receiveShadow = true; scene.add(terrain);

  // Río Manaure y espejo de agua
  const waterMat = new THREE.MeshStandardMaterial({ color: 0x4fa3b8, roughness: 0.12, metalness: 0.35, transparent: true, opacity: 0.82, emissive: 0x0c3a44, emissiveIntensity: 0.35 });
  const water = new THREE.Mesh(new THREE.PlaneGeometry(TW, TD, 1, 1), waterMat); water.rotation.x = -Math.PI / 2; water.position.y = WATER_Y; water.receiveShadow = true; scene.add(water);

  // Pinos instanciados con viento (shader)
  const pineGeo = (() => {
    const parts = [[new THREE.CylinderGeometry(0.04, 0.06, 0.3, 5), 0.15, '#5a3f28'], [new THREE.ConeGeometry(0.3, 0.72, 6), 0.62, '#2f6b3c'], [new THREE.ConeGeometry(0.22, 0.55, 6), 0.98, '#3b7d47']];
    const gs = parts.map(([geo, y, c]) => { geo.translate(0, y, 0); const col = new THREE.Color(c), a = new Float32Array(geo.attributes.position.count * 3); for (let i = 0; i < a.length; i += 3) a.set([col.r, col.g, col.b], i); geo.setAttribute('color', new THREE.BufferAttribute(a, 3)); return geo.toNonIndexed(); });
    return mergeGeometries(gs);
  })();
  const pineMat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.9 });
  pineMat.onBeforeCompile = (sh) => {
    sh.uniforms.uT = uT;
    sh.vertexShader = `uniform float uT;\n${sh.vertexShader}`.replace('#include <begin_vertex>', `#include <begin_vertex>
      float sw = sin(uT * 1.7 + instanceMatrix[3].x * 0.8 + instanceMatrix[3].z * 0.6) * 0.07 * max(position.y - 0.25, 0.0);
      transformed.x += sw; transformed.z += sw * 0.5;`);
  };
  const N_PINES = isMobile ? 900 : 2200;
  const pines = new THREE.InstancedMesh(pineGeo, pineMat, N_PINES); pines.castShadow = true;
  const pineData = []; { let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let tries = 0; pineData.length < N_PINES && tries < N_PINES * 12; tries++) {
      const x = (rnd() * 2 - 1) * (TW / 2 - 1), z = (rnd() * 2 - 1) * (TD / 2 - 1), h = hOf(x, z), ridge = sstep(2.3, -4.6, z);
      if (h < 0.3 || h > 4.4 || channel(x, z) > 0.02 || rnd() > 0.12 + ridge * 0.7 * (0.3 + fbm(x * 0.5, z * 0.5, 3))) continue;
      pineData.push({ x, z, y: h - 0.02, s: 0.55 + rnd() * 0.6, r: rnd() * 6.28, c: 0.8 + rnd() * 0.35 });
    } }
  pines.count = pineData.length;
  const dm = new THREE.Object3D(), pc = new THREE.Color();
  const placePines = (nodes = []) => {
    pineData.forEach((p, i) => {
      const near = nodes.some((n) => Math.hypot(n.x - p.x, n.z - p.z) < 1.7);
      dm.position.set(p.x, p.y, p.z); dm.rotation.set(0, p.r, 0); dm.scale.setScalar(near ? 0 : p.s); dm.updateMatrix(); pines.setMatrixAt(i, dm.matrix);
      pines.setColorAt(i, pc.setScalar(p.c));
    });
    pines.instanceMatrix.needsUpdate = true; if (pines.instanceColor) pines.instanceColor.needsUpdate = true;
  };
  placePines(); scene.add(pines);

  // Bruma
  const mistTex = glowTexture('245,242,233'), mists = [];
  for (let i = 0; i < (isMobile ? 6 : 11); i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: mistTex, transparent: true, opacity: 0.16, depthWrite: false, fog: true }));
    const sc = 7 + hash2(i, 3) * 6; s.scale.set(sc, sc * 0.38, 1); s.userData = { x: (hash2(i, 1) * 2 - 1) * 14, z: -5 + hash2(i, 2) * 8, y: 1.4 + hash2(i, 4) * 2.4, v: 0.25 + hash2(i, 5) * 0.35 };
    scene.add(s); mists.push(s);
  }

  // Aves (alas que aletean): 30 % de la bandada original, con colores de aves del Perijá (tangara, quetzal, colibrí).
  const BIRD_COLORS = [0x2f7fd1, 0xe0b23a, 0x29a36a];
  const wingGeo = new THREE.BufferGeometry(); wingGeo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -0.06, 0, 0, 0.08, 0.32, 0, 0], 3));
  const birds = Array.from({ length: isMobile ? 2 : 3 }, (_, i) => {
    const birdMat = new THREE.MeshBasicMaterial({ color: BIRD_COLORS[i % BIRD_COLORS.length], side: THREE.DoubleSide, fog: false });
    const b = new THREE.Group(), l = new THREE.Mesh(wingGeo, birdMat), r = new THREE.Mesh(wingGeo, birdMat); r.scale.x = -1; b.add(l, r); b.scale.setScalar(1.35); scene.add(b);
    b.userData = { l, r, cx: -6 + hash2(i, 9) * 12, cz: -4 + hash2(i, 8) * 5, rad: 1.6 + hash2(i, 7) * 2.4, y: 3.6 + hash2(i, 6) * 1.8, sp: 0.25 + hash2(i, 5) * 0.25, ph: hash2(i, 4) * 6.28 };
    return b;
  });

  // Parapente
  const glider = new THREE.Group();
  const canopy = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.09, 4, 18, Math.PI), new THREE.MeshStandardMaterial({ color: 0xe8825f, emissive: 0x7a2a12, emissiveIntensity: 0.3, flatShading: true, side: THREE.DoubleSide }));
  canopy.rotation.y = Math.PI / 2; canopy.position.y = 0.75; canopy.scale.z = 0.35;
  const lines = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0.75, -0.55), new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0.75, 0.55), new THREE.Vector3(0, 0, 0)]), new THREE.LineBasicMaterial({ color: 0xf5f2e9, transparent: true, opacity: 0.6 }));
  const pilot = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 4), new THREE.MeshBasicMaterial({ color: 0x143222 }));
  glider.add(canopy, lines, pilot); glider.scale.setScalar(1.1); scene.add(glider);
  let gliderC = { x: -4.5, z: -3.6 };

  /* ───── Nodos de oferentes ───── */
  let nodes = [], NB = new Map(), hits = [], ribbons = [], flowPts = null, flowData = [];
  const glowTex = glowTexture('217,160,67');
  const disposeObj = (o) => o.traverse((x) => { x.geometry?.dispose?.(); const m = x.material; if (m) (Array.isArray(m) ? m : [m]).forEach((mm) => { if (mm.map && mm.map !== glowTex && mm.map !== mistTex) mm.map.dispose(); mm.dispose(); }); });
  function clearNodes() {
    nodes.forEach((n) => { scene.remove(n.g); disposeObj(n.g); }); ribbons.forEach((r) => { scene.remove(r.mesh); disposeObj(r.mesh); });
    if (flowPts) { scene.remove(flowPts); disposeObj(flowPts); flowPts = null; }
    nodes = []; NB = new Map(); hits = []; ribbons = []; flowData = [];
  }
  function setOperators(ops) {
    clearNodes();
    const P = layoutOperators(ops);
    ops.forEach((o) => {
      const p = P.get(o.id); if (!p) return;
      for (let i = 0; i < 12 && channel(p.x, p.z) > 0.2; i++) p.x += p.x >= riverX(p.z) ? 0.3 : -0.3; // fuera del cauce
      const voc = VOCATION[o.vocacion] ? o.vocacion : 'ecoturismo_guianza', color = VOCATION[voc].color;
      const y = Math.max(hOf(p.x, p.z), WATER_Y) + 0.02;
      const root = new THREE.Group(); root.position.set(p.x, y, p.z);
      const body = new THREE.Group(); root.add(body);
      const baseM = std('#1c3a29'); const base = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.7, 0.16, 20), baseM); base.position.y = 0.06; base.receiveShadow = true; base.castShadow = true; body.add(base);
      const ringM = new THREE.MeshBasicMaterial({ color, transparent: true }); const ring = new THREE.Mesh(new THREE.TorusGeometry(0.8, 0.035, 6, 56), ringM); ring.rotation.x = Math.PI / 2; ring.position.y = 0.15; body.add(ring);
      const { g: totem, spin } = shape(voc, color); totem.position.y = 0.14; body.add(totem);
      if (voc === 'articulador_dti') body.scale.setScalar(0.95);
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.4 })); glow.scale.set(2.4, 2.4, 1); glow.position.y = 0.9; root.add(glow);
      const { t, ratio } = labelTexture(o.title, font); const lblM = new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: false, opacity: 0 }); const lbl = new THREE.Sprite(lblM);
      const ls = isMobile ? 2.9 : 2.3; lbl.scale.set(ls, ls / ratio, 1); lbl.position.y = voc === 'articulador_dti' ? 2.7 : 2.2; lbl.renderOrder = 10; root.add(lbl);
      const hit = new THREE.Mesh(new THREE.SphereGeometry(coarse ? 1.6 : 1.1, 10, 8), new THREE.MeshBasicMaterial({ visible: false })); hit.position.y = 0.9; hit.userData.id = o.id; root.add(hit); hits.push(hit);
      const mats = []; body.traverse((x) => { if (x.material) { x.material.userData.o ??= x.material.opacity; x.material.userData.e ??= x.material.emissiveIntensity; mats.push(x.material); } });
      scene.add(root);
      const n = { id: o.id, x: p.x, z: p.z, y, g: root, body, ring, glow, lbl, mats, spin, a: 1, at: 1, bst: 0, bt: 0, lift: 0, lv: 0 };
      nodes.push(n); NB.set(o.id, n);
    });
    // Cintas topográficas: el articulador principal teje la red asociativa del territorio
    const hubs = nodes.filter((n) => ops.find((o) => o.id === n.id)?.vocacion === 'articulador_dti');
    const hub = hubs[0];
    if (hub) {
      const flows = [];
      nodes.filter((n) => n !== hub).forEach((n, k) => {
        const pts = []; const N = 44, dx = n.x - hub.x, dz = n.z - hub.z, len = Math.hypot(dx, dz), px = -dz / len, pz = dx / len, bend = (hash2(k, 11) - 0.5) * len * 0.35;
        for (let i = 0; i <= N; i++) { const t = i / N, off = Math.sin(t * Math.PI) * bend, x = hub.x + dx * t + px * off, z = hub.z + dz * t + pz * off; pts.push(new THREE.Vector3(x, Math.max(hOf(x, z), WATER_Y) + 0.07, z)); }
        const w = 0.055, verts = [], idx = [];
        pts.forEach((p, i) => { const q = pts[Math.min(i + 1, N)], r0 = pts[Math.max(i - 1, 0)], tx = q.x - r0.x, tz = q.z - r0.z, tl = Math.hypot(tx, tz) || 1; verts.push(p.x - (tz / tl) * w, p.y, p.z + (tx / tl) * w, p.x + (tz / tl) * w, p.y, p.z - (tx / tl) * w); if (i < N) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } });
        const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3)); geo.setIndex(idx);
        const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xd9a043, transparent: true, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide }));
        scene.add(mesh); ribbons.push({ mesh, n }); for (let j = 0; j < 3; j++) flows.push({ pts, n, ph: (j / 3 + hash2(k, j)) % 1 });
      });
      flowData = flows;
      const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(flows.length * 3), 3));
      flowPts = new THREE.Points(fg, new THREE.PointsMaterial({ color: 0xffe2a8, size: isMobile ? 0.2 : 0.16, transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending })); flowPts.frustumCulled = false; scene.add(flowPts);
    }
    placePines(nodes);
    const adv = ops.find((o) => o.vocacion === 'aventura_deportes' && /parapente|voladero/i.test(o.title)) ?? ops.find((o) => o.vocacion === 'aventura_deportes');
    if (adv && NB.get(adv.id)) gliderC = { x: NB.get(adv.id).x, z: NB.get(adv.id).z };
    applyFocus(); redraw();
  }

  /* ───── Cámara (encuadre vertical inteligente) ───── */
  const portrait = () => cam.aspect < 1;
  const tanV = () => Math.tan((cam.fov * Math.PI) / 360), tanH = () => tanV() * cam.aspect;
  const homeR = () => (portrait() ? clamp(Math.max((HW + 1.3) / tanH(), (HD + 1.4) / tanV()), 16, 50) : clamp(Math.max(((HW + 1.3) / tanH()) * 1.25, ((HD + 1.4) / tanV()) * 1.3), 16, 50));
  const HOME = () => ({ tx: 0, ty: 0.9, tz: portrait() ? -0.4 : 0.2, r: homeR() * (portrait() ? 0.86 : 0.94), th: 0, ph: portrait() ? 0.82 : 0.98 });
  // Con bottom sheet (vertical) el objetivo se acerca a la cámara → el nodo queda en la mitad superior; con panel lateral, se corre a la derecha.
  const withOffset = (t) => {
    if (!sheet) return t;
    const th = t.th ?? V.th, r = t.r ?? V.r;
    if (portrait()) { const s = r * 0.27; return { ...t, tx: t.tx + Math.sin(th) * s, tz: t.tz + Math.cos(th) * s }; }
    const s = r * 0.2; return { ...t, tx: t.tx + Math.cos(th) * s, tz: t.tz - Math.sin(th) * s };
  };
  const applyCam = () => {
    cam.position.set(V.tx + V.r * Math.sin(V.ph) * Math.sin(V.th), V.ty + V.r * Math.cos(V.ph), V.tz + V.r * Math.sin(V.ph) * Math.cos(V.th));
    cam.lookAt(V.tx, V.ty, V.tz); scene.fog.near = V.r * 0.85; scene.fog.far = V.r * 1.9;
    onCamera?.(V.th); redraw();
  };
  const fly = (o, dur = 1.15) => {
    const t = { ...o }; if (t.ph != null) t.ph = clamp(t.ph, 0.03, 1.38); if (t.r != null) t.r = clamp(t.r, 5, 52);
    gsap.killTweensOf(V);
    if (reduced || !dur) { Object.assign(V, t); applyCam(); return; }
    gsap.to(V, { ...t, duration: dur, ease: 'power3.inOut', onUpdate: applyCam });
  };
  let lastFrame = null;
  const frameFor = (ids) => {
    const ps = ids.map((i) => NB.get(i)).filter(Boolean); lastFrame = { ids };
    if (!ps.length) return fly(withOffset(HOME()));
    if (ps.length === 1) return focusNode(ps[0].id);
    const cx = ps.reduce((s, n) => s + n.x, 0) / ps.length, cz = ps.reduce((s, n) => s + n.z, 0) / ps.length;
    const ex = Math.max(...ps.map((n) => Math.abs(n.x - cx))) + 1.6, ez = Math.max(...ps.map((n) => Math.abs(n.z - cz))) + 1.6;
    const r = clamp(Math.max(ex / tanH(), ez / tanV()) * 1.45, 9, homeR());
    fly(withOffset({ tx: cx, ty: 0.9 + ps.reduce((s, n) => s + n.y, 0) / ps.length * 0.6, tz: cz, r, th: 0, ph: 0.8 }));
  };
  function focusNode(id) {
    const n = NB.get(id); if (!n) return; lastFrame = { id };
    fly(withOffset({ tx: n.x, ty: n.y + 0.9, tz: n.z, r: portrait() ? 10.5 : 8.5, th: V.th, ph: 0.88 }));
  }

  /* ───── Foco / filtro ───── */
  let focusIds = null, boost = false, sel = null, hover = null;
  function applyFocus() { nodes.forEach((n) => { const on = !focusIds || focusIds.has(n.id); n.at = on ? 1 : 0.13; n.bt = boost && on ? 1 : 0; }); redraw(); }

  /* ───── Clústeres en pantalla (tótems a menos de CL_PX px se agrupan; el seleccionado nunca) ───── */
  const CL_PX = coarse ? 52 : 40, badgeTex = new Map(), badges = [];
  const badgeTexture = (n) => {
    if (badgeTex.has(n)) return badgeTex.get(n);
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
    g.fillStyle = 'rgba(10,26,18,.92)'; g.beginPath(); g.arc(64, 64, 60, 0, 7); g.fill();
    g.fillStyle = '#d9a043'; g.beginPath(); g.arc(64, 64, 50, 0, 7); g.fill();
    g.fillStyle = '#143222'; g.font = `700 56px ${font}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(n), 64, 68);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; badgeTex.set(n, t); return t;
  };
  const badgeFor = (i) => {
    while (badges.length <= i) { const b = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthTest: false, sizeAttenuation: false })); b.renderOrder = 12; b.visible = false; scene.add(b); badges.push(b); }
    return badges[i];
  };
  let clusters = []; const clusterOf = (id) => clusters.find((c) => c.length > 1 && c.includes(id)) ?? null;
  const scr = new THREE.Vector3();
  function updateClusters() {
    const pts = nodes.filter((n) => n.a > 0.5 && n.id !== sel).map((n) => { scr.set(n.x, n.y + 0.9, n.z).project(cam); return { n, x: (scr.x + 1) / 2 * W, y: (1 - scr.y) / 2 * H, on: scr.z < 1 }; }).filter((p) => p.on);
    const used = new Set(), groups = [];
    pts.forEach((p) => { if (used.has(p)) return; const g = pts.filter((q) => !used.has(q) && Math.hypot(q.x - p.x, q.y - p.y) < CL_PX); g.forEach((q) => used.add(q)); groups.push(g.map((q) => q.n)); });
    nodes.forEach((n) => { n.inCl = false; });
    clusters = groups.filter((g) => g.length > 1).map((g) => g.map((n) => n.id));
    const s = (2 * (coarse ? 40 : 32) / H) * Math.tan((cam.fov * Math.PI) / 360);
    groups.filter((g) => g.length > 1).forEach((g, i) => {
      g.forEach((n) => { n.inCl = true; });
      const b = badgeFor(i), tex = badgeTexture(g.length); if (b.material.map !== tex) { b.material.map = tex; b.material.needsUpdate = true; }
      b.position.set(g.reduce((a, n) => a + n.x, 0) / g.length, Math.max(...g.map((n) => n.y)) + 2.5, g.reduce((a, n) => a + n.z, 0) / g.length);
      b.scale.set(s, s, 1); b.visible = true; b.userData.ids = clusters[i];
    });
    for (let i = clusters.length; i < badges.length; i++) badges[i].visible = false;
  }

  /* ───── Bucle ───── */
  let tPrev = 0, t0 = performance.now();
  const tmpV = new THREE.Vector3();
  function frame(now) {
    const t = (now - t0) / 1000, dt = Math.min(0.1, tPrev ? (now - tPrev) / 1000 : 0.016); tPrev = now;
    const k = reduced ? 1 : 1 - Math.pow(0.002, dt); // suavizado independiente de FPS
    uT.value = reduced ? 0 : t;
    const showAll = V.r < (isMobile ? 16 : 25);
    let moving = !reduced;
    updateClusters();
    nodes.forEach((n) => {
      const isSel = sel === n.id, isHov = hover === n.id;
      n.a += (n.at - n.a) * k; n.bst += (n.bt - n.bst) * k;
      const lift = isSel ? 0.4 : isHov ? 0.2 : n.bst * 0.25; n.lift += (lift - n.lift) * k;
      n.body.position.y = n.lift + (reduced ? 0 : Math.sin(t * 1.3 + n.x) * 0.035);
      const sc = 1 + n.bst * 0.18 + (isSel ? 0.14 : 0) + (isHov ? 0.06 : 0); n.g.scale.setScalar(sc);
      n.mats.forEach((m) => { m.opacity = m.userData.o * n.a; if (m.emissiveIntensity != null && m.userData.e != null) m.emissiveIntensity = m.userData.e * (1 + n.bst * 1.6 + (isSel ? 2.2 : 0) + (isHov ? 1 : 0)); });
      n.ring.scale.setScalar(1 + (isSel ? 0.15 + Math.sin(t * 3) * 0.05 * (reduced ? 0 : 1) : 0));
      n.glow.material.opacity = (0.18 + n.bst * 0.4 + (isSel ? 0.5 : 0)) * n.a;
      const lv = (!n.inCl && ((showAll && n.a > 0.5) || (n.bst > 0.5 && V.r < 30))) || isSel || isHov ? 1 : 0; n.lv += (lv - n.lv) * k; n.lbl.material.opacity = n.lv * Math.max(n.a, isSel ? 1 : 0);
      if (!reduced) n.spin.forEach(([o, ax, sp]) => { if (ax === 'pulse') { const s = 1 + ((t * sp) % 1) * 0.9; o.scale.setScalar(s); o.material.opacity = (1 - ((t * sp) % 1)) * n.a; } else o.rotation[ax] = t * sp; });
      if (Math.abs(n.at - n.a) > 0.01 || Math.abs(n.bt - n.bst) > 0.01) moving = true;
    });
    ribbons.forEach((r) => { r.mesh.material.opacity = 0.42 * Math.min(1, r.n.a + 0.05) * (sel && sel !== r.n.id ? 0.6 : 1) + (sel === r.n.id ? 0.4 : 0); });
    if (flowPts) {
      const pa = flowPts.geometry.attributes.position;
      flowData.forEach((f, i) => { f.ph = (f.ph + (reduced ? 0 : dt * 0.12)) % 1; const q = f.pts[Math.floor(f.ph * (f.pts.length - 1))]; pa.setXYZ(i, q.x, q.y + 0.05, q.z); });
      pa.needsUpdate = true;
    }
    if (!reduced) {
      mists.forEach((s) => { const u = s.userData; let x = u.x + t * u.v; x = ((x + 16) % 32 + 32) % 32 - 16; s.position.set(x, u.y + Math.sin(t * 0.2 + u.z) * 0.2, u.z); });
      birds.forEach((b) => { const u = b.userData, a = t * u.sp + u.ph; b.position.set(u.cx + Math.cos(a) * u.rad, u.y + Math.sin(a * 2) * 0.25, u.cz + Math.sin(a) * u.rad * 0.7); b.rotation.y = -a; const f = Math.sin(t * 9 + u.ph) * 0.55; u.l.rotation.z = f; u.r.rotation.z = -f; });
      const ga = t * 0.18; glider.position.set(gliderC.x + Math.cos(ga) * 2.4, Math.max(hOf(gliderC.x, gliderC.z), 1) + 2.6 + Math.sin(ga * 0.7) * 0.5, gliderC.z + Math.sin(ga) * 1.8);
      tmpV.set(-Math.sin(ga), 0, Math.cos(ga)); glider.lookAt(glider.position.clone().add(tmpV)); glider.rotateZ(0.25);
    } else {
      mists.forEach((s) => { const u = s.userData; s.position.set(u.x, u.y, u.z); });
      birds.forEach((b) => { const u = b.userData; b.position.set(u.cx + u.rad, u.y, u.cz); });
      glider.position.set(gliderC.x + 2.4, Math.max(hOf(gliderC.x, gliderC.z), 1) + 2.6, gliderC.z);
    }
    return moving;
  }
  function loop(now) {
    if (disposed || paused) { raf = 0; return; }
    raf = -1; // dentro del frame: redraw() no agenda otro rAF
    const animating = frame(now); dirty = false; raf = 0;
    renderer.render(scene, cam);
    if ((animating || dirty) && visible && !document.hidden) raf = requestAnimationFrame(loop);
  }

  /* ───── Tamaño y visibilidad (pausa fuera de viewport o en segundo plano) ───── */
  let lastAspectPortrait = null;
  const resize = () => {
    const w = canvas.clientWidth || 1, h = canvas.clientHeight || 1; W = w; H = h; renderer.setSize(w, h, false); cam.aspect = w / h; cam.fov = cam.aspect < 0.8 ? 55 : 45; cam.updateProjectionMatrix();
    const p = portrait(); if (p !== lastAspectPortrait && lastAspectPortrait !== null) (lastFrame?.id ? focusNode(lastFrame.id) : frameFor(lastFrame?.ids ?? [])); lastAspectPortrait = p;
    applyCam();
  };
  const ro = new ResizeObserver(resize); ro.observe(canvas);
  const io = new IntersectionObserver(([en]) => { visible = en.isIntersecting; if (visible) { tPrev = 0; redraw(); } else if (raf) { cancelAnimationFrame(raf); raf = 0; } }, { threshold: 0.01 }); io.observe(canvas);
  const onVis = () => { if (document.hidden) { cancelAnimationFrame(raf); raf = 0; } else { tPrev = 0; redraw(); } };
  document.addEventListener('visibilitychange', onVis);

  /* ───── Punteros: 1 dedo gira (horizontal; libre en modo Explorar), 2 dedos pinch-zoom, tap selecciona ───── */
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  const pickBadge = (cx, cy) => { const r = canvas.getBoundingClientRect(); ndc.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1); ray.setFromCamera(ndc, cam); return ray.intersectObjects(badges.filter((b) => b.visible), false)[0]?.object.userData.ids ?? null; };
  const pick = (cx, cy) => { const r = canvas.getBoundingClientRect(); ndc.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1); ray.setFromCamera(ndc, cam); const h = ray.intersectObjects(hits, false).find((i) => (NB.get(i.object.userData.id)?.a ?? 0) > 0.3); return h ? h.object.userData.id : null; };
  const ptrs = new Map(); let drag = null, pinch = null;
  const dist = () => { const [a, b] = [...ptrs.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
  const down = (e) => {
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (ptrs.size === 2) { pinch = { d: dist(), r: V.r }; drag = null; gsap.killTweensOf(V); return; }
    if (e.pointerType === 'mouse') canvas.setPointerCapture?.(e.pointerId);
    drag = { x: e.clientX, y: e.clientY, th: V.th, ph: V.ph, moved: false, touch: e.pointerType !== 'mouse' };
  };
  const move = (e) => {
    if (ptrs.has(e.pointerId)) ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch && ptrs.size === 2) { V.r = clamp(pinch.r * (pinch.d / Math.max(20, dist())), 5, 52); applyCam(); return; }
    if (drag) {
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (!drag.moved && Math.abs(dx) + Math.abs(dy) > 7) { drag.moved = true; gsap.killTweensOf(V); }
      if (drag.moved) { V.th = drag.th - dx * 0.0062; if (!drag.touch || explore) V.ph = clamp(drag.ph - dy * 0.005, 0.05, 1.38); applyCam(); }
      return;
    }
    if (e.pointerType !== 'mouse') return;
    const id = pick(e.clientX, e.clientY), grouped = !!(id && clusterOf(id)) || !!(!id && pickBadge(e.clientX, e.clientY));
    if (id !== hover) { hover = id; redraw(); }
    canvas.style.cursor = id || grouped ? 'pointer' : 'grab';
    const r = canvas.getBoundingClientRect(); onHover?.(grouped ? null : id, e.clientX - r.left, e.clientY - r.top);
  };
  const up = (e) => {
    ptrs.delete(e.pointerId);
    if (pinch) { if (ptrs.size < 2) pinch = null; return; }
    const d = drag; drag = null; if (!d || d.moved) return;
    const id = pick(e.clientX, e.clientY), group = pickBadge(e.clientX, e.clientY) ?? (id && clusterOf(id));
    if (group) frameFor(group); else if (id) onPick?.(id); else onEmpty?.();
  };
  const cancel = (e) => { ptrs.delete(e.pointerId); drag = null; if (ptrs.size < 2) pinch = null; };
  const leave = () => { if (hover) { hover = null; onHover?.(null, 0, 0); redraw(); } };
  const wheel = (e) => { if (!(explore || e.ctrlKey || e.metaKey)) return; e.preventDefault(); V.r = clamp(V.r * (1 + clamp(e.deltaY, -60, 60) * 0.0025), 5, 52); applyCam(); };
  const key = (e) => {
    const k = e.key; let used = true;
    if (k === 'ArrowLeft') V.th -= 0.12; else if (k === 'ArrowRight') V.th += 0.12; else if (k === 'ArrowUp') V.ph = clamp(V.ph - 0.08, 0.05, 1.38); else if (k === 'ArrowDown') V.ph = clamp(V.ph + 0.08, 0.05, 1.38);
    else if (k === '+' || k === '=') V.r = clamp(V.r * 0.88, 5, 52); else if (k === '-') V.r = clamp(V.r * 1.14, 5, 52); else if (k === '0') return fly(HOME()); else used = false;
    if (used) { e.preventDefault(); gsap.killTweensOf(V); applyCam(); }
  };
  canvas.addEventListener('pointerdown', down); canvas.addEventListener('pointermove', move); canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', cancel);
  canvas.addEventListener('pointerleave', leave); canvas.addEventListener('wheel', wheel, { passive: false }); canvas.addEventListener('keydown', key);
  canvas.style.cursor = 'grab'; canvas.style.touchAction = 'pan-y'; // sin "scroll trap": el scroll vertical de la página sigue funcionando

  resize(); applyCam();

  return {
    setOperators,
    /** Posición en pantalla (px, relativa al canvas) de un nodo: pruebas E2E y anclaje de UI. */
    screenOf: (id) => { const n = NB.get(id); if (!n) return null; const v = new THREE.Vector3(n.x, n.y + 0.9, n.z).project(cam); return { x: (v.x + 1) / 2 * canvas.clientWidth, y: (1 - v.y) / 2 * canvas.clientHeight }; },
    ids: () => nodes.map((n) => n.id),
    intro: () => fly(HOME(), reduced ? 0 : 2.4),
    home: (dur) => { lastFrame = null; fly(withOffset(HOME()), dur); },
    aerial: (dur) => fly({ tx: 0, ty: 0, tz: 0, r: homeR() * 1.02, th: 0, ph: 0.04 }, dur),
    /** Detiene el render mientras otra capa (el globo de la intro) cubre el mapa. */
    setPaused: (v) => { paused = v; if (v) { cancelAnimationFrame(raf); raf = 0; } else { tPrev = 0; redraw(); } },
    zoom: (f) => fly({ r: V.r * f }, 0.45),
    focusNode, frameNodes: frameFor,
    setFocus: ({ ids = null, boost: b = false } = {}) => { focusIds = ids; boost = b; applyFocus(); },
    setSelected: (id) => { sel = id; redraw(); },
    setSheet: (v) => { if (sheet === v) return; sheet = v; if (lastFrame?.id) focusNode(lastFrame.id); },
    setExplore: (v) => { explore = v; canvas.style.touchAction = v ? 'none' : 'pan-y'; },
    setReduced: (v) => { reduced = v; redraw(); },
    syncTheme: () => { // día: bruma lejana y tenue (la montaña conserva silueta y contraste) · noche: bruma cercana del color del cielo
      const day = document.documentElement.dataset.theme !== 'night';
      const v = day ? [238, 226, 216] : getComputedStyle(document.documentElement).getPropertyValue('--amb-bg-rgb').trim().split(/\s+/).map(Number);
      if (v.length === 3 && v.every(Number.isFinite)) scene.fog.color.setRGB(v[0] / 255, v[1] / 255, v[2] / 255, THREE.SRGBColorSpace);
      scene.fog.near = day ? 44 : 30; scene.fog.far = day ? 120 : 70; renderer.toneMappingExposure = day ? 0.98 : 1.05; redraw();
    },
    dispose() {
      disposed = true; cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); document.removeEventListener('visibilitychange', onVis);
      gsap.killTweensOf(V);
      canvas.removeEventListener('pointerdown', down); canvas.removeEventListener('pointermove', move); canvas.removeEventListener('pointerup', up); canvas.removeEventListener('pointercancel', cancel);
      canvas.removeEventListener('pointerleave', leave); canvas.removeEventListener('wheel', wheel); canvas.removeEventListener('keydown', key);
      clearNodes(); disposeObj(scene); glowTex.dispose(); mistTex.dispose(); badgeTex.forEach((t) => t.dispose());
      renderer.dispose(); renderer.forceContextLoss();
    },
  };
}
