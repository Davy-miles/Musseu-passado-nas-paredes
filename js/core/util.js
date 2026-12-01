/* =============================================================================
   util.js — utilitários gerais (sem dependência do three.js)
   -----------------------------------------------------------------------------
   Matemática, números aleatórios com semente, ruído procedural, canvas,
   armazenamento local, avisos de erro e um barramento de eventos.
   Tudo aqui é global (scripts clássicos compartilham o escopo).
   ========================================================================== */
'use strict';

/* ---------- atalhos ---------- */
const $ = (id) => document.getElementById(id);

/* ---------- matemática ---------- */
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
/** smoothstep: 0 abaixo de a, 1 acima de b, curva suave entre eles */
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/** aproximação exponencial independente da taxa de quadros */
const damp = (a, b, lambda, dt) => lerp(a, b, 1 - Math.exp(-lambda * dt));
/** menor diferença entre dois ângulos (radianos), no intervalo [-π, π] */
const angleDelta = (from, to) => { let d = (to - from) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };

/** gerador pseudoaleatório determinístico (Park–Miller); mesma semente → mesma sequência */
function RNG(seed) {
  let s = Math.floor(Math.abs(seed)) % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => (s = s * 16807 % 2147483647) / 2147483647;
}
/** hash 2D barato em [0,1) */
const hash2 = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };

/* ---------- ruído de valor TILEÁVEL (período inteiro), usado nas texturas procedurais ---------- */
function makeNoise(seed) {
  const r = RNG(seed), P = new Float32Array(65536);
  for (let i = 0; i < P.length; i++) P[i] = r();
  const n = (x, y, per) => {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const x0 = ((xi % per) + per) % per, x1 = (x0 + 1) % per, y0 = ((yi % per) + per) % per, y1 = (y0 + 1) % per;
    const a = P[y0 * 256 + x0], b = P[y0 * 256 + x1], c = P[y1 * 256 + x0], d = P[y1 * 256 + x1];
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
  /** fbm: soma de oitavas; x,y em "células", per = período em células (para repetir sem emenda) */
  n.f = (x, y, per, oct) => {
    let s = 0, a = .5, t = 0, f = 1;
    for (let o = 0; o < (oct || 5); o++) { s += a * n(x * f, y * f, per * f); t += a; a *= .5; f *= 2; }
    return s / t;
  };
  return n;
}
const NZ = makeNoise(11);
const mixc = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

/* ---------- canvas ---------- */
function mkCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d')];
}
/** escreve texto com quebra de linha automática; devolve o número de linhas */
function wrapText(g, text, x, y, maxW, lineH, center) {
  const words = String(text).split(' '), lines = [];
  let line = '';
  for (const w of words) {
    const t = line ? line + ' ' + w : w;
    if (g.measureText(t).width > maxW && line) { lines.push(line); line = w; } else line = t;
  }
  lines.push(line);
  const y0 = center ? y - (lines.length - 1) * lineH / 2 : y;
  lines.forEach((l, i) => g.fillText(l, x, y0 + i * lineH));
  return lines.length;
}

/* ---------- texto ---------- */
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtHour = (h) => { const hh = Math.floor(((h % 24) + 24) % 24), mm = Math.floor((h % 1) * 60); return String(hh).padStart(2, '0') + ':' + String(mm).padStart(2, '0'); };

/* ---------- armazenamento local (prefixo mantido da versão 11 para não perder o progresso) ---------- */
const Store = {
  prefix: 'mc2_',
  get(k, d) {
    try { const v = localStorage.getItem(this.prefix + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; }
  },
  set(k, v) { try { localStorage.setItem(this.prefix + k, JSON.stringify(v)); } catch (e) { /* modo privado */ } },
  remove(k) { try { localStorage.removeItem(this.prefix + k); } catch (e) { /* ignora */ } }
};

/* ---------- avisos: erros não derrubam o museu, viram um ícone discreto ---------- */
const WARN = [];
function warn(msg) {
  WARN.push(String(msg));
  try { console.warn('[museu]', msg); } catch (e) { /* sem console */ }
  const b = $('warn');
  if (b) { b.hidden = false; b.textContent = '⚠ ' + WARN.length; }
}
/** executa fn protegendo contra exceções (registra um aviso com o nome da etapa) */
function safe(name, fn) {
  try { return fn(); } catch (e) { warn(name + ': ' + ((e && e.message) || e)); return null; }
}
window.addEventListener('error', (e) => warn((e.message || 'erro') + (e.filename ? ' (' + e.filename.split('/').pop() + ':' + (e.lineno || '?') + ')' : '')));
window.addEventListener('unhandledrejection', (e) => warn('promessa: ' + ((e.reason && e.reason.message) || e.reason)));

/* ---------- barramento de eventos (desacopla os módulos) ---------- */
const Events = {
  h: {},
  on(name, fn) { (this.h[name] = this.h[name] || []).push(fn); return fn; },
  off(name, fn) { const l = this.h[name]; if (l) { const i = l.indexOf(fn); if (i >= 0) l.splice(i, 1); } },
  emit(name, arg) { (this.h[name] || []).slice().forEach((fn) => safe('evento ' + name, () => fn(arg))); }
};

/** espera o próximo quadro de animação (usado para não travar a tela durante a construção) */
const nextFrame = () => new Promise((r) => requestAnimationFrame(() => r()));
