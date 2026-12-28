/* Strike Lane: point to aim, hold GRIP (your aim locks), swing your arm forward and let go to bowl.
   Swing speed is ball speed, twisting the wrist curves the ball, letting go at the fastest moment is a Perfect release.
   Pins are real tumbling bodies. Three balls: House, Heavy (hits hard, hardly curves), Spinner (curves a lot).
   10 Frames (full scoring) · Quick 3 (last frame counts double) · Spare Hunt (ten tricky leaves).
   Waiting players guess how many pins will fall: every right guess is +2. */
import { THREE, textTexture, printLamp } from '../tv/stage3d.js';
import { V, mat, mesh, still, canvasTex, plankTex, person, finish, ribbon } from '../tv/kit.js';
import { clamp, rand } from '../core/util.js';

const LEN = 18.3, HALF = .525, RB = .109, SUB = 5, MP = 1.55, IP = .013;
const PINS = (() => { const P = []; let n = 0; for (let r = 0; r < 4; r++) for (let k = 0; k <= r; k++) P.push([(k - r / 2) * .3048, -LEN + .5 - r * .2635, ++n]); return P; })();
const BALLS = [{ id: 'house', name: 'House ball', m: 6.4, hook: 1, spd: 1 }, { id: 'heavy', name: 'Heavy ball', m: 8.6, hook: .45, spd: .92 }, { id: 'spin', name: 'Spinner', m: 5.4, hook: 1.9, spd: 1.04 }];
const LEAVES = [[7, 10], [4, 6, 7, 10], [2, 4, 5, 8], [6, 10], [1, 2, 4, 7], [3, 6, 9, 10], [5, 8, 9], [2, 7], [3, 10], [4, 7, 9, 10]];
const PTS = [[.03, .03], [.115, .06], [.25, .034], [.345, .033]];          // the pin as four balls up its height

export function frameScores(rolls, frames = 10) {
  const out = []; let i = 0, total = 0;
  for (let f = 0; f < frames; f++) {
    if (rolls[i] == null) break;
    if (rolls[i] === 10) { if (rolls[i + 2] == null) { out.push(null); break; } total += 10 + rolls[i + 1] + rolls[i + 2]; i += 1; }
    else { if (rolls[i + 1] == null) { out.push(null); break; } if (rolls[i] + rolls[i + 1] === 10) { if (rolls[i + 2] == null) { out.push(null); break; } total += 10 + rolls[i + 2]; } else total += rolls[i] + rolls[i + 1]; i += 2; }
    out.push(total);
  }
  return out;
}

export default async function create(ctx) {
  const ps = ctx.players, n = ps.length, A = ctx.audio, D = ctx.D, mode = ctx.mode, spares = mode === 'spares', FRAMES = mode === 'quick' ? 3 : 10;
  const st = ctx.stage3d({ fov: 46, bg: 0x0d1222, fogNear: 22, fogFar: 60, hdr: 'night', shadows: 4 }), { scene, camera } = st; st.recOn = true; st.sun.position.set(-3, 9, 4);

  /* ---------- the hall: seven lanes, masking units, screens ---------- */
  const laneT = canvasTex(256, 2048, (g) => { for (let i = 0; i < 20; i++) { const c = 205 + (i * 37 % 22); g.fillStyle = `rgb(${c},${c * .72 | 0},${c * .4 | 0})`; g.fillRect(i * 12.8, 0, 13, 2048); g.fillStyle = 'rgba(70,35,10,.28)'; g.fillRect(i * 12.8, 0, 1, 2048); } for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(90,45,12,${Math.random() * .13})`; g.fillRect(Math.random() * 256, Math.random() * 2048, 1.5, 40 + Math.random() * 160); } g.fillStyle = '#7a1f16'; for (let k = 0; k < 7; k++) { const x = 32 + k * 32, y = 1560 - (3 - Math.abs(k - 3)) * 40; g.beginPath(); g.moveTo(x, y); g.lineTo(x - 8, y + 34); g.lineTo(x + 8, y + 34); g.fill(); } for (const x of [48, 80, 112, 144, 176, 208]) { g.beginPath(); g.arc(x, 1800, 4, 0, 7); g.fill(); } });
  const laneM = new THREE.MeshPhysicalMaterial({ map: laneT, roughness: .16, clearcoat: 1, clearcoatRoughness: .06, envMapIntensity: .9 }), gut = mat(0x14171f, .4, .4), cap = mat(0x2a3040, .45, .3), W = HALF * 2 + .66, hall = still(new THREE.Group()); scene.add(hall);
  for (let i = -3; i <= 3; i++) { const x = i * W * 1.0, l = mesh(new THREE.PlaneGeometry(HALF * 2, LEN + 1.2), laneM, x, 0, -LEN / 2 + .1, hall); l.rotation.x = -Math.PI / 2; for (const s of [-1, 1]) { mesh(new THREE.BoxGeometry(.2, .05, LEN + 1.2), gut, x + s * (HALF + .11), -.07, -LEN / 2 + .1, hall, false); mesh(new THREE.BoxGeometry(.12, .16, LEN + 1.2), cap, x + s * (HALF + .28), 0, -LEN / 2 + .1, hall, false); } }
  const floor = mesh(new THREE.PlaneGeometry(26, 7), new THREE.MeshPhysicalMaterial({ map: plankTex(['#8d5c33', '#9a673a', '#83532c', '#a06d40'], [8, 2]), roughness: .3, clearcoat: .6 }), 0, -.002, 4.2, hall); floor.rotation.x = -Math.PI / 2; mesh(new THREE.BoxGeometry(HALF * 14, .012, .04), mat(0x101218), 0, .004, .66, hall, false);
  mesh(new THREE.BoxGeometry(26, 1.7, .3), mat(0x070910, .9), 0, .4, -LEN - 1.5, hall, false); const maskT = canvasTex(1024, 256, (g) => { const q = g.createLinearGradient(0, 0, 0, 256); q.addColorStop(0, '#101a33'); q.addColorStop(1, '#22365e'); g.fillStyle = q; g.fillRect(0, 0, 1024, 256); for (let i = 0; i < 80; i++) { g.fillStyle = `rgba(${i % 2 ? '255,196,84' : '120,190,255'},${Math.random() * .4})`; g.fillRect(Math.random() * 1024, Math.random() * 256, 2 + Math.random() * 90, 3); } });
  mesh(new THREE.BoxGeometry(17, 1.5, .2), new THREE.MeshBasicMaterial({ map: maskT }), 0, 1.6, -LEN - .5, hall, false); const sg = textTexture('STRIKE LANE', { size: 130, color: '#f6c453', shadow: null }), sign = mesh(new THREE.PlaneGeometry(4.6, 4.6 * sg.userData.h / sg.userData.w), new THREE.MeshBasicMaterial({ map: sg, transparent: true }), 0, 1.62, -LEN - .38, hall, false); sign.renderOrder = 2;
  for (let i = 0; i < 6; i++) mesh(new THREE.BoxGeometry(12, .03, .1), new THREE.MeshBasicMaterial({ color: i % 2 ? 0x4cc9ff : 0xffd9a0 }), 0, 3.3, -2 - i * 3.1, hall, false); mesh(new THREE.BoxGeometry(26, .1, 26), mat(0x0a0e18, .9), 0, 3.45, -8, hall, false); const pl = new THREE.PointLight(0xfff0d8, 14, 9); pl.position.set(0, 2.3, -LEN + 2); scene.add(pl); const pl2 = new THREE.PointLight(0xffe4c0, 12, 9); pl2.position.set(-1.5, 2.7, 2.5); scene.add(pl2);
  for (const s of [-1, 1]) { const l = printLamp(s > 0 ? 0xff5a7a : 0x4cc9ff, 1.6); l.position.set(s * 5.5, 2.4, -LEN - .3); hall.add(l); }

  /* ---------- pins ---------- */
  const prof = [[0, 0], [.026, 0], [.03, .01], [.05, .07], [.0605, .115], [.055, .165], [.036, .225], [.0235, .265], [.0235, .28], [.0295, .32], [.0325, .345], [.028, .368], [.012, .38], [0, .381]].map(([x, y]) => new THREE.Vector2(x, y)), pinG = new THREE.LatheGeometry(new THREE.SplineCurve(prof).getPoints(40).map((v) => new THREE.Vector2(Math.max(0, v.x), v.y)), 22), white = new THREE.MeshPhysicalMaterial({ color: 0xf7f5ef, roughness: .22, clearcoat: 1 }), red = mat(0xc4231c, .35);
  const pinMesh = () => { const g = new THREE.Group(); mesh(pinG, white, 0, 0, 0, g); for (const y of [.247, .268]) mesh(new THREE.CylinderGeometry(y < .25 ? .031 : .0265, y < .25 ? .034 : .028, .009, 20, 1, true), red, 0, y, 0, g, false); return g; };
  for (let i = -3; i <= 3; i++) if (i) for (const [x, z] of PINS) { const g = still(pinMesh()); g.position.set(x + i * W, 0, z); hall.add(g); }
  const pins = PINS.map(([x, z, k]) => { const g = pinMesh(); scene.add(g); return { g, k, x0: x, z0: z, p: V(x, 0, z), v: V(), w: V(), q: new THREE.Quaternion(), awake: false, gone: false }; });
  const ball = new THREE.Group(), bm = mesh(new THREE.SphereGeometry(RB, 36, 24), finish(ps[0]), 0, 0, 0, ball); for (const [x, y] of [[-.02, .02], [.02, .02], [0, -.022]]) mesh(new THREE.SphereGeometry(.013, 10, 8), mat(0x05060a), x, y, RB * .955, ball, false); scene.add(ball); const trail = ribbon(scene, 0xffffff, 16, .16);
  const aim = still(new THREE.Group()), dots = []; for (let i = 0; i < 16; i++) { const d = mesh(new THREE.CircleGeometry(.03, 16), new THREE.MeshBasicMaterial({ color: 0xf6c453, transparent: true, opacity: .95 - i * .045 }), 0, .012, 0, aim, false); d.rotation.x = -Math.PI / 2; dots.push(d); } scene.add(aim);
  const men = new Map(ps.map((p) => { const a = person(p); a.g.visible = false; scene.add(a.g); return [p, a]; }));

  /* ---------- state ---------- */
  const S = new Map(ps.map((p) => [p, { rolls: [], leaves: 0, pins: 0, guess: 0, bonus: 0, perfect: 0, ball: 0 }])); ctx.hud.players(ps, { digits: 3, label: spares ? 'spares' : 'score' });
  let turn = 0, frame = 0, bif = 0, leave = 0, phase = 'intro', B = null, ax = 0, aa = 0, hold = null, camZ = 3.4, over = false, throwT = 0, settle = 0, guesses = new Map(), party = 0;
  const cur = () => ps[turn], up = () => pins.filter((q) => !q.gone && !q.awake), kind = () => BALLS[S.get(cur()).ball];
  function rack(list) { for (const q of pins) { q.p.set(q.x0, 0, q.z0); q.v.set(0, 0, 0); q.w.set(0, 0, 0); q.q.identity(); q.awake = false; q.gone = list ? !list.includes(q.k) : false; q.g.visible = !q.gone; q.g.position.copy(q.p); q.g.quaternion.copy(q.q); } A.sfx('slide', { vol: .4 }); }
  function ui(p) { ctx.layout(p, { kind: 'buttons', hint: 'Point to aim, then hold GRIP', buttons: [{ id: 'grip', label: 'GRIP', sub: 'hold · swing · let go', round: true }, { id: 'ball', label: kind().name, small: true, alt: true }], touch: { mode: 'throw', aimBtn: 'grip', hide: ['grip'], label: 'Drag to aim, flick up to bowl', hint: 'Flick up the pad to bowl. Flick a little sideways to curve.' } }); }
  function start() {
    phase = 'aim'; B = null; hold = null; throwT = 0; trail.clear(); if (bif === 0) rack(spares ? LEAVES[leave] : null); const p = cur(); ctx.hud.active(p); bm.material = finish(p); trail.material.color.set(0xffffff); for (const [q, a] of men) a.g.visible = q === p; ui(p); guesses.clear();
    for (const q of ps) if (q !== p) ctx.layout(q, bif === 0 && n > 1 ? { kind: 'choices', hint: `${p.name} bowls. How many pins fall?`, choices: spares ? ['Clears them all', 'Leaves some'] : ['0 to 5', '6 to 8', '9', 'Strike'] } : { kind: 'watch', text: `${p.name} is bowling`, cheer: true });
    ctx.hud.prompt(`${p.name} · ${spares ? `leave ${leave + 1} of 10` : `frame ${frame + 1} of ${FRAMES} · ball ${bif + 1}`}${mode === 'quick' && frame === FRAMES - 1 ? ' · counts double' : ''}`);
  }
  function release(spd, curve, good) {
    const p = cur(), k = kind(), v = clamp(5.2 + (spd - 150) / 80, 5.4, 11) * k.spd, wob = good ? 0 : (1 - ctx.pull(p)) * rand(-.007, .007) * D; if (good) { S.get(p).perfect++; ctx.perfect(p, 'Perfect release', .5, .6); }
    B = { p: V(ax, RB, .3), v: V(Math.sin(aa + wob) * v, 0, -Math.cos(aa + wob) * v), hook: clamp(curve, -1, 1) * 1.7 * k.hook, m: k.m, t: 0, gutter: 0, roll: 0 }; phase = 'roll'; throwT = .001; A.sfx('roll', { d: 2.2 }); ctx.buzz(p, 'hit'); ctx.hud.prompt(null); for (const q of ps) if (q !== p) ctx.layout(q, { kind: 'watch', text: guesses.has(q) ? 'Guess locked in' : `${p.name} is bowling`, cheer: true });
  }
  const total = (p) => { let l = 0; for (const v of frameScores(S.get(p).rolls, FRAMES)) if (v != null) l = v; const s = S.get(p); return l + s.bonus + s.guess * 2; };

  /* ---------- pin physics: gravity, spin, floor and each other ---------- */
  const r1 = V(), r2 = V(), rel = V(), nn = V(), tmp = V(), dq = new THREE.Quaternion();
  const pt = (q, i, out) => out.set(0, PTS[i][0], 0).applyQuaternion(q.q).add(q.p), com = (q, out) => out.set(0, .148, 0).applyQuaternion(q.q).add(q.p);
  function push(q, at, imp) { q.awake = true; q.v.addScaledVector(imp, 1 / MP); com(q, tmp); tmp.subVectors(at, tmp).cross(imp); q.w.addScaledVector(tmp, 1 / IP * .55); if (q.w.length() > 26) q.w.setLength(26); }
  const velAt = (q, at, out) => { com(q, out); out.subVectors(at, out); return out.crossVectors(q.w, out).add(q.v); };
  function step(h) {
    B.t += h; if (!B.gutter && B.p.z < -LEN * .42) B.v.x += B.hook * h * 1.25; B.p.addScaledVector(B.v, h); B.v.z *= 1 - .02 * h; if (B.p.z > -LEN - .7) { if (!B.gutter && Math.abs(B.p.x) > HALF - .01) { B.gutter = Math.sign(B.p.x); A.sfx('miss'); } if (B.gutter) { B.p.x += (B.gutter * (HALF + .11) - B.p.x) * Math.min(1, h * 16); B.p.y += (RB - .07 - B.p.y) * Math.min(1, h * 12); B.v.x *= .9; } } else B.p.y -= h * 2;
    for (const q of pins) {
      if (q.gone) continue;
      if (!B.gutter && Math.abs(q.p.z - B.p.z) < .5) for (let i = 0; i < 4; i++) { pt(q, i, r1); nn.subVectors(r1, B.p); const d = nn.length(), m = RB + PTS[i][1]; if (d < m && d > 1e-5) { nn.multiplyScalar(1 / d); velAt(q, r1, rel); const vn = B.v.dot(nn) - rel.dot(nn); q.p.addScaledVector(nn, m - d); if (vn > 0) { const j = 1.62 * vn / (1 / B.m + 1 / MP); if (!q.awake) { hits++; if (hits < 5) A.sfx('pin', { n: 2 }); } push(q, r1, nn.clone().multiplyScalar(j)); B.v.addScaledVector(nn, -j / B.m); B.v.y = 0; } } }
    }
    for (let a = 0; a < 10; a++) { const q = pins[a]; if (q.gone) continue; for (let b = a + 1; b < 10; b++) { const o = pins[b]; if (o.gone || (!q.awake && !o.awake)) continue; if (q.p.distanceToSquared(o.p) > .6) continue; for (let i = 0; i < 4; i++) { pt(q, i, r1); for (let j = 0; j < 4; j++) { pt(o, j, r2); nn.subVectors(r2, r1); const d = nn.length(), m = PTS[i][1] + PTS[j][1]; if (d >= m || d < 1e-5) continue; nn.multiplyScalar(1 / d); const va = velAt(q, r1, rel).dot(nn), vb = velAt(o, r2, rel).dot(nn), vn = va - vb; if (q.awake) q.p.addScaledVector(nn, -(m - d) * .5); if (o.awake) o.p.addScaledVector(nn, (m - d) * .5); if (vn > .12) { const J = 1.5 * vn * MP * .5; if (!o.awake || !q.awake) { hits++; if (hits % 2) A.sfx('pin', { n: 1 }); } push(o, r2, nn.clone().multiplyScalar(J)); push(q, r1, nn.clone().multiplyScalar(-J)); } } } } }
    for (const q of pins) {
      if (q.gone || !q.awake) continue; q.v.y -= 9.8 * h; com(q, r1); const c0 = r1.clone(); q.p.addScaledVector(q.v, h); const wl = q.w.length(); if (wl > 1e-4) { dq.setFromAxisAngle(tmp.copy(q.w).multiplyScalar(1 / wl), wl * h); q.q.premultiply(dq).normalize(); com(q, r2); q.p.add(c0.addScaledVector(q.v, h).sub(r2)); }
      const deck = q.p.z < -LEN - .95 || Math.abs(q.p.x) > HALF + .02 ? -.35 : 0;
      for (const i of [0, 1, 3]) { pt(q, i, r1); const pen = deck + PTS[i][1] - r1.y; if (pen <= 0) continue; q.p.y += pen * .7; velAt(q, r1, rel); if (rel.y < 0) { com(q, tmp); const lx = r1.x - tmp.x, lz = r1.z - tmp.z, j = -1.28 * rel.y / (1 / MP + (lx * lx + lz * lz) / IP); q.v.y += j / MP; q.w.add(tmp.set(-lz * j / IP, 0, lx * j / IP)); } q.v.x *= 1 - 1.6 * h; q.v.z *= 1 - 1.6 * h; q.w.multiplyScalar(1 - 1.8 * h); }
      q.w.multiplyScalar(1 - .25 * h); if (Math.abs(q.p.x) > HALF + .27) { q.p.x = Math.sign(q.p.x) * (HALF + .27); q.v.x *= -.35; } if (q.p.z < -LEN - 1.3) { q.p.z = -LEN - 1.3; q.v.z *= -.25; }
    }
  }
  let hits = 0;

  async function after() {
    phase = 'scored'; const p = cur(), s = S.get(p); let knocked = 0; for (const q of pins) if (!q.gone && q.awake) knocked++; const cleared = up().length === 0; let msg = `${knocked}`, tone = '', big = false, done = true; const first = bif === 0;
    if (spares) { if (cleared) { s.leaves++; msg = 'Spare!'; tone = 'good'; big = true; } else msg = `${knocked} down`; s.pins += knocked; ctx.hud.score(p, s.leaves); }
    else {
      const start0 = (() => { let i = 0, f = 0; while (f < frame && i < s.rolls.length) { i += s.rolls[i] === 10 ? 1 : 2; f++; } return i; })(); s.rolls.push(knocked); s.pins += knocked; if (mode === 'quick' && frame === FRAMES - 1) s.bonus += knocked; const fr = s.rolls.slice(start0), last = frame === FRAMES - 1, strike = knocked === 10; ctx.hud.score(p, total(p));
      if (strike && (bif === 0 || last)) { msg = 'Strike!'; tone = 'good'; big = true; } else if (cleared) { msg = 'Spare!'; tone = 'good'; big = true; } else if (bif > 0) msg = `${fr[bif - 1] === 10 ? knocked : fr[bif - 1] + knocked} pins`; else if (!knocked) msg = 'Gutter ball';
      done = last ? bif === 2 || (bif === 1 && fr[0] + fr[1] < 10) : strike || bif === 1;
    }
    if (first) for (const [q, i] of guesses) { const ok = spares ? (i === 0) === cleared : i === (knocked < 6 ? 0 : knocked < 9 ? 1 : knocked === 9 ? 2 : 3); if (ok) { S.get(q).guess++; if (!spares) ctx.hud.score(q, total(q)); ctx.buzz(q, 'win'); } ctx.layout(q, { kind: 'watch', text: ok ? 'Right! +2' : 'Not this time', sub: `${knocked} pins`, cheer: true }); }
    ctx.hud.banner(msg, { ms: 1500, tone }); if (big) { party = 2.4; A.sfx('cheer'); ctx.buzz(p, 'win'); ctx.say(msg); if (msg === 'Strike!') { await ctx.wait(.9); await st.replay({ seconds: 1.9, speed: .32, camera: (c, k) => { c.position.set(-1.15 + k * .9, .5 + k * .3, -LEN + 1.75); c.lookAt(0, .16, -LEN + .1); } }); } } else ctx.buzz(p, knocked ? 'tap' : 'bad');
    await ctx.wait(big ? .8 : 1.2); for (const q of pins) if (q.awake) { q.gone = true; q.g.visible = false; }
    if (spares) { turn = (turn + 1) % n; if (!turn) leave++; if (leave >= LEAVES.length) return end(); bif = 0; return start(); }
    if (done) { bif = 0; turn = (turn + 1) % n; if (!turn) { frame++; ctx.heat(frame / FRAMES); if (frame === FRAMES - 1) ctx.hud.banner(mode === 'quick' ? 'Last frame: double' : 'Last frame', { ms: 1200 }); } if (frame >= FRAMES) return end(); } else { bif++; if (cleared) rack(null); } start();
  }
  function end() {
    if (over) return; over = true; phase = 'over'; A.music.stop(.8); ctx.hud.prompt(null);
    ctx.finish({ ranking: ps.map((p) => { const s = S.get(p); if (spares) return { p, score: s.leaves * 100 + s.pins + s.guess * 2, display: s.leaves, line: `${s.leaves} of 10 cleared · ${s.pins} pins`, best: ctx.best(p, s.leaves) }; const sc = total(p); return { p, score: sc, line: `${s.rolls.filter((r) => r === 10).length} strikes · ${s.perfect} perfect · ${s.guess} right guesses`, best: ctx.best(p, sc) }; }).sort((a, b) => b.score - a.score) });
  }
  (async () => { rack(spares ? LEAVES[0] : null); ctx.hud.banner({ spares: 'Spare Hunt', quick: 'Quick 3', tenpin: '10 Frames' }[mode], { sub: 'Hold GRIP, swing forward, let go', ms: 2400 }); A.music.play('chill'); await ctx.wait(2.6); start(); })();
  function letGo() { if (!hold || phase !== 'aim') return; const h = hold; hold = null; if (h.peak < 105) { ctx.tell(cur(), 'Swing your arm, then let go', 'bad', 1800); ctx.hud.prompt('Swing your arm before letting go'); A.sfx('miss'); return; } release(h.peak, h.touch != null ? h.touch : h.curve, h.peakT && ctx.time - h.peakT < .16 && h.peak > 170); }
  const look = V(0, .3, -8);
  return {
    update(dt) {
      if (st.replaying) { st.render(dt); return; } const p = cur(), man = p && men.get(p);
      if (phase === 'aim' && p) {
        if (!hold) { const x = p.m.px; ax += (clamp(x * .3, -HALF + RB, HALF - RB) - ax) * Math.min(1, dt * 16); aa += (clamp(x * .034, -.05, .05) - aa) * Math.min(1, dt * 16); }
        else { hold.t += dt; const r = p.m.rot; if (r > hold.peak) { hold.peak = r; hold.peakT = ctx.time; } hold.hist.push([ctx.time, p.m.roll]); while (ctx.time - hold.hist[0][0] > .3) hold.hist.shift(); if (r > 120) hold.curve = clamp((p.m.roll - hold.hist[0][1]) * 1.5, -1, 1); if (hold.swung && ctx.time - hold.swung > .55) letGo(); }   // forgot to let go: it leaves the hand by itself
        const t = hold ? Math.min(1, hold.t * 2.2) : 0; ball.position.set(ax + .02, .42 + t * .28, 1.05 + t * .42); dots.forEach((d, i) => { const z = .3 - i * .5; d.position.set(ax + Math.sin(aa) * (.3 - z), .012, z); d.material.color.setHex(hold ? 0x5dffb0 : 0xf6c453); });
      }
      aim.visible = phase === 'aim';
      if (man) { throwT = throwT ? throwT + dt : 0; const back = hold ? Math.min(1, hold.t * 2.2) : 0; man.g.position.set(ax - .27, 0, 1.25); if (party > 0) man.cheer(ctx.time); else { man.stand(ctx.time); const f = throwT ? Math.min(1, throwT * 5) : 0; man.to(man.R.arm.sh, throwT ? 1.9 * f - .3 : .35 - back * 1.5); man.to(man.R.arm.el, throwT ? .5 : .15); man.to(man.spine, throwT || hold ? -.42 : -.12); if (throwT || hold) { man.to(man.L.leg.hi, .75); man.to(man.L.leg.kn, -.9); man.to(man.R.leg.hi, -.35); man.to(man.R.leg.kn, -.5); man.hips.position.y = .82; man.to(man.L.arm.sh, -.2, 0, -.9); } } if (phase === 'aim') { man.g.updateMatrixWorld(true); man.R.arm.ha.getWorldPosition(ball.position); ball.position.y -= .1; } } party = Math.max(0, party - dt);
      if (B && phase !== 'aim') {
        if (phase === 'roll' || phase === 'settle') { const h = Math.min(dt, .04) / SUB; for (let i = 0; i < SUB; i++) step(h); } if (phase === 'roll' && (B.p.z < -LEN - .9 || B.t > 7)) { phase = 'settle'; settle = 1.7; } if (phase === 'settle') { settle -= dt; if (settle <= 0) after(); }
        ball.position.copy(B.p); ball.rotation.x -= B.v.length() * dt / RB; ball.rotation.y += B.hook * dt * 6; ball.visible = B.p.z > -LEN - 1.25; if (ball.visible) trail.push(V(B.p.x - .05, .02, B.p.z), V(B.p.x + .05, .02, B.p.z), .7); for (const q of pins) if (!q.gone) { q.g.position.copy(q.p); q.g.quaternion.copy(q.q); }
      } else { ball.visible = true; hits = 0; }
      const roll = phase === 'roll' || phase === 'settle' || phase === 'scored', tz = roll ? clamp(B.p.z + 3.3, -LEN + 2.7, 3.6) : 3.6; camZ += (tz - camZ) * (1 - Math.exp(-dt * (roll ? 3.4 : 5))); const near = clamp((camZ + LEN - 2.7) / 6, 0, 1); camera.position.set(.42 * near, 1.05 + near * .55, camZ); look.set(0, .12 + near * .2, camZ - 3.4 - near * 5); camera.lookAt(look); st.sun.position.set(-3, 9, camZ - 1); st.sun.target.position.set(0, 0, camZ - 3);
      st.render(dt);
    },
    onButton(p, id, down, m) {
      if (p !== cur() || phase !== 'aim') return; if (id === 'ball' && down) { const s = S.get(p); s.ball = (s.ball + 1) % 3; A.sfx('select'); ui(p); return; } if (id !== 'grip') return;
      if (down) { if (m && m.ax != null) { const [sx] = p.m.evScreen(m), x = (sx - .5) * 2; ax = clamp(x * .3, -HALF + RB, HALF - RB); aa = clamp(x * .034, -.05, .05); } hold = { t: 0, peak: 0, peakT: 0, curve: 0, hist: [[ctx.time, p.m.roll]] }; A.sfx('select'); ctx.tell(p, 'Aim locked: swing and let go', 'on', 4000); } else letGo();
    },
    onEvent(p, ev) { if (p === cur() && hold && ev.e === 'swing') { hold.peak = Math.max(hold.peak, ev.spd || 0); hold.peakT = ctx.time; hold.swung = ctx.time; if (ev.touch) { hold.touch = clamp((ev.dx || 0) * 1.8, -.8, .8); hold.swung = ctx.time - .3; } } },
    onChoice(p, i) { if (p !== cur() && phase === 'aim') { guesses.set(p, i); ctx.buzz(p, 'tap'); } },
    destroy() {},
  };
}
