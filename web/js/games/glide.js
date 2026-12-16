/* Sky Glide (3D): fly a glider over the islands. Wheel grip: turn the phone to bank, tilt the top away
   to dive and toward you to climb, hold BOOST for speed. Players take turns, one flight each.
   Ring Run (rings add time) · Star Hunt (90 s of stars) · Canyon (one crash ends the run). */
import { THREE, INK, inkMat, flatMat, glowSprite, glowTexture, outline, printLamp, paintMat, loadModel } from '../tv/stage3d.js';
import { rand, clamp, seeded } from '../core/util.js';

export default async function create(ctx) {
  const ps = ctx.players, A = ctx.audio, D = ctx.D, mode = ctx.mode;
  const st = ctx.stage3d({ fov: 62, bg: 0x6fb8e8, fogNear: 60, fogFar: 420, far: 900, hdr: 'day', hdrBackground: true });
  const { scene, camera } = st;
  const R = seeded(mode === 'canyon' ? 77 : 31);
  const ringMat = (c) => inkMat(c, { metalness: .85, roughness: .22, emissive: c, emissiveIntensity: .28 }); // polished, softly lit hoops

  /* ---------- sea, islands, clouds ---------- */
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000), new THREE.MeshStandardMaterial({ color: 0x0d4a78, roughness: .12, metalness: .25, envMapIntensity: 1.4 })); sea.rotation.x = -Math.PI / 2; scene.add(sea);
  const islands = [];
  const addIsland = (x, z, r, h) => {
    const g = new THREE.Group(); g.position.set(x, 0, z);
    const sand = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.08, r * 1.2, 1.4, 24), inkMat(0xd8c08e, { roughness: .95 })); sand.position.y = .3; g.add(sand);
    // natural hill: a jittered icosphere, flat-shaded like weathered rock and grass
    const hg = new THREE.IcosahedronGeometry(1, 2); const hp = hg.attributes.position;
    for (let k = 0; k < hp.count; k++) { const y = hp.getY(k); const j = .82 + R() * .3; hp.setXYZ(k, hp.getX(k) * j, Math.max(0, y) * j, hp.getZ(k) * j); }
    hg.computeVertexNormals();
    const hill = new THREE.Mesh(hg, inkMat(0x3f6b37, { roughness: .9, flatShading: true })); hill.scale.set(r, h, r); hill.position.y = .7; g.add(hill);
    for (let k = 0; k < 5; k++) { const a = R() * 6.28, d = r * .8; const t = new THREE.Mesh(new THREE.ConeGeometry(1.8, 6.5, 7), inkMat(0x1f4a2a, { roughness: .85 })); t.position.set(Math.cos(a) * d, 3.6, Math.sin(a) * d); g.add(t); }
    scene.add(g); islands.push({ x, z, r, h: h + .8 });
  };
  const clouds = [];
  const cloudMat = new THREE.SpriteMaterial({ map: glowTexture(), color: 0xffffff, transparent: true, opacity: .55, depthWrite: false, fog: true });
  for (let i = 0; i < 40; i++) { const c = new THREE.Group(); for (let k = 0; k < 6; k++) { const s = new THREE.Sprite(cloudMat); s.scale.set(rand(26, 44), rand(14, 22), 1); s.position.set(k * 9 - 22, rand(-3, 3), rand(-4, 4)); c.add(s); } c.position.set(rand(-500, 500), rand(55, 90), rand(-900, 200)); scene.add(c); clouds.push(c); }

  /* ---------- course ---------- */
  const path = []; // points the rings/canyon follow, going toward -z
  { let x = 0, y = 24, z = -40, yaw = 0; for (let i = 0; i < 160; i++) { if (i > 2) yaw += (R() - .5) * (mode === 'canyon' ? .5 : .7); yaw = clamp(yaw, -1.1, 1.1); x += Math.sin(yaw) * 55; z -= Math.cos(yaw) * 55; y = clamp(y + (R() - .5) * 14, 12, 45); path.push(new THREE.Vector3(x, y, z)); } }
  const rings = [], stars = [], walls = [];
  if (mode === 'rings') {
    path.forEach((p, i) => { if (i % 2) return; const ring = new THREE.Mesh(new THREE.TorusGeometry(5.5 - Math.min(2, i * .02) / D, .55, 8, 28), ringMat(INK.gold)); ring.position.copy(p); const nx = path[Math.min(i + 1, path.length - 1)]; ring.lookAt(nx); scene.add(ring); outline(ring, 1.04); rings.push({ m: ring, p: p.clone(), n: nx.clone().sub(p).normalize(), r: ring.geometry.parameters.radius * 1.25, passed: false, missed: false }); });
    for (let i = 0; i < 26; i++) { const p = path[i * 6 + 3]; if (p) addIsland(p.x + rand(-70, 70), p.z + rand(-40, 40), rand(18, 34), rand(14, 26)); }
  } else if (mode === 'stars') {
    for (let i = 0; i < 18; i++) addIsland(rand(-380, 380), rand(-760, 60), rand(18, 40), rand(14, 32));
    for (let i = 0; i < 70; i++) { const gold = R() < .12; const s = printLamp(gold ? 0xffb000 : 0xf4e9d4, gold ? 5 : 3.6, true); const core = new THREE.Mesh(new THREE.OctahedronGeometry(gold ? 1.8 : 1.3), inkMat(gold ? INK.gold : INK.paper)); s.position.set(rand(-380, 380), rand(8, 55), rand(-760, 60)); scene.add(s); stars.push({ m: s, core, gold, taken: false }); }
  } else {
    // canyon: walls follow the path
    const wm = inkMat(0xc8693a), wm2 = inkMat(0x9a4a25);
    for (let i = 0; i < path.length - 1; i++) {
      const a = path[i], b = path[i + 1], dir = b.clone().sub(a); const len = dir.length(); dir.normalize(); const side = new THREE.Vector3(-dir.z, 0, dir.x);
      const hw = 22 / Math.sqrt(D);
      for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.BoxGeometry(14, 90, len + 8), s > 0 ? wm : wm2); const mid = a.clone().add(b).multiplyScalar(.5); w.position.set(mid.x + side.x * s * (hw + 7), 40, mid.z + side.z * s * (hw + 7)); w.rotation.y = Math.atan2(dir.x, dir.z); scene.add(w); }
      walls.push({ a, b, dir, side, hw, len });
      if (i % 3 === 0) { const ring = new THREE.Mesh(new THREE.TorusGeometry(6, .5, 8, 24), ringMat(INK.gold)); ring.position.copy(a); ring.lookAt(b); scene.add(ring); rings.push({ m: ring, p: a.clone(), n: dir.clone(), r: 7.2, passed: false, missed: false }); }
    }
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000), inkMat(0x7a3a1c)); floor.rotation.x = -Math.PI / 2; floor.position.y = .2; scene.add(floor); sea.visible = false;
  }

  /* ---------- glider ---------- */
  const plane = new THREE.Group(); scene.add(plane);
  // a guide chevron floating ahead of the glider, always pointing at the next ring or nearest star
  const guide = new THREE.Mesh(new THREE.ConeGeometry(.55, 1.6, 4), new THREE.MeshBasicMaterial({ color: 0xffdf8e, transparent: true, opacity: .85, depthTest: false }));
  guide.renderOrder = 10; scene.add(guide);
  // a sailplane: streamlined fuselage, glass canopy, long tapered wings with winglets and a T-tail (nose toward -z)
  const fus = new THREE.LatheGeometry([[0, -2.6], [.07, -2.5], [.16, -1.2], [.3, .2], [.38, 1.2], [.36, 1.9], [.24, 2.35], [.1, 2.55], [0, 2.62]].map(([r, y]) => new THREE.Vector2(r, y)), 20);
  fus.rotateX(-Math.PI / 2);
  const body = new THREE.Mesh(fus, paintMat(0xf2f3f6, { metalness: .2 })); plane.add(body);
  const canopy = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 12), new THREE.MeshPhysicalMaterial({ color: 0x0b1420, roughness: .05, metalness: .5, clearcoat: 1, envMapIntensity: 1.8 })); canopy.scale.set(.3, .27, .95); canopy.position.set(0, .22, -1.25); plane.add(canopy);
  const planform = (half, rootF, rootB, tipF, tipB) => { const sh = new THREE.Shape(); sh.moveTo(-half, tipF); sh.lineTo(0, rootF); sh.lineTo(half, tipF); sh.lineTo(half, tipB); sh.lineTo(0, rootB); sh.lineTo(-half, tipB); sh.closePath();
    const g = new THREE.ExtrudeGeometry(sh, { depth: .07, bevelEnabled: true, bevelThickness: .025, bevelSize: .03, bevelSegments: 2 }); g.rotateX(-Math.PI / 2); g.computeVertexNormals(); return g; };
  const wing = new THREE.Mesh(planform(5.4, .6, -.7, .12, -.24), paintMat(INK.pink)); wing.position.set(0, .05, -.35); plane.add(wing);
  for (const s of [-1, 1]) { const wl = new THREE.Mesh(new THREE.BoxGeometry(.05, .55, .34), wing.material); wl.position.set(s * 5.42, .3, -.4); wl.rotation.z = s * -.25; plane.add(wl); }
  const tail = new THREE.Mesh(planform(1.5, .35, -.3, .12, -.12), wing.material); tail.position.set(0, 1.12, 2.2); plane.add(tail);
  const fin = new THREE.Mesh(new THREE.BoxGeometry(.07, 1.1, .7), body.material); fin.position.set(0, .62, 2.15); fin.rotation.x = .28; plane.add(fin);
  const trailL = glowSprite(0xffffff, 1.2, .5), trailR = glowSprite(0xffffff, 1.2, .5); trailL.position.set(-5.4, .1, .2); trailR.position.set(5.4, .1, .2); plane.add(trailL, trailR);
  // the real sailplane model (UNDERPOLY Project, CC-BY 4.0); the built-in glider above stays if it cannot load
  const builtIn = plane.children.filter((o) => o !== trailL && o !== trailR);
  const gliderModel = await loadModel('models/sailplane_glider.glb');
  if (gliderModel) {
    gliderModel.traverse((o) => { if (o.isMesh && /LandingGear|Wheel_/.test(o.name)) o.visible = false; });
    gliderModel.rotation.y = Math.PI; gliderModel.scale.setScalar(.72); gliderModel.position.set(0, -.25, -.4);
    for (const o of builtIn) o.visible = false;
    plane.add(gliderModel);
  }

  /* ---------- flight state ---------- */
  const S = new Map(ps.map((p) => [p, { score: 0, rings: 0, stars: 0, dist: 0, crashes: 0, done: false }]));
  ctx.hud.players(ps, { digits: 5 });
  let pi = 0, F = null, over = false, wind = null;
  const cur = () => ps[pi];
  function resetFlight() {
    F = { pos: new THREE.Vector3(0, 24, 10), yaw: 0, pitch: 0, bank: 0, speed: 24, time: mode === 'stars' ? 90 : mode === 'rings' ? 25 : 0, live: false, ringIdx: 0, crashT: 0, boost: 0 };
    rings.forEach((r) => { r.passed = r.missed = false; r.m.material = ringMat(INK.gold); r.m.visible = true; });
    stars.forEach((s) => { s.taken = false; s.m.visible = true; });
  }
  async function startFlight() {
    resetFlight(); const p = cur(); ctx.hud.active(p);
    wing.material.color.set(p.color.hex);
    ctx.layout(p, { kind: 'wheel', hint: 'Turn to bank · tilt away to dive, toward you to climb', buttons: [{ id: 'boost', label: 'BOOST', sub: 'hold', side: 'right' }, { id: 'level', label: 'LEVEL', sub: 'tap = centre', side: 'left', alt: true }], touch: { mode: 'fly', hint: 'Left thumb flies: pull down to climb, push up to dive · BOOST for speed' } });
    for (const q of ps) if (q !== p) ctx.layout(q, { kind: 'watch', text: `${p.name} is flying`, sub: 'Your flight is next.' });
    ctx.hud.banner(`${p.name}`, { sub: 'Hold the phone sideways like a wheel. Tap LEVEL to centre it.', ms: 2600 });
    await ctx.wait(2.8); await ctx.hud.countdown(3); F.live = true; A.music.play('chill');
    wind = wind || A.loop('wind');
  }
  function finishFlight(why) {
    if (!F || !F.live) return; F.live = false; const p = cur(), s = S.get(p);
    s.score = Math.round(mode === 'rings' ? s.rings * 100 + s.dist / 10 : mode === 'stars' ? s.score : s.dist / 2 + s.rings * 50);
    ctx.hud.score(p, s.score); s.done = true;
    ctx.hud.banner(why, { sub: `${p.name}: ${s.score} points`, ms: 2200 }); A.sfx(why === 'Crashed!' ? 'boom' : 'win');
    setTimeout(() => { pi++; if (pi >= ps.length) return end(); startFlight(); }, 2600);
  }
  function crash() {
    A.sfx('boom'); st.shake(.6); ctx.hud.flash('#fff', .6); ctx.buzz(cur(), [200, 80, 200]); st.particles.burst(F.pos, { n: 60, colors: [0xffffff, 0xffb000, 0xe4007c], speed: 12, life: 1 });
    S.get(cur()).crashes++;
    if (mode === 'canyon') return finishFlight('Crashed!');
    F.pos.y = 26; F.pitch = 0; F.bank = 0; F.crashT = 1.5; if (mode === 'rings') F.time = Math.max(0, F.time - 4); ctx.hud.banner('Crashed!', { sub: mode === 'rings' ? '-4 seconds' : 'Back in the air', ms: 1200, tone: 'bad' });
  }
  function end() {
    if (over) return; over = true; wind && wind.stop(); A.music.stop(.8); ctx.hud.timer(null);
    const ranking = ps.map((p) => { const s = S.get(p); return { p, score: s.score, line: mode === 'rings' ? `${s.rings} rings · ${Math.round(s.dist)} m` : mode === 'stars' ? `${s.stars} stars` : `${Math.round(s.dist)} m through the canyon`, best: ctx.best(p, s.score) }; }).sort((a, b) => b.score - a.score);
    ctx.finish({ ranking });
  }
  (async () => { ctx.hud.banner({ rings: 'Ring Run', stars: 'Star Hunt', canyon: 'Canyon' }[mode], { sub: 'One flight each', ms: 2000 }); await ctx.wait(2.2); startFlight(); })();

  return {
    update(dt) {
      if (F) {
        const p = cur();
        if (F.live) {
          const steer = clamp(p.m.steer, -1.2, 1.2), lean = clamp(p.m.lean, -.9, .9);
          F.bank += (steer * 1.05 - F.bank) * (1 - Math.exp(-dt * 5));
          F.pitch += (-lean * .8 - F.pitch) * (1 - Math.exp(-dt * 4));
          F.yaw -= F.bank * .95 * dt;
          const boost = ctx.btn(p, 'boost') ? 1 : 0; F.boost += (boost - F.boost) * dt * 3;
          F.speed = (24 + 18 * F.boost) * (.85 + .15 * D);
          const dir = new THREE.Vector3(Math.sin(F.yaw) * Math.cos(F.pitch), Math.sin(F.pitch), -Math.cos(F.yaw) * Math.cos(F.pitch));
          F.pos.addScaledVector(dir, F.speed * dt); F.pos.y = clamp(F.pos.y, .5, 95);
          S.get(p).dist += F.speed * dt;
          F.crashT = Math.max(0, F.crashT - dt);
          if (F.crashT <= 0) {
            if (F.pos.y < 1.2) crash();
            for (const is of islands) { const d = Math.hypot(F.pos.x - is.x, F.pos.z - is.z); if (d < is.r && F.pos.y < is.h * (1 - d / is.r) + 1) { crash(); break; } }
            if (mode === 'canyon') { let best = null; for (const w of walls) { const rel = F.pos.clone().sub(w.a); const t = rel.dot(w.dir); if (t >= -2 && t <= w.len + 2) { const lat = Math.abs(rel.dot(w.side)); if (!best || lat < best) best = lat; } } if (best == null || best > walls[0].hw - 1.2) crash(); }
          }
          const nextRing = rings.find((r) => !r.passed && !r.missed); if (nextRing !== F.next) { if (F.next && !F.next.passed && !F.next.missed) F.next.m.material = ringMat(INK.gold); F.next = nextRing; if (nextRing) nextRing.m.material = ringMat(INK.pink); }
          for (const r of rings) { if (r.passed || r.missed) continue; const rel = F.pos.clone().sub(r.p); const along = rel.dot(r.n); if (along > 0 && along < 4) { const off = rel.clone().sub(r.n.clone().multiplyScalar(along)).length(); if (off < r.r) { r.passed = true; r.m.material = ringMat(INK.green); const s = S.get(p); s.rings++; F.time += mode === 'rings' ? 3.2 / D : 0; ctx.hud.score(p, s.rings * 100); A.sfx('coin', { pitch: 1 + (s.rings % 8) * .05 }); ctx.buzz(p, 25); st.particles.burst(r.p, { n: 30, colors: [0xffb000, 0xffffff], speed: 8 }); } else if (along > 1) { r.missed = true; r.m.material = ringMat(0x777777); } } }
          for (const s2 of stars) { if (s2.taken) continue; if (s2.m.position.distanceTo(F.pos) < (s2.gold ? 7 : 5.5)) { s2.taken = true; s2.m.visible = false; const s = S.get(p); s.stars++; s.score += s2.gold ? 50 : 10; ctx.hud.score(p, s.score); A.sfx('coin', { pitch: s2.gold ? 1.4 : 1 }); ctx.buzz(p, 20); } s2.core.rotation.y += dt * 2; }
          if (mode !== 'canyon') { F.time -= dt; ctx.hud.timer(F.time); if (F.time <= 0) finishFlight(mode === 'rings' ? 'Out of time' : 'Time!'); }
          else ctx.hud.timer(Math.round(S.get(p).dist), { label: 'metres' });
          wind && wind.set({ pitch: F.speed / 40, vol: .06 + F.boost * .08 });
        }
        plane.position.copy(F.pos); plane.rotation.set(F.pitch, F.yaw, -F.bank * .9, 'YXZ');
        const back = new THREE.Vector3(Math.sin(F.yaw), 0, -Math.cos(F.yaw)).multiplyScalar(-11);
        const want = F.pos.clone().add(back).add(new THREE.Vector3(0, 3.4, 0));
        camera.position.lerp(want, 1 - Math.exp(-dt * 4));
        { const tgt = (F.next && F.next.p) || (stars.filter((q) => !q.taken).sort((a, b) => a.m.position.distanceTo(F.pos) - b.m.position.distanceTo(F.pos))[0] || {}).m?.position;
          const ahead = F.pos.clone().add(new THREE.Vector3(Math.sin(F.yaw) * 9, 2.4, -Math.cos(F.yaw) * 9));
          guide.visible = !!tgt && F.live; if (tgt) { guide.position.copy(ahead); const d = tgt.clone().sub(ahead).normalize(); guide.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d); guide.material.opacity = .55 + Math.sin(ctx.time * 6) * .25; } } camera.lookAt(F.pos.clone().add(new THREE.Vector3(Math.sin(F.yaw) * 10, 1, -Math.cos(F.yaw) * 10)));
        camera.fov = 62 + F.boost * 10; camera.updateProjectionMatrix();
      }
      st.render(dt);
    },
    onButton(p, id, down) { if (id === 'level' && down && p === cur()) { ctx.buzz(p, 20); } },
    destroy() { wind && wind.stop(); },
  };
}
