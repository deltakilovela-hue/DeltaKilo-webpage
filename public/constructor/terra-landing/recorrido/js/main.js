import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  UNITS, HOTSPOTS, MISSIONS, ZONES, FACADE_PX, STATUS_LABEL, STATUS_COLOR,
  fmtMXN, unitTitle, unitSub, unitWa, WA_GENERAL, WA_VISITA, AS_OF, waLink, WHATSAPP,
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
const skyUniforms = { sunDir: { value: SUN_DIR }, uTime: { value: 0 }, uZen: { value: new V3(.30, .50, .80) }, uMid: { value: new V3(.62, .74, .90) },
  uHor: { value: new V3(1, .80, .62) }, uCloud: { value: new V3(1, .97, .93) }, uGlow: { value: 1 }, uDisk: { value: 1 }, uStars: { value: 0 },
  uMoonDir: { value: new V3(0.5, 0.6, -0.6).normalize() } };
const sky = new THREE.Mesh(
  new THREE.SphereGeometry(1500, 48, 24),
  new THREE.ShaderMaterial({
    uniforms: skyUniforms, side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false,
    vertexShader: `varying vec3 vDir; void main(){ vDir = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position,1.); gl_Position = p.xyww; }`,
    fragmentShader: `
      varying vec3 vDir; uniform vec3 sunDir, uZen, uMid, uHor, uCloud, uMoonDir; uniform float uTime, uGlow, uDisk, uStars;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
      float hash3(vec3 p){ return fract(sin(dot(p, vec3(127.1,311.7,74.7)))*43758.5453); }
      float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
      float fbm(vec2 p){ float v=0., a=.5; for(int i=0;i<5;i++){ v+=a*noise(p); p*=2.03; a*=.5; } return v; }
      void main(){
        vec3 d = normalize(vDir); float h = d.y;
        vec3 c = mix(uHor, uMid, smoothstep(0.,.22,h)); c = mix(c, uZen, smoothstep(.22,.85,h));
        if(h < 0.) c = mix(uHor, uHor*vec3(.86,.84,.86), clamp(-h*5.,0.,1.));
        float sd = max(dot(d, sunDir), 0.);
        c += (vec3(1.,.62,.32)*pow(sd,6.)*.42 + vec3(1.,.82,.55)*pow(sd,48.)*.7)*uGlow + vec3(1.,.96,.85)*smoothstep(.9992,.9996,sd)*1.6*uDisk;
        if(uStars > 0. && h > 0.){
          vec3 q = d*380.; vec3 id = floor(q); float r = hash3(id);
          if(r > .9955){ float s = smoothstep(.45,0.,length(fract(q)-.5)); float tw = .65+.35*sin(uTime*(1.5+r*3.)+r*80.);
            c += mix(vec3(.75,.82,1.), vec3(1.,.92,.8), fract(r*37.))*s*tw*uStars*smoothstep(0.,.12,h)*(.6+.8*fract(r*91.)); }
          float band = exp(-pow(dot(d, normalize(vec3(.35,.25,.9))),2.)*14.) * fbm(d.xz*6./(h+.3));
          c += vec3(.55,.6,.8)*band*.07*uStars*smoothstep(0.,.3,h);
          float md = max(dot(d, uMoonDir), 0.);
          c += vec3(.96,.94,.88)*smoothstep(.99955,.9997,md)*1.3*uStars + vec3(.5,.6,.8)*pow(md,90.)*.25*uStars;
        }
        if(h > 0.){
          vec2 uv = d.xz/(h+.15)*1.1 + vec2(uTime*.006, uTime*.002);
          float n = fbm(uv*1.4);
          float cl = smoothstep(.52,.82,n) * smoothstep(0.,.18,h);
          vec3 cc = mix(uCloud*vec3(1.,.86,.75), uCloud, smoothstep(.0,.6,h));
          cc = mix(cc, vec3(1.,.70,.48), pow(sd,3.)*.7*uGlow);
          c = mix(c, cc, cl*.85);
        }
        gl_FragColor = vec4(c, 1.);
      }`,
  }),
);
sky.renderOrder = -1;
scene.add(sky);

/* =========================================================================
   Hora del día: el sol real de Mazatlán (23.2° N, 106.4° O) según la fecha de hoy,
   con amanecer, atardecer sobre el mar y noche con luna y estrellas
   ========================================================================= */
const LAT = 23.22 * Math.PI / 180;
const DOY = (() => { const d = new Date(); return Math.floor((d - new Date(d.getFullYear(), 0, 0)) / 864e5); })();
const DECL = 23.44 * Math.PI / 180 * Math.sin(2 * Math.PI * (284 + DOY) / 365);
const EOT = (() => { const b = 2 * Math.PI * (DOY - 81) / 364; return 9.87 * Math.sin(2 * b) - 7.53 * Math.cos(b) - 1.5 * Math.sin(b); })();   // minutos
// el sitio mira al suroeste: el norte queda entre −z (noreste) y −x (noroeste)
const NORTH = new V3(-Math.SQRT1_2, 0, -Math.SQRT1_2), EAST = new V3(Math.SQRT1_2, 0, -Math.SQRT1_2);
function solarDir(h, out = new V3()) {
  const H = (h + (-106.42 + 105) / 15 + EOT / 60 - 12) * Math.PI / 12;   // hora solar (Mazatlán usa UTC−7 todo el año)
  const el = Math.asin(Math.sin(LAT) * Math.sin(DECL) + Math.cos(LAT) * Math.cos(DECL) * Math.cos(H));
  const az = Math.atan2(-Math.cos(DECL) * Math.sin(H), Math.sin(DECL) * Math.cos(LAT) - Math.cos(DECL) * Math.sin(LAT) * Math.cos(H));
  return out.copy(NORTH).multiplyScalar(Math.cos(az) * Math.cos(el)).addScaledVector(EAST, Math.sin(az) * Math.cos(el)).setY(Math.sin(el));
}
function solarCross(elDeg, pm) {
  const s = Math.sin(elDeg * Math.PI / 180), v = new V3(); let a = pm ? 12 : 2, b = pm ? 22 : 12;
  for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if ((solarDir(m, v).y > s) === pm) a = m; else b = m; }
  return (a + b) / 2;
}
const SUNRISE = solarCross(-0.83, false), SUNSET = solarCross(-0.83, true), SOLAR_NOON = 12 + 1.42 / 15 - EOT / 60;
// elevación del sol (grados) → luz del sol, cielo, bruma y exposición
const TOD_KEYS = [
  { e: -14, sun: [0.55, 0.66, 0.95], si: 0.5, sky: [0.34, 0.42, 0.66], gnd: [0.09, 0.09, 0.12], hi: 0.5, fog: [0.035, 0.05, 0.10],
    zen: [0.01, 0.018, 0.05], mid: [0.025, 0.04, 0.10], hor: [0.06, 0.08, 0.17], cloud: [0.10, 0.12, 0.19], glow: 0, exp: 1.0 },
  { e: -8, sun: [0.55, 0.62, 0.9], si: 0.04, sky: [0.38, 0.40, 0.62], gnd: [0.14, 0.12, 0.14], hi: 0.55, fog: [0.16, 0.15, 0.26],
    zen: [0.03, 0.05, 0.14], mid: [0.12, 0.10, 0.24], hor: [0.38, 0.22, 0.30], cloud: [0.22, 0.17, 0.25], glow: 0.15, exp: 1.02 },
  { e: -4, sun: [0.8, 0.5, 0.5], si: 0.1, sky: [0.55, 0.50, 0.70], gnd: [0.26, 0.20, 0.20], hi: 0.68, fog: [0.46, 0.36, 0.46],
    zen: [0.08, 0.11, 0.30], mid: [0.36, 0.23, 0.42], hor: [0.92, 0.44, 0.32], cloud: [0.55, 0.32, 0.38], glow: 0.55, exp: 1.05 },
  { e: 0, sun: [1.0, 0.47, 0.24], si: 1.0, sky: [0.86, 0.66, 0.66], gnd: [0.5, 0.38, 0.3], hi: 0.95, fog: [0.95, 0.6, 0.46],
    zen: [0.20, 0.27, 0.55], mid: [0.78, 0.46, 0.50], hor: [1.0, 0.50, 0.27], cloud: [1.0, 0.56, 0.42], glow: 1.0, exp: 1.05 },
  { e: 6, sun: [1.0, 0.66, 0.40], si: 1.9, sky: [0.88, 0.80, 0.80], gnd: [0.48, 0.40, 0.29], hi: 1.25, fog: [0.95, 0.74, 0.60],
    zen: [0.27, 0.42, 0.74], mid: [0.74, 0.66, 0.72], hor: [1.0, 0.66, 0.44], cloud: [1.0, 0.76, 0.6], glow: 0.9, exp: 1.05 },
  { e: 20, sun: [1.0, 0.83, 0.64], si: 2.35, sky: [0.84, 0.89, 1.0], gnd: [0.48, 0.42, 0.29], hi: 1.55, fog: [0.92, 0.82, 0.73],
    zen: [0.30, 0.50, 0.80], mid: [0.62, 0.74, 0.90], hor: [1.0, 0.80, 0.62], cloud: [1.0, 0.97, 0.93], glow: 1.0, exp: 1.05 },
  { e: 45, sun: [1.0, 0.95, 0.87], si: 2.7, sky: [0.80, 0.88, 1.0], gnd: [0.48, 0.44, 0.34], hi: 1.6, fog: [0.84, 0.87, 0.90],
    zen: [0.20, 0.43, 0.84], mid: [0.50, 0.69, 0.92], hor: [0.84, 0.89, 0.94], cloud: [1.0, 1.0, 1.0], glow: 0.45, exp: 1.0 },
];
const TOD = { h: solarCross(20, true), target: null, play: false, dirty: true, el: 20, lamps: 0, night: 0, hemiI: 1.55, ind: 0, touched: false, sunsetT: 0 };
const LIGHT_DIR = SUN_DIR.clone(), MOON_DIR = new V3();
const WIN_MATS = [], HILL_MATS = [], GLOW_MATS = [], GLOW_OF = new Map();   // ventanas que se encienden y halos de las lámparas
const NIGHT_U = { uWin: { value: 0 }, uTint: { value: new V3(1, 1, 1) } };
const skyC = new THREE.Color(), warmC = new THREE.Color().setRGB(1, 0.93, 0.84, THREE.SRGBColorSpace);
// fachada con el render: de noche se oscurece y las ventanas (los tonos oscuros del render) se iluminan
function nightBasic(mat) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uWin = NIGHT_U.uWin; sh.uniforms.uTint = NIGHT_U.uTint;
    sh.fragmentShader = 'uniform float uWin; uniform vec3 uTint;\n' + sh.fragmentShader.replace('#include <map_fragment>',
      '#include <map_fragment>\n{ float lum = dot(diffuseColor.rgb, vec3(.299,.587,.114)); diffuseColor.rgb = diffuseColor.rgb * uTint + vec3(1.,.66,.36) * smoothstep(.10,.025,lum) * uWin; }');
  };
  mat.customProgramCacheKey = () => 'nightBasic';
  return mat;
}
function todSample(e) {
  let i = 0; while (i < TOD_KEYS.length - 2 && e > TOD_KEYS[i + 1].e) i++;
  const A = TOD_KEYS[i], B = TOD_KEYS[i + 1], k = clamp((e - A.e) / (B.e - A.e), 0, 1), o = {};
  for (const key in A) o[key] = Array.isArray(A[key]) ? A[key].map((v, j) => lerp(v, B[key][j], k)) : lerp(A[key], B[key], k);
  return o;
}
function applyTOD() {
  solarDir(TOD.h, SUN_DIR);
  const e = Math.asin(clamp(SUN_DIR.y, -1, 1)) * 180 / Math.PI, k = todSample(e); TOD.el = e;
  MOON_DIR.copy(SUN_DIR).negate(); MOON_DIR.y = Math.max(MOON_DIR.y, 0.08); MOON_DIR.normalize();   // luna llena: sale cuando se mete el sol
  LIGHT_DIR.copy(e < -6.5 ? MOON_DIR : SUN_DIR); LIGHT_DIR.y = Math.max(LIGHT_DIR.y, 0.04); LIGHT_DIR.normalize();
  sun.color.setRGB(...k.sun, THREE.SRGBColorSpace); sun.intensity = k.si;
  skyC.setRGB(...k.sky, THREE.SRGBColorSpace); hemi.groundColor.setRGB(...k.gnd, THREE.SRGBColorSpace); TOD.hemiI = k.hi;
  scene.fog.color.setRGB(...k.fog, THREE.SRGBColorSpace);
  const U = skyUniforms;
  U.uZen.value.set(...k.zen); U.uMid.value.set(...k.mid); U.uHor.value.set(...k.hor); U.uCloud.value.set(...k.cloud);
  U.uGlow.value = k.glow; U.uDisk.value = smooth(-1.5, 0.5, e); U.uStars.value = smooth(-4, -12, e); U.uMoonDir.value.copy(MOON_DIR);
  renderer.toneMappingExposure = k.exp;
  TOD.lamps = smooth(5, -2, e); TOD.night = smooth(-3, -12, e);
  M.lamp.emissiveIntensity = 2.2 + 2.8 * TOD.lamps;
  for (const m of WIN_MATS) m.emissiveIntensity = TOD.lamps * (m.userData.glowK ?? 0.85);
  for (const m of GLOW_MATS) { m.opacity = TOD.lamps * (m.userData.peak ?? 1); m.visible = TOD.lamps > 0.01; }
  NIGHT_U.uWin.value = TOD.lamps * 0.75;
  const dk = clamp(k.si / 2.35 * 0.72 + k.hi / 1.55 * 0.28, 0.13, 1.08);
  NIGHT_U.uTint.value.set(lerp(1, k.sun[0], 0.3) * dk, lerp(1, k.sun[1], 0.3) * dk, lerp(1, k.sun[2], 0.3) * dk);
  for (const u of waterUniforms) { u.uFog.value.set(...k.fog); u.uNight.value = TOD.night; }
  for (const m of HILL_MATS) m.color.copy(m.userData.base).lerp(scene.fog.color, 0.55 * Math.max(0, 1 - dk)).multiplyScalar(Math.min(1, dk * 1.1));
  TOD.dirty = false;
}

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
/* Límites según las indicaciones del cliente (dic 2026): al oriente (+x) hay un lote baldío ajeno a Terra;
   al poniente (−x) la calle es del fraccionamiento de enfrente, pero la banqueta de ese lado sí es de Terra. */
const PROP = { x0: -33, x1: 32.5, z0: -72, z1: 46 };              // terreno de Terra (banqueta poniente incluida)
const LOT = { x0: 32.5, x1: 66, z0: -76, z1: 46 };                // lote baldío vecino, sin amenidades
const NSTREET = { x0: -41, x1: -33.2 };                           // calle del fraccionamiento poniente
const PG = { x: 0, z: -9, r: 5.2 };                               // área de juegos, en el jardín central
// Acceso como en el render: viendo la fachada desde la plaza, a la izquierda (oriente) baja la rampa al sótano, al centro
// está el muro con el logo y dos cajones, y a la derecha (poniente) sube la rampa techada a la recepción.
// La plaza queda más baja que la recepción; desde la calle se baja a ella en pendiente suave.
const PLZ = -0.9;
const PLAZA = { x0: -22, x1: 22, z0: -64, z1: -41, apron: -58 };   // de z0 a apron: pendiente desde la calle
const PAD = { x1: -10.2, z0: -44 };                                 // llegada a la recepción, bajo el techo y al nivel de la recepción
const UP = { x0: -21.7, x1: -13.6, z0: -57, z1: -44 };             // rampa que sube a la recepción
const STEPS = { x0: 7.3, x1: 12.3, z0: -43.6, z1: -41 };            // escalinata peatonal
// Sótano: estacionamiento bajo el bloque principal
const BASE_Y = -3.6, BASE_H = 3.25;
const RAMP = { x0: 15.0, x1: 21.4, z0: -58, z1: -41 };
const BASE = { x0: -22.8, x1: 22.8, z0: -41, z1: -25.6 };
const RAMP_SW = -49.5;                                             // a media rampa se pasa del nivel de la plaza al del sótano
const rampY = (z) => lerp(PLZ, BASE_Y, clamp((z - RAMP.z0) / (RAMP.z1 - RAMP.z0), 0, 1));
const upY = (z) => lerp(PLZ, 0, clamp((z - UP.z0) / (UP.z1 - UP.z0), 0, 1));
const inSunk = (x, z) => x > PLAZA.x0 && x < PLAZA.x1 && z > PLAZA.z0 && z < PLAZA.z1 && !(x < PAD.x1 && z > PAD.z0);
// recorta el suelo (terreno y plano lejano) en la rampa y, bajo la plaza, dentro del volumen del sótano
const HOLE_VS = (sh) => sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWh;')
  .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWh = (modelMatrix * vec4(transformed, 1.0)).xyz;');
const HOLE_FS = (sh) => sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWh;')
  .replace('void main() {', `void main() {
  if (vWh.x > ${RAMP.x0.toFixed(2)} && vWh.x < ${RAMP.x1.toFixed(2)} && vWh.z > ${RAMP.z0.toFixed(2)} && vWh.z < ${RAMP.z1.toFixed(2)}) discard;
  if (vWh.x > ${PLAZA.x0.toFixed(2)} && vWh.x < ${PLAZA.x1.toFixed(2)} && vWh.z > ${PLAZA.z0.toFixed(2)} && vWh.z < ${PLAZA.z1.toFixed(2)} && !(vWh.x < ${PAD.x1.toFixed(2)} && vWh.z > ${PAD.z0.toFixed(2)})) discard;
  if (vWh.x > -23.4 && vWh.x < 23.4 && vWh.z > -41.6 && vWh.z < -25.0 && vWh.y < -0.25) discard;`);
const inRampXZ = (x, z, m = 0) => x > RAMP.x0 - m && x < RAMP.x1 + m && z > RAMP.z0 - m && z < RAMP.z1 + m;
const inSteps = (x, z, m = 0) => x > STEPS.x0 - m && x < STEPS.x1 + m && z > STEPS.z0 - m && z < STEPS.z1 + m;
// piso de la plaza de acceso, sus rampas y la escalinata (null fuera de ellas)
function accessY(x, z) {
  if (inRampXZ(x, z)) return rampY(z);
  if (!inSunk(x, z)) return null;
  if (x > UP.x0 && x < UP.x1 && z > UP.z0) return upY(z);
  if (inSteps(x, z)) return lerp(PLZ, 0, (z - STEPS.z0) / (STEPS.z1 - STEPS.z0));
  return lerp(0, PLZ, clamp((z - PLAZA.z0) / (PLAZA.apron - PLAZA.z0), 0, 1));
}
const surfY = (x, z) => accessY(x, z) ?? heightAt(x, z);
/* Entorno según la vista satelital (Google Maps, dic 2026). El desarrollo mira al suroeste:
   −z = noreste (C. del Flamenco y Av. del Delfín), +z = suroeste (campo de golf),
   −x = noroeste (Green Drive), +x = sureste (edificio largo y Mazatlán International Center). */
const GREEN = { x: 4, z: 196, r: 13 };   // hoyo 1: sale del paso al campo junto al ala oriente y termina frente al desarrollo
const TEE = { x: 33, z: 58 };
const FAIRWAY = [[33, 58], [31, 92], [24, 128], [13, 164], [4, 196]];
const HOLE_W = { tee: { x: -128, z: -4 }, green: { x: -54, z: 146, r: 12 }, fairway: [[-128, -4], [-112, 40], [-86, 86], [-62, 128], [-54, 146]] };   // hoyo vecino, sale junto a Green Drive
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
const WATER_Y = -0.13, POOL_FLOOR = -1.25;
// tramo frontal (borde infinito): no se puede cruzar
function poolFrontArc(x, z) { if (z <= POOL.z) return false; const t = Math.atan2((z - POOL.z) / POOL.rz, (x - POOL.x) / POOL.rx); return t > 0.35 && t < Math.PI - 0.35; }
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
  const fws = [FAIRWAY, HOLE2.fairway, HOLE_W.fairway, ...FAR_FAIRWAYS];
  g.strokeStyle = '#5f893b'; for (const fw of fws) stroke(g, fw, 74);
  for (const fw of fws) stripes(g, size, (k) => stroke(k, fw, 34), '#6ea842', '#79b24c', 5 * S, 0.6);
  for (const t of [TEE, HOLE2.tee, HOLE_W.tee]) stripes(g, size, (k) => { k.beginPath(); k.arc(X(t.x), Z(t.z), 6 * S, 0, 7); k.fill(); }, '#80b955', '#89c05c', 1.2 * S, 0);
  for (const gr of [GREEN, HOLE2.green, HOLE_W.green]) stripes(g, size, (k) => ell(k, gr.x, gr.z, gr.r, gr.r * 0.85, 0.3), '#86c157', '#90c960', 1.4 * S, 0.9);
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
  layer(g, (c) => c.fillRect(tx(PROP.x0), tz(PROP.z0), (PROP.x1 - PROP.x0) * TPX, (PROP.z1 - PROP.z0) * TPX), '#6a9e45', '#74a84d', 4 * TPX, 0);
  // lote baldío al oriente (ajeno a Terra): tierra, pasto seco y matorral
  {
    const rl = mulberry32(515), L = LOT;
    g.fillStyle = '#6e7744'; g.fillRect(tx(L.x0), tz(L.z0), (L.x1 - L.x0) * TPX, (L.z1 - L.z0) * TPX);
    for (let i = 0; i < 320; i++) {
      g.fillStyle = rl() < 0.55 ? 'rgba(170,152,104,.4)' : 'rgba(64,88,38,.45)';
      g.beginPath(); g.ellipse(tx(L.x0 + rl() * (L.x1 - L.x0)), tz(L.z0 + rl() * (L.z1 - L.z0)), (0.8 + rl() * 3.2) * TPX, (0.6 + rl() * 2.4) * TPX, rl() * 3, 0, 7); g.fill();
    }
  }
  // jardines de las casas del fraccionamiento poniente (cruzando la calle)
  g.fillStyle = '#76984f'; g.fillRect(tx(-88), tz(-76), (-43.4 + 88) * TPX, 118 * TPX);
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
  // la rampa al sótano abre un hueco en el terreno
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = HOLE_VS(sh); sh.fragmentShader = HOLE_FS(sh);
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
    uFog: { value: new V3(0.92, 0.82, 0.73) }, uNight: { value: 0 } };
  waterUniforms.push(u);
  return new THREE.ShaderMaterial({ uniforms: u, toneMapped: false,
    vertexShader: `varying vec2 vW; varying float vD; void main(){ vec4 wp = modelMatrix*vec4(position,1.); vW = wp.xz; vD = distance(wp.xyz, cameraPosition); gl_Position = projectionMatrix*viewMatrix*wp; }`,
    fragmentShader: `uniform float uTime, uCaustic, uNight; uniform vec3 uDeep, uShallow, uFog; varying vec2 vW; varying float vD;
      float c(vec2 p){ return sin(p.x)+sin(p.y)+sin((p.x+p.y)*.7); }
      void main(){ vec2 p = vW*2.1; float t = uTime*.7;
        float a = c(p + vec2(t, t*.6)); float b = c(p*1.7 - vec2(t*.7, -t*.4) + a*.4);
        float k = pow(1. - abs(sin(a*1.5 + b)), 9.);
        vec3 col = mix(uDeep, uShallow, .5 + .5*sin(b*.5)) + k*uCaustic;
        col *= 1. - uNight*.55;
        col = mix(col, uFog, smoothstep(70., 360., vD));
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
// losa inclinada a lo largo de z (rampas), con la textura alineada a la de flat()
function slope(x0, z0, y0, x1, z1, y1, mat, texScale = 0.5, parent = scene) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([x0, y0, z0, x1, y0, z0, x0, y1, z1, x1, y1, z1], 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute([x0, -z0, x1, -z0, x0, -z1, x1, -z1].map((v) => v * texScale), 2));
  g.setIndex([0, 2, 1, 1, 2, 3]); g.computeVertexNormals();
  const m = new THREE.Mesh(g, mat); m.receiveShadow = true; parent.add(m); return m;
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
  flat(rectShape(-3, -20, 3, -17), paverMat, 0.025);               // vestíbulo del bloque principal
  flat(rectShape(7.9, 32.6, 9, 41.8), paverMat, 0.025);            // paso al mirador junto al ala oriente
  flat(rectShape(9.2, 38, 24.3, 40.4), woodDeckMat, 0.04, 0.6);    // terraza privada de la Villa 1 (ala oriente)
  flat(rectShape(-23.6, 21.9, -10.2, 24.3), woodDeckMat, 0.045, 0.6); // terraza privada de la Villa 2 (ala poniente)
  // banqueta poniente: es de Terra (la calle de junto es del fraccionamiento de enfrente)
  flat(rectShape(-33, -72, -28.5, 22), std(0xd8d3c8, 0.92), 0.028);
  flat(rectShape(-33, 22, -30, 42), std(0xd8d3c8, 0.92), 0.028);
  // plaza y calle de acceso (detrás del bloque principal): la plaza está más baja; la llegada a la recepción
  // y el paso junto al edificio quedan al nivel de la recepción
  for (const [x0, z0, x1, z1] of [[PAD.x1, PLAZA.apron, RAMP.x0, PLAZA.z1], [UP.x1, PLAZA.apron, PAD.x1, PAD.z0],
    [PLAZA.x0, PLAZA.apron, UP.x1, UP.z0], [RAMP.x1, PLAZA.apron, PLAZA.x1, PLAZA.z1]]) flat(rectShape(x0, z0, x1, z1), greyMat, PLZ + 0.03, 0.25);
  slope(PLAZA.x0, PLAZA.z0, 0.03, PLAZA.x1, PLAZA.apron, PLZ + 0.03, greyMat, 0.25);
  slope(UP.x0, UP.z0, PLZ + 0.03, UP.x1, UP.z1, 0.03, greyMat, 0.25);
  flat(rectShape(-22.8, PAD.z0, PAD.x1, -36.3), greyMat, 0.032, 0.25);
  flat(rectShape(PAD.x1, PLAZA.z1, 22.8, -36.3), greyMat, 0.032, 0.25);
  flat(rectShape(-4.5, -73, 4.5, PLAZA.z0), greyMat, 0.03, 0.25);
  // área de juegos en el jardín central: piso de corteza
  const pg = new THREE.Shape(); pg.absellipse(PG.x, -PG.z, PG.r, PG.r, 0, Math.PI * 2, false, 0);
  flat(pg, std(0xffffff, 1, { map: canvasTex(128, 128, (g) => { g.fillStyle = '#8a5c3a'; g.fillRect(0, 0, 128, 128); speckle(g, 128, 128, 1500, ['#6e4529', '#a5774f', '#5d3b22'], [1, 3]); }, { repeat: true }) }), 0.035, 0.4);
  // jardín central: andador de piedras redondas del vestíbulo a la alberca y sala bajo los árboles
  const lounge = new THREE.Shape(); lounge.absellipse(0, -12.5, 3.4, 3.4, 0, Math.PI * 2, false, 0);
  flat(lounge, woodDeckMat, 0.04, 0.6);
  for (let z = -16.4, k = 0; z < 22.5; z += 1.15, k++) {
    const x = 1.3 * Math.sin(z * 0.16) + (k % 2 ? 0.32 : -0.32);
    if (Math.hypot(x, z - 12.5) < 3.7 || Math.hypot(x - PG.x, z - PG.z) < PG.r + 0.3) continue;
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
// Recepción en la planta baja del núcleo y co-work en el piso 4 de la Torre B (lado poniente)
const pxAt = (x) => x / S + (FACADE_PX.x0 + FACADE_PX.x1) / 2, pyAt = (y) => FACADE_PX.y1 - y / S;
const LOBBY = { x0: -4.6, x1: 4.6, z0: BZ - 16, z1: BZ, h: 3.6 };
const LEVEL_H = (wy(367) - wy(860)) / 4, L4_Y = LEVEL_H * 3;
const COWORK = { x0: -15.5, x1: -6.9, z0: BZ - 12.2, z1: BZ };
const ELEV = { z: BZ - 11, x0: -6.9, x1: LOBBY.x0 };   // eje de la puerta del elevador hacia la recepción
// Pisos del edificio: PB (recepción), 2, 3, 4 (co-work) y PH. Pasillo de departamentos detrás del núcleo.
const FLOORS = [0, 2, 3, 4, 5];
const FLOOR_NAME = { 0: 'PB', 2: '2', 3: '3', 4: '4', 5: 'PH' };
const FLOOR_SUB = { 0: 'Recepción', 2: 'Departamentos', 3: 'Departamentos', 4: 'Co-work · Depas', 5: 'Penthouses' };
const floorY = (l) => (l === -1 ? BASE_Y : l === 0 ? 0 : LEVEL_H * (l - 1));
const ELEV_L = [-1, ...FLOORS];   // paradas del elevador: sótano, recepción y pisos
FLOOR_NAME[-1] = 'S'; FLOOR_SUB[-1] = 'Estacionamiento'; FLOOR_SUB[3] = 'Depas · Terraza jacuzzi';
// pasillo del nivel 3 hacia la terraza con jacuzzi del ala oriente
const CORR = { x0: 8.2, x1: 9.8 };
const T3 = LEVEL_H * 2;
const TERR = { x0: 9.35, x1: 23.6, z0: 25, z1: 37.6, y: 7.25 };
const STAIR = { z0: 21.7, z1: 25.1 };
const terraceY = (z) => (z < STAIR.z0 ? T3 : z < STAIR.z1 ? lerp(T3, TERR.y, (z - STAIR.z0) / (STAIR.z1 - STAIR.z0)) : TERR.y);
const JAC = { x: 20.4, z: 34.6 };
const CAB = { x0: -6.8, x1: -4.7, z0: BZ - 12.1, z1: BZ - 9.9 };     // cabina del elevador
const HALL = { x0: -21.4, x1: 21.4, z0: BZ - 15.2, z1: BZ - 12.2 };   // pasillo de cada piso
const HALL_H = 2.85;
const FOOT = [-23.2, BZ - 16.7, 23.2, BZ + 0.45];                     // huella del bloque principal
const ELEVN = { x: (CAB.x0 + CAB.x1) / 2, hw: 0.8 };                  // puerta del elevador hacia los pasillos
const CW_DOOR = { x: -8.4, hw: 0.8 };                                  // entrada al co-work desde el pasillo del piso 4
const HIDE = new THREE.MeshBasicMaterial({ visible: false });

function stuccoTex(bands) {
  const t = canvasTex(256, 256, (g, w, h) => {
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
  // luz de las ventanas de noche: misma retícula, solo el vidrio
  GLOW_OF.set(t, canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
    for (const [x0, x1, kind] of bands) if (kind === 'glass') {
      const gr = g.createLinearGradient(0, 60, 0, h); gr.addColorStop(0, '#ffcf8e'); gr.addColorStop(1, '#d98a42');
      g.fillStyle = gr; g.fillRect(x0 * w, 60, (x1 - x0) * w, h - 74);
      g.fillStyle = '#000'; for (let x = x0 * w; x <= x1 * w; x += (x1 - x0) * w / 3) g.fillRect(x - 2, 60, 5, h - 74);
    }
  }, { repeat: true }));
  return t;
}
const sideTexBase = stuccoTex([[0.32, 0.68, 'glass']]);
const backTexBase = stuccoTex([[0.06, 0.62, 'glass'], [0.68, 0.94, 'wood']]);
function tiled(base, rx, ry) {
  const t = base.clone(); t.repeat.set(rx, ry); t.needsUpdate = true;
  const m = std(0xffffff, 0.9, { map: t }), glow = GLOW_OF.get(base);
  if (glow) { const gt = glow.clone(); gt.repeat.set(rx, ry); gt.needsUpdate = true; m.emissive.setHex(0xffffff); m.emissiveMap = gt; m.emissiveIntensity = 0; WIN_MATS.push(m); }
  return m;
}
function facadeMat(px0, py0, px1, py1, extra = {}) {
  const t = facadeTex.clone();
  t.repeat.set((px1 - px0) / FW, (py1 - py0) / FH);
  t.offset.set((px0 - FACADE_PX.x0) / FW, (FACADE_PX.y1 - py1) / FH);
  t.needsUpdate = true;
  return nightBasic(new THREE.MeshBasicMaterial({ map: t, toneMapped: false, ...extra }));
}
const roofMat = std(0xcfc6b8, 0.95);
// Bloque principal: coordenadas locales con la fachada en z = 0; el grupo se recorre al fondo del terreno
const building = new THREE.Group(); building.position.z = BZ; scene.add(building);
const buildingMeshes = [];
function block(px0, py0, px1, py1, zBack, zFront, over = {}) {
  const w = (px1 - px0) * S, h = (py1 - py0) * S, d = zFront - zBack, lv = Math.max(1, h / 3.7);
  const mats = [tiled(sideTexBase, d / 4, lv), tiled(sideTexBase, d / 4, lv), roofMat, roofMat, facadeMat(px0, py0, px1, py1), tiled(backTexBase, w / 4.2, lv)];
  for (const k in over) mats[k] = over[k];
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mats);
  m.position.set((wx(px0) + wx(px1)) / 2, (wy(py0) + wy(py1)) / 2, (zBack + zFront) / 2);
  m.castShadow = m.receiveShadow = true; building.add(m); buildingMeshes.push(m); return m;
}
// niveles 1-4, con la planta baja del centro abierta para la recepción
block(123, 367, pxAt(LOBBY.x0), 860, -16, 0, { 0: HIDE });
block(pxAt(LOBBY.x1), 367, 1477, 860, -16, 0, { 1: HIDE });
block(pxAt(LOBBY.x0), 367, pxAt(LOBBY.x1), pyAt(LOBBY.h), -16, 0, { 0: HIDE, 1: HIDE });   // sus costados quedan dentro de las torres
block(160, 200, 1440, 367, -15.4, 0);    // penthouses
const nucleo = block(738, 78, 862, pyAt(LOBBY.h), -16.6, 0.35);   // núcleo (su planta baja es la recepción)
const nucleoSides = nucleo.material.slice(0, 2);   // se ocultan cuando caminas por los pasillos que lo cruzan
{
  // pérgola: frente con el render recortado + techo de duelas
  const w = (1382 - 218) * S, h = (200 - 122) * S;
  const front = new THREE.Mesh(new THREE.PlaneGeometry(w, h), nightBasic(new THREE.MeshBasicMaterial({ map: pergolaTex, transparent: true, alphaTest: 0.5, toneMapped: false, side: THREE.DoubleSide })));
  front.position.set(0, wy(161), 0.02); building.add(front);
  const slat = canvasTex(64, 64, (g) => { g.clearRect(0, 0, 64, 64); g.fillStyle = '#7d5532'; g.fillRect(0, 0, 64, 26); }, { repeat: true, srgb: true });
  slat.repeat.set(1, 60);
  const topM = new THREE.Mesh(new THREE.PlaneGeometry(w, 13), new THREE.MeshStandardMaterial({ map: slat, transparent: true, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.8 }));
  topM.rotation.x = -Math.PI / 2; topM.position.set(0, wy(122) - 0.1, -7); topM.castShadow = true; building.add(topM);
  for (const x of [wx(218) + 0.2, wx(470), wx(1130), wx(1382) - 0.2]) for (const z of [-0.4, -13.2]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.3, h, 0.3), M.stucco); post.position.set(x, wy(161), z); post.castShadow = true; building.add(post);
  }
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
function insideProperty(x, z, m = 0) { return x > PROP.x0 - m && x < PROP.x1 + m && z > PROP.z0 - m && z < PROP.z1 + m; }
function inLot(x, z, m = 0) { return x > LOT.x0 - m && x < LOT.x1 + m && z > LOT.z0 - m && z < LOT.z1 + m; }

// Palmeras dentro del desarrollo
const palmSpots = [
  [-28.6, 23.6], [-27, 36.4], [-15.8, 38.2], [7.1, 25.4], [7.1, 30.6], [4.2, 42.2], [12.5, 42.1], [21.8, 42.1],
  [-32.2, -30], [-32.2, -14], [-32.2, 2], [-32.2, 16],                       // banqueta poniente
  [31.5, -30], [31.5, -18], [31.5, -6], [31.5, 6], [31.5, 20], [31.5, 33],
  [-24, -43], [24, -43], [-24.5, -61], [24.5, -61], [-7.5, -68.5], [7.5, -68.5],
  [-8.2, -44.0, PLZ + 0.35], [4.0, -44.0, PLZ + 0.35], [-11.9, -44.4, 0.35],   // jardineras del acceso (la plaza está más baja)
  [-150, -86], [-120, -86], [-95, -86], [-40, -86], [-14, -86], [14, -86], [40, -86], [110, -86], [140, -86], [170, -86],
];
// Vecinos según las aéreas: casas blancas de teja cruzando la calle al poniente y un edificio institucional al oriente
const NEIGHBOR_HOUSES = []; for (let i = 0; i < 10; i++) NEIGHBOR_HOUSES.push([-51, -64 + i * 10.4]);
function nearNeighbors(x, z, m = 0) {
  return (x > -88 - m && x < NSTREET.x1 + m && z > -76 - m && z < 42 + m) || (x > 78 - m && x < 100 + m && z > -66 - m && z < -2 + m) ||
    Math.abs(z - FLAMENCO_Z) < 7 + m || distToPath(x, z, WEST_ST) < 26 + m;
}
const onGolf = (x, z, m = 0) => distToPath(x, z, FAIRWAY) < 21 + m || distToPath(x, z, HOLE2.fairway) < 21 + m || Math.hypot(x - GREEN.x, z - GREEN.z) < 24 + m ||
  distToPath(x, z, HOLE_W.fairway) < 21 + m || Math.hypot(x - HOLE_W.green.x, z - HOLE_W.green.z) < 20 + m || Math.hypot(x - HOLE_W.tee.x, z - HOLE_W.tee.z) < 10 + m ||
  distToPath(x, z, CARTPATH) < 4 + m || distToPath(x, z, CARTPATH2) < 4 + m || Math.hypot(x - TEE.x, z - TEE.z) < 10 + m || Math.hypot(x - HOLE2.tee.x, z - HOLE2.tee.z) < 10 + m;
// Palmeras y árboles del campo de golf
const golfPalms = [], golfTrees = [];
for (let i = 0; i < 1400 && (golfPalms.length < 150 || golfTrees.length < 340); i++) {
  const x = R(-195, 195), z = R(-150, 240);
  if (insideProperty(x, z, 6) || nearNeighbors(x, z, 2) || inLot(x, z, 2)) continue;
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
  all.forEach(([x, z, y], i) => { buckets[i % 3].push({ x, z, y, s: R(0.85, 1.2) }); if (insideProperty(x, z, 2) || Math.hypot(x, z - 45) < 150) addCircle(x, z, 0.45); });
  variants.forEach((v, k) => { if (!buckets[k].length) return; const list = buckets[k].map((b) => ({ ...b, rot: rand() * 6.28 }));
    instanced(v.trunk, vegMat, list); instanced(v.crown, leafMat, list); });
  const tv = [treeGeo(5, 0), treeGeo(6, 1), treeGeo(7, 0)];
  const tb = [[], [], []];
  golfTrees.forEach(([x, z], i) => { tb[i % 3].push({ x, z, s: R(1.0, 1.9) }); addCircle(x, z, 0.6); });
  // lote baldío al oriente: árboles bajos de monte, sin orden (no es parte de Terra)
  for (let i = 0, n = 0; i < 400 && n < 52; i++) {
    const x = R(LOT.x0 + 3, LOT.x1 - 1), z = R(LOT.z0 + 2, LOT.z1 - 2);
    if (golfTrees.some(([a, b]) => Math.hypot(a - x, b - z) < 4)) continue;
    tb[n % 3].push({ x, z, s: R(0.8, 1.5) }); golfTrees.push([x, z]); n++;
  }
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
// Árbol del área de juegos (al centro, con banca circular)
{ const t = new THREE.Mesh(treeGeo(91, 1), vegMat); t.scale.setScalar(1.25); t.position.set(PG.x, 0, PG.z - 3.2); t.castShadow = true; scene.add(t); addCircle(PG.x, PG.z - 3.2, 1.5); }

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
  for (let z = -71; z <= 44; z += 1.6) bush(PROP.x1 - 0.5 + R(-.15, .15), z, 0.95);            // seto junto a la barda oriente
  for (let x = PROP.x0 + 1; x <= PROP.x1 - 1; x += 1.6) { if (Math.abs(x) > 6) bush(x, -71.5 + R(-.2, .2), 1.3); }
  for (let x = -16.5; x <= 8.5; x += 1.3) bush(x + R(-.2, .2), 44.6 + R(-.2, .3), 1.05);   // al pie del borde infinito
  for (let x = 10; x <= 24; x += 1.4) bush(x, 42.6 + R(-.1, .1), 0.7);                    // jardín privado del ala oriente
  for (let z = 22.6; z <= 31.6; z += 1.5) bush(-30.7, z, 0.8);                             // borde poniente del asoleadero
  for (let z = 24.6; z <= 31.4; z += 1.4) plants.push({ x: 7.1 + R(-.25, .25), z, y: 0.55, s: R(0.7, 1.0) });   // jardinera junto a la alberca
  for (let x = -22.4; x <= -12.2; x += 1.0) plants.push({ x, z: 24.75 + R(-.08, .08), y: 0.5, s: R(0.6, 0.85) });   // jardinera de la terraza privada de la Villa 2
  const curb = (x) => x < PROP.x0 + 2;   // las palmeras de la banqueta van en cajete, sin arbustos sobre la calle
  for (const [x, z, y] of palmSpots) if (y == null && !curb(x)) for (let k = 0; k < 4; k++) { const a = rand() * 6.28; bush(x + Math.cos(a) * 1.2, z + Math.sin(a) * 1.2, 0.8); }
  for (const [x, z, y] of palmSpots) if (y == null && !curb(x) && rand() < 0.7) plants.push({ x: x + R(-1.5, 1.5), z: z + R(-1.5, 1.5), s: R(0.8, 1.3) });
  // matorral del lote baldío vecino (al otro lado de la barda oriente)
  for (let i = 0; i < 260; i++) { const x = R(LOT.x0 + 1.2, LOT.x1), z = R(LOT.z0, LOT.z1 - 1); if (rand() < 0.72) bush(x, z, R(1.0, 1.7)); else plants.push({ x, z, s: R(0.9, 1.5) }); }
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
  for (const m of [mat, mat2]) { m.userData.base = m.color.clone(); HILL_MATS.push(m); }
  for (let i = 0; i < 34; i++) {
    const a = -2.8 + i * 0.075 + R(-.03, .03), d = R(900, 1100), h = R(28, 70);   // cerros detrás del desarrollo
    const g = new THREE.SphereGeometry(1, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2);
    const m = new THREE.Mesh(g, i % 2 ? mat : mat2);
    m.scale.set(R(140, 240), h, R(90, 160));
    m.position.set(Math.cos(a) * d, -4, 45 + Math.sin(a) * d); m.rotation.y = -a; scene.add(m);
  }
  // suelo lejano para que el horizonte no quede vacío
  const farMat = std(0x58783a, 1); farMat.onBeforeCompile = (sh) => { sh.vertexShader = HOLE_VS(sh); sh.fragmentShader = HOLE_FS(sh); };
  const far = new THREE.Mesh(new THREE.CircleGeometry(1300, 48), farMat);
  far.rotation.x = -Math.PI / 2; far.position.set(0, FAR_GROUND - 0.15, 45); far.receiveShadow = false; scene.add(far);
  const FS = isTouch ? 1536 : 2048, FPX = FS / 1600, fc = document.createElement('canvas'); fc.width = fc.height = FS;
  paintWorld(fc.getContext('2d'), (x) => (x + 700) * FPX, (z) => (z + 900) * FPX, FPX, FS);
  const ftex = new THREE.CanvasTexture(fc); ftex.colorSpace = THREE.SRGBColorSpace; ftex.anisotropy = 8;
  const fMat = std(0xffffff, 1, { map: ftex }); fMat.onBeforeCompile = farMat.onBeforeCompile;
  const fplane = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1600), fMat);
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
  // calle del fraccionamiento (no es de Terra) con su banqueta del lado de las casas y autos estacionados
  flat(rectShape(NSTREET.x0, -76, NSTREET.x1, 42), road, 0.03, 0.25);
  flat(rectShape(-43.4, -76, NSTREET.x0, 42), std(0xcfc9bc, 0.92), 0.028);
  for (const x of [NSTREET.x0, NSTREET.x1]) box(0.22, 0.16, 118, std(0xe6e1d6, 0.85), x, 0.08, -17, scene, false);   // guarniciones
  for (let z = -72; z < 40; z += 6) box(0.14, 0.012, 2.6, std(0xf3efe2, 0.7), (NSTREET.x0 + NSTREET.x1) / 2, 0.04, z, scene, false);
  car(-39.6, -33, 0, 0xe9e7e2); car(-39.6, -2, Math.PI, 0x7b2d26); car(-39.6, 21, 0, 0x8b8f94);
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
function sofa(x, z, rot, y = 0, parent = scene, coll = true) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = rot; parent.add(g);
  box(2.2, 0.38, 0.95, M.wood, 0, 0.22, 0, g); box(2.0, 0.18, 0.8, M.cushion, 0, 0.5, 0.03, g);
  box(2.2, 0.55, 0.16, M.wood, 0, 0.6, -0.42, g); box(2.0, 0.42, 0.18, M.cushion, 0, 0.78, -0.3, g);
  for (const s of [-1, 1]) box(0.14, 0.5, 0.95, M.wood, s * 1.05, 0.45, 0, g);
  for (let k = 0; k < 3; k++) { const p = box(0.45, 0.4, 0.12, k === 1 ? std(0xcfc3ad, 0.95) : M.cushion, -0.6 + k * 0.6, 0.78, -0.15, g); p.rotation.x = -0.25; }
  if (coll && y < 1) addCircle(x, z, 1.2);
}
const poolTex = canvasTex(128, 128, (g, w, h) => {
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,205,140,1)'); gr.addColorStop(0.3, 'rgba(255,175,100,.5)'); gr.addColorStop(1, 'rgba(255,150,70,0)');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
});
const washTex = canvasTex(64, 128, (g, w, h) => {
  const gr = g.createLinearGradient(0, h, 0, 0); gr.addColorStop(0, 'rgba(255,200,130,.95)'); gr.addColorStop(0.45, 'rgba(255,180,110,.35)'); gr.addColorStop(1, 'rgba(255,170,100,0)');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  const r = g.createRadialGradient(w / 2, h, 0, w / 2, h, w * 0.9); r.addColorStop(0, 'rgba(0,0,0,0)'); r.addColorStop(1, 'rgba(0,0,0,1)');
  g.globalCompositeOperation = 'destination-out'; g.fillStyle = r; g.fillRect(0, 0, w, h);
});
const glowMat = (map, peak = 1) => { const m = new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, opacity: 0 }); m.userData.peak = peak; m.visible = false; GLOW_MATS.push(m); return m; };
const poolMat = glowMat(poolTex, 0.85), washMat = glowMat(washTex, 0.9);
// halo de luz en el piso (de noche)
function lightPool(x, z, r = 3.4, y = null, parent = scene) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2), poolMat); m.rotation.x = -Math.PI / 2;
  m.position.set(x, (y ?? heightAt(x, z)) + 0.07, z); m.renderOrder = 3; parent.add(m); return m;
}
// luz rasante sobre un muro (de noche): plano vertical frente al muro
function wallWash(x, y, z, w, h, ry = 0, parent = scene) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), washMat); m.position.set(x, y + h / 2, z); m.rotation.y = ry; m.renderOrder = 3; parent.add(m); return m;
}
function lampPost(x, z) {
  cyl(0.05, 0.07, 3.2, M.bronze, x, 1.6, z, scene, 8);
  const l = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 8), M.lamp); l.position.set(x, 3.25, z); scene.add(l);
  addCircle(x, z, 0.25); lightPool(x, z, 3.2);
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
// Terraza privada de la Villa 2: jardinera que la separa del asoleadero común
{
  box(11.2, 0.5, 0.55, M.stone, -17.3, 0.25, 24.75); box(11.0, 0.06, 0.42, M.mulch, -17.3, 0.52, 24.75);
  addBox(-22.9, 24.45, -11.7, 25.05);
  lounger(-20.4, 23.1, Math.PI / 2); lounger(-14.2, 23.1, -Math.PI / 2);
}
// Área de juegos en el jardín central (como el render): columpios, casita con resbaladilla y árbol con banca circular
{
  const edge = new THREE.Mesh(new THREE.TorusGeometry(PG.r, 0.08, 4, 72), M.woodDark); edge.rotation.x = Math.PI / 2; edge.position.set(PG.x, 0.06, PG.z); scene.add(edge);
  const sx = PG.x - 2.9, sz = PG.z + 1.1;
  for (const dx of [-1.55, 1.55]) { const a = box(0.12, 2.8, 0.12, M.woodDark, sx + dx, 1.3, sz - 0.6); a.rotation.x = 0.25; const b = box(0.12, 2.8, 0.12, M.woodDark, sx + dx, 1.3, sz + 0.6); b.rotation.x = -0.25; addCircle(sx + dx, sz, 0.5); }
  box(3.5, 0.14, 0.14, M.woodDark, sx, 2.65, sz);
  for (const dx of [-0.75, 0.75]) { box(0.55, 0.06, 0.22, M.dark, sx + dx, 0.55, sz); for (const e of [-0.24, 0.24]) box(0.02, 2.1, 0.02, M.metal, sx + dx + e, 1.6, sz, scene, false); }
  const tx0 = PG.x + 3.0, tz0 = PG.z - 0.9;
  for (const dx of [-0.85, 0.85]) for (const dz of [-0.85, 0.85]) box(0.14, 3.2, 0.14, M.woodDark, tx0 + dx, 1.6, tz0 + dz);
  box(1.9, 0.12, 1.9, M.wood, tx0, 1.5, tz0); box(1.9, 0.9, 1.9, std(0xd9c3a0, 0.8), tx0, 2.4, tz0);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(1.6, 1.0, 4), std(0x6b4a2c, 0.8)); roof.position.set(tx0, 3.35, tz0); roof.rotation.y = Math.PI / 4; roof.castShadow = true; scene.add(roof);
  const slide = box(0.7, 0.06, 3.0, std(0xd0d4d6, 0.4, { metalness: 0.3 }), tx0, 0.8, tz0 + 2.25); slide.rotation.x = 0.5;
  addCircle(tx0, tz0, 1.3); addCircle(tx0, tz0 + 2.3, 0.6);
  const bench = new THREE.Mesh(new THREE.TorusGeometry(1.25, 0.2, 6, 28), M.wood); bench.rotation.x = Math.PI / 2; bench.position.set(PG.x, 0.45, PG.z - 3.2); bench.castShadow = true; scene.add(bench);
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
  balustrade(PROP.x0, 44.2, -17, 44.2); balustrade(29.5, 44.2, PROP.x1, 44.2);
  balustrade(9, 38.6, 9, 43.3); balustrade(9, 43.3, 24.5, 43.3); balustrade(24.5, 38, 24.5, 43.3);
  addBox(-17, 43.9, 9, 44.5);   // matorral al pie del borde infinito
  instanced(new THREE.CylinderGeometry(0.06, 0.08, 0.7, 6).translate(0, 0.35, 0), rail, bal);
  for (const [x, z] of [[24.5, 44.2], [29.5, 44.2], [-20, 39], [-30, 32]]) box(0.6, 1.3, 0.6, rail, x, 0.65 + heightAt(x, z), z);
  // barda oriente: del otro lado está el lote baldío vecino, que no es parte de Terra
  const bw = std(0xe9e4da, 0.9);
  box(0.3, 1.8, 116.4, bw, PROP.x1 + 0.15, 0.9, -13.9); box(0.4, 0.08, 116.4, rail, PROP.x1 + 0.15, 1.84, -13.9, scene, false);
  for (let z = -70; z <= 42; z += 8) box(0.45, 1.9, 0.45, bw, PROP.x1 + 0.15, 0.95, z, scene, false);
}
// Acceso desde la calle: pilares, caseta y luminarias (el muro de bienvenida está junto al edificio)
{
  for (const x of [-6, 6]) { box(1.0, 3.0, 1.0, M.stone, x, 1.5, -70.6); addBox(x - 0.6, -71.2, x + 0.6, -70); }
  box(3.4, 2.8, 3.0, M.stucco, 11, 1.4, -67.4); box(3.8, 0.2, 3.4, M.woodDark, 11, 2.9, -67.4); addBox(9.2, -69, 12.8, -65.8);
  const glass = box(3.42, 1.1, 2.2, M.glass, 11, 1.7, -67.4, scene, false); glass.renderOrder = 1;
  for (const [x, z] of [[-5.5, -78], [5.5, -78], [-5.5, -94], [5.5, -94], [-23.6, -41.5], [23.6, -41.5], [-23.6, -62.5], [23.6, -62.5],
    [-29.6, -12], [-29.6, 12], [30.4, -12], [30.4, 12], [30.4, 38], [-6.2, -3.2], [3.2, 2], [-3, 18.6], [-29.4, 22.4]]) lampPost(x, z);
}
function car(x, z, rot, color, y = 0, parent = scene, coll = addBox) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = rot; parent.add(g);
  const paint = std(color, 0.3, { metalness: 0.35 });
  box(1.9, 0.75, 4.5, paint, 0, 0.7, 0, g); box(1.7, 0.6, 2.4, paint, 0, 1.35, -0.2, g);
  box(1.72, 0.48, 2.3, M.glass, 0, 1.38, -0.2, g, false);
  for (const sx of [-0.88, 0.88]) for (const sz of [-1.45, 1.45]) { const w = cyl(0.36, 0.36, 0.28, M.rubber, sx, 0.36, sz, g, 14); w.rotation.z = Math.PI / 2; }
  const side = Math.abs(Math.sin(rot)) > 0.5, ex = side ? 2.6 : 1.6, ez = side ? 1.6 : 2.6;
  coll(x - ex, z - ez, x + ex, z + ez);
}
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

// Bandera del hoyo vecino (Green Drive)
{
  const { x, z } = HOLE_W.green, y = heightAt(x, z);
  cyl(0.03, 0.03, 2.6, M.white, x, y + 1.3, z, scene, 6);
  const f = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.56), std(0xd9443c, 0.8, { side: THREE.DoubleSide }));
  f.geometry.translate(0.45, 0, 0); f.position.set(x + 0.02, y + 2.3, z); f.rotation.y = -0.5; scene.add(f);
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
  box(0.06, 1.0, 10.3, M.glass, 9.2, Y + 0.55, 32.65, wings, false);
  box(0.06, 1.0, 12.8, M.glass, 23.8, Y + 0.55, 31.4, wings, false);
  pergola(12, 23.4, 25.6, 31.4, Y + 3.0, { base: Y, parent: wings, posts: [[12, 31.4], [23.4, 31.4]] });
  box(3.0, 0.75, 3.0, M.stone, 20.4, Y + 0.38, 34.6, wings);
  const jac = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 2.5), waterMat([0.10, 0.58, 0.66], [0.32, 0.8, 0.84], 0.22));
  jac.rotation.x = -Math.PI / 2; jac.position.set(20.4, Y + 0.77, 34.6); wings.add(jac);
  box(0.9, 0.55, 9.2, M.stucco, 9.8, Y + 0.28, 32.3, wings); box(10, 0.55, 0.9, M.stucco, 14.6, Y + 0.28, 37.1, wings);
  const roofPlants = [];
  for (let z = 28.2; z <= 36.5; z += 1.1) roofPlants.push({ x: 9.8, z, y: Y + 0.55, s: R(0.7, 1.0) });
  for (let x = 10.5; x <= 19; x += 1.1) roofPlants.push({ x, z: 37.1, y: Y + 0.55, s: R(0.7, 1.0) });
  instanced(plantGeo(9), leafMat, roofPlants, { parent: wings });
  lounger(13.6, 34.2, Math.PI, Y + 0.05, wings); lounger(16.2, 34.2, Math.PI, Y + 0.05, wings);
  sofa(17.6, 28.4, 0, Y + 0.05, wings);   // sala bajo la pérgola
  lightPool(JAC.x, JAC.z, 2.6, Y + 0.05, wings); lightPool(17.4, 30.6, 3, Y + 0.05, wings);

  // Pasarela del nivel 3: sale del bloque principal y corre junto al ala oriente hasta la terraza con jacuzzi
  {
    const xc = (CORR.x0 + CORR.x1) / 2, w = CORR.x1 - CORR.x0, z0 = BZ, z1 = STAIR.z0, L = z1 - z0, zc = (z0 + z1) / 2;
    box(w, 0.22, L, woodDeckMat, xc, T3 - 0.11, zc, wings);
    box(w + 0.1, 0.3, L, M.stucco, xc, T3 - 0.37, zc, wings);
    for (const x of [CORR.x0 + 0.03, CORR.x1 - 0.03]) {
      box(0.05, 1.0, L + 3.4, M.glass, x, T3 + 0.5, zc + 1.7, wings, false);
      box(0.06, 0.05, L, M.bronze, x, T3 + 1.03, zc, wings, false);
      box(0.12, 0.2, L, M.woodDark, x, T3 + 2.72, zc, wings);
      for (let z = z0 + 0.3; z <= z1 + 0.01; z += (L - 0.3) / 7) box(0.13, 2.75, 0.13, M.woodDark, x, T3 + 1.37, z, wings);
    }
    for (let z = z0 + 0.4; z < z1 - 0.2; z += 0.45) roofSlats.push({ x: xc, y: T3 + 2.86, z, rot: Math.PI / 2, sx: 1, sy: 1, sz: w + 0.35 });
    // columnas esbeltas desde el jardín (la pasarela vuela junto al ala)
    for (const z of [-15.5, -8, 0.2, 8.5, 16.5]) { cyl(0.09, 0.09, T3 - 0.5, M.bronze, CORR.x0 + 0.18, (T3 - 0.5) / 2, z, scene, 10); addCircle(CORR.x0 + 0.18, z, 0.2); }
    // escalera hacia la terraza
    const n = 7, dz = (STAIR.z1 - STAIR.z0) / n;
    for (let i = 0; i < n; i++) {
      const top = T3 - ((i + 1) * (T3 - TERR.y)) / n, bot = TERR.y - 0.25;
      box(w, top - bot, dz + 0.02, woodDeckMat, xc, (top + bot) / 2, STAIR.z0 + (i + 0.5) * dz, wings);
    }
    box(w + 0.1, 0.3, STAIR.z1 - STAIR.z0 + 2.4, M.stucco, xc, TERR.y - 0.4, (STAIR.z0 + STAIR.z1) / 2 + 1.2, wings);
    flat(rectShape(CORR.x0, STAIR.z1 - 0.05, 9.4, 27.5), woodDeckMat, TERR.y, 0.6, wings);
    box(1.15, 1.0, 0.05, M.glass, (CORR.x0 + 9.2) / 2, TERR.y + 0.55, 27.5, wings, false);
    box(0.05, 1.0, 2.4, M.glass, CORR.x0 + 0.03, TERR.y + 0.55, 26.3, wings, false);
    // marco de la puerta en la fachada del bloque principal
    for (const x of [CORR.x0 - 0.06, CORR.x1 + 0.06]) box(0.12, 2.6, 0.18, M.bronze, x, T3 + 1.3, BZ + 0.06, wings, false);
    box(w + 0.24, 0.14, 0.18, M.bronze, xc, T3 + 2.6, BZ + 0.06, wings, false);
    lightPool(xc, 2, 2.2, T3, wings); lightPool(xc, 12, 2.2, T3, wings); lightPool(xc, -10, 2.2, T3, wings);
  }

  // jardinera curva entre la alberca y el ala oriente
  box(1.6, 0.55, 8, M.stone, 7.1, 0.28, 28); box(1.3, 0.06, 7.7, M.mulch, 7.1, 0.57, 28); addBox(6.3, 24, 7.9, 32);

  // duelas de todas las pérgolas
  const slatGeo = new THREE.BoxGeometry(0.09, 0.12, 1);
  instanced(slatGeo, M.wood, groundSlats);
  instanced(slatGeo, M.wood, roofSlats, { parent: wings });

  // árboles y palmeras del jardín central
  const pv = [palmGeos(9.5, 1.2, 44), palmGeos(11.5, 1.6, 55)];
  const cp = [[-6.4, -15], [5.4, -11], [-6.2, 4.5], [5.4, 7.5], [-6.4, 16], [5.2, 19.6]]   // las del oriente, lejos de la pasarela del nivel 3.map(([x, z], i) => ({ x, z, i, s: R(0.9, 1.15), rot: rand() * 6.28 }));
  pv.forEach((v, k) => { const l = cp.filter((c) => c.i % 2 === k); instanced(v.trunk, vegMat, l, { parent: court }); instanced(v.crown, leafMat, l, { parent: court }); });
  cp.forEach((c) => addCircle(c.x, c.z, 0.45));
  const ct = [[4.6, 3.4, 1.2], [-3.8, 7, 1.4], [3.6, -16, 1.15], [4.2, 16.5, 1.2]].map(([x, z, s]) => ({ x, z, s }));
  instanced(treeGeo(81, 0), vegMat, ct, { parent: court });
  ct.forEach((t) => addCircle(t.x, t.z, 0.45));
}

// Colisiones generales
// el bloque principal se resuelve en blocked() con las zonas caminables (WALK)
// límites: guarnición de la banqueta poniente (la calle es del fraccionamiento) y barda con el lote baldío oriente
addBox(PROP.x0 - 0.9, -73, PROP.x0 - 0.1, 46); addBox(PROP.x1, -73, PROP.x1 + 0.7, 46);
addBox(PROP.x0 - 0.9, -73, -5, -71); addBox(5, -73, PROP.x1 + 0.7, -71);
/* =========================================================================
   Recepción con concierge 24/7 (planta baja del núcleo) y co-work del piso 4, Torre B
   ========================================================================= */
const lobbyG = new THREE.Group(), coworkG = new THREE.Group(); scene.add(lobbyG, coworkG);
const coll4 = { boxes: [], circles: [] };   // colisiones del piso 4
let collSet = colliders;
const addBox4 = (x0, z0, x1, z1) => coll4.boxes.push([Math.min(x0, x1), Math.min(z0, z1), Math.max(x0, x1), Math.max(z0, z1)]);
const doors = [];
const routerLeds = new THREE.MeshBasicMaterial({ color: 0x3dff8a, toneMapped: false });
const CDESK = { x: 2.6, z: BZ - 7.5 };                                     // mostrador de recepción
const STAND = { x: -5.3, z: -17.6 };                                        // stand de Terra en el jardín, junto a la recepción
const DESKS = [-13.3, -11.2, -9.1].map((x) => ({ x, z: COWORK.z1 - 2.2 }));   // escritorios del co-work
const textTexs = [];
function textTex(w, h, draw) { const t = canvasTex(w, h, draw); t.userData.draw = draw; textTexs.push(t); return t; }
function redrawText() { for (const t of textTexs) { const c = t.image, g = c.getContext('2d'); g.clearRect(0, 0, c.width, c.height); t.userData.draw(g, c.width, c.height); t.needsUpdate = true; } }
const ipl = (w, h, mat, x, y, z, rx, ry, parent) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.rotation.set(rx, ry, 0); m.position.set(x, y, z); parent.add(m); return m; };
const rep = (t, rx, ry) => { const c = t.clone(); c.repeat.set(rx, ry); c.needsUpdate = true; return c; };
const basic = (map, extra = {}) => new THREE.MeshBasicMaterial({ map, transparent: true, toneMapped: false, ...extra });
const tileTex = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#ebe4d6'; g.fillRect(0, 0, w, h); speckle(g, w, h, 1600, ['rgba(150,130,100,.10)', 'rgba(255,255,255,.2)']);
  g.strokeStyle = 'rgba(150,130,100,.35)'; g.lineWidth = 2; g.strokeRect(1, 1, w - 2, h - 2); }, { repeat: true });
const oakTex = canvasTex(256, 256, (g, w, h) => {
  for (let y = 0; y < h; y += 32) { const k = R(-10, 10); g.fillStyle = `rgb(${196 + k},${160 + k},${118 + k})`; g.fillRect(0, y, w, 32);
    g.fillStyle = 'rgba(90,60,30,.2)'; g.fillRect(0, y, w, 2); g.fillRect(((y / 32) % 2) * 128 + R(0, 60), y, 2, 32);
    g.fillStyle = 'rgba(120,80,40,.08)'; for (let i = 0; i < 14; i++) g.fillRect(rand() * w, y + 4 + rand() * 24, R(20, 80), 1); }
}, { repeat: true });
const glassMat = std(0xb8d0d4, 0.05, { metalness: 0.2, transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide });
const frameMat = std(0x4a3a28, 0.45, { metalness: 0.5 });
const wallMat = std(0xf2ede4, 0.92), steel = std(0xbdb8ae, 0.3, { metalness: 0.75 }), blackMat = std(0x222222, 0.6);
const potGeo = plantGeo(13);
function potPlant(x, z, s, parent, coll) {
  cyl(0.28 * s, 0.22 * s, 0.55 * s, std(0xd8cfc0, 0.8), x, 0.275 * s, z, parent, 16);
  const p = new THREE.Mesh(potGeo, leafMat); p.scale.setScalar(1.1 * s); p.position.set(x, 0.5 * s, z); parent.add(p);
  if (coll) coll.circles.push([x, z, 0.35 * s]);
}
// paños de cristal con manguetes
function glazing(a, b, z, y0, h, parent) {
  const w = b - a, gl = box(w, h, 0.03, glassMat, (a + b) / 2, y0 + h / 2, z, parent, false); gl.renderOrder = 2;
  const n = Math.max(1, Math.round(w / 1.5));
  for (let i = 0; i <= n; i++) box(0.07, h, 0.1, frameMat, a + (w * i) / n, y0 + h / 2, z, parent, false);
  box(w, 0.1, 0.14, frameMat, (a + b) / 2, y0 + 0.05, z, parent, false);
  box(w, 0.1, 0.14, frameMat, (a + b) / 2, y0 + h - 0.05, z, parent, false);
}
// fachada acristalada con puerta corrediza automática al centro (s: lado hacia el interior)
function storefront(x0, x1, z, h, s, parent) {
  const hw = 1.25;
  glazing(x0, -hw, z, 0, h, parent); glazing(hw, x1, z, 0, h, parent);
  box(hw * 2, 0.09, 0.12, frameMat, 0, 2.66, z, parent, false);
  const tr = box(hw * 2, h - 2.7, 0.03, glassMat, 0, (2.7 + h) / 2, z, parent, false); tr.renderOrder = 2;
  const panel = () => {
    const p = new THREE.Group(); parent.add(p); p.position.z = z + s * 0.07;
    const gl = box(hw - 0.04, 2.6, 0.025, glassMat, 0, 1.3, 0, p, false); gl.renderOrder = 2;
    for (const sx of [-1, 1]) box(0.05, 2.6, 0.06, frameMat, sx * (hw / 2 - 0.03), 1.3, 0, p, false);
    box(hw - 0.04, 0.06, 0.06, frameMat, 0, 0.03, 0, p, false); box(hw - 0.04, 0.06, 0.06, frameMat, 0, 2.57, 0, p, false);
    return p;
  };
  doors.push({ kind: 'slide', a: panel(), b: panel(), x: 0, z, hw, level: 0, open: 0 });
}
const lightGeo = new THREE.CircleGeometry(0.17, 16);
function ceilingLights(x0, x1, z0, z1, y, parent) {
  for (let x = x0 + 1.6; x < x1 - 0.8; x += 2.6) for (let z = z0 + 1.8; z < z1 - 0.8; z += 3.2) {
    const l = new THREE.Mesh(lightGeo, M.lamp); l.rotation.x = Math.PI / 2; l.position.set(x, y - 0.01, z); parent.add(l);
  }
}
{
  // ---------- Recepción ----------
  const L = LOBBY, P = lobbyG, cz = (L.z0 + L.z1) / 2, W = L.x1 - L.x0 - 0.2, D = L.z1 - L.z0 - 0.1, H = L.h - 0.1;
  ipl(W, D, std(0xffffff, 0.3, { map: rep(tileTex, W / 1.2, D / 1.2) }), 0, 0.03, cz, -Math.PI / 2, 0, P);
  ipl(W, D, std(0xffffff, 0.8, { map: rep(woodSlats, W / 1.6, D / 4) }), 0, H, cz, Math.PI / 2, 0, P);
  ceilingLights(L.x0, L.x1, L.z0, L.z1, H, P);
  wallAlong('x', L.x0 + 0.1, 0, L.z0 + 0.05, L.z0 + 0.05 + D, H, Math.PI / 2, P, [[HALL.z0, HALL.z1, HALL_H], [ELEV.z - 0.8, ELEV.z + 0.8, 2.5]]);   // poniente: pasillo Torre B y elevador
  wallAlong('x', L.x1 - 0.1, 0, L.z0 + 0.05, L.z0 + 0.05 + D, H, -Math.PI / 2, P, [[HALL.z0, HALL.z1, HALL_H]]);                                    // oriente: pasillo Torre A
  storefront(L.x0 + 0.1, L.x1 - 0.1, L.z1 - 0.05, H, -1, P);                       // hacia el jardín central
  storefront(L.x0 + 0.1, L.x1 - 0.1, L.z0 + 0.05, H, 1, P);                        // hacia la plaza de acceso
  for (const [z, ry] of [[L.z1 + 0.02, 0], [L.z0 - 0.02, Math.PI]]) {
    const t = textTex(1024, 128, (g, w, h) => { g.fillStyle = '#c9a86a'; g.font = '500 76px Jost, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      if ('letterSpacing' in g) g.letterSpacing = '26px'; g.fillText('RECEPCIÓN', w / 2 + 13, h / 2 + 4); });
    ipl(2.2, 0.275, basic(t), 0, 3.12, z, 0, ry, P);
  }
  // muro de duela con el logo detrás del mostrador
  ipl(5.2, H, std(0xffffff, 0.75, { map: rep(woodSlats, 5.2 / 1.2, 1) }), L.x1 - 0.12, H / 2, CDESK.z, 0, -Math.PI / 2, P);
  ipl(2.8, 2.8 * 0.344, basic(logoTex), L.x1 - 0.14, 2.35, CDESK.z, 0, -Math.PI / 2, P);
  // mostrador
  const dk = new THREE.Group(); dk.position.set(CDESK.x, 0, CDESK.z); P.add(dk);
  box(0.9, 1.04, 3.4, std(0xe6ddcc, 0.55), 0, 0.52, 0, dk);
  box(1.1, 0.06, 3.6, M.wood, -0.04, 1.07, 0, dk);
  box(0.02, 0.05, 3.3, M.bronze, -0.46, 0.22, 0, dk);
  ipl(0.4, 0.57, basic(emblemTex), -0.465, 0.6, 0, 0, -Math.PI / 2, dk);
  box(0.02, 0.27, 0.44, M.dark, 0.18, 1.3, -0.9, dk); box(0.05, 0.14, 0.05, M.dark, 0.2, 1.15, -0.9, dk);
  const bell = new THREE.Mesh(new THREE.SphereGeometry(0.07, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), std(0xc9a86a, 0.3, { metalness: 0.8 })); bell.position.set(-0.25, 1.1, 0.7); dk.add(bell);
  cyl(0.08, 0.06, 0.26, M.white, -0.15, 1.23, 1.3, dk, 12);
  const fl = new THREE.Mesh(potGeo, leafMat); fl.scale.setScalar(0.45); fl.position.set(-0.15, 1.3, 1.3); dk.add(fl);
  addBox(CDESK.x - 0.5, CDESK.z - 1.85, L.x1, CDESK.z + 1.85);
  // sala de espera
  ipl(3.0, 4.0, std(0xcbbd9f, 1), -2.6, 0.04, L.z1 - 4.2, -Math.PI / 2, 0, P);
  sofa(L.x0 + 0.78, L.z1 - 4.2, Math.PI / 2, 0, P);
  cyl(0.5, 0.42, 0.4, std(0x6e4a2b, 0.6), -2.5, 0.2, L.z1 - 4.2, P, 20); addCircle(-2.5, L.z1 - 4.2, 0.6);
  for (const dz of [-1.15, 1.15]) {
    const ch = new THREE.Group(); ch.position.set(-1.05, 0, L.z1 - 4.2 + dz); ch.rotation.y = -Math.PI / 2; P.add(ch);
    box(0.8, 0.4, 0.8, M.cushion, 0, 0.25, 0, ch); box(0.8, 0.5, 0.16, M.cushion, 0, 0.62, -0.34, ch);
    for (const sx of [-0.42, 0.42]) box(0.12, 0.34, 0.8, M.wood, sx, 0.42, 0, ch);
    addCircle(-1.05, L.z1 - 4.2 + dz, 0.5);
  }
  for (const [x, z] of [[L.x0 + 0.6, L.z1 - 0.8], [L.x1 - 0.6, L.z1 - 0.8], [L.x0 + 0.55, ELEV.z + 1.7]]) potPlant(x, z, 1, P, colliders);

  // ---------- Co-work, piso 4 Torre B ----------
  const C = COWORK, Q = new THREE.Group(), ccz = (C.z0 + C.z1) / 2, cw = C.x1 - C.x0 - 0.2, cd = C.z1 - C.z0 - 0.1, ch = 3.2, ccx = (C.x0 + C.x1) / 2;
  Q.position.y = L4_Y; coworkG.add(Q);
  ipl(cw, cd, std(0xffffff, 0.6, { map: rep(oakTex, cw / 2.2, cd / 2.2) }), ccx, 0.02, ccz, -Math.PI / 2, 0, Q);
  ipl(cw, cd, std(0xf6f3ee, 0.95), ccx, ch, ccz, Math.PI / 2, 0, Q);
  ceilingLights(C.x0, C.x1, C.z0, C.z1, ch, Q);
  ipl(cd, ch, std(0xffffff, 0.75, { map: rep(woodSlats, cd / 1.2, 1) }), C.x0 + 0.1, ch / 2, ccz, 0, Math.PI / 2, Q);   // muro de duela
  ipl(cd, ch, wallMat, C.x1 - 0.1, ch / 2, ccz, 0, -Math.PI / 2, Q);
  wallAlong('z', C.z0 + 0.1, 0, C.x0 + 0.1, C.x1 - 0.1, ch, 0, Q, [[CW_DOOR.x - CW_DOOR.hw, CW_DOOR.x + CW_DOOR.hw, 2.45]]);   // puerta al pasillo
  glazing(C.x0 + 0.1, C.x1 - 0.1, C.z1 - 0.05, 0, ch, Q);                                 // ventanal con vista al golf
  box(cw, 0.06, 0.3, std(0xe9e1d2, 0.7), ccx, 0.5, C.z1 - 0.2, Q, false);
  const cowork = textTex(1024, 160, (g, w, h) => { g.fillStyle = '#e3c992'; g.font = '500 110px Jost, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    if ('letterSpacing' in g) g.letterSpacing = '30px'; g.fillText('CO-WORK', w / 2 + 15, h / 2 + 6); });
  ipl(3.2, 0.5, basic(cowork), C.x0 + 0.13, 2.35, ccz + 1.5, 0, Math.PI / 2, Q);
  const wifi = textTex(640, 256, (g, w, h) => {
    g.strokeStyle = '#c9a86a'; g.lineWidth = 13; g.lineCap = 'round';
    for (const r of [28, 58, 88]) { g.beginPath(); g.arc(112, 178, r, -Math.PI * 0.76, -Math.PI * 0.24); g.stroke(); }
    g.fillStyle = '#c9a86a'; g.beginPath(); g.arc(112, 182, 11, 0, 7); g.fill();
    g.textBaseline = 'middle'; g.fillStyle = '#1e3a2a'; g.font = '600 76px Jost, sans-serif'; g.fillText('Wi-Fi 24/7', 222, 116);
    g.fillStyle = '#7a6544'; g.font = '400 32px Jost, sans-serif'; g.fillText('Co-work · Piso 4 · Torre B', 226, 186);
  });
  ipl(2.6, 1.04, basic(wifi), ccx + 0.6, 2.0, C.z0 + 0.12, 0, 0, Q);
  const screenTex = textTex(256, 160, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#1e3a2a'); gr.addColorStop(1, '#3d6b4f'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = '#e3c992'; g.font = '500 34px Jost, sans-serif'; g.textAlign = 'center'; g.fillText('TERRA', w / 2, h / 2 + 2);
    g.fillStyle = 'rgba(244,237,225,.85)'; g.font = '400 16px Jost, sans-serif'; g.fillText('Wi-Fi 24/7 · conectado', w / 2, h / 2 + 34);
  });
  const scr = basic(screenTex, { transparent: false }), deskTop = std(0xc9a77c, 0.6);
  for (const k of DESKS) {
    const g = new THREE.Group(); g.position.set(k.x, 0, k.z); Q.add(g);
    box(1.5, 0.05, 0.75, deskTop, 0, 0.74, 0, g);
    for (const sx of [-0.68, 0.68]) for (const sz of [-0.3, 0.3]) box(0.05, 0.72, 0.05, blackMat, sx, 0.36, sz, g);
    box(0.62, 0.38, 0.03, blackMat, 0, 1.13, 0.2, g); ipl(0.57, 0.33, scr, 0, 1.13, 0.183, 0, Math.PI, g);
    box(0.05, 0.3, 0.05, blackMat, 0, 0.9, 0.23, g);
    box(0.44, 0.015, 0.14, std(0xdedbd5, 0.4), 0, 0.775, -0.16, g);
    cyl(0.07, 0.08, 0.02, blackMat, 0.56, 0.775, 0.2, g, 10); box(0.02, 0.42, 0.02, blackMat, 0.56, 0.98, 0.2, g);
    const sh = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.13, 12, 1, true), std(0x222222, 0.5, { side: THREE.DoubleSide })); sh.position.set(0.56, 1.2, 0.13); sh.rotation.x = 0.7; g.add(sh);
    const chair = new THREE.Group(); chair.position.set(0, 0, -0.95); g.add(chair);
    box(0.5, 0.07, 0.48, blackMat, 0, 0.47, 0, chair); box(0.48, 0.55, 0.06, blackMat, 0, 0.8, -0.25, chair);
    cyl(0.03, 0.03, 0.42, steel, 0, 0.24, 0, chair, 8); cyl(0.26, 0.26, 0.03, blackMat, 0, 0.03, 0, chair, 10);
    addBox4(k.x - 0.78, k.z - 0.4, k.x + 0.78, k.z + 0.4);
  }
  // sala, librero con el módem y plantas
  sofa(ccx - 1.2, C.z0 + 0.8, 0, 0, Q, false); coll4.circles.push([ccx - 1.2, C.z0 + 0.8, 1.2]);
  cyl(0.42, 0.36, 0.38, std(0x6e4a2b, 0.6), ccx - 1.2, 0.19, C.z0 + 2.1, Q, 18); coll4.circles.push([ccx - 1.2, C.z0 + 2.1, 0.5]);
  const shelfX = C.x1 - 0.35, shelfZ = C.z1 - 5.2;
  box(0.4, 1.7, 1.5, deskTop, shelfX, 0.85, shelfZ, Q);
  for (const y of [0.45, 0.9, 1.35]) box(0.42, 0.03, 1.5, M.woodDark, shelfX, y, shelfZ, Q, false);
  const bookC = [0x1e3a2a, 0xc9a86a, 0x8c4a3a, 0xe9e1d2, 0x3d5a6b];
  for (let i = 0; i < 9; i++) box(0.22, R(0.22, 0.32), 0.06, std(bookC[i % 5], 0.8), shelfX - 0.02, (i < 5 ? 0.47 : 0.92) + 0.14, shelfZ - 0.6 + (i % 5) * 0.09 + (i < 5 ? 0 : 0.4), Q, false);
  box(0.16, 0.04, 0.26, M.white, shelfX, 1.39, shelfZ + 0.3, Q, false);
  for (const dz of [-0.1, 0.1]) box(0.015, 0.18, 0.015, M.white, shelfX + 0.06, 1.49, shelfZ + 0.3 + dz, Q, false);
  for (let i = 0; i < 3; i++) box(0.005, 0.012, 0.025, routerLeds, shelfX - 0.081, 1.39, shelfZ + 0.22 + i * 0.06, Q, false);
  addBox4(shelfX - 0.25, shelfZ - 0.8, C.x1, shelfZ + 0.8);
  for (const [x, z] of [[C.x0 + 0.55, C.z1 - 0.7], [C.x1 - 0.55, C.z1 - 0.7], [C.x0 + 0.55, C.z0 + 0.6]]) potPlant(x, z, 1, Q, coll4);

  // colisiones de la recepción: muros a los lados de las puertas
  addBox(L.x0, L.z1 - 0.2, -1.25, L.z1 + 0.45); addBox(1.25, L.z1 - 0.2, L.x1, L.z1 + 0.45);
  addBox(L.x0, L.z0 - 0.7, -1.25, L.z0 + 0.2); addBox(1.25, L.z0 - 0.7, L.x1, L.z0 + 0.2);
  flat(rectShape(-2, -37.6, 2, L.z0), paverMat, 0.025);                                   // paso a la plaza de acceso
  for (const g of [lobbyG, coworkG]) g.traverse((m) => { if (m.isMesh) { m.castShadow = false; m.receiveShadow = false; } });
}

/* =========================================================================
   Pisos del edificio: pasillo en cada nivel, elevador con cabina y puertas de los departamentos
   ========================================================================= */
const floorG = {};
for (const l of FLOORS) { const g = new THREE.Group(); g.position.y = floorY(l); g.visible = false; scene.add(g); floorG[l] = g; }
const collUp = { boxes: [], circles: [] };   // pisos 2, 3 y PH (sin muebles)
const collFor = (l) => (l === 0 ? colliders : l === -1 ? collB : l === 4 ? coll4 : collUp);
// muro con vanos. Muro paralelo a z (en x = xw) o a x (en z = zw); holes: [a, b, alto, base]
function wallAlong(axis, w, y0, a0, a1, h, ry, parent, holes = [], mat = wallMat) {
  const hs = holes.map(([a, b, top, base = 0]) => [Math.max(a0, a), Math.min(a1, b), top, base]).sort((p, q) => p[0] - q[0]);
  const put = (a, b, ya, yb) => {
    if (b - a < 0.01 || yb - ya < 0.01) return;
    const c = (a + b) / 2, y = y0 + (ya + yb) / 2;
    if (axis === 'x') ipl(b - a, yb - ya, mat, w, y, c, 0, ry, parent); else ipl(b - a, yb - ya, mat, c, y, w, 0, ry, parent);
  };
  let s = a0;
  for (const [a, b, top, base] of hs) { put(s, a, 0, h); put(a, b, top, h); put(a, b, 0, base); s = b; }
  put(s, a1, 0, h);
}
const darkWood = std(0x4a3524, 0.55), doorWood = std(0x6b4a2f, 0.5), frameBronze = M.bronze, handleMat = std(0xc9a86a, 0.3, { metalness: 0.8 });
const hallFloor = (w, d, l) => std(0xffffff, l === 0 ? 0.3 : 0.6, { map: l === 0 ? rep(tileTex, w / 1.2, d / 1.2) : rep(oakTex, w / 2.2, d / 2.2) });
const ceilMat = std(0xf6f3ee, 0.95), panelMat = std(0xffffff, 0.75, { map: rep(woodSlats, 20, 1) }), glassView = std(0xa9c6d0, 0.05, { metalness: 0.3, transparent: true, opacity: 0.25, depthWrite: false, side: THREE.DoubleSide });
function sign(text, sub, w, h, color = '#1e3a2a', bg = null) {
  return basic(textTex(512, Math.round((512 * h) / w), (g, cw, ch) => {
    if (bg) { g.fillStyle = bg; g.fillRect(0, 0, cw, ch); }
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = color; g.font = `600 ${ch * (sub ? 0.42 : 0.62)}px Jost, sans-serif`;
    g.fillText(text, cw / 2, ch * (sub ? 0.36 : 0.52));
    if (sub) { g.fillStyle = '#7a6544'; g.font = `400 ${ch * 0.2}px Jost, sans-serif`; g.fillText(sub, cw / 2, ch * 0.78); }
  }));
}
// puerta de un departamento sobre el muro del pasillo (z = HALL.z1, mirando al pasillo)
const unitDoors = [];
function unitDoor(u, x, l) {
  const G = floorG[l], z = HALL.z1 - 0.03;
  box(1.24, 2.36, 0.08, darkWood, x, 1.18, z, G, false);
  const pivot = new THREE.Group(); pivot.position.set(x + 0.52, 0, z - 0.05); G.add(pivot);
  box(1.04, 2.2, 0.05, doorWood, -0.52, 1.1, 0, pivot, false);
  box(0.03, 0.03, 0.18, handleMat, -0.95, 1.05, -0.06, pivot, false);
  box(0.14, 0.03, 0.03, handleMat, -0.9, 1.05, -0.14, pivot, false);
  const st = u.status, plaque = textTex(256, 112, (g, w, h) => {
    g.fillStyle = '#f4ede1'; g.fillRect(0, 0, w, h); g.strokeStyle = '#c9a86a'; g.lineWidth = 4; g.strokeRect(3, 3, w - 6, h - 6);
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#1e3a2a'; g.font = '600 50px Jost, sans-serif';
    g.fillText(u.id, w / 2, 44);
    g.fillStyle = STATUS_COLOR[st]; g.beginPath(); g.arc(w / 2 - 58, 88, 7, 0, 7); g.fill();
    g.fillStyle = '#5a4a35'; g.font = '500 22px Jost, sans-serif'; g.fillText(STATUS_LABEL[st], w / 2 + 8, 89);
  });
  ipl(0.5, 0.22, basic(plaque, { transparent: false }), x, 2.62, HALL.z1 - 0.025, 0, Math.PI, G);
  const sconce = box(0.1, 0.22, 0.06, M.lamp, x - 0.85, 1.9, HALL.z1 - 0.04, G, false);
  unitDoors.push({ u, x, z: HALL.z1, level: l, pivot, open: 0, want: 0, sconce });
}
// puertas por columna de la fachada (x de la puerta en planta baja y en los pisos)
const DOOR_X = { '1B': [-7.75, -3.3], '2B': [-12.0, -12.0], '3B': [-18.9, -18.9], '1A': [6.2, 3.3], '2A': [11.1, 11.1], '3A': [18.3, 18.3] };
const PH_DOOR_X = { 'PH B2': -16.5, 'PH B1': -9.6, 'PH A1': 6.8, 'PH A2': 16.5 };
for (const l of FLOORS) {
  const G = floorG[l], z0 = HALL.z0, z1 = HALL.z1, zc = (z0 + z1) / 2, dz = z1 - z0, H = HALL_H;
  const segs = l === 0 ? [[HALL.x0, LOBBY.x0 + 0.1], [LOBBY.x1 - 0.1, HALL.x1]] : [[HALL.x0, HALL.x1]];
  for (const [a, b] of segs) {
    const w = b - a, cx = (a + b) / 2;
    ipl(w, dz, hallFloor(w, dz, l), cx, 0.02, zc, -Math.PI / 2, 0, G);
    ipl(w, dz, ceilMat, cx, H, zc, Math.PI / 2, 0, G);
    ceilingLights(a, b, z0 - 0.4, z1 + 0.6, H, G);
    ipl(w, H, wallMat, cx, H / 2, z0, 0, 0, G);                                         // muro del fondo
    ipl(w, 0.95, panelMat, cx, 0.48, z0 + 0.012, 0, 0, G);                              // lambrín de duela
    box(w, 0.04, 0.04, frameBronze, cx, 0.97, z0 + 0.03, G, false);
    const holes = [];
    if (l !== 0) holes.push([ELEVN.x - ELEVN.hw, ELEVN.x + ELEVN.hw, 2.4]);
    if (l === 4) holes.push([CW_DOOR.x - CW_DOOR.hw, CW_DOOR.x + CW_DOOR.hw, 2.45]);
    if (l === 3) holes.push([CORR.x0, CORR.x1, 2.45]);
    wallAlong('z', z1, 0, a, b, H, Math.PI, G, holes);                                  // muro de los departamentos
    box(w, 0.08, 0.04, frameBronze, cx, 0.06, z1 - 0.02, G, false);
  }
  // remates con ventana a cada extremo
  for (const [x, ry] of [[HALL.x0, Math.PI / 2], [HALL.x1, -Math.PI / 2]]) {
    wallAlong('x', x, 0, z0, z1, H, ry, G, [[z0 + 0.6, z1 - 0.6, 2.4, 0.8]]);
    const g = ipl(dz - 1.2, 1.6, glassView, x, 1.6, zc, 0, ry, G); g.renderOrder = 2;
  }
  // puertas de los departamentos de este nivel
  const lv = l === 0 ? 1 : l;
  for (const u of UNITS) {
    if (u.level !== lv) continue;
    if (u.type === 'ph') { unitDoor(u, PH_DOOR_X[u.id], l); continue; }
    const col = u.plan;   // '1A'…'3B'
    if (l === 4 && col === '2B') continue;   // su lugar lo ocupa el co-work
    unitDoor(u, DOOR_X[col][l === 0 ? 0 : 1], l);
  }
  if (l !== 0) {
    // vestíbulo del elevador: marco, indicador de piso y señalización
    const ex = ELEVN.x, ez = z1 - 0.04;
    for (const s of [-1, 1]) box(0.1, 2.5, 0.1, frameBronze, ex + s * (ELEVN.hw + 0.05), 1.25, ez, G, false);
    box(ELEVN.hw * 2 + 0.2, 0.12, 0.1, frameBronze, ex, 2.46, ez, G, false);
    ipl(0.42, 0.21, sign(FLOOR_NAME[l], null, 0.42, 0.21, '#e3c992', '#121412'), ex, 2.66, ez - 0.01, 0, Math.PI, G);
    box(0.12, 0.3, 0.03, steel, ex + ELEVN.hw + 0.4, 1.15, ez, G, false);
    const lvl = l === 5 ? 'PENTHOUSES' : `NIVEL ${l}`;
    ipl(2.6, 0.65, sign(lvl, l === 4 ? 'Co-work · Torre B' : 'Terra Golf Living', 2.6, 0.65), ex, 1.75, z0 + 0.02, 0, 0, G);
    ipl(1.5, 0.3, sign('← TORRE B', null, 1.5, 0.3, '#7a6544'), ex - 3.2, 1.75, z0 + 0.02, 0, 0, G);
    ipl(1.5, 0.3, sign('TORRE A →', null, 1.5, 0.3, '#7a6544'), ex + 3.6, 1.75, z0 + 0.02, 0, 0, G);
    potPlant(ex - 1.6, z0 + 0.45, 0.85, G, null); potPlant(ex + 1.9, z0 + 0.45, 0.85, G, null);
    collFor(l).circles.push([ex - 1.6, z0 + 0.45, 0.32], [ex + 1.9, z0 + 0.45, 0.32]);
  }
  if (l === 4) {
    const cx = CW_DOOR.x, ez = z1 - 0.04;
    for (const s of [-1, 1]) box(0.08, 2.5, 0.12, frameBronze, cx + s * (CW_DOOR.hw + 0.04), 1.25, ez, G, false);
    box(CW_DOOR.hw * 2 + 0.16, 0.1, 0.12, frameBronze, cx, 2.5, ez, G, false);
    ipl(1.5, 0.3, sign('CO-WORK', null, 1.5, 0.3, '#c9a86a'), cx, 2.7, ez - 0.02, 0, Math.PI, G);
  }
}

/* ---------- Cabina del elevador (sube y baja con el jugador) ---------- */
const cabG = new THREE.Group(); scene.add(cabG);
const CAB_H = 2.5, cabDoors = { E: [], N: [], openE: 0, openN: 0 };
let cabShow = null;
{
  const C = CAB, cx = (C.x0 + C.x1) / 2, cz = (C.z0 + C.z1) / 2, w = C.x1 - C.x0, d = C.z1 - C.z0;
  const cWall = std(0xa88d6a, 0.45), cFloor = std(0x2f2a25, 0.5), cTop = std(0xf3ead8, 0.6), mirror = std(0xc8cfcf, 0.18, { metalness: 0.35 });
  ipl(w, d, cFloor, cx, 0.03, cz, -Math.PI / 2, 0, cabG);
  ipl(w, d, cTop, cx, CAB_H, cz, Math.PI / 2, 0, cabG);
  ipl(w * 0.6, d * 0.6, M.lamp, cx, CAB_H - 0.01, cz, Math.PI / 2, 0, cabG);
  ipl(d, CAB_H, cWall, C.x0, CAB_H / 2, cz, 0, Math.PI / 2, cabG);
  ipl(d * 0.7, 1.3, mirror, C.x0 + 0.01, 1.55, cz, 0, Math.PI / 2, cabG);
  box(0.05, 0.05, d - 0.3, frameBronze, C.x0 + 0.08, 0.92, cz, cabG, false);
  ipl(w, CAB_H, cWall, cx, CAB_H / 2, C.z1, 0, Math.PI, cabG);
  box(0.36, 0.7, 0.03, steel, cx + 0.55, 1.25, C.z1 - 0.02, cabG, false);
  for (let i = 0; i < 5; i++) { const b = new THREE.Mesh(new THREE.CircleGeometry(0.035, 12), M.lamp); b.position.set(cx + 0.55, 1.0 + i * 0.12, C.z1 - 0.04); b.rotation.y = Math.PI; cabG.add(b); }
  cabShow = textTex(128, 64, (g, cw, ch) => {
    g.fillStyle = '#121412'; g.fillRect(0, 0, cw, ch); g.fillStyle = '#e3c992'; g.font = '600 40px Jost, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(cabShow?.userData.label ?? 'PB', cw / 2, ch / 2 + 2);
  });
  ipl(0.3, 0.15, basic(cabShow, { transparent: false }), cx + 0.55, 1.75, C.z1 - 0.04, 0, Math.PI, cabG);
  // muros con puerta: oriente (hacia la recepción) y norte (hacia los pasillos)
  wallAlong('x', C.x1, 0, C.z0, C.z1, CAB_H, -Math.PI / 2, cabG, [[ELEV.z - 0.8, ELEV.z + 0.8, 2.3]], cWall);
  wallAlong('z', C.z0, 0, C.x0, C.x1, CAB_H, 0, cabG, [[ELEVN.x - ELEVN.hw, ELEVN.x + ELEVN.hw, 2.3]], cWall);
  const dm = std(0xbdb8ae, 0.3, { metalness: 0.75, side: THREE.DoubleSide });
  for (const s of [-1, 1]) {
    cabDoors.E.push(box(0.03, 2.3, 0.8, dm, C.x1 + 0.09, 1.15, ELEV.z + s * 0.4, cabG, false));
    cabDoors.N.push(box(0.8, 2.3, 0.03, dm, ELEVN.x + s * 0.4, 1.15, C.z0 - 0.07, cabG, false));
  }
  // marco y piso en la recepción (planta baja)
  const fx = LOBBY.x0 + 0.13;
  for (const dzz of [-0.86, 0.86]) box(0.1, 2.5, 0.12, frameBronze, fx, 1.25, ELEV.z + dzz, lobbyG, false);
  box(0.1, 0.14, 1.84, frameBronze, fx, 2.43, ELEV.z, lobbyG, false);
  ipl(0.36, 0.18, sign('PB', null, 0.36, 0.18, '#e3c992', '#121412'), fx + 0.02, 2.75, ELEV.z, 0, Math.PI / 2, lobbyG);
  box(0.04, 0.32, 0.12, steel, fx, 1.15, ELEV.z - 1.15, lobbyG, false);
}
// Nivel 3: túnel del pasillo de departamentos a la pasarela (cruza el bloque hasta la fachada)
{
  const G = floorG[3], H = HALL_H, a = CORR.x0, b = CORR.x1, z0 = HALL.z1, z1 = BZ, L = z1 - z0, w = b - a, xc = (a + b) / 2, zc = (z0 + z1) / 2;
  ipl(w, L, hallFloor(w, L, 3), xc, 0.02, zc, -Math.PI / 2, 0, G);
  ipl(w, L, ceilMat, xc, H, zc, Math.PI / 2, 0, G);
  const lam = std(0xffffff, 0.75, { map: rep(woodSlats, L / 2.1, 1) });
  for (const [x, ry, s] of [[a, Math.PI / 2, 1], [b, -Math.PI / 2, -1]]) {
    ipl(L, H, wallMat, x, H / 2, zc, 0, ry, G);
    ipl(L, 0.95, lam, x + s * 0.012, 0.48, zc, 0, ry, G);
    box(0.04, 0.04, L, frameBronze, x + s * 0.03, 0.97, zc, G, false);
  }
  ipl(w, H - 2.45, wallMat, xc, 2.45 + (H - 2.45) / 2, z0 + 0.02, 0, 0, G);          // dintel hacia el pasillo
  ipl(w, H - 2.45, wallMat, xc, 2.45 + (H - 2.45) / 2, z1 - 0.02, 0, Math.PI, G);    // dintel sobre la salida a la pasarela
  for (let z = z0 + 1.2; z < z1 - 0.6; z += 2.2) { const l = new THREE.Mesh(lightGeo, M.lamp); l.rotation.x = Math.PI / 2; l.position.set(xc, H - 0.01, z); G.add(l); }
  // marcos de las dos bocas y letreros
  for (const [z, ry] of [[z0 + 0.04, 0], [z1 - 0.04, Math.PI]]) {
    for (const x of [a + 0.05, b - 0.05]) box(0.1, 2.45, 0.08, frameBronze, x, 1.225, z, G, false);
    box(w, 0.1, 0.08, frameBronze, xc, 2.45, z, G, false);
  }
  ipl(1.5, 0.3, sign('TERRAZA · JACUZZI', null, 1.5, 0.3, '#e3c992', '#121412'), xc, 2.65, z0 - 0.03, 0, Math.PI, G);
  ipl(0.9, 0.62, sign('TERRAZA', 'Jacuzzi y vista al golf', 0.9, 0.62), b - 0.02, 1.6, z1 - 2.0, 0, -Math.PI / 2, G);
  // puerta de cristal en la fachada: desde afuera se ve el vidrio, desde adentro se ve la pasarela
  const gl = ipl(w, 2.45, std(0x23303a, 0.12, { metalness: 0.5 }), xc, T3 + 1.225, BZ + 0.03, 0, 0, wings); gl.renderOrder = 1;
}
function setCabLabel(l) { cabShow.userData.label = FLOOR_NAME[l]; const c = cabShow.image, g = c.getContext('2d'); g.clearRect(0, 0, c.width, c.height); cabShow.userData.draw(g, c.width, c.height); cabShow.needsUpdate = true; }

/* =========================================================================
   Acceso principal según el render: fachada trasera del bloque, muro de bienvenida,
   pabellón de aletas, rampa y sótano de estacionamiento
   ========================================================================= */
const ZB = BZ - 16;                                                   // cara trasera de las torres, hacia la plaza de acceso
const trav = std(0xe7ddcc, 0.86), travDk = std(0xd6cab5, 0.9), vineMat = std(0x3f6b2c, 0.9);
const slatMat = (w, h) => std(0xffffff, 0.72, { map: rep(woodSlats, Math.max(1, w / 1.2), Math.max(1, h / 2.5)) });
const unitBox = new THREE.BoxGeometry(1, 1, 1);
const baseG = new THREE.Group(); scene.add(baseG);                    // sótano: solo se dibuja cerca de la rampa o estando abajo
const collB = { boxes: [], circles: [] };                            // colisiones del sótano
const addBoxB = (x0, z0, x1, z1) => collB.boxes.push([Math.min(x0, x1), Math.min(z0, z1), Math.max(x0, x1), Math.max(z0, z1)]);
const RAMP_C = new V3((RAMP.x0 + RAMP.x1) / 2, BASE_Y / 2, (RAMP.z0 + RAMP.z1) / 2);
{
  // ---- fachada trasera: muros macizos de travertino alternados con celosías de aletas y ventanas
  const W = 46, Hh = wy(367), CW = 2048, CH = 768;
  const px = (x) => ((23 - x) / W) * CW, py = (y) => CH - (y / Hh) * CH;
  // bahías de cada torre, de la orilla hacia el núcleo: p = muro macizo, f = aletas con ventanas (la última va sobre la recepción)
  const BAYS = [[0.7, 'p'], [2.4, 'f'], [3.2, 'p'], [2.4, 'f'], [2.2, 'p'], [2.4, 'f'], [3.0, 'p'], [2.1, 'f'], [2.5, 'f']];
  const bays = [];
  for (const s of [-1, 1]) {
    let x = 23;
    BAYS.forEach(([w, k], i) => { const a = x - w; bays.push({ x0: s > 0 ? a : -x, x1: s > 0 ? x : -a, k, y0: i === BAYS.length - 1 ? LOBBY.h : 0 }); x = a; });
  }
  const lit = bays.map(() => [0, 1, 2, 3].map(() => rand() < 0.7));
  const draw = (glow) => (g) => {
    if (glow) { g.fillStyle = '#000'; g.fillRect(0, 0, CW, CH); }
    else { g.fillStyle = '#e2d7c4'; g.fillRect(0, 0, CW, CH); speckle(g, CW, CH, 26000, ['rgba(120,100,70,.06)', 'rgba(255,255,255,.10)']); }
    bays.forEach((b, i) => {
      if (b.k !== 'f') return;
      for (let l = 0; l < 4; l++) {
        const y0 = Math.max(b.y0, l * LEVEL_H) + 0.45, y1 = (l + 1) * LEVEL_H - 0.12;
        if (y1 <= y0) continue;
        const X0 = px(b.x1), X1 = px(b.x0), Y0 = py(y1), Y1 = py(y0), gr = g.createLinearGradient(0, Y0, 0, Y1);
        if (glow) { if (!lit[i][l]) continue; gr.addColorStop(0, '#ffd194'); gr.addColorStop(1, '#e0964c'); g.fillStyle = gr; g.fillRect(X0, Y0, X1 - X0, Y1 - Y0); }
        else {
          gr.addColorStop(0, '#26333a'); gr.addColorStop(1, '#4f6065'); g.fillStyle = gr; g.fillRect(X0, Y0, X1 - X0, Y1 - Y0);
          g.fillStyle = 'rgba(255,214,150,.16)'; g.fillRect(X0 + 4, Y0 + 6, (X1 - X0) * 0.35, Y1 - Y0 - 12);
        }
      }
    });
    if (!glow) { g.fillStyle = 'rgba(90,70,45,.18)'; for (let l = 1; l < 4; l++) g.fillRect(0, py(l * LEVEL_H) - 2, CW, 3); }
  };
  const baseTex = canvasTex(CW, CH, draw(false)), glowTex = canvasTex(CW, CH, draw(true));
  const backMat = (x0, x1, y0, y1) => {
    const t = baseTex.clone(), e = glowTex.clone();
    for (const k of [t, e]) { k.repeat.set((x1 - x0) / W, (y1 - y0) / Hh); k.offset.set((23 - x1) / W, y0 / Hh); k.needsUpdate = true; }
    const m = std(0xffffff, 0.88, { map: t, emissive: 0xffffff, emissiveMap: e, emissiveIntensity: 0 }); WIN_MATS.push(m); return m;
  };
  buildingMeshes[0].material[5] = backMat(-23, wx(pxAt(LOBBY.x0)), 0, Hh);
  buildingMeshes[1].material[5] = backMat(wx(pxAt(LOBBY.x1)), 23, 0, Hh);
  buildingMeshes[2].material[5] = backMat(LOBBY.x0, LOBBY.x1, LOBBY.h, Hh);
  const fins = [], panels = [], slabs = [];
  for (const b of bays) {
    const w = b.x1 - b.x0, top = Hh + 0.35;
    if (b.k === 'p') { panels.push({ x: (b.x0 + b.x1) / 2, y: top / 2, z: ZB - 0.17, rot: 0, sx: w - 0.06, sy: top, sz: 0.34 }); continue; }
    const n = Math.max(3, Math.round(w / 0.62));
    for (let i = 0; i < n; i++) fins.push({ x: b.x0 + ((i + 0.5) * w) / n, y: (b.y0 + top) / 2, z: ZB - 0.27, rot: 0, sx: 0.2, sy: top - b.y0, sz: 0.54 });
    for (let l = 1; l <= 4; l++) if (l * LEVEL_H > b.y0 + 0.1) slabs.push({ x: (b.x0 + b.x1) / 2, y: l * LEVEL_H - 0.02, z: ZB - 0.2, rot: 0, sx: w, sy: 0.16, sz: 0.4 });
  }
  instanced(unitBox, trav, fins); instanced(unitBox, trav, panels); instanced(unitBox, travDk, slabs, { shadow: false });
  // jardineras con plantas colgantes en las dos azoteas
  const plantsL = [], vines = [];
  const planterRow = (x0, x1, y, z) => {
    box(x1 - x0, 0.5, 0.8, trav, (x0 + x1) / 2, y + 0.25, z);
    for (let x = x0 + 0.35; x < x1 - 0.2; x += 0.7) plantsL.push({ x: x + R(-0.12, 0.12), y: y + 0.42, z: z + R(-0.1, 0.1), s: R(0.55, 0.8) });
    for (let x = x0 + 0.2; x < x1; x += 0.3) if (rand() < 0.8) { const L = R(0.4, 1.8); vines.push({ x, y: y + 0.35 - L / 2, z: z - 0.45, rot: 0, sx: R(0.18, 0.32), sy: L, sz: 0.08 }); }
  };
  for (const s of [-1, 1]) {
    planterRow(s > 0 ? 2.3 : -23, s > 0 ? 23 : -2.3, Hh, ZB - 0.15);
    planterRow(s > 0 ? 2.3 : wx(160), s > 0 ? wx(1440) : -2.3, wy(200), ZB + 0.45);
  }
  instanced(plantGeo(31), leafMat, plantsL); instanced(unitBox, vineMat, vines, { shadow: false });
  // núcleo: celosía vertical de madera entre dos muros altos de piedra
  const cz = BZ - 16.6, yb = LOBBY.h + 3.6, yt = wy(78) - 1.2, hh = yt - yb;
  box(2.6, hh, 0.1, slatMat(2.6, hh), 0, yb + hh / 2, cz - 0.05);
  const sl = []; for (let x = -1.2; x <= 1.21; x += 0.2) sl.push({ x, y: yb + hh / 2, z: cz - 0.2, rot: 0, sx: 0.06, sy: hh, sz: 0.22 });
  instanced(unitBox, M.wood, sl);
  for (const s of [-1, 1]) { box(0.9, wy(78) + 0.6, 0.7, trav, s * 1.75, (wy(78) + 0.6) / 2, cz - 0.35); addBox(s * 1.75 - 0.45, cz - 0.7, s * 1.75 + 0.45, cz); }
  wallWash(0, LOBBY.h + 3.6, cz - 0.4, 2.6, 7, Math.PI);

  // ---- muro de bienvenida (al centro): duela con el logo, jardinera colgante y duela iluminada abajo; también contiene el desnivel
  const P0 = { x0: -9.6, x1: 5.0, z0: -43.2, z1: -41.0, h: 7.2 }, pw = P0.x1 - P0.x0, pcx = (P0.x0 + P0.x1) / 2, zf = P0.z0;
  box(pw, P0.h - PLZ, P0.z1 - P0.z0, trav, pcx, (P0.h + PLZ) / 2, (P0.z0 + P0.z1) / 2);
  box(pw - 1.0, 3.3, 0.12, slatMat(pw - 1, 3.3), pcx, 5.3, zf - 0.06);
  ipl(4.8, 4.8 * 0.344, basic(logoTex), pcx, 5.4, zf - 0.13, 0, Math.PI, scene);
  box(pw - 1.0, 0.5, 0.6, trav, pcx, 3.4, zf - 0.3);
  const pp = [], vv = [], lav = [];
  for (let x = P0.x0 + 0.7; x < P0.x1 - 0.5; x += 0.55) pp.push({ x: x + R(-0.1, 0.1), y: 3.6, z: zf - 0.3, s: R(0.5, 0.75) });
  for (let x = P0.x0 + 0.6; x < P0.x1 - 0.5; x += 0.22) if (rand() < 0.85) { const L = R(0.3, 1.1); vv.push({ x, y: 3.25 - L / 2, z: zf - 0.62, rot: 0, sx: R(0.14, 0.26), sy: L, sz: 0.07 }); }
  const lo = PLZ + 0.35, lh = 3.15 - lo;
  box(pw - 1.0, lh, 0.08, slatMat(pw - 1, lh), pcx, lo + lh / 2, zf - 0.04);
  wallWash(pcx, lo + 0.03, zf - 0.12, pw - 1.0, 2.9, Math.PI);
  wallWash(pcx, 3.7, zf - 0.16, pw - 1.0, 3.2, Math.PI);
  box(0.8, 9.6 - PLZ, 4.1, trav, P0.x0 - 0.4, (9.6 + PLZ) / 2, -42.25);   // muro alto de piedra
  addBox(P0.x0 - 0.8, -43.4, P0.x1, P0.z1); addBox(P0.x0 - 0.8, -44.3, P0.x0, -40.2);
  box(pw - 1.4, 0.35, 1.5, trav, pcx, PLZ + 0.18, zf - 0.75); addBox(P0.x0 + 0.7, zf - 1.5, P0.x1 - 0.7, zf);
  for (let x = P0.x0 + 1.1; x < P0.x1 - 0.9; x += 0.8) pp.push({ x: x + R(-0.2, 0.2), y: PLZ + 0.36, z: zf - 0.75 + R(-0.35, 0.35), s: R(0.6, 0.95) });
  for (let x = P0.x0 + 1.0; x < P0.x1 - 0.8; x += 0.4) lav.push({ x: x + R(-0.15, 0.15), y: PLZ + 0.36, z: zf - 0.3 - rand() * 0.9, s: R(0.26, 0.4) });
  for (const [dx, s] of [[-5.6, 0.55], [5.2, 0.7], [-0.2, 0.42]]) {
    const r = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), std(0xbdb6aa, 0.9)); r.position.set(pcx + dx, PLZ + 0.35 + s * 0.3, zf - 0.75); r.scale.y = 0.6; r.castShadow = true; scene.add(r);
  }
  // dos cajones frente al muro del logo
  const sz1 = zf - 1.5, sz0 = sz1 - 5.3, lineMat = std(0xf1ece2, 0.8);
  for (const dx of [-2.7, 0, 2.7]) box(0.1, 0.012, sz1 - sz0, lineMat, pcx + dx, PLZ + 0.04, (sz0 + sz1) / 2, scene, false);
  box(5.5, 0.012, 0.1, lineMat, pcx, PLZ + 0.04, sz0, scene, false);
  for (const dx of [-1.35, 1.35]) box(1.6, 0.12, 0.22, travDk, pcx + dx, PLZ + 0.09, sz1 - 0.55, scene, false);
  car(pcx - 1.35, (sz0 + sz1) / 2 - 0.1, 0, 0xe9e7e2, PLZ); car(pcx + 1.35, (sz0 + sz1) / 2 - 0.1, 0, 0x3b3f42, PLZ);

  // ---- escalinata peatonal bajo el pabellón de aletas: sube de la plaza al paso junto al edificio
  const St = STEPS, stw = St.x1 - St.x0, scx = (St.x0 + St.x1) / 2, ns = 5, sd = (St.z1 - St.z0) / ns;
  for (let i = 0; i < ns; i++) { const top = PLZ + ((i + 1) * -PLZ) / ns, z0 = St.z0 + i * sd; box(stw, top - PLZ + 0.05, St.z1 - z0, trav, scx, (top + PLZ - 0.05) / 2, (z0 + St.z1) / 2); }
  for (const x of [St.x0 - 0.15, St.x1 + 0.15]) { box(0.3, 0.45 - PLZ, St.z1 - St.z0, trav, x, (0.45 + PLZ) / 2, (St.z0 + St.z1) / 2); addBox(x - 0.15, St.z0, x + 0.15, St.z1); }
  // pabellón: pilar poniente (deja pasar hacia la recepción), muro junto a la rampa del sótano, losa, plafón y celosía de aletas
  const pv = { x0: 6.4, x1: 14.6, z0: -41.4, z1: -36.6 }, pvc = (pv.x0 + pv.x1) / 2, pvd = pv.z1 - pv.z0, pvz = (pv.z0 + pv.z1) / 2;
  box(0.45, 5.2 - PLZ, 1.8, trav, pv.x0 + 0.22, (5.2 + PLZ) / 2, pv.z0 + 0.9);
  box(1.6, 5.2 - PLZ, pvd, trav, pv.x1 - 0.8, (5.2 + PLZ) / 2, pvz);
  box(pv.x1 - pv.x0, 0.45, pvd + 0.3, trav, pvc, 4.98, pvz - 0.15);
  box(pv.x1 - pv.x0 - 2.2, 0.06, pvd - 0.2, slatMat(6, 4.6), pvc - 0.6, 4.73, pvz);
  const pf = []; for (let x = pv.x0 + 0.75; x < pv.x1 - 1.7; x += 0.62) pf.push({ x, y: 3.95, z: pv.z0 + 0.05, rot: 0, sx: 0.2, sy: 2.1, sz: 0.6 });
  instanced(unitBox, trav, pf);
  ipl(3.2, 0.36, sign('ACCESO PEATONAL', null, 3.2, 0.36, '#c9a86a', '#1b1d1b'), scx, 3.3, pv.z0 - 0.3, 0, Math.PI, scene);
  lightPool(scx, -42.3, 2.4, PLZ); lightPool(scx, -38.8, 2.4, 0);
  addBox(pv.x0, pv.z0, pv.x0 + 0.45, pv.z0 + 1.8); addBox(pv.x1 - 1.6, pv.z0, pv.x1, pv.z1);
  // bordes del desnivel: jardineras bajas donde la plaza se encuentra con el paso junto al edificio
  const edge = (x0, z0, x1, z1, top = 0.35) => { box(x1 - x0, top - PLZ + 0.05, z1 - z0, trav, (x0 + x1) / 2, (top + PLZ - 0.05) / 2, (z0 + z1) / 2); addBox(x0, z0, x1, z1); };
  edge(P0.x1, -41.3, St.x0 - 0.3, -41.0); edge(St.x1 + 0.3, -41.3, pv.x1 - 1.6, -41.0); edge(pv.x1, -41.3, RAMP.x0 - 0.3, -41.0);
  edge(RAMP.x1 + 0.3, -41.3, PLAZA.x1 + 0.3, -41.0);
  edge(PLAZA.x1, PLAZA.z0, PLAZA.x1 + 0.3, PLAZA.z1); edge(PLAZA.x0 - 0.3, PLAZA.z0, PLAZA.x0, UP.z0 + 0.1);
  edge(UP.x1 + 0.3, PAD.z0 - 0.8, P0.x0 - 0.8, PAD.z0);
  for (let x = UP.x1 + 0.7; x < P0.x0 - 1.0; x += 0.55) pp.push({ x: x + R(-0.1, 0.1), y: 0.38, z: PAD.z0 - 0.4 + R(-0.15, 0.15), s: R(0.55, 0.8) });
  instanced(plantGeo(57), leafMat, pp); instanced(unitBox, vineMat, vv, { shadow: false });
  instanced(plantGeo(77), std(0x8a6fb8, 0.8, { side: THREE.DoubleSide }), lav);

  // ---- rampa que sube a la recepción (lado poniente): muros de piedra con el remate inclinado y luces rasantes
  const ul = UP.z1 - UP.z0, uang = Math.atan2(-PLZ, ul), ulen = Math.hypot(ul, PLZ), uzc = (UP.z0 + UP.z1) / 2;
  for (const [x, s] of [[UP.x0 - 0.15, 1], [UP.x1 + 0.15, -1]]) {
    const w = box(0.3, 1.7, ulen, trav, x, PLZ / 2 + 0.15, uzc); w.rotation.x = -uang;
    addBox(x - 0.15, UP.z0, x + 0.15, UP.z1);
    for (let z = UP.z0 + 1.5; z < UP.z1 - 0.5; z += 3) {
      const y = upY(z);
      box(0.1, 0.07, 0.22, M.lamp, x + s * 0.2, y + 0.06, z, scene, false);
      wallWash(x + s * 0.16, y, z, 1.4, 1.1, s > 0 ? Math.PI / 2 : -Math.PI / 2);
    }
  }
  // ---- techo de la llegada: losa de piedra con plafón de madera sobre la llegada y el paso hasta la puerta de la recepción
  const cy = 4.5;
  box(13.0, 0.55, 8.7, trav, -16.6, cy + 0.27, -40.35);
  box(12.6, 0.05, 8.3, slatMat(12.6, 8.3), -16.6, cy - 0.02, -40.35);
  box(11.4, 0.45, 5.0, trav, -4.4, cy + 0.22, -38.5);
  box(11.2, 0.05, 4.8, slatMat(11.2, 4.8), -4.4, cy - 0.02, -38.5);
  for (const x of [-22.5, -13.45]) { box(0.6, cy - PLZ, 0.6, trav, x, (cy + PLZ) / 2, -44.3); addBox(x - 0.3, -44.6, x + 0.3, -44.0); }
  const dl = [];
  for (let x = -21.4; x < -11; x += 2.4) for (const z of [-43.2, -40.2, -37.4]) dl.push({ x, y: cy - 0.06, z, rot: 0, sx: 0.3, sy: 0.03, sz: 0.3 });
  for (let x = -9.2; x < 1; x += 2.4) dl.push({ x, y: cy - 0.06, z: -38.5, rot: 0, sx: 0.3, sy: 0.03, sz: 0.3 });
  instanced(unitBox, M.lamp, dl, { shadow: false });
  lightPool(-16.6, -41.6, 4.2, 0); lightPool(-16.6, -37.6, 3.4, 0); lightPool(-4.4, -38.5, 3.6, 0);
  // muro de duela con puerta de cristal bajo el techo y letrero hacia la recepción
  box(9.0, 3.8, 0.08, slatMat(9, 3.8), -16.6, 1.9, ZB - 0.6);
  box(2.2, 2.6, 0.05, M.glass, -16.6, 1.3, ZB - 0.66, scene, false);
  ipl(2.8, 0.42, sign('←  RECEPCIÓN', null, 2.8, 0.42, '#e3c992', '#121412'), -16.6, 3.25, ZB - 0.66, 0, Math.PI, scene);
  car(-20.0, -40.2, 0, 0xe9e7e2);

  // ---- rampa al sótano: losa con estrías, muros de piedra con luces rasantes y portal con letrero
  const Rp = RAMP, rw = Rp.x1 - Rp.x0, rl = Rp.z1 - Rp.z0, rcx = (Rp.x0 + Rp.x1) / 2, rcz = (Rp.z0 + Rp.z1) / 2;
  const groove = canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = '#8d8a84'; g.fillRect(0, 0, w, h); speckle(g, w, h, 900, ['rgba(0,0,0,.08)', 'rgba(255,255,255,.08)']);
    g.fillStyle = 'rgba(40,38,35,.45)'; for (let y = 0; y < h; y += 16) g.fillRect(0, y, w, 4);
  }, { repeat: true });
  groove.repeat.set(rw / 2, rl / 1.2);
  const rg = new THREE.BufferGeometry();
  rg.setAttribute('position', new THREE.Float32BufferAttribute([Rp.x0, PLZ + 0.025, Rp.z0, Rp.x1, PLZ + 0.025, Rp.z0, Rp.x0, BASE_Y + 0.01, Rp.z1, Rp.x1, BASE_Y + 0.01, Rp.z1], 3));
  rg.setAttribute('uv', new THREE.Float32BufferAttribute([0, 1, 1, 1, 0, 0, 1, 0], 2));
  rg.setIndex([0, 2, 1, 1, 2, 3]); rg.computeVertexNormals();
  const rampMesh = new THREE.Mesh(rg, std(0xffffff, 0.9, { map: groove })); rampMesh.receiveShadow = true; scene.add(rampMesh);
  for (const [x, s] of [[Rp.x0 - 0.15, 1], [Rp.x1 + 0.15, -1]]) {
    const wt = PLZ + 1.0;
    box(0.3, wt - BASE_Y, rl, trav, x, (wt + BASE_Y) / 2, rcz);
    box(0.42, 0.08, rl, M.stone, x, wt + 0.04, rcz, scene, false);
    addBox(x - 0.15, Rp.z0, x + 0.15, Rp.z1);
    for (let z = Rp.z0 + 1.5; z < Rp.z1 - 0.5; z += 3) {
      const y = rampY(z);
      box(0.1, 0.07, 0.22, M.lamp, x + s * 0.2, y + 0.06, z, scene, false);
      wallWash(x + s * 0.16, y, z, 1.4, 1.9, s > 0 ? Math.PI / 2 : -Math.PI / 2);
      wallWash(x - s * 0.16, PLZ + 0.03, z, 1.4, 1.0, s > 0 ? -Math.PI / 2 : Math.PI / 2);
    }
  }
  box(rw + 0.6, 1.65, 0.3, trav, rcx, 0.175, Rp.z1 - 0.15);          // pretil sobre el portal (de −0.65 a 1.0)
  addBox(Rp.x0 - 0.3, Rp.z1 - 0.3, Rp.x1 + 0.3, Rp.z1 + 0.05);
  ipl(4.6, 0.42, sign('S · ESTACIONAMIENTO', null, 4.6, 0.42, '#e3c992', '#121412'), rcx, -0.33, Rp.z1 - 0.31, 0, Math.PI, scene);

  // ---- sótano: estacionamiento con cajones, columnas, bodegas y el elevador a todos los pisos
  const B = BASE, Y0 = BASE_Y, H = BASE_H, bw = B.x1 - B.x0, bd = B.z1 - B.z0, bcx = (B.x0 + B.x1) / 2, bcz = (B.z0 + B.z1) / 2;
  const sx = 1024 / bw, sz = 512 / bd, X = (x) => (x - B.x0) * sx, Z = (z) => (z - B.z0) * sz;
  const ROWA = { z0: B.z0 + 0.1, z1: -36 }, ROWB = { z0: -30.6, z1: B.z1 - 0.1 };
  const stallsA = [], stallsB = [];
  for (let x = B.x0 + 0.4; x + 2.6 < RAMP.x0 - 0.2; x += 2.7) stallsA.push(x);
  for (let x = B.x0 + 0.4; x + 2.6 < -7.5; x += 2.7) stallsB.push(x);
  for (let x = -3.9; x + 2.6 < B.x1 - 0.2; x += 2.7) stallsB.push(x);
  const floorTex = canvasTex(1024, 512, (g, cw, ch) => {
    g.fillStyle = '#6a6b69'; g.fillRect(0, 0, cw, ch); speckle(g, cw, ch, 9000, ['rgba(255,255,255,.05)', 'rgba(0,0,0,.09)']);
    g.fillStyle = 'rgba(30,35,40,.2)'; g.fillRect(0, Z(ROWA.z1), cw, Z(ROWB.z0) - Z(ROWA.z1));
    g.strokeStyle = '#ece6d6'; g.lineWidth = 3; g.font = '600 15px Jost, sans-serif'; g.textAlign = 'center'; g.fillStyle = '#ece6d6';
    let n = 1;
    const stall = (x, za, zb, lz) => {
      g.beginPath(); g.moveTo(X(x), Z(za)); g.lineTo(X(x), Z(zb)); g.moveTo(X(x + 2.7), Z(za)); g.lineTo(X(x + 2.7), Z(zb)); g.stroke();
      g.fillText(`S-${String(n++).padStart(2, '0')}`, X(x + 1.35), Z(lz));
    };
    stallsA.forEach((x) => stall(x, ROWA.z0, ROWA.z1, ROWA.z0 + 1.1));
    stallsB.forEach((x) => stall(x, ROWB.z0, ROWB.z1, ROWB.z1 - 0.7));
    const arrow = (x, dir) => {
      const y = Z(-33.3), L = 2.2 * sx, a = X(x);
      g.beginPath(); g.moveTo(a + (dir * L) / 2, y); g.lineTo(a - dir * L * 0.05, y - 14); g.lineTo(a - dir * L * 0.05, y - 5); g.lineTo(a - (dir * L) / 2, y - 5);
      g.lineTo(a - (dir * L) / 2, y + 5); g.lineTo(a - dir * L * 0.05, y + 5); g.lineTo(a - dir * L * 0.05, y + 14); g.closePath(); g.fill();
    };
    arrow(-18, 1); arrow(4, 1); arrow(15, 1);
    g.fillStyle = 'rgba(232,196,90,.85)';
    for (let z = ROWA.z1 + 0.25; z < CAB.z0 - 0.4; z += 0.6) g.fillRect(X(ELEVN.x - 1.0), Z(z), 2.0 * sx, 0.3 * sz);
  });
  const fl = ipl(bw, bd, std(0xffffff, 0.7, { map: floorTex }), bcx, Y0 + 0.01, bcz, -Math.PI / 2, 0, baseG); fl.receiveShadow = true;
  ipl(bw, bd, std(0xb9b6b0, 0.95), bcx, Y0 + H, bcz, Math.PI / 2, 0, baseG);
  const bWall = std(0xd9d5cd, 0.95), bBand = std(0x2f5a3c, 0.8), bCol = std(0xcfcac2, 0.9), yel = std(0xe0b43c, 0.7);
  wallAlong('z', B.z0, Y0, B.x0, B.x1, H, 0, baseG, [[RAMP.x0, RAMP.x1, H]], bWall);
  wallAlong('x', B.x0, Y0, B.z0, B.z1, H, Math.PI / 2, baseG, [], bWall);
  wallAlong('x', B.x1, Y0, B.z0, B.z1, H, -Math.PI / 2, baseG, [], bWall);
  ipl(bw, H, bWall, bcx, Y0 + H / 2, B.z1, 0, Math.PI, baseG);
  ipl(bw, 0.2, bBand, bcx, Y0 + 1.1, B.z1 - 0.01, 0, Math.PI, baseG);
  ipl(bd, 0.2, bBand, B.x0 + 0.01, Y0 + 1.1, bcz, 0, Math.PI / 2, baseG);
  ipl(bd, 0.2, bBand, B.x1 - 0.01, Y0 + 1.1, bcz, 0, -Math.PI / 2, baseG);
  // bodegas al fondo
  const bodDoor = std(0x55595c, 0.45, { metalness: 0.4 });
  let nb = 1;
  for (let x = -20.5; x < 21; x += 5.4) {
    if (x > -8.4 && x < -3.4) continue;
    box(1.0, 2.2, 0.05, bodDoor, x, Y0 + 1.1, B.z1 - 0.03, baseG, false);
    ipl(0.9, 0.22, sign(`BODEGA ${String(nb++).padStart(2, '0')}`, null, 0.9, 0.22, '#1e3a2a', '#f1ece2'), x, Y0 + 2.45, B.z1 - 0.04, 0, Math.PI, baseG);
  }
  // columnas con base amarilla
  for (const [x, z] of [[-17.0, -36.3], [-3.5, -36.3], [7.3, -36.3], [12.7, -36.3], [-17.0, -30.3], [1.5, -30.3], [9.6, -30.3], [17.7, -30.3]]) {
    box(0.5, H, 0.5, bCol, x, Y0 + H / 2, z, baseG); box(0.53, 0.6, 0.53, yel, x, Y0 + 0.3, z, baseG, false); collB.circles.push([x, z, 0.38]);
  }
  // luminarias del techo
  const lights = [];
  for (const z of [-38.6, -33.3, -28.1]) for (let x = B.x0 + 1.8; x < B.x1 - 1; x += 3.6) lights.push({ x, y: Y0 + H - 0.04, z, rot: 0, sx: 1.4, sy: 0.05, sz: 0.14 });
  instanced(unitBox, new THREE.MeshBasicMaterial({ color: 0xfff4e2, toneMapped: false }), lights, { shadow: false, parent: baseG });
  // núcleo del elevador (la cabina sube y baja con el jugador)
  const cc = std(0xcfc9bf, 0.9);
  const coreBox = (x0, z0, x1, z1) => { box(x1 - x0, H, z1 - z0, cc, (x0 + x1) / 2, Y0 + H / 2, (z0 + z1) / 2, baseG); addBoxB(x0, z0, x1, z1); };
  coreBox(-7.3, -32.35, -6.85, B.z1); coreBox(-4.65, -32.35, -4.2, B.z1); coreBox(-6.85, CAB.z1 + 0.05, -4.65, B.z1);
  coreBox(-6.85, -32.35, ELEVN.x - ELEVN.hw, CAB.z0); coreBox(ELEVN.x + ELEVN.hw, -32.35, -4.65, CAB.z0);
  box(ELEVN.hw * 2, H - 2.45, 0.25, cc, ELEVN.x, Y0 + 2.45 + (H - 2.45) / 2, -32.22, baseG);
  const ez = -32.4;
  for (const s of [-1, 1]) box(0.1, 2.5, 0.1, frameBronze, ELEVN.x + s * (ELEVN.hw + 0.05), Y0 + 1.25, ez, baseG, false);
  box(ELEVN.hw * 2 + 0.2, 0.12, 0.1, frameBronze, ELEVN.x, Y0 + 2.46, ez, baseG, false);
  ipl(0.42, 0.21, sign('S', null, 0.42, 0.21, '#e3c992', '#121412'), ELEVN.x, Y0 + 2.75, ez - 0.06, 0, Math.PI, baseG);
  box(0.12, 0.3, 0.03, steel, ELEVN.x + ELEVN.hw + 0.4, Y0 + 1.15, ez - 0.02, baseG, false);
  ipl(2.4, 0.6, sign('ELEVADOR', 'Recepción · pisos 2 a PH · terraza', 2.4, 0.6, '#1e3a2a', '#f1ece2'), -7.31, Y0 + 1.75, -29.4, 0, -Math.PI / 2, baseG);
  ipl(3.6, 0.85, sign('ESTACIONAMIENTO', 'Sótano · Terra Golf Living', 3.6, 0.85, '#1e3a2a', '#f1ece2'), B.x0 + 0.02, Y0 + 1.9, -33.3, 0, Math.PI / 2, baseG);
  ipl(2.0, 0.42, sign('SALIDA ↑', null, 2.0, 0.42, '#ffffff', '#2f5a3c'), rcx, Y0 + H - 0.42, B.z0 + 0.03, 0, 0, baseG);
  // autos estacionados
  const colors = [0xe9e7e2, 0x2a2f36, 0x8b8f94, 0x7b2d26, 0x1f3550, 0xd8d2c4, 0x3b3f42];
  [0, 2, 3, 5, 7, 9, 12].forEach((i, k) => { if (stallsA[i] != null) car(stallsA[i] + 1.35, -38.6, Math.PI, colors[k % 7], Y0, baseG, addBoxB); });
  [1, 2, 4, 6, 8, 10, 13].forEach((i, k) => { if (stallsB[i] != null) car(stallsB[i] + 1.35, -28.0, 0, colors[(k + 3) % 7], Y0, baseG, addBoxB); });
  baseG.traverse((o) => { if (o.isMesh && !o.material.isMeshBasicMaterial) o.castShadow = true; });
}

// Concierge 24/7 detrás del mostrador
const concierge = makeCharacter({ skin: 0x8d5a3b, shirt: 0x1f2b3d, pants: 0x1a1e26, shoe: 0x111111, hair: 0x15100c, noShades: true });
{
  const b = concierge.body;
  box(0.13, 0.1, 0.03, std(0xf4f0e6, 0.8), 0, 1.42, 0.13, b, false);
  box(0.045, 0.26, 0.02, std(0xc9a86a, 0.5, { metalness: 0.3 }), 0, 1.25, 0.148, b, false);
  box(0.075, 0.028, 0.01, std(0xe3c992, 0.4, { metalness: 0.6 }), 0.1, 1.33, 0.142, b, false);
  concierge.root.position.set(CDESK.x + 1.05, 0, CDESK.z); concierge.root.rotation.y = -Math.PI / 2; lobbyG.add(concierge.root);
  concierge.armL.rotation.x = concierge.armR.rotation.x = -0.3;
}
const bubbleTex = textTex(512, 150, (g, w, h) => {
  g.fillStyle = 'rgba(16,23,18,.92)'; g.strokeStyle = '#c9a86a'; g.lineWidth = 4;
  g.beginPath(); if (g.roundRect) g.roundRect(6, 6, w - 12, h - 40, 28); else g.rect(6, 6, w - 12, h - 40); g.fill(); g.stroke();
  g.beginPath(); g.moveTo(w / 2 - 16, h - 36); g.lineTo(w / 2, h - 10); g.lineTo(w / 2 + 16, h - 36); g.fill();
  g.fillStyle = '#f4ede1'; g.font = '500 40px Jost, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('¡Bienvenido a Terra!', w / 2, (h - 34) / 2 + 4);
});
const bubble = new THREE.Sprite(new THREE.SpriteMaterial({ map: bubbleTex, transparent: true, depthTest: false, toneMapped: false }));
bubble.scale.set(1.5, 0.44, 1); bubble.position.set(CDESK.x + 1.05, 2.3, CDESK.z); bubble.renderOrder = 6; bubble.visible = false; lobbyG.add(bubble);

// Une las piezas fijas de la recepción y del co-work por material: de ~260 draw calls a ~80
function bakeStatic(root, skip) {
  root.updateMatrixWorld(true);
  const inv = root.matrixWorld.clone().invert(), buckets = new Map(), dead = [], mtx = new THREE.Matrix4();
  root.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || o.children.length || Array.isArray(o.material)) return;
    for (let p = o; p && p !== root; p = p.parent) if (skip.has(p)) return;
    mtx.multiplyMatrices(inv, o.matrixWorld);
    if (mtx.determinant() < 0) return;
    const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') g.deleteAttribute(k);
    if (!g.attributes.normal) g.computeVertexNormals();
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    g.clearGroups(); g.applyMatrix4(mtx);
    const key = o.material.uuid + '|' + o.renderOrder;
    if (!buckets.has(key)) buckets.set(key, { m: o.material, r: o.renderOrder, gs: [] });
    buckets.get(key).gs.push(g); dead.push(o);
  });
  for (const o of dead) { o.parent.remove(o); }
  for (const { m, r, gs } of buckets.values()) {
    const mesh = new THREE.Mesh(gs.length > 1 ? mergeGeometries(gs) : gs[0], m);
    mesh.renderOrder = r; mesh.castShadow = mesh.receiveShadow = false; mesh.matrixAutoUpdate = false; root.add(mesh);
  }
}
{
  const skip = new Set([concierge.root, bubble]);
  for (const d of doors) { skip.add(d.a); skip.add(d.b); }
  for (const d of unitDoors) skip.add(d.pivot);
  for (const m of [...cabDoors.E, ...cabDoors.N]) skip.add(m);
  bakeStatic(lobbyG, skip); bakeStatic(coworkG, skip); bakeStatic(cabG, skip);
  for (const l of FLOORS) bakeStatic(floorG[l], skip);
}

// Stand de Terra con flyers, en el jardín central junto a la puerta de la recepción
const standFlyerMats = [];
{
  const g = new THREE.Group(); g.position.set(STAND.x, 0, STAND.z); g.rotation.y = Math.PI / 2; scene.add(g);
  const greenM = std(0x1e3a2a, 0.7);
  box(2.0, 0.96, 0.7, std(0xf2ede4, 0.7), 0, 0.48, 0, g);
  box(2.1, 0.05, 0.8, M.wood, 0, 0.985, 0, g);
  box(1.8, 0.62, 0.02, greenM, 0, 0.52, 0.36, g);
  ipl(1.5, 1.5 * 0.344, basic(logoTex), 0, 0.53, 0.375, 0, 0, g);
  box(0.9, 2.3, 0.12, greenM, 0, 1.15, -0.42, g);
  ipl(0.46, 0.66, basic(emblemTex), 0, 1.78, -0.355, 0, 0, g);
  const tk = textTex(512, 128, (c, w, h) => { c.fillStyle = '#e3c992'; c.font = '500 52px Jost, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('Llévate un flyer', w / 2, h / 2 + 3); });
  ipl(0.84, 0.21, basic(tk), 0, 1.3, -0.355, 0, 0, g);
  for (let i = 0; i < 3; i++) {
    const x = -0.62 + i * 0.62;
    const rack = box(0.46, 0.54, 0.03, M.woodDark, x, 1.22, 0.03, g); rack.rotation.x = -0.75;
    const m = std(0xd8d0c0, 0.7); standFlyerMats.push(m);
    ipl(0.38, 0.475, m, x, 1.236, 0.046, -0.75, 0, g);
  }
  addBox(STAND.x - 0.55, STAND.z - 1.1, STAND.x + 0.45, STAND.z + 1.1);
}

const WORLD = { x0: -182, x1: 182, z0: -138, z1: 228 };

/* =========================================================================
   Personaje
   ========================================================================= */
function makeCharacter(o = {}) {
  const root = new THREE.Group();
  const skin = std(o.skin ?? 0xc58f63, 0.7), shirt = std(o.shirt ?? 0xf4f0e6, 0.9), pants = std(o.pants ?? 0xc7b38b, 0.9), shoe = std(o.shoe ?? 0x5a3e2a, 0.7), hair = std(o.hair ?? 0x2b1d14, 0.9), shades = std(0x151515, 0.2, { metalness: 0.6 });
  const body = new THREE.Group(); root.add(body);
  const cap = (r, l, mat) => { const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, l, 4, 10), mat); m.castShadow = true; return m; };
  const torso = cap(0.19, 0.36, shirt); torso.position.y = 1.2; torso.scale.set(1, 1, 0.75); body.add(torso);
  const hips = cap(0.17, 0.06, pants); hips.position.y = 0.93; hips.scale.set(1.05, 1, 0.8); body.add(hips);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.115, 16, 12), skin); head.position.y = 1.62; head.castShadow = true; body.add(head);
  const hr = new THREE.Mesh(new THREE.SphereGeometry(0.122, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), hair); hr.position.set(0, 1.635, -0.01); body.add(hr);
  const gl = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.045, 0.03), shades); gl.position.set(0, 1.635, 0.105); if (!o.noShades) body.add(gl);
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
const player = { pos: new V3(0, 0, 19.5), vy: 0, yaw: Math.PI, onGround: true, speed: 0, phase: 0, run: false, level: 0, wet: false, splashAcc: 0, ripT: 0, slapT: 0, sit: null, told: false };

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
  if (e.code === 'Escape' && !todPanel.classList.contains('hidden') && !modalOpen && !depaOpen) { toggleTod(false); return; }
  if (e.code === 'Escape') { if (depaOpen) closeDepa(); else if (modalOpen) closeModal(); else if (mode === 'heli' && heli.cam) exitCam(); else if (mode === 'dispo') exitDispo(); else if (mode === 'golf') exitGolf(); return; }
  if (modalOpen || depaOpen) return;
  keys.add(e.code);
  if (e.code === 'KeyT' && !e.repeat && (mode === 'play' || mode === 'heli')) { toggleTod(); return; }
  if (mode === 'heli') {
    if (e.code === 'Space') e.preventDefault();
    if (e.repeat) return;
    if (e.code === 'KeyC') { if (heli.cam) exitCam(); else enterCam(); }
    else if (e.code === 'KeyE' && !heli.cam) heliLand(false);
    else if (e.code === 'KeyH' && !heli.cam) heliLand(true);
    else if ((e.code === 'Enter' || e.code === 'KeyF') && heli.cam) shootFullHD();
    else if (e.code === 'Equal' || e.code === 'NumpadAdd') setZoom(heli.zoom * 1.25);
    else if (e.code === 'Minus' || e.code === 'NumpadSubtract') setZoom(heli.zoom / 1.25);
    return;
  }
  if (mode === 'play' && /^(Digit|Numpad)[0-5]$/.test(e.code) && inCab(player.pos)) { const n = +e.code.slice(-1); rideTo(n === 0 ? -1 : n === 1 ? 0 : n); return; }
  if (mode === 'golf') { if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) golfCharge(true); } return; }
  if (e.code === 'KeyE' && mode === 'play') doAction();
  if (e.code === 'KeyG' && mode === 'play') openGallery();
  if (e.code === 'Space' && mode === 'play') { e.preventDefault(); jump(); }
});
addEventListener('keyup', (e) => { keys.delete(e.code); if (e.code === 'Space' && mode === 'golf') golfCharge(false); });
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
    else if (mode === 'heli' && camTouches.size < 2) {
      if (heli.cam) { const k = 0.0032 / heli.zoom; heli.look.yaw -= dx * k; heli.look.pitch = clamp(heli.look.pitch - dy * k, -1.5, 0.45); }
      else { heli.cy -= dx * 0.005; heli.cp = clamp(heli.cp + dy * 0.004, -0.15, 1.35); heli.lastDrag = performance.now(); }
    }
    else if (mode === 'golf' && golf.state === 'aim' && !golf.charging) golf.aim -= dx * (golf.club.putt ? 0.002 : 0.0035);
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
canvas.addEventListener('wheel', (e) => {
  if (mode === 'play') camState.targetDist = clamp(camState.targetDist + e.deltaY * 0.01, 3.5, 16);
  else if (mode === 'heli') { if (heli.cam) setZoom(heli.zoom * Math.exp(-e.deltaY * 0.0012)); else heli.cd = clamp(heli.cd + e.deltaY * 0.02, 10, 45); }
}, { passive: true });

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
  if (collSet !== colliders) { if (!inWalk(WALK[player.level], x, z, r)) return true; }
  else if (x > FOOT[0] - r && x < FOOT[2] + r && z > FOOT[1] - r && z < FOOT[3] + r && (r > 1 || !inWalk(WALK[0], x, z, r))) return true;
  if (r > 1 && collSet === colliders && (inRampXZ(x, z, r) || inSteps(x, z, r))) return true;   // el carrito no baja al sótano ni sube escalones
  if (collSet === colliders && heli.state === 'parked') { const d = 2.3 + r; if ((x - heli.pos.x) ** 2 + (z - heli.pos.z) ** 2 < d * d) return true; }
  if (r > 1) { if (inPool(x, z, r + 0.15)) return true; }
  else if (collSet === colliders && poolFrontArc(x, z) && inPool(x, z, r + 1.75) && !inPool(x, z, -r)) return true;
  for (const [x0, z0, x1, z1] of collSet.boxes) if (x > x0 - r && x < x1 + r && z > z0 - r && z < z1 + r) return true;
  for (const [cx, cz, cr] of collSet.circles) { const d = cr + r; if (Math.abs(x - cx) < d && Math.abs(z - cz) < d && (x - cx) ** 2 + (z - cz) ** 2 < d * d) return true; }
  return false;
}
function tryMove(pos, dx, dz, r) {
  if (!blocked(pos.x + dx, pos.z + dz, r)) { pos.x += dx; pos.z += dz; return 0; }
  let hit = 1;
  if (!blocked(pos.x + dx, pos.z, r)) pos.x += dx; else if (!blocked(pos.x, pos.z + dz, r)) pos.z += dz; else hit = 2;
  return hit;
}
function jump() { if (!cart.occupied && !player.sit && player.onGround) { player.vy = player.wet ? 3.6 : 5.6; player.onGround = false; } }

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
  if (busy) a = null;
  else if (cart.occupied) a = { kind: 'exitCart', label: 'Bajarte del carrito' };
  else if (player.sit) a = { kind: 'standUp', label: 'Levantarte' };
  else {
    const P = player.pos, dd = (x, z) => Math.hypot(P.x - x, P.z - z);
    let best = 99;
    const cand = (d, max, obj) => { if (d < max && d < best) { a = obj; best = d; } };
    if (player.level !== 0) {
      if (!inCab(P)) cand(dd(ELEVN.x, CAB.z0 - 0.9), 1.6, { kind: 'cab', label: 'Tomar el elevador' });
      if (player.level === 4) for (const k of DESKS) cand(dd(k.x, k.z - 1.0), 1.3, { kind: 'sit', desk: k, label: 'Sentarte a trabajar' });
      if (player.level === 3 && inRect(TERR_R, P)) cand(dd(JAC.x, JAC.z), 2.7, { kind: 'jacuzzi', label: 'Meterte al jacuzzi' });
    } else {
      cand(dd(cart.pos.x, cart.pos.z), 3.2, { kind: 'cart', label: 'Subirte al carrito de golf' });
      for (const m of markers) cand(dd(m.x, m.z), 2.6, { kind: 'render', label: `Ver render · ${m.name}`, m });
      if (player.wet) cand(0.5, 9, { kind: 'splash', label: 'Chapotear' });
      cand(dd(STAND.x + 1.1, STAND.z), 2.0, { kind: 'flyer', label: 'Tomar un flyer de Terra' });
      cand(dd(CDESK.x - 1.2, CDESK.z), 1.9, { kind: 'concierge', label: 'Hablar con el concierge' });
      if (!inCab(P)) cand(dd(CAB.x1 + 0.9, ELEV.z), 1.6, { kind: 'cab', label: 'Tomar el elevador · Sótano, pisos y terraza' });
      if (heli.state === 'parked') cand(dd(heli.pos.x, heli.pos.z), 6, { kind: 'heli', label: 'Subirte al helicóptero' });
      cand(dd(TEE.x, TEE.z), 4, { kind: 'golf', label: `Jugar el hoyo 1 · Par ${PAR}` });
    }
    for (const d of unitDoors) if (d.level === player.level) cand(dd(d.x, d.z - 0.9), 1.3, { kind: 'door', d,
      label: d.u.type === 'ph' ? `Penthouse ${d.u.id.slice(3)} · ${STATUS_LABEL[d.u.status]}` : `Entrar al depa ${d.u.id} · ${STATUS_LABEL[d.u.status]}` });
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
  const k = action.kind;
  if (k === 'render') openRender(action.m);
  else if (k === 'cart') enterCart();
  else if (k === 'exitCart') exitCart();
  else if (k === 'flyer') openFlyers();
  else if (k === 'concierge') openConcierge();
  else if (k === 'cab') enterCab();
  else if (k === 'door') openDoor(action.d);
  else if (k === 'heli') boardHeli();
  else if (k === 'golf') startGolf();
  else if (k === 'splash') bigSplash();
  else if (k === 'sit') sitAt(action.desk);
  else if (k === 'jacuzzi') enterJacuzzi();
  else if (k === 'standUp') standUp();
}
function enterCart() {
  if (player.wet || player.level !== 0) return;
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
function closeModal() { modal.classList.add('hidden'); modalCard.innerHTML = ''; modalOpen = false; if (mode === 'golf' && golf.state === 'holed') exitGolf(); }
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
    { id: 'recepcion', name: 'Recepción', img: 'assets/recepcion.jpg', text: 'Recepción en la planta baja del bloque principal, con mostrador de madera, sala de espera y concierge 24/7.' },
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
  poly(DECK_PTS, '#dccaa6'); rect(-4.5, -73, 4.5, -63, '#8f8a80'); rect(-22, -64, 22, -40, '#a39d92'); rect(NSTREET.x0, -76, NSTREET.x1, 42, '#8f8a80'); rect(PROP.x0, -72, -28.5, 42, '#d8d3c8');
  rect(-28.5, -40, 29.5, -37.5, '#d8c7a6'); rect(-28.5, -40, -25, 22, '#d8c7a6'); rect(25, -40, 29.5, 44, '#d8c7a6'); rect(-25, -2, 25, 1, '#d8c7a6');
  g.fillStyle = '#8a5c3a'; g.beginPath(); g.arc(mmx(PG.x), mmz(PG.z), PG.r * MMS, 0, 7); g.fill();
  rect(PROP.x1, -72, PROP.x1 + 0.6, 44.2, '#efe4d0');
  poly(poolPts(0), '#3fc0cf');
  g.strokeStyle = '#c9a86a'; g.lineWidth = 2;
  for (const [x0, z0, x1, z1] of [[-23, BZ - 16, 23, BZ], [-23.5, -20, -9.5, -2], [-24.2, 1, -9.4, 22], [9, -20, 23.5, -2], [9, 1, 24, 38]]) {
    g.fillStyle = '#efe4d0'; g.fillRect(mmx(x0), mmz(z0), (x1 - x0) * MMS, (z1 - z0) * MMS); g.strokeRect(mmx(x0), mmz(z0), (x1 - x0) * MMS, (z1 - z0) * MMS);
  }
  for (const [x, z] of NEIGHBOR_HOUSES) { g.fillStyle = '#d2693a'; g.fillRect(mmx(x - 5), mmz(z - 4.3), 10 * MMS, 8.6 * MMS); }
  g.fillStyle = '#1e3a2a'; g.font = '600 13px Jost, sans-serif'; g.textAlign = 'center'; g.fillText('TERRA', mmx(0), mmz(BZ - 6));
  g.fillStyle = '#f1e8d8'; g.fillRect(mmx(PROP.x0), mmz(44), (-17 - PROP.x0) * MMS, 1.2); g.fillRect(mmx(29.5), mmz(44), (PROP.x1 - 29.5) * MMS, 1.2);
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
  dot(TEE.x, TEE.z, 3.5, '#ffffff', '#1e3a2a');
  dot(STAND.x, STAND.z, 3.2, '#e3c992', '#111');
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
  const room = roomOf(player.pos);
  let dist = room ? Math.min(camState.dist, 3.8) : camState.dist;
  camRay.set(tgt, off); camRay.far = dist;
  const hit = camRay.intersectObjects(buildingMeshes, false)[0];
  if (hit && !room) dist = Math.max(1.2, hit.distance - 0.4);
  const want = tgt.clone().addScaledVector(off, dist);
  if (room) { want.x = clamp(want.x, room[0], room[3]); want.y = clamp(want.y, room[1], room[4]); want.z = clamp(want.z, room[2], room[5]); }
  else want.y = Math.max(want.y, heightAt(want.x, want.z) + 0.4, player.level === 3 ? player.pos.y + 0.5 : -99);
  // en la terraza la cámara se queda bajo la pérgola para no taparse con las duelas
  if (player.level === 3 && player.pos.z > 24 && want.x > 11.3 && want.x < 24.1 && want.z > 24.9 && want.z < 32.1) want.y = Math.min(want.y, TERR.y + 2.55);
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
  if (player.sit) return updateSit();
  const a = camState.yaw;
  const fx = -Math.sin(a), fz = -Math.cos(a), rx = Math.cos(a), rz = -Math.sin(a);
  let mx = fx * input.y + rx * input.x, mz = fz * input.y + rz * input.x;
  const mag = Math.min(1, Math.hypot(mx, mz));
  const target = mag > 0.05 ? (player.wet ? (run ? 3.0 : 2.0) : run ? 7.5 : 3.8) * mag : 0;
  player.speed = lerp(player.speed, target, 1 - Math.exp(-dt * 10));
  if (mag > 0.05) { const l = Math.hypot(mx, mz); mx /= l; mz /= l; player.yaw = angLerp(player.yaw, Math.atan2(mx, mz), 1 - Math.exp(-dt * 12)); }
  if (player.speed > 0.05) {
    const dir = new V3(Math.sin(player.yaw), 0, Math.cos(player.yaw));
    tryMove(player.pos, dir.x * player.speed * dt, dir.z * player.speed * dt, 0.35);
  }
  // a media rampa se cambia del nivel de la plaza al del sótano
  if (inRampXZ(player.pos.x, player.pos.z, 0.6)) {
    if (player.level === 0 && player.pos.z > RAMP_SW) { player.level = -1; collSet = collB; showBanner('Estacionamiento', 'Sótano'); }
    else if (player.level === -1 && player.pos.z < RAMP_SW) { player.level = 0; collSet = colliders; }
  }
  const ground = groundAt(player.pos.x, player.pos.z);
  player.vy -= 16 * dt; player.pos.y += player.vy * dt;
  if (player.pos.y <= ground) {
    player.pos.y = ground - player.pos.y > 0.3 ? lerp(player.pos.y, ground, 1 - Math.exp(-dt * 8)) : ground;   // salir de la alberca
    player.vy = 0; player.onGround = true;
  }
  // alberca: chapuzón al entrar, gotas y ondas al moverte
  const wet = player.level === 0 && inPool(player.pos.x, player.pos.z, -0.15) && player.pos.y < WATER_Y + 0.2;
  if (wet && !player.wet) {
    emitSplash(player.pos.x, player.pos.z, 70, 1.3); ripple(player.pos.x, player.pos.z, 1.6); complete('chapuzon');
    if (!player.told) { player.told = true; toast('¡Al agua!', isTouch ? 'Toca E para chapotear' : 'Presiona E para chapotear'); }
  }
  player.wet = wet;
  if (wet) {
    player.splashAcc += dt * (player.speed * 7 + 0.6);
    while (player.splashAcc > 1) { player.splashAcc -= 1; emitSplash(player.pos.x + R(-0.3, 0.3), player.pos.z + R(-0.3, 0.3), 1, 0.45 + player.speed * 0.22); }
    player.ripT -= dt;
    if (player.ripT <= 0) { ripple(player.pos.x, player.pos.z, 0.8 + player.speed * 0.25); player.ripT = player.speed > 0.3 ? 0.35 : 1.4; }
  }
  // animación
  const amt = clamp(player.speed / 3.8, 0, 1.6);
  player.phase += dt * (4 + player.speed * 1.6);
  const s = Math.sin(player.phase) * 0.62 * Math.min(1, amt) * (player.onGround ? 1 : 0.3);
  hero.legL.rotation.x = s; hero.legR.rotation.x = -s; hero.armL.rotation.x = -s * 0.8; hero.armR.rotation.x = s * 0.8;
  hero.body.position.y = Math.abs(Math.cos(player.phase)) * 0.05 * Math.min(1, amt) + (amt < 0.05 ? Math.sin(elapsed * 2) * 0.008 : 0);
  hero.body.rotation.x = Math.min(1, amt) * 0.08;
  if (player.wet) {   // brazos abiertos chapoteando
    const sw = Math.sin(player.phase * 1.3);
    hero.armL.rotation.set(-0.7 + sw * 0.6, 0, -0.6); hero.armR.rotation.set(-0.7 - sw * 0.6, 0, 0.6);
    if (player.slapT > 0) { player.slapT -= dt; const k = Math.sin((player.slapT / 0.45) * Math.PI); hero.armL.rotation.x = hero.armR.rotation.x = -0.3 - k * 1.7; }
  } else { hero.armL.rotation.z = -0.08; hero.armR.rotation.z = 0.08; }
  hero.root.position.copy(player.pos); hero.root.rotation.y = player.yaw;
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
  player.pos.copy(cart.pos);
}
function placeCart(dt) {
  const fx = Math.sin(cart.heading), fz = Math.cos(cart.heading);
  const hF = surfY(cart.pos.x + fx * 1.1, cart.pos.z + fz * 1.1), hB = surfY(cart.pos.x - fx * 1.1, cart.pos.z - fz * 1.1);
  const hL = surfY(cart.pos.x + fz * 0.6, cart.pos.z - fx * 0.6), hR = surfY(cart.pos.x - fz * 0.6, cart.pos.z + fx * 0.6);
  cart.pos.y = (hF + hB + hL + hR) / 4;
  cartModel.root.position.copy(cart.pos);
  cartModel.root.rotation.set(-Math.atan2(hF - hB, 2.2), cart.heading, Math.atan2(hL - hR, 1.2), 'YXZ');
  for (const w of cartModel.wheels) w.rotation.x += cart.speed * dt / 0.27;
}

/* =========================================================================
   Alberca: chapoteo (gotas y ondas)
   ========================================================================= */
const SPL_N = 260, splPos = new Float32Array(SPL_N * 3).fill(-999), splV = new Float32Array(SPL_N * 3), splLife = new Float32Array(SPL_N);
const splGeo = new THREE.BufferGeometry(); splGeo.setAttribute('position', new THREE.BufferAttribute(splPos, 3));
const splPts = new THREE.Points(splGeo, new THREE.PointsMaterial({ color: 0xf4fbff, size: 0.09, transparent: true, opacity: 0.9, depthWrite: false }));
splPts.frustumCulled = false; scene.add(splPts);
let splNext = 0, splDirty = false;
function emitSplash(x, z, n, power = 1) {
  for (let k = 0; k < n; k++) {
    const i = splNext; splNext = (splNext + 1) % SPL_N;
    const a = rand() * 6.28, r = rand() * 0.45, h = (0.5 + rand() * 1.5) * power;
    splPos[i * 3] = x + Math.cos(a) * r; splPos[i * 3 + 1] = WATER_Y + 0.05; splPos[i * 3 + 2] = z + Math.sin(a) * r;
    splV[i * 3] = Math.cos(a) * h * 0.8; splV[i * 3 + 1] = (1.4 + rand() * 2.6) * power; splV[i * 3 + 2] = Math.sin(a) * h * 0.8;
    splLife[i] = 1.5;
  }
}
const ripples = Array.from({ length: 10 }, () => {
  const m = new THREE.Mesh(new THREE.RingGeometry(0.86, 1, 40), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, toneMapped: false }));
  m.rotation.x = -Math.PI / 2; m.visible = false; scene.add(m); return { m, t: 9, s: 1 };
});
let ripNext = 0;
function ripple(x, z, s = 1) { const r = ripples[ripNext]; ripNext = (ripNext + 1) % ripples.length; r.t = 0; r.s = s; r.m.position.set(x, WATER_Y + 0.015, z); r.m.visible = true; }
function updateSplash(dt) {
  let any = false;
  for (let i = 0; i < SPL_N; i++) {
    if (splLife[i] <= 0) continue;
    any = true; splLife[i] -= dt; splV[i * 3 + 1] -= 9.8 * dt;
    splPos[i * 3] += splV[i * 3] * dt; splPos[i * 3 + 1] += splV[i * 3 + 1] * dt; splPos[i * 3 + 2] += splV[i * 3 + 2] * dt;
    if (splPos[i * 3 + 1] < WATER_Y || splLife[i] <= 0) { splLife[i] = 0; splPos[i * 3 + 1] = -999; }
  }
  if (any || splDirty) { splGeo.attributes.position.needsUpdate = true; splDirty = any; }
  for (const r of ripples) {
    if (!r.m.visible) continue;
    r.t += dt; const k = r.t / 1.6;
    if (k >= 1) { r.m.visible = false; continue; }
    r.m.scale.setScalar((0.25 + k * 1.6) * r.s); r.m.material.opacity = 0.5 * (1 - k);
  }
}
function bigSplash() {
  emitSplash(player.pos.x, player.pos.z, 55, 1.35); ripple(player.pos.x, player.pos.z, 1.8); player.slapT = 0.45;
}

/* =========================================================================
   Recepción, elevador, co-work y concierge
   ========================================================================= */
/* =========================================================================
   Recepción, pisos y elevador: por dónde se camina y dónde va la cámara
   ========================================================================= */
const LOBBY_R = [LOBBY.x0 + 0.12, LOBBY.z0 + 0.1, LOBBY.x1 - 0.12, LOBBY.z1 - 0.1];
const CAB_R = [CAB.x0, CAB.z0, CAB.x1, CAB.z1];
const HALL_R = [HALL.x0 + 0.1, HALL.z0 + 0.1, HALL.x1 - 0.1, HALL.z1 - 0.1];
const COWORK_R = [COWORK.x0 + 0.12, COWORK.z0 + 0.1, COWORK.x1 - 0.12, COWORK.z1 - 0.12];
// Zonas caminables dentro del bloque principal: el jugador (un círculo) debe caber completo en alguna.
// Los rectángulos de las puertas se traslapan con los cuartos para pasar de uno a otro sin atorarse.
const WALK = {
  0: [LOBBY_R, [-1.25, LOBBY.z1 - 1.3, 1.25, LOBBY.z1 + 1.8], [-1.25, LOBBY.z0 - 2.2, 1.25, LOBBY.z0 + 1.3], CAB_R,
    [CAB.x1 - 1.0, ELEV.z - 0.75, LOBBY.x0 + 1.5, ELEV.z + 0.75],
    [HALL_R[0], HALL_R[1], LOBBY.x0 + 1.5, HALL_R[3]], [LOBBY.x1 - 1.5, HALL_R[1], HALL_R[2], HALL_R[3]]],
};
for (const l of [2, 3, 4, 5]) WALK[l] = [HALL_R, CAB_R, [ELEVN.x - 0.75, HALL.z1 - 1.5, ELEVN.x + 0.75, CAB.z0 + 1.4]];
WALK[4].push(COWORK_R, [CW_DOOR.x - 0.75, HALL.z1 - 1.5, CW_DOOR.x + 0.75, COWORK.z0 + 1.5]);
// sótano (nivel −1): estacionamiento, rampa y elevador
const BASE_R = [BASE.x0 + 0.15, BASE.z0 + 0.15, BASE.x1 - 0.15, BASE.z1 - 0.15];
WALK[-1] = [BASE_R, [RAMP.x0 + 0.02, RAMP.z0 - 0.3, RAMP.x1 - 0.02, BASE.z0 + 1.6], CAB_R, [ELEVN.x - 0.75, CAB.z0 - 1.5, ELEVN.x + 0.75, CAB.z0 + 1.4]];
// nivel 3: pasillo, pasarela, escalera y terraza con jacuzzi del ala oriente
const CORR_R = [CORR.x0 + 0.08, HALL.z1 - 1.3, CORR.x1 - 0.08, BZ + 0.3];
const TERR_R = [TERR.x0 + 0.1, TERR.z0 + 0.05, TERR.x1 - 0.05, TERR.z1 - 0.05];
WALK[3].push(CORR_R, [CORR.x0 + 0.08, BZ - 0.6, CORR.x1 - 0.08, STAIR.z1 + 0.95], [CORR.x0 + 0.08, STAIR.z1 - 0.2, 12.5, 27.45], TERR_R);
collUp.boxes.push([JAC.x - 1.5, JAC.z - 1.5, JAC.x + 1.5, JAC.z + 1.5], [9.35, 27.7, 10.25, 36.9], [9.6, 36.65, 19.6, 37.55],
  [13.2, 33.2, 14.0, 35.2], [15.8, 33.2, 16.6, 35.2], [16.5, 27.95, 18.7, 28.85]);
collUp.circles.push([12, 31.4, 0.3], [23.4, 31.4, 0.3]);
function inWalk(list, x, z, r) { for (const q of list) if (x > q[0] + r && x < q[2] - r && z > q[1] + r && z < q[3] - r) return true; return false; }
const ROOMS = { 0: [[CAB_R, CAB_H], [LOBBY_R, LOBBY.h], [WALK[0][5], HALL_H], [WALK[0][6], HALL_H]], 4: [[CAB_R, CAB_H], [COWORK_R, 3.2], [HALL_R, HALL_H]] };
for (const l of [2, 3, 5]) ROOMS[l] = [[CAB_R, CAB_H], [HALL_R, HALL_H]];
ROOMS[3].push([CORR_R, HALL_H]); ROOMS[-1] = [[CAB_R, CAB_H], [BASE_R, BASE_H]];
const rectDist = (q, x, z) => Math.hypot(Math.max(q[0] - x, 0, x - q[2]), Math.max(q[1] - z, 0, z - q[3]));
const inRect = (q, p) => p.x > q[0] && p.x < q[2] && p.z > q[1] && p.z < q[3];
function roomOf(p) {
  if (cart.occupied) return null;
  const l = player.level;
  if (l === 0 && !(p.x > FOOT[0] && p.x < FOOT[2] && p.z > FOOT[1] && p.z < FOOT[3])) return null;
  if (l === -1 && p.z < BASE.z0 + 0.3) return null;   // en la rampa: al aire libre
  if (l === 3 && p.z > BZ - 0.25) return null;        // en la pasarela y la terraza
  let best = ROOMS[l][0], bd = 1e9;
  for (const r of ROOMS[l]) { const d = rectDist(r[0], p.x, p.z); if (d < bd) { bd = d; best = r; } }
  const [q, h] = best, y0 = floorY(l);
  return [q[0] + 0.2, y0 + 0.35, q[1] + 0.2, q[2] - 0.2, y0 + h - 0.2, q[3] - 0.2];
}
function groundAt(x, z) {
  if (player.level === -1) return z < BASE.z0 ? rampY(z) : BASE_Y;
  if (player.level === 3 && z > BZ - 0.3) return terraceY(z);
  if (player.level !== 0) return floorY(player.level);
  const a = accessY(x, z); if (a !== null) return a;
  if (Math.hypot(x - HELIPAD.x, z - HELIPAD.z) < 7.2) return PAD_Y;
  if (inPool(x, z, -0.15)) return POOL_FLOOR;
  return heightAt(x, z);
}
const inCab = (p) => inRect(CAB_R, p);

/* ---------- Elevador: se entra a la cabina y se elige el piso ---------- */
let busy = false, ride = null, paused = false;
const fadeEl = $('#fade');
const elevPanel = $('#elevPanel');
$('#elevBtns').innerHTML = [...ELEV_L].reverse().map((l) => `<button data-l="${l}"><b>${FLOOR_NAME[l]}</b><span>${FLOOR_SUB[l]}</span></button>`).join('');
elevPanel.querySelectorAll('[data-l]').forEach((b) => b.addEventListener('click', () => rideTo(+b.dataset.l)));
function updateElevPanel(showL) {
  const cur = showL ?? player.level;
  $('#elevNow').textContent = FLOOR_NAME[cur];
  $('#elevSub').textContent = ride ? (ELEV_L.indexOf(ride.to) > ELEV_L.indexOf(ride.from) ? 'Subiendo…' : 'Bajando…') : FLOOR_SUB[cur];
  elevPanel.querySelectorAll('[data-l]').forEach((b) => {
    const l = +b.dataset.l;
    b.classList.toggle('on', !ride && l === player.level); b.classList.toggle('dest', !!ride && l === ride.to); b.disabled = !!ride;
  });
}
function enterCab() {
  player.pos.set((CAB.x0 + CAB.x1) / 2 - 0.15, floorY(player.level), (CAB.z0 + CAB.z1) / 2 + 0.2);
  player.yaw = player.level === 0 ? Math.PI / 2 : Math.PI; player.speed = 0;
  camState.yaw = player.yaw + Math.PI; camState.pitch = 0.3;
  hero.root.position.copy(player.pos); hero.root.rotation.y = player.yaw;
  updateElevPanel();
}
function rideTo(l) {
  if (ride || busy || l === player.level || !inCab(player.pos) || mode !== 'play') return;
  ride = { from: player.level, to: l, t: 0, moved: false };
  ride.travel = 1.1 + 0.45 * Math.abs(ELEV_L.indexOf(l) - ELEV_L.indexOf(player.level));
  busy = true; keys.clear(); player.speed = 0; input.x = input.y = 0;
  updateElevPanel();
}
function updateRide(dt) {
  if (!ride) return;
  const r = ride; r.t += dt;
  const tm = r.t - 0.75;
  if (tm > 0 && tm < r.travel) {
    const k = tm / r.travel, lab = ELEV_L[Math.round(lerp(ELEV_L.indexOf(r.from), ELEV_L.indexOf(r.to), smooth(0, 1, k)))];
    if (cabShow.userData.label !== FLOOR_NAME[lab]) { setCabLabel(lab); updateElevPanel(lab); }
    camera.position.y += Math.sin(r.t * 38) * 0.003;
    if (!r.moved && k >= 0.5) {
      r.moved = true;
      const dy = floorY(r.to) - floorY(r.from);
      player.level = r.to; collSet = collFor(r.to);
      player.pos.y += dy; hero.root.position.y += dy; camera.position.y += dy; camLook.y += dy;
      cabG.position.y = floorY(r.to);
    }
  }
  if (r.t > 0.75 + r.travel + 0.7) {
    ride = null; busy = false; setCabLabel(r.to); updateElevPanel();
    const t = r.to === 0 ? ['Recepción', 'Concierge 24/7'] : r.to === -1 ? ['Estacionamiento', 'Sótano'] : r.to === 3 ? ['Nivel 3', 'Pasillo a la terraza con jacuzzi'] : r.to === 5 ? ['Penthouses', 'Nivel 5'] : [`Nivel ${r.to}`, r.to === 4 ? 'Co-work · Torre B' : 'Departamentos'];
    showBanner(t[0], t[1]);
    if (r.to === 4) complete('cowork');
  }
}
function updateCab(dt) {
  const P = player.pos, l = player.level, here = mode === 'play' && !cart.occupied;
  const inside = here && inCab(P);
  const out = l === 0 ? [CAB.x1 + 0.7, ELEV.z] : [ELEVN.x, CAB.z0 - 0.7];
  let wantE = 0, wantN = 0;
  if (ride) { if (ride.t > 0.75 + ride.travel) { if (l === 0) wantE = 1; else wantN = 1; } }
  else if (inside || (here && Math.hypot(P.x - out[0], P.z - out[1]) < 2.4)) { if (l === 0) wantE = 1; else wantN = 1; }
  cabDoors.openE = clamp(cabDoors.openE + (wantE ? 1 : -1) * dt * 1.6, 0, 1);
  cabDoors.openN = clamp(cabDoors.openN + (wantN ? 1 : -1) * dt * 1.6, 0, 1);
  const e = smooth(0, 1, cabDoors.openE), n = smooth(0, 1, cabDoors.openN);
  cabDoors.E.forEach((m, i) => { m.position.z = ELEV.z + (i ? 1 : -1) * (0.4 + e * 0.76); });
  cabDoors.N.forEach((m, i) => { m.position.x = ELEVN.x + (i ? 1 : -1) * (0.4 + n * 0.76); });
  const show = inside && !modalOpen && !depaOpen;
  if (show === elevPanel.classList.contains('hidden')) { elevPanel.classList.toggle('hidden', !show); if (show) updateElevPanel(); }
}

/* ---------- Puertas de los departamentos: se abren y llevan al depa en 3D ---------- */
let depaOpen = null, doorBusy = false;
const depaView = $('#depaView'), dvFrame = $('#dvFrame');
function openDoor(d) {
  if (doorBusy) return;
  if (d.u.type === 'ph') { openUnit(d.u); toast('Penthouse', 'Aún no hay recorrido interior: pide información'); return; }
  d.want = 1; doorBusy = true; busy = true; keys.clear(); player.speed = 0;
  setTimeout(() => { busy = false; doorBusy = false; openDepa(d); }, 600);
}
function openDepa(d) {
  const u = d.u;
  $('#dvKicker').textContent = `${unitSub(u)} · ${STATUS_LABEL[u.status]}${u.status === 'disponible' && u.price ? ' · ' + fmtMXN(u.price) : ''}`;
  $('#dvTitle').textContent = unitTitle(u);
  $('#dvWa').href = unitWa(u);
  dvFrame.src = `interiores.html?m=depa&u=${encodeURIComponent(u.id)}&v=recorrer&embed=1`;
  depaView.classList.remove('hidden'); depaOpen = d; paused = true; keys.clear();
  dvFrame.addEventListener('load', () => {
    const w = dvFrame.contentWindow; if (!w || !depaOpen) return;
    w.focus(); w.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeDepa(); });
  }, { once: true });
  complete('puerta'); if (u.status === 'disponible') complete('depa');
}
function closeDepa() {
  if (!depaOpen) return;
  const d = depaOpen; depaOpen = null; paused = false;
  depaView.classList.add('hidden'); dvFrame.src = 'about:blank';
  d.want = 0; clock.getDelta(); keys.clear(); canvas.focus?.();
}
$('#dvClose').addEventListener('click', closeDepa);

/* =========================================================================
   Helicóptero: vuelo libre sobre el complejo y modo cámara con foto Full HD
   ========================================================================= */
const HELIPAD = { x: -20, z: 70 };
const PAD_Y = Math.max(...[[0, 0], [6, 0], [-6, 0], [0, 6], [0, -6]].map(([dx, dz]) => groundY(HELIPAD.x + dx, HELIPAD.z + dz))) + 0.3;
const heli = {
  pos: new V3(HELIPAD.x, PAD_Y, HELIPAD.z), yaw: Math.atan2(-HELIPAD.x, BZ - HELIPAD.z), vel: new V3(), vy: 0, spool: 0, state: 'parked',
  cam: false, look: { yaw: 0, pitch: -0.3 }, zoom: 1, tiltX: 0, tiltZ: 0, lastDrag: 0, up: false, down: false, cy: 0, cp: 0.3, cd: 18,
};
const heliG = new THREE.Group(), heliBody = new THREE.Group(), rotor = new THREE.Group(), tailRotor = new THREE.Group();
heliG.add(heliBody); scene.add(heliG);
let rotorDisc = null;
{
  const green = std(0x2f6a49, 0.4, { metalness: 0.1 }), gold = std(0xc9a86a, 0.35, { metalness: 0.7 }), dark = std(0x1b1d1c, 0.5, { metalness: 0.3 });
  const glass = std(0x1d2a30, 0.05, { metalness: 0.7, transparent: true, opacity: 0.8 });
  const B = heliBody, add = (m) => { m.castShadow = true; B.add(m); return m; };
  const body = add(new THREE.Mesh(new THREE.SphereGeometry(1, 28, 18), green)); body.scale.set(1.22, 1.1, 2.25); body.position.set(0, 1.6, 0.15);
  const can = add(new THREE.Mesh(new THREE.SphereGeometry(1, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.42), glass));
  can.rotation.x = Math.PI / 2 - 0.35; can.scale.set(1.16, 1.0, 1.1); can.position.set(0, 1.85, 1.15);
  const ring = add(new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.13, 36, 1, true), gold)); ring.scale.set(1.235, 1, 2.27); ring.position.set(0, 1.28, 0.15);
  const boom = add(new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.3, 4.6, 14), green)); boom.rotation.x = Math.PI / 2; boom.position.set(0, 1.95, -3.75);
  const fin = add(new THREE.Mesh(new THREE.BoxGeometry(0.09, 1.35, 0.85), green)); fin.position.set(0, 2.5, -5.85); fin.rotation.x = -0.35;
  add(new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.06, 0.5), green)).position.set(0, 2.0, -5.1);
  add(new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.55, 10), dark)).position.set(0, 2.92, 0.1);
  add(new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.32, 1.4), green)).position.set(0, 2.62, -0.35);
  for (const s of [-1, 1]) {
    const skid = add(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 3.9, 8), dark)); skid.rotation.x = Math.PI / 2; skid.position.set(s * 1.05, 0.08, 0.2);
    const tip = add(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.45, 8), dark)); tip.position.set(s * 1.05, 0.22, 2.25); tip.rotation.x = 0.9;
    for (const z of [-0.75, 1.05]) { const st = add(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.85, 8), dark)); st.position.set(s * 0.86, 0.48, z); st.rotation.z = s * 0.45; }
    const logo = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.52), basic(logoTex)); logo.position.set(s * 1.215, 1.68, -0.35); logo.rotation.y = s * Math.PI / 2; B.add(logo);
  }
  rotor.position.set(0, 3.22, 0.1); B.add(rotor);
  add(new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.14, 12), dark)).position.set(0, 3.22, 0.1);
  for (let i = 0; i < 4; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.045, 5.3), dark); b.position.z = 2.75; const arm = new THREE.Group(); arm.rotation.y = (i * Math.PI) / 2; arm.add(b); b.castShadow = true; rotor.add(arm); }
  rotorDisc = new THREE.Mesh(new THREE.CircleGeometry(5.6, 40), new THREE.MeshBasicMaterial({ color: 0x111111, transparent: true, opacity: 0, depthWrite: false }));
  rotorDisc.rotation.x = -Math.PI / 2; rotorDisc.position.set(0, 3.2, 0.1); B.add(rotorDisc);
  tailRotor.position.set(0.16, 2.5, -5.95); B.add(tailRotor);
  for (let i = 0; i < 2; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.25, 0.13), dark); b.rotation.x = (i * Math.PI) / 2; tailRotor.add(b); }
  // helipuerto
  const pad = cyl(7.2, 7.4, 1.2, std(0x8d8b84, 0.9), HELIPAD.x, PAD_Y - 0.6, HELIPAD.z, scene, 48); pad.receiveShadow = true;
  const ht = textTex(512, 512, (g, w, h) => {
    g.clearRect(0, 0, w, h); g.fillStyle = '#9b9890'; g.beginPath(); g.arc(256, 256, 254, 0, 7); g.fill();
    g.strokeStyle = '#f4f0e6'; g.lineWidth = 14; g.beginPath(); g.arc(256, 256, 214, 0, 7); g.stroke();
    g.strokeStyle = '#c9a86a'; g.lineWidth = 6; g.beginPath(); g.arc(256, 256, 236, 0, 7); g.stroke();
    g.fillStyle = '#f4f0e6'; g.font = '700 250px Jost, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('H', 256, 268);
  });
  const hm = ipl(14.2, 14.2, std(0xffffff, 0.9, { map: ht, transparent: true, alphaTest: 0.4 }), HELIPAD.x, PAD_Y + 0.02, HELIPAD.z, -Math.PI / 2, 0, scene); hm.receiveShadow = true;
  hm.rotation.z = heli.yaw;
  // letrero
  const sg = new THREE.Group(); sg.position.set(HELIPAD.x + 8.6, groundY(HELIPAD.x + 8.6, HELIPAD.z - 2), HELIPAD.z - 2); sg.rotation.y = -0.6; scene.add(sg);
  box(0.1, 1.2, 0.1, M.woodDark, 0, 0.6, 0, sg); box(1.3, 0.6, 0.06, M.woodDark, 0, 1.3, 0, sg);
  ipl(1.2, 0.5, sign('VUELO', 'panorámico · Terra', 1.2, 0.5, '#e3c992', '#1e3a2a'), 0, 1.3, 0.035, 0, 0, sg);
  addCircle(sg.position.x, sg.position.z, 0.3);
}
function placeHeli(dt) {
  const H = heli;
  heliG.position.copy(H.pos); heliG.rotation.y = H.yaw;
  heliBody.rotation.x = H.tiltX; heliBody.rotation.z = H.tiltZ;
  rotor.rotation.y += dt * 30 * H.spool; tailRotor.rotation.x += dt * 50 * H.spool;
  rotorDisc.material.opacity = 0.13 * clamp((H.spool - 0.5) * 2, 0, 1);
}
const fwdOf = (yaw) => new V3(Math.sin(yaw), 0, Math.cos(yaw));
const rightOf = (yaw) => new V3(-Math.cos(yaw), 0, Math.sin(yaw));
function heliFloor(x, z) {
  if (x > FOOT[0] - 3 && x < FOOT[2] + 3 && z > FOOT[1] - 3 && z < FOOT[3] + 3) return BUILDING_H + 1.5;
  const g = groundY(x, z);
  return insideProperty(x, z, 0) ? g + 11 : g;
}
const landY = (x, z) => (Math.hypot(x - HELIPAD.x, z - HELIPAD.z) < 7 ? PAD_Y : groundY(x, z));
function heliClear(x, z) {
  // las aspas miden 5.6 m de radio: deja libre ese círculo (árboles, muros y casas)
  for (const [cx, cz, cr] of colliders.circles) if (Math.abs(x - cx) < cr + 6 && Math.abs(z - cz) < cr + 6 && Math.hypot(x - cx, z - cz) < cr + 6) return false;
  for (const [x0, z0, x1, z1] of colliders.boxes) if (x > x0 - 5.6 && x < x1 + 5.6 && z > z0 - 5.6 && z < z1 + 5.6) return false;
  return !inPool(x, z, 3);
}
function canLand(x, z) {
  if (inRampXZ(x, z, 3)) return false;
  if (Math.hypot(x - HELIPAD.x, z - HELIPAD.z) < 6) return true;
  return !insideProperty(x, z, 3) && !nearNeighbors(x, z, 2) && !inLot(x, z, 2) && x > WORLD.x0 + 8 && x < WORLD.x1 - 8 && z > WORLD.z0 + 8 && z < WORLD.z1 - 8 && heliClear(x, z);
}
function boardHeli() {
  if (mode !== 'play' || busy || modalOpen || heli.state !== 'parked') return;
  if (cart.occupied) exitCart();
  if (player.sit) standUp();
  if (player.level !== 0) { player.level = 0; collSet = colliders; }
  mode = 'heli'; heli.state = 'spin'; heli.vel.set(0, 0, 0); heli.vy = 0; heli.cam = false; heli.climb = 0;
  heli.cy = heli.yaw + Math.PI; heli.cp = 0.3; heli.cd = 18;
  hero.root.visible = false; action = null; promptEl.classList.add('hidden'); keys.clear();
  document.body.classList.add('heli-mode'); $('#heliHud').classList.remove('hidden');
  complete('heli');
  toast('Helicóptero Terra', isTouch ? 'Joystick para volar · ▲ ▼ para la altura' : 'W S avanzar · A D girar · Espacio y Shift altura');
}
function heliLand(toPad) {
  if (heli.state !== 'fly') return;
  if (heli.cam) exitCam();
  if (toPad) { heli.state = 'auto'; toast('Volviendo al helipuerto', 'Aterrizaje automático'); return; }
  if (canLand(heli.pos.x, heli.pos.z)) { heli.state = 'land'; toast('Aterrizando', 'Espera a que se detengan las aspas'); }
  else toast('Aquí no se puede aterrizar', 'Busca un claro en el campo o vuelve al helipuerto');
}
function finishLanding() {
  const H = heli;
  H.state = 'parked'; H.spool = 0; H.vel.set(0, 0, 0); H.vy = 0; H.tiltX = H.tiltZ = 0;
  mode = 'play'; hero.root.visible = true; resetPose();
  let p = H.pos.clone().addScaledVector(rightOf(H.yaw), -3.3);
  for (const s of [-3.3, 3.3, -4.6, 4.6]) { const q = H.pos.clone().addScaledVector(rightOf(H.yaw), s); if (!blocked(q.x, q.z, 0.35)) { p = q; break; } }
  player.pos.set(p.x, landY(p.x, p.z), p.z); player.yaw = H.yaw; player.vy = 0; player.speed = 0;
  hero.root.position.copy(player.pos); hero.root.rotation.y = player.yaw;
  camState.yaw = Math.atan2(camera.position.x - player.pos.x, camera.position.z - player.pos.z); camState.pitch = 0.3; camState.targetDist = 8;
  document.body.classList.remove('heli-mode'); $('#heliHud').classList.add('hidden');
}
const _tv = new V3();
function updateHeli(dt) {
  const H = heli;
  readInput();
  const up = keys.has('Space') || H.up, down = keys.has('ShiftLeft') || keys.has('ShiftRight') || keys.has('KeyQ') || H.down;
  if (H.state === 'spin') { H.spool = Math.min(1, H.spool + dt / 1.6); if (H.spool >= 1) { H.state = 'fly'; H.vy = 5; H.climb = 2.6; } }
  if (H.state === 'stop') { H.spool = Math.max(0, H.spool - dt / 1.5); if (H.spool <= 0) { finishLanding(); return; } }
  if (H.state === 'fly' || H.state === 'land' || H.state === 'auto') {
    let yawRate = 0, vyT = 0;
    if (H.state === 'land') {
      _tv.set(0, 0, 0); vyT = -clamp((H.pos.y - landY(H.pos.x, H.pos.z)) * 0.7, 2.2, 18);
    } else if (H.state === 'auto') {
      const dx = HELIPAD.x - H.pos.x, dz = HELIPAD.z - H.pos.z, d = Math.hypot(dx, dz);
      if (d > 4) H.yaw = angLerp(H.yaw, Math.atan2(dx, dz), 1 - Math.exp(-dt * 2));
      const sp = Math.min(26, d * 0.7); _tv.set(d > 0.01 ? (dx / d) * sp : 0, 0, d > 0.01 ? (dz / d) * sp : 0);
      vyT = H.pos.y < 32 && d > 40 ? 5 : 0;
      if (d < 1.2 && H.vel.length() < 1.2) H.state = 'land';
    } else if (H.cam) {
      const sp = 14 / H.zoom, f = fwdOf(H.look.yaw), r = rightOf(H.look.yaw);
      _tv.copy(f).multiplyScalar(input.y * sp).addScaledVector(r, input.x * sp);
      vyT = ((up ? 1 : 0) - (down ? 1 : 0)) * 7 / Math.sqrt(H.zoom);
    } else {
      yawRate = -input.x * 1.25;
      _tv.copy(fwdOf(H.yaw)).multiplyScalar(input.y * 28);
      vyT = ((up ? 1 : 0) - (down ? 1 : 0)) * 10;
      if (H.climb > 0) { H.climb -= dt; if (!down) vyT = Math.max(vyT, 9); }
    }
    H.yaw += yawRate * dt;
    H.vel.lerp(_tv, 1 - Math.exp(-dt * (H.cam ? 3 : 1.6)));
    H.vy = lerp(H.vy, vyT, 1 - Math.exp(-dt * 3));
    H.pos.addScaledVector(H.vel, dt); H.pos.y += H.vy * dt;
    H.pos.x = clamp(H.pos.x, -300, 300); H.pos.z = clamp(H.pos.z, -240, 380);
    if (H.state === 'land') {
      const ly = landY(H.pos.x, H.pos.z);
      if (H.pos.y <= ly) { H.pos.y = ly; H.state = 'stop'; }
    } else {
      const fl = heliFloor(H.pos.x, H.pos.z) + 2.2;
      if (H.pos.y < fl) { H.pos.y = lerp(H.pos.y, fl, 1 - Math.exp(-dt * 4)); H.vy = Math.max(H.vy, 0); }
      H.pos.y = Math.min(H.pos.y, 190);
    }
    const fs = H.vel.dot(fwdOf(H.yaw)), ss = H.vel.dot(rightOf(H.yaw));
    H.tiltX = lerp(H.tiltX, (fs / 28) * 0.22, 1 - Math.exp(-dt * 3));
    H.tiltZ = lerp(H.tiltZ, -yawRate * 0.1 - (ss / 14) * 0.18, 1 - Math.exp(-dt * 3));
  }
  player.pos.set(H.pos.x, groundY(H.pos.x, H.pos.z), H.pos.z); player.yaw = H.yaw;
  // HUD
  const alt = Math.max(0, H.pos.y - landY(H.pos.x, H.pos.z));
  $('#hAlt').textContent = `${Math.round(alt)} m de altura`;
  $('#hInfo').textContent = H.state === 'spin' ? 'Encendiendo rotor…' : H.state === 'land' || H.state === 'stop' ? 'Aterrizando…' : H.state === 'auto' ? 'Volviendo al helipuerto…' : `${Math.round(H.vel.length() * 3.6)} km/h`;
  if (H.cam) return;
  if (performance.now() - H.lastDrag > 1600) H.cy = angLerp(H.cy, H.yaw + Math.PI, 1 - Math.exp(-dt * 1.5));
  const off = new V3(Math.sin(H.cy) * Math.cos(H.cp), Math.sin(H.cp), Math.cos(H.cy) * Math.cos(H.cp));
  const tgt = H.pos.clone().add(new V3(0, 2, 0)), want = tgt.clone().addScaledVector(off, H.cd);
  want.y = Math.max(want.y, groundY(want.x, want.z) + 1.5);
  camera.position.lerp(want, 1 - Math.exp(-dt * 5)); camLook.lerp(tgt, 1 - Math.exp(-dt * 10)); camera.lookAt(camLook);
}
const _hf = new V3();
function heliFocus() {
  const H = heli;
  if (H.cam) {
    const L = H.look, dy = Math.sin(L.pitch);
    const t = dy < -0.05 ? Math.min(450, (H.pos.y + 1.4) / -dy) : 120;
    return _hf.set(H.pos.x + Math.sin(L.yaw) * Math.cos(L.pitch) * t, 0, H.pos.z + Math.cos(L.yaw) * Math.cos(L.pitch) * t);
  }
  return H.pos.y - groundY(H.pos.x, H.pos.z) < 25 ? _hf.copy(H.pos) : _hf.set(H.pos.x, 0, H.pos.z);
}

/* ---------- Modo cámara: encuadre 16:9, zoom y foto Full HD ---------- */
const BASE_FOV = 58;
const camTouches = new Map();
let camRect = { x: 0, y: 0, w: 1, h: 1 }, shots = 0;
function layoutCam() {
  const W = innerWidth, Hh = innerHeight, top = isTouch ? 58 : 70, bot = isTouch ? (Hh > W ? 330 : 96) : 150;
  const w = Math.max(160, Math.min(W - 24, ((Hh - top - bot) * 16) / 9)), h = (w * 9) / 16;
  camRect = { x: (W - w) / 2, y: top + (Hh - top - bot - h) / 2, w, h };
  Object.assign($('#camFrame').style, { left: `${camRect.x}px`, top: `${camRect.y}px`, width: `${w}px`, height: `${h}px` });
}
function setZoom(z) { heli.zoom = clamp(z, 1, 8); $('#camZoom').value = heli.zoom; }
function enterCam() {
  if (heli.state !== 'fly' || heli.cam) return;
  heli.cam = true; heli.look.yaw = heli.yaw; heli.look.pitch = -0.28; setZoom(1); heliG.visible = false;
  document.body.classList.add('cam-mode'); $('#heliHud').classList.add('hidden'); $('#camHud').classList.remove('hidden');
  layoutCam();
}
function exitCam() {
  if (!heli.cam) return;
  heli.cam = false; heliG.visible = true;
  camera.fov = BASE_FOV; camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  heli.cy = heli.look.yaw + Math.PI;
  document.body.classList.remove('cam-mode'); $('#camHud').classList.add('hidden'); $('#heliHud').classList.remove('hidden');
}
function updateCamMode() {
  const H = heli, L = H.look;
  const dir = new V3(Math.sin(L.yaw) * Math.cos(L.pitch), Math.sin(L.pitch), Math.cos(L.yaw) * Math.cos(L.pitch));
  camera.position.copy(H.pos).add(new V3(0, 1.4, 0));
  camera.lookAt(camLook.copy(camera.position).add(dir));
  camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(BASE_FOV / 2)) / H.zoom));
  camera.aspect = 16 / 9; camera.updateProjectionMatrix();
  $('#camInfo').textContent = `${H.zoom.toFixed(1)}×  ·  ${Math.round(H.pos.y - landY(H.pos.x, H.pos.z))} m`;
}
const _cc = new THREE.Color();
function renderView() {
  if (mode === 'heli' && heli.cam) {
    const f = camRect, y = innerHeight - f.y - f.h, ca = renderer.getClearAlpha();
    renderer.getClearColor(_cc);
    renderer.setScissorTest(false); renderer.setClearColor(0x050706, 1); renderer.clear();
    renderer.setViewport(f.x, y, f.w, f.h); renderer.setScissor(f.x, y, f.w, f.h); renderer.setScissorTest(true);
    renderer.render(scene, camera);
    renderer.setScissorTest(false); renderer.setViewport(0, 0, innerWidth, innerHeight); renderer.setClearColor(_cc, ca);
  } else renderer.render(scene, camera);
}
async function shootFullHD() {
  if (!heli.cam || modalOpen) return;
  const pr = renderer.getPixelRatio();
  renderer.setPixelRatio(1); renderer.setSize(1920, 1080, false);
  renderer.setScissorTest(false); renderer.setViewport(0, 0, 1920, 1080);
  camera.aspect = 16 / 9; camera.updateProjectionMatrix();
  renderer.render(scene, camera);
  const url = renderer.domElement.toDataURL('image/jpeg', 0.92);
  renderer.setPixelRatio(pr); renderer.setSize(innerWidth, innerHeight, false);
  const fl = $('#flash'); fl.classList.remove('on'); void fl.offsetWidth; fl.classList.add('on');
  shots++; complete('foto');
  let href = url;
  try { href = URL.createObjectURL(await (await fetch(url)).blob()); } catch (e) { /* se usa el data URL */ }
  openAerial(href);
}
/* Indicación del cliente: en la vista desde el helicóptero y en la toma aérea se muestra el render aéreo oficial
   de Terra (el más parecido al encuadre) en lugar de la imagen del modelo 3D; la toma 3D queda como opción secundaria. */
const AERIALS = [
  { img: 'assets/aerea-1-hd.jpg', name: 'Vista aérea desde el golf', file: 'terra-golf-living-render-aereo-golf.jpg', eye: new V3(2, 42, 82) },
  { img: 'assets/aerea-2-hd.jpg', name: 'Vista aérea del conjunto', file: 'terra-golf-living-render-aereo.jpg', eye: new V3(-6, 62, 118) },
];
function nearestAerial() {
  const p = mode === 'heli' ? (heli.cam ? heli.pos : camera.position) : camera.position;
  return AERIALS.reduce((a, b) => (p.distanceTo(a.eye) <= p.distanceTo(b.eye) ? a : b));
}
function openAerial(shot = null) {
  const a = nearestAerial();
  openModal(`<div class="shot"><img class="shot-main" src="${a.img}" alt="Render aéreo oficial de Terra Golf Living"><div class="shot-side">
    <p class="kicker">Render aéreo oficial</p><h3>${a.name}</h3>
    <p>Así se ve Terra desde el aire en el render oficial del desarrollador${shot ? ', el más parecido a tu encuadre' : ''}.</p>
    <div class="shot-actions"><a class="btn btn-gold btn-sm" href="${a.img}" download="${a.file}">Descargar render aéreo</a>
    ${shot ? `<a class="btn btn-ghost btn-sm" href="${shot}" download="terra-golf-living-toma-3d-${shots}.jpg">Descargar mi toma 3D</a>` : ''}
    <button class="btn btn-ghost btn-sm" data-close>${shot ? 'Seguir tomando fotos' : 'Seguir volando'}</button></div>
    ${shot ? `<p class="shot-label">Tu toma del recorrido 3D</p><img class="shot-thumb" src="${shot}" alt="Toma aérea del recorrido 3D">` : ''}
    <p class="render-note">Imagen ilustrativa; puede no coincidir completamente con la construcción final.</p></div></div>`);
}
{
  const hold = (el, on, off) => {
    el.addEventListener('pointerdown', (e) => { e.preventDefault(); el.setPointerCapture(e.pointerId); on(); });
    for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(ev, off);
    el.addEventListener('contextmenu', (e) => e.preventDefault());
  };
  hold($('#hUp'), () => (heli.up = true), () => (heli.up = false));
  hold($('#hDown'), () => (heli.down = true), () => (heli.down = false));
  $('#hLand').addEventListener('click', () => heliLand(false));
  $('#hPad').addEventListener('click', () => heliLand(true));
  $('#hCamBtn').addEventListener('click', enterCam);
  $('#camExit').addEventListener('click', exitCam);
  $('#camShot').addEventListener('click', shootFullHD);
  $('#camZoom').addEventListener('input', (e) => setZoom(+e.target.value));
  $('#camIn').addEventListener('click', () => setZoom(heli.zoom * 1.3));
  $('#camOut').addEventListener('click', () => setZoom(heli.zoom / 1.3));
  $('#btnHeli').addEventListener('click', boardHeli);
  $('#hRender').addEventListener('click', () => openAerial());
  hold($('#cUp'), () => (heli.up = true), () => (heli.up = false));
  hold($('#cDown'), () => (heli.down = true), () => (heli.down = false));
  // pellizco para zoom en el modo cámara
  const touches = camTouches; let pinchD = 0;
  const tdist = () => { const [a, b] = [...touches.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); };
  canvas.addEventListener('pointerdown', (e) => { touches.set(e.pointerId, [e.clientX, e.clientY]); if (touches.size === 2) pinchD = tdist(); });
  canvas.addEventListener('pointermove', (e) => {
    if (!touches.has(e.pointerId)) return;
    touches.set(e.pointerId, [e.clientX, e.clientY]);
    if (touches.size === 2 && mode === 'heli' && heli.cam) { const d = tdist(); if (pinchD) setZoom(heli.zoom * (d / pinchD)); pinchD = d; }
  });
  const endT = (e) => { touches.delete(e.pointerId); pinchD = 0; };
  canvas.addEventListener('pointerup', endT); canvas.addEventListener('pointercancel', endT);
}

function sitAt(k) {
  player.sit = k; player.speed = 0; complete('cowork');
  toast('Wi-Fi 24/7', 'Ya estás conectado');
}
function enterJacuzzi() {
  player.sit = { jac: true }; player.speed = 0; complete('jacuzzi');
  toast('Jacuzzi con vista al golf', 'Terraza del ala oriente · nivel 3');
}
function standUp() {
  const k = player.sit; player.sit = null;
  if (k.jac) { player.pos.set(JAC.x, TERR.y, JAC.z - 2.1); player.yaw = 0; }
  else { player.pos.set(k.x, L4_Y, k.z - 1.55); player.yaw = Math.PI; }
  resetPose();
}
function updateSit() {
  if (Math.hypot(input.x, input.y) > 0.4) return standUp();
  const k = player.sit;
  if (k.jac) {   // sentado en el jacuzzi, mirando al campo de golf
    hero.root.position.set(JAC.x, TERR.y - 0.26, JAC.z + 0.25); hero.root.rotation.y = 0;
    hero.legL.rotation.set(-1.5, 0, 0.12); hero.legR.rotation.set(-1.5, 0, -0.12);
    hero.body.position.y = Math.sin(elapsed * 1.3) * 0.015; hero.body.rotation.x = -0.12;
    hero.armL.rotation.set(-0.1, 0, -1.35); hero.armR.rotation.set(-0.1, 0, 1.35);
    return;
  }
  hero.root.position.set(k.x, L4_Y - 0.43, k.z - 0.9); hero.root.rotation.y = 0;
  hero.legL.rotation.set(-1.5, 0, 0); hero.legR.rotation.set(-1.5, 0, 0);
  hero.body.position.y = 0; hero.body.rotation.x = 0;
  const t = elapsed * 14;
  hero.armL.rotation.set(-1.15 + Math.sin(t) * 0.05, 0, 0.05); hero.armR.rotation.set(-1.15 + Math.sin(t + 1.7) * 0.05, 0, -0.05);
}
function resetPose() {
  for (const l of [hero.legL, hero.legR, hero.armL, hero.armR]) l.rotation.set(0, 0, 0);
  hero.armL.rotation.z = -0.08; hero.armR.rotation.z = 0.08;
  hero.body.rotation.set(0, 0, 0); hero.body.position.y = 0;
}
let npcWaved = false, npcWaveT = 0, terrSeen = false;
function updateInterior(dt) {
  const P = player.pos;
  lobbyG.visible = mode !== 'dispo' && player.level === 0 && Math.hypot(P.x, P.z - (LOBBY.z0 + LOBBY.z1) / 2) < 70;
  coworkG.visible = player.level === 4 && mode !== 'dispo';
  for (const l of FLOORS) floorG[l].visible = mode !== 'dispo' && (l === 0 ? lobbyG.visible : player.level === l);
  cabG.visible = mode !== 'dispo' && mode !== 'heli' && (player.level !== 0 || lobbyG.visible);
  baseG.visible = mode !== 'dispo' && (player.level === -1 || camera.position.distanceTo(RAMP_C) < 50);
  if (player.level === 3 && !terrSeen && inRect(TERR_R, P)) { terrSeen = true; showBanner('Terraza con jacuzzi', 'Vista al campo de golf'); }
  const indoors = mode === 'play' && player.level !== 0 && !!roomOf(P);
  if ((nucleo.material[0] === HIDE) !== indoors) { nucleo.material[0] = indoors ? HIDE : nucleoSides[0]; nucleo.material[1] = indoors ? HIDE : nucleoSides[1]; }
  if (!ride) cabG.position.y = floorY(player.level);
  updateCab(dt);
  for (const d of unitDoors) { d.open = clamp(d.open + (d.want ? 1 : -1) * dt * 2.2, 0, 1); d.pivot.rotation.y = -1.35 * smooth(0, 1, d.open); }
  const mv = mode !== 'dispo' && mode !== 'heli' && player.level === 0;
  for (const m of markers) m.group.visible = mv;
  for (const d of doors) {
    const near = !cart.occupied && mode === 'play' && player.level === d.level && Math.hypot(P.x - d.x, P.z - d.z) < (d.kind === 'elev' ? 2.2 : 3.4);
    d.open = clamp(d.open + (near ? 1 : -1) * dt * 2.4, 0, 1);
    const o = smooth(0, 1, d.open);
    if (d.kind === 'slide') { d.a.position.x = d.x - d.hw / 2 - o * (d.hw - 0.12); d.b.position.x = d.x + d.hw / 2 + o * (d.hw - 0.12); }
    else { d.a.position.z = d.z - 0.4 - o * 0.76; d.b.position.z = d.z + 0.4 + o * 0.76; }
  }
  routerLeds.color.setHex(Math.sin(elapsed * 9) > 0 ? 0x3dff8a : 0x0f5a2c);
  if (!lobbyG.visible) return;
  // concierge: respira, voltea a verte y saluda la primera vez que entras
  const c = concierge, inLobby = player.level === 0 && inRect(LOBBY_R, P);
  const dx = P.x - c.root.position.x, dz = P.z - c.root.position.z, dist = Math.hypot(dx, dz);
  let want = -Math.PI / 2;
  if (inLobby) want += clamp(angLerp(0, Math.atan2(dx, dz) + Math.PI / 2, 1), -0.75, 0.75);
  c.root.rotation.y = angLerp(c.root.rotation.y, want, 1 - Math.exp(-dt * 4));
  c.body.scale.y = 1 + Math.sin(elapsed * 1.7) * 0.006;
  if (inLobby && !npcWaved && dist < 9) { npcWaved = true; npcWaveT = 1.8; }
  if (npcWaveT > 0) {
    npcWaveT -= dt;
    c.armR.rotation.set(-0.2, 0, 2.7 + Math.sin(elapsed * 11) * 0.25);
    if (npcWaveT <= 0) c.armR.rotation.set(-0.3, 0, 0.08);
  }
  bubble.visible = inLobby && dist < 7.5 && !modalOpen;
}
const NPC_LINES = {
  hola: '¡Hola! Bienvenido a Terra Golf Living. Soy el concierge del edificio y estoy en la recepción las 24 horas, los 7 días de la semana.',
  renta: 'Si pones tu depa o tu villa en renta, yo me encargo de recibir a tus huéspedes y darles la bienvenida, aunque tú no estés en Mazatlán.',
  extra: 'Y si necesitas algo extra, aquí estoy a cualquier hora. Pasa a la recepción o avísame, y lo resolvemos.',
  cowork: 'Si necesitas trabajar, en el piso 4 de la Torre B hay un mini co-work con 3 escritorios y Wi-Fi 24/7. Toma el elevador que está frente a la recepción.',
  golf: 'El hoyo 1 sale del mismo terreno de Terra: cruza el jardín, toma el andador del ala oriente y al final está el paso al campo, con la salida del hoyo.',
};
const WA_CONCIERGE = waLink('Hola, vi en el recorrido 3D de Terra Golf Living que hay concierge 24/7 que recibe a los huéspedes si rento mi depa o villa. ¿Me pueden dar más detalles?');
let sayTimer = 0;
function say(k) {
  const el = modalCard.querySelector('#npcSay'); if (!el) return;
  const txt = NPC_LINES[k]; let i = 0; clearInterval(sayTimer); el.textContent = '';
  sayTimer = setInterval(() => { i += 2; el.textContent = txt.slice(0, i); if (i >= txt.length || !el.isConnected) clearInterval(sayTimer); }, 18);
}
function openConcierge() {
  complete('concierge');
  const opts = [['renta', 'Si rento mi depa o mi villa, ¿qué haces?'], ['extra', '¿Y si necesito algo extra?'], ['cowork', '¿Dónde puedo trabajar?'], ['golf', '¿Cómo llego al hoyo 1?']];
  openModal(`<div class="npc"><div class="npc-head"><div class="npc-avatar"><img src="assets/emblema.png" alt=""></div><div><p class="kicker">Recepción · 24/7</p><h3>Concierge de Terra</h3></div></div>
    <p class="npc-bubble" id="npcSay"></p>
    <div class="npc-opts">${opts.map(([k, t]) => `<button class="npc-opt" data-q="${k}">${t}</button>`).join('')}</div>
    <div class="npc-actions"><a class="btn btn-wa btn-sm" href="${WA_CONCIERGE}" target="_blank" rel="noopener">✆ Preguntar a un asesor</a><button class="btn btn-ghost btn-sm" data-close>Gracias</button></div>
    <p class="render-note">Servicio descrito de forma ilustrativa. Pide los detalles a tu asesor.</p></div>`);
  say('hola');
  modalCard.querySelectorAll('[data-q]').forEach((b) => b.addEventListener('click', () => { say(b.dataset.q); b.classList.add('asked'); }));
}

/* =========================================================================
   Stand de Terra: flyers dibujados en canvas (se ven y se descargan igual)
   ========================================================================= */
const dispUnits = UNITS.filter((u) => u.status === 'disponible');
const priceFrom = dispUnits.length ? `$${(Math.min(...dispUnits.map((u) => u.price)) / 1e6).toFixed(1).replace(/\.0$/, '')} millones MXN` : '';
const WA_NUM = WHATSAPP.replace(/^52(\d{3})(\d{3})(\d{4})$/, '+52 $1 $2 $3');
const FLYERS = [
  { id: 'departamentos', tab: 'Departamentos', img: 'assets/fachada.jpg', kicker: 'Departamentos', title: ['Vive junto al', 'campo de golf'],
    items: ['2 recámaras y 2 baños con terraza', 'Desarrollo boutique de 28 residencias', 'Alberca, jardines y área infantil'],
    band: priceFrom ? `Desde ${priceFrom} · ${dispUnits.length} disponibles` : 'Pide precios y disponibilidad' },
  { id: 'villas', tab: 'Villas', img: 'assets/int-villa-sala.jpg', kicker: 'Villas', title: ['Villas de', 'dos niveles'],
    items: ['Sala a doble altura', '3 recámaras y 3 baños', 'Alrededor del jardín central'], band: 'Pide precio y disponibilidad' },
  { id: 'amenidades', tab: 'Amenidades', img: 'assets/alberca.jpg', kicker: 'Amenidades y servicios', title: ['Todo a unos', 'pasos de casa'],
    items: ['Alberca de borde infinito con vista al golf', 'Recepción con concierge 24/7', 'Mini co-work con Wi-Fi 24/7', 'Terraza con jacuzzi y área infantil'], band: 'Agenda tu visita' },
];
const loadImg = (src) => new Promise((r) => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = src; });
let flyersReady = null;
function makeFlyers() {
  return flyersReady ||= (async () => {
    try { await Promise.all(['500 80px "Cormorant Garamond"', '300 33px Jost', '600 30px Jost'].map((f) => document.fonts.load(f))); } catch (e) { /* sin fuentes web */ }
    const logo = await loadImg('assets/logo-horizontal.png');
    for (const f of FLYERS) f.canvas = drawFlyer(f, await loadImg(f.img), logo);
    FLYERS.forEach((f, i) => {
      const c = document.createElement('canvas'); c.width = 270; c.height = 338; c.getContext('2d').drawImage(f.canvas, 0, 0, 270, 338);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
      const m = standFlyerMats[i]; if (m) { m.map = t; m.color.set(0xffffff); m.needsUpdate = true; }
    });
    return FLYERS;
  })();
}
function drawFlyer(f, img, logo) {
  const W = 1080, H = 1350, PH = 740, c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d'), ls = (v) => { if ('letterSpacing' in g) g.letterSpacing = v; };
  g.fillStyle = '#101712'; g.fillRect(0, 0, W, H);
  if (img) { const s = Math.max(W / img.width, PH / img.height), w = img.width * s, h = img.height * s; g.drawImage(img, (W - w) / 2, (PH - h) / 2, w, h); }
  let gr = g.createLinearGradient(0, 0, 0, 260); gr.addColorStop(0, 'rgba(8,12,9,.78)'); gr.addColorStop(1, 'rgba(8,12,9,0)'); g.fillStyle = gr; g.fillRect(0, 0, W, 260);
  gr = g.createLinearGradient(0, PH - 320, 0, PH); gr.addColorStop(0, 'rgba(16,23,18,0)'); gr.addColorStop(1, 'rgba(16,23,18,1)'); g.fillStyle = gr; g.fillRect(0, PH - 320, W, 321);
  if (logo) { const lw = 330; g.drawImage(logo, 64, 58, lw, (lw * logo.height) / logo.width); }
  g.textBaseline = 'alphabetic';
  g.fillStyle = '#c9a86a'; g.font = '500 26px Jost, sans-serif'; ls('8px'); g.fillText(f.kicker.toUpperCase(), 72, PH + 16); ls('0px');
  g.fillStyle = '#f4ede1'; g.font = '500 80px "Cormorant Garamond", Georgia, serif';
  f.title.forEach((t, i) => g.fillText(t, 68, PH + 100 + i * 78));
  g.font = '300 33px Jost, sans-serif';
  f.items.forEach((t, i) => { const y = PH + 250 + i * 50; g.fillStyle = '#c9a86a'; g.beginPath(); g.arc(84, y - 11, 6, 0, 7); g.fill(); g.fillStyle = 'rgba(244,237,225,.92)'; g.fillText(t, 108, y); });
  const by = H - 154; g.fillStyle = '#c9a86a'; g.fillRect(64, by, W - 128, 70);
  g.textAlign = 'center'; g.fillStyle = '#111411'; g.font = '600 30px Jost, sans-serif'; g.fillText(f.band, W / 2, by + 46);
  g.fillStyle = 'rgba(244,237,225,.85)'; g.font = '400 24px Jost, sans-serif'; g.fillText(`Priv. del Pelícano, Mazatlán, Sin.  ·  WhatsApp ${WA_NUM}`, W / 2, H - 48);
  g.fillStyle = 'rgba(244,237,225,.45)'; g.font = '300 17px Jost, sans-serif'; g.fillText(`Imágenes ilustrativas. Precios sujetos a cambio sin previo aviso. Disponibilidad a ${AS_OF}.`, W / 2, H - 18);
  return c;
}
async function openFlyers(start = 0) {
  complete('flyer');
  openModal(`<div class="flyers"><div class="flyer-view"><img id="flyerImg" alt="Flyer de Terra Golf Living"></div>
    <div><p class="kicker">Stand de Terra</p><h3>Llévate un flyer</h3><p>Descárgalo para compartirlo, o pídenos la información completa por WhatsApp.</p>
    <div class="flyer-tabs">${FLYERS.map((f, k) => `<button data-f="${k}">${f.tab}</button>`).join('')}</div>
    <div class="flyer-actions"><a class="btn btn-gold btn-sm" id="flyerDl">Descargar flyer</a><a class="btn btn-wa btn-sm" id="flyerWa" target="_blank" rel="noopener">✆ Pedir información</a><button class="btn btn-ghost btn-sm" data-close>Seguir explorando</button></div></div></div>`);
  const card = modalCard;
  await makeFlyers();
  const show = (k) => {
    const f = FLYERS[k], img = card.querySelector('#flyerImg'); if (!img) return;
    f.url ||= f.canvas.toDataURL('image/jpeg', 0.9);
    img.src = f.url;
    const dl = card.querySelector('#flyerDl'); dl.href = f.url; dl.download = `terra-golf-living-${f.id}.jpg`;
    card.querySelector('#flyerWa').href = waLink(`Hola, tomé el flyer de ${f.tab.toLowerCase()} en el recorrido 3D de Terra Golf Living. ¿Me pueden mandar más información?`);
    card.querySelectorAll('[data-f]').forEach((b) => b.classList.toggle('on', +b.dataset.f === k));
  };
  card.querySelectorAll('[data-f]').forEach((b) => b.addEventListener('click', () => show(+b.dataset.f)));
  show(start);
}

/* =========================================================================
   Hoyo 1 jugable: la salida está en el paso al campo junto al ala oriente
   ========================================================================= */
const PAR = 3;
const golf = { state: 'idle', ball: new V3(), vel: new V3(), last: new V3(), aim: 0, power: 0, charging: false, pdir: 1, strokes: 0, lie: 'tee',
  club: null, swingT: -1, hit: false, rollT: 0, endT: 0, look: new V3(), turnL: false, turnR: false, shown: false };
const MU = { green: 0.075, tee: 0.5, fairway: 0.5, rough: 1.1, bunker: 3.2 };
const BOUNCE = { green: [0.18, 0.45], tee: [0.25, 0.5], fairway: [0.25, 0.5], rough: [0.12, 0.32], bunker: [0.02, 0.1] };
const LIE_NAME = { tee: 'Salida', fairway: 'Fairway', rough: 'Rough', bunker: 'Búnker', green: 'Green' };
const TEE_Y = heightAt(TEE.x, TEE.z);
const HOLE_M = Math.round(Math.hypot(GREEN.x - TEE.x, GREEN.z - TEE.z));
const ballMesh = new THREE.Mesh(new THREE.SphereGeometry(0.06, 16, 12), std(0xffffff, 0.3)); ballMesh.castShadow = true; scene.add(ballMesh);
ballMesh.position.set(TEE.x, TEE_Y + 0.1, TEE.z);
{
  // tee, letrero del hoyo y bolsa de palos
  cyl(0.012, 0.008, 0.06, M.white, TEE.x, TEE_Y + 0.02, TEE.z, scene, 6);
  const g = new THREE.Group(); g.position.set(TEE.x - 3.4, TEE_Y, TEE.z - 1.2); g.rotation.y = Math.atan2(27 - g.position.x, 44 - g.position.z); scene.add(g);
  box(0.12, 1.25, 0.12, M.woodDark, 0, 0.62, 0, g);
  box(1.0, 0.66, 0.06, M.woodDark, 0, 1.3, 0, g);
  const t = textTex(512, 320, (c, w, h) => {
    c.fillStyle = '#1e3a2a'; c.fillRect(0, 0, w, h); c.strokeStyle = '#c9a86a'; c.lineWidth = 6; c.strokeRect(12, 12, w - 24, h - 24);
    c.textAlign = 'center'; c.fillStyle = '#e3c992'; c.font = '600 92px Jost, sans-serif'; c.fillText('HOYO 1', w / 2, 128);
    c.fillStyle = '#f4ede1'; c.font = '400 50px Jost, sans-serif'; c.fillText(`Par ${PAR} · ${HOLE_M} m`, w / 2, 204);
    c.fillStyle = '#c9a86a'; c.font = '500 30px Jost, sans-serif'; c.fillText('Salida Terra', w / 2, 266);
  });
  ipl(0.92, 0.58, basic(t, { transparent: false }), 0, 1.3, 0.035, 0, 0, g);
  addCircle(g.position.x, g.position.z, 0.3);
  const bag = cyl(0.16, 0.14, 0.95, std(0x1e3a2a, 0.6), TEE.x + 2.8, TEE_Y + 0.47, TEE.z - 1.6, scene, 12); bag.rotation.x = 0.25;
  for (let i = 0; i < 4; i++) cyl(0.012, 0.012, 0.4, steel, TEE.x + 2.76 + (i % 2) * 0.08, TEE_Y + 1.05, TEE.z - 1.78 + (i >> 1) * 0.08, scene, 6);
  addCircle(TEE.x + 2.8, TEE.z - 1.6, 0.25);
}
const clubMesh = (() => {
  const g = new THREE.Group();
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.013, 1.42, 6).translate(0, -0.71, 0), std(0xc8c8c8, 0.3, { metalness: 0.8 }));
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.016, 0.26, 6).translate(0, -0.13, 0), M.dark);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.05, 0.065), std(0x2b2b2b, 0.3, { metalness: 0.7 })); head.position.set(0.035, -1.44, 0);
  g.add(shaft, grip, head); g.traverse((o) => { if (o.isMesh) o.castShadow = true; }); g.position.set(0, 1.3, 0.04);
  return g;
})();
const AIM_N = 40;
const aimDots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.07, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8, depthWrite: false, toneMapped: false }), AIM_N);
aimDots.frustumCulled = false; aimDots.visible = false; scene.add(aimDots);
const landRing = new THREE.Mesh(new THREE.RingGeometry(0.85, 1.1, 36), new THREE.MeshBasicMaterial({ color: 0xe3c992, transparent: true, opacity: 0.9, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }));
landRing.rotation.x = -Math.PI / 2; landRing.visible = false; scene.add(landRing);

function lieAt(x, z) {
  if (Math.hypot(x - GREEN.x, z - GREEN.z) < GREEN.r * 0.9) return 'green';
  for (const [bx, bz, a, b, r] of BUNKERS) { const dx = x - bx, dz = z - bz, u = dx * Math.cos(r) + dz * Math.sin(r), v = -dx * Math.sin(r) + dz * Math.cos(r); if ((u / a) ** 2 + (v / b) ** 2 < 1) return 'bunker'; }
  if (Math.hypot(x - TEE.x, z - TEE.z) < 6) return 'tee';
  return distToPath(x, z, FAIRWAY) < 17 ? 'fairway' : 'rough';
}
const distPin = (p) => Math.hypot(p.x - GREEN.x, p.z - GREEN.z);
const isOB = (p) => Math.abs(p.x) > 192 || p.z < -140 || p.z > 238 || insideProperty(p.x, p.z, 0.5) || inLot(p.x, p.z, 0.5) || (p.x < PROP.x0 && p.x > -88 && p.z > -76 && p.z < 42) || distToPath(p.x, p.z, WEST_ST) < 22;
function pickClub() {
  const d = distPin(golf.ball);
  if (golf.lie === 'green') return { name: 'Putter', putt: true, max: clamp(d * 1.6 + 1.5, 3, 24) };
  if (d < 42) return { name: 'Wedge', ang: 0.85, max: clamp(d * 1.4, 12, 55) };
  if (d < 105) return { name: 'Hierro 7', ang: 0.52, max: 125 };
  if (d < 165) return { name: 'Hierro 5', ang: 0.44, max: 170 };
  return { name: 'Madera', ang: 0.32, max: 200 };
}
function shotVel(power, out) {
  const c = golf.club, p = Math.max(0.03, power), dx = Math.sin(golf.aim), dz = Math.cos(golf.aim);
  if (c.putt) { const v = Math.sqrt(2 * MU.green * 9.8 * c.max * p); return out.set(dx * v, 0, dz * v); }
  const k = golf.lie === 'rough' ? 0.85 : golf.lie === 'bunker' ? 0.55 : 1;
  const v = Math.sqrt((c.max * p * k * 9.8) / Math.sin(2 * c.ang));
  return out.set(dx * v * Math.cos(c.ang), v * Math.sin(c.ang), dz * v * Math.cos(c.ang));
}
const _v = new V3(), _p = new V3(), _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new V3();
function updateAimPreview() {
  const c = golf.club, pw = golf.charging ? golf.power : 1;
  shotVel(pw, _v); _p.copy(golf.ball); let n = 0;
  const put = (x, y, z, s) => { if (n < AIM_N) { _m4.compose(_s.set(x, y, z), _q, new V3(s, s, s)); aimDots.setMatrixAt(n++, _m4); } };
  if (c.putt) {
    const d = c.max * Math.max(0.03, pw), dx = Math.sin(golf.aim), dz = Math.cos(golf.aim);
    for (let i = 1; i <= 18; i++) { const t = (i / 18) * d, x = _p.x + dx * t, z = _p.z + dz * t; put(x, groundY(x, z) + 0.03, z, 0.45); }
    const x = _p.x + dx * d, z = _p.z + dz * d; landRing.position.set(x, groundY(x, z) + 0.04, z); landRing.scale.setScalar(0.22);
  } else {
    for (let i = 0; i < 500; i++) {
      _v.y -= 9.8 * 0.025; _p.addScaledVector(_v, 0.025);
      if (_p.y < groundY(_p.x, _p.z)) break;
      if (i % 4 === 3) put(_p.x, _p.y, _p.z, 1 + _p.distanceTo(golf.ball) * 0.012);
    }
    landRing.position.set(_p.x, groundY(_p.x, _p.z) + 0.05, _p.z); landRing.scale.setScalar(1.2 + _p.distanceTo(golf.ball) * 0.02);
  }
  _m4.makeScale(0, 0, 0); for (; n < AIM_N; n++) aimDots.setMatrixAt(n, _m4);
  aimDots.instanceMatrix.needsUpdate = true;
}
function placeGolfer() {
  const yaw = golf.aim - Math.PI / 2, fx = Math.sin(yaw), fz = Math.cos(yaw);
  const x = golf.ball.x - fx * 0.68, z = golf.ball.z - fz * 0.68;
  hero.root.position.set(x, groundY(x, z), z); hero.root.rotation.y = yaw;
}
function golfPose(a) {
  clubMesh.rotation.set(-0.45, 0, a);
  hero.armL.rotation.set(-0.5, 0, 0.22 + a * 0.85); hero.armR.rotation.set(-0.5, 0, -0.22 + a * 0.85);
  hero.legL.rotation.set(0, 0, -0.12); hero.legR.rotation.set(0, 0, 0.12);
  hero.body.position.y = -0.03; hero.body.rotation.set(0, a * 0.12, 0);
}
function swingAngle(t) {
  const put = golf.club.putt, back = put ? -0.25 - golf.power * 0.45 : -1.1 - golf.power * 1.2, fin = put ? 0.45 : 2.3;
  if (t < 0.45) return back * smooth(0, 0.45, t);
  if (t < 0.55) return lerp(back, 0, (t - 0.45) / 0.1);
  return fin * smooth(0.55, 0.85, t);
}
function aimAtPin() { golf.aim = Math.atan2(GREEN.x - golf.ball.x, GREEN.z - golf.ball.z); }
function readyShot() {
  golf.lie = lieAt(golf.ball.x, golf.ball.z); golf.club = pickClub(); aimAtPin();
  golf.state = 'aim'; golf.power = 0; golf.charging = false; golf.swingT = -1; golf.hit = false;
  placeGolfer(); golfPose(0); aimDots.visible = landRing.visible = true;
}
function startGolf() {
  if (cart.occupied) return;
  mode = 'golf'; golf.strokes = 0; golf.shown = false;
  golf.ball.set(TEE.x, TEE_Y + 0.06, TEE.z);
  hero.body.add(clubMesh); readyShot();
  $('#hud').classList.add('hidden'); $('#touch').classList.add('hidden'); $('#golfHud').classList.remove('hidden');
  golf.look.copy(golf.ball);
  toast(`Hoyo 1 · Par ${PAR}`, `${HOLE_M} m al green`);
}
function exitGolf() {
  if (mode !== 'golf') return;
  const holed = golf.state === 'holed';
  mode = 'play'; hero.body.remove(clubMesh); resetPose();
  aimDots.visible = landRing.visible = false;
  const p = holed ? new V3(GREEN.x - 1.4, 0, GREEN.z - 1.4) : hero.root.position.clone();
  for (let k = 0; k < 12 && blocked(p.x, p.z, 0.35); k++) p.x += 0.6;
  player.pos.set(p.x, groundY(p.x, p.z), p.z); player.yaw = hero.root.rotation.y; player.vy = 0; player.speed = 0;
  golf.state = 'idle'; golf.charging = false;
  ballMesh.position.set(TEE.x, TEE_Y + 0.1, TEE.z);
  $('#golfHud').classList.add('hidden'); $('#hud').classList.remove('hidden'); if (isTouch) $('#touch').classList.remove('hidden');
  camState.yaw = Math.atan2(camera.position.x - player.pos.x, camera.position.z - player.pos.z); camState.pitch = 0.25; camState.targetDist = 7;
}
function golfCharge(on) {
  if (mode !== 'golf' || golf.state !== 'aim' || modalOpen) return;
  if (on && !golf.charging) { golf.charging = true; golf.power = 0; golf.pdir = 1; }
  else if (!on && golf.charging) { golf.charging = false; golf.state = 'swing'; golf.swingT = 0; golf.hit = false; }
}
function launch() {
  golf.last.copy(golf.ball); golf.strokes++; golf.rollT = 0;
  shotVel(golf.power, golf.vel);
  golf.state = golf.club.putt ? 'roll' : 'flight';
  aimDots.visible = landRing.visible = false;
}
function ballStopped() {
  if (isOB(golf.ball)) return outOfBounds();
  readyShot();
  if (golf.lie === 'bunker') toast('Búnker', 'Sácala con el wedge');
  else if (golf.lie === 'green') toast('En el green', `A ${distPin(golf.ball).toFixed(1)} m del hoyo`);
}
function outOfBounds() {
  golf.strokes++; golf.ball.copy(golf.last);
  toast('Fuera de límites', '+1 golpe de castigo');
  readyShot();
}
function holed() {
  golf.state = 'holed'; golf.endT = 0; golf.vel.set(0, 0, 0);
  golf.ball.set(GREEN.x, groundY(GREEN.x, GREEN.z) - 0.05, GREEN.z);
  complete('hoyo1');
}
function stepBall(dt) {
  const b = golf.ball, v = golf.vel;
  if (golf.state === 'flight') {
    v.y -= 9.8 * dt; b.addScaledVector(v, dt);
    const gy = groundY(b.x, b.z) + 0.06;
    if (b.y <= gy && v.y < 0) {
      if (isOB(b)) { golf.state = 'stopped'; return outOfBounds(); }
      const [e, f] = BOUNCE[lieAt(b.x, b.z)];
      b.y = gy; v.y = -v.y * e; v.x *= f; v.z *= f;
      if (v.y < 1.2) { v.y = 0; golf.state = 'roll'; }
    }
  } else if (golf.state === 'roll') {
    const lie = lieAt(b.x, b.z), e = 0.5;
    const gx = (groundY(b.x + e, b.z) - groundY(b.x - e, b.z)) / (2 * e), gz = (groundY(b.x, b.z + e) - groundY(b.x, b.z - e)) / (2 * e);
    v.x -= 9.8 * 0.6 * gx * dt; v.z -= 9.8 * 0.6 * gz * dt;
    const sp = Math.hypot(v.x, v.z), dec = MU[lie] * 9.8 * dt;
    if (sp <= dec) v.x = v.z = 0; else { v.x *= (sp - dec) / sp; v.z *= (sp - dec) / sp; }
    b.x += v.x * dt; b.z += v.z * dt; b.y = groundY(b.x, b.z) + 0.06;
    if (Math.hypot(b.x - GREEN.x, b.z - GREEN.z) < 0.17 && Math.hypot(v.x, v.z) < 2.8) return holed();
    if (isOB(b)) { golf.state = 'stopped'; return outOfBounds(); }
    golf.rollT += dt;
    const slope = Math.hypot(gx, gz) * 0.6;
    if ((Math.hypot(v.x, v.z) < 0.04 && slope < MU[lie]) || golf.rollT > 15) { golf.state = 'stopped'; ballStopped(); }
  }
}
const gEl = { stroke: $('#gStroke'), info: $('#gInfo'), power: $('#gPowerFill'), bar: $('#gPower') };
function golfResult() {
  const n = golf.strokes, d = n - PAR;
  const name = n === 1 ? '¡Hoyo en uno!' : d <= -2 ? '¡Águila!' : d === -1 ? '¡Birdie!' : d === 0 ? '¡Par!' : d === 1 ? 'Bogey' : d === 2 ? 'Doble bogey' : `${n} golpes`;
  openModal(`<div class="finale"><img src="assets/emblema.png" alt=""><p class="kicker" style="margin-top:14px">Hoyo 1 · Par ${PAR}</p><h3>${name}</h3>
    <p>Terminaste el hoyo en ${n} ${n === 1 ? 'golpe' : 'golpes'}. En Terra Golf Living el campo empieza al salir de tu jardín.</p>
    <div class="row"><button class="btn btn-gold" id="gAgain">Jugar otra vez</button><button class="btn btn-ghost" data-close>Seguir explorando</button><a class="btn btn-wa" href="${WA_GENERAL}" target="_blank" rel="noopener">✆ Preguntar por Terra</a></div></div>`);
  modalCard.querySelector('#gAgain').addEventListener('click', () => { golf.state = 'again'; closeModal(); startGolf(); });
}
function updateGolf(dt) {
  const b = golf.ball, put = golf.club.putt;
  const turn = (keys.has('KeyA') || keys.has('ArrowLeft') || golf.turnL ? 1 : 0) - (keys.has('KeyD') || keys.has('ArrowRight') || golf.turnR ? 1 : 0);
  if (golf.state === 'aim') {
    golf.aim += turn * dt * (put ? 0.35 : 0.6);
    if (golf.charging) { golf.power += golf.pdir * dt * 0.8; if (golf.power >= 1) { golf.power = 1; golf.pdir = -1; } else if (golf.power <= 0) { golf.power = 0; golf.pdir = 1; } }
    placeGolfer(); golfPose(0); updateAimPreview();
  }
  if (golf.swingT >= 0 && golf.swingT < 1) {
    golf.swingT = Math.min(1, golf.swingT + dt / 1.05);
    golfPose(swingAngle(golf.swingT));
    if (!golf.hit && golf.swingT >= 0.55) { golf.hit = true; launch(); }
  }
  if (golf.state === 'flight' || golf.state === 'roll') for (let i = 0; i < 4; i++) { if (golf.state !== 'flight' && golf.state !== 'roll') break; stepBall(dt / 4); }
  if (golf.state === 'holed') { golf.endT += dt; if (golf.endT > 1.1 && !golf.shown) { golf.shown = true; golfResult(); } }
  ballMesh.position.copy(b);
  // cámara
  const dir = _v.set(Math.sin(golf.aim), 0, Math.cos(golf.aim));
  let want, look;
  if (golf.state === 'flight' || golf.state === 'roll') {
    const hv = new V3(golf.vel.x, 0, golf.vel.z); if (hv.lengthSq() < 0.01) hv.copy(dir); hv.normalize();
    want = b.clone().addScaledVector(hv, golf.state === 'roll' && put ? -3.5 : -8).add(new V3(0, golf.state === 'flight' ? 3.4 : 2.2, 0)); look = b.clone();
  } else if (golf.state === 'holed') { want = camera.position.clone(); look = b.clone(); }
  else {
    want = b.clone().addScaledVector(dir, put ? -3.3 : -5.4).add(new V3(0, put ? 1.6 : 2.1, 0));
    look = b.clone().addScaledVector(dir, put ? 3 : 16).add(new V3(0, put ? 0 : 1.2, 0));
  }
  want.y = Math.max(want.y, groundY(want.x, want.z) + 0.6);
  const k = golf.state === 'flight' ? 3.2 : 5;
  camera.position.lerp(want, 1 - Math.exp(-dt * k)); golf.look.lerp(look, 1 - Math.exp(-dt * 6)); camera.lookAt(golf.look);
  // HUD
  gEl.stroke.textContent = golf.state === 'holed' ? '¡Adentro!' : `Golpe ${golf.strokes + (golf.state === 'aim' || golf.state === 'swing' ? 1 : 0)}`;
  gEl.info.textContent = golf.state === 'flight' || golf.state === 'roll' ? `${golf.last.distanceTo(b).toFixed(0)} m` : `${distPin(b) < 10 ? distPin(b).toFixed(1) : Math.round(distPin(b))} m al hoyo · ${golf.club.name} · ${LIE_NAME[golf.lie]}`;
  gEl.power.style.width = `${(golf.state === 'aim' ? golf.power : golf.state === 'swing' || golf.swingT >= 0 ? golf.power : 0) * 100}%`;
  gEl.bar.classList.toggle('live', golf.charging);
}
{
  const hold = (el, on, off) => {
    el.addEventListener('pointerdown', (e) => { e.preventDefault(); el.setPointerCapture(e.pointerId); on(); });
    for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(ev, off);
    el.addEventListener('contextmenu', (e) => e.preventDefault());
  };
  hold($('#gHit'), () => golfCharge(true), () => golfCharge(false));
  hold($('#gLeft'), () => (golf.turnL = true), () => (golf.turnL = false));
  hold($('#gRight'), () => (golf.turnR = true), () => (golf.turnR = false));
  $('#gExit').addEventListener('click', exitGolf);
}

function tick() {
  if (!paused) frame(Math.min(clock.getDelta(), 0.05));
  requestAnimationFrame(tick);
}
function frame(dt) {
  elapsed += dt;
  updateTod(dt);
  // adentro (recepción, pasillos, sótano) la luz es artificial aunque afuera sea de noche
  const ind = mode === 'play' && roomOf(player.pos) ? 1 : 0;
  TOD.ind = lerp(TOD.ind, ind, 1 - Math.exp(-dt * 5));
  hemi.intensity = lerp(TOD.hemiI, Math.max(TOD.hemiI, 1.45), TOD.ind);
  hemi.color.copy(skyC).lerp(warmC, TOD.ind * (1 - clamp(TOD.hemiI / 1.55, 0, 1)));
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
    if (!modalOpen && !busy) updatePlayer(dt); else { input.x = input.y = 0; }
    updateFollowCam(dt);
    updateAction();
    if (player.level === 0) checkZones(player.pos.x, player.pos.z);
  } else if (mode === 'heli') {
    if (!modalOpen) updateHeli(dt);
    if (heli.cam) updateCamMode();
  } else if (mode === 'golf') {
    if (!modalOpen) updateGolf(dt);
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

  placeCart(dt); placeHeli(dt); updateRide(dt);
  updateInterior(dt); updateSplash(dt);

  // marcadores y pines
  for (const m of markers) { const p = 1 + Math.sin(elapsed * 3 + m.x) * 0.06; m.ring.scale.set(p, p, 1); m.icon.position.y = 3 + Math.sin(elapsed * 2 + m.z) * 0.15; }
  const showPins = mode === 'play' && player.pos.z > BZ - 2 && player.pos.z < 60 && Math.abs(player.pos.x) < 40;
  for (const p of pins) { p.visible = showPins; p.material.opacity = 0.75 + Math.sin(elapsed * 3) * 0.25; }

  // sol y sombras siguen al jugador
  const focus = mode === 'play' ? player.pos : mode === 'heli' ? heliFocus() : mode === 'golf' ? golf.ball : new V3(0, 0, 0);
  sun.target.position.copy(focus); sun.position.copy(focus).addScaledVector(LIGHT_DIR, 120);
  sky.position.copy(camera.position);

  if ((mode === 'play' || mode === 'heli') && (mmTick++ % 2 === 0)) drawMinimap();
  renderView();
}

/* =========================================================================
   Hora del día: panel con deslizador, momentos del día y time-lapse
   ========================================================================= */
const todPanel = $('#todPanel'), todRange = $('#todRange'), todPlay = $('#todPlay');
const fmtH = (h) => { h = ((h % 24) + 24) % 24; let H = Math.floor(h), m = Math.round((h - H) * 60); if (m === 60) { H = (H + 1) % 24; m = 0; } return `${H}:${String(m).padStart(2, '0')}`; };
$('#todSun').textContent = `Hoy en Mazatlán: amanecer ${fmtH(SUNRISE)} · atardecer ${fmtH(SUNSET)}`;
const TOD_PRESETS = { sunrise: SUNRISE + 0.3, noon: SOLAR_NOON, sunset: SUNSET - 0.2, night: 21.5 };
function todPhase() {
  const e = TOD.el, am = TOD.h < 12;
  return e > 12 ? (am ? 'Mañana' : 'Tarde') : e > -1 ? (am ? 'Amanecer' : 'Atardecer') : e > -10 ? (am ? 'Alba' : 'Crepúsculo') : 'Noche';
}
function syncTodUI() { todRange.value = TOD.h; $('#todTime').textContent = fmtH(TOD.h); $('#todPhase').textContent = todPhase(); }
function setTod(h) { TOD.h = ((h % 24) + 24) % 24; TOD.dirty = true; }
function setPlay(on) { TOD.play = on; todPlay.textContent = on ? '❚❚ Pausar' : '▶ Ver pasar el día'; todPlay.classList.toggle('on', on); }
function toggleTod(show = todPanel.classList.contains('hidden')) { todPanel.classList.toggle('hidden', !show); if (show) syncTodUI(); }
todRange.addEventListener('input', () => { TOD.target = null; TOD.touched = true; setPlay(false); setTod(+todRange.value); syncTodUI(); });
$('#todClose').addEventListener('click', () => toggleTod(false));
$('#btnTod').addEventListener('click', () => toggleTod());
$('#hTod').addEventListener('click', () => toggleTod());
todPanel.querySelectorAll('[data-tod]').forEach((b) => b.addEventListener('click', () => { setPlay(false); TOD.touched = true; TOD.target = TOD_PRESETS[b.dataset.tod]; }));
todPlay.addEventListener('click', () => { TOD.target = null; TOD.touched = true; setPlay(!TOD.play); });
function updateTod(dt) {
  if (TOD.target != null) {   // siempre hacia adelante, como un time-lapse
    const d = (((TOD.target - TOD.h) % 24) + 24) % 24;
    if (d < 0.01 || d > 23.99) { setTod(TOD.target); TOD.target = null; } else setTod(TOD.h + Math.min(d, dt * Math.max(2.5, d * 2.2)));
  } else if (TOD.play) setTod(TOD.h + dt / 3);   // una hora cada 3 segundos
  if (TOD.dirty) { applyTOD(); if (!todPanel.classList.contains('hidden')) syncTodUI(); }
  if (TOD.touched && TOD.h > 12 && TOD.el > -3 && TOD.el < 4) { TOD.sunsetT += dt; if (TOD.sunsetT > 1.2) complete('atardecer'); } else TOD.sunsetT = 0;
}

/* =========================================================================
   Arranque
   ========================================================================= */
renderMissions();
hero.root.position.copy(player.pos); hero.root.rotation.y = player.yaw;
manager.onProgress = (_, loaded, total) => { $('#loaderBar').style.width = `${(loaded / total) * 100}%`; };
manager.onLoad = () => {
  redrawText(); makeFlyers();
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
  if (heli.cam) layoutCam();
});
// Ganchos para pruebas automáticas (no afectan al usuario)
document.fonts?.ready.then(redrawText);
window.__terra = { scene, camera, renderer, player, cart, camState, keys, complete, enterDispo, UNITS, golf, startGolf, exitGolf, golfCharge, rideTo, enterCab, openDepa, closeDepa, unitDoors, heli, boardHeli, heliLand, enterCam, exitCam, setZoom, shootFullHD, get mode() { return mode; }, openFlyers, openConcierge, sitAt, doAction: () => doAction(), get action() { return action; }, step: (n = 1, dt = 1 / 30) => { for (let i = 0; i < n; i++) frame(dt); return mode; } };
requestAnimationFrame(tick);
