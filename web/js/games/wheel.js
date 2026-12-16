/* Turbo Wheel (3D racing). Wheel grip: turn the phone to steer, right thumb GAS, left thumb BRAKE,
   shake to fire nitro once the bar is full. Tight corners need braking (tyres have a grip limit).
   Grand Prix: 3 laps vs rivals · Time Attack: 4 laps, a ghost drives your saved best lap ·
   Highway: endless traffic, one crash ends your run. Two players race split-screen. */
import { THREE, INK, inkMat, outline, paintMat, printLamp } from '../tv/stage3d.js';
import { clamp, rand, pick, store } from '../core/util.js';

const lapStr = (t) => { if (!isFinite(t)) return '–'; const m = Math.floor(t / 60), s = t - m * 60; return `${m}:${s.toFixed(1).padStart(4, '0')}`; };

export default async function create(ctx) {
  const ps = ctx.players, A = ctx.audio, D = ctx.D, mode = ctx.mode;
  const st = ctx.stage3d({ fov: 64, bg: 0x86cdf2, fogNear: 90, fogFar: 380, far: 700, hdr: 'day', hdrBackground: true });
  const { scene } = st;
  const HIGHWAY = mode === 'traffic';
  const HW = HIGHWAY ? 9 : 7.5, GRIP = 70 + 10 * (1.32 - D), MAXV = 56, NITROV = 76;
  const LAPS = mode === 'gp' ? 3 : 4;

  /* ---------- track ---------- */
  const grassTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.fillStyle = '#2f6b2c'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 2600; i++) { const v = Math.random(); g.fillStyle = v < .5 ? `rgba(20,60,22,${Math.random() * .35})` : `rgba(140,190,90,${Math.random() * .18})`; g.fillRect(Math.random() * 256, Math.random() * 256, 2 + Math.random() * 3, 2 + Math.random() * 3); }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(160, 160); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; })();
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(3000, 3000), new THREE.MeshStandardMaterial({ map: grassTex, roughness: .95, metalness: 0 })); ground.rotation.x = -Math.PI / 2; ground.position.y = -.05; scene.add(ground);
  const roadTex = (() => {
    const c = document.createElement('canvas'); c.width = 256; c.height = 256; const g = c.getContext('2d');
    g.fillStyle = '#2b2d33'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 2400; i++) { g.fillStyle = Math.random() < .5 ? `rgba(255,255,255,${Math.random() * .06})` : `rgba(0,0,0,${Math.random() * .12})`; g.fillRect(Math.random() * 256, Math.random() * 256, 1 + Math.random() * 2, 1 + Math.random() * 2); }
    for (const [x, col] of [[0, 1], [244, 1]]) for (let y = 0; y < 256; y += 32) { g.fillStyle = (y / 32) % 2 ? '#b8262a' : '#e9e9ec'; g.fillRect(x, y, 12, 32); }
    g.fillStyle = 'rgba(236,238,242,.85)'; if (HIGHWAY) { for (const x of [64, 128, 192]) for (let y = 0; y < 256; y += 64) g.fillRect(x - 3, y, 6, 34); } else for (let y = 0; y < 256; y += 64) g.fillRect(125, y, 6, 34);
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
  })();
  let L = 0, samples = null;
  const frame = (s) => {
    if (HIGHWAY) return { pos: new THREE.Vector3(0, 0, -s), fwd: new THREE.Vector3(0, 0, -1), right: new THREE.Vector3(1, 0, 0), curv: 0 };
    const sm = ((s % L) + L) % L, i = Math.floor(sm), f = sm - i, a = samples[i], b = samples[(i + 1) % samples.length];
    return { pos: a.pos.clone().lerp(b.pos, f), fwd: a.fwd.clone().lerp(b.fwd, f).normalize(), right: a.right.clone().lerp(b.right, f).normalize(), curv: a.curv + (b.curv - a.curv) * f };
  };
  let roadMesh = null;
  if (!HIGHWAY) {
    const P = [[0, 0], [0, -120], [30, -175], [95, -185], [145, -140], [128, -82], [172, -42], [228, -34], [258, 20], [222, 72], [150, 84], [92, 52], [40, 62]].map(([x, z]) => new THREE.Vector3(x * 1.35, 0, z * 1.35));
    const curve = new THREE.CatmullRomCurve3(P, true, 'centripetal');
    L = Math.floor(curve.getLength()); samples = [];
    for (let i = 0; i < L; i++) { const u = i / L; const pos = curve.getPointAt(u), fwd = curve.getTangentAt(u).setY(0).normalize(); samples.push({ pos, fwd, right: new THREE.Vector3().crossVectors(fwd, new THREE.Vector3(0, 1, 0)).normalize(), curv: 0 }); }
    for (let i = 0; i < L; i++) { const a = samples[(i - 3 + L) % L].fwd, b = samples[(i + 3) % L].fwd; samples[i].curv = -new THREE.Vector3().crossVectors(a, b).y / 6; }
    // ribbon
    const step = 2, n = Math.ceil(L / step), pos = [], uv = [], idx = [];
    for (let k = 0; k <= n; k++) { const s = Math.min(k * step, L), F = frame(s); for (const side of [-1, 1]) { const p = F.pos.clone().addScaledVector(F.right, side * (HW + 1)); pos.push(p.x, .02, p.z); uv.push(side < 0 ? 0 : 1, s / 16); } if (k < n) { const a = k * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    roadMesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: roadTex, side: THREE.DoubleSide, roughness: .85, metalness: 0 })); scene.add(roadMesh);
    // start gate
    const F0 = frame(0), gate = new THREE.Group();
    for (const s of [-1, 1]) { const post = new THREE.Mesh(new THREE.BoxGeometry(.8, 7, .8), inkMat(0x2a2d35, { metalness: .7, roughness: .35 })); post.position.set(s * (HW + 2), 3.5, 0); gate.add(post); }
    const bannerC = document.createElement('canvas'); bannerC.width = 512; bannerC.height = 96; const bg = bannerC.getContext('2d'); for (let x = 0; x < 512; x += 32) for (let y = 0; y < 96; y += 32) { bg.fillStyle = ((x + y) / 32) % 2 ? '#15161a' : '#eeeeef'; bg.fillRect(x, y, 32, 32); }
    const bt = new THREE.CanvasTexture(bannerC); bt.colorSpace = THREE.SRGBColorSpace;
    const ban = new THREE.Mesh(new THREE.BoxGeometry(HW * 2 + 5, 1.6, .4), [inkMat(0x2a2d35), inkMat(0x2a2d35), inkMat(0x2a2d35), inkMat(0x2a2d35), new THREE.MeshStandardMaterial({ map: bt, roughness: .5 }), new THREE.MeshStandardMaterial({ map: bt, roughness: .5 })]); ban.position.y = 7; gate.add(ban);
    gate.position.copy(F0.pos); gate.rotation.y = Math.atan2(-F0.fwd.x, -F0.fwd.z); scene.add(gate);
    // scenery: trees and stands away from the road
    const far = (x, z, m) => { for (let i = 0; i < L; i += 4) { const p = samples[i].pos; if ((p.x - x) ** 2 + (p.z - z) ** 2 < m * m) return false; } return true; };
    const trunk = inkMat(0x4a3424, { roughness: .9 }), leafA = inkMat(0x1d4a2a, { roughness: .85 }), leafB = inkMat(0x2b5e33, { roughness: .85 });
    for (let i = 0; i < 170; i++) { const x = rand(-120, 460), z = rand(-330, 200); if (!far(x, z, HW + 6)) continue; const t = new THREE.Group(); const tr = new THREE.Mesh(new THREE.CylinderGeometry(.35, .5, 3, 6), trunk); tr.position.y = 1.5; t.add(tr); const lf = new THREE.Mesh(new THREE.ConeGeometry(rand(2.2, 3.4), rand(5, 8), 7), Math.random() < .5 ? leafA : leafB); lf.position.y = 5.5; t.add(lf); outline(lf, 1.05); t.position.set(x, 0, z); scene.add(t); }
    const F1 = frame(L * .02); for (let r = 0; r < 3; r++) { const sb = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.2 + r * 1.2, 40), inkMat(r % 2 ? 0x2a2f3a : 0x8a1d2a, { roughness: .6 })); sb.position.copy(F1.pos).addScaledVector(F1.right, -(HW + 6 + r * 2.4)); sb.position.y = (1.2 + r * 1.2) / 2; sb.rotation.y = Math.atan2(-F1.fwd.x, -F1.fwd.z); scene.add(sb); outline(sb, 1.01); }
  } else {
    roadTex.repeat.set(1, 120);
    roadMesh = new THREE.Mesh(new THREE.PlaneGeometry(HW * 2 + 2, 1920), new THREE.MeshStandardMaterial({ map: roadTex, roughness: .85, metalness: 0 })); roadMesh.rotation.x = -Math.PI / 2; roadMesh.position.y = .02; scene.add(roadMesh);
    for (const s of [-1, 1]) { const rail = new THREE.Mesh(new THREE.BoxGeometry(.4, .9, 1920), inkMat(INK.paper)); rail.position.set(s * (HW + 2), .45, 0); roadMesh.userData[s] = rail; scene.add(rail); }
  }
  const hwProps = []; // recycled roadside things on the highway
  if (HIGHWAY) for (let i = 0; i < 60; i++) { const lf = new THREE.Mesh(new THREE.ConeGeometry(rand(2.4, 3.6), rand(6, 9), 7), inkMat(Math.random() < .5 ? 0x1d4a2a : 0x2b5e33, { roughness: .85 })); outline(lf, 1.05); const s = Math.random() < .5 ? -1 : 1; lf.position.set(s * rand(HW + 7, HW + 40), 4, -i * 16); scene.add(lf); hwProps.push(lf); }

  /* ---------- cars ---------- */
  /* A sports car: one smooth extruded body (clear-coat paint), a tinted glass canopy, chrome-rim wheels,
     lit head and tail lights and a carbon rear wing. Geometry is built once and shared by every car. */
  const CAR = (() => {
    const prof = (pts) => { const sh = new THREE.Shape(); pts.forEach(([x, y], i) => (i ? sh.lineTo(x, y) : sh.moveTo(x, y))); return sh; };
    const ext = (shape, width, bevel) => { const g = new THREE.ExtrudeGeometry(shape, { depth: width - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments: 6 });
      g.rotateY(Math.PI / 2); g.computeBoundingBox(); const bb = g.boundingBox; g.translate(-(bb.min.x + bb.max.x) / 2, 0, -(bb.min.z + bb.max.z) / 2); g.computeVertexNormals(); return g; };
    // side profile, front of the car at +x (becomes -z: forward) and rear at -x
    const body = ext(prof([[2.25, .34], [2.3, .56], [2.05, .7], [1.1, .84], [.45, .9], [-.9, .92], [-1.75, .9], [-2.2, .86], [-2.24, .5], [-2.1, .3], [1.9, .3]]), 2.0, .14);
    const cabin = ext(prof([[.6, .86], [-.05, 1.28], [-.85, 1.3], [-1.55, .94], [-1.35, .86]]), 1.56, .1);
    const tire = new THREE.CylinderGeometry(.43, .43, .36, 20); tire.rotateZ(Math.PI / 2);
    const rim = new THREE.CylinderGeometry(.29, .29, .38, 10); rim.rotateZ(Math.PI / 2);
    const hub = new THREE.CylinderGeometry(.09, .09, .4, 8); hub.rotateZ(Math.PI / 2);
    return { body, cabin, tire, rim, hub, head: new THREE.BoxGeometry(.5, .1, .08), tail: new THREE.BoxGeometry(1.7, .09, .06), wing: new THREE.BoxGeometry(1.9, .06, .42), strut: new THREE.BoxGeometry(.07, .28, .18), diff: new THREE.BoxGeometry(1.9, .22, .12), skirt: new THREE.BoxGeometry(2.04, .16, 3.4),
      glass: new THREE.MeshPhysicalMaterial({ color: 0x0b1018, roughness: .06, metalness: .6, clearcoat: 1, envMapIntensity: 1.6 }),
      rubber: new THREE.MeshStandardMaterial({ color: 0x141518, roughness: .92, metalness: 0 }), chrome: new THREE.MeshStandardMaterial({ color: 0xc9ced8, roughness: .18, metalness: 1 }),
      carbon: new THREE.MeshStandardMaterial({ color: 0x17191f, roughness: .45, metalness: .3 }),
      headM: new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xf2f6ff, emissiveIntensity: 2.2 }), tailM: new THREE.MeshStandardMaterial({ color: 0x400000, emissive: 0xff2a2a, emissiveIntensity: 2.4 }) };
  })();
  function makeCar(hex, ghost = false) {
    const g = new THREE.Group();
    const gm = ghost ? new THREE.MeshBasicMaterial({ color: hex, transparent: true, opacity: .3, depthWrite: false }) : null;
    const add = (geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, gm || mat); m.position.set(x, y, z); g.add(m); return m; };
    add(CAR.body, paintMat(hex));
    add(CAR.cabin, CAR.glass);
    if (!ghost) {
      add(CAR.skirt, CAR.carbon, 0, .3, .05);
      for (const [x, z] of [[-.98, -1.42], [.98, -1.42], [-.98, 1.38], [.98, 1.38]]) { add(CAR.tire, CAR.rubber, x, .43, z); add(CAR.rim, CAR.chrome, x * 1.005, .43, z); add(CAR.hub, CAR.carbon, x * 1.01, .43, z); }
      for (const x of [-.62, .62]) add(CAR.head, CAR.headM, x, .64, -2.37);
      add(CAR.tail, CAR.tailM, 0, .76, 2.37); add(CAR.diff, CAR.carbon, 0, .42, 2.33);
      add(CAR.wing, CAR.carbon, 0, 1.2, 1.95); for (const x of [-.6, .6]) add(CAR.strut, CAR.carbon, x, 1.02, 1.95);
      for (const x of [-.82, .82]) { const glow = printLamp(0xff2a2a, .7); glow.position.set(x, .76, 2.45); glow.material.opacity = .45; g.add(glow); }
    }
    const flame = printLamp(0x6fb6ff, 2.2); flame.position.set(0, .55, 2.8); flame.visible = false; g.add(flame); g.userData.flame = flame;
    scene.add(g); return g;
  }
  const cars = [];
  const RIVAL_INKS = [0x1f6fd1, 0x6b4bd6, 0xe0661a, 0xe8e8ec, 0x1a8a55, 0xb0123f, 0x23262e];
  ps.forEach((p, i) => cars.push({ p, m: makeCar(p.color.hex), s: -6 - i * 9, lat: (i % 2 ? 3 : -3), h: 0, v: 0, nitro: 0, nitroT: 0, lap: 0, lapStart: 0, laps: [], done: false, place: 0, crashed: false, pass: 0, cam: new THREE.PerspectiveCamera(64, 16 / 9, .1, 700), camPos: null, rec: [] }));
  if (mode === 'gp') for (let i = ps.length; i < 6; i++) cars.push({ ai: true, name: pick(['Rocket Ravi', 'Lightning Lata', 'Turbo Tara', 'Swift Sam', 'Diesel Dev', 'Zoom Zoya']), m: makeCar(RIVAL_INKS[i % RIVAL_INKS.length]), s: -6 - i * 9, lat: (i % 2 ? 3 : -3), h: 0, v: 0, skill: rand(.9, 1) * (.9 + .07 * D), lane: rand(-3, 3), lap: 0, done: false });
  { const used = new Set(); for (const c of cars) if (c.ai) { while (used.has(c.name)) c.name = pick(['Rocket Ravi', 'Lightning Lata', 'Turbo Tara', 'Swift Sam', 'Diesel Dev', 'Zoom Zoya', 'Pace Priya']); used.add(c.name); } }
  const humans = cars.filter((c) => c.p);

  // ghost (time attack)
  const GKEY = 'wheel.ghost';
  let ghostData = mode === 'time' ? store.get(GKEY, null) : null; let ghost = null;
  if (mode === 'time' && ghostData && ghostData.L === L) ghost = makeCar(0xffffff, true); else ghostData = null;

  // traffic (highway)
  const traffic = [];
  const LANES = [-6.75, -2.25, 2.25, 6.75];
  function spawnTraffic(atS) { const lane = pick(LANES); if (traffic.some((t) => Math.abs(t.s - atS) < 14 && t.lat === lane)) return; traffic.push({ s: atS, lat: lane, v: rand(20, 34), m: makeCar(pick(RIVAL_INKS)), passed: new Set() }); }

  /* ---------- HUD / phones ---------- */
  ctx.hud.players(ps, { digits: 3 });
  if (humans.length > 1) { const d = document.createElement('div'); d.style.cssText = 'position:absolute;left:calc(50% - .4rem);top:15rem;bottom:0;width:.8rem;background:#111;pointer-events:none'; ctx.hud.add(d); }
  for (const c of humans) ctx.layout(c.p, { kind: 'wheel', hint: 'Turn to steer · shake for nitro', touch: { mode: 'steer', extra: [{ e: 'shake', label: 'Nitro' }], hint: 'Left thumb steers · GAS and BRAKE on the right' }, buttons: [{ id: 'brake', label: 'BRAKE', side: 'left', alt: true }, { id: 'gas', label: 'GAS', sub: 'hold', side: 'right' }], meter: { value: 0, label: 'Nitro', ink: '#ffb000' } });
  let phase = 'grid', raceT = 0, over = false, finishWait = 0, hudT = 0;
  const engine = A.loop('engine');

  (async () => {
    ctx.hud.banner({ gp: 'Grand Prix', time: 'Time Attack', traffic: 'Highway' }[mode], { sub: 'Phone sideways like a wheel · tap Centre while holding it level', ms: 2800 });
    A.music.play('action'); await ctx.wait(3); await ctx.hud.countdown(3); phase = 'race';
    for (const c of humans) c.lapStart = 0;
  })();

  function ord(n) { return n + (['th', 'st', 'nd', 'rd'][(n % 100 - 20) % 10] || ['th', 'st', 'nd', 'rd'][n % 100] || 'th'); }
  function carWorld(c) { const F = frame(c.s); const pos = F.pos.clone().addScaledVector(F.right, c.lat); return { F, pos }; }

  function stepCar(c, dt) {
    const F = frame(c.s);
    let gas = 0, brake = 0, steer = 0;
    if (c.p) { if (phase === 'race' && !c.done && !c.crashed && c.p.connected) { gas = ctx.btn(c.p, 'gas') ? 1 : 0; brake = ctx.btn(c.p, 'brake') ? 1 : 0; steer = clamp(c.p.m.steer, -1.1, 1.1); const assist = ctx.diff === 'easy' ? .55 : ctx.diff === 'hard' ? 0 : .3; steer = clamp(steer + (F.curv / .075) * assist * (1 - Math.abs(steer) * .5), -1.1, 1.1); } }
    else if (phase === 'race') { // AI: aim for its lane, brake for corners ahead
      const ahead = Math.max(...[10, 20, 30].map((d) => Math.abs(frame(c.s + d).curv)));
      const vt = Math.min(MAXV * c.skill, Math.sqrt(GRIP / Math.max(ahead, .002)) * .96 * c.skill);
      const lead = Math.max(...humans.map((hc) => hc.s)); const rubber = clamp((lead - c.s) / 120, -.08, .1);
      gas = c.v < vt * (1 + rubber) ? 1 : 0; brake = c.v > vt * 1.08 ? 1 : 0;
      const wantLat = c.lane - Math.sign(F.curv) * 2.5; const wantH = clamp((wantLat - c.lat) * .06, -.25, .25);
      steer = clamp((F.curv + (wantH - c.h) * .9) / .075, -1, 1);
    }
    const nitroOn = c.nitroT > 0; c.nitroT = Math.max(0, (c.nitroT || 0) - dt);
    const top = nitroOn ? NITROV : MAXV;
    const off = Math.abs(c.lat) > HW;
    const vmax = off ? 24 : top;
    if (gas) c.v += (nitroOn ? 30 : 17) * dt * (1 - c.v / (vmax + 1)); else c.v -= 5 * dt;
    if (brake) c.v -= 42 * dt;
    if (c.v > vmax) c.v -= (off ? 40 : 12) * dt;
    c.v = clamp(c.v, 0, NITROV);
    // steering with a grip limit: the path curvature you ask for is capped by speed
    const want = steer * .075; const cap = GRIP / Math.max(c.v * c.v, 1);
    const pathK = clamp(want, -cap, cap); c.slide = Math.abs(want) > cap && c.v > 20 ? Math.min(1, (Math.abs(want) - cap) / cap) : 0;
    const assist = c.p ? (ctx.diff === 'easy' ? 1.6 : ctx.diff === 'normal' ? 1 : .6) : 2;
    c.h += (pathK - F.curv) * c.v * dt - c.h * assist * dt * (steer === 0 ? 1.6 : .5);
    c.h = clamp(c.h, -.9, .9);
    c.lat += Math.sin(c.h) * c.v * dt;
    c.s += Math.cos(c.h) * c.v * dt;
    const wall = HW + (HIGHWAY ? 1.4 : 3);
    if (Math.abs(c.lat) > wall) { c.lat = Math.sign(c.lat) * wall; c.h *= -.3; if (c.v > 18) { A.sfx('thwack', { pitch: .5, vol: .6 }); if (c.p) { ctx.buzz(c.p, 60); st.shake(.15); } } c.v *= .7; }
  }

  function bump(a, b) {
    const ds = a.s - b.s, dl = a.lat - b.lat;
    if (Math.abs(ds) < 4.3 && Math.abs(dl) < 2.2) {
      const push = (2.2 - Math.abs(dl)) / 2 * Math.sign(dl || 1); a.lat += push; b.lat -= push;
      if (ds > 0) { b.v *= .94; } else { a.v *= .94; }
      if (a.p || b.p) A.sfx('thwack', { pitch: .7, vol: .5 });
    }
  }

  function finishCar(c) {
    c.done = true; c.finishT = raceT;
    if (c.p) { const place = cars.filter((o) => o.done).length; c.place = place; ctx.hud.status(c.p, mode === 'gp' ? `Finished ${ord(place)}` : `Best ${lapStr(Math.min(...c.laps))}`, 'good'); ctx.say(mode === 'gp' ? `${c.p.name} finishes ${ord(place)}` : `${c.p.name} is done`); A.sfx('win'); finishWait = finishWait || 25; }
  }

  function end() {
    if (over) return; over = true; engine && engine.stop(); A.music.stop(.8); ctx.hud.timer(null);
    let ranking;
    if (mode === 'gp') {
      const order = [...cars].sort((a, b) => (a.done && b.done) ? a.finishT - b.finishT : a.done ? -1 : b.done ? 1 : b.s - a.s);
      ranking = order.map((c, i) => ({ p: c.p, name: c.p ? undefined : c.name, score: 100 - i, display: i + 1, line: c.done ? `${lapStr(c.finishT)}` : 'Did not finish' }));
    } else if (mode === 'time') {
      ranking = humans.map((c) => { const b = c.laps.length ? Math.min(...c.laps) : Infinity; return { p: c.p, score: isFinite(b) ? Math.round(100000 - b * 100) : 0, display: lapStr(b), line: `Best lap ${lapStr(b)} · ${c.laps.length} laps`, best: isFinite(b) && ctx.best(c.p, Math.round(b * 10), true) }; }).sort((a, b) => b.score - a.score);
    } else ranking = humans.map((c) => ({ p: c.p, score: c.score | 0, line: `${Math.round(c.s)} m · ${c.pass} cars passed`, best: ctx.best(c.p, c.score | 0) })).sort((a, b) => b.score - a.score);
    ctx.finish({ ranking });
  }

  /* ---------- loop ---------- */
  return {
    update(dt) {
      if (phase === 'race' && !over) raceT += dt;
      for (const c of cars) stepCar(c, dt);
      for (let i = 0; i < cars.length; i++) for (let j = i + 1; j < cars.length; j++) bump(cars[i], cars[j]);

      if (phase === 'race' && !over) {
        for (const c of humans) {
          if (c.done || c.crashed) continue;
          c.nitro = Math.min(1, (c.nitro || 0) + dt / 11);
          if (!HIGHWAY) {
            const lap = Math.floor(c.s / L);
            if (c.s >= 0 && mode === 'time') { const lt = raceT - c.lapStart, k = Math.floor((c.s - lap * L) / 4); if (!c.rec[k]) c.rec[k] = [Math.round(lt * 100) / 100, Math.round(c.lat * 10) / 10]; }
            if (lap > c.lap) {
              const lt = raceT - c.lapStart; c.laps.push(lt); c.lapStart = raceT; c.lap = lap;
              if (mode === 'time') {
                const best = ghostData ? ghostData.t : Infinity;
                if (lt < best && c.rec.length > L / 4 * .9) { ghostData = { L, t: lt, rec: c.rec }; store.set(GKEY, ghostData); if (!ghost) ghost = makeCar(0xffffff, true); ctx.hud.banner('New best lap!', { sub: lapStr(lt), ms: 1500 }); A.sfx('coin'); }
                else ctx.hud.banner(`Lap ${lapStr(lt)}`, { ms: 1100 });
                c.rec = [];
              } else if (lap < LAPS) ctx.hud.banner(lap === LAPS - 1 ? 'Final lap!' : `Lap ${lap + 1}`, { ms: 1100 });
              if (lap >= LAPS) finishCar(c);
            }
          } else {
            c.score = c.s / 10 + c.pass * 100;
            for (const t of traffic) { if (Math.abs(t.s - c.s) < 4.2 && Math.abs(t.lat - c.lat) < 2.1) { c.crashed = true; c.v = 0; A.sfx('boom'); st.shake(.5); ctx.hud.flash('#fff', .5); ctx.buzz(c.p, [200, 80, 200]); st.particles.burst(carWorld(c).pos, { n: 50, colors: [0xffb000, 0xe8341c, 0x111111], speed: 9 }); ctx.hud.status(c.p, 'Crashed', 'bad'); ctx.hud.out(c.p); break; } if (t.s < c.s - 4 && !t.passed.has(c)) { t.passed.add(c); c.pass++; A.sfx('coin', { vol: .4, pitch: 1 + (c.pass % 6) * .06 }); } }
            if (humans.every((h2) => h2.crashed)) { setTimeout(end, 1800); phase = 'end'; }
          }
        }
        for (const c of cars) if (c.ai && !c.done && c.s >= LAPS * L) { c.done = true; c.finishT = raceT; }
        if (!HIGHWAY && humans.every((c) => c.done)) { phase = 'end'; setTimeout(end, 1500); }
        if (finishWait) { finishWait -= dt; if (finishWait <= 0) { phase = 'end'; end(); } }
        if (HIGHWAY) {
          const lead = Math.max(...humans.map((c) => c.s)); const density = 1 + raceT / 25;
          if (traffic.filter((t) => t.s > lead).length < 6 * density * D) spawnTraffic(lead + rand(160, 260));
          for (const t of traffic) t.s += t.v * dt;
          for (let i = traffic.length - 1; i >= 0; i--) if (traffic[i].s < Math.min(...humans.map((c) => c.s)) - 60) { scene.remove(traffic[i].m); traffic.splice(i, 1); }
        }
        // places + phone meters, 4 times a second
        hudT -= dt; if (hudT <= 0) {
          hudT = .25; const order = [...cars].sort((a, b) => (b.done - a.done) || (b.s - a.s));
          for (const c of humans) {
            c.place = c.done ? c.place : order.indexOf(c) + 1;
            ctx.hud.score(c.p, Math.round(c.v * 3.6 * 1.4));
            if (!c.done && !c.crashed) ctx.hud.status(c.p, mode === 'gp' ? `${ord(c.place)} · lap ${Math.min(LAPS, c.lap + 1)}/${LAPS}` : mode === 'time' ? `lap ${c.lap + 1}/${LAPS} · ${lapStr(raceT - c.lapStart)}` : `${Math.round(c.score)} pts`, '');
            ctx.set(c.p, { meter: { value: c.nitro, label: c.nitroT > 0 ? 'NITRO!' : c.nitro >= 1 ? 'Shake for nitro!' : 'Nitro' } });
          }
          if (mode === 'gp') ctx.hud.timer(lapStr(raceT), { label: 'race time' });
        }
      }
      // place meshes
      for (const c of cars) {
        const { F, pos } = carWorld(c); c.m.position.copy(pos);
        const base = Math.atan2(-F.fwd.x, -F.fwd.z); c.m.rotation.set(0, base - c.h - (c.slide || 0) * .25 * Math.sign(c.h || 1), 0);
        if (c.m.userData.flame) c.m.userData.flame.visible = c.nitroT > 0;
        c.m.rotation.z = c.crashed ? .5 : 0;
      }
      for (const t of traffic) { const F = frame(t.s); t.m.position.copy(F.pos).addScaledVector(F.right, t.lat); t.m.rotation.y = 0; }
      if (ghost && ghostData && phase === 'race') {
        const c = humans[0], lt = raceT - c.lapStart, rec = ghostData.rec; let k = 0; while (k < rec.length - 1 && rec[k + 1] && rec[k + 1][0] <= lt) k++;
        const a = rec[k] || [0, 0], b = rec[k + 1] || a, f = b[0] > a[0] ? clamp((lt - a[0]) / (b[0] - a[0]), 0, 1) : 0;
        const s = c.lap * L + (k + f) * 4, F = frame(s); ghost.position.copy(F.pos).addScaledVector(F.right, a[1] + (b[1] - a[1]) * f); ghost.rotation.y = Math.atan2(-F.fwd.x, -F.fwd.z); ghost.visible = lt < ghostData.t + .5;
      }
      if (HIGHWAY) { const lead = Math.max(...humans.map((c) => c.s)); roadMesh.position.z = -(Math.floor(lead / 16) * 16) - 400; for (const s of [-1, 1]) roadMesh.userData[s].position.z = roadMesh.position.z; for (const t of hwProps) if (t.position.z > -lead + 40) t.position.z -= 960; }
      // engine note follows the fastest local player
      const vmax = Math.max(...humans.map((c) => c.v)); engine && engine.set({ pitch: .6 + vmax / 45, vol: .05 + vmax / 900 });
      // cameras
      for (const c of humans) {
        const { F, pos } = carWorld(c); const yaw = Math.atan2(-F.fwd.x, -F.fwd.z) - c.h * .6;
        const dir = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
        const want = pos.clone().addScaledVector(dir, -8.5).add(new THREE.Vector3(0, 3.4, 0));
        if (!c.camPos) c.camPos = want.clone(); c.camPos.lerp(want, 1 - Math.exp(-dt * 8));
        c.cam.position.copy(c.camPos); c.cam.lookAt(pos.clone().addScaledVector(dir, 8).add(new THREE.Vector3(0, 1, 0)));
        const fov = 60 + c.v / 6 + (c.nitroT > 0 ? 8 : 0); if (Math.abs(c.cam.fov - fov) > .2) { c.cam.fov += (fov - c.cam.fov) * .1; c.cam.updateProjectionMatrix(); }
      }
      if (humans.length > 1) st.renderSplit(dt, humans.map((c) => c.cam));
      else { st.camera.position.copy(humans[0].cam.position); st.camera.quaternion.copy(humans[0].cam.quaternion); if (st.camera.fov !== humans[0].cam.fov) { st.camera.fov = humans[0].cam.fov; st.camera.updateProjectionMatrix(); } st.render(dt); }
    },
    onEvent(p, ev) {
      if (ev.e !== 'shake' || phase !== 'race') return; const c = humans.find((x) => x.p === p);
      if (c && c.nitro >= 1 && !c.done && !c.crashed) { c.nitro = 0; c.nitroT = 3; A.sfx('power'); ctx.buzz(p, [40, 30, 80]); ctx.hud.status(p, 'NITRO!', 'good'); }
    },
    onPause() { engine && engine.set({ vol: 0 }); },
    destroy() { engine && engine.stop(); },
  };
}
