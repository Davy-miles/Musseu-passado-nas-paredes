/* =============================================================================
   audio.js — motor de áudio procedural do museu
   -----------------------------------------------------------------------------
   Todo o som de "Passado nas Paredes" é sintetizado em tempo real com a Web
   Audio API: não há nenhum arquivo de áudio. Script clássico (sem módulos ES)
   para funcionar também abrindo o index.html direto do disco (file://).

   Antes de Sound.init() — ou num navegador sem Web Audio — todas as funções
   são no-ops seguros e nenhuma lança exceção.

   API
     Sound.init()                         cria/retoma o AudioContext (num gesto do usuário)
     Sound.setVolume(v)                   volume mestre 0..1 (suavizado)
     Sound.setListener(pos, fwd)          posição {x,y,z} e direção unitária da câmera (m, y para cima)
     Sound.update(dt, env)                a cada quadro; env = { inside, fountainDist, rain, cloud,
                                          day, night, reverb }
     Sound.step(superfície, correndo)     'marble'|'wood'|'parquet'|'stone'|'gravel'|'grass'|
                                          'carpet'|'terracotta'
     Sound.land(superfície)               aterrissagem depois de um pulo
     Sound.ui(tipo)                       'click'|'open'|'close'|'page'|'success'|'error'|'stamp'|
                                          'achievement'
     Sound.bell(n)                        sino distante da igreja (n badaladas)
     Sound.clockChime(hora, pos)          relógio de pêndulo batendo as horas (posicional)
     Sound.thunder()                      trovão
     Sound.door(pos)                      porta pesada de bronze (posicional)
     Sound.globeSpin(pos)                 globo terrestre girando (posicional)
     Sound.chestLid(abrir, pos)           tampa de baú de madeira (posicional)
     Sound.harpsichord.pieces             [{ id, title, composer, duration }]
     Sound.harpsichord.play(id, pos)      toca a peça no cravo; retorna a duração em segundos
     Sound.harpsichord.stop() / .isPlaying()
     Sound.isReady()                      true depois de um init() bem-sucedido
     Sound._debugRender(alvo, segundos)   (testes) renderização offline → Promise<métricas>
     Sound._debugLevel() / _debugScore(id) (testes) nível RMS da saída / notas da partitura

   Grafo de sinal
     eventos ──┬──> [panner HRTF | pan estéreo] ──> master ──> limitador ──> saída
               └──> envio ──> reverbIn ──> passa-altas ──> pré-atraso ──> convolver ──> wet ──> master
     ambiência externa ──> outBus ──> passa-baixas (abafa quando se está dentro) ──> master
     ambiência interna ──> inBus ──> master
   ========================================================================== */
const Sound = (() => {
  'use strict';

  /* ---------------------------------------------------------------------------
     1. Utilidades
     ------------------------------------------------------------------------- */
  const TAU = Math.PI * 2;
  const W = typeof window !== 'undefined' ? window : null;
  const AC = W ? (W.AudioContext || W.webkitAudioContext || null) : null;
  const OAC = W ? (W.OfflineAudioContext || W.webkitOfflineAudioContext || null) : null;

  const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
  const rnd = (lo, hi) => lo + Math.random() * (hi - lo);
  const num = (v, fallback) => (typeof v === 'number' && isFinite(v) ? v : fallback);
  const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
  /* smoothstep: 0 em e0, 1 em e1 (funciona também com e0 > e1) */
  const smooth = (e0, e1, x) => {
    const t = clamp((x - e0) / (e1 - e0), 0, 1);
    return t * t * (3 - 2 * t);
  };

  /* Envolve uma função pública: qualquer erro vira um aviso único no console. */
  const warned = {};
  function guard(name, fn, fallback) {
    return function guarded() {
      try {
        return fn.apply(this, arguments);
      } catch (err) {
        if (!warned[name] && W && W.console) {
          warned[name] = true;
          W.console.warn('[Sound] falha em ' + name + ':', err);
        }
        return fallback;
      }
    };
  }

  function disconnectAll(nodes) {
    for (let i = 0; i < nodes.length; i++) {
      try { nodes[i].disconnect(); } catch (e) { /* já desconectado */ }
    }
  }

  /* ---------------------------------------------------------------------------
     2. Estado
     ------------------------------------------------------------------------- */
  let ctx = null;            // AudioContext (ou OfflineAudioContext durante _debugRender)
  let ready = false;
  let volume = 0.8;
  let master = null;         // ganho mestre (volume do jogador)
  let post = null;           // saída do limitador
  let reverbIn = null;       // soma dos envios de reverberação
  let wet = null;            // retorno da reverberação
  let outBus = null;         // ambiência externa (passa pelo filtro de abafamento)
  let outLP = null;
  let inBus = null;          // ambiência interna
  let irBuffer = null;       // resposta ao impulso sintética
  let meter = null;          // analisador criado sob demanda (_debugLevel)
  let meterData = null;

  const buf = { mono: null, white: null, pink: null, brown: null, drops: null };
  const amb = {};            // camadas de ambiência: { p: AudioParam, v: alvo atual, tau }
  const ctl = {};            // parâmetros globais suavizados (reverberação, abafamento)
  /* ouvinte: posição, frente e vetor "direita" (para montar o vetor "cima" sem degenerar) */
  const L = { x: 0, y: 1.6, z: 0, fx: 0, fy: 0, fz: -1, rx: 1, rz: 0 };
  const T = { bird: 4, owl: 40, drip: 0, lastStep: -1, foot: 1 };
  const EMPTY_ENV = Object.freeze({});

  /* ---------------------------------------------------------------------------
     3. Inicialização: contexto, barramentos, ruídos e reverberação
     ------------------------------------------------------------------------- */
  function init() {
    if (!AC) return false;
    if (ctx) {
      resume();
      return ready;
    }
    try {
      try {
        ctx = new AC({ latencyHint: 'interactive' });
      } catch (e) {
        ctx = new AC();
      }
      buildGraph();
      buildBuffers();
      buildAmbience();
      ready = true;
    } catch (err) {
      ready = false;
      const c = ctx;
      ctx = null;
      try { if (c && c.close) c.close(); } catch (e) { /* ignora */ }
      throw err;
    }
    unlock();
    resume();
    prerenderHarpsichord();
    return true;
  }

  function resume() {
    if (ctx && ctx.state !== 'running' && ctx.state !== 'closed' && ctx.resume) {
      const p = ctx.resume();
      if (p && p.catch) p.catch(() => {});
    }
  }

  /* iOS antigo só libera o áudio depois de tocar algo dentro do gesto do usuário */
  function unlock() {
    const s = ctx.createBufferSource();
    s.buffer = ctx.createBuffer(1, 1, ctx.sampleRate);
    s.connect(ctx.destination);
    s.onended = () => { try { s.disconnect(); } catch (e) { /* ignora */ } };
    s.start(0);
  }

  function buildGraph() {
    master = ctx.createGain();
    master.gain.value = volume * volume;
    /* limitador: só segura picos (vários eventos somados), não "bombeia" a mixagem */
    const lim = ctx.createDynamicsCompressor();
    lim.threshold.value = -3;
    lim.knee.value = 3;
    lim.ratio.value = 14;
    lim.attack.value = 0.002;
    lim.release.value = 0.2;
    master.connect(lim);
    lim.connect(ctx.destination);
    post = lim;

    irBuffer = impulseResponse(ctx, 2.6);
    reverbIn = ctx.createGain();
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 150;            // reverberação sem embolar os graves
    const pre = ctx.createDelay(0.2);
    pre.delayTime.value = 0.016;         // pré-atraso: separa o som direto da sala
    const conv = ctx.createConvolver();
    conv.buffer = irBuffer;
    wet = ctx.createGain();
    wet.gain.value = 0.3;
    reverbIn.connect(hp);
    hp.connect(pre);
    pre.connect(conv);
    conv.connect(wet);
    wet.connect(master);

    outLP = ctx.createBiquadFilter();
    outLP.type = 'lowpass';
    outLP.frequency.value = 18000;
    outLP.Q.value = 0.5;
    outBus = ctx.createGain();
    outBus.connect(outLP);
    outLP.connect(master);
    inBus = ctx.createGain();
    inBus.connect(master);

    ctl.wet = { p: wet.gain, v: 0.3, tau: 0.5 };
    ctl.cut = { p: outLP.frequency, v: 18000, tau: 0.3 };
  }

  function buildBuffers() {
    buf.mono = noiseBuffer(ctx, 2, 1, 'white');
    buf.white = noiseBuffer(ctx, 3, 2, 'white');
    buf.pink = noiseBuffer(ctx, 5, 2, 'pink');
    buf.brown = noiseBuffer(ctx, 5, 2, 'brown');
    buf.drops = dropsBuffer(ctx, 4);
  }

  /* Ruído branco, rosa ou marrom, pronto para tocar em loop sem emenda audível. */
  function noiseBuffer(c, seconds, channels, color) {
    const sr = c.sampleRate;
    const len = Math.floor(sr * seconds);
    const fade = Math.floor(sr * 0.05);
    const out = c.createBuffer(channels, len, sr);
    const tmp = new Float32Array(len + fade);
    for (let ch = 0; ch < channels; ch++) {
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0, last = 0;
      for (let i = 0; i < tmp.length; i++) {
        const w = Math.random() * 2 - 1;
        if (color === 'pink') {
          /* filtro de Paul Kellet: soma de polos que aproxima -3 dB/oitava */
          b0 = 0.99886 * b0 + w * 0.0555179;
          b1 = 0.99332 * b1 + w * 0.0750759;
          b2 = 0.969 * b2 + w * 0.153852;
          b3 = 0.8665 * b3 + w * 0.3104856;
          b4 = 0.55 * b4 + w * 0.5329522;
          b5 = -0.7616 * b5 - w * 0.016898;
          tmp[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11;
          b6 = w * 0.115926;
        } else if (color === 'brown') {
          last = (last + 0.02 * w) / 1.02;   // integrador com fuga: -6 dB/oitava sem deriva
          tmp[i] = last * 3.5;
        } else {
          tmp[i] = w;
        }
      }
      /* emenda: o trecho que "passaria do fim" é misturado ao começo (potência constante) */
      const d = out.getChannelData(ch);
      d.set(tmp.subarray(0, len));
      for (let i = 0; i < fade; i++) {
        const x = i / fade;
        d[i] = tmp[i] * Math.sqrt(x) + tmp[len + i] * Math.sqrt(1 - x);
      }
    }
    return out;
  }

  /* Textura de "gotas": milhares de microimpactos (chuva, respingos do chafariz, folhas). */
  function dropsBuffer(c, seconds) {
    const sr = c.sampleRate;
    const len = Math.floor(sr * seconds);
    const out = c.createBuffer(2, len, sr);
    for (let ch = 0; ch < 2; ch++) {
      const d = out.getChannelData(ch);
      const count = Math.floor(seconds * 900);
      for (let k = 0; k < count; k++) {
        /* cada gota é um ressonador amortecido excitado por impulso (2 multiplicações/amostra) */
        const f = rnd(1400, 7500);
        const tau = rnd(0.0005, 0.0022) * sr;
        const r = Math.exp(-1 / tau);
        const c1 = 2 * r * Math.cos(TAU * f / sr);
        const c2 = r * r;
        const n = Math.ceil(tau * 5);
        let y1 = Math.pow(Math.random(), 2.5) * (Math.random() < 0.5 ? -1 : 1);
        let y2 = 0;
        let j = (Math.random() * len) | 0;
        for (let i = 0; i < n; i++) {
          d[j] += y1;
          const y = c1 * y1 - c2 * y2;
          y2 = y1;
          y1 = y;
          if (++j === len) j = 0;          // dá a volta: o loop fica sem emenda
        }
      }
      let peak = 1e-9;
      for (let i = 0; i < len; i++) peak = Math.max(peak, Math.abs(d[i]));
      const g = 0.9 / peak;
      for (let i = 0; i < len; i++) d[i] *= g;
    }
    return out;
  }

  /* Resposta ao impulso de um salão de pedra: reflexões iniciais discretas + cauda difusa
     que escurece com o tempo (os agudos são absorvidos antes dos graves). */
  function impulseResponse(c, seconds) {
    const sr = c.sampleRate;
    const len = Math.floor(sr * seconds);
    const ir = c.createBuffer(2, len, sr);
    const start = Math.floor(0.01 * sr);
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch);
      for (let k = 0; k < 16; k++) {
        const t = rnd(0.006, 0.09);
        d[Math.floor(t * sr)] += (Math.random() < 0.5 ? -1 : 1) * (1.1 - t * 8) * rnd(0.35, 0.8);
      }
      let lp = 0;
      for (let i = start; i < len; i++) {
        const t = (i - start) / sr;
        const env = Math.exp(-6.9 * t / seconds) * Math.min(1, t / 0.05);   // -60 dB no fim
        const a = 0.7 * Math.exp(-t * 1.7) + 0.08;                          // passa-baixas que fecha
        lp += a * ((Math.random() * 2 - 1) - lp);
        d[i] += lp * env * 0.6;
      }
    }
    return ir;
  }

  /* ---------------------------------------------------------------------------
     4. Posicionamento 3D (ouvinte e panners HRTF)
     ------------------------------------------------------------------------- */
  function setListener(pos, fwd) {
    if (pos) {
      L.x = num(pos.x, L.x);
      L.y = num(pos.y, L.y);
      L.z = num(pos.z, L.z);
    }
    if (fwd) {
      const fx = num(fwd.x, 0), fy = num(fwd.y, 0), fz = num(fwd.z, 0);
      const len = Math.sqrt(fx * fx + fy * fy + fz * fz);
      if (len > 1e-6) {
        L.fx = fx / len;
        L.fy = fy / len;
        L.fz = fz / len;
      }
    }
    if (!ready) return;
    /* direita = frente × (0,1,0); cima = direita × frente. Olhando reto para cima/baixo,
       mantém a última "direita" válida para o HRTF não inverter os lados. */
    let rx = -L.fz, rz = L.fx;
    const rl = Math.sqrt(rx * rx + rz * rz);
    if (rl > 1e-4) {
      rx /= rl;
      rz /= rl;
      L.rx = rx;
      L.rz = rz;
    } else {
      rx = L.rx;
      rz = L.rz;
    }
    const ux = -rz * L.fy, uy = rz * L.fx - rx * L.fz, uz = rx * L.fy;
    const l = ctx.listener;
    if (l.positionX) {
      l.positionX.value = L.x;
      l.positionY.value = L.y;
      l.positionZ.value = L.z;
      l.forwardX.value = L.fx;
      l.forwardY.value = L.fy;
      l.forwardZ.value = L.fz;
      l.upX.value = ux;
      l.upY.value = uy;
      l.upZ.value = uz;
    } else if (l.setPosition) {
      l.setPosition(L.x, L.y, L.z);
      l.setOrientation(L.fx, L.fy, L.fz, ux, uy, uz);
    }
  }

  function makePanner(pos) {
    const p = ctx.createPanner();
    p.panningModel = 'HRTF';
    p.distanceModel = 'inverse';
    p.refDistance = 2;
    p.rolloffFactor = 1.1;
    p.maxDistance = 10000;
    const x = num(pos.x, L.x), y = num(pos.y, L.y), z = num(pos.z, L.z);
    if (p.positionX) {
      p.positionX.value = x;
      p.positionY.value = y;
      p.positionZ.value = z;
    } else {
      p.setPosition(x, y, z);
    }
    return p;
  }

  function distanceTo(pos) {
    const dx = num(pos.x, L.x) - L.x, dy = num(pos.y, L.y) - L.y, dz = num(pos.z, L.z) - L.z;
    return Math.sqrt(dx * dx + dy * dy + dz * dz);
  }

  /* ---------------------------------------------------------------------------
     5. Blocos de construção dos eventos sonoros
     Cada evento guarda seus nós e os desconecta quando a última fonte termina.
     ------------------------------------------------------------------------- */
  function newEv() {
    return { nodes: [], last: null, end: 0 };
  }

  function stopAt(ev, src, tEnd) {
    src.stop(tEnd);
    if (tEnd >= ev.end) {
      ev.end = tEnd;
      ev.last = src;
    }
  }

  function finish(ev) {
    const nodes = ev.nodes;
    if (ev.last) ev.last.onended = () => disconnectAll(nodes);
  }

  function gainNode(ev, v) {
    const g = ctx.createGain();
    g.gain.value = v;
    ev.nodes.push(g);
    return g;
  }

  function biquad(ev, type, f, q) {
    const b = ctx.createBiquadFilter();
    b.type = type;
    b.frequency.value = f;
    b.Q.value = q == null ? 0.7071 : q;
    ev.nodes.push(b);
    return b;
  }

  function oscNode(ev, type, f, t) {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.value = f;
    o.start(t);
    ev.nodes.push(o);
    return o;
  }

  /* Trecho de ruído começando num ponto aleatório do buffer (cada evento soa diferente). */
  function noiseNode(ev, t, dur, rate, buffer) {
    const b = buffer || buf.mono;
    const s = ctx.createBufferSource();
    s.buffer = b;
    const r = rate || 1;
    if (r !== 1) s.playbackRate.value = r;
    if (dur * r >= b.duration - 0.01) {
      s.loop = true;
      s.start(t, Math.random() * b.duration);
    } else {
      s.start(t, Math.random() * (b.duration - dur * r));
    }
    ev.nodes.push(s);
    stopAt(ev, s, t + dur);
    return s;
  }

  /* ataque linear curto + decaimento exponencial (constante de tempo tau) */
  function envelope(param, t, peak, att, tau) {
    param.setValueAtTime(0, t);
    param.linearRampToValueAtTime(peak, t + att);
    param.setTargetAtTime(0, t + att, tau);
  }

  function tone(ev, out, t, f, type, level, att, tau) {
    const o = oscNode(ev, type, f, t);
    const g = gainNode(ev, 0);
    envelope(g.gain, t, level, att, tau);
    o.connect(g);
    g.connect(out);
    stopAt(ev, o, t + att + tau * 7 + 0.01);
    return o;
  }

  function burst(ev, out, t, type, f, q, level, tau, att) {
    const a = att || 0.001;
    const s = noiseNode(ev, t, a + tau * 7 + 0.01);
    const b = biquad(ev, type, f, q);
    const g = gainNode(ev, 0);
    envelope(g.gain, t, level, a, tau);
    s.connect(b);
    b.connect(g);
    g.connect(out);
    return b;
  }

  /* "Baque": senoide grave com queda rápida de afinação (o peso do corpo/objeto). */
  function thump(ev, out, t, f, tau, level) {
    const o = oscNode(ev, 'sine', f, t);
    o.frequency.setValueAtTime(f, t);
    o.frequency.exponentialRampToValueAtTime(f * 0.5, t + tau * 3 + 0.005);
    const g = gainNode(ev, 0);
    envelope(g.gain, t, level, 0.0025, tau);
    o.connect(g);
    g.connect(out);
    stopAt(ev, o, t + tau * 8 + 0.02);
  }

  /* Rangido por atrito "agarra-solta": dente-de-serra grave de frequência irregular
     passando por ressonâncias (formantes) do material. */
  function creak(ev, out, t, dur, fLo, fHi, formants, qs, level) {
    const o = oscNode(ev, 'sawtooth', fLo, t);
    const n = Math.max(8, Math.round(dur * 30));
    const fc = new Float32Array(n);
    const ac = new Float32Array(n);
    let f = rnd(fLo, fHi);
    for (let i = 0; i < n; i++) {
      f += (rnd(fLo, fHi) - f) * 0.35;
      fc[i] = f * rnd(0.93, 1.07);
      const x = i / (n - 1);
      ac[i] = level * Math.sin(Math.PI * Math.min(1, x * 1.08)) * rnd(0.5, 1);
    }
    ac[n - 1] = 0;
    o.frequency.setValueCurveAtTime(fc, t, dur);
    const g = gainNode(ev, 0);
    g.gain.setValueCurveAtTime(ac, t, dur);
    for (let i = 0; i < formants.length; i++) {
      const b = biquad(ev, 'bandpass', formants[i], qs[i]);
      o.connect(b);
      b.connect(g);
    }
    g.connect(out);
    stopAt(ev, o, t + dur + 0.02);
  }

  /* Saída do evento: posicional (HRTF), com leve pan estéreo, ou central; mais envio
     para a reverberação (menor quanto mais longe estiver a fonte). */
  function route(ev, node, pos, wetAmt, bus, pan) {
    let last = node;
    let w = wetAmt || 0;
    if (pos) {
      const p = makePanner(pos);
      ev.nodes.push(p);
      node.connect(p);
      last = p;
      w *= 1 / (1 + Math.max(0, distanceTo(pos) - 2) / 14);
    } else if (pan && ctx.createStereoPanner) {
      const sp = ctx.createStereoPanner();
      sp.pan.value = clamp(pan, -1, 1);
      ev.nodes.push(sp);
      node.connect(sp);
      last = sp;
    }
    last.connect(bus || master);
    if (w > 0.001) {
      const g = gainNode(ev, w);
      node.connect(g);
      g.connect(reverbIn);
    }
  }

  /* ---------------------------------------------------------------------------
     6. Ambiência contínua (camadas em loop cruzadas pelo ambiente a cada quadro)
     ------------------------------------------------------------------------- */
  function loopSource(buffer, rate) {
    const s = ctx.createBufferSource();
    s.buffer = buffer;
    s.loop = true;
    if (rate) s.playbackRate.value = rate;
    s.start(0, Math.random() * buffer.duration);
    return s;
  }

  function filter(type, f, q) {
    const b = ctx.createBiquadFilter();
    b.type = type;
    b.frequency.value = f;
    b.Q.value = q == null ? 0.7071 : q;
    return b;
  }

  function lfo(f, type) {
    const o = ctx.createOscillator();
    o.type = type || 'sine';
    o.frequency.value = f;
    o.start();
    return o;
  }

  /* modulação: src × profundidade somado ao valor do parâmetro */
  function mod(src, depth, param) {
    const g = ctx.createGain();
    g.gain.value = depth;
    src.connect(g);
    g.connect(param);
  }

  function gainOf(v) {
    const g = ctx.createGain();
    g.gain.value = v;
    return g;
  }

  function layer(input, dest, tau) {
    const g = ctx.createGain();
    g.gain.value = 0;
    input.connect(g);
    g.connect(dest);
    return { p: g.gain, v: 0, tau: tau };
  }

  /* Trem de pulsos sem componente DC (série de Fourier): somado a um ganho = duty,
     oscila entre 0 e 1 — usado como modulação de amplitude dos grilos. */
  function pulseWave(duty) {
    const n = 24;
    const re = new Float32Array(n), im = new Float32Array(n);
    for (let k = 1; k < n; k++) re[k] = (2 / (k * Math.PI)) * Math.sin(k * Math.PI * duty);
    return ctx.createPeriodicWave(re, im, { disableNormalization: true });
  }

  function amOsc(rate, duty, target) {
    const o = ctx.createOscillator();
    let base = duty, depth = 1;
    try {
      o.setPeriodicWave(pulseWave(duty));
    } catch (e) {
      o.type = 'square';                     // navegador sem disableNormalization: 0,5 ± 0,5
      base = 0.5;
      depth = 0.5;
    }
    o.frequency.value = rate;
    target.gain.value = base;
    mod(o, depth, target.gain);
    o.start();
  }

  /* Grilo: portadora aguda × pulsos rápidos (~30 Hz) × trinados lentos (~1,5 Hz). */
  function cricket(f, pulseHz, chirpHz, duty, pan, dest) {
    const car = ctx.createOscillator();
    car.frequency.value = f;
    const a1 = ctx.createGain(), a2 = ctx.createGain();
    amOsc(pulseHz, 0.45, a1);
    amOsc(chirpHz, duty, a2);
    car.connect(a1);
    a1.connect(a2);
    let last = a2;
    if (ctx.createStereoPanner) {
      const sp = ctx.createStereoPanner();
      sp.pan.value = pan;
      a2.connect(sp);
      last = sp;
    }
    last.connect(dest);
    car.start();
  }

  function buildAmbience() {
    /* rajadas: LFOs lentos de períodos incomensuráveis → o vento nunca se repete igual */
    const gA = lfo(0.071), gB = lfo(0.187), gC = lfo(0.43);

    /* vento: ruído rosa num passa-baixas que abre nas rajadas (sem o subgrave inaudível) */
    const wind = loopSource(buf.pink);
    const wHP = filter('highpass', 45, 0.6);
    const wLP = filter('lowpass', 420, 0.5);
    const wGust = gainOf(0.72);
    mod(gA, 0.2, wGust.gain);
    mod(gB, 0.08, wGust.gain);
    mod(gA, 160, wLP.frequency);
    mod(gB, 60, wLP.frequency);
    wind.connect(wHP);
    wHP.connect(wLP);
    wLP.connect(wGust);
    amb.wind = layer(wGust, outBus, 1.5);

    /* uivo de tempestade: passa-banda estreito que "canta" nas quinas do prédio */
    const howl = loopSource(buf.pink, 0.9);
    const hBP = filter('bandpass', 640, 7);
    mod(gB, 150, hBP.frequency);
    mod(gC, 40, hBP.frequency);
    const hG = gainOf(0.7);
    mod(gA, 0.3, hG.gain);
    howl.connect(hBP);
    hBP.connect(hG);
    amb.howl = layer(hG, outBus, 2);

    /* folhas: estalidos densos e agudos que crescem com as rajadas */
    const leaves = loopSource(buf.drops, 0.62);
    const lHP = filter('highpass', 2200, 0.6);
    const lBP = filter('bandpass', 5200, 0.45);
    const lG = gainOf(0.6);
    mod(gA, 0.35, lG.gain);
    mod(gC, 0.12, lG.gain);
    leaves.connect(lHP);
    lHP.connect(lBP);
    lBP.connect(lG);
    amb.leaves = layer(lG, outBus, 1.2);

    /* chafariz: respingos (gotas densas) + massa d'água caindo (ruído rosa médio-grave) */
    const fA = loopSource(buf.drops, 1.15);
    const fABP = filter('bandpass', 1900, 0.5);
    const fB = loopSource(buf.pink);
    const fBBP = filter('bandpass', 520, 0.7);
    const fBg = gainOf(0.55);
    const fMix = gainOf(1);
    fA.connect(fABP);
    fABP.connect(fMix);
    fB.connect(fBBP);
    fBBP.connect(fBg);
    fBg.connect(fMix);
    amb.fountain = layer(fMix, outBus, 0.25);

    /* chuva lá fora: gotas + chiado largo */
    const rA = loopSource(buf.drops);
    const rHP = filter('highpass', 380, 0.6);
    const rB = loopSource(buf.white);
    const rBP = filter('bandpass', 2600, 0.35);
    const rBg = gainOf(0.18);
    const rMix = gainOf(1);
    rA.connect(rHP);
    rHP.connect(rMix);
    rB.connect(rBP);
    rBP.connect(rBg);
    rBg.connect(rMix);
    amb.rain = layer(rMix, outBus, 1.2);

    /* chuva no telhado (ouvida de dentro): tamborilar grave e abafado */
    const roof = loopSource(buf.drops, 0.55);
    const roofLP = filter('lowpass', 650, 0.7);
    const roofB = loopSource(buf.brown);
    const roofBHP = filter('highpass', 45, 0.6);
    const roofBLP = filter('lowpass', 180, 0.6);
    const roofBg = gainOf(0.5);
    const roofMix = gainOf(1);
    roof.connect(roofLP);
    roofLP.connect(roofMix);
    roofB.connect(roofBHP);
    roofBHP.connect(roofBLP);
    roofBLP.connect(roofBg);
    roofBg.connect(roofMix);
    amb.roof = layer(roofMix, inBus, 0.8);

    /* grilos (três indivíduos fora de sincronia, espalhados no estéreo) */
    const crk = gainOf(1);
    cricket(4400, 29, 1.35, 0.3, -0.55, crk);
    cricket(4750, 32, 1.7, 0.25, 0.35, crk);
    cricket(4120, 26, 0.95, 0.33, 0.8, crk);
    amb.crickets = layer(crk, outBus, 2);

    /* tom de sala: o "ar parado" do salão, bem grave */
    const room = loopSource(buf.brown);
    const roomHP = filter('highpass', 40, 0.6);
    const roomLP = filter('lowpass', 240, 0.5);
    room.connect(roomHP);
    roomHP.connect(roomLP);
    amb.room = layer(roomLP, inBus, 0.8);
  }

  /* muda o alvo de uma camada só quando ele variou de fato (poucos eventos de automação) */
  function level(lay, v) {
    if (!lay || Math.abs(v - lay.v) < 0.0008 * (lay.v > 1 ? lay.v : 1)) return;
    lay.v = v;
    lay.p.setTargetAtTime(v, ctx.currentTime, lay.tau);
  }

  function update(dt, env) {
    if (!ready) return;
    const e = env || EMPTY_ENV;
    const d = clamp(num(dt, 0.016), 0, 0.25);
    const inside = !!e.inside;
    const rain = clamp(num(e.rain, 0), 0, 1);
    const cloud = clamp(num(e.cloud, 0), 0, 1);
    const day = clamp(num(e.day, 1), 0, 1);
    const night = clamp(num(e.night, 0), 0, 1);
    const rev = clamp(num(e.reverb, inside ? 0.6 : 0), 0, 1);
    const fd = Math.max(0, num(e.fountainDist, 1e9));

    /* chafariz: ~1/distância perto, some suavemente entre 22 e 35 m */
    const fv = fd >= 35 ? 0 : Math.min(1, 3 / (1 + fd * 0.35)) * smooth(35, 22, fd);

    level(amb.wind, (0.4 + 0.35 * cloud + 0.6 * rain) * (inside ? 0.35 : 1) * (1 - 0.25 * night));
    level(amb.howl, (0.4 * cloud * cloud + rain) * 0.25 * (inside ? 0.6 : 1));
    level(amb.leaves, day * (1 - 0.7 * rain) * (0.4 + 0.25 * cloud) * (inside ? 0.12 : 1));
    level(amb.fountain, fv * 2 * (inside ? 0.2 : 1));
    level(amb.rain, rain * (inside ? 0.1 : 1));
    level(amb.roof, inside ? rain * 0.45 : 0);
    level(amb.crickets, night * (1 - 0.85 * rain) * 0.07 * (inside ? 0.25 : 1));
    level(amb.room, inside ? 0.1 : 0);
    level(ctl.cut, inside ? 700 : 18000);
    level(ctl.wet, inside ? 0.18 + 0.72 * rev : 0.025 + 0.05 * rev);

    pumpHarp();

    if (ctx.state !== 'running') return;
    /* eventos aleatórios da paisagem sonora (só alocam nós quando acontecem) */
    T.bird -= d;
    if (T.bird <= 0) {
      const ok = day > 0.3 && rain < 0.35;
      if (ok) birdCall(inside ? 0.3 : 1);
      T.bird = ok ? rnd(2, 7) / (0.5 + day) * (inside ? 2 : 1) : 3;
    }
    T.owl -= d;
    if (T.owl <= 0) {
      if (night > 0.6 && rain < 0.3 && Math.random() < 0.6) owlHoot(inside ? 0.3 : 1);
      T.owl = rnd(25, 60);
    }
    if (fv > 0.05) {
      T.drip -= d;
      if (T.drip <= 0) {
        drip(fv * (inside ? 0.2 : 1));
        T.drip = rnd(0.06, 0.35) / (0.3 + fv);
      }
    }
  }

  /* Pássaros: um oscilador senoidal com glissandos; três "espécies" de canto. */
  function birdCall(atten) {
    const t = ctx.currentTime + 0.02;
    const ev = newEv();
    const ang = Math.random() * TAU, dist = rnd(9, 28);
    const pos = { x: L.x + Math.cos(ang) * dist, y: L.y + rnd(3, 9), z: L.z + Math.sin(ang) * dist };
    const bus = gainNode(ev, atten);
    route(ev, bus, pos, 0, outBus);
    const o = oscNode(ev, 'sine', 3000, t);
    const g = gainNode(ev, 0);
    o.connect(g);
    g.connect(bus);
    const fp = o.frequency, gp = g.gain;
    gp.setValueAtTime(0, t);
    let tt = t;
    const kind = Math.random();
    if (kind < 0.4) {
      /* assobio melódico (melro): notas com glissando */
      const notes = 3 + ((Math.random() * 4) | 0);
      let f = rnd(1800, 3200);
      for (let i = 0; i < notes; i++) {
        const dur = rnd(0.07, 0.2);
        const f2 = clamp(f * rnd(0.75, 1.35), 1500, 4500);
        fp.setValueAtTime(f, tt);
        fp.exponentialRampToValueAtTime(f2, tt + dur);
        gp.setValueAtTime(0, tt);
        gp.linearRampToValueAtTime(rnd(0.05, 0.1), tt + 0.015);
        gp.linearRampToValueAtTime(0, tt + dur);
        tt += dur + rnd(0.02, 0.09);
        f = clamp(f2 * rnd(0.8, 1.25), 1500, 4500);
      }
    } else if (kind < 0.75) {
      /* trinado (pardal): chilreios curtos e descendentes */
      const n = 4 + ((Math.random() * 8) | 0);
      const f = rnd(3500, 5500), dur = rnd(0.025, 0.045), gap = rnd(0.03, 0.07);
      for (let i = 0; i < n; i++) {
        fp.setValueAtTime(f * 1.15, tt);
        fp.exponentialRampToValueAtTime(f * 0.8, tt + dur);
        gp.setValueAtTime(0, tt);
        gp.linearRampToValueAtTime(0.07, tt + 0.004);
        gp.linearRampToValueAtTime(0, tt + dur);
        tt += dur + gap;
      }
    } else {
      /* "ti-tu" (chapim): duas notas alternadas */
      const hi = rnd(4200, 5600), lo = hi * rnd(0.7, 0.8);
      const reps = 2 + ((Math.random() * 3) | 0);
      for (let i = 0; i < reps * 2; i++) {
        const f = i % 2 ? lo : hi, dur = i % 2 ? 0.11 : 0.09;
        fp.setValueAtTime(f, tt);
        fp.linearRampToValueAtTime(f * 0.97, tt + dur);
        gp.setValueAtTime(0, tt);
        gp.linearRampToValueAtTime(0.06, tt + 0.01);
        gp.linearRampToValueAtTime(0, tt + dur);
        tt += dur + 0.05;
      }
    }
    stopAt(ev, o, tt + 0.05);
    finish(ev);
  }

  /* Coruja distante: "hu... hu-hu... huuu", tons graves com ataque macio. */
  function owlHoot(atten) {
    const t = ctx.currentTime + 0.05;
    const ev = newEv();
    const ang = Math.random() * TAU;
    const pos = { x: L.x + Math.cos(ang) * 35, y: L.y + 8, z: L.z + Math.sin(ang) * 35 };
    const bus = gainNode(ev, atten * 0.9);
    route(ev, bus, pos, 0, outBus);
    const lp = biquad(ev, 'lowpass', 900, 0.7);
    lp.connect(bus);
    const f0 = rnd(360, 400);
    const pattern = [[0, 0.32], [0.75, 0.16], [0.98, 0.16], [1.3, 0.6]];
    for (let i = 0; i < pattern.length; i++) {
      const tt = t + pattern[i][0], dur = pattern[i][1];
      const o = oscNode(ev, 'sine', f0, tt);
      o.frequency.setValueAtTime(f0 * 1.02, tt);
      o.frequency.linearRampToValueAtTime(f0 * 0.96, tt + dur);
      const g = gainNode(ev, 0);
      g.gain.setValueAtTime(0, tt);
      g.gain.linearRampToValueAtTime(0.07, tt + dur * 0.3);
      g.gain.linearRampToValueAtTime(0, tt + dur);
      o.connect(g);
      g.connect(lp);
      stopAt(ev, o, tt + dur + 0.02);
    }
    finish(ev);
  }

  /* Gota no espelho d'água: bolha de Minnaert (senoide cuja frequência sobe rápido). */
  function drip(amount) {
    const t = ctx.currentTime + 0.01;
    const ev = newEv();
    const bus = gainNode(ev, amount);
    route(ev, bus, null, 0, outBus, rnd(-0.6, 0.6));
    const f = rnd(900, 2600);
    const o = oscNode(ev, 'sine', f, t);
    o.frequency.setValueAtTime(f, t);
    o.frequency.exponentialRampToValueAtTime(f * rnd(1.4, 2.2), t + rnd(0.02, 0.05));
    const g = gainNode(ev, 0);
    envelope(g.gain, t, rnd(0.015, 0.045), 0.002, 0.018);
    o.connect(g);
    g.connect(bus);
    stopAt(ev, o, t + 0.16);
    finish(ev);
  }

  /* ---------------------------------------------------------------------------
     7. Passos por superfície
     Cada passo = transiente de ruído filtrado (dureza do piso) + modos ressonantes curtos
     (identidade do material) + baque grave do corpo + pisada dupla calcanhar→ponta,
     com pequenas variações aleatórias de afinação e volume.
     ------------------------------------------------------------------------- */
  const SURFACES = {
    /* pedra polida: estalo duro e brilhante, muita reverberação nos salões */
    marble: { hp: 900, bp: 3400, q: 0.9, dec: 0.014, lvl: 0.55, modes: [[3150, 0.05, 0.018], [4420, 0.035, 0.012]],
      body: 0.2, bf: 150, bdec: 0.022, toe: 0.5, wet: 0.7 },
    /* pedra bruta: mais grave e áspera, com grãos de areia sob a sola */
    stone: { hp: 500, bp: 2300, q: 0.8, dec: 0.018, lvl: 0.52, modes: [[2250, 0.03, 0.012]], grit: 0.18,
      body: 0.26, bf: 120, bdec: 0.03, toe: 0.5, wet: 0.55 },
    /* tábuas: batida oca (cavidade sob o assoalho) e, às vezes, um rangido */
    wood: { hp: 140, bp: 1050, q: 1.0, dec: 0.026, lvl: 0.4, modes: [[235, 0.2, 0.06], [470, 0.09, 0.035], [1180, 0.04, 0.015]],
      body: 0.34, bf: 105, bdec: 0.05, toe: 0.45, wet: 0.35, creak: 0.12 },
    /* parquê: madeira colada, oca porém mais firme e clara que as tábuas */
    parquet: { hp: 260, bp: 1650, q: 0.9, dec: 0.019, lvl: 0.44, modes: [[330, 0.11, 0.04], [760, 0.055, 0.022]],
      body: 0.27, bf: 125, bdec: 0.035, toe: 0.5, wet: 0.45, creak: 0.04 },
    /* lajota de barro: seca e curta, timbre cerâmico, quase sem cauda */
    terracotta: { hp: 420, bp: 1900, q: 1.3, dec: 0.012, lvl: 0.46, modes: [[1560, 0.05, 0.016], [2650, 0.03, 0.01]],
      body: 0.18, bf: 120, bdec: 0.022, toe: 0.55, wet: 0.15 },
    /* tapete: abafado e macio, só graves, com um leve roçar de tecido */
    carpet: { lp: 700, bp: 380, q: 0.5, dec: 0.032, lvl: 0.34, body: 0.2, bf: 85, bdec: 0.045, toe: 0.3, wet: 0.02, fabric: 0.03 },
    /* cascalho: dezenas de grãos estalando ao longo de ~0,2 s */
    gravel: { grains: 14, gdur: 0.21, gf: [1300, 5600], lvl: 0.8, body: 0.12, bf: 90, bdec: 0.035, wet: 0.06 },
    /* grama: roçar macio de folhas com estalinhos de caules */
    grass: { swish: true, bp: 2400, q: 0.6, lvl: 0.45, crackle: 6, body: 0.1, bf: 80, bdec: 0.045, wet: 0.02 }
  };
  const SURFACE_ALIAS = { tile: 'terracotta', ceramic: 'terracotta', rug: 'carpet', floor: 'parquet',
    checker: 'marble', path: 'gravel', dirt: 'gravel', earth: 'grass' };

  function footstep(surface, run, heavy) {
    const name = SURFACES[surface] ? surface : (SURFACE_ALIAS[surface] || 'stone');
    const p = SURFACES[name];
    const now = ctx.currentTime;
    if (!heavy && now - T.lastStep < 0.07 && now >= T.lastStep) return;   // chamadas repetidas
    T.lastStep = now;
    const t = now + 0.004;
    const ev = newEv();
    const k = rnd(0.92, 1.08);                                   // "afinação" do material
    const lv = 0.6 * rnd(0.84, 1.05) * (run ? 1.32 : 1) * (heavy ? 1.5 : 1);
    T.foot = -T.foot;                                            // alterna os pés
    const out = gainNode(ev, lv);
    route(ev, out, null, p.wet * (run ? 0.85 : 1), master, T.foot * 0.06);
    if (p.grains) {
      crunch(ev, out, t, p, k, run, heavy);
    } else if (p.swish) {
      swish(ev, out, t, p, k, run, heavy);
    } else {
      impact(ev, out, t, p, k, 1, run);
      if (heavy) impact(ev, out, t + rnd(0.018, 0.035), p, k * 0.96, 0.8, run);   // o outro pé
      else if (p.toe) impact(ev, out, t + (run ? 0.042 : 0.072) * rnd(0.85, 1.2), p, k * 1.05, p.toe * (run ? 0.6 : 1), run);
      if (p.grit) crunch(ev, out, t + 0.004, { grains: 4, gdur: 0.05, gf: [2500, 6500], lvl: p.grit }, k, run, heavy);
      if (p.fabric) burst(ev, out, t, 'bandpass', 3000 * k, 0.8, p.fabric, 0.04, 0.012);
      if (p.creak && Math.random() < p.creak * (heavy ? 2.5 : 1)) {
        creak(ev, out, t + rnd(0.02, 0.06), rnd(0.12, 0.28), 70, 150, [rnd(550, 850), rnd(1300, 1900)], [6, 9], 0.05);
      }
    }
    if (p.body) thump(ev, out, t, p.bf * k * (heavy ? 0.8 : 1), p.bdec * (heavy ? 1.7 : 1), p.body * (heavy ? 1.6 : 1));
    finish(ev);
  }

  function impact(ev, out, t, p, k, lvl, run) {
    const dec = p.dec * (run ? 0.8 : 1) * rnd(0.88, 1.15);
    const s = noiseNode(ev, t, dec * 8 + 0.012);
    let head = s;
    if (p.hp) {
      const f = biquad(ev, 'highpass', p.hp * k, 0.7);
      head.connect(f);
      head = f;
    }
    if (p.lp) {
      const f = biquad(ev, 'lowpass', p.lp * k, 0.6);
      head.connect(f);
      head = f;
    }
    const bp = biquad(ev, 'bandpass', p.bp * k, p.q);
    const g = gainNode(ev, 0);
    envelope(g.gain, t, p.lvl * lvl, 0.0012, dec);
    head.connect(bp);
    bp.connect(g);
    g.connect(out);
    if (p.modes) {
      for (let i = 0; i < p.modes.length; i++) {
        const md = p.modes[i];
        tone(ev, out, t, md[0] * k * rnd(0.98, 1.02), 'sine', md[1] * lvl, 0.0008, md[2]);
      }
    }
  }

  /* Cascalho: um só ruído cujo ganho segue uma curva de "grãos" aleatórios (picos curtos
     mais densos no início, quando o peso assenta) e cujo filtro muda de pedra em pedra. */
  function crunch(ev, out, t, p, k, run, heavy) {
    const dur = p.gdur * (run ? 0.75 : 1) * (heavy ? 1.3 : 1) * rnd(0.85, 1.15);
    const n = Math.max(16, Math.round(dur * 480));
    const curve = new Float32Array(n);
    const grains = Math.round(p.grains * (run ? 0.8 : 1) * (heavy ? 1.5 : 1) * rnd(0.8, 1.2));
    for (let i = 0; i < grains; i++) {
      const at = Math.floor(Math.pow(Math.random(), 1.6) * (n - 4));
      const a = rnd(0.3, 1);
      curve[at] = Math.max(curve[at], a);
      curve[at + 1] = Math.max(curve[at + 1], a * 0.45);
      curve[at + 2] = Math.max(curve[at + 2], a * 0.15);
    }
    for (let i = 0; i < n; i++) curve[i] *= p.lvl * (1 - (i / n) * 0.6);
    curve[n - 1] = 0;
    const fc = new Float32Array(8);
    for (let i = 0; i < fc.length; i++) fc[i] = rnd(p.gf[0], p.gf[1]) * k;
    const s = noiseNode(ev, t, dur + 0.02);
    const hp = biquad(ev, 'highpass', 900, 0.7);
    const bp = biquad(ev, 'bandpass', fc[0], 1.4);
    bp.frequency.setValueCurveAtTime(fc, t, dur);
    const g = gainNode(ev, 0);
    g.gain.setValueCurveAtTime(curve, t, dur);
    s.connect(hp);
    hp.connect(bp);
    bp.connect(g);
    g.connect(out);
    if (p.gdur > 0.1) {
      /* camada média do "esmagar" das pedras */
      burst(ev, out, t, 'bandpass', 650 * k, 0.8, p.lvl * 0.35, dur * 0.3, 0.008);
    }
  }

  /* Grama: roçar com envelope suave, textura irregular e estalinhos. */
  function swish(ev, out, t, p, k, run, heavy) {
    const dur = (run ? 0.13 : 0.2) * rnd(0.85, 1.2) * (heavy ? 1.3 : 1);
    const s = noiseNode(ev, t, dur + 0.03);
    const hp = biquad(ev, 'highpass', 700, 0.7);
    const bp = biquad(ev, 'bandpass', p.bp * k * 0.7, p.q);
    bp.frequency.setValueAtTime(p.bp * k * 0.7, t);
    bp.frequency.linearRampToValueAtTime(p.bp * k * 1.2, t + dur);
    const n = 64;
    const curve = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const x = i / (n - 1);
      curve[i] = p.lvl * Math.min(1, x / 0.15) * Math.pow(1 - x, 1.5) * rnd(0.65, 1);
    }
    for (let i = 0; i < p.crackle; i++) curve[(Math.random() * (n - 2)) | 0] += p.lvl * rnd(0.3, 0.7);
    curve[n - 1] = 0;
    const g = gainNode(ev, 0);
    g.gain.setValueCurveAtTime(curve, t, dur);
    s.connect(hp);
    hp.connect(bp);
    bp.connect(g);
    g.connect(out);
  }

  /* ---------------------------------------------------------------------------
     8. Sons de interface (curtos e discretos)
     ------------------------------------------------------------------------- */
  function ui(kind) {
    if (!ready) return;
    const t = ctx.currentTime + 0.004;
    const ev = newEv();
    const out = gainNode(ev, 1);
    const snd = gainNode(ev, kind === 'achievement' ? 0.3 : 0.12);
    out.connect(master);
    out.connect(snd);
    snd.connect(reverbIn);
    switch (kind) {
      case 'open':
        swoosh(ev, out, t, 700, 2600, 0.22, 0.05);
        tone(ev, out, t + 0.02, 880, 'triangle', 0.04, 0.003, 0.09);
        tone(ev, out, t + 0.09, 1318.5, 'triangle', 0.035, 0.003, 0.12);
        break;
      case 'close':
        swoosh(ev, out, t, 2400, 650, 0.18, 0.045);
        tone(ev, out, t + 0.01, 1318.5, 'triangle', 0.035, 0.003, 0.07);
        tone(ev, out, t + 0.08, 880, 'triangle', 0.04, 0.003, 0.1);
        break;
      case 'page':
        paper(ev, out, t);
        break;
      case 'success':
        chimeNote(ev, out, t, 784, 0.06, 0.5);
        chimeNote(ev, out, t + 0.1, 1174.7, 0.06, 0.7);
        break;
      case 'error':
        mutedTone(ev, out, t, 233, 0.09);
        mutedTone(ev, out, t + 0.13, 185, 0.09);
        break;
      case 'stamp':
        stamp(ev, out, t);
        break;
      case 'achievement':
        /* arpejo de sol maior (sol–si–ré), como um pequeno carrilhão */
        chimeNote(ev, out, t, 784, 0.055, 1.0);
        chimeNote(ev, out, t + 0.11, 987.8, 0.055, 1.1);
        chimeNote(ev, out, t + 0.22, 1174.7, 0.07, 1.6);
        break;
      default: /* 'click' e tipos desconhecidos */
        tone(ev, out, t, 1850, 'sine', 0.045, 0.0008, 0.011);
        burst(ev, out, t, 'highpass', 3500, 0.7, 0.03, 0.003);
    }
    finish(ev);
  }

  function swoosh(ev, out, t, f0, f1, dur, lvl) {
    const s = noiseNode(ev, t, dur + 0.02);
    const b = biquad(ev, 'bandpass', f0, 1.2);
    b.frequency.setValueAtTime(f0, t);
    b.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = gainNode(ev, 0);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(lvl, t + dur * 0.4);
    g.gain.linearRampToValueAtTime(0, t + dur);
    s.connect(b);
    b.connect(g);
    g.connect(out);
  }

  /* Folha de papel virando: ruído num passa-banda que varre de grave a agudo, com
     textura "amassada" (curva irregular), atravessando o estéreo, e a folha assentando. */
  function paper(ev, out, t) {
    const dur = rnd(0.3, 0.38);
    const s = noiseNode(ev, t, dur + 0.02);
    const hp = biquad(ev, 'highpass', 500, 0.7);
    const b = biquad(ev, 'bandpass', 1200, 0.9);
    b.frequency.setValueAtTime(1200, t);
    b.frequency.exponentialRampToValueAtTime(5200, t + dur * 0.55);
    b.frequency.exponentialRampToValueAtTime(2500, t + dur);
    const n = 96;
    const curve = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const x = i / (n - 1);
      const e = Math.min(1, x / 0.12) * Math.pow(1 - x, 1.2);
      curve[i] = 0.11 * e * (Math.random() < 0.15 ? rnd(1.2, 1.8) : rnd(0.45, 1));
    }
    curve[n - 1] = 0;
    const g = gainNode(ev, 0);
    g.gain.setValueCurveAtTime(curve, t, dur);
    s.connect(hp);
    hp.connect(b);
    b.connect(g);
    let last = g;
    if (ctx.createStereoPanner) {
      const sp = ctx.createStereoPanner();
      sp.pan.setValueAtTime(-0.3, t);
      sp.pan.linearRampToValueAtTime(0.3, t + dur);
      ev.nodes.push(sp);
      g.connect(sp);
      last = sp;
    }
    last.connect(out);
    burst(ev, out, t + dur * 0.85, 'lowpass', 420, 0.7, 0.06, 0.02, 0.004);
  }

  /* nota de carrilhão: parciais quase harmônicos que decaem mais rápido quanto mais agudos */
  function chimeNote(ev, out, t, f, lvl, decay) {
    const partials = [[1, 1], [2, 0.25], [3, 0.1], [4.17, 0.05]];
    for (let i = 0; i < partials.length; i++) {
      tone(ev, out, t, f * partials[i][0], 'sine', lvl * partials[i][1], 0.002, decay / (1 + i * 0.8));
    }
  }

  function mutedTone(ev, out, t, f, lvl) {
    const o = oscNode(ev, 'triangle', f, t);
    const lp = biquad(ev, 'lowpass', 900, 0.7);
    const g = gainNode(ev, 0);
    envelope(g.gain, t, lvl, 0.005, 0.06);
    o.connect(lp);
    lp.connect(g);
    g.connect(out);
    stopAt(ev, o, t + 0.5);
  }

  /* carimbo: estalo do cabo de madeira + baque grave + tapa no papel */
  function stamp(ev, out, t) {
    burst(ev, out, t, 'bandpass', 1300, 3, 0.06, 0.008);
    thump(ev, out, t + 0.012, 85, 0.05, 0.15);
    burst(ev, out, t + 0.012, 'lowpass', 1200, 0.7, 0.1, 0.025);
  }

  /* ---------------------------------------------------------------------------
     9. Sino da igreja, relógio de pêndulo e trovão
     ------------------------------------------------------------------------- */
  /* Parciais de um sino de bronze afinado: hum, fundamental, terça menor, quinta, nominal...
     [razão de frequência, amplitude, constante de decaimento em s] */
  const BELL = [[0.5, 0.5, 3.4], [1, 0.42, 2.5], [1.183, 0.36, 2], [1.506, 0.14, 1.5], [2, 0.42, 1.6],
    [2.514, 0.22, 1], [2.662, 0.16, 0.9], [3.011, 0.12, 0.7], [4.166, 0.08, 0.5], [5.433, 0.05, 0.35]];

  function bell(count) {
    if (!ready) return;
    const n = clamp(Math.round(num(count, 1)), 1, 12);
    const t0 = ctx.currentTime + 0.05;
    const ev = newEv();
    /* distância: perde os agudos e ganha ecos das fachadas da vila */
    const bus = gainNode(ev, 0.22);
    const lp = biquad(ev, 'lowpass', 2600, 0.6);
    bus.connect(lp);
    lp.connect(outBus);
    const dl = ctx.createDelay(1);
    dl.delayTime.value = 0.29;
    ev.nodes.push(dl);
    const fb = gainNode(ev, 0.32);
    const eg = gainNode(ev, 0.35);
    const elp = biquad(ev, 'lowpass', 1500, 0.5);
    lp.connect(dl);
    dl.connect(elp);
    elp.connect(fb);
    fb.connect(dl);
    elp.connect(eg);
    eg.connect(outBus);
    const snd = gainNode(ev, 0.25);
    lp.connect(snd);
    snd.connect(reverbIn);
    const f0 = 196 * rnd(0.995, 1.005);
    for (let k = 0; k < n; k++) {
      const t = t0 + k * 2.6;
      for (let i = 0; i < BELL.length; i++) {
        const pr = BELL[i];
        tone(ev, bus, t, f0 * pr[0], 'sine', pr[1] * 0.3, 0.004, pr[2]);
        /* "dupletos": parciais graves levemente desafinados → batimento lento típico de sino */
        if (i < 2) tone(ev, bus, t, f0 * pr[0] + rnd(0.5, 1.2), 'sine', pr[1] * 0.15, 0.004, pr[2]);
      }
      burst(ev, bus, t, 'bandpass', 1800, 0.8, 0.08, 0.01);   // badalo batendo
    }
    finish(ev);
  }

  function clockChime(hour, pos) {
    if (!ready) return;
    let strikes = Math.floor(num(hour, 12)) % 12;
    if (strikes <= 0) strikes += 12;                 // hour % 12 || 12 (aceita negativos)
    const now = ctx.currentTime;
    const t0 = now + 0.45;
    const ev = newEv();
    const bus = gainNode(ev, 0.65);
    route(ev, bus, pos || null, 0.45, master);
    /* "aviso" do mecanismo: engrenagens girando antes da primeira batida */
    const s = noiseNode(ev, now + 0.02, 0.38);
    const bp = biquad(ev, 'bandpass', 1800, 2);
    const am = gainNode(ev, 0.5);
    const gear = oscNode(ev, 'square', 34, now + 0.02);   // dentes da engrenagem
    gear.connect(gainNode(ev, 0.5)).connect(am.gain);
    stopAt(ev, gear, now + 0.4);
    const gg = gainNode(ev, 0);
    envelope(gg.gain, now + 0.02, 0.05, 0.03, 0.12);
    s.connect(bp);
    bp.connect(am);
    am.connect(gg);
    gg.connect(bus);
    const f = 220;
    for (let k = 0; k < strikes; k++) {
      const t = t0 + k * 1.6;
      burst(ev, bus, t, 'bandpass', 3200, 1.5, 0.05, 0.006);            // martelo
      /* FM de Chowning (portadora : moduladora = 1 : 1,4): parciais inarmônicos de sino;
         o índice de modulação cai com o tempo e o timbre "esquenta" ao soar */
      const car = oscNode(ev, 'sine', f, t);
      const modu = oscNode(ev, 'sine', f * 1.4, t);
      const mg = gainNode(ev, 0);
      mg.gain.setValueAtTime(f * 1.4 * 4.5, t);
      mg.gain.setTargetAtTime(f * 1.4 * 0.3, t, 0.5);
      modu.connect(mg);
      mg.connect(car.frequency);
      const g = gainNode(ev, 0);
      envelope(g.gain, t, 0.2, 0.003, 1.3);
      car.connect(g);
      g.connect(bus);
      stopAt(ev, car, t + 8);
      stopAt(ev, modu, t + 8);
      tone(ev, bus, t, f * 0.5, 'sine', 0.12, 0.005, 2.2);             // corpo quente (hum)
      tone(ev, bus, t, f * 2, 'sine', 0.04, 0.002, 0.6);
    }
    finish(ev);
  }

  function thunder() {
    if (!ready) return;
    const t = ctx.currentTime + 0.02;
    const ev = newEv();
    const near = Math.random();                       // 0 = distante, 1 = próximo
    const dur = rnd(4.5, 8) * (1 - near * 0.25);
    const bus = gainNode(ev, 0.9);
    bus.connect(outBus);
    const snd = gainNode(ev, 0.15);
    bus.connect(snd);
    snd.connect(reverbIn);
    /* estalo inicial (só quando o raio caiu perto) */
    if (near > 0.45) {
      const cd = rnd(0.25, 0.5);
      const n = 64;
      const c = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        const x = i / (n - 1);
        c[i] = 0.5 * near * Math.exp(-x * 5) * (Math.random() < 0.3 ? 1 : rnd(0.2, 0.6));
      }
      c[n - 1] = 0;
      const s = noiseNode(ev, t, cd + 0.02);
      const hp = biquad(ev, 'highpass', 1200, 0.7);
      const g = gainNode(ev, 0);
      g.gain.setValueCurveAtTime(c, t, cd);
      s.connect(hp);
      hp.connect(g);
      g.connect(bus);
    }
    /* ribombo: várias "rolagens" (ecos do trovão nas nuvens e no relevo) */
    const n = 160;
    const env = new Float32Array(n);
    const rolls = 3 + ((Math.random() * 4) | 0);
    for (let r = 0; r < rolls; r++) {
      const at = r === 0 ? rnd(0, 0.05) : rnd(0.1, 0.7) * dur;
      const amp = r === 0 ? 1 : rnd(0.35, 0.9);
      const tau = rnd(0.5, 1.6);
      for (let i = 0; i < n; i++) {
        const u = (i / (n - 1)) * dur - at;
        if (u > 0) env[i] += amp * (1 - Math.exp(-u / 0.12)) * Math.exp(-u / tau);
      }
    }
    let peak = 1e-6;
    for (let i = 0; i < n; i++) peak = Math.max(peak, env[i]);
    const gainK = (0.45 + 0.3 * near) / peak;
    for (let i = 0; i < n; i++) env[i] *= gainK;
    env[n - 1] = 0;
    const s = noiseNode(ev, t, dur + 0.05, rnd(0.8, 1.1), buf.brown);
    const lp = biquad(ev, 'lowpass', 200 + near * 300, 0.7);
    const fc = new Float32Array(12);
    for (let i = 0; i < fc.length; i++) fc[i] = rnd(120, 260 + near * 450);
    lp.frequency.setValueCurveAtTime(fc, t, dur);
    const g = gainNode(ev, 0);
    g.gain.setValueCurveAtTime(env, t, dur);
    s.connect(lp);
    lp.connect(g);
    g.connect(bus);
    /* camada média: o "estrondo" que dá corpo ao ribombo */
    const s2 = noiseNode(ev, t, dur * 0.6 + 0.05, 1, buf.pink);
    const bp2 = biquad(ev, 'bandpass', 480, 0.6);
    const g2 = gainNode(ev, 0);
    const env2 = new Float32Array(48);
    for (let i = 0; i < env2.length; i++) env2[i] = env[Math.floor((i / (env2.length - 1)) * (n - 1) * 0.6)] * 0.5;
    env2[env2.length - 1] = 0;
    g2.gain.setValueCurveAtTime(env2, t, dur * 0.6);
    s2.connect(bp2);
    bp2.connect(g2);
    g2.connect(bus);
    finish(ev);
  }

  /* ---------------------------------------------------------------------------
     10. Objetos interativos (posicionais)
     ------------------------------------------------------------------------- */
  function door(pos) {
    if (!ready) return;
    const t = ctx.currentTime + 0.01;
    const ev = newEv();
    const bus = gainNode(ev, 1);
    route(ev, bus, pos || null, 0.7, master);
    const dur = rnd(1.5, 1.9);
    /* gemido grave da dobradiça de bronze e um guincho metálico por cima */
    creak(ev, bus, t + 0.05, dur, 38, 62, [210, 520, 1150], [5, 7, 9], 0.22);
    creak(ev, bus, t + 0.25, dur * 0.7, 600, 900, [1500], [12], 0.035);
    /* massa de ar deslocada pela folha da porta */
    const s = noiseNode(ev, t, dur + 0.1, 1, buf.brown);
    const lp = biquad(ev, 'lowpass', 180, 0.6);
    const g = gainNode(ev, 0);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.3, t + dur * 0.5);
    g.gain.linearRampToValueAtTime(0, t + dur + 0.1);
    s.connect(lp);
    lp.connect(g);
    g.connect(bus);
    /* batida final: baque grave, ressonância do bronze e o trinco */
    const th = t + dur + 0.05;
    thump(ev, bus, th, 52, 0.16, 0.7);
    burst(ev, bus, th, 'lowpass', 300, 0.7, 0.45, 0.07);
    const metal = [523, 1307, 2471, 3650];
    for (let i = 0; i < metal.length; i++) tone(ev, bus, th, metal[i] * rnd(0.99, 1.01), 'sine', 0.025, 0.002, rnd(0.25, 0.5));
    burst(ev, bus, th + 0.03, 'bandpass', 2800, 4, 0.12, 0.02);
    finish(ev);
  }

  function globeSpin(pos) {
    if (!ready) return;
    const t = ctx.currentTime + 0.01;
    const ev = newEv();
    const bus = gainNode(ev, 1);
    route(ev, bus, pos || null, 0.35, master);
    const dur = rnd(2.2, 2.8);
    /* tapa da mão na esfera oca de papel machê */
    burst(ev, bus, t, 'lowpass', 600, 0.7, 0.5, 0.02);
    tone(ev, bus, t, 290, 'sine', 0.15, 0.002, 0.05);
    /* rolamento: ruído filtrado pulsando no ritmo da rotação, que desacelera */
    const s = noiseNode(ev, t, dur + 0.05);
    const bp = biquad(ev, 'bandpass', 1400, 2.2);
    bp.frequency.setValueAtTime(1400, t);
    bp.frequency.exponentialRampToValueAtTime(320, t + dur);
    const am = gainNode(ev, 0.55);
    const rot = oscNode(ev, 'triangle', 9, t);
    rot.frequency.setValueAtTime(9, t);
    rot.frequency.exponentialRampToValueAtTime(1.2, t + dur);
    rot.connect(gainNode(ev, 0.45)).connect(am.gain);
    stopAt(ev, rot, t + dur + 0.05);
    const g = gainNode(ev, 0);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.45, t + 0.05);
    g.gain.setTargetAtTime(0, t + 0.08, dur / 3.5);
    s.connect(bp);
    bp.connect(am);
    am.connect(g);
    g.connect(bus);
    /* sopro do ar em volta da esfera */
    const s2 = noiseNode(ev, t, dur, 1, buf.pink);
    const lp = biquad(ev, 'lowpass', 500, 0.6);
    const g2 = gainNode(ev, 0);
    envelope(g2.gain, t, 0.2, 0.06, dur / 4);
    s2.connect(lp);
    lp.connect(g2);
    g2.connect(bus);
    finish(ev);
  }

  function chestLid(open, pos) {
    if (!ready) return;
    const t = ctx.currentTime + 0.01;
    const ev = newEv();
    const bus = gainNode(ev, 1);
    route(ev, bus, pos || null, 0.35, master);
    if (open) {
      const dur = rnd(0.55, 0.8);
      creak(ev, bus, t, dur, 85, 170, [700, 1500], [6, 9], 0.2);
      woodKnock(ev, bus, t + dur + rnd(0.04, 0.08), 0.3);           // tampa encosta no limite
    } else {
      const dur = rnd(0.22, 0.32);
      creak(ev, bus, t, dur, 95, 180, [750, 1600], [6, 9], 0.12);
      const tk = t + dur + rnd(0.04, 0.07);
      woodKnock(ev, bus, tk, 0.36);                                 // tampa batendo
      thump(ev, bus, tk, 95, 0.05, 0.25);
      const latch = [2350, 3720, 5100];                             // fecho de metal
      for (let i = 0; i < latch.length; i++) tone(ev, bus, tk + 0.035, latch[i], 'sine', 0.02, 0.001, 0.06);
    }
    finish(ev);
  }

  function woodKnock(ev, out, t, lvl) {
    burst(ev, out, t, 'bandpass', 1100, 1.5, lvl * 0.5, 0.012);
    tone(ev, out, t, rnd(180, 230), 'sine', lvl * 0.5, 0.001, 0.04);
    tone(ev, out, t, rnd(420, 520), 'sine', lvl * 0.25, 0.001, 0.025);
  }

  /* ---------------------------------------------------------------------------
     11. Cravo: cordas Karplus–Strong pré-renderizadas + partituras + sequenciador
     ------------------------------------------------------------------------- */

  /* Partituras: Mutopia Project (Allen Garvin), a partir da edição da Bach-Gesellschaft,
     domínio público. Notas extraídas dos arquivos MIDI/LilyPond da Mutopia:
       BWV Anh. 114 — https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=75
       BWV Anh. 115 — https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=76
     Conferidas com a tablatura de K. J. Manges (https://www.classtab.org/petzold_anh115_minuet_in_gm.txt)
     e com https://github.com/jeandeaual/lilypond-piano-bwvanh114-115 (CC0).

     Notação: NOTA+OITAVA (C4 = dó central; '#' sustenido, 'b' bemol); 'A+B' = acorde;
     'r' = pausa; '/4' semínima, '/8' colcheia, '/16' semicolcheia, '/2' mínima, '/2.'
     mínima pontuada (a duração vale até mudar); sufixo 'mo' = mordente (principal–inferior–
     principal), 'tr' = trilo curto começando na nota superior; '*N' repete o símbolo N vezes;
     '|' = barra de compasso (3/4, conferida na compilação). Forma: A A B B (com repetições).
     No c. 8 do BWV Anh. 114 a apojatura (si) está escrita já realizada: cai no tempo, 1 semínima. */
  const PIECES = [
    {
      id: 'minueto-sol',
      title: 'Minueto em Sol maior (BWV Anh. 114)',
      composer: 'Christian Petzold (atrib. a J. S. Bach)',
      bpm: 132,
      scale: [7, 9, 11, 0, 2, 4, 6],
      form: 'AABB',
      A: {
        rh: 'D5/4 G4/8 A4 B4 C5 | D5/4 G4 G4 | E5 C5/8mo D5 E5 F#5 | G5/4 G4 G4 | C5mo D5/8 C5 B4 A4 | ' +
          'B4/4 C5/8 B4 A4 G4 | F#4/4 G4/8 A4 B4 G4 | B4/4 A4/2 | D5/4 G4/8 A4 B4 C5 | D5/4 G4 G4 | ' +
          'E5 C5/8mo D5 E5 F#5 | G5/4 G4 G4 | C5mo D5/8 C5 B4 A4 | B4/4 C5/8 B4 A4 G4 | A4/4 B4/8 A4 G4 F#4 | G4/2.',
        lh: 'G3+B3+D4/2 A3/4 | B3/2. | C4 | B3 | A3 | G3 | D4/4 B3 G3 | D4 D3/8 C4 B3 A3 | B3/2 A3/4 | ' +
          'G3 B3 G3 | C4/2. | B3/4 C4/8 B3 A3 G3 | A3/2 F#3/4 | G3/2 B3/4 | C4 D4 D3 | G3/2 G2/4'
      },
      B: {
        rh: 'B5/4 G5/8 A5 B5 G5 | A5/4 D5/8 E5 F#5 D5 | G5/4 E5/8 F#5 G5 D5 | C#5/4 B4/8 C#5 A4/4 | ' +
          'A4/8 B4 C#5 D5 E5 F#5 | G5/4 F#5 E5 | F#5 A4 C#5 | D5/2. | D5/4 G4/8 F#4 G4/4 | E5 G4/8 F#4 G4/4 | ' +
          'D5 C5 B4 | A4/8 G4 F#4 G4 A4/4 | D4/8 E4 F#4 G4 A4 B4 | C5/4 B4tr A4 | B4/8 D5 G4/4 F#4 | B3+D4+G4/2.',
        lh: 'G3/2. | F#3 | E3/4 G3 E3 | A3/2 A2/4 | A3/2. | B3/4 D4 C#4 | D4 F#3 A3 | D4 D3 C4 | B3/2 B3/4 | ' +
          'C4/2 C4/4 | B3 A3 G3 | D4/2 r/4 | D3/2. | E3/4 G3 F#3 | G3 B2 D3 | G3 D3 G2',
        lh2: 'r/2.*8 | r/4 D4/2 | r/4 E4/2 | r/2.*2 | r/2 F#3/4 | r/2.*3'
      }
    },
    {
      id: 'minueto-sol-menor',
      title: 'Minueto em Sol menor (BWV Anh. 115)',
      composer: 'Christian Petzold (atrib. a J. S. Bach)',
      bpm: 128,
      scale: [7, 9, 10, 0, 2, 3, 5],
      form: 'AABB',
      A: {
        rh: 'Bb5/4 A5 G5 | A5 D5 D5 | G5 G4/8 A4 Bb4 C5 | D5/2. | Eb5/4 F5/8 Eb5 D5 C5 | D5/4 Eb5/8 D5 C5 Bb4 | ' +
          'C5/4 D5/8 C5 Bb4 C5 | A4/2.tr | Bb5/4 A5tr G5 | A5 D5 D5 | G5 G4/8 A4 Bb4 C5 | D5/2. | ' +
          'F5/4mo G5/8 F5 Eb5 D5 | Eb5/4 F5/8 Eb5 D5 C5 | D5/4 G5 C5tr | D4+F4+Bb4/2.',
        lh: 'G3/2. | F3 | Eb3 | D3/4 D4/8 C4 Bb3 A3 | G3+Bb3/2 A3/4 | Bb3/2 G3/4 | A3 F#3 G3 | D3 D4/8 C4 Bb3 A3 | ' +
          'G3/2. | F3 | Eb3 | D3/4 D4/8 C4 B3 A3 | B3+D4/2 G3/4 | C4 A3 F3 | Bb3 Eb3 F3+A3 | Bb3 Bb2/2'
      },
      B: {
        rh: 'D5/4 Bb4/8 C5 D5 E5 | F5/4 G5 A5 | Bb5 G5/8 A5 Bb5 G5 | A5/4 G5/8 A5 F5/4 | F4/8 G4 A4 Bb4 C5 D5 | ' +
          'Eb5/4 D5mo C5 | F5 Bb4 A4 | Bb4/2. | G4/4 D5/8 C5 D5/4 | G4 Eb5/8 D5 Eb5/4 | G4/8 D5 F#4 C5 G4 Bb4 | ' +
          'A4/2 r/4 | D4/8 E4 F#4 G4 A4 Bb4 | C5/4 Bb4 A4 | Bb4/8tr C5/16 D5 G4/4 F#4 | Bb3+D4+G4/2.',
        lh: 'Bb3/2. | A3/4 G3 F3 | G3 E3 C3 | F3/2 r/4 | A3 G3 F3 | G3 F3 Eb3 | D3 Eb3 F3 | Bb2 D4 C4 | ' +
          'B3+D4/2. | C4 | Bb3/4 A3 G3 | D4 A3/8 G3 F#3 E3 | D3/2 r/4 | Eb3 D3 C3 | Bb2 C3 D3 | G3 G2/2'
      }
    }
  ];

  const NOTE_PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const DUR_BEATS = { 1: 4, 2: 2, 4: 1, 8: 0.5, 16: 0.25 };
  const TOKEN = /^(r|[A-G][#b]?\d(?:\+[A-G][#b]?\d)*)(?:\/(1|2|4|8|16)(\.?))?(mo|tr)?(?:\*(\d+))?$/;
  const BAR_BEATS = 3;
  const HANDS = [['rh', 1], ['lh', 0.84], ['lh2', 0.8]];   // [voz, nível]: baixo um pouco mais discreto

  function parsePitch(s) {
    let pc = NOTE_PC[s[0]], i = 1;
    if (s[1] === '#') { pc += 1; i = 2; } else if (s[1] === 'b') { pc -= 1; i = 2; }
    return 12 * (parseInt(s.slice(i), 10) + 1) + pc;
  }

  /* Converte uma voz em notas { b: início (semínimas), d: duração, m: [midi], o, v }. */
  function parseVoice(str, out, beat0, v) {
    let beat = 0, dur = 1;
    const toks = str.split(/\s+/);
    for (let i = 0; i < toks.length; i++) {
      const tk = toks[i];
      if (!tk) continue;
      if (tk === '|') {
        if (Math.abs(beat / BAR_BEATS - Math.round(beat / BAR_BEATS)) > 1e-6) {
          throw new Error('compasso incompleto antes de "|" (tempo ' + beat + ')');
        }
        continue;
      }
      const m = TOKEN.exec(tk);
      if (!m) throw new Error('símbolo inválido na partitura: ' + tk);
      if (m[2]) dur = DUR_BEATS[m[2]] * (m[3] ? 1.5 : 1);
      const reps = m[5] ? parseInt(m[5], 10) : 1;
      const notes = m[1] === 'r' ? null : m[1].split('+').map(parsePitch);
      for (let r = 0; r < reps; r++) {
        if (notes) out.push({ b: beat0 + beat, d: dur, m: notes, o: m[4] || '', v: v });
        beat += dur;
      }
    }
    return beat;
  }

  /* vizinha diatônica (acima: dir = 1; abaixo: dir = -1) dentro da escala da peça */
  function neighbor(m, dir, scale) {
    for (let k = 1; k <= 2; k++) {
      const c = m + dir * k;
      if (scale.indexOf(((c % 12) + 12) % 12) >= 0) return c;
    }
    return m + dir;
  }

  /* Ornamentos realizados à maneira barroca, com notas rápidas de ~60 ms. */
  function expand(ev, t, d, m, o, scale, v) {
    const u = 0.06;
    if (o === 'mo' && d > 3 * u) {
      const lo = neighbor(m, -1, scale);
      ev.push({ t: t, d: u * 1.15, m: m, v: v });
      ev.push({ t: t + u, d: u * 1.15, m: lo, v: v * 0.9 });
      ev.push({ t: t + 2 * u, d: d - 2 * u, m: m, v: v });
    } else if (o === 'tr' && d > 2.5 * u) {
      const hi = neighbor(m, 1, scale);
      const pairs = clamp(Math.floor(Math.min(d * 0.65, 0.48) / (2 * u)), 1, 4);
      let tt = t;
      for (let i = 0; i < pairs; i++) {
        ev.push({ t: tt, d: u * 1.15, m: hi, v: v * (i ? 0.9 : 1) });
        tt += u;
        if (i < pairs - 1) {
          ev.push({ t: tt, d: u * 1.15, m: m, v: v * 0.9 });
          tt += u;
        }
      }
      ev.push({ t: tt, d: t + d - tt, m: m, v: v });
    } else {
      ev.push({ t: t, d: d, m: m, v: v });
    }
  }

  /* Compila a peça: expande as repetições, aplica andamento, ritardando final, articulação,
     acordes levemente arpejados e ornamentos. Resultado: eventos { t (s), d (s), m, v }. */
  function compilePiece(p) {
    const notes = [];
    let beat0 = 0;
    for (let i = 0; i < p.form.length; i++) {
      const sec = p[p.form[i]];
      let len = -1;
      for (let h = 0; h < HANDS.length; h++) {
        if (!sec[HANDS[h][0]]) continue;
        const l = parseVoice(sec[HANDS[h][0]], notes, beat0, HANDS[h][1]);
        if (len >= 0 && Math.abs(l - len) > 1e-6) throw new Error('vozes de tamanhos diferentes em ' + p.id);
        len = l;
      }
      beat0 += len;
    }
    const total = beat0;
    const spb = 60 / p.bpm;
    const ritFrom = total - 6;
    /* tempo (semínimas) → segundos; nos dois últimos compassos o andamento alarga até ~30% */
    const time = (b) => {
      const x = b - ritFrom;
      return (x <= 0 ? b : ritFrom + x + (0.3 * x * x * x) / 108) * spb;
    };
    const ev = [];
    let end = 0;
    for (let i = 0; i < notes.length; i++) {
      const n = notes[i];
      const t = time(n.b);
      let d = time(n.b + n.d) - t;
      /* o cravo não sustenta: um pequeno respiro antes da nota seguinte (o abafador cai);
         o acorde final fica soando um pouco mais */
      d = n.b + n.d >= total - 1e-6 ? d + 1.2 : d - clamp(d * 0.1, 0.012, 0.06);
      for (let k = 0; k < n.m.length; k++) {
        const off = n.m.length > 1 ? k * 0.016 : 0;     // arpejo sutil, do grave ao agudo
        expand(ev, t + off, Math.max(0.03, d - off), n.m[k], n.o, p.scale, n.v);
      }
      end = Math.max(end, t + d);
    }
    ev.sort((a, b) => a.t - b.t);
    p.notes = notes;
    p.events = ev;
    p.duration = end + 0.4;
  }

  const PIECE_BY_ID = {};
  const NEED = {};                 // duração máxima (s) que cada altura precisa ter no buffer
  for (let i = 0; i < PIECES.length; i++) {
    const p = PIECES[i];
    try {
      compilePiece(p);
      PIECE_BY_ID[p.id] = p;
      for (let k = 0; k < p.events.length; k++) {
        const e = p.events[k];
        NEED[e.m] = Math.min(4.5, Math.max(NEED[e.m] || 0, e.d + 0.45));
      }
    } catch (err) {
      if (W && W.console) W.console.warn('[Sound] partitura inválida (' + p.id + '):', err);
    }
  }

  /* Uma corda Karplus–Strong (versão estendida), somada em `out`:
     - excitação: ruído com o filtro-pente da posição de pinçada (o plectro de pena
       pinça perto da ponta → timbre anasalado característico do cravo);
     - malha: linha de atraso + filtro de amortecimento de 1 zero (perde agudos a cada volta)
       + passa-tudo de 1ª ordem para o atraso fracionário (afinação exata);
     - ganho de malha calculado para o tempo de decaimento (T60) desejado. */
  function ksString(out, sr, freq, beta, stretch, t60, amp) {
    const period = sr / freq;
    /* atraso total da malha = N (linha) + stretch (filtro) + D (passa-tudo) = período */
    let N = Math.floor(period - stretch - 0.15);
    if (N < 2) N = 2;
    const D = period - stretch - N;
    const C = (1 - D) / (1 + D);
    const w = TAU * freq / sr;
    const hMag = Math.sqrt((1 - stretch) * (1 - stretch) + stretch * stretch + 2 * stretch * (1 - stretch) * Math.cos(w));
    const rho = Math.min(0.99997, Math.pow(10, -3 / (t60 * freq)) / hMag);
    const line = new Float32Array(N);
    const noise = new Float32Array(N);
    for (let i = 0; i < N; i++) noise[i] = Math.random() * 2 - 1;
    const M = Math.max(1, Math.round(beta * N));
    for (let i = 0; i < N; i++) line[i] = noise[i] - noise[(i - M + N) % N];   // pente circular
    const a0 = 1 - stretch;
    let idx = 0, prev = 0, apX = 0, apY = 0;
    for (let n = 0; n < out.length; n++) {
      const x = line[idx];
      const lp = a0 * x + stretch * prev;           // amortecimento
      prev = x;
      const ap = C * lp + apX - C * apY;            // atraso fracionário
      apX = lp;
      apY = ap;
      line[idx] = rho * ap;
      out[n] += amp * x;
      if (++idx === N) idx = 0;
    }
  }

  /* Uma nota = dois coros de 8 pés (8' + 8'): quase em uníssono (batimento lento) e
     pinçados em pontos diferentes (um mais anasalado, outro mais redondo). */
  function renderNote(c, m, seconds) {
    const sr = c.sampleRate;
    const len = Math.max(64, Math.ceil(sr * seconds));
    const out = new Float32Array(len);
    const f = mtof(m);
    const oct = Math.log(f / 98) / Math.LN2;
    const stretch = clamp(0.42 - 0.085 * oct, 0.1, 0.42);      // agudos menos amortecidos
    const t60 = clamp(9 * Math.pow(220 / f, 0.55), 2.2, 14);    // graves sustentam mais
    ksString(out, sr, f * Math.pow(2, -0.8 / 1200), 0.115, stretch, t60, 1);
    ksString(out, sr, f * Math.pow(2, 1.2 / 1200), 0.19, Math.min(0.45, stretch * 1.12), t60 * 0.9, 0.8);
    /* normaliza pela energia do ataque, para notas de alturas diferentes soarem iguais */
    const n = Math.min(len, Math.floor(sr * 0.06));
    let e = 0;
    for (let i = 0; i < n; i++) e += out[i] * out[i];
    const g = (0.16 / (Math.sqrt(e / n) || 1)) * (1 + 0.12 * clamp((60 - m) / 24, -1, 1));
    const fi = Math.max(1, Math.floor(sr * 0.0004)), fo = Math.max(1, Math.floor(sr * 0.015));
    for (let i = 0; i < len; i++) {
      let k = g;
      if (i < fi) k *= i / fi;
      else if (i > len - fo) k *= (len - i) / fo;
      out[i] *= k;
    }
    const b = c.createBuffer(1, len, sr);
    b.getChannelData(0).set(out);
    return b;
  }

  const noteCache = {};
  const releaseCache = {};

  function noteBuffer(c, m) {
    const key = c.sampleRate + ':' + m;
    let b = noteCache[key];
    if (!b) {
      b = renderNote(c, m, NEED[m] || 2.5);
      noteCache[key] = b;
    }
    return b;
  }

  /* ruído de soltar a tecla: o saltarelo cai e o feltro abafa a corda ("toc" surdo) */
  function releaseBuffer(c) {
    const sr = c.sampleRate;
    if (releaseCache[sr]) return releaseCache[sr];
    const len = Math.floor(sr * 0.05);
    const b = c.createBuffer(1, len, sr);
    const d = b.getChannelData(0);
    let lp = 0, ph = 0;
    for (let i = 0; i < len; i++) {
      const t = i / sr;
      lp += 0.08 * ((Math.random() * 2 - 1) - lp);
      ph += TAU * 140 / sr;
      d[i] = lp * 2.5 * Math.exp(-t / 0.006) + Math.sin(ph) * 0.35 * Math.exp(-t / 0.012);
    }
    releaseCache[sr] = b;
    return b;
  }

  /* pré-renderiza as notas aos poucos depois do init (sem travar o jogo) */
  function prerenderHarpsichord() {
    const list = Object.keys(NEED).map(Number);
    let i = 0;
    const work = () => {
      if (!ctx || !ready) return;
      const t0 = Date.now();
      try {
        releaseBuffer(ctx);
        while (i < list.length && Date.now() - t0 < 6) noteBuffer(ctx, list[i++]);
      } catch (e) {
        return;
      }
      if (i < list.length) setTimeout(work, 16);
    };
    setTimeout(work, 250);
  }

  /* corpo do instrumento: ressonância grave do tampo harmônico e agudos domados */
  function harpChain(c, nodes) {
    const g = c.createGain();
    g.gain.value = 0.55;
    const body = c.createBiquadFilter();
    body.type = 'peaking';
    body.frequency.value = 210;
    body.Q.value = 0.8;
    body.gain.value = 3;
    const air = c.createBiquadFilter();
    air.type = 'highshelf';
    air.frequency.value = 7000;
    air.gain.value = -4;
    g.connect(body);
    body.connect(air);
    nodes.push(g, body, air);
    return g;
  }

  function playNote(c, dest, e, t0, human) {
    const b = noteBuffer(c, e.m);
    const t = Math.max(c.currentTime, t0 + e.t + (human ? rnd(-0.004, 0.004) : 0));
    const v = e.v * (human ? rnd(0.93, 1.04) : 1);
    const tau = 0.016 + 0.03 * clamp((62 - e.m) / 24, 0, 1);    // abafadores mais lentos nos graves
    const tOff = t + e.d;
    const s = c.createBufferSource();
    s.buffer = b;
    const g = c.createGain();
    g.gain.value = v;
    g.gain.setValueAtTime(v, t);
    g.gain.setTargetAtTime(0, tOff, tau);
    s.connect(g);
    g.connect(dest);
    s.start(t);
    s.stop(Math.min(t + b.duration, tOff + tau * 7));
    s.onended = () => {
      s.disconnect();
      g.disconnect();
    };
    const rs = c.createBufferSource();
    rs.buffer = releaseBuffer(c);
    if (human) rs.playbackRate.value = rnd(0.9, 1.1);
    const rg = c.createGain();
    rg.gain.value = 0.05 * v;
    rs.connect(rg);
    rg.connect(dest);
    rs.start(tOff);
    rs.onended = () => {
      rs.disconnect();
      rg.disconnect();
    };
  }

  /* Sequenciador com "olhar à frente": agenda as notas ~1 s antes, com horários exatos
     do relógio de áudio (ctx.currentTime), alimentado por um timer e pelo update(). */
  const LOOKAHEAD = 1.0;
  const harp = { on: false, piece: null, i: 0, t0: 0, end: 0, input: null, nodes: null, timer: 0 };

  function harpPlay(id, pos) {
    if (!ready) return 0;
    const p = PIECE_BY_ID[id];
    if (!p) return 0;
    harpStop();
    resume();
    const ev = newEv();
    const input = harpChain(ctx, ev.nodes);
    route(ev, ev.nodes[ev.nodes.length - 1], pos || null, 0.55, master);
    harp.on = true;
    harp.piece = p;
    harp.i = 0;
    harp.input = input;
    harp.nodes = ev.nodes;
    harp.t0 = ctx.currentTime + 0.15;
    harp.end = harp.t0 + p.duration;
    pumpHarp();
    harp.timer = setInterval(pumpGuarded, 60);
    return p.duration;
  }

  function pumpHarp() {
    if (!harp.on || !ctx) return;
    const now = ctx.currentTime;
    const ev = harp.piece.events;
    while (harp.i < ev.length) {
      const e = ev[harp.i];
      const t = harp.t0 + e.t;
      if (t > now + LOOKAHEAD) break;
      if (t > now - 0.25) playNote(ctx, harp.input, e, harp.t0, true);   // muito atrasada: pula
      harp.i++;
    }
    if (now > harp.end) endHarp(3.5);
  }
  const pumpGuarded = guard('harpsichord', pumpHarp);

  function endHarp(tail) {
    harp.on = false;
    if (harp.timer) {
      clearInterval(harp.timer);
      harp.timer = 0;
    }
    const nodes = harp.nodes;
    harp.nodes = null;
    harp.input = null;
    if (nodes) setTimeout(() => disconnectAll(nodes), tail * 1000);
  }

  function harpStop() {
    if (!harp.on) return;
    const input = harp.input;
    if (input && ctx) {
      const now = ctx.currentTime;
      input.gain.cancelScheduledValues(now);
      input.gain.setValueAtTime(input.gain.value, now);
      input.gain.setTargetAtTime(0, now, 0.05);
    }
    endHarp(0.7);
  }

  function harpIsPlaying() {
    return !!(harp.on && ctx && ctx.currentTime < harp.end);
  }

  /* ---------------------------------------------------------------------------
     12. Volume e depuração
     ------------------------------------------------------------------------- */
  function setVolume(v) {
    const x = num(v, NaN);
    if (x !== x) return;
    volume = clamp(x, 0, 1);
    if (!ready) return;
    /* curva perceptual (v²) e suavização para não estalar */
    master.gain.setTargetAtTime(volume * volume, ctx.currentTime, 0.06);
  }

  /* Métricas de um buffer renderizado (testes automatizados). */
  function analyse(b, info) {
    let sum = 0, peak = 0, nan = 0, zc = 0, last = 0, count = 0;
    for (let ch = 0; ch < b.numberOfChannels; ch++) {
      const d = b.getChannelData(ch);
      let prev = 0;
      for (let i = 0; i < d.length; i++) {
        const x = d[i];
        if (x !== x || !isFinite(x)) {
          nan++;
          continue;
        }
        sum += x * x;
        count++;
        const a = Math.abs(x);
        if (a > peak) peak = a;
        if (a > 0.003 && i > last) last = i;
        if ((x >= 0) !== (prev >= 0)) zc++;
        prev = x;
      }
    }
    info.rms = Math.sqrt(sum / Math.max(1, count));
    info.peak = peak;
    info.nan = nan;
    info.active = last / b.sampleRate;                                   // até onde há sinal > -50 dB
    info.brightness = (zc / Math.max(1, count)) * b.sampleRate / 2;      // ≈ frequência média (Hz)
    return info;
  }

  /* Dispara um efeito num OfflineAudioContext trocando o contexto global por um instante
     (as funções de evento são síncronas, então a troca é segura). */
  function renderSfxOffline(off, target, info) {
    const parts = target.split(':');
    if (parts[0] !== 'sfx' || !parts[1]) return false;
    const saved = [ctx, ready, master, reverbIn, outBus, inBus, T.lastStep];
    const rtBuffers = buf.mono;
    ctx = off;
    ready = true;
    master = off.createGain();
    master.connect(off.destination);
    reverbIn = off.createGain();
    const conv = off.createConvolver();
    conv.buffer = irBuffer || impulseResponse(off, 2.6);
    const w = off.createGain();
    w.gain.value = 0.35;
    reverbIn.connect(conv);
    conv.connect(w);
    w.connect(master);
    outBus = master;
    inBus = master;
    T.lastStep = -1e9;
    if (!rtBuffers) buildBuffers();
    let ok = true;
    try {
      const pos = { x: 0, y: 1.6, z: -3 };
      const arg = parts[2];
      switch (parts[1]) {
        case 'step': footstep(arg, false, false); break;
        case 'run': footstep(arg, true, false); break;
        case 'land': footstep(arg, false, true); break;
        case 'ui': ui(arg); break;
        case 'bell': bell(num(+arg, 2)); break;
        case 'chime': clockChime(num(+arg, 3), pos); break;
        case 'thunder': thunder(); break;
        case 'door': door(pos); break;
        case 'globe': globeSpin(pos); break;
        case 'chest': chestLid(arg !== 'close', pos); break;
        default: ok = false;
      }
    } finally {
      ctx = saved[0];
      ready = saved[1];
      master = saved[2];
      reverbIn = saved[3];
      outBus = saved[4];
      inBus = saved[5];
      T.lastStep = saved[6];
    }
    info.kind = 'sfx';
    return ok;
  }

  /* _debugRender(alvo, segundos): alvo = id de peça do cravo ou 'sfx:<efeito>[:arg]'
     (ex.: 'sfx:step:gravel', 'sfx:ui:page', 'sfx:door'). Resolve { rms, peak, nan, active,
     brightness, duration?, notes? }. Não exige init(). */
  function debugRender(target, seconds) {
    return new Promise((resolve, reject) => {
      try {
        if (!OAC) throw new Error('OfflineAudioContext indisponível');
        const secs = clamp(num(seconds, 4), 0.1, 120);
        const sr = ctx ? ctx.sampleRate : 44100;
        const off = new OAC(2, Math.ceil(secs * sr), sr);
        const info = { target: String(target), seconds: secs };
        const piece = PIECE_BY_ID[target];
        if (piece) {
          const nodes = [];
          const input = harpChain(off, nodes);
          nodes[nodes.length - 1].connect(off.destination);
          let n = 0;
          for (let i = 0; i < piece.events.length; i++) {
            const e = piece.events[i];
            if (e.t > secs) break;
            playNote(off, input, e, 0.02, false);
            n++;
          }
          info.duration = piece.duration;
          info.notes = piece.events.length;
          info.rendered = n;
        } else if (!renderSfxOffline(off, String(target), info)) {
          throw new Error('alvo desconhecido: ' + target);
        }
        const done = (b) => resolve(analyse(b, info));
        const p = off.startRendering();
        if (p && typeof p.then === 'function') p.then(done, reject);
        else off.oncomplete = (e) => done(e.renderedBuffer);
      } catch (err) {
        reject(err);
      }
    });
  }

  /* nível RMS instantâneo da saída (para testes no navegador) */
  function debugLevel() {
    if (!ready) return 0;
    if (!meter) {
      meter = ctx.createAnalyser();
      meter.fftSize = 2048;
      meterData = new Float32Array(meter.fftSize);
      post.connect(meter);
    }
    meter.getFloatTimeDomainData(meterData);
    let s = 0;
    for (let i = 0; i < meterData.length; i++) s += meterData[i] * meterData[i];
    return Math.sqrt(s / meterData.length);
  }

  /* notas da partitura (em semínimas, sem ornamentos expandidos) — para conferência */
  function debugScore(id) {
    const p = PIECE_BY_ID[id];
    if (!p) return null;
    return p.notes.map((n) => ({ b: n.b, d: n.d, m: n.m.slice(), o: n.o }));
  }

  /* ---------------------------------------------------------------------------
     13. API pública
     ------------------------------------------------------------------------- */
  function ifReady(fn) {
    return function () {
      if (!ready) return undefined;
      return fn.apply(this, arguments);
    };
  }

  return {
    init: guard('init', init, false),
    setVolume: guard('setVolume', setVolume),
    setListener: guard('setListener', setListener),
    update: guard('update', update),
    step: guard('step', ifReady((surface, run) => footstep(surface, !!run, false))),
    land: guard('land', ifReady((surface) => footstep(surface, false, true))),
    ui: guard('ui', ui),
    bell: guard('bell', bell),
    clockChime: guard('clockChime', clockChime),
    thunder: guard('thunder', thunder),
    door: guard('door', door),
    globeSpin: guard('globeSpin', globeSpin),
    chestLid: guard('chestLid', chestLid),
    harpsichord: {
      pieces: PIECES.filter((p) => PIECE_BY_ID[p.id]).map((p) => ({
        id: p.id,
        title: p.title,
        composer: p.composer,
        duration: Math.round(p.duration * 10) / 10
      })),
      play: guard('harpsichord.play', harpPlay, 0),
      stop: guard('harpsichord.stop', harpStop),
      isPlaying: guard('harpsichord.isPlaying', harpIsPlaying, false)
    },
    isReady: () => ready,
    _debugRender: debugRender,
    _debugLevel: guard('_debugLevel', debugLevel, 0),
    _debugScore: guard('_debugScore', debugScore, null)
  };
})();
