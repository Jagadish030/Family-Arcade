/* Power Punch: punch toward the TV with the phone held firmly.
   Power: a fairground strength tower per player; three punches, the hardest counts; ring the bell.
   Speed Bag: most punches in 20 s.  Reflex: punch the instant your pad lights; too early is a foul.
   Sparring: a tin boxer per player. Punch when its guard is down; raise the phone upright to block its swing. */
import { C, W, H, uiText, letter, drawMark, keyCircle, roundRect, arena } from '../../tv/fx2d.js';
import { rand, clamp } from '../../core/util.js';

export default async function create(ctx) {
  roundWait = false;
  const cv = ctx.canvas2d(), ps = ctx.players, A = ctx.audio, D = ctx.D, mode = ctx.mode;
  const n = ps.length, colW = W / n;
  const S = new Map(ps.map((p, i) => [p, { i, best: 0, tries: 0, count: 0, puck: 0, puckV: 0, bell: 0, bag: 0, bagV: 0, rt: [], foul: 0, lit: false, litAt: 0, waitT: 0, done: false, hp: 100, robot: 100, rState: 'guard', rT: 2, hits: 0, blocks: 0, taken: 0, flash: 0 }]));
  ctx.hud.players(ps, { digits: mode === 'reflex' ? 3 : 4, label: { power: 'best power', speed: 'punches', reflex: 'best ms', spar: 'robot health' }[mode] });
  ctx.layout(null, { kind: 'buttons', hint: 'Grip the phone firmly (wrist strap!). Punch straight toward the TV.', buttons: mode === 'spar' ? [{ id: 'block', label: 'BLOCK', sub: 'or raise the phone upright', alt: true }] : [], big: mode === 'spar' ? 'Punch · raise the phone to block' : 'Punch!', touch: { mode: 'punch', label: mode === 'speed' ? 'Tap fast!' : 'Tap to punch', hint: mode === 'spar' ? 'Tap the pad to punch · hold BLOCK when the robot winds up' : 'Tap the pad: a sharp, quick tap hits hardest' } });
  const BELL = { easy: 3.4, normal: 4.4, hard: 5.4 }[ctx.diff];
  let time = mode === 'speed' ? 20 : 0, started = false, over = false, round = 0;
  const rounds = 8;

  (async () => {
    ctx.hud.banner({ power: 'Power', speed: 'Speed Bag', reflex: 'Reflex', spar: 'Sparring' }[mode], { sub: { power: 'Three punches. Ring the bell!', speed: 'Most punches in 20 seconds', reflex: 'Punch the moment your pad lights', spar: 'Hit when the guard drops. Raise your phone to block.' }[mode], ms: 2400 });
    await ctx.wait(2.6); await ctx.hud.countdown(3); started = true; A.music.play(mode === 'reflex' ? 'tension' : 'action');
    if (mode === 'reflex') nextReflex();
    if (mode === 'spar') for (const p of ps) ctx.hud.score(p, 100);
  })();

  function nextReflex() { round++; if (round > rounds) return end(); for (const p of ps) { const s = S.get(p); s.lit = false; s.waitT = rand(1.2, 3.4); s.foul = 0; } ctx.hud.prompt(`Round ${round} of ${rounds}`, 'Wait for your pad…'); }

  function punch(p, g) {
    if (!started || over) return; const s = S.get(p); const cx = colW * (s.i + .5);
    if (mode === 'power') {
      if (s.tries >= 3) return; s.tries++; s.best = Math.max(s.best, g); s.puckV = Math.min(1.08, g / BELL) * 2.6; ctx.hud.score(p, Math.round(s.best * 100));
      A.sfx('punch', { pitch: .8 + Math.min(.6, g / 10) }); ctx.buzz(p, 60); cv.shake(4 + g * 2);
      cv.pop(cx, 300, `${g.toFixed(1)} g`, { size: 70 });
      if (s.tries >= 3) { s.done = true; if (ps.every((q) => S.get(q).done)) setTimeout(end, 1800); }
    } else if (mode === 'speed') { s.count++; s.bagV += (Math.random() < .5 ? -1 : 1) * (2 + g); ctx.hud.score(p, s.count); A.sfx('punch', { pitch: rand(1, 1.3), vol: .5 }); ctx.buzz(p, 15); }
    else if (mode === 'reflex') {
      if (s.foul || s.rtThisRound) return;
      if (!s.lit) { s.foul = 1; A.sfx('miss'); cv.pop(cx, 600, 'Foul!', { color: C.paper, shadow: C.red, size: 70 }); ctx.buzz(p, [80, 50, 80]); return; }
      const rt = Math.max(.08, ctx.time - s.litAt - .07 - (p.rtt || 40) / 2000); s.rt.push(rt); s.rtThisRound = true; s.lit = false;
      const best = Math.min(...s.rt); ctx.hud.score(p, Math.round(best * 1000)); A.sfx('punch'); cv.pop(cx, 560, `${Math.round(rt * 1000)} ms`, { size: 72 }); ctx.buzz(p, 40);
    } else if (mode === 'spar') {
      if (s.hp <= 0 || s.robot <= 0) return;
      if (s.rState === 'open') { const dmg = Math.round(6 + g * 3); s.robot = Math.max(0, s.robot - dmg); s.hits++; ctx.hud.score(p, s.robot); A.sfx('punch'); cv.shake(8); s.flash = .2; cv.pop(cx, 420, `-${dmg}`, { size: 64 }); ctx.buzz(p, 50); if (s.robot <= 0) { A.sfx('win'); checkSpar(); } }
      else { A.sfx('block', { pitch: .7 }); cv.pop(cx, 420, 'Blocked', { size: 50, color: C.paper, shadow: C.ink }); }
    }
  }
  function checkSpar() { if (ps.every((q) => { const s = S.get(q); return s.robot <= 0 || s.hp <= 0; })) setTimeout(end, 1500); }

  function end() {
    if (over) return; over = true; A.music.stop(.8); ctx.hud.timer(null); ctx.hud.prompt(null);
    const ranking = ps.map((p) => { const s = S.get(p);
      if (mode === 'power') return { p, score: Math.round(s.best * 100), line: `${s.best.toFixed(2)} g${s.best >= BELL ? ' · rang the bell' : ''}`, best: ctx.best(p, Math.round(s.best * 100)) };
      if (mode === 'speed') return { p, score: s.count, line: `${s.count} punches in 20 seconds`, best: ctx.best(p, s.count) };
      if (mode === 'reflex') { const b = s.rt.length ? Math.min(...s.rt) : 9, avg = s.rt.length ? s.rt.reduce((a, c) => a + c, 0) / s.rt.length : 9; return { p, score: s.rt.length ? Math.round(2000 - avg * 1000) : 0, display: s.rt.length ? Math.round(b * 1000) : 0, line: s.rt.length ? `best ${Math.round(b * 1000)} ms · average ${Math.round(avg * 1000)} ms` : 'no clean punches' }; }
      return { p, score: (100 - s.robot) * 10 + s.hp, display: 100 - s.robot, line: s.robot <= 0 ? `KO! ${s.hp} health left` : `robot at ${s.robot}% · ${s.hp} health left` }; }).sort((a, b) => b.score - a.score);
    ctx.finish({ ranking });
  }

  /* ---------- drawing ---------- */
  function tower(g, s, p, cx) {
    const top = 170, bot = 940, h = bot - top;
    g.fillStyle = C.ink; g.fillRect(cx - 52, top - 10, 104, h + 20);
    for (let k = 0; k < 10; k++) { g.fillStyle = [C.green, C.gold, C.red][Math.floor(k / 3.4)]; g.fillRect(cx - 42, bot - (k + 1) * h / 10 + 4, 84, h / 10 - 8); }
    uiText(g, 'RING', cx, top - 90, { size: 26, color: C.paper });
    keyCircle(g, cx, top - 34, 40, s.bell > 0 ? C.paper : C.gold, 6); if (s.bell > 0) { cv.particles.burst(cx, top - 34, { n: 2, colors: [C.gold, C.paper], speed: 300, gravity: 0 }); }
    const y = bot - clamp(s.puck, 0, 1.04) * h;
    roundRect(g, cx - 64, y - 26, 128, 36, 8); g.fillStyle = p.color.hex; g.fill(); g.lineWidth = 5; g.strokeStyle = C.ink; g.stroke();
    g.fillStyle = C.ink; g.fillRect(cx - 120, bot + 10, 240, 60); g.fillStyle = C.red; g.fillRect(cx - 110, bot + 16, 220, 48);
    uiText(g, `${s.tries}/3`, cx, bot + 40, { size: 30, color: C.paper });
  }
  function bag(g, s, p, cx) {
    const ang = s.bag; g.save(); g.translate(cx, 150); g.rotate(ang);
    g.strokeStyle = C.ink; g.lineWidth = 8; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, 120); g.stroke();
    roundRect(g, -110, 120, 220, 560, 90); g.fillStyle = p.color.hex; g.fill(); g.lineWidth = 8; g.stroke();
    g.fillStyle = 'rgba(0,0,0,.18)'; roundRect(g, 40, 140, 50, 520, 40); g.fill();
    g.fillStyle = C.paper; g.fillRect(-110, 330, 220, 40); g.strokeRect(-110, 330, 220, 40);
    g.restore();
  }
  function pad(g, s, p, cx) {
    keyCircle(g, cx, 560, Math.min(220, colW * .36), s.lit ? p.color.hex : s.foul ? C.red : '#2a356f', 10);
    keyCircle(g, cx, 560, Math.min(150, colW * .24), s.lit ? C.paper : '#1d2659', 8);
    uiText(g, s.lit ? 'PUNCH!' : s.foul ? 'FOUL' : 'wait…', cx, 560, { size: 44, color: s.lit ? C.ink : C.paper });
  }
  function robot(g, s, p, cx) {
    // a tin sparring boxer, printed: riveted body, sash, visor eyes, red gloves; tilts over on a KO
    const y = 600, open = s.rState === 'open', wind = s.rState === 'wind', hit = s.flash > 0, ko = s.robot <= 0;
    const k = Math.min(1, colW / 640);
    g.save(); g.translate(cx + (hit ? rand(-10, 10) : 0), y); g.scale(k, k); if (ko) g.rotate(.35);
    const tin = hit ? C.paper : '#a9b2d6', tinDark = '#7c86b4';
    // ring ropes behind
    g.fillStyle = 'rgba(0,0,0,.22)'; g.beginPath(); g.ellipse(0, 250, 230, 34, 0, 0, Math.PI * 2); g.fill();
    // legs + trunks
    for (const sx of [-1, 1]) { roundRect(g, sx * 70 - 34, 120, 68, 120, 14); g.fillStyle = tinDark; g.fill(); g.lineWidth = 7; g.strokeStyle = C.ink; g.stroke(); }
    roundRect(g, -120, 60, 240, 90, 18); g.fillStyle = C.blue; g.fill(); g.lineWidth = 8; g.stroke(); g.fillStyle = C.gold; g.fillRect(-120, 60, 240, 22); g.strokeRect(-120, 60, 240, 22);
    // torso
    roundRect(g, -140, -150, 280, 220, 36); g.fillStyle = tin; g.fill(); g.lineWidth = 9; g.stroke();
    g.fillStyle = 'rgba(0,0,0,.12)'; roundRect(g, 60, -140, 70, 200, 30); g.fill();
    g.fillStyle = C.ink; for (const [rx, ry] of [[-112, -122], [112, -122], [-112, 40], [112, 40]]) { g.beginPath(); g.arc(rx, ry, 6, 0, 7); g.fill(); }
    // chest plate with a number
    roundRect(g, -56, -96, 112, 80, 12); g.fillStyle = C.paper; g.fill(); g.lineWidth = 6; g.stroke();
    g.font = '600 56px Teko'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = C.red; g.fillText('18', 0, -54);
    // head
    roundRect(g, -84, -290, 168, 140, 26); g.fillStyle = tin; g.fill(); g.lineWidth = 9; g.stroke();
    g.beginPath(); g.moveTo(0, -290); g.lineTo(0, -330); g.stroke(); keyCircle(g, 0, -338, 12, wind ? C.red : C.gold, 6);
    roundRect(g, -64, -258, 128, 48, 14); g.fillStyle = C.ink; g.fill();
    if (ko) { g.strokeStyle = C.paper; g.lineWidth = 7; for (const ex of [-30, 30]) { g.beginPath(); g.moveTo(ex - 12, -246); g.lineTo(ex + 12, -222); g.moveTo(ex + 12, -246); g.lineTo(ex - 12, -222); g.stroke(); } }
    else { const eye = wind ? C.red : open ? C.green : C.gold; g.fillStyle = eye; g.fillRect(-48, -244, 32, 18); g.fillRect(16, -244, 32, 18); }
    g.fillStyle = C.ink; g.fillRect(-36, -192, 72, 10);
    // arms + gloves: guard up, open (dropped wide) or winding up the right hook
    for (const sx of [-1, 1]) {
      const gx = open || ko ? sx * 230 : sx * 92 + (wind && sx > 0 ? 70 : 0), gy = open || ko ? 70 : wind && sx > 0 ? -250 : -190;
      g.strokeStyle = C.ink; g.lineWidth = 34; g.lineCap = 'round'; g.beginPath(); g.moveTo(sx * 140, -110); g.lineTo(gx, gy + 20); g.stroke();
      g.strokeStyle = tinDark; g.lineWidth = 20; g.stroke();
      keyCircle(g, gx, gy, 74, C.red, 9); g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.ellipse(gx - 22, gy - 24, 20, 12, -.6, 0, 7); g.fill();
      g.fillStyle = C.paper; g.fillRect(gx - 50, gy + 44, 100, 16);
    }
    g.restore();
    if (ko) letter(g, 'K.O.', cx, 420, { size: 130 * Math.max(.6, k) });
    // health bars
    g.fillStyle = C.ink; g.fillRect(cx - 150, 196, 300, 28); g.fillStyle = C.gold; g.fillRect(cx - 146, 200, 292 * s.robot / 100, 20); uiText(g, `${p.name}'s robot`, cx, 170, { size: 34, color: p.color.hex });
    g.fillStyle = C.ink; g.fillRect(cx - 150, 950, 300, 28); g.fillStyle = p.color.hex; g.fillRect(cx - 146, 954, 292 * s.hp / 100, 20); uiText(g, p.name, cx, 1010, { size: 30 });
    if (s.robot > 0 && s.hp > 0) { if (wind) uiText(g, 'BLOCK! raise your phone', cx, 905, { size: 34, color: C.gold }); else if (open) uiText(g, 'OPEN · punch!', cx, 905, { size: 34, color: C.green }); }
  }

  return {
    update(dt) {
      const g = cv.begin(dt);
      arena(g, '#2a1220');
      for (let i = 0; i < n; i++) { g.fillStyle = i % 2 ? 'rgba(255,255,255,.02)' : 'rgba(0,0,0,.05)'; g.fillRect(i * colW, 0, colW, H); }
      if (started && !over) {
        if (mode === 'speed') { time -= dt; ctx.hud.timer(time); if (time <= 0) end(); }
        if (mode === 'reflex') {
          let allDone = true;
          for (const p of ps) { const s = S.get(p); if (!s.lit && !s.foul && !s.rtThisRound) { s.waitT -= dt; if (s.waitT <= 0) { s.lit = true; s.litAt = ctx.time; A.sfx('bell', { pitch: 1 + s.i * .05 }); ctx.buzz(p, 20); } } if (s.lit && ctx.time - s.litAt > 1.6) { s.lit = false; s.rtThisRound = true; } if (!(s.rtThisRound || s.foul)) allDone = false; }
          if (allDone && !roundWait) { roundWait = true; setTimeout(() => { roundWait = false; for (const p of ps) S.get(p).rtThisRound = false; nextReflex(); }, 1300); }
        }
        if (mode === 'spar') for (const p of ps) {
          const s = S.get(p); if (s.robot <= 0 || s.hp <= 0) continue; s.rT -= dt; s.flash = Math.max(0, s.flash - dt);
          if (s.rT <= 0) {
            if (s.rState === 'wind') { const up = p.m.up[1] > .7 || ctx.btn(p, 'block'); if (up) { s.blocks++; A.sfx('block'); cv.pop(colW * (s.i + .5), 760, 'Blocked!', { size: 60 }); ctx.buzz(p, 30); } else { s.hp = Math.max(0, s.hp - 15); s.taken++; A.sfx('hit'); ctx.hud.flash(C.red, .25); ctx.buzz(p, [120, 50, 120]); cv.shake(10); if (s.hp <= 0) { cv.pop(colW * (s.i + .5), 300, 'Down!', { size: 100, color: C.paper, shadow: C.red }); checkSpar(); } } s.rState = 'guard'; s.rT = rand(.8, 1.6) / D; }
            else if (s.rState === 'guard') { s.rState = Math.random() < .55 ? 'open' : 'wind'; s.rT = s.rState === 'open' ? rand(.9, 1.6) / D : rand(.7, 1.0) / D; if (s.rState === 'wind') A.sfx('power', { pitch: .6, vol: .5 }); }
            else { s.rState = 'guard'; s.rT = rand(.6, 1.4); }
          }
        }
      }
      for (const p of ps) {
        const s = S.get(p), cx = colW * (s.i + .5);
        if (mode === 'power') { s.puckV -= 3.2 * dt; s.puck += s.puckV * dt; if (s.puck < 0) { s.puck = 0; s.puckV = 0; } if (s.puck >= 1 && s.puckV > 0) { s.puck = 1; s.puckV = -.6; s.bell = 1.2; A.sfx('bell'); ctx.say('Ding!'); } s.bell = Math.max(0, s.bell - dt); tower(g, s, p, cx); uiText(g, p.name, cx, 1040, { size: 32 }); }
        else if (mode === 'speed') { s.bagV -= s.bag * 30 * dt; s.bagV *= 1 - 3 * dt; s.bag += s.bagV * dt; s.bag = clamp(s.bag, -.5, .5); bag(g, s, p, cx); letter(g, String(s.count), cx, 900, { size: 110 }); uiText(g, p.name, cx, 1010, { size: 32 }); }
        else if (mode === 'reflex') { pad(g, s, p, cx); uiText(g, p.name, cx, 880, { size: 34 }); }
        else robot(g, s, p, cx);
        drawMark(g, p.color, cx, 70 + (mode === 'power' ? 0 : 0), 0);
      }
      cv.end(dt);
    },
    onEvent(p, ev) { if (ev.e === 'flick' && (ev.dir === 'fwd' || (mode !== 'reflex' && ev.g > 1.6))) punch(p, ev.g || 2); },
    destroy() {},
  };
}
let roundWait = false;
