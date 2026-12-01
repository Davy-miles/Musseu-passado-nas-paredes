/* =============================================================================
   lights.js — "piscinas" de luzes reais
   -----------------------------------------------------------------------------
   Um museu tem centenas de lâmpadas; o WebGL aguenta poucas luzes dinâmicas.
   Mantemos um número FIXO de holofotes e de luzes pontuais (mudar a quantidade
   obrigaria a recompilar todos os shaders) e, algumas vezes por segundo, as
   reposicionamos nas obras e nos lustres mais próximos do visitante.
   Os holofotes das obras mais próximas projetam sombra.
   Exporta: Lights
   ========================================================================== */
'use strict';

const Lights = (() => {
  const SPOTS = [], POINTS = [];
  const S = { k: +Store.get('lightK', 1), t: 0 };

  function init() {
    for (let i = 0; i < Q.spots; i++) {
      const s = new THREE.SpotLight(0xffe7c4, 0, 14, .5, .65, 1.6);
      s.castShadow = i < Q.spotShadows;
      if (s.castShadow) { s.shadow.mapSize.set(1024, 1024); s.shadow.bias = -.0004; s.shadow.normalBias = .02; s.shadow.radius = 3; }
      s.userData = { cur: 0, target: 0, rec: null };
      scene.add(s, s.target);
      SPOTS.push(s);
    }
    for (let i = 0; i < Q.points; i++) {
      const p = new THREE.PointLight(0xffc98a, 0, 16, 2);
      p.userData = { cur: 0, target: 0, lamp: null };
      scene.add(p);
      POINTS.push(p);
    }
  }

  /** escolhe as obras/lustres mais próximos (chamado 4× por segundo) */
  function assign() {
    const cp = camera.position, inside = G.inside;
    /* holofotes: obras da mesma sala (ou muito próximas) */
    const works = Interact.works().filter((r) => r.lightAt && r.visible !== false);
    const cand = works.map((r) => ({ r, d: r.lightAt.distanceToSquared(cp) + (r.room === G.room ? 0 : 60) })).sort((a, b) => a.d - b.d);
    SPOTS.forEach((s, i) => {
      const c = cand[i], u = s.userData;
      if (!c || !inside || c.d > 400) { u.target = 0; return; }
      const r = c.r;
      if (u.rec !== r) {          /* troca de obra: apaga, move e acende de novo */
        u.rec = r; u.cur = 0;
        s.position.copy(r.lightFrom); s.target.position.copy(r.lightAt); s.target.updateMatrixWorld();
        const span = r.kind === 'painting' ? Math.max(r.w, r.h) / 2 + .45 : .9;
        s.angle = clamp(Math.atan(span / r.lightFrom.distanceTo(r.lightAt)), .18, .75);
        s.distance = r.lightFrom.distanceTo(r.lightAt) + 6;
      }
      u.target = (r.kind === 'painting' ? 2.6 : 3.2) * S.k;
    });
    /* luzes pontuais: lustres e velas (dentro) ou postes (fora, à noite) */
    const lamps = inside ? Decor.LAMPS : (Env.S.night > .3 ? (Garden.STREET || []).map((l) => ({ x: l.x, y: l.y, z: l.z, kind: 'street', k: 1.2 })) : []);
    const lc = lamps.map((l) => ({ l, d: (l.x - cp.x) ** 2 + (l.y - cp.y) ** 2 + (l.z - cp.z) ** 2 })).sort((a, b) => a.d - b.d);
    POINTS.forEach((p, i) => {
      const c = lc[i], u = p.userData;
      if (!c) { u.target = 0; return; }
      if (u.lamp !== c.l) { u.lamp = c.l; u.cur = 0; p.position.set(c.l.x, c.l.y, c.l.z); }
      const day = inside ? Env.S.day * .45 : 0;
      u.target = (c.l.kind === 'chandelier' ? 2.4 : c.l.kind === 'street' ? 1.6 : 1.4) * c.l.k * (1 - day) * S.k;
      p.distance = c.l.kind === 'chandelier' ? 18 : c.l.kind === 'street' ? 14 : 8;
      p.color.setHex(c.l.kind === 'street' ? 0xffd9a8 : c.l.kind === 'brazier' ? 0xff9f4a : 0xffc98a);
    });
  }

  /** a cada quadro: transições suaves e tremulação das chamas */
  function update(dt) {
    S.t += dt;
    if (S.t > .25) { S.t = 0; safe('luzes', assign); }
    for (const s of SPOTS) { const u = s.userData; u.cur = damp(u.cur, u.target, 6, dt); s.intensity = u.cur; }
    for (const p of POINTS) {
      const u = p.userData;
      u.cur = damp(u.cur, u.target, 5, dt);
      const lamp = u.lamp, flick = lamp && lamp.kind !== 'street' ? 1 + Math.sin(G.t * 13 + p.position.x) * .04 + Math.sin(G.t * 29 + p.position.z) * .03 + (lamp.kind === 'brazier' ? Math.sin(G.t * 7.7) * .1 : 0) : 1;
      p.intensity = u.cur * flick;
    }
  }

  function setK(v) { S.k = v; Store.set('lightK', v); }
  return { init, update, setK, S, SPOTS, POINTS };
})();
