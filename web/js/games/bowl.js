/* Strike Lane (3D bowling). Point to aim (the arrow follows), hold GRIP, swing your arm back and forward
   and let go of GRIP to bowl. Swing speed = ball speed; twisting the wrist as you let go curves the ball.
   10 Frames (full scoring) · Quick 3 · Spare Hunt (ten tricky leaves, one ball each). Players take turns. */
import { THREE, INK, inkMat, flatMat, outline, textTexture, glowSprite, printLamp } from '../tv/stage3d.js';
import { clamp, rand } from '../core/util.js';

const LEN = 18.3, HALF = .525, RB = .109, RP = .06;
const PIN_POS = (() => { const P = []; const dz = .2635, dx = .1524; let n = 0; for (let r = 0; r < 4; r++) for (let k = 0; k <= r; k++) { P.push([(k - r / 2) * dx * 2, -LEN + .5 - r * dz, ++n]); } return P; })();
const LEAVES = [[7, 10], [4, 6, 7, 10], [2, 4, 5, 8], [6, 10], [1, 2, 4, 7], [3, 6, 9, 10], [5, 8, 9], [2, 7], [3, 10], [4, 7, 9, 10]];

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
  const ps = ctx.players, A = ctx.audio, D = ctx.D, mode = ctx.mode;
  const st = ctx.stage3d({ fov: 52, bg: INK.night, fogNear: 25, fogFar: 60, hdr: 'night' });
  const { scene, camera } = st;
  const FRAMES = mode === 'quick' ? 3 : 10;

  /* ---------- lane ---------- */
  const lc = document.createElement('canvas'); lc.width = 128; lc.height = 1024; const lg = lc.getContext('2d');
  for (let i = 0; i < 16; i++) { lg.fillStyle = i % 2 ? '#e2a85a' : '#d99a48'; lg.fillRect(i * 8, 0, 8, 1024); }
  lg.fillStyle = 'rgba(0,0,0,.08)'; for (let y = 0; y < 1024; y += 64) lg.fillRect(0, y, 128, 2);
  lg.fillStyle = '#e8341c'; for (let k = 0; k < 7; k++) { const x = 16 + k * 16, y = 820 - Math.abs(k - 3) * 22; lg.beginPath(); lg.moveTo(x, y); lg.lineTo(x - 5, y + 18); lg.lineTo(x + 5, y + 18); lg.fill(); }
  const ltex = new THREE.CanvasTexture(lc); ltex.colorSpace = THREE.SRGBColorSpace;
  const lane = new THREE.Mesh(new THREE.PlaneGeometry(HALF * 2, LEN + 1), new THREE.MeshStandardMaterial({ map: ltex, roughness: .22, metalness: 0 })); lane.rotation.x = -Math.PI / 2; lane.position.z = -LEN / 2 + .5; scene.add(lane);
  for (const s of [-1, 1]) { const gt = new THREE.Mesh(new THREE.BoxGeometry(.24, .08, LEN + 1), inkMat(INK.ink)); gt.position.set(s * (HALF + .12), -.05, -LEN / 2 + .5); scene.add(gt); const wall = new THREE.Mesh(new THREE.BoxGeometry(.5, .4, LEN + 4), inkMat(0x1d2028, { roughness: .35, metalness: .4 })); wall.position.set(s * (HALF + .5), .1, -LEN / 2); scene.add(wall); }
  const back = new THREE.Mesh(new THREE.BoxGeometry(3, 1.5, .3), inkMat(INK.ink)); back.position.set(0, .4, -LEN - .9); scene.add(back);
  const sign = new THREE.Mesh(new THREE.BoxGeometry(2.4, .5, .1), inkMat(0x2a2d35, { metalness: .6, roughness: .3 })); sign.position.set(0, 1.5, -LEN - .7); scene.add(sign); outline(sign, 1.03);
  // the far wall: a printed masking panel over the pins, with lamps
  const mask = new THREE.Mesh(new THREE.PlaneGeometry(14, 3.2), inkMat(0x161a26, { roughness: .6 })); mask.position.set(0, 2.6, -LEN - 1.05); scene.add(mask);
  const mt = textTexture('Strike Lane', { size: 120, color: '#ffb000', shadow: '#111111' });
  const word = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 1.6), new THREE.MeshBasicMaterial({ map: mt, transparent: true })); word.position.set(0, 2.7, -LEN - 1); scene.add(word);
  for (let i = -3; i <= 3; i++) { const l = printLamp(i % 2 ? 0xffb000 : 0xf4e9d4, .5); l.position.set(i * 1.9, 4.05, -LEN - 1); scene.add(l); }
  const wallL = new THREE.Mesh(new THREE.PlaneGeometry(60, 12), inkMat(INK.deep)); wallL.position.set(0, 5, -LEN - 1.2); scene.add(wallL);
  const foul = new THREE.Mesh(new THREE.PlaneGeometry(HALF * 2, .03), flatMat(INK.ink)); foul.rotation.x = -Math.PI / 2; foul.position.set(0, .003, 0); scene.add(foul);

  /* ---------- pins ---------- */
  const prof = [[0, 0], [.03, 0], [.045, .05], [.06, .14], [.058, .2], [.045, .26], [.025, .29], [.024, .31], [.035, .35], [.03, .37], [0, .38]].map(([x, y]) => new THREE.Vector2(x * 1.05, y));
  const pinGeo = new THREE.LatheGeometry(prof, 14);
  const pinMat = inkMat(INK.paper);
  const pins = PIN_POS.map(([x, z, n]) => { const m = new THREE.Mesh(pinGeo, pinMat); outline(m, 1.08); const band = new THREE.Mesh(new THREE.CylinderGeometry(.027, .027, .02, 12), inkMat(INK.red)); band.position.y = .3; m.add(band); scene.add(m); return { m, n, x0: x, z0: z, x, z, vx: 0, vz: 0, down: false, gone: false, tilt: 0, ta: 0 }; });
  const ballM = new THREE.Mesh(new THREE.SphereGeometry(RB, 20, 14), inkMat(0xffffff, { noCache: true })); scene.add(ballM); outline(ballM, 1.06);
  const arrow = new THREE.Mesh(new THREE.ConeGeometry(.08, .3, 3), flatMat(INK.gold)); arrow.rotation.x = -Math.PI / 2; scene.add(arrow);
  const aimLine = new THREE.Mesh(new THREE.PlaneGeometry(.025, 6), new THREE.MeshBasicMaterial({ color: INK.gold, transparent: true, opacity: .6 })); aimLine.rotation.x = -Math.PI / 2; scene.add(aimLine);

  /* ---------- state ---------- */
  const S = new Map(ps.map((p) => [p, { rolls: [], leaves: 0, pinsTotal: 0 }]));
  ctx.hud.players(ps, { digits: 3, label: mode === 'spares' ? 'spares' : 'score' });
  let turn = 0, frame = 0, ballInFrame = 0, phase = 'intro', B = null, aimX = 0, aimA = 0, hold = null, settleT = 0, leaveIdx = 0, camZ = 1.8, curveRoll = [];

  function rack(list) { for (const p of pins) { p.x = p.x0; p.z = p.z0; p.vx = p.vz = 0; p.tilt = 0; p.down = false; p.gone = !(list ? list.includes(p.n) : true); p.m.visible = !p.gone; } }
  function standing() { return pins.filter((p) => !p.gone && !p.down); }
  const cur = () => ps[turn];

  function startTurn() {
    phase = 'aim'; B = null; curveRoll = []; hold = null;
    if (ballInFrame === 0) rack(mode === 'spares' ? LEAVES[leaveIdx % LEAVES.length] : null);
    const p = cur(); ctx.hud.active(p); ballM.material.color.set(p.color.hex);
    ctx.layout(p, { kind: 'buttons', hint: 'Point to aim. Hold GRIP, swing back and forward, let go to bowl. Twist to curve.', buttons: [{ id: 'grip', label: 'GRIP', sub: 'hold · swing · let go', round: true }], touch: { mode: 'throw', aimBtn: 'grip', hide: ['grip'], label: 'Drag to aim · flick up to bowl', hint: 'Drag left or right to aim, then flick up the pad. Drift sideways as you flick to curve.' } });
    for (const q of ps) if (q !== p) ctx.layout(q, { kind: 'watch', text: `${p.name} is bowling` });
    ctx.hud.prompt(`${p.name} · ${mode === 'spares' ? `leave ${leaveIdx + 1} of 10` : `frame ${frame + 1}${FRAMES === 10 ? '' : ` of ${FRAMES}`} · ball ${ballInFrame + 1}`}`);
  }

  function release(spd, hook) {
    const p = cur(); const speed = clamp(3.8 + (spd - 150) / 95, 4, 10.5) * (.92 + .08 * D);
    B = { x: aimX, z: -.1, vx: Math.sin(aimA) * speed, vz: -Math.cos(aimA) * speed, hook: clamp(hook, -1, 1) * 1.6, gutter: false, spin: 0, t: 0 };
    phase = 'roll'; A.sfx('roll', { d: 2.4 }); ctx.buzz(p, 40); ctx.hud.prompt(null);
  }

  function score(p) { const f = frameScores(S.get(p).rolls, FRAMES); let last = 0; for (const v of f) if (v != null) last = v; return last; }
  function after() {
    const p = cur(), s = S.get(p);
    const knocked = pins.filter((q) => !q.gone && q.down).length;
    for (const q of pins) if (q.down) q.gone = true;
    if (mode === 'spares') {
      const cleared = standing().length === 0; if (cleared) { s.leaves++; A.sfx('win'); ctx.hud.banner('Spare!', { ms: 1300 }); } else ctx.hud.banner(`${knocked} down`, { ms: 1100 });
      s.pinsTotal += knocked; ctx.hud.score(p, s.leaves);
      turn = (turn + 1) % ps.length; if (turn === 0) leaveIdx++; if (leaveIdx >= LEAVES.length) return end();
      ballInFrame = 0; return setTimeout(startTurn, 1500);
    }
    s.rolls.push(knocked); s.pinsTotal += knocked; ctx.hud.score(p, score(p));
    const last = frame === FRAMES - 1;
    const frameRolls = (() => { let i = 0, f = 0; const r = s.rolls; while (f < frame && i < r.length) { if (r[i] === 10) i += 1; else i += 2; f++; } return r.slice(i); })();
    let done = false, msg = `${knocked}`;
    if (!last) { if (ballInFrame === 0 && knocked === 10) { msg = 'STRIKE!'; done = true; } else if (ballInFrame === 1) { msg = frameRolls[0] + knocked === 10 ? 'Spare!' : `${frameRolls[0] + knocked} pins`; done = true; } }
    else { const sum = frameRolls.reduce((a, b) => a + b, 0); if (knocked === 10 && (ballInFrame === 0 || frameRolls[ballInFrame - 1] === 10 || (ballInFrame === 1 && sum - knocked === 0))) msg = 'STRIKE!'; else if (ballInFrame === 1 && frameRolls[0] + knocked === 10) msg = 'Spare!'; if (ballInFrame === 2 || (ballInFrame === 1 && frameRolls[0] + frameRolls[1] < 10)) done = true; }
    ctx.hud.banner(msg, { ms: 1300, tone: msg === 'STRIKE!' ? 'good' : '' }); if (msg === 'STRIKE!') { A.sfx('crowd'); ctx.say('Strike!'); } else if (msg === 'Spare!') A.sfx('win');
    if (done) { ballInFrame = 0; turn = (turn + 1) % ps.length; if (turn === 0) frame++; if (frame >= FRAMES) return end(); }
    else { ballInFrame++; if (last && (knocked === 10 || standing().length === 0)) rack(null); }
    setTimeout(startTurn, 1600);
  }

  function end() {
    phase = 'over'; A.music.stop(.8); ctx.hud.prompt(null);
    const ranking = ps.map((p) => { const s = S.get(p); if (mode === 'spares') return { p, score: s.leaves * 100 + s.pinsTotal, display: s.leaves, line: `${s.leaves} of ${LEAVES.length} spares · ${s.pinsTotal} pins`, best: ctx.best(p, s.leaves) }; const sc = score(p); return { p, score: sc, line: `${sc} points · ${s.rolls.filter((r, i) => r === 10).length} strikes`, best: ctx.best(p, sc) }; }).sort((a, b) => b.score - a.score);
    ctx.finish({ ranking });
  }

  (async () => {
    ctx.hud.banner(mode === 'spares' ? 'Spare Hunt' : mode === 'quick' ? 'Quick 3' : '10 Frames', { sub: 'Hold GRIP, swing your arm, let go', ms: 2400 });
    A.music.play('chill'); await ctx.wait(2.6); startTurn();
  })();

  return {
    update(dt) {
      const p = cur();
      if (phase === 'aim' && p) {
        aimX = clamp(p.m.px * .32, -HALF + RB, HALF - RB); aimA = clamp(-p.m.px * 0 + p.m.px * .05, -.09, .09);
        if (hold) { hold.peak = Math.max(hold.peak, p.m.rot); curveRoll.push([ctx.time, p.m.roll]); while (curveRoll.length && ctx.time - curveRoll[0][0] > .35) curveRoll.shift(); }
        ballM.position.set(aimX, RB + (hold ? .25 : 0), .2); arrow.visible = aimLine.visible = true;
        arrow.position.set(aimX + Math.sin(aimA) * .6, .02, -.6); arrow.rotation.z = -aimA; aimLine.position.set(aimX + Math.sin(aimA) * 3.3, .01, -3.3); aimLine.rotation.z = -aimA;
      } else { arrow.visible = aimLine.visible = false; }
      if (phase === 'roll' && B) {
        const sub = 4; for (let k = 0; k < sub; k++) {
          const h = dt / sub; B.t += h;
          if (!B.gutter && B.z < -LEN * .45) B.vx += B.hook * h;
          B.x += B.vx * h; B.z += B.vz * h; B.vz *= 1 - .02 * h;
          if (!B.gutter && Math.abs(B.x) > HALF - RB * .3) { B.gutter = true; B.x = Math.sign(B.x) * (HALF + .1); B.vx = 0; A.sfx('miss'); }
          if (!B.gutter) for (const q of pins) { if (q.gone) continue; const dx = q.x - B.x, dz = q.z - B.z, d = Math.hypot(dx, dz); if (d < RB + RP) { const nx = dx / d, nz = dz / d; const rel = (B.vx - q.vx) * nx + (B.vz - q.vz) * nz; if (rel > 0) { const j = 2 * rel / (1 / 7 + 1 / 1.5); q.vx += j / 1.5 * nx; q.vz += j / 1.5 * nz; B.vx -= j / 7 * nx; B.vz -= j / 7 * nz; q.down = true; A.sfx('pin', { n: 2 }); } q.x = B.x + nx * (RB + RP); q.z = B.z + nz * (RB + RP); } }
          for (const q of pins) { if (q.gone || (!q.down && !q.vx && !q.vz)) continue; q.x += q.vx * h; q.z += q.vz * h; const f = Math.pow(.25, h); q.vx *= f; q.vz *= f; for (const o of pins) { if (o === q || o.gone) continue; const dx = o.x - q.x, dz = o.z - q.z, d = Math.hypot(dx, dz); if (d < RP * 2.1 && d > 0) { const nx = dx / d, nz = dz / d, rel = (q.vx - o.vx) * nx + (q.vz - o.vz) * nz; if (rel > 0) { o.vx += rel * nx * .9; o.vz += rel * nz * .9; q.vx -= rel * nx * .5; q.vz -= rel * nz * .5; if (!o.down && rel > .25) { o.down = true; A.sfx('pin', { n: 1 }); } } } } if (Math.abs(q.x) > HALF + .1 || q.z < -LEN - .3) { q.down = true; } }
        }
        if (B.z < -LEN - .6 || B.t > 6) { phase = 'settle'; settleT = 1.6; }
      }
      if (phase === 'settle') { for (const q of pins) { if (q.gone || (!q.down)) continue; q.x += q.vx * dt; q.z += q.vz * dt; q.vx *= .9; q.vz *= .9; } settleT -= dt; if (settleT <= 0) { phase = 'scored'; after(); } }
      // draw
      if (B && phase !== 'aim') { ballM.position.set(B.x, B.gutter ? .02 : RB, B.z); ballM.rotation.x -= B.vz * dt / RB; }
      for (const q of pins) { if (q.gone && !q.down) { q.m.visible = false; continue; } q.m.visible = !q.gone || q.down; if (q.down) q.tilt = Math.min(Math.PI / 2, q.tilt + dt * 9); q.m.position.set(q.x, q.down ? .05 : 0, q.z); q.m.rotation.set(q.down ? -q.tilt * Math.sign(q.vz || -1) * -1 : 0, 0, q.down ? q.tilt * (q.x > 0 ? -.5 : .5) : 0); if (q.gone && phase === 'aim') q.m.visible = false; }
      const target = phase === 'roll' || phase === 'settle' ? clamp((B ? B.z : 0) + 3.2, -LEN + 3.3, 2) : 2;
      camZ += (target - camZ) * (1 - Math.exp(-dt * 3));
      camera.position.set(0, phase === 'aim' ? 1.25 : 1.1, camZ); camera.lookAt(0, .2, camZ - 6);
      st.render(dt);
    },
    onButton(p, id, down) {
      if (p !== cur() || id !== 'grip' || phase !== 'aim') return;
      if (down) { hold = { t: ctx.time, peak: 0 }; A.sfx('select'); }
      else if (hold) {
        const peak = hold.peak; const r0 = curveRoll.length ? curveRoll[0][1] : 0, r1 = curveRoll.length ? curveRoll[curveRoll.length - 1][1] : 0;
        const tcurve = hold.tcurve; hold = null; if (peak < 120) { ctx.hud.prompt('Swing your arm before letting go', 'Hold GRIP, swing, then let go'); A.sfx('miss'); return; }
        release(peak, tcurve != null ? tcurve : (r1 - r0) * 1.4);
      }
    },
    onEvent(p, ev) { if (p === cur() && hold && ev.e === 'swing') { hold.peak = Math.max(hold.peak, ev.spd); if (ev.spd && Math.abs(ev.dx) > 0) hold.tcurve = clamp(ev.dx * 1.8, -.6, .6); } },
    destroy() {},
  };
}
