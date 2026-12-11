/* Move Master. The Master calls moves out loud and on the TV; everyone answers with their phone.
   Moves: point up, point down, tilt left, tilt right, shake, punch, jump, spin, freeze.
   Master Says: obey only when the Master says so; a wrong move or a late one and you are out.
   Fastest: everyone does every move, quicker answers score more.  Memory: watch the chain, then repeat it. */
import { C, W, H, uiText, letter, drawMark, keyCircle, roundRect, arena } from '../tv/fx2d.js';
import { rand, pick, clamp } from '../core/util.js';

const MOVES = { up: 'Point up', down: 'Point down', left: 'Tilt left', right: 'Tilt right', shake: 'Shake it', punch: 'Punch', jump: 'Jump', spin: 'Spin around', freeze: 'Freeze' };
const POSES = ['up', 'down', 'left', 'right'];

export default async function create(ctx) {
  const cv = ctx.canvas2d(), ps = ctx.players, A = ctx.audio, D = ctx.D, mode = ctx.mode, n = ps.length;
  const S = new Map(ps.map((p) => [p, { out: false, score: 0, lives: n === 1 && mode !== 'speed' ? 3 : 1, armed: true, poseT: 0, pose: null, lastEv: 0, ans: null, at: 0, moved: false, prog: 0, mark: '', markT: 0, rounds: 0, best: 0 }]));
  ctx.hud.players(ps, { digits: 3 });
  ctx.layout(null, { kind: 'buttons', hint: 'Hold the phone pointing at the TV between moves.', buttons: [], big: 'Listen to the Master' });

  let round = 0, phase = 'intro', cmd = null, says = true, window0 = 0, winT = 0, chain = [], showI = 0, over = false, T = 0, card = { move: null, says: true, t: 0 };
  const MAXR = mode === 'speed' ? 12 : 40;

  /* ---------- move detection ---------- */
  function poseOf(p) { const f = p.m.f, r = p.m.roll; if (f[1] > .72) return 'up'; if (f[1] < -.72) return 'down'; if (r < -.62) return 'left'; if (r > .62) return 'right'; return null; }
  function neutral(p) { return Math.abs(p.m.f[1]) < .45 && Math.abs(p.m.roll) < .35; }
  function detect(p, move) { // called when a player makes a move
    const s = S.get(p); if (s.out || over) return;
    if (phase === 'act' && cmd === 'freeze') { s.moved = true; return; }
    if (phase === 'act') answer(p, move);
    else if (phase === 'repeat') repeatMove(p, move);
  }

  /* ---------- flow ---------- */
  (async () => {
    ctx.hud.banner({ simon: 'Master Says', speed: 'Fastest', memory: 'Memory' }[mode], { sub: { simon: 'Only obey when the Master says so', speed: 'Do every move, as fast as you can', memory: 'Watch the chain, then repeat it' }[mode], ms: 2600 });
    A.music.play('bazaar'); A.music.duck && A.music.duck(.35);
    await ctx.wait(2.8); next();
  })();
  const alive = () => ps.filter((p) => !S.get(p).out);

  async function next() {
    if (over) return; round++;
    if (round > MAXR || (n > 1 && alive().length <= 1 && mode !== 'speed') || alive().length === 0) return end();
    phase = 'ready'; card = { move: null, says: true, t: 0 };
    for (const p of ps) { const s = S.get(p); s.ans = null; s.moved = false; s.armed = neutral(p); }
    ctx.hud.prompt(`Round ${round}`, 'Point at the TV');
    await ctx.wait(mode === 'memory' ? .6 : 1.1); if (over) return;
    if (mode === 'memory') return memoryRound();
    cmd = pick(Object.keys(MOVES).filter((m) => m !== cmd && (mode === 'speed' ? true : true)));
    says = mode !== 'simon' ? true : (cmd === 'freeze' ? true : Math.random() < .65);
    card = { move: cmd, says, t: 0 };
    const line = (mode === 'simon' && says ? 'Master says ' : '') + MOVES[cmd].toLowerCase();
    ctx.say(line); A.sfx('bell', { pitch: says ? 1 : .8, vol: .5 }); ctx.hud.prompt(null);
    window0 = cmd === 'freeze' ? 2.4 : clamp((mode === 'speed' ? 2.6 : 3.0) - round * .06, 1.5, 3) / Math.sqrt(D);
    winT = window0; phase = 'act';
  }
  function answer(p, move) {
    const s = S.get(p); if (s.ans) return;
    s.ans = move; s.at = window0 - winT;
    if (mode === 'simon') {
      if (!says) return fail(p, 'Master did not say!');
      if (move !== cmd) return fail(p, `That was ${MOVES[move].toLowerCase()}`);
      s.mark = 'ok'; s.markT = 1; A.sfx('coin', { pitch: 1.2, vol: .5 }); ctx.buzz(p, 25);
    } else if (mode === 'speed') {
      if (move !== cmd) { s.score = Math.max(0, s.score - 20); ctx.hud.score(p, s.score); s.mark = 'bad'; s.markT = 1; A.sfx('miss', { vol: .5 }); ctx.buzz(p, [60, 40, 60]); return; }
      const place = ps.filter((q) => { const t = S.get(q); return t.ans === cmd && t.at <= s.at; }).length;
      const pts = [100, 80, 65, 50, 40, 32, 26, 20][place - 1] || 15; s.score += pts; ctx.hud.score(p, s.score);
      s.mark = place === 1 ? 'first' : 'ok'; s.markT = 1; A.sfx('coin', { pitch: 1 + (place === 1 ? .3 : 0), vol: .5 }); ctx.buzz(p, 25);
      cv.pop(slotX(p), 820, `+${pts}`, { size: 54 });
    }
  }
  function fail(p, why) {
    const s = S.get(p); s.lives--; s.mark = 'bad'; s.markT = 1.6; ctx.buzz(p, [120, 60, 120]); A.sfx('lose');
    if (s.lives <= 0) { s.out = true; ctx.hud.out(p); ctx.hud.status(p, 'Out', 'bad'); cv.pop(slotX(p), 760, 'Out!', { size: 70, color: C.paper, shadow: C.red }); ctx.say(`${p.name} is out`); }
    else { ctx.hud.status(p, `${s.lives} lives`, 'bad'); cv.pop(slotX(p), 760, why.length < 14 ? why : 'Oops!', { size: 54, color: C.paper, shadow: C.red }); }
  }
  function closeAct() {
    phase = 'judge';
    for (const p of alive()) {
      const s = S.get(p);
      if (mode === 'simon') {
        if (cmd === 'freeze') { if (s.moved) fail(p, 'You moved!'); else { s.mark = 'ok'; s.markT = 1; } }
        else if (says && !s.ans) fail(p, 'Too slow');
        else if (!says && !s.ans) { s.mark = 'ok'; s.markT = 1; }
        if (!S.get(p).out) { s.rounds++; s.score = s.rounds; ctx.hud.score(p, s.score); }
      } else if (mode === 'speed' && cmd === 'freeze') { if (s.moved) { s.score = Math.max(0, s.score - 30); s.mark = 'bad'; } else { s.score += 30; s.mark = 'ok'; } s.markT = 1; ctx.hud.score(p, s.score); }
      else if (mode === 'speed' && !s.ans) { s.mark = 'slow'; s.markT = 1; }
    }
    if (mode === 'simon' && !says) ctx.say(cmd === 'freeze' ? '' : 'The Master did not say!');
    setTimeout(next, 1300);
  }

  // memory
  async function memoryRound() {
    const pool = Object.keys(MOVES).filter((m) => m !== 'freeze');
    if (!chain.length) chain = [pick(pool), pick(pool)]; else { let m; do m = pick(pool); while (m === chain[chain.length - 1]); chain.push(m); }
    phase = 'show'; ctx.hud.prompt(`Watch ${chain.length} moves`);
    for (showI = 0; showI < chain.length; showI++) { card = { move: chain[showI], says: true, t: 0, idx: showI + 1 }; ctx.say(MOVES[chain[showI]].toLowerCase()); A.sfx('bell', { vol: .4, pitch: 1 + showI * .05 }); await ctx.wait(Math.max(.75, 1.3 - chain.length * .04)); card = { move: null }; await ctx.wait(.2); if (over) return; }
    ctx.hud.prompt('Your turn!', 'Repeat the chain'); ctx.say('Your turn'); A.sfx('go');
    for (const p of alive()) { const s = S.get(p); s.prog = 0; s.moveT = 2.8 / Math.sqrt(D); }
    phase = 'repeat'; card = { move: null, repeat: true };
  }
  function repeatMove(p, move) {
    const s = S.get(p); if (s.prog >= chain.length) return;
    if (move === chain[s.prog]) { s.prog++; s.moveT = 2.8 / Math.sqrt(D); A.sfx('coin', { pitch: 1 + s.prog * .06, vol: .5 }); ctx.buzz(p, 20); if (s.prog >= chain.length) { s.mark = 'ok'; s.markT = 1.2; s.best = chain.length; s.score = chain.length; ctx.hud.score(p, s.score); } }
    else fail(p, `It was ${MOVES[chain[s.prog]].toLowerCase()}`);
  }

  function end() {
    if (over) return; over = true; phase = 'over'; A.music.stop(.8); ctx.hud.prompt(null);
    const ranking = ps.map((p) => { const s = S.get(p); return { p, score: s.score * 10 + (s.out ? 0 : 5), display: s.score, line: mode === 'simon' ? `${s.rounds} rounds${s.out ? '' : ' · still standing'}` : mode === 'memory' ? `chain of ${s.best}` : `${s.score} points`, best: ctx.best(p, s.score) }; }).sort((a, b) => b.score - a.score);
    ctx.finish({ ranking });
  }

  /* ---------- pictograms ---------- */
  function phone(g, x, y, a, k = 1) { g.save(); g.translate(x, y); g.rotate(a); g.scale(k, k); roundRect(g, -48, -90, 96, 180, 18); g.fillStyle = C.paper; g.fill(); g.lineWidth = 9; g.strokeStyle = C.ink; g.stroke(); g.fillStyle = C.blue; roundRect(g, -36, -72, 72, 130, 8); g.fill(); keyCircle(g, 0, 74, 7, C.ink, 0); g.restore(); }
  function arrow(g, x, y, a, len = 120) { g.save(); g.translate(x, y); g.rotate(a); g.strokeStyle = C.ink; g.lineWidth = 26; g.lineCap = 'round'; g.beginPath(); g.moveTo(-len / 2, 0); g.lineTo(len / 2, 0); g.stroke(); g.strokeStyle = C.gold; g.lineWidth = 14; g.stroke(); g.fillStyle = C.gold; g.strokeStyle = C.ink; g.lineWidth = 7; g.beginPath(); g.moveTo(len / 2 + 34, 0); g.lineTo(len / 2 - 10, -34); g.lineTo(len / 2 - 10, 34); g.closePath(); g.fill(); g.stroke(); g.restore(); }
  function picto(g, move, x, y, t) {
    const w = Math.sin(t * 8);
    switch (move) {
      case 'up': phone(g, x, y, 0); arrow(g, x + 150, y, -Math.PI / 2); break;
      case 'down': phone(g, x, y, Math.PI); arrow(g, x + 150, y, Math.PI / 2); break;
      case 'left': phone(g, x, y, -.7); arrow(g, x, y - 170, Math.PI, 140); break;
      case 'right': phone(g, x, y, .7); arrow(g, x, y - 170, 0, 140); break;
      case 'shake': phone(g, x + w * 30, y, w * .2); g.strokeStyle = C.ink; g.lineWidth = 10; for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(x + s * (90 + i * 24), y - 50 + i * 10); g.lineTo(x + s * (90 + i * 24), y + 50 - i * 10); g.stroke(); } break;
      case 'punch': { const k = (t * 2) % 1; keyCircle(g, x - 60 + k * 120, y, 70, C.red, 9); g.fillStyle = C.ink; for (let i = 0; i < 3; i++) g.fillRect(x - 70 + k * 120 + i * 22, y - 50, 8, 34); arrow(g, x - 160, y + 120, 0, 140); break; }
      case 'jump': { const k = Math.abs(Math.sin(t * 4)); keyCircle(g, x, y - 40 - k * 60, 34, C.paper, 8); g.strokeStyle = C.ink; g.lineWidth = 16; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y - k * 60); g.lineTo(x, y + 70 - k * 60); g.moveTo(x - 50, y + 130 - k * 50); g.lineTo(x, y + 70 - k * 60); g.lineTo(x + 50, y + 130 - k * 50); g.stroke(); g.fillStyle = C.ink; g.fillRect(x - 110, y + 150, 220, 12); break; }
      case 'spin': g.strokeStyle = C.ink; g.lineWidth = 26; g.beginPath(); g.arc(x, y, 110, -.3, Math.PI * 1.6); g.stroke(); g.strokeStyle = C.gold; g.lineWidth = 14; g.stroke(); phone(g, x + Math.cos(t * 4) * 110, y + Math.sin(t * 4) * 110, t * 4 + Math.PI / 2, .55); break;
      case 'freeze': g.strokeStyle = C.ink; g.lineWidth = 22; g.lineCap = 'round'; for (let i = 0; i < 3; i++) { const a = i * Math.PI / 3; g.beginPath(); g.moveTo(x - Math.cos(a) * 130, y - Math.sin(a) * 130); g.lineTo(x + Math.cos(a) * 130, y + Math.sin(a) * 130); g.stroke(); } g.strokeStyle = C.sky; g.lineWidth = 12; for (let i = 0; i < 3; i++) { const a = i * Math.PI / 3; g.beginPath(); g.moveTo(x - Math.cos(a) * 130, y - Math.sin(a) * 130); g.lineTo(x + Math.cos(a) * 130, y + Math.sin(a) * 130); g.stroke(); } break;
    }
  }
  const slotX = (p) => (ps.indexOf(p) + .5) * (W / n);

  return {
    update(dt) {
      T += dt; const g = cv.begin(dt);
      arena(g, '#0f3a2c', T);
      g.fillStyle = 'rgba(255,255,255,.025)'; for (let i = 0; i < 24; i++) { g.save(); g.translate(W / 2, 400); g.rotate(i * Math.PI / 12 + T * .05); g.beginPath(); g.moveTo(0, 0); g.lineTo(1400, -90); g.lineTo(1400, 90); g.fill(); g.restore(); }
      // detection
      for (const p of ps) {
        const s = S.get(p); s.markT = Math.max(0, s.markT - dt); if (s.out) continue;
        const pose = poseOf(p);
        if (!s.armed && neutral(p)) s.armed = true;
        if (pose && pose === s.pose) s.poseT += dt; else { s.pose = pose; s.poseT = 0; }
        if (pose && s.armed && s.poseT > .18) { s.armed = false; detect(p, pose); }
        if (phase === 'act' && cmd === 'freeze' && p.m.rot > 170) s.moved = true;
        if (phase === 'repeat') { s.moveT -= dt; if (s.prog < chain.length && s.moveT <= 0) fail(p, 'Too slow'); }
      }
      if (phase === 'act') { winT -= dt; if (winT <= 0) closeAct(); }
      if (phase === 'repeat' && alive().every((p) => S.get(p).prog >= chain.length || S.get(p).out)) { phase = 'judge'; setTimeout(next, 1200); }
      // card
      g.save(); g.translate(W / 2, 400); roundRect(g, -520, -300, 1040, 560, 30); g.fillStyle = C.paper; g.fill(); g.lineWidth = 12; g.strokeStyle = C.ink; g.stroke(); g.fillStyle = C.ink; g.globalAlpha = .12; roundRect(g, -500, -280, 1000, 520, 22); g.fill(); g.globalAlpha = 1; g.restore();
      if (card.move) {
        picto(g, card.move, W / 2 - 220, 380, T);
        if (mode === 'simon') { if (card.says) letter(g, 'Master says', W / 2 + 230, 250, { size: 64 }); else uiText(g, '(no "Master says")', W / 2 + 230, 250, { size: 34, color: C.ink }); }
        letter(g, MOVES[card.move], W / 2 + 230, 380, { size: 96, color: C.pink, shadow: C.ink });
        if (card.idx) uiText(g, `move ${card.idx}`, W / 2 + 230, 500, { size: 34, color: C.ink });
      } else if (card.repeat) { letter(g, 'Your turn!', W / 2, 360, { size: 110 }); uiText(g, `Repeat all ${chain.length} moves, then point back at the TV`, W / 2, 470, { size: 34, color: C.ink }); }
      else letter(g, phase === 'ready' ? 'Point at the TV' : 'Move Master', W / 2, 400, { size: 90 });
      if (phase === 'act') { const k = clamp(winT / window0, 0, 1); g.fillStyle = C.ink; g.fillRect(W / 2 - 480, 640, 960, 26); g.fillStyle = k < .3 ? C.red : C.gold; g.fillRect(W / 2 - 474, 645, 948 * k, 16); }
      // players
      for (const p of ps) {
        const s = S.get(p), x = slotX(p), y = 880;
        g.globalAlpha = s.out ? .35 : 1;
        drawMark(g, p.color, x, y, Math.min(60, W / n * .22), { ring: s.markT > 0 && s.mark !== 'bad' });
        uiText(g, p.name, x, y + 90, { size: 32, color: C.paper });
        if (mode === 'memory' && phase === 'repeat' && !s.out) { for (let i = 0; i < chain.length; i++) keyCircle(g, x - (chain.length - 1) * 13 + i * 26, y - 90, 9, i < s.prog ? C.gold : 'rgba(0,0,0,.3)', 3); }
        if (s.markT > 0) { const lab = s.mark === 'first' ? 'First!' : s.mark === 'ok' ? 'Yes!' : s.mark === 'slow' ? 'Slow' : 'No!'; uiText(g, lab, x, y - 92, { size: 40, color: s.mark === 'bad' ? C.red : C.gold }); }
        g.globalAlpha = 1;
      }
      cv.end(dt);
    },
    onEvent(p, ev) {
      const s = S.get(p); const now = ctx.time; if (!s || now - s.lastEv < .35) return;
      let m = null;
      if (ev.e === 'shake') m = 'shake'; else if (ev.e === 'jump') m = 'jump'; else if (ev.e === 'spin') m = 'spin'; else if (ev.e === 'flick' && ev.dir === 'fwd') m = 'punch';
      if (!m) return; s.lastEv = now; detect(p, m);
    },
    get state() { return { cmd, phase, round }; },
    destroy() {},
  };
}
