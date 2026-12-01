/* =============================================================================
   input.js — teclado, mouse (com captura do cursor), toque e controle
   -----------------------------------------------------------------------------
   Centraliza a entrada: guarda o estado das teclas, acumula o movimento do
   mouse/dedo para o olhar e emite eventos no barramento:
     'key' {code}  · 'click' · 'wheel' (±1) · 'unlock' · 'pad' (índice do botão)
   Exporta: Input
   ========================================================================== */
'use strict';

const Input = (() => {
  const keys = {};
  const look = { dx: 0, dy: 0 };
  const joy = { x: 0, y: 0 };
  const pad = { lx: 0, ly: 0, rx: 0, ry: 0, run: false, crouch: false, zoom: 0, on: false, prev: [], blocked: false };
  let drag = false;
  const GAME_KEYS = new Set(['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab']);
  const typing = (e) => e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) && e.code !== 'Escape';

  addEventListener('keydown', (e) => {
    if (typing(e)) return;
    if (e.ctrlKey || e.metaKey) return;              /* atalhos do navegador continuam funcionando */
    keys[e.code] = true;
    if (GAME_KEYS.has(e.code) && G.started) e.preventDefault();
    if (!e.repeat) Events.emit('key', { code: e.code });
  });
  addEventListener('keyup', (e) => { keys[e.code] = false; });
  addEventListener('blur', () => { for (const k in keys) keys[k] = false; });

  addEventListener('mousemove', (e) => {
    if (!G.started || G.uiOpen) return;
    if (G.locked || drag) { look.dx += e.movementX || 0; look.dy += e.movementY || 0; }
  });
  addEventListener('wheel', (e) => {
    if (!G.started || G.uiOpen || (e.target.closest && e.target.closest('.panel, .reader'))) return;
    e.preventDefault();
    Events.emit('wheel', Math.sign(e.deltaY));
  }, { passive: false });

  function requestLock() {
    if (G.touch) return;
    try { const p = renderer.domElement.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch (e) { /* sem suporte */ }
  }
  function exitLock() { try { if (document.pointerLockElement) document.exitPointerLock(); } catch (e) { /* ignora */ } }

  renderer.domElement.addEventListener('mousedown', (e) => {
    if (!G.started || G.uiOpen) return;
    if (!G.locked) {
      drag = true;
      if (e.button === 0 && !G.insp) requestLock();
    } else if (e.button === 0) Events.emit('click');
  });
  addEventListener('mouseup', () => { drag = false; });
  document.addEventListener('pointerlockchange', () => {
    const l = document.pointerLockElement === renderer.domElement;
    G.locked = l;
    if (!l) Events.emit('unlock');
  });

  /* ---------- toque: joystick à esquerda, olhar à direita, toque rápido interage ---------- */
  const touches = {};
  const stick = $('joystick');
  addEventListener('touchstart', (e) => {
    if (!G.started) return;
    G.touch = true;
    if (e.target.closest && e.target.closest('button, .panel, .reader, a')) return;
    for (const t of e.changedTouches) {
      const left = t.clientX < innerWidth * .45;
      touches[t.identifier] = { x0: t.clientX, y0: t.clientY, x: t.clientX, y: t.clientY, mode: left ? 'move' : 'look', t0: performance.now() };
      if (left && stick) { stick.hidden = false; stick.style.left = (t.clientX - 50) + 'px'; stick.style.top = (t.clientY - 50) + 'px'; }
    }
  }, { passive: true });
  addEventListener('touchmove', (e) => {
    if (!G.started) return;
    for (const t of e.changedTouches) {
      const s = touches[t.identifier];
      if (!s) continue;
      const dx = t.clientX - s.x, dy = t.clientY - s.y;
      s.x = t.clientX; s.y = t.clientY;
      if (s.mode === 'look') { look.dx += dx * 1.8; look.dy += dy * 1.8; }
      else {
        joy.x = clamp((s.x - s.x0) / 50, -1, 1); joy.y = clamp((s.y - s.y0) / 50, -1, 1);
        if (stick && stick.firstElementChild) stick.firstElementChild.style.transform = 'translate(' + joy.x * 28 + 'px,' + joy.y * 28 + 'px)';
      }
    }
  }, { passive: true });
  addEventListener('touchend', (e) => {
    for (const t of e.changedTouches) {
      const s = touches[t.identifier];
      if (!s) continue;
      if (s.mode === 'move') { joy.x = 0; joy.y = 0; if (stick) stick.hidden = true; }
      else if (performance.now() - s.t0 < 220 && Math.hypot(s.x - s.x0, s.y - s.y0) < 12) Events.emit('tap');
      delete touches[t.identifier];
    }
  }, { passive: true });

  /* ---------- controle (Gamepad API) ---------- */
  const dz = (v) => (Math.abs(v) < .16 ? 0 : (v - Math.sign(v) * .16) / .84);
  addEventListener('gamepadconnected', () => { pad.on = true; Events.emit('toast', 'Controle conectado'); });
  function poll() {
    if (pad.blocked) return;
    let list = [];
    try { list = navigator.getGamepads ? navigator.getGamepads() : []; } catch (e) { pad.blocked = true; warn('controle indisponível neste ambiente'); return; }
    let gp = null;
    for (const g of list) if (g && g.connected) { gp = g; break; }
    if (!gp) { pad.lx = pad.ly = pad.rx = pad.ry = 0; pad.run = pad.crouch = false; pad.zoom = 0; return; }
    pad.on = true;
    const b = (i) => !!(gp.buttons[i] && gp.buttons[i].pressed);
    pad.lx = dz(gp.axes[0] || 0); pad.ly = dz(gp.axes[1] || 0); pad.rx = dz(gp.axes[2] || 0); pad.ry = dz(gp.axes[3] || 0);
    pad.run = b(7) || b(10); pad.zoom = gp.buttons[6] ? gp.buttons[6].value : 0; pad.crouch = b(11);
    for (let i = 0; i < gp.buttons.length; i++) {
      const p = b(i);
      if (p && !pad.prev[i]) Events.emit('pad', i);
      pad.prev[i] = p;
    }
  }

  /** devolve e zera o movimento acumulado do olhar */
  function takeLook() { const r = [look.dx, look.dy]; look.dx = 0; look.dy = 0; return r; }
  const down = (...codes) => codes.some((c) => keys[c]);

  return { keys, joy, pad, poll, takeLook, down, requestLock, exitLock };
})();
