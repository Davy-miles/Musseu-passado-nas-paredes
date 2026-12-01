/* =============================================================================
   hud.js — informações na tela durante a visita
   -----------------------------------------------------------------------------
   Mira e convite de ação ("E · Ler o livro"), cartão da obra, bússola,
   minimapa giratório (obras vistas em verde), relógio, nome da sala,
   contador de obras, avisos (toasts) e o carimbo do passaporte ao entrar
   numa sala pela primeira vez.
   Exporta: Hud
   ========================================================================== */
'use strict';

const Hud = (() => {
  let card, cTitle, cMeta, cText, cTip, prompt, cross, toastEl, stampEl, area, clock, prog, comp, mini, mg;
  let toastT = 0, stampT = 0, lastArea = '', miniT = 0, CP = [];
  const btn = {};

  function keyLabel() { return G.touch ? 'Toque' : Input.pad.on ? 'A' : 'E'; }

  function showCard(info, tip, compact) {
    if (!info) return;
    cTitle.textContent = info.t || '';
    cMeta.textContent = [info.a, info.y].filter(Boolean).join(' · ');
    cText.textContent = compact ? '' : (info.d || '');
    cText.hidden = compact || !info.d;
    cTip.textContent = tip || '';
    card.classList.add('is-on');
  }
  const hideCard = () => card.classList.remove('is-on');

  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('is-on');
    clearTimeout(toastT);
    toastT = setTimeout(() => toastEl.classList.remove('is-on'), 2800);
  }

  /** carimbo do passaporte ao entrar numa sala nova */
  function stamp(room) {
    if (!room || Progress.S.stamps.has(room.id)) return;
    Progress.S.stamps.add(room.id); Progress.save();
    stampEl.innerHTML = '<span class="stamp__icon">' + esc(room.stamp || '✦') + '</span><span class="stamp__name">' + esc(room.short || room.name) + '</span><span class="stamp__label">VISITADA</span>';
    stampEl.classList.remove('is-on'); void stampEl.offsetWidth; stampEl.classList.add('is-on');
    clearTimeout(stampT); stampT = setTimeout(() => stampEl.classList.remove('is-on'), 2600);
    if (typeof Sound !== 'undefined') Sound.ui('stamp');
    if (Progress.S.stamps.size >= ROOMS.length) Progress.award('stamps');
  }

  /* ---------- bússola e minimapa ---------- */
  function updCompass() {
    const hd = ((-Player.P.yaw * 180 / Math.PI) % 360 + 360) % 360, w = comp.clientWidth || 300;
    CP.forEach((c) => {
      const r = ((c.a - hd + 540) % 360) - 180;
      c.d.style.transform = 'translateX(' + (w / 2 + r * 2.2 - 8) + 'px)';
      c.d.style.opacity = Math.abs(r) < 66 ? 1 : 0;
    });
  }
  function drawMini() {
    const w = mini.width, h = mini.height, sc = 3.4, cp = camera.position;
    mg.clearRect(0, 0, w, h);
    mg.save();
    mg.translate(w / 2, h / 2);
    mg.rotate(Player.P.yaw);
    const X = (x) => (x - cp.x) * sc, Z = (z) => (z - cp.z) * sc;
    /* salas */
    for (const r of ROOMS) {
      mg.fillStyle = r.id === G.room ? 'rgba(201,162,74,.28)' : 'rgba(201,162,74,.1)';
      mg.fillRect(X(r.x0), Z(r.z0), (r.x1 - r.x0) * sc, (r.z1 - r.z0) * sc);
    }
    mg.strokeStyle = 'rgba(232,210,154,.75)'; mg.lineWidth = 2;
    mg.strokeRect(X(BUILDING.x0), Z(BUILDING.z0), (BUILDING.x1 - BUILDING.x0) * sc, (BUILDING.z1 - BUILDING.z0) * sc);
    /* paredes internas */
    mg.strokeStyle = 'rgba(232,210,154,.45)'; mg.lineWidth = 1.5;
    for (const wl of WALLS) {
      if (wl[7] && wl[7].solid === false) continue;
      mg.fillStyle = 'rgba(232,210,154,.55)';
      mg.fillRect(X(wl[0]), Z(wl[2]), Math.max(1, (wl[1] - wl[0]) * sc), Math.max(1, (wl[3] - wl[2]) * sc));
    }
    /* pórtico, fonte e cúpula */
    mg.fillStyle = 'rgba(201,162,74,.18)'; mg.fillRect(X(-PW), Z(12.8), PW * 2 * sc, 14 * sc);
    mg.beginPath(); mg.arc(X(FOUNTAIN.x), Z(FOUNTAIN.z), 4.7 * sc, 0, 7); mg.fill();
    mg.strokeStyle = 'rgba(232,210,154,.4)'; mg.beginPath(); mg.arc(X(DOME.x), Z(DOME.z), DOME.r * sc, 0, 7); mg.stroke();
    /* obras */
    for (const r of Interact.works()) {
      const p = r.center;
      mg.fillStyle = r.seen ? '#6fcf86' : '#e8d29a';
      mg.beginPath(); mg.arc(X(p.x), Z(p.z), r === G.target ? 4.2 : 2.4, 0, 7); mg.fill();
    }
    mg.restore();
    /* visitante (seta sempre para cima) */
    mg.fillStyle = '#fff';
    mg.beginPath(); mg.moveTo(w / 2, h / 2 - 10); mg.lineTo(w / 2 - 6.5, h / 2 + 7); mg.lineTo(w / 2 + 6.5, h / 2 + 7); mg.closePath(); mg.fill();
  }

  function updProgress() {
    const list = Interact.works(), n = list.filter((r) => r.seen).length;
    prog.textContent = 'Obras vistas: ' + n + ' / ' + list.length + ' · Livros lidos: ' + Progress.S.books.size;
  }

  function init() {
    card = $('card'); [cTitle, cMeta, cText, cTip] = card.children;
    prompt = $('prompt'); cross = $('crosshair'); toastEl = $('toast'); stampEl = $('stamp');
    area = $('area'); clock = $('clock'); prog = $('progress'); comp = $('compass'); mini = $('minimap'); mg = mini.getContext('2d');
    CP = [['N', 0], ['NE', 45], ['L', 90], ['SE', 135], ['S', 180], ['SO', 225], ['O', 270], ['NO', 315]].map((a) => {
      const d = document.createElement('div'); d.textContent = a[0]; comp.appendChild(d); return { d, a: a[1] };
    });
    ['action', 'exit', 'zoom-in', 'zoom-out', 'scan'].forEach((k) => { btn[k] = $('ctl-' + k); btn[k].addEventListener('mousedown', (e) => e.stopPropagation()); });
    btn.action.onclick = (e) => { e.stopPropagation(); Interact.use(); };
    btn.exit.onclick = (e) => { e.stopPropagation(); Interact.exitInspect(); };
    btn['zoom-in'].onclick = (e) => { e.stopPropagation(); Interact.zoom(.8); };
    btn['zoom-out'].onclick = (e) => { e.stopPropagation(); Interact.zoom(1.25); };
    btn.scan.onclick = (e) => { e.stopPropagation(); const r = G.inspRec; if (r && r.info.sk) Modes.openScan(r.info.sk, r.info.t); };

    /* barra de atalhos (útil no toque) */
    const bar = $('bar');
    bar.innerHTML = [['MENU', 'menu'], ['LIVROS', 'library'], ['FOTO', 'photo'], ['GUIA', 'tour']].map((b) => '<button class="btn btn--ghost" data-b="' + b[1] + '">' + b[0] + '</button>').join('');
    bar.querySelectorAll('button').forEach((b) => {
      b.addEventListener('mousedown', (e) => e.stopPropagation());
      b.onclick = (e) => {
        e.stopPropagation();
        if (typeof Sound !== 'undefined') Sound.ui('click');
        ({ menu: () => Menu.open(), library: () => Menu.open('library'), photo: () => Modes.setPhoto(true), tour: () => Modes.toggleTour() })[b.dataset.b]();
      };
    });

    Events.on('toast', toast);
    Events.on('target', (r) => {
      if (G.insp) return;
      if (r) {
        const compact = r.kind === 'seat' || r.kind === 'object' && !r.info.d;
        showCard(r.info, keyLabel() + ' · ' + Interact.verb(r) + (r.kind === 'painting' || r.kind === 'sculpture' ? '   ·   V favoritar   ·   G áudio-guia' : ''), compact);
        prompt.textContent = keyLabel() + ' · ' + Interact.verb(r);
        prompt.classList.add('is-on'); cross.classList.add('is-on');
        btn.action.hidden = !G.touch; btn.action.textContent = Interact.verb(r).toUpperCase();
      } else {
        hideCard(); prompt.classList.remove('is-on'); cross.classList.remove('is-on'); btn.action.hidden = true;
      }
    });
    Events.on('inspect', (r) => {
      const on = !!r;
      btn.exit.hidden = btn['zoom-in'].hidden = btn['zoom-out'].hidden = !on || !G.touch;
      btn.scan.hidden = !(on && r.info.sk);
      cross.hidden = on;
      prompt.classList.remove('is-on');
      if (on) showCard(r.info, (r.ins.type === 'painting' ? 'arraste: percorrer a tela' : 'arraste: girar') + ' · roda ou W/S: zoom · ' + keyLabel() + ': voltar' + (r.info.sk ? ' · B: escaneamento 3D' : ''));
      else { hideCard(); if (G.target) Events.emit('target', G.target); }
    });
    Events.on('seen', updProgress);
    Events.on('book:open', updProgress);
    Hooks.second.push(() => {
      const a = areaName(camera.position.x, camera.position.z);
      if (a !== lastArea) { lastArea = a; area.textContent = a.toUpperCase(); }
      const w = typeof Weather !== 'undefined' ? Weather.mode() : 'clear';
      clock.textContent = fmtHour(G.hour) + (w === 'rain' ? ' · chuva' : w === 'cloud' ? ' · nublado' : '') + (G.timeRun ? ' ▸' : '');
      if (typeof Weather !== 'undefined' && Weather.W.rain > .5 && !G.inside && camera.position.z > 13) Progress.award('rain');
      updProgress();
    });
  }

  function update(dt) {
    if (!G.started || G.photo) return;
    updCompass();
    miniT += dt;
    if (miniT > .1) { miniT = 0; drawMini(); }
  }

  return { init, update, toast, showCard, hideCard, stamp };
})();
