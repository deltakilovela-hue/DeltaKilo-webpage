import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { UNITS, STATUS_LABEL, STATUS_COLOR, fmtMXN, unitTitle, unitSub, unitWa, AS_OF } from './data.js';

/* La planta tipo (render cenital de 1600x800 px) se convierte en maqueta:
   el render es el piso y los muros se levantan a partir de las líneas oscuras
   detectadas en la imagen (assets/muros.json, rectángulos en px). */

const $ = (s) => document.querySelector(s);
const isTouch = matchMedia('(pointer: coarse)').matches;
const S = 0.024;                      // metros por pixel (cama de ~2.1 m)
const CX = 790, CY = 400;             // centro del edificio en la imagen
const X = (px) => (px - CX) * S, Z = (py) => (py - CY) * S;
const WALL_H = 2.7, RAIL_H = 1.05, Y_GLASS = 684;

const COLS = [
  { key: '3B', x0: 45, x1: 258 }, { key: '2B', x0: 258, x1: 460 }, { key: '1B', x0: 460, x1: 670 },
  { key: '1A', x0: 850, x1: 1060 }, { key: '2A', x0: 1060, x1: 1290 }, { key: '3A', x0: 1290, x1: 1535 },
];
const UY0 = 100, UY1 = 780;
const unitAt = (key, level) => UNITS.find((u) => u.plan === key && u.level === level);

/* ---------- escena ---------- */
const canvas = $('#scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, isTouch ? 1.5 : 2));
renderer.setSize(innerWidth, innerHeight);
renderer.setClearColor(0x000000, 0);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.55;

const camera = new THREE.PerspectiveCamera(40, innerWidth / innerHeight, 0.1, 500);
camera.position.set(0, 60, 60);
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true; controls.dampingFactor = 0.08;
controls.minDistance = 6; controls.maxDistance = 70;
controls.maxPolarAngle = 1.22; controls.minPolarAngle = 0.05;
controls.target.set(0, 0, 0.5);
controls.screenSpacePanning = true;

const key = new THREE.DirectionalLight(0xfff0dc, 2.2);
key.position.set(-14, 26, 18); key.castShadow = true;
key.shadow.mapSize.set(isTouch ? 2048 : 4096, isTouch ? 2048 : 4096);
Object.assign(key.shadow.camera, { left: -22, right: 22, top: 14, bottom: -14, near: 1, far: 80 });
key.shadow.camera.updateProjectionMatrix();
key.shadow.bias = -0.0003; key.shadow.normalBias = 0.02; key.shadow.radius = 4;
scene.add(key);
scene.add(new THREE.HemisphereLight(0xfff6ea, 0x3a4a3a, 0.7));

/* ---------- carga ---------- */
const manager = new THREE.LoadingManager();
const tl = new THREE.TextureLoader(manager);
const planTex = tl.load('assets/planta-hd.jpg');
planTex.colorSpace = THREE.SRGBColorSpace; planTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
manager.onProgress = (_, a, b) => { $('#loaderBar').style.width = `${(a / b) * 100}%`; };

const wallsReq = fetch('assets/muros.json').then((r) => r.json());

/* ---------- base y piso ---------- */
const W = 1600 * S, H = 800 * S;
{
  // piso: el render de la planta
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshStandardMaterial({ map: planTex, roughness: 0.75, envMapIntensity: 0.35 }));
  floor.rotation.x = -Math.PI / 2; floor.position.set(X(800), 0, Z(400)); floor.receiveShadow = true; scene.add(floor);
  // losa con canto de piedra
  const slab = new THREE.Mesh(new THREE.BoxGeometry((1545 - 38) * S + 0.6, 0.45, (790 - 14) * S + 0.6), new THREE.MeshStandardMaterial({ color: 0xe9e0d0, roughness: 0.6 }));
  slab.position.set(X((1545 + 38) / 2), -0.235, Z((790 + 14) / 2)); slab.receiveShadow = true; scene.add(slab);
  // base de maqueta: plinto verde con filo dorado
  const bw = (1545 - 38) * S + 6, bd = (790 - 14) * S + 6;
  const base = new THREE.Mesh(new THREE.BoxGeometry(bw, 0.5, bd), new THREE.MeshStandardMaterial({ color: 0x0f2118, roughness: 0.85, envMapIntensity: 0.2 }));
  base.position.set(X((1545 + 38) / 2), -0.71, Z((790 + 14) / 2)); base.receiveShadow = true; scene.add(base);
  const gold = new THREE.MeshStandardMaterial({ color: 0xc9a86a, metalness: 0.9, roughness: 0.3 });
  for (const [w, d, dx, dz] of [[bw + 0.1, 0.1, 0, bd / 2], [bw + 0.1, 0.1, 0, -bd / 2], [0.1, bd, bw / 2, 0], [0.1, bd, -bw / 2, 0]]) {
    const t = new THREE.Mesh(new THREE.BoxGeometry(w, 0.08, d), gold); t.position.set(base.position.x + dx, -0.44, base.position.z + dz); scene.add(t);
  }
}

/* ---------- muros ---------- */
const wallMat = [
  new THREE.MeshStandardMaterial({ color: 0xf4efe6, roughness: 0.92 }),
  new THREE.MeshStandardMaterial({ color: 0xf4efe6, roughness: 0.92 }),
  new THREE.MeshStandardMaterial({ color: 0x2a2622, roughness: 0.7 }), // canto superior
  new THREE.MeshStandardMaterial({ color: 0xf4efe6, roughness: 0.92 }),
  new THREE.MeshStandardMaterial({ color: 0xf4efe6, roughness: 0.92 }),
  new THREE.MeshStandardMaterial({ color: 0xf4efe6, roughness: 0.92 }),
];
const glassMat = new THREE.MeshStandardMaterial({ color: 0xcfe6ea, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.22, depthWrite: false, envMapIntensity: 1.2 });
const frameMat = new THREE.MeshStandardMaterial({ color: 0x3a332c, roughness: 0.4, metalness: 0.6 });
const wallMeshes = [];

function buildWalls(rects) {
  const full = [], rail = [];
  for (const r of rects) {
    const [x0, y0, x1, y1] = r;
    if (y0 >= 760) rail.push(r); else full.push(r);
  }
  const box = new THREE.BoxGeometry(1, 1, 1); box.translate(0, 0.5, 0);
  const m4 = new THREE.Matrix4();
  const make = (list, h, mat) => {
    const im = new THREE.InstancedMesh(box, mat, list.length);
    list.forEach(([x0, y0, x1, y1], i) => {
      const w = Math.max(0.06, (x1 - x0) * S), d = Math.max(0.06, (y1 - y0) * S);
      m4.compose(new THREE.Vector3(X((x0 + x1) / 2), 0, Z((y0 + y1) / 2)), new THREE.Quaternion(), new THREE.Vector3(w, h, d));
      im.setMatrixAt(i, m4);
    });
    im.castShadow = true; im.receiveShadow = true; scene.add(im); wallMeshes.push(im); return im;
  };
  make(full, WALL_H, wallMat);
  make(rail, RAIL_H, glassMat).castShadow = false;
  // barandal de cristal en el borde de las terrazas, con pasamanos
  const railTop = new THREE.Mesh(new THREE.BoxGeometry((1535 - 45) * S, 0.05, 0.07), frameMat);
  railTop.position.set(X(790), RAIL_H, Z(781)); railTop.castShadow = true; scene.add(railTop);
  // cancelería corrediza entre la sala y la terraza de cada departamento
  for (const c of COLS) {
    const w = (c.x1 - c.x0 - 22) * S;
    const g = new THREE.Mesh(new THREE.BoxGeometry(w, WALL_H - 0.05, 0.04), glassMat);
    g.position.set(X((c.x0 + c.x1) / 2), (WALL_H - 0.05) / 2, Z(Y_GLASS)); scene.add(g);
    for (const t of [0, 0.25, 0.5, 0.75, 1]) {
      const mull = new THREE.Mesh(new THREE.BoxGeometry(0.05, WALL_H, 0.07), frameMat);
      mull.position.set(X(c.x0 + 11) + w * t, WALL_H / 2, Z(Y_GLASS)); mull.castShadow = true; scene.add(mull);
    }
    const head = new THREE.Mesh(new THREE.BoxGeometry(w, 0.08, 0.08), frameMat);
    head.position.set(X((c.x0 + c.x1) / 2), WALL_H - 0.04, Z(Y_GLASS)); scene.add(head);
  }
}

/* ---------- zonas de departamentos ---------- */
const zoneMeshes = [];
for (const c of COLS) {
  const w = (c.x1 - c.x0 - 10) * S, d = (UY1 - UY0) * S;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ color: 0xe3c992, transparent: true, opacity: 0, depthWrite: false, toneMapped: false }));
  m.rotation.x = -Math.PI / 2; m.position.set(X((c.x0 + c.x1) / 2), 0.03, Z((UY0 + UY1) / 2)); m.userData.col = c; m.renderOrder = 2;
  const edge = new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry), new THREE.LineBasicMaterial({ color: 0xe3c992, transparent: true, opacity: 0, toneMapped: false }));
  m.add(edge); scene.add(m); zoneMeshes.push(m); c.mesh = m;
}

/* ---------- etiquetas ---------- */
let level = 1, selected = null, hoverCol = null;
const labelsEl = $('#labels');
for (const c of COLS) {
  const el = document.createElement('div'); el.className = 'u-label';
  el.addEventListener('click', () => select(c));
  labelsEl.appendChild(el); c.label = el;
  c.anchor = new THREE.Vector3(X((c.x0 + c.x1) / 2), WALL_H + 0.6, Z(420));
}
function renderLabels() {
  for (const c of COLS) {
    const u = unitAt(c.key, level);
    c.label.style.setProperty('--c', STATUS_COLOR[u.status]);
    c.label.innerHTML = `<b>${u.id}</b><small>${u.status === 'disponible' ? fmtMXN(u.price).replace(' MXN', '') : STATUS_LABEL[u.status]}</small>`;
    c.label.classList.toggle('sel', selected === c);
  }
}
const v = new THREE.Vector3();
function placeLabels() {
  for (const c of COLS) {
    v.copy(c.anchor).project(camera);
    const hide = v.z > 1 || (selected && selected !== c && innerWidth < 760);
    c.label.classList.toggle('hide', hide);
    c.label.style.left = `${(v.x * 0.5 + 0.5) * innerWidth}px`;
    c.label.style.top = `${(-v.y * 0.5 + 0.5) * innerHeight}px`;
  }
}

/* ---------- selección y ficha ---------- */
const card = $('#card');
function select(c) {
  selected = c; renderLabels();
  if (!c) { card.classList.add('hidden'); flyTo(null); return; }
  const u = unitAt(c.key, level);
  const stack = [1, 2, 3, 4].map((l) => unitAt(c.key, l));
  const price = u.status === 'disponible' ? `<p class="price">${fmtMXN(u.price)}</p>` : u.status === 'vendido' ? '<p class="price" style="color:#e5484d">Vendido</p>' : '<p class="price" style="font-size:22px">Precio por liberar</p>';
  const cta = u.status === 'disponible' ? '✆ Preguntar por este depa' : u.status === 'bloqueado' ? '✆ Avísame cuando se libere' : '✆ Ver otras opciones';
  card.innerHTML = `<button class="x" aria-label="Cerrar">✕</button>
    <p class="unit-sub">${unitSub(u)}</p><h3>${unitTitle(u)}</h3>
    <span class="chip" style="background:${STATUS_COLOR[u.status]}">${STATUS_LABEL[u.status]}</span>${price}
    <ul class="specs"><li><b>2</b>Recámaras</li><li><b>2</b>Baños</li><li><b>Terraza</b>Vista al golf</li><li><b>Cocina</b>Integrada con sala-comedor</li></ul>
    <p class="same">Misma distribución en los <b>4 niveles</b> de esta columna:</p>
    <div class="stack">${stack.map((s) => `<button data-l="${s.level}" class="${s.level === level ? 'on' : ''}" style="--c:${STATUS_COLOR[s.status]}">${s.id}</button>`).join('')}</div>
    <a class="btn btn-wa btn-block" href="${unitWa(u)}" target="_blank" rel="noopener">${cta}</a>
    <a class="btn btn-ghost btn-block btn-sm" href="./">Ver el edificio en el recorrido</a>
    <p class="note" style="font:300 11.5px/1.5 Jost;color:rgba(244,237,225,.5);margin:0">Disponibilidad a ${AS_OF}. Precios sujetos a cambio sin previo aviso.</p>`;
  card.classList.remove('hidden');
  card.querySelector('.x').addEventListener('click', () => select(null));
  card.querySelectorAll('.stack [data-l]').forEach((b) => b.addEventListener('click', () => setLevel(+b.dataset.l)));
  flyTo(c);
  $('#hint').style.opacity = '0';
}
function setLevel(l) {
  level = l;
  document.querySelectorAll('.p-levels button').forEach((b) => b.classList.toggle('on', +b.dataset.l === l));
  renderLabels();
  if (selected) select(selected);
}
document.querySelectorAll('.p-levels button').forEach((b) => b.addEventListener('click', () => setLevel(+b.dataset.l)));

/* ---------- cámara ---------- */
let fly = null;
function flyTo(c) {
  const toT = c ? new THREE.Vector3(X((c.x0 + c.x1) / 2), 0, Z(430)) : new THREE.Vector3(0, 0, 0.5);
  const mobile = innerWidth < 760;
  const toP = c ? toT.clone().add(new THREE.Vector3(mobile ? 0 : 4, mobile ? 21 : 15.5, mobile ? 17 : 15)) : overviewPos();
  if (c && !mobile) toT.x += 3.2; // deja espacio para la ficha a la derecha
  if (c && mobile) toT.z += 3.5;
  fly = { p0: camera.position.clone(), t0: controls.target.clone(), p1: toP, t1: toT, k: 0 };
}
function overviewPos() {
  const aspect = innerWidth / innerHeight, tv = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  const d = Math.max(21 / (tv * aspect), 15 / tv) * 1.02;
  return new THREE.Vector3(aspect < 1 ? 0 : -d * 0.1, d * 0.8, d * 0.6);
}

/* ---------- puntero ---------- */
const ray = new THREE.Raycaster(), ptr = new THREE.Vector2();
let down = null;
canvas.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY, t: performance.now() }; fly = null; });
canvas.addEventListener('pointerup', (e) => {
  if (!down) return; const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y); const dt = performance.now() - down.t; down = null;
  if (moved > 7 || dt > 500) return;
  const c = pickCol(e); select(c && c === selected ? selected : c);
});
canvas.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' && !down) { hoverCol = pickCol(e); canvas.style.cursor = hoverCol ? 'pointer' : ''; } });
function pickCol(e) {
  ptr.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); ray.setFromCamera(ptr, camera);
  const hit = ray.intersectObjects(zoneMeshes, false)[0];
  return hit ? hit.object.userData.col : null;
}
addEventListener('keydown', (e) => { if (e.code === 'Escape') select(null); if (/Digit[1-4]/.test(e.code)) setLevel(+e.code.slice(-1)); });

/* ---------- bucle ---------- */
const clock = new THREE.Clock();
let t = 0;
function frame(dt) {
  t += dt;
  if (fly) {
    fly.k = Math.min(1, fly.k + dt / 1.3); const e = fly.k < 0.5 ? 4 * fly.k ** 3 : 1 - (-2 * fly.k + 2) ** 3 / 2;
    camera.position.lerpVectors(fly.p0, fly.p1, e); controls.target.lerpVectors(fly.t0, fly.t1, e);
    if (fly.k >= 1) fly = null;
  }
  controls.update();
  for (const m of zoneMeshes) {
    const c = m.userData.col, on = c === selected, hv = c === hoverCol;
    const target = on ? 0.16 + Math.sin(t * 3) * 0.05 : hv ? 0.1 : 0;
    m.material.opacity += (target - m.material.opacity) * Math.min(1, dt * 10);
    m.children[0].material.opacity = on ? 1 : hv ? 0.6 : 0;
  }
  placeLabels();
  renderer.render(scene, camera);
}
function tick() { frame(Math.min(clock.getDelta(), 0.05)); requestAnimationFrame(tick); }

/* ---------- arranque ---------- */
Promise.all([wallsReq, new Promise((r) => { manager.onLoad = r; })]).then(([rects]) => {
  buildWalls(rects);
  renderLabels();
  $('#loading').style.opacity = '0'; setTimeout(() => $('#loading').remove(), 700);
  camera.position.set(0, 75, 40); controls.target.set(0, 0, 0.5);
  fly = { p0: camera.position.clone(), t0: controls.target.clone(), p1: overviewPos(), t1: new THREE.Vector3(0, 0, 0.5), k: 0 };
  const q = new URLSearchParams(location.search).get('u');
  const pre = q && UNITS.find((u) => u.id.toUpperCase() === q.toUpperCase() && u.plan);
  if (pre) { setLevel(pre.level); setTimeout(() => select(COLS.find((c) => c.key === pre.plan)), 900); }
  setTimeout(() => { $('#hint').style.opacity = '0'; }, 9000);
}).catch((err) => { $('#loading p').textContent = 'No se pudo cargar la planta. Recarga la página.'; console.error(err); });

addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });
window.__planta = { step: (n = 1, dt = 1 / 30) => { for (let i = 0; i < n; i++) frame(dt); }, select: (k) => select(COLS.find((c) => c.key === k) || null), setLevel, camera, controls };
requestAnimationFrame(tick);
