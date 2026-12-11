/* Smash Court (3D tennis). Players run to the ball by themselves; you only swing.
   Timing steers the shot (early = pulled, late = pushed), swing speed sets the power.
   Match: first to 2 games with real tennis scoring (deuce, advantage) vs the computer or a friend.
   Rally: a ball machine feeds you; longest rally wins (3 misses).  Targets: land balls in the rings. */
import { THREE, INK, inkMat, flatMat, outline, glowSprite } from '../tv/stage3d.js';
import { rand, clamp, pick } from '../core/util.js';

const HW = 4.115, HL = 11.885, SERVICE = 6.4, NET_H = .914, G = 9.8;

export default async function create(ctx) {
  const ps = ctx.players, A = ctx.audio, D = ctx.D, mode = ctx.mode;
  const st = ctx.stage3d({ fov: 50, bg: INK.blue, fogNear: 40, fogFar: 120, hdr: 'day' });
  const { scene, camera } = st;
  camera.position.set(0, 5.2, 19.5); camera.lookAt(0, 0, -1.5);

  /* ---------- court ---------- */
  const apron = new THREE.Mesh(new THREE.PlaneGeometry(22, 40), inkMat(INK.deep)); apron.rotation.x = -Math.PI / 2; apron.position.y = -.01; scene.add(apron);
  const court = new THREE.Mesh(new THREE.PlaneGeometry(HW * 2 + 2.8, HL * 2 + 2), inkMat(0x2f6f8f, { roughness: .8 })); court.rotation.x = -Math.PI / 2; scene.add(court);
  const lineM = flatMat(INK.paper);
  const line = (x, z, w, d) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), lineM); m.rotation.x = -Math.PI / 2; m.position.set(x, .005, z); scene.add(m); };
  line(-HW, 0, .08, HL * 2); line(HW, 0, .08, HL * 2); line(-HW - 1.37, 0, .08, HL * 2); line(HW + 1.37, 0, .08, HL * 2);
  line(0, -HL, HW * 2 + 2.82, .08); line(0, HL, HW * 2 + 2.82, .08); line(0, -SERVICE, HW * 2, .08); line(0, SERVICE, HW * 2, .08); line(0, 0, .08, SERVICE * 2);
  const net = new THREE.Mesh(new THREE.BoxGeometry(HW * 2 + 3.4, NET_H, .04), new THREE.MeshBasicMaterial({ color: INK.ink, transparent: true, opacity: .55 })); net.position.y = NET_H / 2; scene.add(net);
  const tape = new THREE.Mesh(new THREE.BoxGeometry(HW * 2 + 3.4, .07, .06), flatMat(INK.paper)); tape.position.y = NET_H; scene.add(tape);
  for (const s of [-1, 1]) { const post = new THREE.Mesh(new THREE.CylinderGeometry(.06, .06, 1.1, 8), inkMat(INK.ink)); post.position.set(s * (HW + 1.75), .55, 0); scene.add(post); }
  // stands
  for (const s of [-1, 1]) for (let r = 0; r < 4; r++) { const b = new THREE.Mesh(new THREE.BoxGeometry(1, .5, 30), inkMat(r % 2 ? 0x1c2233 : 0x2a3145, { roughness: .7 })); b.position.set(s * (9 + r * 1.1), .25 + r * .5, -2); scene.add(b); outline(b, 1.01); }

  /* ---------- people ---------- */
  function makePlayer(hex) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(.28, .8, 4, 10), inkMat(hex)); body.position.y = 1; g.add(body); outline(body, 1.08);
    const head = new THREE.Mesh(new THREE.SphereGeometry(.22, 12, 10), inkMat(0xe9c39a)); head.position.y = 1.85; g.add(head); outline(head, 1.08);
    const arm = new THREE.Group(); arm.position.set(.32, 1.3, 0); g.add(arm);
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, .5, 6), inkMat(INK.ink)); handle.position.set(.35, -.1, 0); handle.rotation.z = Math.PI / 2; arm.add(handle);
    const head2 = new THREE.Mesh(new THREE.TorusGeometry(.2, .03, 6, 16), inkMat(INK.paper)); head2.position.set(.75, -.1, 0); head2.rotation.y = Math.PI / 2; arm.add(head2);
    const shadow = new THREE.Mesh(new THREE.CircleGeometry(.45, 16), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: .25 })); shadow.rotation.x = -Math.PI / 2; shadow.position.y = .01; g.add(shadow);
    scene.add(g); return { g, arm, swingT: 0 };
  }
  const cpu = ps.length < 2;
  const sides = [ // 0 near (+z), 1 far (-z)
    { p: ps[0], z: HL - .2, x: 0, tx: 0, m: makePlayer(ps[0].color.hex), dir: -1 },
    { p: cpu ? null : ps[1], z: -(HL - .2), x: 0, tx: 0, m: makePlayer(cpu || mode !== 'match' ? 0x8a8fa8 : ps[1].color.hex), dir: 1 },
  ];
  sides[1].m.g.rotation.y = Math.PI;
  if (mode !== 'match') { sides[1].m.g.visible = false; }
  const machine = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), inkMat(INK.red)); machine.position.set(0, .5, -HL - 1); if (mode !== 'match') { scene.add(machine); outline(machine, 1.04); }

  const ball = new THREE.Mesh(new THREE.SphereGeometry(.09, 12, 10), flatMat(0xd7ee34)); scene.add(ball); outline(ball, 1.25);
  const bshadow = new THREE.Mesh(new THREE.CircleGeometry(.1, 12), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: .3 })); bshadow.rotation.x = -Math.PI / 2; bshadow.position.y = .012; scene.add(bshadow);
  const B = { p: new THREE.Vector3(0, 1, 0), v: new THREE.Vector3(), live: false, bounces: 0, side: 0, lastHit: -1, pending: false };

  // targets for target mode
  const targets = [];
  if (mode === 'targets') for (const [x, z, r, pts] of [[-2.6, -9, 1, 50], [2.6, -9, 1, 50], [0, -4.4, .8, 30], [-3.2, -4.4, .7, 80], [3.2, -4.4, .7, 80]]) { const ring = new THREE.Mesh(new THREE.RingGeometry(r * .75, r, 28), flatMat(INK.gold)); ring.rotation.x = -Math.PI / 2; ring.position.set(x, .02, z); scene.add(ring); targets.push({ x, z, r, pts, ring }); }

  /* ---------- scoring ---------- */
  const PTS = ['0', '15', '30', '40'];
  const S = { pts: [0, 0], games: [0, 0], rally: 0, bestRally: 0, misses: 0, balls: 0, tscore: 0, server: 0 };
  ctx.hud.players(ps, { digits: 3, label: mode === 'match' ? 'games' : mode === 'rally' ? 'best rally' : 'points' });
  ctx.layout(null, { kind: 'buttons', hint: 'Racket grip. Swing when the ball reaches you. Faster swing = harder hit.', buttons: [], big: 'Swing to hit' });
  let started = false, over = false, phase = 'serve', waitT = 0;

  function scoreLine() {
    if (mode !== 'match') return '';
    const [a, b] = S.pts; let s;
    if (a >= 3 && b >= 3) s = a === b ? 'Deuce' : `Advantage ${a > b ? name(0) : name(1)}`; else s = `${PTS[a] || '40'} – ${PTS[b] || '40'}`;
    return `${s}   ·   games ${S.games[0]}–${S.games[1]}`;
  }
  const name = (i) => (sides[i].p ? sides[i].p.name : 'Computer');
  function point(winner, why) {
    if (!B.live && !B.pending) return; B.live = false; B.pending = false;
    if (mode === 'rally') { S.misses++; S.bestRally = Math.max(S.bestRally, S.rally); ctx.hud.score(ps[0], S.bestRally); ctx.hud.banner(S.rally ? `Rally of ${S.rally}` : why, { sub: `${3 - S.misses} misses left`, ms: 1300 }); S.rally = 0; A.sfx('miss'); if (S.misses >= 3) return end(); return later(feed); }
    if (mode === 'targets') { A.sfx('miss'); return nextTargetBall(); }
    S.pts[winner]++; A.sfx(winner === 0 || !cpu ? 'crowd' : 'miss');
    const [a, b] = S.pts; let gameWon = -1;
    if (a >= 4 && a - b >= 2) gameWon = 0; else if (b >= 4 && b - a >= 2) gameWon = 1;
    if (gameWon >= 0) { S.games[gameWon]++; S.pts = [0, 0]; S.server = 1 - S.server; for (let i = 0; i < 2; i++) if (sides[i].p) ctx.hud.score(sides[i].p, S.games[i]); ctx.hud.banner(`Game ${name(gameWon)}`, { sub: `${S.games[0]} – ${S.games[1]}`, ms: 1800 }); ctx.say(`Game, ${name(gameWon)}`); if (S.games[gameWon] >= 2) return end(); }
    else ctx.hud.banner(why, { sub: scoreLine(), ms: 1400 });
    ctx.hud.prompt(scoreLine());
    later(() => serve(S.server));
  }
  function later(fn, t = 1.8) { phase = 'wait'; waitT = t; pendingFn = fn; }
  let pendingFn = null;

  /* ---------- shots ---------- */
  function launchTo(from, tx, tz, speed, lift = 1) {
    const d = Math.hypot(tx - from.x, tz - from.z); const T = clamp(d / speed, .45, 1.6) * (lift > 1 ? 1.25 : 1);
    const vx = (tx - from.x) / T, vz = (tz - from.z) / T, vy = (0 - from.y + .5 * G * T * T) / T;
    B.p.copy(from); B.v.set(vx, vy, vz);
    // clear the net
    const tn = (0 - from.z) / vz; if (tn > 0 && tn < T) { const yn = from.y + vy * tn - .5 * G * tn * tn; if (yn < NET_H + .25) B.v.y += (NET_H + .35 - yn) / tn; }
    B.live = true; B.bounces = 0;
  }
  function serve(i) {
    const s = sides[i]; phase = 'serve'; B.live = false; B.pending = true; B.side = i;
    B.p.set(s.x + (i ? -.4 : .4), 2.6, s.z); B.v.set(0, 0, 0);
    if (s.p) ctx.hud.prompt(`${s.p.name}: swing to serve`, scoreLine()); else { ctx.hud.prompt('Computer serves', scoreLine()); later(() => { if (phase === 'wait' || phase === 'serve') hit(1, rand(-.3, .3), 520 + 200 * D, true); }, 1.2); }
  }
  function feed() { // ball machine
    phase = 'play'; const tx = rand(-HW + .8, HW - .8);
    launchTo(new THREE.Vector3(0, 1, -HL - .6), tx, rand(4, 9), (13 + 4 * D) * (mode === 'rally' ? 1 + S.rally * .015 : 1)); B.side = 1; B.lastHit = 1; A.sfx('thwack', { pitch: .7 });
    sides[0].tx = predictX(0);
  }
  function nextTargetBall() { S.balls++; if (S.balls > 15) return end(); ctx.hud.prompt(`Ball ${S.balls} of 15`); later(feed, 1.2); }

  function hit(i, timing, spd, isServe = false) {
    const s = sides[i]; s.m.swingT = .35;
    const pw = clamp((spd - 250) / 700, 0, 1);
    const dirSign = -s.dir; // which way is "across" for this player
    let tx = clamp(-timing * 7 * dirSign + rand(-.6, .6), -HW + .4, HW - .4);
    let tz = s.dir * (isServe ? rand(3.6, 6) : 6.5 + pw * 4.6) * (i === 0 ? 1 : 1) ;
    if (isServe) { tx = (S.pts[0] + S.pts[1]) % 2 ? -1.8 : 1.8; tx *= i ? 1 : -1; }
    if (mode === 'targets' && i === 0) { tx = clamp(-timing * 9, -HW + .3, HW - .3); }
    const from = new THREE.Vector3(B.p.x, Math.max(.6, B.p.y), s.z + s.dir * -.2);
    if (isServe) from.set(s.x, 2.6, s.z);
    launchTo(from, tx, tz, 15 + pw * 15 * (isServe ? .9 : 1), 1);
    B.lastHit = i; B.side = i; phase = 'play';
    A.sfx('thwack', { pitch: .8 + pw * .5 }); if (s.p) ctx.buzz(s.p, 35);
    st.particles.burst(from, { n: 8 + pw * 16, colors: [0xffffff, 0xd7ee34], speed: 3, life: .35 });
    if (pw > .8) st.shake(.08);
    if (mode === 'rally' && i === 0) { S.rally++; ctx.hud.status(ps[0], `rally ${S.rally}`, 'good'); }
    sides[1 - i].tx = predictX(1 - i);
    ctx.hud.prompt(mode === 'match' ? scoreLine() : null);
  }
  function predictX(i) { const p = B.p.clone(), v = B.v.clone(); const zc = sides[i].z - sides[i].dir * -.6; for (let k = 0; k < 400; k++) { v.y -= G / 120; p.addScaledVector(v, 1 / 120); if (p.y < .05 && v.y < 0) { p.y = .05; v.y *= -.72; v.x *= .9; v.z *= .9; } if ((sides[i].dir < 0 && p.z > zc) || (sides[i].dir > 0 && p.z < zc)) break; } return clamp(p.x - .45 * (i ? -1 : 1), -HW - 1.5, HW + 1.5); }

  function hittable(i) {
    if (!B.live || B.lastHit === i) return null;
    const s = sides[i], zc = s.z + (s.dir < 0 ? -.6 : .6);
    const towards = s.dir < 0 ? B.v.z > 0 : B.v.z < 0; if (!towards) return null;
    const dz = (B.p.z - zc) * (s.dir < 0 ? 1 : -1); // <0 still coming (early), >0 past (late)
    if (dz < -3 || dz > 1.1 || B.p.y > 2.8 || Math.abs(B.p.x - s.x) > 1.9) return null;
    if (B.bounces === 0 && Math.abs(B.p.z) > SERVICE + 1) { /* volley near baseline: allow */ }
    return dz;
  }

  function end() {
    if (over) return; over = true; A.music.stop(.8); ctx.hud.prompt(null);
    let ranking;
    if (mode === 'match') { ranking = sides.filter((s) => s.p).map((s, i) => ({ p: s.p, score: S.games[i] * 100, display: S.games[i], line: `${S.games[0]}–${S.games[1]} in games` })); if (cpu) ranking.push({ name: 'Computer', score: S.games[1] * 100, display: S.games[1], line: 'Computer' }); }
    else if (mode === 'rally') ranking = [{ p: ps[0], score: S.bestRally, line: `Longest rally ${S.bestRally}`, best: ctx.best(ps[0], S.bestRally) }];
    else ranking = [{ p: ps[0], score: S.tscore, line: `${S.tscore} target points`, best: ctx.best(ps[0], S.tscore) }];
    ctx.finish({ ranking: ranking.sort((a, b) => b.score - a.score), title: mode === 'match' ? `${S.games[0] > S.games[1] ? name(0) : name(1)} wins the match` : null });
  }

  (async () => {
    ctx.hud.banner(mode === 'match' ? 'Match' : mode === 'rally' ? 'Rally' : 'Targets', { sub: 'Hold the phone like a racket. Swing when the ball reaches you.', ms: 2600 });
    A.music.play('chill'); await ctx.wait(2.8); started = true;
    if (mode === 'match') serve(0); else if (mode === 'rally') later(feed, .5); else nextTargetBall();
  })();

  return {
    update(dt) {
      if (phase === 'wait') { waitT -= dt; if (waitT <= 0 && pendingFn) { const f = pendingFn; pendingFn = null; phase = 'idle'; f(); } }
      // players run
      for (const [i, s] of sides.entries()) {
        if (!B.live) s.tx = B.pending && B.side === i ? s.tx : 0;
        const sp = (s.p ? 7 : 5.2 + D * 1.4) * dt; s.x += clamp(s.tx - s.x, -sp, sp);
        s.m.g.position.set(s.x, 0, s.z); s.m.swingT = Math.max(0, s.m.swingT - dt); s.m.arm.rotation.y = s.m.swingT > 0 ? -1.6 + (s.m.swingT / .35) * 2.4 : 0;
      }
      if (B.live) {
        const sub = 3; for (let k = 0; k < sub; k++) {
          const h = dt / sub; B.v.y -= G * h; B.p.addScaledVector(B.v, h);
          if (B.p.y < .09 && B.v.y < 0) { // bounce
            B.p.y = .09; B.v.y *= -.72; B.v.x *= .86; B.v.z *= .86; B.bounces++; A.sfx('bounce', { vol: .4 });
            const sideOfBounce = B.p.z > 0 ? 0 : 1;
            const out = Math.abs(B.p.x) > HW + .05 || Math.abs(B.p.z) > HL + .05;
            if (B.bounces === 1) {
              if (mode === 'targets' && B.lastHit === 0) { const t = targets.find((t2) => Math.hypot(B.p.x - t2.x, B.p.z - t2.z) < t2.r); if (t) { S.tscore += t.pts; ctx.hud.score(ps[0], S.tscore); A.sfx('coin'); st.particles.burst(B.p, { n: 30, colors: [0xffb000, 0xffffff] }); ctx.hud.banner(`+${t.pts}`, { ms: 800 }); } else ctx.hud.banner(out ? 'Out' : 'Missed', { ms: 700 }); B.live = false; nextTargetBall(); break; }
              if (out || sideOfBounce === B.lastHit) { point(1 - B.lastHit, out ? 'Out!' : 'Into the net side'); break; }
            } else if (B.bounces >= 2) { point(B.lastHit, 'Double bounce'); break; }
          }
          if (Math.abs(B.p.z) < .06 && B.p.y < NET_H && Math.abs(B.p.x) < HW + 1.7) { B.v.z *= -.2; B.v.x *= .3; point(1 - B.lastHit, 'Net!'); break; }
          // computer swings
          for (const [i, s] of sides.entries()) {
            if (s.p || mode !== 'match') continue; const dz = hittable(i);
            if (dz != null && dz > -.25) { const missP = { easy: .16, normal: .08, hard: .035 }[ctx.diff]; if (Math.random() < missP) { s.tx = s.x + 3; } else hit(i, rand(-.35, .35), 420 + 380 * D * rand(.6, 1)); }
          }
          // passed a player
          for (const [i, s] of sides.entries()) { if (B.lastHit === i || !B.live) continue; const past = s.dir < 0 ? B.p.z > s.z + 1.6 : B.p.z < s.z - 1.6; if (past) { point(1 - i, 'Missed it'); break; } }
        }
      }
      if (B.pending) { B.p.y = 2.6 + Math.sin(ctx.time * 4) * .25; }
      ball.position.copy(B.p); bshadow.position.set(B.p.x, .012, B.p.z); ball.visible = B.live || B.pending;
      st.render(dt);
    },
    onEvent(p, ev) {
      if (!started || over || ev.e !== 'swing') return;
      const i = sides.findIndex((s) => s.p === p); if (i < 0) return; const s = sides[i];
      if (B.pending && B.side === i && mode === 'match') { B.pending = false; hit(i, 0, ev.spd || 500, true); return; }
      const dz = hittable(i); s.m.swingT = .35;
      if (dz == null) { A.sfx('whoosh', { vol: .4 }); return; }
      hit(i, clamp(dz / 1.4, -1, 1), ev.spd || 500);
    },
    get state() { return { B, sides, S, phase }; },
    destroy() {},
  };
  void pick; void glowSprite;
}
