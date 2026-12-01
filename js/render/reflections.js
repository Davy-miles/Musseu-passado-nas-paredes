/* =============================================================================
   reflections.js — reflexos planares do piso (o "RTX" do museu)
   -----------------------------------------------------------------------------
   O WebGL não tem traçado de raios em hardware; reproduzimos o efeito mais
   visível dele num museu — o piso polido refletindo quadros, colunas e
   lustres — renderizando a cena de uma câmera espelhada sob o plano do piso
   (y = F). O resultado vai para uma textura com mipmaps: superfícies ásperas
   leem níveis mais borrados, polidas leem o reflexo nítido, sempre ponderado
   pela equação de Fresnel (mais reflexo em ângulos rasantes).
   Exporta: Reflections
   ========================================================================== */
'use strict';

const Reflections = (() => {
  const U = {
    tReflect: { value: null },
    uReflMatrix: { value: new THREE.Matrix4() },
    uReflOn: { value: 0 },
    uReflLod: { value: 6 }
  };
  const floorMats = new Set();
  let floors = [], rt = null, wasOn = 0;
  const cam = new THREE.PerspectiveCamera();
  cam.layers.set(LAYER.MAIN);
  const enabled = () => GFX.refl && Q.post && IS_WEBGL2 && Q.refl > 0;

  /** torna o material de piso reflexivo; k = intensidade (mármore polido ~1, madeira encerada ~0,5) */
  function patchFloor(mat, k) {
    floorMats.add(mat);
    const uK = { value: k };
    Mats.addPatch(mat, {
      key: 'refl',
      apply(sh) {
        Mats.useWorld(sh);
        Object.assign(sh.uniforms, U, { uReflK: uK });
        sh.fragmentShader = Mats.inject(sh.fragmentShader, '#include <common>',
          'uniform sampler2D tReflect; uniform mat4 uReflMatrix; uniform float uReflOn, uReflLod, uReflK;');
        sh.fragmentShader = Mats.inject(sh.fragmentShader, '#include <output_fragment>',
          '#ifdef USE_REFL_GL2\n' +
          'if (uReflOn > .5) {\n' +
          '  vec4 rc = uReflMatrix * vec4(vWPos, 1.0);\n' +
          '  vec2 ruv = rc.xy / rc.w + (normal.xy - geometryNormal.xy) * .035;\n' +
          '  float rough = clamp(roughnessFactor, 0., 1.);\n' +
          '  vec3 refl = textureLod(tReflect, ruv, min(rough * uReflLod * 1.7, uReflLod)).rgb;\n' +
          '  float NdV = clamp(dot(normal, normalize(vViewPosition)), 0., 1.);\n' +
          '  float fres = .04 + .96 * pow(1. - NdV, 5.);\n' +
          '  float gloss = pow(1. - rough, 2.);\n' +
          '  vec2 edge = smoothstep(0., .05, ruv) * smoothstep(1., .95, ruv);\n' +
          '  float w = clamp(uReflK * (.1 + fres) * gloss, 0., .9) * edge.x * edge.y;\n' +
          '  outgoingLight = mix(outgoingLight, refl, w);\n' +
          '}\n#endif', true);
        if (IS_WEBGL2) sh.fragmentShader = '#define USE_REFL_GL2\n' + sh.fragmentShader;
      }
    });
    return mat;
  }

  /** depois da fusão da geometria: localiza as malhas de piso (para escondê-las no passe do espelho) */
  function collectFloors() {
    floors = [];
    scene.traverse((o) => { if (o.isMesh && floorMats.has(o.material)) floors.push(o); });
  }

  function ensureRT() {
    const k = Q.refl, w = Math.max(64, Math.round(window.innerWidth * renderer.getPixelRatio() * k)), h = Math.max(64, Math.round(window.innerHeight * renderer.getPixelRatio() * k));
    if (rt && rt.width === w && rt.height === h) return;
    if (rt) rt.dispose();
    const hdr = renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float');
    rt = new THREE.WebGLRenderTarget(w, h, {
      type: hdr ? THREE.HalfFloatType : THREE.UnsignedByteType,
      minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true
    });
    U.tReflect.value = rt.texture;
    U.uReflLod.value = Math.max(1, Math.floor(Math.log2(Math.max(w, h))) - 3);
  }

  const _n = new THREE.Vector3(0, 1, 0), _p = new THREE.Vector3(), _v = new THREE.Vector3(), _t = new THREE.Vector3();
  const _look = new THREE.Vector3(), _rot = new THREE.Matrix4(), _plane = new THREE.Plane(), _clip = new THREE.Vector4(), _q = new THREE.Vector4();

  /** renderiza a vista espelhada (chamado antes do passe principal) */
  function render() {
    if (!enabled() || !G.inside || camera.position.y < F + 0.05 || !floors.length) { U.uReflOn.value = 0; return; }
    ensureRT();
    /* posição e mira da câmera espelhada (mesma técnica do THREE.Reflector) */
    _p.set(camera.position.x, F, camera.position.z);
    camera.updateMatrixWorld();
    _v.subVectors(_p, camera.position).reflect(_n).negate().add(_p);
    _rot.extractRotation(camera.matrixWorld);
    _look.set(0, 0, -1).applyMatrix4(_rot).add(camera.position);
    _t.subVectors(_p, _look).reflect(_n).negate().add(_p);
    cam.position.copy(_v);
    cam.up.set(0, 1, 0).applyMatrix4(_rot).reflect(_n);
    cam.lookAt(_t);
    cam.far = camera.far; cam.near = camera.near;
    cam.updateMatrixWorld();
    cam.projectionMatrix.copy(camera.projectionMatrix);
    /* matriz mundo → UV da textura de reflexo */
    U.uReflMatrix.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1)
      .multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
    /* plano de corte oblíquo: nada abaixo do piso entra no reflexo */
    _plane.setFromNormalAndCoplanarPoint(_n, _p).applyMatrix4(cam.matrixWorldInverse);
    _clip.set(_plane.normal.x, _plane.normal.y, _plane.normal.z, _plane.constant);
    const pm = cam.projectionMatrix.elements;
    _q.x = (Math.sign(_clip.x) + pm[8]) / pm[0];
    _q.y = (Math.sign(_clip.y) + pm[9]) / pm[5];
    _q.z = -1;
    _q.w = (1 + pm[10]) / pm[14];
    _clip.multiplyScalar(2 / _clip.dot(_q));
    pm[2] = _clip.x; pm[6] = _clip.y; pm[10] = _clip.z + 1 - 0.003; pm[14] = _clip.w;
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();

    for (const f of floors) f.visible = false;
    U.uReflOn.value = 0;
    const prev = renderer.getRenderTarget();
    renderer.setRenderTarget(rt);
    renderer.clear();
    renderer.render(scene, cam);
    renderer.setRenderTarget(prev);
    for (const f of floors) f.visible = true;
    U.uReflOn.value = 1;
  }

  /* as sondas de reflexo não devem ver o reflexo da câmera principal */
  Events.on('probe:before', () => { wasOn = U.uReflOn.value; U.uReflOn.value = 0; });
  Events.on('probe:after', () => { U.uReflOn.value = wasOn; });

  return { patchFloor, collectFloors, render, enabled, U };
})();
