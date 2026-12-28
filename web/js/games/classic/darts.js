/* Bullseye: darts. Hold AIM, point at the board (your hand sways a little), then flick the phone
   forward to throw. A gentle flick lands low, a hard one high; about 2 g is straight.
   301 (exactly zero, bust resets the turn) · Round the Clock (1-20 then bull) · High Score (8 rounds). */
import { C, W, H, uiText, letter, drawMark, keyCircle, arena, card } from '../../tv/fx2d.js';
import { clamp, rand } from '../../core/util.js';

const ORDER = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];
const B = { x: 960, y: 560, R: 380 };                           // board centre, double-ring outer radius
const RING = { ib: .037, ob: .094, ti: .582, to: .629, di: .953, do: 1 }; // regulation proportions

export function scoreAt(x, y) {
  const dx = x - B.x, dy = y - B.y, r = Math.hypot(dx, dy) / B.R;
  if (r > RING.do) return { v: 0, m: 0, n: 0, label: 'Miss' };
  if (r < RING.ib) return { v: 50, m: 2, n: 25, label: 'Bull!' };
  if (r < RING.ob) return { v: 25, m: 1, n: 25, label: '25' };
  let a = Math.atan2(dx, -dy) * 180 / Math.PI; if (a < 0) a += 360; const n = ORDER[Math.floor(((a + 9) % 360) / 18)];
  if (r >= RING.ti && r <= RING.to) return { v: n * 3, m: 3, n, label: `Triple ${n}` };
  if (r >= RING.di) return { v: n * 2, m: 2, n, label: `Double ${n}` };
  return { v: n, m: 1, n, label: String(n) };
}

export default async function create(ctx) {
  const cv = ctx.canvas2d(), ps = ctx.players, A = ctx.audio, D = ctx.D, mode = ctx.mode;
  const S = new Map(ps.map((p) => [p, { left: 301, total: 0, clock: 1, darts: 0, hitsList: [], done: false, turnStart: 301, bestTurn: 0, finishedAt: 0 }]));
  ctx.hud.players(ps, { digits: 3, label: mode === '301' ? 'left' : mode === 'clock' ? 'target' : 'total' });
  for (const p of ps) ctx.hud.score(p, mode === '301' ? 301 : mode === 'clock' ? 1 : 0);
  const board = document.createElement('canvas'); board.width = W; board.height = H; paintBoard(board.getContext('2d'));
  const maxRounds = mode === 'high' ? 8 : mode === 'clock' ? 14 : 12;
  let round = 1, turn = 0, cur = null, dartsThisTurn = 0, phase = 'intro', inFlight = null, aimHeld = false, sway = 0;
  const stuck = []; // darts on the board this turn

  (async () => {
    ctx.hud.banner(mode === '301' ? '301' : mode === 'clock' ? 'Round the Clock' : 'High Score', { sub: 'Hold AIM, then flick the phone forward to throw', ms: 2400 });
    A.music.play('chill'); await ctx.wait(2.6); startTurn();
  })();

  function aimLayout(p) { ctx.layout(p, { kind: 'buttons', hint: 'Hold AIM, point at the board, flick forward to throw.', buttons: [{ id: 'aim', label: 'AIM', sub: 'hold, then flick', round: true }], touch: { mode: 'throw', aimBtn: 'aim', hide: ['aim'], label: 'Drag to aim · flick up to throw', hint: 'Drag to aim at the board, then flick up the pad. A medium flick flies straight; soft drops low, hard flies high.' } }); }
  function startTurn() {
    cur = ps[turn]; const s = S.get(cur); s.turnStart = s.left; dartsThisTurn = 0; stuck.length = 0; phase = 'aim';
    ctx.hud.active(cur);
    for (const p of ps) if (p === cur) aimLayout(p); else ctx.layout(p, { kind: 'watch', text: `${cur.name} is throwing`, sub: 'Your turn is coming up.' });
    ctx.hud.prompt(`${cur.name} · round ${round} of ${maxRounds}`, mode === '301' ? `${s.left} to go` : mode === 'clock' ? `Aim for ${s.clock === 21 ? 'the bull' : s.clock}` : '3 darts');
    A.sfx('select');
  }
  function nextTurn() {
    if (over()) return end();
    let n = 0; do { turn = (turn + 1) % ps.length; if (turn === 0) round++; n++; } while (S.get(ps[turn]).done && n <= ps.length);
    if (round > maxRounds || over()) return end();
    setTimeout(startTurn, 300);
  }
  function over() { return ps.every((p) => S.get(p).done) || (mode !== 'high' && ps.some((p) => S.get(p).done) && ps.length === 1); }

  function throwDart(g) {
    if (phase !== 'aim' || inFlight) return;
    const p = cur; const [ux, uy] = p.m.screen();
    const ax = B.x + (ux - .5) * B.R * 2.6 + Math.sin(sway * 1.7) * swayAmp(), ay = B.y + (uy - .5) * B.R * 2.2 + Math.cos(sway * 2.3) * swayAmp();
    const ideal = 2.0, drop = clamp((ideal - g) * 85, -160, 220);
    const scatter = (D - .7) * 10;
    const tx = ax + rand(-scatter, scatter), ty = ay + drop + rand(-scatter, scatter);
    inFlight = { x0: W / 2 + (ux - .5) * 300, y0: H + 120, tx, ty, t: 0, p };
    A.sfx('whoosh', { pitch: 1.4 });
  }
  function swayAmp() { return 10 * D + (aimHeld ? 0 : 0); }

  function land(fl) {
    const p = fl.p, s = S.get(p), r = scoreAt(fl.tx, fl.ty);
    stuck.push({ x: fl.tx, y: fl.ty, p }); dartsThisTurn++; s.darts++;
    A.sfx(r.v ? 'dart' : 'miss'); ctx.buzz(p, r.v ? 30 : [20, 30, 20]);
    let label = r.label, good = r.v > 0;
    if (mode === '301') {
      const nl = s.left - r.v;
      if (nl < 0) { label = 'Bust!'; good = false; s.left = s.turnStart; ctx.hud.score(p, s.left); A.sfx('lose'); cv.pop(fl.tx, fl.ty - 60, label, { size: 70, color: C.paper, shadow: C.red }); return endTurnSoon(); }
      s.left = nl; ctx.hud.score(p, s.left);
      if (nl === 0) { s.done = true; s.finishedAt = round * 10 + dartsThisTurn; cv.pop(fl.tx, fl.ty - 60, 'Checkout!', { size: 80 }); A.sfx('win'); ctx.say(`${p.name} checks out!`); return endTurnSoon(); }
    } else if (mode === 'clock') {
      const want = s.clock === 21 ? 25 : s.clock;
      if (r.n === want) { s.clock++; good = true; label = want === 25 ? 'Bull! Done!' : `${want} done`; ctx.hud.score(p, Math.min(s.clock, 21)); if (s.clock > 21) { s.done = true; s.finishedAt = round * 10 + dartsThisTurn; A.sfx('win'); ctx.say(`${p.name} goes round the clock!`); return endTurnSoon(label, fl); } }
      else { good = false; label = r.v ? `${r.n}` : 'Miss'; }
    } else { s.total += r.v; ctx.hud.score(p, s.total); }
    cv.pop(fl.tx, fl.ty - 60, label, { size: r.m === 3 || r.v === 50 ? 80 : 62, color: good ? C.gold : C.paper, shadow: good ? C.pink : C.ink });
    if (r.m === 3 || r.v >= 50) { cv.particles.burst(fl.tx, fl.ty, { n: 30, colors: [C.gold, C.pink, C.paper], speed: 500 }); A.sfx('coin'); }
    if (dartsThisTurn >= 3) endTurnSoon();
  }
  function endTurnSoon(label, fl) { if (label && fl) cv.pop(fl.tx, fl.ty - 60, label, { size: 80 }); phase = 'wait'; ctx.hud.prompt(null); setTimeout(nextTurn, 1700); }

  function end() {
    if (phase === 'over') return; phase = 'over'; A.music.stop(.8); ctx.hud.prompt(null);
    const ranking = ps.map((p) => { const s = S.get(p);
      if (mode === '301') return { p, score: s.done ? 10000 - s.finishedAt : 301 - s.left, display: s.left, line: s.done ? `Checked out in round ${Math.floor(s.finishedAt / 10)}` : `${s.left} left` };
      if (mode === 'clock') return { p, score: s.done ? 10000 - s.finishedAt : s.clock, display: Math.min(s.clock - 1, 21), line: s.done ? `Finished in round ${Math.floor(s.finishedAt / 10)}` : `Reached ${s.clock}` };
      return { p, score: s.total, line: `${s.total} in ${maxRounds} rounds`, best: ctx.best(p, s.total) }; }).sort((a, b) => b.score - a.score);
    ctx.finish({ ranking });
  }

  function paintBoard(g) {
    arena(g, '#17203a'); // a dark wall with a lit panel behind the dartboard
    g.save(); g.translate(B.x, B.y);
    const cw = B.R * 2.75, ch = B.R * 2.62; card(g, -cw / 2, -ch / 2, cw, ch, { fill: '#1c2335', r: 28, shadow: .7 });
    g.restore();
    keyCircle(g, B.x + 14, B.y + 18, B.R * 1.24, 'rgba(0,0,0,.4)', 0);
    keyCircle(g, B.x, B.y, B.R * 1.24, C.ink, 0);
    for (let i = 0; i < 20; i++) {
      const a0 = (-90 - 9 + i * 18) * Math.PI / 180, a1 = a0 + 18 * Math.PI / 180, dark = i % 2 === 0;
      const ring = (r0, r1, col) => { g.beginPath(); g.arc(B.x, B.y, r1 * B.R, a0, a1); g.arc(B.x, B.y, r0 * B.R, a1, a0, true); g.closePath(); g.fillStyle = col; g.fill(); };
      ring(RING.ob, RING.ti, dark ? C.ink : C.paper); ring(RING.ti, RING.to, dark ? C.red : C.green); ring(RING.to, RING.di, dark ? C.ink : C.paper); ring(RING.di, RING.do, dark ? C.red : C.green);
      const am = (a0 + a1) / 2; g.save(); g.font = `600 ${B.R * .15}px Teko`; g.fillStyle = C.paper; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(ORDER[i]), B.x + Math.cos(am) * B.R * 1.12, B.y + Math.sin(am) * B.R * 1.12); g.restore();
    }
    keyCircle(g, B.x, B.y, RING.ob * B.R, C.green, 0); keyCircle(g, B.x, B.y, RING.ib * B.R, C.red, 0);
    g.strokeStyle = '#b9b0a0'; g.lineWidth = 2; for (const r of [RING.ib, RING.ob, RING.ti, RING.to, RING.di, RING.do]) { g.beginPath(); g.arc(B.x, B.y, r * B.R, 0, Math.PI * 2); g.stroke(); }
    for (let i = 0; i < 20; i++) { const a = (-90 - 9 + i * 18) * Math.PI / 180; g.beginPath(); g.moveTo(B.x + Math.cos(a) * RING.ob * B.R, B.y + Math.sin(a) * RING.ob * B.R); g.lineTo(B.x + Math.cos(a) * B.R, B.y + Math.sin(a) * B.R); g.stroke(); }
  }
  function drawDart(g, x, y, col, k = 1) {
    g.save(); g.translate(x, y); g.scale(k, k);
    g.fillStyle = 'rgba(0,0,0,.3)'; g.beginPath(); g.ellipse(14, 20, 6, 30, -.6, 0, Math.PI * 2); g.fill();
    g.strokeStyle = C.ink; g.lineWidth = 6; g.beginPath(); g.moveTo(0, 0); g.lineTo(24, 46); g.stroke();
    g.fillStyle = col; g.strokeStyle = C.ink; g.lineWidth = 3; g.beginPath(); g.moveTo(22, 42); g.lineTo(46, 54); g.lineTo(34, 70); g.closePath(); g.fill(); g.stroke(); g.beginPath(); g.moveTo(22, 42); g.lineTo(18, 72); g.lineTo(34, 66); g.closePath(); g.fill(); g.stroke();
    g.restore();
  }

  return {
    update(dt) {
      const g = cv.begin(dt); g.drawImage(board, 0, 0); sway += dt;
      for (const d of stuck) drawDart(g, d.x, d.y, d.p.color.hex);
      if (inFlight) {
        const f = inFlight; f.t += dt / .32; const t = Math.min(1, f.t), e = 1 - Math.pow(1 - t, 2);
        const x = f.x0 + (f.tx - f.x0) * e, y = f.y0 + (f.ty - f.y0) * e - Math.sin(t * Math.PI) * 120;
        drawDart(g, x, y, f.p.color.hex, 2.6 - t * 1.6);
        if (t >= 1) { inFlight = null; land(f); }
      }
      if (phase === 'aim' && cur && cur.connected) {
        const [ux, uy] = cur.m.screen();
        const ax = B.x + (ux - .5) * B.R * 2.6 + Math.sin(sway * 1.7) * swayAmp(), ay = B.y + (uy - .5) * B.R * 2.2 + Math.cos(sway * 2.3) * swayAmp();
        g.globalAlpha = aimHeld ? 1 : .55; drawMark(g, cur.color, ax, ay, aimHeld ? 16 : 22, { ring: true }); g.globalAlpha = 1;
        uiText(g, `Dart ${dartsThisTurn + 1} of 3`, 1700, 1010, { size: 34, color: C.paper });
        // live suggestion for clock mode
        if (mode === 'clock') { const s = S.get(cur); letter(g, s.clock === 21 ? 'Bull' : String(s.clock), 1700, 120, { size: 120 }); }
        if (mode === '301') { letter(g, String(S.get(cur).left), 1700, 120, { size: 120 }); }
      }
      cv.end(dt);
    },
    onButton(p, id, down) { if (p !== cur || id !== 'aim') return; aimHeld = down; },
    onEvent(p, ev) {
      if (p !== cur || phase !== 'aim') return;
      if (ev.e === 'flick' && (ev.dir === 'fwd' || ev.dir === 'up') && (aimHeld || ctx.btn(p, 'aim'))) throwDart(ev.g || 2);
      else if (ev.e === 'swing' && aimHeld) throwDart(Math.min(3, (ev.spd || 400) / 300));
    },
    destroy() {},
  };
}
