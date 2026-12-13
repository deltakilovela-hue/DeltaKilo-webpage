import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  UNITS, HOTSPOTS, MISSIONS, ZONES, FACADE_PX, STATUS_LABEL, STATUS_COLOR,
  fmtMXN, unitTitle, unitSub, unitWa, WA_GENERAL, WA_VISITA, AS_OF,
} from './data.js';

/* =========================================================================
   Utilidades
   ========================================================================= */
const $ = (s) => document.querySelector(s);
const isTouch = matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 1 && innerWidth < 1100;
function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const rand = mulberry32(20261211);
const R = (a, b) => a + (b - a) * rand();
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const smooth = (e0, e1, x) => { const t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;
const V3 = THREE.Vector3;
const col = (hex) => new THREE.Color(hex);
const angLerp = (a, b, t) => { let d = ((b - a + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI; return a + d * t; };

/* =========================================================================
   Render básico
   ========================================================================= */
const canvas = $('#scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, isTouch ? 1.5 : 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
const FOG = col(0xead2bb);
scene.fog = new THREE.Fog(FOG, 140, 900);
const camera = new THREE.PerspectiveCamera(58, innerWidth / innerHeight, 0.1, 2000);

const SUN_DIR = new V3(-0.62, 0.36, 0.70).normalize();
const hemi = new THREE.HemisphereLight(0xd6e4ff, 0x7a6a4a, 1.55);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffd4a3, 2.35);
sun.castShadow = true;
sun.shadow.mapSize.set(isTouch ? 1024 : 2048, isTouch ? 1024 : 2048);
const SC = 48;
Object.assign(sun.shadow.camera, { left: -SC, right: SC, top: SC, bottom: -SC, near: 1, far: 260 });
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.03;
sun.shadow.camera.updateProjectionMatrix();
scene.add(sun, sun.target);

/* =========================================================================
   Cielo atardecer con nubes
   ========================================================================= */
const skyUniforms = { sunDir: { value: SUN_DIR }, uTime: { value: 0 } };
const sky = new THREE.Mesh(
  new THREE.SphereGeometry(1500, 48, 24),
  new THREE.ShaderMaterial({
    uniforms: skyUniforms, side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false,
    vertexShader: `varying vec3 vDir; void main(){ vDir = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position,1.); gl_Position = p.xyww; }`,
    fragmentShader: `
      varying vec3 vDir; uniform vec3 sunDir; uniform float uTime;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
      float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
      float fbm(vec2 p){ float v=0., a=.5; for(int i=0;i<5;i++){ v+=a*noise(p); p*=2.03; a*=.5; } return v; }
      void main(){
        vec3 d = normalize(vDir); float h = d.y;
        vec3 zen = vec3(.30,.50,.80), mid = vec3(.62,.74,.90), hor = vec3(1.,.80,.62);
        vec3 c = mix(hor, mid, smoothstep(0.,.22,h)); c = mix(c, zen, smoothstep(.22,.85,h));
        if(h < 0.) c = mix(hor, vec3(.86,.72,.58), clamp(-h*5.,0.,1.));
        float sd = max(dot(d, sunDir), 0.);
        c += vec3(1.,.62,.32)*pow(sd,6.)*.42 + vec3(1.,.82,.55)*pow(sd,48.)*.7 + vec3(1.,.96,.85)*smoothstep(.9992,.9996,sd)*1.6;
        if(h > 0.){
          vec2 uv = d.xz/(h+.15)*1.1 + vec2(uTime*.006, uTime*.002);
          float n = fbm(uv*1.4);
          float cl = smoothstep(.52,.82,n) * smoothstep(0.,.18,h);
          vec3 cc = mix(vec3(1.,.83,.70), vec3(1.,.97,.93), smoothstep(.0,.6,h));
          cc = mix(cc, vec3(1.,.70,.48), pow(sd,3.)*.7);
          c = mix(c, cc, cl*.85);
        }
        gl_FragColor = vec4(c, 1.);
      }`,
  }),
);
sky.renderOrder = -1;
scene.add(sky);

/* =========================================================================
   Carga de texturas
   ========================================================================= */
const manager = new THREE.LoadingManager();
const texLoader = new THREE.TextureLoader(manager);
const loadTex = (url) => { const t = texLoader.load(url); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
const facadeTex = loadTex('assets/tex-fachada.jpg');
const pergolaTex = loadTex('assets/tex-pergola.png');
const logoTex = loadTex('assets/logo-horizontal.png');
const emblemTex = loadTex('assets/emblema.png');

function canvasTex(w, h, draw, { repeat = false, srgb = true } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}
function speckle(g, w, h, n, colors, size = [1, 3]) {
  for (let i = 0; i < n; i++) { g.fillStyle = colors[(rand() * colors.length) | 0]; const s = R(size[0], size[1]); g.fillRect(rand() * w, rand() * h, s, s); }
}

/* Materiales base */
const std = (hex, rough = 0.85, extra = {}) => new THREE.MeshStandardMaterial({ color: hex, roughness: rough, ...extra });
const M = {
  stucco: std(0xe6dac6, 0.92), stone: std(0xe9e0d0, 0.85), wood: std(0x9a6a3f, 0.7), woodDark: std(0x6e4a2b, 0.75),
  cushion: std(0xf3ece0, 0.95), metal: std(0x2b2a27, 0.5, { metalness: 0.4 }), white: std(0xf5f3ee, 0.5),
  dark: std(0x1d201e, 0.6), glass: std(0x4c5d63, 0.15, { metalness: 0.5, transparent: true, opacity: 0.55 }),
  bronze: std(0x5b4630, 0.5, { metalness: 0.5 }), lamp: new THREE.MeshStandardMaterial({ color: 0xffe2b0, emissive: 0xffc77a, emissiveIntensity: 2.2 }),
  mulch: std(0x8d5f3c, 1), rubber: std(0x18191a, 0.9),
};

const pavers = canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#d8c7a7'; g.fillRect(0, 0, w, h);
  speckle(g, w, h, 2500, ['rgba(120,95,60,.10)', 'rgba(255,255,255,.12)']);
  g.strokeStyle = 'rgba(110,90,60,.35)'; g.lineWidth = 2;
  for (let r = 0; r < 4; r++) { const y = r * 64; g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke();
    for (let c = 0; c < 3; c++) { const x = (c * 128 + (r % 2) * 64) % w; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 64); g.stroke(); } }
}, { repeat: true });
const greyPavers = canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#9b958b'; g.fillRect(0, 0, w, h);
  speckle(g, w, h, 3000, ['rgba(40,40,40,.12)', 'rgba(255,255,255,.10)']);
  g.strokeStyle = 'rgba(50,48,45,.4)'; g.lineWidth = 2;
  for (let r = 0; r < 8; r++) { const y = r * 32; g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke();
    for (let c = 0; c < 4; c++) { const x = (c * 64 + (r % 2) * 32) % w; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 32); g.stroke(); } }
}, { repeat: true });
const woodSlats = canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#5a3c22'; g.fillRect(0, 0, w, h);
  for (let x = 0; x < w; x += 16) { const k = R(-12, 12); g.fillStyle = `rgb(${150 + k},${102 + k},${62 + k})`; g.fillRect(x + 2, 0, 12, h);
    g.fillStyle = 'rgba(70,40,20,.25)'; for (let y = 0; y < h; y += 6) g.fillRect(x + 2 + rand() * 10, y, 1, R(3, 12)); }
}, { repeat: true });

/* =========================================================================
   Terreno: lote plano + campo de golf ondulado
   ========================================================================= */
/* Distribución según las vistas aéreas del cliente (1-7 y 3-4):
   bloque alto de 5 niveles al fondo (fachada hacia el golf), dos alas bajas que salen hacia el frente
   con el jardín central entre ellas, y al frente la alberca curva de borde infinito sobre el talud del golf. */
const BZ = -20;                                              // fachada del bloque principal
const POOL = { x: -4, z: 29, rx: 9.5, rz: 10, back: 3.5 };   // alberca: frente curvo (z > POOL.z) hacia el golf
const DROP = 2.4;                                            // el campo de golf queda abajo del desarrollo
/* Entorno según la vista satelital (Google Maps, dic 2026). El desarrollo mira al suroeste:
   −z = noreste (C. del Flamenco y Av. del Delfín), +z = suroeste (campo de golf),
   −x = noroeste (Green Drive), +x = sureste (edificio largo y Mazatlán International Center). */
const GREEN = { x: 4, z: 196, r: 13 };   // hoyo 1: sale junto a Green Drive y termina frente al desarrollo
const TEE = { x: -128, z: -4 };
const FAIRWAY = [[-128, -4], [-112, 40], [-86, 86], [-50, 136], [-14, 176], [4, 196]];
const CARTPATH = [[27, 44], [22, 62], [2, 82], [-30, 100], [-40, 130], [-14, 160], [16, 186], [24, 206]];
const CARTPATH2 = [[27, 44], [60, 58], [120, 48], [168, 24], [232, 6]];
const HOLE2 = { tee: { x: 172, z: -8 }, green: { x: 300, z: 104, r: 14 }, fairway: [[172, -8], [205, 20], [245, 52], [282, 86], [300, 104]] };
const FAR_FAIRWAYS = [[[-390, 160], [-300, 236], [-200, 336], [-96, 428], [-20, 470]], [[410, -50], [462, 4], [520, 64]]];
const BUNKERS = [[30, 169, 7, 4, 0.5], [-18, 208, 6, 3.5, -0.3], [-100, 62, 8, 4, 1.1], [-58, 122, 6, 3.5, 0.9],
  [229, 75, 8, 4, 0.7], [314, 90, 6, 3.5, -0.4], [-250, 292, 7, 4, 0.6], [-120, 410, 6, 3.5, 0.2]];
const FLAMENCO_Z = -77;                                            // C. del Flamenco, detrás del acceso
const WEST_ST = [[-250, 62], [-186, 126], [-81, 233], [30, 333], [130, 425]];   // fraccionamiento al poniente del golf
const DELFIN = [[-520, -196], [920, -240]];                         // Av. del Delfín (dos cuerpos con camellón)
const MIC = { x: 249, z: -458, w: 220, d: 120, h: 26 };            // Mazatlán International Center
const MIC_PLAZA = { x: 305, z: -333, r: 50 };
const FAR_Y = -0.6 - DROP, FAR_GROUND = FAR_Y - 0.2;               // nivel del suelo lejano

function golfNoise(x, z) { return 1.8 * Math.sin(x * 0.031 + 1.3) * Math.cos(z * 0.026 + 0.4) + 0.8 * Math.sin(x * 0.067 + z * 0.043 + 2) + 0.45 * Math.cos(z * 0.085 - x * 0.031); }
// Talud hacia el golf: frente a la alberca empieza justo después del borde infinito
function dropAt(x, z) { const z0 = 44 - 3.2 * (1 - smooth(8.5, 12.5, Math.abs(x - POOL.x))); return DROP * smooth(z0, z0 + 4.5, z); }
function rawH(x, z) {
  const dx = Math.max((z < 36 ? -92 : -60) - x, 0, x - 60), dz = Math.max(-72 - z, 0, z - 46);   // al poniente sigue plano: vecinos
  return (golfNoise(x, z) + 1.0) * smooth(0, 26, Math.hypot(dx, dz)) - dropAt(x, z);
}
const GREEN_H = rawH(GREEN.x, GREEN.z);
function heightAt(x, z) {
  let h = rawH(x, z);
  h = lerp(0, h, smooth(7, 22, Math.abs(z - FLAMENCO_Z)));                 // C. del Flamenco al nivel del acceso
  h = lerp(-2.6, h, smooth(26, 44, distToPath(x, z, WEST_ST)));            // calle y lotes del fraccionamiento poniente
  const gd = Math.hypot(x - GREEN.x, z - GREEN.z);
  h = lerp(GREEN_H, h, smooth(GREEN.r, GREEN.r + 12, gd));
  const e = Math.max(Math.abs(x), Math.abs(z - 45)) / 200;                 // el borde baja al suelo lejano
  return Math.max(FAR_Y, lerp(h, FAR_Y, smooth(0.8, 0.98, e)));
}
const groundY = (x, z) => (Math.abs(x) < 199 && Math.abs(z - 45) < 199 ? heightAt(x, z) : FAR_GROUND);
// Alberca en "D": parte trasera recta y frente semielíptico
function inPool(x, z, m = 0) {
  if (z < POOL.z) return Math.abs(x - POOL.x) < POOL.rx + m && z > POOL.z - POOL.back - m;
  return ((x - POOL.x) / (POOL.rx + m)) ** 2 + ((z - POOL.z) / (POOL.rz + m)) ** 2 < 1;
}
const PN = 48;
function poolPts(m = 0) {
  const pts = [[POOL.x + POOL.rx + m, POOL.z - POOL.back - m]];
  for (let i = 0; i <= PN; i++) { const a = (i / PN) * Math.PI; pts.push([POOL.x + (POOL.rx + m) * Math.cos(a), POOL.z + (POOL.rz + m) * Math.sin(a)]); }
  pts.push([POOL.x - POOL.rx - m, POOL.z - POOL.back - m]);
  return pts;
}
const arcA = (i) => ((i - 1) / PN) * Math.PI;
// tramos del frente curvo que llevan borde infinito (el resto lleva coronamiento de piedra)
const isFront = (i, j) => j === i + 1 && i >= 1 && j <= PN + 1 && arcA(i) >= 0.4 - 1e-6 && arcA(j) <= Math.PI - 0.4 + 1e-6;
const poolArc = (t, m) => [POOL.x + (POOL.rx + m) * Math.cos(t), POOL.z + (POOL.rz + m) * Math.sin(t)];
function meshH(x, z) { return inPool(x, z, z > POOL.z ? 1.6 : 2.2) ? -1.8 : heightAt(x, z); }

// Mapa pintado (también es la base del minimapa)
const TPX = 2048 / 400;
const tx = (x) => (x + 200) * TPX, tz = (z) => (z + 155) * TPX;
function layer(main, shape, base, stripe, stripeW, angle) {
  const c = document.createElement('canvas'); c.width = c.height = 2048; const g = c.getContext('2d');
  g.fillStyle = base; g.strokeStyle = base; shape(g);
  g.globalCompositeOperation = 'source-atop';
  g.save(); g.translate(1024, 1024); g.rotate(angle); g.fillStyle = stripe;
  for (let i = -1600; i < 1600; i += stripeW * 2) g.fillRect(i, -1600, stripeW, 3200);
  g.restore();
  main.drawImage(c, 0, 0);
}
// Casas del fraccionamiento poniente: lotes a ambos lados de la calle, algunos todavía baldíos
const WEST_HOUSES = [];
{
  const rr = mulberry32(4242);
  for (let i = 0; i < WEST_ST.length - 1; i++) {
    const [ax, az] = WEST_ST[i], [bx, bz] = WEST_ST[i + 1], L = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / L, uz = (bz - az) / L;
    for (let t = 10; t < L - 6; t += 19) for (const side of [-1, 1]) {
      if (rr() < 0.28) continue;
      const x = ax + ux * t - uz * side * 16, z = az + uz * t + ux * side * 16;
      WEST_HOUSES.push({ x, z, rot: Math.atan2(uz * side, -ux * side), w: 10 + rr() * 3, d: 11 + rr() * 3, v: (rr() * 4) | 0, pool: rr() < 0.45, k: rr() });
    }
  }
}
function stripes(g, size, shape, base, stripe, w, angle) {
  const c = document.createElement('canvas'); c.width = c.height = size; const k = c.getContext('2d');
  k.fillStyle = base; k.strokeStyle = base; shape(k);
  k.globalCompositeOperation = 'source-atop';
  k.save(); k.translate(size / 2, size / 2); k.rotate(angle); k.fillStyle = stripe;
  for (let i = -size; i < size; i += w * 2) k.fillRect(i, -size, w, size * 2);
  k.restore(); g.drawImage(c, 0, 0);
}
// Mismo dibujo para el terreno cercano y el suelo lejano: X/Z pasan de metros a píxeles, S = píxeles por metro
function paintWorld(g, X, Z, S, size) {
  const path = (k, pts) => { k.beginPath(); pts.forEach(([x, z], i) => (i ? k.lineTo(X(x), Z(z)) : k.moveTo(X(x), Z(z)))); };
  const stroke = (k, pts, w) => { k.lineWidth = w * S; k.lineCap = 'round'; k.lineJoin = 'round'; path(k, pts); k.stroke(); };
  const ell = (k, x, z, a, b, r) => { k.beginPath(); k.ellipse(X(x), Z(z), a * S, b * S, r, 0, 7); k.fill(); };
  const quad = (x, z, w, d, r, c) => { g.save(); g.translate(X(x), Z(z)); g.rotate(-r); g.fillStyle = c; g.fillRect(-w / 2 * S, -d / 2 * S, w * S, d * S); g.restore(); };
  g.fillStyle = '#58783a'; g.fillRect(0, 0, size, size);
  // manchones de pasto seco y de matorral, como en la imagen satelital
  const rr = mulberry32(77);
  for (let i = 0; i < 300; i++) {
    const x = -700 + rr() * 1600, z = -900 + rr() * 1600, dry = rr() < 0.5;
    for (let k = 0; k < 7; k++) { const a = 5 + rr() * 16;
      g.fillStyle = dry ? 'rgba(160,142,96,.16)' : 'rgba(58,86,36,.2)'; ell(g, x + (rr() - 0.5) * 50, z + (rr() - 0.5) * 50, a, a * (0.5 + rr() * 0.5), rr() * 3); }
  }
  // campo de golf: rough, fairways con franjas de corte, tees, greens, bunkers y camino de carritos
  const fws = [FAIRWAY, HOLE2.fairway, ...FAR_FAIRWAYS];
  g.strokeStyle = '#5f893b'; for (const fw of fws) stroke(g, fw, 74);
  for (const fw of fws) stripes(g, size, (k) => stroke(k, fw, 34), '#6ea842', '#79b24c', 5 * S, 0.6);
  for (const t of [TEE, HOLE2.tee]) stripes(g, size, (k) => { k.beginPath(); k.arc(X(t.x), Z(t.z), 6 * S, 0, 7); k.fill(); }, '#80b955', '#89c05c', 1.2 * S, 0);
  for (const gr of [GREEN, HOLE2.green]) stripes(g, size, (k) => ell(k, gr.x, gr.z, gr.r, gr.r * 0.85, 0.3), '#86c157', '#90c960', 1.4 * S, 0.9);
  g.fillStyle = '#e6d6a8'; g.strokeStyle = 'rgba(120,100,60,.5)'; g.lineWidth = Math.max(1, 0.5 * S);
  for (const [x, z, a, b2, r] of BUNKERS) { ell(g, x, z, a, b2, r); g.stroke(); }
  g.strokeStyle = '#cdc5b0'; stroke(g, CARTPATH, 2.6); stroke(g, CARTPATH2, 2.6);
  // calles con banqueta
  const road = (pts, w) => { g.strokeStyle = '#cdc6b6'; stroke(g, pts, w + 4); g.strokeStyle = '#6d6a64'; stroke(g, pts, w); };
  road([[-700, FLAMENCO_Z], [900, FLAMENCO_Z]], 8);
  road(WEST_ST, 9);
  g.strokeStyle = '#cdc6b6'; stroke(g, DELFIN, 34); g.strokeStyle = '#66635d'; stroke(g, DELFIN, 30); g.strokeStyle = '#6f8f4a'; stroke(g, DELFIN, 7);
  road([[MIC_PLAZA.x - 20, -228], [MIC_PLAZA.x - 30, MIC.z + 70]], 12);
  // lotes del fraccionamiento: cochera al frente y jardín atrás
  for (const h of WEST_HOUSES) {
    quad(h.x, h.z, h.w + 6, h.d + 12, h.rot, 'rgba(118,148,74,.9)');
    const fx = Math.sin(h.rot), fz = Math.cos(h.rot);
    quad(h.x + fx * (h.d / 2 + 3), h.z + fz * (h.d / 2 + 3), 4, 6, h.rot, '#c9c2b4');
  }
  // Mazatlán International Center: explanada circular y estacionamientos
  g.fillStyle = '#d9cba6'; ell(g, MIC_PLAZA.x, MIC_PLAZA.z, MIC_PLAZA.r, MIC_PLAZA.r, 0);
  g.fillStyle = '#c7b88f'; ell(g, MIC_PLAZA.x, MIC_PLAZA.z, MIC_PLAZA.r * 0.55, MIC_PLAZA.r * 0.55, 0);
  quad(MIC.x - 60, MIC.z + 95, 150, 60, 0.03, '#8f8b83'); quad(MIC.x + 160, MIC.z - 20, 90, 170, 0.03, '#8f8b83');
  quad(MIC.x, MIC.z, MIC.w + 16, MIC.d + 16, 0.03, '#b9b4aa');
  quad(230, -148, 50, 36, 0, '#a39d92');                                   // explanada del edificio junto a la avenida
  quad(317, 13, 80, 56, 0.72, '#a8a092');                                  // obra al sur
}
const terrainCanvas = document.createElement('canvas'); terrainCanvas.width = terrainCanvas.height = 2048;
{
  const g = terrainCanvas.getContext('2d');
  paintWorld(g, tx, tz, TPX, 2048);
  layer(g, (c) => c.fillRect(tx(-60), tz(-72), 120 * TPX, 118 * TPX), '#6a9e45', '#74a84d', 4 * TPX, 0);
  speckle(g, 2048, 2048, 40000, ['rgba(30,60,20,.14)', 'rgba(130,170,80,.12)', 'rgba(255,255,255,.04)'], [1, 3]);
}
const terrainTex = new THREE.CanvasTexture(terrainCanvas);
terrainTex.colorSpace = THREE.SRGBColorSpace; terrainTex.anisotropy = 8;
const detailTex = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); speckle(g, w, h, 9000, ['#5a5a5a', '#a8a8a8', '#707070', '#949494'], [1, 3]); }, { repeat: true, srgb: false });
{
  const geo = new THREE.PlaneGeometry(400, 400, 220, 220);
  geo.rotateX(-Math.PI / 2); geo.translate(0, 0, 45);
  const p = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, meshH(x, z)); uv.setXY(i, (x + 200) / 400, 1 - (z + 155) / 400); }
  geo.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ map: terrainTex, roughness: 0.95 });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.detail = { value: detailTex };
    sh.fragmentShader = 'uniform sampler2D detail;\n' + sh.fragmentShader.replace('#include <map_fragment>',
      '#include <map_fragment>\n diffuseColor.rgb *= 0.72 + 0.56 * texture2D(detail, vMapUv * 110.).r;');
  };
  const terrain = new THREE.Mesh(geo, mat); terrain.receiveShadow = true; scene.add(terrain);
}

/* Agua (alberca y lago) */
const waterUniforms = [];
function waterMat(deep, shallow, caustic) {
  const u = { uTime: { value: 0 }, uDeep: { value: new V3(...deep) }, uShallow: { value: new V3(...shallow) }, uCaustic: { value: caustic },
    uFog: { value: new V3(FOG.r, FOG.g, FOG.b) } };
  waterUniforms.push(u);
  return new THREE.ShaderMaterial({ uniforms: u, toneMapped: false,
    vertexShader: `varying vec2 vW; varying float vD; void main(){ vec4 wp = modelMatrix*vec4(position,1.); vW = wp.xz; vD = distance(wp.xyz, cameraPosition); gl_Position = projectionMatrix*viewMatrix*wp; }`,
    fragmentShader: `uniform float uTime, uCaustic; uniform vec3 uDeep, uShallow; varying vec2 vW; varying float vD;
      float c(vec2 p){ return sin(p.x)+sin(p.y)+sin((p.x+p.y)*.7); }
      void main(){ vec2 p = vW*2.1; float t = uTime*.7;
        float a = c(p + vec2(t, t*.6)); float b = c(p*1.7 - vec2(t*.7, -t*.4) + a*.4);
        float k = pow(1. - abs(sin(a*1.5 + b)), 9.);
        vec3 col = mix(uDeep, uShallow, .5 + .5*sin(b*.5)) + k*uCaustic;
        col = mix(col, vec3(1.,.86,.72), smoothstep(70., 360., vD));
        gl_FragColor = vec4(col, 1.); }` });
}
function shapeFromPts(pts) { const s = new THREE.Shape(); pts.forEach(([x, z], i) => (i ? s.lineTo(x, -z) : s.moveTo(x, -z))); s.closePath(); return s; }
// Franja de cuadriláteros entre dos polilíneas cerradas con el mismo número de puntos (paredes y bordes)
function ringGeo(inner, outer, y0, y1, filter) {
  const pos = [], n = inner.length;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n; if (filter && !filter(i, j)) continue;
    const a = inner[i], b = inner[j], c = outer[j], d = outer[i];
    pos.push(a[0], y0, a[1], b[0], y0, b[1], c[0], y1, c[1], a[0], y0, a[1], c[0], y1, c[1], d[0], y1, d[1]);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g;
}
{
  const P = (m) => poolPts(m), back = (i, j) => !isFront(i, j);
  const add = (geo, mat) => { const m = new THREE.Mesh(geo, mat); m.receiveShadow = true; scene.add(m); return m; };
  const tile = std(0x86d3da, 0.4, { side: THREE.DoubleSide });
  const dark = std(0x2f7d86, 0.35, { side: THREE.DoubleSide });
  const stoneD = std(0xd9cfbd, 0.85, { side: THREE.DoubleSide });
  add(ringGeo(P(0), P(0), -1.45, 0.02), tile);                                // muros de la alberca
  const water = new THREE.Mesh(new THREE.ShapeGeometry(shapeFromPts(P(0))), waterMat([0.10, 0.58, 0.66], [0.30, 0.78, 0.82], 0.20));
  water.rotation.x = -Math.PI / 2; water.position.y = -0.14; scene.add(water);
  add(ringGeo(P(0), P(0.55), 0.06, 0.06, back), std(0xf1e9da, 0.7, { side: THREE.DoubleSide }));   // coronamiento
  // borde infinito: el agua desborda hacia un canal más bajo y un muro de piedra que da al talud
  add(ringGeo(P(0), P(0.25), -0.1, -0.1, isFront), dark);
  add(ringGeo(P(0.25), P(0.25), -0.5, -0.1, isFront), dark);
  const trough = new THREE.Mesh(ringGeo(P(0.25), P(1.3), -0.42, -0.42, isFront), waterMat([0.12, 0.55, 0.62], [0.30, 0.74, 0.78], 0.12));
  scene.add(trough);
  add(ringGeo(P(1.3), P(1.3), -0.5, -0.16, isFront), stoneD);
  add(ringGeo(P(1.3), P(1.6), -0.16, -0.16, isFront), stoneD);
  add(ringGeo(P(1.6), P(1.6), -2.8, -0.16, isFront), stoneD);
}

/* Superficies planas (decks, plaza, andadores) */
function flat(shape, mat, y = 0.03, texScale = 0.5, parent = scene) {
  const geo = new THREE.ShapeGeometry(shape, 24); geo.rotateX(-Math.PI / 2);
  const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * texScale, uv.getY(i) * texScale);
  const m = new THREE.Mesh(geo, mat); m.position.y = y; m.receiveShadow = true; parent.add(m); return m;
}
function rectShape(x0, z0, x1, z1, r = 0) {
  const s = new THREE.Shape(); const a = -z0, b = -z1; // shape y = -z
  const [ya, yb] = [Math.min(a, b), Math.max(a, b)];
  if (!r) { s.moveTo(x0, ya); s.lineTo(x1, ya); s.lineTo(x1, yb); s.lineTo(x0, yb); s.closePath(); return s; }
  s.moveTo(x0 + r, ya); s.lineTo(x1 - r, ya); s.quadraticCurveTo(x1, ya, x1, ya + r); s.lineTo(x1, yb - r); s.quadraticCurveTo(x1, yb, x1 - r, yb);
  s.lineTo(x0 + r, yb); s.quadraticCurveTo(x0, yb, x0, yb - r); s.lineTo(x0, ya + r); s.quadraticCurveTo(x0, ya, x0 + r, ya); return s;
}
const paverMat = std(0xffffff, 0.9, { map: pavers });
const greyMat = std(0xffffff, 0.92, { map: greyPavers });
const woodDeckMat = std(0xffffff, 0.8, { map: woodSlats });
// Asoleadero: envuelve la parte trasera de la alberca y el lado poniente; el frente queda libre para el borde infinito
const DECK_PTS = [[8.6, 22], [8.6, 33.2]];
for (let i = 12; i >= 0; i--) DECK_PTS.push(poolArc((0.4 * i) / 12, 0.5));
DECK_PTS.push([POOL.x + POOL.rx + 0.5, POOL.z - POOL.back - 0.5], [POOL.x - POOL.rx - 0.5, POOL.z - POOL.back - 0.5]);
for (let i = 0; i <= 12; i++) DECK_PTS.push(poolArc(Math.PI - (0.4 * i) / 12, 0.5));
DECK_PTS.push([-20, 39], [-30, 32], [-30, 22]);
{
  flat(shapeFromPts(DECK_PTS), paverMat, 0.03);
  // andadores perimetrales y pasillos que cruzan las alas
  flat(rectShape(-28.5, -40, 29.5, -37.5), paverMat, 0.025);
  flat(rectShape(-28.5, -40, -25, 22), paverMat, 0.025);
  flat(rectShape(25, -40, 29.5, 44), paverMat, 0.025);
  flat(rectShape(-25, -2, -9, 1), paverMat, 0.02);
  flat(rectShape(9, -2, 25, 1), paverMat, 0.02);
  flat(rectShape(-46, 19, -28.5, 22.5), paverMat, 0.025);
  flat(rectShape(29.5, 18, 31.5, 21.5), paverMat, 0.025);
  flat(rectShape(-3, -20, 3, -17), paverMat, 0.025);               // vestíbulo del bloque principal
  flat(rectShape(7.9, 32.6, 9, 41.8), paverMat, 0.025);            // paso al mirador junto al ala oriente
  flat(rectShape(9.2, 38, 24.3, 40.4), woodDeckMat, 0.04, 0.6);    // terrazas privadas del ala oriente
  // plaza y calle de acceso (detrás del bloque principal)
  flat(rectShape(-22, -64, 22, -40, 3), greyMat, 0.03, 0.25);
  flat(rectShape(-4.5, -73, 4.5, -63), greyMat, 0.03, 0.25);
  flat(rectShape(6, -52, 13, -41), std(0x3a3835, 0.9), 0.04);
  // área de juegos
  const pg = new THREE.Shape(); pg.absellipse(39, -20, 8.5, 8.5, 0, Math.PI * 2, false, 0);
  flat(pg, std(0xffffff, 1, { map: canvasTex(128, 128, (g) => { g.fillStyle = '#8a5c3a'; g.fillRect(0, 0, 128, 128); speckle(g, 128, 128, 1500, ['#6e4529', '#a5774f', '#5d3b22'], [1, 3]); }, { repeat: true }) }), 0.035, 0.4);
  // jardín central: andador de piedras redondas del vestíbulo a la alberca y sala bajo los árboles
  const lounge = new THREE.Shape(); lounge.absellipse(0, -12.5, 3.4, 3.4, 0, Math.PI * 2, false, 0);
  flat(lounge, woodDeckMat, 0.04, 0.6);
  for (let z = -16.4, k = 0; z < 22.5; z += 1.15, k++) {
    const x = 1.3 * Math.sin(z * 0.16) + (k % 2 ? 0.32 : -0.32);
    if (Math.hypot(x, z - 12.5) < 3.7) continue;
    const s = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.52, 0.08, 18), M.stone);
    s.position.set(x, 0.04, z); s.receiveShadow = true; scene.add(s);
  }
}

/* =========================================================================
   Edificio: fachada con el render real + volumen
   ========================================================================= */
const FW = FACADE_PX.x1 - FACADE_PX.x0, FH = FACADE_PX.y1 - FACADE_PX.y0;
const S = 46 / FW;
const wx = (px) => (px - (FACADE_PX.x0 + FACADE_PX.x1) / 2) * S;
const wy = (py) => (FACADE_PX.y1 - py) * S;
const BUILDING_H = FH * S;

function stuccoTex(bands) {
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#e4d6bf'; g.fillRect(0, 0, w, h);
    speckle(g, w, h, 2500, ['rgba(120,100,70,.07)', 'rgba(255,255,255,.12)']);
    g.fillStyle = '#efe6d6'; g.fillRect(0, 0, w, 22);
    g.fillStyle = 'rgba(0,0,0,.10)'; g.fillRect(0, 22, w, 3);
    for (const [x0, x1, kind] of bands) {
      if (kind === 'glass') { const gr = g.createLinearGradient(0, 60, 0, h); gr.addColorStop(0, '#2c3a3f'); gr.addColorStop(1, '#5d6e71');
        g.fillStyle = gr; g.fillRect(x0 * w, 60, (x1 - x0) * w, h - 74); g.fillStyle = 'rgba(255,214,150,.22)'; g.fillRect(x0 * w + 6, 70, (x1 - x0) * w * 0.4, h - 96);
        g.fillStyle = '#2a2a28'; for (let x = x0 * w; x <= x1 * w; x += (x1 - x0) * w / 3) g.fillRect(x - 1, 60, 3, h - 74); }
      if (kind === 'wood') for (let x = x0 * w; x < x1 * w; x += 9) { g.fillStyle = '#8f6239'; g.fillRect(x, 40, 6, h - 54); }
    }
  }, { repeat: true });
}
const sideTexBase = stuccoTex([[0.32, 0.68, 'glass']]);
const backTexBase = stuccoTex([[0.06, 0.62, 'glass'], [0.68, 0.94, 'wood']]);
function tiled(base, rx, ry) { const t = base.clone(); t.repeat.set(rx, ry); t.needsUpdate = true; return std(0xffffff, 0.9, { map: t }); }
function facadeMat(px0, py0, px1, py1, extra = {}) {
  const t = facadeTex.clone();
  t.repeat.set((px1 - px0) / FW, (py1 - py0) / FH);
  t.offset.set((px0 - FACADE_PX.x0) / FW, (FACADE_PX.y1 - py1) / FH);
  t.needsUpdate = true;
  return new THREE.MeshBasicMaterial({ map: t, toneMapped: false, ...extra });
}
const roofMat = std(0xcfc6b8, 0.95);
// Bloque principal: coordenadas locales con la fachada en z = 0; el grupo se recorre al fondo del terreno
const building = new THREE.Group(); building.position.z = BZ; scene.add(building);
const buildingMeshes = [];
function block(px0, py0, px1, py1, zBack, zFront) {
  const w = (px1 - px0) * S, h = (py1 - py0) * S, d = zFront - zBack, lv = Math.max(1, h / 3.7);
  const mats = [tiled(sideTexBase, d / 4, lv), tiled(sideTexBase, d / 4, lv), roofMat, roofMat, facadeMat(px0, py0, px1, py1), tiled(backTexBase, w / 4.2, lv)];
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mats);
  m.position.set((wx(px0) + wx(px1)) / 2, (wy(py0) + wy(py1)) / 2, (zBack + zFront) / 2);
  m.castShadow = m.receiveShadow = true; building.add(m); buildingMeshes.push(m); return m;
}
block(123, 367, 1477, 860, -16, 0);      // niveles 1-4
block(160, 200, 1440, 367, -15.4, 0);    // penthouses
block(738, 78, 862, 860, -16.6, 0.35);   // núcleo
{
  // pérgola: frente con el render recortado + techo de duelas
  const w = (1382 - 218) * S, h = (200 - 122) * S;
  const front = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: pergolaTex, transparent: true, alphaTest: 0.5, toneMapped: false, side: THREE.DoubleSide }));
  front.position.set(0, wy(161), 0.02); building.add(front);
  const slat = canvasTex(64, 64, (g) => { g.clearRect(0, 0, 64, 64); g.fillStyle = '#7d5532'; g.fillRect(0, 0, 64, 26); }, { repeat: true, srgb: true });
  slat.repeat.set(1, 60);
  const topM = new THREE.Mesh(new THREE.PlaneGeometry(w, 13), new THREE.MeshStandardMaterial({ map: slat, transparent: true, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.8 }));
  topM.rotation.x = -Math.PI / 2; topM.position.set(0, wy(122) - 0.1, -7); topM.castShadow = true; building.add(topM);
  for (const x of [wx(218) + 0.2, wx(470), wx(1130), wx(1382) - 0.2]) for (const z of [-0.4, -13.2]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.3, h, 0.3), M.stucco); post.position.set(x, wy(161), z); post.castShadow = true; building.add(post);
  }
}
// rótulo dorado en la parte trasera del núcleo
{
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 3.2 * 0.344), new THREE.MeshBasicMaterial({ map: logoTex, transparent: true, toneMapped: false }));
  sign.position.set(0, 18, -16.62); sign.rotation.y = Math.PI; building.add(sign);
}

/* Unidades: recuadros sobre la fachada */
const unitPick = [];
for (const u of UNITS) {
  const w = (u.px.x1 - u.px.x0) * S, h = (u.px.y1 - u.px.y0) * S;
  const cx = (wx(u.px.x0) + wx(u.px.x1)) / 2, cy = (wy(u.px.y0) + wy(u.px.y1)) / 2;
  const c = col(STATUS_COLOR[u.status]);
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.25, h - 0.25), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0, depthWrite: false, toneMapped: false }));
  mesh.position.set(cx, cy, 0.09); mesh.userData.unit = u; mesh.visible = false;
  const edge = new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry), new THREE.LineBasicMaterial({ color: c, transparent: true, opacity: 0.95, toneMapped: false }));
  mesh.add(edge);
  building.add(mesh); unitPick.push(mesh);
  u.mesh = mesh; u.center = new V3(cx, cy, 0);
}

/* =========================================================================
   Vegetación (instanciada)
   ========================================================================= */
function colorize(geo, fn) {
  geo = geo.index ? geo.toNonIndexed() : geo; geo.deleteAttribute('uv');
  const p = geo.attributes.position, arr = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { const c = fn(p.getX(i), p.getY(i), p.getZ(i), i); arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b; }
  geo.setAttribute('color', new THREE.BufferAttribute(arr, 3)); return geo;
}
const vegMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, flatShading: true });
const leafMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide });

function palmGeos(h, lean, seed) {
  const r = mulberry32(seed);
  let trunk = new THREE.CylinderGeometry(0.16, 0.27, h, 9, 16); trunk.translate(0, h / 2, 0);
  const tp = trunk.attributes.position;
  for (let i = 0; i < tp.count; i++) { const y = tp.getY(i), t = y / h, k = 1 + 0.07 * Math.sin(y * 9);
    tp.setXYZ(i, tp.getX(i) * k + lean * t * t, y, tp.getZ(i) * k); }
  trunk.computeVertexNormals();
  const cA = col(0x8a7a66), cB = col(0x6b5c4b);
  trunk = colorize(trunk, (x, y) => (Math.sin(y * 9) > 0.3 ? cB : cA));
  const top = new V3(lean, h, 0);
  const fronds = [];
  const n = 12;
  for (let k = 0; k < n; k++) {
    const L = 3.1 + r() * 0.9, elev = -0.25 + r() * 0.75, droop = 0.55 + r() * 0.35;
    const pos = [], cols = [];
    const pts = []; const N = 20;
    for (let i = 0; i <= N; i++) { const t = i / N; pts.push(new V3(t * L, Math.sin(elev) * L * t - droop * L * t * t * 0.6, 0)); }
    const g1 = col(0x2f5d1c), g2 = col(0x6c9a33), g3 = col(0x9aa64a);
    for (let i = 2; i < N; i++) {
      const t = i / N, p = pts[i], dir = pts[i + 1].clone().sub(p).normalize();
      const len = (0.95 * Math.sin(Math.PI * Math.min(1, t * 1.05)) + 0.12) * (L / 3.4);
      for (const s of [-1, 1]) {
        const tip = p.clone().add(new V3(dir.x * 0.4 * len, -0.42 * len, s * len));
        const b2 = p.clone().add(dir.clone().multiplyScalar(0.16));
        pos.push(p.x, p.y, p.z, b2.x, b2.y, b2.z, tip.x, tip.y, tip.z);
        const tipC = r() < 0.12 ? g3 : g2;
        cols.push(g1.r, g1.g, g1.b, g1.r, g1.g, g1.b, tipC.r, tipC.g, tipC.b);
      }
    }
    const fg = new THREE.BufferGeometry();
    fg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    fg.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    fg.rotateY((k / n) * Math.PI * 2 + r() * 0.3);
    fg.translate(top.x, top.y, top.z);
    fg.computeVertexNormals();
    fronds.push(fg);
  }
  const nut = colorize(new THREE.IcosahedronGeometry(0.16, 0), () => col(0x5f6a2a));
  const nuts = [0, 1, 2].map((i) => nut.clone().translate(top.x + Math.cos(i * 2.1) * 0.22, top.y - 0.25, Math.sin(i * 2.1) * 0.22));
  return { trunk: mergeGeometries([trunk, ...nuts]), crown: mergeGeometries(fronds) };
}
function treeGeo(seed, kind = 0) {
  const r = mulberry32(seed);
  const parts = [colorize(new THREE.CylinderGeometry(0.16, 0.3, 3.4, 6).translate(0, 1.7, 0), () => col(0x5e4630))];
  const greens = kind ? [0x4f7d2c, 0x5f8f35, 0x3f6a26] : [0x3d6b2a, 0x4c7f31, 0x5d9038, 0x355f22];
  const n = 7;
  for (let i = 0; i < n; i++) {
    const a = r() * 6.28, d = r() * 1.6, s = 1.1 + r() * 0.9;
    const g = new THREE.IcosahedronGeometry(s, 1);
    g.scale(1, 0.75, 1); g.translate(Math.cos(a) * d, 3.8 + r() * 1.6, Math.sin(a) * d);
    const c = col(greens[(r() * greens.length) | 0]);
    parts.push(colorize(g, () => c.clone().offsetHSL(0, 0, (r() - 0.5) * 0.04)));
  }
  return mergeGeometries(parts);
}
function plantGeo(seed) {
  const r = mulberry32(seed), leaves = [];
  for (let i = 0; i < 8; i++) {
    const g = new THREE.PlaneGeometry(0.42, 1.5, 1, 8); const p = g.attributes.position;
    for (let k = 0; k < p.count; k++) { const y = p.getY(k), t = (y + 0.75) / 1.5; p.setX(k, p.getX(k) * Math.sin(Math.PI * clamp(t * 1.05, 0, 1)) + 0.0001); p.setZ(k, -0.45 * t * t); p.setY(k, y + 0.75); }
    g.computeVertexNormals(); g.rotateX(-0.25 - r() * 0.5); g.rotateY((i / 8) * 6.28 + r() * 0.4);
    const c1 = col(0x2c5a22), c2 = col(r() < 0.5 ? 0x5f9a3a : 0x4b8a34);
    leaves.push(colorize(g, (x, y) => c1.clone().lerp(c2, clamp(y / 1.4, 0, 1))));
  }
  return mergeGeometries(leaves);
}
function instanced(geo, mat, list, { shadow = true, colorFn = null, parent = scene } = {}) {
  const im = new THREE.InstancedMesh(geo, mat, list.length);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  list.forEach((it, i) => {
    e.set(it.tilt || 0, it.rot ?? rand() * 6.28, 0); q.setFromEuler(e);
    const s = it.s ?? 1; m4.compose(new V3(it.x, it.y ?? heightAt(it.x, it.z), it.z), q, new V3(it.sx ?? s, it.sy ?? s, it.sz ?? s));
    im.setMatrixAt(i, m4);
    if (colorFn) im.setColorAt(i, colorFn(it, i));
  });
  im.castShadow = shadow; im.receiveShadow = true; parent.add(im); return im;
}

const colliders = { boxes: [], circles: [] };
const addBox = (x0, z0, x1, z1) => colliders.boxes.push([Math.min(x0, x1), Math.min(z0, z1), Math.max(x0, x1), Math.max(z0, z1)]);
const addCircle = (x, z, r) => colliders.circles.push([x, z, r]);

function distToPath(x, z, pts) {
  let best = 1e9;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1]; const dx = bx - ax, dz = bz - az;
    const t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1);
    best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t));
  }
  return best;
}
function insideProperty(x, z, m = 0) { return x > -60 - m && x < 60 + m && z > -72 - m && z < 46 + m; }

// Palmeras dentro del desarrollo
const palmSpots = [
  [-28.6, 23.6], [-27, 36.4], [-15.8, 38.2], [7.1, 25.4], [7.1, 30.6], [4.2, 42.2], [12.5, 42.1], [21.8, 42.1],
  [-40, -2], [-48, 15], [-36, 26], [-52, -12], [-50, 30], [-32, -18], [-44, -30], [-32, 8],
  [31.5, -30], [31.5, -18], [31.5, -6], [31.5, 6], [36, -14], [36, -24], [36, 2], [31.5, 33],
  [-24, -43], [24, -43], [-24.5, -61], [24.5, -61], [-7.5, -68.5], [7.5, -68.5],
  [-150, -86], [-120, -86], [-95, -86], [-40, -86], [-14, -86], [14, -86], [40, -86], [110, -86], [140, -86], [170, -86],
  [52, 40], [-55, 42], [45, -60], [-45, -62], [55, -35], [-33, 41], [44, 30], [-38, -46], [40, -46],
];
// Vecinos según las aéreas: casas blancas de teja al poniente y un edificio institucional al oriente
const NEIGHBOR_HOUSES = []; for (let i = 0; i < 9; i++) NEIGHBOR_HOUSES.push([-75, -64 + i * 10.4]);
function nearNeighbors(x, z, m = 0) {
  return (x > -88 - m && x < -62 + m && z > -72 - m && z < 34 + m) || (x > 78 - m && x < 100 + m && z > -66 - m && z < -2 + m) ||
    Math.abs(z - FLAMENCO_Z) < 7 + m || distToPath(x, z, WEST_ST) < 26 + m;
}
const onGolf = (x, z, m = 0) => distToPath(x, z, FAIRWAY) < 21 + m || distToPath(x, z, HOLE2.fairway) < 21 + m || Math.hypot(x - GREEN.x, z - GREEN.z) < 24 + m ||
  distToPath(x, z, CARTPATH) < 4 + m || distToPath(x, z, CARTPATH2) < 4 + m || Math.hypot(x - TEE.x, z - TEE.z) < 10 + m || Math.hypot(x - HOLE2.tee.x, z - HOLE2.tee.z) < 10 + m;
// Palmeras y árboles del campo de golf
const golfPalms = [], golfTrees = [];
for (let i = 0; i < 1400 && (golfPalms.length < 150 || golfTrees.length < 340); i++) {
  const x = R(-195, 195), z = R(-150, 240);
  if (insideProperty(x, z, 6) || nearNeighbors(x, z, 2)) continue;
  if (onGolf(x, z)) continue;
  if (Math.abs(x) < 34 && z < 112) continue; // deja libre la vista desde el modo disponibilidad
  const edge = Math.max(Math.abs(x) / 195, Math.abs(z - 45) / 195);
  if (rand() < 0.42 && golfPalms.length < 150) golfPalms.push([x, z]);
  else if (golfTrees.length < 340 && (edge > 0.55 || rand() < 0.6)) golfTrees.push([x, z]);
}
{
  const variants = [palmGeos(8.5, 1.0, 11), palmGeos(10.5, 1.8, 22), palmGeos(7, 0.4, 33)];
  const all = [...palmSpots, ...golfPalms];
  const buckets = [[], [], []];
  all.forEach(([x, z], i) => { buckets[i % 3].push({ x, z, s: R(0.85, 1.2) }); if (insideProperty(x, z, 2) || Math.hypot(x, z - 45) < 150) addCircle(x, z, 0.45); });
  variants.forEach((v, k) => { if (!buckets[k].length) return; const list = buckets[k].map((b) => ({ ...b, rot: rand() * 6.28 }));
    instanced(v.trunk, vegMat, list); instanced(v.crown, leafMat, list); });
  const tv = [treeGeo(5, 0), treeGeo(6, 1), treeGeo(7, 0)];
  const tb = [[], [], []];
  golfTrees.forEach(([x, z], i) => { tb[i % 3].push({ x, z, s: R(1.0, 1.9) }); addCircle(x, z, 0.6); });
  // ring perimetral para cerrar el horizonte
  for (let a = 0; a < Math.PI * 2; a += 0.035) { const rr = R(186, 198), x = Math.cos(a) * rr, z = 45 + Math.sin(a) * rr; if (rand() < 0.3 && !nearNeighbors(x, z, 4) && !onGolf(x, z)) tb[(a * 100 | 0) % 3].push({ x, z, s: R(1.6, 2.6) }); }
  tv.forEach((g, k) => tb[k].length && instanced(g, vegMat, tb[k]));
  // más allá del terreno cercano: arbolado y palmeras sobre el suelo lejano (sin sombras ni colisiones)
  const ft = [[], [], []], fp = [[], [], []];
  const busy = (x, z) => distToPath(x, z, DELFIN) < 20 || distToPath(x, z, WEST_ST) < 26 || Math.abs(z - FLAMENCO_Z) < 8 || onGolf(x, z, 6) ||
    FAR_FAIRWAYS.some((f) => distToPath(x, z, f) < 26) || (Math.abs(x - MIC.x) < 190 && z < -270 && z > -560) || Math.hypot(x - 317, z - 13) < 50 || Math.hypot(x - 230, z - 148) < 30;
  for (let i = 0; i < 2600 && ft[0].length + ft[1].length + ft[2].length < 420; i++) {
    const x = R(-650, 850), z = R(-850, 650);
    if (Math.abs(x) < 205 && Math.abs(z - 45) < 205) continue;
    if (busy(x, z)) continue;
    (rand() < 0.3 ? fp : ft)[i % 3].push({ x, z, y: FAR_GROUND, s: R(1.2, 2.2) });
  }
  // palmeras en el camellón de la Av. del Delfín y en la calle del fraccionamiento
  for (let t = 0; t <= 1; t += 0.018) { const x = lerp(DELFIN[0][0], DELFIN[1][0], t), z = lerp(DELFIN[0][1], DELFIN[1][1], t); fp[(t * 1000 | 0) % 3].push({ x, z, y: FAR_GROUND, s: R(1.0, 1.25) }); }
  tv.forEach((g, k) => ft[k].length && instanced(g, vegMat, ft[k], { shadow: false }));
  variants.forEach((v, k) => { if (!fp[k].length) return; instanced(v.trunk, vegMat, fp[k], { shadow: false }); instanced(v.crown, leafMat, fp[k], { shadow: false }); });
}
// Árbol del área de juegos
{ const t = new THREE.Mesh(treeGeo(91, 1), vegMat); t.scale.setScalar(1.5); t.position.set(39, 0, 20); t.castShadow = true; scene.add(t); addCircle(39, 20, 2.1); }

// Arbustos, plantas tropicales y flores
{
  const bushes = [], plants = [], flowers = [];
  const bush = (x, z, s = 1) => bushes.push({ x, z, s: s * R(0.55, 1.0), sy: s * R(0.45, 0.8) });
  // jardín central: macizos al pie de las dos alas (sin tapar los pasillos)
  for (let z = -18.5; z <= 21; z += 1.2) {
    if (z > -3 && z < 1.8) continue;
    bush(-8.3 + R(-.2, .2), z, 0.85); bush(8.3 + R(-.2, .2), z, 0.85);
    if (rand() < 0.45) plants.push({ x: R(-7.6, -6.9), z, s: R(0.8, 1.25) });
    if (rand() < 0.45) plants.push({ x: R(6.9, 7.6), z, s: R(0.8, 1.25) });
  }
  for (const [x, z] of [[-3.2, -18.6], [3.2, -18.6]]) for (let k = 0; k < 3; k++) bush(x + R(-.6, .6), z + R(-.4, .4), 0.7);
  for (let z = -71; z <= 44; z += 1.6) { bush(-59.5 + R(-.2, .2), z, 1.3); bush(59.5 + R(-.2, .2), z, 1.3); }
  for (let x = -59; x <= 59; x += 1.6) { if (Math.abs(x) > 6) bush(x, -71.5 + R(-.2, .2), 1.3); }
  for (let x = -16.5; x <= 8.5; x += 1.3) bush(x + R(-.2, .2), 44.6 + R(-.2, .3), 1.05);   // al pie del borde infinito
  for (let x = 10; x <= 24; x += 1.4) bush(x, 42.6 + R(-.1, .1), 0.7);                    // jardín privado del ala oriente
  for (let z = 22.6; z <= 31.6; z += 1.5) bush(-30.7, z, 0.8);                             // borde poniente del asoleadero
  for (let z = 24.6; z <= 31.4; z += 1.4) plants.push({ x: 7.1 + R(-.25, .25), z, y: 0.55, s: R(0.7, 1.0) });   // jardinera junto a la alberca
  for (const [x, z] of palmSpots) for (let k = 0; k < 4; k++) { const a = rand() * 6.28; bush(x + Math.cos(a) * 1.2, z + Math.sin(a) * 1.2, 0.8); }
  for (const [x, z] of palmSpots) if (rand() < 0.7) plants.push({ x: x + R(-1.5, 1.5), z: z + R(-1.5, 1.5), s: R(0.8, 1.3) });
  for (let i = 0; i < 90; i++) { const x = R(-58, 58), z = R(-70, 44); if (x > -31 && x < 31 && z > -42 && z < 45) continue; if (x > -6 && x < 6 && z < -40) continue; if (x > 30 && x < 48 && z > 11 && z < 29) continue; if (rand() < 0.5) bush(x, z, 1.1); else plants.push({ x, z, s: R(0.9, 1.4) }); }
  // rocas y matorral en el talud hacia el golf (como en las aéreas)
  const rocks = [];
  for (let i = 0; i < 46; i++) {
    const x = R(-58, 58), z = R(45, 49.5); if (x > 23 && x < 31) continue;
    rocks.push({ x, z, y: heightAt(x, z) - 0.25, s: R(0.6, 1.3), sy: R(0.45, 0.8) });
    if (rand() < 0.6) bush(x + R(-1.5, 1.5), z + R(-0.8, 0.8), 1.0);
  }
  instanced(colorize(new THREE.DodecahedronGeometry(1, 0), () => col(0xc4b8a2).offsetHSL(0, 0, R(-0.05, 0.03))), vegMat, rocks);
  for (const b of bushes) if (rand() < 0.45) for (let k = 0; k < 3; k++) flowers.push({ x: b.x + R(-.5, .5), z: b.z + R(-.5, .5), y: heightAt(b.x, b.z) + b.sy * R(0.5, 0.95), s: R(0.09, 0.15) });
  const bushGeo = colorize(new THREE.IcosahedronGeometry(1, 1), () => col(0xffffff).offsetHSL(0, 0, R(-0.06, 0.04)));
  bushGeo.translate(0, 0.6, 0);
  const greens = [0x3e6b28, 0x4d7d2f, 0x5b8a36, 0x35602a, 0x6a8f3a];
  instanced(bushGeo, vegMat, bushes, { colorFn: () => col(greens[(rand() * greens.length) | 0]) });
  instanced(plantGeo(4), leafMat, plants);
  const fl = [0xa57bd6, 0xf1e6f5, 0xe58fb5, 0xf3d36b, 0x8e6bc9];
  instanced(new THREE.IcosahedronGeometry(1, 0), std(0xffffff, 0.7), flowers, { shadow: false, colorFn: () => col(fl[(rand() * fl.length) | 0]) });
}

/* Montañas lejanas (Sierra Madre) */
{
  // silueta suave de cerros al oriente, teñida con la bruma del atardecer
  const mat = new THREE.MeshBasicMaterial({ color: 0xd4b8a8, fog: false, toneMapped: false });
  const mat2 = new THREE.MeshBasicMaterial({ color: 0xc8afa6, fog: false, toneMapped: false });
  for (let i = 0; i < 34; i++) {
    const a = -2.8 + i * 0.075 + R(-.03, .03), d = R(900, 1100), h = R(28, 70);   // cerros detrás del desarrollo
    const g = new THREE.SphereGeometry(1, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2);
    const m = new THREE.Mesh(g, i % 2 ? mat : mat2);
    m.scale.set(R(140, 240), h, R(90, 160));
    m.position.set(Math.cos(a) * d, -4, 45 + Math.sin(a) * d); m.rotation.y = -a; scene.add(m);
  }
  // suelo lejano para que el horizonte no quede vacío
  const far = new THREE.Mesh(new THREE.CircleGeometry(1300, 48), std(0x58783a, 1));
  far.rotation.x = -Math.PI / 2; far.position.set(0, FAR_GROUND - 0.15, 45); far.receiveShadow = false; scene.add(far);
  const FS = isTouch ? 1536 : 2048, FPX = FS / 1600, fc = document.createElement('canvas'); fc.width = fc.height = FS;
  paintWorld(fc.getContext('2d'), (x) => (x + 700) * FPX, (z) => (z + 900) * FPX, FPX, FS);
  const ftex = new THREE.CanvasTexture(fc); ftex.colorSpace = THREE.SRGBColorSpace; ftex.anisotropy = 8;
  const fplane = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1600), std(0xffffff, 1, { map: ftex }));
  fplane.rotation.x = -Math.PI / 2; fplane.position.set(100, FAR_GROUND, -100); scene.add(fplane);
}

/* Vecindario: casas blancas de teja naranja (poniente) y edificio institucional (oriente) */
{
  const white = std(0xf2efe8, 0.85), tileMat = std(0xd2693a, 0.8), road = std(0x8f8a80, 0.95);
  const roofGeo = (() => { const s = new THREE.Shape(); s.moveTo(-5.6, 0); s.lineTo(5.6, 0); s.lineTo(0, 2.1); s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: 9.4, bevelEnabled: false }); g.translate(0, 0, -4.7); return g; })();
  for (const [x, z] of NEIGHBOR_HOUSES) {
    box(10, 6.2, 8.6, white, x, 3.1, z);
    const r = new THREE.Mesh(roofGeo, tileMat); r.scale.set(0.98, 1, 1); r.position.set(x, 6.2, z); r.castShadow = true; scene.add(r);
    box(3.2, 0.25, 4.4, tileMat, x + 6.4, 2.7, z, scene); // cochera con teja
    addBox(x - 5.2, z - 4.5, x + 5.2, z + 4.5);
  }
  flat(rectShape(-69.5, -72, -63.5, 34), road, 0.03, 0.25);
  // edificio largo de concreto al oriente, con cancha en la azotea (vistas aéreas)
  const lb = heightAt(89, -34);
  box(18, 11, 60, tiled(sideTexBase, 3, 2), 89, lb + 2.5, -34);
  box(13, 0.12, 26, std(0xb5524a, 0.9), 89, lb + 8.07, -40, scene, false);
  box(13.6, 0.1, 0.12, M.white, 89, lb + 8.13, -40, scene, false); box(0.12, 0.1, 26, M.white, 89, lb + 8.13, -40, scene, false);
  for (const sx of [-1, 1]) box(0.08, 3, 26.4, std(0x2b2f2c, 0.7, { transparent: true, opacity: 0.35 }), 89 + sx * 6.7, lb + 9.5, -40, scene, false);
}

/* Entorno construido según la imagen satelital: fraccionamiento al poniente, C. del Flamenco,
   Av. del Delfín, Mazatlán International Center y la obra al sur. Lo lejano lleva bruma propia. */
function boxBatch(mat, shadow = false) {
  const list = [];
  return {
    add(x, y, z, sx, sy, sz, r = 0) { list.push([x, y, z, sx, sy, sz, r]); },
    build() {
      if (!list.length) return;
      const im = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat, list.length);
      const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
      list.forEach(([x, y, z, sx, sy, sz, r], i) => { q.setFromEuler(e.set(0, r, 0)); m4.compose(new V3(x, y, z), q, new V3(sx, sy, sz)); im.setMatrixAt(i, m4); });
      im.castShadow = shadow; im.receiveShadow = true; scene.add(im);
    },
  };
}
const haze = (hex, k = 0.25, rough = 0.9, extra = {}) => std(col(hex).lerp(FOG, k).getHex(), rough, { fog: false, ...extra });
{
  // casas modernas de 2 niveles (muros claros, losa plana, ventanales y madera)
  const walls = [boxBatch(std(0xf1eee8, 0.85)), boxBatch(std(0xe4ddd0, 0.85)), boxBatch(std(0xcfcac2, 0.85))];
  const slab = boxBatch(std(0xfaf8f4, 0.8)), glassB = boxBatch(std(0x37444a, 0.2, { metalness: 0.5 })), wood = boxBatch(M.wood);
  const pool = boxBatch(std(0x4fb7c4, 0.25)), wall = boxBatch(std(0xe9e4da, 0.9));
  for (const h of WEST_HOUSES) {
    const y = groundY(h.x, h.z), c = Math.cos(h.rot), sn = Math.sin(h.rot);
    const put = (b, lx, ly, lz, sx, sy, sz) => b.add(h.x + lx * c + lz * sn, y + ly, h.z - lx * sn + lz * c, sx, sy, sz, h.rot);
    const W = walls[h.v % 3], up = h.v === 3 ? 0.62 : 0.8;
    put(W, 0, 1.6, 0, h.w, 3.2 + 0.6, h.d);                                   // planta baja (entra un poco en el terreno)
    put(W, (h.k - 0.5) * 2, 4.7, -h.d * 0.12, h.w * up, 3.0, h.d * 0.7);      // planta alta
    put(slab, (h.k - 0.5) * 2, 6.28, -h.d * 0.12, h.w * up + 0.6, 0.18, h.d * 0.7 + 0.6);
    put(slab, 0, 3.28, 0, h.w + 0.4, 0.16, h.d + 0.4);
    put(glassB, -h.w * 0.15, 1.5, h.d / 2 + 0.03, h.w * 0.45, 2.2, 0.06);     // ventanal hacia la calle
    put(glassB, (h.k - 0.5) * 2, 4.7, -h.d * 0.12 + h.d * 0.35 + 0.03, h.w * up * 0.6, 1.6, 0.06);
    if (h.k > 0.4) put(wood, h.w * 0.32, 1.6, h.d / 2 + 0.05, h.w * 0.22, 3.0, 0.08);
    put(wall, 0, 0.9, -h.d / 2 - 6, h.w + 5, 1.8, 0.2);                       // barda del jardín trasero
    if (h.pool) put(pool, 0, 0.06, -h.d / 2 - 3, h.w * 0.5, 0.12, 2.6);
  }
  [...walls, slab, glassB, wood, pool, wall].forEach((b) => b.build());
  for (const h of WEST_HOUSES) if (Math.abs(h.x) < 199 && Math.abs(h.z - 45) < 199) addBox(h.x - 6.5, h.z - 6.5, h.x + 6.5, h.z + 6.5);

  // alumbrado: C. del Flamenco y camellón de la Av. del Delfín
  const poles = [], heads = [];
  const lamp = (x, z, y, rot, hgt = 7) => {
    poles.push(new THREE.CylinderGeometry(0.07, 0.1, hgt, 6).translate(x, y + hgt / 2, z));
    const arm = new THREE.BoxGeometry(0.08, 0.08, 1.6); arm.translate(0, 0, 0.8); arm.rotateY(rot); arm.translate(x, y + hgt - 0.1, z); poles.push(arm);
    const hd = new THREE.BoxGeometry(0.3, 0.14, 0.55); hd.translate(0, 0, 1.55); hd.rotateY(rot); hd.translate(x, y + hgt - 0.2, z); heads.push(hd);
  };
  for (let x = -190; x <= 190; x += 30) if (Math.abs(x) > 12) lamp(x, FLAMENCO_Z - 5.2, groundY(x, FLAMENCO_Z - 5.2), 0);
  for (let t = 0.009; t <= 1; t += 0.026) { const x = lerp(DELFIN[0][0], DELFIN[1][0], t), z = lerp(DELFIN[0][1], DELFIN[1][1], t); lamp(x, z, FAR_GROUND, 0, 9); lamp(x, z, FAR_GROUND, Math.PI, 9); }
  for (let i = 0; i < WEST_ST.length - 1; i++) for (let t = 0.2; t < 1; t += 0.33) {
    const [ax, az] = WEST_ST[i], [bx, bz] = WEST_ST[i + 1]; const x = lerp(ax, bx, t) + 4.6, z = lerp(az, bz, t) - 4.6; lamp(x, z, groundY(x, z), Math.atan2(-1, 1), 6);
  }
  scene.add(new THREE.Mesh(mergeGeometries(poles), std(0x3a3b3a, 0.6, { metalness: 0.4 })));
  scene.add(new THREE.Mesh(mergeGeometries(heads), M.lamp));
  for (let x = -190; x <= 190; x += 30) if (Math.abs(x) > 12) addCircle(x, FLAMENCO_Z - 5.2, 0.25);

  // Mazatlán International Center: volumen blanco con fachada de cristal hacia la avenida y explanada circular
  const G = FAR_GROUND, mic = new THREE.Group(); mic.position.set(MIC.x, G, MIC.z); mic.rotation.y = -0.03; scene.add(mic);
  const micW = haze(0xf1efea, 0.22), micG = haze(0x9db4bf, 0.18, 0.15, { metalness: 0.3 }), micR = haze(0xd6d2ca, 0.22);
  const mb = (w, h, d, m, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); mic.add(o); return o; };
  mb(MIC.w, MIC.h, MIC.d, micW, 0, MIC.h / 2, 0);
  mb(MIC.w * 0.62, MIC.h * 0.62, 1, micG, -MIC.w * 0.12, MIC.h * 0.5, MIC.d / 2 + 0.3);
  mb(MIC.w * 0.66, 1.4, 9, micW, -MIC.w * 0.12, MIC.h * 0.84, MIC.d / 2 + 4.5);
  mb(MIC.w * 0.3, MIC.h * 0.4, MIC.d * 0.5, micR, MIC.w * 0.32, MIC.h * 1.2, -MIC.d * 0.1);
  mb(70, 9, 50, micW, MIC.w / 2 + 35, 4.5, MIC.d * 0.15);
  const pav = new THREE.Group(); pav.position.set(MIC_PLAZA.x, G, MIC_PLAZA.z); scene.add(pav);
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(19, 19, 7, 40, 1, true), haze(0xece8e0, 0.2, 0.9, { side: THREE.DoubleSide })); ring.position.y = 3.5; pav.add(ring);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(19, 40, 10, 0, Math.PI * 2, 0, Math.PI / 2), haze(0xf3f0ea, 0.2)); dome.scale.y = 0.28; dome.position.y = 7; pav.add(dome);
  // torre blanca con antenas al fondo (vistas aéreas)
  const tw = new THREE.Mesh(new THREE.BoxGeometry(13, 46, 13), haze(0xeeebe5, 0.3)); tw.position.set(430, G + 23, -585); scene.add(tw);
  const an = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.6, 14, 6), haze(0x9a9a9a, 0.3)); an.position.set(430, G + 53, -585); scene.add(an);
  // edificio junto a la avenida (Lake El Salto Fishing Lodge)
  const lodge = new THREE.Group(); lodge.position.set(230, G, -148); lodge.rotation.y = -0.03; scene.add(lodge);
  const lw = haze(0xf3f1ec, 0.12), lg = haze(0x3e4a50, 0.12, 0.2, { metalness: 0.5 });
  for (const [w, h, d, m, x, y, z] of [[30, 7, 20, lw, 0, 3.5, 0], [22, 1.6, 0.4, lg, 0, 3, 10.2], [22, 1.6, 0.4, lg, 0, 6, 10.2], [12, 3, 12, lw, -6, 8.5, -2]]) {
    const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); lodge.add(o);
  }
  // obra en proceso al sur (estructura de concreto)
  const conc = boxBatch(haze(0xb9b4ab, 0.12)), cols = [];
  for (let l = 0; l < 4; l++) conc.add(317, G + l * 3.4 + 0.2, 13, 58, 0.35, 36, 0.72);
  for (let i = 0; i < 7; i++) for (let j = 0; j < 4; j++) {
    const lx = -27 + i * 9, lz = -16 + j * 10.6, c = Math.cos(0.72), sn = Math.sin(0.72);
    conc.add(317 + lx * c + lz * sn, G + 5.3, 13 - lx * sn + lz * c, 0.5, 10.6, 0.5, 0.72);
  }
  conc.build();
}

/* =========================================================================
   Mobiliario y amenidades
   ========================================================================= */
function box(w, h, d, mat, x, y, z, parent = scene, cast = true) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = true; parent.add(m); return m;
}
function cyl(r1, r2, h, mat, x, y, z, parent = scene, seg = 12) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, seg), mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m;
}
function lounger(x, z, rot = 0, y = 0, parent = scene) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = rot; parent.add(g);
  box(0.75, 0.12, 2.0, M.wood, 0, 0.32, 0, g);
  for (const sx of [-0.32, 0.32]) for (const sz of [-0.9, 0.9]) box(0.06, 0.3, 0.06, M.wood, sx, 0.15, sz, g);
  box(0.7, 0.1, 1.35, M.cushion, 0, 0.43, -0.3, g);
  const back = box(0.7, 0.1, 0.75, M.cushion, 0, 0.62, 0.62, g); back.rotation.x = 0.75;
  if (y < 1) addCircle(x, z, 0.8);
}
function umbrella(x, z, r = 1.6) {
  cyl(0.04, 0.04, 2.5, M.woodDark, x, 1.25, z);
  const top = new THREE.Mesh(new THREE.ConeGeometry(r, 0.55, 10, 1, true), std(0xf2eadb, 0.9, { side: THREE.DoubleSide }));
  top.position.set(x, 2.55, z); top.castShadow = true; scene.add(top);
}
function sofa(x, z, rot, y = 0, parent = scene) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = rot; parent.add(g);
  box(2.2, 0.38, 0.95, M.wood, 0, 0.22, 0, g); box(2.0, 0.18, 0.8, M.cushion, 0, 0.5, 0.03, g);
  box(2.2, 0.55, 0.16, M.wood, 0, 0.6, -0.42, g); box(2.0, 0.42, 0.18, M.cushion, 0, 0.78, -0.3, g);
  for (const s of [-1, 1]) box(0.14, 0.5, 0.95, M.wood, s * 1.05, 0.45, 0, g);
  for (let k = 0; k < 3; k++) { const p = box(0.45, 0.4, 0.12, k === 1 ? std(0xcfc3ad, 0.95) : M.cushion, -0.6 + k * 0.6, 0.78, -0.15, g); p.rotation.x = -0.25; }
  if (y < 1) addCircle(x, z, 1.2);
}
function lampPost(x, z) {
  cyl(0.05, 0.07, 3.2, M.bronze, x, 1.6, z, scene, 8);
  const l = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 8), M.lamp); l.position.set(x, 3.25, z); scene.add(l);
  addCircle(x, z, 0.25);
}
// Alberca: camastros y sombrillas en el asoleadero (frente al ala poniente y detrás de la alberca)
for (const x of [-7.6, -5, 2.6, 5.2]) lounger(x, 23.4, Math.PI);
umbrella(-6.3, 24.6); umbrella(3.9, 24.6);
for (const x of [-27.2, -24.6, -22]) lounger(x, 27.4, Math.PI);
umbrella(-25.9, 28.8); umbrella(-23.3, 28.8);
lounger(-24.6, 31.4, Math.PI - 0.45); lounger(-21.8, 31.6, Math.PI - 0.45);
umbrella(-17.4, 30.6, 1.9);
// Jardín central: sala bajo los árboles
sofa(0, 10.7, 0); sofa(0, 14.3, Math.PI);
cyl(0.55, 0.4, 0.42, M.stone, 0, 0.21, 12.5); addCircle(0, 12.5, 0.7);
// Jardín poniente con pérgola
{
  const px = -44, pz = 9;
  for (const sx of [-3, 3]) for (const sz of [-2.2, 2.2]) { box(0.22, 2.8, 0.22, M.woodDark, px + sx, 1.4, pz + sz); addCircle(px + sx, pz + sz, 0.3); }
  for (const sz of [-2.2, 2.2]) box(6.6, 0.2, 0.18, M.woodDark, px, 2.85, pz + sz);
  for (let i = -3; i <= 3; i += 0.5) box(0.08, 0.14, 4.8, M.wood, px + i, 2.98, pz);
  flat(rectShape(px - 4, pz - 3, px + 4, pz + 3), paverMat, 0.03);
  lounger(px - 1.2, pz + 0.3, Math.PI / 2 + 0.1); lounger(px + 1.4, pz + 0.3, -Math.PI / 2 - 0.1);
}
// Área de juegos: columpios, torre con resbaladilla, banca circular
{
  const sx = 34, sz = 15.5;
  for (const dx of [-2, 2]) { const a = box(0.12, 2.8, 0.12, M.woodDark, sx + dx, 1.3, sz - 0.6); a.rotation.x = 0.25; const b = box(0.12, 2.8, 0.12, M.woodDark, sx + dx, 1.3, sz + 0.6); b.rotation.x = -0.25; addCircle(sx + dx, sz, 0.5); }
  box(4.3, 0.14, 0.14, M.woodDark, sx, 2.65, sz);
  for (const dx of [-1, 1]) { box(0.55, 0.06, 0.22, M.dark, sx + dx, 0.55, sz); for (const e of [-0.24, 0.24]) box(0.02, 2.1, 0.02, M.metal, sx + dx + e, 1.6, sz, scene, false); }
  const tx0 = 44, tz0 = 23;
  for (const dx of [-0.9, 0.9]) for (const dz of [-0.9, 0.9]) box(0.14, 3.2, 0.14, M.woodDark, tx0 + dx, 1.6, tz0 + dz);
  box(2.0, 0.12, 2.0, M.wood, tx0, 1.5, tz0); box(2.1, 0.9, 2.1, std(0xd9c3a0, 0.8), tx0, 2.4, tz0);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(1.75, 1.0, 4), std(0x6b4a2c, 0.8)); roof.position.set(tx0, 3.35, tz0); roof.rotation.y = Math.PI / 4; roof.castShadow = true; scene.add(roof);
  const slide = box(0.7, 0.06, 3.4, std(0xd0d4d6, 0.4, { metalness: 0.3 }), tx0, 0.8, tz0 - 2.5); slide.rotation.x = -0.5;
  addCircle(tx0, tz0, 1.6); addCircle(tx0, tz0 - 2.6, 0.7);
  const bench = new THREE.Mesh(new THREE.TorusGeometry(2.0, 0.22, 6, 28), M.wood); bench.rotation.x = Math.PI / 2; bench.position.set(39, 0.45, 20); bench.castShadow = true; scene.add(bench);
}
// Barandales con balaustres: borde del asoleadero, terrazas privadas y lindero hacia el golf.
// Frente a la alberca no hay barandal (borde infinito); el paso al campo queda en x 24.5..29.5.
{
  const rail = std(0xf1e8d8, 0.8), bal = [];
  const balustrade = (ax, az, bx, bz) => {
    const dx = bx - ax, dz = bz - az, len = Math.hypot(dx, dz), ang = Math.atan2(dx, dz), cx = (ax + bx) / 2, cz = (az + bz) / 2, y = heightAt(cx, cz);
    box(0.42, 0.14, len, rail, cx, y + 0.95, cz).rotation.y = ang;
    box(0.46, 0.2, len, rail, cx, y + 0.1, cz).rotation.y = ang;
    for (let t = 0.17; t < len; t += 0.34) bal.push({ x: ax + (dx * t) / len, z: az + (dz * t) / len, y: y + 0.18, rot: 0, s: 1 });
    for (let t = 0; t <= len; t += 0.6) addCircle(ax + (dx * t) / len, az + (dz * t) / len, 0.3);
  };
  balustrade(-13.6, 33.4, -20, 39); balustrade(-20, 39, -30, 32);
  balustrade(-60, 44.2, -17, 44.2); balustrade(29.5, 44.2, 60, 44.2);
  balustrade(9, 38.6, 9, 43.3); balustrade(9, 43.3, 24.5, 43.3); balustrade(24.5, 38, 24.5, 43.3);
  addBox(-17, 43.9, 9, 44.5);   // matorral al pie del borde infinito
  instanced(new THREE.CylinderGeometry(0.06, 0.08, 0.7, 6).translate(0, 0.35, 0), rail, bal);
  for (const [x, z] of [[24.5, 44.2], [29.5, 44.2], [-20, 39], [-30, 32]]) box(0.6, 1.3, 0.6, rail, x, 0.65 + heightAt(x, z), z);
}
// Acceso: muro con logo, caseta, plumas, autos
{
  const wall = new THREE.Group(); wall.position.set(-14, 0, -68.6); scene.add(wall);
  box(11, 0.6, 1.0, M.stone, 0, 0.3, 0, wall);
  const wm = std(0xffffff, 0.75, { map: (() => { const t = woodSlats.clone(); t.repeat.set(6, 1); t.needsUpdate = true; return t; })() });
  box(10.4, 3.4, 0.7, wm, 0, 2.3, 0, wall);
  box(11, 0.25, 1.0, M.stone, 0, 4.1, 0, wall);
  for (const s of [-1, 1]) { const lg = new THREE.Mesh(new THREE.PlaneGeometry(6.2, 6.2 * 0.344), new THREE.MeshBasicMaterial({ map: logoTex, transparent: true, toneMapped: false }));
    lg.position.set(0, 2.35, s * 0.37); if (s < 0) lg.rotation.y = Math.PI; wall.add(lg); }
  addBox(-19.6, -69.2, -8.4, -68);
  for (const x of [-6, 6]) { box(1.0, 3.0, 1.0, M.stone, x, 1.5, -70.6); addBox(x - 0.6, -71.2, x + 0.6, -70); }
  box(3.4, 2.8, 3.0, M.stucco, 11, 1.4, -67.4); box(3.8, 0.2, 3.4, M.woodDark, 11, 2.9, -67.4); addBox(9.2, -69, 12.8, -65.8);
  const glass = box(3.42, 1.1, 2.2, M.glass, 11, 1.7, -67.4, scene, false); glass.renderOrder = 1;
  for (const [x, z] of [[-5.5, -78], [5.5, -78], [-5.5, -94], [5.5, -94], [-23.6, -41.5], [23.6, -41.5], [-23.6, -62.5], [23.6, -62.5],
    [-29.6, -12], [-29.6, 12], [30.4, -12], [30.4, 12], [30.4, 38], [-3, -6], [3.2, 2], [-3, 18.6], [-29.4, 22.4]]) lampPost(x, z);
}
function car(x, z, rot, color) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rot; scene.add(g);
  const paint = std(color, 0.25, { metalness: 0.6 });
  box(1.9, 0.75, 4.5, paint, 0, 0.7, 0, g); box(1.7, 0.6, 2.4, paint, 0, 1.35, -0.2, g);
  box(1.72, 0.48, 2.3, M.glass, 0, 1.38, -0.2, g, false);
  for (const sx of [-0.88, 0.88]) for (const sz of [-1.45, 1.45]) { const w = cyl(0.36, 0.36, 0.28, M.rubber, sx, 0.36, sz, g, 14); w.rotation.z = Math.PI / 2; }
  addBox(x - 1.6, z - 2.6, x + 1.6, z + 2.6);
}
car(16.5, -47, 0, 0xe9e7e2); car(19.5, -47, 0, 0x2a2f36); car(-16.5, -56, 0, 0x8b8f94);
// Bandera del hoyo 1
const flagMesh = (() => {
  const y = heightAt(GREEN.x, GREEN.z);
  cyl(0.03, 0.03, 2.6, M.white, GREEN.x, y + 1.3, GREEN.z, scene, 6);
  const cup = new THREE.Mesh(new THREE.CircleGeometry(0.11, 16), M.dark); cup.rotation.x = -Math.PI / 2; cup.position.set(GREEN.x, y + 0.02, GREEN.z); scene.add(cup);
  const ft = canvasTex(128, 80, (g) => { g.fillStyle = '#c9a86a'; g.fillRect(0, 0, 128, 80); g.fillStyle = '#1e3a2a'; g.font = '600 52px Jost, sans-serif'; g.textAlign = 'center'; g.fillText('1', 64, 60); });
  const f = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.56, 8, 1), new THREE.MeshStandardMaterial({ map: ft, side: THREE.DoubleSide }));
  f.geometry.translate(0.45, 0, 0); f.position.set(GREEN.x + 0.02, y + 2.3, GREEN.z); f.castShadow = true; scene.add(f);
  addCircle(GREEN.x, GREEN.z, 0.2);
  return f;
})();
for (const dx of [-2, 2]) { const tm = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), std(0xc9a86a, 0.4, { metalness: 0.5 })); tm.position.set(TEE.x + dx, heightAt(TEE.x, TEE.z) + 0.1, TEE.z); scene.add(tm); }
// Bandera del hoyo 2 (sobre el suelo lejano)
{
  const { x, z } = HOLE2.green;
  cyl(0.05, 0.05, 2.6, M.white, x, FAR_GROUND + 1.3, z, scene, 6);
  const f = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.56), std(0xd9443c, 0.8, { side: THREE.DoubleSide }));
  f.geometry.translate(0.45, 0, 0); f.position.set(x + 0.04, FAR_GROUND + 2.3, z); f.rotation.y = 0.4; scene.add(f);
}

/* =========================================================================
   Alas bajas, jardín central y azotea con jacuzzi (vistas aéreas 1-7 y 3-4)
   ========================================================================= */
const wings = new THREE.Group(); scene.add(wings);   // se ocultan en modo disponibilidad para ver la fachada completa
const court = new THREE.Group(); scene.add(court);   // árboles del jardín central: también se ocultan
const groundSlats = [], roofSlats = [];
{
  const inTex = stuccoTex([[0.06, 0.6, 'glass'], [0.66, 0.92, 'wood']]);
  const frontTex = stuccoTex([[0.05, 0.95, 'glass']]);
  const roofTop = canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = '#f1e9dc'; g.fillRect(0, 0, w, h); g.fillStyle = '#d2c8b8'; g.fillRect(6, 6, w - 12, h - 12);
    g.fillStyle = 'rgba(0,0,0,.14)'; g.fillRect(6, 6, w - 12, 3); g.fillRect(6, 6, 3, h - 12);
    speckle(g, w, h, 400, ['rgba(90,80,60,.08)', 'rgba(255,255,255,.1)']);
  });
  const roofTopMat = std(0xffffff, 0.95, { map: roofTop });
  const cache = {};
  const face = (kind = 'out', len, h) => cache[`${kind}|${len.toFixed(1)}|${h.toFixed(1)}`] ||=
    tiled(kind === 'in' ? inTex : kind === 'front' ? frontTex : sideTexBase, Math.max(1, Math.round(len / 5.5)), Math.max(1, Math.round(h / 3.5)));
  // caras de BoxGeometry: +x, -x, +y, -y, +z, -z
  const wingBox = (x0, x1, z0, z1, y0, y1, f = {}) => {
    const w = x1 - x0, d = z1 - z0, h = y1 - y0;
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [face(f.px, d, h), face(f.nx, d, h), roofTopMat, roofMat, face(f.pz, w, h), face(f.nz, w, h)]);
    m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); m.castShadow = m.receiveShadow = true;
    wings.add(m); buildingMeshes.push(m);
    if (y0 < 1) addBox(x0, z0, x1, z1);
    return m;
  };
  // pérgola de madera: vigas perimetrales, duelas (instanciadas) y postes
  const pergola = (x0, x1, z0, z1, y, { base = 0, parent = scene, posts = [] } = {}) => {
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, w = x1 - x0, d = z1 - z0;
    for (const z of [z0, z1]) box(w + 0.3, 0.22, 0.2, M.woodDark, cx, y, z, parent);
    for (const x of [x0, x1]) box(0.2, 0.22, d, M.woodDark, x, y, cz, parent);
    const list = parent === scene ? groundSlats : roofSlats;
    for (let x = x0 + 0.3; x < x1 - 0.1; x += 0.42) list.push({ x, y: y + 0.16, z: cz, rot: 0, sx: 1, sy: 1, sz: d });
    for (const [px, pz] of posts) { box(0.22, y - base, 0.22, M.woodDark, px, base + (y - base) / 2, pz, parent); if (base < 1) addCircle(px, pz, 0.3); }
  };

  // Ala poniente (izquierda): unidades escalonadas de 2 niveles, pasillo cubierto y remate acristalado hacia la alberca
  const L = [[-20, -14], [-14, -8], [-8, -2], [1, 6.5], [6.5, 12]];
  L.forEach(([z0, z1], i) => wingBox(-23 - (i % 2 ? 0.5 : 0), -9 - (i % 2 ? 1 : 0), z0, z1, 0, i % 2 ? 7.0 : 7.6, { px: 'in' }));
  wingBox(-24.2, -9.4, 12, 22, 0, 7.4, { px: 'in', pz: 'front' });
  pergola(-23.6, -10.2, 22, 24, 3.2, { posts: [[-23.6, 24], [-16.9, 24], [-10.2, 24]] });
  pergola(-24, -10, -2, 1, 3.4);

  // Ala oriente (derecha): más larga, sube a 3 niveles cerca del frente y remata con azotea y jacuzzi
  const Rm = [[-20, -14], [-14, -8], [-8, -2], [1, 6.7], [6.7, 12.3], [12.3, 18]];
  Rm.forEach(([z0, z1], i) => wingBox(9 + (i % 2 ? 1 : 0), 23 + (i % 2 ? 0.5 : 0), z0, z1, 0, i === 5 ? 10.6 : i % 2 ? 7.0 : 7.6, { nx: 'in' }));
  pergola(10, 24, -2, 1, 3.4);
  pergola(11, 22, 13, 17.4, 13.2, { base: 10.6, parent: wings, posts: [[11, 13], [22, 13], [11, 17.4], [22, 17.4]] });
  const Y = 7.2;
  wingBox(9, 24, 18, 38, 0, Y, { nx: 'in', pz: 'front' });
  wingBox(9.8, 23.4, 18, 25, Y, 10.6, { nx: 'in', pz: 'front' });
  pergola(10, 23.6, 38, 40.4, 3.2, { posts: [[10, 40.4], [16.8, 40.4], [23.6, 40.4]] });   // terrazas privadas en planta baja
  // azotea: deck de madera, barandal de vidrio, pérgola, jacuzzi, jardineras y camastros
  flat(rectShape(9.3, 25, 23.7, 37.7), woodDeckMat, Y + 0.05, 0.6, wings);
  box(14.6, 1.0, 0.06, M.glass, 16.5, Y + 0.55, 37.8, wings, false);
  box(0.06, 1.0, 12.8, M.glass, 9.2, Y + 0.55, 31.4, wings, false);
  box(0.06, 1.0, 12.8, M.glass, 23.8, Y + 0.55, 31.4, wings, false);
  pergola(12, 23.4, 25.6, 31.4, Y + 3.0, { base: Y, parent: wings, posts: [[12, 31.4], [23.4, 31.4]] });
  box(3.0, 0.75, 3.0, M.stone, 20.4, Y + 0.38, 34.6, wings);
  const jac = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 2.5), waterMat([0.10, 0.58, 0.66], [0.32, 0.8, 0.84], 0.22));
  jac.rotation.x = -Math.PI / 2; jac.position.set(20.4, Y + 0.77, 34.6); wings.add(jac);
  box(0.9, 0.55, 11, M.stucco, 9.8, Y + 0.28, 31.4, wings); box(10, 0.55, 0.9, M.stucco, 14.6, Y + 0.28, 37.1, wings);
  const roofPlants = [];
  for (let z = 26.5; z <= 36.5; z += 1.1) roofPlants.push({ x: 9.8, z, y: Y + 0.55, s: R(0.7, 1.0) });
  for (let x = 10.5; x <= 19; x += 1.1) roofPlants.push({ x, z: 37.1, y: Y + 0.55, s: R(0.7, 1.0) });
  instanced(plantGeo(9), leafMat, roofPlants, { parent: wings });
  lounger(13.6, 34.2, Math.PI, Y + 0.05, wings); lounger(16.2, 34.2, Math.PI, Y + 0.05, wings);
  sofa(17.6, 28.4, 0, Y + 0.05, wings);   // sala bajo la pérgola

  // jardinera curva entre la alberca y el ala oriente
  box(1.6, 0.55, 8, M.stone, 7.1, 0.28, 28); box(1.3, 0.06, 7.7, M.mulch, 7.1, 0.57, 28); addBox(6.3, 24, 7.9, 32);

  // duelas de todas las pérgolas
  const slatGeo = new THREE.BoxGeometry(0.09, 0.12, 1);
  instanced(slatGeo, M.wood, groundSlats);
  instanced(slatGeo, M.wood, roofSlats, { parent: wings });

  // árboles y palmeras del jardín central
  const pv = [palmGeos(9.5, 1.2, 44), palmGeos(11.5, 1.6, 55)];
  const cp = [[-6.4, -15], [6.6, -11], [-6.2, 4.5], [6.6, 7.5], [-6.4, 16], [6, 19.6]].map(([x, z], i) => ({ x, z, i, s: R(0.9, 1.15), rot: rand() * 6.28 }));
  pv.forEach((v, k) => { const l = cp.filter((c) => c.i % 2 === k); instanced(v.trunk, vegMat, l, { parent: court }); instanced(v.crown, leafMat, l, { parent: court }); });
  cp.forEach((c) => addCircle(c.x, c.z, 0.45));
  const ct = [[-3.6, -7.5, 1.5], [3.8, -2.6, 1.3], [-3.8, 7, 1.4], [3.6, -16, 1.15], [4.2, 16.5, 1.2]].map(([x, z, s]) => ({ x, z, s }));
  instanced(treeGeo(81, 0), vegMat, ct, { parent: court });
  ct.forEach((t) => addCircle(t.x, t.z, 0.45));
}

// Colisiones generales
addBox(-23.2, BZ - 16.7, 23.2, BZ + 0.45);  // bloque principal
addBox(-61, -73, -59, 46); addBox(59, -73, 61, 46);
addBox(-61, -73, -5, -71); addBox(5, -73, 61, -71);
addBox(5.6, -52.5, 13.4, -40.6);           // rampa al sótano
const WORLD = { x0: -182, x1: 182, z0: -138, z1: 228 };

/* =========================================================================
   Personaje
   ========================================================================= */
function makeCharacter() {
  const root = new THREE.Group();
  const skin = std(0xc58f63, 0.7), shirt = std(0xf4f0e6, 0.9), pants = std(0xc7b38b, 0.9), shoe = std(0x5a3e2a, 0.7), hair = std(0x2b1d14, 0.9), shades = std(0x151515, 0.2, { metalness: 0.6 });
  const body = new THREE.Group(); root.add(body);
  const cap = (r, l, mat) => { const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, l, 4, 10), mat); m.castShadow = true; return m; };
  const torso = cap(0.19, 0.36, shirt); torso.position.y = 1.2; torso.scale.set(1, 1, 0.75); body.add(torso);
  const hips = cap(0.17, 0.06, pants); hips.position.y = 0.93; hips.scale.set(1.05, 1, 0.8); body.add(hips);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.115, 16, 12), skin); head.position.y = 1.62; head.castShadow = true; body.add(head);
  const hr = new THREE.Mesh(new THREE.SphereGeometry(0.122, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), hair); hr.position.set(0, 1.635, -0.01); body.add(hr);
  const gl = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.045, 0.03), shades); gl.position.set(0, 1.635, 0.105); body.add(gl);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.1, 8), skin); neck.position.y = 1.5; body.add(neck);
  const limb = (x, y, r, l, mat, mat2) => { const pivot = new THREE.Group(); pivot.position.set(x, y, 0); const m = cap(r, l, mat); m.position.y = -(l / 2 + r * 0.6); pivot.add(m);
    if (mat2) { const s = cap(r * 1.25, l * 0.25, mat2); s.position.y = -0.06; pivot.add(s); } body.add(pivot); return pivot; };
  const legL = limb(-0.09, 0.9, 0.075, 0.68, pants), legR = limb(0.09, 0.9, 0.075, 0.68, pants);
  for (const l of [legL, legR]) { const s = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.07, 0.24), shoe); s.position.set(0, -0.86, 0.04); s.castShadow = true; l.add(s); }
  const armL = limb(-0.25, 1.4, 0.052, 0.5, skin, shirt), armR = limb(0.25, 1.4, 0.052, 0.5, skin, shirt);
  armL.rotation.z = -0.08; armR.rotation.z = 0.08;
  return { root, body, legL, legR, armL, armR };
}
const hero = makeCharacter();
scene.add(hero.root);
const player = { pos: new V3(0, 0, 19.5), vy: 0, yaw: Math.PI, onGround: true, speed: 0, phase: 0, run: false };

/* =========================================================================
   Carrito de golf
   ========================================================================= */
function makeCart() {
  const g = new THREE.Group();
  const white = std(0xf4f2ec, 0.35), beige = std(0xd2bb94, 0.85), green = std(0x1e3a2a, 0.6);
  box(1.25, 0.3, 2.5, white, 0, 0.5, 0, g); box(1.2, 0.5, 0.65, white, 0, 0.8, 0.95, g);
  box(1.18, 0.05, 1.5, M.dark, 0, 0.67, -0.05, g);
  box(1.12, 0.3, 0.62, beige, 0, 0.88, -0.38, g); const sb = box(1.12, 0.52, 0.12, beige, 0, 1.3, -0.7, g); sb.rotation.x = -0.12;
  box(1.38, 0.07, 2.15, white, 0, 2.05, -0.1, g);
  for (const sx of [-0.6, 0.6]) for (const sz of [0.78, -0.95]) box(0.05, 1.35, 0.05, M.dark, sx, 1.37, sz, g);
  const ws = box(1.2, 0.8, 0.02, M.glass, 0, 1.6, 0.8, g, false); ws.rotation.x = -0.12;
  const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.022, 6, 18), M.dark); wheel.position.set(0.3, 1.18, 0.42); wheel.rotation.x = -1.05; g.add(wheel);
  const wheels = [];
  for (const sx of [-0.62, 0.62]) for (const sz of [0.85, -0.85]) { const w = cyl(0.27, 0.27, 0.2, M.rubber, sx, 0.27, sz, g, 16); w.rotation.z = Math.PI / 2; wheels.push(w); }
  for (const [sx, c] of [[-0.22, green], [0.22, std(0xc9a86a, 0.5)]]) { const b = cyl(0.14, 0.14, 0.95, c, sx, 1.25, -1.15, g, 10); b.rotation.x = 0.25; }
  const em = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.34 * 1.42), new THREE.MeshBasicMaterial({ map: emblemTex, transparent: true, toneMapped: false })); em.position.set(0, 0.82, 1.282); g.add(em);
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return { root: g, wheels };
}
const cartModel = makeCart();
scene.add(cartModel.root);
const cart = { pos: new V3(27.2, 0, 5), heading: 0, speed: 0, occupied: false };

/* =========================================================================
   Marcadores de puntos de interés y pines de departamentos
   ========================================================================= */
function iconTex(draw) { return canvasTex(128, 128, (g) => { g.clearRect(0, 0, 128, 128); draw(g); }); }
const camIcon = iconTex((g) => {
  g.fillStyle = 'rgba(17,20,17,.85)'; g.beginPath(); g.arc(64, 64, 54, 0, 7); g.fill();
  g.strokeStyle = '#c9a86a'; g.lineWidth = 6; g.stroke();
  g.strokeStyle = '#f4ede1'; g.lineWidth = 6; g.lineJoin = 'round';
  g.strokeRect(34, 48, 60, 40); g.beginPath(); g.arc(64, 68, 12, 0, 7); g.stroke(); g.fillStyle = '#f4ede1'; g.fillRect(46, 40, 16, 8);
});
const beamMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false,
  uniforms: { uTime: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: 'varying vec2 vUv; uniform float uTime; void main(){ float a = pow(1.-vUv.y, 2.2) * (.55 + .15*sin(uTime*2.)); gl_FragColor = vec4(vec3(1.,.82,.5)*a, a); }',
});
const ringMat = new THREE.MeshBasicMaterial({ color: 0xe3c992, transparent: true, opacity: 0.9, toneMapped: false, depthWrite: false });
const markers = HOTSPOTS.map((h) => {
  const [x, z] = h.pos, y = heightAt(x, z);
  const g = new THREE.Group(); g.position.set(x, y + 0.05, z); scene.add(g);
  const ring = new THREE.Mesh(new THREE.RingGeometry(1.25, 1.45, 48), ringMat); ring.rotation.x = -Math.PI / 2; g.add(ring);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.35, 5, 32, 1, true), beamMat); beam.position.y = 2.5; g.add(beam);
  const icon = new THREE.Sprite(new THREE.SpriteMaterial({ map: camIcon, toneMapped: false, depthTest: false })); icon.scale.setScalar(1.1); icon.position.y = 3.0; icon.renderOrder = 5; g.add(icon);
  return { ...h, group: g, ring, icon, x, z };
});
const pinTexCache = {};
function pinTex(label) {
  return pinTexCache[label] ||= iconTex((g) => {
    g.fillStyle = 'rgba(47,191,113,.25)'; g.beginPath(); g.arc(64, 64, 62, 0, 7); g.fill();
    g.fillStyle = '#2fbf71'; g.beginPath(); g.arc(64, 64, 46, 0, 7); g.fill();
    g.strokeStyle = '#fff'; g.lineWidth = 5; g.stroke();
    g.fillStyle = '#fff'; g.font = '600 38px Jost, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(label, 64, 66);
  });
}
const pins = UNITS.filter((u) => u.status === 'disponible').map((u) => {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: pinTex(u.id), toneMapped: false, depthTest: false, transparent: true }));
  s.scale.setScalar(1.5); s.position.copy(u.center).add(new V3(0, 0, 1.2)); s.renderOrder = 6; s.userData.unit = u; building.add(s); return s;
});

/* =========================================================================
   Entrada: teclado, ratón y táctil
   ========================================================================= */
const keys = new Set();
const input = { x: 0, y: 0, run: false };
const camState = { yaw: 0.35, pitch: 0.2, dist: 7, targetDist: 7, userTouched: 0 };
let mode = 'intro'; // intro | cinematic | play | dispo
let modalOpen = false;

addEventListener('keydown', (e) => {
  if (e.code === 'Tab') { e.preventDefault(); if (mode === 'play') enterDispo(); else if (mode === 'dispo') exitDispo(); return; }
  if (e.code === 'Escape') { if (modalOpen) closeModal(); else if (mode === 'dispo') exitDispo(); return; }
  if (modalOpen) return;
  keys.add(e.code);
  if (e.code === 'KeyE' && mode === 'play') doAction();
  if (e.code === 'KeyG' && mode === 'play') openGallery();
  if (e.code === 'Space' && mode === 'play') { e.preventDefault(); jump(); }
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => keys.clear());

let drag = null;
const pointer = new THREE.Vector2(), raycaster = new THREE.Raycaster();
canvas.addEventListener('pointerdown', (e) => {
  if (drag) return;
  drag = { id: e.pointerId, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now() };
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointermove', (e) => {
  if (drag && e.pointerId === drag.id) {
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY;
    if (mode === 'play') { camState.yaw -= dx * 0.005; camState.pitch = clamp(camState.pitch + dy * 0.004, -0.05, 1.2); camState.userTouched = performance.now(); }
  }
  if (mode === 'dispo' && e.pointerType === 'mouse') hoverUnit(e);
});
canvas.addEventListener('pointerup', (e) => {
  if (!drag || e.pointerId !== drag.id) return;
  const moved = Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy), dt = performance.now() - drag.t;
  drag = null;
  if (moved < 8 && dt < 500) pick(e);
});
canvas.addEventListener('pointercancel', () => { drag = null; });
canvas.addEventListener('wheel', (e) => { if (mode === 'play') camState.targetDist = clamp(camState.targetDist + e.deltaY * 0.01, 3.5, 16); }, { passive: true });

function setPointer(e) { pointer.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); raycaster.setFromCamera(pointer, camera); }
function pick(e) {
  setPointer(e);
  if (mode === 'play') {
    const hit = raycaster.intersectObjects(pins.filter((p) => p.visible), false)[0];
    if (hit) openUnit(hit.object.userData.unit);
    else { const m = raycaster.intersectObjects(markers.map((m) => m.icon), false)[0]; if (m) { const mk = markers.find((k) => k.icon === m.object); openRender(mk); } }
  } else if (mode === 'dispo') {
    const hit = raycaster.intersectObjects(unitPick, false)[0];
    if (hit) openUnit(hit.object.userData.unit);
  }
}
let hovered = null;
function hoverUnit(e) {
  setPointer(e);
  const hit = raycaster.intersectObjects(unitPick, false)[0];
  const u = hit ? hit.object.userData.unit : null;
  if (u !== hovered) { hovered = u; canvas.style.cursor = u ? 'pointer' : ''; highlightChip(u); }
}

// Joystick táctil
const joy = { id: null, cx: 0, cy: 0, x: 0, y: 0 };
const joyEl = $('#joy'), knob = $('#joyKnob');
joyEl.addEventListener('pointerdown', (e) => { const r = joyEl.getBoundingClientRect(); joy.id = e.pointerId; joy.cx = r.left + r.width / 2; joy.cy = r.top + r.height / 2; joyEl.setPointerCapture(e.pointerId); moveJoy(e); });
joyEl.addEventListener('pointermove', (e) => { if (e.pointerId === joy.id) moveJoy(e); });
const endJoy = (e) => { if (e.pointerId !== joy.id) return; joy.id = null; joy.x = joy.y = 0; knob.style.transform = ''; };
joyEl.addEventListener('pointerup', endJoy); joyEl.addEventListener('pointercancel', endJoy);
function moveJoy(e) {
  let dx = e.clientX - joy.cx, dy = e.clientY - joy.cy; const d = Math.hypot(dx, dy), m = 50;
  if (d > m) { dx *= m / d; dy *= m / d; }
  joy.x = dx / m; joy.y = -dy / m; knob.style.transform = `translate(${dx}px, ${dy}px)`;
}
$('#tAction').addEventListener('pointerdown', (e) => { e.preventDefault(); if (mode === 'play') doAction(); });
$('#tJump').addEventListener('pointerdown', (e) => { e.preventDefault(); if (mode === 'play') jump(); });
$('#tRun').addEventListener('pointerdown', (e) => { e.preventDefault(); input.run = !input.run; e.currentTarget.classList.toggle('on', input.run); });

function readInput() {
  let x = 0, y = 0;
  if (keys.has('KeyW') || keys.has('ArrowUp')) y += 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) y -= 1;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
  if (joy.id !== null) { x = joy.x; y = joy.y; }
  input.x = x; input.y = y;
  return keys.has('ShiftLeft') || keys.has('ShiftRight') || input.run || Math.hypot(joy.x, joy.y) > 0.92;
}

/* =========================================================================
   Física simple y colisiones
   ========================================================================= */
function blocked(x, z, r) {
  if (x < WORLD.x0 || x > WORLD.x1 || z < WORLD.z0 || z > WORLD.z1) return true;
  if (inPool(x, z, r + 0.15) || (z > POOL.z && inPool(x, z, r + 1.75))) return true;
  for (const [x0, z0, x1, z1] of colliders.boxes) if (x > x0 - r && x < x1 + r && z > z0 - r && z < z1 + r) return true;
  for (const [cx, cz, cr] of colliders.circles) { const d = cr + r; if (Math.abs(x - cx) < d && Math.abs(z - cz) < d && (x - cx) ** 2 + (z - cz) ** 2 < d * d) return true; }
  return false;
}
function tryMove(pos, dx, dz, r) {
  if (!blocked(pos.x + dx, pos.z + dz, r)) { pos.x += dx; pos.z += dz; return 0; }
  let hit = 1;
  if (!blocked(pos.x + dx, pos.z, r)) pos.x += dx; else if (!blocked(pos.x, pos.z + dz, r)) pos.z += dz; else hit = 2;
  return hit;
}
function jump() { if (!cart.occupied && player.onGround) { player.vy = 5.6; player.onGround = false; } }

/* =========================================================================
   Misiones, zonas y avisos
   ========================================================================= */
const done = new Set();
function renderMissions() {
  $('#missionList').innerHTML = MISSIONS.map((m) => `<li class="${done.has(m.id) ? 'done' : ''}">${m.text}</li>`).join('');
  $('#missionCount').textContent = `${done.size}/${MISSIONS.length}`;
}
$('#missionsToggle').addEventListener('click', () => $('#missions').classList.toggle('collapsed'));
if (innerWidth < 640 || innerHeight < 500) $('#missions').classList.add('collapsed');
function complete(id) {
  if (done.has(id) || !MISSIONS.find((m) => m.id === id)) return;
  done.add(id); renderMissions();
  toast('Objetivo cumplido', MISSIONS.find((m) => m.id === id).text);
  if (done.size === MISSIONS.length) setTimeout(openFinale, 2200);
}
function toast(small, big) {
  const el = document.createElement('div'); el.className = 'toast'; el.innerHTML = `<small>${small}</small><b>${big}</b>`;
  const box = $('#toasts'); box.appendChild(el); while (box.children.length > 2) box.firstChild.remove(); setTimeout(() => el.remove(), 4100);
}
let zoneNow = null, bannerTimer = 0;
function showBanner(name, sub) {
  const b = $('#zoneBanner'); b.querySelector('b').textContent = name; b.querySelector('span').textContent = sub;
  b.classList.add('show'); clearTimeout(bannerTimer); bannerTimer = setTimeout(() => b.classList.remove('show'), 2600);
}
function checkZones(x, z) {
  const zn = ZONES.find((zz) => x > zz.rect[0] && z > zz.rect[1] && x < zz.rect[2] && z < zz.rect[3]) || null;
  if (zn !== zoneNow) { zoneNow = zn; if (zn) showBanner(zn.name, zn.sub); }
}

/* =========================================================================
   Interacción contextual (tecla E)
   ========================================================================= */
let action = null;
const promptEl = $('#prompt');
promptEl.addEventListener('click', () => doAction());
function updateAction() {
  let a = null;
  if (cart.occupied) a = { kind: 'exitCart', label: 'Bajarte del carrito' };
  else {
    const dc = player.pos.distanceTo(cart.pos);
    let best = 3.2;
    if (dc < best) { a = { kind: 'cart', label: 'Subirte al carrito de golf' }; best = dc; }
    for (const m of markers) { const d = Math.hypot(player.pos.x - m.x, player.pos.z - m.z); if (d < 2.6 && d < best) { a = { kind: 'render', label: `Ver render · ${m.name}`, m }; best = d; } }
  }
  const key = a ? a.kind + a.label : '';
  if (key !== (action ? action.kind + action.label : '')) {
    action = a;
    if (a) { promptEl.querySelector('span').textContent = a.label; promptEl.querySelector('kbd').textContent = isTouch ? '●' : 'E'; promptEl.classList.remove('hidden'); }
    else promptEl.classList.add('hidden');
  }
}
function doAction() {
  if (!action) return;
  if (action.kind === 'render') openRender(action.m);
  else if (action.kind === 'cart') enterCart();
  else if (action.kind === 'exitCart') exitCart();
}
function enterCart() {
  cart.occupied = true; complete('carrito');
  cartModel.root.add(hero.root); hero.root.position.set(0.3, 0.14, -0.36); hero.root.rotation.set(0, 0, 0);
  hero.legL.rotation.x = hero.legR.rotation.x = -1.35; hero.armL.rotation.x = hero.armR.rotation.x = -0.9;
  camState.targetDist = 9; camState.pitch = 0.3;
  action = null; updateAction();
}
function exitCart() {
  cart.occupied = false; cart.speed = 0;
  scene.add(hero.root);
  const side = new V3(Math.cos(cart.heading), 0, -Math.sin(cart.heading)).multiplyScalar(1.6);
  const p = cart.pos.clone().add(side);
  if (blocked(p.x, p.z, 0.35)) p.copy(cart.pos).sub(side);
  player.pos.set(p.x, heightAt(p.x, p.z), p.z); player.yaw = cart.heading;
  hero.legL.rotation.x = hero.legR.rotation.x = 0; hero.armL.rotation.x = hero.armR.rotation.x = 0;
  camState.targetDist = 7; action = null; updateAction();
}

/* =========================================================================
   Modales: renders, unidades, galería, final
   ========================================================================= */
const modal = $('#modal'), modalCard = $('#modalCard');
function openModal(html) { modalCard.innerHTML = `<button class="modal-close" data-close aria-label="Cerrar">✕</button>${html}`; modal.classList.remove('hidden'); modalOpen = true; keys.clear(); }
function closeModal() { modal.classList.add('hidden'); modalCard.innerHTML = ''; modalOpen = false; }
modal.addEventListener('click', (e) => { if (e.target.closest('[data-close]')) closeModal(); });
const seen = new Set();
function openRender(m) {
  seen.add(m.id);
  if (['alberca', 'golf', 'juegos', 'acceso'].includes(m.id)) complete(m.id);
  openModal(`<img class="render-img" src="${m.img}" alt="${m.name}">
    <div class="render-body"><div><p class="kicker">Render oficial</p><h3>${m.name}</h3><p>${m.text}</p>
    <p class="render-note">Imagen ilustrativa; puede no coincidir completamente con la construcción final.</p></div>
    <div style="display:flex;gap:8px;flex-wrap:wrap">${m.link ? `<a class="btn btn-gold btn-sm" href="${m.link}">${m.linkText}</a>` : ''}<a class="btn btn-wa btn-sm" href="${WA_GENERAL}" target="_blank" rel="noopener">✆ Preguntar</a><button class="btn btn-ghost btn-sm" data-close>Seguir explorando</button></div></div>`);
}
function openGallery() {
  const items = [...markers,
    { id: 'aerea-1', name: 'Vista aérea del conjunto', img: 'assets/aerea-1.jpg', text: 'Bloque principal al fondo, alas escalonadas alrededor del jardín central y la alberca de borde infinito frente al campo de golf.' },
    { id: 'aerea-2', name: 'Vista aérea desde el golf', img: 'assets/aerea-2.jpg', text: 'El conjunto visto desde el campo de golf, con la alberca, el jardín central y la terraza con jacuzzi del ala oriente.' },
    { id: 'planta', name: 'Planta tipo niveles 1–4', img: 'assets/planta.jpg', text: 'Distribución de los seis departamentos por nivel: Torre B a la izquierda, núcleo de escaleras y elevador al centro, Torre A a la derecha. Todas las terrazas miran al campo de golf.' }];
  openModal(`<div class="gallery"><p class="kicker">Galería</p><h3>Renders de Terra Golf Living</h3><div class="gallery-grid">
    ${items.map((m, i) => `<button data-i="${i}" class="${seen.has(m.id) ? 'seen' : ''}" style="background-image:url('${m.img}')"><span>${m.name}</span></button>`).join('')}</div></div>`);
  modalCard.querySelectorAll('[data-i]').forEach((b) => b.addEventListener('click', () => openRender(items[+b.dataset.i])));
}
function openUnit(u) {
  if (u.status === 'disponible') complete('depa');
  const pct = (v, t) => (v / t * 100).toFixed(2) + '%';
  const hl = `left:${pct(u.px.x0, 1600)};top:${pct(u.px.y0, 900)};width:${pct(u.px.x1 - u.px.x0, 1600)};height:${pct(u.px.y1 - u.px.y0, 900)}`;
  const plan = u.plan
    ? `<div class="plan-row"><img src="assets/planta-${u.plan}.jpg" alt="Planta del departamento" data-zoom><p>Planta tipo de esta columna (niveles 1 a 4). La terraza queda abajo, con vista al campo de golf.<br><br><a href="interiores.html?m=depa&u=${encodeURIComponent(u.id)}" style="color:var(--gold-2)">Recórrelo por dentro en 3D →</a></p></div>`
    : `<p style="font:300 13px/1.5 Jost;color:rgba(244,237,225,.7);margin:0">La distribución del penthouse se comparte con tu asesor.</p>`;
  const price = u.status === 'disponible' ? `<p class="price">${fmtMXN(u.price)}</p>` : u.status === 'vendido' ? '<p class="price" style="color:#e5484d">Vendido</p>' : '<p class="price" style="font-size:22px">Precio por liberar</p>';
  const specs = u.type === 'ph'
    ? '<li><b>Penthouse</b>Nivel 5</li><li><b>Terraza</b>Vista al golf</li>'
    : '<li><b>2</b>Recámaras</li><li><b>2</b>Baños</li><li><b>Terraza</b>Vista al golf</li><li><b>Nivel ' + u.level + '</b>Torre ' + u.tower + '</li>';
  const cta = u.status === 'disponible' ? '✆ Preguntar por este depa' : u.status === 'bloqueado' ? '✆ Avísame cuando se libere' : '✆ Ver otras opciones';
  openModal(`<div class="unit"><div class="unit-media">
      <div class="facade-thumb"><img src="assets/fachada.jpg" alt="Fachada"><div class="hl" style="${hl}"></div></div>${plan}</div>
    <div class="unit-info"><p class="unit-sub">${unitSub(u)}</p><h3>${unitTitle(u)}</h3>
      <span class="chip" style="background:${STATUS_COLOR[u.status]}">${STATUS_LABEL[u.status]}</span>${price}
      <ul class="specs">${specs}</ul>
      <p class="note">Disponibilidad a ${AS_OF}. Precios sujetos a cambio sin previo aviso.</p>
      <div class="unit-actions"><a class="btn btn-wa btn-block" href="${unitWa(u)}" target="_blank" rel="noopener">${cta}</a>
      ${u.plan ? `<a class="btn btn-ghost btn-block btn-sm" href="interiores.html?m=depa&u=${encodeURIComponent(u.id)}">Ver el depa en 3D</a>` : ''}
      ${mode === 'dispo' ? '' : '<button class="btn btn-ghost btn-block btn-sm" id="seeInBuilding">Ver en el edificio</button>'}
      <button class="btn btn-ghost btn-block btn-sm" data-close>Cerrar</button></div></div></div>`);
  const z = modalCard.querySelector('[data-zoom]');
  if (z) z.addEventListener('click', () => openRender({ id: 'planta', name: 'Planta tipo niveles 1–4', img: 'assets/planta.jpg', text: `Tu departamento está en la columna ${u.plan.replace(/(\d)/, '$1 ')} – Torre ${u.tower}. Torre B a la izquierda, núcleo al centro y Torre A a la derecha.` }));
  const sb = modalCard.querySelector('#seeInBuilding');
  if (sb) sb.addEventListener('click', () => { closeModal(); enterDispo(u); });
  highlightChip(u);
}
function openFinale() {
  openModal(`<div class="finale"><img src="assets/emblema.png" alt=""><p class="kicker" style="margin-top:14px">Recorrido completo</p>
    <h3>¿Te imaginas viviendo aquí?</h3><p>Ya conoces Terra Golf Living. Agenda una visita o una videollamada con un asesor y te compartimos planos, precios y formas de pago.</p>
    <div class="row"><a class="btn btn-wa" href="${WA_VISITA}" target="_blank" rel="noopener">✆ Agendar visita</a><button class="btn btn-ghost" id="finDispo">Ver disponibilidad</button><button class="btn btn-ghost" data-close>Seguir explorando</button></div></div>`);
  modalCard.querySelector('#finDispo').addEventListener('click', () => { closeModal(); enterDispo(); });
}

/* =========================================================================
   Modo disponibilidad
   ========================================================================= */
const dispoEl = $('#dispo');
$('#asOf').textContent = AS_OF;
{
  const group = (t) => UNITS.filter((u) => u.tower === t).sort((a, b) => (a.status === 'disponible' ? 0 : 1) - (b.status === 'disponible' ? 0 : 1) || a.level - b.level);
  $('#dispoList').innerHTML = ['A', 'B'].map((t) => `<span class="dispo-group">Torre ${t}</span>` + group(t).map((u) =>
    `<button class="uchip" data-u="${u.id}" style="--c:${STATUS_COLOR[u.status]}"><b>${u.type === 'ph' ? 'PH ' + u.tower + u.id.slice(-1) : u.id}</b>${u.status === 'disponible' ? `<span class="p">${fmtMXN(u.price).replace(' MXN', '')}</span>` : STATUS_LABEL[u.status]}</button>`).join('')).join('');
  $('#dispoList').addEventListener('click', (e) => { const b = e.target.closest('[data-u]'); if (b) openUnit(UNITS.find((u) => u.id === b.dataset.u)); });
}
function highlightChip(u) {
  document.querySelectorAll('.uchip').forEach((c) => c.classList.toggle('active', !!u && c.dataset.u === u.id));
  for (const m of unitPick) m.userData.hl = !!u && m.userData.unit === u;
}
let dispoCam = null, focusUnit = null;
function enterDispo(u = null) {
  if (mode !== 'play') return;
  mode = 'dispo'; focusUnit = u; dispoEl.classList.remove('hidden'); $('#hud').classList.add('hidden');
  unitPick.forEach((m) => (m.visible = true)); pins.forEach((p) => (p.visible = false));
  const fov = THREE.MathUtils.degToRad(camera.fov), t = Math.tan(fov / 2);
  const d = Math.max((BUILDING_H + 14) / (2 * t), (46 + 4) / (2 * t * camera.aspect));
  const ly = BUILDING_H / 2 - 1.5;
  dispoCam = { from: camera.position.clone(), fromLook: camLook.clone(), to: new V3(0, ly, BZ + d), look: new V3(0, ly, BZ), t: 0 };
  wings.visible = court.visible = false;   // vista de rayos X: las alas tapan los niveles bajos de la fachada
  markers.forEach((m) => (m.group.visible = false));
  highlightChip(u);
}
function exitDispo() {
  mode = 'play'; dispoEl.classList.add('hidden'); $('#hud').classList.remove('hidden');
  unitPick.forEach((m) => (m.visible = false)); pins.forEach((p) => (p.visible = true));
  wings.visible = court.visible = true;
  hovered = null; highlightChip(null); canvas.style.cursor = '';
  markers.forEach((m) => (m.group.visible = true));
}
$('#dispoClose').addEventListener('click', exitDispo);
$('#btnDispo').addEventListener('click', () => enterDispo());
$('#btnGallery').addEventListener('click', openGallery);
$('#btnWa').href = WA_GENERAL;

/* =========================================================================
   Minimapa
   ========================================================================= */
const MMS = 1024 / 400; // px por metro en el mapa base
const mmx = (x) => (x + 200) * MMS, mmz = (z) => (z + 155) * MMS;
const mapBase = document.createElement('canvas'); mapBase.width = mapBase.height = 1024;
{
  const g = mapBase.getContext('2d');
  g.drawImage(terrainCanvas, 0, 0, 1024, 1024);
  const rect = (x0, z0, x1, z1, c) => { g.fillStyle = c; g.fillRect(mmx(x0), mmz(z0), (x1 - x0) * MMS, (z1 - z0) * MMS); };
  const poly = (pts, c) => { g.fillStyle = c; g.beginPath(); pts.forEach(([x, z], i) => (i ? g.lineTo(mmx(x), mmz(z)) : g.moveTo(mmx(x), mmz(z)))); g.closePath(); g.fill(); };
  poly(DECK_PTS, '#dccaa6'); rect(-4.5, -73, 4.5, -63, '#8f8a80'); rect(-22, -64, 22, -40, '#a39d92'); rect(-69.5, -72, -63.5, 34, '#8f8a80');
  rect(-28.5, -40, 29.5, -37.5, '#d8c7a6'); rect(-28.5, -40, -25, 22, '#d8c7a6'); rect(25, -40, 29.5, 44, '#d8c7a6'); rect(-25, -2, 25, 1, '#d8c7a6');
  rect(29.5, 18, 31.5, 21.5, '#d8c7a6'); rect(-46, 19, -28.5, 22.5, '#d8c7a6');
  g.fillStyle = '#8a5c3a'; g.beginPath(); g.arc(mmx(39), mmz(20), 8.5 * MMS, 0, 7); g.fill();
  poly(poolPts(0), '#3fc0cf');
  g.strokeStyle = '#c9a86a'; g.lineWidth = 2;
  for (const [x0, z0, x1, z1] of [[-23, BZ - 16, 23, BZ], [-23.5, -20, -9.5, -2], [-24.2, 1, -9.4, 22], [9, -20, 23.5, -2], [9, 1, 24, 38]]) {
    g.fillStyle = '#efe4d0'; g.fillRect(mmx(x0), mmz(z0), (x1 - x0) * MMS, (z1 - z0) * MMS); g.strokeRect(mmx(x0), mmz(z0), (x1 - x0) * MMS, (z1 - z0) * MMS);
  }
  for (const [x, z] of NEIGHBOR_HOUSES) { g.fillStyle = '#d2693a'; g.fillRect(mmx(x - 5), mmz(z - 4.3), 10 * MMS, 8.6 * MMS); }
  g.fillStyle = '#1e3a2a'; g.font = '600 13px Jost, sans-serif'; g.textAlign = 'center'; g.fillText('TERRA', mmx(0), mmz(BZ - 6));
  g.fillStyle = '#f1e8d8'; g.fillRect(mmx(-60), mmz(44), 43 * MMS, 1.2); g.fillRect(mmx(29.5), mmz(44), 30.5 * MMS, 1.2);
}
const mm = $('#minimap'), mctx = mm.getContext('2d');
document.querySelector('.minimap-n').style.display = 'none';
function drawMinimap() {
  const W = mm.width, k = 1.25; // px por metro
  const a = camState.yaw;
  mctx.save(); mctx.clearRect(0, 0, W, W);
  mctx.translate(W / 2, W / 2); mctx.rotate(a);
  const p = cart.occupied ? cart.pos : player.pos;
  mctx.scale(k / MMS, k / MMS); mctx.translate(-mmx(p.x), -mmz(p.z));
  mctx.drawImage(mapBase, 0, 0);
  const dot = (x, z, r, fill, stroke) => { mctx.beginPath(); mctx.arc(mmx(x), mmz(z), r * MMS / k, 0, 7); mctx.fillStyle = fill; mctx.fill(); if (stroke) { mctx.lineWidth = 2 * MMS / k; mctx.strokeStyle = stroke; mctx.stroke(); } };
  for (const m of markers) dot(m.x, m.z, 5, done.has(m.id) || seen.has(m.id) ? '#6c6252' : '#c9a86a', '#111');
  dot(GREEN.x, GREEN.z, 4.5, '#e5484d', '#fff');
  if (!cart.occupied) dot(cart.pos.x, cart.pos.z, 4, '#ffffff', '#1e3a2a');
  mctx.restore();
  // jugador
  const py = cart.occupied ? cart.heading : player.yaw;
  mctx.save(); mctx.translate(W / 2, W / 2); mctx.rotate(a - py + Math.PI);
  mctx.beginPath(); mctx.moveTo(0, -9); mctx.lineTo(7, 8); mctx.lineTo(0, 4); mctx.lineTo(-7, 8); mctx.closePath();
  mctx.fillStyle = '#fff'; mctx.strokeStyle = '#1e3a2a'; mctx.lineWidth = 2; mctx.fill(); mctx.stroke(); mctx.restore();
  // norte
  const nx = W / 2 + Math.sin(a) * (W / 2 - 13), ny = W / 2 - Math.cos(a) * (W / 2 - 13);
  mctx.fillStyle = 'rgba(0,0,0,.55)'; mctx.beginPath(); mctx.arc(nx, ny, 9, 0, 7); mctx.fill();
  mctx.fillStyle = '#e3c992'; mctx.font = '600 11px Jost, sans-serif'; mctx.textAlign = 'center'; mctx.textBaseline = 'middle'; mctx.fillText('N', nx, ny + 1);
}

/* =========================================================================
   Cámara
   ========================================================================= */
const camLook = new V3();
const camRay = new THREE.Raycaster();
function updateFollowCam(dt) {
  const tgt = cart.occupied ? cart.pos.clone().add(new V3(0, 1.8, 0)) : player.pos.clone().add(new V3(0, 1.55, 0));
  if (cart.occupied && performance.now() - camState.userTouched > 1400 && Math.abs(cart.speed) > 0.5) {
    camState.yaw = angLerp(camState.yaw, cart.heading + Math.PI, 1 - Math.exp(-dt * 2.2));
  }
  camState.dist = lerp(camState.dist, camState.targetDist, 1 - Math.exp(-dt * 4));
  const { yaw, pitch } = camState;
  const off = new V3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
  let dist = camState.dist;
  camRay.set(tgt, off); camRay.far = dist;
  const hit = camRay.intersectObjects(buildingMeshes, false)[0];
  if (hit) dist = Math.max(1.2, hit.distance - 0.4);
  const want = tgt.clone().addScaledVector(off, dist);
  want.y = Math.max(want.y, heightAt(want.x, want.z) + 0.4);
  camera.position.lerp(want, 1 - Math.exp(-dt * 12));
  camLook.lerp(tgt, 1 - Math.exp(-dt * 14));
  camera.lookAt(camLook);
}

/* =========================================================================
   Cinemática de entrada
   ========================================================================= */
const cinePath = new THREE.CatmullRomCurve3([
  new V3(-80, 48, 170), new V3(-20, 32, 100), new V3(38, 24, 58), new V3(60, 16, 2), new V3(38, 13, -52),
  new V3(-18, 10, -60), new V3(-46, 12, -6), new V3(-30, 9.5, 36), new V3(-7, 5.5, 39), new V3(0.8, 3.6, 27),
]);
let cineT = 0;
const CINE_DUR = 15;
function startCinematic() {
  mode = 'cinematic'; cineT = 0;
  $('#letterbox').classList.remove('hidden');
}
function endCinematic() {
  if (mode !== 'cinematic') return;
  mode = 'play'; $('#letterbox').classList.add('hidden'); $('#hud').classList.remove('hidden');
  if (isTouch) { $('#touch').classList.remove('hidden'); $('#controlsHint').style.display = 'none'; }
  camState.yaw = Math.atan2(camera.position.x - player.pos.x, camera.position.z - player.pos.z);
  camState.pitch = 0.2;
  showBanner('Terra Golf Living', 'Mazatlán, Sinaloa');
  setTimeout(() => toast('Bienvenido', isTouch ? 'Usa el joystick para caminar' : 'Usa W A S D para caminar'), 2800);
  setTimeout(() => { const h = $('#controlsHint'); if (h) h.style.opacity = '0'; }, 16000);
}
$('#skipBtn').addEventListener('click', () => { cineT = CINE_DUR; });

/* =========================================================================
   Bucle principal
   ========================================================================= */
const clock = new THREE.Clock();
let mmTick = 0, elapsed = 0;
function updatePlayer(dt) {
  const run = readInput();
  if (cart.occupied) return updateCart(dt);
  const a = camState.yaw;
  const fx = -Math.sin(a), fz = -Math.cos(a), rx = Math.cos(a), rz = -Math.sin(a);
  let mx = fx * input.y + rx * input.x, mz = fz * input.y + rz * input.x;
  const mag = Math.min(1, Math.hypot(mx, mz));
  const target = mag > 0.05 ? (run ? 7.5 : 3.8) * mag : 0;
  player.speed = lerp(player.speed, target, 1 - Math.exp(-dt * 10));
  if (mag > 0.05) { const l = Math.hypot(mx, mz); mx /= l; mz /= l; player.yaw = angLerp(player.yaw, Math.atan2(mx, mz), 1 - Math.exp(-dt * 12)); }
  if (player.speed > 0.05) {
    const dir = new V3(Math.sin(player.yaw), 0, Math.cos(player.yaw));
    tryMove(player.pos, dir.x * player.speed * dt, dir.z * player.speed * dt, 0.35);
  }
  const ground = heightAt(player.pos.x, player.pos.z);
  player.vy -= 16 * dt; player.pos.y += player.vy * dt;
  if (player.pos.y <= ground) { player.pos.y = ground; player.vy = 0; player.onGround = true; }
  // animación
  const amt = clamp(player.speed / 3.8, 0, 1.6);
  player.phase += dt * (4 + player.speed * 1.6);
  const s = Math.sin(player.phase) * 0.62 * Math.min(1, amt) * (player.onGround ? 1 : 0.3);
  hero.legL.rotation.x = s; hero.legR.rotation.x = -s; hero.armL.rotation.x = -s * 0.8; hero.armR.rotation.x = s * 0.8;
  hero.body.position.y = Math.abs(Math.cos(player.phase)) * 0.05 * Math.min(1, amt) + (amt < 0.05 ? Math.sin(elapsed * 2) * 0.008 : 0);
  hero.body.rotation.x = Math.min(1, amt) * 0.08;
  hero.root.position.copy(player.pos); hero.root.rotation.y = player.yaw;
  if (Math.hypot(player.pos.x - GREEN.x, player.pos.z - GREEN.z) < 9) complete('green');
}
function updateCart(dt) {
  const thr = input.y, steer = input.x;
  const maxF = 11, maxR = 4;
  if (thr > 0) cart.speed += thr * 6 * dt; else if (thr < 0) cart.speed += thr * (cart.speed > 0 ? 12 : 4) * dt;
  else cart.speed -= Math.sign(cart.speed) * Math.min(Math.abs(cart.speed), 3 * dt);
  cart.speed = clamp(cart.speed, -maxR, maxF);
  cart.heading -= steer * 1.6 * dt * clamp(cart.speed / 5, -1, 1);
  const dx = Math.sin(cart.heading) * cart.speed * dt, dz = Math.cos(cart.heading) * cart.speed * dt;
  const hit = tryMove(cart.pos, dx, dz, 1.15);
  if (hit === 2) cart.speed *= -0.25; else if (hit === 1) cart.speed *= 0.97;
  if (Math.hypot(cart.pos.x - GREEN.x, cart.pos.z - GREEN.z) < 9) complete('green');
  player.pos.copy(cart.pos);
}
function placeCart(dt) {
  const fx = Math.sin(cart.heading), fz = Math.cos(cart.heading);
  const hF = heightAt(cart.pos.x + fx * 1.1, cart.pos.z + fz * 1.1), hB = heightAt(cart.pos.x - fx * 1.1, cart.pos.z - fz * 1.1);
  const hL = heightAt(cart.pos.x + fz * 0.6, cart.pos.z - fx * 0.6), hR = heightAt(cart.pos.x - fz * 0.6, cart.pos.z + fx * 0.6);
  cart.pos.y = (hF + hB + hL + hR) / 4;
  cartModel.root.position.copy(cart.pos);
  cartModel.root.rotation.set(-Math.atan2(hF - hB, 2.2), cart.heading, Math.atan2(hL - hR, 1.2), 'YXZ');
  for (const w of cartModel.wheels) w.rotation.x += cart.speed * dt / 0.27;
}

function tick() {
  frame(Math.min(clock.getDelta(), 0.05));
  requestAnimationFrame(tick);
}
function frame(dt) {
  elapsed += dt;
  skyUniforms.uTime.value = elapsed; beamMat.uniforms.uTime.value = elapsed;
  for (const u of waterUniforms) u.uTime.value = elapsed;
  flagMesh.rotation.y = Math.sin(elapsed * 2.3) * 0.25 + 0.3;

  if (mode === 'intro') {
    const t = elapsed * 0.04;
    camera.position.set(Math.sin(t) * 80, 30, 6 + Math.cos(t) * 80); camLook.set(0, 8, -4); camera.lookAt(camLook);
  } else if (mode === 'cinematic') {
    cineT += dt;
    const u = smooth(0, 1, Math.min(1, cineT / CINE_DUR));
    camera.position.copy(cinePath.getPointAt(u));
    const look = new V3(0, 9, BZ + 4).lerp(player.pos.clone().add(new V3(0, 1.55, 0)), smooth(0.78, 1, u));
    camLook.copy(look); camera.lookAt(camLook);
    if (cineT >= CINE_DUR) endCinematic();
  } else if (mode === 'play') {
    if (!modalOpen) updatePlayer(dt); else { input.x = input.y = 0; }
    updateFollowCam(dt);
    updateAction();
    checkZones(player.pos.x, player.pos.z);
  } else if (mode === 'dispo' && dispoCam) {
    dispoCam.t = Math.min(1, dispoCam.t + dt / 1.4);
    const k = smooth(0, 1, dispoCam.t);
    camera.position.lerpVectors(dispoCam.from, dispoCam.to, k);
    camLook.lerpVectors(dispoCam.fromLook, dispoCam.look, k); camera.lookAt(camLook);
    for (const m of unitPick) {
      const u = m.userData.unit, hl = m.userData.hl || hovered === u;
      m.material.opacity = (hl ? 0.6 : u.status === 'disponible' ? 0.36 : 0.27) * k;
      m.children[0].material.opacity = (hl ? 1 : 0.75) * k;
    }
  }

  placeCart(dt);

  // marcadores y pines
  for (const m of markers) { const p = 1 + Math.sin(elapsed * 3 + m.x) * 0.06; m.ring.scale.set(p, p, 1); m.icon.position.y = 3 + Math.sin(elapsed * 2 + m.z) * 0.15; }
  const showPins = mode === 'play' && player.pos.z > BZ - 2 && player.pos.z < 60 && Math.abs(player.pos.x) < 40;
  for (const p of pins) { p.visible = showPins; p.material.opacity = 0.75 + Math.sin(elapsed * 3) * 0.25; }

  // sol y sombras siguen al jugador
  const focus = mode === 'play' ? player.pos : new V3(0, 0, 0);
  sun.target.position.copy(focus); sun.position.copy(focus).addScaledVector(SUN_DIR, 120);
  sky.position.copy(camera.position);

  if (mode === 'play' && (mmTick++ % 2 === 0)) drawMinimap();
  renderer.render(scene, camera);
}

/* =========================================================================
   Arranque
   ========================================================================= */
renderMissions();
hero.root.position.copy(player.pos); hero.root.rotation.y = player.yaw;
manager.onProgress = (_, loaded, total) => { $('#loaderBar').style.width = `${(loaded / total) * 100}%`; };
manager.onLoad = () => {
  $('#loaderBar').style.width = '100%';
  $('#loaderText').textContent = 'Listo';
  const b = $('#startBtn'); b.disabled = false;
  $('#introHint').textContent = isTouch ? 'Joystick para caminar · arrastra para girar la cámara' : 'Teclado W A S D · ratón para girar · E para interactuar';
};
manager.onError = (url) => { $('#loaderText').textContent = 'No se pudo cargar ' + url; };
$('#startBtn').addEventListener('click', () => {
  $('#intro').classList.add('hidden');
  startCinematic();
});
addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight);
});
// Ganchos para pruebas automáticas (no afectan al usuario)
window.__terra = { scene, camera, renderer, player, cart, camState, keys, complete, enterDispo, UNITS, step: (n = 1, dt = 1 / 30) => { for (let i = 0; i < n; i++) frame(dt); return mode; } };
requestAnimationFrame(tick);
