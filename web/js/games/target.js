/* Target Rush: a fairground shooting booth. Everyone aims their own mark at once.
   Fairground: 60 s, tin discs, gold stars (x3), balloons, and diya lamps you must not hit.
   Quick Draw: one target per round, first clean hit wins it; firing early locks you out.
   Sharpshooter: small fast targets, 6-shot magazine, flick the phone up to reload; accuracy counts. */
import { C, W, H, keyCircle, letter, uiText, crosshair, arena } from '../tv/fx2d.js';
import { rand, randi, pick, clamp } from '../core/util.js';

export default async function create(ctx) {
  const cv = ctx.canvas2d(), ps = ctx.players, D = ctx.D, mode = ctx.mode, A = ctx.audio;
  const S = new Map(ps.map((p) => [p, { score: 0, hits: 0, shots: 0, ammo: 6, flash: 0, locked: false, best: 9, wins: 0 }]));
  const sharp = mode === 'sharp', quick = mode === 'quickdraw';
  ctx.hud.players(ps, { digits: quick ? 2 : 4 });
  const fireBtn = { id: 'fire', label: 'FIRE', sub: sharp ? 'flick up to reload' : 'tap', round: true };
  ctx.layout(null, { kind: 'buttons', hint: 'Point at the TV to aim. Tap FIRE.', buttons: sharp ? [fireBtn, { id: 'reload', label: 'Reload', small: true }] : [fireBtn], meter: sharp ? { label: '6 / 6', value: 1 } : null });

  /* ---------- the booth, painted once ---------- */
  const RAILS = sharp ? [300, 470] : [330, 560, 790];
  const bg = document.createElement('canvas'); bg.width = W; bg.height = H; paintBooth(bg.getContext('2d'));

  const T = [];       // targets
  let time = quick ? 0 : (sharp ? 45 : 60), over = false, started = false;
  const railT = RAILS.map(() => rand(0, .8));
  let balloonT = 2;

  function spawnRail(i) {
    const y = RAILS[i], dir = i % 2 ? -1 : 1;
    const sp = (sharp ? 260 : 150 + i * 30) * D;
    const r = sharp ? 34 : 56 - i * 4;
    const roll = Math.random();
    const kind = !sharp && roll < .1 ? 'gold' : !sharp && roll < .22 ? 'lamp' : 'disc';
    T.push({ kind, x: dir > 0 ? -90 : W + 90, y: y - r - 30, r, vx: sp * dir, rail: i, hit: 0, alive: true, stick: 70 });
  }
  function spawnBalloon() { const c = pick([C.pink, C.green, C.gold, C.sky]); T.push({ kind: 'balloon', x: rand(260, W - 260), y: H + 80, r: 48, vy: -rand(110, 160) * D, vx: rand(-30, 30), c, alive: true, hit: 0, wob: rand(0, 6) }); }

  /* ---------- quick draw rounds ---------- */
  const QD = { round: 0, rounds: Math.min(10, 5 + ps.length * 2), phase: 'idle', t: 0, target: null, appear: 0 };
  async function quickRound() {
    if (over) return;
    QD.round++; QD.phase = 'wait'; QD.target = null;
    for (const s of S.values()) s.locked = false;
    ctx.hud.prompt(`Round ${QD.round} of ${QD.rounds}`, 'Wait for the target… firing early locks you out');
    QD.t = rand(1.4, 3.6);
  }

  async function begin() {
    ctx.hud.banner(quick ? 'Quick Draw' : sharp ? 'Sharpshooter' : 'Fairground', { sub: quick ? 'First to hit wins the round' : sharp ? '6 shots, then flick up to reload' : 'Gold = x3 · never hit the lamps', ms: 2200 });
    await ctx.wait(2.4); await ctx.hud.countdown(3); started = true;
    A.music.play(quick ? 'tension' : 'action');
    if (quick) quickRound();
  }
  begin();

  /* ---------- shooting ---------- */
  function aim(p) { const [x, y] = p.m.screen(); return [x * W, y * H]; }
  function shoot(p) {
    if (!started || over) return;
    const s = S.get(p);
    if (sharp && s.ammo <= 0) { A.sfx('miss', { pitch: 1.6 }); ctx.buzz(p, [20, 30, 20]); return; }
    if (quick && s.locked) return;
    s.shots++; s.flash = 1; if (sharp) { s.ammo--; ctx.set(p, { meter: { value: s.ammo / 6, label: s.ammo ? `${s.ammo} / 6` : 'Flick up to reload' } }); }
    A.sfx('shot', { pitch: .9 + p.slot * .04, vol: .7 });
    const [x, y] = aim(p);
    if (quick) {
      if (QD.phase === 'wait') { s.locked = true; cv.pop(x, y, 'Too early!', { color: C.paper, shadow: C.red, size: 54 }); ctx.buzz(p, [60, 40, 60]); A.sfx('miss'); return; }
      if (QD.phase === 'live' && QD.target && QD.target.alive && Math.hypot(QD.target.x - x, QD.target.y - y) < QD.target.r + 22) {
        const rt = ctx.time - QD.appear; s.best = Math.min(s.best, rt); s.wins++; s.hits++; s.score = s.wins; ctx.hud.score(p, s.wins);
        QD.target.alive = false; QD.target.hit = .001; QD.phase = 'done';
        cv.particles.burst(x, y, { n: 40, colors: [p.color.hex, C.gold, C.paper], speed: 700 });
        cv.pop(x, y - 40, `${Math.round(rt * 1000)} ms`, { size: 70 }); ctx.hud.prompt(`${p.name} wins round ${QD.round}`, `${Math.round(rt * 1000)} ms`);
        A.sfx('bell'); ctx.buzz(p, 120); cv.shake(10);
        setTimeout(() => { if (QD.round >= QD.rounds) end(); else quickRound(); }, 1800);
      }
      return;
    }
    // topmost target under the mark
    let hitT = null;
    for (let i = T.length - 1; i >= 0; i--) { const t = T[i]; if (!t.alive) continue; if (Math.hypot(t.x - x, t.y - y) < t.r + (sharp ? 10 : 22)) { hitT = t; break; } }
    if (!hitT) return;
    hitT.alive = false; hitT.hit = .001;
    let pts = 0, col = C.gold, sh = C.pink, label;
    if (hitT.kind === 'lamp') { pts = -50; col = C.paper; sh = C.red; label = '-50'; A.sfx('miss'); ctx.buzz(p, [80, 50, 80]); cv.shake(8); }
    else {
      s.hits++;
      const center = 1 - clamp(Math.hypot(hitT.x - x, hitT.y - y) / hitT.r, 0, 1);
      pts = hitT.kind === 'gold' ? 300 : hitT.kind === 'balloon' ? 80 : sharp ? 100 + Math.round(center * 100) : 100;
      label = (hitT.kind === 'gold' ? 'x3 ' : '') + '+' + pts;
      A.sfx(hitT.kind === 'balloon' ? 'pop' : hitT.kind === 'gold' ? 'coin' : 'hit', { pitch: 1 + Math.random() * .2 });
      ctx.buzz(p, 25);
      cv.particles.burst(hitT.x, hitT.y, { n: hitT.kind === 'gold' ? 36 : 18, colors: hitT.kind === 'balloon' ? [hitT.c, C.paper] : [p.color.hex, C.gold, C.paper], speed: 520, shape: hitT.kind === 'disc' ? 'chip' : 'dot' });
    }
    s.score = Math.max(0, s.score + pts); ctx.hud.score(p, s.score);
    cv.pop(hitT.x, hitT.y - hitT.r - 10, label, { color: col, shadow: sh, size: 58 });
  }
  function reload(p) { const s = S.get(p); if (!sharp || s.ammo === 6) return; s.ammo = 6; A.sfx('power', { pitch: 1.4, vol: .6 }); ctx.buzz(p, [15, 30, 15]); ctx.set(p, { meter: { value: 1, label: '6 / 6' } }); }

  function end() {
    if (over) return; over = true; A.music.stop(.8); ctx.hud.prompt(null); ctx.hud.timer(null);
    ctx.hud.banner(quick ? 'Holster!' : 'Time!', { ms: 1400 });
    const ranking = ps.map((p) => { const s = S.get(p); const acc = s.shots ? Math.round(s.hits / s.shots * 100) : 0;
      let score = s.score, line;
      if (quick) line = `${s.wins} rounds · best ${s.best < 9 ? Math.round(s.best * 1000) + ' ms' : '—'}`;
      else if (sharp) { score = s.score + acc * 5; line = `${s.hits} hits · ${acc}% accuracy`; }
      else line = `${s.hits} hits · ${acc}% accuracy`;
      return { p, score, line, best: ctx.best(p, score) }; }).sort((a, b) => b.score - a.score);
    ctx.finish({ ranking });
  }

  /* ---------- drawing ---------- */
  function drawTarget(g, t) {
    const flip = t.hit ? Math.cos(Math.min(1, t.hit) * Math.PI / 2) : 1; // falls back like a tin target
    g.save(); g.translate(t.x, t.y);
    if (t.kind === 'balloon') {
      if (t.hit) { g.restore(); return; }
      g.strokeStyle = C.ink; g.lineWidth = 3; g.beginPath(); g.moveTo(0, t.r); g.quadraticCurveTo(10, t.r + 40, -4, t.r + 80); g.stroke();
      g.beginPath(); g.ellipse(0, 0, t.r * .86, t.r, 0, 0, Math.PI * 2); g.fillStyle = t.c; g.fill(); g.lineWidth = 5; g.stroke();
      g.fillStyle = 'rgba(255,255,255,.45)'; g.beginPath(); g.ellipse(-t.r * .3, -t.r * .35, t.r * .18, t.r * .3, -.5, 0, Math.PI * 2); g.fill();
      g.restore(); return;
    }
    // stick down to the rail
    g.fillStyle = C.ink; g.fillRect(-5, 0, 10, t.r + t.stick * flip);
    g.scale(1, flip);
    if (t.kind === 'disc') { keyCircle(g, 0, 0, t.r, C.paper, 5); keyCircle(g, 0, 0, t.r * .72, C.red, 0); keyCircle(g, 0, 0, t.r * .46, C.paper, 0); keyCircle(g, 0, 0, t.r * .2, C.red, 0); }
    else if (t.kind === 'gold') {
      g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, k = i % 2 ? t.r * .48 : t.r * 1.1; g.lineTo(Math.cos(a) * k, Math.sin(a) * k); } g.closePath();
      g.fillStyle = C.gold; g.fill(); g.lineWidth = 5; g.strokeStyle = C.ink; g.lineJoin = 'round'; g.stroke(); letter(g, 'x3', 0, 4, { size: t.r * .6, color: C.ink, shadow: null, stroke: false });
    } else if (t.kind === 'lamp') { // a clay diya: hitting it costs points
      g.beginPath(); g.moveTo(-t.r, 0); g.quadraticCurveTo(0, t.r * 1.2, t.r, 0); g.quadraticCurveTo(t.r * .3, t.r * .15, t.r * 1.2, -t.r * .25); g.lineTo(t.r * .9, 0); g.closePath();
      g.fillStyle = '#b5562f'; g.fill(); g.lineWidth = 5; g.strokeStyle = C.ink; g.stroke();
      const fl = 1 + Math.sin(ctx.time * 18 + t.x) * .08;
      g.beginPath(); g.moveTo(t.r * .9, -t.r * .2); g.quadraticCurveTo(t.r * 1.35, -t.r * .8 * fl, t.r * 1.05, -t.r * 1.3 * fl); g.quadraticCurveTo(t.r * .7, -t.r * .7, t.r * .9, -t.r * .2); g.fillStyle = C.gold; g.fill(); g.lineWidth = 3; g.stroke();
    }
    g.restore();
  }

  function paintBooth(g) {
    arena(g, '#1a1f3e');
    // back wall panels
    for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? 'rgba(255,255,255,.035)' : 'rgba(0,0,0,.08)'; g.fillRect(i * 240, 0, 240, H); }
    // rails
    for (const y of RAILS) { g.fillStyle = C.ink; g.fillRect(0, y - 8, W, 36); g.fillStyle = '#7a4a20'; g.fillRect(0, y - 4, W, 26); g.fillStyle = C.gold; for (let x = 30; x < W; x += 120) { g.beginPath(); g.arc(x, y + 9, 5, 0, Math.PI * 2); g.fill(); } }
    // awning with scallops
    const stripes = 16, sw = W / stripes;
    for (let i = 0; i < stripes; i++) { g.fillStyle = i % 2 ? C.paper : C.pink; g.fillRect(i * sw, 0, sw, 120); g.beginPath(); g.arc(i * sw + sw / 2, 120, sw / 2, 0, Math.PI); g.fill(); }
    g.lineWidth = 6; g.strokeStyle = C.ink; g.beginPath(); for (let i = 0; i < stripes; i++) g.arc(i * sw + sw / 2, 120, sw / 2, Math.PI, 0, true); g.stroke();
    // counter
    g.fillStyle = C.ink; g.fillRect(0, H - 150, W, 150); g.fillStyle = C.red; g.fillRect(0, H - 140, W, 130);
    g.fillStyle = 'rgba(0,0,0,.18)'; for (let x = 0; x < W; x += 80) g.fillRect(x, H - 140, 40, 130);
    g.fillStyle = C.gold; g.fillRect(0, H - 150, W, 14); g.fillStyle = C.ink; g.fillRect(0, H - 154, W, 6);
    // curtains
    for (const side of [0, 1]) { g.save(); if (side) { g.translate(W, 0); g.scale(-1, 1); } g.fillStyle = C.green; g.beginPath(); g.moveTo(0, 0); g.lineTo(150, 0); g.quadraticCurveTo(90, 520, 130, H - 150); g.lineTo(0, H - 150); g.fill(); g.lineWidth = 6; g.strokeStyle = C.ink; g.stroke(); g.fillStyle = 'rgba(0,0,0,.2)'; for (let k = 0; k < 3; k++) { g.beginPath(); g.moveTo(25 + k * 38, 0); g.quadraticCurveTo(10 + k * 30, 500, 30 + k * 36, H - 150); g.lineTo(42 + k * 36, H - 150); g.quadraticCurveTo(24 + k * 30, 500, 40 + k * 38, 0); g.fill(); } g.restore(); }
  }

  /* ---------- loop ---------- */
  return {
    update(dt) {
      const g = cv.begin(dt);
      g.drawImage(bg, 0, 0);
      if (started && !over) {
        if (!quick) {
          time -= dt; ctx.hud.timer(time);
          if (time <= 0) end();
          RAILS.forEach((_, i) => { railT[i] -= dt; if (railT[i] <= 0) { spawnRail(i); railT[i] = (sharp ? 1.1 : 1.35 + i * .2) / D * rand(.7, 1.3); } });
          if (!sharp) { balloonT -= dt; if (balloonT <= 0) { spawnBalloon(); balloonT = rand(2.5, 5) / D; } }
        } else {
          if (QD.phase === 'wait') { QD.t -= dt; if (QD.t <= 0) { QD.phase = 'live'; QD.appear = ctx.time; QD.target = { kind: 'disc', x: rand(380, W - 380), y: rand(300, 720), r: 70, alive: true, hit: 0, stick: 0 }; ctx.hud.prompt('FIRE!'); A.sfx('go'); } }
          else if (QD.phase === 'live' && ctx.time - QD.appear > 4) { QD.phase = 'done'; ctx.hud.prompt('Nobody hit it', 'Next round…'); setTimeout(() => { if (QD.round >= QD.rounds) end(); else quickRound(); }, 1400); }
        }
      }
      // move + draw targets (rail targets behind the rail fronts)
      for (const t of T) { if (t.kind === 'balloon') { t.wob += dt * 2; t.x += (t.vx + Math.sin(t.wob) * 30) * dt; t.y += t.vy * dt; } else t.x += t.vx * dt; if (t.hit) t.hit += dt * 3; }
      for (let i = T.length - 1; i >= 0; i--) { const t = T[i]; if (t.x < -160 || t.x > W + 160 || t.y < -200 || (t.hit && t.hit > 1.5)) T.splice(i, 1); }
      for (const t of T) drawTarget(g, t);
      if (quick && QD.target && (QD.target.alive || QD.target.hit < 1.2)) { if (QD.target.hit) QD.target.hit += dt * 3; drawTarget(g, QD.target); }
      // crosshairs
      for (const p of ps) {
        const s = S.get(p); if (!p.connected) continue;
        const [x, y] = aim(p); s.flash = Math.max(0, s.flash - dt * 6);
        crosshair(g, p.color, x, y, { r: sharp ? 20 : 26, firing: s.flash });
        if (quick && s.locked) uiText(g, 'LOCKED', x, y + 72, { size: 26, color: C.paper });
      }
      if (!started) letter(g, '', W / 2, H / 2);
      cv.end(dt);
    },
    onButton(p, id, down) { if (!down) return; if (id === 'fire') shoot(p); else if (id === 'reload') reload(p); },
    onEvent(p, ev) { if (ev.e === 'flick' && ev.dir === 'up') reload(p); },
    destroy() {},
  };
  void randi;
}
