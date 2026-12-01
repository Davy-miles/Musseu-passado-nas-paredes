/* =============================================================================
   materials.js — materiais PBR do museu
   -----------------------------------------------------------------------------
   1. "Patches" de shader combináveis (anti-repetição, recoloração, chuva,
      juntas de cantaria) aplicados via onBeforeCompile.
   2. Texturas procedurais (mármores, ouro, bronze, cobre, tela de pintura),
      geradas em canvas: aparecem de imediato e servem de reserva offline.
   3. Texturas fotográficas reais (Poly Haven, CC0) que substituem as
      procedurais quando chegam. Cada sala tem piso e parede próprios.
   4. Plaquinhas e rótulos desenhados em canvas.

   Exporta: Mats (API) e M (biblioteca de materiais, preenchida por Mats.build()).
   ========================================================================== */
'use strict';

const M = {};

const Mats = (() => {
  const PH = 'https://dl.polyhaven.org/file/ph-assets/';
  const WET = { value: 0 };          // umidade global (0 seco → 1 encharcado), compartilhada por todos
  const ENV_LIST = [];               // materiais cuja intensidade de reflexo acompanha a luz do ambiente

  /* ======================= 1. patches de shader ======================= */

  /** acrescenta um patch {key, apply(shader)} ao material, compondo com os já existentes */
  function addPatch(mat, patch) {
    const list = mat.userData.patches || (mat.userData.patches = []);
    if (list.some((p) => p.key === patch.key)) return mat;
    list.push(patch);
    mat.onBeforeCompile = (sh) => { for (const p of mat.userData.patches) p.apply(sh, mat); };
    mat.customProgramCacheKey = () => mat.userData.patches.map((p) => p.key).join('|');
    mat.needsUpdate = true;
    return mat;
  }
  /** insere código depois (ou antes) de um trecho do shader */
  function inject(src, anchor, code, before) {
    if (!src.includes(anchor)) return src;
    return before ? src.replace(anchor, code + '\n' + anchor) : src.replace(anchor, anchor + '\n' + code);
  }
  /** garante as variáveis vWPos (posição no mundo) e vWNrm (normal no mundo) no shader */
  function useWorld(sh) {
    if (sh.vertexShader.includes('vWPos')) return;
    sh.vertexShader = inject(sh.vertexShader, '#include <common>', 'varying vec3 vWPos;\nvarying vec3 vWNrm;');
    sh.vertexShader = inject(sh.vertexShader, '#include <worldpos_vertex>',
      'vec4 wpP = vec4(transformed, 1.0);\nvec3 wnP = objectNormal;\n#ifdef USE_INSTANCING\n wpP = instanceMatrix * wpP; wnP = mat3(instanceMatrix) * wnP;\n#endif\nvWPos = (modelMatrix * wpP).xyz;\nvWNrm = normalize(mat3(modelMatrix) * wnP);');
    sh.fragmentShader = inject(sh.fragmentShader, '#include <common>', 'varying vec3 vWPos;\nvarying vec3 vWNrm;');
  }
  /** funções de ruído GLSL (injetadas uma vez) */
  function useNoise(sh) {
    if (sh.fragmentShader.includes('ptNoise(')) return;
    sh.fragmentShader = inject(sh.fragmentShader, '#include <common>',
      'float ptHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}\n' +
      'float ptNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(ptHash(i),ptHash(i+vec2(1.,0.)),f.x),mix(ptHash(i+vec2(0.,1.)),ptHash(i+vec2(1.,1.)),f.x),f.y);}');
  }

  /** quebra a repetição da textura modulando o albedo com ruído de baixa frequência no espaço do mundo */
  function antiTile(mat, amount, scale) {
    return addPatch(mat, {
      key: 'at' + amount + '_' + scale,
      apply(sh) {
        useWorld(sh); useNoise(sh);
        sh.fragmentShader = inject(sh.fragmentShader, '#include <map_fragment>',
          '{ vec2 q = vec2(vWPos.x + vWPos.z, vWPos.y + (vWPos.x - vWPos.z) * .5);\n' +
          '  float nn = ptNoise(q * ' + scale.toFixed(3) + ') * .6 + ptNoise(q * ' + (scale * 3.3).toFixed(3) + ') * .4;\n' +
          '  diffuseColor.rgb *= 1. - ' + amount.toFixed(3) + ' + ' + (2 * amount).toFixed(3) + ' * nn; }');
      }
    });
  }

  /** troca a cor da textura mantendo o relevo (ex.: tecido vermelho → verde) */
  function recolor(mat, color, amount) {
    const u = { uRecolor: { value: new THREE.Color(color) }, uRecolorAmt: { value: amount === undefined ? 1 : amount } };
    mat.userData.recolor = u;
    return addPatch(mat, {
      key: 'rc',
      apply(sh) {
        sh.uniforms.uRecolor = u.uRecolor; sh.uniforms.uRecolorAmt = u.uRecolorAmt;
        sh.fragmentShader = inject(sh.fragmentShader, '#include <common>', 'uniform vec3 uRecolor; uniform float uRecolorAmt;');
        sh.fragmentShader = inject(sh.fragmentShader, '#include <map_fragment>',
          '{ float lumR = dot(diffuseColor.rgb, vec3(.299,.587,.114));\n  diffuseColor.rgb = mix(diffuseColor.rgb, lumR * uRecolor * 2.2, uRecolorAmt); }');
      }
    });
  }

  /** superfície externa que escurece e brilha com a chuva (poças nas superfícies horizontais) */
  function wettable(mat) {
    return addPatch(mat, {
      key: 'wet',
      apply(sh) {
        useWorld(sh); useNoise(sh);
        sh.uniforms.uWet = WET;
        sh.fragmentShader = inject(sh.fragmentShader, '#include <common>', 'uniform float uWet;');
        sh.fragmentShader = inject(sh.fragmentShader, '#include <map_fragment>',
          'float wetK = uWet * (0.55 + 0.45 * smoothstep(0.6, 0.95, vWNrm.y));\n' +
          'float puddle = uWet * smoothstep(0.55, 0.75, ptNoise(vWPos.xz * .35)) * step(0.9, vWNrm.y);\n' +
          'diffuseColor.rgb *= 1. - 0.3 * wetK - 0.15 * puddle;');
        sh.fragmentShader = inject(sh.fragmentShader, '#include <roughnessmap_fragment>',
          'roughnessFactor = mix(roughnessFactor, 0.08, clamp(0.55 * wetK + puddle, 0., 0.95));');
      }
    });
  }

  /** juntas de cantaria desenhadas no espaço do mundo (fachada em blocos de pedra, sem repetição visível) */
  function ashlar(mat, blockW, blockH) {
    return addPatch(mat, {
      key: 'ash' + blockW + '_' + blockH,
      apply(sh) {
        useWorld(sh); useNoise(sh);
        sh.fragmentShader = inject(sh.fragmentShader, '#include <map_fragment>',
          '{ vec2 bc = abs(vWNrm.x) > .5 ? vec2(vWPos.z, vWPos.y) : (abs(vWNrm.z) > .5 ? vec2(vWPos.x, vWPos.y) : vWPos.xz);\n' +
          '  vec2 bs = vec2(' + blockW.toFixed(2) + ', ' + blockH.toFixed(2) + ');\n' +
          '  float row = floor(bc.y / bs.y); bc.x += mod(row, 2.) * bs.x * .5;\n' +
          '  vec2 cell = floor(bc / bs), f = fract(bc / bs) * bs;\n' +
          '  float e = min(min(f.x, bs.x - f.x), min(f.y, bs.y - f.y));\n' +
          '  float joint = 1. - smoothstep(0.006, 0.02, e);\n' +
          '  float tone = 0.9 + 0.2 * ptHash(cell);\n' +
          '  diffuseColor.rgb *= tone * (1. - 0.45 * joint);\n' +
          '  ashJoint = joint; }');
        sh.fragmentShader = inject(sh.fragmentShader, '#include <common>', 'float ashJoint = 0.;');
        sh.fragmentShader = inject(sh.fragmentShader, '#include <roughnessmap_fragment>', 'roughnessFactor = mix(roughnessFactor, 1., ashJoint);');
      }
    });
  }

  /** registra o material na lista cuja intensidade de reflexo (IBL) é ajustada pelo ambiente */
  function env(mat, k) {
    mat.userData.ek = k === undefined ? 1 : k;
    mat.envMapIntensity = mat.userData.ek;
    ENV_LIST.push(mat);
    return mat;
  }
  function setEnvScale(f) { for (const m of ENV_LIST) m.envMapIntensity = m.userData.ek * f; }

  /** atalhos de criação */
  const std = (o, k) => env(new THREE.MeshStandardMaterial(o), k);
  const phys = (o, k) => env(new THREE.MeshPhysicalMaterial(o), k);

  /* ======================= 2. texturas procedurais ======================= */

  /** gera difusa + normal (derivada da altura) + rugosidade. fn(u,v) → [r,g,b,altura,rugosidade]
      S = resolução, T = tamanho em metros que a textura cobre, ns = força do relevo */
  function genPBR(S, T, fn, ns) {
    const [cd, gd] = mkCanvas(S, S), [cn, gn] = mkCanvas(S, S), [cr, gr] = mkCanvas(S, S);
    const id = gd.createImageData(S, S), ir = gr.createImageData(S, S), H = new Float32Array(S * S);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const o = fn(x / S, y / S), i = (y * S + x) * 4;
      id.data[i] = o[0]; id.data[i + 1] = o[1]; id.data[i + 2] = o[2]; id.data[i + 3] = 255;
      H[y * S + x] = o[3];
      const r = clamp(o[4], 0, 1) * 255;
      ir.data[i] = ir.data[i + 1] = ir.data[i + 2] = r; ir.data[i + 3] = 255;
    }
    gd.putImageData(id, 0, 0); gr.putImageData(ir, 0, 0);
    const nd = gn.createImageData(S, S), k = (ns || 2) * S / 64;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const l = H[y * S + ((x + S - 1) % S)], r = H[y * S + ((x + 1) % S)];
      const u = H[((y + S - 1) % S) * S + x], d = H[((y + 1) % S) * S + x];
      const nx = (l - r) * k, ny = (d - u) * k, nl = Math.hypot(nx, ny, 1), i = (y * S + x) * 4;
      nd.data[i] = (nx / nl * .5 + .5) * 255; nd.data[i + 1] = (ny / nl * .5 + .5) * 255; nd.data[i + 2] = (1 / nl * .5 + .5) * 255; nd.data[i + 3] = 255;
    }
    gn.putImageData(nd, 0, 0);
    const mk = (c, srgb) => {
      const t = new THREE.CanvasTexture(c);
      t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = MAX_ANISO; t.repeat.set(1 / T, 1 / T);
      if (srgb) t.encoding = THREE.sRGBEncoding;
      return t;
    };
    return { map: mk(cd, true), normalMap: mk(cn, false), roughnessMap: mk(cr, false) };
  }

  /* veios de mármore: |sen| de combinação linear inteira + turbulência → repete sem emenda */
  const vein = (u, v, a, b, ph, wp, sharp) => {
    const w = NZ.f(u * 4, v * 4, 4, 5);
    return Math.pow(1 - Math.abs(Math.sin(Math.PI * (u * a + v * b) + ph + w * wp)), sharp || 16);
  };
  const MARBLE = {
    carrara: (u, v, ph) => {
      const w = NZ.f(u * 6, v * 6, 6, 5), vn = vein(u, v, 3, 2, ph, 7) * .7 + vein(u, v, 2, 5, ph * 1.7, 9, 30) * .45;
      const c = mixc([238, 236, 230], [128, 130, 134], clamp(vn, 0, 1) * .75), k = (w - .5) * 22;
      return [c[0] + k, c[1] + k, c[2] + k * .9, .55 + w * .06, .12 + w * .1 + vn * .05];
    },
    nero: (u, v, ph) => {
      const w = NZ.f(u * 6, v * 6, 6, 5), vn = vein(u, v, 2, 3, ph, 8, 40) * .8 + vein(u, v, 5, 2, ph * 1.3, 6, 60) * .4;
      const c = mixc([28, 28, 30], [214, 210, 200], clamp(vn, 0, 1) * .7), k = (w - .5) * 14;
      return [c[0] + k, c[1] + k, c[2] + k, .55 + w * .05, .08 + w * .08];
    },
    grigio: (u, v, ph) => {
      const w = NZ.f(u * 6, v * 6, 6, 5), vn = vein(u, v, 3, 1, ph, 8, 22) * .7 + vein(u, v, 1, 4, ph * 2.1, 6) * .35;
      const c = mixc([96, 98, 100], [196, 196, 192], clamp(vn, 0, 1) * .7), k = (w - .5) * 18;
      return [c[0] + k, c[1] + k, c[2] + k, .55 + w * .05, .1 + w * .08];
    },
    verde: (u, v, ph) => {
      const w = NZ.f(u * 6, v * 6, 6, 5), vn = vein(u, v, 3, 1, ph, 8) * .8 + vein(u, v, 1, 3, ph + 2.2, 6) * .4;
      const c = mixc([22, 46, 36], [214, 222, 210], clamp(vn, 0, 1) * .55), k = (w - .5) * 16;
      return [c[0] + k * .6, c[1] + k, c[2] + k * .7, .6 + w * .06, .12 + w * .08];
    }
  };

  /** piso xadrez de mármore: cada ladrilho com veio próprio, juntas finas e polimento */
  function texChecker() {
    return genPBR(1024, 2.4, (u, v) => {
      const tx = Math.floor(u * 2), ty = Math.floor(v * 2), dark = (tx + ty) & 1, lu = (u * 2) % 1, lv = (v * 2) % 1;
      const ed = Math.min(lu, 1 - lu, lv, 1 - lv);
      if (ed < .004) return [70, 66, 60, 0, .7];
      return (dark ? MARBLE.grigio : MARBLE.carrara)(u, v, (tx * 7 + ty * 13) * .9);
    }, 1.0);
  }
  const texMarble = (kind, S, T, ph) => genPBR(S, T, (u, v) => MARBLE[kind](u, v, ph || 1.1), .6);

  /** folha de ouro: brilho irregular, leve craquelado e cantos escurecidos */
  function texGold() {
    return genPBR(256, .6, (u, v) => {
      const w = NZ.f(u * 8, v * 8, 8, 4), f = NZ.f(u * 32, v * 32, 32, 2), cr = vein(u, v, 7, 3, 1, 5, 80);
      const c = mixc([236, 196, 112], [170, 128, 58], w * .7 + cr * .3);
      return [c[0], c[1], c[2], .5 + f * .2 - cr * .2, .2 + w * .22 + cr * .2];
    }, 1.2);
  }
  /** bronze escuro com pátina esverdeada nos rebaixos */
  function texBronze() {
    return genPBR(256, 1, (u, v) => {
      const w = NZ.f(u * 8, v * 8, 8, 5), f = NZ.f(u * 32, v * 32, 32, 3);
      const c = mixc([92, 64, 38], [66, 104, 86], smooth(.55, .8, w) * .6), k = (f - .5) * 30;
      return [c[0] + k, c[1] + k, c[2] + k, .4 + f * .5, .32 + w * .25];
    }, 1.8);
  }
  /** cobre oxidado (verdete) da cúpula */
  function texCopper() {
    return genPBR(512, 3, (u, v) => {
      const w = NZ.f(u * 6, v * 6, 6, 5), s = NZ.f(u * 3, v * 24, 3, 3), f = NZ.f(u * 48, v * 48, 48, 2);
      const c = mixc([84, 150, 128], [58, 104, 92], w * .8 + s * .3);
      const streak = smooth(.62, .8, s) * .25;
      return [c[0] * (1 - streak), c[1] * (1 - streak * .6), c[2] * (1 - streak * .5), .5 + f * .3, .55 + w * .25];
    }, .8);
  }
  /** trama de tela de linho: só o relevo, para as pinturas (repete a cada 1 cm) */
  function texCanvasNormal() {
    const t = genPBR(128, .012, (u, v) => {
      const a = Math.sin(u * Math.PI * 2 * 8), b = Math.sin(v * Math.PI * 2 * 8);
      const h = (u * 16 % 2 < 1 ? a : b) * .5 + .5;
      return [200, 200, 200, h * .7 + NZ.f(u * 16, v * 16, 16, 2) * .3, .5];
    }, 2.2);
    return t.normalMap;
  }
  /** textura neutra simples, usada enquanto a fotográfica não chega */
  function texFlat(rgb, S, T, varAmt, rough) {
    return genPBR(S || 128, T || 2, (u, v) => {
      const w = NZ.f(u * 8, v * 8, 8, 4), k = (w - .5) * (varAmt === undefined ? 24 : varAmt);
      return [rgb[0] + k, rgb[1] + k, rgb[2] + k, .5 + w * .2, (rough || .85) + w * .1];
    }, .6);
  }

  /** material PBR a partir de um conjunto genPBR */
  const fromSet = (set, o, k) => std(Object.assign({ map: set.map, normalMap: set.normalMap, roughnessMap: set.roughnessMap, roughness: 1, metalness: 0 }, o || {}), k);

  /* ======================= 3. texturas fotográficas (Poly Haven) ======================= */
  const PHOTO_CACHE = {};
  /** baixa difusa + normal + ARM (oclusão/rugosidade/metal). size = metros que a foto cobre */
  function photoSet(id, size, res) {
    res = res || Q.tex;
    const key = id + '@' + res;
    if (!PHOTO_CACHE[key]) {
      const base = PH + 'Textures/jpg/' + res + '/' + id + '/' + id;
      const done = Loading.add('Textura real: ' + id.replace(/_/g, ' '));
      PHOTO_CACHE[key] = Promise.all([
        loadTex(base + '_diff_' + res + '.jpg', { srgb: true }),
        loadTex(base + '_nor_gl_' + res + '.jpg'),
        loadTex(base + '_arm_' + res + '.jpg')
      ]).then((a) => { done(); return { d: a[0], n: a[1], a: a[2] }; })
        .catch((e) => { warn('textura ' + id + ' indisponível (' + e.message + ')'); done(); return null; });
    }
    return PHOTO_CACHE[key].then((s) => {
      if (!s) return null;
      /* cada material pode ter escala própria: clonamos a textura (a imagem é compartilhada) */
      const c = (t) => { const x = t.clone(); x.needsUpdate = true; x.repeat.set(1 / size, 1 / size); return x; };
      return { d: c(s.d), n: c(s.n), a: c(s.a) };
    });
  }
  /** troca os mapas do material pelos fotográficos quando chegarem */
  function upgrade(mat, id, size, o) {
    o = o || {};
    return photoSet(id, size, o.res).then((s) => {
      if (!s) return;
      mat.map = s.d; mat.normalMap = s.n; mat.roughnessMap = s.a; mat.aoMap = s.a;
      mat.aoMapIntensity = o.ao === undefined ? .85 : o.ao;
      mat.roughness = o.rough === undefined ? 1 : o.rough;
      mat.metalness = 0; mat.metalnessMap = null;
      const ns = o.ns === undefined ? 1 : o.ns;
      mat.normalScale.set(ns, ns);
      if (o.color !== undefined) mat.color.set(o.color);
      mat.needsUpdate = true;
    });
  }

  /* ======================= 4. rótulos em canvas ======================= */
  const LABELS = [];
  /** cria uma textura de canvas; draw(g, w, h) é chamado de novo quando as fontes web chegam */
  function label(w, h, draw) {
    const [c, g] = mkCanvas(w, h);
    const t = new THREE.CanvasTexture(c);
    t.encoding = THREE.sRGBEncoding; t.anisotropy = MAX_ANISO;
    const L = { t, g, w, h, draw };
    LABELS.push(L);
    safe('rótulo', () => draw(g, w, h));
    return t;
  }
  function redrawLabels() {
    for (const L of LABELS) {
      L.g.setTransform(1, 0, 0, 1, 0, 0);
      L.g.clearRect(0, 0, L.w, L.h);
      safe('rótulo', () => L.draw(L.g, L.w, L.h));
      L.t.needsUpdate = true;
    }
  }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => setTimeout(redrawLabels, 60));

  /* ======================= 5. biblioteca de materiais ======================= */
  const FLOORS = {}, WALLMATS = {}, CEILS = {};

  function build() {
    /* ---- pedras nobres (procedurais em alta resolução: não há equivalente fotográfico sem juntas) ---- */
    M.marble = fromSet(texMarble('carrara', 1024, 2.2), { roughness: 1 }, 1);
    M.statue = phys(Object.assign(texMarble('carrara', 512, 1.2, 2.3), { roughness: 1, metalness: 0, clearcoat: .15, clearcoatRoughness: .4, color: 0xfbf8f1, sheen: .25, sheenRoughness: .8, sheenColor: new THREE.Color(0xfff6ea) }), 1.2);
    M.statue.normalScale = new THREE.Vector2(.35, .35);
    M.nero = fromSet(texMarble('nero', 512, 1.6, 2.7), {}, 1.2);
    M.verde = fromSet(texMarble('verde', 512, 1.5, .4), {}, 1.1);
    M.pietra = fromSet(genPBR(512, 1.5, (u, v) => {
      const w = NZ.f(u * 10, v * 10, 10, 5), p = NZ.f(u * 80, v * 80, 64, 2), k = (w - .5) * 22 + (p - .5) * 16;
      return [118 + k, 126 + k, 132 + k, .5 + w * .3 + p * .2, .78 + p * .15];
    }, 1.2), {}, .8);

    /* ---- metais ---- */
    const gold = texGold();
    M.gilt = std({ map: gold.map, roughnessMap: gold.roughnessMap, normalMap: gold.normalMap, normalScale: new THREE.Vector2(.4, .4), metalness: 1, roughness: 1, color: 0xffffff }, 1.5);
    M.giltOld = std({ map: gold.map, roughnessMap: gold.roughnessMap, metalness: 1, roughness: 1.25, color: 0xb8925a }, 1.3);
    M.brass = std({ color: 0xd4ad55, metalness: 1, roughness: .24 }, 1.5);
    M.bronze = fromSet(texBronze(), { metalness: 1, color: 0xffffff }, 1.4);
    M.copper = fromSet(texCopper(), { metalness: .35, roughness: 1 }, 1.1);
    M.iron = std({ color: 0x1d1c1a, metalness: .6, roughness: .55 }, 1);
    M.dark = M.iron;

    /* ---- vidro, água, chamas ---- */
    M.glass = std({ color: 0xa8c0cc, metalness: 0, roughness: .03, transparent: true, opacity: .16, depthWrite: false, envMapIntensity: 2.2 }, 2.2);
    M.crystal = std({ color: 0xffffff, metalness: .1, roughness: .02, transparent: true, opacity: .55, emissive: 0xffd9a0, emissiveIntensity: 0 }, 2.5);
    M.water = phys({ color: 0x2f5d68, metalness: 0, roughness: .04, transparent: true, opacity: .86, clearcoat: 1, clearcoatRoughness: .05 }, 2);
    M.flame = new THREE.MeshBasicMaterial({ color: 0xffd290, toneMapped: false });
    M.wax = std({ color: 0xf1e8d4, roughness: .55 }, .6);

    /* ---- madeiras e tecidos (fotográficos com reserva procedural) ---- */
    M.mahogany = fromSet(texFlat([74, 34, 20], 128, 1, 10, .45), {}, 1);
    M.walnut = fromSet(texFlat([88, 60, 38], 128, 1, 12, .5), {}, 1);
    M.paintedWood = std({ color: 0xece6d6, roughness: .45 }, 1);    // boiseries pintadas (Grande Século)
    M.velvet = phys({ color: 0x6a1625, roughness: .85, sheen: 1, sheenRoughness: .45, sheenColor: new THREE.Color(0xd27a86) }, .5);
    M.velvetGreen = phys({ color: 0x1f4a36, roughness: .85, sheen: 1, sheenRoughness: .45, sheenColor: new THREE.Color(0x7ec29b) }, .5);
    M.velvetBlue = phys({ color: 0x1b2a52, roughness: .85, sheen: 1, sheenRoughness: .45, sheenColor: new THREE.Color(0x8ea3e0) }, .5);
    M.rope = phys({ color: 0x7a1622, roughness: .7, sheen: .8, sheenColor: new THREE.Color(0xff9aa6) }, .6);
    M.paper = std({ color: 0xece2c8, roughness: .92 }, .3);
    M.slate = fromSet(texFlat([74, 78, 84], 128, 2, 18, .7), {}, .8);

    /* ---- pisos internos: um estilo por sala ---- */
    FLOORS.checker = fromSet(texChecker(), { roughness: 1 }, 1.1);
    FLOORS.parquetHerring = fromSet(texFlat([140, 92, 52], 128, 1, 20, .45), {}, 1);
    FLOORS.parquetRect = fromSet(texFlat([150, 104, 60], 128, 1, 20, .45), {}, 1);
    FLOORS.parquetDiag = fromSet(texFlat([156, 92, 40], 128, 1, 20, .4), {}, 1);
    FLOORS.woodPlanks = fromSet(texFlat([120, 80, 50], 128, 1, 18, .5), {}, 1);
    FLOORS.terracotta = fromSet(texFlat([156, 76, 50], 128, 1, 22, .8), {}, .6);
    FLOORS.mosaic = fromSet(texFlat([176, 160, 136], 128, 1, 26, .6), {}, .8);
    /* ---- pisos externos ---- */
    M.portico = fromSet(texFlat([206, 190, 160], 128, 1.5, 20, .5), {}, .8);
    M.paving = fromSet(texFlat([170, 160, 144], 128, 2, 26, .9), {}, .6);
    M.gravel = fromSet(texFlat([150, 140, 126], 128, 2, 34, .95), {}, .5);
    M.grass = fromSet(texFlat([70, 96, 46], 128, 2, 26, 1), {}, .45);
    [M.portico, M.paving, M.gravel, M.grass].forEach(wettable);
    antiTile(M.grass, .14, .12); antiTile(M.gravel, .1, .16); antiTile(M.paving, .07, .2);

    /* ---- paredes internas: acabamento próprio por sala ---- */
    WALLMATS.hall = fromSet(texFlat([236, 228, 210], 128, 2, 10, .9), {}, .7);          // estuque marfim
    WALLMATS.west = fromSet(texFlat([120, 22, 30], 128, .3, 14, .9), {}, .5);            // tecido adamascado carmim
    WALLMATS.east = fromSet(texFlat([82, 104, 86], 128, 2, 12, .9), {}, .6);             // reboco pintado verde-sálvia
    WALLMATS.letras = fromSet(texFlat([214, 196, 160], 128, 2, 12, .9), {}, .6);         // pergaminho
    WALLMATS.ren = fromSet(texFlat([198, 150, 82], 128, 2, 16, .92), {}, .6);            // reboco ocre florentino
    WALLMATS.gs = fromSet(texFlat([234, 230, 220], 128, 2, 8, .8), {}, .8);              // boiserie branca
    WALLMATS.neo = fromSet(texFlat([138, 42, 30], 128, 2, 14, .9), {}, .6);              // vermelho pompeiano
    Object.values(WALLMATS).forEach((m, i) => antiTile(m, .05, .25 + i * .02));
    /* fachada: estuque de pedra clara com juntas de cantaria geradas no shader */
    M.facade = fromSet(texFlat([214, 204, 182], 128, 2, 12, .9), {}, .8);
    ashlar(M.facade, 1.25, .62); wettable(M.facade); antiTile(M.facade, .06, .2);
    M.stone = M.facade;

    /* ---- forros ---- */
    CEILS.white = std({ color: 0xf2eee4, roughness: .9 }, .6);
    CEILS.ivory = std({ color: 0xeadfc6, roughness: .9 }, .6);
    CEILS.sage = std({ color: 0xd9dccb, roughness: .9 }, .6);
    CEILS.wood = M.walnut;

    /* ---- pinturas: tela com trama e verniz ---- */
    M.canvasNormal = texCanvasNormal();

    startPhotoUpgrades();
  }

  /** pede as texturas reais. Ordem: o que o visitante vê primeiro (exterior, rotunda). */
  function startPhotoUpgrades() {
    const U = (mat, id, size, o) => upgrade(mat, id, size, o);
    U(M.paving, 'precast_stone_paving', 2.24, { ao: .9 });
    U(M.portico, 'marble_01', 1.5, { ao: .7 });
    U(M.grass, 'leafy_grass', 2.4, { ao: 1 });
    U(M.gravel, 'gravel_floor', 2.25, { ao: 1 });
    U(M.facade, 'beige_wall_001', 3, { ao: .6, color: 0xf3ebdb, ns: .8 });
    U(WALLMATS.hall, 'white_stucco', 2, { color: 0xfff6e6, ns: .6 });
    U(WALLMATS.west, 'quatrefoil_jacquard_fabric', .28, { color: 0xffffff, ns: .9, ao: .6 }).then(() => recolor(WALLMATS.west, 0x7d1420, .55));
    U(WALLMATS.east, 'painted_plaster_wall', 2, { color: 0x7d9a82, ns: .7 });
    U(WALLMATS.letras, 'beige_wall_001', 3, { color: 0xe7d5ae, ns: .7 });
    U(WALLMATS.ren, 'yellow_plaster', 2, { color: 0xf2cf98, ns: .8 });
    U(WALLMATS.gs, 'white_stucco', 2, { color: 0xf6f2ea, ns: .4 });
    U(WALLMATS.neo, 'painted_plaster_wall', 2, { color: 0xa63a28, ns: .7 });
    U(FLOORS.parquetHerring, 'herringbone_parquet', 3.4, { ao: .9 });
    U(FLOORS.parquetRect, 'rectangular_parquet', 2.25, { ao: .9 });
    U(FLOORS.parquetDiag, 'diagonal_parquet', 2.36, { ao: .9 });
    U(FLOORS.woodPlanks, 'wood_floor', 1.7, { ao: .9 });
    U(FLOORS.terracotta, 'terracotta_floor_tiles', 2.08, { ao: 1 });
    U(FLOORS.mosaic, 'marble_mosaic_tiles', 2, { ao: 1 });
    U(M.mahogany, 'sapele_veneer', .9, { ao: .5, rough: .9 });
    U(M.walnut, 'walnut_veneer', 1.8, { ao: .5, rough: .9 });
    U(M.slate, 'roof_slates_02', 3, { ao: 1 });
  }

  return {
    WET, addPatch, inject, useWorld, useNoise, antiTile, recolor, wettable, ashlar,
    env, setEnvScale, std, phys, genPBR, texMarble, texFlat, fromSet, photoSet, upgrade,
    label, redrawLabels, build,
    floor: (style) => FLOORS[style] || FLOORS.checker,
    wall: (roomId) => WALLMATS[roomId] || M.marble,
    ceil: (kind) => CEILS[kind] || CEILS.white,
    FLOORS, WALLMATS, CEILS
  };
})();
