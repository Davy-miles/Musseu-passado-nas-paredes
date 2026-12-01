/* =============================================================================
   audio-demo.js — página de teste do motor de áudio (tests/audio-demo.html)
   -----------------------------------------------------------------------------
   Cria um botão para cada chamada da API Sound, mantém Sound.update/setListener
   rodando a cada quadro com o ambiente escolhido nos controles e mede peças e
   efeitos com Sound._debugRender. Usada à mão e pelo teste automatizado.
   ========================================================================== */
(function () {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const logEl = $('log');
  function log(msg) {
    logEl.textContent = msg + '\n' + logEl.textContent.slice(0, 4000);
  }

  /* ambiente lido dos controles (objeto reaproveitado a cada quadro) */
  const env = { inside: false, fountainDist: 40, rain: 0, cloud: 0.2, day: 1, night: 0, reverb: 0.8 };
  const listener = { pos: { x: 0, y: 1.6, z: 0 }, fwd: { x: 0, y: 0, z: -1 } };
  const SPOT = { x: 3, y: 1.2, z: -4 };   // onde ficam os objetos "posicionais" da demonstração

  function button(parent, label, test, fn) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = label;
    b.dataset.test = test;
    b.addEventListener('click', () => {
      fn();
      log(label);
    });
    $(parent).appendChild(b);
    return b;
  }

  /* --- contexto e volume --- */
  $('btn-init').addEventListener('click', () => {
    const ok = Sound.init();
    log('Sound.init() → ' + ok);
  });
  $('volume').addEventListener('input', (e) => Sound.setVolume(+e.target.value));

  /* --- controles do ambiente --- */
  ['fountainDist', 'rain', 'cloud', 'day', 'night', 'reverb'].forEach((key) => {
    const input = $('env-' + key);
    const out = input.parentElement.querySelector('output');
    const sync = () => {
      env[key] = +input.value;
      out.textContent = input.value;
    };
    input.addEventListener('input', sync);
    sync();
  });
  $('env-inside').addEventListener('change', (e) => { env.inside = e.target.checked; });

  /* --- passos, interface e eventos --- */
  const SURFACES = ['marble', 'wood', 'parquet', 'stone', 'gravel', 'grass', 'carpet', 'terracotta'];
  SURFACES.forEach((s) => {
    button('steps', 'passo: ' + s, 'step-' + s, () => Sound.step(s, false));
    button('runs', 'correndo: ' + s, 'run-' + s, () => Sound.step(s, true));
    button('lands', 'pulo: ' + s, 'land-' + s, () => Sound.land(s));
  });
  ['click', 'open', 'close', 'page', 'success', 'error', 'stamp', 'achievement'].forEach((k) => {
    button('uis', k, 'ui-' + k, () => Sound.ui(k));
  });
  button('events', 'sino (3)', 'bell', () => Sound.bell(3));
  button('events', 'relógio: ' + new Date().getHours() + 'h', 'chime', () => Sound.clockChime(new Date().getHours(), SPOT));
  button('events', 'trovão', 'thunder', () => Sound.thunder());
  button('events', 'porta de bronze', 'door', () => Sound.door(SPOT));
  button('events', 'girar o globo', 'globe', () => Sound.globeSpin(SPOT));
  button('events', 'abrir baú', 'chest-open', () => Sound.chestLid(true, SPOT));
  button('events', 'fechar baú', 'chest-close', () => Sound.chestLid(false, SPOT));

  /* --- cravo --- */
  Sound.harpsichord.pieces.forEach((p) => {
    const row = document.createElement('div');
    row.className = 'piece';
    row.id = 'piece-' + p.id;
    $('harp').appendChild(row);
    button(row.id, '▶ ' + p.title, 'harp-play-' + p.id, () => {
      const d = Sound.harpsichord.play(p.id, { x: -2, y: 1, z: -3 });
      log('harpsichord.play(' + p.id + ') → ' + d.toFixed(1) + ' s');
    });
    button(row.id, '■ parar', 'harp-stop-' + p.id, () => Sound.harpsichord.stop());
    const info = document.createElement('span');
    info.textContent = p.composer + ' · ' + Math.floor(p.duration / 60) + ':' +
      String(Math.round(p.duration % 60)).padStart(2, '0');
    row.appendChild(info);
  });

  /* --- medições offline --- */
  const fmt = (v, d) => (typeof v === 'number' ? v.toFixed(d) : '—');
  async function measure(targets) {
    const rows = [];
    for (const [target, secs] of targets) {
      const r = await Sound._debugRender(target, secs);
      rows.push(r);
      const tr = document.createElement('tr');
      tr.innerHTML = '<td>' + target + '</td><td>' + fmt(r.rms, 4) + '</td><td>' + fmt(r.peak, 3) + '</td><td>' +
        r.nan + '</td><td>' + fmt(r.active, 2) + '</td><td>' + fmt(r.brightness, 0) + '</td><td>' +
        fmt(r.duration, 1) + '</td>';
      document.querySelector('#metrics tbody').appendChild(tr);
    }
    return rows;
  }
  const OFFLINE = [['minueto-sol', 8], ['minueto-sol-menor', 8]]
    .concat(SURFACES.map((s) => ['sfx:step:' + s, 0.8]))
    .concat([['sfx:ui:page', 0.8], ['sfx:door', 3.5], ['sfx:chime:2', 5]]);
  $('btn-offline').addEventListener('click', () => {
    measure(OFFLINE).then(() => log('medições concluídas'), (e) => log('erro: ' + e.message));
  });

  /* --- laço por quadro: ouvinte + ambiente --- */
  let last = performance.now();
  let angle = 0;
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if ($('env-orbit').checked) {
      angle += dt * 0.6;
      listener.fwd.x = Math.sin(angle);
      listener.fwd.z = -Math.cos(angle);
    }
    Sound.setListener(listener.pos, listener.fwd);
    Sound.update(dt, env);
    const st = $('state');
    const playing = Sound.harpsichord.isPlaying();
    st.textContent = !Sound.isReady() ? 'parado' : playing ? 'cravo tocando' : 'ativo';
    st.className = 'badge' + (Sound.isReady() ? ' on' : '');
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  /* acesso para o teste automatizado */
  window.demo = { env: env, listener: listener, measure: measure, OFFLINE: OFFLINE, SURFACES: SURFACES };
})();
