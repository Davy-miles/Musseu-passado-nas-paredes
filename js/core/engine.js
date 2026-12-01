/* =============================================================================
   engine.js — núcleo 3D: qualidade gráfica, renderer, cena, câmera e estado
   -----------------------------------------------------------------------------
   Exporta (globais): QUALITY, qualityName, Q, GFX, renderer, scene, camera,
   LAYER, G (estado do jogo), Hooks, Loading, loadTex(), MAX_ANISO, IS_WEBGL2.
   ========================================================================== */
'use strict';

/* ---------- predefinições de qualidade ----------
   pr: limite de pixel ratio · shadow: resolução do mapa de sombra do sol
   spots/points: tamanho das "piscinas" de luzes reais · spotShadows: quantos holofotes projetam sombra
   bloom/ao/refl: efeitos (refl = escala da resolução do reflexo do piso; 0 = desligado)
   tex: resolução das texturas fotográficas · art/artHi: largura das pinturas (normal/de perto)
   models: carrega modelos 3D reais · grass/trees: densidade da vegetação · probes: reflexos por sala */
const QUALITY = {
  low:   { label: 'Baixa',       pr: 1,    shadow: 1024, spots: 2, points: 2, spotShadows: 0, bloom: false, ao: false, refl: 0,   post: false, tex: '1k', art: 640,  artHi: 1280, models: false, grass: .35, trees: .5, probes: false },
  med:   { label: 'Média',       pr: 1.25, shadow: 2048, spots: 4, points: 3, spotShadows: 1, bloom: true,  ao: false, refl: 0,   post: true,  tex: '1k', art: 1024, artHi: 2048, models: true,  grass: .7,  trees: .8, probes: true },
  high:  { label: 'Alta',        pr: 1.5,  shadow: 4096, spots: 6, points: 4, spotShadows: 2, bloom: true,  ao: true,  refl: .5,  post: true,  tex: '2k', art: 1280, artHi: 2560, models: true,  grass: 1,   trees: 1,  probes: true },
  ultra: { label: 'Ultra (RTX)', pr: 2,    shadow: 4096, spots: 8, points: 6, spotShadows: 3, bloom: true,  ao: true,  refl: .75, post: true,  tex: '2k', art: 2048, artHi: 4096, models: true,  grass: 1.3, trees: 1.2, probes: true }
};
let qualityName = Store.get('q', 'med');
if (!QUALITY[qualityName]) qualityName = 'med';
const Q = QUALITY[qualityName];

/* ---------- efeitos ligáveis no menu Ajustes (sobrepõem a predefinição) ---------- */
const GFX = (() => {
  const o = Store.get('gfx', {});
  const pick = (k, def) => (typeof o[k] === 'boolean' ? o[k] : def);
  return {
    refl: pick('refl', Q.refl > 0),          // reflexos planares no piso (estilo "RTX")
    ao: pick('ao', Q.ao),                    // oclusão de ambiente em espaço de tela
    bloom: pick('bloom', Q.bloom),           // brilho em luzes fortes
    fx: pick('fx', true),                    // vinheta, grão de filme, aberração cromática
    volumetric: pick('volumetric', true),    // feixes de luz e poeira
    save() { Store.set('gfx', { refl: this.refl, ao: this.ao, bloom: this.bloom, fx: this.fx, volumetric: this.volumetric }); }
  };
})();

/* ---------- renderer ---------- */
const renderer = new THREE.WebGLRenderer({
  antialias: !Q.post,                    // com pós-processamento usamos SMAA
  powerPreference: 'high-performance',
  stencil: false
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, Q.pr));
renderer.outputEncoding = THREE.sRGBEncoding;
renderer.toneMapping = THREE.ACESFilmicToneMapping;   // post.js troca por tone mapping próprio (HDR)
renderer.toneMappingExposure = 1;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false;                // atualizamos 1x por quadro (ver main.js)
renderer.domElement.className = 'view';
renderer.domElement.setAttribute('aria-label', 'Vista 3D do museu');
document.body.insertBefore(renderer.domElement, document.body.firstChild);

const IS_WEBGL2 = renderer.capabilities.isWebGL2;
const MAX_ANISO = Math.min(8, renderer.capabilities.getMaxAnisotropy());

/* ---------- cena e câmera ---------- */
const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0xb9c4cf, 0.0032);

/* camadas: 0 = tudo; 1 = só a câmera principal enxerga (excluído do reflexo do piso e das sondas) */
const LAYER = { MAIN: 0, NO_REFLECT: 1 };
const camera = new THREE.PerspectiveCamera(70, 1, 0.08, 1500);
camera.rotation.order = 'YXZ';
camera.layers.enable(LAYER.NO_REFLECT);
scene.add(camera);

/* ---------- estado global do jogo ---------- */
const G = {
  started: false, paused: false, locked: false, touch: false, uiOpen: false,
  inside: false, room: null, area: '',
  insp: null, inspRec: null, target: null, photo: false, tour: null, seated: null,
  hour: +Store.get('hour', 15.5), timeRun: !!Store.get('timeRun', false),
  fov: +Store.get('fov', 70), sens: +Store.get('sens', 1), invertY: !!Store.get('invertY', false),
  vol: +Store.get('vol', 0.7), guide: !!Store.get('guide', false), headBob: Store.get('headBob', true) !== false,
  autoExp: Store.get('autoExp', true) !== false, exposure: +Store.get('exposure', 0),
  flash: false, t: 0, dt: 0
};
if (!(G.hour >= 0 && G.hour < 24)) G.hour = 15.5;

/* ---------- ganchos chamados pelo laço principal ---------- */
const Hooks = { frame: [], second: [], resize: [] };

function onResize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  Hooks.resize.forEach((f) => safe('resize', () => f(w, h)));
}
window.addEventListener('resize', onResize);
onResize();

/* ---------- carregamento de texturas remotas ---------- */
const texLoader = new THREE.TextureLoader();
texLoader.setCrossOrigin('anonymous');

/** carrega uma textura (Promise). opts: srgb, repeat (número de repetições), clamp */
function loadTex(url, opts) {
  opts = opts || {};
  return new Promise((resolve, reject) => {
    texLoader.load(url, (t) => {
      if (opts.srgb) t.encoding = THREE.sRGBEncoding;
      t.anisotropy = MAX_ANISO;
      t.wrapS = t.wrapT = opts.clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
      if (opts.repeat) t.repeat.set(opts.repeat, opts.repeat);
      resolve(t);
    }, undefined, () => reject(new Error('falha ao carregar ' + url.split('/').pop())));
  });
}

/* ---------- progresso de carregamento (barra da tela inicial: 25% scripts + 75% mundo) ---------- */
const Loading = {
  total: 0, done: 0, label: '', finished: false,
  /** registra uma tarefa; devolve a função que a marca como concluída */
  add(label) {
    this.total++;
    this.label = label;
    this.update();
    let called = false;
    return () => { if (called) return; called = true; this.done++; this.update(); };
  },
  update() {
    const bar = $('load-bar'), txt = $('load-text');
    const k = this.total ? this.done / this.total : 0;
    if (bar) bar.style.width = Math.round(25 + k * 75) + '%';
    if (txt) txt.textContent = this.done >= this.total && this.finished ? 'Tudo pronto.' : this.label;
  }
};
