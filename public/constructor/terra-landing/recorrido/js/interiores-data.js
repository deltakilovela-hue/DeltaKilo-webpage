// Distribución del departamento tipo y de la villa, medida sobre los renders
// cenitales del desarrollador (assets/int-depa-planta.jpg e int-villa-planta.jpg).
// Todas las coordenadas están en píxeles de esos renders; `s` convierte a metros.
// face: hacia dónde mira el frente del mueble (n = arriba del render, s = abajo, e = derecha, w = izquierda).

import { waLink, UNITS, unitSub, unitWa, STATUS_LABEL } from './data.js';

export const MODELS = {
  depa: {
    key: 'depa',
    name: 'Departamento',
    sub: '2 recámaras · 2 baños · terraza',
    s: 0.0135, cx: 625, cy: 360,
    wallH: 2.7,
    env: 'torre',
    sun: [-9, 7, 5],
    wa: waLink('Hola, vi el departamento en 3D de Terra Golf Living (2 recámaras con terraza) y me gustaría saber precio y disponibilidad.'),
    renders: [
      { src: 'assets/int-depa-comedor.jpg', cap: 'Comedor del departamento' },
      { src: 'assets/int-recamara.jpg', cap: 'Recámara' },
      { src: 'assets/int-depa-planta.jpg', cap: 'Planta amueblada (render previo a la cocina en L)' },
    ],
    floors: [
      { r: [190, 182, 742, 530], m: 'tile' },
      { r: [742, 228, 936, 530], m: 'tile' },
      { r: [936, 182, 1174, 530], m: 'tile' },
      { r: [62, 182, 190, 530], m: 'deck' },
      { r: [743, 234, 834, 318], m: 'terrazzo', dy: 0.01 },
      { r: [850, 234, 936, 323], m: 'terrazzo', dy: 0.01 },
    ],
    ceilings: [[190, 168, 742, 545], [742, 222, 936, 545], [936, 168, 1188, 545], [60, 168, 190, 545]],
    walls: [
      // exteriores
      { r: [60, 168, 742, 182], out: 'n' },
      { r: [742, 222, 950, 234], out: 'n' },
      { r: [936, 168, 950, 234], out: 'w' },
      { r: [936, 168, 1188, 182], out: 'n' },
      { r: [1174, 168, 1188, 545], out: 'e', win: [[192, 252, 0.95, 2.2], [360, 402, 0.95, 2.2]] },
      { r: [60, 530, 1188, 545], out: 's', doors: [[1022, 1082, 2.25, 'leaf']] },
      { r: [60, 182, 66, 530], kind: 'rail', out: 'w' },
      { r: [186, 182, 194, 530], kind: 'glass', mull: 87, open: [356, 443], out: 'w' },
      // interiores
      { r: [510, 182, 524, 455] },
      { r: [510, 443, 743, 455], doors: [[668, 726]] },
      { r: [728, 168, 743, 455] },
      { r: [834, 228, 850, 445] },
      { r: [936, 234, 950, 455] },
      { r: [743, 443, 1174, 455], doors: [[745, 798], [856, 906], [962, 1022]] },
      { r: [788, 309, 834, 323] },
      { r: [745, 316, 788, 321], kind: 'shower' },
      { r: [852, 321, 908, 326], kind: 'shower' },
    ],
    furniture: [
      // sala
      { t: 'rug', r: [213, 236, 354, 377] },
      { t: 'tvConsole', r: [210, 184, 335, 212], face: 's' },
      { t: 'tv', at: [272, 184], face: 's', w: 1.4, y: 1.25 },
      { t: 'sofa', r: [222, 316, 354, 375], face: 'n' },
      { t: 'coffeeRound', at: [266, 268], rad: 0.26, h: 0.42 },
      { t: 'coffeeRound', at: [294, 283], rad: 0.32, h: 0.34 },
      { t: 'olive', at: [208, 202], h: 2.1 },
      // comedor
      { t: 'tableRound', at: [276, 457], d: 1.1 },
      { t: 'chairWish', at: [276, 457], ring: 0.62, angles: [45, 135, 225, 315] },
      { t: 'pendant', at: [276, 457], y: 1.95 },
      { t: 'olive', at: [208, 510], h: 1.9 },
      // cocina
      // cocina en L sin isla (se retira el muro del antiguo cuarto de lavado, indicación del cliente)
      { t: 'counter', r: [349, 184, 510, 222], face: 's', cooktop: 0.3, sink: 0.72, shelves: true },
      { t: 'counter', r: [472, 222, 510, 277], face: 'w' },
      { t: 'column', r: [483, 277, 510, 395], face: 'w' },
      { t: 'pantry', r: [470, 397, 510, 443], face: 'w' },
      // recámara principal
      { t: 'rug', r: [548, 278, 712, 384] },
      { t: 'bed', at: [629, 268], face: 's', w: 1.75, d: 2.1 },
      { t: 'nightRound', at: [550, 222] }, { t: 'nightRound', at: [708, 222] },
      { t: 'art', at: [550, 182], face: 's', y: 1.55 }, { t: 'art', at: [708, 182], face: 's', y: 1.55 },
      { t: 'wardrobe', r: [524, 400, 665, 443], face: 'n' },
      // baño 1
      { t: 'shower', at: [790, 236], face: 's' },
      { t: 'toilet', at: [800, 357], face: 'w' },
      { t: 'vanity', r: [802, 392, 834, 443], face: 'w' },
      // baño 2
      { t: 'shower', at: [893, 236], face: 's' },
      { t: 'toilet', at: [886, 418], face: 'n' },
      { t: 'vanity', r: [850, 334, 870, 440], face: 'e', narrow: true },
      // recámara 2
      { t: 'rug', r: [955, 280, 1084, 384] },
      { t: 'bed', at: [1014, 268], face: 's', w: 1.6, d: 2.05 },
      { t: 'nightBox', at: [1092, 214], face: 's' },
      { t: 'art', at: [1090, 182], face: 's', y: 1.6, small: true },
      { t: 'wardrobe', r: [1028, 404, 1174, 443], face: 'n' },
      // acceso
      { t: 'wardrobe', r: [1097, 466, 1174, 530], face: 'w' },
      { t: 'plantSmall', at: [1050, 470] },
      // terraza
      { t: 'lounge', at: [112, 268], face: 'e' },
      { t: 'lounge', at: [112, 360], face: 'e' },
      { t: 'coffeeRound', at: [118, 314], rad: 0.22, h: 0.45, m: 'travertine' },
      { t: 'plantSmall', at: [90, 205] },
      { t: 'olive', at: [92, 500], h: 1.7 },
    ],
    rooms: [
      { id: 'terraza', name: 'Terraza', r: [66, 182, 186, 530], desc: 'Terraza privada con cancel corredizo de piso a techo hacia la sala.', walk: [140, 470, 25] },
      { id: 'sala', name: 'Sala', r: [194, 182, 345, 380], desc: 'Sala abierta con muro para pantalla, iluminada por el ventanal de la terraza.', walk: [300, 420, -5] },
      { id: 'comedor', name: 'Comedor', r: [194, 380, 345, 530], desc: 'Comedor para 4 junto al ventanal, integrado con la cocina.', render: 0, walk: [420, 470, 270] },
      { id: 'cocina', name: 'Cocina en L', r: [345, 182, 510, 455], desc: 'Cocina en L abierta a la sala y al comedor, sin isla: parrilla, tarja, repisas, columna de refrigerador y horno, y alacena.', walk: [455, 480, 330] },
      { id: 'rec1', name: 'Recámara principal', r: [524, 182, 728, 443], desc: 'Cama king, burós, clóset de piso a techo y baño junto a la recámara.', render: 1, walk: [700, 425, 335] },
      { id: 'bano1', name: 'Baño 1', r: [743, 234, 834, 443], desc: 'Regadera con cancel de cristal, lavabo de mármol y piso de terrazo.', walk: [770, 410, 0] },
      { id: 'bano2', name: 'Baño 2', r: [850, 234, 936, 443], desc: 'Regadera con cancel de cristal y lavabo de mármol.', walk: [895, 350, 330] },
      { id: 'rec2', name: 'Recámara 2', r: [950, 182, 1174, 443], desc: 'Cama queen, buró, clóset y ventanas al exterior.', render: 1, walk: [1130, 385, 315] },
      { id: 'acceso', name: 'Acceso', r: [524, 455, 1174, 530], desc: 'Pasillo de acceso con clóset de blancos, que reparte a las recámaras y baños.', walk: [1060, 495, 270] },
    ],
  },

  villa: {
    key: 'villa',
    name: 'Villa',
    sub: '140 m² · 3 recámaras · 2.5 baños · preventa $6,700,000 MXN',
    s: 0.0155, cx: 375, cy: 295,
    wallH: 2.75, slab: 0.25, levelH: 3.0,
    env: 'jardin',
    sun: [-9, 8, 6],
    wa: waLink('Hola, vi la villa en 3D de Terra Golf Living (140 m², 3 recámaras, 2.5 baños, preventa de $6,700,000 MXN) y me gustaría más información y disponibilidad.'),
    renders: [
      { src: 'assets/int-villa-doble.jpg', cap: 'Sala a doble altura y escalera' },
      { src: 'assets/int-villa-sala.jpg', cap: 'Sala, comedor y cocina' },
      { src: 'assets/int-villa-rec1.jpg', cap: 'Recámara' },
      { src: 'assets/int-villa-rec2.jpg', cap: 'Recámara' },
      { src: 'assets/int-recamara.jpg', cap: 'Recámara' },
      { src: 'assets/int-villa-planta.jpg', cap: 'Planta baja y planta alta amuebladas' },
    ],
    floors: [
      { r: [53, 60, 698, 530], m: 'tile' },
      { r: [612, 60, 698, 141], m: 'terrazzo', dy: 0.01 },
      { r: [-60, 60, 55, 530], m: 'deck', y: -0.12, ext: true },
      // planta alta (losa)
      { r: [290, 52, 706, 470], m: 'tile', lv: 1, slab: true },
      { r: [360, 470, 706, 538], m: 'tile', lv: 1, slab: true },
      { r: [632, 60, 698, 140], m: 'terrazzo', lv: 1, dy: 0.01 },
      { r: [620, 150, 698, 240], m: 'terrazzo', lv: 1, dy: 0.01 },
    ],
    ceilings: [[45, 52, 706, 538, 5.75]],
    stairs: { r: [100, 475, 360, 530], dir: 'e', rise: 3.0, steps: 17 },
    walls: [
      // exteriores a doble altura
      { r: [45, 52, 706, 60], out: 'n', h: 5.75, doors: [[342, 396, 2.4, 'leaf']] },
      { r: [698, 60, 706, 530], out: 'e', h: 5.75, win: [[372, 452, 0.9, 2.2], [330, 400, 3.9, 5.2]] },
      { r: [45, 530, 706, 538], out: 's', h: 5.75 },
      { r: [45, 60, 53, 470], kind: 'glass', mull: 68, h: 5.75, transom: 2.95, open: [334, 402], out: 'w' },
      { r: [45, 470, 53, 530], out: 'w', h: 5.75 },
      // planta baja
      { r: [325, 177, 404, 199] },
      { r: [404, 60, 412, 530], doors: [[122, 168]] },
      { r: [470, 60, 478, 288], doors: [[122, 168], [214, 256]] },
      { r: [478, 186, 604, 194] },
      { r: [604, 60, 612, 288] },
      { r: [412, 280, 698, 288], doors: [[420, 462], [622, 666]] },
      { r: [612, 139, 660, 143], kind: 'shower' },
      // planta alta
      { r: [290, 60, 298, 288], lv: 1 },
      { r: [536, 60, 544, 288], lv: 1, doors: [[99, 140]] },
      { r: [544, 140, 698, 148], lv: 1 },
      { r: [290, 280, 698, 288], lv: 1, doors: [[306, 350], [560, 606]] },
      { r: [412, 288, 420, 530], lv: 1, doors: [[330, 378]] },
      { r: [290, 288, 296, 470], kind: 'rail', lv: 1, out: 'w' },
      { r: [290, 466, 360, 472], kind: 'rail', lv: 1 },
      { r: [632, 60, 636, 124], kind: 'shower', lv: 1 },
      { r: [618, 150, 622, 240], kind: 'shower', lv: 1 },
      { r: [622, 238, 698, 242], kind: 'shower', lv: 1 },
    ],
    furniture: [
      // sala
      { t: 'tvConsole', r: [100, 62, 250, 90], face: 's' },
      { t: 'tv', at: [175, 60], face: 's', w: 1.5, y: 1.3 },
      { t: 'rug', r: [100, 118, 262, 250] },
      { t: 'coffeeRound', at: [178, 172], rad: 0.34, h: 0.4 },
      { t: 'sofa', r: [112, 205, 240, 262], face: 'n' },
      { t: 'armchair', at: [258, 170], face: 'w' },
      { t: 'olive', at: [70, 80], h: 2.6 },
      // comedor
      { t: 'tableRect', r: [140, 299, 194, 425] },
      { t: 'chairUph', at: [124, 320], face: 'e' }, { t: 'chairUph', at: [124, 362], face: 'e' }, { t: 'chairUph', at: [124, 404], face: 'e' },
      { t: 'chairUph', at: [210, 320], face: 'w' }, { t: 'chairUph', at: [210, 362], face: 'w' }, { t: 'chairUph', at: [210, 404], face: 'w' },
      { t: 'olive', at: [74, 282], h: 2.2 },
      // cocina
      { t: 'island', r: [248, 285, 292, 402], face: 'w', top: 'sink' },
      { t: 'stool', at: [234, 308] }, { t: 'stool', at: [234, 343] }, { t: 'stool', at: [234, 378] },
      { t: 'counter', r: [366, 199, 404, 372], face: 'w', cooktop: 0.45, shelves: true },
      { t: 'column', r: [366, 372, 404, 470], face: 'w' },
      // recibidor
      { t: 'plantSmall', at: [336, 80] },
      // medio baño de visitas
      { t: 'vanity', r: [482, 62, 536, 88], face: 's' },
      { t: 'toilet', at: [578, 90], face: 's' },
      // vestidor de la recámara principal (PB)
      { t: 'wardrobe', r: [482, 238, 600, 280], face: 'n', louver: true },
      { t: 'wardrobe', r: [566, 196, 600, 236], face: 'w' },
      // baño de la recámara principal (PB)
      { t: 'shower', at: [655, 66], face: 's' },
      { t: 'toilet', at: [662, 196], face: 'w' },
      { t: 'vanity', r: [664, 222, 698, 280], face: 'w' },
      // recámara principal (PB)
      { t: 'tvConsole', r: [452, 288, 602, 306], face: 's', h: 0.4 },
      { t: 'tv', at: [527, 288], face: 's', w: 1.2, y: 1.2 },
      { t: 'rug', r: [440, 386, 594, 492] },
      { t: 'bed', at: [516, 466], face: 'n', w: 1.75, d: 2.0 },
      { t: 'nightBox', at: [440, 514], face: 'n' }, { t: 'nightBox', at: [594, 514], face: 'n' },
      { t: 'wardrobe', r: [660, 300, 698, 400], face: 'w' },
      // ---- planta alta ----
      // recámara 2
      { t: 'rug', lv: 1, r: [345, 118, 486, 262] },
      { t: 'bed', lv: 1, at: [415, 128], face: 's', w: 1.8, d: 2.0 },
      { t: 'nightRound', lv: 1, at: [340, 82] }, { t: 'nightRound', lv: 1, at: [490, 82] },
      { t: 'art', lv: 1, at: [340, 60], face: 's', y: 1.55 }, { t: 'art', lv: 1, at: [490, 60], face: 's', y: 1.55 },
      { t: 'desk', lv: 1, r: [298, 108, 326, 240], face: 'e' },
      { t: 'chairUph', lv: 1, at: [338, 176], face: 'w' },
      { t: 'wardrobe', lv: 1, r: [468, 252, 536, 280], face: 'n' },
      // baño de la recámara 2
      { t: 'vanity', lv: 1, r: [548, 62, 598, 88], face: 's' },
      { t: 'toilet', lv: 1, at: [612, 120], face: 'n' },
      { t: 'shower', lv: 1, at: [680, 66], face: 's' },
      // baño de la recámara 3
      { t: 'vanity', lv: 1, r: [544, 152, 572, 226], face: 'e' },
      { t: 'toilet', lv: 1, at: [596, 168], face: 's' },
      { t: 'shower', lv: 1, at: [680, 156], face: 's' },
      // estudio / pasillo
      { t: 'plantSmall', lv: 1, at: [394, 300] },
      { t: 'lounge', lv: 1, at: [330, 400], face: 'e', indoor: true },
      // recámara 3
      { t: 'tvConsole', lv: 1, r: [440, 288, 548, 306], face: 's', h: 0.4 },
      { t: 'tv', lv: 1, at: [494, 288], face: 's', w: 1.1, y: 1.2 },
      { t: 'rug', lv: 1, r: [470, 386, 616, 500] },
      { t: 'bed', lv: 1, at: [543, 464], face: 'n', w: 1.65, d: 2.05 },
      { t: 'nightBox', lv: 1, at: [474, 514], face: 'n' }, { t: 'nightBox', lv: 1, at: [612, 514], face: 'n' },
      { t: 'dresser', lv: 1, r: [656, 420, 698, 524], face: 'w' },
    ],
    rooms: [
      { id: 'sala', name: 'Sala a doble altura', r: [53, 60, 290, 270], desc: 'Sala con ventanal de doble altura hacia el jardín y muro para pantalla.', render: 0, walk: [78, 125, 125] },
      { id: 'comedor', name: 'Comedor', r: [53, 270, 240, 470], desc: 'Comedor para 6 bajo la doble altura, junto a la isla de la cocina.', render: 1, walk: [270, 440, 300] },
      { id: 'cocina', name: 'Cocina', r: [240, 199, 404, 470], desc: 'Isla con tarja y barra para 3, cocina lineal con parrilla, repisas flotantes y columna de refrigerador.', render: 1, walk: [320, 445, 350], cover: true },
      { id: 'recibidor', name: 'Recibidor', r: [325, 60, 404, 177], desc: 'Entrada principal con vista directa a la sala y al ventanal.', walk: [370, 120, 220], cover: true },
      { id: 'mediobano', name: 'Medio baño de visitas', r: [478, 60, 604, 186], desc: 'Medio baño para visitas en planta baja, con acceso desde el pasillo del recibidor.', walk: [512, 152, 0], cover: true },
      { id: 'vestidor', name: 'Vestidor', r: [478, 194, 604, 280], desc: 'Vestidor de la recámara principal de planta baja, con clósets de piso a techo.', walk: [530, 216, 0], cover: true },
      { id: 'banopb', name: 'Baño recámara principal', r: [612, 60, 698, 280], desc: 'Baño completo de la recámara principal: regadera con cancel y lavabo de mármol.', walk: [640, 260, 10], cover: true },
      { id: 'rec1', name: 'Recámara principal', r: [412, 288, 698, 530], desc: 'Recámara principal en planta baja, con baño completo, vestidor y pantalla.', render: 2, walk: [630, 320, 222], cover: true },
      { id: 'escalera', name: 'Escalera', r: [53, 475, 360, 530], desc: 'Escalera en L con barandal macizo que sube junto al comedor.', render: 0, walk: [76, 505, 90] },
      { id: 'rec2', lv: 1, name: 'Recámara 2', r: [298, 60, 536, 280], desc: 'Cama king, escritorio, clóset y baño completo.', render: 3, walk: [335, 262, 40] },
      { id: 'banoppal', lv: 1, name: 'Baño recámara 2', r: [544, 60, 698, 140], desc: 'Baño de la recámara 2.', walk: [566, 118, 60] },
      { id: 'bano2', lv: 1, name: 'Baño recámara 3', r: [544, 148, 698, 280], desc: 'Baño completo con regadera amplia de cristal, junto a la recámara 3.', walk: [583, 262, 0] },
      { id: 'estudio', lv: 1, name: 'Estudio / mezzanine', r: [298, 288, 412, 470], desc: 'Mezzanine con vista a la sala a doble altura; espacio para leer o trabajar.', walk: [395, 430, 280] },
      { id: 'rec3', lv: 1, name: 'Recámara 3', r: [420, 288, 698, 530], desc: 'Recámara con pantalla, cómoda y ventana al jardín.', render: 4, walk: [450, 350, 140] },
    ],
  },
};

// ?u=1A (enlaces desde la ficha de cada departamento): el modelo del depa muestra esa unidad
{
  const q = new URLSearchParams(location.search).get('u');
  const u = q && UNITS.find((x) => x.id.toUpperCase() === q.toUpperCase() && x.type !== 'ph');
  if (u) {
    MODELS.depa.name = `Departamento ${u.id}`;
    MODELS.depa.sub = `${unitSub(u)} · ${STATUS_LABEL[u.status]}`;
    MODELS.depa.wa = unitWa(u);
  }
}
