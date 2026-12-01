/* =============================================================================
   reader.js — leitor de livros
   -----------------------------------------------------------------------------
   Abre ao interagir com uma vitrine/atril (Library.read) ou pela aba Biblioteca.
   Monta o livro a partir de BOOKS (esquema em js/data/books.js) e pagina com
   colunas CSS: o navegador quebra o texto em páginas do tamanho exato da tela,
   então o mesmo livro funciona no celular (1 página) e no computador (2).
   Teclas: ← → PageUp PageDown viram · Home/End · + − letra · S sumário ·
           ESC, TAB ou B fecham. Toque: deslizar; clique nas bordas vira.
   A página em que o visitante parou fica salva por livro.
   Exporta: Reader
   ========================================================================== */
'use strict';

const Reader = (() => {
  const GAP = 64;                 /* espaço entre colunas (= entre páginas) */
  let el, view, flow, pageLbl, toc, titleEl;
  let book = null, turn = 0, turns = 1, cols = 2;
  let size = clamp(+Store.get('readerSize', 1) || 1, .8, 1.5);

  /* ---------- texto puro → HTML (tudo escapado) ---------- */
  const lines = (arr) => arr.map((l) => (l === '' ? '<span class="rb-gap"></span>' : '<span class="rb-l">' + esc(l) + '</span>')).join('');
  const src = (b) => (b.source ? '<a class="rb-src" href="' + esc(b.source) + '" target="_blank" rel="noopener">fonte: Wikisource ↗</a>' : '');
  const lang = (b) => (b.lang ? ' lang="' + esc(b.lang) + '"' : '');

  function block(b) {
    switch (b.t) {
      case 'title': return '<div class="rb-cover"><h1>' + esc(b.title || book.title) + '</h1>' +
        (b.subtitle ? '<p class="rb-cover__sub">' + esc(b.subtitle) + '</p>' : '') +
        '<p class="rb-cover__author">' + esc(b.author || book.author) + '</p>' +
        (b.imprint ? '<p class="rb-cover__imprint">' + esc(b.imprint) + '</p>' : '') + '</div>';
      case 'h': return '<h3>' + esc(b.text) + '</h3>';
      case 'p': return '<p>' + esc(b.text) + '</p>';
      case 'poem': return '<div class="rb-poem"' + lang(b) + '>' + lines(b.lines || []) + src(b) + '</div>';
      case 'dialog': return '<div class="rb-dialog"' + lang(b) + '>' + (b.speeches || []).map((s) =>
        '<p class="rb-who">' + esc(s.who) + '</p><div class="rb-poem">' + lines(s.lines || []) + '</div>').join('') + src(b) + '</div>';
      case 'translation': return '<div class="rb-trans" lang="pt-BR"><small>Tradução livre</small>' +
        (b.lines ? lines(b.lines) : '<p>' + esc(b.text || '') + '</p>') + '</div>';
      case 'note': return '<aside class="rb-note">' + esc(b.text) + '</aside>';
      case 'quote': return '<blockquote' + lang(b) + '>' + esc(b.text) + (b.cite ? '<cite>— ' + esc(b.cite) + '</cite>' : '') + src(b) + '</blockquote>';
      case 'list': return '<ul>' + (b.items || []).map((i) => '<li>' + esc(i) + '</li>').join('') + '</ul>';
      default: return b.text ? '<p>' + esc(b.text) + '</p>' : '';
    }
  }

  /* perguntas do livro: a resposta aparece ao abrir cada uma */
  function quizHtml(q) {
    return '<section class="rb-sec" id="rb-s-quiz"><h2>Teste seus conhecimentos</h2>' + q.map((x, i) =>
      '<details class="rb-q"><summary>' + (i + 1) + '. ' + esc(x[0]) + '</summary><ol type="a">' +
      x[1].map((o, k) => '<li' + (k === x[2] ? ' class="is-right"' : '') + '>' + esc(o) + (k === x[2] ? ' ✓' : '') + '</li>').join('') +
      '</ol></details>').join('') + '</section>';
  }

  function build() {
    const secs = book.sections || [];
    flow.innerHTML = secs.map((s, i) => '<section class="rb-sec" id="rb-s-' + i + '">' +
      (s.title && i > 0 ? '<h2>' + esc(s.title) + '</h2>' : '') + (s.blocks || []).map(block).join('') + '</section>').join('') +
      (book.quiz && book.quiz.length ? quizHtml(book.quiz) : '') +
      '<p class="rb-end">❦</p>';
    toc.innerHTML = '<h3>Sumário</h3>' + secs.map((s, i) => '<button data-s="' + i + '">' + esc(s.title || ('Parte ' + (i + 1))) + '</button>').join('') +
      (book.quiz && book.quiz.length ? '<button data-s="quiz">Teste seus conhecimentos</button>' : '');
    toc.querySelectorAll('[data-s]').forEach((b) => { b.onclick = () => { jumpTo('rb-s-' + b.dataset.s); toc.hidden = true; }; });
    el.style.setProperty('--cover', (book.cover && book.cover.color) || '#5a1a22');
    el.style.setProperty('--accent', (book.cover && book.cover.accent) || '#c9a24a');
    titleEl.innerHTML = '<b>' + esc(book.title) + '</b> · ' + esc(book.author) + (book.year ? ' · ' + esc(book.year) : '');
  }

  /* ---------- paginação ---------- */
  function layout() {
    const ratio = turns > 1 ? turn / (turns - 1) : 0;
    cols = view.parentNode.clientWidth > 900 ? 2 : 1;
    el.classList.toggle('reader--single', cols === 1);   /* uma página: sem dobra central, coluna estreita */
    const w = view.clientWidth;
    const colW = (w - GAP * (cols - 1)) / cols;
    flow.style.fontSize = Math.round((cols > 1 ? 18 : 17) * size) + 'px';
    flow.style.columnWidth = colW + 'px';
    flow.style.columnGap = GAP + 'px';
    const nCols = Math.max(1, Math.round((flow.scrollWidth + GAP) / (colW + GAP)));
    turns = Math.max(1, Math.ceil(nCols / cols));
    go(Math.round(ratio * (turns - 1)), true);
  }
  function go(t, silent) {
    const prev = turn;
    turn = clamp(t, 0, turns - 1);
    flow.style.transform = 'translateX(' + (-turn * (view.clientWidth + GAP)) + 'px)';
    const a = turn * cols + 1, b = Math.min(a + cols - 1, turns * cols);
    pageLbl.textContent = (cols > 1 ? 'páginas ' + a + '–' + b : 'página ' + a) + ' de ' + turns * cols;
    el.querySelector('.reader__prev').disabled = turn === 0;
    el.querySelector('.reader__next').disabled = turn >= turns - 1;
    if (book) Store.set('rd_' + book.id, turns > 1 ? turn / (turns - 1) : 0);
    if (!silent && prev !== turn && typeof Sound !== 'undefined') Sound.ui('page');
  }
  function jumpTo(id) {
    const s = document.getElementById(id);
    if (s) go(Math.floor((s.offsetLeft + 2) / (view.clientWidth + GAP)));
  }
  function setSize(d) { size = clamp(size + d, .8, 1.5); Store.set('readerSize', size); layout(); }

  /* ---------- abrir / fechar ---------- */
  function open(b) {
    if (!b) return;
    if (G.insp) Interact.exitInspect(true);
    book = b;
    G.uiOpen = true;
    Input.exitLock();
    el.hidden = false;
    toc.hidden = true;
    build();
    turn = 0; turns = 1;
    /* espera as fontes e o layout antes de medir as páginas */
    const saved = +Store.get('rd_' + b.id, 0) || 0;
    const measure = () => { if (!book) return; layout(); go(Math.round(saved * (turns - 1)), true); };
    requestAnimationFrame(measure);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(measure);
    Events.emit('ui', true);
    if (typeof Sound !== 'undefined') Sound.ui('open');
  }
  function close() {
    if (!book) return;
    el.hidden = true;
    book = null;
    G.uiOpen = false;
    if (G.started && !G.touch) setTimeout(Input.requestLock, 40);
    Events.emit('ui', false);
    if (typeof Sound !== 'undefined') Sound.ui('close');
  }
  const isOpen = () => !!book;

  function init() {
    el = $('reader');
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    el.setAttribute('aria-label', 'Leitor de livros');
    el.innerHTML =
      '<div class="reader__book">' +
        '<header class="reader__bar"><span class="reader__title"></span><span class="reader__spacer"></span>' +
          '<button class="btn btn--ghost" data-a="toc" title="Sumário (S)">SUMÁRIO</button>' +
          '<button class="btn btn--ghost" data-a="smaller" title="Letra menor (−)">A−</button>' +
          '<button class="btn btn--ghost" data-a="bigger" title="Letra maior (+)">A+</button>' +
          '<button class="btn" data-a="close" title="Fechar (ESC)">FECHAR ✕</button></header>' +
        '<nav class="reader__toc scroll" hidden></nav>' +
        '<div class="reader__view"><div class="reader__flow"></div></div>' +
        '<footer class="reader__foot"><button class="btn btn--ghost reader__prev" data-a="prev" aria-label="Página anterior">‹ ANTERIOR</button>' +
          '<span class="reader__page" aria-live="polite"></span>' +
          '<button class="btn btn--ghost reader__next" data-a="next" aria-label="Próxima página">PRÓXIMA ›</button></footer>' +
      '</div>';
    view = el.querySelector('.reader__view');
    flow = el.querySelector('.reader__flow');
    pageLbl = el.querySelector('.reader__page');
    toc = el.querySelector('.reader__toc');
    titleEl = el.querySelector('.reader__title');
    const act = { prev: () => go(turn - 1), next: () => go(turn + 1), close, toc: () => { toc.hidden = !toc.hidden; }, smaller: () => setSize(-.1), bigger: () => setSize(.1) };
    el.querySelectorAll('[data-a]').forEach((b) => { b.onclick = (e) => { e.stopPropagation(); act[b.dataset.a](); }; });

    /* clique nas bordas da página vira (links e perguntas continuam clicáveis) */
    view.addEventListener('click', (e) => {
      if (e.target.closest('a, summary, details')) return;
      const r = view.getBoundingClientRect(), x = (e.clientX - r.left) / r.width;
      if (x < .25) go(turn - 1); else if (x > .75) go(turn + 1);
    });
    let sx = null;
    view.addEventListener('touchstart', (e) => { sx = e.touches[0].clientX; }, { passive: true });
    view.addEventListener('touchend', (e) => {
      if (sx === null) return;
      const dx = e.changedTouches[0].clientX - sx; sx = null;
      if (Math.abs(dx) > 45) go(turn + (dx < 0 ? 1 : -1));
    }, { passive: true });
    view.addEventListener('wheel', (e) => { e.preventDefault(); if (Math.abs(e.deltaY) > 4) go(turn + Math.sign(e.deltaY)); }, { passive: false });

    addEventListener('keydown', (e) => {
      if (!book) return;
      const k = e.code;
      if (k === 'Escape' || k === 'Tab' || k === 'KeyB') { e.preventDefault(); close(); }
      else if (k === 'ArrowRight' || k === 'PageDown' || k === 'Space' || k === 'KeyD') { e.preventDefault(); go(turn + 1); }
      else if (k === 'ArrowLeft' || k === 'PageUp' || k === 'KeyA') { e.preventDefault(); go(turn - 1); }
      else if (k === 'Home') go(0);
      else if (k === 'End') go(turns - 1);
      else if (k === 'Equal' || k === 'NumpadAdd') setSize(.1);
      else if (k === 'Minus' || k === 'NumpadSubtract') setSize(-.1);
      else if (k === 'KeyS') toc.hidden = !toc.hidden;
    });
    Hooks.resize.push(() => { if (book) layout(); });
  }

  return { init, open, close, isOpen };
})();
