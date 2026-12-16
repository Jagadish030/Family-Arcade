/* Sky Sprint (3D runner). Everyone runs their own three-lane sky road, side by side, over the same course.
   Twist the phone (roll) left or right to pick a lane, flick it up to jump, swing it to slash a guard.
   Endless: one hit and you are out · 1 km Dash: clean running builds speed, fastest time wins ·
   Gauntlet: guards everywhere, three hearts. */
import { THREE, INK, inkMat, flatMat, glowSprite, outline, printLamp } from '../tv/stage3d.js';
import { clamp, rand, seeded } from '../core/util.js';

const LANE = 2.3, ROW = 4, PITCH = 8.4, VIEW = 190;

export default async function create(ctx) {
  const ps = ctx.players, A = ctx.audio, D = ctx.D, mode = ctx.mode, n = ps.length;
  const st = ctx.stage3d({ fov: n > 2 ? 58 : 62, bg: 0x2b3f86, fogNear: 60, fogFar: VIEW + 10, hdr: 'night' });
  const { scene, camera } = st;

  /* ---------- sky dressing ---------- */
  const sun = new THREE.Mesh(new THREE.CircleGeometry(30, 48), flatMat(0xffd9a0, { fog: false })); sun.position.set(-95, 40, -260); scene.add(sun);
  const sunRim = printLamp(0xff9a5a, 70); sunRim.material.fog = false; sunRim.material.opacity = .8; sunRim.position.set(-95, 40, -259); scene.add(sunRim);
  const clouds = []; for (let i = 0; i < 0; i++) { const c = new THREE.Mesh(new THREE.SphereGeometry(rand(4, 9), 8, 6), inkMat(i % 3 ? 0xf4e9d4 : 0xe4a0c8)); c.scale.y = .45; c.position.set(rand(-80, 80), rand(-14, -6), -rand(0, VIEW)); scene.add(c); clouds.push(c); }
  const lanterns = []; for (let i = 0; i < 14; i++) { const l = printLamp(i % 2 ? 0xffc46b : 0x8fb4ff, 1.8); l.position.set((i % 2 ? 1 : -1) * (n * PITCH / 2 + rand(4, 14)), rand(3, 9), -rand(0, VIEW)); scene.add(l); lanterns.push(l); }

  /* ---------- course (identical for every strip) ---------- */
  const rnd = seeded(Date.now() % 100000);
  const obs = []; let genTo = 36, oid = 0;
  function genChunk() {
    const base = genTo, rows = 6; genTo += rows * ROW;
    const guardP = mode === 'gauntlet' ? .55 : .14, k = Math.min(1, base / 900);
    const roll = rnd();
    const lanes = [0, 1, 2].sort(() => rnd() - .5);
    if (roll < guardP) obs.push({ id: oid++, t: 'guard', lane: lanes[0], d: base + ROW * 2 });
    else if (roll < guardP + .22) { const two = rnd() < .35 + k * .3 * D; obs.push({ id: oid++, t: 'wall', lane: lanes[0], d: base + ROW * 2 }); if (two) obs.push({ id: oid++, t: 'wall', lane: lanes[1], d: base + ROW * 2 }); }
    else if (roll < guardP + .42) { if (rnd() < .5) for (const l of [0, 1, 2]) obs.push({ id: oid++, t: 'hurdle', lane: l, d: base + ROW * 2 }); else obs.push({ id: oid++, t: 'hurdle', lane: lanes[0], d: base + ROW * 2 }); }
    else if (roll < guardP + .6) { const row = Math.floor((base + ROW * 2) / ROW); obs.push({ id: oid++, t: 'gap', lane: lanes[0], d: row * ROW, row }); if (rnd() < .3 * D) obs.push({ id: oid++, t: 'gap', lane: lanes[1], d: row * ROW, row }); }
    if (D > 1 && rnd() < .3) obs.push({ id: oid++, t: 'wall', lane: lanes[2], d: base + ROW * 5 });
    const free = lanes[2]; for (let i = 0; i < 5; i++) obs.push({ id: oid++, t: 'coin', lane: free, d: base + ROW * 3.2 + i * 2.2, y: 1 });
  }
  const gapAt = (lane, d) => obs.some((o) => o.t === 'gap' && o.lane === lane && d >= o.d && d < o.d + ROW);

  /* ---------- strips ---------- */
  const tileGeo = new THREE.BoxGeometry(LANE - .12, .6, ROW - .14);
  const ROWS = Math.ceil(VIEW / ROW) + 6;
  const R = ps.map((p, i) => {
    const x0 = (i - (n - 1) / 2) * PITCH;
    const tiles = new THREE.InstancedMesh(tileGeo, inkMat(0xffffff, { noCache: true }), ROWS * 3); tiles.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    const c1 = new THREE.Color(0xf4e9d4), c2 = new THREE.Color(0xe9dcc1), c3 = new THREE.Color(p.color.hex);
    for (let k = 0; k < ROWS * 3; k++) tiles.setColorAt(k, (k % 3 === 1) ? c2 : c1);
    scene.add(tiles);
    const rails = []; for (const s of [-1, 1]) { const rl = new THREE.Mesh(new THREE.BoxGeometry(.18, .22, VIEW + 40), inkMat(p.color.hex, { emissive: p.color.hex, emissiveIntensity: .9 })); rl.position.set(x0 + s * (LANE * 1.5 + .2), .1, 0); scene.add(rl); rails.push(rl); }
    // runner figure
    const g = new THREE.Group(); scene.add(g);
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(.34, .6, 4, 10), inkMat(p.color.hex)); body.position.y = .95; g.add(body); outline(body, 1.1);
    const head = new THREE.Mesh(new THREE.SphereGeometry(.3, 14, 10), inkMat(0xe9c39a)); head.position.y = 1.72; g.add(head); outline(head, 1.1);
    const scarf = new THREE.Mesh(new THREE.BoxGeometry(.12, .12, .9), inkMat(INK.gold)); scarf.position.set(0, 1.45, .5); g.add(scarf);
    const legs = [-1, 1].map((s) => { const l = new THREE.Mesh(new THREE.CapsuleGeometry(.11, .45, 3, 6), inkMat(INK.ink)); l.position.set(s * .16, .36, 0); g.add(l); return l; });
    const blade = new THREE.Mesh(new THREE.BoxGeometry(.08, .08, 1.3), flatMat(0xffffff)); blade.position.set(.5, 1.1, -.4); blade.visible = false; g.add(blade);
    const shadow = new THREE.Mesh(new THREE.CircleGeometry(.45, 16), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: .25 })); shadow.rotation.x = -Math.PI / 2; scene.add(shadow);
    return { p, i, x0, tiles, rails, g, legs, blade, scarf, shadow, lane: 1, x: 0, y: .3, vy: 0, d: 0, v: 0, clean: 0, stumble: 0, hearts: mode === 'gauntlet' ? 3 : mode === 'dash' ? 99 : 1, out: false, falling: 0, inv: 0, coins: 0, guards: 0, hits: 0, seen: new Set(), killed: new Set(), meshes: new Map(), slashT: 0, finishT: 0, score: 0 };
  });
  const guardGeo = { body: new THREE.BoxGeometry(1.1, 1.4, .8), head: new THREE.BoxGeometry(.8, .6, .7) };
  function makeObs(o, r) {
    let m;
    if (o.t === 'wall') { m = new THREE.Mesh(new THREE.BoxGeometry(LANE - .2, 2.4, .8), inkMat(INK.red)); m.position.y = 1.5; outline(m, 1.04); }
    else if (o.t === 'hurdle') { m = new THREE.Group(); const bar = new THREE.Mesh(new THREE.BoxGeometry(LANE - .2, .32, .3), inkMat(INK.gold)); bar.position.y = .75; m.add(bar); outline(bar, 1.08); for (const s of [-1, 1]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(.14, .75, .14), inkMat(INK.ink)); leg.position.set(s * (LANE / 2 - .25), .38, 0); m.add(leg); } }
    else if (o.t === 'guard') { m = new THREE.Group(); const b = new THREE.Mesh(guardGeo.body, inkMat(0x555a7a)); b.position.y = 1.05; m.add(b); outline(b, 1.06); const hd = new THREE.Mesh(guardGeo.head, inkMat(0x555a7a)); hd.position.y = 2.05; m.add(hd); outline(hd, 1.06); const eye = new THREE.Mesh(new THREE.BoxGeometry(.5, .14, .05), flatMat(0xff3355)); eye.position.set(0, 2.1, .37); m.add(eye); const stick = new THREE.Mesh(new THREE.BoxGeometry(.12, 1.6, .12), inkMat(INK.gold)); stick.position.set(.7, 1.3, .2); stick.rotation.z = -.5; m.add(stick); m.rotation.y = Math.PI; }
    else if (o.t === 'coin') { m = new THREE.Mesh(new THREE.CylinderGeometry(.38, .38, .1, 16), inkMat(INK.gold)); m.rotation.x = Math.PI / 2; m.position.y = o.y; outline(m, 1.12); }
    else return null;
    m.position.x = r.x0 + (o.lane - 1) * LANE; m.position.z = -o.d; scene.add(m); return m;
  }

  ctx.hud.players(ps, { digits: 5 });
  ctx.layout(null, { kind: 'buttons', hint: 'Point at the TV. Twist your wrist to change lanes, flick up to jump, swing to slash.', buttons: [], big: 'Twist · flick up · swing', touch: { mode: 'lanes', label: 'Swipe ← → ↑ · tap', hint: 'Swipe left or right to change lanes · swipe up to jump · tap to slash' } });
  let started = false, over = false, ending = false, T = 0, camD = 0;

  (async () => {
    ctx.hud.banner({ endless: 'Endless', dash: '1 km Dash', gauntlet: 'Gauntlet' }[mode], { sub: 'Twist left and right to try your lanes', ms: 2600 });
    A.music.play('action'); await ctx.wait(2.8); await ctx.hud.countdown(3); started = true;
  })();

  function hit(r, why) {
    if (r.inv > 0 || r.out) return;
    r.hits++; r.clean = 0; A.sfx('hit'); ctx.buzz(r.p, [100, 40, 100]); st.shake(.2);
    st.particles.burst(r.g.position.clone().add(new THREE.Vector3(0, 1, 0)), { n: 26, colors: [r.p.color.hex, 0xffffff], speed: 5 });
    if (mode === 'dash') { r.stumble = .9; r.inv = 1; ctx.hud.status(r.p, why, 'bad'); return; }
    r.hearts--; r.inv = 1.4;
    if (r.hearts <= 0) { r.out = true; ctx.hud.status(r.p, 'Out', 'bad'); ctx.hud.out(r.p); ctx.say(`${r.p.name} is out`); }
    else ctx.hud.status(r.p, r.hearts === 1 ? 'last heart' : `${r.hearts} hearts`, 'bad');
  }
  function end() {
    if (over) return; over = true; A.music.stop(.8); ctx.hud.timer(null);
    const ranking = R.map((r) => {
      if (mode === 'dash') { const t = r.finishT || 999; return { p: r.p, score: r.finishT ? Math.round(100000 - t * 100) : Math.round(r.d), display: r.finishT ? `${t.toFixed(1)}s` : `${Math.round(r.d)}m`, line: r.finishT ? `1 km in ${t.toFixed(1)} s · ${r.hits} stumbles` : `${Math.round(r.d)} m`, best: r.finishT && ctx.best(r.p, Math.round(t * 10), true) }; }
      return { p: r.p, score: Math.round(r.score), line: `${Math.round(r.d)} m · ${r.coins} coins${mode === 'gauntlet' ? ` · ${r.guards} guards` : ''}`, best: ctx.best(r.p, Math.round(r.score)) };
    }).sort((a, b) => b.score - a.score);
    ctx.finish({ ranking });
  }

  return {
    update(dt) {
      if (started && !over) T += dt;
      while (genTo < camD + VIEW + 40) genChunk();
      const baseV = (15 + Math.min(19, T * (mode === 'gauntlet' ? .16 : .3))) * (.85 + .15 * D);
      for (const r of R) {
        const p = r.p;
        // lane from wrist roll, with hysteresis
        const roll = p.m.roll;
        // a deliberate twist (about 29 deg) moves you a lane; you must come most of the way back before it counts again
        const IN = .5, OUT = .22;
        const was = r.lane;
        if (r.lane === 1) { if (roll > IN) r.lane = 2; else if (roll < -IN) r.lane = 0; }
        else if (r.lane === 2) { if (roll < OUT) r.lane = roll < -IN ? 0 : 1; }
        else if (r.lane === 0) { if (roll > -OUT) r.lane = roll > IN ? 2 : 1; }
        if (r.lane !== was && started) { A.sfx('whoosh', { pitch: 1.8, vol: .25 }); }
        r.x += ((r.lane - 1) * LANE - r.x) * (1 - Math.exp(-dt * 14));
        r.inv = Math.max(0, r.inv - dt); r.stumble = Math.max(0, r.stumble - dt); r.slashT = Math.max(0, r.slashT - dt);
        if (started && !ending && !r.out && !r.finishT) {
          if (mode === 'dash') { r.clean += dt; r.v = r.stumble > 0 ? 8 : (17 + Math.min(17, r.clean * 1.1)) * (.85 + .15 * D); }
          else r.v = baseV;
          r.d += r.v * dt;
          // jump / fall
          r.vy -= 26 * dt; r.y += r.vy * dt;
          const overGap = gapAt(clamp(Math.round(r.x / LANE) + 1, 0, 2), r.d);
          if (r.y <= .3 && !overGap && r.falling <= 0) { r.y = .3; r.vy = 0; }
          if (overGap && r.y <= .3 && r.falling <= 0) { r.falling = .8; A.sfx('whoosh', { pitch: .5 }); }
          if (r.falling > 0) { r.falling -= dt; if (r.falling <= 0) { hit(r, 'Fell'); r.y = 2.5; r.vy = 0; r.inv = Math.max(r.inv, 1.4); const lane = [0, 1, 2].find((l) => !gapAt(l, r.d)); r.lane = lane == null ? 1 : lane; r.x = (r.lane - 1) * LANE; } }
          // obstacles
          for (const o of obs) {
            if (o.d > r.d + 1 || r.seen.has(o.id)) continue;
            if (o.d < r.d - 1.2) { r.seen.add(o.id); continue; }
            if (o.t === 'gap') continue;
            const laneHit = Math.abs((o.lane - 1) * LANE - r.x) < LANE * .55;
            if (!laneHit) continue;
            if (o.t === 'coin') { if (r.y < 2.3) { r.seen.add(o.id); r.coins++; A.sfx('coin', { vol: .35, pitch: 1 + (r.coins % 5) * .06 }); const m = r.meshes.get(o.id); if (m) m.visible = false; } continue; }
            if (o.t === 'hurdle' && r.y > 1.05) continue;
            if (o.t === 'guard' && r.killed.has(o.id)) continue;
            r.seen.add(o.id); hit(r, o.t === 'wall' ? 'Bonk!' : o.t === 'hurdle' ? 'Tripped' : 'Caught');
          }
          if (mode === 'dash' && r.d >= 1000) { r.finishT = T; ctx.hud.status(p, `${T.toFixed(1)} s`, 'good'); A.sfx('win'); ctx.say(`${p.name} finishes`); }
          r.score = r.d / 2 + r.coins * 10 + r.guards * 50;
          ctx.hud.score(p, mode === 'dash' ? Math.min(1000, r.d) : r.score);
        }
        // pose
        const run = r.y <= .31 && !r.out ? Math.sin(T * r.v * .9) : 0;
        r.legs[0].rotation.x = run * .9; r.legs[1].rotation.x = -run * .9;
        r.g.position.set(r.x0 + r.x, r.y - .3 + Math.abs(run) * .08 - (r.falling > 0 ? (.8 - r.falling) * 6 : 0), -r.d);
        r.g.rotation.z = (((r.lane - 1) * LANE) - r.x) * -.12;
        r.g.visible = !(r.inv > 0 && Math.floor(T * 12) % 2) || r.out;
        if (r.out) r.g.rotation.x = Math.min(1.4, r.g.rotation.x + dt * 3);
        r.blade.visible = r.slashT > 0; r.blade.rotation.y = r.slashT * 8;
        r.scarf.rotation.x = Math.sin(T * 10) * .2;
        r.shadow.position.set(r.x0 + r.x, .32, -r.d); r.shadow.visible = !gapAt(r.lane, r.d);
      }
      if (started && !over) {
        const live = R.filter((r) => !r.out && !r.finishT);
        if (mode === 'dash') ctx.hud.timer(T, { label: 'seconds' });
        if (live.length === 0 && !ending) { ending = true; setTimeout(end, 1500); }
      }
      // camera follows the leader that is still running (or the leader)
      const lead = Math.max(...R.filter((r) => !r.out).map((r) => r.d), 0) || Math.max(...R.map((r) => r.d));
      camD += (lead - camD) * (1 - Math.exp(-dt * 6));
      const back = 7.5 + (n - 1) * 2.4, up = 4.2 + (n - 1) * 1.5;
      camera.position.set(0, up, -camD + back); camera.lookAt(0, .5, -camD - 14 - n * 2);
      // tiles, rails, obstacle meshes per strip
      const row0 = Math.floor((camD - back - 8) / ROW), mtx = new THREE.Matrix4();
      for (const r of R) {
        for (let k = 0; k < ROWS; k++) { const row = row0 + k; for (let l = 0; l < 3; l++) { const idx = ((row % ROWS) + ROWS) % ROWS * 3 + l; const hole = gapAt(l, row * ROW + .1); mtx.makeScale(hole ? 0 : 1, hole ? 0 : 1, hole ? 0 : 1); mtx.setPosition(r.x0 + (l - 1) * LANE, 0, -(row * ROW + ROW / 2)); r.tiles.setMatrixAt(idx, mtx); } }
        r.tiles.instanceMatrix.needsUpdate = true;
        for (const rl of r.rails) rl.position.z = -camD - VIEW / 2 + 20;
        for (const o of obs) {
          const vis = o.d > camD - back - 6 && o.d < camD + VIEW;
          let m = r.meshes.get(o.id);
          if (vis && !m && o.t !== 'gap') { if (!(o.t === 'coin' && r.seen.has(o.id))) { m = makeObs(o, r); if (m) r.meshes.set(o.id, m); } }
          if (m && !vis) { scene.remove(m); r.meshes.delete(o.id); }
          if (m && o.t === 'coin') m.rotation.z += dt * 4;
          if (m && o.t === 'guard' && r.killed.has(o.id)) { m.rotation.x = Math.max(-1.5, m.rotation.x - dt * 6); m.position.y -= dt * 3; }
        }
      }
      for (let i = obs.length - 1; i >= 0; i--) if (obs[i].d < camD - 60 && R.every((r) => r.d > obs[i].d + 5 || r.out)) obs.splice(i, 1);
      for (const c of clouds) if (c.position.z > -camD + 20) c.position.z -= VIEW + 20;
      for (const l of lanterns) if (l.position.z > -camD + 10) l.position.z -= VIEW;
      sun.position.z = -camD - 260; sunRim.position.z = -camD - 259;
      st.render(dt);
    },
    onEvent(p, ev) {
      const r = R.find((x) => x.p === p); if (!r || !started || over || r.out || r.finishT) return;
      if ((ev.e === 'flick' && ev.dir === 'up') || ev.e === 'jump') { if (r.y <= .35 && r.falling <= 0) { r.vy = 9.5; A.sfx('whoosh', { pitch: 1.4, vol: .5 }); ctx.buzz(p, 15); } }
      else if (ev.e === 'swing') {
        r.slashT = .25; A.sfx('slice', { vol: .6 });
        const g = obs.find((o) => o.t === 'guard' && !r.killed.has(o.id) && o.d > r.d - .5 && o.d < r.d + 8 && Math.abs((o.lane - 1) * LANE - r.x) < LANE * .7);
        if (g) { r.killed.add(g.id); r.guards++; A.sfx('block'); ctx.buzz(p, 40); const m = r.meshes.get(g.id); st.particles.burst(new THREE.Vector3(r.x0 + (g.lane - 1) * LANE, 1.5, -g.d), { n: 30, colors: [0xffb000, 0xffffff, r.p.color.hex], speed: 6 }); if (m) m.userData.dead = true; }
      }
    },
    destroy() {},
  };
}
