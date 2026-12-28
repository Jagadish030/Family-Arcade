/* Glide Hockey: air hockey. Point at your half to move your mallet; move fast through the puck to hit hard.
   1 player = against the computer, 2 = head to head, 3-4 = teams (each player owns a lane of their half).
   First to 7 · 2 Minutes · Chaos (three pucks, first to 10). */
import { C, W, H, uiText, letter, drawMark, keyCircle, roundRect, arena } from '../../tv/fx2d.js';
import { clamp, rand } from '../../core/util.js';

const T = { x: 150, y: 150, w: 1620, h: 840 };          // playing surface
const GOAL = 300, RM = 58, RP = 36;

export default async function create(ctx) {
  const cv = ctx.canvas2d(), ps = ctx.players, A = ctx.audio, D = ctx.D, mode = ctx.mode;
  const chaos = mode === 'chaos', timed = mode === 'timed', target = chaos ? 10 : 7;
  // teams
  const left = [], right = [];
  ps.forEach((p, i) => ((i % 2 === 0) ? left : right).push(p));
  const cpu = right.length === 0;
  const mallets = [];
  const mk = (p, side, lane, lanes) => ({ p, side, lane, lanes, x: side ? T.x + T.w * .82 : T.x + T.w * .18, y: T.y + T.h * (lanes > 1 ? (lane ? .72 : .28) : .5), vx: 0, vy: 0, hits: 0 });
  left.forEach((p, i) => mallets.push(mk(p, 0, i, left.length)));
  right.forEach((p, i) => mallets.push(mk(p, 1, i, right.length)));
  if (cpu) mallets.push(mk(null, 1, 0, 1));
  const score = [0, 0];
  const pucks = Array.from({ length: chaos ? 3 : 1 }, (_, i) => ({ x: T.x + T.w / 2, y: T.y + T.h * (chaos ? .25 + i * .25 : .5), vx: 0, vy: 0, live: true, wait: 0 }));
  let time = timed ? 120 : 0, started = false, over = false, freeze = 0;

  ctx.hud.players([]); // custom scoreboard drawn on the table
  ctx.layout(null, { kind: 'buttons', buttons: [], big: 'Point at your half of the table', hint: 'Your mallet follows where the phone points. Tap Centre if it drifts.', touch: { mode: 'slash', label: 'Your finger is the mallet', hint: 'The pad is your half of the table: slide your finger to move' } });
  const bg = document.createElement('canvas'); bg.width = W; bg.height = H; paintTable(bg.getContext('2d'));

  (async () => {
    ctx.hud.banner(chaos ? 'Chaos!' : timed ? '2 Minutes' : `First to ${target}`, { sub: cpu ? `${left[0].name} vs the computer` : `${left.map((p) => p.name).join(' & ')} vs ${right.map((p) => p.name).join(' & ')}`, ms: 2200 });
    await ctx.wait(2.4); await ctx.hud.countdown(3); started = true; A.music.play('action');
    serve(pucks[0], Math.random() < .5 ? 0 : 1);
    if (chaos) { serve(pucks[1], 0); serve(pucks[2], 1); }
  })();

  function serve(pk, toward) { pk.x = T.x + T.w / 2; pk.y = T.y + T.h * rand(.3, .7); const a = rand(-.5, .5); const sp = 380; pk.vx = Math.cos(a) * sp * (toward ? 1 : -1); pk.vy = Math.sin(a) * sp; pk.live = true; pk.wait = 0; }

  function zone(m) {
    const half = T.w / 2, x0 = m.side ? T.x + half + RM * .2 : T.x + RM, x1 = m.side ? T.x + T.w - RM : T.x + half - RM * .2;
    const lh = T.h / m.lanes, y0 = T.y + lh * m.lane + RM, y1 = T.y + lh * (m.lane + 1) - RM;
    return [x0, x1, y0, y1];
  }

  function moveMallet(m, dt) {
    const [x0, x1, y0, y1] = zone(m);
    let tx, ty;
    if (m.p) { const [ux, uy] = m.p.m.screen(); tx = x0 + ux * (x1 - x0); ty = y0 + uy * (y1 - y0); }
    else { // computer: defend the goal line, attack slow pucks on its side
      const pk = pucks.filter((q) => q.live).sort((a, b) => b.x - a.x)[0] || pucks[0];
      const homeX = T.x + T.w - 170;
      if (pk.x > T.x + T.w / 2 && (pk.vx > -150 || pk.x > T.x + T.w * .75)) { tx = pk.x + 50; ty = pk.y + (pk.y < T.y + T.h / 2 ? -10 : 10); if (Math.abs(pk.vx) < 200) { tx = pk.x + 10; } }
      else { tx = homeX; ty = clamp(pk.y + pk.vy * .25, T.y + T.h / 2 - GOAL / 2, T.y + T.h / 2 + GOAL / 2); }
      tx = clamp(tx, x0, x1); ty = clamp(ty, y0, y1);
    }
    tx = clamp(tx, x0, x1); ty = clamp(ty, y0, y1);
    const max = (m.p ? 3600 : 1150 * D) * dt; let dx = tx - m.x, dy = ty - m.y; const d = Math.hypot(dx, dy); if (d > max) { dx *= max / d; dy *= max / d; }
    m.vx = dx / dt; m.vy = dy / dt; m.x += dx; m.y += dy;
  }

  function stepPuck(pk, dt) {
    if (!pk.live) { pk.wait -= dt; if (pk.wait <= 0 && !over) serve(pk, pk.serveTo); return; }
    pk.x += pk.vx * dt; pk.y += pk.vy * dt; const f = Math.pow(.86, dt); pk.vx *= f; pk.vy *= f;
    const sp = Math.hypot(pk.vx, pk.vy), maxS = 2500 * Math.sqrt(D); if (sp > maxS) { pk.vx *= maxS / sp; pk.vy *= maxS / sp; }
    if (pk.y < T.y + RP) { pk.y = T.y + RP; pk.vy = Math.abs(pk.vy) * .92; A.sfx('bounce', { vol: .5 }); }
    if (pk.y > T.y + T.h - RP) { pk.y = T.y + T.h - RP; pk.vy = -Math.abs(pk.vy) * .92; A.sfx('bounce', { vol: .5 }); }
    const inMouth = Math.abs(pk.y - (T.y + T.h / 2)) < GOAL / 2 - RP * .4;
    if (pk.x < T.x + RP && !inMouth) { pk.x = T.x + RP; pk.vx = Math.abs(pk.vx) * .92; A.sfx('bounce', { vol: .5 }); }
    if (pk.x > T.x + T.w - RP && !inMouth) { pk.x = T.x + T.w - RP; pk.vx = -Math.abs(pk.vx) * .92; A.sfx('bounce', { vol: .5 }); }
    if (pk.x < T.x - RP) goal(pk, 1); else if (pk.x > T.x + T.w + RP) goal(pk, 0);
    for (const m of mallets) {
      const dx = pk.x - m.x, dy = pk.y - m.y, d = Math.hypot(dx, dy);
      if (d < RM + RP && d > 0) {
        const nx = dx / d, ny = dy / d; pk.x = m.x + nx * (RM + RP + .5); pk.y = m.y + ny * (RM + RP + .5);
        const rvx = pk.vx - m.vx, rvy = pk.vy - m.vy, dot = rvx * nx + rvy * ny;
        if (dot < 0) { pk.vx -= 1.9 * dot * nx; pk.vy -= 1.9 * dot * ny; const s = Math.hypot(pk.vx, pk.vy); A.sfx('thwack', { pitch: .8 + Math.min(1, s / 2500) * .6, vol: Math.min(1, .3 + s / 2500) }); if (m.p && s > 900) { ctx.buzz(m.p, 25); } m.hits++; if (s > 1600) cv.particles.burst(pk.x, pk.y, { n: 10, colors: [C.paper, C.gold], speed: 400, gravity: 0 }); }
      }
    }
    for (const o of pucks) { if (o === pk || !o.live) continue; const dx = pk.x - o.x, dy = pk.y - o.y, d = Math.hypot(dx, dy); if (d < RP * 2 && d > 0) { const nx = dx / d, ny = dy / d, ov = (RP * 2 - d) / 2; pk.x += nx * ov; pk.y += ny * ov; o.x -= nx * ov; o.y -= ny * ov; const rv = (pk.vx - o.vx) * nx + (pk.vy - o.vy) * ny; if (rv < 0) { pk.vx -= rv * nx; pk.vy -= rv * ny; o.vx += rv * nx; o.vy += rv * ny; } } }
  }

  function goal(pk, side) {
    pk.live = false; pk.wait = 1.4; pk.serveTo = side ? 0 : 1; pk.x = -999;
    score[side]++;
    const team = side ? (cpu ? null : right) : left;
    ctx.hud.banner('GOAL!', { sub: team ? team.map((p) => p.name).join(' & ') : 'Computer scores', ms: 1300, tone: side && cpu ? 'bad' : '' });
    A.sfx('crowd'); A.sfx('boom', { vol: .4 }); cv.shake(14); ctx.hud.flash(side ? (right[0] || { color: { hex: C.red } }).color.hex : left[0].color.hex, .25);
    for (const m of mallets) if (m.p) ctx.buzz(m.p, m.side === side ? [30, 40, 30] : 150);
    if (!timed && score[side] >= target) end();
  }

  function end() {
    if (over) return; over = true; A.music.stop(.8); ctx.hud.timer(null);
    const lw = score[0] > score[1], tie = score[0] === score[1];
    const ranking = [];
    for (const m of mallets) if (m.p) { const mine = score[m.side], theirs = score[1 - m.side]; ranking.push({ p: m.p, score: mine * 100 + (mine > theirs ? 1000 : 0) + m.hits, display: mine, line: `${mine} – ${theirs}${mine > theirs ? ' · win' : tie ? ' · draw' : ' · loss'}` }); }
    if (cpu) ranking.push({ name: 'Computer', score: score[1] * 100 + (score[1] > score[0] ? 1000 : 0), display: score[1], line: `${score[1]} – ${score[0]}` });
    void lw;
    ctx.finish({ ranking: ranking.sort((a, b) => b.score - a.score), title: tie ? 'A draw!' : null });
  }

  function paintTable(g) {
    arena(g, '#13233f');
    g.save(); g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 50; g.shadowOffsetY = 20; roundRect(g, T.x - 50, T.y - 50, T.w + 100, T.h + 100, 60); g.fillStyle = '#1b1e26'; g.fill(); g.restore();
    roundRect(g, T.x - 38, T.y - 38, T.w + 76, T.h + 76, 50); const rim = g.createLinearGradient(0, T.y - 38, 0, T.y + T.h + 38); rim.addColorStop(0, '#5a6070'); rim.addColorStop(.5, '#2a2e38'); rim.addColorStop(1, '#4a505e'); g.fillStyle = rim; g.fill();
    roundRect(g, T.x, T.y, T.w, T.h, 26); g.fillStyle = '#e8f6fb'; g.fill();
    // air holes
    g.fillStyle = 'rgba(28,47,168,.18)'; for (let y = T.y + 30; y < T.y + T.h; y += 36) for (let x = T.x + 30; x < T.x + T.w; x += 36) g.fillRect(x, y, 4, 4);
    g.strokeStyle = C.pink; g.lineWidth = 8; g.beginPath(); g.moveTo(T.x + T.w / 2, T.y); g.lineTo(T.x + T.w / 2, T.y + T.h); g.stroke();
    g.beginPath(); g.arc(T.x + T.w / 2, T.y + T.h / 2, 130, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = C.blue; for (const s of [0, 1]) { g.beginPath(); g.arc(s ? T.x + T.w : T.x, T.y + T.h / 2, 210, s ? Math.PI / 2 : -Math.PI / 2, s ? Math.PI * 1.5 : Math.PI / 2); g.stroke(); }
    // goal mouths
    g.fillStyle = C.ink; g.fillRect(T.x - 46, T.y + T.h / 2 - GOAL / 2, 46, GOAL); g.fillRect(T.x + T.w, T.y + T.h / 2 - GOAL / 2, 46, GOAL);
  }

  return {
    update(dt) {
      const g = cv.begin(dt); g.drawImage(bg, 0, 0);
      if (started && !over) {
        for (const m of mallets) moveMallet(m, dt);
        const sub = 3; for (let k = 0; k < sub; k++) for (const pk of pucks) stepPuck(pk, dt / sub);
        if (timed) { time -= dt; ctx.hud.timer(time); if (time <= 0) end(); }
      }
      // scoreboard on the rail
      const names = [left.map((p) => p.name).join(' & '), cpu ? 'Computer' : right.map((p) => p.name).join(' & ')];
      uiText(g, names[0], T.x + 20, 90, { size: 34, align: 'left' }); uiText(g, names[1], T.x + T.w - 20, 90, { size: 34, align: 'right' });
      letter(g, `${score[0]}  –  ${score[1]}`, W / 2, 80, { size: 90 });
      for (const pk of pucks) if (pk.live) { g.fillStyle = 'rgba(0,0,0,.2)'; g.beginPath(); g.ellipse(pk.x + 6, pk.y + 8, RP, RP, 0, 0, Math.PI * 2); g.fill(); keyCircle(g, pk.x, pk.y, RP, C.ink, 0); keyCircle(g, pk.x, pk.y, RP - 8, C.gold, 0); keyCircle(g, pk.x, pk.y, RP - 20, C.ink, 0); }
      for (const m of mallets) {
        const col = m.p ? m.p.color : { hex: '#8a8fa8', shape: 'circle' };
        g.fillStyle = 'rgba(0,0,0,.22)'; g.beginPath(); g.arc(m.x + 8, m.y + 10, RM, 0, Math.PI * 2); g.fill();
        keyCircle(g, m.x, m.y, RM, col.hex, 7); keyCircle(g, m.x, m.y, RM * .55, 'rgba(255,255,255,.35)', 5);
        if (m.p) drawMark(g, m.p.color, m.x, m.y, RM * .32); else uiText(g, 'CPU', m.x, m.y + 2, { size: 26, color: C.ink });
        if (m.p && !m.p.connected) uiText(g, 'away', m.x, m.y - RM - 20, { size: 24 });
      }
      cv.end(dt);
    },
    destroy() {},
  };
  void freeze;
}
