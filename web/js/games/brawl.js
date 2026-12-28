/* Bumper Brawl: bumper cars on a floating ring. Steer with the phone, hold GO, push the phone forward to DASH.
   Fall off and you are out, but you can still drop shock balls on the others until the round ends.
   Power-ups land on the deck (Giant, Shockwave, Free dash) and a sweeper arm starts turning mid-round.
   Three arenas: Sky ring, Lava ring (hot edge), Ice ring (slippery).
   Last Car Rolling: first to 3 rounds · Crown Chase: hold the crown for 90 s · Meltdown: the ring crumbles. */
import { THREE, INK, inkMat, glowSprite, textTexture, printLamp } from '../tv/stage3d.js';
import { V, mat, mesh, still, finish as paint, glowOf, weather, canvasTex, stars } from '../tv/kit.js';
import { rand, pick, clamp } from '../core/util.js';

const RING_W = 2.35, RINGS = 6, CAR_R = 1.15;
const BOT_COLORS = [{ hex: '#9aa4c4', name: 'Bolt' }, { hex: '#c49a6c', name: 'Rusty' }, { hex: '#7fd1b9', name: 'Mint' }, { hex: '#d47fbf', name: 'Fizz' }];

const LOOK = [{ deck: 0x3a4a74, a: 0x4cc9ff, b: 0x3a4d8a, bg: INK.night, grip: 1 }, { deck: 0x6a5048, a: 0xff7a2a, b: 0x7a3218, bg: 0x2a0f08, grip: 1 }, { deck: 0xb9dcea, a: 0x9fe8ff, b: 0x6fb4d4, bg: 0x1c3f63, grip: .42 }];
const POWER = { giant: ['GIANT', 0xffb84d], shock: ['SHOCKWAVE', 0xff5a7a], free: ['FREE DASH', 0x5ad1ff] };

export default async function create(ctx) {
  const ps = ctx.players, D = ctx.D, mode = ctx.mode, A = ctx.audio;
  const L = LOOK[ctx.place], st = ctx.stage3d({ fov: 46, bg: L.bg, fogNear: 60, fogFar: 190, hdr: ctx.place === 2 ? 'day' : 'night', shadows: 17 }); st.sun.position.set(-10, 24, 9); st.recOn = true;
  const { scene, camera } = st;
  const last = mode === 'last', crown = mode === 'crown', melt = mode === 'shrink';
  ctx.hud.players(ps, { digits: crown ? 3 : 2 });

  /* ---------------- the arena ---------------- */
  const rings = [];
  const deckTex = canvasTex(512, 512, (g) => { g.fillStyle = '#d8d8d8'; g.fillRect(0, 0, 512, 512); for (let i = 0; i < 3000; i++) { g.fillStyle = `rgba(${Math.random() < .5 ? '0,0,0' : '255,255,255'},${Math.random() * .2})`; g.fillRect(Math.random() * 512, Math.random() * 512, 1 + Math.random() * 4, 1 + Math.random() * 2); } g.strokeStyle = 'rgba(0,0,0,.4)'; g.lineWidth = 4; for (let i = 0; i <= 512; i += 128) { g.strokeRect(i, -4, 128, 520); } }, { repeat: [6, 1] });
  const deck = new THREE.MeshStandardMaterial({ color: L.deck, map: deckTex, roughness: ctx.place === 2 ? .12 : .42, metalness: ctx.place === 2 ? .1 : .5 });
  for (let i = 0; i < RINGS; i++) {
    const r0 = i * RING_W, r1 = (i + 1) * RING_W;
    const prof = i === 0 ? [new THREE.Vector2(0, 0), new THREE.Vector2(r1, 0), new THREE.Vector2(r1, -.7), new THREE.Vector2(0, -.7)]
      : [new THREE.Vector2(r0 + .04, 0), new THREE.Vector2(r1, 0), new THREE.Vector2(r1, -.7), new THREE.Vector2(r0 + .04, -.7), new THREE.Vector2(r0 + .04, 0)];
    const m = new THREE.Mesh(new THREE.LatheGeometry(prof, 72), deck.clone()); m.receiveShadow = true;
    const edgeMat = new THREE.MeshStandardMaterial({ color: 0x0a0e1a, emissive: i === RINGS - 1 ? L.a : L.b, emissiveIntensity: i === RINGS - 1 ? 2.2 : 1.2 });
    const edge = new THREE.Mesh(new THREE.TorusGeometry(r1 - .05, .07, 6, 96), edgeMat); edge.rotation.x = Math.PI / 2; edge.position.y = .02;
    const g = new THREE.Group(); g.add(m, edge); scene.add(g);
    rings.push({ g, edgeMat, mat: m.material, r1, alive: true, warn: 0, fall: 0, vy: 0 });
  }
  // centre logo and lane marks
  const logo = new THREE.Mesh(new THREE.CircleGeometry(1.9, 48), new THREE.MeshBasicMaterial({ map: textTexture('BRAWL', { size: 120, color: '#ffffff', shadow: null }), transparent: true, opacity: .55 }));
  logo.rotation.x = -Math.PI / 2; logo.position.y = .02; rings[0].g.add(logo);
  for (let i = 0; i < 12; i++) { const l = printLamp(i % 2 ? L.a : 0xffd9a0, .7); const a = i / 12 * Math.PI * 2; l.position.set(Math.cos(a) * (RINGS * RING_W + .1), .25, Math.sin(a) * (RINGS * RING_W + .1)); rings[RINGS - 1].g.add(l); }
  // the city far below: a field of warm and cool lights
  const N = 1400, cp = new Float32Array(N * 3), cc = new Float32Array(N * 3), col = new THREE.Color();
  for (let i = 0; i < N; i++) {
    const a = rand(0, Math.PI * 2), r = Math.sqrt(Math.random()) * 140 + 18;
    cp[i * 3] = Math.cos(a) * r; cp[i * 3 + 1] = -45 - rand(0, 10); cp[i * 3 + 2] = Math.sin(a) * r;
    col.set(pick([0xffc46b, 0xffd9a0, 0x9cc8ff, 0xff8f6b, 0xffffff])); cc[i * 3] = col.r; cc[i * 3 + 1] = col.g; cc[i * 3 + 2] = col.b;
  }
  const cg = new THREE.BufferGeometry(); cg.setAttribute('position', new THREE.BufferAttribute(cp, 3)); cg.setAttribute('color', new THREE.BufferAttribute(cc, 3));
  scene.add(new THREE.Points(cg, new THREE.PointsMaterial({ size: .9, vertexColors: true, map: glowSprite(0xffffff).material.map, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })));
  let fx = null, lava = null;
  if (ctx.place === 1) { const t = canvasTex(512, 512, (g) => { g.fillStyle = '#2a0d07'; g.fillRect(0, 0, 512, 512); g.globalCompositeOperation = 'lighter'; for (let i = 0; i < 70; i++) { let x = Math.random() * 512, y = Math.random() * 512, a = Math.random() * 6; for (let k = 0; k < 26; k++) { a += (Math.random() - .5) * 1.1; x += Math.cos(a) * 9; y += Math.sin(a) * 9; for (const ox of [-512, 0, 512]) for (const oy of [-512, 0, 512]) { const r = 7 + Math.random() * 9, q = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r); if (x + ox < -20 || x + ox > 532 || y + oy < -20 || y + oy > 532) continue; q.addColorStop(0, 'rgba(255,110,24,.34)'); q.addColorStop(1, 'rgba(120,20,0,0)'); g.fillStyle = q; g.fillRect(x + ox - r, y + oy - r, r * 2, r * 2); } } } }, { repeat: [7, 7] }); lava = still(new THREE.Mesh(new THREE.PlaneGeometry(420, 420), new THREE.MeshBasicMaterial({ map: t }))); lava.rotation.x = -Math.PI / 2; lava.position.y = -24; scene.add(lava); fx = weather(st, 'embers', 260, 44); const pl = new THREE.PointLight(0xff7a2a, 900, 90); pl.position.set(0, -12, 0); scene.add(pl); for (let i = 0; i < 26; i++) { const a = rand(0, 6.28), d = rand(26, 90), h = rand(10, 34); still(mesh(new THREE.ConeGeometry(rand(3, 8), h, 6), mat(0x2a1a18, 1, 0, { flatShading: true }), Math.cos(a) * d, h / 2 - 26, Math.sin(a) * d, scene, false)); } }
  if (ctx.place === 2) { fx = weather(st, 'snow', 420, 46); const ice = new THREE.MeshPhysicalMaterial({ color: 0xa7d8ee, roughness: .2, clearcoat: 1, flatShading: true }); for (let i = 0; i < 40; i++) { const a = rand(0, 6.28), d = rand(24, 100), h = rand(12, 44); still(mesh(new THREE.ConeGeometry(rand(4, 12), h, 6), ice, Math.cos(a) * d, h / 2 - 34, Math.sin(a) * d, scene, false)); } }
  if (ctx.place !== 2) stars(st, 400, 300);
  // hazard: the sweeper arm. Power-ups. Shock balls from players who are out.
  const arm = new THREE.Group(); { const am = mat(0xf2b33d, .35, .5), bl = mat(0x15181f, .5, .5); mesh(new THREE.CylinderGeometry(.55, .7, 1.3, 20), bl, 0, .65, 0, arm); for (let i = 0; i < 10; i++) mesh(new THREE.CylinderGeometry(.24, .24, 1.05, 14), i % 2 ? bl : am, 1 + i * 1.05, .75, 0, arm).rotation.z = Math.PI / 2; mesh(new THREE.SphereGeometry(.42, 16, 12), am, 11.2, .75, 0, arm); } arm.visible = false; scene.add(arm); let armA = 0, armV = 0, armY = -3;
  const ups = [], balls = []; let upT = 6;
  const under = glowSprite(L.a, 60, .25); under.position.set(0, -6, 0); scene.add(under);

  /* ---------------- cars ---------------- */
  const BODY = new THREE.CylinderGeometry(1, 1.05, .55, 40), BUMP = new THREE.TorusGeometry(1.08, .2, 10, 48), SEAT = new THREE.BoxGeometry(.9, .55, .7),
    HELM = new THREE.SphereGeometry(.32, 20, 14), POLE = new THREE.CylinderGeometry(.03, .03, 1.5, 6), LAMP = new THREE.SphereGeometry(.09, 8, 6);
  const rubber = inkMat(0x111318, { roughness: .8, metalness: 0 }), chrome = new THREE.MeshStandardMaterial({ color: 0xdddddd, roughness: .2, metalness: 1 });
  const cars = [];
  function makeCar(color, name, p) {
    const g = new THREE.Group(), c = new THREE.Color(color);
    const body = new THREE.Mesh(BODY, p ? paint(p) : new THREE.MeshPhysicalMaterial({ color: c, roughness: .3, metalness: .4, clearcoat: 1 })); body.position.y = .45; body.castShadow = true;
    const bump = new THREE.Mesh(BUMP, rubber); bump.rotation.x = Math.PI / 2; bump.position.y = .3;
    const seat = new THREE.Mesh(SEAT, inkMat(0x14161c)); seat.position.set(-.2, .95, 0);
    const helm = new THREE.Mesh(HELM, body.material); helm.position.set(-.1, 1.72, 0); helm.castShadow = true;
    { const suit = mat(0x20242e, .6), t = mesh(new THREE.CapsuleGeometry(.24, .3, 5, 12), suit, -.15, 1.22, 0, g); t.scale.z = 1.15; for (const z of [-.3, .3]) { const a = mesh(new THREE.CapsuleGeometry(.075, .5, 4, 8), suit, .14, 1.2, z, g, false); a.rotation.z = 1.1; } mesh(new THREE.TorusGeometry(.24, .035, 8, 24), rubber, .42, 1.1, 0, g, false).rotation.y = Math.PI / 2; mesh(new THREE.SphereGeometry(.3, 18, 10, 0, 6.3, .95, .8), mat(0x05070c, .08, .6), -.06, 1.73, 0, g, false); }
    const pole = new THREE.Mesh(POLE, chrome); pole.position.set(-.6, 1.5, 0);
    const tip = glowSprite(color, 1.1, .95); tip.position.set(-.6, 2.3, 0);
    for (const z of [-.45, .45]) { const l = new THREE.Mesh(LAMP, new THREE.MeshBasicMaterial({ color: 0xfff4d6 })); l.position.set(.98, .55, z); g.add(l); }
    const pool = glowSprite(color, 3.6, .35); pool.position.y = .05;
    const tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: textTexture(name, { size: 72, color: '#ffffff' }), depthTest: false, transparent: true }));
    { const u = tag.material.map.userData; tag.scale.set(1.15 * u.w / u.h, 1.15, 1); } tag.position.y = 3.3; tag.renderOrder = 5;
    g.add(pool, body, bump, seat, helm, pole, tip, tag); scene.add(g);
    const car = { g, p, name, color, x: 0, z: 0, vx: 0, vz: 0, h: 0, alive: true, fall: 0, vy: 0, dashCd: 0, dashT: 0, lastHit: null, lastHitT: 0, ko: 0, wins: 0, hold: 0, out: 0, respawn: 0, survived: 0, bot: !p, aiT: 0, target: null, body: body.material, size: 1, giant: 0, free: 0, drop: 0 };
    cars.push(car); return car;
  }
  ps.forEach((p) => makeCar(p.color.hex, p.name, p));
  for (let i = 0; cars.length < 4; i++) makeCar(BOT_COLORS[i].hex, BOT_COLORS[i].name, null);
  const crownMesh = new THREE.Group();
  { const gold = new THREE.MeshStandardMaterial({ color: 0xf6c453, metalness: 1, roughness: .25, emissive: 0x6b4a00, emissiveIntensity: .6 });
    crownMesh.add(new THREE.Mesh(new THREE.CylinderGeometry(.55, .5, .35, 24, 1, true), gold));
    for (let i = 0; i < 5; i++) { const s = new THREE.Mesh(new THREE.ConeGeometry(.13, .4, 8), gold); const a = i / 5 * Math.PI * 2; s.position.set(Math.cos(a) * .52, .35, Math.sin(a) * .52); crownMesh.add(s); }
    const glow = glowSprite(0xf6c453, 2.4, .6); crownMesh.add(glow); crownMesh.visible = crown; scene.add(crownMesh); }
  let crownCar = null, crownLoose = crown ? { x: 0, z: 0 } : null;

  const DRIVE = { kind: 'wheel', hint: 'Turn to steer. Push forward to DASH', buttons: [{ id: 'dash', label: 'DASH', sub: 'or push forward', side: 'left', ink: '#4cc9ff' }, { id: 'go', label: 'GO', sub: 'hold', side: 'right' }], touch: { mode: 'steer', hint: 'Left thumb steers. Right thumb GO. DASH to shove.' } };
  const drive = (c) => { c.outUi = false; ctx.hud.noCursor(c.p); ctx.layout(c.p, DRIVE); };
  const sideline = (c) => { c.outUi = true; ctx.layout(c.p, { kind: 'buttons', want: ['fwd'], hint: 'You are out: point and drop shock balls', buttons: [{ id: 'drop', label: 'DROP', sub: 'every 3 seconds', round: true }], touch: { mode: 'pad', hint: 'Drag to aim, tap DROP' } }); };
  function dropBall(c) { if (!c || !c.outUi || c.drop > 0 || phase !== 'play') return; c.drop = 3; const [x, y] = ctx.aim(c.p, []), q = st.floorAt(x, y), g = mesh(new THREE.SphereGeometry(.55, 20, 14), paint(c.p), q.x, 22, q.z, scene), sh = still(mesh(new THREE.RingGeometry(2.6, 2.9, 40), new THREE.MeshBasicMaterial({ color: glowOf(c.p), transparent: true, opacity: .7 }), q.x, .06, q.z, scene, false)); sh.rotation.x = -Math.PI / 2; balls.push({ g, sh, c, y: 22 }); ctx.buzz(c.p, 'hit'); A.sfx('whoosh', { pitch: .6 }); }
  function shock(x, z, R, k, by, skip) { A.sfx('boom', { vol: .6 }); st.shake(.2); st.particles.burst(V(x, .5, z), { n: 50, colors: [0xffffff, 0xffb84d], speed: 10, life: .5, gravity: 0 }); for (const o of cars) { if (!o.alive || o === skip) continue; const dx = o.x - x, dz = o.z - z, d = Math.hypot(dx, dz) || .1; if (d < R) { const f = k * (1 - d / R * .6) / (o.giant > 0 ? 2.4 : 1); o.vx += dx / d * f; o.vz += dz / d * f; o.kick = .5; if (by) { o.lastHit = by; o.lastHitT = ctx.time; } if (o.p) ctx.buzz(o.p, 'big'); } } }
  function grab(c, u) { scene.remove(u.g); u.dead = true; A.sfx('power'); if (c.p) { ctx.buzz(c.p, 'big'); ctx.tell(c.p, { giant: 'Giant! Ram them all', shock: 'Shockwave!', free: 'Free dash: push again and again' }[u.k], 'good', 1800); } const [x, y] = st.project(V(c.x, 2, c.z)); ctx.pop(x, y, POWER[u.k][0]); if (u.k === 'giant') c.giant = 7; else if (u.k === 'free') { c.free = 5; c.dashCd = 0; } else shock(c.x, c.z, 8, 17, c, c); }

  /* ---------------- round flow ---------------- */
  let arenaR = RINGS * RING_W, phase = 'intro', roundT = 0, timeLeft = crown ? 90 : 0, round = 0, dropT = 0, over = false;
  function place() {
    const alive = cars.length;
    cars.forEach((c, i) => {
      const a = i / alive * Math.PI * 2 + .3, r = Math.min(arenaR * .62, 8);
      c.x = Math.cos(a) * r; c.z = Math.sin(a) * r; c.h = Math.atan2(-c.z, -c.x); c.vx = c.vz = 0; c.alive = true; c.fall = 0; c.vy = 0; c.g.visible = true; c.g.rotation.set(0, 0, 0); c.lastHit = null; c.giant = c.free = 0; if (c.p && c.outUi) drive(c);
    }); for (const u of ups) scene.remove(u.g); ups.length = 0; upT = 5; arm.visible = false; armY = -3; armV = 0;
  }
  function resetRings() { for (const r of rings) { r.alive = true; r.warn = 0; r.fall = 0; r.vy = 0; r.g.position.y = 0; r.g.visible = true; r.edgeMat.emissive.set(r === rings[RINGS - 1] ? L.a : L.b); } arenaR = RINGS * RING_W; }
  async function startRound() {
    round++; resetRings(); place(); phase = 'intro'; roundT = 0; dropT = melt ? 7 : 35;
    if (last) ctx.hud.banner(`Round ${round}`, { sub: 'Last car rolling scores', ms: 1300, center: round === 1 });
    else ctx.hud.banner(crown ? 'Crown Chase' : 'Meltdown', { sub: crown ? 'Bump the crown off whoever has it' : 'The arena falls away. Stay on!', ms: 2000, center: true });
    await ctx.wait(round === 1 ? 2.2 : 1.4); await ctx.hud.countdown(3);
    phase = 'play'; if (round === 1) A.music.play('action');
  }
  for (const c of cars) if (c.p) drive(c);
  startRound();

  /* ---------------- physics ---------------- */
  const isDown = (c, id) => c.p && ctx.btn(c.p, id);
  function dash(c) {
    if (!c.alive || c.dashCd > 0 || phase !== 'play') return;
    c.dashCd = c.free > 0 ? .35 : c.p ? 1.8 : 2.4; c.dashT = .45; c.dashAt = ctx.time;
    c.vx += Math.cos(c.h) * 15; c.vz += Math.sin(c.h) * 15;
    A.sfx('whoosh', { pitch: .8, vol: .6 }); if (c.p) ctx.buzz(c.p, 40);
    st.particles.burst(new THREE.Vector3(c.x - Math.cos(c.h) * 1.2, .5, c.z - Math.sin(c.h) * 1.2), { n: 18, colors: [c.color, 0xffffff], speed: 5, life: .45, gravity: 0 });
  }
  function ai(c, dt) {
    c.aiT -= dt;
    if (c.aiT <= 0 || !c.target || !c.target.alive) {
      const others = cars.filter((o) => o !== c && o.alive);
      c.target = crown && crownCar && crownCar !== c ? crownCar : (crown && crownLoose ? null : others.sort((a, b) => Math.hypot(a.x - c.x, a.z - c.z) - Math.hypot(b.x - c.x, b.z - c.z))[Math.random() < .7 ? 0 : 1] || others[0]);
      c.aiT = rand(.8, 1.6);
    }
    let tx = 0, tz = 0;
    if (crown && crownLoose) { tx = crownLoose.x; tz = crownLoose.z; } else if (c.target) { tx = c.target.x; tz = c.target.z; }
    const d = Math.hypot(c.x, c.z);
    if (d > arenaR - 2.6 && (c.x * Math.cos(c.h) + c.z * Math.sin(c.h)) > 0) { tx = 0; tz = 0; }           // keep away from the edge
    let want = Math.atan2(tz - c.z, tx - c.x) - c.h; while (want > Math.PI) want -= Math.PI * 2; while (want < -Math.PI) want += Math.PI * 2;
    const skill = .75 + ctx.D * .25;
    return { steer: clamp(want * 1.6, -1, 1) * skill, go: Math.abs(want) < 1.4, dash: c.target && Math.abs(want) < .25 && Math.hypot(tx - c.x, tz - c.z) < 5.5 && Math.random() < dt * 2.2 * skill };
  }
  function knockOut(c) {
    c.alive = false; c.vy = 2; c.fall = .001; c.spin = rand(-4, 4);
    A.sfx('boom', { vol: .5, pitch: 1.3 }); st.shake(.25);
    st.particles.burst(new THREE.Vector3(c.x, .4, c.z), { n: 30, colors: [c.color, 0xffffff, 0xf6c453], speed: 7, life: .8 });
    if (c.p) { ctx.buzz(c.p, 'bad'); ctx.tell(c.p, 'Off the edge!', 'bad'); if (!crown) sideline(c); }
    const by = c.lastHit && ctx.time - c.lastHitT < 3.5 ? c.lastHit : null;
    if (by && by !== c) { by.ko++; if (by.p && melt) ctx.hud.score(by.p, by.ko); if (by.p) ctx.buzz(by.p, [30, 30, 30]); }
    ctx.hud.banner(by ? `${by.name} knocked out ${c.name}` : `${c.name} fell off`, { ms: 1100 });
    if (crown && crownCar === c) { crownCar = null; crownLoose = { x: 0, z: 0 }; }
    if (crown) c.respawn = 2.2;
    if (melt) c.survived = roundT;
  }
  function collide(a, b) {
    const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz), min = CAR_R * (a.size + b.size);
    if (d >= min || d < 1e-4) return;
    const nx = dx / d, nz = dz / d, push = (min - d) / 2;
    a.x -= nx * push; a.z -= nz * push; b.x += nx * push; b.z += nz * push;
    const rel = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz; if (rel <= 0) return;
    const ma = (a.dashT > 0 ? 2.4 : 1) * (a.giant > 0 ? 2.6 : 1), mb = (b.dashT > 0 ? 2.4 : 1) * (b.giant > 0 ? 2.6 : 1), e = 1.35;               // bouncy: bumper cars throw each other
    const j = (1 + e) * rel / (1 / ma + 1 / mb);
    a.vx -= j / ma * nx; a.vz -= j / ma * nz; b.vx += j / mb * nx; b.vz += j / mb * nz;
    a.lastHit = b; b.lastHit = a; a.lastHitT = b.lastHitT = ctx.time;
    if (rel > 3) {
      A.sfx('thwack', { pitch: clamp(1.4 - rel * .04, .7, 1.3), vol: clamp(rel / 14, .3, 1) });
      st.particles.burst(new THREE.Vector3(a.x + nx * CAR_R, .6, a.z + nz * CAR_R), { n: Math.round(6 + rel), colors: [0xffffff, 0xf6c453], speed: 3 + rel * .3, life: .35 });
      if (rel > 9) st.shake(.12); a.kick = b.kick = Math.min(.6, rel * .04);
      for (const [x, y] of [[a, b], [b, a]]) if (x.p && x.dashT > 0 && y.dashT <= 0 && rel > 12) { const [sx, sy] = st.project(V(y.x, 2, y.z)); ctx.perfect(x.p, 'Smash!', sx, sy); break; }
      for (const c of [a, b]) if (c.p) ctx.buzz(c.p, Math.round(clamp(rel * 6, 20, 90)));
    }
    if (crown && rel > 5) {
      if (crownCar === b && a.alive) { crownCar = a; ctx.hud.banner(`${a.name} stole the crown!`, { ms: 1000 }); A.sfx('coin'); }
      else if (crownCar === a && b.alive) { crownCar = b; ctx.hud.banner(`${b.name} stole the crown!`, { ms: 1000 }); A.sfx('coin'); }
    }
  }
  function dropRing() {
    const outer = rings.filter((r) => r.alive).pop();
    if (!outer || rings.filter((r) => r.alive).length <= (melt ? 1 : 2)) return false;
    outer.warn = 1.6; A.sfx('tick', { pitch: .6 }); return true;
  }

  function endRound(winner) {
    phase = 'done';
    if (winner) { winner.wins++; if (winner.p) ctx.hud.score(winner.p, winner.wins); ctx.hud.banner(`${winner.name} wins round ${round}!`, { ms: 1600, center: true }); A.sfx('win', { vol: .6 }); }
    else ctx.hud.banner('Nobody left!', { ms: 1400 });
    const champ = cars.find((c) => c.wins >= 3);
    setTimeout(() => { if (champ || round >= 7) finish(); else startRound(); }, 2600);
  }
  function finish() {
    if (over) return; over = true; A.music.stop(.8); ctx.hud.timer(null);
    const ranking = cars.filter((c) => c.p).map((c) => {
      const score = last ? c.wins * 100 + c.ko : crown ? Math.round(c.hold) : Math.round(c.survived * 10) + c.ko * 50 + (c.alive ? 1000 : 0);
      const line = last ? `${c.wins} rounds · ${c.ko} knock-outs` : crown ? `${Math.round(c.hold)} s with the crown · ${c.ko} knock-outs` : `${c.alive ? 'Last one standing' : `Lasted ${Math.round(c.survived)} s`} · ${c.ko} knock-outs`;
      return { p: c.p, score, line, best: ctx.best(c.p, score) };
    }).sort((a, b) => b.score - a.score);
    ctx.finish({ ranking });
  }

  /* ---------------- loop ---------------- */
  const camPos = new THREE.Vector3(0, 30, 25), look = new THREE.Vector3();
  return {
    update(dt) {
      dt = Math.min(dt, .05);
      if (phase === 'play') {
        roundT += dt;
        if (crown) { timeLeft -= dt; ctx.hud.timer(timeLeft); if (timeLeft <= 0) { phase = 'done'; finish(); } }
        ctx.heat(crown ? 1 - timeLeft / 100 : .4 + roundT / 60);
        upT -= dt; if (upT <= 0 && ups.length < 3) { upT = rand(5, 8); const k = pick(Object.keys(POWER)), a = rand(0, 6.28), d = Math.sqrt(Math.random()) * (arenaR - 2), g = new THREE.Group(); mesh(new THREE.IcosahedronGeometry(.62, 0), new THREE.MeshStandardMaterial({ color: POWER[k][1], emissive: POWER[k][1], emissiveIntensity: .8, roughness: .2 }), 0, 0, 0, g); g.add(glowSprite(POWER[k][1], 3.4, .6)); const tx = new THREE.Sprite(new THREE.SpriteMaterial({ map: textTexture(POWER[k][0], { size: 72, color: '#ffffff' }), transparent: true, depthTest: false })); { const u = tx.material.map.userData; tx.scale.set(1.1 * u.w / u.h, 1.1, 1); } tx.position.y = 1.5; g.add(tx); g.position.set(Math.cos(a) * d, 14, Math.sin(a) * d); scene.add(g); ups.push({ g, k }); }
        if (roundT > (melt ? 14 : 12) && arenaR > RING_W * 2.5) { if (!arm.visible) { arm.visible = true; A.sfx('whistle'); ctx.hud.banner('Sweeper!', { sub: 'Drive ahead of the arm', ms: 1200 }); armA = rand(0, 6.28); } armY += (0 - armY) * Math.min(1, dt * 2); armV += ((.75 + Math.min(.7, roundT * .01)) * D - armV) * dt * .5; } else if (arm.visible) { armY -= dt * 3; armV *= .98; if (armY < -4) arm.visible = false; }
        if (!crown) { dropT -= dt; if (dropT <= 0) { dropT = melt ? Math.max(4.5, 8 / D) : 6; dropRing(); } }
      }
      // rings: warning flash, then fall away
      for (const r of rings) {
        if (r.warn > 0) { r.warn -= dt; r.edgeMat.emissive.setHex(Math.sin(r.warn * 18) > 0 ? 0xff3b30 : 0x330000); r.edgeMat.emissiveIntensity = 3; if (r.warn <= 0) { r.alive = false; r.fall = .001; A.sfx('boom', { pitch: .5, vol: .5 }); st.shake(.2); } }
        if (r.fall) { r.vy -= 18 * dt; r.g.position.y += r.vy * dt; r.fall += dt; if (r.fall > 3) r.g.visible = false; }
      }
      if (fx) fx.tick(dt); if (lava) lava.material.map.offset.x += dt * .004;
      armA += armV * dt; arm.position.y = armY; arm.rotation.y = -armA; if (arm.visible && armY > -.4 && phase === 'play') for (const c of cars) if (c.alive) { const ux = Math.cos(armA), uz = Math.sin(armA), al = c.x * ux + c.z * uz, ac = -c.x * uz + c.z * ux, reach = .3 + CAR_R * c.size; if (al > .4 && al < 11.6 && Math.abs(ac) < reach) { const sg = Math.sign(ac) || 1, v = armV * al; c.x += -uz * (sg * reach - ac); c.z += ux * (sg * reach - ac); const vn = -c.vx * uz + c.vz * ux; const nv = sg > 0 ? Math.max(vn, v * 1.35 + 2.5) : Math.min(vn, -1.5); c.vx += -uz * (nv - vn); c.vz += ux * (nv - vn); if (sg > 0 && nv - vn > 3) { A.sfx('thwack', { pitch: .7, vol: .5 }); if (c.p) ctx.buzz(c.p, 'hit'); c.kick = .3; } } }
      for (const u of ups) { u.g.position.y += (1.1 + Math.sin(ctx.time * 3) * .12 - u.g.position.y) * Math.min(1, dt * 5); u.g.rotation.y += dt * 1.4; const d = Math.hypot(u.g.position.x, u.g.position.z); if (d > arenaR) { u.dead = true; scene.remove(u.g); } else for (const c of cars) if (c.alive && Math.hypot(c.x - u.g.position.x, c.z - u.g.position.z) < 1.6 * c.size) { grab(c, u); break; } } for (let i = ups.length - 1; i >= 0; i--) if (ups[i].dead) ups.splice(i, 1);
      for (const b of balls) { b.y -= 26 * dt; b.g.position.y = b.y; b.sh.scale.setScalar(.3 + Math.max(0, b.y) / 22 * .9); if (b.y < .5) { b.dead = true; scene.remove(b.g, b.sh); shock(b.g.position.x, b.g.position.z, 4, 11, b.c); } } for (let i = balls.length - 1; i >= 0; i--) if (balls[i].dead) balls.splice(i, 1);
      for (const c of cars) if (c.outUi && c.p.connected) { c.drop = Math.max(0, c.drop - dt); const [x, y] = ctx.aim(c.p, []); ctx.cursor(c.p, x, y, { size: 1, ring: 1 - c.drop / 3, dim: c.drop > 0, label: c.name }); }
      arenaR = (rings.filter((r) => r.alive).pop() || rings[0]).r1;
      // drive
      for (const c of cars) {
        c.dashCd -= dt; c.dashT -= dt; c.giant -= dt; c.free -= dt; c.kick = Math.max(0, (c.kick || 0) - dt); c.size += ((c.giant > 0 ? 1.55 : 1) - c.size) * Math.min(1, dt * 6); c.g.scale.setScalar(c.size);
        if (c.alive) {
          let steer = 0, go = false, wantDash = false;
          if (phase === 'play') {
            if (c.p) { if (c.p.connected) { steer = clamp(c.p.m.steer, -1.1, 1.1); go = isDown(c, 'go'); } }
            else { const a = ai(c, dt); steer = a.steer; go = a.go; wantDash = a.dash; }
          }
          if (wantDash) dash(c);
          const sp = Math.hypot(c.vx, c.vz);
          c.h += steer * (2.6 + Math.min(1.2, sp * .08)) * dt;
          const fx = Math.cos(c.h), fz = Math.sin(c.h);
          if (go) { c.vx += fx * 20 * dt; c.vz += fz * 20 * dt; }
          // grip: sideways sliding fades quickly (but not instantly: you drift after a hit)
          const fwd = c.vx * fx + c.vz * fz, side = -c.vx * fz + c.vz * fx;
          const f2 = fwd * Math.exp(-dt * (go ? .8 : 1.6)), s2 = side * Math.exp(-dt * 3.2 * L.grip * (c.kick > 0 ? .35 : 1));
          c.vx = fx * f2 - fz * s2; c.vz = fz * f2 + fx * s2;
          const cap = c.dashT > 0 || c.kick > 0 ? 24 : 11, sp2 = Math.hypot(c.vx, c.vz); if (sp2 > cap) { c.vx *= cap / sp2; c.vz *= cap / sp2; }
          c.x += c.vx * dt; c.z += c.vz * dt;
          if (Math.hypot(c.x, c.z) > arenaR + .2 && phase !== 'intro') knockOut(c);
          else if (phase === 'intro') { const d = Math.hypot(c.x, c.z); if (d > arenaR - 1) { c.x *= (arenaR - 1) / d; c.z *= (arenaR - 1) / d; } }
        } else if (c.fall) {
          c.fall += dt; c.vy -= 22 * dt; c.x += c.vx * dt * .6; c.z += c.vz * dt * .6; c.g.position.y += c.vy * dt; c.g.rotation.z += c.spin * dt;
          if (c.fall > 2.5) c.g.visible = false;
          if (crown && c.respawn > 0) { c.respawn -= dt; if (c.respawn <= 0) { const a = rand(0, Math.PI * 2); c.x = Math.cos(a) * arenaR * .6; c.z = Math.sin(a) * arenaR * .6; c.vx = c.vz = 0; c.h = a + Math.PI; c.alive = true; c.fall = 0; c.g.visible = true; c.g.position.y = 0; c.g.rotation.set(0, 0, 0); c.lastHit = null; } }
        }
      }
      const live = cars.filter((c) => c.alive);
      for (let i = 0; i < live.length; i++) for (let j = i + 1; j < live.length; j++) collide(live[i], live[j]);
      // crown
      if (crown) {
        if (crownLoose) { crownMesh.position.set(crownLoose.x, 1.2 + Math.sin(ctx.time * 3) * .2, crownLoose.z); for (const c of live) if (Math.hypot(c.x - crownLoose.x, c.z - crownLoose.z) < 1.6) { crownCar = c; crownLoose = null; A.sfx('coin'); ctx.hud.banner(`${c.name} has the crown`, { ms: 900 }); break; } }
        if (crownCar) { crownMesh.position.set(crownCar.x, 2.75, crownCar.z); if (phase === 'play') { crownCar.hold += dt; if (crownCar.p) ctx.hud.score(crownCar.p, Math.floor(crownCar.hold)); } }
        crownMesh.rotation.y += dt * 1.5;
      }
      // round end checks
      if (phase === 'play' && !crown) {
        const humansIn = live.filter((c) => c.p).length;
        if (live.length <= 1 || (melt && humansIn === 0)) { for (const c of live) c.survived = roundT; if (last) endRound(live[0] || null); else { phase = 'done'; ctx.hud.banner(live[0] ? `${live[0].name} survives!` : 'Everyone fell!', { ms: 1600, center: true }); setTimeout(finish, 2000); } }
      }
      // draw cars
      for (const c of cars) {
        if (c.alive) { c.g.position.set(c.x, 0, c.z); c.g.rotation.y = -c.h; }
        c.body.emissive.set(c.color); c.body.emissiveIntensity = c.dashT > 0 ? .8 : (c === crownCar ? .25 + Math.sin(ctx.time * 6) * .1 : 0);
      }
      // camera: frame the action, never too close
      const cx = live.reduce((s, c) => s + c.x, 0) / Math.max(1, live.length), cz = live.reduce((s, c) => s + c.z, 0) / Math.max(1, live.length);
      look.lerp(new THREE.Vector3(cx * .3, 0, cz * .3), 1 - Math.exp(-dt * 2));
      const zoom = .78 + arenaR / (RINGS * RING_W) * .22;
      camera.position.set(look.x + camPos.x, camPos.y * zoom, look.z + camPos.z * zoom); camera.lookAt(look.x, -1, look.z + 2.2);
      st.render(dt);
    },
    onButton(p, id, down) { if (down && id === 'drop') dropBall(cars.find((k) => k.p === p)); if (down && id === 'dash') { const c = cars.find((k) => k.p === p); if (c) dash(c); } },
    onEvent(p, ev) { if ((ev.e === 'flick' && ev.dir === 'fwd') || ev.e === 'shake') { const c = cars.find((k) => k.p === p); if (c) { if (c.outUi) dropBall(c); else dash(c); } } },
    destroy() {},
  };
}
