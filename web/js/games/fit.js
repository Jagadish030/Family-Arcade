/* Fit Rush. The phone counts the reps (squats, jumping jacks, high knees, punches, jumps); the TV keeps
   a printed tally board for everyone and a little coach figure who shows the move.
   60 Seconds: the host picks an exercise · Circuit: five exercises, 30 s each with short rests ·
   Race to 20: the host picks, first to 20 reps wins. */
import { C, W, H, uiText, letter, drawMark, keyCircle, arena, card } from '../tv/fx2d.js';
import { clamp } from '../core/util.js';

const EX = {
  squat: { name: 'Squats', hint: 'Hold the phone flat against your chest. Squat down, stand up.', kcal: .45 },
  jack: { name: 'Jumping jacks', hint: 'Phone in one hand. Arms up over your head, then down to your sides.', kcal: .3 },
  knees: { name: 'High knees', hint: 'Phone held at your chest. Run on the spot, knees high.', kcal: .2 },
  punch: { name: 'Punches', hint: 'Grip the phone firmly (use the strap) and punch forward.', kcal: .15 },
  jump: { name: 'Jumps', hint: 'Phone held at your chest. Jump straight up.', kcal: .35 },
};
const ORDER = ['squat', 'jack', 'knees', 'punch', 'jump'];

export default async function create(ctx) {
  const cv = ctx.canvas2d(), ps = ctx.players, A = ctx.audio, mode = ctx.mode, n = ps.length;
  const S = new Map(ps.map((p) => [p, { reps: 0, by: {}, done: 0, flash: 0 }]));
  const host = ps.find((p) => p.host) || ps[0];
  const GOAL = 20, LEN = mode === 'circuit' ? 30 : 60, REST = 10;
  let ex = null, phase = 'pick', time = 0, step = 0, over = false, T = 0, finishers = [];
  ctx.hud.players(ps, { digits: 3, label: 'reps' });

  function fitLayout() { for (const p of ps) ctx.layout(p, { kind: 'fit', exercise: ex, title: EX[ex].name, hint: EX[ex].hint, hint2: 'Your phone counts every rep.', noCenter: true }); }
  async function begin(id) {
    ex = id; phase = 'get'; fitLayout();
    ctx.hud.banner(EX[ex].name, { sub: EX[ex].hint, ms: 3200 }); ctx.say(EX[ex].name);
    await ctx.wait(3.4); if (over) return; await ctx.hud.countdown(3); if (over) return;
    phase = 'go'; time = mode === 'race' ? 0 : LEN; A.music.play('action');
  }
  (async () => {
    ctx.hud.banner({ sixty: '60 Seconds', circuit: 'Circuit', race: 'Race to 20' }[mode], { sub: mode === 'circuit' ? 'Five exercises, 30 seconds each' : `${host.name} picks the exercise`, ms: 2400 });
    await ctx.wait(2.4);
    if (mode === 'circuit') return begin(ORDER[0]);
    ctx.layout(host, { kind: 'choices', hint: 'Pick the exercise', choices: ORDER.map((k) => EX[k].name) });
    for (const p of ps) if (p !== host) ctx.layout(p, { kind: 'watch', text: `${host.name} is picking`, sub: 'Get some space around you.' });
    ctx.hud.prompt(`${host.name}, pick an exercise on your phone`);
  })();

  async function stationDone() {
    phase = 'rest'; A.sfx('bell'); A.music.stop(.4);
    step++;
    if (step >= ORDER.length) return end();
    const nx = ORDER[step]; ex = nx;
    ctx.hud.banner('Rest', { sub: `Next: ${EX[nx].name}`, ms: 2000 }); ctx.say(`Rest. Next, ${EX[nx].name}`);
    for (const p of ps) ctx.layout(p, { kind: 'watch', text: 'Rest', sub: `Next: ${EX[nx].name}. ${EX[nx].hint}` });
    time = REST; phase = 'rest';
  }
  function end() {
    if (over) return; over = true; phase = 'over'; A.music.stop(.8); ctx.hud.timer(null); ctx.hud.prompt(null);
    const ranking = ps.map((p) => { const s = S.get(p); const kcal = Object.entries(s.by).reduce((a, [k, v]) => a + v * EX[k].kcal, 0);
      if (mode === 'race') { const at = finishers.indexOf(p); return { p, score: at >= 0 ? 1000 - at * 10 : s.reps, display: s.reps, line: at >= 0 ? `20 reps in ${s.done.toFixed(1)} s` : `${s.reps} reps`, best: at >= 0 && ctx.best(p, Math.round(s.done * 10), true) }; }
      const line = mode === 'circuit' ? ORDER.map((k) => `${s.by[k] || 0} ${EX[k].name.toLowerCase()}`).join(' · ') : `${s.reps} ${EX[ex].name.toLowerCase()} · about ${Math.round(kcal)} kcal`;
      return { p, score: s.reps, line, best: ctx.best(p, s.reps) }; }).sort((a, b) => b.score - a.score);
    ctx.finish({ ranking });
  }

  /* ---------- coach figure ---------- */
  function coach(g, x, y, k, t) {
    const ph = (Math.sin(t * Math.PI * 2 * .9) + 1) / 2; // 0..1 cycle at the pace to follow
    let hip = 0, armA = .3, armB = .3, kneeL = 0, kneeR = 0, lift = 0, punch = 0;
    if (ex === 'squat') { hip = ph * 70; kneeL = kneeR = ph * 1.1; armA = armB = 1.4 * ph + .2; }
    else if (ex === 'jack') { armA = armB = .3 + ph * 2.6; kneeL = -ph * .4; kneeR = ph * .4; lift = ph * 20; }
    else if (ex === 'knees') { kneeL = ph * 1.5; kneeR = (1 - ph) * 1.5; armA = ph; armB = 1 - ph; }
    else if (ex === 'punch') { punch = ph; armA = .5; armB = .5; }
    else if (ex === 'jump') { lift = Math.max(0, Math.sin(t * Math.PI * 2 * .9)) * 60; kneeL = kneeR = (1 - Math.min(1, lift / 30)) * .5; armA = armB = .4 + lift / 60; }
    g.save(); g.translate(x, y - lift); g.scale(k, k); g.lineCap = 'round'; g.lineJoin = 'round';
    const stroke = (pts, col, w) => { g.strokeStyle = C.ink; g.lineWidth = w + 10; g.beginPath(); pts.forEach(([a, b], i) => (i ? g.lineTo(a, b) : g.moveTo(a, b))); g.stroke(); g.strokeStyle = col; g.lineWidth = w; g.stroke(); };
    const hy = -110 + hip, sy = -230 + hip;
    stroke([[-26, hy], [-26 - Math.sin(kneeL) * 60 - (ex === 'jack' ? 30 * ph : 0), hy + 70 * Math.cos(kneeL * .6)], [-30 - (ex === 'jack' ? 50 * ph : 0), 0]], C.blue, 26);
    stroke([[26, hy], [26 + Math.sin(kneeR) * 60 + (ex === 'jack' ? 30 * ph : 0), hy + 70 * Math.cos(kneeR * .6)], [30 + (ex === 'jack' ? 50 * ph : 0), 0]], C.blue, 26);
    stroke([[0, hy], [0, sy]], C.pink, 44);
    const arm = (s, a) => { const ex2 = s * Math.sin(a) * 90, ey = -Math.cos(a) * 90; stroke([[s * 20, sy + 10], [s * 20 + ex2 * .6 + (ex === 'punch' && s > 0 ? punch * 40 : 0), sy + 10 + ey * .6], [s * 20 + ex2 + (ex === 'punch' && s > 0 ? punch * 90 : ex === 'punch' ? (1 - punch) * 60 : 0), sy + 10 + ey]], C.gold, 20); };
    arm(-1, Math.PI - armA); arm(1, Math.PI - armB);
    keyCircle(g, 0, sy - 52, 40, '#e9c39a', 9);
    g.restore();
  }

  return {
    update(dt) {
      T += dt; const g = cv.begin(dt);
      arena(g, '#3a1430', T);
      if (phase === 'go' && !over) {
        if (mode === 'race') { time += dt; ctx.hud.timer(Math.floor(time), { label: 'seconds' }); }
        else { time -= dt; ctx.hud.timer(time); if (time <= 0) { if (mode === 'circuit') stationDone(); else end(); } }
      } else if (phase === 'rest') { time -= dt; ctx.hud.timer(time, { label: 'rest' }); if (time <= 0) { phase = 'starting'; begin(ORDER[step]); } }
      // coach panel
      card(g, 60, 160, 420, 620);
      if (ex) { coach(g, 270, 700, 1.4, T); letter(g, EX[ex].name, 270, 230, { size: 46, color: C.pink, stroke: false }); uiText(g, phase === 'go' ? 'keep this pace' : phase === 'rest' ? 'next up' : 'get ready', 270, 290, { size: 28, color: C.ink }); }
      else letter(g, 'Pick one', 270, 450, { size: 54, color: C.ink, stroke: false });
      if (mode === 'circuit') ORDER.forEach((k, i) => { keyCircle(g, 140 + i * 65, 820, 22, i < step ? C.green : i === step ? C.gold : C.paper, 5); });
      // tally board
      const x0 = 560, wAll = W - x0 - 60, colW = wAll / n;
      for (const [i, p] of ps.entries()) {
        const s = S.get(p), cx = x0 + colW * (i + .5); s.flash = Math.max(0, s.flash - dt * 3);
        const top = 200, bot = 860, goal = mode === 'race' ? GOAL : Math.max(30, ...ps.map((q) => S.get(q).reps) , 1);
        const k = clamp(s.reps / goal, 0, 1), bw = Math.min(150, colW * .55);
        g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(cx - bw / 2 - 6, top - 6, bw + 12, bot - top + 12); g.fillStyle = 'rgba(255,255,255,.07)'; g.fillRect(cx - bw / 2, top, bw, bot - top);
        g.fillStyle = s.flash > 0 ? C.paper : p.color.hex; g.fillRect(cx - bw / 2, bot - (bot - top) * k, bw, (bot - top) * k);
        g.fillStyle = 'rgba(0,0,0,.18)'; for (let t = 1; t < 10; t++) g.fillRect(cx - bw / 2, top + (bot - top) * t / 10, bw, 3);
        letter(g, String(s.reps), cx, top - 70, { size: Math.min(110, colW * .5) });
        drawMark(g, p.color, cx, bot + 60, 34);
        uiText(g, p.name, cx, bot + 120, { size: Math.min(34, colW * .16) });
        if (mode === 'race' && finishers.includes(p)) uiText(g, ['1st!', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th'][finishers.indexOf(p)], cx, top + 40, { size: 40, color: C.ink });
      }
      cv.end(dt);
    },
    onChoice(p, i) { if (phase !== 'pick' || p !== host || !ORDER[i]) return; phase = 'starting'; A.sfx('select'); ctx.hud.prompt(null); begin(ORDER[i]); },
    onEvent(p, ev) {
      if (ev.e !== 'rep' || phase !== 'go' || over) return; const s = S.get(p);
      if (ev.ex && ev.ex !== ex) return;
      if (mode === 'race' && finishers.includes(p)) return;
      s.reps++; s.by[ex] = (s.by[ex] || 0) + 1; s.flash = 1; ctx.hud.score(p, s.reps); A.sfx('pop', { pitch: 1 + (s.reps % 10) * .04, vol: .4 });
      if (s.reps % 10 === 0) { A.sfx('coin'); ctx.say(`${p.name}, ${s.reps}`); }
      if (mode === 'race' && s.reps >= GOAL) { finishers.push(p); s.done = time; A.sfx('win'); ctx.say(`${p.name} finishes ${['first', 'second', 'third'][finishers.length - 1] || ''}`); if (finishers.length === n || (n > 1 && finishers.length >= Math.min(3, n))) setTimeout(end, 1500); else if (n === 1) setTimeout(end, 1500); }
    },
    destroy() {},
  };
}
