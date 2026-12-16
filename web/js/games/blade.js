/* Blade Storm (3D): the phone is a light-blade hilt. Drones charge and fire bolts at your zone; put the blade
   in their path. Purple orbs only break with a fast swing. Survival (3 lives, waves) · Reflect (send bolts
   back into drones) · Blitz (60 s). One or two players, each with their own blade. */
import { THREE, INK, inkMat, flatMat, glowSprite, outline, printLamp } from '../tv/stage3d.js';
import { rand, clamp, pick } from '../core/util.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

export default async function create(ctx) {
  const ps = ctx.players, A = ctx.audio, D = ctx.D, mode = ctx.mode;
  const st = ctx.stage3d({ fov: ps.length > 1 ? 62 : 56, bg: INK.night, fogNear: 18, fogFar: 70, hdr: 'night' });
  const { scene, camera } = st;
  camera.position.set(0, 1.65, 1.4); camera.lookAt(0, 1.45, -8);

  /* ---------- world ---------- */
  const deck = new THREE.Mesh(new THREE.BoxGeometry(7, .4, 46), inkMat(INK.paper)); deck.position.set(0, -.2, -18); scene.add(deck); outline(deck, 1.004);
  const tileMat = flatMat(0x111111, { transparent: true, opacity: .35 });
  for (let z = 4; z > -40; z -= 2) { const l = new THREE.Mesh(new THREE.BoxGeometry(7, .01, .06), tileMat); l.position.set(0, .01, z); scene.add(l); }
  for (const x of [-1.2, 1.2]) { const l = new THREE.Mesh(new THREE.BoxGeometry(.06, .01, 46), tileMat); l.position.set(x, .01, -18); scene.add(l); }
  for (const x of [-3.6, 3.6]) { const r = new THREE.Mesh(new THREE.BoxGeometry(.25, .25, 46), inkMat(INK.pink)); r.position.set(x, .1, -18); scene.add(r); }
  // pillars with braziers
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) {
    const pil = new THREE.Mesh(new THREE.CylinderGeometry(.35, .45, 3.4, 8), inkMat(INK.gold)); pil.position.set(s * 4.6, 1.5, -4 - i * 7); scene.add(pil); outline(pil, 1.06);
    const fl = printLamp(0xffb000, 1.2, true); fl.position.set(s * 4.6, 3.6, -4 - i * 7); scene.add(fl);
  }
  // starfield and moon
  const sg = new THREE.BufferGeometry(); const sp = []; for (let i = 0; i < 700; i++) { const a = rand(0, Math.PI * 2), e = rand(-.1, 1.2), r = 60; sp.push(Math.cos(a) * r * Math.cos(e), Math.sin(e) * r + 5, Math.sin(a) * r * Math.cos(e) - 20); }
  sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); scene.add(new THREE.Points(sg, new THREE.PointsMaterial({ color: INK.paper, size: .25, fog: false })));
  const moon = new THREE.Mesh(new THREE.CircleGeometry(7, 40), flatMat(INK.paper, { fog: false })); moon.position.set(-14, 16, -55); scene.add(moon);

  /* ---------- blades ---------- */
  const B = ps.map((p, i) => {
    const hilt = V(ps.length > 1 ? (i ? .62 : -.62) : .15, .95, -.6);
    const g = new THREE.Group(); g.position.copy(hilt); scene.add(g);
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(.045, .05, .32, 10), inkMat(INK.ink)); handle.position.y = -.12; g.add(handle);
    const guard = new THREE.Mesh(new THREE.CylinderGeometry(.075, .075, .05, 12), inkMat(INK.gold)); guard.position.y = .05; g.add(guard);
    const core = new THREE.Mesh(new THREE.CylinderGeometry(.022, .03, 1.35, 8), flatMat(0xffffff)); core.position.y = .75; g.add(core);
    const glow = new THREE.Mesh(new THREE.CylinderGeometry(.07, .08, 1.4, 10), new THREE.MeshBasicMaterial({ color: p.color.hex, transparent: true, opacity: .55, blending: THREE.AdditiveBlending, depthWrite: false })); glow.position.y = .75; g.add(glow);
    const tipGlow = glowSprite(p.color.hex, .6, .9); tipGlow.position.y = 1.45; g.add(tipGlow);
    // swing trail
    const N = 14, tg = new THREE.BufferGeometry(), pos = new Float32Array(N * 2 * 3), col = new Float32Array(N * 2 * 3), idx = [];
    for (let k = 0; k < N - 1; k++) { const a = k * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    tg.setIndex(idx); tg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); tg.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const trail = new THREE.Mesh(tg, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: .8, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false })); trail.frustumCulled = false; scene.add(trail);
    return { p, hilt, g, dir: V(0, 1, 0), base: V(), tip: V(), hist: [], trail, N, score: 0, blocks: 0, combo: 0, bestCombo: 0, lives: 3, dronesHit: 0, col: new THREE.Color(p.color.hex), speed: 0 };
  });
  ctx.hud.players(ps, { digits: 5 });
  ctx.layout(null, { kind: 'buttons', hint: 'Hold the phone upright like a sword hilt, screen facing you. Tilt and swing it: the blade copies your phone.', buttons: [], big: 'Your phone is the blade', touch: { mode: 'slash', label: 'Your finger is the blade', hint: 'Drag to move your blade · swipe fast to smash purple orbs' } });

  /* ---------- drones and bolts ---------- */
  const drones = [], bolts = [];
  function makeDrone() {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.SphereGeometry(.55, 16, 12), inkMat(pick([INK.pink, INK.green, INK.red]))); g.add(body); outline(body, 1.07);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(.8, .07, 6, 24), inkMat(INK.gold)); ring.rotation.x = Math.PI / 2; g.add(ring);
    const eye = new THREE.Mesh(new THREE.CircleGeometry(.26, 20), flatMat(INK.paper)); eye.position.z = .53; g.add(eye);
    const pupil = new THREE.Mesh(new THREE.CircleGeometry(.12, 16), flatMat(INK.ink)); pupil.position.z = .55; g.add(pupil);
    const charge = glowSprite(0xff3355, .1, 1); charge.position.z = .6; g.add(charge);
    const lg = new THREE.BufferGeometry().setFromPoints([V(), V()]);
    const line = new THREE.Line(lg, new THREE.LineBasicMaterial({ color: 0xff3355, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })); line.frustumCulled = false; scene.add(line);
    const d = { g, ring, charge, line, aim: null, shots: 0, leaving: 0, x: rand(-3, 3), y: rand(1.6, 3.6), z: rand(-12, -18), t: rand(0, 6), cool: rand(1.2, 2.5) / D, chargeT: 0, hp: 1, alive: true, target: B[Math.floor(Math.random() * B.length)] };
    g.position.set(d.x, d.y, d.z); scene.add(g); drones.push(d); return d;
  }
  function fire(d) {
    const orb = mode !== 'reflect' && Math.random() < (.12 + wave * .03);
    const b = d.target; const aim = d.aim || b.hilt.clone().add(V(rand(-.75, .75), rand(.25, 1.35), 0)); aim.z = b.hilt.z - .25; d.aim = null; d.line.material.opacity = 0;
    const from = d.g.position.clone().add(V(0, 0, .6));
    const vel = aim.clone().sub(from).normalize().multiplyScalar((orb ? 7 : 10) * D);
    const m = orb ? new THREE.Mesh(new THREE.SphereGeometry(.16, 12, 10), flatMat(0xb06bff)) : new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, .5, 8), flatMat(0xff3355));
    if (!orb) m.lookAt(m.position.clone().add(vel)), m.rotateX(Math.PI / 2);
    const gl = glowSprite(orb ? 0xb06bff : 0xff3355, orb ? 1 : .8, .9); m.add(gl);
    m.position.copy(from); scene.add(m);
    bolts.push({ m, vel, orb, from: d, b, alive: true, reflected: false, age: 0 });
    A.sfx('zap', { pitch: orb ? .6 : 1 + rand(-.1, .1), vol: .6 });
  }

  /* ---------- state ---------- */
  let started = false, over = false, wave = 0, time = mode === 'blitz' ? 60 : 0, toSpawn = 0, spawnT = 0;
  const lives = () => B.reduce((a, b) => a + b.lives, 0);
  (async () => {
    ctx.hud.banner(mode === 'reflect' ? 'Reflect' : mode === 'blitz' ? 'Blitz' : 'Survival', { sub: 'Follow the red laser to block · swing hard to fire bolts back', ms: 2600, center: true });
    await ctx.wait(2.8); await ctx.hud.countdown(3); started = true; A.music.play('action'); nextWave();
  })();
  function nextWave() { wave++; toSpawn = Math.min(6, 1 + wave + (B.length - 1)); spawnT = .3; if (wave > 1) ctx.hud.banner(`Wave ${wave}`, { ms: 1100 }); }

  function segDist(p, a, b) { const ab = b.clone().sub(a), t = clamp(p.clone().sub(a).dot(ab) / ab.lengthSq(), 0, 1); return [p.distanceTo(a.clone().add(ab.multiplyScalar(t))), t]; }

  function blocked(bo, b, t) {
    if (bo.orb && b.speed < 330) { // touched an orb too slowly: it pushes through
      A.sfx('block', { pitch: .6 }); ctx.buzz(b.p, 60); return false;
    }
    b.blocks++; b.combo++; b.bestCombo = Math.max(b.bestCombo, b.combo);
    const pts = (bo.orb ? 250 : 100) * (1 + Math.floor(b.combo / 10) * .5);
    b.score += Math.round(pts); ctx.hud.score(b.p, b.score); ctx.hud.status(b.p, b.combo >= 5 ? `chain x${b.combo}` : '', 'good');
    A.sfx(bo.orb ? 'boom' : 'block', { pitch: 1 + Math.min(.5, b.combo * .02), vol: bo.orb ? .5 : 1 }); ctx.buzz(b.p, bo.orb ? 70 : 30);
    st.particles.burst(bo.m.position, { n: bo.orb ? 40 : 18, colors: bo.orb ? [0xb06bff, 0xffffff] : [0xff3355, 0xffb000, 0xffffff], speed: bo.orb ? 6 : 4, life: .5, gravity: -4 });
    if (!bo.orb && (mode === 'reflect' || b.speed >= 330)) {   // a hard swing sends the bolt back at the drones in every mode
      // bounce off the blade, nudged toward the nearest drone in front
      const cp = b.base.clone().lerp(b.tip, t); const n = bo.m.position.clone().sub(cp).normalize();
      const v = bo.vel.clone(); v.sub(n.clone().multiplyScalar(2 * v.dot(n))); if (v.z > -2) v.z = -Math.abs(v.z) - 4;
      const target = drones.filter((d) => d.alive).sort((a, c) => a.g.position.distanceTo(bo.m.position) - c.g.position.distanceTo(bo.m.position))[0];
      if (target) { const want = target.g.position.clone().sub(bo.m.position).normalize(); v.normalize().lerp(want, .55).normalize(); }
      bo.vel = v.multiplyScalar(16); bo.reflected = true; bo.owner = b; bo.m.material = flatMat(b.p.color.hex);
      return 'keep';
    }
    return true;
  }
  function hurt(b) {
    b.combo = 0; ctx.hud.status(b.p, '');
    if (mode === 'survival') { b.lives--; ctx.hud.status(b.p, `${Math.max(0, b.lives)} lives`, 'bad'); }
    else b.score = Math.max(0, b.score - 50), ctx.hud.score(b.p, b.score);
    A.sfx('hit'); st.shake(.25); ctx.hud.flash('#ff3355', .3); ctx.buzz(b.p, [80, 40, 80]);
    if (mode === 'survival' && B.every((x) => x.lives <= 0)) end();
  }
  function end() {
    if (over) return; over = true; A.music.stop(.8); ctx.hud.timer(null);
    ctx.hud.banner(mode === 'survival' && lives() <= 0 ? 'Overwhelmed' : 'Well fought!', { ms: 1500 });
    const ranking = B.map((b) => ({ p: b.p, score: b.score, line: mode === 'reflect' ? `${b.dronesHit} drones downed · ${b.blocks} blocks` : `${b.blocks} blocks · best chain ${b.bestCombo}${mode === 'survival' ? ` · wave ${wave}` : ''}`, best: ctx.best(b.p, b.score) })).sort((a, b) => b.score - a.score);
    ctx.finish({ ranking });
  }

  return {
    update(dt) {
      const t = ctx.time;
      // blades follow the phones
      for (const b of B) {
        // the blade is the phone: it points where the top of the phone points (sword grip).
        // If the phone is held like a remote (top aimed at the TV) the tip follows your aim instead.
        const f = b.p.m.f, fv = V(f[0], f[1], f[2]).normalize();
        const [sx, sy] = b.p.m.screen(false);
        const tipAt = V(b.hilt.x * .4 + clamp((sx - .5) * 2, -1.15, 1.15) * 1.5, 1.5 + clamp((.5 - sy) * 2, -1, 1.15) * .95, b.hilt.z - 1.05);
        const aimDir = tipAt.sub(b.hilt).normalize();
        const w = clamp((-fv.z - .6) / .25, 0, 1);
        const want = fv.multiplyScalar(1 - w).add(aimDir.multiplyScalar(w)).normalize();
        if (want.y < -.25) { want.y = -.25; want.normalize(); }
        b.dir.lerp(want, 1 - Math.exp(-dt * 30)).normalize();
        b.g.quaternion.setFromUnitVectors(V(0, 1, 0), b.dir);
        b.base.copy(b.hilt).add(b.dir.clone().multiplyScalar(.1)); b.tip.copy(b.hilt).add(b.dir.clone().multiplyScalar(1.45));
        b.speed = b.p.m.rot;
        b.hist.unshift([b.base.clone(), b.tip.clone()]); if (b.hist.length > b.N) b.hist.pop();
        const pos = b.trail.geometry.attributes.position.array, col = b.trail.geometry.attributes.color.array;
        const glowK = clamp((b.speed - 150) / 500, 0, 1);
        for (let k = 0; k < b.N; k++) { const h = b.hist[Math.min(k, b.hist.length - 1)]; const a = (1 - k / b.N) * glowK; pos.set([h[0].x, h[0].y, h[0].z, h[1].x, h[1].y, h[1].z], k * 6); col.set([b.col.r * a * .3, b.col.g * a * .3, b.col.b * a * .3, b.col.r * a, b.col.g * a, b.col.b * a], k * 6); }
        b.trail.geometry.attributes.position.needsUpdate = true; b.trail.geometry.attributes.color.needsUpdate = true;
      }
      if (started && !over) {
        if (mode === 'blitz') { time -= dt; ctx.hud.timer(time); if (time <= 0) end(); }
        spawnT -= dt; if (toSpawn > 0 && spawnT <= 0) { makeDrone(); toSpawn--; spawnT = 1.2; }
        if (toSpawn === 0 && drones.every((d) => !d.alive) && mode !== 'blitz') nextWave();
        if (mode === 'blitz' && drones.filter((d) => d.alive).length < 2 + B.length) makeDrone();
        for (const d of drones) {
          if (!d.alive) continue;
          d.t += dt; d.g.position.set(d.x + Math.sin(d.t * .7) * 1.6, d.y + Math.sin(d.t * 1.3) * .3, d.z); d.ring.rotation.z += dt * 2;
          d.g.lookAt(camera.position);
          d.cool -= dt;
          if (d.cool < .75 && d.cool > 0) {
            d.charge.scale.setScalar(.2 + (.75 - d.cool) * 1.5);
            // a thin laser shows where the shot will land, so you can get your blade there in time
            if (!d.aim) { const b = d.target; d.aim = b.hilt.clone().add(V(rand(-.75, .75), rand(.25, 1.35), 0)); d.aim.z = b.hilt.z - .25; }
            const pa = d.line.geometry.attributes.position; const from = d.g.position;
            pa.setXYZ(0, from.x, from.y, from.z + .6); pa.setXYZ(1, d.aim.x, d.aim.y, d.aim.z); pa.needsUpdate = true;
            d.line.material.opacity = .25 + (.75 - d.cool) * .8;
          }
          if (d.leaving) { d.leaving += dt; d.y += dt * 3; d.z -= dt * 8; if (d.leaving > 2) { d.alive = false; scene.remove(d.g); scene.remove(d.line); } continue; }
          if (d.cool <= 0) { fire(d); if (++d.shots >= 3 + wave && mode !== 'blitz') { d.leaving = .001; d.line.material.opacity = 0; } d.cool = rand(1.6, 3) / D / (1 + wave * .08); d.charge.scale.setScalar(.1); }
          // in reflect mode, drones take turns being the target for variety
          if (Math.random() < dt * .1) d.target = pick(B);
        }
        if (mode !== 'reflect' && mode !== 'blitz' && wave >= 3 && Math.random() < dt * .05) { /* drones circle in */ }
      }
      for (const bo of bolts) {
        if (!bo.alive) continue; bo.age += dt;
        const prev = bo.m.position.clone(); bo.m.position.addScaledVector(bo.vel, dt);
        if (bo.reflected) {
          for (const d of drones) if (d.alive && d.g.position.distanceTo(bo.m.position) < .95) {
            d.alive = false; bo.alive = false; scene.remove(d.g); scene.remove(d.line); scene.remove(bo.m);
            const o = bo.owner; o.dronesHit++; o.score += 400; ctx.hud.score(o.p, o.score); A.sfx('boom'); st.shake(.15);
            st.particles.burst(d.g.position, { n: 60, colors: [0xffb000, 0xe4007c, 0xffffff], speed: 9, life: .9 }); ctx.buzz(o.p, 90);
          }
          if (bo.m.position.z < -30 || bo.age > 4) { bo.alive = false; scene.remove(bo.m); }
          continue;
        }
        // blade contact: check the swept segment against the blade
        let hitBlade = null, tt = 0;
        for (const b of B) { for (const s of [0, .5, 1]) { const q = prev.clone().lerp(bo.m.position, s); const [d, t2] = segDist(q, b.base, b.tip); if (d < (bo.orb ? .34 : .28) * (ctx.diff === 'easy' ? 1.25 : 1)) { hitBlade = b; tt = t2; break; } } if (hitBlade) break; }
        if (hitBlade) { const r = blocked(bo, hitBlade, tt); if (r === true) { bo.alive = false; scene.remove(bo.m); continue; } if (r === 'keep') continue; }
        if (bo.m.position.z > bo.b.hilt.z + .35) { bo.alive = false; scene.remove(bo.m); hurt(bo.b); }
      }
      st.render(dt);
    },
    onCal() {},
    destroy() {},
  };
}
