/* =============================================================================
   weather.js — clima: céu aberto, nublado e chuva (piso molhado, relâmpagos)
   Exporta: Weather
   ========================================================================== */
'use strict';

const Weather = (() => {
  const W = { mode: 'clear', rain: 0, target: 0, cloud: .2, flash: 0, thunderT: 12 };
  let lines = null, P = null, S = null, n = 0;

  function build() {
    n = Math.round(2200 * (Q.trees > .5 ? 1 : .4));
    P = new Float32Array(n * 6); S = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { S[i * 3] = (Math.random() - .5) * 44; S[i * 3 + 1] = Math.random() * 26; S[i * 3 + 2] = (Math.random() - .5) * 44; }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(P, 3));
    lines = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0xbfd0e0, transparent: true, opacity: .35, depthWrite: false, fog: false }));
    lines.frustumCulled = false; lines.visible = false; lines.layers.set(LAYER.NO_REFLECT);
    scene.add(lines);
    set(Store.get('weather', 'clear'), true);
  }

  /** muda o clima: 'clear' | 'cloud' | 'rain' */
  function set(mode, instant) {
    W.mode = ['clear', 'cloud', 'rain'].includes(mode) ? mode : 'clear';
    W.target = W.mode === 'rain' ? 1 : 0;
    W.cloud = W.mode === 'clear' ? .2 : W.mode === 'cloud' ? .7 : 1;
    if (instant) W.rain = W.target;
    Store.set('weather', W.mode);
    Events.emit('weather', W.mode);
  }
  function cycle() {
    const o = ['clear', 'cloud', 'rain'];
    set(o[(o.indexOf(W.mode) + 1) % 3]);
    return { clear: 'Céu aberto', cloud: 'Nublado', rain: 'Chuva' }[W.mode];
  }

  function update(dt) {
    W.rain += (W.target - W.rain) * Math.min(1, dt * .35);
    const r = W.rain, cl = W.cloud, up = Env.S.up;
    const dim = 1 - .55 * (cl - .2) / .8 - .3 * r;
    Env.sun.intensity = 3.4 * smooth(-.01, .2, up) * Math.max(.12, dim);
    Env.hemi.intensity = (lerp(.07, .5, Env.S.day) * (1 + .35 * r) + W.flash * 5) * (G.inside ? .35 : 1);
    scene.fog.density = lerp(.0045, .0028, Env.S.day) * (1 + 1.8 * r + .5 * (cl - .2)) * (G.inside ? .3 : 1);
    Env.clouds.material.opacity = .55 + .45 * cl;
    W.flash *= Math.exp(-dt * 7);
    Mats.WET.value += (r - Mats.WET.value) * Math.min(1, dt * .3);
    /* chuva: linhas que caem em volta do visitante */
    lines.visible = r > .03 && !G.inside;
    if (lines.visible) {
      lines.material.opacity = .12 + .28 * r;
      const cx = camera.position.x, cy = camera.position.y, cz = camera.position.z;
      for (let i = 0; i < n; i++) {
        S[i * 3 + 1] -= dt * (18 + S[i * 3] % 3); S[i * 3] -= dt * 2.2;
        if (S[i * 3 + 1] < -2) { S[i * 3 + 1] = 24; S[i * 3] = (Math.random() - .5) * 44; S[i * 3 + 2] = (Math.random() - .5) * 44; }
        const x = cx + S[i * 3], y = cy + S[i * 3 + 1] - 2, z = cz + S[i * 3 + 2];
        P[i * 6] = x; P[i * 6 + 1] = y; P[i * 6 + 2] = z; P[i * 6 + 3] = x + .04; P[i * 6 + 4] = y + .55; P[i * 6 + 5] = z;
      }
      lines.geometry.attributes.position.needsUpdate = true;
    }
    /* relâmpagos e trovões */
    if (r > .5) {
      W.thunderT -= dt;
      if (W.thunderT < 0) {
        W.thunderT = 10 + Math.random() * 25;
        W.flash = 1;
        setTimeout(() => { if (typeof Sound !== 'undefined') Sound.thunder(); }, 400 + Math.random() * 1500);
      }
    }
  }

  return { build, set, cycle, update, W, cloudiness: () => W.cloud * .8 + W.rain * .2, mode: () => W.mode };
})();
