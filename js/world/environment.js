/* =============================================================================
   environment.js — céu, sol, lua, estrelas, nuvens, hora do dia e IBL
   -----------------------------------------------------------------------------
   • O sol segue a hora do dia (6 h nasce a leste, 18 h se põe a oeste).
   • A sombra do sol acompanha o visitante, "encaixada" na grade de texels do
     mapa de sombra para não tremeluzir.
   • Iluminação por imagem (IBL): fora, um mapa gerado do próprio céu; dentro,
     uma "sonda de reflexo" por sala, fotografada do museu real com uma câmera
     cúbica (o mármore e o ouro refletem a sala em que você está).
   Exporta: Env
   ========================================================================== */
'use strict';

const Env = (() => {
  const S = { sunDir: new THREE.Vector3(0, 1, 0), day: 1, night: 0, up: 1, warm: 0, envDirty: true, lastEnvT: -99, light: 1 };
  const HAS_SKY = typeof THREE.Sky === 'function';
  const _c1 = new THREE.Color(), _c2 = new THREE.Color(), _c3 = new THREE.Color();

  /* ---------- céu atmosférico ---------- */
  let sky = null;
  if (HAS_SKY) { sky = new THREE.Sky(); sky.scale.setScalar(1000); sky.frustumCulled = false; scene.add(sky); }
  else scene.background = new THREE.Color(0x9db7d4);

  /* ---------- luzes principais ---------- */
  const sun = new THREE.DirectionalLight(0xfff0d8, 3.2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(Q.shadow, Q.shadow);
  const SH = 42;   // meia-largura da área de sombra em volta do visitante (m)
  Object.assign(sun.shadow.camera, { left: -SH, right: SH, top: SH, bottom: -SH, near: 1, far: 340 });
  sun.shadow.bias = -0.0002;
  sun.shadow.normalBias = 0.035;
  scene.add(sun, sun.target);
  const moon = new THREE.DirectionalLight(0x8fa8d8, 0);
  scene.add(moon, moon.target);
  const hemi = new THREE.HemisphereLight(0xcfe0f5, 0x6b5f50, 0.45);
  scene.add(hemi);

  /* ---------- estrelas ---------- */
  const stars = (() => {
    const n = 2200, p = new Float32Array(n * 3), r = RNG(5);
    for (let i = 0; i < n; i++) {
      const u = r() * 2 - 1, a = r() * Math.PI * 2, s = Math.sqrt(1 - u * u);
      p[i * 3] = Math.cos(a) * s * 600; p[i * 3 + 1] = Math.abs(u) * 600; p[i * 3 + 2] = Math.sin(a) * s * 600;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    const m = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0, depthWrite: false, fog: false }));
    m.renderOrder = -1; m.frustumCulled = false; m.layers.set(LAYER.NO_REFLECT);
    scene.add(m);
    return m;
  })();

  /* ---------- lua (sprite com crateras) ---------- */
  const moonSprite = (() => {
    const [c, g] = mkCanvas(256, 256), r = RNG(9);
    const gr = g.createRadialGradient(128, 128, 60, 128, 128, 124);
    gr.addColorStop(0, 'rgba(236,238,246,1)'); gr.addColorStop(.85, 'rgba(226,230,240,1)'); gr.addColorStop(1, 'rgba(226,230,240,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(128, 128, 124, 0, 7); g.fill();
    for (let i = 0; i < 40; i++) { g.fillStyle = 'rgba(150,155,172,' + (.06 + r() * .14) + ')'; g.beginPath(); g.arc(60 + r() * 136, 60 + r() * 136, 4 + r() * 16, 0, 7); g.fill(); }
    const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, opacity: 0, depthWrite: false, fog: false }));
    s.scale.set(46, 46, 1); s.renderOrder = -1; s.layers.set(LAYER.NO_REFLECT);
    scene.add(s);
    return s;
  })();

  /* ---------- nuvens: domo com ruído fractal tileável que desliza com o vento ---------- */
  const clouds = (() => {
    const W = 1024, H = 512, [c, g] = mkCanvas(W, H), img = g.createImageData(W, H), N2 = makeNoise(77);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const n = N2.f(x / W * 8, y / H * 4 + 0.37, 8, 6);
      const hz = 1 - smooth(.72, .98, y / H), a = smooth(.48, .78, n) * hz, i = (y * W + x) * 4;
      const sh = 255 - 95 * smooth(.6, 1, n);          // sombreamento por baixo das nuvens densas
      img.data[i] = sh; img.data[i + 1] = sh; img.data[i + 2] = Math.min(255, sh + 8); img.data[i + 3] = Math.round(a * 255);
    }
    g.putImageData(img, 0, 0);
    const t = new THREE.CanvasTexture(c);
    t.encoding = THREE.sRGBEncoding; t.wrapS = THREE.RepeatWrapping; t.anisotropy = MAX_ANISO;
    const m = new THREE.Mesh(new THREE.SphereGeometry(880, 48, 20, 0, Math.PI * 2, 0, Math.PI / 2),
      new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, side: THREE.BackSide, fog: false, opacity: .9 }));
    m.renderOrder = -1; m.frustumCulled = false;
    scene.add(m);
    return m;
  })();

  /** direção do sol para a hora h (levemente voltada para a fachada, +z) */
  function sunVector(h) {
    const a = (h - 6) / 12 * Math.PI;
    return new THREE.Vector3(Math.cos(a) * .9, Math.sin(a), .42).normalize();
  }

  const onTime = [];   // ganchos chamados quando a hora muda (lustres, postes, janelas…)

  /** aplica a hora atual (G.hour) a todo o ambiente */
  function applyTime() {
    const d = sunVector(G.hour), up = d.y;
    S.sunDir.copy(d); S.up = up;
    S.day = smooth(-.05, .25, up);
    S.night = 1 - smooth(-.2, .03, up);
    S.warm = smooth(-.08, .04, up) * (1 - smooth(.04, .32, up));    // luz dourada do nascer/pôr do sol
    _c1.set(0xff9d57); _c2.set(0xfff3df);
    sun.color.copy(_c1).lerp(_c2, smooth(0, .5, up));
    moon.intensity = .45 * S.night;
    _c1.set(0x0b1226); _c2.set(0xcfe0f5);
    hemi.color.copy(_c1).lerp(_c2, S.day);
    if (sky) {
      const u = sky.material.uniforms;
      u.sunPosition.value.copy(d);
      u.turbidity.value = lerp(9, 3.2, smooth(0, .5, up));
      u.rayleigh.value = lerp(3.2, 1.1, smooth(0, .5, up));
      u.mieCoefficient.value = .004;
      u.mieDirectionalG.value = .82;
    }
    /* névoa na cor do horizonte */
    _c1.set(0x050810); _c2.set(0xe8a572); _c3.set(0xbac7d3);
    const fc = _c1.clone().lerp(_c3, S.day).lerp(_c2, S.warm * .75);
    scene.fog.color.copy(fc);
    if (scene.background && scene.background.isColor) scene.background.copy(fc);
    stars.material.opacity = S.night * .95; stars.visible = S.night > .02;
    moonSprite.userData.off = new THREE.Vector3(-d.x * 600, Math.max(90, -d.y * 600), -d.z * 300);
    moonSprite.material.opacity = S.night; moonSprite.visible = S.night > .02;
    const cc = clouds.material.color;
    _c1.setRGB(.06, .07, .12); _c2.setRGB(1, 1, 1); _c3.setRGB(1, .72, .52);
    cc.copy(_c1).lerp(_c2, S.day).lerp(_c3, S.warm * .6);
    S.envDirty = true;
    onTime.forEach((f) => safe('hora', () => f(S)));
  }

  /* ---------- IBL ---------- */
  const pmrem = new THREE.PMREMGenerator(renderer);
  const extScene = new THREE.Scene();
  let skyEnv = null;
  if (HAS_SKY) { skyEnv = new THREE.Sky(); skyEnv.scale.setScalar(50); extScene.add(skyEnv); }
  { const gm = new THREE.Mesh(new THREE.CircleGeometry(90, 32), new THREE.MeshBasicMaterial({ color: 0x4a463c })); gm.rotation.x = -Math.PI / 2; gm.position.y = -1.5; extScene.add(gm); }
  let extRT = null, envExt = null, envInt = null;

  function updateEnvExt() {
    if (skyEnv && sky) {
      const a = sky.material.uniforms, b = skyEnv.material.uniforms;
      ['turbidity', 'rayleigh', 'mieCoefficient', 'mieDirectionalG'].forEach((k) => { b[k].value = a[k].value; });
      b.sunPosition.value.copy(a.sunPosition.value);
    }
    const rt = pmrem.fromScene(extScene, .02);
    if (extRT) extRT.dispose();
    extRT = rt; envExt = rt.texture;
    S.envDirty = false;
  }

  /** sala sintética (usada até as sondas reais serem fotografadas) */
  function buildInteriorEnv() {
    const s = new THREE.Scene();
    s.add(new THREE.Mesh(new THREE.BoxGeometry(60, 24, 60), new THREE.MeshBasicMaterial({ color: new THREE.Color(.34, .3, .25), side: THREE.BackSide })));
    const warm = new THREE.Color(4.2, 3.5, 2.7), cool = new THREE.Color(2.4, 2.8, 3.4);
    [[-14, -10], [14, -10], [0, 6], [0, -18], [-14, 10], [14, 10], [0, -4]].forEach((p) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(7, 7), new THREE.MeshBasicMaterial({ color: warm, side: THREE.DoubleSide }));
      m.rotation.x = Math.PI / 2; m.position.set(p[0], 11.9, p[1]); s.add(m);
    });
    [-1, 1].forEach((sx) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(14, 6), new THREE.MeshBasicMaterial({ color: cool, side: THREE.DoubleSide }));
      m.rotation.y = Math.PI / 2; m.position.set(sx * 29.8, 3, -6); s.add(m);
    });
    envInt = pmrem.fromScene(s, .04).texture;
  }

  /* ---------- sondas de reflexo por sala ---------- */
  const PROBES = {};          // id da sala → textura PMREM
  const probeQueue = [];
  let cubeRT = null, cubeCam = null, probeStamp = -99;
  /** agenda a captura de todas as sondas (uma por quadro, para não travar) */
  function requestProbes() {
    if (!Q.probes) return;
    probeStamp = G.hour;
    for (const r of ROOMS) if (probeQueue.indexOf(r.id) < 0) probeQueue.push(r.id);
  }
  function captureProbe(id) {
    const r = roomById(id);
    if (!r) return;
    if (!cubeRT) {
      cubeRT = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType, generateMipmaps: false });
      cubeCam = new THREE.CubeCamera(0.15, 220, cubeRT);
      cubeCam.layers.set(LAYER.MAIN);
    }
    cubeCam.position.set((r.x0 + r.x1) / 2, F + 2.6, (r.z0 + r.z1) / 2);
    if (r.id === 'hall') cubeCam.position.z = 4;      // fora do pedestal central
    const prevEnv = scene.environment, prevFog = scene.fog.density;
    scene.fog.density = 0;
    Events.emit('probe:before');
    cubeCam.update(renderer, scene);
    Events.emit('probe:after');
    scene.fog.density = prevFog;
    scene.environment = prevEnv;
    const tex = pmrem.fromCubemap(cubeRT.texture).texture;
    if (PROBES[id]) PROBES[id].dispose();
    PROBES[id] = tex;
  }

  /* ---------- sombra do sol acompanhando o visitante ---------- */
  const _right = new THREE.Vector3(), _upv = new THREE.Vector3(), _ctr = new THREE.Vector3();
  function followShadow() {
    const d = S.sunDir, p = camera.position, texel = (2 * SH) / Q.shadow;
    _right.crossVectors(new THREE.Vector3(0, 1, 0), d).normalize();
    if (_right.lengthSq() < 1e-6) _right.set(1, 0, 0);
    _upv.crossVectors(d, _right).normalize();
    const a = Math.round(p.dot(_right) / texel) * texel, b = Math.round(p.dot(_upv) / texel) * texel, c = p.dot(d);
    _ctr.copy(_right).multiplyScalar(a).addScaledVector(_upv, b).addScaledVector(d, c);
    sun.target.position.copy(_ctr);
    sun.position.copy(_ctr).addScaledVector(d, 170);
    sun.target.updateMatrixWorld();
    moon.target.position.copy(_ctr);
    moon.position.set(_ctr.x - d.x * 120, _ctr.y + Math.max(40, -d.y * 120), _ctr.z - d.z * 40);
  }

  /** escolhe o mapa de ambiente certo (céu lá fora, sonda da sala aqui dentro) */
  function pickEnvironment() {
    const want = G.inside ? (PROBES[G.room] || envInt) : envExt;
    if (want && scene.environment !== want) scene.environment = want;
  }

  /** chamado a cada quadro pelo laço principal */
  function update(dt) {
    followShadow();
    if (S.envDirty && G.t - S.lastEnvT > 2.5) { S.lastEnvT = G.t; updateEnvExt(); }
    if (probeQueue.length) captureProbe(probeQueue.shift());
    else if (Q.probes && Math.abs(angleDelta(probeStamp / 24 * Math.PI * 2, G.hour / 24 * Math.PI * 2)) > 0.4 && G.started) requestProbes();
    pickEnvironment();
    const cp = camera.position;
    if (sky) sky.position.copy(cp);
    stars.position.copy(cp);
    clouds.position.copy(cp);
    clouds.rotation.y += dt * 0.0016;
    if (moonSprite.userData.off) moonSprite.position.copy(cp).add(moonSprite.userData.off);
  }

  function init() {
    safe('ambiente interno', buildInteriorEnv);
    applyTime();
    updateEnvExt();
  }

  return { S, sun, moon, hemi, sky, stars, clouds, onTime, init, update, applyTime, sunVector, requestProbes, probes: PROBES, pickEnvironment };
})();
