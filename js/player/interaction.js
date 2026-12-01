/* =============================================================================
   interaction.js — mira, objetos interativos, inspeção e progresso
   -----------------------------------------------------------------------------
   Todo objeto interativo (pintura, escultura, livro, banco, cravo, globo…) é
   registrado com Interact.add(): ganha uma caixa invisível para a mira e,
   opcionalmente, uma ação própria (use). Obras sem ação abrem a INSPEÇÃO:
   pinturas podem ser exploradas de perto (com imagem 4K), esculturas giradas.
   O módulo também guarda o progresso do visitante (obras vistas, favoritas,
   livros lidos, carimbos das salas, conquistas, recordes) no navegador.
   Exporta: Interact, Progress
   ========================================================================== */
'use strict';

const Progress = (() => {
  const S = {
    seen: new Set(Store.get('seen', [])), fav: new Set(Store.get('fav', [])), books: new Set(Store.get('books', [])),
    stamps: new Set(Store.get('stamps', [])), ach: new Set(Store.get('ach', [])), quiz: Store.get('quizBest', 0), photos: Store.get('photos', 0)
  };
  function save() {
    Store.set('seen', [...S.seen]); Store.set('fav', [...S.fav]); Store.set('books', [...S.books]);
    Store.set('stamps', [...S.stamps]); Store.set('ach', [...S.ach]); Store.set('quizBest', S.quiz); Store.set('photos', S.photos);
  }
  function award(k) {
    if (!ACHIEVEMENTS[k] || S.ach.has(k)) return;
    S.ach.add(k); save();
    Events.emit('toast', 'Conquista: ' + ACHIEVEMENTS[k][0]);
    if (typeof Sound !== 'undefined') Sound.ui('achievement');
  }
  function reset() {
    ['seen', 'fav', 'books', 'stamps', 'ach'].forEach((k) => S[k].clear());
    S.quiz = 0; S.photos = 0; save();
  }
  Events.on('achievement', award);
  return { S, save, award, reset };
})();

const Interact = (() => {
  const RECS = [], TARGETS = [];
  const ray = new THREE.Raycaster();
  ray.far = 12;
  const hidden = new THREE.MeshBasicMaterial({ visible: false });
  let target = null;
  const RANGE = { painting: 9.5, sculpture: 7, book: 3.4, seat: 3, object: 3.6 };
  const isWork = (r) => r.kind === 'painting' || r.kind === 'sculpture';

  /** registra um objeto interativo e devolve o registro */
  function add(def) {
    const rec = Object.assign({ visible: true, seen: false, fav: false }, def);
    if (rec.box) {
      const t = new THREE.Mesh(new THREE.BoxGeometry(rec.box[0], rec.box[1], rec.box[2]), hidden);
      t.position.copy(rec.boxCenter || rec.center);
      t.rotation.y = rec.ry || 0;
      t.updateMatrixWorld();
      t.userData.rec = rec;
      scene.add(t);
      TARGETS.push(t);
      rec.target = t;
    }
    if (rec.kind === 'painting') rec.ins = { type: 'painting' };
    if (!rec.ins && rec.kind !== 'seat' && rec.kind !== 'book' && !rec.use) rec.ins = { type: 'object', d: 2.2, minD: .8, maxD: 5 };
    if (rec.info && Progress.S.seen.has(rec.info.t)) rec.seen = true;
    if (rec.info && Progress.S.fav.has(rec.info.t)) rec.fav = true;
    RECS.push(rec);
    return rec;
  }
  function remove(rec) {
    rec.visible = false;
    const i = TARGETS.indexOf(rec.target);
    if (i >= 0) TARGETS.splice(i, 1);
    if (target === rec) setTarget(null);
  }
  const works = () => RECS.filter((r) => isWork(r) && r.visible);
  const all = () => RECS;

  function setTarget(r) {
    if (r === target) return;
    target = r; G.target = r;
    Events.emit('target', r);
  }
  /** texto do convite de ação ("E · Ler o livro") */
  function verb(r) {
    if (!r) return '';
    const v = typeof r.verb === 'function' ? r.verb() : r.verb;
    return v || (r.kind === 'painting' || r.kind === 'sculpture' ? 'Inspecionar' : 'Interagir');
  }

  /** mira: raio a partir do centro da tela */
  function update() {
    if (G.insp || G.uiOpen || G.photo || G.tour || Player.P.seat || !G.started) { if (!G.insp) setTarget(null); return; }
    ray.setFromCamera({ x: 0, y: 0 }, camera);
    const hits = ray.intersectObjects(TARGETS, false);
    let found = null;
    for (const h of hits) {
      const r = h.object.userData.rec;
      if (!r || !r.visible) continue;
      if (h.distance <= (RANGE[r.kind] || 3.5)) { found = r; }
      break;
    }
    setTarget(found);
  }

  /** ação principal (tecla E, clique, botão A) */
  function use() {
    if (G.insp) { exitInspect(); return; }
    if (Player.P.seat) { Player.stand(); return; }
    const r = target;
    if (!r) return;
    if (r.use) { r.use(); if (typeof Sound !== 'undefined') Sound.ui('click'); return; }
    if (r.ins) inspect(r);
  }

  /* ======================= inspeção ======================= */
  const saved = { pos: new THREE.Vector3(), yaw: 0, pitch: 0, fov: 70 };
  const desPos = new THREE.Vector3(), desLook = new THREE.Vector3(), lk = new THREE.Vector3();
  function inspect(rec) {
    if (!rec || !rec.ins) return;
    saved.pos.copy(camera.position); saved.yaw = Player.P.yaw; saved.pitch = Player.P.pitch;
    const I = Object.assign({}, rec.ins, { rec });
    const cp = camera.position, c = rec.center;
    if (I.type === 'painting') {
      I.d = clamp(Math.max(rec.h * 1.15, rec.w * .72), 1.6, 9); I.minD = .45; I.maxD = 11; I.u = 0; I.v = 0;
      if (rec.painting) Gallery.loadInspect(rec.painting);
    } else {
      I.oy = Math.atan2(cp.x - c.x, cp.z - c.z);
      if (I.front) I.oy = clamp(angleDelta(rec.ry || 0, I.oy), -1.5, 1.5) + (rec.ry || 0);
      I.op = I.type === 'statue' ? .12 : .6;
      I.d = I.d || 2.4; I.minD = I.minD || .8; I.maxD = I.maxD || 6;
    }
    lk.copy(cp).add(Player.forward().clone().multiplyScalar(3));
    G.insp = I; G.inspRec = rec;
    markSeen(rec);
    Events.emit('inspect', rec);
  }
  function exitInspect(instant) {
    if (!G.insp) return;
    const f = $('fade');
    const back = () => {
      camera.position.copy(saved.pos); Player.P.yaw = saved.yaw; Player.P.pitch = saved.pitch;
      G.insp = null; G.inspRec = null;
      Events.emit('inspect', null);
    };
    if (instant) { back(); return; }
    f.classList.add('is-on');
    setTimeout(() => { back(); f.classList.remove('is-on'); }, 200);
  }
  function lookInspect(dx, dy) {
    const I = G.insp;
    if (!I) return;
    if (I.type === 'painting') {
      I.u = clamp(I.u + dx * .0015 * I.d, -I.rec.w / 2, I.rec.w / 2);
      I.v = clamp(I.v - dy * .0015 * I.d, -I.rec.h / 2, I.rec.h / 2);
    } else {
      I.oy -= dx * .005;
      I.op = clamp(I.op + dy * .004, -.3, 1.25);
      if (I.front) I.oy = (I.rec.ry || 0) + clamp(angleDelta(I.rec.ry || 0, I.oy), -1.5, 1.5);
    }
  }
  function zoom(f) { const I = G.insp; if (I) I.d = clamp(I.d * f, I.minD, I.maxD); }
  /** câmera da inspeção (chamada a cada quadro) */
  function updateInspect(dt) {
    const I = G.insp;
    if (!I) return;
    const K = Input.keys, pad = Input.pad;
    if (pad.ly) zoom(1 + pad.ly * dt * 1.2);
    if (K.KeyW || K.ArrowUp) zoom(1 - dt * 1.2);
    if (K.KeyS || K.ArrowDown) zoom(1 + dt * 1.2);
    if (K.KeyA || K.ArrowLeft) lookInspect(-dt * 260, 0);
    if (K.KeyD || K.ArrowRight) lookInspect(dt * 260, 0);
    if (pad.rx || pad.ry) lookInspect(pad.rx * 700 * dt, pad.ry * 700 * dt);
    const c = I.rec.center;
    if (I.type === 'painting') {
      const n = I.rec.normal, rx = n.z, rz = -n.x;
      desPos.set(c.x + n.x * I.d + rx * I.u, c.y + I.v, c.z + n.z * I.d + rz * I.u);
      desLook.set(c.x + rx * I.u, c.y + I.v, c.z + rz * I.u);
    } else {
      const cp = Math.cos(I.op);
      desPos.set(c.x + Math.sin(I.oy) * cp * I.d, c.y + Math.sin(I.op) * I.d, c.z + Math.cos(I.oy) * cp * I.d);
      desLook.copy(c);
      if (desPos.y < .5) desPos.y = .5;
      if (G.inside && desPos.y > TOP - .5) desPos.y = TOP - .5;
    }
    const k = 1 - Math.exp(-dt * 7);
    camera.position.lerp(desPos, k);
    lk.lerp(desLook, k);
    camera.lookAt(lk);
    Player.setFov(G.fov * .8, dt);
  }

  /* ======================= progresso ======================= */
  function markSeen(rec) {
    if (!rec || !rec.info) return;
    rec.seen = true;
    if (!isWork(rec)) return;
    if (!Progress.S.seen.has(rec.info.t)) { Progress.S.seen.add(rec.info.t); Progress.save(); }
    const list = works(), n = list.filter((r) => r.seen).length;
    Progress.award('first');
    if (n >= list.length / 2) Progress.award('half');
    if (n >= list.length) Progress.award('all');
    if (Env.S.night > .6) Progress.award('night');
    Events.emit('seen', rec);
  }
  function toggleFav(rec) {
    if (!rec || !rec.info) return;
    rec.fav = !rec.fav;
    if (rec.fav) Progress.S.fav.add(rec.info.t); else Progress.S.fav.delete(rec.info.t);
    Progress.save();
    Events.emit('toast', rec.fav ? 'Favoritada: ' + rec.info.t : 'Removida dos favoritos');
  }
  /* livros abertos contam no passaporte */
  Events.on('book:open', (b) => {
    if (!b || b.id.startsWith('__')) return;
    if (!Progress.S.books.has(b.id)) { Progress.S.books.add(b.id); Progress.save(); }
    if (Progress.S.books.size >= 3) Progress.award('reader');
    const total = typeof BOOKS !== 'undefined' ? BOOKS.length : 99;
    if (Progress.S.books.size >= total) Progress.award('library');
  });

  /** posição boa para ver uma obra (usada pelo teleporte do passaporte e pela visita guiada) */
  function viewPoint(rec, dist) {
    const c = rec.center;
    if (rec.normal) { const d = dist || clamp(Math.max(rec.w, rec.h) * 1.1, 3.2, 8); return { x: c.x + rec.normal.x * d, z: c.z + rec.normal.z * d }; }
    const a = rec.ry || 0, d = dist || 3.2;
    return { x: c.x + Math.sin(a) * d, z: c.z + Math.cos(a) * d };
  }
  function goTo(rec) {
    const p = viewPoint(rec);
    const yaw = Math.atan2(-(rec.center.x - p.x), -(rec.center.z - p.z));
    Player.teleport(p.x, p.z, yaw);
  }

  return { add, remove, works, all, update, use, inspect, exitInspect, lookInspect, zoom, updateInspect, toggleFav, markSeen, goTo, viewPoint, verb, target: () => target };
})();
