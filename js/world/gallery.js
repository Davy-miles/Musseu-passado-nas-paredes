/* =============================================================================
   gallery.js — pinturas reais e esculturas
   -----------------------------------------------------------------------------
   • Cada pintura é pendurada no TAMANHO REAL da obra (dados de artworks.js),
     distribuída automaticamente nas paredes livres da sua sala (ART_WALLS).
   • Molduras douradas esculpidas com perfil diferente em cada sala/época.
   • Tela com trama de linho e verniz (clearcoat), etiqueta de museu ao lado,
     luminária de quadro em latão e cordão de isolamento nas obras grandes.
   • As imagens chegam do Wikimedia Commons em resolução média e são trocadas
     por versões de alta resolução quando o visitante se aproxima.
   • Esculturas: bustos escaneados (Poly Haven) e peças da esplanada.
   Exporta: Gallery
   ========================================================================== */
'use strict';

const Gallery = (() => {
  const WM = (n, w) => 'https://commons.wikimedia.org/wiki/Special:FilePath/' + encodeURIComponent(n) + (w ? '?width=' + w : '');
  const PAINTINGS = [];      // {art, rec, mat, w, h, group, base, hi, loadingHi, dist}

  /* lista de reserva caso artworks.js não exista (versão mínima com as obras da v11) */
  const FALLBACK = [
    { id: 'horacios', room: 'west', title: 'O Juramento dos Horácios', artist: 'Jacques-Louis David', year: '1784', medium: 'Óleo sobre tela', location: 'Museu do Louvre, Paris', size: [330, 425], file: 'Jacques-Louis David - Oath of the Horatii - Google Art Project.jpg', alt: [], desc: 'Marco da pintura neoclássica: três irmãos romanos juram defender Roma diante do pai.' },
    { id: 'socrates', room: 'west', title: 'A Morte de Sócrates', artist: 'Jacques-Louis David', year: '1787', medium: 'Óleo sobre tela', location: 'Metropolitan Museum of Art, Nova York', size: [129.5, 196.2], file: 'David - The Death of Socrates.jpg', alt: [], desc: 'Sócrates discursa aos discípulos antes de tomar a cicuta.' },
    { id: 'escola-atenas', room: 'east', title: 'A Escola de Atenas', artist: 'Rafael Sanzio', year: '1509–1511', medium: 'Afresco', location: 'Palácio Apostólico, Vaticano', size: [500, 770], file: 'Raffael 058.jpg', alt: [], desc: 'Filósofos da Antiguidade sob arcos monumentais, em perspectiva perfeita.' },
    { id: 'arcadia', room: 'east', title: 'Et in Arcadia ego', artist: 'Nicolas Poussin', year: 'c. 1638', medium: 'Óleo sobre tela', location: 'Museu do Louvre, Paris', size: [85, 121], file: 'Nicolas Poussin - Et in Arcadia ego (deuxième version).jpg', alt: [], desc: 'Pastores leem a inscrição de um túmulo na Arcádia.' },
    { id: 'venus', room: 'ren', title: 'O Nascimento de Vênus', artist: 'Sandro Botticelli', year: 'c. 1484–1486', medium: 'Têmpera sobre tela', location: 'Galeria Uffizi, Florença', size: [172.5, 278.9], file: 'Sandro Botticelli - La nascita di Venere - Google Art Project - edited.jpg', alt: [], desc: 'Mito antigo reinterpretado no Renascimento florentino.' },
    { id: 'sabinas', room: 'neo', title: 'As Sabinas', artist: 'Jacques-Louis David', year: '1799', medium: 'Óleo sobre tela', location: 'Museu do Louvre, Paris', size: [385, 522], file: 'Jacques-Louis David - The Intervention of the Sabine Women - Google Art Project.jpg', alt: [], desc: 'As mulheres sabinas se interpõem entre romanos e sabinos.' }
  ];
  const catalog = () => (typeof ARTWORKS !== 'undefined' && ARTWORKS.length ? ARTWORKS : FALLBACK);

  /* posições dos retratos dos escritores na Galeria das Letras (acima dos bustos) */
  const PORTRAIT_X = { 'sa-de-miranda': -30, camoes: -18, corneille: -6, moliere: 6, racine: 18, boileau: 30 };

  /* ---------- perfis de moldura por sala [u = da borda da tela para fora, v = saliência] ---------- */
  const FRAME = {
    west: (k) => [[.16 * k, 0], [.16 * k, .035], [.145 * k, .05], [.12 * k, .055], [.1 * k, .075], [.07 * k, .085], [.05 * k, .075], [.035 * k, .06], [.02 * k, .05], [0, .045], [0, 0]],
    east: (k) => [[.2 * k, 0], [.2 * k, .04], [.18 * k, .07], [.15 * k, .095], [.11 * k, .1], [.08 * k, .09], [.06 * k, .07], [.045 * k, .075], [.025 * k, .06], [0, .05], [0, 0]],
    letras: (k) => [[.11 * k, 0], [.11 * k, .05], [.09 * k, .06], [.03 * k, .06], [.015 * k, .045], [0, .04], [0, 0]],
    ren: (k) => [[.17 * k, 0], [.17 * k, .07], [.15 * k, .08], [.05 * k, .08], [.04 * k, .07], [0, .065], [0, 0]],
    gs: (k) => [[.24 * k, 0], [.24 * k, .05], [.22 * k, .09], [.19 * k, .12], [.15 * k, .13], [.12 * k, .11], [.1 * k, .08], [.08 * k, .1], [.05 * k, .1], [.03 * k, .07], [0, .06], [0, 0]],
    neo: (k) => [[.15 * k, 0], [.15 * k, .03], [.13 * k, .045], [.13 * k, .06], [.09 * k, .07], [.06 * k, .065], [.04 * k, .08], [.02 * k, .065], [0, .055], [0, 0]],
    hall: (k) => FRAME.letras(k)
  };
  const frameScale = (w, h) => clamp(Math.sqrt(w * h) / 2.2, .7, 1.6);

  /* ---------- etiqueta de museu (cartão ao lado da obra) ---------- */
  function wallLabel(a) {
    return Mats.label(560, 340, (g, w, h) => {
      g.fillStyle = '#f4efe4'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#1d1a16'; g.textAlign = 'left'; g.textBaseline = 'alphabetic';
      g.font = '600 34px "Cormorant Garamond", Georgia, serif';
      g.fillText(a.artist, 28, 56);
      g.font = 'italic 32px "Cormorant Garamond", Georgia, serif';
      const n = wrapText(g, a.title + ', ' + a.year, 28, 102, w - 56, 34);
      g.font = '24px "Cormorant Garamond", Georgia, serif'; g.fillStyle = '#4a443a';
      let y = 102 + n * 34 + 6;
      if (a.medium) { g.fillText(a.medium + (a.size ? ' · ' + a.size[0] + ' × ' + a.size[1] + ' cm' : ''), 28, y); y += 30; }
      if (a.location) wrapText(g, a.location, 28, y, w - 56, 28);
      g.fillStyle = '#9a8f7a'; g.font = '20px "Cormorant Garamond", Georgia, serif';
      g.fillText('Reprodução · Wikimedia Commons', 28, h - 22);
    });
  }

  /* ---------- placeholder enquanto a imagem não chega ---------- */
  function placeholder(ar) {
    return Mats.label(256, Math.max(64, Math.round(256 / ar)), (c, cw, ch) => {
      c.fillStyle = '#3a342c'; c.fillRect(0, 0, cw, ch);
      c.fillStyle = '#d9ccae'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.font = 'italic 20px "Cormorant Garamond", Georgia, serif';
      c.fillText('Carregando obra…', cw / 2, ch / 2);
    });
  }

  /** baixa a imagem tentando o arquivo principal e os alternativos */
  function fetchArt(a, width, ok, fail) {
    /* artworkImageUrl (artworks.js) usa só as larguras que o Wikimedia aceita; WM fica de reserva */
    const url = (f) => (typeof artworkImageUrl === 'function' && artworkImageUrl(f, width)) || WM(f, width);
    const urls = [a.file].concat(a.alt || []).map(url);
    (function next(i) {
      if (i >= urls.length) { fail(); return; }
      texLoader.load(urls[i], (t) => {
        t.encoding = THREE.sRGBEncoding; t.anisotropy = MAX_ANISO;
        t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
        ok(t);
      }, undefined, () => next(i + 1));
    })(0);
  }

  /** pendura uma obra. pos = ponto na face da parede [x,z], n = normal, cy = altura do centro */
  function hang(a, pos, n, cy, room) {
    const w = a.size[1] / 100, h = a.size[0] / 100, ar = w / h;
    const g = new THREE.Group();
    const style = FRAME[room] ? room : 'letras', k = frameScale(w, h), prof = FRAME[style](k);
    /* moldura */
    const fmat = style === 'ren' ? M.walnut : (style === 'neo' || style === 'west' ? M.gilt : M.giltOld);
    const fr = new THREE.Mesh(Geo.frameGeometry(w, h, prof), style === 'gs' ? M.gilt : fmat);
    Geo.shadow(fr); g.add(fr);
    if (style === 'ren') {   /* filete dourado interno da moldura "cassetta" */
      const lip = new THREE.Mesh(Geo.frameGeometry(w, h, [[.025, 0], [.025, .075], [0, .07], [0, 0]]), M.gilt);
      lip.position.z = .002; g.add(lip);
    }
    /* tela */
    const ph = placeholder(ar);
    const nmap = M.canvasNormal.clone(); nmap.needsUpdate = true; nmap.repeat.set(w / .012, h / .012);
    const mat = Mats.phys({ map: ph, normalMap: nmap, normalScale: new THREE.Vector2(.12, .12), roughness: .5, metalness: 0, clearcoat: .35, clearcoatRoughness: .32, emissive: 0xffffff, emissiveMap: ph, emissiveIntensity: .04 }, .55);
    const canvas = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    canvas.position.z = .03; canvas.receiveShadow = true; g.add(canvas);
    /* luminária de quadro em latão (acima da moldura) */
    const fw = w + 2 * prof[0][0], fh = h + 2 * prof[0][0];
    const lw = Math.min(1.4, Math.max(.5, fw * .45));
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(.035, .035, lw, 16), M.brass);
    bar.rotation.z = Math.PI / 2; bar.position.set(0, fh / 2 + .2, .32); g.add(bar);
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(lw * .92, .025), M.bulbStrip);
    strip.rotation.x = Math.PI / 2; strip.position.set(0, fh / 2 + .18, .32); g.add(strip);
    [-1, 1].forEach((s) => {
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(.012, .012, .34, 8), M.brass);
      arm.rotation.x = Math.PI / 2 - .5; arm.position.set(s * lw * .32, fh / 2 + .13, .16); g.add(arm);
    });
    Geo.box(.1, .06, .03, M.brass, 0, fh / 2 + .06, .015, g);
    /* etiqueta ao lado (à direita de quem olha), na altura dos olhos */
    const lab = new THREE.Mesh(new THREE.PlaneGeometry(.32, .194), Mats.std({ map: wallLabel(a), roughness: .7 }, .3));
    lab.position.set(fw / 2 + .32, 1.48 + F - cy, .012); g.add(lab);
    Geo.box(.33, .2, .008, M.iron, fw / 2 + .32, 1.48 + F - cy, .004, g);

    g.position.set(pos[0], cy, pos[1]);
    g.rotation.y = Math.atan2(n[0], n[1]);
    g.traverse((o) => { if (o.isMesh) o.userData.noBatch = true; });
    scene.add(g);

    /* cordão de isolamento nas obras grandes */
    if (fw > 3) stanchions(pos, n, fw);

    const center = new THREE.Vector3(pos[0] + n[0] * .05, cy, pos[1] + n[1] * .05);
    const rec = Interact.add({
      kind: 'painting', room, art: a,
      info: { t: a.title, a: a.artist, y: [a.year, a.location].filter(Boolean).join(' · '), d: a.desc, sk: a.sk, kindName: a.medium && /afresco/i.test(a.medium) ? 'Afresco (reprodução)' : 'Pintura' },
      center, normal: new THREE.Vector3(n[0], 0, n[1]), w, h,
      box: [fw + .2, fh + .2, .4], boxCenter: center.clone().add(new THREE.Vector3(n[0] * .1, 0, n[1] * .1)), ry: g.rotation.y,
      lightAt: center.clone(),
      lightFrom: new THREE.Vector3(pos[0] + n[0] * 3.4, Math.min(TOP - .7, cy + fh / 2 + 2.2), pos[1] + n[1] * 3.4)
    });
    const P = { art: a, rec, mat, canvas, w, h, group: g, base: null, hi: null, loadingHi: false };
    rec.painting = P;
    PAINTINGS.push(P);
    return P;
  }

  /** ajusta a tela à proporção real da imagem baixada (sem distorcer) */
  function fitImage(P, t) {
    const iar = t.image.width / t.image.height, ar = P.w / P.h;
    if (Math.abs(iar - ar) / ar > .015) {
      let pw = P.w, ph = P.w / iar;
      if (ph > P.h) { ph = P.h; pw = P.h * iar; }
      P.canvas.scale.set(pw / P.w, ph / P.h, 1);
    }
  }
  function setMap(P, t) { P.mat.map = t; P.mat.emissiveMap = t; P.mat.needsUpdate = true; }

  function loadBase(P) {
    const done = Loading.add('Obra: ' + P.art.title);
    fetchArt(P.art, Q.art, (t) => { P.base = t; fitImage(P, t); setMap(P, t); done(); }, () => {
      warn('obra indisponível: ' + P.art.title);
      P.group.visible = false;
      Interact.remove(P.rec);
      done();
    });
  }

  /** postes de latão com cordão de veludo diante da obra */
  function stanchions(pos, n, fw) {
    const along = [-n[1], n[0]], d = 1.15, half = fw / 2 + .2;
    const pts = [-half, half].map((s) => [pos[0] + n[0] * d + along[0] * s, pos[1] + n[1] * d + along[1] * s]);
    if (fw > 6) pts.splice(1, 0, [pos[0] + n[0] * d, pos[1] + n[1] * d]);
    pts.forEach((p) => {
      const post = new THREE.Group();
      Geo.lathe([[0, 0], [.16, 0], [.16, .03], [.06, .06], [.035, .1], [.03, .9], [.045, .93], [.05, .97], [0, 1.0]], 20, M.brass, post);
      post.position.set(p[0], F, p[1]);
      STATIC.add(post);
      Colliders.circle(p[0], p[1], .2, 'poste');
    });
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1], c = new THREE.CatmullRomCurve3([new THREE.Vector3(a[0], F + .92, a[1]), new THREE.Vector3((a[0] + b[0]) / 2, F + .68, (a[1] + b[1]) / 2), new THREE.Vector3(b[0], F + .92, b[1])]);
      STATIC.add(Geo.shadow(new THREE.Mesh(new THREE.TubeGeometry(c, 16, .022, 8), M.rope)));
      /* o cordão também impede a passagem */
      const steps = 6;
      for (let s = 1; s < steps; s++) { const t = s / steps; Colliders.circle(lerp(a[0], b[0], t), lerp(a[1], b[1], t), .12, 'cordão'); }
    }
  }

  /** distribui as obras de uma sala pelas paredes livres (maiores primeiro, centradas) */
  function layoutRoom(roomId, works) {
    const walls = (ART_WALLS[roomId] || []).map((w) => ({ w, len: Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]), items: [], used: 0 }));
    const fwOf = (a) => { const w = a.size[1] / 100, h = a.size[0] / 100; return w + 2 * FRAME[roomId in FRAME ? roomId : 'letras'](frameScale(w, h))[0][0] + .75; };
    const sorted = works.slice().sort((p, q) => fwOf(q) - fwOf(p));
    for (const a of sorted) {
      const need = fwOf(a) + 1.0;
      let best = null;
      for (const W of walls) { const free = W.len - W.used; if (free >= need && (!best || free > best.len - best.used)) best = W; }
      if (!best) { warn('sem espaço na parede para "' + a.title + '"'); continue; }
      best.items.push(a); best.used += need;
    }
    for (const W of walls) {
      if (!W.items.length) continue;
      /* a maior obra no meio da parede */
      const items = W.items.slice().sort((p, q) => fwOf(q) - fwOf(p));
      const ordered = [];
      items.forEach((it, i) => { if (i % 2) ordered.push(it); else ordered.unshift(it); });
      const total = ordered.reduce((s, a) => s + fwOf(a), 0);
      const gap = Math.min(2.6, (W.len - total) / (ordered.length + 1));
      let s = (W.len - total - gap * (ordered.length - 1)) / 2;
      const ux = (W.w.b[0] - W.w.a[0]) / W.len, uz = (W.w.b[1] - W.w.a[1]) / W.len;
      for (const a of ordered) {
        const fw = fwOf(a), mid = s + fw / 2 - .325;   // a etiqueta fica à direita: desloca a moldura um pouco
        const h = a.size[0] / 100;
        const cy = F + Math.max(1.62, .95 + h / 2);
        hang(a, [W.w.a[0] + ux * mid, W.w.a[1] + uz * mid], W.w.n, cy, roomId);
        s += fw + gap;
      }
    }
  }

  /* ======================= ESCULTURAS ======================= */
  /** pedestal de mármore com plaqueta de bronze */
  function pedestal(parent, ph, title, matKind) {
    const pm = matKind === 'verde' ? M.verde : matKind === 'nero' ? M.nero : M.marble, cap = ph - .5;
    Geo.box(.86, .18, .86, pm, 0, .09, 0, parent);
    Geo.box(.74, .08, .74, pm, 0, .22, 0, parent);
    Geo.box(.62, cap, .62, pm, 0, .26 + cap / 2, 0, parent);
    Geo.box(.74, .1, .74, pm, 0, ph - .13, 0, parent);
    Geo.box(.84, .08, .84, pm, 0, ph - .04, 0, parent);
    const pl = new THREE.Mesh(new THREE.PlaneGeometry(.5, .16), Mats.std({ roughness: .35, metalness: .7, color: 0xffffff, map: Mats.label(512, 164, (c, cw, ch) => {
      c.fillStyle = '#7a5f2e'; c.fillRect(0, 0, cw, ch);
      c.fillStyle = '#f0dc9c'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.font = '600 40px Cinzel, Georgia, serif';
      wrapText(c, title, cw / 2, ch / 2, cw - 40, 44, true);
    }) }, 1));
    pl.position.set(0, .26 + cap * .62, .312); parent.add(pl);
  }

  /** busto (modelo escaneado) sobre pedestal; registra como obra inspecionável */
  const BUSTS = [];
  function bust(x, z, ry, info, opts) {
    opts = opts || {};
    const ph = opts.ph || 1.25, sc = opts.sc || 1, g = new THREE.Group();
    pedestal(g, ph, opts.plaque || info.t, opts.ped);
    g.position.set(x, opts.y0 === undefined ? F : opts.y0, z); g.rotation.y = ry || 0; g.scale.setScalar(sc);
    STATIC.add(g);
    BUSTS.push({ x, z, ry: ry || 0, y: (opts.y0 === undefined ? F : opts.y0) + ph * sc, s: sc, H: .62 });
    Colliders.circle(x, z, .62 * sc, 'pedestal');
    const H = (ph + .62) * sc;
    return Interact.add({
      kind: 'sculpture', room: roomAt(x, z) ? roomAt(x, z).id : null,
      info: Object.assign({ kindName: 'Escultura' }, info),
      center: new THREE.Vector3(x, (opts.y0 === undefined ? F : opts.y0) + (ph + .3) * sc, z),
      box: [1 * sc, H, 1 * sc], boxCenter: new THREE.Vector3(x, (opts.y0 === undefined ? F : opts.y0) + H / 2, z), ry: ry || 0,
      ins: { type: 'statue', d: 2.2 * sc, minD: .8 * sc, maxD: 5 * sc, front: true },
      lightAt: new THREE.Vector3(x, (opts.y0 === undefined ? F : opts.y0) + (ph + .35) * sc, z),
      lightFrom: new THREE.Vector3(x + Math.sin(ry || 0) * 2.4, Math.min(TOP - .6, F + ph * sc + 3), z + Math.cos(ry || 0) * 2.4)
    });
  }

  function buildSculptures() {
    const generic = ' O rosto é um modelo 3D genérico de busto romano em mármore, escaneado (Poly Haven, CC0), e não um retrato fiel.';
    /* peça central da Rotunda: busto monumental sobre pedestal alto no estrado */
    bust(0, DOME.z, 0, { t: 'Busto Clássico Monumental', a: 'Escaneamento 3D (Poly Haven, CC0)', y: 'tipo romano · réplica moderna', d: 'Os bustos de mármore difundiram, desde a Roma antiga, a ideia do retrato idealizado. O Classicismo retomou esse modelo para homenagear poetas, filósofos e governantes.' + generic },
      { ph: 1.6, sc: 1.75, y0: F + .56, ped: 'verde', plaque: 'ANTIQVITAS' });
    /* bustos dos escritores na Galeria das Letras (diante dos seus retratos) */
    const AUTH = [
      [-30, 'Sá de Miranda', '1481–1558', 'Trouxe da Itália, por volta de 1526–1527, o soneto, o verso decassílabo e os temas do Renascimento, iniciando o Classicismo em Portugal.'],
      [-18, 'Luís de Camões', 'c. 1524–1580', 'Autor de Os Lusíadas (1572), epopeia em decassílabos e oitava rima inspirada em Homero e Virgílio, e de uma lírica de sonetos de tom reflexivo.'],
      [-6, 'Pierre Corneille', '1606–1684', 'Dramaturgo francês de Le Cid (1637), cuja polêmica levou a discutir e fixar as regras do teatro clássico.'],
      [6, 'Molière', '1622–1673', 'Comediógrafo de Tartufo (1664), O Misantropo (1666) e O Avarento (1668): critica hipocrisia e excessos com equilíbrio e razão.'],
      [18, 'Jean Racine', '1639–1699', 'Autor de Andrômaca (1667) e Fedra (1677), tragédias que respeitam as unidades de tempo, lugar e ação.'],
      [30, 'Nicolas Boileau', '1636–1711', 'Sua Arte Poética (1674) codificou o ideal clássico francês: razão, verossimilhança e imitação dos antigos.']
    ];
    AUTH.forEach((b) => bust(b[0], -32.55, 0, { t: 'Homenagem a ' + b[1], a: b[1] + ' · ' + b[2], y: 'busto clássico · Galeria das Letras', d: b[3] + generic }, { ph: 1.22, plaque: b[1].toUpperCase(), ped: 'nero' }));
    /* troca as reservas pelos bustos escaneados (instanciados num só passo) */
    const fallbackBust = new THREE.Group();
    const bustProc = () => {
      BUSTS.forEach((b) => {
        const m = new THREE.Group();
        const head = new THREE.Mesh(new THREE.SphereGeometry(.13, 24, 18), M.statue); head.scale.set(.85, 1.1, .95); head.position.y = .47; m.add(head);
        const torso = new THREE.Mesh(new THREE.SphereGeometry(.26, 24, 14), M.statue); torso.scale.set(1.1, .7, .55); torso.position.y = .18; m.add(torso);
        Geo.lathe([[0, 0], [.14, 0], [.12, .06], [.09, .1], [0, .1]], 20, M.statue, m);
        m.position.set(b.x, b.y, b.z); m.rotation.y = b.ry; m.scale.setScalar(b.s);
        m.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
        fallbackBust.add(m);
      });
      scene.add(fallbackBust);
    };
    bustProc();
    Models.load('marble_bust_01').then((src) => {
      Models.instance(src, BUSTS.map((b) => ({ x: b.x, y: b.y, z: b.z, ry: b.ry, s: b.s })), { H: .62, material: () => M.statue });
      fallbackBust.visible = false;
    }).catch(() => {});
  }

  /* ======================= streaming de alta resolução ======================= */
  let _hiBusy = false;
  function updateLOD() {
    const cp = camera.position;
    let best = null, bd = 1e9;
    for (const P of PAINTINGS) {
      if (!P.base || !P.group.visible) continue;
      const d = P.rec.center.distanceTo(cp);
      if (P.hi && d > 16 && !(G.insp && G.insp.rec === P.rec)) {      /* longe: devolve a memória da GPU */
        setMap(P, P.base); P.hi.dispose(); P.hi = null;
      }
      if (!P.hi && d < 7.5 && d < bd) { bd = d; best = P; }
    }
    if (best && !_hiBusy && Q.artHi > Q.art) {
      _hiBusy = true;
      fetchArt(best.art, Q.artHi, (t) => {
        _hiBusy = false;
        if (best.hi) { t.dispose(); return; }
        best.hi = t; setMap(best, t);
      }, () => { _hiBusy = false; best.hi = best.base; });
    }
  }
  /** versão máxima (4K) para a inspeção de perto */
  function loadInspect(P, cb) {
    if (!P || (P.hi && P.hi.image && P.hi.image.width >= 3800)) return;
    fetchArt(P.art, 4096, (t) => {
      if (G.insp && G.insp.rec === P.rec) { if (P.hi && P.hi !== P.base) P.hi.dispose(); P.hi = t; setMap(P, t); if (cb) cb(); } else t.dispose();
    }, () => {});
  }

  function build() {
    M.bulbStrip = new THREE.MeshBasicMaterial({ color: 0xfff1d6, toneMapped: false, side: THREE.DoubleSide });
    const works = catalog();
    /* retratos dos escritores: posição fixa acima dos bustos */
    for (const a of works) {
      if (a.room === 'letras' && a.portraitOf && PORTRAIT_X[a.portraitOf] !== undefined) {
        const h = a.size[0] / 100;
        hang(a, [PORTRAIT_X[a.portraitOf], -34], [0, 1], F + 2.75 + h / 2, 'letras');
      }
    }
    for (const r of ROOMS) {
      const list = works.filter((a) => a.room === r.id && !(a.room === 'letras' && a.portraitOf && PORTRAIT_X[a.portraitOf] !== undefined));
      if (list.length) layoutRoom(r.id, list);
    }
    /* carrega primeiro as obras mais próximas da entrada */
    PAINTINGS.slice().sort((p, q) => q.rec.center.z - p.rec.center.z).forEach(loadBase);
    buildSculptures();
    Hooks.second.push(() => safe('lod', updateLOD));
  }

  return { build, loadInspect, PAINTINGS, pedestal };
})();
