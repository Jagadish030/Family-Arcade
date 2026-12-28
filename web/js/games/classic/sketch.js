/* Sky Sketch.
   Draw & Guess: one player draws on the TV by pointing (hold DRAW); everyone else picks the answer on
   their phone from four. Faster correct guesses score more; the drawer earns for every correct guess.
   Copy Cat: everyone traces the faint shape at once in their own ink; closest copy wins (recall + precision). */
import { C, W, H, uiText, letter, drawMark, roundRect, arena, card } from '../../tv/fx2d.js';
import { shuffle, pick, clamp, rand } from '../../core/util.js';

const WORDS = ['mango', 'kite', 'cricket bat', 'umbrella', 'elephant', 'peacock', 'diya', 'train', 'samosa', 'tea cup', 'coconut tree', 'bicycle', 'scooter', 'auto rickshaw', 'moon', 'rainbow', 'fish', 'house', 'car', 'aeroplane', 'ship', 'guitar', 'drum', 'flute', 'glasses', 'watch', 'phone', 'chair', 'bed', 'clock', 'key', 'book', 'pencil', 'apple', 'banana', 'ice cream', 'birthday cake', 'balloon', 'football', 'tennis racket', 'snake', 'cat', 'dog', 'cow', 'lion', 'tiger', 'monkey', 'rabbit', 'butterfly', 'spider', 'tree', 'flower', 'mountain', 'river', 'beach', 'sun', 'cloud', 'rain', 'star', 'rocket', 'robot', 'crown', 'sword', 'shield', 'castle', 'bridge', 'lighthouse', 'tent', 'campfire', 'snowman', 'egg', 'pizza', 'burger', 'noodles', 'cup of chai', 'pressure cooker', 'ceiling fan', 'television', 'laptop', 'headphones', 'camera', 'shoe', 'sock', 'hat', 'saree', 'bangle', 'ring', 'necklace', 'mirror', 'toothbrush', 'bucket', 'ladder', 'hammer', 'scissors', 'magnet', 'anchor', 'parachute', 'helicopter', 'bus', 'tractor', 'temple bell', 'kettle', 'spoon', 'bottle', 'candle', 'gift box', 'heart', 'eye', 'hand', 'tooth', 'skeleton', 'ghost', 'dragon', 'unicorn', 'cactus', 'palm tree', 'island', 'volcano', 'whale', 'octopus', 'turtle', 'owl', 'duck', 'pig', 'horse', 'camel', 'giraffe', 'zebra', 'penguin', 'bee', 'ant', 'snail'];
const PALETTE = ['#111111', '#e4007c', '#1c2fa8', '#12a150', '#e8341c', '#ffb000'];
const PAGE = { x: 210, y: 140, w: 1500, h: 860 };

/* Copy Cat shapes, in page units 0..1 */
function shapePts(name) {
  const P = [];
  const ring = (cx, cy, r, n = 64, a0 = -Math.PI / 2) => { for (let i = 0; i <= n; i++) { const a = a0 + i / n * Math.PI * 2; P.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r * 1.6]); } };
  const poly = (pts) => { for (let i = 0; i < pts.length - 1; i++) { const [a, b] = [pts[i], pts[i + 1]]; const n = Math.ceil(Math.hypot(b[0] - a[0], (b[1] - a[1]) / 1.6) * 90); for (let k = 0; k < n; k++) P.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); } P.push(pts[pts.length - 1]); };
  switch (name) {
    case 'star': { const s = []; for (let i = 0; i <= 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? .12 : .28; s.push([.5 + Math.cos(a) * r, .5 + Math.sin(a) * r * 1.6]); } poly(s); break; }
    case 'house': poly([[.3, .85], [.3, .45], [.5, .2], [.7, .45], [.7, .85], [.3, .85]]); poly([[.45, .85], [.45, .62], [.55, .62], [.55, .85]]); break;
    case 'heart': { for (let i = 0; i <= 80; i++) { const t = i / 80 * Math.PI * 2; const x = 16 * Math.pow(Math.sin(t), 3), y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t); P.push([.5 + x / 60, .48 - y / 38]); } break; }
    case 'spiral': { for (let i = 0; i <= 140; i++) { const t = i / 140 * Math.PI * 5, r = .03 + t / (Math.PI * 5) * .26; P.push([.5 + Math.cos(t) * r, .5 + Math.sin(t) * r * 1.6]); } break; }
    case 'fish': { for (let i = 0; i <= 60; i++) { const t = i / 60 * Math.PI * 2; P.push([.45 + Math.cos(t) * .2, .5 + Math.sin(t) * .14 * 1.3]); } poly([[.65, .5], [.82, .36], [.82, .64], [.65, .5]]); break; }
    case 'bolt': poly([[.55, .15], [.38, .52], [.5, .52], [.42, .88], [.64, .44], [.52, .44], [.6, .15], [.55, .15]]); break;
    case 'moon': { for (let i = 0; i <= 50; i++) { const a = Math.PI * .3 + i / 50 * Math.PI * 1.4; P.push([.5 + Math.cos(a) * .25, .5 + Math.sin(a) * .25 * 1.6]); } for (let i = 0; i <= 40; i++) { const a = Math.PI * 1.65 - i / 40 * Math.PI * 1.3; P.push([.56 + Math.cos(a) * .17, .5 + Math.sin(a) * .2 * 1.6]); } break; }
    default: ring(.5, .5, .25);
  }
  return P.map(([x, y]) => [PAGE.x + x * PAGE.w, PAGE.y + y * PAGE.h * .62 + PAGE.h * .19]);
}
const SHAPES = ['star', 'house', 'heart', 'spiral', 'fish', 'bolt', 'moon', 'circle'];

export default async function create(ctx) {
  const cv = ctx.canvas2d(), ps = ctx.players, A = ctx.audio, D = ctx.D;
  const copy = ctx.mode === 'copy';
  const S = new Map(ps.map((p) => [p, { score: 0, strokes: [], cur: null, color: copy ? p.color.hex : '#111111', ci: 0, guessed: false, right: 0 }]));
  ctx.hud.players(ps, { digits: 4 });
  let phase = 'intro', drawer = null, word = '', choices = [], roundT = 0, round = 0, order = [], template = null, timeLeft = 0;
  const ROUND_TIME = copy ? Math.round(22 / D) : Math.round(70 / D);
  const rounds = copy ? 5 : ps.length * (ps.length <= 3 ? 2 : 1);
  const bag = shuffle(WORDS);

  const page = document.createElement('canvas'); page.width = W; page.height = H; paintPage(page.getContext('2d'));

  const drawLayout = (hint) => ({ kind: 'draw', hint, touch: { mode: 'draw', drawBtn: 'draw', label: 'Draw with your finger', hint },  buttons: [{ id: 'draw', label: 'DRAW', sub: 'hold to paint' }], palette: copy ? null : PALETTE, color: 0, tools: [{ id: 'undo', label: 'Undo', icon: 'undo' }, { id: 'clear', label: 'Clear', icon: 'trash' }] });

  async function nextRound() {
    round++;
    if (round > rounds) return end();
    for (const s of S.values()) { s.strokes = []; s.cur = null; s.guessed = false; }
    if (copy) {
      const name = SHAPES[(round - 1) % SHAPES.length]; template = shapePts(name);
      ctx.layout(null, drawLayout('Trace the shape on the TV. Hold DRAW to paint.'));
      ctx.hud.banner(`Shape ${round} of ${rounds}`, { sub: 'Trace it as closely as you can', ms: 1600 });
      await ctx.wait(1.8);
    } else {
      drawer = ps[(round - 1) % ps.length];
      word = bag.pop() || pick(WORDS);
      const decoys = shuffle(WORDS.filter((w) => w !== word)).slice(0, 3);
      choices = shuffle([word, ...decoys]);
      ctx.layout(drawer, drawLayout(`Draw: ${word.toUpperCase()}`));
      for (const p of ps) if (p !== drawer) ctx.layout(p, { kind: 'choices', hint: `${drawer.name} is drawing. What is it?`, choices: choices.map((c) => c[0].toUpperCase() + c.slice(1)), noCenter: true });
      ctx.hud.active(drawer);
      ctx.hud.banner(`${drawer.name} draws`, { sub: 'Everyone else: guess on your phone', ms: 1800 });
      A.sfx('bell');
      await ctx.wait(2);
    }
    phase = 'draw'; timeLeft = ROUND_TIME; roundT = 0;
    ctx.hud.prompt(copy ? 'Hold DRAW and trace the shape' : `${drawer.name}: hold DRAW and paint`);
  }

  async function endRound() {
    if (phase !== 'draw') return; phase = 'reveal'; ctx.hud.prompt(null); ctx.hud.timer(null);
    for (const s of S.values()) s.cur = null;
    if (copy) {
      const res = ps.map((p) => ({ p, sc: similarity(S.get(p).strokes, template) })).sort((a, b) => b.sc - a.sc);
      for (const r of res) { S.get(r.p).score += r.sc; ctx.hud.score(r.p, S.get(r.p).score); }
      ctx.hud.banner(res[0].sc > 0 ? `${res[0].p.name} +${res[0].sc}` : 'Nobody drew it', { sub: res.map((r) => `${r.p.name} ${r.sc}`).join(' · '), ms: 2600 });
      A.sfx('win');
    } else {
      ctx.set(null, { reveal: { right: choices.indexOf(word) } });
      const n = ps.filter((p) => p !== drawer && S.get(p).guessed && S.get(p).right).length;
      ctx.hud.banner(word[0].toUpperCase() + word.slice(1), { sub: n ? `${n} guessed it · ${drawer.name} +${n * 25}` : 'Nobody guessed it', ms: 2600 });
      A.sfx(n ? 'win' : 'lose');
    }
    await ctx.wait(3);
    nextRound();
  }

  function end() {
    phase = 'over'; ctx.hud.prompt(null);
    const ranking = ps.map((p) => ({ p, score: S.get(p).score, line: copy ? `${S.get(p).score} accuracy points` : `${S.get(p).score} points`, best: ctx.best(p, S.get(p).score) })).sort((a, b) => b.score - a.score);
    ctx.finish({ ranking });
  }

  (async () => { ctx.hud.banner(copy ? 'Copy Cat' : 'Draw & Guess', { sub: copy ? 'Everyone traces at once' : 'Take turns drawing', ms: 2000 }); A.music.play('chill'); await ctx.wait(2.2); nextRound(); })();

  function canDraw(p) { return phase === 'draw' && (copy || p === drawer); }
  function similarity(strokes, tpl) {
    const pts = strokes.flatMap((s) => s.pts); if (pts.length < 4) return 0;
    const R = 34; let rec = 0; for (let i = 0; i < tpl.length; i += 2) { const [tx, ty] = tpl[i]; if (pts.some(([x, y]) => (x - tx) * (x - tx) + (y - ty) * (y - ty) < R * R)) rec++; }
    rec /= Math.ceil(tpl.length / 2);
    let pre = 0; const step = Math.max(1, Math.floor(pts.length / 200)), n = Math.ceil(pts.length / step);
    for (let i = 0; i < pts.length; i += step) { const [x, y] = pts[i]; if (tpl.some(([tx, ty]) => (x - tx) * (x - tx) + (y - ty) * (y - ty) < R * R * 1.4)) pre++; }
    pre /= n;
    return Math.round(100 * (rec * .65 + pre * .35) * (rec > .15 ? 1 : .3));
  }
  function aim(p) { const [x, y] = p.m.screen(); return [PAGE.x + clamp(x, 0, 1) * PAGE.w, PAGE.y + clamp(y, 0, 1) * PAGE.h]; }

  function paintPage(g) {
    arena(g, '#1a2450');
    card(g, PAGE.x, PAGE.y, PAGE.w, PAGE.h, { fill: '#f3f2ee', r: 18, shadow: .6 });
    g.strokeStyle = 'rgba(28,47,168,.12)'; g.lineWidth = 2; for (let y = PAGE.y + 60; y < PAGE.y + PAGE.h; y += 60) { g.beginPath(); g.moveTo(PAGE.x + 10, y); g.lineTo(PAGE.x + PAGE.w - 10, y); g.stroke(); }
    g.strokeStyle = 'rgba(228,0,124,.35)'; g.beginPath(); g.moveTo(PAGE.x + 110, PAGE.y); g.lineTo(PAGE.x + 110, PAGE.y + PAGE.h); g.stroke();
    // spiral binding
    for (let x = PAGE.x + 60; x < PAGE.x + PAGE.w; x += 70) { g.beginPath(); g.ellipse(x, PAGE.y, 12, 22, 0, 0, Math.PI * 2); g.lineWidth = 6; g.strokeStyle = C.ink; g.stroke(); }
  }
  function drawStroke(g, pts, color, w = 14) {
    if (pts.length < 2) { if (pts.length === 1) { g.fillStyle = color; g.beginPath(); g.arc(pts[0][0], pts[0][1], w / 2, 0, Math.PI * 2); g.fill(); } return; }
    g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = color; g.lineWidth = w; g.beginPath(); g.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length - 1; i++) { const mx = (pts[i][0] + pts[i + 1][0]) / 2, my = (pts[i][1] + pts[i + 1][1]) / 2; g.quadraticCurveTo(pts[i][0], pts[i][1], mx, my); }
    const l = pts[pts.length - 1]; g.lineTo(l[0], l[1]); g.stroke();
  }

  return {
    update(dt) {
      const g = cv.begin(dt); g.drawImage(page, 0, 0);
      if (phase === 'draw') {
        timeLeft -= dt; roundT += dt; ctx.hud.timer(timeLeft);
        if (timeLeft <= 0) endRound();
        if (!copy && ps.filter((p) => p !== drawer).every((p) => S.get(p).guessed)) endRound();
      }
      if (copy && template) { g.setLineDash([4, 16]); g.lineCap = 'round'; g.lineWidth = 12; g.strokeStyle = 'rgba(17,17,17,.28)'; g.beginPath(); template.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); g.setLineDash([]); }
      for (const p of ps) {
        const s = S.get(p);
        if (s.cur && canDraw(p)) { const [x, y] = aim(p); const l = s.cur.pts[s.cur.pts.length - 1]; if (!l || Math.hypot(l[0] - x, l[1] - y) > 4) s.cur.pts.push([x, y]); }
        for (const st of s.strokes) drawStroke(g, st.pts, st.color, copy ? 12 : 14);
      }
      for (const p of ps) {
        if (!p.connected || !(canDraw(p))) continue; const [x, y] = aim(p);
        const s = S.get(p); g.save(); g.globalAlpha = s.cur ? 1 : .85; drawMark(g, p.color, x, y, s.cur ? 14 : 18, { ring: !s.cur }); g.restore();
      }
      if (!copy && drawer && phase === 'draw') uiText(g, `${drawer.name} is drawing`, PAGE.x + PAGE.w - 20, PAGE.y + PAGE.h - 34, { size: 28, color: '#6b5a40', align: 'right' });
      cv.end(dt);
    },
    onButton(p, id, down) {
      if (id !== 'draw' || !canDraw(p)) return; const s = S.get(p);
      if (down) { s.cur = { color: s.color, pts: [aim(p)] }; s.strokes.push(s.cur); }
      else s.cur = null;
    },
    onEvent(p, ev) {
      const s = S.get(p); if (!canDraw(p)) return;
      if (ev.e === 'color') { s.ci = clamp(ev.i | 0, 0, PALETTE.length - 1); s.color = PALETTE[s.ci]; if (s.cur) { s.cur = { color: s.color, pts: [aim(p)] }; s.strokes.push(s.cur); } }
      if (ev.e === 'tool' && ev.id === 'undo') { s.strokes.pop(); s.cur = null; A.sfx('back'); }
      if (ev.e === 'tool' && ev.id === 'clear') { s.strokes = []; s.cur = null; A.sfx('whoosh'); }
    },
    onChoice(p, i) {
      if (copy || phase !== 'draw' || p === drawer) return; const s = S.get(p); if (s.guessed) return;
      s.guessed = true; s.right = choices[i] === word;
      if (s.right) {
        const pts = Math.round(clamp(100 * (timeLeft / ROUND_TIME) + 30, 30, 120)); s.score += pts; ctx.hud.score(p, s.score);
        const ds = S.get(drawer); ds.score += 25; ctx.hud.score(drawer, ds.score);
        ctx.hud.status(p, 'Got it!', 'good'); A.sfx('coin'); ctx.buzz(p, [20, 40, 20]);
        cv.pop(PAGE.x + PAGE.w / 2, PAGE.y + 80, `${p.name} got it!`, { size: 52, color: p.color.hex, shadow: C.ink });
      } else { ctx.hud.status(p, 'Wrong', 'bad'); A.sfx('miss'); ctx.buzz(p, 120); }
      setTimeout(() => ctx.hud.status(p, ''), 2500);
    },
    destroy() {},
  };
  void rand;
}
