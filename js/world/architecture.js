/* =============================================================================
   architecture.js — o edifício
   -----------------------------------------------------------------------------
   Exterior: terreno, embasamento, escadaria, pórtico jônico com frontão,
             fachadas com pilastras e janelas, cornija e balaustrada,
             telhado com claraboias e a cúpula de cobre.
   Interior: pisos, paredes, alizares das portas, rodapés/lambris/cornijas
             (cada sala com o seu estilo), forros em caixotões alinhados às
             claraboias, cúpula interna, feixes de luz e sinalização.
   Correções em relação à v11: a fachada dos fundos não invade mais o Anexo
   (pilastra no meio da passagem, janelas e ressalto de pedra), o embasamento
   não cruza a porta principal e as placas não ficam enterradas nas paredes.
   Exporta: Arch
   ========================================================================== */
'use strict';

const Arch = (() => {
  const { box, floor, lathe, fold, sweep, alongWall } = Geo;
  const SKYLIGHTS = [];    // {x0,x1,z0,z1,room}
  const BEAMS = [];        // feixes de luz (claraboias e óculo)
  const LEAVES = [];       // folhas da porta de bronze

  /* ---------- perfis de moldura [u = afastamento da parede, v = altura] ---------- */
  const P = {
    base: [[0, 0], [.03, 0], [.03, .19], [.042, .205], [.042, .228], [.026, .25], [.02, .27], [0, .27]],
    rail: [[0, 0], [.018, 0], [.03, .012], [.038, .035], [.026, .055], [0, .065]],
    picture: [[0, 0], [.02, 0], [.03, .02], [.02, .04], [0, .045]],
    cornice: [[0, 0], [.03, 0], [.04, .03], [.06, .05], [.08, .06], [.08, .1], [.12, .12], [.16, .15], [.2, .16], [.22, .19], [.28, .22], [.31, .27], [.36, .3], [.36, .34], [.4, .36], [.4, .44], [0, .44]],
    string: [[0, 0], [.05, 0], [.07, .03], [.07, .1], [.05, .13], [0, .14]],
    extCornice: [[0, 0], [.08, 0], [.08, .1], [.14, .14], [.18, .22], [.34, .27], [.38, .34], [.66, .38], [.7, .46], [.9, .52], [.9, .64], [.4, .68], [0, .68]]
  };

  /* ---------- estilos das salas: acabamentos de rodapé, lambri, cornija e frisos ---------- */
  const STYLE = {
    hall:   { base: 'marble', dado: null, rail: null, cornice: 'marble', frieze: null, panelK: 0 },
    west:   { base: 'mahogany', dado: 'mahogany', dadoH: 1.05, rail: 'gilt', cornice: 'paintedWood', fillet: 'gilt', picture: 'gilt', panelK: 1.4 },
    east:   { base: 'walnut', dado: 'walnut', dadoH: .95, rail: 'walnut', cornice: 'marble', picture: 'brass', panelK: 1.3 },
    letras: { base: 'walnut', dado: 'walnut', dadoH: 2.5, rail: 'walnut', cornice: 'walnut', panelK: 1.1 },
    ren:    { base: 'pietra', dado: null, rail: null, cornice: 'pietra', string: 'pietra', frieze: 'festoon' },
    gs:     { base: 'paintedWood', dado: 'paintedWood', dadoH: 1.1, rail: 'gilt', cornice: 'paintedWood', fillet: 'gilt', panelK: 1.2, panelMat: 'gilt' },
    neo:    { base: 'nero', dado: 'nero', dadoH: 1.0, rail: 'marble', cornice: 'marble', frieze: 'meander' }
  };
  const mat = (k) => (k === 'paintedWood' ? M.paintedWood : M[k]) || M.marble;

  /* ======================= EXTERIOR ======================= */
  function buildGround() {
    /* gramado (UV em metros, 1000 × 1000 m) */
    const g = new THREE.PlaneGeometry(1000, 1000);
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 1000, uv.getY(i) * 1000);
    Geo.addUV2(g);
    const lawn = new THREE.Mesh(g, M.grass);
    lawn.rotation.x = -Math.PI / 2; lawn.position.y = -0.02; lawn.receiveShadow = true;
    STATIC.add(lawn);
    /* camadas de piso sobre o gramado: polygonOffset evita tremulação à distância */
    Object.assign(M.gravel, { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
    Object.assign(M.paving, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
    floor(-17, 17, 27, 80, 0, M.paving);                 // esplanada central
    [-1, 1].forEach((s) => {                             // faixas ao redor dos canteiros de grama
      const a = s < 0 ? -27.4 : 17, b = s < 0 ? -17 : 27.4;
      floor(a, b, 27, 31, 0, M.paving);
      floor(a, b, 73, 80, 0, M.paving);
    });
    floor(-46, -16.5, 12.8, 27, 0, M.paving);            // calçada diante da fachada
    floor(16.5, 46, 12.8, 27, 0, M.paving);
    floor(-16.5, 16.5, 26.9, 27.5, 0, M.paving);
    floor(-50, 50, -82, 12.8, 0, M.gravel);              // cascalho ao redor do prédio
    floor(-2.6, 2.6, 80, 160, 0, M.gravel);              // alameda de acesso
    floor(-60, -50, -20, 60, 0, M.gravel);
    floor(50, 60, -20, 60, 0, M.gravel);
    [-1, 1].forEach((s) => {                             // alamedas laterais com meio-fio
      floor(s * 30 - 2.5, s * 30 + 2.5, 27, 76, 0, M.gravel);
      box(.22, .16, 49, M.marble, s * 30 - 2.62, .07, 51.5);
      box(.22, .16, 49, M.marble, s * 30 + 2.62, .07, 51.5);
    });
  }

  function buildPodium() {
    box(PW * 2, F, 9, M.facade, 0, F / 2, 16.5);                       // plataforma do pórtico
    for (let i = 0; i < 5; i++) {
      const top = F - (i + 1) * RISE;
      box(PW * 2, top, SD, M.marble, 0, top / 2, 21 + i * SD + SD / 2);
      box(PW * 2 + .06, .04, .08, M.marble, 0, top - .02, 21 + i * SD + .04);     // focinho do degrau
    }
    Colliders.rect(PW, PW + 1, 12, 27.4, 'muro');
    Colliders.rect(-PW - 1, -PW, 12, 27.4, 'muro');
    [-1, 1].forEach((s) => {
      box(1, 1.9, 15.5, M.facade, s * (PW + .5), .95, 19.7);           // muretas laterais
      box(1.3, .22, 15.8, M.marble, s * (PW + .5), 1.95, 19.7);
      box(1.1, .5, 1.1, M.marble, s * (PW + .5), 2.3, 26.6);            // base das cabeças de leão
    });
    const pf = floor(-PW, PW, 12.8, 21, F + .004, M.portico);
    M.portico.polygonOffset = true; M.portico.polygonOffsetFactor = -2; M.portico.polygonOffsetUnits = -4;
    pf.receiveShadow = true;
    /* embasamento corrido (com vão no pórtico — na v11 ele atravessava a porta) */
    const plinth = (x0, x1, z0, z1) => box(x1 - x0, 1.2, z1 - z0, M.baseStone, (x0 + x1) / 2, .6, (z0 + z1) / 2);
    plinth(-37.3, -PW - 1, 12.8, 13.3); plinth(PW + 1, 37.3, 12.8, 13.3);
    plinth(-37.3, 37.3, -71.3, -70.8);
    plinth(-37.3, -36.8, -70.8, 12.8); plinth(36.8, 37.3, -70.8, 12.8);
  }

  /** coluna jônica: plinto, base ática, fuste canelado com êntase, capitel com volutas */
  function column(x, z, y0, s, parent) {
    const g = new THREE.Group(), mt = M.marble;
    box(1.4, .2, 1.4, mt, 0, .1, 0, g);
    lathe([[0, .2], [.68, .2], [.68, .27], [.64, .31], [.6, .34], [.57, .38], [.6, .42], [.58, .47], [.54, .5], [0, .5]], 48, mt, g);
    const sp = [];
    for (let i = 0; i <= 18; i++) { const t = i / 18; sp.push([.5 - .1 * t + .035 * Math.sin(Math.PI * t), .5 + 7.42 * t]); }
    const shaft = new THREE.Mesh(Geo.addUV2(fold(new THREE.LatheGeometry(Geo.V2(sp), 96), 24, .05)), mt);
    Geo.shadow(shaft); g.add(shaft);
    lathe([[0, 7.92], [.45, 7.92], [.47, 7.96], [.45, 8.0], [.47, 8.04], [.56, 8.16], [.6, 8.28], [.58, 8.34], [0, 8.34]], 48, mt, g);
    /* volutas: espirais em tubo nas duas faces, ligadas por um rolo (pulvino) */
    const spiral = [];
    for (let i = 0; i <= 40; i++) { const t = i / 40, a = t * Math.PI * 3.2, r = .2 * (1 - t * .78); spiral.push(new THREE.Vector3(Math.cos(a) * r, -Math.sin(a) * r, 0)); }
    const curve = new THREE.CatmullRomCurve3(spiral);
    [-1, 1].forEach((sx) => {
      [-1, 1].forEach((sz) => {
        const t = Geo.shadow(new THREE.Mesh(Geo.addUV2(new THREE.TubeGeometry(curve, 48, .03, 8)), mt));
        t.position.set(sx * .55, 8.3, sz * .3); t.scale.x = sx; g.add(t);
      });
      const bol = Geo.shadow(new THREE.Mesh(Geo.addUV2(new THREE.CylinderGeometry(.16, .16, .62, 20)), mt));
      bol.rotation.x = Math.PI / 2; bol.position.set(sx * .55, 8.3, 0); g.add(bol);
    });
    box(1.36, .16, .7, mt, 0, 8.42, 0, g);
    box(1.5, .12, 1.5, mt, 0, 8.56, 0, g);
    box(1.44, .3, 1.44, mt, 0, 8.77, 0, g);
    g.scale.setScalar(s);
    g.position.set(x, y0, z);
    (parent || STATIC).add(g);
    Colliders.circle(x, z, .68 * s, 'coluna');
  }
  const CS = IH / 8.92;   // escala que leva a coluna do piso ao forro

  function buildPortico() {
    [-13.8, -10, -6.2, -2.4, 2.4, 6.2, 10, 13.8].forEach((x) => column(x, 19, F, CS));
    [-1, 1].forEach((s) => {
      box(1.2, IH, .8, M.facade, s * 13.8, F + IH / 2, 13.3);           // antas encostadas na fachada
      box(.9, .9, 6.6, M.marble, s * 14.4, TOP + .45, 16.1);
    });
    /* entablamento: arquitrave em três faixas, friso com inscrição, cornija com dentículos */
    box(31, .3, 1.8, M.marble, 0, TOP + .15, 19);
    box(31.1, .3, 1.84, M.marble, 0, TOP + .45, 19);
    box(31.2, .3, 1.88, M.marble, 0, TOP + .75, 19);
    box(31, 1.4, 1.6, M.marble, 0, TOP + 1.6, 19.1);
    const fr = new THREE.Mesh(new THREE.PlaneGeometry(26, 1.15), Mats.std({
      map: Mats.label(2048, 92, (g, w, h) => {
        g.fillStyle = '#e9e2d2'; g.fillRect(0, 0, w, h);
        g.fillStyle = '#3a3126'; g.font = '600 60px Cinzel, Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
        if ('letterSpacing' in g) g.letterSpacing = '16px';
        g.fillText('PASSADO NAS PAREDES', w / 2, h / 2 + 3);
      }), roughness: .45
    }, 1));
    fr.position.set(0, TOP + 1.6, 19.91); STATIC.add(fr);
    box(32, .4, 2.5, M.marble, 0, TOP + 2.5, 19.35);
    box(32.3, .12, 2.7, M.marble, 0, TOP + 2.76, 19.4);
    {
      const D = new THREE.InstancedMesh(Geo.addUV2(new THREE.BoxGeometry(.22, .3, .3)), M.marble, 70), o = new THREE.Object3D();
      for (let i = 0; i < 70; i++) { o.position.set(-15.4 + i * .446, TOP + 2.22, 20.52); o.updateMatrix(); D.setMatrixAt(i, o.matrix); }
      D.castShadow = true; D.receiveShadow = true; scene.add(D);
    }
    /* frontão triangular com tímpano em relevo (coroa de louros e lira) */
    const sh = new THREE.Shape();
    sh.moveTo(-16.2, 0); sh.lineTo(16.2, 0); sh.lineTo(0, 4.1); sh.lineTo(-16.2, 0);
    const pg = Geo.shadow(new THREE.Mesh(Geo.addUV2(new THREE.ExtrudeGeometry(sh, { depth: 7.6, bevelEnabled: false })), M.marble));
    pg.position.set(0, TOP + 2.8, 12.7); STATIC.add(pg);
    const sh2 = new THREE.Shape();
    sh2.moveTo(-14.2, .55); sh2.lineTo(14.2, .55); sh2.lineTo(0, 3.5); sh2.lineTo(-14.2, .55);
    const tp = new THREE.Mesh(Geo.addUV2(new THREE.ShapeGeometry(sh2)), M.facade);
    tp.position.set(0, TOP + 2.8, 20.31); tp.receiveShadow = true; STATIC.add(tp);
    /* relevo: coroa de louros dourada com lira no centro */
    const wreathY = TOP + 4.25;
    for (let i = 0; i < 26; i++) {
      const a = i / 26 * Math.PI * 2, leaf = Geo.shadow(new THREE.Mesh(new THREE.SphereGeometry(.14, 10, 6), M.gilt));
      leaf.scale.set(1, .42, .3); leaf.position.set(Math.cos(a) * 1.05, wreathY + Math.sin(a) * 1.05, 20.36); leaf.rotation.z = a + .6; STATIC.add(leaf);
    }
    [-1, 1].forEach((s) => {
      const arm = Geo.shadow(new THREE.Mesh(new THREE.TorusGeometry(.42, .05, 8, 24, Math.PI * .8), M.gilt));
      arm.position.set(s * .18, wreathY - .05, 20.4); arm.rotation.z = s > 0 ? -.2 : Math.PI + .2; STATIC.add(arm);
    });
    box(.62, .06, .06, M.gilt, 0, wreathY + .35, 20.4);
    for (let k = 0; k < 4; k++) box(.012, .62, .02, M.gilt, -.15 + k * .1, wreathY, 20.4);
    [[-1], [1]].forEach((a) => {
      const ac = Geo.shadow(new THREE.Mesh(new THREE.ConeGeometry(.35, .9, 4), M.marble));
      ac.position.set(a[0] * 16.1, TOP + 3.15, 20.4); STATIC.add(ac);
    });
    const top = Geo.shadow(new THREE.Mesh(new THREE.SphereGeometry(.4, 16, 10), M.marble));
    top.position.set(0, TOP + 7.05, 20.2); STATIC.add(top);
    /* forro do pórtico em caixotões */
    const pc = new THREE.Mesh(Geo.addUV2(new THREE.PlaneGeometry(29, 6.6)), Mats.ceil('ivory'));
    pc.rotation.x = Math.PI / 2; pc.position.set(0, TOP, 16.1); STATIC.add(pc);
    for (let i = -6; i <= 6; i++) box(.18, .22, 6.6, M.marble, i * 2.2, TOP - .11, 16.1, null, { noCast: true });
    for (let j = 0; j < 4; j++) box(29, .22, .18, M.marble, 0, TOP - .11, 13.2 + j * 2.2, null, { noCast: true });
    box(31, .5, 8, M.slate, 0, TOP + 2.3, 16.1);
  }

  /** janela cega com frontão (vidro brilha à noite) */
  const winGlow = Mats.std({ color: 0x1e1c16, emissive: 0xffc880, emissiveIntensity: .1, roughness: .5 }, 1);
  function windowAt(x, y, z, ry, w, h) {
    const g = new THREE.Group();
    box(w + .7, h + .7, .22, M.marble, 0, 0, 0, g);
    box(w, h, .1, winGlow, 0, 0, .1, g);
    const gl = new THREE.Mesh(new THREE.PlaneGeometry(w, h), M.glass); gl.position.z = .2; g.add(gl);
    for (let i = 1; i < 3; i++) box(.06, h, .08, M.iron, -w / 2 + w / 3 * i, 0, .17, g);
    for (let i = 1; i < 4; i++) box(w, .06, .08, M.iron, 0, -h / 2 + h / 4 * i, .17, g);
    box(w + 1.1, .28, .5, M.marble, 0, h / 2 + .5, .12, g);
    box(w + 1.3, .14, .6, M.marble, 0, h / 2 + .7, .14, g);
    box(w + .9, .16, .5, M.marble, 0, -h / 2 - .3, .1, g);
    const gp = new THREE.Shape();
    gp.moveTo(-w / 2 - .5, 0); gp.lineTo(w / 2 + .5, 0); gp.lineTo(0, .7); gp.lineTo(-w / 2 - .5, 0);
    const pd = Geo.shadow(new THREE.Mesh(Geo.addUV2(new THREE.ExtrudeGeometry(gp, { depth: .4, bevelEnabled: false })), M.marble));
    pd.position.set(0, h / 2 + .78, 0); g.add(pd);
    g.position.set(x, y, z); g.rotation.y = ry;
    STATIC.add(g);
  }
  function pilaster(x, z, ry) {
    const g = new THREE.Group(), H = EXT_TOP - F;
    box(.95, .32, .32, M.marble, 0, .16, 0, g);
    box(.72, H - .9, .2, M.facade, 0, .32 + (H - .9) / 2, .02, g);
    box(.95, .42, .32, M.marble, 0, H - .37, 0, g);
    box(1.05, .14, .36, M.marble, 0, H - .09, 0, g);
    g.position.set(x, F, z); g.rotation.y = ry;
    STATIC.add(g);
  }

  function buildFacades() {
    /* paredes (todas as faces, internas e externas, saem de WALLS) */
    for (const w of WALLS) {
      const [x0, x1, z0, z1, y0, y1, faces, o] = w, fm = {};
      for (const k in faces) fm[k] = faces[k] === 'facade' ? M.facade : Mats.wall(faces[k]);
      const def = (o && o.ext) ? M.facade : M.marble;
      fm.py = (o && o.ext) ? M.facade : M.marble;
      Geo.wall(x0, x1, z0, z1, y0, y1, fm, def, !(o && o.solid === false));
    }
    /* fachada principal (sul) */
    [-31, -25, -19, 19, 25, 31].forEach((x) => windowAt(x, F + 4.8, 13.05, 0, 2.2, 4.4));
    [-34, -28, -22, -16.6, 16.6, 22, 28, 34].forEach((x) => pilaster(x, 13.1, 0));
    /* fachadas laterais (prédio principal + Anexo) */
    [8, 0, -8, -16, -24, -31, -40, -48, -56, -64].forEach((z) => {
      windowAt(-37.05, F + 4.8, z, -Math.PI / 2, 2.2, 4.4);
      windowAt(37.05, F + 4.8, z, Math.PI / 2, 2.2, 4.4);
    });
    [12, 4, -4, -12, -20, -27.5, -35.5, -44, -52, -60, -68.4].forEach((z) => { pilaster(-37.1, z, -Math.PI / 2); pilaster(37.1, z, Math.PI / 2); });
    /* fachada norte (fundos do Anexo): agora no lugar certo, z = −70,8 */
    [-30, -18, -6, 6, 18, 30].forEach((x) => windowAt(x, F + 4.8, -71.05, Math.PI, 2.2, 4.4));
    [-36, -24, -12, 0, 12, 24, 36].forEach((x) => pilaster(x, -71.1, Math.PI));
    /* cornija em meia-esquadria contornando todo o edifício + balaustrada */
    const ring = [[-36.8, 12.8], [36.8, 12.8], [36.8, -70.8], [-36.8, -70.8]];
    const outN = [[0, 1], [1, 0], [0, -1], [-1, 0]];
    for (let i = 0; i < 4; i++) {
      const a = ring[i], b = ring[(i + 1) % 4], g = alongWall(P.extCornice, a, b, outN[i], EXT_TOP - .1, 'outer', 'outer');
      if (g) { const m = Geo.shadow(new THREE.Mesh(g, M.marble)); STATIC.add(m); }
    }
    const n = 420, B = new THREE.InstancedMesh(Geo.addUV2(new THREE.LatheGeometry(Geo.V2([[0, 0], [.13, 0], [.13, .05], [.08, .1], [.16, .32], [.1, .55], [.07, .62], [.12, .7], [.12, .76], [0, .76]]), 10)), M.marble, n), o = new THREE.Object3D();
    let i = 0;
    const yb = EXT_TOP + .58, put = (x, z) => { if (i >= n) return; o.position.set(x, yb, z); o.updateMatrix(); B.setMatrixAt(i++, o.matrix); };
    for (let x = -36.4; x <= 36.4; x += .7) { if (Math.abs(x) > 16.4) put(x, 13.35); put(x, -71.35); }
    for (let z = -70.9; z <= 12.9; z += .7) { put(-37.35, z); put(37.35, z); }
    B.count = i; B.castShadow = true; B.receiveShadow = true; scene.add(B);
    box(74.8, .14, .42, M.marble, 0, yb + .83, -71.35);
    box(.42, .14, 84.4, M.marble, -37.35, yb + .83, -29); box(.42, .14, 84.4, M.marble, 37.35, yb + .83, -29);
    [-1, 1].forEach((s) => box(20.6, .14, .42, M.marble, s * 26.9, yb + .83, 13.35));
    box(74.8, .1, .6, M.marble, 0, yb - .05, -71.35);
  }

  /* ======================= TELHADO, CLARABOIAS E FORROS ======================= */
  /** grade dos caixotões de uma sala (linhas em x e em z) */
  function gridOf(r) {
    const nx = Math.max(2, Math.round((r.x1 - r.x0) / 2.4)), nz = Math.max(2, Math.round((r.z1 - r.z0) / 2.4));
    const xs = [], zs = [];
    for (let i = 0; i <= nx; i++) xs.push(r.x0 + (r.x1 - r.x0) * i / nx);
    for (let j = 0; j <= nz; j++) zs.push(r.z0 + (r.z1 - r.z0) * j / nz);
    return { xs, zs };
  }
  const nearest = (arr, v) => arr.reduce((b, x) => (Math.abs(x - v) < Math.abs(b - v) ? x : b), arr[0]);

  /** ajusta cada claraboia às linhas da grade da sala */
  function computeSkylights() {
    for (const r of ROOMS) {
      const gd = gridOf(r);
      for (const s of r.sky) {
        let x0 = nearest(gd.xs, s[0] - s[2] / 2), x1 = nearest(gd.xs, s[0] + s[2] / 2);
        let z0 = nearest(gd.zs, s[1] - s[3] / 2), z1 = nearest(gd.zs, s[1] + s[3] / 2);
        if (x1 - x0 < 1) x1 = x0 + (gd.xs[1] - gd.xs[0]);
        if (z1 - z0 < 1) z1 = z0 + (gd.zs[1] - gd.zs[0]);
        SKYLIGHTS.push({ x0, x1, z0, z1, room: r.id });
      }
    }
  }
  const rectShape = (x0, x1, z0, z1) => { const s = new THREE.Shape(); s.moveTo(x0, z0); s.lineTo(x1, z0); s.lineTo(x1, z1); s.lineTo(x0, z1); s.lineTo(x0, z0); return s; };
  const holePath = (x0, x1, z0, z1) => { const p = new THREE.Path(); p.moveTo(x0, z0); p.lineTo(x0, z1); p.lineTo(x1, z1); p.lineTo(x1, z0); p.lineTo(x0, z0); return p; };
  const domeHole = () => { const h = new THREE.Path(); h.absarc(DOME.x, DOME.z, DOME.r, 0, Math.PI * 2, true); return h; };

  /** forro de uma sala: placa com furos + vigas dos caixotões + rosetas */
  function ceiling(r) {
    const sky = SKYLIGHTS.filter((s) => s.room === r.id), hasDome = r.id === 'hall';
    const sh = rectShape(r.x0, r.x1, r.z0, r.z1);
    sky.forEach((s) => sh.holes.push(holePath(s.x0, s.x1, s.z0, s.z1)));
    if (hasDome) sh.holes.push(domeHole());
    const painted = r.ceiling === 'painted';
    const cm = painted ? paintedCeiling(r) : Mats.ceil(r.ceiling.replace('coffer-', ''));
    const geo = new THREE.ShapeGeometry(sh, 48);
    if (painted) {   /* UV 0..1 ao longo da sala para o afresco */
      const p = geo.attributes.position, uv = geo.attributes.uv;
      for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) - r.x0) / (r.x1 - r.x0), (p.getY(i) - r.z0) / (r.z1 - r.z0));
    }
    const m = new THREE.Mesh(Geo.addUV2(geo), cm);
    m.rotation.x = Math.PI / 2; m.position.y = TOP; m.receiveShadow = true;
    STATIC.add(m);
    if (painted) {   /* sanca dourada em volta do afresco */
      const sides = [[[r.x0, r.z0], [r.x1, r.z0], [0, 1]], [[r.x1, r.z0], [r.x1, r.z1], [-1, 0]], [[r.x1, r.z1], [r.x0, r.z1], [0, -1]], [[r.x0, r.z1], [r.x0, r.z0], [1, 0]]];
      const cove = [[0, 0], [.05, 0], [.3, .1], [.55, .3], [.7, .55], [.74, .62], [0, .62]];
      for (const [a, b, n] of sides) { const g = alongWall(cove, a, b, n, TOP - .62, 'inner', 'inner'); if (g) STATIC.add(Geo.shadow(new THREE.Mesh(g, M.gilt), false, true)); }
      return;
    }
    /* vigas (caixotões), cortadas nos vãos das claraboias e da cúpula */
    const gd = gridOf(r), bw = .26, bd = .34, beamMat = r.ceiling === 'coffer-wood' ? M.walnut : cm;
    const fillet = r.ceiling === 'coffer-ivory' || r.ceiling === 'coffer-white';
    const inHole = (x, z) => sky.some((s) => x > s.x0 + .01 && x < s.x1 - .01 && z > s.z0 + .01 && z < s.z1 - .01) ||
      (hasDome && Math.hypot(x - DOME.x, z - DOME.z) < DOME.r + .3);
    const runs = (fixed, from, to, alongX) => {
      /* percorre a linha em passos e agrupa trechos fora dos vãos */
      const out = [], step = .1;
      let start = null;
      for (let t = from; t <= to + 1e-6; t += step) {
        const x = alongX ? t : fixed, z = alongX ? fixed : t, ok = !inHole(x, z);
        if (ok && start === null) start = t;
        if ((!ok || t + step > to + 1e-6) && start !== null) { const end = ok ? to : t - step; if (end - start > .2) out.push([start, end]); start = null; }
      }
      return out;
    };
    gd.xs.slice(1, -1).forEach((x) => runs(x, r.z0, r.z1, false).forEach(([a, b]) => {
      box(bw, bd, b - a, beamMat, x, TOP - bd / 2, (a + b) / 2, null, { noCast: true });
      if (fillet) box(bw * .5, .012, b - a, M.gilt, x, TOP - bd - .006, (a + b) / 2, null, { noCast: true });
    }));
    gd.zs.slice(1, -1).forEach((z) => runs(z, r.x0, r.x1, true).forEach(([a, b]) => {
      box(b - a, bd, bw, beamMat, (a + b) / 2, TOP - bd / 2, z, null, { noCast: true });
      if (fillet) box(b - a, .012, bw * .5, M.gilt, (a + b) / 2, TOP - bd - .006, z, null, { noCast: true });
    }));
    /* rosetas douradas no centro de cada caixotão */
    for (let i = 0; i < gd.xs.length - 1; i++) for (let j = 0; j < gd.zs.length - 1; j++) {
      const cx = (gd.xs[i] + gd.xs[i + 1]) / 2, cz = (gd.zs[j] + gd.zs[j + 1]) / 2;
      if (inHole(cx, cz)) continue;
      const ro = new THREE.Mesh(new THREE.CylinderGeometry(.16, .2, .05, 16), M.gilt);
      ro.position.set(cx, TOP - .025, cz); ro.castShadow = false; STATIC.add(ro);
    }
  }
  /** afresco de céu pintado para o forro do Grande Século */
  function paintedCeiling(r) {
    const W = 1024, H = Math.round(1024 * (r.z1 - r.z0) / (r.x1 - r.x0));
    const t = Mats.label(W, H, (g) => {
      const gr = g.createRadialGradient(W / 2, H / 2, 40, W / 2, H / 2, Math.max(W, H) * .7);
      gr.addColorStop(0, '#f6efd8'); gr.addColorStop(.35, '#cfe0ee'); gr.addColorStop(1, '#6f8fb4');
      g.fillStyle = gr; g.fillRect(0, 0, W, H);
      const rr = RNG(31);
      for (let i = 0; i < 70; i++) {   /* nuvens em pinceladas suaves */
        const x = rr() * W, y = rr() * H, s = 40 + rr() * 120;
        const cg = g.createRadialGradient(x, y, 0, x, y, s);
        cg.addColorStop(0, 'rgba(255,250,240,.55)'); cg.addColorStop(1, 'rgba(255,250,240,0)');
        g.fillStyle = cg; g.beginPath(); g.arc(x, y, s, 0, 7); g.fill();
      }
      /* sol de Apolo no centro (emblema de Luís XIV, o "Rei Sol") */
      g.save(); g.translate(W / 2, H / 2);
      for (let i = 0; i < 24; i++) { g.rotate(Math.PI / 12); g.fillStyle = 'rgba(214,170,70,.85)'; g.beginPath(); g.moveTo(-10, 60); g.lineTo(10, 60); g.lineTo(0, 150 + (i % 2) * 40); g.fill(); }
      const sg = g.createRadialGradient(0, 0, 10, 0, 0, 62); sg.addColorStop(0, '#fff0b0'); sg.addColorStop(1, '#c9962e');
      g.fillStyle = sg; g.beginPath(); g.arc(0, 0, 62, 0, 7); g.fill(); g.restore();
      g.strokeStyle = 'rgba(160,120,50,.9)'; g.lineWidth = 18; g.strokeRect(9, 9, W - 18, H - 18);
    });
    return Mats.std({ map: t, roughness: .85 }, .4);
  }

  function buildRoof() {
    computeSkylights();
    /* laje do telhado com aberturas (claraboias e cúpula) */
    const rs = rectShape(BUILDING.x0 + .2, BUILDING.x1 - .2, BUILDING.z0 + .2, BUILDING.z1 - .2);
    SKYLIGHTS.forEach((s) => rs.holes.push(holePath(s.x0, s.x1, s.z0, s.z1)));
    rs.holes.push(domeHole());
    const roof = new THREE.Mesh(Geo.addUV2(new THREE.ExtrudeGeometry(rs, { depth: .4, bevelEnabled: false, curveSegments: 48 })), [M.slate, M.facade]);
    roof.rotation.x = Math.PI / 2; roof.position.y = EXT_TOP - .05;
    Geo.shadow(roof); STATIC.add(roof);
    for (const r of ROOMS) ceiling(r);
    /* claraboias: poço de luz (paredes brancas), caixilho, vidro com montantes */
    const well = Mats.std({ color: 0xf4f1ea, roughness: .9 }, .5), wh = EXT_TOP - TOP;
    for (const s of SKYLIGHTS) {
      const cx = (s.x0 + s.x1) / 2, cz = (s.z0 + s.z1) / 2, w = s.x1 - s.x0, d = s.z1 - s.z0;
      box(w, wh, .06, well, cx, TOP + wh / 2, s.z0 - .03, null, { noCast: true });
      box(w, wh, .06, well, cx, TOP + wh / 2, s.z1 + .03, null, { noCast: true });
      box(.06, wh, d, well, s.x0 - .03, TOP + wh / 2, cz, null, { noCast: true });
      box(.06, wh, d, well, s.x1 + .03, TOP + wh / 2, cz, null, { noCast: true });
      const gl = new THREE.Mesh(new THREE.PlaneGeometry(w, d), M.glass);
      gl.rotation.x = -Math.PI / 2; gl.position.set(cx, EXT_TOP - .1, cz); STATIC.add(gl);
      for (let i = 1; i < 4; i++) box(.05, .08, d, M.iron, s.x0 + w / 4 * i, EXT_TOP - .08, cz, null, { noCast: true });
      box(w, .08, .05, M.iron, cx, EXT_TOP - .08, cz, null, { noCast: true });
    }
  }

  /* ======================= CÚPULA ======================= */
  function buildDome() {
    const cz = DOME.z, r = DOME.r;
    /* textura dos caixotões da cúpula interna */
    const t = Mats.genPBR(1024, 1, (u, v) => {
      const vv = 1 - v, cu = (u * 24) % 1, cv = (vv * 6) % 1, ed = Math.min(cu, 1 - cu, cv, 1 - cv);
      let c = [222, 212, 188], h = .55, ro = .85;
      if (vv > .93) { c = [118, 32, 40]; h = .4; if (Math.abs(((u * 48) % 1) - .5) < .12) c = [200, 164, 86]; }
      else if (ed < .07) { c = [240, 234, 220]; h = 1; }
      else if (ed < .09) { c = [200, 164, 86]; h = .8; ro = .35; }
      else {
        const rr = Math.hypot(cu - .5, cv - .5);
        if (rr < .12) { c = [204, 168, 88]; h = .85; ro = .3; } else if (rr < .17) c = [156, 132, 92];
        h = .25;
        const n = NZ.f(u * 24, vv * 12, 24, 3);
        c = [c[0] * (.9 + n * .12), c[1] * (.9 + n * .12), c[2] * (.9 + n * .12)];
      }
      return [c[0], c[1], c[2], h, ro];
    }, 2.4);
    t.map.repeat.set(1, 1); t.normalMap.repeat.set(1, 1); t.roughnessMap.repeat.set(1, 1);
    const dmat = Mats.fromSet(t, { side: THREE.BackSide }, .8);
    const dm = new THREE.Mesh(new THREE.SphereGeometry(r, 96, 40, 0, Math.PI * 2, .2, Math.PI / 2 - .2), dmat);
    dm.position.set(0, TOP, cz); dm.receiveShadow = true; STATIC.add(dm);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r, .2, 12, 96), M.gilt);
    ring.rotation.x = Math.PI / 2; ring.position.set(0, TOP, cz); STATIC.add(ring);
    const ob = new THREE.Mesh(new THREE.TorusGeometry(r * Math.sin(.2), .1, 10, 48), M.gilt);
    ob.rotation.x = Math.PI / 2; ob.position.set(0, TOP + r * Math.cos(.2), cz); STATIC.add(ob);
    /* tambor, cúpula de cobre com nervuras e lanternim */
    const drum = new THREE.Mesh(Geo.addUV2(new THREE.CylinderGeometry(8.6, 8.6, 1.9, 64, 1, true)), M.facade);
    drum.position.set(0, EXT_TOP + .9, cz); Geo.shadow(drum); STATIC.add(drum);
    for (let i = 0; i < 16; i++) {
      const a = i / 16 * Math.PI * 2, b = box(.7, 1.9, .5, M.marble, Math.cos(a) * 8.75, EXT_TOP + .9, cz + Math.sin(a) * 8.75);
      b.rotation.y = -a - Math.PI / 2;
      const w = box(.9, 1.0, .08, winGlow, Math.cos(a + Math.PI / 16) * 8.64, EXT_TOP + .9, cz + Math.sin(a + Math.PI / 16) * 8.64);
      w.rotation.y = -(a + Math.PI / 16) - Math.PI / 2;
    }
    const cu = new THREE.Mesh(Geo.addUV2(fold(new THREE.SphereGeometry(8.5, 96, 40, 0, Math.PI * 2, .22, Math.PI / 2 - .22), 16, .014)), M.copper);
    cu.position.set(0, EXT_TOP + 1.85, cz); Geo.shadow(cu); STATIC.add(cu);
    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(8.6, .24, 10, 96), M.marble);
    ring2.rotation.x = Math.PI / 2; ring2.position.set(0, EXT_TOP + 1.85, cz); STATIC.add(ring2);
    const top = EXT_TOP + 1.85 + 8.5 * Math.cos(.22);
    const gl = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.35, 2.2, 24, 1, true), M.glass);
    gl.position.set(0, top + 1.0, cz); STATIC.add(gl);
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * Math.PI * 2, c = Geo.shadow(new THREE.Mesh(new THREE.CylinderGeometry(.09, .11, 2.3, 10), M.marble));
      c.position.set(Math.cos(a) * 1.38, top + 1.05, cz + Math.sin(a) * 1.38); STATIC.add(c);
    }
    const bs = Geo.shadow(new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.8, .35, 24), M.marble)); bs.position.set(0, top - .05, cz); STATIC.add(bs);
    const cap = Geo.shadow(new THREE.Mesh(new THREE.ConeGeometry(1.8, 1.5, 24), M.copper)); cap.position.set(0, top + 2.95, cz); STATIC.add(cap);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(.24, 16, 12), M.gilt); ball.position.set(0, top + 3.85, cz); STATIC.add(ball);
    /* poço do óculo ligando a cúpula interna ao lanternim */
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(r * Math.sin(.2), 1.35, top - (TOP + r * Math.cos(.2)), 24, 1, true), Mats.std({ color: 0xf2eee6, roughness: .9, side: THREE.DoubleSide }, .4));
    tube.position.set(0, (top + TOP + r * Math.cos(.2)) / 2, cz); STATIC.add(tube);
    /* medalhão de mármore no piso sob a cúpula (rosa dos ventos) */
    const [c, g] = mkCanvas(1024, 1024);
    g.translate(512, 512);
    g.strokeStyle = '#b8984a'; g.lineWidth = 8;
    [500, 472, 380, 352, 240].forEach((q) => { g.beginPath(); g.arc(0, 0, q, 0, 7); g.stroke(); });
    for (let i = 0; i < 32; i++) {
      g.save(); g.rotate(i / 32 * Math.PI * 2);
      g.fillStyle = i % 2 ? '#2f4f40' : '#7a2230';
      g.beginPath(); g.moveTo(0, -(i % 4 === 0 ? 350 : 300)); g.lineTo(i % 4 === 0 ? 34 : 18, -120); g.lineTo(i % 4 === 0 ? -34 : -18, -120); g.fill(); g.restore();
    }
    for (let i = 0; i < 48; i++) { const a = i / 48 * Math.PI * 2; g.fillStyle = i % 2 ? '#7a2230' : '#2f4f40'; g.beginPath(); g.arc(Math.cos(a) * 426, Math.sin(a) * 426, 16, 0, 7); g.fill(); }
    g.fillStyle = '#c9a24a'; g.beginPath(); g.arc(0, 0, 60, 0, 7); g.fill();
    const mt = new THREE.CanvasTexture(c); mt.encoding = THREE.sRGBEncoding; mt.anisotropy = MAX_ANISO;
    const md = new THREE.Mesh(new THREE.CircleGeometry(7, 96), Mats.std({ map: mt, transparent: true, opacity: .92, depthWrite: false, roughness: .2, metalness: .1, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 }, 1));
    md.rotation.x = -Math.PI / 2; md.position.set(0, F + .006, cz); md.receiveShadow = true; md.userData.noBatch = true; scene.add(md);
    /* estrado circular para a peça central */
    [[2.8, .28], [2.3, .28]].forEach((v, i) => {
      const cc = Geo.shadow(new THREE.Mesh(Geo.addUV2(new THREE.CylinderGeometry(v[0], v[0] + .06, v[1], 64)), M.verde));
      cc.position.set(0, F + .14 + i * .28, cz); STATIC.add(cc);
    });
    Colliders.circle(0, cz, 2.9, 'estrado');
    /* feixe de luz do óculo */
    const btop = TOP + r * Math.cos(.2) - .05;
    BEAMS.push({ cx: 0, cz, H: btop - F - .1, top: btop, round: r * Math.sin(.2) * .95 });
  }

  /* ======================= INTERIOR ======================= */
  function buildFloors() {
    for (const r of ROOMS) {
      const m = Mats.floor(r.floor);
      floor(r.x0, r.x1, r.z0, r.z1, F, m);
    }
    /* soleiras de mármore nos vãos */
    for (const d of DOORS) {
      if (d.axis === 'x') floor(d.c - d.t / 2, d.c + d.t / 2, d.a, d.b, F + .002, M.marble);
      else floor(d.a, d.b, d.c - d.t / 2, d.c + d.t / 2, F + .002, M.marble);
    }
    /* reflexo planar: mármore polido reflete mais, madeira encerada menos */
    Reflections.patchFloor(Mats.floor('checker'), 1.0);
    Reflections.patchFloor(Mats.floor('mosaic'), .45);
    ['parquetHerring', 'parquetRect', 'parquetDiag', 'woodPlanks'].forEach((k) => Reflections.patchFloor(Mats.floor(k), .55));
    Reflections.patchFloor(Mats.floor('terracotta'), .25);
  }

  /** trechos de parede de uma sala (bordas do retângulo menos os vãos) */
  function roomRuns(r, withDoors) {
    const edges = [
      { key: 'n', a: [r.x0, r.z0], b: [r.x1, r.z0], n: [0, 1], axis: 'z', c: r.z0, from: r.x0, to: r.x1 },
      { key: 's', a: [r.x1, r.z1], b: [r.x0, r.z1], n: [0, -1], axis: 'z', c: r.z1, from: r.x0, to: r.x1 },
      { key: 'w', a: [r.x0, r.z1], b: [r.x0, r.z0], n: [1, 0], axis: 'x', c: r.x0, from: r.z0, to: r.z1 },
      { key: 'e', a: [r.x1, r.z0], b: [r.x1, r.z1], n: [-1, 0], axis: 'x', c: r.x1, from: r.z0, to: r.z1 }
    ];
    const out = [];
    for (const e of edges) {
      if (r.id === 'hall' && e.key === 'n') continue;              // Rotunda aberta para a Galeria das Letras
      const gaps = [];
      if (withDoors) {
        for (const d of DOORS) {
          if (d.axis !== e.axis) continue;
          if (Math.abs(Math.abs(d.c - e.c) - d.t / 2) > .08) continue;
          gaps.push([d.a - CASING, d.b + CASING]);
        }
      }
      if (r.id === 'letras' && e.key === 's') gaps.push([-11.7, 11.7]);
      gaps.sort((p, q) => p[0] - q[0]);
      /* na Rotunda as paredes laterais terminam soltas onde ela se abre para a Galeria */
      const startEnd = (r.id === 'hall' && (e.key === 'w' || e.key === 'e')) ? 'flat' : 'inner';
      let cur = e.from;
      const segs = [];
      for (const g of gaps) { if (g[0] > cur) segs.push([cur, g[0], cur === e.from ? startEnd : 'flat', 'flat']); cur = Math.max(cur, g[1]); }
      if (cur < e.to) segs.push([cur, e.to, cur === e.from ? startEnd : 'flat', 'inner']);
      for (const [s0, s1, ea, eb] of segs) {
        const A = e.axis === 'z' ? [s0, e.c] : [e.c, s0], B = e.axis === 'z' ? [s1, e.c] : [e.c, s1];
        out.push({ a: A, b: B, n: e.n, endA: ea, endB: eb, len: s1 - s0 });
      }
    }
    return out;
  }

  /** rodapé, lambri com almofadas, guarda-cadeira, friso e cornija de cada sala */
  function buildTrims() {
    for (const r of ROOMS) {
      const st = STYLE[r.id];
      const runs = roomRuns(r, true), top = roomRuns(r, false);
      for (const run of runs) {
        const add = (profile, y, material, oA, oB) => {
          const g = alongWall(profile, run.a, run.b, run.n, y, oA || run.endA, oB || run.endB);
          if (g) STATIC.add(Geo.shadow(new THREE.Mesh(g, material), false, true));
        };
        if (st.dado) {
          /* painel do lambri (chapa fina) + almofadas em moldura */
          const H = st.dadoH, t = .022;
          const g = alongWall([[0, 0], [t, 0], [t, H], [0, H]], run.a, run.b, run.n, F, run.endA, run.endB);
          if (g) STATIC.add(Geo.shadow(new THREE.Mesh(g, mat(st.dado)), false, true));
          if (st.panelK && run.len > 1.2) {
            const n = Math.max(1, Math.round(run.len / st.panelK)), pw = run.len / n;
            const dx = (run.b[0] - run.a[0]) / run.len, dz = (run.b[1] - run.a[1]) / run.len;
            const ph = H - .5, prof = [[.03, 0], [.03, .01], [.018, .022], [0, .026], [0, 0]];
            for (let i = 0; i < n; i++) {
              const cxp = run.a[0] + dx * pw * (i + .5), czp = run.a[1] + dz * pw * (i + .5);
              const fg = Geo.frameGeometry(pw - .34, ph - .12, prof);
              const fm = new THREE.Mesh(fg, mat(st.panelMat || st.dado));
              fm.position.set(cxp + run.n[0] * t, F + .28 + ph / 2, czp + run.n[1] * t);
              fm.rotation.y = Math.atan2(run.n[0], run.n[1]);
              STATIC.add(fm);
            }
          }
          add(P.rail, F + H - .03, mat(st.rail || st.dado));
        }
        add(P.base, F, mat(st.base));
      }
      for (const run of top) {
        const add = (profile, y, material) => {
          const g = alongWall(profile, run.a, run.b, run.n, y, run.endA === 'flat' ? 'flat' : 'inner', run.endB === 'flat' ? 'flat' : 'inner');
          if (g) STATIC.add(Geo.shadow(new THREE.Mesh(g, material), false, true));
        };
        add(P.cornice, TOP - .44, mat(st.cornice));
        if (st.fillet) add([[0, 0], [.012, 0], [.012, .03], [0, .03]], TOP - .52, M.gilt);
        if (st.picture) add(P.picture, F + 7.4, mat(st.picture));
        if (st.string) add(P.string, F + 7.3, mat(st.string));
        if (st.frieze) frieze(run, st.frieze);
      }
    }
  }

  /* faixas decorativas: grinalda renascentista e grega (meandro) neoclássica */
  const FRIEZE = {};
  function friezeTex(kind) {
    if (FRIEZE[kind]) return FRIEZE[kind];
    const t = kind === 'festoon'
      ? Mats.label(1024, 128, (g, w, h) => {
        g.fillStyle = '#5a2e1a'; g.fillRect(0, 0, w, h);
        for (let i = 0; i < 8; i++) {
          const x0 = i * 128, x1 = x0 + 128;
          g.strokeStyle = '#4f7a3a'; g.lineWidth = 15; g.beginPath(); g.moveTo(x0 + 8, 26); g.quadraticCurveTo((x0 + x1) / 2, 118, x1 - 8, 26); g.stroke();
          for (let k = 0; k < 12; k++) {
            const tt = (k + .5) / 12, x = x0 + 8 + (x1 - x0 - 16) * tt, y = 26 + (1 - Math.pow(2 * tt - 1, 2)) * 46;
            g.fillStyle = k % 3 ? '#6c9a4a' : '#d89a3a'; g.beginPath(); g.arc(x, y + (k % 2 ? 4 : -3), k % 3 ? 8 : 6, 0, 7); g.fill();
          }
          g.fillStyle = '#8a1f2a'; g.fillRect(x0 - 4, 10, 10, 38);
        }
      })
      : Mats.label(1024, 96, (g, w, h) => {
        g.fillStyle = '#16110c'; g.fillRect(0, 0, w, h);
        g.strokeStyle = '#c9a24a'; g.lineWidth = 7; g.lineCap = 'square';
        for (let i = 0; i < w / 64; i++) {
          const x = i * 64 + 8;
          g.beginPath(); g.moveTo(x, 84); g.lineTo(x, 14); g.lineTo(x + 46, 14); g.lineTo(x + 46, 64); g.lineTo(x + 22, 64); g.lineTo(x + 22, 38); g.stroke();
          g.beginPath(); g.moveTo(x + 46, 84); g.lineTo(x + 64, 84); g.stroke();
        }
        g.fillStyle = '#c9a24a'; g.fillRect(0, 2, w, 4); g.fillRect(0, h - 6, w, 4);
      });
    t.wrapS = THREE.RepeatWrapping;
    FRIEZE[kind] = t;
    return t;
  }
  function frieze(run, kind) {
    const tex = friezeTex(kind).clone(); tex.needsUpdate = true;
    const h = kind === 'festoon' ? .7 : .55, len = run.len - .02;
    tex.repeat.set(len / (h * 8), 1);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(len, h), Mats.std({ map: tex, roughness: .6, metalness: .1 }, .5));
    const cx = (run.a[0] + run.b[0]) / 2, cz = (run.a[1] + run.b[1]) / 2;
    m.position.set(cx + run.n[0] * .012, TOP - .44 - h / 2 - .1, cz + run.n[1] * .012);
    m.rotation.y = Math.atan2(run.n[0], run.n[1]);
    STATIC.add(m);
  }

  /** alizares de mármore em volta das passagens (dos dois lados) e frontão sobre as principais */
  function buildCasings() {
    for (const d of DOORS) {
      if (d.id === 'entrada') continue;
      const w = d.b - d.a, cy = F + d.h / 2, c = CASING;
      [-1, 1].forEach((side) => {
        const off = d.c + side * (d.t / 2 + .03);
        const put = (bw, bh, along, y) => {
          if (d.axis === 'x') box(.06, bh, bw, M.marble, off, y, along);
          else box(bw, bh, .06, M.marble, along, y, off);
        };
        /* ombreiras até a altura do vão; a verga apoia em cima delas (sem faces sobrepostas) */
        put(c, d.h, d.a - c / 2, cy);
        put(c, d.h, d.b + c / 2, cy);
        const headY = F + d.h + c * .35;
        if (d.axis === 'x') box(.08, c * .7, w + 2 * c + .1, M.marble, d.c + side * (d.t / 2 + .04), headY, (d.a + d.b) / 2);
        else box(w + 2 * c + .1, c * .7, .08, M.marble, (d.a + d.b) / 2, headY, d.c + side * (d.t / 2 + .04));
        if (d.h >= 7) {   /* pequena cornija sobre as portas principais */
          const y = F + d.h + c * .7 + .08;
          if (d.axis === 'x') box(.22, .16, w + 2 * c + .5, M.marble, d.c + side * (d.t / 2 + .11), y, (d.a + d.b) / 2);
          else box(w + 2 * c + .5, .16, .22, M.marble, (d.a + d.b) / 2, y, d.c + side * (d.t / 2 + .11));
        }
      });
    }
  }

  /** placas com o nome da sala de destino, acima de cada passagem (dos dois lados) */
  function buildSigns() {
    const sign = (x, y, z, ry, w, h, text, col) => {
      const t = Mats.label(Math.round(w * 200), Math.round(h * 200), (g, cw, ch) => {
        g.fillStyle = col; g.fillRect(0, 0, cw, ch);
        g.strokeStyle = '#c9a24a'; g.lineWidth = 5; g.strokeRect(8, 8, cw - 16, ch - 16);
        g.fillStyle = '#ecd9a2'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.font = '600 ' + Math.round(ch * .3) + 'px Cinzel, Georgia, serif';
        wrapText(g, text, cw / 2, ch / 2 + 2, cw - 40, Math.round(ch * .36), true);
      });
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), Mats.std({ map: t, roughness: .5, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: .15 }, .6));
      m.position.set(x, y, z); m.rotation.y = ry; STATIC.add(m);
    };
    const COLORS = { hall: '#3b3328', west: '#5a2027', east: '#243f33', letras: '#4a4338', ren: '#5a3a1c', gs: '#18284a', neo: '#6e1d14' };
    for (const d of DOORS) {
      if (!d.rooms[1]) continue;
      const mid = (d.a + d.b) / 2, y = F + d.h + 1.25;
      d.rooms.forEach((from, i) => {
        const to = roomById(d.rooms[1 - i]);
        if (!to) return;
        /* lado do vão voltado para a sala "from" */
        const r = roomById(from);
        const side = d.axis === 'x' ? Math.sign(((r.x0 + r.x1) / 2) - d.c) : Math.sign(((r.z0 + r.z1) / 2) - d.c);
        const off = d.c + side * (d.t / 2 + .04);
        const text = to.name.toUpperCase();
        const w = Math.min(6.2, Math.max(4.2, text.length * .17));
        if (d.axis === 'x') sign(off, y, mid, side > 0 ? Math.PI / 2 : -Math.PI / 2, w, 1.05, text, COLORS[to.id]);
        else sign(mid, y, off, side > 0 ? 0 : Math.PI, w, 1.05, text, COLORS[to.id]);
      });
    }
  }

  /** colunas internas (Rotunda e salas laterais do Anexo) */
  function buildColumns() {
    [-10, 10].forEach((x) => [-19, -14, 6, 10].forEach((z) => column(x, z, F, CS)));
    [-24, 24].forEach((x) => [-41, -63.5].forEach((z) => column(x, z, F, CS)));
  }

  /** painéis informativos (totens de pé e placas de parede) a partir de content.js */
  function buildPanels() {
    for (const p of PANELS) {
      const W = p.kind === 'wall' ? p.w : 1.25, H = p.kind === 'wall' ? p.h : 1.75;
      const t = Mats.label(Math.round(W * 360), Math.round(H * 360), (g, cw, ch) => {
        g.fillStyle = '#17130e'; g.fillRect(0, 0, cw, ch);
        g.strokeStyle = '#b8984a'; g.lineWidth = 6; g.strokeRect(12, 12, cw - 24, ch - 24);
        g.lineWidth = 2; g.strokeRect(24, 24, cw - 48, ch - 48);
        g.fillStyle = '#e8d29a'; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
        const hs = Math.round(Math.min(cw * .065, 46));
        g.font = '600 ' + hs + 'px Cinzel, Georgia, serif';
        const hl = wrapText(g, p.head, cw / 2, 40 + hs * 1.2, cw * .84, hs * 1.15);
        g.fillStyle = '#f3ead6'; g.textAlign = 'left';
        const bs = Math.round(Math.min(cw * .046, 30));
        g.font = bs + 'px "Cormorant Garamond", Georgia, serif';
        wrapText(g, p.body, Math.round(cw * .08), 40 + hs * 1.2 + hl * hs * 1.15 + bs * 1.2, cw * .84, Math.round(bs * 1.32));
      });
      const pm = Mats.std({ map: t, roughness: .55, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: .12 }, .5);
      if (p.kind === 'wall') {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(W, H), pm);
        m.position.set(p.x, p.y, p.z); m.rotation.y = p.ry; STATIC.add(m);
        const fr = new THREE.Mesh(Geo.frameGeometry(W, H, [[.06, 0], [.06, .03], [.03, .05], [0, .04]]), M.gilt);
        fr.position.set(p.x - Math.sin(p.ry) * .005, p.y, p.z - .005); fr.rotation.y = p.ry; STATIC.add(fr);
      } else {
        const g = new THREE.Group();
        const face = new THREE.Mesh(new THREE.PlaneGeometry(W, H), pm);
        face.position.set(0, .55 + H / 2, .026); g.add(face);
        box(W + .08, H + .08, .05, M.walnut, 0, .55 + H / 2, 0, g);
        [-1, 1].forEach((s) => box(.05, .58, .05, M.brass, s * (W / 2 - .12), .29, 0, g));
        box(W * .9, .03, .32, M.brass, 0, .015, 0, g);
        g.position.set(p.x, F, p.z); g.rotation.y = p.ry; STATIC.add(g);
        Colliders.circle(p.x, p.z, .55, 'painel');
      }
    }
  }

  /* ======================= PORTA DE BRONZE (abre quando o visitante se aproxima) ======================= */
  function buildEntrance() {
    [-1, 1].forEach((s) => box(.7, 7.2, 1.1, M.marble, s * 3.35, F + 3.6, 12.4));
    box(7.6, .7, 1.2, M.marble, 0, F + 7.35, 12.4);
    box(8.4, .25, 1.4, M.marble, 0, F + 7.82, 12.45);
    [-1, 1].forEach((s) => {
      const p = new THREE.Group(); p.position.set(s * 3, F, 12.25);
      const lf = new THREE.Group(); lf.position.x = -s * 1.5; p.add(lf);
      box(3, 6.95, .2, M.bronze, 0, 3.475, 0, lf, null);
      for (let r = 0; r < 3; r++) for (let c = 0; c < 2; c++) {
        const pnl = new THREE.Mesh(Geo.frameGeometry(.95, 1.5, [[.08, 0], [.08, .02], [.05, .05], [0, .04]]), M.bronze);
        pnl.position.set((c - .5) * 1.3, 1.3 + r * 1.95, .1); lf.add(pnl);
        const boss = new THREE.Mesh(new THREE.SphereGeometry(.12, 16, 10), M.gilt); boss.scale.z = .4; boss.position.set((c - .5) * 1.3, 1.3 + r * 1.95, .12); lf.add(boss);
      }
      const ring = new THREE.Mesh(new THREE.TorusGeometry(.16, .025, 8, 24), M.gilt); ring.position.set(-s * 1.25, 3.3, .16); lf.add(ring);
      lf.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.userData.noBatch = true; } });
      scene.add(p);
      LEAVES.push({ p, s, a: 0, open: false });
    });
  }
  function updateDoors(dt) {
    const cp = camera.position;
    const near = Math.hypot(cp.x, cp.z - 15) < 10 || (G.inside && cp.z > 3 && Math.abs(cp.x) < 9);
    const tgt = near ? 1.65 : 0;
    for (const D of LEAVES) {
      const was = D.open;
      D.a += (tgt - D.a) * Math.min(1, dt * 1.6);
      D.p.rotation.y = -D.s * D.a;
      D.open = D.a > .3;
      if (D.open !== was && D.s > 0 && typeof Sound !== 'undefined') Sound.door({ x: 0, y: F + 3, z: 12.4 });
    }
  }

  /* ======================= FEIXES DE LUZ E POEIRA ======================= */
  const beamTex = (() => {
    const [c, g] = mkCanvas(64, 256);
    const v = g.createLinearGradient(0, 0, 0, 256);
    v.addColorStop(0, 'rgba(255,255,255,.75)'); v.addColorStop(.6, 'rgba(255,255,255,.22)'); v.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = v; g.fillRect(0, 0, 64, 256);
    g.globalCompositeOperation = 'destination-in';
    const hz = g.createLinearGradient(0, 0, 64, 0);
    hz.addColorStop(0, 'rgba(0,0,0,0)'); hz.addColorStop(.25, 'rgba(0,0,0,1)'); hz.addColorStop(.75, 'rgba(0,0,0,1)'); hz.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = hz; g.fillRect(0, 0, 64, 256);
    return new THREE.CanvasTexture(c);
  })();
  const beamMat = new THREE.MeshBasicMaterial({ map: beamTex, color: 0xffe2b0, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false, toneMapped: false });
  const hid = new THREE.MeshBasicMaterial({ visible: false });
  const DUST = [];
  function buildBeams() {
    for (const s of SKYLIGHTS) BEAMS.push({ cx: (s.x0 + s.x1) / 2, cz: (s.z0 + s.z1) / 2, w: (s.x1 - s.x0) * .96, d: (s.z1 - s.z0) * .96, H: IH - .4, top: TOP - .1 });
    for (const b of BEAMS) {
      const geo = b.round ? new THREE.CylinderGeometry(b.round, b.round, b.H, 28, 1, true) : new THREE.BoxGeometry(b.w, b.H, b.d);
      const m = new THREE.Mesh(geo, b.round ? beamMat : [beamMat, beamMat, hid, hid, beamMat, beamMat]);
      m.matrixAutoUpdate = false; m.frustumCulled = false; m.renderOrder = 3; m.layers.set(LAYER.NO_REFLECT);
      scene.add(m); b.mesh = m;
      /* partículas de poeira flutuando no feixe */
      const n = Q.trees >= 1 ? 220 : 90, P = new Float32Array(n * 3), seed = [];
      for (let i = 0; i < n; i++) seed.push([Math.random(), Math.random(), Math.random(), Math.random() * 6.28]);
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3));
      const pts = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xfff0d0, size: .018, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
      pts.frustumCulled = false; pts.layers.set(LAYER.NO_REFLECT); scene.add(pts);
      DUST.push({ b, pts, P, seed, n });
    }
  }
  const _bm = new THREE.Matrix4();
  /** inclina os feixes conforme a direção do sol */
  function updateBeams(dt) {
    const d = Env.S.sunDir, on = Env.S.up > .1 && GFX.volumetric;
    const kx = clamp(d.x / Math.max(.15, d.y), -2.6, 2.6), kz = clamp(d.z / Math.max(.15, d.y), -2.6, 2.6);
    const cloudy = 1 - .8 * (typeof Weather !== 'undefined' ? Weather.cloudiness() : 0);
    beamMat.opacity = on ? smooth(.1, .5, Env.S.up) * .16 * cloudy : 0;
    for (const b of BEAMS) {
      const yc = b.top - b.H / 2;
      _bm.set(1, kx, 0, b.cx - kx * b.H / 2, 0, 1, 0, yc, 0, kz, 1, b.cz - kz * b.H / 2, 0, 0, 0, 1);
      b.mesh.matrix.copy(_bm); b.mesh.matrixWorldNeedsUpdate = true; b.mesh.visible = on;
    }
    /* poeira só perto do visitante */
    const cp = camera.position;
    for (const D of DUST) {
      const b = D.b, near = on && Math.hypot(cp.x - b.cx, cp.z - b.cz) < 22;
      D.pts.visible = near;
      if (!near) continue;
      D.pts.material.opacity = beamMat.opacity * 4;
      for (let i = 0; i < D.n; i++) {
        const s = D.seed[i];
        s[1] = (s[1] + dt * .006 * (.5 + s[2])) % 1;
        const h = s[1], y = b.top - h * b.H;
        const w = b.round ? b.round : b.w / 2, dd = b.round ? b.round : b.d / 2;
        const ox = (s[0] - .5) * 2 * w + Math.sin(G.t * .3 + s[3]) * .15, oz = (s[2] - .5) * 2 * dd + Math.cos(G.t * .27 + s[3]) * .15;
        D.P[i * 3] = b.cx + ox + kx * (b.top - y);
        D.P[i * 3 + 1] = y;
        D.P[i * 3 + 2] = b.cz + oz + kz * (b.top - y);
      }
      D.pts.geometry.attributes.position.needsUpdate = true;
    }
  }

  /* ======================= construção completa ======================= */
  function build() {
    M.baseStone = Mats.fromSet(Mats.texFlat([168, 158, 138], 128, 2, 14, .9), {}, .8);
    Mats.ashlar(M.baseStone, .9, .45); Mats.wettable(M.baseStone);
    Mats.upgrade(M.baseStone, 'beige_wall_001', 3, { color: 0xc9bea6, ns: .8 });
    buildGround();
    buildPodium();
    buildPortico();
    buildFacades();
    buildRoof();
    buildDome();
    buildFloors();
    buildTrims();
    buildCasings();
    buildSigns();
    buildColumns();
    buildPanels();
    buildEntrance();
    buildBeams();
    Env.onTime.push(() => { winGlow.emissiveIntensity = .1 + Env.S.night * 1.6; });
  }
  function update(dt) { updateDoors(dt); updateBeams(dt); }

  return { build, update, column, SKYLIGHTS, BEAMS, CS, STYLE, roomRuns, P };
})();
