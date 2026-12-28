/* Wing Shot: dusk over a marsh. Birds burst out of the reeds and everyone shoots at once, each with their own
   crosshair. Birds: mallard 100, teal 150 (small, fast), goose 250 (two hits), golden pheasant 500 (zigzags),
   owl -300 (protected: never shoot it). Power-up balloons float up: Rapid Fire (hold FIRE), Spread Shot (huge
   hit area), Slow-mo (everyone), Double Points, Flock Bomb (clears the sky around your shot).
   Open Season: 75 s with geese formations.  Two Shells: five waves, 2 shells then reload.  Flock Frenzy: 45 s,
   giant flocks, multiplier climbs to x8 while you keep hitting and resets when you miss. */
import { C, W, H, crosshair, uiText, letter, roundRect } from '../../tv/fx2d.js';
import { rand, pick, clamp } from '../../core/util.js';

const KINDS = {
  mallard: { r: 34, sp: 250, pts: 100, hp: 1, body: '#7d6a52', wing: '#5d4d3b', head: '#1f6b47', beak: '#e1a12f' },
  teal: { r: 26, sp: 370, pts: 150, hp: 1, body: '#8d7b63', wing: '#6a5a46', head: '#8f3f26', beak: '#3a3a3a' },
  goose: { r: 46, sp: 200, pts: 250, hp: 2, body: '#77736c', wing: '#55524c', head: '#1b1b1b', beak: '#262626', cheek: true },
  golden: { r: 34, sp: 430, pts: 500, hp: 1, body: '#d9a528', wing: '#b4781a', head: '#c2381f', beak: '#f2d27a', glow: true },
  owl: { r: 40, sp: 170, pts: -300, hp: 1, body: '#9c7b58', wing: '#7a5c40', head: '#9c7b58', beak: '#d9b25a', owl: true },
};
const POWERS = {
  rapid: { label: 'RAPID', col: '#f6c453', t: 6 }, spread: { label: 'SPREAD', col: '#4cc9ff', t: 8 },
  slow: { label: 'SLOW-MO', col: '#3ddc97', t: 5 }, dbl: { label: '2X', col: '#ff4d8d', t: 8 }, bomb: { label: 'BOMB', col: '#ff5a4e', t: 0 },
};

export default async function create(ctx) {
  const cv = ctx.canvas2d(), ps = ctx.players, D = ctx.D, mode = ctx.mode, A = ctx.audio;
  const shells = mode === 'shells', frenzy = mode === 'frenzy', MAG = 2;
  const S = new Map(ps.map((p) => [p, { score: 0, hits: 0, shots: 0, combo: 0, best: 0, ammo: MAG, reload: 0, cd: 0, flash: 0, rapid: 0, spread: 0, dbl: 0, recoil: 0, multi: 0 }]));
  const easy = ctx.diff === 'easy', hard = ctx.diff === 'hard';
  ctx.hud.players(ps, { digits: 5 });
  const fireBtn = { id: 'fire', label: 'FIRE', sub: shells ? 'flick up to reload' : 'hold for rapid fire', round: true };
  ctx.layout(null, {
    kind: 'buttons', hint: 'Point the phone at the TV to aim. Tap FIRE.',
    buttons: shells ? [fireBtn, { id: 'reload', label: 'Reload', small: true }] : [fireBtn],
    meter: shells ? { label: 'Shells 2 / 2', value: 1 } : null,
    touch: { mode: 'pad', tapBtn: 'fire', hint: 'Drag on the pad to aim · tap the pad or FIRE to shoot' },
  });

  /* ---------------- scene (static layers painted once) ---------------- */
  const bg = document.createElement('canvas'); bg.width = W; bg.height = H; paintSky(bg.getContext('2d'));
  const REEDS = Array.from({ length: 70 }, (_, i) => ({ x: i * (W / 66) + rand(-14, 14), h: rand(90, 210), w: rand(3, 6), ph: rand(0, 6), cat: Math.random() < .35, dark: Math.random() < .5 }));
  const CLOUDS = Array.from({ length: 6 }, () => ({ x: rand(0, W), y: rand(70, 330), s: rand(.6, 1.4), v: rand(6, 16) }));

  const birds = [], balloons = [], feathers = [];
  let time = shells ? 0 : frenzy ? 45 : 75, started = false, over = false, slow = 0, spawnT = 1, balloonT = 6, geeseT = 22;
  const WV = { n: 0, left: 0, spawnT: 0, total: 5, gap: 0 };

  function spawnBird(kind, o = {}) {
    const K = KINDS[kind], fromSide = o.side != null;
    const dir = o.dir || (Math.random() < .5 ? 1 : -1);
    const speedK = (shells ? 1 + WV.n * .12 : 1) * (easy ? .8 : hard ? 1.2 : 1);
    const b = {
      kind, K, hp: K.hp, r: K.r * (easy ? 1.12 : 1), alive: true, dead: 0, rot: 0, flap: rand(0, 6), face: dir,
      x: fromSide ? (dir > 0 ? -80 : W + 80) : rand(220, W - 220), y: fromSide ? o.side : H - 110,
      vx: K.sp * dir * rand(.75, 1.05) * speedK, vy: fromSide ? 0 : -rand(380, 520) * speedK,
      alt: o.alt || rand(150, 620), weave: rand(0, 6), life: rand(6, 9) / speedK, t: 0, flee: false, zig: kind === 'golden' ? rand(1.4, 2.2) : 0, hitT: 0,
    };
    if (fromSide) b.vx = K.sp * dir * speedK;
    birds.push(b); A.sfx('whoosh', { pitch: rand(1.3, 1.7), vol: .25 });
    return b;
  }
  function randomKind() {
    const r = Math.random();
    if (r < .05) return 'golden';
    if (r < (frenzy ? .15 : .12)) return 'owl';
    if (r < .25) return 'goose';
    if (r < .5) return 'teal';
    return 'mallard';
  }
  function spawnBalloon() {
    const kind = pick(Object.keys(POWERS));
    balloons.push({ kind, x: rand(260, W - 260), y: H + 60, vy: -rand(80, 120), wob: rand(0, 6), alive: true });
  }
  function geese() {
    const dir = Math.random() < .5 ? 1 : -1, y = rand(170, 330);
    ctx.hud.banner('Geese overhead!', { sub: 'A whole formation', ms: 1200 });
    for (let i = 0; i < 7; i++) { const row = Math.ceil(i / 2), side = i % 2 ? 1 : -1; const b = spawnBird('goose', { side: y + row * 34 * side, dir }); b.x -= dir * row * 90; b.life = 99; b.alt = b.y; }
  }

  /* ---------------- flow ---------------- */
  async function begin() {
    ctx.hud.banner(shells ? 'Two Shells' : frenzy ? 'Flock Frenzy' : 'Open Season', {
      sub: shells ? 'Two shells, then reload. Make them count.' : frenzy ? 'Keep hitting to build the multiplier' : 'Gold birds = 500 · never shoot the owl', ms: 2200, center: true,
    });
    await ctx.wait(2.4); await ctx.hud.countdown(3); started = true;
    A.music.play(frenzy ? 'action' : 'tension');
    if (shells) nextWave();
  }
  begin();
  function nextWave() {
    WV.n++; if (WV.n > WV.total) return end();
    WV.left = 4 + WV.n + Math.ceil(ps.length * 1.2); WV.spawnT = 1.2; WV.gap = 0;
    for (const [p, s] of S) { s.ammo = MAG; s.reload = 0; ctx.set(p, { meter: { value: 1, label: `Shells ${MAG} / ${MAG}` } }); }
    ctx.hud.banner(`Wave ${WV.n} of ${WV.total}`, { sub: WV.n === WV.total ? 'Final wave' : `${WV.left} birds`, ms: 1300 });
    if (WV.n > 1) balloons.length < 2 && spawnBalloon();
  }

  /* ---------------- shooting ---------------- */
  const aim = (p) => { const [x, y] = p.m.screen(); return [x * W, y * H]; };
  function multOf(s) { return frenzy ? Math.min(8, 1 + Math.floor(s.combo / 2)) : Math.min(5, 1 + Math.floor(s.combo / 3)); }
  function shoot(p, auto = false) {
    if (!started || over) return;
    const s = S.get(p);
    if (s.cd > 0) return;
    if (shells) {
      if (s.reload > 0) return;
      if (s.ammo <= 0) { if (!auto) { A.sfx('miss', { pitch: 1.8, vol: .5 }); ctx.buzz(p, [15, 25, 15]); } return; }
      s.ammo--; ctx.set(p, { meter: { value: s.ammo / MAG, label: s.ammo ? `Shells ${s.ammo} / ${MAG}` : 'Flick up to reload' } });
    }
    s.cd = s.rapid > 0 ? .085 : .2; s.shots++; s.flash = 1; s.recoil = 1;
    A.sfx('shot', { pitch: .85 + p.slot * .04 + (s.rapid > 0 ? .2 : 0), vol: s.rapid > 0 ? .45 : .75 });
    const [x, y] = aim(p);
    const reach = (s.spread > 0 ? 120 : 30) * (easy ? 1.35 : hard ? .85 : 1);
    // balloons first
    for (const bl of balloons) if (bl.alive && Math.hypot(bl.x - x, bl.y - y) < 46 + reach * .5) { popBalloon(p, bl); return; }
    const near = birds.filter((b) => b.alive && Math.hypot(b.x - x, b.y - y) < b.r + reach).sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y));
    const hits = s.spread > 0 ? near.slice(0, 4) : near.slice(0, 1);
    if (!hits.length) {
      if (s.combo >= 3) cv.pop(x, y + 60, 'Combo lost', { color: '#c9d1ee', shadow: null, size: 34, life: .6 });
      s.combo = 0; cv.particles.burst(x, y, { n: 5, colors: ['rgba(255,255,255,.5)'], speed: 120, gravity: 0, size: 5, life: .35 });
      return;
    }
    let killed = 0;
    for (const b of hits) killed += hitBird(p, b, x, y) ? 1 : 0;
    if (killed >= 2) { cv.pop(x, y - 110, killed >= 3 ? 'TRIPLE!' : 'DOUBLE!', { color: '#fff', shadow: p.color.hex, size: 70 }); A.sfx('combo'); ctx.buzz(p, [30, 30, 60]); }
  }
  function hitBird(p, b, x, y) {
    const s = S.get(p);
    b.hp--; b.hitT = .15;
    if (b.hp > 0) { A.sfx('thwack', { pitch: 1.2 }); cv.particles.burst(b.x, b.y, { n: 8, colors: [b.K.body, '#e8e2d6'], speed: 260, size: 6, gravity: 300 }); b.vx *= 1.25; b.flee = true; return false; }
    b.alive = false; b.dead = .001; b.vy = -220; b.spin = rand(5, 9) * (Math.random() < .5 ? 1 : -1);
    for (let i = 0; i < 9; i++) feathers.push({ x: b.x, y: b.y, vx: rand(-160, 160), vy: rand(-220, 40), rot: rand(0, 6), vr: rand(-6, 6), c: Math.random() < .5 ? b.K.body : b.K.wing, life: rand(1.2, 2) });
    if (b.kind === 'owl') {
      s.combo = 0; s.score = Math.max(0, s.score + b.K.pts); ctx.hud.score(p, s.score);
      cv.pop(b.x, b.y - 50, 'OWL! -300', { color: '#fff', shadow: C.red, size: 60 }); A.sfx('lose', { vol: .6 }); ctx.buzz(p, [90, 50, 90]); cv.shake(10);
      return true;
    }
    s.combo++; s.best = Math.max(s.best, s.combo); s.hits++;
    const m = multOf(s) * (s.dbl > 0 ? 2 : 1), pts = b.K.pts * m;
    s.score += pts; ctx.hud.score(p, s.score);
    cv.pop(b.x, b.y - b.r - 16, (m > 1 ? `x${m} ` : '') + '+' + pts, { color: b.kind === 'golden' ? C.gold : '#fff', shadow: p.color.hex, size: b.kind === 'golden' ? 74 : 54 });
    cv.particles.burst(b.x, b.y, { n: b.kind === 'golden' ? 34 : 14, colors: b.kind === 'golden' ? [C.gold, '#fff3c4', p.color.hex] : [p.color.hex, '#fff'], speed: 460, size: 7 });
    A.sfx(b.kind === 'golden' ? 'bell' : 'hit', { pitch: 1 + Math.min(.5, s.combo * .04) });
    if (b.kind === 'golden') { cv.shake(9); ctx.buzz(p, [40, 30, 90]); } else ctx.buzz(p, 22);
    if (s.combo > 0 && s.combo % (frenzy ? 6 : 5) === 0) { cv.pop(x, y + 80, `${s.combo} in a row!`, { color: C.gold, shadow: null, size: 40, life: .8 }); }
    if (shells) WV.gap = 0;
    return true;
  }
  function popBalloon(p, bl) {
    const s = S.get(p), P = POWERS[bl.kind];
    bl.alive = false; A.sfx('pop'); A.sfx('power', { pitch: 1.3, vol: .6 }); ctx.buzz(p, [20, 30, 40]);
    cv.particles.burst(bl.x, bl.y, { n: 26, colors: [P.col, '#fff'], speed: 520, size: 8 });
    cv.pop(bl.x, bl.y - 60, P.label, { color: P.col, shadow: null, size: 64 });
    if (bl.kind === 'slow') { slow = P.t; ctx.hud.banner('Slow-mo!', { sub: `${p.name} slowed the sky`, ms: 1000 }); }
    else if (bl.kind === 'bomb') {
      const hit = birds.filter((b) => b.alive && b.kind !== 'owl' && Math.hypot(b.x - bl.x, b.y - bl.y) < 520);
      cv.shake(16); A.sfx('boom');
      for (const b of hit) { b.hp = 1; hitBird(p, b, b.x, b.y); }
    } else s[bl.kind] = P.t;
  }
  function reload(p) {
    const s = S.get(p); if (!shells || s.reload > 0 || s.ammo === MAG) return;
    s.reload = .45; A.sfx('power', { pitch: 1.7, vol: .5 }); ctx.buzz(p, [15, 40, 15]);
    ctx.set(p, { meter: { value: 0, label: 'Reloading…' } });
  }

  function end() {
    if (over) return; over = true; A.music.stop(.8); ctx.hud.timer(null);
    ctx.hud.banner(shells ? 'Last wave!' : 'Time!', { ms: 1400, center: true });
    const ranking = ps.map((p) => {
      const s = S.get(p), acc = s.shots ? Math.round(s.hits / s.shots * 100) : 0;
      return { p, score: s.score, line: `${s.hits} birds · ${acc}% accuracy · best streak ${s.best}`, best: ctx.best(p, s.score) };
    }).sort((a, b) => b.score - a.score);
    setTimeout(() => ctx.finish({ ranking }), 1200);
  }

  /* ---------------- drawing ---------------- */
  function paintSky(g) {
    const sky = g.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#0d1433'); sky.addColorStop(.38, '#3a2a5e'); sky.addColorStop(.62, '#c9645a'); sky.addColorStop(.74, '#f2a75c'); sky.addColorStop(.75, '#2c2238'); sky.addColorStop(1, '#120d1a');
    g.fillStyle = sky; g.fillRect(0, 0, W, H);
    // low sun
    const sx = W * .68, sy = H * .7;
    let r = g.createRadialGradient(sx, sy, 10, sx, sy, 520); r.addColorStop(0, 'rgba(255,214,150,.9)'); r.addColorStop(.12, 'rgba(255,170,100,.5)'); r.addColorStop(1, 'rgba(255,120,80,0)');
    g.fillStyle = r; g.fillRect(0, 0, W, H * .75);
    g.fillStyle = '#ffe2ae'; g.beginPath(); g.arc(sx, sy, 58, Math.PI, 0); g.fill();
    // far hills and a tree line
    g.fillStyle = '#4a3352'; g.beginPath(); g.moveTo(0, H * .75); for (let x = 0; x <= W; x += 40) g.lineTo(x, H * .75 - 60 - Math.sin(x / 260) * 34 - Math.sin(x / 90) * 10); g.lineTo(W, H * .75); g.fill();
    g.fillStyle = '#2a1f33'; g.beginPath(); g.moveTo(0, H * .75); for (let x = 0; x <= W; x += 14) g.lineTo(x, H * .75 - 22 - Math.abs(Math.sin(x * .13) * 26) - Math.sin(x / 140) * 14); g.lineTo(W, H * .75); g.fill();
    // water with the sun's reflection
    const wa = g.createLinearGradient(0, H * .75, 0, H); wa.addColorStop(0, '#5a3a4f'); wa.addColorStop(1, '#140f1c');
    g.fillStyle = wa; g.fillRect(0, H * .75, W, H * .25);
    for (let i = 0; i < 26; i++) { const y = H * .755 + i * 9, w = 220 - i * 6 + rand(-30, 30); g.fillStyle = `rgba(255,200,140,${.5 - i * .017})`; g.fillRect(sx - w / 2 + rand(-20, 20), y, w, 3); }
    // soft vignette
    const v = g.createRadialGradient(W / 2, H * .45, H * .3, W / 2, H / 2, W * .75); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.55)');
    g.fillStyle = v; g.fillRect(0, 0, W, H);
  }
  function drawCloud(g, c) {
    g.save(); g.translate(c.x, c.y); g.scale(c.s * 1.6, c.s * .5); g.fillStyle = 'rgba(255,190,170,.10)';
    for (const [x, y, r] of [[0, 0, 60], [55, 10, 45], [-55, 12, 42], [20, -20, 40]]) { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); }
    g.restore();
  }
  function drawBird(g, b, t) {
    const K = b.K, k = b.r / 34;
    g.save(); g.translate(b.x, b.y); g.rotate(b.rot); g.scale(b.face * k, k);
    if (K.glow && b.alive) { g.shadowColor = '#ffd36b'; g.shadowBlur = 26; }
    const fl = b.alive ? Math.sin(b.flap) : -.35;
    const wing = (shade, off) => {
      g.fillStyle = shade; g.beginPath(); g.moveTo(-10 + off, -6);
      g.quadraticCurveTo(-18 + off, -26 * fl - 10, -30 + off, -48 * fl);
      g.quadraticCurveTo(-4 + off, -30 * fl, 12 + off, -6); g.closePath(); g.fill();
    };
    if (K.owl) {
      wing(K.wing, -4);
      g.fillStyle = K.body; g.beginPath(); g.ellipse(0, 0, 26, 24, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#e8d8b8'; g.beginPath(); g.ellipse(10, -6, 15, 14, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#f6c453'; for (const ex of [4, 16]) { g.beginPath(); g.arc(ex, -8, 4.5, 0, Math.PI * 2); g.fill(); }
      g.fillStyle = '#111'; for (const ex of [4, 16]) { g.beginPath(); g.arc(ex, -8, 2, 0, Math.PI * 2); g.fill(); }
      g.fillStyle = K.beak; g.beginPath(); g.moveTo(10, -3); g.lineTo(13, 3); g.lineTo(7, 3); g.fill();
      wing(K.wing, 4);
      g.restore(); return;
    }
    wing(K.wing, -3);
    // tail, body, neck, head
    g.fillStyle = K.wing; g.beginPath(); g.moveTo(-26, -2); g.lineTo(-42, -8); g.lineTo(-40, 6); g.closePath(); g.fill();
    const bodyG = g.createLinearGradient(0, -14, 0, 14); bodyG.addColorStop(0, K.body); bodyG.addColorStop(1, K.wing);
    g.fillStyle = bodyG; g.beginPath(); g.ellipse(0, 0, 30, 12, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = K.head; g.beginPath(); g.moveTo(18, -6); g.quadraticCurveTo(26, -14, 30, -12); g.lineTo(28, -2); g.closePath(); g.fill();
    g.beginPath(); g.arc(31, -12, 7.5, 0, Math.PI * 2); g.fill();
    if (K.cheek) { g.fillStyle = '#e9e6df'; g.beginPath(); g.ellipse(31, -10, 4, 3, .3, 0, Math.PI * 2); g.fill(); }
    if (b.kind === 'mallard') { g.fillStyle = '#efe9dc'; g.fillRect(22, -6.5, 6, 2); }
    g.fillStyle = K.beak; g.beginPath(); g.moveTo(37, -14); g.lineTo(46, -11); g.lineTo(37, -9); g.closePath(); g.fill();
    g.fillStyle = '#0b0b0b'; g.beginPath(); g.arc(33, -14, 1.6, 0, Math.PI * 2); g.fill();
    wing(K.wing === '#55524c' ? '#605d56' : K.body, 3);
    if (b.hitT > 0) { g.globalAlpha = b.hitT / .15; g.fillStyle = '#fff'; g.beginPath(); g.ellipse(0, 0, 32, 14, 0, 0, Math.PI * 2); g.fill(); }
    g.restore();
  }
  function drawBalloon(g, bl, t) {
    const P = POWERS[bl.kind], x = bl.x + Math.sin(bl.wob) * 18, y = bl.y;
    g.save(); g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y + 46); g.quadraticCurveTo(x + 12, y + 80, x - 4, y + 120); g.stroke();
    g.shadowColor = P.col; g.shadowBlur = 30;
    const gr = g.createRadialGradient(x - 14, y - 16, 4, x, y, 50); gr.addColorStop(0, '#fff'); gr.addColorStop(.25, P.col); gr.addColorStop(1, 'rgba(0,0,0,.35)');
    g.fillStyle = gr; g.beginPath(); g.ellipse(x, y, 40, 46, 0, 0, Math.PI * 2); g.fill();
    g.shadowBlur = 0; uiText(g, P.label, x, y + 2, { size: P.label.length > 4 ? 17 : 24, color: '#0a0e1a', weight: 700 });
    g.restore();
  }
  function drawReeds(g, t, front) {
    for (const r of REEDS) {
      if (r.dark !== front) continue;
      const sway = Math.sin(t * 1.3 + r.ph) * 8 + Math.sin(t * .5 + r.x * .01) * 6, base = H + 8;
      g.strokeStyle = front ? '#0b0810' : '#1f1726'; g.lineWidth = r.w; g.lineCap = 'round';
      g.beginPath(); g.moveTo(r.x, base); g.quadraticCurveTo(r.x + sway * .3, base - r.h * .5, r.x + sway, base - r.h); g.stroke();
      if (r.cat) { g.fillStyle = front ? '#140d0c' : '#2e2028'; g.beginPath(); g.ellipse(r.x + sway * .96, base - r.h + 22, 6, 20, sway * .01, 0, Math.PI * 2); g.fill(); }
    }
  }
  function drawPlayerAim(g, p, s, t) {
    const [x, y] = aim(p), rc = s.recoil * 10;
    crosshair(g, p.color, x, y - rc, { r: s.spread > 0 ? 40 : 24, firing: s.flash });
    if (s.flash > .5) { g.save(); g.globalCompositeOperation = 'lighter'; g.fillStyle = `rgba(255,230,170,${s.flash * .5})`; g.beginPath(); g.arc(x, y - rc, 26 * s.flash, 0, Math.PI * 2); g.fill(); g.restore(); }
    // power rings
    let ring = 0;
    for (const k of ['rapid', 'spread', 'dbl']) if (s[k] > 0) {
      const P = POWERS[k]; g.save(); g.strokeStyle = P.col; g.lineWidth = 5; g.globalAlpha = .9; g.beginPath();
      g.arc(x, y, 64 + ring * 10, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (s[k] / P.t)); g.stroke(); g.restore(); ring++;
    }
    const m = multOf(s) * (s.dbl > 0 ? 2 : 1);
    if (m > 1) uiText(g, `x${m}`, x + 58, y - 52, { size: 30, color: s.dbl > 0 ? POWERS.dbl.col : C.gold, weight: 700 });
    if (shells) for (let i = 0; i < MAG; i++) { g.fillStyle = i < s.ammo && s.reload <= 0 ? '#e9c46a' : 'rgba(255,255,255,.18)'; roundRect(g, x - 16 + i * 20, y + 52, 12, 26, 4); g.fill(); }
    if (ps.length > 1) uiText(g, p.name, x, y + (shells ? 98 : 62), { size: 22, color: p.color.hex, weight: 700 });
  }

  /* ---------------- loop ---------------- */
  return {
    update(dtReal) {
      const g = cv.begin(dtReal), t = ctx.time;
      const dt = dtReal * (slow > 0 ? .45 : 1);
      g.drawImage(bg, 0, 0);
      for (const c of CLOUDS) { c.x += c.v * dtReal; if (c.x > W + 200) c.x = -200; drawCloud(g, c); }
      drawReeds(g, t, false);
      if (started && !over) {
        if (!shells) {
          time -= dtReal; ctx.hud.timer(time); if (time <= 0) end();
          spawnT -= dt;
          if (spawnT <= 0) {
            if (frenzy) { const n = Math.round(rand(3, 5) + ps.length * .6); for (let i = 0; i < n; i++) setTimeout(() => !over && spawnBird(randomKind()), i * 140); spawnT = rand(2, 2.8) / D; }
            else { spawnBird(randomKind()); if (ps.length > 2 && Math.random() < .5) spawnBird(randomKind()); spawnT = rand(.8, 1.4) / (D * (.8 + ps.length * .15)); }
          }
          if (!frenzy) { geeseT -= dtReal; if (geeseT <= 0) { geese(); geeseT = 26; } }
          balloonT -= dtReal; if (balloonT <= 0) { spawnBalloon(); balloonT = rand(9, 14); }
        } else {
          if (WV.left > 0) { WV.spawnT -= dt; if (WV.spawnT <= 0) { spawnBird(randomKind()); WV.left--; WV.spawnT = rand(.7, 1.5) / D; } }
          else if (!birds.some((b) => b.alive)) { WV.gap += dtReal; if (WV.gap > 1.2) nextWave(); }
        }
        if (slow > 0) slow -= dtReal;
      }
      // birds
      for (const b of birds) {
        b.t += dt; b.flap += dt * (b.alive ? (b.kind === 'teal' ? 22 : b.kind === 'goose' ? 11 : 16) : 0); b.hitT = Math.max(0, b.hitT - dtReal);
        if (b.alive) {
          if (!b.flee && b.t > b.life) b.flee = true;
          if (b.flee) { b.vy = Math.max(b.vy - 520 * dt, -480); }
          else if (b.y > b.alt) b.vy = Math.min(b.vy + 300 * dt, -80); else b.vy += (Math.sin(b.t * 2.2 + b.weave) * 60 - b.vy) * Math.min(1, dt * 3);
          if (b.zig && Math.sin(b.t * b.zig * Math.PI) * Math.sin((b.t - dt) * b.zig * Math.PI) < 0) { b.vx = -b.vx; b.face = Math.sign(b.vx); }
          if (b.x < 120 && b.vx < 0 && !b.flee && b.life < 90) { b.vx = -b.vx; b.face = 1; }
          if (b.x > W - 120 && b.vx > 0 && !b.flee && b.life < 90) { b.vx = -b.vx; b.face = -1; }
          b.x += b.vx * dt; b.y += b.vy * dt; b.rot = clamp(b.vy / 1400, -.35, .35) * b.face;
        } else { b.dead += dt; b.vy += 1500 * dt; b.y += b.vy * dt; b.x += b.vx * .15 * dt; b.rot += b.spin * dt; }
      }
      for (let i = birds.length - 1; i >= 0; i--) {
        const b = birds[i];
        if (!b.alive && b.y > H - 90) { cv.particles.burst(b.x, H - 90, { n: 10, colors: ['rgba(200,220,255,.7)'], speed: 260, gravity: 900, size: 5 }); birds.splice(i, 1); continue; }
        if (b.alive && (b.y < -120 || b.x < -260 || b.x > W + 260)) { birds.splice(i, 1); }
      }
      for (const b of birds) drawBird(g, b, t);
      // feathers drift down
      for (let i = feathers.length - 1; i >= 0; i--) {
        const f = feathers[i]; f.life -= dtReal; if (f.life <= 0) { feathers.splice(i, 1); continue; }
        f.vy = Math.min(f.vy + 300 * dtReal, 90); f.vx *= .98; f.x += (f.vx + Math.sin(f.rot) * 40) * dtReal; f.y += f.vy * dtReal; f.rot += f.vr * dtReal;
        g.save(); g.translate(f.x, f.y); g.rotate(f.rot); g.globalAlpha = Math.min(1, f.life); g.fillStyle = f.c; g.beginPath(); g.ellipse(0, 0, 9, 3, 0, 0, Math.PI * 2); g.fill(); g.restore();
      }
      for (const bl of balloons) { bl.wob += dtReal * 1.6; bl.y += bl.vy * dt; }
      for (let i = balloons.length - 1; i >= 0; i--) if (!balloons[i].alive || balloons[i].y < -140) balloons.splice(i, 1);
      for (const bl of balloons) drawBalloon(g, bl, t);
      drawReeds(g, t, true);
      if (slow > 0) { g.fillStyle = `rgba(61,220,151,${.08 + Math.sin(t * 6) * .03})`; g.fillRect(0, 0, W, H); letter(g, 'SLOW-MO', W / 2, 150, { size: 46, color: '#3ddc97', shadow: null }); }
      // players
      for (const p of ps) {
        const s = S.get(p);
        s.cd -= dtReal; s.flash = Math.max(0, s.flash - dtReal * 6); s.recoil = Math.max(0, s.recoil - dtReal * 9);
        for (const k of ['rapid', 'spread', 'dbl']) if (s[k] > 0) s[k] = Math.max(0, s[k] - dtReal);
        if (s.reload > 0) { s.reload -= dtReal; if (s.reload <= 0) { s.ammo = MAG; ctx.set(p, { meter: { value: 1, label: `Shells ${MAG} / ${MAG}` } }); } }
        if (s.rapid > 0 && ctx.btn(p, 'fire')) shoot(p, true);
        if (p.connected) drawPlayerAim(g, p, s, t);
      }
      cv.end(dtReal);
    },
    onButton(p, id, down) { if (!down) return; if (id === 'fire') shoot(p); else if (id === 'reload') reload(p); },
    onEvent(p, ev) { if (ev.e === 'flick' && ev.dir === 'up') reload(p); },
    destroy() {},
  };
}
