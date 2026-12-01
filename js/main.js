/* =============================================================================
   main.js — inicialização e laço principal
   -----------------------------------------------------------------------------
   1. constrói o mundo (cada etapa isolada: um erro vira aviso, não tela preta)
   2. liga a tela inicial (qualidade, progresso, botão ENTRAR)
   3. distribui as teclas, cliques, toques e botões do controle
   4. roda o laço: entrada → visitante → mundo → som → interface → render
   ========================================================================== */
'use strict';

(function main() {
  /* ---------- teclas globais ----------
     Registrado ANTES de Menu.init: assim, quando o menu fecha com TAB, este
     tratador já viu o menu aberto e não o reabre no mesmo toque. */
  Events.on('key', ({ code }) => {
    if (!G.started) { if (code === 'Enter' && !$('enter').disabled) enter(); return; }
    if (Reader.isOpen() || Modes.scanOpen() || Menu.isOpen()) return;   /* painéis tratam as próprias teclas */
    if (G.photo) { Modes.photoKey(code); return; }
    const rec = G.insp ? G.inspRec : G.target;
    switch (code) {
      case 'KeyE': case 'Enter': if (G.tour) Modes.nextStop(); else Interact.use(); break;
      case 'Tab': Menu.toggle(); break;
      case 'KeyH': Menu.open('help'); break;
      case 'KeyJ': Menu.open('journal'); break;
      case 'KeyM': Menu.open('map'); break;
      case 'KeyB':
        if (G.insp && rec.info && rec.info.sk) Modes.openScan(rec.info.sk, rec.info.t);
        else Menu.open('library');
        break;
      case 'KeyP': Modes.setPhoto(true); break;
      case 'KeyN': Modes.toggleTour(); break;
      case 'KeyF': toggleTorch(); break;
      case 'KeyV': if (rec && rec.info && (rec.kind === 'painting' || rec.kind === 'sculpture')) Interact.toggleFav(rec); break;
      case 'KeyG': if (rec) Modes.speak(rec); break;
      case 'KeyR': Weather.cycle(); break;
      case 'KeyT':
        G.timeRun = !G.timeRun; Store.set('timeRun', G.timeRun);
        Events.emit('toast', G.timeRun ? 'O tempo está correndo (1 hora por minuto)' : 'Tempo parado às ' + fmtHour(G.hour));
        break;
      case 'Escape': if (G.insp) Interact.exitInspect(); else if (G.tour) Modes.toggleTour(); break;
    }
  });

  /* ---------- 1. construção do mundo ---------- */
  G.touch = !!(window.matchMedia && matchMedia('(pointer: coarse)').matches);
  const steps = [
    ['materiais', () => Mats.build()],
    ['céu e ambiente', () => Env.init()],
    ['arquitetura', () => Arch.build()],
    ['galeria', () => Gallery.build()],
    ['biblioteca', () => Library.build()],
    ['decoração', () => Decor.build()],
    ['jardim', () => Garden.build()],
    ['clima', () => Weather.build()],
    ['iluminação', () => Lights.init()],
    ['fusão da geometria', () => Batch.flush(STATIC)],
    ['reflexos do piso', () => Reflections.collectFloors()],
    ['pós-processamento', () => Post.init()],
    ['interface', () => { Hud.init(); Menu.init(); Reader.init(); Modes.init(); }]
  ];
  for (const [label, fn] of steps) safe(label, fn);

  /* lanterna (F): presa à câmera, intensidade 0 quando desligada (não recompila shaders) */
  const torch = new THREE.SpotLight(0xfff0d6, 0, 24, .42, .55, 1.6);
  torch.position.set(.18, -.12, 0);
  torch.target.position.set(0, -.25, -4);
  camera.add(torch, torch.target);
  function toggleTorch() {
    G.flash = !G.flash;
    torch.intensity = G.flash ? 7 : 0;
    if (typeof Sound !== 'undefined') Sound.ui('click');
  }

  /* ---------- 2. tela inicial ---------- */
  const qSel = $('quality'), enterBtn = $('enter');
  qSel.value = qualityName;
  qSel.onchange = () => { Store.set('q', qSel.value); location.reload(); };
  Loading.finished = true;
  Loading.update();
  const t0 = performance.now();
  const readyTimer = setInterval(() => {
    /* libera a entrada quando tudo carregou — ou após 20 s (o resto continua chegando) */
    const done = Loading.done >= Loading.total, late = performance.now() - t0 > 20000;
    if (!done && !late) return;
    clearInterval(readyTimer);
    enterBtn.disabled = false;
    enterBtn.textContent = 'ENTRAR NO MUSEU';
    if (!done) $('load-text').textContent = 'Algumas texturas ainda estão chegando…';
    safe('sondas', () => Env.requestProbes());
  }, 250);

  function enter() {
    if (G.started) return;
    G.started = true;
    const st = $('start');
    st.classList.add('is-hidden');
    setTimeout(() => { st.hidden = true; }, 700);
    $('hud').hidden = false;
    $('bar').hidden = false;
    safe('áudio', () => { Sound.init(); Sound.setVolume(G.vol); });
    Input.requestLock();
    safe('sondas', () => Env.requestProbes());
    Events.emit('toast', G.touch ? 'Bem-vindo! Arraste à esquerda para andar e à direita para olhar.' : 'Bem-vindo ao museu! Clique para olhar · H mostra a ajuda.');
  }
  enterBtn.onclick = enter;

  /* ---------- 3. mouse, toque, controle ---------- */
  Events.on('click', () => { if (G.photo) return; if (G.tour) Modes.nextStop(); else Interact.use(); });
  Events.on('tap', () => { if (!G.uiOpen && !G.photo) Interact.use(); });
  Events.on('wheel', (d) => {
    if (G.insp) Interact.zoom(d > 0 ? 1.12 : .89);
    else Player.P.zoom = clamp(Player.P.zoom - d * .2, 0, 1);   /* roda = binóculo */
  });
  /* ESC com o cursor capturado só solta o cursor (o navegador engole a tecla) */
  Events.on('unlock', () => {
    if (!G.started) return;
    if (G.insp) Interact.exitInspect();
    else if (G.photo) Modes.setPhoto(false);
    else if (G.tour) Modes.toggleTour();
    else if (!G.uiOpen && !G.touch) Menu.open();
  });
  Events.on('pad', (b) => {
    if (!G.started) { if (b === 0 && !enterBtn.disabled) enter(); return; }
    if (Reader.isOpen()) { if (b === 1) Reader.close(); return; }
    if (Menu.isOpen()) {
      if (b === 1 || b === 9) Menu.close();
      else if (b === 4 || b === 5) Menu.switchTab(b === 4 ? -1 : 1);
      else if (b === 12 || b === 13) Menu.focusMove(b === 12 ? -1 : 1);
      else if (b === 0 && document.activeElement && document.activeElement.click) document.activeElement.click();
      return;
    }
    if (b === 0) { if (G.tour) Modes.nextStop(); else Interact.use(); }
    else if (b === 1) { if (G.insp) Interact.exitInspect(); else if (G.photo) Modes.setPhoto(false); }
    else if (b === 9) Menu.open();
    else if (b === 3) Menu.open('library');
  });
  Events.on('step', (e) => { if (typeof Sound !== 'undefined') Sound.step(e.surf, e.run); });
  Events.on('land', (e) => { if (typeof Sound !== 'undefined') Sound.land(e.surf); });

  /* ---------- 4. laço principal ---------- */
  const failed = new Set();
  /** roda uma etapa do quadro; se falhar, avisa uma vez e segue (o museu não congela) */
  function tick(label, fn) {
    if (failed.has(label)) return;
    try { fn(); } catch (e) { failed.add(label); warn('falha em "' + label + '": ' + (e && e.message)); console.error(e); }
  }
  const fwd = new THREE.Vector3();
  let last = performance.now(), secAcc = 0, hourApplied = G.hour;

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(.05, Math.max(0, (now - last) / 1000));
    last = now;
    G.dt = dt; G.t += dt;

    tick('controle', () => Input.poll());
    if (G.started && !G.uiOpen) {
      tick('visitante', () => { if (G.insp) Interact.updateInspect(dt); Player.update(dt); });
    }

    /* onde o visitante está: sala, dentro/fora e carimbo do passaporte */
    tick('sala', () => {
      const p = camera.position, r = roomAt(p.x, p.z);
      G.inside = insideBuilding(p.x, p.z);
      const id = r ? r.id : null;
      if (id !== G.room) { G.room = id; if (r && G.started) Hud.stamp(r); }
    });

    /* relógio do mundo (1 hora por minuto real quando ligado) */
    if (G.timeRun && G.started) G.hour = (G.hour + dt / 60) % 24;
    if (Math.abs(G.hour - hourApplied) > .02) { hourApplied = G.hour; tick('hora', () => Env.applyTime()); }

    tick('ambiente', () => Env.update(dt));
    tick('arquitetura', () => Arch.update(dt));
    tick('decoração', () => Decor.update(dt));
    tick('jardim', () => Garden.update(dt));
    tick('clima', () => Weather.update(dt));
    tick('luzes', () => Lights.update(dt));
    tick('mira', () => Interact.update());
    tick('modos', () => Modes.update(dt));
    tick('hud', () => Hud.update(dt));
    Hooks.frame.forEach((f, i) => tick('gancho ' + i, () => f(dt)));
    if (typeof Sound !== 'undefined' && G.started) tick('som', () => {
      camera.getWorldDirection(fwd);
      Sound.setListener(camera.position, fwd);
      Sound.update(dt, { inside: G.inside, room: G.room, rain: Weather.W.rain, night: Env.S.night, speed: Player.P.speed, seated: !!Player.P.seat });
    });

    secAcc += dt;
    if (secAcc >= 1) { secAcc = 0; Hooks.second.forEach((f, i) => tick('segundo ' + i, f)); }

    tick('reflexos', () => Reflections.render());
    tick('render', () => Post.render(dt));
  }
  requestAnimationFrame(frame);
})();
