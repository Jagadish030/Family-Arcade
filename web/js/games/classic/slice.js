/* Slice Fest: fruit is thrown up; move your blade (where the phone points) fast through it.
   Classic: the team can drop only a few fruit. Rush: 60 s with freeze, frenzy and double fruit.
   Calm: 90 s, no firecrackers. Slicing a firecracker costs points and stuns your blade. */
import { C, W, H, uiText, keyCircle, arena, roundRect } from '../../tv/fx2d.js';
const mix = (hex, to, k) => { const n = parseInt(hex.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255; const m = (c) => Math.round(c + (to - c) * k); return `rgb(${m(r)},${m(g)},${m(b)})`; };
const lighten = (h, k) => mix(h, 255, k), darken = (h, k) => mix(h, 0, k);
import { rand, pick, clamp } from '../../core/util.js';

const FRUITS = [
  { id: 'mango', r: 56, skin: '#ffb000', flesh: '#ffd35a', seed: '#e8a400', leaf: '#12a150', oval: 1.25 },
  { id: 'melon', r: 74, skin: '#12a150', flesh: '#ff4d6a', seed: '#111111', stripe: '#0b6e35' },
  { id: 'orange', r: 52, skin: '#ff8a1a', flesh: '#ffb45a', seed: '#fff1c0' },
  { id: 'coconut', r: 60, skin: '#6b3b1f', flesh: '#f4e9d4', seed: '#e9dcc1' },
  { id: 'pome', r: 54, skin: '#c8102e', flesh: '#ff5a76', seed: '#ffd0da', crown: true },
  { id: 'guava', r: 50, skin: '#9cd64b', flesh: '#ff9aa8', seed: '#f4e9d4' },
];

export default async function create(ctx) {
  const cv = ctx.canvas2d(), ps = ctx.players, A = ctx.audio, D = ctx.D, mode = ctx.mode;
  const S = new Map(ps.map((p) => [p, { score: 0, sliced: 0, bombs: 0, bestCombo: 0, trail: [], stun: 0, x: W / 2, y: H / 2, swing: [] }]));
  ctx.hud.players(ps, { digits: 4 });
  ctx.layout(null, { kind: 'buttons', hint: 'Point at the TV and sweep fast through the fruit.', buttons: [], big: 'Your phone is the blade', touch: { mode: 'slash', label: 'Swipe through the fruit', hint: 'The pad is the TV: swipe your finger through the fruit' } });
  const bg = document.createElement('canvas'); bg.width = W; bg.height = H; paintBg(bg.getContext('2d'));
  const splat = document.createElement('canvas'); splat.width = W / 2; splat.height = H / 2; const sg = splat.getContext('2d');
  const items = [], halves = [];
  let time = mode === 'arcade' ? 60 : mode === 'zen' ? 90 : 0, drops = 0, maxDrops = 3 + Math.max(0, ps.length - 1), started = false, over = false;
  let waveT = 1, freeze = 0, frenzy = 0, double = 0;

  (async () => {
    ctx.hud.banner(mode === 'classic' ? 'Classic' : mode === 'arcade' ? 'Rush' : 'Calm', { sub: mode === 'zen' ? 'No crackers. Just fruit.' : 'Never slice the firecrackers', ms: 2200 });
    await ctx.wait(2.4); await ctx.hud.countdown(3); started = true; A.music.play(mode === 'zen' ? 'chill' : 'action');
  })();

  function launch(kind, x) {
    const f = kind === 'gold' ? { id: 'gold', r: 48 } : kind === 'bomb' ? { id: 'bomb', r: 50 } : kind === 'freeze' ? { id: 'freeze', r: 52 } : kind === 'frenzy' ? { id: 'frenzy', r: 52 } : kind === 'double' ? { id: 'double', r: 52 } : pick(FRUITS);
    const sx = x != null ? x : rand(260, W - 260);
    items.push({ f, x: sx, y: H + 80, vx: (W / 2 - sx) * rand(.15, .5) + rand(-120, 120), vy: -rand(1300, 1650) * Math.sqrt(D * .9 + .1), rot: rand(0, 6), vr: rand(-3, 3), alive: true });
  }
  function wave() {
    const n = Math.round(rand(1, 3 + D * 1.5));
    for (let i = 0; i < n; i++) setTimeout(() => { if (!over) launch(Math.random() < (mode === 'zen' ? 0 : .13 * D) ? 'bomb' : 'fruit'); }, i * rand(90, 260));
    if (mode === 'arcade' && Math.random() < .14) launch(pick(['freeze', 'frenzy', 'double']));
    if (Math.random() < .07) setTimeout(() => !over && launch('gold'), 400);
  }

  function shade(g, r, ov, base, rim) { // a lit sphere: light from the top left, deep at the rim
    const gr = g.createRadialGradient(-r * .35 * ov, -r * .4, r * .08, 0, 0, r * 1.05 * Math.max(1, ov));
    gr.addColorStop(0, lighten(base, .45)); gr.addColorStop(.45, base); gr.addColorStop(1, rim || darken(base, .55)); return gr;
  }
  function drawFruit(g, f, r, rot, half = 0) {
    g.save(); g.rotate(rot);
    if (f.id === 'bomb') { // a red paper firecracker with a lit fuse
      const gr = g.createLinearGradient(-r * .55, 0, r * .55, 0); gr.addColorStop(0, '#7a0f12'); gr.addColorStop(.35, '#e2352b'); gr.addColorStop(.6, '#ff6a4d'); gr.addColorStop(1, '#5c0a0c');
      g.fillStyle = gr; roundRect(g, -r * .55, -r, r * 1.1, r * 2, 10); g.fill();
      g.fillStyle = 'rgba(246,196,83,.9)'; g.fillRect(-r * .55, -r * .2, r * 1.1, r * .4);
      g.strokeStyle = '#3a2a1a'; g.lineWidth = 4; g.beginPath(); g.moveTo(0, -r); g.quadraticCurveTo(r * .4, -r * 1.4, r * .2, -r * 1.6); g.stroke();
      const s = 1 + Math.sin(performance.now() / 40) * .3; g.globalCompositeOperation = 'lighter';
      const sp = g.createRadialGradient(r * .2, -r * 1.6, 0, r * .2, -r * 1.6, 26 * s); sp.addColorStop(0, '#fff'); sp.addColorStop(.3, '#ffcf5a'); sp.addColorStop(1, 'rgba(255,120,40,0)');
      g.fillStyle = sp; g.beginPath(); g.arc(r * .2, -r * 1.6, 26 * s, 0, 7); g.fill();
      g.restore(); return;
    }
    if (['freeze', 'frenzy', 'double', 'gold'].includes(f.id)) {
      const col = { freeze: '#4cc9ff', frenzy: '#f6c453', double: '#ff4d8d', gold: '#ffd76a' }[f.id];
      g.shadowColor = col; g.shadowBlur = 34;
      g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, k = i % 2 ? r * .55 : r * 1.1; g.lineTo(Math.cos(a) * k, Math.sin(a) * k); } g.closePath();
      g.fillStyle = shade(g, r, 1, col); g.fill(); g.shadowBlur = 0;
      g.font = `600 ${r * .62}px Teko`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#10131f'; g.fillText({ freeze: 'ICE', frenzy: 'X5', double: 'X2', gold: '+50' }[f.id], 0, 4);
      g.restore(); return;
    }
    const ov = f.oval || 1;
    if (half) { // cut face: skin rim, wet flesh, seeds
      const a0 = half > 0 ? Math.PI : 0, a1 = half > 0 ? Math.PI * 2 : Math.PI;
      g.beginPath(); g.ellipse(0, 0, r * ov, r, 0, a0, a1); g.closePath(); g.fillStyle = shade(g, r, ov, f.skin); g.fill();
      g.beginPath(); g.ellipse(0, 0, r * ov * .86, r * .86, 0, a0, a1); g.closePath();
      const fl = g.createRadialGradient(0, 0, 4, 0, 0, r); fl.addColorStop(0, lighten(f.flesh, .35)); fl.addColorStop(1, f.flesh); g.fillStyle = fl; g.fill();
      g.fillStyle = f.seed; for (let i = -2; i <= 2; i++) { g.beginPath(); g.ellipse(i * r * .25, half * -r * .3, 4, 7, 0, 0, Math.PI * 2); g.fill(); }
      g.restore(); return;
    }
    g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = 24; g.shadowOffsetY = 10;
    g.beginPath(); g.ellipse(0, 0, r * ov, r, 0, 0, Math.PI * 2); g.fillStyle = shade(g, r, ov, f.skin); g.fill();
    g.shadowColor = 'transparent';
    if (f.stripe) { g.save(); g.clip(); g.strokeStyle = f.stripe; g.globalAlpha = .55; g.lineWidth = 11; for (let i = -3; i <= 3; i++) { g.beginPath(); g.moveTo(i * r * .32, -r); g.quadraticCurveTo(i * r * .45, 0, i * r * .32, r); g.stroke(); } g.restore(); }
    if (f.id === 'coconut') { g.save(); g.clip(); g.strokeStyle = 'rgba(30,15,5,.35)'; g.lineWidth = 2; for (let i = 0; i < 26; i++) { const a = rand(0, 6.28); g.beginPath(); g.moveTo(Math.cos(a) * r * .2, Math.sin(a) * r * .2); g.lineTo(Math.cos(a) * r, Math.sin(a) * r); g.stroke(); } g.restore(); }
    g.fillStyle = 'rgba(255,255,255,.38)'; g.beginPath(); g.ellipse(-r * .34 * ov, -r * .4, r * .16, r * .26, -.6, 0, Math.PI * 2); g.fill();
    if (f.leaf) { const lg = g.createLinearGradient(r * .1, -r * 1.1, r * .5, -r * .9); lg.addColorStop(0, '#2fb36a'); lg.addColorStop(1, '#14683e'); g.fillStyle = lg; g.beginPath(); g.ellipse(r * .3, -r * 1.02, 22, 9, -.5, 0, Math.PI * 2); g.fill(); }
    if (f.crown) { g.fillStyle = darken(f.skin, .3); g.beginPath(); g.moveTo(-14, -r + 4); g.lineTo(-10, -r - 16); g.lineTo(-2, -r - 6); g.lineTo(6, -r - 18); g.lineTo(12, -r + 4); g.fill(); }
    g.restore();
  }

  function sliceItem(it, p, dirx, diry) {
    it.alive = false; const s = S.get(p);
    if (it.f.id === 'bomb') {
      s.bombs++; s.score = Math.max(0, s.score - 100); ctx.hud.score(p, s.score); s.stun = 1.2;
      A.sfx('boom'); cv.shake(22); ctx.hud.flash('#fff', .6); ctx.buzz(p, [150, 60, 150]);
      cv.particles.burst(it.x, it.y, { n: 60, colors: [C.gold, C.red, C.paper, C.ink], speed: 900, size: 12 });
      cv.pop(it.x, it.y - 60, '-100', { color: C.paper, shadow: C.red, size: 70 });
      return 0;
    }
    if (it.f.id === 'freeze') { freeze = 4; A.sfx('freeze'); ctx.hud.banner('Freeze!', { ms: 900 }); }
    if (it.f.id === 'frenzy') { frenzy = 4; A.sfx('power'); ctx.hud.banner('Frenzy!', { ms: 900 }); }
    if (it.f.id === 'double') { double = 6; A.sfx('power', { pitch: 1.3 }); ctx.hud.banner('Double!', { ms: 900 }); }
    s.sliced++;
    const pts = (it.f.id === 'gold' ? 50 : 10) * (double > 0 ? 2 : 1); if (it.f.id === 'gold') { A.sfx('coin'); cv.pop(it.x, it.y - 70, '+50', { color: C.gold, size: 66 }); } s.score += pts; ctx.hud.score(p, s.score);
    A.sfx('slice', { pitch: rand(.85, 1.2) }); ctx.buzz(p, 18);
    const ang = Math.atan2(diry, dirx);
    for (const side of [-1, 1]) halves.push({ f: it.f, x: it.x, y: it.y, vx: it.vx * .5 + Math.cos(ang + Math.PI / 2) * side * 260, vy: it.vy * .3 + Math.sin(ang + Math.PI / 2) * side * 260 - 100, rot: ang, vr: side * rand(2, 5), side, t: 0 });
    if (it.f.flesh) { sg.fillStyle = it.f.flesh; sg.globalAlpha = .55; for (let i = 0; i < 9; i++) { sg.beginPath(); sg.arc(it.x / 2 + rand(-40, 40), it.y / 2 + rand(-40, 40), rand(4, 22), 0, 7); sg.fill(); } sg.globalAlpha = 1; }
    cv.particles.burst(it.x, it.y, { n: 16, colors: [it.f.flesh || C.paper, it.f.skin || C.gold], speed: 600, size: 10 });
    return 1;
  }

  function end() {
    if (over) return; over = true; A.music.stop(.8); ctx.hud.timer(null);
    ctx.hud.banner(mode === 'classic' ? 'Basket empty!' : 'Time!', { ms: 1400 });
    const ranking = ps.map((p) => { const s = S.get(p); return { p, score: s.score, line: `${s.sliced} fruit · best combo ${s.bestCombo}${s.bombs ? ` · ${s.bombs} crackers` : ''}`, best: ctx.best(p, s.score) }; }).sort((a, b) => b.score - a.score);
    ctx.finish({ ranking });
  }

  function paintBg(g) { // a dark lit stage: the fruit is the colour
    arena(g, '#2a1426');
  }

  return {
    update(dt) {
      const g = cv.begin(dt); g.drawImage(bg, 0, 0); g.drawImage(splat, 0, 0, W, H);
      const slow = freeze > 0 ? .35 : 1; const sdt = dt * slow;
      if (started && !over) {
        if (mode !== 'classic') { time -= dt; ctx.hud.timer(time); if (time <= 0) end(); }
        else ctx.hud.timer(maxDrops - drops, { label: 'misses left' });
        freeze = Math.max(0, freeze - dt); frenzy = Math.max(0, frenzy - dt); double = Math.max(0, double - dt);
        waveT -= dt; if (waveT <= 0) { wave(); waveT = rand(1.3, 2.4) / D; }
        if (frenzy > 0 && Math.random() < dt * 8) launch('fruit', rand(100, 400) * (Math.random() < .5 ? 1 : -1) + (Math.random() < .5 ? 0 : W));
      }
      for (const it of items) {
        if (!it.alive) continue; it.vy += 1500 * sdt; it.x += it.vx * sdt; it.y += it.vy * sdt; it.rot += it.vr * sdt;
        if (it.y > H + 140 && it.vy > 0) { it.alive = false; if (it.f.id !== 'bomb' && FRUITS.includes(it.f) && mode === 'classic' && started && !over) { drops++; A.sfx('miss'); ctx.hud.flash(C.red, .2); if (drops >= maxDrops) end(); } }
      }
      // blades
      for (const p of ps) {
        const s = S.get(p); s.stun = Math.max(0, s.stun - dt);
        const [ux, uy] = p.m.screen(false); const x = clamp(ux, -.1, 1.1) * W, y = clamp(uy, -.1, 1.1) * H;
        const px = s.x, py = s.y; s.x = x; s.y = y;
        const spd = Math.hypot(x - px, y - py) / Math.max(dt, .001);
        const cutting = spd > 1050 && s.stun <= 0 && started && !over && p.connected;
        s.trail.push({ x, y, t: 0, c: cutting }); if (s.trail.length > 12) s.trail.shift();
        for (const tp of s.trail) tp.t += dt;
        if (cutting) {
          let n = 0;
          for (const it of items) { if (!it.alive) continue; const r = it.f.r + 26; const dx = x - px, dy = y - py, l2 = dx * dx + dy * dy; const t = clamp(((it.x - px) * dx + (it.y - py) * dy) / (l2 || 1), 0, 1); if (Math.hypot(px + dx * t - it.x, py + dy * t - it.y) < r) n += sliceItem(it, p, dx, dy); }
          if (n) { s.swing.push(...Array(n).fill(ctx.time)); }
        }
        s.swing = s.swing.filter((t) => ctx.time - t < .35);
        if (!cutting && s.swing.length >= 3) { const c = s.swing.length; s.bestCombo = Math.max(s.bestCombo, c); const bonus = c * c * 5; s.score += bonus; ctx.hud.score(p, s.score); cv.pop(x, y - 60, `${c} combo +${bonus}`, { size: 56 + c * 4 }); cv.shake(4 + c); A.sfx('combo', { n: c }); s.swing = []; }
        else if (!cutting && s.swing.length) s.swing = [];
      }
      for (const it of items) if (it.alive) { g.save(); g.translate(it.x, it.y); drawFruit(g, it.f, it.f.r, it.rot); g.restore(); }
      for (let i = halves.length - 1; i >= 0; i--) { const h = halves[i]; h.t += sdt; h.vy += 1500 * sdt; h.x += h.vx * sdt; h.y += h.vy * sdt; h.rot += h.vr * sdt; g.save(); g.translate(h.x, h.y); drawFruit(g, h.f, h.f.r, h.rot, h.side); g.restore(); if (h.y > H + 200) halves.splice(i, 1); }
      for (let i = items.length - 1; i >= 0; i--) if (!items[i].alive) items.splice(i, 1);
      for (const p of ps) {
        const s = S.get(p), tr = s.trail; if (tr.length < 2) continue;
        g.lineCap = 'round'; g.lineJoin = 'round';
        for (let i = 1; i < tr.length; i++) { const a = tr[i - 1], b = tr[i]; const w = (i / tr.length) * (b.c ? 26 : 10); if (w < 1) continue; g.save(); g.globalCompositeOperation = 'lighter'; g.shadowColor = p.color.hex; g.shadowBlur = b.c ? 24 : 8; g.strokeStyle = b.c ? p.color.hex : 'rgba(220,230,255,.35)'; g.lineWidth = w; g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke(); if (b.c) { g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = w * .3; g.stroke(); } g.restore(); }
        const l = tr[tr.length - 1]; keyCircle(g, l.x, l.y, 11, s.stun > 0 ? '#444a5c' : p.color.hex, 0);
        if (s.stun > 0) uiText(g, 'stunned', l.x, l.y - 36, { size: 26 });
      }
      if (freeze > 0) { g.fillStyle = 'rgba(46,197,240,.12)'; g.fillRect(0, 0, W, H); }
      cv.end(dt);
    },
    destroy() {},
  };
}
