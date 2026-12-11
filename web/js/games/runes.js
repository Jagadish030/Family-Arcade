/* Rune Caster: hold CAST, draw a rune in the air with the phone, let go to cast.
   circle = ice, triangle = fire, zigzag = lightning, square = shield, V = heal.
   Defend: spirits drift down three lanes toward the gate; each shows the rune that breaks it.
   Speed Cast: cast the shown sequence as fast as you can.  Duel (2P): attack, shield and heal. */
import { C, W, H, uiText, letter, drawMark, keyCircle } from '../tv/fx2d.js';
import { clamp, rand, pick, shuffle } from '../core/util.js';

/* ---------------- a small unistroke recogniser (resample, normalise, compare) ---------------- */
const N = 48;
function resample(pts, n = N) {
  let len = 0; for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  const I = len / (n - 1); if (!I) return null; let D = 0; const out = [pts[0]]; const p = pts.map((q) => q.slice());
  for (let i = 1; i < p.length; i++) { const d = Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); if (D + d >= I) { const t = (I - D) / d; const q = [p[i - 1][0] + t * (p[i][0] - p[i - 1][0]), p[i - 1][1] + t * (p[i][1] - p[i - 1][1])]; out.push(q); p.splice(i, 0, q); D = 0; } else D += d; }
  while (out.length < n) out.push(p[p.length - 1]); return out.slice(0, n);
}
function normalise(pts) {
  let minx = 1e9, miny = 1e9, maxx = -1e9, maxy = -1e9; for (const [x, y] of pts) { minx = Math.min(minx, x); maxx = Math.max(maxx, x); miny = Math.min(miny, y); maxy = Math.max(maxy, y); }
  const s = Math.max(maxx - minx, maxy - miny) || 1; let cx = 0, cy = 0; const q = pts.map(([x, y]) => [(x - minx) / s, (y - miny) / s]); for (const [x, y] of q) { cx += x; cy += y; } cx /= q.length; cy /= q.length;
  return q.map(([x, y]) => [x - cx, y - cy]);
}
const TPL = (() => {
  const T = [];
  const add = (name, pts) => { const r = resample(pts); T.push({ name, p: normalise(r) }); T.push({ name, p: normalise(resample(pts.slice().reverse())) }); };
  const circ = (a0, dir) => Array.from({ length: 40 }, (_, i) => { const a = a0 + dir * i / 39 * Math.PI * 2; return [Math.cos(a), Math.sin(a)]; });
  add('ice', circ(-Math.PI / 2, 1)); add('ice', circ(Math.PI / 2, 1)); add('ice', circ(0, 1)); add('ice', circ(Math.PI, 1));
  add('fire', [[0, -1], [.9, .7], [-.9, .7], [0, -1]]); add('fire', [[-.9, .7], [0, -1], [.9, .7], [-.9, .7]]); add('fire', [[.9, .7], [-.9, .7], [0, -1], [.9, .7]]);
  add('bolt', [[-1, -.6], [1, -.6], [-1, .6], [1, .6]]); add('bolt', [[-1, -1], [0, .2], [0, -.2], [1, 1]]); add('bolt', [[-1, -.3], [-.3, .4], [.3, -.4], [1, .3]]);
  add('shield', [[-1, -1], [1, -1], [1, 1], [-1, 1], [-1, -1]]); add('shield', [[1, -1], [1, 1], [-1, 1], [-1, -1], [1, -1]]); add('shield', [[-1, 1], [-1, -1], [1, -1], [1, 1], [-1, 1]]);
  add('heal', [[-1, -1], [0, 1], [1, -1]]); add('heal', [[-1, -.6], [-.1, 1], [1, -1.2]]);
  return T;
})();
function recognise(raw) {
  if (raw.length < 8) return null; const r = resample(raw); if (!r) return null; const p = normalise(r);
  let best = null, bd = 1e9;
  for (const t of TPL) { let d = 0; for (let i = 0; i < N; i++) d += Math.hypot(p[i][0] - t.p[i][0], p[i][1] - t.p[i][1]); d /= N; if (d < bd) { bd = d; best = t.name; } }
  return bd < .24 ? best : null;
}
const SPELL = {
  ice: { name: 'Ice', ink: C.sky, glyph: 'circle' }, fire: { name: 'Fire', ink: C.red, glyph: 'triangle' }, bolt: { name: 'Lightning', ink: C.gold, glyph: 'bolt' },
  shield: { name: 'Shield', ink: C.paper, glyph: 'square' }, heal: { name: 'Heal', ink: C.green, glyph: 'v' },
};
function glyph(g, kind, x, y, r, color = C.paper, lw = 8) {
  g.save(); g.translate(x, y); g.lineWidth = lw; g.strokeStyle = color; g.lineJoin = 'round'; g.lineCap = 'round'; g.beginPath();
  if (kind === 'ice') g.arc(0, 0, r, 0, Math.PI * 2);
  else if (kind === 'fire') { g.moveTo(0, -r); g.lineTo(r * .9, r * .7); g.lineTo(-r * .9, r * .7); g.closePath(); }
  else if (kind === 'bolt') { g.moveTo(-r, -r * .6); g.lineTo(r, -r * .6); g.lineTo(-r, r * .6); g.lineTo(r, r * .6); }
  else if (kind === 'shield') g.rect(-r * .85, -r * .85, r * 1.7, r * 1.7);
  else { g.moveTo(-r, -r * .8); g.lineTo(0, r * .8); g.lineTo(r, -r * .8); }
  g.stroke(); g.restore();
}

export default async function create(ctx) {
  const cv = ctx.canvas2d(), ps = ctx.players, A = ctx.audio, D = ctx.D, mode = ctx.mode;
  const S = new Map(ps.map((p, i) => [p, { score: 0, cur: null, trail: [], frozen: 0, shield: 0, hp: 100, wins: 0, idx: 0, done: 0, casts: 0, hits: 0, side: i }]));
  ctx.hud.players(ps, { digits: mode === 'speed' ? 3 : 4, label: mode === 'duel' ? 'health' : null });
  ctx.layout(null, { kind: 'buttons', hint: 'Hold CAST, draw the rune in the air, let go.', buttons: [{ id: 'cast', label: 'CAST', sub: 'hold and draw' }] });
  const bg = document.createElement('canvas'); bg.width = W; bg.height = H; paintNight(bg.getContext('2d'));
  let started = false, over = false, hearts = 5, wave = 0, spawnT = 0, toSpawn = 0, time = 0;
  const foes = []; const bolts = []; const seq = shuffle(['ice', 'fire', 'bolt', 'shield', 'heal', 'ice', 'fire', 'bolt', 'heal', 'shield', 'fire', 'bolt']).slice(0, Math.round(10 * D));
  const LANES = [560, 960, 1360];

  (async () => {
    ctx.hud.banner(mode === 'defense' ? 'Defend the Gate' : mode === 'speed' ? 'Speed Cast' : 'Duel', { sub: 'Circle ice · Triangle fire · Zigzag lightning · Square shield · V heal', ms: 3200 });
    await ctx.wait(3.4); await ctx.hud.countdown(3); started = true; A.music.play(mode === 'duel' ? 'tension' : 'action');
    if (mode === 'defense') nextWave();
    if (mode === 'duel') for (const p of ps) ctx.hud.score(p, 100);
  })();

  function nextWave() { wave++; toSpawn = 4 + wave * 2; spawnT = 1; ctx.hud.banner(`Wave ${wave}`, { ms: 1200 }); }
  function spawnFoe() {
    const kinds = wave < 2 ? ['ice', 'fire'] : wave < 3 ? ['ice', 'fire', 'bolt'] : ['ice', 'fire', 'bolt'];
    const lane = Math.floor(Math.random() * 3);
    foes.push({ x: LANES[lane] + rand(-60, 60), y: -80, lane, weak: pick(kinds), hp: wave > 3 && Math.random() < .3 ? 2 : 1, vy: (38 + wave * 7) * D, wob: rand(0, 6), slow: 0, alive: true, hitT: 0 });
  }

  function cast(p, kind) {
    const s = S.get(p); s.casts++;
    A.sfx('spell', { pitch: { ice: 1.2, fire: .8, bolt: 1.5, shield: 1, heal: 1.1 }[kind] });
    const sp = SPELL[kind]; const [ux, uy] = p.m.screen();
    cv.particles.burst(ux * W, uy * H, { n: 26, colors: [sp.ink, C.paper], speed: 500, gravity: 0 });
    cv.pop(ux * W, uy * H - 60, sp.name, { color: sp.ink, shadow: C.ink, size: 56 });
    if (mode === 'defense') {
      if (kind === 'shield') { hearts = hearts; s.shield = 4; return; }
      if (kind === 'heal') { if (hearts < 5) { hearts++; A.sfx('coin'); } return; }
      const target = foes.filter((f) => f.alive && f.weak === kind).sort((a, b) => b.y - a.y)[0];
      if (!target) { A.sfx('miss'); return; }
      bolts.push({ x: ux * W, y: uy * H, t: target, kind, ink: sp.ink, p });
    } else if (mode === 'speed') {
      if (s.idx >= seq.length) return;
      if (kind === seq[s.idx]) { s.idx++; s.hits++; A.sfx('coin', { pitch: 1 + s.idx * .03 }); ctx.buzz(p, 25); ctx.hud.score(p, s.idx); if (s.idx >= seq.length) { s.done = time; cv.pop(W / 2, H / 2, `${p.name}: ${time.toFixed(1)} s`, { size: 80 }); if (ps.every((q) => S.get(q).idx >= seq.length)) end(); } }
      else { A.sfx('miss'); ctx.buzz(p, 120); }
    } else { // duel
      const foe = ps.find((q) => q !== p); if (!foe) return; const fs = S.get(foe);
      if (kind === 'shield') { s.shield = 3; return; }
      if (kind === 'heal') { s.hp = Math.min(100, s.hp + 12); ctx.hud.score(p, s.hp); return; }
      const dmg = { fire: 18, bolt: 12, ice: 10 }[kind];
      bolts.push({ x: s.side ? W - 300 : 300, y: 620, tx: fs.side ? W - 300 : 300, ty: 600, kind, ink: sp.ink, p, foe, dmg, sp: kind === 'bolt' ? 2600 : 1500 });
    }
  }

  function end(lost) {
    if (over) return; over = true; A.music.stop(.8); ctx.hud.timer(null); ctx.hud.prompt(null);
    let ranking;
    if (mode === 'defense') { ranking = ps.map((p) => ({ p, score: S.get(p).score, line: `${S.get(p).hits} spirits broken · wave ${wave}` })); ctx.hud.banner(lost ? 'The gate fell' : 'Gate saved!', { ms: 1600, tone: lost ? 'bad' : 'good' }); }
    else if (mode === 'speed') ranking = ps.map((p) => { const s = S.get(p); const sc = s.done ? Math.max(1, Math.round(1000 - s.done * 10)) : s.idx; return { p, score: sc, display: s.done ? +s.done.toFixed(1) : s.idx, line: s.done ? `${s.done.toFixed(1)} seconds for ${seq.length} runes` : `${s.idx} of ${seq.length} runes` }; });
    else ranking = ps.map((p) => ({ p, score: S.get(p).hp, line: `${Math.max(0, Math.round(S.get(p).hp))} health left` }));
    ranking.forEach((r) => { r.best = ctx.best(r.p, r.score); });
    ctx.finish({ ranking: ranking.sort((a, b) => b.score - a.score) });
  }

  function paintNight(g) {
    const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#05081a'); gr.addColorStop(1, '#1d2452'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    g.fillStyle = C.paper; for (let i = 0; i < 120; i++) { g.globalAlpha = rand(.2, .8); g.fillRect(rand(0, W), rand(0, H * .7), 3, 3); } g.globalAlpha = 1;
    keyCircle(g, 1650, 170, 80, C.paper, 6); keyCircle(g, 1680, 150, 70, '#0e1a66', 0);
    if (mode === 'defense') {
      for (const x of LANES) { g.strokeStyle = 'rgba(244,233,212,.1)'; g.lineWidth = 140; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H - 140); g.stroke(); }
      // the gate (a temple-style arch)
      g.fillStyle = C.ink; g.fillRect(0, H - 150, W, 150); g.fillStyle = C.red; g.fillRect(0, H - 140, W, 140);
      for (const x of [300, 1620]) { g.fillStyle = C.ink; g.fillRect(x - 46, H - 400, 92, 260); g.fillStyle = C.gold; g.fillRect(x - 36, H - 390, 72, 250); }
      g.fillStyle = C.ink; g.fillRect(220, H - 450, 1480, 70); g.fillStyle = C.gold; g.fillRect(232, H - 440, 1456, 50);
      g.fillStyle = C.pink; for (let x = 260; x < 1680; x += 80) { g.beginPath(); g.arc(x, H - 390, 14, 0, Math.PI); g.fill(); }
    } else {
      g.fillStyle = C.ink; g.fillRect(0, H - 200, W, 200); g.fillStyle = C.deep; g.fillRect(0, H - 190, W, 190);
    }
  }

  function drawFoe(g, f) {
    const y = f.y, x = f.x + Math.sin(f.wob) * 18, a = f.hitT > 0 ? .5 : 1;
    g.save(); g.globalAlpha = a;
    g.beginPath(); g.moveTo(x - 50, y + 40); g.quadraticCurveTo(x - 56, y - 60, x, y - 62); g.quadraticCurveTo(x + 56, y - 60, x + 50, y + 40);
    for (let i = 0; i < 4; i++) g.quadraticCurveTo(x + 50 - i * 25 - 12, y + 62, x + 50 - (i + 1) * 25, y + 40);
    g.fillStyle = f.slow > 0 ? '#bfe9f7' : '#ece4ff'; g.fill(); g.lineWidth = 6; g.strokeStyle = C.ink; g.stroke();
    g.fillStyle = C.ink; g.beginPath(); g.ellipse(x - 17, y - 18, 8, 12, 0, 0, Math.PI * 2); g.ellipse(x + 17, y - 18, 8, 12, 0, 0, Math.PI * 2); g.fill();
    keyCircle(g, x, y - 112, 34, C.ink, 0); glyph(g, f.weak, x, y - 112, 18, SPELL[f.weak].ink, 6);
    if (f.hp > 1) { uiText(g, 'x2', x + 44, y - 130, { size: 26, color: C.gold }); }
    g.restore();
  }

  return {
    update(dt) {
      const g = cv.begin(dt); g.drawImage(bg, 0, 0);
      if (started && !over) {
        time += dt;
        if (mode === 'defense') {
          spawnT -= dt; if (toSpawn > 0 && spawnT <= 0) { spawnFoe(); toSpawn--; spawnT = rand(1.4, 2.6) / D; }
          if (toSpawn === 0 && foes.every((f) => !f.alive)) { if (wave >= 5) return end(false); nextWave(); }
          for (const f of foes) { if (!f.alive) continue; f.wob += dt * 2; f.slow = Math.max(0, f.slow - dt); f.hitT = Math.max(0, f.hitT - dt); f.y += f.vy * (f.slow > 0 ? .35 : 1) * dt;
            if (f.y > H - 470) { f.alive = false; const shielded = ps.some((p) => S.get(p).shield > 0); if (shielded) { A.sfx('block'); cv.pop(f.x, H - 480, 'Blocked!', { size: 50 }); } else { hearts--; A.sfx('boom'); cv.shake(16); ctx.hud.flash(C.red, .35); if (hearts <= 0) return end(true); } } }
          for (const p of ps) S.get(p).shield = Math.max(0, S.get(p).shield - dt);
          ctx.hud.timer(hearts, { label: 'hearts' });
        } else if (mode === 'speed') { ctx.hud.timer(Math.floor(time)); if (time > 90) end(); }
        else { for (const p of ps) { const s = S.get(p); s.frozen = Math.max(0, s.frozen - dt); s.shield = Math.max(0, s.shield - dt); } }
      }
      for (const f of foes) if (f.alive) drawFoe(g, f);
      // spells in flight
      for (let i = bolts.length - 1; i >= 0; i--) {
        const b = bolts[i];
        const tx = b.t ? b.t.x : b.tx, ty = b.t ? b.t.y - 20 : b.ty; const dx = tx - b.x, dy = ty - b.y, d = Math.hypot(dx, dy), sp = (b.sp || 2200) * dt;
        g.save(); g.shadowColor = b.ink; g.lineWidth = 10; g.strokeStyle = b.ink; g.beginPath(); g.moveTo(b.x, b.y); b.x += dx / d * Math.min(sp, d); b.y += dy / d * Math.min(sp, d); g.lineTo(b.x, b.y); g.stroke(); g.restore();
        keyCircle(g, b.x, b.y, 16, b.ink, 4);
        if (d < 24) {
          bolts.splice(i, 1);
          if (mode === 'defense' && b.t.alive) { const f = b.t; f.hp--; f.hitT = .2; if (b.kind === 'ice') f.slow = 2.5; if (f.hp <= 0) { f.alive = false; const s = S.get(b.p); s.score += 100 + wave * 10; s.hits++; ctx.hud.score(b.p, s.score); A.sfx('boom', { vol: .5 }); cv.particles.burst(f.x, f.y, { n: 40, colors: [b.ink, C.paper, '#ece4ff'], speed: 600 }); ctx.buzz(b.p, 30); } }
          else if (mode === 'duel') { const fs = S.get(b.foe); if (fs.shield > 0) { fs.shield = 0; A.sfx('block'); cv.pop(tx, ty - 80, 'Blocked', { size: 50 }); } else { fs.hp = Math.max(0, fs.hp - b.dmg); if (b.kind === 'ice') fs.frozen = 1.5; ctx.hud.score(b.foe, fs.hp); A.sfx('hit'); cv.shake(10); ctx.buzz(b.foe, 120); cv.particles.burst(tx, ty, { n: 30, colors: [b.ink, C.paper], speed: 600 }); if (fs.hp <= 0) end(); } }
        }
      }
      // duel wizards
      if (mode === 'duel') for (const p of ps) { const s = S.get(p); const x = s.side ? W - 300 : 300; drawMark(g, p.color, x, 620, 70); if (s.shield > 0) { g.lineWidth = 10; g.strokeStyle = C.paper; g.setLineDash([16, 10]); g.beginPath(); g.arc(x, 620, 130, 0, Math.PI * 2); g.stroke(); g.setLineDash([]); } if (s.frozen > 0) uiText(g, 'FROZEN', x, 780, { size: 34, color: C.sky }); g.fillStyle = C.ink; g.fillRect(x - 160, 440, 320, 30); g.fillStyle = p.color.hex; g.fillRect(x - 156, 444, 312 * s.hp / 100, 22); uiText(g, p.name, x, 410, { size: 34 }); }
      // speed sequence
      if (mode === 'speed') ps.forEach((p, k) => { const s = S.get(p); const y = 330 + k * 300; uiText(g, p.name, 160, y, { size: 36, align: 'left' }); seq.forEach((kind, i) => { const x = 420 + i * 125; keyCircle(g, x, y, 52, i < s.idx ? p.color.hex : i === s.idx ? C.paper : 'rgba(244,233,212,.15)', 6); glyph(g, kind, x, y, 26, i === s.idx ? C.ink : i < s.idx ? C.ink : C.paper, 7); }); });
      // trails + marks
      for (const p of ps) {
        const s = S.get(p); if (!p.connected) continue; const [ux, uy] = p.m.screen(); const x = ux * W, y = uy * H;
        if (s.cur) { const l = s.cur[s.cur.length - 1]; if (!l || Math.hypot(l[0] - x, l[1] - y) > 6) s.cur.push([x, y]); }
        const tr = s.cur || s.trail;
        if (tr.length > 1) { g.save(); g.lineCap = 'round'; g.lineJoin = 'round'; g.globalAlpha = s.cur ? 1 : Math.max(0, s.fade || 0); g.lineWidth = 22; g.strokeStyle = C.ink; g.beginPath(); tr.forEach(([a, b], i) => (i ? g.lineTo(a, b) : g.moveTo(a, b))); g.stroke(); g.lineWidth = 12; g.strokeStyle = p.color.hex; g.stroke(); g.restore(); }
        if (!s.cur) s.fade = Math.max(0, (s.fade || 0) - dt * 1.5);
        drawMark(g, p.color, x, y, 18, { ring: true });
      }
      cv.end(dt);
    },
    onButton(p, id, down) {
      if (id !== 'cast' || !started || over) return; const s = S.get(p);
      if (s.frozen > 0) return;
      if (down) { s.cur = []; }
      else if (s.cur) { const pts = s.cur; s.cur = null; s.trail = pts; s.fade = 1; const k = recognise(pts); if (k) cast(p, k); else { A.sfx('miss'); cv.pop(pts.length ? pts[pts.length - 1][0] : W / 2, pts.length ? pts[pts.length - 1][1] : H / 2, '?', { size: 70, color: C.paper, shadow: C.red }); } }
    },
    get state() { return { S, seq }; },
    destroy() {},
  };
  void letter; void clamp;
}
