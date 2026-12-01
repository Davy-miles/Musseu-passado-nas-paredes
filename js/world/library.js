/* =============================================================================
   library.js — livros que podem ser lidos
   -----------------------------------------------------------------------------
   • Vitrines de museu com o livro aberto (as páginas mostram o texto real).
   • Atris (estantes de leitura) com livros grandes no Renascimento e no
     Neoclassicismo, mesas de leitura com candeeiro e estantes cheias de livros
     nas pontas da Galeria das Letras.
   • Aproximar-se e apertar E abre o leitor (js/ui/reader.js).
   Exporta: Library
   ========================================================================== */
'use strict';

const Library = (() => {
  const books = () => (typeof BOOKS !== 'undefined' ? BOOKS : []);
  const byId = (id) => books().find((b) => b.id === id) || null;

  /* onde cada livro fica exposto: [id, tipo, x, z, rotação] */
  const SPOTS = [
    ['sa-de-miranda', 'vitrine', -30, -27.2, 0],
    ['lusiadas', 'vitrine', -18, -27.2, 0],
    ['le-cid', 'vitrine', -6, -27.2, 0],
    ['misantropo', 'vitrine', 6, -27.2, 0],
    ['andromaca', 'vitrine', 18, -27.2, 0],
    ['arte-poetica', 'vitrine', 30, -27.2, 0],
    ['sonetos-camoes', 'table', -32.6, -28.4, Math.PI / 2],
    ['arte-poetica-horacio', 'table', 32.6, -28.4, -Math.PI / 2],
    ['canzoniere', 'lectern', -30, -38.6, 0],
    ['castro', 'lectern', -18.5, -38.6, 0],
    ['winckelmann', 'vitrine', 18.6, -40.2, 0]
  ];

  /* ---------- textura das páginas: texto real do livro ---------- */
  function firstLines(book, max) {
    const out = [];
    for (const s of book.sections || []) for (const b of s.blocks || []) {
      if (b.t === 'poem' && b.lines) b.lines.forEach((l) => out.push(l));
      else if (b.t === 'dialog' && b.speeches) b.speeches.forEach((sp) => { out.push(sp.who); sp.lines.forEach((l) => out.push(l)); });
      if (out.length >= max) return out.slice(0, max);
    }
    return out.slice(0, max);
  }
  function pageTex(book, side) {
    return Mats.label(512, 700, (g, w, h) => {
      const gr = g.createLinearGradient(side ? 0 : w, 0, side ? w : 0, 0);
      gr.addColorStop(0, '#d9ccad'); gr.addColorStop(.12, '#efe5cc'); gr.addColorStop(1, '#f3ead4');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
      g.fillStyle = '#2b2118'; g.textAlign = 'center';
      if (!side) {   /* página esquerda: folha de rosto */
        g.font = '600 40px "IM Fell English", "Cormorant Garamond", Georgia, serif';
        wrapText(g, book.title, w / 2, 190, w - 90, 46, true);
        g.font = 'italic 28px "Cormorant Garamond", Georgia, serif';
        g.fillText(book.author || '', w / 2, 330);
        g.font = '64px "IM Fell English", Georgia, serif'; g.fillStyle = '#7a1f22';
        g.fillText('❦', w / 2, 440);
        g.font = '24px "Cormorant Garamond", Georgia, serif'; g.fillStyle = '#3c3024';
        g.fillText(book.year ? String(book.year) : '', w / 2, 560);
      } else {        /* página direita: primeiros versos do texto */
        const lines = firstLines(book, 22);
        g.textAlign = 'left'; g.font = '21px "Cormorant Garamond", Georgia, serif';
        lines.forEach((l, i) => { g.fillStyle = /^[A-ZÀ-Ý .'-]{3,}$/.test(l) ? '#7a1f22' : '#2b2118'; g.fillText(l.slice(0, 44), 48, 70 + i * 27); });
        g.textAlign = 'center'; g.fillStyle = '#6b5a45'; g.font = '18px "Cormorant Garamond", Georgia, serif';
        g.fillText('1', w / 2, h - 30);
      }
    });
  }

  /** livro aberto em 3D: capa de couro + dois blocos de páginas levemente curvados */
  function openBook(book, pw, ph) {
    const g = new THREE.Group();
    const cover = Mats.std({ color: new THREE.Color((book.cover && book.cover.color) || '#5a1a22'), roughness: .55 }, .6);
    [-1, 1].forEach((s) => {
      const board = Geo.box(pw + .012, .006, ph + .014, cover, s * (pw / 2 + .004), 0, 0, g);
      board.rotation.z = -s * .07;
      /* bloco de páginas (espessura) */
      const block = Geo.box(pw - .004, .018, ph - .004, M.paper, s * (pw / 2), .012, 0, g);
      block.rotation.z = -s * .07;
      /* página de cima, curvada perto da lombada */
      const pg = new THREE.PlaneGeometry(pw, ph, 12, 1), p = pg.attributes.position;
      for (let i = 0; i < p.count; i++) { const x = p.getX(i) + pw / 2, t = x / pw; p.setZ(i, Math.sin(Math.min(1, t * 2.2) * Math.PI / 2) * .012); }
      pg.computeVertexNormals();
      const page = new THREE.Mesh(pg, Mats.std({ map: pageTex(book, s > 0 ? 1 : 0), roughness: .9 }, .3));
      page.rotation.x = -Math.PI / 2;
      page.rotation.z = 0;
      if (s < 0) page.scale.x = -1;
      const holder = new THREE.Group(); holder.add(page);
      holder.position.set(s * pw / 2, .0215, 0); holder.rotation.z = -s * .07;
      if (s < 0) { page.scale.x = 1; holder.rotation.y = 0; pg.translate(0, 0, 0); page.rotation.z = 0; page.position.x = 0; }
      g.add(holder);
    });
    g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.userData.noBatch = true; } });
    return g;
  }

  /** registra o livro como interativo: E abre o leitor */
  function register(book, x, y, z, room, boxSize) {
    return Interact.add({
      kind: 'book', room, bookId: book.id,
      info: { t: book.title, a: book.author + (book.authorDates ? ' · ' + book.authorDates : ''), y: [book.genre, book.year].filter(Boolean).join(' · '), d: book.blurb || '', kindName: 'Livro' },
      center: new THREE.Vector3(x, y, z), box: boxSize, boxCenter: new THREE.Vector3(x, y, z),
      verb: 'Ler o livro',
      use: () => Library.read(book.id)
    });
  }

  /* ---------- vitrine de museu ---------- */
  function vitrine(book, x, z, ry) {
    const g = new THREE.Group();
    Geo.box(1.5, .92, .9, M.walnut, 0, .46, 0, g);
    Geo.box(1.56, .05, .96, M.brass, 0, .945, 0, g);
    Geo.box(1.52, .08, .92, M.walnut, 0, .04, 0, g);
    /* vidro com caixilho fino de latão */
    const gl = new THREE.Mesh(new THREE.BoxGeometry(1.42, .56, .82), M.glass);
    gl.position.y = 1.25; gl.userData.noBatch = true; gl.renderOrder = 2; g.add(gl);
    [[-.71, -.41], [.71, -.41], [-.71, .41], [.71, .41]].forEach((c) => Geo.box(.025, .56, .025, M.brass, c[0], 1.25, c[1], g));
    Geo.box(1.45, .025, .85, M.brass, 0, 1.54, 0, g);
    /* suporte inclinado forrado de veludo */
    const cradle = Geo.box(1.0, .08, .62, M.velvet, 0, 1.0, 0, g); cradle.rotation.x = .18;
    const bk = openBook(book, .3, .42);
    bk.position.set(0, 1.06, .01); bk.rotation.x = .18; g.add(bk);
    /* plaqueta de bronze com o título */
    const pl = new THREE.Mesh(new THREE.PlaneGeometry(.9, .2), Mats.std({ map: Mats.label(512, 114, (c, w, h) => {
      c.fillStyle = '#1b1712'; c.fillRect(0, 0, w, h);
      c.strokeStyle = '#b8984a'; c.lineWidth = 3; c.strokeRect(4, 4, w - 8, h - 8);
      c.fillStyle = '#e8d29a'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.font = '600 26px Cinzel, Georgia, serif'; wrapText(c, book.title, w / 2, h / 2 - 12, w - 30, 28, true);
      c.font = 'italic 22px "Cormorant Garamond", Georgia, serif'; c.fillStyle = '#d9ccae';
      c.fillText((book.author || '') + (book.year ? ' · ' + book.year : ''), w / 2, h - 22);
    }), roughness: .6 }, .5));
    pl.position.set(0, .62, .452); g.add(pl);
    g.position.set(x, F, z); g.rotation.y = ry;
    g.traverse((o) => { if (o.isMesh) o.userData.noBatch = o.userData.noBatch || false; });
    scene.add(g);
    Colliders.rect(x - .8, x + .8, z - .5, z + .5, 'vitrine');
    return register(book, x, F + 1.15, z, roomAt(x, z) && roomAt(x, z).id, [1.6, 1.6, 1.0]);
  }

  /* ---------- atril de leitura ---------- */
  function lectern(book, x, z, ry) {
    const g = new THREE.Group();
    Geo.lathe([[0, 0], [.32, 0], [.3, .06], [.12, .14], [.08, .5], [.1, .62], [.07, .9], [.12, 1.0], [0, 1.02]], 20, M.walnut, g);
    const desk = new THREE.Group(); desk.position.set(0, 1.1, 0); desk.rotation.x = -.5; g.add(desk);
    Geo.box(.78, .04, .56, M.walnut, 0, 0, 0, desk);
    Geo.box(.78, .05, .03, M.walnut, 0, .035, .27, desk);
    const bk = openBook(book, .34, .48); bk.position.set(0, .025, -.01); desk.add(bk);
    g.position.set(x, F, z); g.rotation.y = ry;
    scene.add(g);
    Colliders.circle(x, z, .42, 'atril');
    return register(book, x, F + 1.1, z, roomAt(x, z) && roomAt(x, z).id, [.9, 1.4, .9]);
  }

  /* ---------- mesa de leitura com cadeira e candeeiro ---------- */
  function table(book, x, z, ry) {
    const g = new THREE.Group();
    Geo.box(1.6, .06, .9, M.mahogany, 0, .76, 0, g);
    Geo.box(1.5, .08, .8, M.mahogany, 0, .69, 0, g);
    [[-.7, -.36], [.7, -.36], [-.7, .36], [.7, .36]].forEach((c) => Geo.lathe([[0, 0], [.045, 0], [.04, .1], [.03, .2], [.045, .35], [.03, .55], [.04, .66], [0, .66]], 12, M.mahogany, g).position.set(c[0], 0, c[1]));
    const bk = openBook(book, .3, .42); bk.position.set(0, .79, .05); g.add(bk);
    /* candeeiro procedural (trocado pelo modelo real quando chegar) */
    const lamp = new THREE.Group();
    Geo.lathe([[0, 0], [.1, 0], [.09, .03], [.03, .06], [.02, .2], [.08, .26], [.09, .32], [.04, .4], [0, .4]], 16, M.brass, lamp);
    const chim = new THREE.Mesh(new THREE.CylinderGeometry(.045, .06, .22, 16, 1, true), M.glass); chim.position.y = .5; lamp.add(chim);
    const fl = new THREE.Mesh(new THREE.SphereGeometry(.018, 8, 6), M.flame); fl.scale.y = 1.8; fl.position.y = .46; lamp.add(fl);
    lamp.position.set(.55, .79, -.2); g.add(lamp);
    g.position.set(x, F, z); g.rotation.y = ry;
    scene.add(g);
    Decor.flame(fl, new THREE.Vector3(x, F + 1.3, z));
    Colliders.rect(x - .5, x + .5, z - .85, z + .85, 'mesa');
    Models.swap('vintage_oil_lamp', lamp, .62).then((m) => { if (m) { m.traverse((o) => { if (o.isMesh && /glass/i.test(o.material.name || '')) { o.material = o.material.clone(); o.material.emissive = new THREE.Color(0xffb35a); o.material.emissiveIntensity = .6; } }); } });
    /* cadeira */
    const ch = new THREE.Group();
    Geo.box(.48, .05, .46, M.mahogany, 0, .46, 0, ch);
    Geo.box(.44, .06, .42, M.velvet, 0, .5, 0, ch);
    [[-.2, -.19], [.2, -.19], [-.2, .19], [.2, .19]].forEach((c) => Geo.box(.04, .46, .04, M.mahogany, c[0], .23, c[1], ch));
    Geo.box(.46, .5, .04, M.mahogany, 0, .75, -.21, ch);
    ch.position.set(x + Math.sin(ry) * .9, F, z + Math.cos(ry) * .9); ch.rotation.y = ry + Math.PI;
    STATIC.add(ch);
    return register(book, x, F + .85, z, roomAt(x, z) && roomAt(x, z).id, [1.7, 1.0, 1.0]);
  }

  /* ---------- estantes da Galeria das Letras ---------- */
  function bookcases() {
    const spineTex = Mats.label(256, 512, (g, w, h) => {
      g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
      /* nervuras e filetes dourados da lombada */
      g.fillStyle = 'rgba(0,0,0,.25)';
      [.12, .3, .48, .66, .84].forEach((t) => g.fillRect(0, t * h - 8, w, 16));
      g.fillStyle = '#d8b25a';
      [.12, .3, .48, .66, .84].forEach((t) => { g.fillRect(0, t * h - 10, w, 3); g.fillRect(0, t * h + 7, w, 3); });
      g.fillRect(w * .2, .36 * h, w * .6, .06 * h);
      for (let i = 0; i < 400; i++) { g.fillStyle = 'rgba(0,0,0,' + (Math.random() * .08) + ')'; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
    });
    const leather = Mats.std({ map: spineTex, roughness: .6 }, .5);
    const cases = [[-35.55, -30.6, Math.PI / 2], [-35.55, -25.7, Math.PI / 2], [35.55, -30.6, -Math.PI / 2], [35.55, -25.7, -Math.PI / 2]];
    const W = 3.6, H = 4.4, D = .45, shelves = 7, r = RNG(3);
    const inst = [];
    for (const [x, z, ry] of cases) {
      const g = new THREE.Group();
      Geo.box(W, H, .04, M.walnut, 0, H / 2, -D / 2 + .02, g);
      [-1, 1].forEach((s) => Geo.box(.06, H, D, M.walnut, s * (W / 2 - .03), H / 2, 0, g));
      for (let i = 0; i <= shelves; i++) Geo.box(W - .1, .04, D - .04, M.walnut, 0, .12 + i * (H - .3) / shelves, 0, g);
      Geo.box(W + .2, .18, D + .12, M.walnut, 0, H + .09, .03, g);
      Geo.box(W + .1, .12, D + .06, M.walnut, 0, .06, .02, g);
      g.position.set(x, F, z); g.rotation.y = ry;
      STATIC.add(g);
      /* livros: posições locais → mundo */
      const cos = Math.cos(ry), sin = Math.sin(ry);
      for (let i = 0; i < shelves; i++) {
        let u = -W / 2 + .1;
        const y0 = .14 + i * (H - .3) / shelves;
        while (u < W / 2 - .12) {
          const bw = .03 + r() * .045, bh = .24 + r() * .14, bd = .2 + r() * .08;
          if (r() < .06) { u += .08; continue; }
          const lx = u + bw / 2, lz = -D / 2 + .04 + bd / 2 + .02;
          inst.push({ x: x + lx * cos + lz * sin, y: F + y0 + bh / 2, z: z - lx * sin + lz * cos, ry, w: bw, h: bh, d: bd, lean: r() < .08 ? (r() - .5) * .3 : 0, c: r() });
          u += bw + .004;
        }
      }
      Colliders.rect(Math.min(x, x + Math.sin(ry) * D) - .3, Math.max(x, x + Math.sin(ry) * D) + .3, z - W / 2, z + W / 2, 'estante');
      register({ id: '__biblioteca', title: 'Biblioteca do museu', author: 'todos os livros', blurb: 'Escolha um livro da estante para ler.' }, x, F + 1.6, z, 'letras', [.9, 3.2, W]).use = () => Menu.open('library');
    }
    const geo = Geo.addUV2(new THREE.BoxGeometry(1, 1, 1));
    const im = new THREE.InstancedMesh(geo, leather, inst.length), o = new THREE.Object3D(), col = new THREE.Color();
    const PAL = [0x5a1a22, 0x2a3f33, 0x1f2a44, 0x4a2a1a, 0x6b4a1e, 0x3a2a1c, 0x7a5a2a, 0x2c2c2c, 0x4a1a1a, 0x223a2a];
    inst.forEach((b, i) => {
      o.position.set(b.x, b.y, b.z); o.rotation.set(0, b.ry, b.lean); o.scale.set(b.d, b.h, b.w); o.updateMatrix();
      im.setMatrixAt(i, o.matrix);
      im.setColorAt(i, col.set(PAL[Math.floor(b.c * PAL.length)]).multiplyScalar(.8 + b.c * .4));
    });
    im.castShadow = true; im.receiveShadow = true;
    scene.add(im);
    /* escadas de biblioteca encostadas nas estantes */
    [[-35.1, -28.15, Math.PI / 2], [35.1, -28.15, -Math.PI / 2]].forEach(([x, z, ry]) => {
      const g = new THREE.Group();
      [-1, 1].forEach((s) => { const rail = Geo.box(.05, 3.6, .05, M.walnut, s * .25, 1.8, 0, g); rail.rotation.x = .18; });
      for (let i = 0; i < 10; i++) { const st = Geo.box(.5, .03, .08, M.walnut, 0, .3 + i * .34, -.06 - i * .06 * .9, g); st.rotation.x = 0; }
      g.position.set(x, F, z); g.rotation.y = ry;
      STATIC.add(g);
    });
  }

  /** abre o leitor (com registro no passaporte) */
  function read(id) {
    const b = byId(id);
    if (!b) { Events.emit('toast', 'Este livro não está disponível.'); return; }
    Events.emit('book:open', b);
    Reader.open(b);
  }

  function build() {
    for (const [id, kind, x, z, ry] of SPOTS) {
      const b = byId(id);
      if (!b) continue;
      safe('livro ' + id, () => (kind === 'vitrine' ? vitrine(b, x, z, ry) : kind === 'lectern' ? lectern(b, x, z, ry) : table(b, x, z, ry)));
    }
    safe('estantes', bookcases);
  }

  return { build, read, byId, books };
})();
