/* Phone motion tests: node tests/motion.test.mjs   (simulated hands; no phone needed) */
import { Motion, eulerQuat, qmul, rot } from '../web/js/phone/motion.js';
import { PlayerMotion } from '../web/js/tv/players.js';
let bad = 0; const ok = (n, c, x = '') => { console.log((c ? 'ok   ' : 'FAIL ') + n + (x !== '' ? '  ' + x : '')); if (!c) bad++; };
const D = Math.PI / 180, ax = (v, deg) => { const s = Math.sin(deg * D / 2); return [v[0] * s, v[1] * s, v[2] * s, Math.cos(deg * D / 2)]; };
const HEAD = [0, 73, 180, 275], near = (a, b, e) => Math.abs(a - b) < e;
/* base pose: phone facing heading h, pitched up by p (0 = flat remote, 90 = upright) */
const pose = (h, p) => qmul(ax([0, 0, 1], h), ax([1, 0, 0], p));
/* move relative to the player: turn right, tilt right, lift up (degrees) */
const move = (base, h, turn, tilt, lift) => { const f = rot(ax([0, 0, 1], h), [0, 1, 0]), r = rot(ax([0, 0, 1], h), [1, 0, 0]); return qmul(qmul(ax([0, 0, 1], -turn), qmul(ax(r, lift), ax(f, tilt))), base); };
const mk = (h, p, wants) => { const m = new Motion(); m.wants = wants || null; let t = 1000; m.sample(pose(h, p), t); m.center('aim', true); m.t = t; m.ev = []; m.on((e) => m.ev.push(e)); return m; };
const play = (m, h, p, fn, ms) => { for (let k = 0; k <= ms; k += 16) { m.t += 16; const [a, b, c] = fn(k / ms); m.sample(move(pose(h, p), h, a, b, c), m.t); } };
const push = (m, h, fn, ms) => { const f = rot(ax([0, 0, 1], h), [0, 1, 0]), r = rot(ax([0, 0, 1], h), [1, 0, 0]); for (let k = 0; k <= ms; k += 16) { m.t += 16; const [x, y, z] = fn(k); const w = [r[0] * x + f[0] * z, r[1] * x + f[1] * z, y]; m.accel(rot([-m.q[0], -m.q[1], -m.q[2], m.q[3]], w), m.t); } };

for (const p of [0, 35, 70, 90]) {
  const R = HEAD.map((h) => { const m = mk(h, p); play(m, h, p, (k) => [Math.sin(k * 12.5) * 20, 0, 0], 1500); play(m, h, p, (k) => [15 * k, 0, 0], 400); return m.d; });
  ok(`turning right moves the pointer right, phone at ${p}°, any room direction`, R.every((d) => near(d.px, 15 / 24, .09)), R.map((d) => d.px.toFixed(2)).join(' '));
  const L = HEAD.map((h) => { const m = mk(h, p); play(m, h, p, (k) => [0, Math.sin(k * 12.5) * 20, 0], 1500); play(m, h, p, (k) => [0, 15 * k, 0], 400); return m.d; });
  ok(`tilting right moves the pointer right, phone at ${p}°`, L.every((d) => near(d.px, 15 / 24, .09)), L.map((d) => d.px.toFixed(2)).join(' '));
}
{ const r = [-10, 0, 10].map((roll) => { const m = mk(0, 20); play(m, 0, 20, (k) => [Math.sin(k * 12.5) * 20, 0, 0], 1500); play(m, 0, 20, (k) => [15 * k, roll * k, 0], 400); return m.d.px; });
  ok('a natural wrist roll barely changes the aim', Math.max(...r) - Math.min(...r) < .2, r.map((x) => x.toFixed(2)).join(' ') + '  (before: 0.14 0.50 0.86)'); }
{ let worst = 0; for (const h of HEAD) for (const p of [0, 45, 89]) { const m = mk(h, p); let lp = 0; play(m, h, p, (k) => { const a = k * 6.28; return [Math.sin(a) * 30, Math.sin(a * 2) * 25, Math.sin(a * 1.5) * 60]; }, 4000); const m2 = mk(h, p); let prev = null; for (let k = 0; k < 250; k++) { const a = k / 250 * 6.28; m2.t += 16; m2.sample(move(pose(h, p), h, Math.sin(a) * 30, Math.sin(a * 2) * 25, Math.sin(a * 1.5) * 60), m2.t); if (prev != null) worst = Math.max(worst, Math.abs(m2.d.px - prev)); prev = m2.d.px; } void lp; }
  ok('no sudden jumps at any angle (biggest step per frame)', worst < .12, worst.toFixed(3)); }
{ const m = mk(0, 20); m.tune.d = [1, 0]; play(m, 0, 20, (k) => [70 * k, 0, 0], 600); play(m, 0, 20, (k) => [70 - 12 * k, 0, 0], 200); ok('coming back from far past the edge responds at once', m.d.px < .75, m.d.px.toFixed(2)); }

/* gestures */
for (const h of HEAD) { const m = mk(h, 30, ['fwd']); push(m, h, (t) => t < 90 ? [2, 1, 22] : t < 190 ? [-2, -1, -34] : [0, 0, 0], 400); const f = m.ev.filter((e) => e.e === 'flick'); ok(`punch at heading ${h}: one forward punch`, f.length === 1 && f[0].dir === 'fwd', f.map((e) => e.dir).join()); }
{ const m = mk(75, 30, ['fwd']); push(m, 75, (t) => t < 100 ? [0, 0, -14] : t < 200 ? [0, 0, 24] : t < 300 ? [0, 0, -26] : [0, 0, 0], 500); const f = m.ev.filter((e) => e.e === 'flick'); ok('pulling back first still gives one forward punch', f.length === 1 && f[0].dir === 'fwd', f.map((e) => e.dir).join()); }
{ const m = mk(40, 30, ['fwd']); let n = 0; for (let i = 0; i < 10; i++) push(m, 40, (t) => t < 60 ? [0, 0, 20] : t < 125 ? [0, 0, -20] : [0, 0, 0], 270); n = m.ev.filter((e) => e.e === 'flick').length; ok('10 quick punches in 2.9 s are all counted', n === 10, n); }
{ const dirs = { left: [-20, 0, 0], right: [20, 0, 0], up: [0, 20, 0], fwd: [0, 0, 20] }; for (const k in dirs) { const m = mk(130, 30, ['fwd', 'left', 'right', 'up']); push(m, 130, (t) => t < 80 ? dirs[k] : t < 160 ? dirs[k].map((x) => -x * 1.3) : [0, 0, 0], 400); const f = m.ev.filter((e) => e.e === 'flick'); ok(`punch ${k} is read as ${k}`, f.length === 1 && f[0].dir === k, f.map((e) => e.dir).join()); } }
{ const m = mk(0, 20, ['swing']); play(m, 0, 20, (k) => [Math.sin(k * 6.283 * 6) * 28, 0, 0], 2400); const n = m.ev.filter((e) => e.e === 'swing').length; ok('fast back-and-forth: every stroke counts (12 strokes)', n >= 11 && n <= 14, n); }
{ const m = mk(0, 20, ['swing']); play(m, 0, 20, (k) => [Math.sin(k * 3.14) * 9, 0, Math.sin(k * 5) * 6], 1500); ok('slow aiming is not a swing', !m.ev.some((e) => e.e === 'swing')); }
{ const m = mk(0, 20, ['swing', 'up']); play(m, 0, 20, (k) => [0, 34 * k, 0], 130); play(m, 0, 20, () => [0, 34, 0], 200); ok('a fast wrist twist alone does nothing extra', m.ev.filter((e) => e.e !== 'swingEnd').length === 0, JSON.stringify(m.ev)); }
{ const m = mk(0, 20, ['swing', 'up']); play(m, 0, 20, (k) => [0, 0, 40 * k], 130); play(m, 0, 20, () => [0, 0, 40], 200); const e = m.ev.filter((x) => x.e !== 'swingEnd'); ok('flick up = one jump, not also a slash', e.length === 1 && e[0].dir === 'up', JSON.stringify(e)); }
{ const m = mk(0, 20, ['shake']); push(m, 0, (t) => [Math.sin(t / 1000 * 6.283 * 5) * 14, 0, 0], 700); ok('shake', m.ev.some((e) => e.e === 'shake')); }
{ const m = mk(0, 20); push(m, 0, () => [(Math.random() - .5) * 2, (Math.random() - .5) * 2, (Math.random() - .5) * 2], 5000); play(m, 0, 20, () => [Math.random() * .6, Math.random() * .6, Math.random() * .6], 3000); ok('a shaky but still hand triggers nothing', m.ev.length === 0, m.ev.length); }
{ const m = mk(0, 20, ['up', 'down']); play(m, 0, 20, (k) => [0, 0, 40 * k], 120); play(m, 0, 20, (k) => [0, 0, 40 - 40 * k], 160); const e = m.ev.filter((x) => x.e === 'flick'); ok('flick up and come back = one jump, no slide', e.length === 1 && e[0].dir === 'up', JSON.stringify(e.map((x) => x.dir))); }
{ const m = mk(0, 20, ['throw']); m.tune.d = [1, 0]; play(m, 0, 20, () => [8, 0, 0], 300); play(m, 0, 20, (k) => [8 + 6 * k, 0, 14 * k], 60); play(m, 0, 20, (k) => [14, 0, 14 - 60 * k], 160); const f = m.ev.find((x) => x.e === 'flick'); ok('a throw uses the aim from before the throw', f && near(f.ax, 8 / 24, .06) && near(f.ay, 0, .12), f && `${f.ax} ${f.ay} (aimed 0.33 0)`); }
/* steering, sideways phone at several tilts */
for (const back of [80, 50, 20]) { const m = new Motion(); const land = (deg) => qmul(qmul(ax([0, 0, 1], 200), ax([1, 0, 0], back)), ax([0, 0, 1], 90 - deg)); m.sample(land(0), 1000); m.landSign = 1; m.center('wheel', true); m.sample(land(20), 1016); const a = m.d.steer; m.sample(land(-20), 1032); const b = m.d.steer; m.sample(land(0), 1048); ok(`wheel at ${back}° lean: right = +, left = -, straight = 0`, a > .3 && b < -.3 && near(a, -b, .04) && near(m.d.steer, 0, .02), `${a.toFixed(2)} ${b.toFixed(2)}`); }
/* setup */
{ const pts = []; for (let i = 0; i < 200; i++) { const s = Math.sin(i / 12); pts.push([s * 6 + Math.random(), s * 30]); } const f = Motion.fitSweep(pts); ok('setup finds a player who tilts instead of turning', f && f.d[1] > .9 && f.H > 20 && f.H < 28, JSON.stringify(f)); }

/* how far the TV pointer trails the hand */
const clock = { t: 0 }; performance.now = () => clock.t;
const lagOf = (PM) => { const p = new PM(); const out = [], inp = []; for (let i = 0; i < 240; i++) { clock.t += 16.7; const x = Math.sin(i * .0167 * 5) * .9; const b = new Float32Array(16); b[0] = i + 1; b[4] = -1; b[5] = x; p.feed(b.buffer); inp.push(x); out.push(p.screen(false)[0] * 2 - 1); } let best = 0, bs = 1e9; for (let L = 0; L < 20; L++) { let s = 0; for (let i = 60; i < 240; i++) s += (out[i] - inp[i - L]) ** 2; if (s < bs) { bs = s; best = L; } } return best * 16.7; };
const now1 = lagOf(PlayerMotion); ok('TV pointer trails the hand by less than 25 ms', now1 < 25, now1.toFixed(0) + ' ms');
{ const p = new PlayerMotion(); let mn = 9, mx = -9; for (let i = 0; i < 300; i++) { clock.t += 16.7; const b = new Float32Array(16); b[0] = i + 1; b[4] = -1; b[5] = .2 + (Math.random() - .5) * .02; p.feed(b.buffer); if (i > 60) { const x = p.screen(false)[0]; mn = Math.min(mn, x); mx = Math.max(mx, x); } } ok('a still hand gives a still pointer', mx - mn < .006, ((mx - mn) * 100).toFixed(2) + '% of the screen'); }
if (process.argv[2] === 'old') { const { PlayerMotion: Old } = await import('./old_players.tmp.mjs'); console.log('old pointer trail:', lagOf(Old).toFixed(0), 'ms'); }
console.log(bad ? bad + ' FAILED' : 'all passed'); process.exit(bad ? 1 : 0);
