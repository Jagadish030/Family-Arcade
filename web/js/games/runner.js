/* Sky Sprint: everyone runs the same course on their own three-lane road above the clouds.
   Point left, middle or right to pick the lane. Flick up to jump, down to slide, SLASH (or push forward) for guards.
   A jump or slide at the very last moment is Perfect. Power-ups: magnet, shield, double, rocket boots.
   The world changes every 350 m. Endless (two hearts) · 1 km Dash (fastest time) · Gauntlet (guards, 3 hearts). */
import { THREE, glowSprite, printLamp, textTexture } from '../tv/stage3d.js';
import { V, mat, mesh, still, person, glowOf, plankTex, windowTex, weather } from '../tv/kit.js';
import { clamp, rand, seeded, pick } from '../core/util.js';

const LANE = 2.1, ROW = 4, VIEW = 170;
const POW = { magnet: ['MAGNET', 0xff5a7a, 8], shield: ['SHIELD', 0x4cc9ff, 99], twice: ['2X', 0xf6c453, 10], boots: ['BOOTS', 0x3ddc97, 5] };
const WORLDS = [{ name: 'Sunset city', sky: 0x6a4a78, fog: 0xd98a6a, tower: 0x54405f, win: 0xffd08a, road: 0xd9c7ae }, { name: 'Neon night', sky: 0x0d1536, fog: 0x1c2a5c, tower: 0x16204a, win: 0x5ad1ff, road: 0x6c7896 }, { name: 'Snow morning', sky: 0x9cc4e4, fog: 0xdcebf5, tower: 0x8ea6ba, win: 0xffffff, road: 0xeaf1f6, snow: 1 }, { name: 'Green valley', sky: 0x5fa9d8, fog: 0xbfe0d4, tower: 0x4c7a58, win: 0xe9f5c8, road: 0xc9b48c }];

export default async function create(ctx) {
  const ps = ctx.players, A = ctx.audio, D = ctx.D, mode = ctx.mode, n = ps.length, PITCH = LANE * 3 + 1.5;
  const st = ctx.stage3d({ fov: n > 2 ? 56 : 60, bg: WORLDS[0].sky, fogNear: 45, fogFar: VIEW, hdr: 'day', shadows: 9 + n * 3 }), { scene, camera } = st; st.recOn = false;
  st.sun.position.set(-8, 16, 8); const snow = weather(st, 'snow', 420, 46); snow.visible = false; const dash = mode === 'dash', gaunt = mode === 'gauntlet';

  /* ---------- world: towers with lit windows, clouds below ---------- */
  const winTex = windowTex(.45, [2, 5]), towerMat = new THREE.MeshStandardMaterial({ color: WORLDS[0].tower, roughness: .6, metalness: .2, emissive: WORLDS[0].win, emissiveMap: winTex, emissiveIntensity: .35 }), towers = [];
  for (let i = 0; i < 54; i++) { const h = rand(16, 60), s = i % 2 ? 1 : -1, m = still(mesh(new THREE.BoxGeometry(rand(6, 13), h, rand(6, 13)), towerMat, s * (n * PITCH / 2 + rand(20, 74)), h / 2 - 34, -rand(0, VIEW + 20), scene, false)); towers.push(m); }
  const clouds = Array.from({ length: 26 }, () => { const c = still(glowSprite(0xffffff, 1, .5)); c.material.blending = THREE.NormalBlending; c.scale.set(rand(24, 50), rand(8, 15), 1); c.position.set(rand(-70, 70), rand(-22, -13), -rand(0, VIEW)); scene.add(c); return c; });
  let world = 0; const cSky = new THREE.Color(WORLDS[0].fog), cT = new THREE.Color(WORLDS[0].tower), cW = new THREE.Color(WORLDS[0].win), cR = new THREE.Color(WORLDS[0].road);

  /* ---------- course, the same for everyone ---------- */
  const rnd = seeded(Date.now() % 99991 + 7), obs = []; let genTo = 44, oid = 0;
  const put = (t, lane, d, o) => obs.push({ id: oid++, t, lane, d, ...o });
  function chunk() {
    const base = genTo, d = base + ROW * 2, k = Math.min(1, base / 900), r = rnd(), L = [0, 1, 2].sort(() => rnd() - .5), g = gaunt ? .45 : .13; genTo += ROW * (6.4 - k * 1.1);
    if (r < g) { put('guard', L[0], d); if (gaunt && k > .4 && rnd() < .5) put('guard', L[1], d); } else if (r < g + .17) { put('wall', L[0], d); if (rnd() < .35 + k * .4 * D) put('wall', L[1], d); }
    else if (r < g + .33) { if (rnd() < .5) for (const l of L) put('hurdle', l, d); else put('hurdle', L[0], d); } else if (r < g + .49) { if (rnd() < .6) for (const l of L) put('beam', l, d); else put('beam', L[0], d); }
    else if (r < g + .62) { const row = Math.floor(d / ROW); put('gap', L[0], row * ROW); if (rnd() < .4 * D) put('gap', L[1], row * ROW); } else if (r < g + .72) put('pow', L[1], d, { k: pick(Object.keys(POW)) });
    if (k > .5 && rnd() < .25 * D) put('wall', L[0], base + ROW * 4.6); for (let i = 0; i < 5; i++) put('coin', L[2], base + ROW * 3.1 + i * 2, { y: 1.1 });
  }
  const gapAt = (l, d) => obs.some((o) => o.t === 'gap' && o.lane === l && d >= o.d && d < o.d + ROW);

  /* ---------- runners ---------- */
  const ROWS = Math.ceil((VIEW + 24) / ROW), tile = new THREE.BoxGeometry(LANE - .06, .5, ROW - .05), roadMat = new THREE.MeshStandardMaterial({ map: plankTex(['#fff', '#eee', '#f6f6f6', '#e4e4e4'], [1, 1], 4), color: WORLDS[0].road, roughness: .7 });
  const R = ps.map((p, i) => {
    const x0 = (i - (n - 1) / 2) * PITCH, tiles = still(new THREE.InstancedMesh(tile, roadMat, ROWS * 3)); tiles.frustumCulled = false; tiles.receiveShadow = true; scene.add(tiles);
    const rails = [-1, 1].map((s) => still(mesh(new THREE.BoxGeometry(.12, .3, VIEW + 40), new THREE.MeshStandardMaterial({ color: p.color.hex, emissive: p.color.hex, emissiveIntensity: .8 }), x0 + s * (LANE * 1.5 + .1), .3, 0, scene, false)));
    const a = person(p); scene.add(a.g); a.g.scale.setScalar(1.12); const sword = mesh(new THREE.CapsuleGeometry(.025, 1, 4, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }), 0, -.55, 0, a.R.arm.ha, false); sword.visible = false; const aura = glowSprite(0x4cc9ff, 3.4, .45); aura.position.y = 1; aura.visible = false; a.g.add(aura);
    return { p, i, x0, tiles, rails, a, sword, aura, lane: 1, x: 0, y: 0, vy: 0, d: 0, v: 0, ph: 0, clean: 0, stumble: 0, slide: 0, hearts: gaunt ? 3 : dash ? 99 : 2, inv: 0, fall: 0, slash: 0, coins: 0, guards: 0, perfect: 0, bonus: 0, hits: 0, seen: new Set(), down: new Set(), ms: new Map(), pow: {}, score: 0 };
  }); for (const r of R) if (!dash) r.hearts += r.p.help || 0;
  const M = { wall: mat(0xb23a2c, .55, .1), stripe: mat(0xf4f0e6, .6), bar: mat(0xf2b33d, .35, .5), post: mat(0x2a2f3a, .4, .7), coin: new THREE.MeshStandardMaterial({ color: 0xffc94a, metalness: 1, roughness: .22, emissive: 0x6b4400, emissiveIntensity: .5 }), beam: mat(0x3a6fc4, .35, .6) }, coinG = new THREE.CylinderGeometry(.34, .34, .08, 20); coinG.rotateX(Math.PI / 2);
  function make(o, r) {
    const g = new THREE.Group();
    if (o.t === 'wall') { mesh(new THREE.BoxGeometry(LANE - .25, 2.3, .7), M.wall, 0, 1.15, 0, g); for (const y of [.5, 1.2, 1.9]) mesh(new THREE.BoxGeometry(LANE - .23, .2, .72), M.stripe, 0, y, 0, g); }
    else if (o.t === 'hurdle') { mesh(new THREE.BoxGeometry(LANE - .2, .22, .16), M.bar, 0, .78, 0, g); mesh(new THREE.BoxGeometry(LANE - .2, .1, .1), M.bar, 0, .42, 0, g); for (const s of [-1, 1]) mesh(new THREE.BoxGeometry(.1, .85, .5), M.post, s * (LANE / 2 - .2), .42, 0, g); }
    else if (o.t === 'beam') { mesh(new THREE.BoxGeometry(LANE - .1, .95, .5), M.beam, 0, 1.75, 0, g); mesh(new THREE.BoxGeometry(LANE - .08, .1, .52), new THREE.MeshBasicMaterial({ color: 0x9fe0ff }), 0, 1.24, 0, g, false); for (const s of [-1, 1]) mesh(new THREE.BoxGeometry(.12, 2.6, .12), M.post, s * (LANE / 2 - .06), 1.3, 0, g); }
    else if (o.t === 'guard') { const a = person(null, { hex: 0x7b8496, robot: true }); a.g.rotation.y = Math.PI; a.g.scale.setScalar(1.25); a.box(rand(0, 9), { guard: .6 }); g.add(a.g); g.userData.man = a; const e = glowSprite(0xff3b4c, 1, .8); e.position.set(0, 2.05, .25); g.add(e); }
    else if (o.t === 'coin') mesh(coinG, M.coin, 0, o.y, 0, g); else if (o.t === 'pow') { const P = POW[o.k]; mesh(new THREE.OctahedronGeometry(.42), new THREE.MeshStandardMaterial({ color: P[1], emissive: P[1], emissiveIntensity: .8, roughness: .2, metalness: .5 }), 0, 1.15, 0, g); const tx = textTexture(P[0], { size: 64, color: '#ffffff' }), s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, transparent: true })); s.scale.set(tx.userData.w / 90, tx.userData.h / 90, 1); s.position.y = 2.1; g.add(s, glowSprite(P[1], 2.4, .5)); }
    g.position.set(r.x0 + (o.lane - 1) * LANE, .25, -o.d); scene.add(g); return g;
  }

  ctx.hud.players(ps, { digits: dash ? 4 : 5 });
  ctx.layout(null, { kind: 'buttons', hint: 'Point left, middle or right', buttons: [{ id: 'slash', label: 'SLASH', sub: 'guards', round: true }], touch: { mode: 'lanes', label: 'Swipe to move · tap to slash', hint: 'Swipe left or right for lanes, up to jump, down to slide, tap to slash' } });
  let live = false, over = false, ending = false, T = 0, camD = 0;
  (async () => { ctx.hud.banner({ endless: 'Endless', dash: '1 km Dash', gauntlet: 'Gauntlet' }[mode], { sub: 'Point left, middle and right: try your lanes now', ms: 2600 }); await ctx.wait(3); await ctx.hud.countdown(3); live = true; A.music.play('action'); })();
  const at = (r, h = 1.6) => { const [x, y] = st.project(V(r.x0 + r.x, h + r.y, -r.d)); return [x, y]; };
  function hit(r, why) {
    if (r.inv > 0 || r.out) return; if (r.pow.shield) { r.pow.shield = 0; r.inv = 1; A.sfx('parry'); ctx.tell(r.p, 'Shield saved you', 'good'); ctx.pop(...at(r), 'SHIELD', { color: '#9fe0ff' }); return; }
    r.hits++; r.clean = 0; A.sfx('hit'); ctx.buzz(r.p, 'bad'); st.shake(.15); st.particles.burst(V(r.x0 + r.x, 1.2, -r.d), { n: 26, colors: [r.p.color.hex, 0xffffff], speed: 5 }); ctx.tell(r.p, why, 'bad');
    if (dash) { r.stumble = .9; r.inv = 1; return; } r.hearts--; r.inv = 1.6; if (r.hearts <= 0) { r.out = true; ctx.hud.status(r.p, 'Out', 'bad'); ctx.hud.out(r.p); } else ctx.hud.status(r.p, `${r.hearts} ${r.hearts > 1 ? 'hearts' : 'heart left'}`, 'bad');
  }
  function perfect(r) { r.perfect++; r.bonus += 50; ctx.perfect(r.p, 'Perfect +50', ...at(r, 2.4)); }
  function end() {
    if (over) return; over = true; A.music.stop(.8); ctx.hud.timer(null);
    ctx.finish({ ranking: R.map((r) => (dash ? { p: r.p, score: r.fin ? Math.round(100000 - r.fin * 100) : Math.round(r.d), display: r.fin ? `${r.fin.toFixed(1)}s` : `${Math.round(r.d)}m`, line: `${r.hits} stumbles · ${r.perfect} perfect`, best: r.fin && ctx.best(r.p, Math.round(r.fin * 10), true) } : { p: r.p, score: Math.round(r.score), line: `${Math.round(r.d)} m · ${r.coins} coins · ${r.perfect} perfect${gaunt ? ` · ${r.guards} guards` : ''}`, best: ctx.best(r.p, Math.round(r.score)) })).sort((a, b) => b.score - a.score) });
  }
  const mx = new THREE.Matrix4(), zero = new THREE.Matrix4().makeScale(0, 0, 0);
  return {
    update(dt) {
      if (live && !over) T += dt; while (genTo < camD + VIEW + 40) chunk(); const base = (14 + Math.min(17, T * (gaunt ? .16 : .24))) * (.85 + .15 * D); ctx.heat(.3 + T / 80);
      for (const r of R) {
        const p = r.p, px = p.m.px, was = r.lane, IN = .3, OUT = .16;                                   // point = lane, with a dead band so it never flickers
        r.lane = r.lane === 1 ? (px > IN ? 2 : px < -IN ? 0 : 1) : r.lane === 2 ? (px < OUT ? (px < -IN ? 0 : 1) : 2) : px > -OUT ? (px > IN ? 2 : 1) : 0; if (r.lane !== was && live) A.sfx('whoosh', { pitch: 1.9, vol: .18 });
        r.x += ((r.lane - 1) * LANE - r.x) * (1 - Math.exp(-dt * 16)); for (const k of ['inv', 'stumble', 'slash', 'slide']) r[k] = Math.max(0, r[k] - dt); for (const k in r.pow) if (r.pow[k] > 0 && k !== 'shield') r.pow[k] = Math.max(0, r.pow[k] - dt);
        const run = live && !ending && !r.out && !r.fin;
        if (run) {
          if (dash) { r.clean += dt; r.v = r.stumble > 0 ? 8 : (16 + Math.min(16, r.clean * 1.15)) * (.85 + .15 * D); } else r.v = base; r.d += r.v * dt; r.vy -= 27 * dt; r.y += r.vy * dt; const li = clamp(Math.round(r.x / LANE) + 1, 0, 2), hole = gapAt(li, r.d);
          if (r.y <= 0 && !hole && r.fall <= 0) { if (r.vy < -6) A.sfx('bounce', { vol: .3 }); r.y = 0; r.vy = 0; } if (hole && r.y <= 0 && r.fall <= 0) { if (r.inv > 0 || r.pow.boots) { r.vy = 8; r.y = .05; } else r.fall = .7; }
          if (r.fall > 0) { r.fall -= dt; if (r.fall <= 0) { hit(r, 'You fell! Jump the gaps'); r.y = 2; r.vy = 0; r.fall = 0; r.d += 4; } }
          for (const o of obs) {
            if (o.t === 'gap' || o.d > r.d + .9 || r.seen.has(o.id)) continue; if (o.d < r.d - 1) { r.seen.add(o.id); continue; } const same = Math.abs((o.lane - 1) * LANE - r.x) < LANE * .55, m = r.ms.get(o.id);
            if (o.t === 'coin') { if ((same && r.y < 2) || r.pow.magnet) { r.seen.add(o.id); r.coins++; A.sfx('coin', { vol: .28, pitch: 1 + (r.coins % 6) * .07 }); if (m) m.visible = false; } continue; } if (!same) continue;
            if (o.t === 'pow') { r.seen.add(o.id); r.pow[o.k] = POW[o.k][2]; if (m) m.visible = false; A.sfx('power'); ctx.buzz(p, 'big'); ctx.tell(p, { magnet: 'Magnet: all coins', shield: 'Shield: one free hit', twice: 'Double points', boots: 'Boots: super jumps' }[o.k], 'good', 2000); ctx.pop(...at(r), POW[o.k][0]); continue; }
            if (o.t === 'hurdle' && r.y > .75) continue; if (o.t === 'beam' && r.slide > 0) continue; if (o.t === 'guard' && r.down.has(o.id)) continue; r.seen.add(o.id); hit(r, { wall: 'Change lane!', hurdle: 'Jump! Flick up', beam: 'Slide! Flick down', guard: 'Slash the guards' }[o.t]);
          }
          // what is coming in this lane, told on the phone in time to act
          const nx = obs.find((o) => ['wall', 'hurdle', 'beam', 'guard', 'gap'].includes(o.t) && o.lane === r.lane && o.d > r.d && o.d - r.d < r.v * .95 && !r.down.has(o.id)); if (nx && r.told !== nx.id) { r.told = nx.id; ctx.tell(p, { wall: 'Change lane', hurdle: 'JUMP', gap: 'JUMP', beam: 'SLIDE', guard: 'SLASH' }[nx.t], 'now', 800); }
          if (dash && r.d >= 1000) { r.fin = T; ctx.hud.status(p, `${T.toFixed(1)} s`, 'good'); A.sfx('cheer'); ctx.tell(p, `Finished: ${T.toFixed(1)} s`, 'good', 5000); }
          r.bonus += (r.pow.twice ? r.v * dt / 2 : 0); r.score = r.d / 2 + r.coins * 10 + r.guards * 50 + r.bonus; ctx.hud.score(p, dash ? Math.min(1000, r.d) : r.score);
        }
        /* the body */ const a = r.a; r.ph += dt * (run ? 5 + r.v * .42 : 0); const k = 1 - Math.exp(-dt * 16);
        if (r.out) { a.slide(k); a.g.rotation.x = Math.min(1.1, a.g.rotation.x + dt * 3); } else if (r.fin) a.cheer(T); else if (!live) a.stand(ctx.time + r.i); else if (r.slide > 0) a.slide(k); else if (r.y > .1) a.jump(k); else a.run(r.ph, 1, .2 + r.v * .004);
        if (r.slash > 0) { a.R.arm.sh.rotation.x = 2.6 - (1 - r.slash / .3) * 3; a.R.arm.el.rotation.x = .3; } r.sword.visible = r.slash > 0; r.aura.visible = r.pow.shield > 0; a.g.position.set(r.x0 + r.x, .25 + r.y - (r.fall > 0 ? (.7 - r.fall) * 9 : 0), -r.d); a.g.rotation.z = ((r.lane - 1) * LANE - r.x) * -.14; a.g.visible = r.out || !(r.inv > 0 && Math.floor(ctx.time * 14) % 2);
      }
      if (live && !over) { if (dash) ctx.hud.timer(T, { label: 'seconds' }); if (R.every((r) => r.out || r.fin) && !ending) { ending = true; setTimeout(end, 1600); } }
      const run = R.filter((r) => !r.out), lead = Math.max(...(run.length ? run : R).map((r) => r.d)); camD += (lead - camD) * (1 - Math.exp(-dt * 7)); const back = 5.6 + (n - 1) * 2.1, up = 3.7 + (n - 1) * 1.15;
      camera.position.set(n === 1 ? R[0].x * .35 : 0, up, -camD + back); camera.lookAt(n === 1 ? R[0].x * .2 : 0, 1, -camD - 9 - n * 1.6); st.sun.position.set(-8, 16, -camD + 6); st.sun.target.position.set(0, 0, -camD - 4);
      /* world colours drift from one place to the next */ const w = Math.floor(camD / 350) % WORLDS.length; if (w !== world) { world = w; ctx.hud.banner(WORLDS[w].name, { ms: 1300 }); snow.visible = !!WORLDS[w].snow; A.sfx('spell', { vol: .5 }); } const W = WORLDS[world], f = 1 - Math.exp(-dt * .9); cSky.lerp(new THREE.Color(W.fog), f); cT.lerp(new THREE.Color(W.tower), f); cW.lerp(new THREE.Color(W.win), f); cR.lerp(new THREE.Color(W.road), f);
      if (scene.fog) scene.fog.color.copy(cSky); if (st.sky) { const u = st.sky.material.uniforms; u.hor.value.copy(cSky).convertLinearToSRGB(); u.top.value.lerp(new THREE.Color(W.sky).convertLinearToSRGB(), f); u.bot.value.copy(u.hor.value); } towerMat.color.copy(cT); towerMat.emissive.copy(cW); towerMat.emissiveIntensity = [.75, 1.3, .3, .35][world]; roadMat.color.copy(cR); if (snow.visible) snow.tick(dt);
      const row0 = Math.floor((camD - back - 6) / ROW);
      for (const r of R) {
        for (let k = 0; k < ROWS; k++) for (let l = 0; l < 3; l++) { const row = row0 + k; if (gapAt(l, row * ROW + .1)) r.tiles.setMatrixAt(k * 3 + l, zero); else { mx.makeTranslation(r.x0 + (l - 1) * LANE, 0, -(row * ROW + ROW / 2)); r.tiles.setMatrixAt(k * 3 + l, mx); } } r.tiles.instanceMatrix.needsUpdate = true; for (const q of r.rails) q.position.z = -camD - VIEW / 2 + 16;
        for (const o of obs) { if (o.t === 'gap') continue; const vis = o.d > camD - back - 3 && o.d < camD + VIEW * .8; let m = r.ms.get(o.id); if (vis && !m && !((o.t === 'coin' || o.t === 'pow') && r.seen.has(o.id))) { m = make(o, r); r.ms.set(o.id, m); } if (m && !vis) { scene.remove(m); r.ms.delete(o.id); } if (m && (o.t === 'coin' || o.t === 'pow')) m.children[0].rotation.y += dt * 4; if (m && o.t === 'guard' && r.down.has(o.id)) { m.rotation.x = Math.max(-1.5, m.rotation.x - dt * 7); m.position.z -= dt * 5; } }
      }
      for (let i = obs.length - 1; i >= 0; i--) if (obs[i].d < camD - 40) obs.splice(i, 1); for (const m of [...towers, ...clouds]) if (m.position.z > -camD + 24) m.position.z -= VIEW + 40;
      st.render(dt);
    },
    onButton(p, id, down) { if (id === 'slash' && down) slash(p); },
    onEvent(p, ev) {
      const r = R.find((x) => x.p === p); if (ev.e !== 'flick' || !r || !live || over || r.out || r.fin) return; const soon = (t) => obs.some((o) => t.includes(o.t) && o.lane === r.lane && o.d > r.d && o.d - r.d < r.v * .3);
      if (ev.dir === 'up' && r.y <= .1 && r.fall <= 0) { r.vy = r.pow.boots ? 13 : 10; r.slide = 0; A.sfx('whoosh', { pitch: 1.4, vol: .5 }); if (soon(['hurdle', 'gap'])) perfect(r); }
      else if (ev.dir === 'down') { r.slide = .75; if (r.y > .1) r.vy = -16; A.sfx('slide'); if (soon(['beam'])) perfect(r); } else if (ev.dir === 'fwd') slash(p);
    },
    destroy() {},
  };
  function slash(p) {
    const r = R.find((x) => x.p === p); if (!r || !live || over || r.out || r.slash > .1) return; r.slash = .3; A.sfx('slice', { vol: .6 }); const o = obs.find((x) => x.t === 'guard' && !r.down.has(x.id) && x.d > r.d - .5 && x.d < r.d + 9 && Math.abs((x.lane - 1) * LANE - r.x) < LANE * .7);
    if (o) { r.down.add(o.id); r.guards++; A.sfx('parry', { pitch: .8 }); ctx.buzz(p, 'hit'); ctx.pop(...at(r), '+50'); st.particles.burst(V(r.x0 + (o.lane - 1) * LANE, 1.6, -o.d), { n: 34, colors: [0xffb84d, 0xffffff, glowOf(p).getHex()], speed: 6 }); }
  }
}
