/* =============================================================================
   post.js — pós-processamento cinematográfico (HDR)
   -----------------------------------------------------------------------------
   Cena em alta faixa dinâmica (HalfFloat) com textura de profundidade →
     1. Oclusão de ambiente (AO) calculada só com a profundidade, em meia
        resolução, com desfoque bilateral (cantos e contatos escurecem).
     2. Bloom (brilho em chamas, janelas e reflexos fortes).
     3. Olho adaptativo: mede a luminância média e ajusta a exposição.
     4. Tone mapping ACES fílmico, gradação de cor, vinheta, grão, aberração
        cromática e filtros do modo foto.
     5. SMAA (antisserrilhado).
   Na qualidade Baixa (ou se algo falhar) renderiza direto, com ACES do three.
   Exporta: Post
   ========================================================================== */
'use strict';

const Post = (() => {
  const S = { on: false, hdr: false, exposure: 1, target: 1, avg: .18, t: 0, filter: 0, inspect: 0 };
  let sceneRT = null, aoRT = null, aoRT2 = null, ldrRT = null, lumRT = null, bloom = null, smaa = null;
  let matAO, matBlur, matFinal, matLum, lumBuf;
  const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  quad.frustumCulled = false;
  const quadScene = new THREE.Scene();
  quadScene.add(quad);
  const drawQuad = (mat, target) => { quad.material = mat; renderer.setRenderTarget(target); renderer.render(quadScene, quadCam); };
  const VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';

  /* ---------- shaders ---------- */
  const AO_FRAG = `
    uniform sampler2D tDepth; uniform vec2 uRes; uniform mat4 uProjInv; uniform float uProjScale, uRadius, uIntensity, uBias;
    varying vec2 vUv;
    vec3 vpos(vec2 uv){ float d = texture2D(tDepth, uv).x; vec4 c = vec4(uv * 2. - 1., d * 2. - 1., 1.); vec4 v = uProjInv * c; return v.xyz / v.w; }
    void main(){
      float d = texture2D(tDepth, vUv).x;
      if (d >= .99999) { gl_FragColor = vec4(1.); return; }
      vec2 px = 1. / uRes;
      vec3 P = vpos(vUv);
      vec3 Pr = vpos(vUv + vec2(px.x, 0.)), Pl = vpos(vUv - vec2(px.x, 0.)), Pt = vpos(vUv + vec2(0., px.y)), Pb = vpos(vUv - vec2(0., px.y));
      vec3 dx = abs(Pr.z - P.z) < abs(P.z - Pl.z) ? Pr - P : P - Pl;
      vec3 dy = abs(Pt.z - P.z) < abs(P.z - Pb.z) ? Pt - P : P - Pb;
      vec3 N = normalize(cross(dx, dy));
      float rnd = fract(sin(dot(vUv * uRes, vec2(12.9898, 78.233))) * 43758.5453);
      float ssR = min(uProjScale * uRadius / -P.z, 90.);
      float sum = 0., r2 = uRadius * uRadius;
      for (int i = 0; i < 12; i++) {
        float a = (float(i) + .5) / 12.;
        float ang = a * 7. * 6.2831853 + rnd * 6.2831853;
        vec2 uv2 = vUv + vec2(cos(ang), sin(ang)) * a * ssR * px;
        if (uv2.x < 0. || uv2.y < 0. || uv2.x > 1. || uv2.y > 1.) continue;
        vec3 v = vpos(uv2) - P;
        float vv = dot(v, v), vn = dot(v, N);
        float f = max(r2 - vv, 0.);
        sum += f * f * f * max((vn - uBias) / (.01 + vv), 0.);
      }
      float A = max(0., 1. - sum * uIntensity / (r2 * r2 * r2) * (5. / 12.));
      gl_FragColor = vec4(A, A, A, 1.);
    }`;
  const BLUR_FRAG = `
    uniform sampler2D tAO, tDepth; uniform vec2 uDir, uRes; uniform float uNear, uFar;
    varying vec2 vUv;
    float lin(float d){ float z = d * 2. - 1.; return 2. * uNear * uFar / (uFar + uNear - z * (uFar - uNear)); }
    void main(){
      float c = lin(texture2D(tDepth, vUv).x), sum = 0., wsum = 0.;
      for (int i = -4; i <= 4; i++) {
        vec2 uv = vUv + uDir * float(i) / uRes;
        float w = exp(-float(i * i) / 8.) / (.05 + abs(lin(texture2D(tDepth, uv).x) - c) * 4.);
        sum += texture2D(tAO, uv).r * w; wsum += w;
      }
      gl_FragColor = vec4(vec3(sum / wsum), 1.);
    }`;
  const LUM_FRAG = `
    uniform sampler2D tColor; varying vec2 vUv;
    void main(){ vec3 c = texture2D(tColor, vUv).rgb; float l = dot(c, vec3(.2126, .7152, .0722)); gl_FragColor = vec4(clamp((log2(max(l, 1e-4)) + 12.) / 16., 0., 1.)); }`;
  const FINAL_FRAG = `
    uniform sampler2D tColor, tAO; uniform float uExposure, uAO, uHDR, uVig, uGrain, uCA, uTime, uSat, uCon, uFilter, uWarm;
    uniform vec2 uRes; varying vec2 vUv;
    vec3 RRTAndODTFit(vec3 v){ vec3 a = v * (v + .0245786) - .000090537; vec3 b = v * (.983729 * v + .4329510) + .238081; return a / b; }
    vec3 aces(vec3 c){
      const mat3 I = mat3(vec3(.59719, .07600, .02840), vec3(.35458, .90834, .13383), vec3(.04823, .01566, .83777));
      const mat3 O = mat3(vec3(1.60475, -.10208, -.00327), vec3(-.53108, 1.10813, -.07276), vec3(-.07367, -.00605, 1.07602));
      c = I * (c / .6); c = RRTAndODTFit(c); return clamp(O * c, 0., 1.);
    }
    vec3 toSRGB(vec3 c){ c = clamp(c, 0., 1.); return mix(c * 12.92, 1.055 * pow(c, vec3(1. / 2.4)) - .055, step(.0031308, c)); }
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    void main(){
      vec2 d = vUv - .5; float r2 = dot(d, d);
      vec3 c;
      c.r = texture2D(tColor, vUv + d * uCA * (1. + r2 * 4.)).r;
      c.g = texture2D(tColor, vUv).g;
      c.b = texture2D(tColor, vUv - d * uCA * (1. + r2 * 4.)).b;
      c *= mix(1., texture2D(tAO, vUv).r, uAO);
      if (uHDR > .5) c = aces(c * uExposure);
      c *= mix(vec3(1.), vec3(1.04, 1., .93), uWarm);
      float l = dot(c, vec3(.2126, .7152, .0722));
      c = mix(vec3(l), c, uSat);
      c = max((c - .18) * uCon + .18, 0.);
      if (uFilter > .5 && uFilter < 1.5) { c = vec3(dot(c, vec3(.393, .769, .189)), dot(c, vec3(.349, .686, .168)), dot(c, vec3(.272, .534, .131))) * .85; }
      else if (uFilter > 1.5 && uFilter < 2.5) { c = vec3(l * 1.05); c = (c - .5) * 1.25 + .5; }
      else if (uFilter > 2.5 && uFilter < 3.5) { c = mix(c, vec3(l), .35) * vec3(1.08, .98, .82) + vec3(.04, .03, 0.); }
      else if (uFilter > 3.5) { c = floor(c * 6. + .5) / 6. * vec3(1.05, .98, .9); }
      c *= 1. - uVig * smoothstep(.12, .62, r2 * 1.9);
      c = toSRGB(c);
      c += (h(vUv * uRes + uTime) - .5) * uGrain * (1. - .5 * l);
      gl_FragColor = vec4(c, 1.);
    }`;

  function size() { const v = renderer.getDrawingBufferSize(new THREE.Vector2()); return [Math.max(2, v.x), Math.max(2, v.y)]; }

  function init() {
    if (!Q.post) return false;
    try {
      S.hdr = IS_WEBGL2 && (renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float'));
      const [w, h] = size();
      sceneRT = new THREE.WebGLRenderTarget(w, h, { type: S.hdr ? THREE.HalfFloatType : THREE.UnsignedByteType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
      sceneRT.depthTexture = new THREE.DepthTexture(w, h);
      sceneRT.depthTexture.type = THREE.UnsignedIntType;
      aoRT = new THREE.WebGLRenderTarget(w >> 1, h >> 1);
      aoRT2 = new THREE.WebGLRenderTarget(w >> 1, h >> 1);
      ldrRT = new THREE.WebGLRenderTarget(w, h);
      lumRT = new THREE.WebGLRenderTarget(32, 18);
      lumBuf = new Uint8Array(32 * 18 * 4);
      matAO = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: AO_FRAG, extensions: { derivatives: true },
        uniforms: { tDepth: { value: sceneRT.depthTexture }, uRes: { value: new THREE.Vector2(w >> 1, h >> 1) }, uProjInv: { value: new THREE.Matrix4() }, uProjScale: { value: 1 }, uRadius: { value: .55 }, uIntensity: { value: 1.1 }, uBias: { value: .03 } } });
      matBlur = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: BLUR_FRAG,
        uniforms: { tAO: { value: null }, tDepth: { value: sceneRT.depthTexture }, uDir: { value: new THREE.Vector2(1, 0) }, uRes: { value: new THREE.Vector2(w >> 1, h >> 1) }, uNear: { value: camera.near }, uFar: { value: camera.far } } });
      matLum = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: LUM_FRAG, uniforms: { tColor: { value: sceneRT.texture } } });
      matFinal = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FINAL_FRAG,
        uniforms: { tColor: { value: sceneRT.texture }, tAO: { value: aoRT.texture }, uExposure: { value: 1 }, uAO: { value: 0 }, uHDR: { value: S.hdr ? 1 : 0 }, uVig: { value: .3 }, uGrain: { value: .03 }, uCA: { value: .0009 }, uTime: { value: 0 }, uSat: { value: 1.02 }, uCon: { value: 1.05 }, uFilter: { value: 0 }, uWarm: { value: .5 }, uRes: { value: new THREE.Vector2(w, h) } } });
      [matAO, matBlur, matLum, matFinal].forEach((m) => { m.depthTest = false; m.depthWrite = false; });
      if (THREE.UnrealBloomPass) bloom = new THREE.UnrealBloomPass(new THREE.Vector2(w, h), .45, .55, S.hdr ? .95 : .82);
      if (THREE.SMAAPass) { smaa = new THREE.SMAAPass(w, h); smaa.renderToScreen = true; }
      if (S.hdr) renderer.toneMapping = THREE.NoToneMapping;     /* o tone mapping vira etapa final (sobre a imagem HDR) */
      Hooks.resize.push(() => {
        const [W2, H2] = size();
        sceneRT.setSize(W2, H2); sceneRT.depthTexture.image.width = W2; sceneRT.depthTexture.image.height = H2;
        aoRT.setSize(W2 >> 1, H2 >> 1); aoRT2.setSize(W2 >> 1, H2 >> 1); ldrRT.setSize(W2, H2);
        matAO.uniforms.uRes.value.set(W2 >> 1, H2 >> 1); matBlur.uniforms.uRes.value.set(W2 >> 1, H2 >> 1); matFinal.uniforms.uRes.value.set(W2, H2);
        if (bloom) bloom.setSize(W2, H2);
        if (smaa) smaa.setSize(W2, H2);
      });
      S.on = true;
    } catch (e) {
      warn('pós-processamento indisponível: ' + e.message);
      S.on = false;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
    }
    return S.on;
  }

  /** luminância média (log) da cena para o olho adaptativo */
  function measure() {
    drawQuad(matLum, lumRT);
    renderer.readRenderTargetPixels(lumRT, 0, 0, 32, 18, lumBuf);
    let s = 0, w = 0;
    for (let y = 0; y < 18; y++) for (let x = 0; x < 32; x++) {
      const i = (y * 32 + x) * 4, wt = 1 + 2.5 * Math.exp(-((x - 15.5) ** 2 / 90 + (y - 8.5) ** 2 / 30));
      s += (lumBuf[i] / 255 * 16 - 12) * wt; w += wt;
    }
    return Math.pow(2, s / w);
  }

  /** desenha um quadro completo */
  function render(dt) {
    renderer.shadowMap.needsUpdate = true;
    const key = G.inside ? .16 : .19;
    if (!S.on) {
      /* caminho simples: exposição fixa por ambiente */
      const want = (G.inside ? 1.25 : .95) * Math.pow(2, G.exposure);
      renderer.toneMappingExposure = damp(renderer.toneMappingExposure, want, 2, dt);
      renderer.setRenderTarget(null);
      renderer.render(scene, camera);
      return;
    }
    renderer.setRenderTarget(sceneRT);
    renderer.render(scene, camera);
    /* olho adaptativo: escuro → claro adapta mais rápido que claro → escuro */
    S.t += dt;
    if (S.t > .2) {
      S.t = 0;
      S.avg = measure();
      if (S.hdr) S.target = clamp(key / Math.max(S.avg, 1e-4), .12, 8);
    }
    if (!G.autoExp) S.target = (G.inside ? 2.2 : .9);
    const speed = S.target > S.exposure ? 1.6 : 2.6;
    S.exposure = damp(S.exposure, S.target, speed, dt);
    const U = matFinal.uniforms;
    /* oclusão de ambiente */
    const aoOn = GFX.ao && Q.ao;
    if (aoOn) {
      camera.updateProjectionMatrix();
      matAO.uniforms.uProjInv.value.copy(camera.projectionMatrixInverse);
      matAO.uniforms.uProjScale.value = camera.projectionMatrix.elements[5] * .5 * aoRT.height;
      drawQuad(matAO, aoRT);
      matBlur.uniforms.tAO.value = aoRT.texture; matBlur.uniforms.uDir.value.set(1, 0); drawQuad(matBlur, aoRT2);
      matBlur.uniforms.tAO.value = aoRT2.texture; matBlur.uniforms.uDir.value.set(0, 1); drawQuad(matBlur, aoRT);
    }
    U.uAO.value = aoOn ? (G.inside ? .85 : .6) : 0;
    /* bloom (mistura o brilho de volta na própria imagem da cena) */
    if (bloom && GFX.bloom && Q.bloom) bloom.render(renderer, null, sceneRT, dt, false);
    /* gradação final */
    U.uExposure.value = S.exposure * Math.pow(2, G.exposure);
    U.uTime.value = (G.t * 37) % 100;
    const fx = GFX.fx && !(S.filter === 2);
    U.uVig.value = fx ? (G.insp ? .45 : .3) : 0;
    U.uGrain.value = fx ? .028 : 0;
    U.uCA.value = fx ? .0009 : 0;
    U.uFilter.value = S.filter;
    U.uWarm.value = G.inside ? .6 : .25;
    if (smaa) { drawQuad(matFinal, ldrRT); smaa.render(renderer, null, ldrRT); }
    else drawQuad(matFinal, null);
    renderer.setRenderTarget(null);
  }

  function setFilter(i) { S.filter = i; }
  return { init, render, setFilter, S };
})();
