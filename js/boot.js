/* =============================================================================
   boot.js — carregador do museu
   -----------------------------------------------------------------------------
   Carrega, em ordem, as bibliotecas externas (three.js r147 e extensões) e
   depois os scripts do próprio museu. Usamos scripts "clássicos" (e não módulos
   ES) para que o museu funcione até abrindo o index.html direto do disco.

   • Cada biblioteca externa tem CDNs alternativos: se um falhar, tenta o próximo.
   • Se o three.js não carregar, mostra a tela de erro (#fatal).
   • A barra de progresso da tela inicial mostra o andamento.
   ========================================================================== */
(function () {
  'use strict';

  const THREE_VERSION = '0.147.0';
  const CDNS = [
    'https://cdn.jsdelivr.net/npm/three@' + THREE_VERSION + '/',
    'https://unpkg.com/three@' + THREE_VERSION + '/'
  ];

  /* bibliotecas externas: [caminho no pacote, obrigatória?] */
  const VENDOR = [
    ['build/three.min.js', true],
    ['examples/js/objects/Sky.js', false],
    ['examples/js/loaders/GLTFLoader.js', false],
    ['examples/js/utils/BufferGeometryUtils.js', false],
    ['examples/js/shaders/CopyShader.js', false],
    ['examples/js/shaders/LuminosityHighPassShader.js', false],
    ['examples/js/postprocessing/Pass.js', false],
    ['examples/js/postprocessing/UnrealBloomPass.js', false],
    ['examples/js/shaders/SMAAShader.js', false],
    ['examples/js/postprocessing/SMAAPass.js', false]
  ];

  /* scripts do museu, na ordem de dependência (ver README → Arquitetura) */
  const APP = [
    'js/core/util.js',
    'js/core/engine.js',
    'js/data/layout.js',
    'js/data/content.js',
    'js/data/artworks.js',
    'js/data/books.js',
    'js/world/materials.js',
    'js/world/geometry.js',
    'js/world/environment.js',
    'js/world/models.js',
    'js/render/reflections.js',
    'js/world/architecture.js',
    'js/world/gallery.js',
    'js/world/library.js',
    'js/world/decor.js',
    'js/world/garden.js',
    'js/world/weather.js',
    'js/render/lights.js',
    'js/render/post.js',
    'js/audio/audio.js',
    'js/player/input.js',
    'js/player/controller.js',
    'js/player/interaction.js',
    'js/ui/hud.js',
    'js/ui/reader.js',
    'js/ui/menu.js',
    'js/ui/modes.js',
    'js/main.js'
  ];

  const bar = document.getElementById('load-bar');
  const txt = document.getElementById('load-text');
  const total = VENDOR.length + APP.length;
  let done = 0;

  function progress(label) {
    done++;
    /* os scripts ocupam os primeiros 25% da barra; o resto é do mundo 3D */
    if (bar) bar.style.width = Math.round(done / total * 25) + '%';
    if (txt && label) txt.textContent = label;
  }

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = src;
      s.async = false;
      s.onload = resolve;
      s.onerror = () => { s.remove(); reject(new Error('falha ao carregar ' + src)); };
      document.head.appendChild(s);
    });
  }

  async function loadVendor(path) {
    for (const base of CDNS) {
      try { await loadScript(base + path); return true; } catch (e) { /* tenta o próximo CDN */ }
    }
    return false;
  }

  function fatal(msg) {
    const f = document.getElementById('fatal');
    const m = document.getElementById('fatal-msg');
    if (m) m.textContent = msg;
    if (f) f.hidden = false;
  }

  async function boot() {
    window.BOOT_WARNINGS = [];
    for (const [path, required] of VENDOR) {
      const ok = await loadVendor(path);
      progress('Motor 3D: ' + path.split('/').pop());
      if (!ok) {
        if (required) { fatal('O motor 3D (three.js) não pôde ser baixado.'); return; }
        window.BOOT_WARNINGS.push('extensão indisponível: ' + path);
      }
    }
    for (const src of APP) {
      try {
        await loadScript(src);
      } catch (e) {
        fatal('Arquivo do museu ausente ou com erro: ' + src);
        return;
      }
      progress('Preparando: ' + src.replace('js/', ''));
    }
  }

  boot();
})();
