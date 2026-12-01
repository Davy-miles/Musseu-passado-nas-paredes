/* =============================================================================
   layout.js — a planta do museu (dados + consultas espaciais)
   -----------------------------------------------------------------------------
   Coordenadas em metros. Eixo X: oeste (−) → leste (+). Eixo Z: norte (−) →
   sul (+). A entrada fica ao sul (z ≈ 12,8) e o visitante começa na esplanada.
   O prédio está sobre um embasamento: o piso interno fica a F = 1 m do chão.

   Exporta: F, IH, TOP, EXT_TOP, PW, RISE, SD, BUILDING, DOME, FOUNTAIN,
            ROOMS, WALLS, DOORS, ART_WALLS, PLACES, SPAWN, SURFACE_RECTS,
            roomAt(), roomById(), groundAt(), insideBuilding(), surfaceAt(), areaName()
   ========================================================================== */
'use strict';

const F = 1.0;              // altura do piso interno
const IH = 10;              // pé-direito das salas
const TOP = F + IH;         // altura do forro (11 m)
const EXT_TOP = TOP + 0.6;  // topo das paredes externas (platibanda escondida pela cornija)
const PW = 16;              // meia-largura do pórtico e da escadaria
const RISE = F / 6;         // altura de cada degrau
const SD = 1.2;             // profundidade de cada degrau

const BUILDING = { x0: -36.8, x1: 36.8, z0: -70.8, z1: 12.8 };
const DOME = { x: 0, z: -5, r: 7.5 };
const FOUNTAIN = { x: 0, z: 52 };
const SPAWN = { x: 0, z: 60, yaw: 0 };

/* ---------- salas ----------
   rect interno (faces das paredes) · style define piso/parede/forro (ver materials.js e architecture.js)
   sky: claraboias aproximadas [cx, cz, largura, profundidade] (ajustadas à grade do forro) */
const ROOMS = [
  { id: 'hall', name: 'Salão Central · Rotunda', short: 'Rotunda', x0: -11.7, x1: 11.7, z0: -22.3, z1: 12, floor: 'checker', ceiling: 'coffer-white', sky: [], stamp: '☉' },
  { id: 'west', name: 'Ala Oeste · Pintura Neoclássica', short: 'Ala Oeste', x0: -36, x1: -12.3, z0: -21.7, z1: 12, floor: 'parquetHerring', ceiling: 'coffer-ivory', sky: [[-24.15, -13, 7, 4], [-24.15, -4.85, 7, 4], [-24.15, 3.3, 7, 4]], stamp: '⚔' },
  { id: 'east', name: 'Ala Leste · Mito, Paisagem e Filosofia', short: 'Ala Leste', x0: 12.3, x1: 36, z0: -21.7, z1: 12, floor: 'parquetRect', ceiling: 'coffer-sage', sky: [[24.15, -13, 7, 4], [24.15, -4.85, 7, 4], [24.15, 3.3, 7, 4]], stamp: '☘' },
  { id: 'letras', name: 'Galeria das Letras', short: 'Letras', x0: -36, x1: 36, z0: -34, z1: -22.3, floor: 'woodPlanks', ceiling: 'coffer-wood', sky: [[-24, -28.15, 6, 4], [-6, -28.15, 4, 4], [6, -28.15, 4, 4], [24, -28.15, 6, 4]], stamp: '✒' },
  { id: 'ren', name: 'Sala do Renascimento', short: 'Renascimento', x0: -36, x1: -12.3, z0: -70, z1: -34.8, floor: 'terracotta', ceiling: 'coffer-wood', sky: [[-24.15, -46, 6, 4], [-24.15, -58.5, 6, 4]], stamp: '✿' },
  { id: 'gs', name: 'Sala do Grande Século', short: 'Grande Século', x0: -12, x1: 12, z0: -70, z1: -34.8, floor: 'parquetDiag', ceiling: 'painted', sky: [], stamp: '♔' },
  { id: 'neo', name: 'Sala do Neoclassicismo', short: 'Neoclassicismo', x0: 12.3, x1: 36, z0: -70, z1: -34.8, floor: 'mosaic', ceiling: 'coffer-white', sky: [[24.15, -46, 6, 4], [24.15, -58.5, 6, 4]], stamp: '⚜' }
];
const roomById = (id) => ROOMS.find((r) => r.id === id) || null;

/* ---------- paredes (caixas sólidas) ----------
   [x0, x1, z0, z1, y0, y1, faces, opções]
   faces: px/nx/pz/nz = face voltada para +x/−x/+z/−z → id da sala (acabamento interno) ou 'facade'.
   Faces não citadas recebem o acabamento padrão (pedra na fachada, mármore no interior). */
const WALLS = [
  /* fachada oeste (três trechos, um por sala) */
  [-36.8, -36, -22, 12.8, 0, EXT_TOP, { px: 'west', nx: 'facade', pz: 'facade' }, { ext: true }],
  [-36.8, -36, -34.8, -22, 0, EXT_TOP, { px: 'letras', nx: 'facade' }, { ext: true }],
  [-36.8, -36, -70.8, -34.8, 0, EXT_TOP, { px: 'ren', nx: 'facade', nz: 'facade' }, { ext: true }],
  /* fachada leste */
  [36, 36.8, -22, 12.8, 0, EXT_TOP, { nx: 'east', px: 'facade', pz: 'facade' }, { ext: true }],
  [36, 36.8, -34.8, -22, 0, EXT_TOP, { nx: 'letras', px: 'facade' }, { ext: true }],
  [36, 36.8, -70.8, -34.8, 0, EXT_TOP, { nx: 'neo', px: 'facade', nz: 'facade' }, { ext: true }],
  /* fachada principal (sul) com a porta de bronze em x −3…3 */
  [-36, -12.3, 12, 12.8, 0, EXT_TOP, { nz: 'west', pz: 'facade' }, { ext: true }],
  [-12.3, -3, 12, 12.8, 0, EXT_TOP, { nz: 'hall', pz: 'facade' }, { ext: true }],
  [3, 12.3, 12, 12.8, 0, EXT_TOP, { nz: 'hall', pz: 'facade' }, { ext: true }],
  [12.3, 36, 12, 12.8, 0, EXT_TOP, { nz: 'east', pz: 'facade' }, { ext: true }],
  [-3, 3, 12, 12.8, F + 7, EXT_TOP, { nz: 'hall', pz: 'facade' }, { ext: true, solid: false }],
  /* fachada norte (fundos do Anexo) */
  [-36, -12.15, -70.8, -70, 0, EXT_TOP, { pz: 'ren', nz: 'facade' }, { ext: true }],
  [-12.15, 12.15, -70.8, -70, 0, EXT_TOP, { pz: 'gs', nz: 'facade' }, { ext: true }],
  [12.15, 36, -70.8, -70, 0, EXT_TOP, { pz: 'neo', nz: 'facade' }, { ext: true }],
  /* parede entre a Galeria das Letras e o Anexo, com passagem em x −3…3 */
  [-36, -12.15, -34.8, -34, F, TOP, { pz: 'letras', nz: 'ren' }],
  [-12.15, -3, -34.8, -34, F, TOP, { pz: 'letras', nz: 'gs' }],
  [3, 12.15, -34.8, -34, F, TOP, { pz: 'letras', nz: 'gs' }],
  [12.15, 36, -34.8, -34, F, TOP, { pz: 'letras', nz: 'neo' }],
  [-3, 3, -34.8, -34, F + 7, TOP, { pz: 'letras', nz: 'gs' }, { solid: false }],
  /* divisórias Rotunda ↔ alas, com passagem em z −8…−2 */
  [-12.3, -11.7, -22.3, -8, F, TOP, { nx: 'west', px: 'hall', nz: 'letras' }],
  [-12.3, -11.7, -2, 12, F, TOP, { nx: 'west', px: 'hall' }],
  [-12.3, -11.7, -8, -2, F + 7, TOP, { nx: 'west', px: 'hall' }, { solid: false }],
  [11.7, 12.3, -22.3, -8, F, TOP, { px: 'east', nx: 'hall', nz: 'letras' }],
  [11.7, 12.3, -2, 12, F, TOP, { px: 'east', nx: 'hall' }],
  [11.7, 12.3, -8, -2, F + 7, TOP, { px: 'east', nx: 'hall' }, { solid: false }],
  /* paredes alas ↔ Galeria das Letras, com passagens em x ∓27…∓21 */
  [-36, -27, -22.3, -21.7, F, TOP, { pz: 'west', nz: 'letras' }],
  [-21, -12.3, -22.3, -21.7, F, TOP, { pz: 'west', nz: 'letras' }],
  [-27, -21, -22.3, -21.7, F + 7, TOP, { pz: 'west', nz: 'letras' }, { solid: false }],
  [12.3, 21, -22.3, -21.7, F, TOP, { pz: 'east', nz: 'letras' }],
  [27, 36, -22.3, -21.7, F, TOP, { pz: 'east', nz: 'letras' }],
  [21, 27, -22.3, -21.7, F + 7, TOP, { pz: 'east', nz: 'letras' }, { solid: false }],
  /* divisórias do Anexo (duas passagens cada) */
  [-12.3, -12, -70, -63, F, TOP, { nx: 'ren', px: 'gs' }],
  [-12.3, -12, -58, -46, F, TOP, { nx: 'ren', px: 'gs' }],
  [-12.3, -12, -41, -34.8, F, TOP, { nx: 'ren', px: 'gs' }],
  [-12.3, -12, -63, -58, F + 6.4, TOP, { nx: 'ren', px: 'gs' }, { solid: false }],
  [-12.3, -12, -46, -41, F + 6.4, TOP, { nx: 'ren', px: 'gs' }, { solid: false }],
  [12, 12.3, -70, -63, F, TOP, { nx: 'gs', px: 'neo' }],
  [12, 12.3, -58, -46, F, TOP, { nx: 'gs', px: 'neo' }],
  [12, 12.3, -41, -34.8, F, TOP, { nx: 'gs', px: 'neo' }],
  [12, 12.3, -63, -58, F + 6.4, TOP, { nx: 'gs', px: 'neo' }, { solid: false }],
  [12, 12.3, -46, -41, F + 6.4, TOP, { nx: 'gs', px: 'neo' }, { solid: false }]
];

/* ---------- vãos de passagem ----------
   axis: 'x' = parede perpendicular ao eixo X (plano x = c); 'z' = plano z = c
   a…b: extensão do vão ao longo da parede · t: espessura · h: altura do vão */
const DOORS = [
  { id: 'entrada', axis: 'z', c: 12.4, t: 0.8, a: -3, b: 3, h: 7, rooms: ['hall', null] },
  { id: 'hall-west', axis: 'x', c: -12, t: 0.6, a: -8, b: -2, h: 7, rooms: ['hall', 'west'] },
  { id: 'hall-east', axis: 'x', c: 12, t: 0.6, a: -8, b: -2, h: 7, rooms: ['hall', 'east'] },
  { id: 'west-letras', axis: 'z', c: -22, t: 0.6, a: -27, b: -21, h: 7, rooms: ['west', 'letras'] },
  { id: 'east-letras', axis: 'z', c: -22, t: 0.6, a: 21, b: 27, h: 7, rooms: ['east', 'letras'] },
  { id: 'letras-gs', axis: 'z', c: -34.4, t: 0.8, a: -3, b: 3, h: 7, rooms: ['letras', 'gs'] },
  { id: 'gs-ren-s', axis: 'x', c: -12.15, t: 0.3, a: -46, b: -41, h: 6.4, rooms: ['gs', 'ren'] },
  { id: 'gs-ren-n', axis: 'x', c: -12.15, t: 0.3, a: -63, b: -58, h: 6.4, rooms: ['gs', 'ren'] },
  { id: 'gs-neo-s', axis: 'x', c: 12.15, t: 0.3, a: -46, b: -41, h: 6.4, rooms: ['gs', 'neo'] },
  { id: 'gs-neo-n', axis: 'x', c: 12.15, t: 0.3, a: -63, b: -58, h: 6.4, rooms: ['gs', 'neo'] }
];
const CASING = 0.38;   // largura do alizar (moldura de mármore em volta das passagens)

/* ---------- paredes disponíveis para pinturas ----------
   cada trecho: a → b (pontos [x,z] na face da parede) e n = normal para dentro da sala.
   Trechos reservados para portas, móveis e placas já foram descontados. */
const ART_WALLS = {
  west: [
    { a: [-36, -20.4], b: [-36, 10.8], n: [1, 0] },
    { a: [-12.3, 10.8], b: [-12.3, -0.9], n: [-1, 0] },
    { a: [-12.3, -9.1], b: [-12.3, -20.4], n: [-1, 0] },
    { a: [-34.8, 12], b: [-13.6, 12], n: [0, -1] },
    { a: [-34.8, -21.7], b: [-28, -21.7], n: [0, 1] },
    { a: [-20, -21.7], b: [-13.6, -21.7], n: [0, 1] }
  ],
  east: [
    { a: [36, 10.8], b: [36, -20.4], n: [-1, 0] },
    { a: [12.3, -0.9], b: [12.3, 10.8], n: [1, 0] },
    { a: [12.3, -20.4], b: [12.3, -9.1], n: [1, 0] },
    { a: [13.6, 12], b: [34.8, 12], n: [0, -1] },
    { a: [28, -21.7], b: [34.8, -21.7], n: [0, 1] },
    { a: [13.6, -21.7], b: [20, -21.7], n: [0, 1] }
  ],
  letras: [
    { a: [-34.8, -22.3], b: [-28, -22.3], n: [0, -1] },
    { a: [-20, -22.3], b: [-12.8, -22.3], n: [0, -1] },
    { a: [12.8, -22.3], b: [20, -22.3], n: [0, -1] },
    { a: [28, -22.3], b: [34.8, -22.3], n: [0, -1] }
  ],
  ren: [
    { a: [-36, -69], b: [-36, -35.8], n: [1, 0] },
    { a: [-35, -70], b: [-13.3, -70], n: [0, 1] },
    { a: [-13.3, -34.8], b: [-35, -34.8], n: [0, -1] },
    { a: [-12.3, -57.1], b: [-12.3, -46.9], n: [-1, 0] }
  ],
  gs: [
    { a: [-10.8, -70], b: [10.8, -70], n: [0, 1] },
    { a: [-10.8, -34.8], b: [-3.9, -34.8], n: [0, -1] },
    { a: [3.9, -34.8], b: [10.8, -34.8], n: [0, -1] },
    { a: [-12, -69], b: [-12, -63.9], n: [1, 0] },
    { a: [12, -63.9], b: [12, -69], n: [-1, 0] },
    { a: [-12, -40.1], b: [-12, -35.8], n: [1, 0] },
    { a: [12, -35.8], b: [12, -40.1], n: [-1, 0] }
  ],
  neo: [
    { a: [36, -35.8], b: [36, -69], n: [-1, 0] },
    { a: [13.3, -70], b: [35, -70], n: [0, 1] },
    { a: [35, -34.8], b: [13.3, -34.8], n: [0, -1] },
    { a: [12.3, -46.9], b: [12.3, -57.1], n: [1, 0] }
  ]
};

/* ---------- lugares do teleporte: [nome, x, z, direção do olhar (rad; 0 = norte)] ---------- */
const PLACES = [
  ['Esplanada (início)', 0, 60, 0],
  ['Fonte', 0, 44, 0],
  ['Pórtico', 0, 16.5, 0],
  ['Rotunda (cúpula)', 0, 7, 0],
  ['Ala Oeste · Pintura Neoclássica', -20, -5, Math.PI / 2],
  ['Ala Leste · Mito, Paisagem e Filosofia', 20, -5, -Math.PI / 2],
  ['Galeria das Letras', 0, -25, 0],
  ['Sala do Renascimento', -20, -52, Math.PI / 2],
  ['Sala do Grande Século', 0, -40, 0],
  ['Sala do Neoclassicismo', 20, -52, -Math.PI / 2],
  ['Jardim lateral', -46, -5, Math.PI / 2]
];

/* retângulos de superfície especiais (tapetes etc.), preenchidos por decor.js: {x0,x1,z0,z1,surf} */
const SURFACE_RECTS = [];

/* ---------- consultas ---------- */
/** sala que contém o ponto (ou null do lado de fora) */
function roomAt(x, z) {
  for (const r of ROOMS) if (x >= r.x0 - 0.05 && x <= r.x1 + 0.05 && z >= r.z0 - 0.05 && z <= r.z1 + 0.05) return r;
  /* dentro de um vão de porta: considera a sala mais próxima */
  if (insideBuilding(x, z)) {
    let best = null, bd = 1e9;
    for (const r of ROOMS) {
      const dx = Math.max(r.x0 - x, 0, x - r.x1), dz = Math.max(r.z0 - z, 0, z - r.z1), d = dx + dz;
      if (d < bd) { bd = d; best = r; }
    }
    return best;
  }
  return null;
}

const insideBuilding = (x, z) => x > BUILDING.x0 + 0.6 && x < BUILDING.x1 - 0.6 && z > BUILDING.z0 + 0.6 && z < BUILDING.z1 - 0.4;

/** altura do chão em (x, z): degraus da escadaria, pórtico e piso interno */
function groundAt(x, z) {
  if (Math.abs(x) <= PW + 0.2) {
    if (z <= 21 && z >= 12) return F;
    if (z > 21 && z < 21 + 5 * SD) { const i = Math.floor((z - 21) / SD); return F - (i + 1) * RISE; }
  }
  if (x > BUILDING.x0 && x < BUILDING.x1 && z > BUILDING.z0 && z < BUILDING.z1) return F;
  return 0;
}

/** tipo de superfície sob os pés (define o som dos passos) */
function surfaceAt(x, z) {
  for (const s of SURFACE_RECTS) if (x > s.x0 && x < s.x1 && z > s.z0 && z < s.z1) return s.surf;
  const r = insideBuilding(x, z) ? roomAt(x, z) : null;
  if (r) {
    return { checker: 'marble', mosaic: 'stone', terracotta: 'terracotta', woodPlanks: 'wood', parquetHerring: 'parquet', parquetRect: 'parquet', parquetDiag: 'parquet' }[r.floor] || 'marble';
  }
  if (Math.abs(x) <= PW && z > 12 && z <= 27) return 'marble';
  if (Math.hypot(x - FOUNTAIN.x, z - FOUNTAIN.z) < 12) return 'stone';
  if (z > 27 && z < 80 && Math.abs(x) < 30) return 'stone';
  if (Math.abs(Math.abs(x) - 30) < 3 || (Math.abs(x) < 2.6 && z > 80) || (z < 12.8 && z > -80 && Math.abs(x) < 50)) return 'gravel';
  return 'grass';
}

/** nome do lugar para o HUD */
function areaName(x, z) {
  const r = insideBuilding(x, z) ? roomAt(x, z) : null;
  if (r) return r.name;
  if (Math.hypot(x - FOUNTAIN.x, z - FOUNTAIN.z) < 9) return 'Fonte da Esplanada';
  if (Math.abs(x) <= PW + 1 && z > 12 && z <= 27) return 'Pórtico e escadaria';
  if (z > 27 && Math.abs(x) < 32) return 'Esplanada do museu';
  return 'Jardins do museu';
}
