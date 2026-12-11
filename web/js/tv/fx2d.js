/* 2D canvas kit for the flat games. Everything is drawn in a 1920x1080 design space and scaled.
   Includes soft-lit drawing helpers (contact edges, glow marks, Teko lettering) and pooled light particles. */
import { shapePath } from '../core/art.js';

/* premium night palette (names kept from the printed version so every game keeps working) */
export const C = { blue: '#17244f', deep: '#0e1638', night: '#070b1e', pink: '#e0306f', gold: '#f2b33d', green: '#22a86b', red: '#e0463a', sky: '#3bb4e6', ink: '#0a0e1a', paper: '#eceae4', paper2: '#d9d5cc' };
const EDGE = 'rgba(0,0,0,.42)'; // soft contact edge instead of a black keyline
export const W = 1920, H = 1080;

export class Canvas2D {
  constructor(root, { scale = 1 } = {}) {
    this.root = root; this.canvas = document.createElement('canvas'); this.canvas.className = 'stage2d'; root.prepend(this.canvas);
    this.g = this.canvas.getContext('2d', { alpha: false }); this.levels = [1, .8, .66]; this.level = Number(sessionStorage.getItem('ka.q2d') || 0); this.userScale = scale;
    this.ft = []; this.lastAdapt = 0; this.particles = new Particles2D(); this.pops = [];
    this.shakeAmt = 0; this.shakeT = 0;
    this.resize = this.resize.bind(this); addEventListener('resize', this.resize); this.resize();
  }
  resize() {
    const w = this.root.clientWidth || innerWidth, h = this.root.clientHeight || innerHeight;
    const k = this.levels[this.level] * this.userScale; this.cw = Math.round(1920 * k); this.ch = Math.round(1080 * k);
    this.canvas.width = this.cw; this.canvas.height = this.ch; this.canvas.style.width = '100%'; this.canvas.style.height = '100%';
    this.k = this.cw / W; void w; void h;
  }
  begin(dt) {
    const g = this.g; g.setTransform(this.k, 0, 0, this.k, 0, 0);
    if (this.shakeT > 0) { this.shakeT -= dt; const a = this.shakeAmt * Math.max(0, this.shakeT) * 4; g.translate((Math.random() - .5) * a, (Math.random() - .5) * a); }
    return g;
  }
  end(dt) {
    const g = this.g; this.particles.update(dt); this.particles.draw(g);
    this.pops = this.pops.filter((p) => { p.t += dt; return p.t < p.life; });
    for (const p of this.pops) drawPop(g, p);
    this.adapt(dt);
  }
  shake(a = 14, t = .25) { if (document.body.classList.contains('calm')) a *= .25; this.shakeAmt = Math.max(this.shakeAmt, a); this.shakeT = t; }
  pop(x, y, text, { color = C.gold, shadow = C.pink, size = 64, life = .9 } = {}) { this.pops.push({ x, y, text, color, shadow, size, life, t: 0 }); }
  adapt(dt) {
    this.ft.push(dt); if (this.ft.length > 90) this.ft.shift();
    const t = performance.now(); if (t - this.lastAdapt < 2000 || this.ft.length < 60) return;
    const avg = this.ft.reduce((a, b) => a + b, 0) / this.ft.length;
    if (avg > 1 / 48 && this.level < this.levels.length - 1) { this.level++; this.lastAdapt = t; this.ft = []; this.resize(); sessionStorage.setItem('ka.q2d', this.level); }
    else if (avg < 1 / 58 && this.level > 0 && t - this.lastAdapt > 9000) { this.level--; this.lastAdapt = t; this.ft = []; this.resize(); sessionStorage.setItem('ka.q2d', this.level); }
  }
  dispose() { removeEventListener('resize', this.resize); this.canvas.remove(); }
}

function drawPop(g, p) {
  const k = p.t / p.life, s = k < .15 ? .6 + k / .15 * .55 : 1.15 - (k - .15) * .2, a = k > .7 ? 1 - (k - .7) / .3 : 1;
  g.save(); g.globalAlpha = a; g.translate(p.x, p.y - k * 70); g.scale(s, s);
  g.font = `600 ${p.size * 1.15}px Teko`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.shadowColor = 'rgba(0,0,0,.65)'; g.shadowBlur = p.size * .25; g.shadowOffsetY = p.size * .05;
  g.fillStyle = p.color; g.fillText(p.text, 0, p.size * .08);
  g.restore();
}

/* ---------- drawing helpers ---------- */
let htPat = null;
export function halftone(g, color = 'rgba(0,0,0,.25)', cell = 9, r = 1.6) {
  color = 'rgba(255,255,255,.03)'; r = 1; // the dot screen is now a barely-there texture
  if (!htPat || htPat._c !== color) { const c = document.createElement('canvas'); c.width = c.height = cell; const x = c.getContext('2d'); x.fillStyle = color; x.beginPath(); x.arc(cell / 2, cell / 2, r, 0, Math.PI * 2); x.fill(); htPat = g.createPattern(c, 'repeat'); htPat._c = color; }
  return htPat;
}
/** stage background: the colour as a lit floor (lighter centre, deep edges) */
export function board(g, color = C.blue) { g.fillStyle = color; g.fillRect(0, 0, W, H); const r = g.createRadialGradient(W / 2, H * .45, 80, W / 2, H / 2, W * .7); r.addColorStop(0, 'rgba(255,255,255,.1)'); r.addColorStop(1, 'rgba(0,0,0,.55)'); g.fillStyle = r; g.fillRect(0, 0, W, H); }
/** Premium stage backdrop: deep tinted gradient, two slow sweeping light beams, a floor glow and a vignette. */
export function arena(g, tint = C.blue, t = now2()) {
  const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#05070f'); bg.addColorStop(.55, tint); bg.addColorStop(1, '#04060c');
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  g.save(); g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 2; i++) { const a = Math.sin(t * .23 + i * 2.1) * .35 + (i ? .25 : -.25); g.save(); g.translate(W * (.3 + i * .4), -60); g.rotate(a);
    const bm = g.createLinearGradient(0, 0, 0, H * 1.3); bm.addColorStop(0, 'rgba(180,200,255,.10)'); bm.addColorStop(1, 'rgba(180,200,255,0)'); g.fillStyle = bm;
    g.beginPath(); g.moveTo(-30, 0); g.lineTo(30, 0); g.lineTo(260, H * 1.3); g.lineTo(-260, H * 1.3); g.fill(); g.restore(); }
  const fl = g.createRadialGradient(W / 2, H * 1.02, 40, W / 2, H * 1.02, W * .55); fl.addColorStop(0, 'rgba(255,255,255,.10)'); fl.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = fl; g.fillRect(0, H * .4, W, H * .6);
  g.restore();
  const v = g.createRadialGradient(W / 2, H / 2, H * .35, W / 2, H / 2, W * .72); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.6)'); g.fillStyle = v; g.fillRect(0, 0, W, H);
}
const now2 = () => performance.now() / 1000;
/** A rounded card with a soft shadow and a fine top highlight (replaces the keyline paper labels). */
export function card(g, x, y, w, h, { fill = C.paper, r = 22, shadow = .5 } = {}) {
  g.save(); g.shadowColor = `rgba(0,0,0,${shadow})`; g.shadowBlur = 40; g.shadowOffsetY = 14; roundRect(g, x, y, w, h, r); g.fillStyle = fill; g.fill(); g.restore();
  g.save(); roundRect(g, x + .5, y + .5, w - 1, h - 1, r); g.lineWidth = 1.5; g.strokeStyle = 'rgba(255,255,255,.16)'; g.stroke(); g.restore();
}
export function keyCircle(g, x, y, r, fill, line = 5, stroke = C.ink) { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); if (fill) { g.fillStyle = fill; g.fill(); } if (line) { g.lineWidth = Math.max(1.5, line * .45); g.strokeStyle = stroke === C.ink ? EDGE : stroke; g.stroke(); } }
export function keyRect(g, x, y, w, h, fill, line = 5) { g.beginPath(); g.rect(x, y, w, h); if (fill) { g.fillStyle = fill; g.fill(); } if (line) { g.lineWidth = Math.max(1.5, line * .45); g.strokeStyle = EDGE; g.stroke(); } }
export function roundRect(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
export function letter(g, text, x, y, { size = 72, color = C.gold, shadow = C.pink, align = 'center', stroke = true } = {}) {
  g.save(); g.font = `600 ${size * 1.15}px Teko`; g.textAlign = align; g.textBaseline = 'middle'; void shadow;
  if (stroke) { g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = size * .22; g.shadowOffsetY = size * .04; }
  g.fillStyle = color; g.fillText(text, x, y + size * .08); g.restore();
}
export function uiText(g, text, x, y, { size = 30, color = C.paper, weight = 700, align = 'center', base = 'middle' } = {}) { g.save(); g.font = `${weight} ${size}px Hind`; g.textAlign = align; g.textBaseline = base; g.fillStyle = color; g.fillText(text, x, y); g.restore(); }
const pathCache = new Map();
/** A player's mark (their shape) as a crosshair/pointer. */
export function drawMark(g, color, x, y, r, { fill = true, ring = false, alpha = 1 } = {}) {
  const key = color.shape; let p = pathCache.get(key); if (!p) { p = new Path2D(shapePath(color.shape, 0, 0, 1)); pathCache.set(key, p); }
  g.save(); g.globalAlpha = alpha; g.translate(x, y); g.scale(r, r);
  if (ring) { g.lineWidth = 3 / r; g.strokeStyle = color.hex; g.beginPath(); g.arc(0, 0, 1.75, 0, Math.PI * 2); g.stroke(); }
  if (fill) { g.shadowColor = color.hex; g.shadowBlur = 14; g.fillStyle = color.hex; g.fill(p); g.shadowBlur = 0; }
  g.lineWidth = 2 / r; g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineJoin = 'round'; g.stroke(p);
  g.restore();
}
export function crosshair(g, color, x, y, { r = 26, firing = 0 } = {}) {
  g.save(); g.translate(x, y);
  const k = 1 + firing * .25;
  g.shadowColor = color.hex; g.shadowBlur = 16;
  g.lineWidth = 4; g.strokeStyle = color.hex; g.beginPath(); g.arc(0, 0, r * 1.6 * k, 0, Math.PI * 2); g.stroke();
  for (let i = 0; i < 4; i++) { g.save(); g.rotate(i * Math.PI / 2); g.lineWidth = 4; g.strokeStyle = color.hex; g.beginPath(); g.moveTo(0, -r * 2.3 * k); g.lineTo(0, -r * 1.2 * k); g.stroke(); g.restore(); }
  g.restore();
  drawMark(g, color, x, y, r * .42);
}

export class Particles2D {
  constructor(max = 900) { this.p = []; this.max = max; }
  burst(x, y, { n = 20, colors = [C.gold, C.pink], speed = 500, life = .7, gravity = 900, size = 9, shape = 'dot', drag = 1.5 } = {}) {
    for (let i = 0; i < n; i++) {
      if (this.p.length >= this.max) this.p.shift();
      const a = Math.random() * Math.PI * 2, s = speed * (.3 + Math.random() * .7);
      this.p.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - speed * .2, life: life * (.6 + Math.random() * .4), t: 0, c: colors[i % colors.length], size: size * (.6 + Math.random() * .7), g: gravity, shape, rot: Math.random() * 6, vr: (Math.random() - .5) * 12, drag });
    }
  }
  update(dt) { this.p = this.p.filter((q) => { q.t += dt; if (q.t >= q.life) return false; q.vy += q.g * dt; q.vx *= 1 - q.drag * dt; q.vy *= 1 - q.drag * dt * .5; q.x += q.vx * dt; q.y += q.vy * dt; q.rot += q.vr * dt; return true; }); }
  draw(g) {
    for (const q of this.p) {
      const a = 1 - q.t / q.life; g.globalAlpha = Math.min(1, a * 1.6); g.fillStyle = q.c;
      if (q.shape === 'dot') { g.globalCompositeOperation = 'lighter'; g.beginPath(); g.arc(q.x, q.y, q.size * (.5 + a * .5), 0, Math.PI * 2); g.fill(); g.globalCompositeOperation = 'source-over'; }
      else { g.save(); g.translate(q.x, q.y); g.rotate(q.rot); g.fillRect(-q.size / 2, -q.size / 4, q.size, q.size / 2); g.restore(); }
    }
    g.globalAlpha = 1;
  }
}
