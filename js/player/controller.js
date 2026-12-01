/* =============================================================================
   controller.js — o visitante em primeira pessoa
   -----------------------------------------------------------------------------
   Movimento com aceleração e atrito (nada de parar "seco"), corrida, agachar,
   pulo com gravidade, degraus, balanço da cabeça e passos sincronizados com a
   passada, colisão deslizante contra paredes e objetos (várias iterações para
   não atravessar quinas), sentar nos bancos e teleporte com fade.
   Exporta: Player
   ========================================================================== */
'use strict';

const Player = (() => {
  const EYE = 1.65, RADIUS = .32;
  const P = {
    yaw: SPAWN.yaw, pitch: -.02, vel: new THREE.Vector3(), feet: 0, vy: 0, ground: true,
    crouch: 0, bob: 0, stepPhase: 0, fovK: 1, seat: null, seatT: 0, surf: 'grass', speed: 0, zoom: 0, standFrom: null
  };
  P.feet = groundAt(SPAWN.x, SPAWN.z);
  camera.position.set(SPAWN.x, P.feet + EYE, SPAWN.z);

  /** resolve a colisão de um círculo (o visitante) contra retângulos e círculos */
  function collide(x, z) {
    for (let it = 0; it < 3; it++) {
      let moved = false;
      for (const c of Colliders.near(x, z)) {
        if (c.t === 'r') {
          const cx = clamp(x, c.x0, c.x1), cz = clamp(z, c.z0, c.z1), dx = x - cx, dz = z - cz, d2 = dx * dx + dz * dz;
          if (d2 < RADIUS * RADIUS) {
            if (d2 > 1e-9) { const d = Math.sqrt(d2); x = cx + dx / d * RADIUS; z = cz + dz / d * RADIUS; }
            else {   /* centro dentro do retângulo: sai pelo lado mais próximo */
              const l = x - c.x0, r = c.x1 - x, t = z - c.z0, b = c.z1 - z, m = Math.min(l, r, t, b);
              if (m === l) x = c.x0 - RADIUS; else if (m === r) x = c.x1 + RADIUS; else if (m === t) z = c.z0 - RADIUS; else z = c.z1 + RADIUS;
            }
            moved = true;
          }
        } else {
          const dx = x - c.x, dz = z - c.z, d = Math.hypot(dx, dz), m = c.r + RADIUS;
          if (d < m) {
            if (d > 1e-6) { x = c.x + dx / d * m; z = c.z + dz / d * m; } else x += m;
            moved = true;
          }
        }
      }
      if (!moved) break;
    }
    return [x, z];
  }

  function look(dx, dy) {
    const k = .0022 * G.sens;
    P.yaw -= dx * k;
    P.pitch = clamp(P.pitch - dy * k * (G.invertY ? -1 : 1), -1.35, 1.35);
  }

  function setFov(f, dt) {
    if (Math.abs(camera.fov - f) > .02) { camera.fov = damp(camera.fov, f, 10, dt || .016); camera.updateProjectionMatrix(); }
  }

  /* ---------- sentar ---------- */
  function sit(seat) {
    if (P.seat || G.insp) return;
    P.seat = seat; P.seatT = 0;
    P.standFrom = camera.position.clone();
    P.vel.set(0, 0, 0);
    Events.emit('toast', 'Sentado · mova-se ou aperte E para levantar');
    Events.emit('achievement', 'rest');
    Events.emit('seated', true);
  }
  function stand() {
    if (!P.seat) return;
    const s = P.seat;
    let x = s.x + Math.sin(s.yaw) * -.75, z = s.z + Math.cos(s.yaw) * -.75;
    [x, z] = collide(x, z);
    camera.position.set(x, groundAt(x, z) + EYE, z);
    P.feet = groundAt(x, z);
    P.seat = null;
    Events.emit('seated', false);
  }

  /** teleporte com fade preto */
  function teleport(x, z, yaw) {
    const f = $('fade');
    f.classList.add('is-on');
    setTimeout(() => {
      if (G.insp) Interact.exitInspect(true);
      if (P.seat) P.seat = null;
      [x, z] = collide(x, z);
      P.feet = groundAt(x, z);
      camera.position.set(x, P.feet + EYE, z);
      P.yaw = yaw || 0; P.pitch = 0; P.vel.set(0, 0, 0);
      f.classList.remove('is-on');
    }, 220);
  }

  const _f = new THREE.Vector3();
  /** atualização por quadro (movimento livre) */
  function update(dt) {
    const [ldx, ldy] = Input.takeLook();
    if (G.insp) { Interact.lookInspect(ldx, ldy); return; }
    look(ldx, ldy);
    const pad = Input.pad;
    if (pad.rx || pad.ry) look(pad.rx * 620 * dt, pad.ry * 620 * dt);
    const K = Input.keys, kd = Input.down;

    /* sentado: a câmera desliza até o assento; mover-se levanta */
    if (P.seat) {
      P.seatT = Math.min(1, P.seatT + dt * 2.5);
      const s = P.seat, e = P.seatT * P.seatT * (3 - 2 * P.seatT);
      camera.position.set(lerp(P.standFrom.x, s.x, e), lerp(P.standFrom.y, s.y, e), lerp(P.standFrom.z, s.z, e));
      if (P.seatT < 1) P.yaw += angleDelta(P.yaw, s.yaw) * Math.min(1, dt * 5);
      if (P.seatT >= 1 && (kd('KeyW', 'KeyA', 'KeyS', 'KeyD') || Input.joy.x || Input.joy.y || pad.lx || pad.ly)) stand();
      camera.rotation.set(P.pitch, P.yaw, 0);
      setFov(G.fov, dt);
      return;
    }

    if (G.tour) { camera.rotation.set(P.pitch, P.yaw, 0); return; }

    const run = kd('ShiftLeft', 'ShiftRight') || pad.run, crouch = K.KeyC || pad.crouch;
    P.crouch = damp(P.crouch, crouch ? 1 : 0, 10, dt);
    if (K.ArrowLeft && !G.photo) P.yaw += dt * 1.8;      /* no modo foto ← → mudam a hora */
    if (K.ArrowRight && !G.photo) P.yaw -= dt * 1.8;
    let f = (kd('KeyW', 'ArrowUp') ? 1 : 0) - (kd('KeyS', 'ArrowDown') ? 1 : 0) - Input.joy.y - pad.ly;
    let s = (K.KeyD ? 1 : 0) - (K.KeyA ? 1 : 0) + Input.joy.x + pad.lx;
    f = clamp(f, -1, 1); s = clamp(s, -1, 1);
    const l = Math.max(1, Math.hypot(f, s));
    const speed = crouch ? 1.6 : run ? 6.2 : 3.2;
    const tx = (-Math.sin(P.yaw) * f + Math.cos(P.yaw) * s) / l * speed;
    const tz = (-Math.cos(P.yaw) * f - Math.sin(P.yaw) * s) / l * speed;
    const accel = P.ground ? (f || s ? 9 : 12) : 1.5;
    P.vel.x = damp(P.vel.x, tx, accel, dt);
    P.vel.z = damp(P.vel.z, tz, accel, dt);
    let nx = clamp(camera.position.x + P.vel.x * dt, -160, 160), nz = clamp(camera.position.z + P.vel.z * dt, -130, 170);
    [nx, nz] = collide(nx, nz);
    /* velocidade real (após colisão) alimenta o balanço e os passos */
    const real = Math.hypot(nx - camera.position.x, nz - camera.position.z) / Math.max(dt, 1e-4);
    P.speed = real;
    if (P.ground && real > .4) {
      P.bob += real * dt / .72 * Math.PI;       /* um ciclo a cada ~1,44 m (dois passos) */
      const st = Math.floor(P.bob / Math.PI);
      if (st !== P.stepPhase) { P.stepPhase = st; P.surf = surfaceAt(nx, nz); Events.emit('step', { surf: P.surf, run: real > 4.5 }); }
    }
    /* chão, degraus, pulo e gravidade */
    const gy = groundAt(nx, nz), eye = EYE - P.crouch * .62;
    if ((K.Space || P.jumpReq) && P.ground && !crouch) { P.jumpReq = false; P.vy = 4.2; P.ground = false; }
    P.jumpReq = false;
    if (!P.ground) {
      P.vy -= 12 * dt; P.feet += P.vy * dt;
      if (P.feet <= gy) { P.feet = gy; P.vy = 0; P.ground = true; Events.emit('land', { surf: surfaceAt(nx, nz) }); }
    } else {
      P.feet = gy > P.feet ? damp(P.feet, gy, 14, dt) : damp(P.feet, gy, 9, dt);   /* sobe degrau mais rápido que desce */
      if (gy < P.feet - .6) P.ground = false;
    }
    const bobAmt = G.headBob && P.ground ? clamp(real / 6, 0, 1) : 0;
    let y = P.feet + eye + Math.abs(Math.sin(P.bob)) * .045 * bobAmt - .02 * bobAmt;
    if (G.inside && y > TOP - .3) y = TOP - .3;
    camera.position.set(nx, y, nz);
    const sway = Math.sin(P.bob) * .006 * bobAmt;
    camera.rotation.set(P.pitch, P.yaw, sway);
    /* zoom (binóculo) e leve abertura do campo de visão na corrida */
    const zk = Math.max(K.KeyZ ? 1 : 0, pad.zoom || 0, P.zoom);
    P.fovK = damp(P.fovK, 1 - zk * .72, 9, dt);
    setFov(G.fov * P.fovK * (run && real > 4 ? 1.05 : 1), dt);
  }

  /** direção para onde o visitante olha (no plano) */
  function forward() { return _f.set(-Math.sin(P.yaw), 0, -Math.cos(P.yaw)); }

  return { P, update, look, sit, stand, teleport, setFov, collide, forward, EYE, RADIUS };
})();
