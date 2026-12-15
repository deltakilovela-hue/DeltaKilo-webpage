// Interiores 3D de Terra Golf Living: departamento y villa.
// Maqueta (vista de casa de muñecas) + recorrido en primera persona.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { MODELS } from './interiores-data.js?v=29';

const $ = (s) => document.querySelector(s);
const DEG = Math.PI / 180;
const params = new URLSearchParams(location.search);
if (params.get('embed')) document.body.classList.add('embed');   // abierto desde la puerta del depa en el recorrido
const TOUCH = matchMedia('(pointer: coarse)').matches;
if (TOUCH) document.body.classList.add('touch');
const LOWEND = TOUCH || Math.min(innerWidth, innerHeight) < 600;
const isNarrow = () => innerWidth <= 760;

// ---------------------------------------------------------------- render
const canvas = $('#scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, LOWEND ? 1.6 : 2));
renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.55;

const camera = new THREE.PerspectiveCamera(40, innerWidth / innerHeight, 0.05, 700);
camera.rotation.order = 'YXZ';
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.maxPolarAngle = 1.3;
controls.minDistance = 2.5;
controls.maxDistance = 60;

const hemi = new THREE.HemisphereLight(0xe8eef2, 0xb7a68e, 0.75);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff0dc, 2.7);
sun.castShadow = true;
sun.shadow.mapSize.set(LOWEND ? 1024 : 2048, LOWEND ? 1024 : 2048);
sun.shadow.bias = -0.0003;
sun.shadow.normalBias = 0.025;
scene.add(sun, sun.target);

const SKY_TOP = new THREE.Color('#9fc1d8'), SKY_HOR = new THREE.Color('#e7ece9');
const FOG = new THREE.Fog(SKY_HOR, 70, 420);
// fondo de estudio para la maqueta
const STUDIO = (() => {
  const c = document.createElement('canvas'); c.width = 64; c.height = 512;
  const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, 512);
  gr.addColorStop(0, '#0d1711'); gr.addColorStop(0.55, '#1b3023'); gr.addColorStop(1, '#0f1b13');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 512);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
})();
let skyMesh;
{
  const g = new THREE.SphereGeometry(520, 32, 16);
  const col = [];
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = Math.max(0, p.getY(i) / 520);
    const c = SKY_HOR.clone().lerp(SKY_TOP, Math.pow(t, 0.55));
    col.push(c.r, c.g, c.b);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  skyMesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false }));
  scene.add(skyMesh);
}

// ---------------------------------------------------------------- texturas procedurales
let seed = 11;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const MAXANI = Math.min(8, renderer.capabilities.getMaxAnisotropy());
function canvasTex(size, draw, srgb = true) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = MAXANI;
  return t;
}
function clouds(g, S, n, light, dark, rmin = 40, rmax = 160) {
  for (let i = 0; i < n; i++) {
    const x = rnd() * S, y = rnd() * S, r = rmin + rnd() * (rmax - rmin);
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, rnd() < 0.5 ? light : dark);
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr;
    g.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
}
function dots(g, S, n, a0, a1, smax = 1.6) {
  for (let i = 0; i < n; i++) {
    g.fillStyle = `rgba(${rnd() < 0.5 ? '110,95,75' : '255,255,255'},${a0 + rnd() * (a1 - a0)})`;
    const s = 0.8 + rnd() * smax;
    g.fillRect(rnd() * S, rnd() * S, s, s);
  }
}
const TEX = {};
TEX.tile = canvasTex(1024, (g, S) => {
  g.fillStyle = '#e9e1d5'; g.fillRect(0, 0, S, S);
  clouds(g, S, 70, 'rgba(255,255,255,.10)', 'rgba(165,145,120,.06)', 60, 200);
  dots(g, S, 9000, 0.04, 0.14);
  g.strokeStyle = 'rgba(150,135,112,.42)'; g.lineWidth = 2.5;
  g.beginPath(); g.moveTo(1, 0); g.lineTo(1, S); g.moveTo(S / 2, 0); g.lineTo(S / 2, S); g.moveTo(0, 1); g.lineTo(S, 1); g.stroke();
});
TEX.oak = canvasTex(1024, (g, S) => {
  g.fillStyle = '#c99f6c'; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 260; i++) {
    const y = rnd() * S, a = 0.03 + rnd() * 0.12, dark = rnd() < 0.62;
    g.strokeStyle = dark ? `rgba(118,78,40,${a})` : `rgba(245,215,165,${a})`;
    g.lineWidth = 0.6 + rnd() * 2.4;
    const amp = rnd() * 7, f = 1 + Math.floor(rnd() * 3), ph = rnd() * 6;
    g.beginPath(); g.moveTo(0, y);
    for (let x = 0; x <= S; x += 16) g.lineTo(x, y + Math.sin((x / S) * Math.PI * 2 * f + ph) * amp);
    g.stroke();
  }
});
TEX.terrazzo = canvasTex(512, (g, S) => {
  g.fillStyle = '#efe8dd'; g.fillRect(0, 0, S, S);
  const cols = ['#b9a68c', '#8f877c', '#d6c7b0', '#a49684', '#71695f', '#c9b79c', '#ded2bf', '#9c8f80'];
  for (let i = 0; i < 2600; i++) {
    g.fillStyle = cols[Math.floor(rnd() * cols.length)];
    const x = rnd() * S, y = rnd() * S, r = 0.6 + Math.pow(rnd(), 3) * 4.5;
    g.beginPath();
    for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2 + rnd(); const rr = r * (0.6 + rnd() * 0.6); g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
    g.fill();
  }
});
TEX.marble = canvasTex(1024, (g, S) => {
  g.fillStyle = '#f3f1ed'; g.fillRect(0, 0, S, S);
  clouds(g, S, 40, 'rgba(255,255,255,.2)', 'rgba(150,150,155,.05)', 80, 260);
  for (let i = 0; i < 16; i++) {
    g.strokeStyle = `rgba(118,118,124,${0.08 + rnd() * 0.26})`;
    g.lineWidth = 0.6 + rnd() * 2.6;
    let x = rnd() * S, y = -10;
    g.beginPath(); g.moveTo(x, y);
    while (y < S + 10) { x += (rnd() - 0.5) * 40; y += 12 + rnd() * 26; g.lineTo(x, y); }
    g.stroke();
  }
});
TEX.fabric = canvasTex(256, (g, S) => {
  g.fillStyle = '#ececec'; g.fillRect(0, 0, S, S);
  dots(g, S, 5000, 0.04, 0.16, 1.2);
  g.fillStyle = 'rgba(80,80,80,.045)';
  for (let y = 0; y < S; y += 2) g.fillRect(0, y, S, 1);
  g.fillStyle = 'rgba(255,255,255,.05)';
  for (let x = 0; x < S; x += 3) g.fillRect(x, 0, 1, S);
});
TEX.jute = canvasTex(256, (g, S) => {
  g.fillStyle = '#e6e0d4'; g.fillRect(0, 0, S, S);
  const c = 8;
  for (let y = 0; y < S; y += c) for (let x = 0; x < S; x += c) {
    g.fillStyle = ((x + y) / c) % 2 ? 'rgba(110,90,60,.17)' : 'rgba(255,255,255,.14)';
    g.fillRect(x + 1, y + 1, c - 2, c - 2);
  }
  dots(g, S, 2500, 0.05, 0.15, 1);
});
TEX.plaster = canvasTex(512, (g, S) => {
  g.fillStyle = '#f2eee8'; g.fillRect(0, 0, S, S);
  clouds(g, S, 50, 'rgba(255,255,255,.06)', 'rgba(150,135,115,.035)', 40, 140);
  dots(g, S, 3000, 0.01, 0.04, 1.2);
});
TEX.louver = canvasTex(512, (g, S) => {
  g.drawImage(TEX.oak.image, 0, 0, S, S);
  for (let y = 0; y < S; y += 32) {
    const gr = g.createLinearGradient(0, y, 0, y + 14);
    gr.addColorStop(0, 'rgba(45,28,12,.5)'); gr.addColorStop(1, 'rgba(45,28,12,0)');
    g.fillStyle = gr; g.fillRect(0, y, S, 14);
    g.fillStyle = 'rgba(255,236,200,.18)'; g.fillRect(0, y + 27, S, 3);
  }
});
TEX.relief = canvasTex(512, (g, S) => {
  g.fillStyle = '#ede7dc'; g.fillRect(0, 0, S, S);
  for (let k = 0; k < 6; k++) {
    const cx = rnd() * S, cy = rnd() * S, r0 = 40 + rnd() * 120;
    for (let r = r0; r < r0 + 170; r += 9) {
      g.lineWidth = 2;
      g.strokeStyle = 'rgba(140,125,100,.32)'; g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.stroke();
      g.strokeStyle = 'rgba(255,255,255,.7)'; g.beginPath(); g.arc(cx + 1.2, cy + 1.2, r, 0, Math.PI * 2); g.stroke();
    }
  }
});
TEX.grass = canvasTex(512, (g, S) => {
  g.fillStyle = '#7f9b5c'; g.fillRect(0, 0, S, S);
  clouds(g, S, 60, 'rgba(170,190,110,.18)', 'rgba(60,85,40,.16)', 30, 120);
  for (let i = 0; i < 22000; i++) {
    g.fillStyle = `rgba(${40 + rnd() * 80},${80 + rnd() * 70},${30 + rnd() * 40},${0.2 + rnd() * 0.35})`;
    g.fillRect(rnd() * S, rnd() * S, 1, 1 + rnd() * 2);
  }
});

// ---------------------------------------------------------------- materiales
const std = (o) => new THREE.MeshStandardMaterial(o);
const MAT = {
  wall: std({ color: 0xf4f0ea, map: TEX.plaster, roughness: 0.95 }),
  cap: std({ color: 0x3a332c, roughness: 0.9 }),
  ceil: std({ color: 0xf7f4ef, roughness: 1 }),
  tile: std({ map: TEX.tile, roughness: 0.5 }),
  deck: std({ map: TEX.tile, color: 0xdccfbc, roughness: 0.85 }),
  oak: std({ map: TEX.oak, roughness: 0.6 }),
  terrazzo: std({ map: TEX.terrazzo, roughness: 0.45 }),
  travertine: std({ map: TEX.terrazzo, color: 0xeadfce, roughness: 0.7 }),
  marble: std({ map: TEX.marble, roughness: 0.22 }),
  porcelain: std({ color: 0xfbfaf7, roughness: 0.12 }),
  white: std({ color: 0xf3f0ea, roughness: 0.45 }),
  black: std({ color: 0x1c1c1c, roughness: 0.38, metalness: 0.4 }),
  screen: std({ color: 0x0a0b0c, roughness: 0.1, metalness: 0.6 }),
  chrome: std({ color: 0xd8d8d8, roughness: 0.15, metalness: 1 }),
  glass: std({ color: 0xdcefe9, transparent: true, opacity: 0.16, roughness: 0.04, metalness: 0.2, depthWrite: false, side: THREE.DoubleSide }),
  mirror: std({ color: 0xcfd7da, roughness: 0.03, metalness: 1 }),
  boucle: std({ map: TEX.fabric, color: 0xf0eae0, roughness: 1 }),
  linen: std({ map: TEX.fabric, color: 0xdcd4c8, roughness: 1 }),
  linenW: std({ map: TEX.fabric, color: 0xf8f5ef, roughness: 1 }),
  duvet: std({ map: TEX.fabric, color: 0xebe6dd, roughness: 1 }),
  throw: std({ map: TEX.fabric, color: 0xcfc5b6, roughness: 1 }),
  greyFab: std({ map: TEX.fabric, color: 0xaaa7a2, roughness: 1 }),
  cord: std({ map: TEX.jute, color: 0xdccbaa, roughness: 1 }),
  jute: std({ map: TEX.jute, color: 0xcdbc9e, roughness: 1 }),
  rugGrey: std({ map: TEX.jute, color: 0xbcb5aa, roughness: 1 }),
  louver: std({ map: TEX.louver, roughness: 0.65 }),
  relief: std({ map: TEX.relief, roughness: 0.95 }),
  leaf: std({ color: 0x6b7650, roughness: 0.8, side: THREE.DoubleSide }),
  trunk: std({ color: 0x7c6a54, roughness: 0.9 }),
  pot: std({ color: 0xeee8df, roughness: 0.9 }),
  soil: std({ color: 0x4b3c2e, roughness: 1 }),
  glow: std({ color: 0xfff7ea, emissive: 0xffd9a6, emissiveIntensity: 1.5, roughness: 0.6 }),
  led: std({ color: 0xffffff, emissive: 0xffe2b8, emissiveIntensity: 1.2 }),
  grass: std({ map: TEX.grass, roughness: 1 }),
  fairway: std({ map: TEX.grass, color: 0xc9e0a8, roughness: 1 }),
  facade: std({ color: 0xeee9e1, roughness: 0.9 }),
  foliage: [0x5d7a43, 0x6f8a4c, 0x4e6b3b, 0x7b9150].map((c) => std({ color: c, roughness: 0.85 })),
  palm: std({ color: 0x6d8a45, roughness: 0.8, side: THREE.DoubleSide }),
  shade: std({ map: TEX.fabric, color: 0xf0eae0, roughness: 1, side: THREE.DoubleSide }),
  plinth: std({ color: 0x0f2118, roughness: 0.8 }),
  gold: std({ color: 0xc9a86a, roughness: 0.35, metalness: 0.6 }),
  highlight: new THREE.MeshBasicMaterial({ color: 0xc9a86a, transparent: true, opacity: 0, depthWrite: false }),
};
MAT.wallArr = [MAT.wall, MAT.wall, MAT.cap, MAT.wall, MAT.wall, MAT.wall];

// ---------------------------------------------------------------- geometría
function boxGeo(w, h, d, sc = 1) {
  const g = new THREE.BoxGeometry(w, h, d);
  const uv = g.attributes.uv;
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let i = 0; i < 4; i++) {
    const k = f * 4 + i;
    uv.setXY(k, (uv.getX(k) * dims[f][0]) / sc, (uv.getY(k) * dims[f][1]) / sc);
  }
  return g;
}
function mk(geo, mat, x = 0, y = 0, z = 0, parent) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  if (parent) parent.add(m);
  return m;
}
const B = (w, h, d, mat, x, y, z, p, sc = 1) => mk(boxGeo(w, h, d, sc), mat, x, y, z, p);
const R = (w, h, d, r, mat, x, y, z, p) => mk(new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2, h / 2, d / 2) * 0.999), mat, x, y, z, p);
const C = (rt, rb, h, mat, x, y, z, p, seg = 28) => mk(new THREE.CylinderGeometry(rt, rb, h, seg), mat, x, y, z, p);

// ---------------------------------------------------------------- mobiliario (frente hacia +z, base en y=0)
function lamp(g, x, y, z) {
  C(0.07, 0.08, 0.16, MAT.travertine, x, y + 0.08, z, g);
  const dome = mk(new THREE.SphereGeometry(0.15, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), MAT.glow, x, y + 0.15, z, g);
  dome.castShadow = false;
}
const BUILD = {
  rug(f, w, d) { const g = new THREE.Group(); const m = B(w, 0.012, d, f.m === 'grey' ? MAT.rugGrey : MAT.jute, 0, 0.006, 0, g, 0.25); m.castShadow = false; return g; },

  bed(f, w, d) {
    const g = new THREE.Group();
    B(w + 0.06, 0.28, d + 0.04, MAT.oak, 0, 0.14, 0, g);
    R(w - 0.02, 0.24, d - 0.08, 0.06, MAT.linenW, 0, 0.4, 0.02, g);
    R(w + 0.05, 0.09, d * 0.66, 0.045, MAT.duvet, 0, 0.53, d / 2 - d * 0.33 + 0.02, g);
    R(w + 0.09, 0.06, 0.48, 0.03, MAT.throw, 0, 0.58, d / 2 - 0.36, g);
    R(w + 0.12, 1.05, 0.1, 0.035, MAT.linen, 0, 0.68, -d / 2 - 0.03, g);
    for (const s of [-1, 1]) {
      B(0.06, 1.25, 0.13, MAT.oak, s * (w / 2 + 0.1), 0.62, -d / 2 - 0.03, g);
      const p = R(w * 0.42, 0.44, 0.16, 0.07, MAT.linenW, s * w * 0.23, 0.74, -d / 2 + 0.2, g); p.rotation.x = -0.32;
      const q = R(w * 0.38, 0.34, 0.13, 0.06, MAT.linen, s * w * 0.21, 0.7, -d / 2 + 0.36, g); q.rotation.x = -0.28;
    }
    return g;
  },
  nightRound() { const g = new THREE.Group(); C(0.23, 0.23, 0.52, MAT.oak, 0, 0.26, 0, g, 36); lamp(g, 0.02, 0.52, -0.02); return g; },
  nightBox() {
    const g = new THREE.Group();
    B(0.52, 0.52, 0.42, MAT.oak, 0, 0.26, 0, g);
    B(0.48, 0.006, 0.01, MAT.black, 0, 0.27, 0.211, g);
    B(0.12, 0.012, 0.02, MAT.black, 0, 0.4, 0.215, g);
    lamp(g, 0.04, 0.52, -0.04);
    return g;
  },
  art(f) { const g = new THREE.Group(); const w = f.small ? 0.42 : 0.6, h = f.small ? 0.58 : 0.82; B(w, h, 0.03, MAT.relief, 0, f.y, 0.016, g, 0.6); B(w + 0.03, h + 0.03, 0.02, MAT.white, 0, f.y, 0.008, g); return g; },

  sofa(f, w, d, mat = MAT.boucle, pillows = true) {
    const g = new THREE.Group();
    R(w, 0.24, d, 0.07, mat, 0, 0.17, 0, g);
    const n = w > 2 ? 3 : 2, inner = w - 0.4;
    for (let i = 0; i < n; i++) R(inner / n - 0.015, 0.16, d - 0.3, 0.07, mat, -inner / 2 + (i + 0.5) * (inner / n), 0.37, 0.1, g);
    R(w - 0.08, 0.44, 0.26, 0.11, mat, 0, 0.53, -d / 2 + 0.14, g);
    for (const s of [-1, 1]) R(0.24, 0.52, d, 0.11, mat, s * (w / 2 - 0.12), 0.38, 0, g);
    if (pillows) for (let i = 0; i < n; i++) {
      const p = R(0.42, 0.38, 0.13, 0.06, MAT.linenW, -inner / 2 + (i + 0.5) * (inner / n), 0.6, -d / 2 + 0.34, g);
      p.rotation.x = -0.25; p.rotation.z = (i - 1) * 0.08;
    }
    return g;
  },
  armchair() { return BUILD.sofa(null, 0.86, 0.86, MAT.greyFab, false); },
  lounge(f) {
    const g = new THREE.Group();
    const fr = f.indoor ? MAT.oak : MAT.oak;
    B(0.74, 0.07, 0.8, fr, 0, 0.2, 0, g);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) B(0.05, 0.2, 0.05, fr, sx * 0.33, 0.1, sz * 0.36, g);
    R(0.7, 0.13, 0.74, 0.05, MAT.linenW, 0, 0.3, 0.02, g);
    const b = R(0.7, 0.5, 0.14, 0.05, MAT.linenW, 0, 0.55, -0.33, g); b.rotation.x = -0.22;
    return g;
  },
  coffeeRound(f) {
    const g = new THREE.Group(); const r = f.rad, h = f.h, m = f.m === 'travertine' ? MAT.travertine : MAT.white;
    C(r, r, 0.04, m, 0, h - 0.02, 0, g, 40); C(r * 0.55, r * 0.6, h - 0.04, m, 0, (h - 0.04) / 2, 0, g, 32);
    return g;
  },
  tableRound(f) {
    const g = new THREE.Group(); const r = f.d / 2;
    C(r, r, 0.06, MAT.travertine, 0, 0.72, 0, g, 48);
    for (const s of [-1, 1]) C(0.17, 0.17, 0.69, MAT.travertine, s * 0.2, 0.345, 0, g, 32);
    return g;
  },
  tableRect(f, w, d) {
    const g = new THREE.Group();
    B(w, 0.05, d, MAT.oak, 0, 0.725, 0, g);
    for (const s of [-1, 1]) B(w - 0.14, 0.7, 0.07, MAT.oak, 0, 0.35, s * (d / 2 - 0.22), g);
    return g;
  },
  chairWish(f) {
    const g = new THREE.Group();
    for (const a of f.angles) {
      const ch = chairWishbone();
      const ox = Math.cos(a * DEG) * f.ring, oz = Math.sin(a * DEG) * f.ring;
      ch.position.set(ox, 0, oz);
      ch.rotation.y = Math.atan2(-ox, -oz);
      g.add(ch);
    }
    return g;
  },
  chairUph() {
    const g = new THREE.Group();
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) C(0.018, 0.016, 0.42, MAT.oak, sx * 0.19, 0.21, sz * 0.19, g, 10);
    R(0.5, 0.1, 0.48, 0.045, MAT.linenW, 0, 0.46, 0, g);
    R(0.48, 0.36, 0.08, 0.035, MAT.linenW, 0, 0.78, -0.21, g);
    B(0.46, 0.04, 0.04, MAT.oak, 0, 0.6, -0.22, g);
    return g;
  },
  stool() {
    const g = new THREE.Group();
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4; C(0.017, 0.017, 0.64, MAT.oak, Math.cos(a) * 0.15, 0.32, Math.sin(a) * 0.15, g, 10); }
    const ring = mk(new THREE.TorusGeometry(0.15, 0.012, 8, 32), MAT.oak, 0, 0.25, 0, g); ring.rotation.x = Math.PI / 2;
    C(0.19, 0.19, 0.07, MAT.linenW, 0, 0.68, 0, g, 32);
    const back = mk(new THREE.TorusGeometry(0.17, 0.02, 8, 24, Math.PI), MAT.oak, 0, 0.86, 0, g); back.rotation.x = -Math.PI / 2;
    return g;
  },
  pendant(f) {
    const g = new THREE.Group();
    const pts = [new THREE.Vector2(0.0, 0.16), new THREE.Vector2(0.06, 0.155), new THREE.Vector2(0.24, 0.11), new THREE.Vector2(0.36, 0.04), new THREE.Vector2(0.38, 0.0), new THREE.Vector2(0.34, -0.01)];
    mk(new THREE.LatheGeometry(pts, 48), MAT.shade, 0, f.y, 0, g);
    const disc = mk(new THREE.CircleGeometry(0.33, 40), MAT.glow, 0, f.y + 0.005, 0, g); disc.rotation.x = Math.PI / 2; disc.castShadow = false;
    C(0.006, 0.006, 2.7 - f.y, MAT.white, 0, f.y + (2.7 - f.y) / 2, 0, g, 6);
    const l = new THREE.PointLight(0xffd8a8, 2.2, 4.5, 2); l.position.set(0, f.y - 0.15, 0); g.add(l);
    return g;
  },
  tv(f) { const g = new THREE.Group(); const w = f.w, h = w * 0.5625; B(w, h, 0.045, MAT.black, 0, f.y, 0.03, g); const s = B(w - 0.02, h - 0.02, 0.005, MAT.screen, 0, f.y, 0.054, g); s.castShadow = false; return g; },
  tvConsole(f, w, d) {
    const g = new THREE.Group(); const h = f.h || 0.46;
    B(w, h, d, MAT.oak, 0, h / 2 + 0.02, 0, g);
    const n = Math.max(2, Math.round(w / 0.45));
    for (let i = 1; i < n; i++) B(0.006, h - 0.04, 0.01, MAT.black, -w / 2 + (i * w) / n, h / 2 + 0.02, d / 2 + 0.003, g);
    for (let i = 0; i < n; i++) B(0.14, 0.012, 0.02, MAT.black, -w / 2 + ((i + 0.5) * w) / n, h - 0.04, d / 2 + 0.008, g);
    return g;
  },
  wardrobe(f, w, d) {
    const g = new THREE.Group(); const H = 2.4;
    const mats = f.louver ? [MAT.oak, MAT.oak, MAT.oak, MAT.oak, MAT.louver, MAT.oak] : MAT.oak;
    mk(boxGeo(w, H, d, 1), mats, 0, H / 2, 0, g);
    const n = Math.max(1, Math.round(w / 0.5));
    for (let i = 1; i < n; i++) B(0.006, H - 0.04, 0.01, MAT.black, -w / 2 + (i * w) / n, H / 2, d / 2 + 0.003, g);
    for (let i = 0; i < n; i += 2) {
      const x = -w / 2 + ((i + 1) * w) / n;
      if (i + 1 < n) { B(0.015, 0.3, 0.02, MAT.black, x - 0.03, 1.05, d / 2 + 0.012, g); B(0.015, 0.3, 0.02, MAT.black, x + 0.03, 1.05, d / 2 + 0.012, g); }
      else B(0.015, 0.3, 0.02, MAT.black, x - 0.05, 1.05, d / 2 + 0.012, g);
    }
    return g;
  },
  dresser(f, w, d) {
    const g = new THREE.Group();
    B(w, 0.86, d, MAT.oak, 0, 0.43, 0, g);
    for (let i = 1; i < 4; i++) B(w - 0.02, 0.006, 0.01, MAT.black, 0, i * 0.215, d / 2 + 0.003, g);
    for (let i = 0; i < 4; i++) B(0.16, 0.012, 0.02, MAT.black, 0, i * 0.215 + 0.15, d / 2 + 0.01, g);
    lamp(g, w * 0.3, 0.86, 0);
    return g;
  },
  desk(f, w, d) {
    const g = new THREE.Group();
    B(w, 0.04, d, MAT.oak, 0, 0.75, 0, g);
    for (const s of [-1, 1]) B(0.04, 0.73, d, MAT.oak, s * (w / 2 - 0.02), 0.365, 0, g);
    B(0.45, 0.14, d - 0.04, MAT.oak, -w / 2 + 0.3, 0.66, 0, g);
    B(0.32, 0.22, 0.015, MAT.black, 0.2, 0.86, -0.05, g).rotation.x = -0.35;
    lamp(g, w / 2 - 0.25, 0.77, -0.05);
    return g;
  },
  bench(f, w, d) { const g = new THREE.Group(); B(w, 0.38, d, MAT.oak, 0, 0.19, 0, g); R(w - 0.02, 0.07, d - 0.02, 0.03, MAT.linen, 0, 0.415, 0, g); return g; },

  island(f, w, d) {
    const g = new THREE.Group();
    B(w, 0.88, d - 0.26, MAT.terrazzo, 0, 0.44, -0.13, g, 0.5);
    B(w - 0.06, 0.12, 0.01, MAT.oak, 0, 0.06, -0.13 + (d - 0.26) / 2 + 0.005, g);
    B(w + 0.04, 0.045, d + 0.02, MAT.terrazzo, 0, 0.905, 0, g, 0.5);
    if (f.top === 'cooktop') B(0.6, 0.008, 0.5, MAT.screen, 0, 0.932, -0.1, g);
    else {
      for (const s of [-1, 1]) B(0.36, 0.01, 0.34, MAT.black, s * 0.2, 0.93, -0.12, g);
      C(0.015, 0.015, 0.3, MAT.black, 0, 1.08, -0.38, g, 10);
      const a = mk(new THREE.TorusGeometry(0.09, 0.012, 8, 20, Math.PI), MAT.black, 0, 1.23, -0.29, g); a.rotation.y = Math.PI / 2;
    }
    return g;
  },
  counter(f, w, d) {
    const g = new THREE.Group();
    B(w, 0.86, d, MAT.oak, 0, 0.43, 0, g);
    const n = Math.max(2, Math.round(w / 0.6));
    for (let i = 1; i < n; i++) B(0.006, 0.82, 0.01, MAT.black, -w / 2 + (i * w) / n, 0.43, d / 2 + 0.003, g);
    B(w, 0.04, d + 0.03, MAT.terrazzo, 0, 0.88, 0.015, g, 0.5);
    B(w, 0.62, 0.02, MAT.terrazzo, 0, 1.21, -d / 2 + 0.01, g, 0.5);
    if (f.cooktop != null) B(0.58, 0.008, 0.5, MAT.screen, (f.cooktop - 0.5) * w, 0.905, 0, g);
    if (f.sink != null) {
      const sx = (f.sink - 0.5) * w;
      for (const s of [-1, 1]) B(0.36, 0.01, 0.34, MAT.black, sx + s * 0.2, 0.905, 0.03, g);
      C(0.015, 0.015, 0.3, MAT.black, sx, 1.05, -d / 2 + 0.08, g, 10);
      const a = mk(new THREE.TorusGeometry(0.09, 0.012, 8, 20, Math.PI), MAT.black, sx, 1.2, -d / 2 + 0.17, g); a.rotation.y = Math.PI / 2;
    }
    if (f.shelves) for (const y of [1.6, 2.0]) {
      B(w * 0.7, 0.04, 0.26, MAT.oak, -w * 0.1, y, -d / 2 + 0.13, g);
      const led = B(w * 0.68, 0.008, 0.02, MAT.led, -w * 0.1, y - 0.024, -d / 2 + 0.05, g); led.castShadow = false;
      for (let i = 0; i < 3; i++) C(0.05 + rnd() * 0.03, 0.04, 0.12 + rnd() * 0.14, MAT.pot, -w * 0.35 + i * 0.22 + rnd() * 0.08, y + 0.1, -d / 2 + 0.13, g, 16);
    }
    if (f.shelves) plantBlob(g, w * 0.18, 2.02, -d / 2 + 0.13, 0.13, true);
    return g;
  },
  column(f, w, d) {
    const g = new THREE.Group();
    B(w, 2.3, d, MAT.oak, 0, 1.15, 0, g);
    B(w * 0.8, 0.55, 0.02, MAT.screen, 0, 1.15, d / 2 + 0.006, g);
    B(0.006, 0.9, 0.01, MAT.black, 0, 1.85, d / 2 + 0.004, g);
    B(0.02, 0.4, 0.025, MAT.black, w * 0.3, 0.5, d / 2 + 0.012, g);
    return g;
  },
  pantry(f, w, d) { const g = new THREE.Group(); B(w, 2.2, d, MAT.oak, 0, 1.1, 0, g); B(0.015, 0.3, 0.02, MAT.black, w * 0.35, 1.05, d / 2 + 0.01, g); return g; },
  washer() {
    const g = new THREE.Group();
    B(0.6, 0.85, 0.6, MAT.white, 0, 0.425, 0, g);
    const r = mk(new THREE.TorusGeometry(0.17, 0.022, 10, 36), MAT.chrome, 0, 0.47, 0.305, g); r.castShadow = false;
    const disc = mk(new THREE.CircleGeometry(0.16, 36), MAT.screen, 0, 0.47, 0.302, g); disc.castShadow = false;
    B(0.5, 0.06, 0.01, MAT.black, 0, 0.78, 0.302, g);
    return g;
  },
  heater() { const g = new THREE.Group(); C(0.2, 0.2, 1.2, MAT.white, 0, 1.5, 0, g, 24); return g; },

  toilet() {
    const g = new THREE.Group();
    const base = C(0.17, 0.14, 0.38, MAT.porcelain, 0, 0.19, 0.06, g, 28); base.scale.z = 1.45;
    const seat = C(0.19, 0.19, 0.045, MAT.porcelain, 0, 0.405, 0.08, g, 28); seat.scale.z = 1.35;
    R(0.4, 0.36, 0.18, 0.05, MAT.porcelain, 0, 0.6, -0.2, g);
    return g;
  },
  vanity(f, w, d) {
    const g = new THREE.Group();
    B(w, 0.46, d, MAT.marble, 0, 0.62, 0, g, 0.8);
    if (!f.narrow) {
      const bowl = C(0.2, 0.15, 0.12, MAT.porcelain, 0, 0.91, 0.02, g, 28); bowl.scale.z = 0.8;
      C(0.012, 0.012, 0.16, MAT.black, 0, 1.08, -d / 2 + 0.05, g, 8);
    }
    const mw = Math.min(0.6, w * 0.8);
    B(mw + 0.04, 0.84, 0.02, MAT.black, 0, 1.55, -d / 2 - 0.01, g);
    B(mw, 0.8, 0.01, MAT.mirror, 0, 1.55, -d / 2 + 0.005, g).castShadow = false;
    return g;
  },
  shower() {
    const g = new THREE.Group();
    B(0.03, 0.03, 0.34, MAT.black, 0, 2.15, 0.17, g);
    C(0.12, 0.12, 0.012, MAT.black, 0, 2.13, 0.34, g, 28);
    B(0.12, 0.16, 0.03, MAT.black, 0, 1.1, 0.015, g);
    C(0.04, 0.04, 0.005, MAT.chrome, 0, 0.012, 0.4, g, 16);
    return g;
  },

  olive(f) {
    const g = new THREE.Group(); const h = f.h || 2;
    const pts = [new THREE.Vector2(0, 0), new THREE.Vector2(0.16, 0), new THREE.Vector2(0.2, 0.3), new THREE.Vector2(0.21, 0.55), new THREE.Vector2(0.19, 0.56)];
    mk(new THREE.LatheGeometry(pts, 32), MAT.pot, 0, 0, 0, g);
    C(0.19, 0.19, 0.01, MAT.soil, 0, 0.53, 0, g, 24);
    for (let i = 0; i < 3; i++) {
      const t = C(0.012, 0.02, h * 0.6, MAT.trunk, (i - 1) * 0.03, 0.5 + h * 0.3, 0, g, 6);
      t.rotation.z = (i - 1) * 0.12;
    }
    const geo = new THREE.SphereGeometry(1, 6, 4);
    const N = 420;
    const leaves = new THREE.InstancedMesh(geo, MAT.leaf, N);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(0.012, 0.004, 0.05), p = new THREE.Vector3();
    const clusters = [];
    for (let k = 0; k < 6; k++) clusters.push(new THREE.Vector3((rnd() - 0.5) * 0.6, h * (0.55 + rnd() * 0.42), (rnd() - 0.5) * 0.5));
    for (let i = 0; i < N; i++) {
      const c = clusters[i % clusters.length];
      p.set(c.x + (rnd() - 0.5) * 0.42, c.y + (rnd() - 0.5) * 0.36, c.z + (rnd() - 0.5) * 0.42);
      e.set(rnd() * 3, rnd() * 3, rnd() * 3); q.setFromEuler(e);
      m4.compose(p, q, s); leaves.setMatrixAt(i, m4);
    }
    leaves.castShadow = true;
    g.add(leaves);
    return g;
  },
  plantSmall() { const g = new THREE.Group(); C(0.16, 0.12, 0.42, MAT.pot, 0, 0.21, 0, g, 24); plantBlob(g, 0, 0.62, 0, 0.26); return g; },
};
function plantBlob(g, x, y, z, r, trailing = false) {
  for (let i = 0; i < 6; i++) {
    const m = mk(new THREE.IcosahedronGeometry(r * (0.5 + rnd() * 0.4), 1), MAT.foliage[i % 4], x + (rnd() - 0.5) * r, y + (rnd() - 0.2) * r * 0.8, z + (rnd() - 0.5) * r, g);
    if (trailing && i > 3) m.position.y -= r * 1.4;
  }
}
function chairWishbone() {
  const g = new THREE.Group();
  B(0.47, 0.04, 0.44, MAT.oak, 0, 0.42, 0, g);
  B(0.42, 0.03, 0.38, MAT.cord, 0, 0.452, 0.01, g, 0.25);
  for (const sx of [-1, 1]) {
    C(0.018, 0.018, 0.42, MAT.oak, sx * 0.21, 0.21, 0.19, g, 10);
    C(0.018, 0.018, 0.74, MAT.oak, sx * 0.2, 0.37, -0.19, g, 10);
  }
  const rail = mk(new THREE.TorusGeometry(0.24, 0.018, 8, 28, Math.PI), MAT.oak, 0, 0.74, -0.04, g);
  rail.rotation.x = -Math.PI / 2;
  B(0.08, 0.26, 0.02, MAT.oak, 0, 0.6, -0.27, g);
  return g;
}
const SOLID = new Set(['bed', 'sofa', 'armchair', 'tableRound', 'tableRect', 'island', 'counter', 'column', 'pantry', 'washer', 'wardrobe', 'dresser', 'desk', 'bench', 'toilet', 'vanity', 'tvConsole', 'nightRound', 'nightBox', 'olive', 'plantSmall', 'lounge', 'coffeeRound']);

// ---------------------------------------------------------------- estado del modelo
let M = null, world = null, lv = [], ceilGroup = null, envGroup = null;
let extWalls = [], colliders = [], walkFloors = [], floorHits = [], glassMeshes = [], stairs = null;
let roomEls = [], highlight = null, towerGroup = null, plinthGroup = null;
let center = new THREE.Vector3(), size = new THREE.Vector3();
const px = (x) => (x - M.cx) * M.s, pz = (y) => (y - M.cy) * M.s, pl = (n) => n * M.s;
const baseY = (l) => (l ? M.levelH : 0);

function addCollider(x0, z0, x1, z1, y0, y1) {
  colliders.push({ x0: Math.min(x0, x1), z0: Math.min(z0, z1), x1: Math.max(x0, x1), z1: Math.max(z0, z1), y0, y1 });
}

function floorGeo(x0, z0, x1, z1, y, sc) {
  const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0);
  g.rotateX(-Math.PI / 2);
  g.translate((x0 + x1) / 2, y, (z0 + z1) / 2);
  const p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / sc, -p.getZ(i) / sc);
  return g;
}

function buildFloors() {
  const SC = { tile: 1.2, deck: 1.2, terrazzo: 0.5 };
  for (const f of M.floors) {
    const l = f.lv || 0, y = (f.y ?? baseY(l)) + (f.dy || 0);
    const [a, b, c, d] = f.r;
    const x0 = px(a), z0 = pz(b), x1 = px(c), z1 = pz(d);
    const mesh = mk(floorGeo(x0, z0, x1, z1, y, SC[f.m] || 1), MAT[f.m]);
    mesh.castShadow = false;
    (f.ext ? envGroup : lv[l]).add(mesh);
    if (f.slab) {
      const s = B(x1 - x0, M.slab - 0.01, z1 - z0, MAT.wall, (x0 + x1) / 2, y - M.slab / 2 - 0.006, (z0 + z1) / 2, lv[l], 2);
      s.receiveShadow = true;
    }
    if (!f.dy) walkFloors.push({ x0, z0, x1, z1, y, l });
    floorHits.push(mesh);
    mesh.userData.floor = { y, l };
  }
}

function buildWall(w) {
  // muros a doble altura: se parten por nivel para poder ocultar la planta alta
  if (M.levelH && !w.lv && (w.h || 0) > M.levelH + 0.1) {
    const LH = M.levelH, wins = w.win || [];
    buildWall({ ...w, h: LH, win: wins.filter((v) => v[3] <= LH), transom: undefined });
    buildWall({ ...w, lv: 1, h: w.h - LH, doors: [], open: undefined, transom: undefined, win: wins.filter((v) => v[2] >= LH).map((v) => [v[0], v[1], v[2] - LH, v[3] - LH]) });
    return;
  }
  const l = w.lv || 0, base = baseY(l);
  const H = w.h ?? (M.levelH ? (l ? M.wallH : M.levelH) : M.wallH);
  const [x0, y0, x1, y1] = w.r;
  const horiz = x1 - x0 >= y1 - y0;
  const A0 = horiz ? x0 : y0, A1 = horiz ? x1 : y1, T0 = horiz ? y0 : x0, T1 = horiz ? y1 : x1;
  const tc = (T0 + T1) / 2, tw = pl(T1 - T0);
  const kind = w.kind || 'wall';
  const pieces = [];
  const piece = (a0, a1, yb, yt, mat, solid = true, thick = tw, sc = 2) => {
    if (a1 - a0 < 0.4 || yt - yb < 0.004) return null;
    const L = pl(a1 - a0), am = (a0 + a1) / 2, hh = yt - yb;
    const geo = horiz ? boxGeo(L, hh, thick, sc) : boxGeo(thick, hh, L, sc);
    const m = mk(geo, mat, horiz ? px(am) : px(tc), base + yb + hh / 2, horiz ? pz(tc) : pz(am), lv[l]);
    pieces.push(m);
    if (solid) {
      if (horiz) addCollider(px(a0), pz(tc) - thick / 2, px(a1), pz(tc) + thick / 2, base + yb, base + yt);
      else addCollider(px(tc) - thick / 2, pz(a0), px(tc) + thick / 2, pz(a1), base + yb, base + yt);
    }
    return m;
  };
  const pane = (a0, a1, yb, yt, mat = MAT.glass, thick = 0.02) => {
    const m = piece(a0, a1, yb, yt, mat, true, thick);
    if (m) { m.castShadow = false; m.renderOrder = 2; glassMeshes.push(m); }
    return m;
  };
  const frameW = (mat, a0, a1, yb, yt, thick, bar = 0.05, mullEvery = 0) => {
    const b = bar / M.s;
    piece(a0, a0 + b, yb, yt, mat, false, thick);
    piece(a1 - b, a1, yb, yt, mat, false, thick);
    piece(a0, a1, yt - bar, yt, mat, false, thick);
    piece(a0, a1, yb, yb + bar, mat, false, thick);
    if (mullEvery) {
      const n = Math.max(1, Math.round((a1 - a0) / mullEvery));
      for (let i = 1; i < n; i++) { const c = a0 + ((a1 - a0) * i) / n; piece(c - b / 2, c + b / 2, yb, yt, mat, false, thick); }
    }
  };

  if (kind === 'wall') {
    const ops = [
      ...(w.doors || []).map((d) => ({ a: d[0], b: d[1], door: true, head: d[2] ?? 2.15, leaf: d[3] === 'leaf' })),
      ...(w.win || []).map((v) => ({ a: v[0], b: v[1], sill: v[2], head: v[3] })),
    ].sort((p, q) => p.a - q.a);
    let cur = A0;
    for (const o of ops) {
      piece(cur, o.a, 0, H, MAT.wallArr);
      piece(o.a, o.b, o.head, H, MAT.wallArr, false);
      if (o.door) {
        if (o.leaf) piece(o.a + 1, o.b - 1, 0, o.head - 0.005, MAT.oak, true, Math.min(tw * 0.6, 0.06), 1);
        frameW(MAT.oak, o.a - 0.6, o.b + 0.6, -0.05, o.head + 0.03, tw + 0.012, 0.035);
      } else {
        piece(o.a, o.b, 0, o.sill, MAT.wallArr);
        pane(o.a, o.b, o.sill, o.head);
        frameW(MAT.oak, o.a, o.b, o.sill, o.head, 0.09, 0.05, (o.b - o.a) * M.s > 0.9 ? (o.b - o.a) / 2 : 0);
        if (horiz) addCollider(px(o.a), pz(T0), px(o.b), pz(T1), base, base + H);
        else addCollider(px(T0), pz(o.a), px(T1), pz(o.b), base, base + H);
      }
      cur = o.b;
    }
    piece(cur, A1, 0, H, MAT.wallArr);
  } else if (kind === 'glass') {
    if (w.open) {
      const [oa, ob] = w.open;
      const oh = w.transom || H;
      pane(A0, oa, 0, H); pane(ob, A1, 0, H);
      if (oh < H) pane(oa, ob, oh, H);
      // hoja corrediza abierta, encimada sobre el panel vecino
      const sl = pane(oa - (ob - oa), oa, 0.03, oh - 0.03, MAT.glass, 0.02);
      if (sl) { sl.position[horiz ? 'z' : 'x'] += 0.06; colliders.pop(); }
      piece(oa - (ob - oa), oa - (ob - oa) + 0.05 / M.s, 0.03, oh - 0.03, MAT.oak, false, 0.05).position[horiz ? 'z' : 'x'] += 0.06;
    } else pane(A0, A1, 0, H);
    frameW(MAT.oak, A0, A1, 0, H, 0.1, 0.06, w.mull || 0);
    if (w.transom) piece(A0, A1, w.transom - 0.04, w.transom + 0.04, MAT.oak, false, 0.11);
  } else if (kind === 'rail') {
    pane(A0, A1, 0, 1.02);
    piece(A0, A1, 1.02, 1.08, MAT.oak, true, 0.07);
    piece(A0, A1, 0, 0.04, MAT.black, false, 0.05);
  } else if (kind === 'shower') {
    pane(A0, A1, 0, 2.0, MAT.glass, 0.012);
    piece(A0, A1, 1.98, 2.0, MAT.black, false, 0.02);
    const b = 0.02 / M.s;
    piece(A0, A0 + b, 0, 2.0, MAT.black, false, 0.02);
    piece(A1 - b, A1, 0, 2.0, MAT.black, false, 0.02);
  }

  if (w.out) {
    const n = { n: [0, 0, -1], s: [0, 0, 1], e: [1, 0, 0], w: [-1, 0, 0] }[w.out];
    extWalls.push({ meshes: pieces, n: new THREE.Vector3(...n), c: new THREE.Vector3(px((x0 + x1) / 2), base + H / 2, pz((y0 + y1) / 2)) });
  }
}

function buildStairs() {
  const st = M.stairs;
  const [x0, y0, x1, y1] = st.r;
  const n = st.steps - 1, rise = st.rise / st.steps, run = (x1 - x0) / n;
  const zc = pz((y0 + y1) / 2), dz = pl(y1 - y0);
  for (let i = 0; i < n; i++) {
    const a = x0 + i * run, b = a + run, top = (i + 1) * rise;
    B(pl(b - a), top - 0.03, dz, MAT.wall, px((a + b) / 2), (top - 0.03) / 2, zc, lv[0], 2);
    const tr = B(pl(b - a) + 0.025, 0.03, dz, MAT.travertine, px((a + b) / 2) - 0.0125, top - 0.015, zc, lv[0], 0.5);
    tr.userData.floor = { y: top, l: 0, stair: true };
    floorHits.push(tr);
  }
  stairs = { x0: px(x0), x1: px(x1), z0: pz(y0), z1: pz(y1), rise: st.rise };
  // pretil macizo del lado del comedor
  const xs = px(x0), xe = px(x1), H = st.rise, hb = 0.95, xstar = xs + (xe - xs) * ((H - hb) / H);
  const sh = new THREE.Shape();
  sh.moveTo(xs, 0); sh.lineTo(xe, 0); sh.lineTo(xe, H); sh.lineTo(xstar, H); sh.lineTo(xs, hb); sh.closePath();
  const t = pl(7);
  const geo = new THREE.ExtrudeGeometry(sh, { depth: t, bevelEnabled: false });
  const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 2, uv.getY(i) / 2);
  mk(geo, MAT.wall, 0, 0, stairs.z0 - t, lv[0]);
  addCollider(xs, stairs.z0 - t, xe, stairs.z0, 0, H);
  const len = Math.hypot(xstar - xs, H - hb);
  const rail = B(len, 0.035, 0.06, MAT.oak, (xs + xstar) / 2, (hb + H) / 2 + 0.03, stairs.z0 - t / 2, lv[0]);
  rail.rotation.z = Math.atan2(H - hb, xstar - xs);
}

function buildFurniture() {
  for (const f of M.furniture) {
    const l = f.lv || 0, base = baseY(l);
    const face = f.face || 's';
    let x, z, w = f.w, d = f.d;
    if (f.r) {
      const [a, b, c, e] = f.r;
      x = px((a + c) / 2); z = pz((b + e) / 2);
      const dx = pl(c - a), dz = pl(e - b);
      if (face === 's' || face === 'n') { w = dx; d = dz; } else { w = dz; d = dx; }
    } else { x = px(f.at[0]); z = pz(f.at[1]); }
    const fn = BUILD[f.t];
    if (!fn) { console.warn('mueble sin constructor', f.t); continue; }
    const obj = fn(f, w, d);
    obj.position.set(x, base, z);
    obj.rotation.y = { s: 0, n: Math.PI, e: Math.PI / 2, w: -Math.PI / 2 }[face];
    lv[l].add(obj);
    if (SOLID.has(f.t)) {
      obj.updateMatrixWorld(true);
      const bb = new THREE.Box3().setFromObject(obj);
      addCollider(bb.min.x + 0.03, bb.min.z + 0.03, bb.max.x - 0.03, bb.max.z - 0.03, bb.min.y, bb.max.y);
    }
  }
}

function buildCeilings() {
  for (const c of M.ceilings) {
    const [a, b, e, d] = c, h = c[4] ?? M.wallH;
    const m = mk(new THREE.PlaneGeometry(pl(e - a), pl(d - b)), MAT.ceil, px((a + e) / 2), h, pz((b + d) / 2), ceilGroup);
    m.rotation.x = Math.PI / 2;
    const top = mk(new THREE.PlaneGeometry(pl(e - a), pl(d - b)), MAT.cap, px((a + e) / 2), h + 0.12, pz((b + d) / 2), ceilGroup);
    top.rotation.x = -Math.PI / 2;
  }
}

function tree(g, x, z, y, s, shadow) {
  const t = C(0.1 * s, 0.16 * s, 2.4 * s, MAT.trunk, x, y + 1.2 * s, z, g, 8);
  t.castShadow = shadow;
  for (let i = 0; i < 4; i++) {
    const m = mk(new THREE.IcosahedronGeometry((1 + rnd() * 0.7) * s, 1), MAT.foliage[Math.floor(rnd() * 4)], x + (rnd() - 0.5) * 1.6 * s, y + (2.6 + rnd() * 1.4) * s, z + (rnd() - 0.5) * 1.6 * s, g);
    m.castShadow = shadow;
  }
}
function palm(g, x, z, y, s) {
  let px_ = x, py_ = y, pz_ = z;
  const lean = rnd() * Math.PI * 2;
  for (let i = 0; i < 6; i++) {
    const seg = C(0.13 * s, 0.16 * s, 1.3 * s, MAT.trunk, px_, py_ + 0.65 * s, pz_, g, 8);
    seg.castShadow = false;
    py_ += 1.25 * s; px_ += Math.cos(lean) * 0.12 * s * i * 0.4; pz_ += Math.sin(lean) * 0.12 * s * i * 0.4;
  }
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    const fr = mk(new THREE.PlaneGeometry(0.5 * s, 2.6 * s), MAT.palm, px_ + Math.cos(a) * 1.1 * s, py_ - 0.2 * s, pz_ + Math.sin(a) * 1.1 * s, g);
    fr.rotation.set(-1.15, -a + Math.PI / 2, 0, 'YXZ');
    fr.rotation.y = Math.PI / 2 - a; fr.rotation.x = -1.2;
    fr.castShadow = false;
  }
}

function buildEnv() {
  const g = envGroup;
  const tower = M.env === 'torre';
  towerGroup = null;
  // base de maqueta (solo en vista maqueta)
  plinthGroup = new THREE.Group(); world.add(plinthGroup);
  {
    const W = size.x + 0.9, D = size.z + 0.9;
    B(W, 0.45, D, MAT.plinth, center.x, -0.245, center.z, plinthGroup);
    for (const s of [-1, 1]) {
      B(W + 0.02, 0.04, 0.03, MAT.gold, center.x, -0.04, center.z + s * (D / 2), plinthGroup);
      B(0.03, 0.04, D + 0.02, MAT.gold, center.x + s * (W / 2), -0.04, center.z, plinthGroup);
    }
  }
  if (tower) B(size.x + 0.3, 0.3, size.z + 0.3, MAT.facade, center.x, -0.16, center.z, g, 3);
  const gy = tower ? -9 : -0.16;
  const gg = new THREE.PlaneGeometry(900, 900);
  const uv = gg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 225, uv.getY(i) * 225);
  const ground = mk(gg, MAT.grass, center.x, gy, center.z, g); ground.rotation.x = -Math.PI / 2; ground.castShadow = false;
  const fw = mk(new THREE.CircleGeometry(1, 48), MAT.fairway, center.x - 45, gy + 0.02, center.z + 10, g);
  fw.rotation.x = -Math.PI / 2; fw.scale.set(38, 70, 1); fw.castShadow = false;
  if (tower) {
    // bloque del edificio bajo el departamento
    const w = size.x + 0.3, d = size.z + 0.3;
    towerGroup = new THREE.Group(); g.add(towerGroup);
    B(w, 8.7, d, MAT.facade, center.x, gy + 4.35 - 0.31, center.z, towerGroup, 3);
    for (let k = 1; k <= 3; k++) B(w + 0.12, 0.18, d + 0.12, MAT.white, center.x, -k * 2.95 + 0.1, center.z, towerGroup);
  } else {
    // seto y camino de acceso
    for (const s of [-1, 1]) B(size.x + 6, 1.1, 0.7, MAT.foliage[2], center.x, gy + 0.55, center.z + s * (size.z / 2 + 2.4), g);
    B(1.4, 0.04, 6, MAT.deck, px(369), gy + 0.02, pz(52) - 3, g);
  }
  seed = 99;
  for (let i = 0; i < 60; i++) {
    const a = rnd() * Math.PI * 2, r = 14 + rnd() * 120;
    const x = center.x + Math.cos(a) * r, z = center.z + Math.sin(a) * r;
    if (rnd() < 0.35) palm(g, x, z, gy, 0.9 + rnd() * 0.5);
    else tree(g, x, z, gy, 0.9 + rnd() * 0.9, r < 22);
  }
  for (let i = 0; i < 9; i++) {
    const a = rnd() * Math.PI * 2;
    const m = mk(new THREE.SphereGeometry(1, 16, 8), MAT.foliage[2], center.x + Math.cos(a) * 330, gy - 10, center.z + Math.sin(a) * 330, g);
    m.scale.set(70 + rnd() * 60, 28 + rnd() * 22, 50); m.castShadow = false;
  }
}

function disposeWorld() {
  if (!world) return;
  scene.remove(world);
  world.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
  for (const r of roomEls) r.el.remove();
}

function buildModel(key) {
  disposeWorld();
  M = MODELS[key];
  seed = 11;
  world = new THREE.Group();
  lv = [new THREE.Group(), new THREE.Group()];
  ceilGroup = new THREE.Group(); envGroup = new THREE.Group();
  world.add(lv[0], lv[1], ceilGroup, envGroup);
  extWalls = []; colliders = []; walkFloors = []; floorHits = []; glassMeshes = []; stairs = null; roomEls = [];

  buildFloors();
  for (const w of M.walls) buildWall(w);
  if (M.stairs) buildStairs();
  buildFurniture();
  buildCeilings();

  // límites del modelo
  const bb = new THREE.Box3();
  for (const f of M.floors) {
    if (f.ext) continue;
    const [a, b, c, d] = f.r;
    bb.expandByPoint(new THREE.Vector3(px(a), 0, pz(b)));
    bb.expandByPoint(new THREE.Vector3(px(c), (M.levelH || 0) + M.wallH, pz(d)));
  }
  bb.getCenter(center); bb.getSize(size);
  buildEnv();

  // sol y sombras
  const sd = new THREE.Vector3(...M.sun).normalize();
  sun.position.copy(center).addScaledVector(sd, 30);
  sun.target.position.copy(center);
  const half = Math.max(size.x, size.z) / 2 + 2.5;
  Object.assign(sun.shadow.camera, { left: -half, right: half, top: half, bottom: -half, near: 1, far: 70 });
  sun.shadow.camera.updateProjectionMatrix();

  // resaltado de espacio
  highlight = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), MAT.highlight);
  highlight.rotation.x = -Math.PI / 2;
  highlight.renderOrder = 3;
  world.add(highlight);

  // etiquetas
  const labels = $('#labels');
  for (const r of M.rooms) {
    const el = document.createElement('button');
    el.className = 'r-label';
    el.textContent = r.name;
    el.addEventListener('click', (e) => { e.stopPropagation(); selectRoom(r); });
    labels.appendChild(el);
    const [a, b, c, d] = r.r, l = r.lv || 0;
    roomEls.push({ room: r, el, pos: new THREE.Vector3(px((a + c) / 2), baseY(l) + 1.0, pz((b + d) / 2)) });
  }
  scene.add(world);
}

// ---------------------------------------------------------------- UI
const state = { model: null, mode: 'maqueta', level: 1, room: null, busy: false };
const card = $('#card');

function renderRoomChips() {
  const box = $('#rooms');
  box.innerHTML = '';
  let lastLv = -1;
  for (const r of M.rooms) {
    const l = r.lv || 0;
    if (M.levelH && l !== lastLv) {
      const s = document.createElement('span'); s.className = 'grp'; s.textContent = l ? 'Planta alta' : 'Planta baja'; box.appendChild(s); lastLv = l;
    }
    const b = document.createElement('button');
    b.textContent = r.name; b.dataset.id = r.id;
    b.addEventListener('click', () => (state.mode === 'recorrer' ? teleport(r) : selectRoom(r)));
    box.appendChild(b);
  }
}
function markChip(id) { for (const b of document.querySelectorAll('#rooms button')) b.classList.toggle('on', b.dataset.id === id); }

function setModel(key, opts = {}) {
  if (!MODELS[key]) key = 'depa';
  state.model = key;
  buildModel(key);
  for (const b of document.querySelectorAll('.i-tabs button')) b.classList.toggle('on', b.dataset.m === key);
  $('#mName').textContent = M.name;
  $('#mSub').textContent = M.sub;
  $('#btnWa').href = M.wa;
  $('.i-levels').classList.toggle('hidden', !M.levelH || state.mode === 'recorrer');
  renderRoomChips();
  closeCard(false);
  state.level = 1;
  setLevel(1, false);
  applyMode('maqueta');
  goOverview(!opts.instant);
  const u = new URL(location.href); u.searchParams.set('m', key); u.searchParams.delete('r'); history.replaceState(null, '', u);
}

function setLevel(l, fly = true) {
  state.level = l;
  for (const b of document.querySelectorAll('.i-levels button')) b.classList.toggle('on', +b.dataset.l === l);
  if (state.mode === 'maqueta') lv[1].visible = l === 1;
  if (fly && state.room) {
    const rl = state.room.lv || 0;
    if ((l === 0 && rl === 1) || (l === 1 && state.room.cover)) closeCard();
  }
}

function roomCard(r) {
  const lvName = M.levelH ? (r.lv ? 'Planta alta' : 'Planta baja') : M.name;
  const img = r.render != null ? M.renders[r.render] : null;
  card.innerHTML = `
    <button class="x" aria-label="Cerrar">✕</button>
    <p class="kicker">${lvName}</p>
    <h3>${r.name}</h3>
    <p class="d">${r.desc}</p>
    ${img ? `<figure data-i="${r.render}"><img src="${img.src}" alt="${img.cap}" loading="lazy"><figcaption>Render del desarrollador · ${img.cap}</figcaption></figure>` : ''}
    <div class="row">
      <button class="btn btn-gold" id="cWalk">Entrar y recorrer</button>
      <a class="btn btn-ghost" href="${M.wa}" target="_blank" rel="noopener">Me interesa</a>
    </div>`;
  card.classList.remove('hidden');
  card.querySelector('.x').onclick = () => closeCard();
  card.querySelector('#cWalk').onclick = () => enterWalk(r);
  const fig = card.querySelector('figure');
  if (fig) fig.onclick = () => openLightbox(+fig.dataset.i);
}
function closeCard(fly = true) {
  card.classList.add('hidden');
  state.room = null;
  MAT.highlight.opacity = 0;
  markChip(null);
  for (const r of roomEls) r.el.classList.remove('sel');
  if (fly && state.mode === 'maqueta') goOverview(true);
}

function selectRoom(r) {
  if (state.mode === 'recorrer') { teleport(r); return; }
  const l = r.lv || 0;
  if (M.levelH) {
    if (l === 1 && state.level !== 1) setLevel(1, false);
    if (l === 0 && r.cover && state.level !== 0) setLevel(0, false);
  }
  state.room = r;
  roomCard(r);
  markChip(r.id);
  for (const x of roomEls) x.el.classList.toggle('sel', x.room === r);
  const [a, b, c, d] = r.r;
  highlight.position.set(px((a + c) / 2), baseY(l) + 0.025, pz((b + d) / 2));
  highlight.scale.set(pl(c - a), pl(d - b), 1);
  hlT = 0;
  flyToRoom(r);
}

// ---------------------------------------------------------------- cámara: maqueta
let tween = null;
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
function tweenCam(toPos, toTarget, dur = 1.1, onDone) {
  const p0 = camera.position.clone(), t0 = controls.target.clone();
  tween = { t: 0, dur, update: (k) => { camera.position.lerpVectors(p0, toPos, k); controls.target.lerpVectors(t0, toTarget, k); camera.lookAt(controls.target); }, onDone };
}
const _v = new THREE.Vector3();
function fits(dir, target, box, dist, mx, my) {
  camera.position.copy(target).addScaledVector(dir, dist);
  camera.lookAt(target);
  camera.updateMatrixWorld();
  for (let i = 0; i < 8; i++) {
    _v.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).project(camera);
    if (Math.abs(_v.x) > mx || Math.abs(_v.y) > my || _v.z > 1) return false;
  }
  return true;
}
function fitDistance(dir, target, box, mx = 0.9, my = 0.85) {
  const sp = camera.position.clone(), sq = camera.quaternion.clone();
  let d = 2;
  while (d < 200 && !fits(dir, target, box, d, mx, my)) d *= 1.04;
  camera.position.copy(sp); camera.quaternion.copy(sq);
  return d;
}
function camDir(az, pol) { return new THREE.Vector3(Math.sin(az) * Math.sin(pol), Math.cos(pol), Math.cos(az) * Math.sin(pol)); }

function overviewPose() {
  const portrait = innerWidth / innerHeight < 0.9;
  const az = portrait ? (M.key === 'depa' ? -1.45 : -0.6) : (M.key === 'depa' ? -0.32 : -0.62);
  const pol = portrait ? 0.78 : 0.92;
  const dir = camDir(az, pol);
  const target = center.clone(); target.y = M.levelH ? 1.6 : 0.6;
  const box = new THREE.Box3(new THREE.Vector3(center.x - size.x / 2, 0, center.z - size.z / 2), new THREE.Vector3(center.x + size.x / 2, M.levelH ? 5.75 : M.wallH, center.z + size.z / 2));
  const d = fitDistance(dir, target, box, 0.92, portrait ? 0.55 : 0.78);
  return { pos: target.clone().addScaledVector(dir, d), target };
}
function goOverview(animate) {
  const p = overviewPose();
  if (animate) tweenCam(p.pos, p.target, 1.0);
  else { camera.position.copy(p.pos); controls.target.copy(p.target); camera.lookAt(p.target); }
}
function flyToRoom(r) {
  const l = r.lv || 0, base = baseY(l);
  const [a, b, c, d] = r.r;
  const box = new THREE.Box3(new THREE.Vector3(px(a), base, pz(b)), new THREE.Vector3(px(c), base + 2.2, pz(d)));
  const target = box.getCenter(new THREE.Vector3()); target.y = base + 0.4;
  const off = camera.position.clone().sub(controls.target);
  const az = Math.atan2(off.x, off.z);
  const dir = camDir(az, 0.72);
  const narrow = isNarrow();
  let dist = fitDistance(dir, target, box, narrow ? 0.8 : 0.5, narrow ? 0.3 : 0.62);
  dist = THREE.MathUtils.clamp(dist, 4.5, 40);
  // desplaza el encuadre para que la ficha no tape el espacio
  const fwd = dir.clone().negate();
  const right = new THREE.Vector3().crossVectors(fwd, camera.up).normalize();
  const up = new THREE.Vector3().crossVectors(right, fwd).normalize();
  const tv = Math.tan((camera.fov * DEG) / 2);
  const shifted = target.clone();
  if (narrow) shifted.addScaledVector(up, -0.42 * dist * tv);
  else shifted.addScaledVector(right, 0.3 * dist * tv * camera.aspect);
  tweenCam(shifted.clone().addScaledVector(dir, dist), shifted, 1.0);
}

// ---------------------------------------------------------------- recorrido en primera persona
const EYE = 1.6, RADIUS = 0.22;
const walker = { pos: new THREE.Vector3(), foot: 0, eye: 0, yaw: 0, pitch: -0.06, path: null, stuck: 0 };
let savedView = null;

function inStairs(x, z) { return stairs && x >= stairs.x0 && x <= stairs.x1 && z >= stairs.z0 && z <= stairs.z1; }
function standY(x, z, from) {
  let best = null;
  const consider = (y) => { const dy = Math.abs(y - from); if (dy < 0.45 && (best === null || dy < Math.abs(best - from))) best = y; };
  const onSt = inStairs(x, z);
  for (const f of walkFloors) {
    if (x < f.x0 || x > f.x1 || z < f.z0 || z > f.z1) continue;
    if (onSt && f.l === 0) continue;
    consider(f.y);
  }
  if (onSt) consider(((x - stairs.x0) / (stairs.x1 - stairs.x0)) * stairs.rise);
  return best;
}
function hits(x, z, foot) {
  const y0 = foot + 0.25, y1 = foot + 1.75, out = [];
  for (const c of colliders) {
    if (c.y1 <= y0 || c.y0 >= y1) continue;
    if (x + RADIUS > c.x0 && x - RADIUS < c.x1 && z + RADIUS > c.z0 && z - RADIUS < c.z1) out.push(c);
  }
  return out;
}
function tryMove(dx, dz) {
  const already = new Set(hits(walker.pos.x, walker.pos.z, walker.foot));
  let moved = false;
  for (const [ax, az] of [[dx, 0], [0, dz]]) {
    if (!ax && !az) continue;
    const nx = walker.pos.x + ax, nz = walker.pos.z + az;
    const fy = standY(nx, nz, walker.foot);
    if (fy === null) continue;
    if (hits(nx, nz, fy).some((c) => !already.has(c))) continue;
    walker.pos.x = nx; walker.pos.z = nz; walker.foot = fy; moved = true;
  }
  return moved;
}
// --- búsqueda de ruta (A* sobre una rejilla fina) para "toca el piso y camina"
const CELL = 0.08;
class Heap {
  constructor() { this.a = []; }
  get size() { return this.a.length; }
  push(n) { const a = this.a; a.push(n); let i = a.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (a[p].f <= n.f) break; a[i] = a[p]; i = p; } a[i] = n; }
  pop() {
    const a = this.a, top = a[0], last = a.pop();
    if (a.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= a.length) break; if (c + 1 < a.length && a[c + 1].f < a[c].f) c++; if (a[c].f >= last.f) break; a[i] = a[c]; i = c; } a[i] = last; }
    return top;
  }
}
function clearLine(a, b) {
  const L = Math.hypot(b.x - a.x, b.z - a.z), n = Math.max(1, Math.ceil(L / 0.06));
  let y = a.y;
  for (let k = 1; k <= n; k++) {
    const x = a.x + ((b.x - a.x) * k) / n, z = a.z + ((b.z - a.z) * k) / n;
    const fy = standY(x, z, y);
    if (fy === null || hits(x, z, fy).length) return false;
    y = fy;
  }
  return true;
}
function findPath(tx, tz, tl) {
  const ox = center.x - size.x / 2 - 1, oz = center.z - size.z / 2 - 1;
  const NI = Math.ceil((size.x + 2) / CELL), NJ = Math.ceil((size.z + 2) / CELL);
  const cxf = (i) => ox + (i + 0.5) * CELL, czf = (j) => oz + (j + 0.5) * CELL;
  const ti = Math.floor((tx - ox) / CELL), tj = Math.floor((tz - oz) / CELL);
  const key = (i, j, l) => (l * NJ + j) * NI + i;
  const si = Math.floor((walker.pos.x - ox) / CELL), sj = Math.floor((walker.pos.z - oz) / CELL);
  const sk = key(si, sj, walker.foot > 1.5 ? 1 : 0);
  const g = new Map([[sk, 0]]), came = new Map(), ys = new Map([[sk, walker.foot]]), pos = new Map([[sk, [si, sj, walker.foot > 1.5 ? 1 : 0]]]);
  const closed = new Set(), free = new Map();
  const already = new Set(hits(walker.pos.x, walker.pos.z, walker.foot));
  const open = new Heap();
  open.push({ k: sk, f: Math.hypot(ti - si, tj - sj) });
  let bestK = sk, bestH = (walker.foot > 1.5 ? 1 : 0) === tl ? Math.hypot(ti - si, tj - sj) : Infinity, n = 0;
  while (open.size && n++ < 120000) {
    const { k } = open.pop();
    if (closed.has(k)) continue;
    closed.add(k);
    const [i, j, l] = pos.get(k);
    const h = Math.hypot(ti - i, tj - j);
    if (l === tl && h < bestH) { bestH = h; bestK = k; }
    if (l === tl && h === 0) break;
    const y0 = ys.get(k);
    for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) {
      if (!di && !dj) continue;
      const ni = i + di, nj = j + dj;
      if (ni < 0 || nj < 0 || ni >= NI || nj >= NJ) continue;
      const x = cxf(ni), z = czf(nj);
      const fy = standY(x, z, y0);
      if (fy === null) continue;
      const nk = key(ni, nj, fy > 1.5 ? 1 : 0);
      if (closed.has(nk)) continue;
      let ok = free.get(nk);
      if (ok === undefined) { ok = hits(x, z, fy).every((c) => already.has(c)); free.set(nk, ok); }
      if (!ok) continue;
      const ng = g.get(k) + (di && dj ? 1.414 : 1);
      if (ng < (g.get(nk) ?? Infinity)) {
        g.set(nk, ng); came.set(nk, k); ys.set(nk, fy); pos.set(nk, [ni, nj, fy > 1.5 ? 1 : 0]);
        open.push({ k: nk, f: ng + Math.hypot(ti - ni, tj - nj) });
      }
    }
  }
  // si el destino está ocupado (un mueble), camina al punto libre más cercano
  if (bestH * CELL > 1.6 || bestK === sk) return null;
  const cells = [];
  for (let k = bestK; k !== sk; k = came.get(k)) { const [i, j] = pos.get(k); cells.push({ x: cxf(i), z: czf(j), y: ys.get(k) }); }
  cells.reverse();
  // suaviza: salta a la celda más lejana visible
  const out = [];
  let a = { x: walker.pos.x, z: walker.pos.z, y: walker.foot }, idx = 0;
  while (idx < cells.length) {
    let q = idx;
    while (q + 1 < cells.length && q - idx < 90 && clearLine(a, cells[q + 1])) q++;
    out.push(cells[q]); a = cells[q]; idx = q + 1;
  }
  return out;
}
function walkTo(x, z, y = walker.foot) {
  const p = findPath(x, z, y > 1.5 ? 1 : 0);
  walker.path = p && p.length ? p : null;
  walker.stuck = 0;
  return !!walker.path;
}
function eyeQuat(yaw, pitch) { return new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch, -yaw, 0, 'YXZ')); }

function placeWalker(r) {
  const [wx, wy, yd] = r.walk;
  const l = r.lv || 0;
  walker.pos.set(px(wx), 0, pz(wy));
  walker.foot = baseY(l);
  walker.eye = walker.foot + EYE;
  walker.yaw = yd * DEG;
  walker.pitch = -0.06;
  walker.path = null;
}
function enterWalk(r) {
  if (state.busy) return;
  r = r || M.rooms.find((x) => x.id === 'sala') || M.rooms[0];
  if (state.mode === 'maqueta') savedView = { pos: camera.position.clone(), target: controls.target.clone() };
  placeWalker(r);
  applyMode('recorrer');
  markChip(r.id);
  const toPos = new THREE.Vector3(walker.pos.x, walker.eye, walker.pos.z);
  const q0 = camera.quaternion.clone(), q1 = eyeQuat(walker.yaw, walker.pitch);
  const p0 = camera.position.clone(), f0 = camera.fov;
  state.busy = true;
  tween = {
    t: 0, dur: 1.4,
    update: (k) => {
      camera.position.lerpVectors(p0, toPos, k);
      camera.position.y += Math.sin(k * Math.PI) * 1.5;
      camera.quaternion.slerpQuaternions(q0, q1, k);
      camera.fov = f0 + (70 - f0) * k; camera.updateProjectionMatrix();
    },
    onDone: () => { state.busy = false; },
  };
}
function teleport(r) {
  placeWalker(r);
  markChip(r.id);
  fade();
}
function fade() {
  const el = document.createElement('div');
  el.style.cssText = 'position:fixed;inset:0;background:#0b130e;z-index:25;pointer-events:none;opacity:.85;transition:opacity .5s';
  document.body.appendChild(el);
  requestAnimationFrame(() => requestAnimationFrame(() => { el.style.opacity = '0'; }));
  setTimeout(() => el.remove(), 600);
}
function exitWalk() {
  if (state.busy) return;
  applyMode('maqueta');
  const back = savedView || overviewPose();
  const p0 = camera.position.clone(), f0 = camera.fov;
  state.busy = true;
  controls.target.copy(back.target);
  const q0 = camera.quaternion.clone();
  const tmp = new THREE.Object3D(); tmp.position.copy(back.pos); tmp.lookAt(back.target);
  const q1 = tmp.quaternion.clone();
  tween = {
    t: 0, dur: 1.2,
    update: (k) => {
      camera.position.lerpVectors(p0, back.pos, k);
      camera.quaternion.slerpQuaternions(q0, q1, k);
      camera.fov = f0 + (40 - f0) * k; camera.updateProjectionMatrix();
    },
    onDone: () => { state.busy = false; controls.update(); },
  };
}
function applyMode(m) {
  state.mode = m;
  document.body.classList.toggle('mode-recorrer', m === 'recorrer');
  document.body.classList.toggle('mode-maqueta', m === 'maqueta');
  for (const b of document.querySelectorAll('.i-mode button')) b.classList.toggle('on', b.dataset.v === m);
  const walking = m === 'recorrer';
  controls.enabled = !walking;
  ceilGroup.visible = walking;
  if (towerGroup) towerGroup.visible = walking;
  envGroup.visible = walking;
  plinthGroup.visible = !walking;
  skyMesh.visible = walking;
  scene.background = walking ? null : STUDIO;
  scene.fog = walking ? FOG : null;
  lv[1].visible = walking || state.level === 1;
  if (walking) { for (const w of extWalls) for (const p of w.meshes) p.visible = true; card.classList.add('hidden'); MAT.highlight.opacity = 0; }
  else if (state.room) card.classList.remove('hidden');
  $('.i-levels').classList.toggle('hidden', !M.levelH || walking);
  setHint();
}
function setHint() {
  const h = $('#hint');
  if (state.mode === 'recorrer') h.textContent = TOUCH ? 'Arrastra para mirar · toca el piso para caminar · usa el control para moverte' : 'Arrastra para mirar · clic en el piso para caminar · WASD o flechas';
  else h.textContent = TOUCH ? 'Arrastra para girar · pellizca para acercar · toca un espacio' : 'Arrastra para girar · rueda para acercar · clic en un espacio';
  h.style.opacity = 1;
  clearTimeout(setHint.t);
  setHint.t = setTimeout(() => { h.style.opacity = 0; }, 6000);
}

// ---------------------------------------------------------------- entrada
const keys = new Set();
addEventListener('keydown', (e) => {
  if (e.target.closest && e.target.closest('input,textarea')) return;
  if (!$('#lightbox').classList.contains('hidden')) {
    if (e.key === 'Escape') closeLightbox();
    if (e.key === 'ArrowRight') stepLightbox(1);
    if (e.key === 'ArrowLeft') stepLightbox(-1);
    return;
  }
  if (e.key === 'Escape') { if (state.mode === 'recorrer') exitWalk(); else if (state.room) closeCard(); return; }
  keys.add(e.key.toLowerCase());
  if (state.mode === 'recorrer' && e.key.startsWith('Arrow')) e.preventDefault();
});
addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
addEventListener('blur', () => keys.clear());

const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
let down = null;
canvas.addEventListener('pointerdown', (e) => {
  down = { x: e.clientX, y: e.clientY, t: performance.now(), lx: e.clientX, ly: e.clientY, id: e.pointerId };
  if (state.mode === 'recorrer') canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointermove', (e) => {
  if (!down || e.pointerId !== down.id) return;
  if (state.mode === 'recorrer' && !state.busy) {
    const dx = e.clientX - down.lx, dy = e.clientY - down.ly;
    walker.yaw -= dx * (TOUCH ? 0.006 : 0.0042);
    walker.pitch = THREE.MathUtils.clamp(walker.pitch + dy * (TOUCH ? 0.005 : 0.0035), -1.1, 1.0);
  }
  down.lx = e.clientX; down.ly = e.clientY;
});
canvas.addEventListener('pointerup', (e) => {
  if (!down || e.pointerId !== down.id) return;
  const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y), dt = performance.now() - down.t;
  down = null;
  if (moved < 7 && dt < 450) tap(e.clientX, e.clientY);
});
canvas.addEventListener('pointercancel', () => { down = null; });

function pick(x, y) {
  ndc.set((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const hit = ray.intersectObjects(world.children, true).find((h) => h.object.visible && h.object.material !== MAT.glass && h.object !== highlight && isVisible(h.object));
  return hit || null;
}
function isVisible(o) { while (o) { if (!o.visible) return false; o = o.parent; } return true; }

function tap(x, y) {
  if (state.busy) return;
  const hit = pick(x, y);
  if (!hit) return;
  if (state.mode === 'recorrer') {
    if (!hit.object.userData.floor) return;
    if (walkTo(hit.point.x, hit.point.z, hit.point.y)) showRipple(hit.point);
    return;
  }
  // maqueta: elegir el espacio bajo el puntero
  const p = hit.point;
  const lHit = hit.object.userData.floor ? hit.object.userData.floor.l : (p.y > (M.levelH || 99) - 0.3 ? 1 : 0);
  const r = M.rooms.find((r) => (r.lv || 0) === lHit && p.x >= px(r.r[0]) && p.x <= px(r.r[2]) && p.z >= pz(r.r[1]) && p.z <= pz(r.r[3]));
  if (r) selectRoom(r);
}
let ripple = null;
function showRipple(p) {
  if (!ripple) {
    ripple = new THREE.Mesh(new THREE.RingGeometry(0.16, 0.22, 40), new THREE.MeshBasicMaterial({ color: 0xc9a86a, transparent: true, depthWrite: false }));
    ripple.rotation.x = -Math.PI / 2; ripple.renderOrder = 4;
    scene.add(ripple);
  }
  ripple.position.set(p.x, p.y + 0.02, p.z);
  ripple.userData.t = 0;
  ripple.visible = true;
}

// joystick táctil
const joy = { x: 0, y: 0, id: null };
{
  const el = $('#iJoy'), knob = el.querySelector('i');
  const set = (e) => {
    const r = el.getBoundingClientRect();
    let dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
    const m = Math.hypot(dx, dy), lim = r.width / 2 - 12;
    if (m > lim) { dx *= lim / m; dy *= lim / m; }
    knob.style.transform = `translate(${dx}px,${dy}px)`;
    joy.x = dx / lim; joy.y = dy / lim;
  };
  el.addEventListener('pointerdown', (e) => { joy.id = e.pointerId; el.setPointerCapture(e.pointerId); set(e); e.preventDefault(); });
  el.addEventListener('pointermove', (e) => { if (e.pointerId === joy.id) set(e); });
  const end = (e) => { if (e.pointerId !== joy.id) return; joy.id = null; joy.x = joy.y = 0; knob.style.transform = ''; };
  el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
}

// ---------------------------------------------------------------- bucle
const clock = new THREE.Clock();
let hlT = 0;
const _p = new THREE.Vector3();
function updateWalk(dt) {
  let f = 0, s = 0;
  if (keys.has('w') || keys.has('arrowup')) f += 1;
  if (keys.has('s') || keys.has('arrowdown')) f -= 1;
  if (keys.has('d')) s += 1;
  if (keys.has('a')) s -= 1;
  if (keys.has('arrowleft') || keys.has('q')) walker.yaw -= 1.8 * dt;
  if (keys.has('arrowright') || keys.has('e')) walker.yaw += 1.8 * dt;
  if (joy.id !== null) { f -= joy.y; s += joy.x; }
  const speed = keys.has('shift') ? 3 : 1.7;
  const fx = Math.sin(walker.yaw), fz = -Math.cos(walker.yaw);
  if (f || s) {
    walker.path = null;
    const m = Math.min(1, Math.hypot(f, s));
    const n = Math.hypot(f, s) || 1;
    const dx = ((f * fx + s * -fz) / n) * m * speed * dt, dz = ((f * fz + s * fx) / n) * m * speed * dt;
    tryMove(dx, dz);
  } else if (walker.path) {
    const wp = walker.path[0];
    const dx = wp.x - walker.pos.x, dz = wp.z - walker.pos.z, dist = Math.hypot(dx, dz);
    if (dist < 0.06) { walker.path.shift(); if (!walker.path.length) walker.path = null; }
    else {
      const st = Math.min(dist, speed * dt);
      const bx = walker.pos.x, bz = walker.pos.z;
      tryMove((dx / dist) * st, (dz / dist) * st);
      if (Math.hypot(walker.pos.x - bx, walker.pos.z - bz) < st * 0.3) { walker.stuck += dt; if (walker.stuck > 0.6) walker.path = null; }
      else walker.stuck = 0;
      const last = walker.path && walker.path[walker.path.length - 1];
      if (last && Math.hypot(last.x - walker.pos.x, last.z - walker.pos.z) > 0.7) {
        const want = Math.atan2(dx, -dz);
        let dd = want - walker.yaw; dd = Math.atan2(Math.sin(dd), Math.cos(dd));
        walker.yaw += dd * Math.min(1, dt * 2.4);
      }
    }
  }
  walker.eye += (walker.foot + EYE - walker.eye) * Math.min(1, dt * 10);
  camera.position.set(walker.pos.x, walker.eye, walker.pos.z);
  camera.quaternion.copy(eyeQuat(walker.yaw, walker.pitch));
  // chip del espacio actual
  const l = walker.foot > 1.5 ? 1 : 0;
  const cur = M.rooms.find((r) => (r.lv || 0) === l && walker.pos.x >= px(r.r[0]) && walker.pos.x <= px(r.r[2]) && walker.pos.z >= pz(r.r[1]) && walker.pos.z <= pz(r.r[3]));
  if (cur && cur.id !== updateWalk.cur) { updateWalk.cur = cur.id; markChip(cur.id); }
}
function updateMaqueta() {
  // muros exteriores del lado de la cámara se ocultan (corte de maqueta)
  for (const w of extWalls) {
    _p.copy(camera.position).sub(w.c);
    const vis = _p.dot(w.n) < 0.3;
    for (const p of w.meshes) p.visible = vis;
  }
  // etiquetas
  const showL1Cover = !M.levelH || state.level === 0;
  for (const r of roomEls) {
    const l = r.room.lv || 0;
    let ok = !(l === 1 && !lv[1].visible) && !(l === 0 && r.room.cover && !showL1Cover);
    _p.copy(r.pos).project(camera);
    if (_p.z > 1) ok = false;
    r.el.classList.toggle('hide', !ok);
    if (ok) r.el.style.transform = `translate(-50%,-50%) translate(${((_p.x + 1) / 2) * innerWidth}px,${((1 - _p.y) / 2) * innerHeight}px)`;
  }
}

function step(dt, quiet = false) {
  if (tween) {
    tween.t += dt / tween.dur;
    const k = ease(Math.min(1, tween.t));
    tween.update(k);
    if (tween.t >= 1) { const t = tween; tween = null; t.onDone && t.onDone(); }
  } else if (state.mode === 'maqueta') controls.update();
  if (state.mode === 'recorrer' && !state.busy) updateWalk(dt);
  if (state.mode === 'maqueta') updateMaqueta();
  if (state.room && state.mode === 'maqueta') { hlT += dt; MAT.highlight.opacity = 0.16 + Math.sin(hlT * 2.4) * 0.07; }
  if (ripple && ripple.visible) {
    ripple.userData.t += dt;
    const t = ripple.userData.t;
    ripple.scale.setScalar(1 + t * 1.5);
    ripple.material.opacity = Math.max(0, 1 - t * 1.6);
    if (t > 0.7) ripple.visible = false;
  }
  if (!quiet) render();
}
let composer = null;
function render() { if (composer) composer.render(); else renderer.render(scene, camera); }
function loop() {
  const dt = Math.min(clock.getDelta(), 0.05);
  step(dt);
  requestAnimationFrame(loop);
}

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  if (composer) composer.setSize(innerWidth, innerHeight);
  if (state.mode === 'maqueta' && !state.room && !tween) goOverview(false);
});

// sombreado de contacto (GTAO) solo en equipos de escritorio
async function setupPost() {
  if (LOWEND || params.get('ao') === '0') return;
  try {
    const [{ EffectComposer }, { RenderPass }, { GTAOPass }, { OutputPass }] = await Promise.all([
      import('three/addons/postprocessing/EffectComposer.js'),
      import('three/addons/postprocessing/RenderPass.js'),
      import('three/addons/postprocessing/GTAOPass.js'),
      import('three/addons/postprocessing/OutputPass.js'),
    ]);
    const c = new EffectComposer(renderer);
    c.addPass(new RenderPass(scene, camera));
    const ao = new GTAOPass(scene, camera, innerWidth, innerHeight);
    ao.updateGtaoMaterial({ radius: 0.45, distanceExponent: 1.6, thickness: 1.2, scale: 1.1, samples: 16 });
    ao.blendIntensity = 0.85;
    const orig = ao.render.bind(ao);
    ao.render = (...args) => {
      const sky = [];
      for (const g of glassMeshes) { sky.push(g.visible); g.visible = false; }
      orig(...args);
      glassMeshes.forEach((g, i) => { g.visible = sky[i]; });
    };
    c.addPass(ao);
    c.addPass(new OutputPass());
    composer = c;
  } catch (err) {
    console.warn('Sin oclusión ambiental:', err);
  }
}

// ---------------------------------------------------------------- galería
let lbI = 0;
function openLightbox(i) { lbI = i; showLb(); $('#lightbox').classList.remove('hidden'); }
function closeLightbox() { $('#lightbox').classList.add('hidden'); }
function stepLightbox(d) { lbI = (lbI + d + M.renders.length) % M.renders.length; showLb(); }
function showLb() { const r = M.renders[lbI]; $('#lbImg').src = r.src; $('#lbImg').alt = r.cap; $('#lbCap').textContent = `${r.cap} · Render del desarrollador`; }
$('#lbClose').onclick = closeLightbox;
$('#lbPrev').onclick = () => stepLightbox(-1);
$('#lbNext').onclick = () => stepLightbox(1);
$('#lightbox').addEventListener('click', (e) => { if (e.target.id === 'lightbox') closeLightbox(); });
$('#btnRenders').onclick = () => openLightbox(0);

for (const b of document.querySelectorAll('.i-tabs button')) b.addEventListener('click', () => { if (b.dataset.m !== state.model) setModel(b.dataset.m); });
for (const b of document.querySelectorAll('.i-mode button')) b.addEventListener('click', () => {
  if (b.dataset.v === state.mode) return;
  if (b.dataset.v === 'recorrer') enterWalk(state.room); else exitWalk();
});
for (const b of document.querySelectorAll('.i-levels button')) b.addEventListener('click', () => setLevel(+b.dataset.l));

// ---------------------------------------------------------------- arranque
$('#loaderBar').style.width = '40%';
setModel(params.get('m') || 'depa', { instant: true });
const r0 = params.get('r') && M.rooms.find((r) => r.id === params.get('r'));
if (params.get('v') === 'recorrer') { savedView = overviewPose(); enterWalk(r0 || null); tween && (tween.t = 1); }
else if (r0) selectRoom(r0);
setupPost().finally(() => {
  $('#loaderBar').style.width = '100%';
  render();
  setTimeout(() => { $('#loading').style.opacity = 0; setTimeout(() => $('#loading').remove(), 600); }, 150);
  clock.getDelta();
  requestAnimationFrame(loop);
});

window.__int = { step: (n = 1, dt = 1 / 30, quiet = false) => { for (let i = 0; i < n; i++) step(dt, quiet && i < n - 1); }, setModel, selectRoom, enterWalk, walkTo, dbg: () => ({ center, size, standY, hits }), exitWalk, setLevel, camera, walker, state, get M() { return M; }, colliders: () => colliders };
