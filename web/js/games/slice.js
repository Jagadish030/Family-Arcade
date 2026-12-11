/* Slice Fest: fruit is thrown up; move your blade (where the phone points) fast through it.
   Classic: the team can drop only a few fruit. Rush: 60 s with freeze, frenzy and double fruit.
   Calm: 90 s, no firecrackers. Slicing a firecracker costs points and stuns your blade. */
import { C, W, H, uiText, keyCircle, arena } from '../tv/fx2d.js';
import { rand, pick, clamp } from '../core/util.js';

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
  ctx.layout(null, { kind: 'buttons', hint: 'Point at the TV and sweep fast through the fruit.', buttons: [], big: 'Your phone is the blade' });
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
    const f = kind === 'bomb' ? { id: 'bomb', r: 50 } : kind === 'freeze' ? { id: 'freeze', r: 52 } : kind === 'frenzy' ? { id: 'frenzy', r: 52 } : kind === 'double' ? { id: 'double', r: 52 } : pick(FRUITS);
    const sx = x != null ? x : rand(260, W - 260);
    items.push({ f, x: sx, y: H + 80, vx: (W / 2 - sx) * rand(.15, .5) + rand(-120, 120), vy: -rand(1300, 1650) * Math.sqrt(D * .9 + .1), rot: rand(0, 6), vr: rand(-3, 3), alive: true });
  }
  function wave() {
    const n = Math.round(rand(1, 3 + D * 1.5));
    for (let i = 0; i < n; i++) setTimeout(() => { if (!over) launch(Math.random() < (mode === 'zen' ? 0 : .13 * D) ? 'bomb' : 'fruit'); }, i * rand(90, 260));
    if (mode === 'arcade' && Math.random() < .14) launch(pick(['freeze', 'frenzy', 'double']));
  }

  function drawFruit(g, f, r, rot, half = 0) {
    g.save(); g.rotate(rot);
    if (f.id === 'bomb') {
      g.fillStyle = C.red; g.strokeStyle = C.ink; g.lineWidth = 6; g.beginPath(); g.rect(-r * .55, -r, r * 1.1, r * 2); g.fill(); g.stroke();
      g.fillStyle = C.gold; g.fillRect(-r * .55, -r * .25, r * 1.1, r * .5); g.strokeRect(-r * .55, -r * .25, r * 1.1, r * .5);
      g.strokeStyle = C.ink; g.lineWidth = 5; g.beginPath(); g.moveTo(0, -r); g.quadraticCurveTo(r * .4, -r * 1.4, r * .2, -r * 1.6); g.stroke();
      const s = 1 + Math.sin(performance.now() / 40) * .3; g.fillStyle = C.gold; g.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, k = i % 2 ? 6 : 16 * s; g.lineTo(r * .2 + Math.cos(a) * k, -r * 1.6 + Math.sin(a) * k); } g.fill();
      g.restore(); return;
    }
    if (['freeze', 'frenzy', 'double'].includes(f.id)) {
      const col = { freeze: C.sky, frenzy: C.gold, double: C.pink }[f.id];
      g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, k = i % 2 ? r * .55 : r * 1.1; g.lineTo(Math.cos(a) * k, Math.sin(a) * k); } g.closePath();
      g.fillStyle = col; g.fill(); g.lineWidth = 6; g.strokeStyle = C.ink; g.stroke();
      g.font = `600 ${r * .62}px Teko`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = C.ink; g.fillText({ freeze: 'ice', frenzy: 'x5', double: 'x2' }[f.id], 0, 4);
      g.restore(); return;
    }
    const ov = f.oval || 1;
    if (half) { // cut face
      g.beginPath(); g.ellipse(0, 0, r * ov, r, 0, half > 0 ? Math.PI : 0, half > 0 ? Math.PI * 2 : Math.PI); g.closePath(); g.fillStyle = f.skin; g.fill(); g.lineWidth = 6; g.strokeStyle = C.ink; g.stroke();
      g.beginPath(); g.ellipse(0, 0, r * ov * .84, r * .84, 0, half > 0 ? Math.PI : 0, half > 0 ? Math.PI * 2 : Math.PI); g.closePath(); g.fillStyle = f.flesh; g.fill();
      g.fillStyle = f.seed; for (let i = -2; i <= 2; i++) { g.beginPath(); g.ellipse(i * r * .25, half * -r * .3, 5, 8, 0, 0, Math.PI * 2); g.fill(); }
      g.restore(); return;
    }
    g.beginPath(); g.ellipse(0, 0, r * ov, r, 0, 0, Math.PI * 2); g.fillStyle = f.skin; g.fill();
    if (f.stripe) { g.save(); g.clip(); g.strokeStyle = f.stripe; g.lineWidth = 12; for (let i = -3; i <= 3; i++) { g.beginPath(); g.moveTo(i * r * .32, -r); g.quadraticCurveTo(i * r * .45, 0, i * r * .32, r); g.stroke(); } g.restore(); g.beginPath(); g.ellipse(0, 0, r * ov, r, 0, 0, Math.PI * 2); }
    g.lineWidth = 6; g.strokeStyle = C.ink; g.stroke();
    g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.ellipse(-r * .35, -r * .38, r * .2, r * .32, -.6, 0, Math.PI * 2); g.fill();
    if (f.leaf) { g.fillStyle = f.leaf; g.beginPath(); g.ellipse(r * .3, -r * 1.02, 22, 10, -.5, 0, Math.PI * 2); g.fill(); g.lineWidth = 4; g.stroke(); }
    if (f.crown) { g.fillStyle = f.skin; g.beginPath(); g.moveTo(-14, -r + 4); g.lineTo(-10, -r - 18); g.lineTo(-2, -r - 6); g.lineTo(6, -r - 20); g.lineTo(12, -r + 4); g.fill(); g.lineWidth = 4; g.stroke(); }
    if (f.id === 'coconut') { g.fillStyle = C.ink; for (const [a, b] of [[-12, -18], [12, -18], [0, -2]]) { g.beginPath(); g.arc(a, b, 6, 0, 7); g.fill(); } }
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
    const pts = 10 * (double > 0 ? 2 : 1); s.score += pts; ctx.hud.score(p, s.score);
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
        const cutting = spd > 1500 && s.stun <= 0 && started && !over && p.connected;
        s.trail.push({ x, y, t: 0, c: cutting }); if (s.trail.length > 12) s.trail.shift();
        for (const tp of s.trail) tp.t += dt;
        if (cutting) {
          let n = 0;
          for (const it of items) { if (!it.alive) continue; const r = it.f.r + 12; const dx = x - px, dy = y - py, l2 = dx * dx + dy * dy; const t = clamp(((it.x - px) * dx + (it.y - py) * dy) / (l2 || 1), 0, 1); if (Math.hypot(px + dx * t - it.x, py + dy * t - it.y) < r) n += sliceItem(it, p, dx, dy); }
          if (n) { s.swing.push(...Array(n).fill(ctx.time)); }
        }
        s.swing = s.swing.filter((t) => ctx.time - t < .35);
        if (!cutting && s.swing.length >= 3) { const c = s.swing.length; s.bestCombo = Math.max(s.bestCombo, c); s.score += c * 10; ctx.hud.score(p, s.score); cv.pop(x, y - 60, `${c} combo +${c * 10}`, { size: 60 }); A.sfx('combo', { n: c }); s.swing = []; }
        else if (!cutting && s.swing.length) s.swing = [];
      }
      for (const it of items) if (it.alive) { g.save(); g.translate(it.x, it.y); drawFruit(g, it.f, it.f.r, it.rot); g.restore(); }
      for (let i = halves.length - 1; i >= 0; i--) { const h = halves[i]; h.t += sdt; h.vy += 1500 * sdt; h.x += h.vx * sdt; h.y += h.vy * sdt; h.rot += h.vr * sdt; g.save(); g.translate(h.x, h.y); drawFruit(g, h.f, h.f.r, h.rot, h.side); g.restore(); if (h.y > H + 200) halves.splice(i, 1); }
      for (let i = items.length - 1; i >= 0; i--) if (!items[i].alive) items.splice(i, 1);
      for (const p of ps) {
        const s = S.get(p), tr = s.trail; if (tr.length < 2) continue;
        g.lineCap = 'round'; g.lineJoin = 'round';
        for (let i = 1; i < tr.length; i++) { const a = tr[i - 1], b = tr[i]; const w = (i / tr.length) * (b.c ? 26 : 10); if (w < 1) continue; g.strokeStyle = C.ink; g.lineWidth = w + 8; g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke(); g.strokeStyle = b.c ? p.color.hex : 'rgba(244,233,212,.5)'; g.lineWidth = w; g.stroke(); }
        const l = tr[tr.length - 1]; keyCircle(g, l.x, l.y, 12, s.stun > 0 ? C.ink : p.color.hex, 4);
        if (s.stun > 0) uiText(g, 'stunned', l.x, l.y - 36, { size: 26 });
      }
      if (freeze > 0) { g.fillStyle = 'rgba(46,197,240,.12)'; g.fillRect(0, 0, W, H); }
      cv.end(dt);
    },
    destroy() {},
  };
}
