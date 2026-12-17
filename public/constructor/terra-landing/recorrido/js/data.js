// Datos del recorrido Terra Golf Living.
// Disponibilidad tomada de "DISPONIBILIDAD TERRA Nov 26.pdf" (noviembre 2026).
// Para actualizar: cambia el campo status ('disponible' | 'bloqueado' | 'vendido') y price.

export const WHATSAPP = '523112695246';
export const AS_OF = 'noviembre de 2026';

export const waLink = (text) => `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(text)}`;
export const WA_GENERAL = waLink('Hola, me interesa Terra Golf Living en Mazatlán. ¿Me pueden compartir más información y la disponibilidad actual?');
export const WA_VISITA = waLink('Hola, acabo de hacer el recorrido 3D de Terra Golf Living en Mazatlán y me gustaría agendar una visita o videollamada. ¿Qué horarios tienen?');

// Medidas del render de fachada (px de la imagen original de 1600x900).
// El edificio ocupa x 123..1477 y y 78..860 de ese render.
export const FACADE_PX = { x0: 123, x1: 1477, y0: 78, y1: 860 };

// Columnas de cada departamento en la fachada (px del render) y en la planta.
const COLS = {
  A: [ { col: 1, x0: 862, x1: 1030 }, { col: 2, x0: 1030, x1: 1225 }, { col: 3, x0: 1225, x1: 1455 } ],
  B: [ { col: 1, x0: 548, x1: 738 },  { col: 2, x0: 345, x1: 548 },   { col: 3, x0: 145, x1: 345 } ],
};
const LEVELS = { 1: [715, 812], 2: [606, 702], 3: [497, 592], 4: [386, 482] };
const PH = {
  A: [ { n: 1, x0: 866, x1: 1135 }, { n: 2, x0: 1135, x1: 1436 } ],
  B: [ { n: 1, x0: 468, x1: 734 },  { n: 2, x0: 164, x1: 468 } ],
};
const PH_Y = [212, 365];

const STATUS = {
  // Torre A
  '1A': ['disponible', 3300000], '2A': ['disponible', 3200000], '3A': ['disponible', 3200000],
  '4A': ['disponible', 3300000], '5A': ['disponible', 3200000], '6A': ['disponible', 3200000],
  '7A': ['bloqueado'], '8A': ['bloqueado'], '9A': ['bloqueado'],
  '10A': ['bloqueado'], '11A': ['bloqueado'], '12A': ['bloqueado'],
  'PH A1': ['vendido'], 'PH A2': ['vendido'],
  // Torre B
  '1B': ['bloqueado'], '2B': ['bloqueado'], '3B': ['bloqueado'],
  '4B': ['bloqueado'], '5B': ['bloqueado'], '6B': ['bloqueado'],
  '7B': ['bloqueado'], '8B': ['bloqueado'], '9B': ['bloqueado'],
  '10B': ['bloqueado'], '11B': ['bloqueado'], '12B': ['bloqueado'],
  'PH B1': ['bloqueado'], 'PH B2': ['bloqueado'],
};

export const STATUS_LABEL = { disponible: 'Disponible', bloqueado: 'Próximamente', vendido: 'Vendido' };
export const STATUS_COLOR = { disponible: '#2fbf71', bloqueado: '#f2a65a', vendido: '#e5484d' };

export const fmtMXN = (n) => '$' + n.toLocaleString('en-US') + ' MXN';

export const UNITS = [];
for (const tower of ['A', 'B']) {
  for (let level = 1; level <= 4; level++) {
    for (const c of COLS[tower]) {
      const id = `${(level - 1) * 3 + c.col}${tower}`;
      const [status, price] = STATUS[id];
      UNITS.push({
        id, tower, level, type: 'depto', plan: `${c.col}${tower}`,
        px: { x0: c.x0, x1: c.x1, y0: LEVELS[level][0], y1: LEVELS[level][1] },
        status, price,
      });
    }
  }
  for (const p of PH[tower]) {
    const id = `PH ${tower}${p.n}`;
    const [status, price] = STATUS[id];
    UNITS.push({
      id, tower, level: 5, type: 'ph', plan: null,
      px: { x0: p.x0, x1: p.x1, y0: PH_Y[0], y1: PH_Y[1] },
      status, price,
    });
  }
}

export function unitTitle(u) {
  return u.type === 'ph' ? `Penthouse ${u.tower}${u.id.slice(-1)}` : `Departamento ${u.id}`;
}
export function unitSub(u) {
  return u.type === 'ph' ? `Torre ${u.tower} · Nivel 5 · Penthouse` : `Torre ${u.tower} · Nivel ${u.level}`;
}
export function unitWa(u) {
  const name = u.type === 'ph' ? `penthouse ${u.tower}${u.id.slice(-1)} (Torre ${u.tower})` : `departamento ${u.id} (Torre ${u.tower}, nivel ${u.level})`;
  if (u.status === 'disponible') {
    return waLink(`Hola, me interesa el ${name} de Terra Golf Living, con precio de ${fmtMXN(u.price)}. ¿Me pueden dar más información?`);
  }
  if (u.status === 'bloqueado') {
    return waLink(`Hola, vi el ${name} de Terra Golf Living en el recorrido 3D. ¿Me avisan cuando esté disponible y su precio?`);
  }
  return WA_GENERAL;
}

// Puntos de interés: posición en metros dentro de la escena.
export const HOTSPOTS = [
  { id: 'fachada', name: 'Fachada principal', img: 'assets/fachada.jpg', pos: [0, -5],
    text: 'Bloque principal de 5 niveles: dos torres de 4 niveles más penthouses, unidas por el núcleo con celosía de madera. Mira al jardín central y, al fondo, al campo de golf.',
    link: 'interiores.html?m=depa', linkText: 'Recorrer un depa por dentro' },
  { id: 'villas', name: 'Villas', img: 'assets/int-villa-sala.jpg', pos: [-26.8, -8],
    text: 'Las alas que rodean el jardín central son villas de 140 m² en 2 niveles: 3 recámaras, 2.5 baños y doble altura en sala y comedor. Precio de preventa: $6,700,000 MXN.',
    link: 'interiores.html?m=villa', linkText: 'Recorrer la villa por dentro' },
  { id: 'alberca', name: 'Alberca y lounge', img: 'assets/alberca.jpg', pos: [-19.5, 24.4],
    text: 'Alberca curva de borde infinito con asoleadero, camastros y sombrillas, rodeada de jardín tropical.' },
  { id: 'golf', name: 'Vista al campo de golf', img: 'assets/vista-golf.jpg', pos: [-19, 35.6],
    text: 'Desde el asoleadero, el agua de la alberca se funde con el campo de golf que queda abajo, al pie del talud.' },
  { id: 'terraza', name: 'Terraza con jacuzzi', img: 'assets/aerea-terraza.jpg', pos: [7.6, 40.6],
    text: 'En la azotea del ala oriente: terraza con pérgola de madera, jacuzzi y camastros con vista al campo de golf. Es privada, exclusiva de una villa; no es un área común.' },
  { id: 'juegos', name: 'Área de juegos', img: 'assets/juegos.jpg', pos: [-1.6, -4.4],
    text: 'En el jardín central, entre las dos alas: columpios, casita con resbaladilla y banca circular bajo la sombra de un árbol.' },
  { id: 'terraza-v2', name: 'Terraza privada · Villa 2', img: 'assets/jardin.jpg', pos: [-16.9, 23.2],
    text: 'Terraza privada de la Villa 2, en la planta baja del ala poniente junto a la alberca. Es de uso exclusivo de la villa; no es un área común.',
    link: 'interiores.html?m=villa', linkText: 'Recorrer la villa por dentro' },
  { id: 'terraza-v1', name: 'Terraza privada · Villa 1', img: 'assets/andadores.jpg', pos: [16.8, 41.2],
    text: 'Terraza privada de la Villa 1, al final del ala oriente con vista al campo de golf. Es de uso exclusivo de la villa; no es un área común.',
    link: 'interiores.html?m=villa', linkText: 'Recorrer la villa por dentro' },
  { id: 'acceso', name: 'Acceso principal', img: 'assets/acceso.jpg', pos: [0, -66],
    text: 'Acceso controlado desde la calle. Viendo hacia Terra, a la izquierda está la entrada recta al estacionamiento; al centro, su fachada con el logo de Terra y dos cajones de visitas, y a la derecha sube la rampa techada a la llegada. El estacionamiento tiene planta baja, que lleva a la recepción, y planta alta, que conecta con el nivel 2. No hay sótano.' },
];

export const MISSIONS = [
  { id: 'chapuzon', text: 'Chapotea en la alberca' },
  { id: 'concierge', text: 'Saluda al concierge' },
  { id: 'cowork', text: 'Trabaja en el co-work del rooftop' },
  { id: 'flyer', text: 'Toma un flyer del stand' },
  { id: 'hoyo1', text: 'Juega el hoyo 1 de golf' },
  { id: 'golf', text: 'Admira la vista al golf' },
  { id: 'juegos', text: 'Conoce el área de juegos' },
  { id: 'carrito', text: 'Súbete al carrito de golf' },
  { id: 'depa', text: 'Encuentra un depa disponible' },
  { id: 'puerta', text: 'Entra a un depa desde su puerta' },
  { id: 'heli', text: 'Vuela en helicóptero' },
  { id: 'foto', text: 'Toma una foto aérea Full HD' },
  { id: 'rooftop', text: 'Sube al rooftop de la Torre A' },
  { id: 'atardecer', text: 'Mira un atardecer mazatleco' },
];

// Zonas: al entrar aparece el nombre en pantalla.
export const ZONES = [
  { name: 'Recepción', sub: 'Concierge 24/7', rect: [-4.6, -36, 4.6, -20] },
  { name: 'Alberca', sub: 'Borde infinito al campo de golf', rect: [-30, 22, 9, 41] },
  { name: 'Área de juegos', sub: 'Jardín central', rect: [-5.6, -14.4, 5.6, -3.6] },
  { name: 'Jardín central', sub: 'Terra Golf Living', rect: [-9, -19, 9, 22] },
  { name: 'Estacionamiento', sub: 'PB y planta alta', rect: [-10.2, -50, 22.8, -36] },
  { name: 'Acceso principal', sub: 'Terra Golf Living', rect: [-22, -72, 22, -40] },
  { name: 'Campo de golf', sub: 'Hoyo 1 · Par 3', rect: [-200, 46, 200, 220] },
];

// Lugares de interés para el modo helicóptero. Distancia y tiempo en auto desde Terra: estimados con OSRM sobre la red
// de OpenStreetMap, sin tráfico (a la hora pico puede ser más). Ubicación: OpenStreetMap; las marcadas approx se ubicaron
// por su dirección. x/z: posición en el recorrido (origen en el pin de Terra en Google Maps) (escala real hasta 1.3 km de Terra; más lejos, comprimida a la cuarta parte).
export const POIS = [
  { id: 'mic', name: 'Centro de Convenciones', kind: 'Convenciones · MIC', addr: 'Av. del Delfín 6303', km: 1.0, min: 3, x: 150.2, z: -357.8 },
  { id: 'galerias', name: 'Galerías Mazatlán', kind: 'Centro comercial', addr: 'Av. de la Marina 64', km: 2.0, min: 4, x: 1333.5, z: 14.2 },
  { id: 'sams', name: "Sam's Club y Walmart", kind: 'Supermercado', addr: 'Blvd. Marina Mazatlán 6023', km: 2.5, min: 5, x: 1361.0, z: -326.0 },
  { id: 'medica', name: 'Hospital Médica Marina', kind: 'Hospital', addr: 'Blvd. Marina Mazatlán 2207', km: 3.6, min: 6, x: 1347.8, z: 729.3, approx: true },
  { id: 'cerritos', name: 'Playa Cerritos', kind: 'Playa', addr: '7GRC+R9 Mazatlán', km: 3.6, min: 7, x: -1229.8, z: 842.7 },
  { id: 'hmarina', name: 'Hospital La Marina', kind: 'Hospital', addr: 'Av. Dr. Carlos Canseco 6048', km: 3.8, min: 6, x: 1469.3, z: 200.3, approx: true },
  { id: 'panama', name: 'Restaurante Panamá', kind: 'Restaurante', addr: 'Blvd. Marina Mazatlán 2218, local A', km: 4.4, min: 8, x: 1298.9, z: 764.0, approx: true },
  { id: 'estadio', name: 'Estadio Teodoro Mariscal', kind: 'Estadio', addr: 'Justo Sierra S/N', km: 7.5, min: 13, x: 2436.1, z: 876.6 },
  { id: 'acuario', name: 'Acuario Mazatlán', kind: 'Acuario', addr: 'Av. de los Deportes 111', km: 9.4, min: 14, x: 2664.4, z: 922.5 },
  { id: 'malecon', name: 'Malecón de Mazatlán', kind: 'Malecón', addr: 'Tellería, 82149', km: 10.2, min: 16, x: 2813.0, z: 1044.5 },
];
export const poiMaps = (p) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${p.id === 'cerritos' ? p.addr : `${p.name}, ${p.addr}, Mazatlán`}, Sinaloa`)}`;
