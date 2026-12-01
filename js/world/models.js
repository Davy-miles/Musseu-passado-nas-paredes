/* =============================================================================
   models.js — modelos 3D reais (Poly Haven, CC0) carregados em glTF
   -----------------------------------------------------------------------------
   Cada peça é construída primeiro com uma versão procedural de reserva; quando
   o modelo escaneado chega, ele substitui a reserva (ou é instanciado em
   várias posições de uma vez). Se a rede falhar, a reserva continua lá.
   Exporta: Models
   ========================================================================== */
'use strict';

const Models = (() => {
  const PH = 'https://dl.polyhaven.org/file/ph-assets/';
  /* pasta onde cada modelo guarda o arquivo .bin (varia por modelo no Poly Haven) */
  const BIN_DIR = {
    Chandelier_03: '4k', marble_bust_01: '8k', horse_statue_01: '8k', street_lamp_01: '8k', lion_head: '8k',
    vintage_grandfather_clock_01: '8k', ClassicConsole_01: '4k', ornate_mirror_01: '8k', potted_plant_02: '8k',
    antique_ceramic_vase_01: '8k', brass_vase_01: '8k', vintage_oil_lamp: '4k', Ottoman_01: '4k', ArmChair_01: '4k',
    round_wooden_table_01: '8k', dining_chair_02: '8k', mantel_clock_01: '8k', brass_candleholders: '4k'
  };
  const cache = {};
  const enabled = () => Q.models && typeof THREE.GLTFLoader === 'function';

  /** carrega o modelo (Promise<Object3D>), com cache */
  function load(id) {
    if (!enabled()) return Promise.reject(new Error('modelos desativados nesta qualidade'));
    if (cache[id]) return cache[id];
    const done = Loading.add('Modelo 3D: ' + id.replace(/_/g, ' '));
    cache[id] = new Promise((resolve, reject) => {
      const mgr = new THREE.LoadingManager();
      mgr.setURLModifier((u) => {
        if (/\.bin(\?|#|$)/.test(u)) return PH + 'Models/gltf/' + (BIN_DIR[id] || '4k') + '/' + id + '/' + id + '.bin';
        const m = u.match(/textures\/([^/?#]+)$/);
        if (m) return PH + 'Models/jpg/1k/' + id + '/' + m[1];
        return u;
      });
      const ld = new THREE.GLTFLoader(mgr);
      ld.setCrossOrigin('anonymous');
      ld.load(PH + 'Models/gltf/1k/' + id + '/' + id + '_1k.gltf', (g) => {
        g.scene.traverse((o) => {
          if (!o.isMesh) return;
          o.castShadow = true; o.receiveShadow = true;
          const mats = Array.isArray(o.material) ? o.material : [o.material];
          mats.forEach((mm) => { if (mm) { Mats.env(mm, 1.2); if (mm.map) mm.map.anisotropy = MAX_ANISO; } });
        });
        done(); resolve(g.scene);
      }, undefined, (e) => { done(); reject(e); });
    });
    cache[id].catch(() => warn('modelo 3D ' + id + ' indisponível — usando a versão procedural'));
    return cache[id];
  }

  /** medidas do modelo: escala k para a altura H (ou largura W), deslocamento para apoiar em y = 0 centrado */
  function fitInfo(src, H, W) {
    src.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(src), s = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3());
    const k = W ? W / Math.max(s.x, s.z, 1e-3) : H / (s.y || 1);
    return { k, offset: new THREE.Vector3(-c.x, -b.min.y, -c.z), size: s };
  }

  /** cópia do modelo ajustada à altura H, base em y = 0 e centro em x,z = 0 */
  function fit(src, H, W) {
    const f = fitInfo(src, H, W), m = src.clone(true), w = new THREE.Group();
    m.position.copy(f.offset);
    w.add(m); w.scale.setScalar(f.k);
    return w;
  }

  /** várias cópias do mesmo modelo como InstancedMesh (um draw call por submalha).
      transforms: [{x,y,z,ry,s}] · opts: {H, W, material(mesh) → material opcional} */
  function instance(src, transforms, opts) {
    opts = opts || {};
    const f = fitInfo(src, opts.H, opts.W), group = new THREE.Group();
    const base = new THREE.Matrix4().makeScale(f.k, f.k, f.k).multiply(new THREE.Matrix4().makeTranslation(f.offset.x, f.offset.y, f.offset.z));
    const tmp = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    src.traverse((o) => {
      if (!o.isMesh) return;
      const mat = opts.material ? opts.material(o) || o.material : o.material;
      const im = new THREE.InstancedMesh(o.geometry, mat, transforms.length);
      transforms.forEach((t, i) => {
        q.setFromEuler(e.set(0, t.ry || 0, 0));
        tmp.compose(new THREE.Vector3(t.x, t.y, t.z), q, new THREE.Vector3(t.s || 1, t.s || 1, t.s || 1)).multiply(base).multiply(o.matrixWorld);
        im.setMatrixAt(i, tmp);
      });
      im.castShadow = opts.cast !== false; im.receiveShadow = true;
      im.computeBoundingSphere();
      group.add(im);
    });
    scene.add(group);
    return group;
  }

  /** troca uma reserva procedural (fallback: Object3D) pelo modelo real quando ele chegar */
  function swap(id, fallback, H, opts) {
    opts = opts || {};
    return load(id).then((src) => {
      const g = fit(src, H, opts.W);
      if (opts.material) g.traverse((o) => { if (o.isMesh) o.material = opts.material(o) || o.material; });
      g.position.copy(fallback.position); g.rotation.copy(fallback.rotation);
      if (opts.ry !== undefined) g.rotation.y = opts.ry;
      fallback.parent.add(g);
      fallback.visible = false;
      return g;
    }).catch(() => null);
  }

  return { load, fit, fitInfo, instance, swap, enabled };
})();
