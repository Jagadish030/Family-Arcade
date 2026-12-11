/* Beat Slash (3D rhythm): blocks ride the beat toward you; swing the phone in the arrow's direction
   as each block reaches the line. Chains raise the multiplier (x2 at 8, x4 at 16, x8 at 32).
   The mode is the song: Monsoon 100 BPM, Night Bazaar 120, Cracker 140. Difficulty sets note density
   and the timing window. Lag from the phone is compensated automatically. */
import { THREE, INK, inkMat, flatMat, glowSprite, outline, printLamp } from '../tv/stage3d.js';
import { seeded, clamp } from '../core/util.js';

const DIRS = { up: [0, 1], down: [0, -1], left: [-1, 0], right: [1, 0], any: null };

function arrowTex(dir, color) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  g.fillStyle = color; g.fillRect(0, 0, 128, 128); g.fillStyle = 'rgba(255,255,255,.18)'; for (let y = 6; y < 128; y += 10) for (let x = 6; x < 128; x += 10) { g.beginPath(); g.arc(x, y, 2, 0, 7); g.fill(); }
  g.lineWidth = 10; g.strokeStyle = '#111'; g.strokeRect(5, 5, 118, 118);
  g.translate(64, 64);
  if (dir === 'any') { g.fillStyle = '#f4e9d4'; g.beginPath(); g.arc(0, 0, 20, 0, 7); g.fill(); g.lineWidth = 8; g.stroke(); }
  else { const r = { up: 0, right: Math.PI / 2, down: Math.PI, left: -Math.PI / 2 }[dir]; g.rotate(r); g.beginPath(); g.moveTo(0, -38); g.lineTo(36, 12); g.lineTo(14, 12); g.lineTo(14, 38); g.lineTo(-14, 38); g.lineTo(-14, 12); g.lineTo(-36, 12); g.closePath(); g.fillStyle = '#f4e9d4'; g.fill(); g.lineWidth = 8; g.strokeStyle = '#111'; g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export default async function create(ctx) {
  const ps = ctx.players, A = ctx.audio, D = ctx.D, track = ctx.mode, diff = ctx.diff;
  const st = ctx.stage3d({ fov: 60, bg: INK.blue, fogNear: 16, fogFar: 48, hdr: 'night' });
  const { scene, camera } = st;
  camera.position.set(0, 2.1, 3.4); camera.lookAt(0, .95, -9);
  const BPM = { monsoon: 100, bazaar: 120, cracker: 140 }[track] || 120, beat = 60 / BPM;
  const SPEED = 9 + (BPM - 100) * .05;               // world units / s
  const HITZ = -.6, LEAD = 26 / SPEED;                // blocks appear ~26 units out
  const WIN = { easy: .2, normal: .15, hard: .11 }[diff];
  const LANEX = ps.length > 1 ? [[-2.3, -1.6, -.9], [.9, 1.6, 2.3]] : [[-.7, 0, .7]];
  const ROWY = [.85, 1.55];

  /* ---------- world: a printed road of tiles, arches that pulse with the kick ---------- */
  const road = new THREE.Mesh(new THREE.PlaneGeometry(ps.length > 1 ? 7 : 4, 80), inkMat(INK.deep)); road.rotation.x = -Math.PI / 2; road.position.z = -38; scene.add(road);
  const lines = []; const lm = flatMat(INK.paper, { transparent: true, opacity: .5 });
  for (let i = 0; i < 24; i++) { const l = new THREE.Mesh(new THREE.PlaneGeometry(ps.length > 1 ? 7 : 4, .07), lm); l.rotation.x = -Math.PI / 2; l.position.y = .01; scene.add(l); lines.push(l); }
  const hitLine = new THREE.Mesh(new THREE.PlaneGeometry(ps.length > 1 ? 7 : 4, .16), flatMat(INK.gold)); hitLine.rotation.x = -Math.PI / 2; hitLine.position.set(0, .02, HITZ); scene.add(hitLine);
  const arches = [];
  for (let i = 0; i < 7; i++) {
    const g = new THREE.Group(); const w = ps.length > 1 ? 4.2 : 2.8;
    for (const s of [-1, 1]) { const col = new THREE.Mesh(new THREE.BoxGeometry(.35, 4.2, .35), inkMat(i % 2 ? INK.paper : INK.gold)); col.position.set(s * w, 2.1, 0); g.add(col); outline(col, 1.05); }
    const top = new THREE.Mesh(new THREE.BoxGeometry(w * 2 + .35, .35, .35), inkMat(i % 2 ? INK.paper : INK.gold)); top.position.y = 4.2; g.add(top); outline(top, 1.03);
    const lamp = printLamp(i % 2 ? 0xe4007c : 0xffb000, 1.1); lamp.position.y = 4.2; g.add(lamp);
    g.position.z = -4 - i * 6; scene.add(g); arches.push({ g, lamp });
  }

  /* ---------- notes ---------- */
  const rnd = seeded(BPM * 7 + (diff === 'hard' ? 3 : diff === 'easy' ? 1 : 2));
  const BARS = 28, intro = 2;
  const notes = [];
  const lastDir = ps.map(() => 'down');
  for (let bar = intro; bar < intro + BARS; bar++) {
    for (let b = 0; b < 4; b++) {
      const half = diff === 'hard' && (bar % 2 === 1) && rnd() < .5 ? [0, .5] : [0];
      for (const h of half) {
        if (diff === 'easy' && (b % 2 === 1) && rnd() < .7) continue;
        if (rnd() < .08) continue;
        ps.forEach((p, pi) => {
          let dir = lastDir[pi] === 'down' ? (rnd() < .7 ? 'up' : 'down') : (rnd() < .7 ? 'down' : 'up');
          const r = rnd(); if (r < .16) dir = 'left'; else if (r < .32) dir = 'right'; else if (r < .38 && diff !== 'hard') dir = 'any';
          lastDir[pi] = dir;
          const lane = dir === 'left' ? 2 : dir === 'right' ? 0 : Math.floor(rnd() * 3);
          notes.push({ t: (bar * 4 + b + h) * beat, p, pi, dir, lane, row: dir === 'up' ? 0 : dir === 'down' ? 1 : Math.floor(rnd() * 2), mesh: null, state: 'wait' });
        });
      }
    }
  }
  const songEnd = (intro + BARS) * 4 * beat + 1.5;
  const geo = new THREE.BoxGeometry(.48, .48, .48);
  const texCache = new Map();
  const matFor = (p, dir) => { const k = p.slot + dir; if (!texCache.has(k)) { const t = arrowTex(dir, p.color.hex); texCache.set(k, [inkMat(p.color.hex, { noCache: true }), new THREE.MeshBasicMaterial({ map: t })]); } return texCache.get(k); };

  const S = new Map(ps.map((p) => [p, { score: 0, combo: 0, best: 0, hits: 0, perfect: 0, miss: 0, total: notes.filter((n) => n.p === p).length }]));
  ctx.hud.players(ps, { digits: 6 });
  ctx.layout(null, { kind: 'buttons', hint: 'Sword grip. Swing in the direction of each arrow as the block hits the gold line.', buttons: [], big: 'Swing to the beat' });

  let started = false, over = false;
  (async () => {
    ctx.hud.banner({ monsoon: 'Monsoon', bazaar: 'Night Bazaar', cracker: 'Cracker' }[track] || 'Beat Slash', { sub: `${BPM} BPM · swing with the arrows`, ms: 2400 });
    await ctx.wait(2.6); A.music.stop(.1);
    A.music.onStep = (s) => { if (s % 4 === 0) pulse = 1; };
    A.music.play(track, { fade: .05 }); started = true;
  })();
  let pulse = 0;

  const mult = (c) => (c >= 32 ? 8 : c >= 16 ? 4 : c >= 8 ? 2 : 1);
  function slice(n, quality) {
    const s = S.get(n.p); n.state = 'hit';
    s.combo++; s.best = Math.max(s.best, s.combo); s.hits++; if (quality > .7) s.perfect++;
    s.score += Math.round((60 + 40 * quality) * mult(s.combo)); ctx.hud.score(n.p, s.score); ctx.hud.status(n.p, s.combo >= 8 ? `x${mult(s.combo)} chain ${s.combo}` : '', 'good');
    A.sfx('slice', { pitch: .9 + quality * .3, vol: .7 }); ctx.buzz(n.p, 22);
    const pos = n.mesh.position.clone(); scene.remove(n.mesh);
    const [mats] = [matFor(n.p, n.dir)];
    for (const s2 of [-1, 1]) { const half = new THREE.Mesh(new THREE.BoxGeometry(.48, .24, .48), mats[0]); half.position.copy(pos).add(new THREE.Vector3(0, s2 * .12, 0)); half.userData.v = new THREE.Vector3((Math.random() - .5) * 3, s2 * 3, -2); half.userData.r = new THREE.Vector3(Math.random() * 6, Math.random() * 6, 0); halves.push({ m: half, t: 0 }); scene.add(half); }
    st.particles.burst(pos, { n: 22, colors: [n.p.color.hex, 0xffffff, 0xffb000], speed: 5, life: .5 });
    if (quality > .7) popText(pos, 'Perfect');
  }
  const halves = [];
  function popText() { /* lettering is on the HUD chain status; keep the 3D view clean */ }
  function miss(n) { const s = S.get(n.p); n.state = 'miss'; s.combo = 0; s.miss++; ctx.hud.status(n.p, ''); if (n.mesh) { n.mesh.material = [inkMat(0x555a7a), inkMat(0x555a7a), inkMat(0x555a7a), inkMat(0x555a7a), inkMat(0x555a7a), inkMat(0x555a7a)]; } A.sfx('miss', { vol: .35 }); }

  function grade(s) { const acc = s.total ? s.hits / s.total : 0; return acc > .95 ? 'S' : acc > .85 ? 'A' : acc > .7 ? 'B' : acc > .5 ? 'C' : 'D'; }
  function end() {
    if (over) return; over = true; A.music.onStep = null; A.music.stop(1.2);
    const ranking = ps.map((p) => { const s = S.get(p); return { p, score: s.score, line: `Grade ${grade(s)} · ${s.hits}/${s.total} · best chain ${s.best}`, best: ctx.best(p, s.score) }; }).sort((a, b) => b.score - a.score);
    ctx.hud.banner('Track complete', { ms: 1500 }); ctx.finish({ ranking });
  }

  return {
    update(dt) {
      const song = started ? A.music.songTime() : -99;
      pulse = Math.max(0, pulse - dt * 4);
      for (const a of arches) { const k = 1 + pulse * .25; a.lamp.scale.setScalar(1.5 * k); }
      // scrolling beat lines
      lines.forEach((l, i) => { const ph = ((song / beat) % 1 + 1) % 1; l.position.z = HITZ - (i - ph) * beat * SPEED; l.visible = l.position.z < HITZ + .1 && l.position.z > -40; });
      if (started && !over) {
        for (const n of notes) {
          const dtn = n.t - song;
          if (n.state === 'wait' && dtn < LEAD) {
            n.state = 'live'; n.mesh = new THREE.Mesh(geo, (() => { const [side, face] = matFor(n.p, n.dir); return [side, side, side, side, face, side]; })()); outline(n.mesh, 1.08); scene.add(n.mesh);
          }
          if (n.state === 'live') {
            n.mesh.position.set(LANEX[n.pi][n.lane], ROWY[n.row], HITZ - dtn * SPEED);
            if (dtn < -WIN - .05) miss(n);
          }
          if (n.state === 'miss' && n.mesh) { n.mesh.position.z += SPEED * dt; if (n.mesh.position.z > 3) { scene.remove(n.mesh); n.mesh = null; } }
        }
        if (song > songEnd) end();
      }
      for (let i = halves.length - 1; i >= 0; i--) { const h = halves[i]; h.t += dt; h.m.position.addScaledVector(h.m.userData.v, dt); h.m.userData.v.y -= 9 * dt; h.m.rotation.x += h.m.userData.r.x * dt; h.m.rotation.y += h.m.userData.r.y * dt; if (h.t > 1.2) { scene.remove(h.m); halves.splice(i, 1); } }
      st.render(dt);
    },
    onEvent(p, ev) {
      if (!started || over || ev.e !== 'swing') return;
      const song = A.music.songTime() - (.085 + (p.rtt || 40) / 2000);
      const cands = notes.filter((n) => n.p === p && n.state === 'live' && Math.abs(n.t - song) < WIN).sort((a, b) => Math.abs(a.t - song) - Math.abs(b.t - song));
      const n = cands[0]; if (!n) return;
      const want = DIRS[n.dir];
      if (want) { const L = Math.hypot(ev.dx, ev.dy) || 1; const dot = (ev.dx / L) * want[0] + (ev.dy / L) * want[1]; if (dot < .3) { A.sfx('block', { pitch: .5, vol: .5 }); return; } }
      slice(n, clamp(1 - Math.abs(n.t - song) / WIN, 0, 1));
    },
    destroy() { A.music.onStep = null; },
  };
}
