/* =============================================================================
   garden.js — jardins e esplanada
   -----------------------------------------------------------------------------
   Ciprestes e árvores que balançam ao vento (shader), sebes de buxo aparadas,
   gramado alto instanciado, colinas no horizonte, fonte com água animada e
   jatos, postes de luz (modelo escaneado) que acendem ao anoitecer, bancos,
   bandeiras de tecido animadas e estátuas: cavalos de mármore e leões de bronze.
   Exporta: Garden
   ========================================================================== */
'use strict';

const Garden = (() => {
  const { box } = Geo;
  const WIND = { value: 0 };
  const LAMP_POS = [[-9, 34], [9, 34], [-9, 58], [9, 58], [-9, 70], [9, 70], [-20, 17.5], [20, 17.5], [-9, 46], [9, 46]];
  const NOTREE = [[-41, 41, -76, 17], [-35, 35, 24, 84], [-48, 48, 11, 30], [-52, 52, -84, 13], [-61, -48, -22, 62], [48, 61, -22, 62], [-4, 4, 78, 165], [-6, 6, 17, 90]];
  const ANIM = [];

  /** vento nos vértices: quanto mais alto o vértice, mais ele balança */
  function windify(m, amp) {
    Mats.addPatch(m, {
      key: 'wind' + amp,
      apply(sh) {
        sh.uniforms.uWT = WIND;
        sh.vertexShader = 'uniform float uWT;\n' + sh.vertexShader.replace('#include <begin_vertex>',
          '#include <begin_vertex>\n#ifdef USE_INSTANCING\n float ph = instanceMatrix[3].x * .7 + instanceMatrix[3].z * .5;\n#else\n float ph = 0.;\n#endif\n' +
          ' float hh = max(position.y, 0.);\n transformed.x += sin(uWT * 1.3 + ph + position.y * .8) * ' + amp.toFixed(3) + ' * hh * .12;\n' +
          ' transformed.z += cos(uWT * 1.1 + ph * 1.3 + position.x * .6) * ' + amp.toFixed(3) + ' * hh * .1;');
      }
    });
    return m;
  }

  function treeOk(x, z, m) {
    m = m || 1.5;
    for (const r of NOTREE) if (x > r[0] - m && x < r[1] + m && z > r[2] - m && z < r[3] + m) return false;
    if (Math.hypot(x - FOUNTAIN.x, z - FOUNTAIN.z) < 8) return false;
    for (const l of LAMP_POS) if (Math.hypot(x - l[0], z - l[1]) < 2) return false;
    return true;
  }

  /** textura de folhagem (com transparência) para copas e sebes */
  function foliageTex(seed, base) {
    const [c, g] = mkCanvas(256, 256), r = RNG(seed);
    g.fillStyle = base; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 1600; i++) {
      const x = r() * 256, y = r() * 256, s = 2 + r() * 5, l = 30 + r() * 40;
      g.fillStyle = 'hsl(' + (85 + r() * 30) + ',' + (30 + r() * 25) + '%,' + l * .6 + '%)';
      g.beginPath(); g.ellipse(x, y, s, s * .55, r() * 3, 0, 7); g.fill();
    }
    const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = MAX_ANISO;
    return t;
  }

  function trees() {
    const r = RNG(404), foliage = foliageTex(7, '#2e4a26');
    /* ciprestes: cones empilhados com cor por vértice */
    const cypParts = [];
    for (let i = 0; i < 8; i++) {
      const t = i / 7, rad = 1.0 * (1 - t * .8) * (1 + Math.sin(i * 2.1) * .05);
      cypParts.push({ geo: new THREE.ConeGeometry(rad, 2.3, 16, 3), m: Geo.mtx(0, .9 + i * 1.0, 0), c: [.55 + t * .35, .8 + t * .15, .5] });
    }
    cypParts.push({ geo: new THREE.CylinderGeometry(.14, .2, 1, 8), m: Geo.mtx(0, .5, 0), c: [.3, .22, .15] });
    const cypGeo = Geo.bake(cypParts, true);
    const cypMat = windify(Mats.std({ color: 0x2c4a2a, map: foliage, vertexColors: true, roughness: .92 }, .5), .5);
    /* árvores de copa redonda: aglomerado de icosaedros deformados */
    const tp = [{ geo: new THREE.CylinderGeometry(.22, .34, 3.2, 8), m: Geo.mtx(0, 1.6, 0), c: [.36, .28, .2] }];
    for (let i = 0; i < 11; i++) {
      const a = r() * 6.28, rd = r() * 1.6, y = 3.6 + r() * 1.9, ico = new THREE.IcosahedronGeometry(1.4 + r() * .9, 2), p = ico.attributes.position;
      for (let k = 0; k < p.count; k++) { const nx = p.getX(k), ny = p.getY(k), nz = p.getZ(k), d = 1 + (NZ(nx * 3 + 9, ny * 3 + nz * 2, 64) - .5) * .35; p.setXYZ(k, nx * d, ny * d, nz * d); }
      ico.computeVertexNormals();
      tp.push({ geo: ico, m: Geo.mtx(Math.cos(a) * rd, y, Math.sin(a) * rd, 1, .82, 1), c: [.42 + r() * .3, .62 + r() * .3, .3 + r() * .15] });
    }
    const treeGeo = Geo.bake(tp, true);
    const treeMat = windify(Mats.std({ color: 0x4a6a34, map: foliage, vertexColors: true, roughness: .9 }, .5), .9);
    const cyps = [], trs = [];
    for (let z = 30; z <= 80; z += 6) [-1, 1].forEach((s) => { const x = s * 36.5; if (treeOk(x, z)) cyps.push([x, z, 1.1 + ((z * 7) % 3) * .1]); });
    [[-45, -8], [45, -8], [-45, -28], [45, -28], [-45, -52], [45, -52], [-45, -66], [45, -66], [-26, -86], [26, -86], [-10, -86], [10, -86], [-40, 22], [40, 22], [-68, 5], [68, 5]].forEach((p) => { if (treeOk(p[0], p[1])) cyps.push([p[0], p[1], 1.35]); });
    for (let i = 0; i < Math.round(70 * Q.trees); i++) {
      const a = r() * 6.28, d = 80 + r() * 140, x = Math.cos(a) * d, z = Math.sin(a) * d * .9;
      if ((z > -60 || Math.abs(x) > 70) && treeOk(x, z, 3)) trs.push([x, z, 1 + r() * 1.4]);
    }
    for (let i = 0; i < 14; i++) { const x = (i % 2 ? 1 : -1) * (66 + Math.floor(i / 2) * 8), z = 36 + Math.floor(i / 2) * 7; if (treeOk(x, z, 3)) trs.push([x, z, 1.1 + r() * .4]); }
    const o = new THREE.Object3D();
    const IC = new THREE.InstancedMesh(cypGeo, cypMat, cyps.length);
    cyps.forEach((c, i) => { o.position.set(c[0], 0, c[1]); o.scale.set(c[2], c[2] * 1.1, c[2]); o.rotation.y = i; o.updateMatrix(); IC.setMatrixAt(i, o.matrix); Colliders.circle(c[0], c[1], .5 * c[2], 'árvore'); });
    IC.castShadow = true; IC.receiveShadow = true; scene.add(IC);
    const IT = new THREE.InstancedMesh(treeGeo, treeMat, trs.length);
    trs.forEach((c, i) => { o.position.set(c[0], 0, c[1]); o.scale.setScalar(c[2]); o.rotation.y = i * 2.1; o.updateMatrix(); IT.setMatrixAt(i, o.matrix); if (Math.hypot(c[0], c[1]) < 120) Colliders.circle(c[0], c[1], .5 * c[2], 'árvore'); });
    IT.castShadow = true; IT.receiveShadow = true; scene.add(IT);
  }

  /** sebes de buxo aparadas emoldurando os canteiros da esplanada */
  function hedges() {
    const foliage = foliageTex(21, '#2a4526');
    const mat = Mats.std({ map: foliage, color: 0x9fbf8a, roughness: .95 }, .4);
    const geo = new THREE.BoxGeometry(1, 1, 1, 6, 3, 6), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) { const k = 1 + (NZ(p.getX(i) * 9 + 3, p.getZ(i) * 9 + p.getY(i) * 5, 64) - .5) * .12; p.setXYZ(i, p.getX(i) * k, p.getY(i), p.getZ(i) * k); }
    geo.computeVertexNormals();
    Geo.uvBox(geo, 4, 4, 4);
    const list = [];
    /* canteiros de grama nas laterais da esplanada (x 17…27,4 · z 31…73), com passagem no meio */
    [-1, 1].forEach((s) => {
      list.push([s * 17.35, 40.5, .7, .95, 19], [s * 17.35, 63.5, .7, .95, 19]);
      list.push([s * 22.2, 31.35, 10.4, .95, .7], [s * 22.2, 72.65, 10.4, .95, .7]);
      list.push([s * 27.05, 52, .7, .95, 41.3]);
    });
    const im = new THREE.InstancedMesh(geo, mat, list.length), o = new THREE.Object3D();
    list.forEach((h, i) => { o.position.set(h[0], h[3] / 2, h[1]); o.scale.set(h[2], h[3], h[4]); o.updateMatrix(); im.setMatrixAt(i, o.matrix); Colliders.rect(h[0] - h[2] / 2, h[0] + h[2] / 2, h[1] - h[4] / 2, h[1] + h[4] / 2, 'sebe'); });
    im.castShadow = true; im.receiveShadow = true; scene.add(im);
    /* topiarias em cone dentro dos canteiros */
    const cone = new THREE.ConeGeometry(.75, 2.4, 20, 4);
    cone.translate(0, 1.2, 0);
    const tops = [[-22.2, 42], [22.2, 42], [-22.2, 62], [22.2, 62]];
    const ic = new THREE.InstancedMesh(Geo.addUV2(cone), mat, tops.length);
    tops.forEach((t, i) => { o.position.set(t[0], 0, t[1]); o.scale.set(1, 1, 1); o.updateMatrix(); ic.setMatrixAt(i, o.matrix); Colliders.circle(t[0], t[1], .75, 'topiaria'); });
    ic.castShadow = true; ic.receiveShadow = true; scene.add(ic);
  }

  /** gramado alto: tufos cruzados instanciados (balançam com o vento) */
  function grass() {
    const n = Math.round(9000 * Q.grass), [c, g] = mkCanvas(64, 128), r = RNG(5);
    for (let i = 0; i < 16; i++) {
      const x = 3 + i * 3.8 + r() * 2;
      g.strokeStyle = 'rgb(' + (64 + r() * 50 | 0) + ',' + (104 + r() * 60 | 0) + ',' + (38 + r() * 30 | 0) + ')'; g.lineWidth = 2.2;
      g.beginPath(); g.moveTo(x, 128); g.quadraticCurveTo(x + (r() - .5) * 14, 70, x + (r() - .5) * 26, 10 + r() * 40); g.stroke();
    }
    const tx = new THREE.CanvasTexture(c); tx.encoding = THREE.sRGBEncoding;
    const gm = windify(Mats.std({ map: tx, alphaTest: .45, side: THREE.DoubleSide, roughness: 1 }, .4), 1.4);
    const pg = new THREE.PlaneGeometry(.9, .7); pg.translate(0, .35, 0);
    const q2 = pg.clone(); q2.rotateY(Math.PI / 2);
    const gg = Geo.bake([{ geo: pg }, { geo: q2 }]);
    const IG = new THREE.InstancedMesh(gg, gm, n), o = new THREE.Object3D(), rg = RNG(23);
    let k = 0, guard = 0;
    while (k < n && guard++ < n * 20) {
      const x = (rg() - .5) * 190, z = (rg() - .5) * 170 + 20;
      if (!treeOk(x, z, .6) || (Math.abs(x) < 26 && z > 30 && z < 76)) continue;
      o.position.set(x, 0, z); o.rotation.y = rg() * 6.28; o.scale.setScalar(.6 + rg() * .9); o.updateMatrix();
      IG.setMatrixAt(k++, o.matrix);
    }
    IG.count = k; IG.receiveShadow = true; IG.layers.set(LAYER.NO_REFLECT);
    scene.add(IG);
  }

  /** colinas distantes cobertas pela névoa */
  function hills() {
    const g = new THREE.PlaneGeometry(1800, 1800, 140, 140);
    g.rotateX(-Math.PI / 2);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i), d = Math.hypot(x, z), k = smooth(280, 560, d), n = NZ.f((x + 900) / 1800 * 8, (z + 900) / 1800 * 8, 8, 5);
      p.setY(i, -.2 + k * (18 + n * 95));
    }
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, Mats.std({ color: 0x4d6a46, roughness: 1 }, .4));
    m.position.y = -.4; m.receiveShadow = false;
    scene.add(m);
  }

  /* ---------- fonte: bacia de mármore, água com ondulação animada e jatos ---------- */
  function fountain() {
    const fx = FOUNTAIN.x, fz = FOUNTAIN.z;
    const [c, g] = mkCanvas(256, 256), img = g.createImageData(256, 256), H = new Float32Array(256 * 256);
    for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) H[y * 256 + x] = NZ.f(x / 256 * 8, y / 256 * 8, 8, 4) + .5 * NZ.f(x / 256 * 16, y / 256 * 16, 16, 3);
    for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
      const dx = H[y * 256 + (x + 1) % 256] - H[y * 256 + (x + 255) % 256], dy = H[((y + 1) % 256) * 256 + x] - H[((y + 255) % 256) * 256 + x], i = (y * 256 + x) * 4;
      img.data[i] = 128 + dx * 220; img.data[i + 1] = 128 + dy * 220; img.data[i + 2] = 255; img.data[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    const wn = new THREE.CanvasTexture(c); wn.wrapS = wn.wrapT = THREE.RepeatWrapping; wn.repeat.set(3, 3);
    M.water.normalMap = wn; M.water.normalScale = new THREE.Vector2(.35, .35);
    const basin = Geo.shadow(new THREE.Mesh(Geo.addUV2(new THREE.CylinderGeometry(4.7, 4.9, .9, 96)), M.marble)); basin.position.set(fx, .45, fz); STATIC.add(basin);
    const lip = Geo.shadow(new THREE.Mesh(Geo.addUV2(new THREE.TorusGeometry(4.7, .22, 12, 96)), M.marble)); lip.rotation.x = Math.PI / 2; lip.position.set(fx, .92, fz); STATIC.add(lip);
    const w = new THREE.Mesh(new THREE.CircleGeometry(4.55, 96), M.water); w.rotation.x = -Math.PI / 2; w.position.set(fx, .8, fz); w.receiveShadow = true; w.userData.noBatch = true; scene.add(w);
    const col = Geo.lathe([[0, 0], [1.1, 0], [.95, .4], [.4, .9], [.32, 2], [.95, 2.2], [1.55, 2.5], [1.25, 2.7], [.2, 2.8], [.16, 3.8], [.3, 3.9], [.06, 4.15], [0, 4.2]], 64, M.marble);
    col.position.set(fx, .8, fz); STATIC.add(col);
    const upper = new THREE.Mesh(new THREE.CircleGeometry(1.4, 48), M.water); upper.rotation.x = -Math.PI / 2; upper.position.set(fx, .8 + 2.62, fz); upper.userData.noBatch = true; scene.add(upper);
    Colliders.circle(fx, fz, 5.1, 'fonte');
    /* gotas dos jatos (partículas com gravidade) */
    const n = Math.round(700 * (Q.trees > .5 ? 1 : .4)), P = new Float32Array(n * 3), S = [];
    for (let i = 0; i < n; i++) S.push({ a: Math.random() * 6.28, v: 2.6 + Math.random() * 1.6, t: Math.random() * 2.2, ph: Math.random() });
    const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(P, 3));
    const pts = new THREE.Points(pg, new THREE.PointsMaterial({ color: 0xeaf6ff, size: .06, transparent: true, opacity: .75, depthWrite: false }));
    pts.frustumCulled = false; pts.layers.set(LAYER.NO_REFLECT); scene.add(pts);
    ANIM.push((dt) => {
      wn.offset.x += dt * .012; wn.offset.y += dt * .008;
      const near = Math.hypot(camera.position.x - fx, camera.position.z - fz) < 90;
      pts.visible = near;
      if (!near) return;
      for (let i = 0; i < n; i++) {
        const s = S[i];
        s.t += dt * (.85 + s.ph * .3);
        const u = s.t % 1.3, y0 = .8 + 4.18, vy = s.v, y = y0 + vy * u - 4.9 * u * u, r = (.9 + s.ph * .5) * u;
        P[i * 3] = fx + Math.cos(s.a) * r; P[i * 3 + 1] = Math.max(.82, y); P[i * 3 + 2] = fz + Math.sin(s.a) * r;
      }
      pg.attributes.position.needsUpdate = true;
    });
  }

  /* ---------- postes de luz: reserva procedural + modelo escaneado ---------- */
  function lamps() {
    const bulb = Mats.std({ color: 0x332a1c, emissive: 0xffd49a, emissiveIntensity: 0, roughness: .3 }, 1);
    const fb = new THREE.Group();
    LAMP_POS.forEach((p) => {
      const g = new THREE.Group();
      g.add(Geo.shadow(new THREE.Mesh(new THREE.CylinderGeometry(.07, .13, 3.4, 10), M.iron))); g.children[0].position.y = 1.7;
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(.26, 16, 12), bulb); lamp.position.y = 3.6; g.add(lamp);
      const cap = Geo.shadow(new THREE.Mesh(new THREE.ConeGeometry(.34, .24, 16), M.iron)); cap.position.y = 3.95; g.add(cap);
      g.position.set(p[0], 0, p[1]); fb.add(g);
      Colliders.circle(p[0], p[1], .25, 'poste');
    });
    scene.add(fb);
    Models.load('street_lamp_01').then((src) => {
      Models.instance(src, LAMP_POS.map((p) => ({ x: p[0], y: 0, z: p[1], ry: p[0] < 0 ? Math.PI / 2 : -Math.PI / 2 })), {
        H: 3.9,
        material: (m) => {
          if (/glass|lamp|light|bulb/i.test((m.material.name || '') + (m.name || ''))) {
            const gm = m.material.clone(); gm.emissive = new THREE.Color(0xffd49a); gm.emissiveIntensity = 0; M.streetGlass = gm; return gm;
          }
          return null;
        }
      });
      fb.visible = false;
    }).catch(() => {});
    Env.onTime.push(() => {
      const k = 1 - smooth(.02, .28, Env.S.up);
      bulb.emissiveIntensity = 3.5 * k;
      if (M.streetGlass) M.streetGlass.emissiveIntensity = 2.6 * k;
    });
    return LAMP_POS.map((p) => ({ x: p[0], y: 3.5, z: p[1] }));
  }

  function benches() {
    [[-14, 46], [14, 46], [-14, 58], [14, 58]].forEach((p) => {
      const g = new THREE.Group();
      Geo.box(2, .08, .5, M.walnut, 0, .46, 0, g);
      for (let i = 0; i < 4; i++) Geo.box(2, .05, .08, M.walnut, 0, .62 + i * .1, -.25, g).rotation.x = -.12;
      [-.85, .85].forEach((x) => { const leg = new THREE.Group(); Geo.box(.06, .46, .5, M.iron, 0, .23, 0, leg); Geo.box(.06, .5, .05, M.iron, 0, .7, -.26, leg); leg.position.x = x; g.add(leg); });
      g.position.set(p[0], 0, p[1]); g.rotation.y = p[0] < 0 ? Math.PI / 2 : -Math.PI / 2;
      STATIC.add(g);
      Colliders.circle(p[0], p[1], .9, 'banco');
    });
  }

  function flags() {
    const fm = Mats.phys({ color: 0x7a1f2b, roughness: .8, sheen: .6, sheenColor: new THREE.Color(0xcc6677), side: THREE.DoubleSide }, .5);
    [-1, 1].forEach((s) => {
      const g = new THREE.PlaneGeometry(1.6, 3.4, 12, 20), p0 = g.attributes.position.array.slice();
      const m = new THREE.Mesh(g, fm); m.castShadow = true; m.position.set(s * 13, EXT_TOP + 6.2, 13.4); m.userData.noBatch = true; scene.add(m);
      box(.08, 8, .08, M.iron, s * 12.1, EXT_TOP + 3.3, 13.4);
      let frame = 0;
      ANIM.push(() => {
        if (camera.position.z < -40) return;
        const p = g.attributes.position, t = WIND.value;
        for (let i = 0; i < p.count; i++) { const x = p0[i * 3] + .8, y = p0[i * 3 + 1]; p.setZ(i, Math.sin(t * 2.2 + x * 2.4 + y * .6 + s) * .14 * x); }
        p.needsUpdate = true;
        if (++frame % 6 === 0) g.computeVertexNormals();
      });
    });
  }

  /** estátuas da esplanada: cavalos de mármore (como os de Marly) e leões de bronze na escadaria */
  function statues() {
    const pedestal = (x, z, h) => {
      const g = new THREE.Group();
      Geo.box(2.6, .4, 1.6, M.marble, 0, .2, 0, g);
      Geo.box(2.3, h - .8, 1.3, M.facade, 0, .4 + (h - .8) / 2, 0, g);
      Geo.box(2.6, .4, 1.6, M.marble, 0, h - .2, 0, g);
      g.position.set(x, 0, z); STATIC.add(g);
      Colliders.rect(x - 1.3, x + 1.3, z - .8, z + .8, 'pedestal');
    };
    [-1, 1].forEach((s) => pedestal(s * 19, 30, 2.4));
    const horseFb = new THREE.Group();
    [-1, 1].forEach((s) => {
      const h = new THREE.Group();
      const body = new THREE.Mesh(new THREE.SphereGeometry(.6, 20, 14), M.statue); body.scale.set(1.5, .8, .7); body.position.y = 1.2; h.add(body);
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(.22, .3, 1, 12), M.statue); neck.position.set(.8 * s, 1.8, 0); neck.rotation.z = -.6 * s; h.add(neck);
      h.position.set(s * 19, 2.4, 30); horseFb.add(h);
    });
    scene.add(horseFb);
    Models.load('horse_statue_01').then((src) => {
      Models.instance(src, [{ x: -19, y: 2.4, z: 30, ry: Math.PI / 2 }, { x: 19, y: 2.4, z: 30, ry: -Math.PI / 2 }], { H: 2.5, material: () => M.statue });
      horseFb.visible = false;
    }).catch(() => {});
    [-1, 1].forEach((s) => {
      const info = { t: 'Cavalo Empinado', a: 'Réplica decorativa em mármore', y: 'inspirada nos Cavalos de Marly (Coustou, 1745)', d: 'Os Cavalos de Marly, esculpidos por Guillaume Coustou para Luís XV, tornaram-se modelo de escultura monumental de jardim. Esta peça é um modelo 3D escaneado de uma estatueta (Poly Haven, CC0), ampliado para a esplanada.', kindName: 'Escultura' };
      Interact.add({ kind: 'sculpture', room: null, info, center: new THREE.Vector3(s * 19, 3.6, 30), box: [2.6, 5, 1.8], boxCenter: new THREE.Vector3(s * 19, 2.5, 30), ins: { type: 'statue', d: 5, minD: 2.5, maxD: 9, front: false }, lightAt: null });
    });
    /* leões de bronze sobre as muretas da escadaria */
    const lionFb = new THREE.Group();
    [-1, 1].forEach((s) => { const l = new THREE.Mesh(new THREE.SphereGeometry(.35, 16, 12), M.bronze); l.position.set(s * (PW + .5), 2.9, 26.6); lionFb.add(l); });
    scene.add(lionFb);
    Models.load('lion_head').then((src) => {
      Models.instance(src, [-1, 1].map((s) => ({ x: s * (PW + .5), y: 2.55, z: 26.55, ry: 0 })), { H: .95 });
      lionFb.visible = false;
    }).catch(() => {});
  }

  function build() {
    safe('árvores', trees);
    safe('sebes', hedges);
    safe('gramado', grass);
    safe('colinas', hills);
    safe('fonte', fountain);
    safe('bancos', benches);
    safe('bandeiras', flags);
    safe('estátuas', statues);
    Garden.STREET = lamps();
  }
  function update(dt) {
    WIND.value += dt;
    for (const a of ANIM) a(dt);
  }

  return { build, update, STREET: [] };
})();
