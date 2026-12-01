/* =============================================================================
   decor.js — ambientação e objetos interativos
   -----------------------------------------------------------------------------
   Lustres de cristal (modelo escaneado), arandelas e velas que tremulam,
   bancos onde é possível sentar, tapetes persas, cortinas de veludo, palmeiras,
   consoles com espelho, relógio de pêndulo, tapeçarias, cadeiras klismos e
   os objetos com mecânica própria: cravo que toca, globos e esfera armilar que
   giram, baús renascentistas que abrem.
   Exporta: Decor
   ========================================================================== */
'use strict';

const Decor = (() => {
  const { box, lathe } = Geo;
  const LAMPS = [];      // âncoras de luz real: {x, y, z, kind, k}
  const FLAMES = [];     // chamas que tremulam: {mesh, base, ph}
  const SPIN = [];       // objetos que giram com inércia: {obj, vel, axis}
  const ANIM = [];       // animações simples por quadro: fn(dt)

  /** registra uma chama (malha) que tremula e uma âncora de luz para a piscina de luzes */
  function flame(mesh, pos, kind) {
    FLAMES.push({ mesh, base: mesh.scale.clone(), ph: Math.random() * 10 });
    if (pos) LAMPS.push({ x: pos.x, y: pos.y, z: pos.z, kind: kind || 'candle', k: kind === 'brazier' ? 1.3 : .55 });
  }

  /* ======================= LUSTRES ======================= */
  const CHANDELIERS = [
    [0, 8.4], [0, -17],                                        // Rotunda
    [-24.15, -17.6], [-24.15, -9], [-24.15, -.6], [-24.15, 8],  // Ala Oeste (entre as claraboias)
    [24.15, -17.6], [24.15, -9], [24.15, -.6], [24.15, 8],
    [-30, -28.15], [-15, -28.15], [0, -28.15], [15, -28.15], [30, -28.15],   // Galeria das Letras
    [-24.15, -52.3], [24.15, -52.3], [0, -44.5], [0, -60.2]   // Anexo
  ];
  const CH_Y = TOP - 3.3;
  function chandeliers() {
    const fb = new THREE.Group(), n = CHANDELIERS.length * 12;
    const flames = new THREE.InstancedMesh(new THREE.SphereGeometry(.035, 8, 6), M.flame, n);
    const candles = new THREE.InstancedMesh(new THREE.CylinderGeometry(.022, .022, .2, 8), M.wax, n);
    const o = new THREE.Object3D();
    let i = 0;
    for (const [x, z] of CHANDELIERS) {
      const g = new THREE.Group();
      const chain = new THREE.Mesh(new THREE.CylinderGeometry(.018, .018, TOP - CH_Y, 6), M.brass); chain.position.y = (TOP - CH_Y) / 2; g.add(chain);
      lathe([[0, -.5], [.06, -.48], [.12, -.3], [.1, -.1], [.16, 0], [.08, .14], [.05, .5], [0, .52]], 20, M.brass, g);
      [.62, .38].forEach((r, k) => { const t = new THREE.Mesh(new THREE.TorusGeometry(r, .022, 8, 40), M.brass); t.rotation.x = Math.PI / 2; t.position.y = -.05 - k * .22; g.add(t); });
      for (let k = 0; k < 12; k++) {   /* braços curvos + pingentes de cristal */
        const a = k / 12 * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
        const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(c * .08, -.2, s * .08), new THREE.Vector3(c * .35, -.32, s * .35), new THREE.Vector3(c * .62, -.12, s * .62)]);
        g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 10, .014, 6), M.brass));
        const drop = new THREE.Mesh(new THREE.OctahedronGeometry(.035), M.crystal); drop.scale.y = 2.2; drop.position.set(c * .5, -.3, s * .5); g.add(drop);
        o.position.set(x + c * .62, CH_Y - .02, z + s * .62); o.updateMatrix(); candles.setMatrixAt(i, o.matrix);
        o.position.y = CH_Y + .13; o.scale.set(1, 1.7, 1); o.updateMatrix(); flames.setMatrixAt(i, o.matrix); o.scale.set(1, 1, 1);
        i++;
      }
      g.position.set(x, CH_Y, z);
      fb.add(g);
      LAMPS.push({ x, y: CH_Y - .1, z, kind: 'chandelier', k: 1 });
    }
    fb.add(candles, flames);
    fb.traverse((m) => { if (m.isMesh) { m.castShadow = false; m.receiveShadow = false; m.userData.noBatch = true; } });
    scene.add(fb);
    /* modelo escaneado de lustre de cristal com velas */
    Models.load('Chandelier_03').then((src) => {
      Models.instance(src, CHANDELIERS.map(([x, z]) => ({ x, y: CH_Y - .85, z, ry: x * .3 })), {
        H: 1.65, cast: false,
        material: (m) => {
          if (/glass/i.test(m.material.name || '')) {
            const gm = m.material.clone(); gm.emissive = new THREE.Color(0xffc074); gm.emissiveIntensity = .35; M.chGlass = gm; return gm;
          }
          return null;
        }
      });
      /* corrente até o forro */
      CHANDELIERS.forEach(([x, z]) => {
        const ch = new THREE.Mesh(new THREE.CylinderGeometry(.016, .016, TOP - CH_Y - .7, 6), M.brass);
        ch.position.set(x, (TOP + CH_Y + .7) / 2, z); scene.add(ch);
      });
      fb.visible = false;
    }).catch(() => {});
    Env.onTime.push(() => { if (M.chGlass) M.chGlass.emissiveIntensity = .25 + Env.S.night * .6; });
  }

  /* ======================= ARANDELAS ======================= */
  function sconce(x, y, z, ry) {
    const g = new THREE.Group();
    box(.16, .44, .03, M.brass, 0, 0, 0, g);
    const ov = new THREE.Mesh(new THREE.SphereGeometry(.07, 12, 8), M.brass); ov.scale.z = .4; ov.position.set(0, .1, .02); g.add(ov);
    [-1, 1].forEach((s) => {
      const arm = new THREE.Mesh(new THREE.TorusGeometry(.17, .013, 6, 16, Math.PI), M.brass);
      arm.position.set(s * .17, -.03, .06); arm.rotation.z = s < 0 ? 0 : Math.PI; arm.rotation.y = 0; g.add(arm);
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(.04, .028, .04, 10), M.brass); cup.position.set(s * .34, .06, .06); g.add(cup);
      const cd = new THREE.Mesh(new THREE.CylinderGeometry(.017, .017, .15, 8), M.wax); cd.position.set(s * .34, .155, .06); g.add(cd);
      const fl = new THREE.Mesh(new THREE.SphereGeometry(.022, 8, 6), M.flame); fl.scale.y = 1.7; fl.position.set(s * .34, .26, .06); g.add(fl);
      FLAMES.push({ mesh: fl, base: fl.scale.clone(), ph: Math.random() * 10 });
    });
    g.position.set(x, y, z); g.rotation.y = ry;
    g.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.userData.noBatch = true; } });
    scene.add(g);
    LAMPS.push({ x: x + Math.sin(ry) * .4, y: y + .25, z: z + Math.cos(ry) * .4, kind: 'sconce', k: .6 });
  }
  function sconces() {
    [-16.5, -10.2, 0.2, 8].forEach((z) => { sconce(-11.67, F + 3.6, z, Math.PI / 2); sconce(11.67, F + 3.6, z, -Math.PI / 2); });
    [-24, -12, 12, 24].forEach((x) => sconce(x, F + 3.4, -33.97, 0));
    [-50.2, -53.8].forEach((z) => { sconce(-11.97, F + 3.3, z, Math.PI / 2); sconce(11.97, F + 3.3, z, -Math.PI / 2); });
  }

  /* ======================= BANCOS (com mecânica de sentar) ======================= */
  const legG = Geo.addUV2(new THREE.LatheGeometry(Geo.V2([[0, 0], [.05, 0], [.045, .04], [.03, .09], [.045, .16], [.06, .22], [.035, .3], [.032, .36], [.05, .4], [.05, .44]]), 14));
  function bench(x, z, ry, velvet) {
    const g = new THREE.Group(), L = 2.2, D = .62;
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach((c) => { const l = new THREE.Mesh(legG, M.mahogany); l.position.set(c[0] * (L / 2 - .1), 0, c[1] * (D / 2 - .08)); Geo.shadow(l); g.add(l); });
    box(L, .07, .07, M.mahogany, 0, .42, D / 2 - .08, g); box(L, .07, .07, M.mahogany, 0, .42, -D / 2 + .08, g);
    box(.07, .07, D - .1, M.mahogany, L / 2 - .1, .42, 0, g); box(.07, .07, D - .1, M.mahogany, -L / 2 + .1, .42, 0, g);
    const cu = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 14), velvet || M.velvet);
    cu.scale.set(L / 2 + .03, .095, D / 2 + .02); cu.position.y = .53; Geo.shadow(cu); g.add(cu);
    for (let i = -3; i <= 3; i++) [-.12, .12].forEach((oo, k) => {
      if ((i + k) % 2 === 0) return;
      const bt = new THREE.Mesh(new THREE.SphereGeometry(.02, 8, 6), M.brass); bt.position.set(i * .28, .615, oo); g.add(bt);
    });
    g.position.set(x, F, z); g.rotation.y = ry || 0;
    STATIC.add(g);
    const c = Math.cos(ry || 0), s = Math.sin(ry || 0);
    Colliders.circle(x - .75 * c, z + .75 * s, .42, 'banco'); Colliders.circle(x, z, .42, 'banco'); Colliders.circle(x + .75 * c, z - .75 * s, .42, 'banco');
    /* sentar: escolhe o lado do banco mais próximo do visitante e olha para longe dele */
    Interact.add({
      kind: 'seat', room: roomAt(x, z) && roomAt(x, z).id,
      info: { t: 'Banco da galeria', a: 'Sente-se para contemplar as obras', y: '', d: '' },
      center: new THREE.Vector3(x, F + .5, z), box: [L, .9, D], boxCenter: new THREE.Vector3(x, F + .45, z), ry: ry || 0,
      verb: 'Sentar',
      use: () => {
        const nx = -s, nz = -c;   /* normal do lado "frente" (local +z) */
        const side = ((camera.position.x - x) * Math.sin(ry || 0) + (camera.position.z - z) * Math.cos(ry || 0)) >= 0 ? 1 : -1;
        const seatX = x + Math.sin(ry || 0) * .08 * side, seatZ = z + Math.cos(ry || 0) * .08 * side;
        const yaw = Math.atan2(Math.sin(ry || 0) * side, Math.cos(ry || 0) * side);
        Player.sit({ x: seatX, y: F + .62 + 1.0, z: seatZ, yaw, nx, nz });
      }
    });
  }
  function benches() {
    [[-24.15, -9.3], [-24.15, 3], [24.15, -9.3], [24.15, 3]].forEach(([x, z]) => bench(x, z, Math.PI / 2));
    bench(0, -30, 0, M.velvetGreen);
    bench(-24.15, -46.2, 0, M.velvetGreen); bench(-24.15, -58.6, 0, M.velvetGreen);
    bench(24.15, -46.2, 0, M.velvetBlue); bench(24.15, -58.6, 0, M.velvetBlue);
  }

  /* ======================= TAPETES PERSAS ======================= */
  const PAL = {
    wine: { field: '#6e1626', border: '#1f2a4a', ivory: '#e9dcc0', gold: '#c9a24a', alt: '#2a3a63' },
    navy: { field: '#1f2d52', border: '#6e1626', ivory: '#e9dcc0', gold: '#c9a24a', alt: '#8b2b3a' },
    green: { field: '#24442f', border: '#6e1626', ivory: '#e9dcc0', gold: '#c9a24a', alt: '#1f2d52' },
    rose: { field: '#8c3a3a', border: '#2b2a3f', ivory: '#ecdcc0', gold: '#d0a050', alt: '#3c5a6a' }
  };
  function persian(wm, dm, pal, seed) {
    const S = 80, W = Math.min(2048, Math.round(wm * S)), H = Math.min(2048, Math.round(dm * S)), m = Math.min(W, H), [c, g] = mkCanvas(W, H), r = RNG(seed);
    g.fillStyle = pal.field; g.fillRect(0, 0, W, H);
    const ring = (i, col) => { g.fillStyle = col; g.fillRect(i, i, W - 2 * i, H - 2 * i); };
    ring(0, '#1a120d'); ring(m * .012, pal.ivory); ring(m * .045, pal.border); ring(m * .2, pal.ivory); ring(m * .212, pal.gold); ring(m * .222, pal.field);
    const mid = m * .125, step = m * .1;
    const motif = (x, y, k) => { g.save(); g.translate(x, y); g.rotate(Math.PI / 4); g.fillStyle = k % 2 ? pal.gold : pal.ivory; g.fillRect(-m * .028, -m * .028, m * .056, m * .056); g.fillStyle = k % 2 ? pal.alt : pal.field; g.fillRect(-m * .012, -m * .012, m * .024, m * .024); g.restore(); };
    let k = 0;
    for (let x = mid + step / 2; x < W - mid; x += step) { motif(x, mid, k); motif(x, H - mid, k); k++; }
    k = 0;
    for (let y = mid + step / 2; y < H - mid; y += step) { motif(mid, y, k); motif(W - mid, y, k); k++; }
    const cx = W / 2, cy = H / 2, fx = W - 2 * m * .222, fy = H - 2 * m * .222;
    [[1, 1], [-1, 1], [1, -1], [-1, -1]].forEach((q) => { g.save(); g.translate(cx + q[0] * (fx / 2), cy + q[1] * (fy / 2)); g.fillStyle = pal.alt; g.beginPath(); g.arc(0, 0, m * .2, 0, 7); g.fill(); g.strokeStyle = pal.gold; g.lineWidth = m * .012; g.stroke(); g.restore(); });
    g.save(); g.beginPath(); g.rect(m * .222, m * .222, W - 2 * m * .222, H - 2 * m * .222); g.clip();
    const star = (R, n, col) => { g.fillStyle = col; g.beginPath(); for (let i = 0; i < n * 2; i++) { const a = i / (n * 2) * Math.PI * 2, rr = i % 2 ? R * .62 : R; g.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); } g.closePath(); g.fill(); };
    const R = Math.min(fx, fy) * .42;
    star(R * 1.08, 16, pal.gold); star(R, 16, pal.alt); star(R * .72, 16, pal.ivory); star(R * .6, 12, pal.border);
    g.fillStyle = pal.gold; g.beginPath(); g.arc(cx, cy, R * .22, 0, 7); g.fill();
    g.fillStyle = pal.field; g.beginPath(); g.arc(cx, cy, R * .12, 0, 7); g.fill();
    for (let i = 0; i < Math.round(W * H / 3000); i++) {
      const x = m * .25 + r() * (W - m * .5), y = m * .25 + r() * (H - m * .5);
      if (Math.hypot((x - cx) / (R * 1.2), (y - cy) / (R * 1.2)) < 1) continue;
      g.save(); g.translate(x, y); g.fillStyle = r() < .5 ? pal.gold : pal.ivory;
      for (let p = 0; p < 4; p++) { g.rotate(Math.PI / 2); g.beginPath(); g.ellipse(0, -m * .022, m * .011, m * .024, 0, 0, 7); g.fill(); }
      g.fillStyle = pal.border; g.beginPath(); g.arc(0, 0, m * .008, 0, 7); g.fill(); g.restore();
    }
    g.restore();
    /* lã: ruído fino e desgaste no centro */
    for (let i = 0; i < W * H / 12; i++) { g.fillStyle = 'rgba(' + (r() < .5 ? '255,240,220' : '0,0,0') + ',' + (r() * .08).toFixed(3) + ')'; g.fillRect(r() * W, r() * H, 1 + r() * 2, 1); }
    const wear = g.createRadialGradient(cx, cy, 0, cx, cy, Math.max(W, H) * .5);
    wear.addColorStop(0, 'rgba(255,240,210,.08)'); wear.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = wear; g.fillRect(0, 0, W, H);
    const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = MAX_ANISO;
    return t;
  }
  function rug(cx, cz, w, d, pal, seed) {
    const mat = Mats.phys({ map: persian(w, d, pal, seed), roughness: .95, sheen: .6, sheenRoughness: .8, sheenColor: new THREE.Color(0x8a6a5a), polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }, .3);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat);
    m.rotation.x = -Math.PI / 2; m.position.set(cx, F + .011, cz); m.receiveShadow = true; m.userData.noBatch = true; scene.add(m);
    /* borda com espessura (o tapete não "flutua") e franjas */
    const ed = new THREE.Mesh(new THREE.BoxGeometry(w + .02, .01, d + .02), Mats.std({ color: 0x1a120d, roughness: 1 }, .2));
    ed.position.set(cx, F + .005, cz); ed.receiveShadow = true; STATIC.add(ed);
    const fr = Mats.std({ color: 0xe8dcc2, roughness: 1 }, .2);
    [-1, 1].forEach((s) => { const f = new THREE.Mesh(new THREE.PlaneGeometry(w * .98, .08), fr); f.rotation.x = -Math.PI / 2; f.position.set(cx, F + .004, cz + s * (d / 2 + .05)); STATIC.add(f); });
    SURFACE_RECTS.push({ x0: cx - w / 2, x1: cx + w / 2, z0: cz - d / 2, z1: cz + d / 2, surf: 'carpet' });
  }
  function rugs() {
    rug(0, 6.8, 3.2, 8.6, PAL.wine, 5);
    rug(-24.15, -3.2, 4.4, 15, PAL.navy, 10); rug(24.15, -3.2, 4.4, 15, PAL.green, 11);
    rug(0, -29.9, 54, 1.7, PAL.wine, 12);
    rug(-24.15, -52.4, 7, 9.5, PAL.rose, 40); rug(24.15, -52.4, 7, 9.5, PAL.green, 41);
    rug(0, -52, 8.4, 11, PAL.wine, 50);
  }

  /* ======================= PALMEIRAS EM VASOS ======================= */
  function palms() {
    const [fc, fg] = mkCanvas(128, 512), fr = RNG(9);
    fg.clearRect(0, 0, 128, 512); fg.strokeStyle = '#2c4a22'; fg.lineWidth = 5; fg.beginPath(); fg.moveTo(64, 512); fg.lineTo(64, 6); fg.stroke();
    for (let i = 0; i < 34; i++) {
      const y = 500 - i * 14.4, len = (54 - i * .9) * (.8 + fr() * .2), gr = 60 + fr() * 50;
      for (const sd of [-1, 1]) {
        fg.fillStyle = 'rgb(' + (32 + fr() * 20 | 0) + ',' + (gr + 40 | 0) + ',' + (28 + fr() * 14 | 0) + ')';
        fg.beginPath(); fg.moveTo(64, y); fg.quadraticCurveTo(64 + sd * len * .6, y - 22, 64 + sd * len, y - 10 - fr() * 8); fg.quadraticCurveTo(64 + sd * len * .6, y - 6, 64, y + 3); fg.fill();
      }
    }
    const ft = new THREE.CanvasTexture(fc); ft.encoding = THREE.sRGBEncoding; ft.anisotropy = MAX_ANISO;
    const lm = Mats.std({ map: ft, alphaTest: .5, side: THREE.DoubleSide, roughness: .7 }, .7);
    const r = RNG(31), parts = [];
    for (let i = 0; i < 15; i++) {
      const a = i / 15 * Math.PI * 2 + r() * .4, len = 1.3 + r() * .7, lean = .5 + r() * .45, pg = new THREE.PlaneGeometry(.62, len, 1, 12), p = pg.attributes.position;
      for (let k = 0; k < p.count; k++) { const t = (p.getY(k) + len / 2) / len; p.setZ(k, -(t * t) * len * lean * .9); p.setY(k, t * len * (1 - .25 * t * lean)); }
      pg.computeVertexNormals();
      parts.push({ geo: pg, m: Geo.mtx(0, .72, 0, 1, 1, 1, 0, a, 0) });
    }
    const leaves = Geo.bake(parts);
    const potG = Geo.addUV2(new THREE.LatheGeometry(Geo.V2([[0, 0], [.2, 0], [.3, .15], [.37, .45], [.4, .7], [.36, .74], [.32, .72], [.3, .68], [0, .68]]), 28));
    const pot = Mats.phys({ color: 0x1f3a52, roughness: .25, metalness: 0, clearcoat: .8, clearcoatRoughness: .1 }, 1);
    const PL = [[-10.6, 11], [10.6, 11], [-35, 11], [35, 11], [-13.3, 11], [13.3, 11], [-4.4, -33.2], [4.4, -33.2], [-35, -69], [35, -69], [-13.3, -69], [13.3, -69], [-35, -35.8], [35, -35.8]];
    const IP = new THREE.InstancedMesh(potG, pot, PL.length), IL = new THREE.InstancedMesh(leaves, lm, PL.length), o = new THREE.Object3D();
    PL.forEach((p, i) => {
      const sc = .95 + ((i * 37) % 10) / 50;
      o.position.set(p[0], F, p[1]); o.scale.setScalar(sc); o.rotation.y = i * 1.7; o.updateMatrix();
      IP.setMatrixAt(i, o.matrix); IL.setMatrixAt(i, o.matrix);
      Colliders.circle(p[0], p[1], .45 * sc, 'vaso');
    });
    IP.castShadow = true; IP.receiveShadow = true; IL.castShadow = true; IL.receiveShadow = true;
    scene.add(IP, IL);
  }

  /* ======================= CORTINAS DE VELUDO (passagem para o Anexo) ======================= */
  function curtains() {
    const drape = (x, z, w, h) => {
      const g = new THREE.PlaneGeometry(w, h, 48, 8), p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const t = (p.getY(i) + h / 2) / h, gather = 1 - .35 * (1 - t) * (1 - t);   /* preso no meio por um cordão */
        p.setX(i, p.getX(i) * gather);
        p.setZ(i, Math.sin((p.getX(i) / w + .5) * Math.PI * 2 * 6) * .09 * (.6 + .4 * t));
      }
      g.computeVertexNormals();
      const m = new THREE.Mesh(g, M.curtain);
      m.position.set(x, F + h / 2, z); m.castShadow = true; m.receiveShadow = true; m.userData.noBatch = true;
      scene.add(m);
    };
    M.curtain = Mats.phys({ color: 0x5c1624, roughness: .9, sheen: 1, sheenRoughness: .4, sheenColor: new THREE.Color(0xc06070), side: THREE.DoubleSide }, .4);
    [-1, 1].forEach((s) => {
      drape(s * 4.15, -34.95, 1.9, 7.3);
      const tb = new THREE.Mesh(new THREE.TorusGeometry(.13, .02, 6, 16), M.gilt); tb.position.set(s * 3.75, F + 2.7, -34.95); STATIC.add(tb);
    });
    box(9, .12, .14, M.gilt, 0, F + 7.42, -34.92);
  }

  /* ======================= GRANDE SÉCULO: consoles, espelhos, globos, cravo ======================= */
  function consoles() {
    const mir = Mats.std({ color: 0x9aa4ad, metalness: 1, roughness: .03 }, 2.2);
    [[-11.62, Math.PI / 2], [11.62, -Math.PI / 2]].forEach(([x, ry]) => {
      const g = new THREE.Group();
      /* reserva procedural: tampo de mármore, faixa dourada e pernas curvas */
      const tableFb = new THREE.Group();
      box(1.6, .06, .55, M.nero, 0, .88, 0, tableFb);
      box(1.5, .14, .48, M.gilt, 0, .78, 0, tableFb);
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach((c) => { const l = new THREE.Mesh(legG, M.gilt); l.scale.set(1, 1.9, 1); l.position.set(c[0] * .68, 0, c[1] * .18); tableFb.add(l); });
      g.add(tableFb);
      const mirrorFb = new THREE.Group();
      const glass = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 2.0), mir); glass.position.set(0, 0, .02); mirrorFb.add(glass);
      mirrorFb.add(new THREE.Mesh(Geo.frameGeometry(1.2, 2.0, [[.16, 0], [.16, .04], [.12, .07], [.08, .06], [.04, .08], [0, .05], [0, 0]]), M.gilt));
      const crest = new THREE.Mesh(new THREE.TorusGeometry(.34, .05, 8, 24, Math.PI), M.gilt); crest.position.set(0, 1.12, .03); mirrorFb.add(crest);
      mirrorFb.position.set(0, 2.55, -.24);
      g.add(mirrorFb);
      g.position.set(x, F, -52); g.rotation.y = ry;
      g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.userData.noBatch = true; } });
      scene.add(g);
      Colliders.rect(x < 0 ? -12 : 11.2, x < 0 ? -11.2 : 12, -52.9, -51.1, 'console');
      Models.swap('ClassicConsole_01', tableFb, .95, { ry: 0 });
      /* vaso de latão sobre o console */
      const vaseFb = new THREE.Group(); vaseFb.position.set(.5, .91, 0); g.add(vaseFb);
      Models.swap('brass_vase_01', vaseFb, .55);
    });
  }

  function globe(x, z) {
    const g = new THREE.Group();
    const [c, cg] = mkCanvas(1024, 512), rr = RNG(x * 7 + 3);
    cg.fillStyle = '#d9c48f'; cg.fillRect(0, 0, 1024, 512);       // oceano em pergaminho (globo antigo)
    cg.fillStyle = '#8a6e3e';
    for (let i = 0; i < 30; i++) { cg.beginPath(); cg.ellipse(rr() * 1024, 80 + rr() * 350, 30 + rr() * 80, 16 + rr() * 44, rr() * 3, 0, 7); cg.fill(); }
    cg.strokeStyle = 'rgba(80,50,20,.45)'; cg.lineWidth = 1.5;
    for (let i = 0; i < 24; i++) { cg.beginPath(); cg.moveTo(i * 1024 / 24, 0); cg.lineTo(i * 1024 / 24, 512); cg.stroke(); }
    for (let i = 1; i < 12; i++) { cg.beginPath(); cg.moveTo(0, i * 512 / 12); cg.lineTo(1024, i * 512 / 12); cg.stroke(); }
    cg.fillStyle = 'rgba(90,40,30,.85)'; cg.font = 'italic 26px "IM Fell English", Georgia, serif';
    ['MARE OCEANVM', 'TERRA AVSTRALIS', 'INDIA', 'LVSITANIA', 'AFRICA', 'BRASIL'].forEach((t, i) => cg.fillText(t, 60 + i * 160, 150 + (i % 3) * 110));
    const tx = new THREE.CanvasTexture(c); tx.encoding = THREE.sRGBEncoding; tx.anisotropy = MAX_ANISO;
    const tilt = new THREE.Group(); tilt.position.y = 1.32; tilt.rotation.z = .41; g.add(tilt);
    const sphere = new THREE.Mesh(new THREE.SphereGeometry(.42, 48, 32), Mats.phys({ map: tx, roughness: .4, clearcoat: .6, clearcoatRoughness: .2 }, 1));
    tilt.add(sphere);
    const meridian = new THREE.Mesh(new THREE.TorusGeometry(.47, .018, 8, 64), M.brass); tilt.add(meridian);
    lathe([[0, 0], [.36, 0], [.32, .1], [.12, .2], [.08, .7], [.16, .82], [.05, .86], [0, .86]], 24, M.walnut, g);
    const hz = new THREE.Mesh(new THREE.TorusGeometry(.5, .03, 8, 64), M.walnut); hz.rotation.x = Math.PI / 2; hz.position.y = 1.32; g.add(hz);
    [0, 1, 2].forEach((k) => { const a = k / 3 * Math.PI * 2, l = new THREE.Mesh(new THREE.CylinderGeometry(.02, .025, .5, 8), M.walnut); l.position.set(Math.cos(a) * .42, 1.07, Math.sin(a) * .42); g.add(l); });
    g.position.set(x, F, z);
    g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.userData.noBatch = true; } });
    scene.add(g);
    Colliders.circle(x, z, .55, 'globo');
    const spin = { obj: sphere, vel: 0, axis: 'y' };
    SPIN.push(spin);
    Interact.add({
      kind: 'object', room: roomAt(x, z) && roomAt(x, z).id,
      info: { t: 'Globo terrestre', a: 'Modelo de globo de mesa do séc. XVII', y: 'Sala do Grande Século', d: 'Os globos celebravam as navegações que Camões cantou em Os Lusíadas. Gire-o para ver os mares e continentes como eram desenhados na época.' },
      center: new THREE.Vector3(x, F + 1.3, z), box: [1.1, 1.9, 1.1], boxCenter: new THREE.Vector3(x, F + .95, z),
      verb: 'Girar o globo',
      use: () => { spin.vel = Math.min(spin.vel + 5, 9); if (typeof Sound !== 'undefined') Sound.globeSpin({ x, y: F + 1.3, z }); Events.emit('achievement', 'globe'); }
    });
  }

  /** cravo francês: caixa laqueada, tampa pintada aberta, teclado de naturais pretas e sustenidos brancos */
  function harpsichord(x, z, ry) {
    const g = new THREE.Group(), W = .95, L = 2.3, Hc = .28;
    const sh = new THREE.Shape();
    sh.moveTo(0, 0); sh.lineTo(W, 0); sh.lineTo(W, .5);
    sh.bezierCurveTo(W, 1.1, .5, 1.25, .32, 1.85); sh.lineTo(.24, L); sh.lineTo(0, L); sh.lineTo(0, 0);
    const caseMat = Mats.phys({ color: 0x1d3a2b, roughness: .35, clearcoat: .9, clearcoatRoughness: .12 }, 1.1);
    const caseG = new THREE.ExtrudeGeometry(sh, { depth: Hc, bevelEnabled: false, curveSegments: 32 });
    const caseM = new THREE.Mesh(Geo.addUV2(caseG), [M.walnut, caseMat]);
    caseM.rotation.x = Math.PI / 2; caseM.position.set(-W / 2, .78 + Hc, -L / 2 + .1);
    g.add(caseM);
    /* tampo harmônico pintado com flores */
    const sbTex = Mats.label(512, 1024, (c, w, h) => {
      c.fillStyle = '#e8d7a8'; c.fillRect(0, 0, w, h);
      const rr = RNG(17);
      for (let i = 0; i < 60; i++) { const fx = rr() * w, fy = rr() * h; c.fillStyle = ['#b8423a', '#3a6aa0', '#d09a3a', '#7a4a8a'][i % 4]; for (let p = 0; p < 5; p++) { c.beginPath(); c.arc(fx + Math.cos(p * 1.26) * 6, fy + Math.sin(p * 1.26) * 6, 5, 0, 7); c.fill(); } c.strokeStyle = '#4f7a3a'; c.lineWidth = 2; c.beginPath(); c.moveTo(fx, fy); c.lineTo(fx + 8, fy + 20); c.stroke(); }
      c.strokeStyle = '#a07a3a'; c.lineWidth = 3; c.beginPath(); c.arc(w * .55, h * .45, 40, 0, 7); c.stroke();   // rosácea
    });
    const sb = new THREE.Mesh(new THREE.ShapeGeometry(sh, 32), Mats.std({ map: sbTex, roughness: .6 }, .5));
    const sbuv = sb.geometry.attributes.uv, sbp = sb.geometry.attributes.position;
    for (let i = 0; i < sbuv.count; i++) sbuv.setXY(i, sbp.getX(i) / W, sbp.getY(i) / L);
    sb.rotation.x = -Math.PI / 2; sb.position.set(-W / 2, .78 + Hc - .04, -L / 2 + .1);
    sb.scale.set(1, -1, 1); sb.position.z = -L / 2 + .1 + 0; g.add(sb);
    /* tampa aberta (dobradiça no lado reto), pintada por dentro com paisagem */
    const lidTex = Mats.label(512, 1024, (c, w, h) => {
      const gr = c.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, '#9ec2e0'); gr.addColorStop(1, '#f2e4c0');
      c.fillStyle = gr; c.fillRect(0, 0, w, h);
      c.fillStyle = '#5f7a4a'; c.beginPath(); c.moveTo(w * .55, 0); for (let y = 0; y <= h; y += 40) c.lineTo(w * (.6 + .1 * Math.sin(y * .01)), y); c.lineTo(w, h); c.lineTo(w, 0); c.fill();
      c.fillStyle = '#e9e1cc'; c.fillRect(w * .66, h * .3, 50, 90); c.fillStyle = '#c9a24a'; c.fillRect(w * .66, h * .3 - 18, 50, 18);
      c.font = 'italic 34px "IM Fell English", Georgia, serif'; c.fillStyle = 'rgba(60,40,20,.85)';
      c.save(); c.translate(w * .2, h * .5); c.rotate(-Math.PI / 2); c.fillText('MVSICA DONVM DEI', 0, 0); c.restore();
    });
    const lidPivot = new THREE.Group(); lidPivot.position.set(-W / 2, .78 + Hc, -L / 2 + .1); lidPivot.rotation.z = .75; g.add(lidPivot);
    const lid = new THREE.Mesh(Geo.addUV2(new THREE.ExtrudeGeometry(sh, { depth: .02, bevelEnabled: false, curveSegments: 32 })), [Mats.std({ map: lidTex, roughness: .55 }, .5), caseMat]);
    const luv = lid.geometry.attributes.uv, lp = lid.geometry.attributes.position;
    for (let i = 0; i < luv.count; i++) luv.setXY(i, lp.getX(i) / W, lp.getY(i) / L);
    lid.rotation.x = Math.PI / 2; lidPivot.add(lid);
    const prop = new THREE.Mesh(new THREE.CylinderGeometry(.012, .012, .72, 6), M.walnut); prop.position.set(-W / 2 + .3, .78 + Hc + .25, 0); prop.rotation.z = -.5; g.add(prop);
    /* teclado de 61 teclas */
    const KEYS = [], kb = new THREE.Group(); kb.position.set(-W / 2 + .1, .78 + Hc - .1, -L / 2 + .02); g.add(kb);
    Geo.box(.8, .1, .2, M.walnut, .38, -.06, -.02, kb);
    const ebony = Mats.std({ color: 0x15120f, roughness: .35 }, 1), bone = Mats.std({ color: 0xefe6d2, roughness: .4 }, 1);
    const naturalW = .74 / 36;
    let ni = 0;
    for (let k = 0; k < 61; k++) {
      const pc = k % 12, sharp = [1, 3, 6, 8, 10].includes(pc);
      const key = new THREE.Mesh(new THREE.BoxGeometry(sharp ? naturalW * .55 : naturalW * .94, sharp ? .02 : .014, sharp ? .085 : .13), sharp ? bone : ebony);
      key.position.set(sharp ? ni * naturalW : (ni + .5) * naturalW, sharp ? .02 : 0, sharp ? -.08 : -.06);
      if (!sharp) ni++;
      kb.add(key); KEYS.push(key);
    }
    /* pernas torneadas e estante de partitura */
    [[-.42, -1.0], [.42, -1.0], [-.42, .2], [.3, .2], [-.42, 1.05], [-.2, 1.05]].forEach(([lx, lz]) => {
      const l = lathe([[0, 0], [.04, 0], [.035, .1], [.05, .25], [.03, .45], [.045, .6], [.035, .74], [.05, .78], [0, .78]], 12, M.walnut);
      l.position.set(lx, 0, lz); g.add(l);
    });
    const stand = Geo.box(.5, .32, .015, M.walnut, 0, .78 + Hc + .2, -L / 2 + .3, g); stand.rotation.x = -.25;
    const score = new THREE.Mesh(new THREE.PlaneGeometry(.42, .27), Mats.std({ map: Mats.label(420, 270, (c, w, h) => {
      c.fillStyle = '#efe6cc'; c.fillRect(0, 0, w, h); c.strokeStyle = '#3a2f24'; c.lineWidth = 1;
      for (let s = 0; s < 4; s++) for (let l = 0; l < 5; l++) { c.beginPath(); c.moveTo(14, 30 + s * 60 + l * 6); c.lineTo(w - 14, 30 + s * 60 + l * 6); c.stroke(); }
      c.fillStyle = '#2a2018'; for (let n = 0; n < 60; n++) { const s = n % 4; c.beginPath(); c.ellipse(24 + (n * 47) % (w - 40), 30 + s * 60 + ((n * 7) % 5) * 6, 3, 2.2, -.3, 0, 7); c.fill(); }
      c.font = 'italic 14px "IM Fell English", Georgia, serif'; c.fillText('Menuet', w / 2 - 20, 18);
    }), roughness: .9 }, .3));
    score.position.set(0, .78 + Hc + .21, -L / 2 + .31); score.rotation.x = -.25; g.add(score);
    /* banqueta */
    const st = new THREE.Group(); Geo.box(.5, .05, .32, M.walnut, 0, .5, 0, st); Geo.box(.48, .05, .3, M.velvet, 0, .54, 0, st);
    [[-.2, -.12], [.2, -.12], [-.2, .12], [.2, .12]].forEach((c) => Geo.box(.035, .5, .035, M.walnut, c[0], .25, c[1], st));
    st.position.set(0, 0, -L / 2 - .45); g.add(st);
    g.position.set(x, F, z); g.rotation.y = ry;
    g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.userData.noBatch = true; } });
    scene.add(g);
    Colliders.circle(x, z - .5 * Math.cos(ry), .75, 'cravo'); Colliders.circle(x, z + .5 * Math.cos(ry), .55, 'cravo');
    const pos = { x, y: F + 1, z };
    /* teclas se movem enquanto a música toca */
    ANIM.push((dt) => {
      const playing = typeof Sound !== 'undefined' && Sound.harpsichord.isPlaying();
      KEYS.forEach((k, i) => {
        const down = playing && Math.sin(G.t * (7 + (i % 5)) + i * 1.7) > .82;
        k.rotation.x += ((down ? .07 : 0) - k.rotation.x) * Math.min(1, dt * 30);
      });
    });
    let piece = 0;
    Interact.add({
      kind: 'object', room: 'gs',
      info: { t: 'Cravo francês', a: 'Instrumento de teclado do séc. XVII–XVIII', y: 'Sala do Grande Século', d: 'O cravo era o instrumento da corte de Luís XIV. Suas cordas são beliscadas por plectros, o que dá o timbre brilhante. Nos cravos franceses, as teclas naturais eram pretas e os sustenidos, brancos.' },
      center: new THREE.Vector3(x, F + 1.1, z), box: [1.2, 1.4, 2.6], boxCenter: new THREE.Vector3(x, F + .7, z), ry,
      verb: 'Tocar o cravo',
      use: () => {
        if (typeof Sound === 'undefined' || !Sound.harpsichord) return;
        if (Sound.harpsichord.isPlaying()) { Sound.harpsichord.stop(); Events.emit('toast', 'O cravo silencia.'); return; }
        const list = Sound.harpsichord.pieces || [];
        const p = list[piece % Math.max(1, list.length)];
        piece++;
        if (p) { Sound.harpsichord.play(p.id, pos); Events.emit('toast', '♪ ' + p.title + ' — ' + p.composer); }
        Events.emit('achievement', 'music');
      }
    });
  }

  /* ======================= RENASCIMENTO: esfera armilar, baús, tapeçarias ======================= */
  function armillary(x, z) {
    const g = new THREE.Group();
    lathe([[0, 0], [.4, 0], [.38, .08], [.15, .18], [.1, .5], [.14, .9], [.08, 1.2], [0, 1.25]], 24, M.brass, g);
    const c = new THREE.Group(); c.position.y = 1.75; c.rotation.z = .41; g.add(c);
    [[0, 0, 0], [Math.PI / 2, 0, 0], [0, Math.PI / 2, 0], [Math.PI / 2, 0, .4], [1.1, .6, 0]].forEach((r, i) => {
      const rg = new THREE.Mesh(new THREE.TorusGeometry(.5 - (i > 2 ? .08 * (i - 2) : 0), .014, 8, 64), M.brass); rg.rotation.set(r[0], r[1], r[2]); c.add(rg);
    });
    c.add(new THREE.Mesh(new THREE.SphereGeometry(.1, 20, 14), Mats.std({ color: 0x2a5a86, roughness: .4 }, 1)));
    c.add(new THREE.Mesh(new THREE.CylinderGeometry(.008, .008, 1.2, 6), M.brass));
    g.position.set(x, F, z);
    g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.userData.noBatch = true; } });
    scene.add(g);
    Colliders.circle(x, z, .5, 'armilar');
    const spin = { obj: c, vel: .15, axis: 'y', idle: .15 };
    SPIN.push(spin);
    Interact.add({
      kind: 'object', room: 'ren',
      info: { t: 'Esfera armilar', a: 'Instrumento astronômico', y: 'Renascimento', d: 'Modelo do céu com anéis para o equador, os trópicos e a eclíptica. Foi emblema do rei D. Manuel I e símbolo das navegações portuguesas — aparece até na bandeira do Brasil.' },
      center: new THREE.Vector3(x, F + 1.6, z), box: [1.2, 2.4, 1.2], boxCenter: new THREE.Vector3(x, F + 1.2, z),
      verb: 'Girar a esfera',
      use: () => { spin.vel = Math.min(spin.vel + 3, 6); if (typeof Sound !== 'undefined') Sound.globeSpin({ x, y: F + 1.7, z }); }
    });
  }

  function cassone(x, z, ry) {
    const g = new THREE.Group(), W = 1.7, D = .62;
    box(W, .6, D, M.walnut, 0, .4, 0, g);
    box(W + .06, .08, D + .06, M.walnut, 0, .06, 0, g);
    [-.5, .5].forEach((o) => {
      const pnl = new THREE.Mesh(Geo.frameGeometry(.56, .34, [[.05, 0], [.05, .02], [.03, .03], [0, .025], [0, 0]]), M.gilt);
      pnl.position.set(o, .4, D / 2); g.add(pnl);
      const inlay = new THREE.Mesh(new THREE.PlaneGeometry(.52, .3), Mats.std({ color: 0x6a4428, roughness: .5 }, .6)); inlay.position.set(o, .4, D / 2 + .003); g.add(inlay);
    });
    /* interior: forro de veludo e dois livros antigos */
    box(W - .1, .02, D - .1, M.velvet, 0, .2, 0, g);
    box(.3, .06, .22, Mats.std({ color: 0x4a2a1a, roughness: .6 }, .5), -.3, .24, 0, g);
    box(.26, .05, .2, Mats.std({ color: 0x2a3f33, roughness: .6 }, .5), .2, .235, .05, g);
    const hinge = new THREE.Group(); hinge.position.set(0, .7, -D / 2); g.add(hinge);
    const lid = Geo.box(W + .04, .07, D + .04, M.walnut, 0, .035, D / 2, hinge);
    const lidTrim = Geo.box(W, .02, .02, M.gilt, 0, .07, D, hinge);
    g.position.set(x, F, z); g.rotation.y = ry;
    g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.userData.noBatch = true; } });
    lid.userData.noBatch = lidTrim.userData.noBatch = true;
    scene.add(g);
    const c = Math.cos(ry), s = Math.sin(ry);
    Colliders.circle(x - .5 * c, z + .5 * s, .42, 'baú'); Colliders.circle(x + .5 * c, z - .5 * s, .42, 'baú');
    const st = { open: false, a: 0 };
    ANIM.push((dt) => { st.a += ((st.open ? -1.15 : 0) - st.a) * Math.min(1, dt * 4); hinge.rotation.x = st.a; });
    Interact.add({
      kind: 'object', room: 'ren',
      info: { t: 'Cassone (arca nupcial)', a: 'Mobiliário florentino', y: 'séc. XV–XVI', d: 'Os cassoni guardavam o enxoval das noivas da Itália renascentista e eram pintados com cenas da mitologia e da história antiga.' },
      center: new THREE.Vector3(x, F + .6, z), box: [W, .9, D], boxCenter: new THREE.Vector3(x, F + .45, z), ry,
      verb: () => (st.open ? 'Fechar o baú' : 'Abrir o baú'),
      use: () => { st.open = !st.open; if (typeof Sound !== 'undefined') Sound.chestLid(st.open, { x, y: F + .6, z }); }
    });
  }

  function tapestry(x, y, z, ry, w, h, seed) {
    const r = RNG(seed), t = Mats.label(Math.round(w * 150), Math.round(h * 150), (g, cw, ch) => {
      g.fillStyle = '#223524'; g.fillRect(0, 0, cw, ch);
      /* "millefleurs": fundo de flores miúdas típico das tapeçarias do fim do séc. XV */
      for (let i = 0; i < cw * ch / 200; i++) {
        const fx = r() * cw, fy = r() * ch;
        g.fillStyle = ['#c9a24a', '#b83a3a', '#e6dcc0', '#5a7fb5', '#d98a3a'][i % 5];
        g.beginPath(); g.arc(fx, fy, 2 + r() * 3, 0, 7); g.fill();
        g.fillStyle = '#3d6a35'; g.fillRect(fx - 1, fy + 3, 2, 7);
      }
      /* figura central: unicórnio estilizado em silhueta clara */
      g.fillStyle = 'rgba(236,230,214,.92)';
      g.beginPath(); g.ellipse(cw / 2, ch * .58, cw * .2, ch * .1, 0, 0, 7); g.fill();
      g.fillRect(cw / 2 - cw * .17, ch * .62, cw * .03, ch * .16); g.fillRect(cw / 2 + cw * .13, ch * .62, cw * .03, ch * .16);
      g.beginPath(); g.ellipse(cw / 2 + cw * .21, ch * .46, cw * .05, ch * .07, -.4, 0, 7); g.fill();
      g.strokeStyle = '#e8d8a8'; g.lineWidth = 4; g.beginPath(); g.moveTo(cw / 2 + cw * .24, ch * .41); g.lineTo(cw / 2 + cw * .3, ch * .32); g.stroke();
      g.strokeStyle = '#c9a24a'; g.lineWidth = 10; g.strokeRect(5, 5, cw - 10, ch - 10);
      g.fillStyle = '#7a1f2a'; g.fillRect(14, 14, cw - 28, 18); g.fillRect(14, ch - 32, cw - 28, 18);
    });
    const geo = new THREE.PlaneGeometry(w, h, 24, 4), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 3.1) * .015);
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, Mats.phys({ map: t, roughness: .95, sheen: .5, sheenColor: new THREE.Color(0x998866) }, .3));
    const g = new THREE.Group(); g.add(m);
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, w + .3, 8), M.brass); rod.rotation.z = Math.PI / 2; rod.position.y = h / 2 + .05; g.add(rod);
    g.position.set(x, y, z); g.rotation.y = ry;
    STATIC.add(g);
  }

  /* ======================= NEOCLASSICISMO: cadeiras klismos, mesa, braseiros ======================= */
  function klismos(x, z, ry) {
    const g = new THREE.Group();
    box(.5, .045, .46, M.mahogany, 0, .46, 0, g);
    [[-.2, .17], [.2, .17]].forEach((p) => { const l = new THREE.Mesh(new THREE.CylinderGeometry(.018, .012, .46, 8), M.mahogany); l.position.set(p[0], .23, p[1] + .03); l.rotation.x = -.12; g.add(l); });
    [[-.2, -.17], [.2, -.17]].forEach((p) => {
      const cv = new THREE.CatmullRomCurve3([new THREE.Vector3(p[0], .46, p[1]), new THREE.Vector3(p[0], .25, p[1] - .08), new THREE.Vector3(p[0], 0, p[1] - .22)]);
      g.add(new THREE.Mesh(new THREE.TubeGeometry(cv, 10, .018, 6), M.mahogany));
      const up = new THREE.CatmullRomCurve3([new THREE.Vector3(p[0], .46, p[1]), new THREE.Vector3(p[0], .7, p[1] - .06), new THREE.Vector3(p[0], .9, p[1] - .1)]);
      g.add(new THREE.Mesh(new THREE.TubeGeometry(up, 10, .016, 6), M.mahogany));
    });
    const rail = new THREE.CatmullRomCurve3([new THREE.Vector3(-.2, .84, -.26), new THREE.Vector3(0, .88, -.29), new THREE.Vector3(.2, .84, -.26)]);
    g.add(new THREE.Mesh(new THREE.TubeGeometry(rail, 10, .04, 6), M.gilt));
    const cu = new THREE.Mesh(new THREE.BoxGeometry(.46, .06, .42), M.velvetBlue); cu.position.y = .51; g.add(cu);
    g.position.set(x, F, z); g.rotation.y = ry;
    g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    STATIC.add(g);
    Colliders.circle(x, z, .3, 'cadeira');
  }
  function brazier(x, z) {
    const g = new THREE.Group();
    for (let k = 0; k < 3; k++) {
      const a = k / 3 * Math.PI * 2, l = new THREE.Mesh(new THREE.CylinderGeometry(.015, .02, 1.35, 6), M.bronze);
      l.position.set(Math.cos(a) * .17, .66, Math.sin(a) * .17); l.rotation.set(Math.sin(a) * .2, 0, -Math.cos(a) * .2); g.add(l);
    }
    lathe([[0, 1.3], [.14, 1.34], [.3, 1.5], [.28, 1.52], [.12, 1.4], [0, 1.38]], 24, M.bronze, g);
    const fl = new THREE.Mesh(new THREE.ConeGeometry(.12, .38, 10), M.flame); fl.position.y = 1.65; g.add(fl);
    g.position.set(x, F, z);
    g.traverse((o) => { if (o.isMesh) { o.castShadow = o !== fl; o.userData.noBatch = true; } });
    scene.add(g);
    flame(fl, new THREE.Vector3(x, F + 1.8, z), 'brazier');
    Colliders.circle(x, z, .35, 'trípode');
  }

  /* ======================= RELÓGIO DE PÊNDULO (marca a hora do jogo) ======================= */
  function grandfatherClock(x, z, ry) {
    const fb = new THREE.Group();
    box(.6, 2.1, .38, M.walnut, 0, 1.05, 0, fb);
    const face = new THREE.Mesh(new THREE.CircleGeometry(.2, 32), Mats.std({ color: 0xefe6cf, roughness: .5 }, .5)); face.position.set(0, 1.75, .195); fb.add(face);
    fb.position.set(x, F, z); fb.rotation.y = ry;
    scene.add(fb);
    Colliders.circle(x, z, .45, 'relógio');
    Models.swap('vintage_grandfather_clock_01', fb, 2.19, { ry });
    const pos = { x, y: F + 1.6, z };
    let lastHour = Math.floor(G.hour);
    Hooks.second.push(() => {
      const h = Math.floor(G.hour);
      if (h !== lastHour) {
        lastHour = h;
        if (G.started && typeof Sound !== 'undefined' && camera.position.distanceTo(new THREE.Vector3(x, F + 1.6, z)) < 45) Sound.clockChime(h, pos);
      }
    });
    Interact.add({
      kind: 'object', room: roomAt(x, z) && roomAt(x, z).id,
      info: { t: 'Relógio de pêndulo', a: 'Relógio de caixa alta', y: 'marca a hora do museu', d: 'O relógio de pêndulo, aperfeiçoado por Christiaan Huygens em 1656, tornou a medida do tempo muito mais precisa — fruto da mesma confiança na razão que marcou o século clássico.' },
      center: new THREE.Vector3(x, F + 1.5, z), box: [.9, 2.3, .7], boxCenter: new THREE.Vector3(x, F + 1.1, z), ry,
      verb: 'Ver as horas',
      use: () => { Events.emit('toast', 'O relógio marca ' + fmtHour(G.hour) + '.'); if (typeof Sound !== 'undefined') Sound.clockChime(Math.max(1, Math.floor(G.hour) % 12 || 12), pos); }
    });
  }

  /* ======================= construção ======================= */
  function build() {
    safe('lustres', chandeliers);
    safe('arandelas', sconces);
    safe('bancos', benches);
    safe('tapetes', rugs);
    safe('palmeiras', palms);
    safe('cortinas', curtains);
    safe('consoles', consoles);
    safe('globos', () => { globe(-8.5, -38.6); globe(8.5, -38.6); });
    safe('cravo', () => harpsichord(0, -52, Math.PI));
    safe('armilar', () => armillary(-24.15, -52.4));
    safe('cassoni', () => { cassone(-35.35, -47, Math.PI / 2); cassone(-35.35, -58, Math.PI / 2); });
    safe('tapeçarias', () => { tapestry(-30.5, F + 4.6, -34.86, Math.PI, 3.2, 4.6, 3); tapestry(-18, F + 4.6, -34.86, Math.PI, 3.2, 4.6, 4); });
    safe('neoclássico', () => {
      const tbl = new THREE.Group();
      const top = new THREE.Mesh(new THREE.CylinderGeometry(.55, .55, .05, 48), M.marble); top.position.y = .78; tbl.add(top);
      lathe([[0, 0], [.22, 0], [.2, .05], [.08, .1], [.06, .6], [.1, .74], [0, .76]], 24, M.gilt, tbl);
      tbl.position.set(24.15, F, -52.4); tbl.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
      STATIC.add(tbl); Colliders.circle(24.15, -52.4, .7, 'mesa');
      [0, 1, 2, 3].forEach((i) => { const a = i / 4 * Math.PI * 2 + Math.PI / 4; klismos(24.15 + Math.sin(a) * 1.3, -52.4 + Math.cos(a) * 1.3, a + Math.PI); });
      brazier(16.6, -44.5); brazier(16.6, -60.2);
    });
    safe('relógio', () => grandfatherClock(9.6, 11.5, Math.PI));
  }

  /** animações por quadro: chamas, objetos girando, cravo, baús */
  function update(dt) {
    const t = G.t;
    for (const f of FLAMES) {
      const k = 1 + Math.sin(t * 11 + f.ph) * .08 + Math.sin(t * 23 + f.ph * 2) * .05;
      f.mesh.scale.set(f.base.x * (2 - k), f.base.y * k, f.base.z * (2 - k));
    }
    for (const s of SPIN) {
      s.obj.rotation.y += s.vel * dt;
      s.vel = damp(s.vel, s.idle || 0, .35, dt);
    }
    for (const a of ANIM) a(dt);
  }

  return { build, update, flame, LAMPS, FLAMES };
})();
