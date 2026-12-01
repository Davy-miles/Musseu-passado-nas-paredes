/* =============================================================================
   menu.js — painel principal (Tab)
   -----------------------------------------------------------------------------
   Abas: Ajuda · Passaporte · Biblioteca · Quiz · Linha do tempo · Mapa ·
   Ajustes (inclui os efeitos "RTX") · Créditos. Navegável por teclado,
   mouse, toque e controle.
   Exporta: Menu
   ========================================================================== */
'use strict';

const Menu = (() => {
  let el, tab = 'help', quiz = null;
  const TABS = [['help', 'AJUDA'], ['journal', 'PASSAPORTE'], ['library', 'BIBLIOTECA'], ['quiz', 'QUIZ'], ['time', 'LINHA DO TEMPO'], ['map', 'MAPA'], ['set', 'AJUSTES'], ['cred', 'CRÉDITOS']];
  const K = (k) => '<span class="kbd">' + esc(k) + '</span>';
  /** troca [Tecla] por <span class="kbd"> */
  const keys = (s) => esc(s).replace(/\[([^\]]+)\]/g, (m, k) => K(k));
  const isOpen = () => !el.hidden;

  function open(t) {
    if (t) tab = t;
    if (G.insp) Interact.exitInspect(true);
    G.uiOpen = true;
    Input.exitLock();
    el.hidden = false;
    render();
    Events.emit('ui', true);
    if (typeof Sound !== 'undefined') Sound.ui('open');
  }
  function close() {
    el.hidden = true;
    G.uiOpen = false;
    if (G.started && !G.touch) setTimeout(Input.requestLock, 40);
    Events.emit('ui', false);
    if (typeof Sound !== 'undefined') Sound.ui('close');
  }
  function toggle(t) { if (isOpen() && (!t || t === tab)) close(); else open(t); }
  function switchTab(d) { const i = TABS.findIndex((x) => x[0] === tab); tab = TABS[(i + d + TABS.length) % TABS.length][0]; render(); }
  function focusMove(d) {
    const bs = [...el.querySelectorAll('.panel__body button, .panel__body a, .panel__body input')];
    if (!bs.length) return;
    let i = bs.indexOf(document.activeElement);
    i = i < 0 ? (d > 0 ? 0 : bs.length - 1) : (i + d + bs.length) % bs.length;
    bs[i].focus(); bs[i].scrollIntoView({ block: 'nearest' });
  }

  function render() {
    el.innerHTML = '<nav class="panel__tabs" role="tablist">' + TABS.map((t) => '<button role="tab" aria-selected="' + (t[0] === tab) + '" data-t="' + t[0] + '" class="' + (t[0] === tab ? 'is-active' : '') + '">' + t[1] + '</button>').join('') +
      '<span class="panel__spacer"></span><button class="panel__close" id="menu-close" aria-label="Fechar menu">FECHAR ✕</button></nav><div class="panel__body scroll" id="menu-body"></div>';
    el.querySelectorAll('[data-t]').forEach((b) => { b.onclick = () => { tab = b.dataset.t; render(); if (typeof Sound !== 'undefined') Sound.ui('click'); }; });
    $('menu-close').onclick = close;
    const B = $('menu-body');
    ({ help: tHelp, journal: tJournal, library: tLibrary, quiz: tQuiz, time: tTime, map: tMap, set: tSet, cred: tCred })[tab](B);
  }

  /* ---------- abas ---------- */
  function tHelp(B) {
    B.innerHTML = HELP.map(([title, rows]) => '<h3>' + esc(title) + '</h3><table class="table">' + rows.map((r) => '<tr><td>' + esc(r[0]) + '</td><td>' + keys(r[1]) + '</td></tr>').join('') + '</table>').join('') +
      '<p class="note">Dica: aproxime-se de uma obra até a mira virar um anel dourado. Nas vitrines e atris, ' + K('E') + ' abre o livro para leitura.</p>';
  }

  function tJournal(B) {
    const list = Interact.works(), n = list.filter((r) => r.seen).length;
    let h = '<h3>Passaporte do visitante</h3><div class="stat">' + n + ' de ' + list.length + ' obras inspecionadas · ' + Progress.S.books.size + ' livros abertos</div><div class="progress"><span style="width:' + (list.length ? n / list.length * 100 : 0) + '%"></span></div>';
    h += '<h3>Carimbos das salas</h3><div class="stamps">' + ROOMS.map((r) => '<div class="stamps__item' + (Progress.S.stamps.has(r.id) ? ' is-done' : '') + '"><span>' + esc(r.stamp) + '</span><small>' + esc(r.short) + '</small></div>').join('') + '</div>';
    h += '<h3>Conquistas</h3>' + Object.keys(ACHIEVEMENTS).map((k) => '<div class="item"><span class="' + (Progress.S.ach.has(k) ? 'ok' : 'no') + '">' + (Progress.S.ach.has(k) ? '●' : '○') + '</span><div class="item__t">' + esc(ACHIEVEMENTS[k][0]) + '<small>' + esc(ACHIEVEMENTS[k][1]) + '</small></div></div>').join('');
    h += '<h3>Obras</h3>' + ROOMS.map((room) => {
      const rs = list.filter((r) => r.room === room.id);
      if (!rs.length) return '';
      return '<h4>' + esc(room.name) + '</h4>' + rs.map((r) => '<div class="item"><span class="' + (r.seen ? 'ok' : 'no') + '">' + (r.seen ? '●' : '○') + '</span><div class="item__t">' + esc(r.info.t) + '<small>' + esc(r.info.a) + '</small></div><button class="btn" data-f="' + RECS_INDEX(r) + '" aria-label="Favoritar">' + (r.fav ? '★' : '☆') + '</button><button class="btn" data-g="' + RECS_INDEX(r) + '">IR</button></div>').join('');
    }).join('');
    const out = list.filter((r) => !r.room);
    if (out.length) h += '<h4>Esplanada</h4>' + out.map((r) => '<div class="item"><span class="' + (r.seen ? 'ok' : 'no') + '">' + (r.seen ? '●' : '○') + '</span><div class="item__t">' + esc(r.info.t) + '<small>' + esc(r.info.a) + '</small></div><button class="btn" data-g="' + RECS_INDEX(r) + '">IR</button></div>').join('');
    B.innerHTML = h;
    B.querySelectorAll('[data-f]').forEach((b) => { b.onclick = () => { Interact.toggleFav(Interact.all()[+b.dataset.f]); render(); }; });
    B.querySelectorAll('[data-g]').forEach((b) => { b.onclick = () => { close(); Interact.goTo(Interact.all()[+b.dataset.g]); }; });
  }
  const RECS_INDEX = (r) => Interact.all().indexOf(r);

  function tLibrary(B) {
    const list = Library.books();
    if (!list.length) { B.innerHTML = '<p>Nenhum livro disponível.</p>'; return; }
    B.innerHTML = '<h3>Biblioteca do museu</h3><p class="note">Textos originais em domínio público (Wikisource), com contexto, tradução livre e comentários. Use ' + K('←') + K('→') + ' para virar as páginas.</p>' +
      '<div class="books">' + list.map((b) => '<button class="book-card' + (Progress.S.books.has(b.id) ? ' is-read' : '') + '" data-book="' + esc(b.id) + '" style="--cover:' + esc((b.cover && b.cover.color) || '#5a1a22') + '">' +
        '<span class="book-card__spine"></span><span class="book-card__title">' + esc(b.title) + '</span><span class="book-card__author">' + esc(b.author) + '</span><span class="book-card__year">' + esc(b.year || '') + (b.genre ? ' · ' + esc(b.genre) : '') + '</span>' +
        (Progress.S.books.has(b.id) ? '<span class="book-card__read">lido ✓</span>' : '') + '</button>').join('') + '</div>';
    B.querySelectorAll('[data-book]').forEach((b) => { b.onclick = () => { close(); Library.read(b.dataset.book); }; });
  }

  function allQuestions() {
    const qs = QUIZ_BASE.slice();
    for (const b of Library.books()) for (const q of b.quiz || []) qs.push(q);
    return qs;
  }
  function tQuiz(B) {
    const QZ = allQuestions(), N = Math.min(15, QZ.length);
    if (!quiz || quiz.done) {
      B.innerHTML = '<h3>Quiz do Classicismo</h3><p>' + N + ' perguntas sorteadas entre ' + QZ.length + ' sobre as obras, os livros e a época. Melhor resultado: <b>' + Progress.S.quiz + '</b>.</p><button class="btn" id="quiz-go">COMEÇAR</button>';
      $('quiz-go').onclick = () => { quiz = { i: 0, ok: 0, order: QZ.map((_, i) => i).sort(() => Math.random() - .5).slice(0, N) }; render(); };
      return;
    }
    const q = QZ[quiz.order[quiz.i]];
    /* embaralha as alternativas mantendo o índice da correta */
    const opts = q[1].map((t, i) => ({ t, ok: i === q[2] })).sort(() => Math.random() - .5);
    B.innerHTML = '<h3>Pergunta ' + (quiz.i + 1) + ' de ' + N + '</h3><div class="quiz__q">' + esc(q[0]) + '</div>' + opts.map((o, i) => '<button class="quiz__opt" data-i="' + i + '">' + esc(o.t) + '</button>').join('');
    B.querySelectorAll('.quiz__opt').forEach((b) => {
      b.onclick = () => {
        if (quiz.lock) return;
        quiz.lock = true;
        const i = +b.dataset.i;
        B.querySelectorAll('.quiz__opt').forEach((x, k) => { if (opts[k].ok) x.classList.add('is-right'); });
        if (!opts[i].ok) b.classList.add('is-wrong'); else quiz.ok++;
        if (typeof Sound !== 'undefined') Sound.ui(opts[i].ok ? 'success' : 'error');
        setTimeout(() => {
          quiz.lock = false; quiz.i++;
          if (quiz.i >= N) {
            quiz.done = true;
            if (quiz.ok > Progress.S.quiz) { Progress.S.quiz = quiz.ok; Progress.save(); }
            if (quiz.ok >= 12) Progress.award('quiz');
            B.innerHTML = '<h3>Resultado</h3><div class="quiz__q">Você acertou ' + quiz.ok + ' de ' + N + '.</div><button class="btn" id="quiz-go">TENTAR DE NOVO</button>';
            $('quiz-go').onclick = () => { quiz = null; render(); };
          } else render();
        }, 1100);
      };
    });
  }

  function tTime(B) {
    B.innerHTML = '<h3>Do Renascimento ao Neoclassicismo</h3><div class="timeline">' + TIMELINE.map((t) => '<div><b>' + esc(t[0]) + '</b><br>' + esc(t[1]) + '</div>').join('') + '</div>';
  }

  function tMap(B) {
    B.innerHTML = '<h3>Ir para…</h3>' + PLACES.map((p, i) => '<div class="item"><div class="item__t">' + esc(p[0]) + '</div><button class="btn" data-p="' + i + '">IR</button></div>').join('') +
      '<h3>Escaneamentos 3D reais (Sketchfab)</h3>' + SCANS.map((s, i) => '<div class="item"><div class="item__t">' + esc(s.t) + '</div><button class="btn" data-s="' + i + '">ABRIR 3D</button></div>').join('') +
      '<h3>Link externo</h3><div class="item"><div class="item__t">Smithsonian 3D<small>abre em nova aba · busque por "Greek Slave" (Hiram Powers, escultura neoclássica)</small></div><a class="btn" target="_blank" rel="noopener" href="https://3d.si.edu/">ABRIR</a></div>';
    B.querySelectorAll('[data-p]').forEach((b) => { b.onclick = () => { const p = PLACES[+b.dataset.p]; close(); Player.teleport(p[1], p[2], p[3]); }; });
    B.querySelectorAll('[data-s]').forEach((b) => { b.onclick = () => Modes.openScan(SCANS[+b.dataset.s].uid, SCANS[+b.dataset.s].t); });
  }

  function tSet(B) {
    const R = (id, l, min, max, st, v, f) => '<div class="row"><label for="' + id + '">' + l + '</label><input type="range" id="' + id + '" min="' + min + '" max="' + max + '" step="' + st + '" value="' + v + '"><span id="' + id + '-v">' + f(v) + '</span></div>';
    const T = (id, l, on) => '<div class="row"><label>' + l + '</label><button class="btn' + (on ? ' is-active' : '') + '" id="' + id + '" aria-pressed="' + !!on + '">' + (on ? 'LIGADO' : 'DESLIGADO') + '</button></div>';
    const advanced = Q.post;
    B.innerHTML = '<h3>Qualidade gráfica</h3><div class="row"><label>Predefinição (recarrega)</label>' + Object.keys(QUALITY).map((q) => '<button class="btn' + (q === qualityName ? ' is-active' : '') + '" data-q="' + q + '">' + QUALITY[q].label.toUpperCase() + '</button>').join('') + '</div>' +
      '<h3>Iluminação avançada (estilo RTX)</h3>' +
      (advanced ? T('gfx-refl', 'Reflexos planares no piso', GFX.refl && Q.refl > 0) + T('gfx-ao', 'Oclusão de ambiente (sombras de contato)', GFX.ao && Q.ao) + T('gfx-bloom', 'Bloom (brilho das luzes)', GFX.bloom && Q.bloom) + T('gfx-vol', 'Feixes de luz e poeira', GFX.volumetric) + T('gfx-fx', 'Lente: vinheta, grão e aberração', GFX.fx)
        : '<p class="note">Na qualidade Baixa os efeitos avançados ficam desligados. Escolha Média, Alta ou Ultra.</p>') +
      (advanced && Q.refl === 0 ? '<p class="note">Os reflexos planares só existem nas qualidades Alta e Ultra; a oclusão de ambiente, também.</p>' : '') +
      '<h3>Imagem</h3>' + R('fov', 'Campo de visão', 50, 100, 1, G.fov, (v) => v + '°') + R('exp', 'Exposição manual', -2, 2, .1, G.exposure, (v) => (v > 0 ? '+' : '') + (+v).toFixed(1) + ' EV') +
      T('aex', 'Olho adaptativo (exposição automática)', G.autoExp) +
      R('lgt', 'Intensidade das luzes do museu', 0, 2, .1, Lights.S.k, (v) => Math.round(v * 100) + '%') +
      '<h3>Mundo</h3>' + R('hour', 'Hora do dia', 0, 23.9, .1, G.hour, fmtHour) + T('trun', 'Tempo correndo', G.timeRun) +
      '<div class="row"><label>Clima</label>' + [['clear', 'ABERTO'], ['cloud', 'NUBLADO'], ['rain', 'CHUVA']].map((w) => '<button class="btn' + (Weather.mode() === w[0] ? ' is-active' : '') + '" data-w="' + w[0] + '">' + w[1] + '</button>').join('') + '</div>' +
      '<h3>Controles e som</h3>' + R('sens', 'Sensibilidade do mouse', .3, 2.5, .1, G.sens, (v) => (+v).toFixed(1)) + T('inv', 'Inverter eixo vertical', G.invertY) + T('bob', 'Balanço da cabeça ao andar', G.headBob) +
      R('vol', 'Volume', 0, 1, .05, G.vol, (v) => Math.round(v * 100) + '%') + T('guide', 'Áudio-guia por voz', G.guide) +
      '<h3>Progresso</h3><div class="row"><label>Apagar obras vistas, livros, carimbos e conquistas</label><button class="btn" id="reset">APAGAR PROGRESSO</button></div>';
    B.querySelectorAll('[data-q]').forEach((b) => { b.onclick = () => { Store.set('q', b.dataset.q); location.reload(); }; });
    B.querySelectorAll('[data-w]').forEach((b) => { b.onclick = () => { Weather.set(b.dataset.w); render(); }; });
    const bind = (id, fn, fmt) => { const e = $(id); if (!e) return; e.oninput = () => { const v = +e.value; $(id + '-v').textContent = fmt(v); fn(v); }; };
    bind('fov', (v) => { G.fov = v; Store.set('fov', v); }, (v) => v + '°');
    bind('exp', (v) => { G.exposure = v; Store.set('exposure', v); }, (v) => (v > 0 ? '+' : '') + v.toFixed(1) + ' EV');
    bind('lgt', (v) => Lights.setK(v), (v) => Math.round(v * 100) + '%');
    bind('hour', (v) => { G.hour = v; Env.applyTime(); Store.set('hour', v); }, fmtHour);
    bind('sens', (v) => { G.sens = v; Store.set('sens', v); }, (v) => v.toFixed(1));
    bind('vol', (v) => { G.vol = v; Store.set('vol', v); if (typeof Sound !== 'undefined') Sound.setVolume(v); }, (v) => Math.round(v * 100) + '%');
    const tog = (id, fn) => { const e = $(id); if (e) e.onclick = () => { fn(); render(); }; };
    tog('gfx-refl', () => { GFX.refl = !GFX.refl; GFX.save(); });
    tog('gfx-ao', () => { GFX.ao = !GFX.ao; GFX.save(); });
    tog('gfx-bloom', () => { GFX.bloom = !GFX.bloom; GFX.save(); });
    tog('gfx-vol', () => { GFX.volumetric = !GFX.volumetric; GFX.save(); });
    tog('gfx-fx', () => { GFX.fx = !GFX.fx; GFX.save(); });
    tog('aex', () => { G.autoExp = !G.autoExp; Store.set('autoExp', G.autoExp); });
    tog('trun', () => { G.timeRun = !G.timeRun; Store.set('timeRun', G.timeRun); });
    tog('inv', () => { G.invertY = !G.invertY; Store.set('invertY', G.invertY); });
    tog('bob', () => { G.headBob = !G.headBob; Store.set('headBob', G.headBob); });
    tog('guide', () => { G.guide = !G.guide; Store.set('guide', G.guide); if (!G.guide) Modes.stopSpeak(); });
    $('reset').onclick = () => { if (confirm('Apagar obras vistas, favoritos, livros lidos, carimbos e conquistas?')) { Progress.reset(); location.reload(); } };
  }

  function tCred(B) {
    B.innerHTML = '<h3>Créditos e licenças</h3>' +
      '<p><b>Pinturas</b>: reproduções de obras em domínio público hospedadas no <b>Wikimedia Commons</b>, carregadas diretamente do acervo (a lista completa, com links e licenças, está em <i>docs/CREDITOS.md</i>). As obras aparecem no tamanho real indicado pelos museus.</p>' +
      '<p><b>Texturas e modelos 3D</b> (mármores, pisos, tecidos, bustos, lustre, console, espelho, relógio, postes, cavalo, leão, candeeiro): <b>Poly Haven</b>, licença CC0.</p>' +
      '<p><b>Textos dos livros</b>: edições em domínio público do <b>Wikisource</b>; contexto, traduções livres e comentários escritos para este projeto.</p>' +
      '<p><b>Escaneamentos 3D</b>: Sketchfab (cada autor e licença aparecem no visualizador). <b>Música</b>: Minuetos BWV Anh. 114 e 115 (Christian Petzold), sintetizados no navegador.</p>' +
      '<p><b>Programação</b>: three.js r147 (MIT). Fontes: Cinzel, Cormorant Garamond e IM Fell English (Google Fonts, OFL).</p>' +
      '<p class="note">Os bustos dos escritores usam um modelo genérico de busto romano e não representam o rosto real dos autores; os retratos pintados, sim. Confira datas e atribuições antes de usar em trabalhos acadêmicos.</p>';
  }

  function init() {
    el = $('menu');
    Events.on('key', (e) => {
      if (!isOpen()) return;
      if (e.code === 'Escape' || e.code === 'Tab') close();
    });
  }

  return { init, open, close, toggle, isOpen, switchTab, focusMove, render };
})();
