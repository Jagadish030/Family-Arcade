/* Blade Storm: drones fire at your zone and a ring shows where and when each shot lands. Point your blade there.
   Move it in just before the shot lands for a Perfect Parry; swing hard and the bolt flies back at the drones.
   Drones: scout, twin (two shots), sniper (fast), heavy (purple orbs that need a hard swing). Boss every 4th wave.
   Survival (3 lives) · Reflect (drones only fall to their own bolts) · Blitz (60 s). 1 to 4 players side by side. */
import { THREE, glowSprite, printLamp } from '../tv/stage3d.js';
import { V, mat, mesh, still, finish, glowOf, ribbon, stars, weather, grainTex, windowTex } from '../tv/kit.js';
import { rand, clamp, pick } from '../core/util.js';

const KIND = { scout: { r: .42, hp: 1, gap: 2.4, col: 0x55688c, pts: 300 }, twin: { r: .5, hp: 1, gap: 3, col: 0x8a5a2c, pts: 400 }, sniper: { r: .38, hp: 1, gap: 3.4, col: 0x2f7d6b, pts: 500 }, heavy: { r: .68, hp: 2, gap: 3.6, col: 0x5b4a86, pts: 600 }, boss: { r: 1.7, hp: 9, gap: 1.5, col: 0x7d2230, pts: 2500 } };
const PLANE = -1.1, UP = V(0, 1, 0);

export default async function create(ctx) {
  const ps = ctx.players, n = ps.length, A = ctx.audio, D = ctx.D, mode = ctx.mode, place = ctx.place;
  const st = ctx.stage3d({ fov: 54, bg: [0x140d1c, 0x0a1430, 0x0b2038][place], fogNear: 14, fogFar: 62, hdr: 'night', shadows: 9 }), { scene, camera } = st;
  camera.position.set(0, 1.75, 2.7); camera.lookAt(0, 1.45, -8); st.recOn = true; const tick = buildPlace(st, place); const key = new THREE.PointLight(0xfff0dc, 60, 26); key.position.set(0, 6, -5); scene.add(key);
  const zw = [2.7, 2, 1.55, 1.25][n - 1], mid = (i) => (i - (n - 1) / 2) * zw * 1.16;

  /* ---------- blades ---------- */
  const B = ps.map((p, i) => {
    const c = glowOf(p), hilt = V(mid(i), .5, -.55), g = new THREE.Group(); g.position.copy(hilt); scene.add(g);
    mesh(new THREE.CylinderGeometry(.045, .055, .36, 16), finish(p), 0, -.12, 0, g); mesh(new THREE.TorusGeometry(.07, .022, 8, 24), mat(0xd9dee8, .2, 1), 0, .07, 0, g).rotation.x = Math.PI / 2;
    mesh(new THREE.CapsuleGeometry(.02, 1.45, 4, 10), new THREE.MeshBasicMaterial({ color: 0xffffff }), 0, .86, 0, g, false);
    for (const [r, o] of [[.045, .6], [.1, .22]]) mesh(new THREE.CapsuleGeometry(r, 1.48, 4, 12), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false }), 0, .86, 0, g, false);
    const pool = glowSprite(c, 2.2, .16); pool.position.y = .9; g.add(pool);
    return { p, i, x: mid(i), hilt, g, c, dir: V(0, 1, 0), tip: V(), base: V(), trail: ribbon(scene, c, 12), score: 0, blocks: 0, perfect: 0, combo: 0, bestCombo: 0, lives: mode === 'survival' ? 3 + (p.help || 0) : 99, kills: 0, swingT: 0, warned: 0 };
  });
  ctx.hud.players(ps, { digits: 5 });
  ctx.layout(null, { kind: 'buttons', hint: 'Point the blade at the ring', buttons: [], touch: { mode: 'slash', label: 'Your finger is the blade', hint: 'Drag the blade onto the ring. Swipe fast to send the shot back.' } });

  /* ---------- drones ---------- */
  const drones = [], bolts = [], ringGeo = new THREE.RingGeometry(.88, 1, 40), dotGeo = new THREE.CircleGeometry(.05, 16);
  const laserMat = new THREE.LineBasicMaterial({ color: 0xff4a5c, transparent: true, opacity: .35, blending: THREE.AdditiveBlending, depthWrite: false });
  function makeDrone(kind) {
    const K = KIND[kind], g = new THREE.Group(), hull = mat(new THREE.Color(K.col).lerp(new THREE.Color(0xffffff), .28), .34, .35), dark = mat(0x3a4152, .45, .5), r = K.r, spin = new THREE.Group(); g.add(spin);
    mesh(new THREE.IcosahedronGeometry(r, 2), hull, 0, 0, 0, g).scale.set(1, .82, 1);
    mesh(new THREE.SphereGeometry(r * .62, 20, 14), mat(0x05070c, .08, .5), 0, 0, r * .5, g); const eye = mesh(new THREE.SphereGeometry(r * .26, 16, 12), new THREE.MeshBasicMaterial({ color: 0xff3b4c }), 0, 0, r * 1.02, g, false);
    const arms = kind === 'boss' ? 6 : kind === 'heavy' ? 4 : kind === 'twin' ? 2 : 3;
    for (let k = 0; k < arms; k++) { const a = k / arms * 6.283, h = new THREE.Group(); h.rotation.z = a; spin.add(h); mesh(new THREE.BoxGeometry(r * .16, r * 1.1, r * .3), dark, 0, r * 1.15, 0, h); mesh(new THREE.CylinderGeometry(r * .3, r * .3, r * .14, 20), hull, 0, r * 1.75, 0, h).rotation.x = Math.PI / 2; mesh(new THREE.CircleGeometry(r * .2, 20), new THREE.MeshBasicMaterial({ color: 0x7fd0ff }), 0, r * 1.75, r * .08, h, false); }
    const charge = glowSprite(0xff4a5c, .1, 1); charge.position.z = r * 1.2; g.add(charge); const z = kind === 'boss' ? -13 : rand(-9, -14);
    const d = { kind, K, g, spin, eye, charge, hp: kind === 'boss' ? 6 + n * 3 : K.hp, x: kind === 'boss' ? 0 : rand(-4, 4), y: kind === 'boss' ? 3.4 : rand(1.8, 4.2), z, t: rand(0, 9), cool: rand(1, 2), alive: true, in: 1, shots: 0, who: Math.floor(rand(0, n)) }; d.max = d.hp;
    g.position.set(d.x, 14, z); scene.add(g); drones.push(d); if (kind === 'boss') { A.sfx('boss'); ctx.hud.banner('Boss!', { sub: 'Every bolt you block flies back at it', ms: 1700, tone: 'bad' }); ctx.buzz(null, 'rumble'); } return d;
  }
  function pickZone(d) { const live = B.filter((b) => b.lives > 0); d.who = (d.who + 1) % Math.max(1, live.length); return live[d.who] || B[0]; }
  function fire(d, delay = 0) {
    const b = pickZone(d), orb = d.kind === 'heavy' || (d.kind === 'boss' && Math.random() < .25), e = ctx.ease(b.p), fly = (orb ? 1.7 : d.kind === 'sniper' ? 1.05 : 1.35) / D * (e > 1 ? 1.15 : 1) + delay;
    const to = V(b.x + rand(-.5, .5) * zw, rand(.95, 2.15), PLANE), from = d.g.position.clone().add(V(0, 0, d.K.r)), col = orb ? 0xff9a1f : 0xff3b4c;
    const m = new THREE.Group(); if (orb) mesh(new THREE.SphereGeometry(.13, 16, 12), new THREE.MeshBasicMaterial({ color: 0xe6d0ff }), 0, 0, 0, m, false); else { const s = mesh(new THREE.CapsuleGeometry(.035, .5, 4, 8), new THREE.MeshBasicMaterial({ color: 0xffd6d9 }), 0, 0, 0, m, false); s.rotation.x = Math.PI / 2; } m.add(glowSprite(col, orb ? 1.1 : .8, .9)); m.position.copy(from); m.lookAt(to); scene.add(m);
    const ring = still(mesh(ringGeo, new THREE.MeshBasicMaterial({ color: orb ? 0xd3a8ff : 0xffffff, transparent: true, opacity: 0, depthTest: false, side: THREE.DoubleSide }), to.x, to.y, to.z, scene, false)), dot = still(mesh(dotGeo, new THREE.MeshBasicMaterial({ color: b.c, transparent: true, opacity: .95, depthTest: false }), to.x, to.y, to.z, scene, false)); ring.renderOrder = dot.renderOrder = 6;
    const laser = still(new THREE.Line(new THREE.BufferGeometry().setFromPoints([from, to]), laserMat)); scene.add(laser);
    bolts.push({ m, ring, dot, laser, from, to, b, d, orb, col, t: -delay, fly: fly - delay, cover: 0, back: false }); A.sfx('zap', { pitch: orb ? .55 : d.kind === 'sniper' ? 1.5 : rand(.9, 1.1), vol: .5 });
  }
  const drop = (bo) => { scene.remove(bo.m, bo.ring, bo.dot, bo.laser); bo.laser.geometry.dispose(); bo.dead = true; };

  /* ---------- flow ---------- */
  let live = false, over = false, wave = 0, time = 60, todo = [], spawnT = 0, busy = false;
  (async () => { ctx.hud.banner({ reflect: 'Reflect', blitz: 'Blitz', survival: 'Survival' }[mode], { sub: 'Point the blade at the ring before it closes', ms: 2400, center: true }); await ctx.wait(2.6); await ctx.hud.countdown(3); live = true; A.music.play('action'); next(); })();
  let lim = 150; // Reflect always ends, even when the drones are not beaten
  function next() {
    wave++; if (mode !== 'blitz' && wave % 4 === 0) { todo = ['boss']; spawnT = .4; return; }
    const pool = ['scout', 'scout', wave > 1 ? 'twin' : 'scout', wave > 2 ? 'sniper' : 'scout', wave > 2 ? 'heavy' : 'twin']; todo = Array.from({ length: Math.min(7, 1 + Math.ceil(wave * .7) + Math.ceil(n / 2)) }, () => pick(pool)); if (wave === 2) todo[0] = 'twin'; if (wave === 3) todo[0] = 'heavy'; spawnT = .3;
    if (wave > 1) { ctx.hud.banner(`Wave ${wave}`, { sub: wave === 3 ? 'Big orange orbs: swing hard to break them' : '', ms: 1100 }); A.sfx('bell', { vol: .5 }); }
  }
  /** distance from a point on the block plane to a blade's edge */
  function gap(b, q) { const dx = b.tip.x - b.base.x, dy = b.tip.y - b.base.y, l = dx * dx + dy * dy, t = clamp(((q.x - b.base.x) * dx + (q.y - b.base.y) * dy) / l, 0, 1); return Math.hypot(b.base.x + dx * t - q.x, b.base.y + dy * t - q.y); }
  function pop(q, text, o) { const [x, y] = st.project(q); ctx.pop(x, y, text, o); }
  function block(bo) {
    const b = bo.b, hard = ctx.time - b.swingT < .32 || b.p.m.rot > 300 / ctx.ease(b.p), perfect = bo.cover < .2 * ctx.ease(b.p);
    if (bo.orb && !hard && !perfect) { ctx.tell(b.p, 'Orbs need a hard swing!', 'bad'); return false; }
    b.blocks++; b.combo++; b.bestCombo = Math.max(b.bestCombo, b.combo); const k = 1 + Math.min(4, Math.floor(b.combo / 8)) * .5, pts = Math.round((bo.orb ? 250 : perfect ? 250 : 100) * k); b.score += pts; ctx.hud.score(b.p, b.score);
    ctx.hud.status(b.p, b.combo > 4 ? `chain ${b.combo}` : '', 'good'); st.particles.burst(bo.to, { n: perfect ? 40 : 18, colors: [bo.col, 0xffffff, b.c.getHex()], speed: perfect ? 6 : 3.5, life: .5, gravity: -4 });
    if (perfect) { b.perfect++; const q = st.project(bo.to); A.sfx('parry'); ctx.perfect(b.p, 'Perfect parry', q[0], q[1]); } else { A.sfx('block', { pitch: 1 + Math.min(.5, b.combo * .02) }); ctx.buzz(b.p, hard ? 'hit' : 'tap'); pop(bo.to, `+${pts}`, { size: .8, color: '#fff' }); }
    const foe = drones.filter((d) => d.alive && d.in <= 0).sort((a, c) => a.g.position.distanceTo(bo.to) - c.g.position.distanceTo(bo.to)), boss = foe.find((d) => d.kind === 'boss');
    if ((hard || perfect || boss) && foe.length) { bo.back = true; bo.aim = boss || foe[0]; bo.t = 0; bo.from = bo.to.clone(); bo.dmg = perfect ? 2 : 1; scene.remove(bo.ring, bo.dot, bo.laser); bo.m.children[1].material.color.copy(b.c); return 'back'; } return true;
  }
  function hurt(b, bo) {
    b.combo = 0; A.sfx('hit'); st.shake(.25); ctx.hud.flash('#ff3355', .22); ctx.buzz(b.p, 'bad'); st.particles.burst(bo.to, { n: 20, colors: [0xff3b4c, 0xffa090], speed: 4 });
    if (mode === 'survival') { b.lives--; ctx.hud.status(b.p, b.lives > 0 ? `${b.lives} ${b.lives === 1 ? 'life' : 'lives'}` : 'Down', 'bad'); if (b.lives <= 0) { ctx.hud.out(b.p); b.g.visible = false; b.trail.visible = false; ctx.tell(b.p, 'You are down', 'bad', 9000); if (B.every((x) => x.lives <= 0)) end('Overwhelmed'); } else ctx.tell(b.p, `Hit! ${b.lives} left`, 'bad'); }
    else { b.score = Math.max(0, b.score - 50); ctx.hud.score(b.p, b.score); ctx.hud.status(b.p, '', ''); ctx.tell(b.p, 'Too late: move in sooner', 'bad'); }
  }
  async function strike(bo) {
    const d = bo.aim, o = bo.b; drop(bo); if (!d.alive) return; d.hp -= bo.dmg; d.flash = .18; A.sfx('hit', { pitch: 1.4 }); st.particles.burst(d.g.position, { n: 20, colors: [0xffc46b, 0xffffff], speed: 5, life: .5 }); if (d.kind === 'boss') ctx.hud.boss('Boss', d.hp / d.max);
    if (d.hp > 0) return; d.alive = false; o.kills++; o.score += d.K.pts; ctx.hud.score(o.p, o.score); pop(d.g.position, `+${d.K.pts}`); A.sfx('boom'); st.shake(d.kind === 'boss' ? .6 : .15); ctx.buzz(o.p, 'big'); st.particles.burst(d.g.position, { n: d.kind === 'boss' ? 160 : 60, colors: [0xffc46b, 0xff6a3a, 0xffffff], speed: d.kind === 'boss' ? 12 : 8, life: 1 });
    if (d.kind === 'boss') { ctx.hud.boss(null); for (const b of B) if (b.lives > 0) { b.score += 500; ctx.hud.score(b.p, b.score); if (mode === 'survival' && b.lives < 5) { b.lives++; ctx.hud.status(b.p, `${b.lives} lives`, 'good'); } } for (const x of bolts) if (!x.back) drop(x); busy = true; ctx.hud.banner('Boss down!', { sub: `${o.p.name} landed the last bolt`, ms: 1800, tone: 'good' }); A.sfx('cheer'); const bp = d.g.position.clone(); await ctx.wait(.5); await st.replay({ seconds: 1.8, speed: .4, camera: (c, k) => { c.position.set(-5 + k * 4, 3.4, -5.5); c.lookAt(bp); } }); busy = false; }
    scene.remove(d.g);
  }
  function end(text) {
    if (over) return; over = true; A.music.stop(.8); ctx.hud.timer(null); ctx.hud.boss(null); ctx.hud.banner(text, { ms: 1500 });
    ctx.finish({ ranking: B.map((b) => ({ p: b.p, score: b.score, line: `${b.blocks} blocks · ${b.perfect} perfect · ${b.kills} drones`, best: ctx.best(b.p, b.score) })).sort((a, b) => b.score - a.score) });
  }

  return {
    update(dt) {
      if (st.replaying) { st.render(dt); return; } tick(dt);
      const q = new THREE.Quaternion();
      for (const b of B) {
        const tg = bolts.filter((x) => x.b === b && !x.back && x.t > 0).map((x) => ({ x: .5 + (x.to.x - b.x) / zw / 1.25, y: .5 - (x.to.y - 1.55) / 1.9, r: .16 })), [ux, uy] = ctx.aim(b.p, tg);
        const want = V(b.x + (ux - .5) * zw * 1.25, 1.55 + (.5 - uy) * 1.9, PLANE); want.sub(b.hilt); if (want.y < .15) want.y = .15; want.normalize(); b.dir.lerp(want, 1 - Math.exp(-dt * 42)).normalize(); b.g.quaternion.copy(q.setFromUnitVectors(UP, b.dir));
        b.base.copy(b.hilt).addScaledVector(b.dir, .15); b.tip.copy(b.hilt).addScaledVector(b.dir, 1.75); b.trail.push(b.base, b.tip, clamp((b.p.m.rot - 90) / 260, 0, 1));
      }
      if (live && !over && !busy) {
        if (mode === 'blitz') { time -= dt; ctx.hud.timer(time); ctx.heat(1 - time / 75); if (time <= 0) return end('Time!'); while (drones.filter((d) => d.alive).length < 2 + n) makeDrone(pick(['scout', 'scout', 'twin', 'sniper', time < 40 ? 'heavy' : 'twin'])); }
        else { if (mode === 'reflect') { lim -= dt; if (lim < 30) ctx.hud.timer(Math.max(0, lim)); if (lim <= 0) return end('Time!'); } spawnT -= dt; if (todo.length && spawnT <= 0) { makeDrone(todo.shift()); spawnT = 1; } if (!todo.length && drones.every((d) => !d.alive)) next(); ctx.heat(wave % 4 === 0 ? 1 : .3 + wave * .1); }
        for (const d of drones) {
          if (!d.alive) continue; d.t += dt; d.in = Math.max(0, d.in - dt * 1.1); d.flash = Math.max(0, (d.flash || 0) - dt); const e = d.in * d.in, w = d.kind === 'boss' ? 2.6 : 1.4;
          d.g.position.set(d.x + Math.sin(d.t * .6) * w, d.y + Math.sin(d.t * 1.3) * .25 + e * 10, d.z); d.g.lookAt(camera.position); d.spin.rotation.z += dt * (d.kind === 'boss' ? .8 : 2.2); d.eye.scale.setScalar(d.flash ? 1.8 : 1); if (d.in > 0) continue;
          d.cool -= dt; d.charge.scale.setScalar(d.cool < .6 ? (.6 - d.cool) * 2.4 * d.K.r + .1 : .1);
          if (d.cool <= 0) { fire(d); if (d.kind === 'twin') fire(d, .42); if (d.kind === 'boss') for (let k = 1; k < 1 + Math.ceil(n / 2) + (d.hp < d.max / 2 ? 1 : 0); k++) fire(d, k * .45); d.cool = d.K.gap * rand(.8, 1.2) / D / (1 + wave * .04) * (n > 2 ? .85 : 1); d.shots++; if (mode === 'survival' && d.kind !== 'boss' && d.shots > 3) { d.alive = false; d.flee = 1; } }
        }
      }
      for (let i = drones.length - 1; i >= 0; i--) { const d = drones[i]; if (d.flee) { d.g.position.y += dt * 9; d.g.position.z -= dt * 6; if (d.g.position.y > 16) { scene.remove(d.g); drones.splice(i, 1); } } else if (!d.alive) drones.splice(i, 1); }
      for (const bo of bolts) {
        if (bo.dead) continue; bo.t += dt;
        if (bo.back) { const k = Math.min(1, bo.t / .42); bo.m.position.lerpVectors(bo.from, bo.aim.g.position, k); if (k >= 1) strike(bo); continue; }
        if (bo.t < 0) { bo.m.visible = false; continue; } bo.m.visible = true; const k = bo.t / bo.fly; bo.m.position.lerpVectors(bo.from, bo.to, Math.min(1, k));
        bo.ring.material.opacity = Math.min(1, k * 2.5); bo.ring.scale.setScalar(.16 + (1 - Math.min(1, k)) * .62); const reach = .27 * ctx.ease(bo.b.p), on = bo.b.lives > 0 && gap(bo.b, bo.to) < reach; bo.ring.material.color.setHex(on ? 0x5dffb0 : bo.orb ? 0xd3a8ff : 0xffffff); bo.cover = on ? bo.cover + dt : 0;
        if (k > .55 && !bo.told && bo.orb) { bo.told = true; ctx.tell(bo.b.p, 'Swing hard!', 'now', 900); }
        if (k >= 1) { if (on) { const r = block(bo); if (r === 'back') continue; if (r) { drop(bo); continue; } } if (k > 1.05 || !on) { const b = bo.b; drop(bo); if (live && !over && b.lives > 0) hurt(b, bo); } }
      }
      for (let i = bolts.length - 1; i >= 0; i--) if (bolts[i].dead) bolts.splice(i, 1);
      st.render(dt);
    },
    onEvent(p, ev) { if (ev.e === 'swing') { const b = B.find((x) => x.p === p); if (b) { b.swingT = ctx.time; A.sfx('whoosh', { pitch: 1.3, vol: .45 }); } } },
    destroy() {},
  };
}

function buildPlace(st, place) {
  const s = st.scene, ticks = [], grp = still(new THREE.Group()); s.add(grp); st.sun.position.set(-5, 11, 6); st.sun.target.position.set(0, 0, -4);
  if (place === 0) { // temple: worn stone hall, columns and fire bowls
    const stone = new THREE.MeshStandardMaterial({ map: grainTex('#8c7d6b', '#4b3f33', '#c2b299', [5, 26]), roughness: .85 }), pillar = new THREE.MeshStandardMaterial({ map: grainTex('#a18e76', '#58493a', '#d2c0a2', [2, 3]), roughness: .8 });
    mesh(new THREE.BoxGeometry(9, .4, 46), stone, 0, -.2, -18, grp); for (let i = 0; i < 7; i++) for (const x of [-5.2, 5.2]) { const z = -3 - i * 5.6; mesh(new THREE.CylinderGeometry(.55, .62, 7, 20), pillar, x, 3.5, z, grp); mesh(new THREE.BoxGeometry(1.6, .5, 1.6), pillar, x, .25, z, grp); mesh(new THREE.BoxGeometry(1.5, .5, 1.5), pillar, x, 7, z, grp); if (i % 2 === 0) { mesh(new THREE.CylinderGeometry(.5, .22, .5, 16), mat(0x6b4c2c, .5, .4), x * .82, 1.15, z, grp); mesh(new THREE.CylinderGeometry(.06, .1, 1, 8), mat(0x6b4c2c, .5, .4), x * .82, .5, z, grp); const f = printLamp(0xff9a3a, 1.7); f.position.set(x * .82, 1.65, z); grp.add(f); const fl = rand(0, 9); ticks.push((dt, t) => f.scale.setScalar(2.4 + Math.sin(t * 11 + fl) * .3)); } }
    for (let i = 0; i < 4; i++) mesh(new THREE.BoxGeometry(13, .8, 1), pillar, 0, 7.6, -3 - i * 11.2, grp); const w = weather(st, 'embers', 140, 22); ticks.push((dt) => w.tick(dt)); const pl = new THREE.PointLight(0xff9a4a, 30, 18); pl.position.set(0, 3.5, -4); s.add(pl); stars(st, 500);
  } else if (place === 1) { // skyport: a landing deck above a lit city
    mesh(new THREE.BoxGeometry(10, .4, 46), new THREE.MeshStandardMaterial({ map: grainTex('#3a4254', '#20252f', '#5c6880', [6, 28]), roughness: .35, metalness: .7 }), 0, -.2, -18, grp); const lit = new THREE.MeshBasicMaterial({ color: 0x4cc9ff }), warm = new THREE.MeshBasicMaterial({ color: 0xffb84d });
    for (const x of [-4.8, 4.8]) mesh(new THREE.BoxGeometry(.12, .1, 46), lit, x, .06, -18, grp, false); for (let i = 0; i < 9; i++) mesh(new THREE.BoxGeometry(1.6, .02, .16), warm, 0, .02, -2 - i * 4, grp, false);
    const win = windowTex(.35, [2, 4]), bm = new THREE.MeshStandardMaterial({ color: 0x1a2438, emissiveMap: win, emissive: 0xffd9a0, emissiveIntensity: .9, roughness: .5 }); for (let i = 0; i < 46; i++) { const h = rand(8, 30), a = rand(-1.25, 1.25), r = rand(30, 58); mesh(new THREE.BoxGeometry(rand(3, 6), h, rand(3, 6)), bm, Math.sin(a) * r, h / 2 - 12, -Math.cos(a) * r, grp, false); }
    const cars = Array.from({ length: 14 }, (_, i) => { const l = printLamp(i % 2 ? 0xff5a4e : 0xcfe6ff, .7); l.position.set(rand(-30, 30), rand(3, 10), rand(-24, -36)); grp.add(l); return l; }); ticks.push((dt) => cars.forEach((c, i) => { c.position.x += (i % 2 ? 6 : -6) * dt; if (Math.abs(c.position.x) > 32) c.position.x *= -1; })); stars(st, 300);
  } else { // ice cave
    const ice = new THREE.MeshPhysicalMaterial({ color: 0x8fd3f2, roughness: .12, metalness: .05, clearcoat: 1, emissive: 0x0f4a78, emissiveIntensity: .5 }); mesh(new THREE.BoxGeometry(11, .4, 46), new THREE.MeshStandardMaterial({ map: grainTex('#a9d6ea', '#6aa7c8', '#eefaff', [4, 18]), roughness: .16, metalness: .2 }), 0, -.2, -18, grp);
    for (let i = 0; i < 60; i++) { const s2 = i % 2 ? 1 : -1, h = rand(1.2, 5.5), top = i % 5 === 0, m = mesh(new THREE.ConeGeometry(rand(.3, 1.1), h, 6), ice, s2 * rand(4.8, 8.5), top ? 8.5 - h / 2 : h / 2 - .2, rand(1, -34), grp); m.rotation.set(top ? Math.PI : rand(-.15, .15), rand(0, 3), rand(-.2, .2)); } const w = weather(st, 'snow', 260, 24); ticks.push((dt) => w.tick(dt)); const pl = new THREE.PointLight(0x6fd0ff, 26, 22); pl.position.set(0, 4, -6); s.add(pl);
  }
  let t = 0; return (dt) => { t += dt; for (const f of ticks) f(dt, t); };
}
