/* =============================================================================
   geometry.js — ferramentas de construção
   -----------------------------------------------------------------------------
   • box/floor/wall: peças com UV em metros (a textura fica em escala real).
   • sweep(): extrusão de um perfil de moldura com cantos em meia-esquadria
     (rodapés, cornijas, molduras de quadros) — sem sobreposição nem z-fighting.
   • frameGeometry(): moldura completa de quadro a partir de um perfil.
   • Batch: funde a geometria estática por material e por região, reduzindo
     milhares de "draw calls" a algumas centenas (essencial para reflexos/AO).
   • Colliders: obstáculos do visitante (retângulos e círculos) num grid espacial.
   ========================================================================== */
'use strict';

/* raiz de tudo que é estático: Batch.flush() funde o conteúdo no fim da construção */
const STATIC = new THREE.Group();
STATIC.name = 'static';
scene.add(STATIC);

/* ---------- colisão: grade espacial de obstáculos ---------- */
const Colliders = (() => {
  const CELL = 8, grid = new Map(), all = [];
  const key = (i, j) => i * 10007 + j;
  function insert(c, x0, x1, z0, z1) {
    for (let i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i++)
      for (let j = Math.floor(z0 / CELL); j <= Math.floor(z1 / CELL); j++) {
        const k = key(i, j);
        if (!grid.has(k)) grid.set(k, []);
        grid.get(k).push(c);
      }
    all.push(c);
    return c;
  }
  return {
    all,
    /** retângulo alinhado aos eixos (paredes, vitrines, móveis) */
    rect(x0, x1, z0, z1, tag) { return insert({ t: 'r', x0, x1, z0, z1, tag, on: true }, x0, x1, z0, z1); },
    /** círculo (colunas, estátuas, árvores) */
    circle(x, z, r, tag) { return insert({ t: 'c', x, z, r, tag, on: true }, x - r, x + r, z - r, z + r); },
    /** obstáculos próximos de (x, z) */
    near(x, z) {
      const out = [], i0 = Math.floor((x - 1) / CELL), i1 = Math.floor((x + 1) / CELL), j0 = Math.floor((z - 1) / CELL), j1 = Math.floor((z + 1) / CELL);
      for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
        const l = grid.get(key(i, j));
        if (l) for (const c of l) if (c.on && out.indexOf(c) < 0) out.push(c);
      }
      return out;
    }
  };
})();

const Geo = (() => {
  /* ---------- UV ---------- */
  /** UV em metros para BoxGeometry (cada face usa suas duas dimensões reais) */
  function uvBox(geo, w, h, d) {
    const uv = geo.attributes.uv, dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
    for (let f = 0; f < 6; f++) for (let i = 0; i < 4; i++) {
      const k = f * 4 + i;
      uv.setXY(k, uv.getX(k) * dims[f][0], uv.getY(k) * dims[f][1]);
    }
    uv.needsUpdate = true;
    return geo;
  }
  /** cópia de uv em uv2 (exigida pelo aoMap no three r147) */
  function addUV2(geo) {
    if (geo.attributes.uv && !geo.attributes.uv2) geo.setAttribute('uv2', geo.attributes.uv.clone());
    return geo;
  }
  const shadow = (o, cast, recv) => { o.castShadow = cast !== false; o.receiveShadow = recv !== false; return o; };

  /** caixa com UV métrico. parent padrão = STATIC (será fundida) */
  function box(w, h, d, mat, x, y, z, parent, o) {
    const g = addUV2(uvBox(new THREE.BoxGeometry(w, h, d), w, h, d));
    const m = new THREE.Mesh(g, mat);
    m.position.set(x || 0, y || 0, z || 0);
    shadow(m, !(o && o.noCast), !(o && o.noRecv));
    (parent || STATIC).add(m);
    return m;
  }

  /** piso retangular com UV alinhado ao mundo (o desenho continua entre salas) */
  function floor(x0, x1, z0, z1, y, mat, parent) {
    const w = x1 - x0, d = z1 - z0, g = new THREE.PlaneGeometry(w, d), uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w + x0, uv.getY(i) * d - z1);
    addUV2(g);
    const m = new THREE.Mesh(g, mat);
    m.rotation.x = -Math.PI / 2;
    m.position.set((x0 + x1) / 2, y, (z0 + z1) / 2);
    m.receiveShadow = true;
    (parent || STATIC).add(m);
    return m;
  }

  /** ondulação radial (caneluras de coluna) mantendo as normais coerentes */
  function fold(geo, k, amp) {
    const p = geo.attributes.position, n = geo.attributes.normal;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i), th = Math.atan2(z, x);
      const f = 1 - amp * (.5 - .5 * Math.cos(k * th)), nt = amp * .5 * k * Math.sin(k * th) / f;
      p.setX(i, x * f); p.setZ(i, z * f);
      const nx = n.getX(i) - nt * Math.sin(th), nz = n.getZ(i) + nt * Math.cos(th), ny = n.getY(i), l = Math.hypot(nx, ny, nz) || 1;
      n.setXYZ(i, nx / l, ny / l, nz / l);
    }
    p.needsUpdate = true; n.needsUpdate = true;
    return geo;
  }
  const V2 = (a) => a.map((v) => new THREE.Vector2(v[0], v[1]));
  function lathe(pts, seg, mat, parent) {
    const m = shadow(new THREE.Mesh(addUV2(new THREE.LatheGeometry(V2(pts), seg || 32)), mat));
    if (parent) parent.add(m);
    return m;
  }
  /** matriz de transformação compacta */
  function mtx(x, y, z, sx, sy, sz, rx, ry, rz) {
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rx || 0, ry || 0, rz || 0));
    return new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(sx || 1, sy || sx || 1, sz || sx || 1));
  }

  /** funde peças {geo, m (Matrix4), c ([r,g,b] cor por vértice)} numa só geometria */
  function bake(parts, withColor) {
    const gs = parts.map((p) => {
      const g = p.geo.index ? p.geo.toNonIndexed() : p.geo.clone();
      if (p.m) g.applyMatrix4(p.m);
      return [g, p.c || [1, 1, 1]];
    });
    let N = 0;
    gs.forEach((a) => { N += a[0].attributes.position.count; });
    const P = new Float32Array(N * 3), Nn = new Float32Array(N * 3), U = new Float32Array(N * 2), C = withColor ? new Float32Array(N * 3) : null;
    let o = 0;
    gs.forEach(([g, c]) => {
      const n = g.attributes.position.count;
      P.set(g.attributes.position.array, o * 3);
      Nn.set(g.attributes.normal.array, o * 3);
      if (g.attributes.uv) U.set(g.attributes.uv.array, o * 2);
      if (C) for (let i = 0; i < n; i++) { C[(o + i) * 3] = c[0]; C[(o + i) * 3 + 1] = c[1]; C[(o + i) * 3 + 2] = c[2]; }
      o += n;
      g.dispose();
    });
    const r = new THREE.BufferGeometry();
    r.setAttribute('position', new THREE.BufferAttribute(P, 3));
    r.setAttribute('normal', new THREE.BufferAttribute(Nn, 3));
    r.setAttribute('uv', new THREE.BufferAttribute(U, 2));
    if (C) r.setAttribute('color', new THREE.BufferAttribute(C, 3));
    return r;
  }

  /* ---------- molduras: extrusão de perfil com meia-esquadria ----------
     perfil: lista de pontos [u, v] (u = afastamento da base, v = altura/espessura)
     Espaço local: X = comprimento, Y = u, Z = v.
     ends: 'inner' (canto interno: encurta u), 'outer' (canto externo: estende u), 'flat' (ponta reta com tampa) */
  function sweep(profile, len, endA, endB) {
    const kA = endA === 'outer' ? 1 : endA === 'inner' ? -1 : 0, kB = endB === 'outer' ? 1 : endB === 'inner' ? -1 : 0;
    const pos = [], nor = [], uvs = [];
    /* comprimento acumulado ao longo do perfil (para o UV) */
    const acc = [0];
    for (let i = 1; i < profile.length; i++) acc.push(acc[i - 1] + Math.hypot(profile[i][0] - profile[i - 1][0], profile[i][1] - profile[i - 1][1]));
    /* normais por segmento e suavizadas por vértice quando o ângulo é pequeno */
    const segN = [];
    for (let i = 0; i < profile.length - 1; i++) {
      const du = profile[i + 1][0] - profile[i][0], dv = profile[i + 1][1] - profile[i][1], l = Math.hypot(du, dv) || 1;
      segN.push([dv / l, -du / l]);
    }
    const vN = (i, s) => {   /* normal no ponto i do segmento s */
      const a = segN[s], b = s === i ? segN[i - 1] : segN[i];   /* vizinho */
      if (!b) return a;
      const dot = a[0] * b[0] + a[1] * b[1];
      if (dot < .75) return a;                                      /* aresta viva */
      const x = a[0] + b[0], y = a[1] + b[1], l = Math.hypot(x, y) || 1;
      return [x / l, y / l];
    };
    const xs = (u, k, end) => end ? len + u * k : -u * k;
    for (let s = 0; s < profile.length - 1; s++) {
      const p0 = profile[s], p1 = profile[s + 1];
      const n0 = vN(s, s), n1 = vN(s + 1, s);
      const A0 = [xs(p0[0], kA, false), p0[0], p0[1]], A1 = [xs(p0[0], kB, true), p0[0], p0[1]];
      const B0 = [xs(p1[0], kA, false), p1[0], p1[1]], B1 = [xs(p1[0], kB, true), p1[0], p1[1]];
      const push = (P, N, U) => { pos.push(P[0], P[1], P[2]); nor.push(0, N[0], N[1]); uvs.push(U[0], U[1]); };
      /* triângulos (A0,B0,A1) e (A1,B0,B1): normal para fora do perfil */
      push(A0, n0, [A0[0], acc[s]]); push(B0, n1, [B0[0], acc[s + 1]]); push(A1, n0, [A1[0], acc[s]]);
      push(A1, n0, [A1[0], acc[s]]); push(B0, n1, [B0[0], acc[s + 1]]); push(B1, n1, [B1[0], acc[s + 1]]);
    }
    /* tampas nas pontas retas */
    const cap = (atEnd) => {
      const pts = profile.map((p) => new THREE.Vector2(p[0], p[1]));
      const tris = THREE.ShapeUtils.triangulateShape(pts, []);
      const x = atEnd ? len : 0, nx = atEnd ? 1 : -1;
      for (const t of tris) {
        const order = atEnd ? [t[0], t[1], t[2]] : [t[0], t[2], t[1]];
        /* garante a orientação correta independentemente do sentido do perfil */
        const a = profile[order[0]], b = profile[order[1]], c = profile[order[2]];
        const cr = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
        const ord = (cr * nx > 0) ? order : [order[0], order[2], order[1]];
        for (const k of ord) { pos.push(x, profile[k][0], profile[k][1]); nor.push(nx, 0, 0); uvs.push(profile[k][0], profile[k][1]); }
      }
    };
    if (endA === 'flat') cap(false);
    if (endB === 'flat') cap(true);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    return addUV2(g);
  }

  /** moldura corrida ao longo de uma parede: de a=[x,z] a b=[x,z], n = normal para dentro da sala, base na altura y.
      Se o sentido a→b deixar a base local "canhota", inverte o percurso (e as pontas) automaticamente. */
  const _m = new THREE.Matrix4();
  function alongWall(profile, a, b, n, y, endA, endB) {
    let dx = b[0] - a[0], dz = b[1] - a[1];
    const L = Math.hypot(dx, dz);
    if (L < 0.02) return null;
    /* destra quando (X × Y)·(0,1,0) > 0, isto é, X.z*Y.x − X.x*Y.z > 0 */
    if ((dz / L) * n[0] - (dx / L) * n[1] < 0) { [a, b] = [b, a]; [endA, endB] = [endB, endA]; dx = -dx; dz = -dz; }
    const geo = sweep(profile, L, endA, endB);
    _m.makeBasis(new THREE.Vector3(dx / L, 0, dz / L), new THREE.Vector3(n[0], 0, n[1]), new THREE.Vector3(0, 1, 0)).setPosition(a[0], y, a[1]);
    geo.applyMatrix4(_m);
    return geo;
  }

  /** perfil de moldura de quadro → geometria completa (4 lados em meia-esquadria, centrada, voltada para +z) */
  function frameGeometry(w, h, profile) {
    const sides = [
      { len: w, run: [1, 0], out: [0, 1], start: [-w / 2, h / 2] },     /* topo */
      { len: h, run: [0, -1], out: [1, 0], start: [w / 2, h / 2] },     /* direita */
      { len: w, run: [-1, 0], out: [0, -1], start: [w / 2, -h / 2] },   /* base */
      { len: h, run: [0, 1], out: [-1, 0], start: [-w / 2, -h / 2] }    /* esquerda */
    ];
    const parts = sides.map((s) => {
      const g = sweep(profile, s.len, 'outer', 'outer');
      _m.makeBasis(new THREE.Vector3(s.run[0], s.run[1], 0), new THREE.Vector3(s.out[0], s.out[1], 0), new THREE.Vector3(0, 0, 1)).setPosition(s.start[0], s.start[1], 0);
      g.applyMatrix4(_m);
      return { geo: g };
    });
    return addUV2(bake(parts));
  }

  /* ---------- paredes ---------- */
  /** parede: caixa com material por face; registra colisão quando sólida */
  function wall(x0, x1, z0, z1, y0, y1, faceMats, defMat, solid) {
    const w = x1 - x0, h = y1 - y0, d = z1 - z0;
    const g = addUV2(uvBox(new THREE.BoxGeometry(w, h, d), w, h, d));
    /* ordem das faces do BoxGeometry: +x, −x, +y, −y, +z, −z */
    const mats = ['px', 'nx', 'py', 'ny', 'pz', 'nz'].map((k) => faceMats[k] || defMat);
    const m = shadow(new THREE.Mesh(g, mats));
    m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    STATIC.add(m);
    if (solid !== false) Colliders.rect(x0, x1, z0, z1, 'wall');
    return m;
  }

  return { uvBox, addUV2, shadow, box, floor, fold, V2, lathe, mtx, bake, sweep, alongWall, frameGeometry, wall };
})();

/* ---------- fusão de geometria estática ---------- */
const Batch = (() => {
  const CELL = 24;
  /** extrai a geometria de um grupo do BoxGeometry (multi-material) */
  function subGeometry(geo, group) {
    const ni = geo.index ? geo.toNonIndexed() : geo;
    const out = new THREE.BufferGeometry();
    for (const name of ['position', 'normal', 'uv', 'uv2', 'color']) {
      const a = ni.attributes[name];
      if (!a) continue;
      out.setAttribute(name, new THREE.BufferAttribute(a.array.slice(group.start * a.itemSize, (group.start + group.count) * a.itemSize), a.itemSize));
    }
    return out;
  }
  /** junta todas as malhas estáticas sob `root` por (material, sombra, célula do mapa) */
  function flush(root) {
    root = root || STATIC;
    root.updateMatrixWorld(true);
    const buckets = new Map(), victims = [];
    const center = new THREE.Vector3();
    root.traverse((o) => {
      if (!o.isMesh || o.isInstancedMesh || o.userData.noBatch || !o.geometry || !o.geometry.attributes.position) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      const geo = o.geometry;
      if (!geo.boundingBox) geo.computeBoundingBox();
      geo.boundingBox.getCenter(center).applyMatrix4(o.matrixWorld);
      const cell = Math.floor(center.x / CELL) + ':' + Math.floor(center.z / CELL);
      const pieces = Array.isArray(o.material)
        ? geo.groups.map((gr) => [subGeometry(geo, gr), mats[gr.materialIndex]])
        : [[geo.index ? geo.toNonIndexed() : geo.clone(), o.material]];
      const mirrored = o.matrixWorld.determinant() < 0;
      for (const [g, mat] of pieces) {
        if (!mat || !mat.visible) continue;
        g.applyMatrix4(o.matrixWorld);
        /* escala negativa (peça espelhada): inverte a ordem dos vértices para manter as faces para fora */
        if (mirrored) {
          for (const name of ['position', 'normal', 'uv', 'uv2', 'color']) {
            const a = g.attributes[name];
            if (!a) continue;
            const s = a.itemSize, arr = a.array;
            for (let t = 0; t < a.count; t += 3) for (let k = 0; k < s; k++) {
              const i1 = (t + 1) * s + k, i2 = (t + 2) * s + k, tmp = arr[i1];
              arr[i1] = arr[i2]; arr[i2] = tmp;
            }
          }
        }
        const k = mat.uuid + '|' + (o.castShadow ? 1 : 0) + (o.receiveShadow ? 1 : 0) + '|' + cell;
        if (!buckets.has(k)) buckets.set(k, { mat, cast: o.castShadow, recv: o.receiveShadow, list: [] });
        buckets.get(k).list.push(g);
      }
      victims.push(o);
    });
    victims.forEach((o) => { o.parent.remove(o); });
    let merged = 0;
    buckets.forEach((b) => {
      const needColor = !!b.mat.vertexColors;
      let N = 0;
      b.list.forEach((g) => { N += g.attributes.position.count; });
      const P = new Float32Array(N * 3), Nn = new Float32Array(N * 3), U = new Float32Array(N * 2), U2 = new Float32Array(N * 2), C = needColor ? new Float32Array(N * 3) : null;
      let o = 0;
      for (const g of b.list) {
        const n = g.attributes.position.count;
        P.set(g.attributes.position.array, o * 3);
        if (g.attributes.normal) Nn.set(g.attributes.normal.array, o * 3);
        if (g.attributes.uv) U.set(g.attributes.uv.array, o * 2);
        const u2 = g.attributes.uv2 || g.attributes.uv;
        if (u2) U2.set(u2.array, o * 2);
        if (C) { if (g.attributes.color) C.set(g.attributes.color.array, o * 3); else C.fill(1, o * 3, (o + n) * 3); }
        o += n;
        g.dispose();
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(P, 3));
      geo.setAttribute('normal', new THREE.BufferAttribute(Nn, 3));
      geo.setAttribute('uv', new THREE.BufferAttribute(U, 2));
      geo.setAttribute('uv2', new THREE.BufferAttribute(U2, 2));
      if (C) geo.setAttribute('color', new THREE.BufferAttribute(C, 3));
      geo.computeBoundingSphere();
      geo.computeBoundingBox();
      const mesh = new THREE.Mesh(geo, b.mat);
      mesh.castShadow = b.cast; mesh.receiveShadow = b.recv;
      mesh.matrixAutoUpdate = false;
      scene.add(mesh);
      merged++;
    });
    return { meshes: victims.length, merged };
  }
  return { flush };
})();
