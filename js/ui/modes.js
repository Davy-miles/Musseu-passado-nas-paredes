/* =============================================================================
   modes.js — modos especiais da visita
   -----------------------------------------------------------------------------
   • Escaneamento 3D: abre o modelo real da obra no Sketchfab (iframe).
   • Modo foto: esconde a interface, filtros 1–5, ← → muda a hora, ENTER salva.
   • Visita guiada (N): leva o visitante de obra em obra, na ordem das salas.
   • Áudio-guia (G ou automático): lê a ficha da obra com a voz do navegador.
   Exporta: Modes
   ========================================================================== */
'use strict';

const Modes = (() => {
  let scanEl, frameEl, photoEl, filterEl;
  const FILTERS = ['Natural', 'Sépia', 'Preto e branco', 'Óleo quente', 'Noite azul'];

  /* ---------- escaneamento 3D ---------- */
  function openScan(uid, title) {
    if (!uid) return;
    if (G.insp) Interact.exitInspect(true);
    $('scan-title').textContent = title || 'Escaneamento 3D';
    $('scan-link').href = 'https://sketchfab.com/3d-models/' + encodeURIComponent(uid);
    frameEl.src = 'https://sketchfab.com/models/' + encodeURIComponent(uid) + '/embed?autostart=1&ui_theme=dark&dnt=1';
    scanEl.hidden = false;
    G.uiOpen = true;
    Input.exitLock();
    Events.emit('achievement', 'scan');
  }
  function closeScan() {
    if (scanEl.hidden) return;
    frameEl.src = 'about:blank';
    scanEl.hidden = true;
    G.uiOpen = false;
    if (G.started && !G.touch) setTimeout(Input.requestLock, 40);
  }
  const scanOpen = () => !!scanEl && !scanEl.hidden;

  /* ---------- modo foto ---------- */
  function setFilter(i) {
    i = clamp(i, 0, FILTERS.length - 1);
    Post.setFilter(i);
    filterEl.textContent = 'Filtro ' + (i + 1) + ' · ' + FILTERS[i];
  }
  function setPhoto(on) {
    if (on === G.photo || (on && (G.insp || G.uiOpen || G.tour))) return;
    G.photo = on;
    photoEl.hidden = !on;
    $('hud').hidden = on;
    $('bar').hidden = on;
    setFilter(0);
    if (on) Events.emit('achievement', 'photo');
  }
  function savePhoto() {
    Post.render(0);   /* desenha e lê no mesmo instante: o buffer ainda tem a imagem */
    let url;
    try { url = renderer.domElement.toDataURL('image/jpeg', .92); } catch (e) { warn('não foi possível salvar a foto'); return; }
    const a = document.createElement('a');
    a.href = url;
    a.download = 'passado-nas-paredes-' + new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-') + '.jpg';
    a.click();
    const f = $('flash');
    f.classList.add('is-on');
    setTimeout(() => f.classList.remove('is-on'), 140);
    Progress.S.photos++; Progress.save();
    if (typeof Sound !== 'undefined') Sound.ui('shutter');
  }
  function photoKey(code) {
    if (code === 'KeyP' || code === 'Escape') setPhoto(false);
    else if (code === 'Enter' || code === 'NumpadEnter') savePhoto();
    else if (/^(Digit|Numpad)[1-5]$/.test(code)) setFilter(+code.slice(-1) - 1);
    else if (code === 'ArrowLeft' || code === 'ArrowRight') {
      G.hour = (G.hour + (code === 'ArrowLeft' ? -.5 : .5) + 24) % 24;
      Env.applyTime();
      Events.emit('toast', 'Hora: ' + fmtHour(G.hour));
    }
  }

  /* ---------- áudio-guia ---------- */
  function speak(rec) {
    if (!rec || !rec.info) return;
    if (!('speechSynthesis' in window)) { Events.emit('toast', 'Áudio-guia indisponível neste navegador'); return; }
    stopSpeak();
    const i = rec.info;
    const u = new SpeechSynthesisUtterance([i.t, [i.a, i.y].filter(Boolean).join(', '), i.d].filter(Boolean).join('. '));
    u.lang = 'pt-BR';
    u.volume = clamp(G.vol, 0, 1);
    const v = speechSynthesis.getVoices().find((x) => /pt[-_]BR/i.test(x.lang)) || speechSynthesis.getVoices().find((x) => /^pt/i.test(x.lang));
    if (v) u.voice = v;
    speechSynthesis.speak(u);
  }
  function stopSpeak() { try { if (window.speechSynthesis) speechSynthesis.cancel(); } catch (e) { /* ignora */ } }

  /* ---------- visita guiada ---------- */
  const roomOrder = (r) => { const i = ROOMS.findIndex((x) => x.id === r.room); return i < 0 ? 99 : i; };
  function toggleTour() {
    if (G.tour) { stopTour(); Events.emit('toast', 'Visita guiada encerrada.'); return; }
    if (G.uiOpen || G.photo) return;
    if (G.insp) Interact.exitInspect(true);
    const list = Interact.works().slice().sort((a, b) => roomOrder(a) - roomOrder(b));
    if (!list.length) return;
    G.tour = { list, i: -1, t: 0 };
    Events.emit('toast', 'Visita guiada · E próxima obra · N encerra');
    nextStop();
  }
  function nextStop() {
    const T = G.tour;
    if (!T) return;
    T.i++; T.t = 0;
    if (T.i >= T.list.length) { Events.emit('achievement', 'tour'); stopTour(); Events.emit('toast', 'Fim da visita guiada. Obrigado!'); return; }
    const r = T.list[T.i];
    Interact.goTo(r);
    Interact.markSeen(r);
    setTimeout(() => { if (G.tour === T) Hud.showCard(r.info, 'Visita guiada · ' + (T.i + 1) + ' de ' + T.list.length + ' · E próxima · N encerra'); }, 260);
    if (G.guide) speak(r);
  }
  function stopTour() { G.tour = null; stopSpeak(); Hud.hideCard(); }

  function update(dt) {
    const T = G.tour;
    if (!T) return;
    T.t += dt;
    const talking = window.speechSynthesis && speechSynthesis.speaking;
    if (T.t > 12 && !talking) nextStop();
  }

  function init() {
    scanEl = $('scan'); frameEl = $('scan-frame'); photoEl = $('photo-ui'); filterEl = $('photo-filter');
    $('scan-close').onclick = closeScan;
    addEventListener('keydown', (e) => { if (scanOpen() && (e.code === 'Escape' || e.code === 'KeyB')) closeScan(); });
    /* áudio-guia automático ao inspecionar (ligado em Ajustes) */
    Events.on('inspect', (r) => { if (r && G.guide) speak(r); else if (!r && !G.tour) stopSpeak(); });
  }

  return { init, update, openScan, closeScan, scanOpen, setPhoto, photoKey, savePhoto, speak, stopSpeak, toggleTour, nextStop };
})();
