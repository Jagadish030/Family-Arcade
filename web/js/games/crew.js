/* Star Crew: one ship, everyone has a job. Roles by head count:
   1 player  Solo: point to fly, hold FIRE (shots home in a little).
   2 players Pilot (wheel: turn to steer, BOOST) + Gunner (point to aim, hold FIRE).
   3 players + Engineer (shake to charge energy, tap GUNS / SHIELD / ENGINE to route power).
   4 players + Shield (point to place the shield arc, PULSE clears nearby shots).
   Mission: three sectors and a mothership · Endless: waves until the hull breaks · Rock Run: 90 s of asteroids. */
import { C, W, H, uiText, letter, keyCircle, roundRect } from '../tv/fx2d.js';
import { rand, pick, clamp } from '../core/util.js';

export default async function create(ctx) {
  const cv = ctx.canvas2d(), ps = ctx.players, A = ctx.audio, D = ctx.D, mode = ctx.mode, n = ps.length;
  const role = { pilot: ps[0], gunner: n > 1 ? ps[1] : null, engineer: n > 2 ? ps[2] : null, shield: n > 3 ? ps[3] : null };
  const solo = n === 1;
  const stat = new Map(ps.map((p) => [p, { kills: 0, blocks: 0, charge: 0, repairs: 0 }]));
  const ship = { x: W / 2, y: 900, vx: 0, hull: solo ? 140 : 100, max: solo ? 140 : 100, energy: 60, route: 'guns', inv: 0, shieldA: -Math.PI / 2, pulse: 0 };
  const shots = [], bolts = [], foes = [], kits = [];
  const planets = [{ x: 1520, y: 260, r: 150, c: C.pink, ring: true, v: 9 }, { x: 300, y: -500, r: 90, c: C.green, ring: false, v: 14 }, { x: 1100, y: -1400, r: 220, c: C.gold, ring: true, v: 7 }];
  const stars = Array.from({ length: 180 }, () => ({ x: rand(0, W), y: rand(0, H), z: rand(.2, 1) }));
  let started = false, over = false, T = 0, score = 0, sector = 1, sectorT = 0, spawnT = 1, fireT = 0, boss = null, meterT = 0;
  const SECTOR_LEN = 55;

  ctx.hud.players(ps, { digits: 5, label: null });
  const roleName = (p) => (solo ? 'Solo' : p === role.pilot ? 'Pilot' : p === role.gunner ? 'Gunner' : p === role.engineer ? 'Engineer' : 'Shield');
  for (const p of ps) ctx.hud.status(p, roleName(p));
  function layouts() {
    if (solo) ctx.layout(role.pilot, { kind: 'buttons', hint: 'Point at the TV to fly. Hold FIRE.', buttons: [{ id: 'fire', label: 'FIRE', sub: 'hold', round: true }] });
    else ctx.layout(role.pilot, { kind: 'wheel', hint: 'You are the PILOT. Turn to steer.', buttons: [{ id: 'boost', label: 'BOOST', sub: 'hold', side: 'right' }] });
    if (role.gunner) ctx.layout(role.gunner, { kind: 'buttons', hint: 'You are the GUNNER. Point at the TV to aim.', buttons: [{ id: 'fire', label: 'FIRE', sub: 'hold', round: true }] });
    if (role.engineer) ctx.layout(role.engineer, { kind: 'buttons', hint: 'You are the ENGINEER. Shake to charge, tap where the power goes.', meter: { value: ship.energy / 100, label: 'Energy', ink: '#ffb000' }, buttons: [{ id: 'guns', label: 'GUNS', sub: 'faster fire' }, { id: 'shield', label: 'SHIELD', sub: 'wider arc' }, { id: 'engine', label: 'ENGINE', sub: 'faster ship' }] });
    if (role.shield) ctx.layout(role.shield, { kind: 'buttons', hint: 'You are the SHIELD. Point where the shots come from.', meter: { value: ship.energy / 100, label: 'Energy' }, buttons: [{ id: 'pulse', label: 'PULSE', sub: 'clears shots · 40 energy', round: true }] });
  }
  layouts();

  (async () => {
    ctx.hud.banner({ campaign: 'Mission', endless: 'Endless', rocks: 'Rock Run' }[mode], { sub: solo ? 'Point to fly · hold FIRE' : ps.map((p) => `${p.name}: ${roleName(p)}`).join('  ·  '), ms: 3200 });
    A.music.play('tension'); await ctx.wait(3.4); await ctx.hud.countdown(3); started = true;
    if (mode === 'campaign') ctx.hud.banner('Sector 1', { sub: 'Clear the drones', ms: 1400 });
  })();

  /* ---------- spawning ---------- */
  function spawnRock(x, y, size, vx, vy) { foes.push({ t: 'rock', x: x ?? rand(80, W - 80), y: y ?? -80, r: [0, 34, 56, 84][size], size, hp: [0, 1, 3, 6][size], vx: vx ?? rand(-60, 60), vy: vy ?? rand(110, 200) * (.8 + .2 * D), rot: rand(0, 6), vr: rand(-1.5, 1.5), pts: 20 * size, seed: Math.random() }); }
  function spawnDrone() { foes.push({ t: 'drone', x: rand(160, W - 160), y: -60, r: 46, hp: 3, band: rand(180, 440), ph: rand(0, 6), fire: rand(1.5, 3) / D, pts: 100 }); }
  function spawnDart() { const x = rand(100, W - 100); foes.push({ t: 'dart', x, y: -50, r: 30, hp: 1, vx: 0, vy: 0, wait: rand(.4, 1.2), pts: 60 }); }
  function spawnBoss() { boss = { t: 'boss', x: W / 2, y: -200, r: 170, hp: 220 * (.8 + .2 * D) * (1 + (n - 1) * .25), max: 0, phase: 0, fire: 2, open: 0, pts: 3000 }; boss.max = boss.hp; foes.push(boss); ctx.hud.banner('Mothership!', { sub: 'Hit the core when it glows', ms: 1800 }); A.sfx('power', { pitch: .5 }); ctx.say('Mothership incoming'); }
  function spawner(dt) {
    spawnT -= dt; if (spawnT > 0) return;
    if (mode === 'rocks') { spawnRock(null, null, pick([1, 2, 2, 3]), null, rand(150, 260) * (.8 + .2 * D) * (1 + T / 120)); spawnT = rand(.25, .6) / D; return; }
    const tier = mode === 'campaign' ? sector : 1 + Math.min(3, T / 40);
    if (mode === 'campaign' && sector === 3) { if (!boss) spawnBoss(); if (Math.random() < .3) spawnRock(null, null, 1); spawnT = 2.4; return; }
    const r = Math.random();
    if (r < .35) spawnRock(null, null, pick([1, 2, 3])); else if (r < .75 || tier < 2) spawnDrone(); else spawnDart();
    if (Math.random() < .04) kits.push({ x: rand(150, W - 150), y: -40 });
    spawnT = rand(1, 1.8) / D / (1 + tier * .25) * (1 + Math.max(0, 2 - n) * .15);
  }

  /* ---------- combat ---------- */
  function damage(f, amt, by) {
    f.hp -= amt; f.flash = .1;
    if (f.hp > 0) { A.sfx('block', { pitch: 1.6, vol: .25 }); return; }
    f.dead = true; score += f.pts; if (by) stat.get(by).kills++;
    A.sfx(f.t === 'boss' ? 'boom' : 'pop', { pitch: f.t === 'rock' ? .6 : 1 }); cv.particles.burst(f.x, f.y, { n: f.t === 'boss' ? 160 : 24, colors: [C.gold, C.pink, C.paper], speed: f.t === 'boss' ? 1100 : 500, size: f.t === 'boss' ? 16 : 9 });
    if (f.t === 'rock' && f.size > 1) for (const s of [-1, 1]) spawnRock(f.x, f.y, f.size - 1, s * rand(80, 160), rand(60, 140));
    if (f.t === 'boss') { cv.shake(30); ctx.hud.flash('#fff', .7); setTimeout(() => end(true), 2200); }
  }
  function hurt(amt, x, y) {
    if (ship.inv > 0 || over) return; ship.hull -= amt; ship.inv = .6;
    A.sfx('hit'); cv.shake(12); ctx.hud.flash(C.red, .25); for (const p of ps) ctx.buzz(p, 70);
    cv.particles.burst(x ?? ship.x, y ?? ship.y, { n: 18, colors: [C.red, C.gold], speed: 420 });
    if (ship.hull <= 0) { ship.hull = 0; end(false); }
  }
  function shieldBlocks(x, y) {
    if (!role.shield) return false;
    const a = Math.atan2(y - ship.y, x - ship.x), half = (ship.route === 'shield' ? .75 : .5);
    let d = Math.abs(((a - ship.shieldA + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
    if (d < half && ship.energy > 2) { ship.energy -= 2; stat.get(role.shield).blocks++; A.sfx('block', { vol: .5 }); return true; }
    return false;
  }

  function end(won) {
    if (over) return; over = true; A.music.stop(.8); ctx.hud.timer(null);
    const title = mode === 'campaign' ? (won ? 'Mission complete!' : 'Ship lost') : mode === 'rocks' ? (won ? 'Through the field!' : 'Ship lost') : `${Math.round(T)} seconds survived`;
    if (!won && mode !== 'endless') ctx.hud.banner('Ship lost', { ms: 1600, tone: 'bad' });
    const ranking = ps.map((p) => { const s = stat.get(p), rn = roleName(p); const line = rn === 'Shield' ? `${s.blocks} shots blocked` : rn === 'Engineer' ? `${Math.round(s.charge)} energy charged` : rn === 'Pilot' && !solo ? `${s.repairs} repairs · ${Math.round(ship.hull)}% hull` : `${s.kills} kills`; return { p, score: Math.round(score), line: `${rn} · ${line}` }; });
    ctx.finish({ ranking, coop: true, title, lost: !won && mode !== 'endless' });
  }

  /* ---------- drawing ---------- */
  function drawShip(g) {
    const { x, y } = ship; g.save(); g.translate(x, y); g.rotate(clamp(ship.vx / 3000, -.3, .3));
    if (ship.inv > 0 && Math.floor(T * 20) % 2) g.globalAlpha = .5;
    const flame = 30 + Math.random() * 20 + (ctx.btn(role.pilot, 'boost') || ship.route === 'engine' ? 30 : 0);
    g.fillStyle = C.gold; g.beginPath(); g.moveTo(-22, 50); g.lineTo(0, 50 + flame); g.lineTo(22, 50); g.fill();
    g.beginPath(); g.moveTo(0, -78); g.lineTo(34, -10); g.lineTo(96, 40); g.lineTo(84, 58); g.lineTo(26, 44); g.lineTo(-26, 44); g.lineTo(-84, 58); g.lineTo(-96, 40); g.lineTo(-34, -10); g.closePath();
    g.fillStyle = C.paper; g.fill(); g.lineWidth = 7; g.strokeStyle = C.ink; g.stroke();
    g.fillStyle = C.pink; g.fillRect(-60, 30, 120, 12); g.strokeRect(-60, 30, 120, 12);
    keyCircle(g, 0, -18, 18, (role.pilot || ps[0]).color.hex, 5);
    if (role.gunner) { const [ux, uy] = aimPoint(); const a = Math.atan2(uy - y, ux - x); g.save(); g.translate(0, 10); g.rotate(a + Math.PI / 2 - clamp(ship.vx / 3000, -.3, .3)); g.fillStyle = C.ink; g.fillRect(-7, -54, 14, 44); g.restore(); keyCircle(g, 0, 10, 16, role.gunner.color.hex, 5); }
    g.restore();
    if (role.shield) {
      const half = ship.route === 'shield' ? .75 : .5, on = ship.energy > 2;
      g.lineCap = 'round'; g.strokeStyle = C.ink; g.lineWidth = 22; g.beginPath(); g.arc(x, y, 150, ship.shieldA - half, ship.shieldA + half); g.stroke();
      g.strokeStyle = on ? role.shield.color.hex : '#555'; g.lineWidth = 12; g.stroke();
    }
    if (ship.pulse > 0) { g.strokeStyle = `rgba(46,197,240,${ship.pulse})`; g.lineWidth = 14; g.beginPath(); g.arc(x, y, 420 * (1 - ship.pulse) + 80, 0, Math.PI * 2); g.stroke(); }
  }
  function aimPoint() { if (!role.gunner) return [ship.x, ship.y - 400]; const [ux, uy] = role.gunner.m.screen(); return [clamp(ux, 0, 1) * W, clamp(uy, 0, 1) * H]; }
  function drawFoe(g, f) {
    g.save(); g.translate(f.x, f.y);
    const hit = f.flash > 0;
    if (f.t === 'rock') { g.rotate(f.rot); g.beginPath(); for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2, k = f.r * (.78 + .22 * Math.sin(f.seed * 40 + i * 2.1)); g.lineTo(Math.cos(a) * k, Math.sin(a) * k); } g.closePath(); g.fillStyle = hit ? C.paper : '#8a5a3a'; g.fill(); g.lineWidth = 6; g.strokeStyle = C.ink; g.stroke(); g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.arc(f.r * .25, -f.r * .2, f.r * .22, 0, 7); g.fill(); }
    else if (f.t === 'drone') { keyCircle(g, 0, 0, f.r, hit ? C.paper : C.green, 6); g.fillStyle = C.ink; g.fillRect(-f.r - 22, -6, f.r * 2 + 44, 12); keyCircle(g, 0, 4, 16, f.fire < .5 ? C.red : C.paper, 5); }
    else if (f.t === 'dart') { g.rotate(Math.atan2(f.vy || 1, f.vx || 0) - Math.PI / 2); g.beginPath(); g.moveTo(0, 40); g.lineTo(26, -26); g.lineTo(0, -10); g.lineTo(-26, -26); g.closePath(); g.fillStyle = hit ? C.paper : C.red; g.fill(); g.lineWidth = 6; g.strokeStyle = C.ink; g.stroke(); }
    else if (f.t === 'boss') {
      roundRect(g, -300, -110, 600, 200, 60); g.fillStyle = hit ? C.paper : '#5a3d9a'; g.fill(); g.lineWidth = 10; g.strokeStyle = C.ink; g.stroke();
      for (const s of [-1, 1]) { g.fillStyle = C.gold; g.beginPath(); g.moveTo(s * 300, -40); g.lineTo(s * 420, 0); g.lineTo(s * 300, 60); g.fill(); g.stroke(); }
      keyCircle(g, 0, 20, 64, f.open > 0 ? C.pink : '#2a1a4a', 10); if (f.open > 0) keyCircle(g, 0, 20, 34, C.gold, 6);
      g.fillStyle = C.ink; g.fillRect(-250, 140, 500, 24); g.fillStyle = C.red; g.fillRect(-246, 144, 492 * Math.max(0, f.hp) / f.max, 16);
    }
    g.restore();
  }

  return {
    update(dt) {
      const g = cv.begin(dt);
      g.fillStyle = C.night; g.fillRect(0, 0, W, H);
      const spd = mode === 'rocks' ? 2 : 1;
      for (const pl of planets) {
        pl.y += pl.v * dt * spd; if (pl.y - pl.r > H) { pl.y = -pl.r - rand(200, 900); pl.x = rand(150, W - 150); }
        g.save(); g.translate(pl.x, pl.y);
        if (pl.ring) { g.lineWidth = 14; g.strokeStyle = C.ink; g.beginPath(); g.ellipse(0, 0, pl.r * 1.7, pl.r * .38, -.35, Math.PI, Math.PI * 2); g.stroke(); }
        keyCircle(g, 0, 0, pl.r, pl.c, 8); g.save(); g.beginPath(); g.arc(0, 0, pl.r, 0, 7); g.clip(); g.fillStyle = 'rgba(0,0,0,.22)'; g.beginPath(); g.arc(pl.r * .45, pl.r * .3, pl.r * 1.05, 0, 7); g.fill(); g.restore();
        if (pl.ring) { g.lineWidth = 14; g.strokeStyle = C.ink; g.beginPath(); g.ellipse(0, 0, pl.r * 1.7, pl.r * .38, -.35, 0, Math.PI); g.stroke(); g.lineWidth = 6; g.strokeStyle = C.paper; g.stroke(); }
        g.restore();
      }
      g.fillStyle = 'rgba(11,20,80,.45)'; g.fillRect(0, 0, W, H);
      for (const s of stars) { s.y += s.z * 220 * dt * spd; if (s.y > H) { s.y = 0; s.x = rand(0, W); } g.fillStyle = s.z > .7 ? C.paper : 'rgba(244,233,212,.45)'; g.fillRect(s.x, s.y, s.z * 4, s.z * 4 + (spd > 1 ? 8 : 0)); }
      if (started && !over) {
        T += dt; sectorT += dt;
        // energy
        const auto = role.engineer ? 2.5 : 9; ship.energy = clamp(ship.energy + auto * dt, 0, 100);
        // pilot
        const eng = ship.route === 'engine' ? 1.3 : 1;
        if (solo) { const [ux] = role.pilot.m.screen(); const tx = clamp(ux, .04, .96) * W; ship.vx = (tx - ship.x) * 8; }
        else { const boost = ctx.btn(role.pilot, 'boost') && ship.energy > 1 ? 1.6 : 1; if (boost > 1) ship.energy -= 6 * dt; ship.vx += (clamp(role.pilot.m.steer, -1, 1) * 1100 * eng * boost - ship.vx) * Math.min(1, dt * 8); }
        ship.x = clamp(ship.x + ship.vx * dt, 100, W - 100); ship.inv = Math.max(0, ship.inv - dt); ship.pulse = Math.max(0, ship.pulse - dt * 1.6);
        if (role.shield) { const [ux, uy] = role.shield.m.screen(); ship.shieldA = Math.atan2(uy * H - ship.y, ux * W - ship.x); }
        // gunfire
        const shooter = role.gunner || role.pilot; fireT -= dt;
        if (ctx.btn(shooter, 'fire') && fireT <= 0) {
          const rate = (ship.route === 'guns' && role.engineer ? .09 : .14) * (ship.energy < 3 ? 2.5 : 1); fireT = rate; if (ship.energy >= 1) ship.energy -= 1.1;
          let [ax, ay] = aimPoint();
          if (solo) { const tgt = foes.filter((f) => !f.dead && f.y < ship.y - 80 && Math.abs(f.x - ship.x) < 260).sort((a, b) => Math.abs(a.x - ship.x) - Math.abs(b.x - ship.x))[0]; if (tgt) { ax = tgt.x; ay = tgt.y; } }
          const a = Math.atan2(ay - ship.y, ax - ship.x); shots.push({ x: ship.x + Math.cos(a) * 60, y: ship.y + Math.sin(a) * 60, vx: Math.cos(a) * 1500, vy: Math.sin(a) * 1500, by: shooter });
          A.sfx('shot', { vol: .35, pitch: rand(.9, 1.1) });
        }
        // sectors
        if (mode === 'campaign' && sector < 3 && sectorT > SECTOR_LEN) { sector++; sectorT = 0; ctx.hud.banner(`Sector ${sector}`, { sub: sector === 2 ? 'Darts dive at you. Keep moving.' : 'The mothership is near', ms: 1600 }); A.sfx('bell'); if (ship.hull < ship.max) { ship.hull = Math.min(ship.max, ship.hull + 25); } }
        if (mode === 'rocks') { ctx.hud.timer(90 - T); if (T >= 90) end(true); }
        if (mode === 'endless') ctx.hud.timer(Math.floor(T), { label: 'seconds' });
        else if (mode === 'campaign') ctx.hud.timer(sector < 3 ? Math.max(0, SECTOR_LEN - sectorT) : 'Boss', { label: `sector ${sector}` });
        spawner(dt);
        // phones: energy meters
        meterT -= dt; if (meterT <= 0) { meterT = .25; for (const p of [role.engineer, role.shield]) if (p) ctx.set(p, { meter: { value: ship.energy / 100, label: `Energy ${Math.round(ship.energy)}%${p === role.engineer ? ` · ${ship.route}` : ''}` } }); for (const p of ps) ctx.hud.score(p, score); }
      }
      // shots
      for (const s of shots) {
        s.x += s.vx * dt; s.y += s.vy * dt;
        for (const f of foes) { if (f.dead || s.dead) continue; if (Math.hypot(f.x - s.x, f.y - s.y) < f.r) { s.dead = true; if (f.t === 'boss') { if (f.open > 0 && Math.hypot(f.x - s.x, f.y + 20 - s.y) < 90) damage(f, 4, s.by); else { A.sfx('block', { pitch: 2, vol: .2 }); } } else damage(f, 1, s.by); } }
        g.strokeStyle = C.ink; g.lineWidth = 12; g.beginPath(); g.moveTo(s.x, s.y); g.lineTo(s.x - s.vx * .02, s.y - s.vy * .02); g.stroke(); g.strokeStyle = C.gold; g.lineWidth = 6; g.stroke();
      }
      // foes
      for (const f of foes) {
        if (f.dead) continue; f.flash = Math.max(0, (f.flash || 0) - dt);
        if (f.t === 'rock') { f.x += f.vx * dt; f.y += f.vy * dt; f.rot += f.vr * dt; }
        else if (f.t === 'drone') { f.ph += dt; f.y += (f.band - f.y) * dt * 1.4; f.x += Math.sin(f.ph * 1.2) * 160 * dt; f.fire -= dt; if (f.fire <= 0 && started && !over) { f.fire = rand(1.6, 3) / D; const a = Math.atan2(ship.y - f.y, ship.x - f.x); bolts.push({ x: f.x, y: f.y + 20, vx: Math.cos(a) * 420 * D, vy: Math.sin(a) * 420 * D }); A.sfx('zap', { vol: .3 }); } }
        else if (f.t === 'dart') { if (f.wait > 0) { f.wait -= dt; f.y += 120 * dt; } else { if (!f.vy) { const a = Math.atan2(ship.y - f.y, ship.x - f.x); f.vx = Math.cos(a) * 700 * D; f.vy = Math.sin(a) * 700 * D; A.sfx('whoosh'); } f.x += f.vx * dt; f.y += f.vy * dt; } }
        else if (f.t === 'boss') {
          f.y += (220 - f.y) * dt; f.x = W / 2 + Math.sin(T * .4) * 420; f.fire -= dt; f.open = Math.max(0, f.open - dt);
          if (f.fire <= 0 && !over) { f.phase++; if (f.phase % 3 === 0) { f.open = 3.2; A.sfx('power', { pitch: 1.3 }); } else if (f.phase % 3 === 1) { for (let k = -3; k <= 3; k++) { const a = Math.PI / 2 + k * .18; bolts.push({ x: f.x, y: f.y + 80, vx: Math.cos(a) * 380 * D, vy: Math.sin(a) * 380 * D }); } A.sfx('zap'); } else { spawnDart(); spawnDart(); } f.fire = 2.2 / D; }
        }
        if (f.y > H + 140 || f.x < -200 || f.x > W + 200) f.dead = true;
        if (!f.dead && f.t !== 'boss' && Math.hypot(f.x - ship.x, f.y - ship.y) < f.r + 60) {
          if (shieldBlocks(f.x, f.y)) { damage(f, 99, role.shield); } else { hurt(f.t === 'rock' ? 8 * f.size : 15, f.x, f.y); f.dead = true; cv.particles.burst(f.x, f.y, { n: 20, colors: [C.gold, C.ink], speed: 400 }); }
        }
        drawFoe(g, f);
      }
      for (const b of bolts) {
        b.x += b.vx * dt; b.y += b.vy * dt;
        if (ship.pulse > 0 && Math.hypot(b.x - ship.x, b.y - ship.y) < 420 * (1 - ship.pulse) + 90) b.dead = true;
        const d = Math.hypot(b.x - ship.x, b.y - ship.y);
        if (!b.dead && role.shield && d < 160 && d > 130 && shieldBlocks(b.x, b.y)) { b.dead = true; cv.particles.burst(b.x, b.y, { n: 8, colors: [role.shield.color.hex, C.paper], speed: 300 }); }
        if (!b.dead && d < 55) { b.dead = true; hurt(10, b.x, b.y); }
        keyCircle(g, b.x, b.y, 11, C.red, 4);
      }
      for (const k of kits) {
        k.y += 160 * dt; g.save(); g.translate(k.x, k.y); keyCircle(g, 0, 0, 32, C.paper, 5); g.fillStyle = C.green; g.fillRect(-6, -20, 12, 40); g.fillRect(-20, -6, 40, 12); g.restore();
        if (!k.dead && Math.hypot(k.x - ship.x, k.y - ship.y) < 90) { k.dead = true; ship.hull = Math.min(ship.max, ship.hull + 20); A.sfx('coin', { pitch: 1.3 }); stat.get(role.pilot).repairs++; cv.pop(k.x, k.y - 40, '+20 hull', { size: 52, color: C.green, shadow: C.ink }); }
        if (k.y > H + 50) k.dead = true;
      }
      for (const arr of [shots, bolts, foes, kits]) for (let i = arr.length - 1; i >= 0; i--) if (arr[i].dead || arr[i].y < -400 || arr[i].y > H + 300 || arr[i].x < -300 || arr[i].x > W + 300) arr.splice(i, 1);
      drawShip(g);
      if (role.gunner) { const [ax, ay] = aimPoint(); g.strokeStyle = C.ink; g.lineWidth = 9; g.beginPath(); g.arc(ax, ay, 30, 0, 7); g.stroke(); g.strokeStyle = role.gunner.color.hex; g.lineWidth = 5; g.stroke(); g.fillStyle = role.gunner.color.hex; g.fillRect(ax - 3, ay - 44, 6, 22); g.fillRect(ax - 3, ay + 22, 6, 22); g.fillRect(ax - 44, ay - 3, 22, 6); g.fillRect(ax + 22, ay - 3, 22, 6); }
      // hull + energy bars, printed bottom-left
      g.fillStyle = C.ink; g.fillRect(40, 1000, 520, 52); g.fillStyle = C.paper2; g.fillRect(46, 1006, 508, 40);
      g.fillStyle = ship.hull / ship.max < .3 ? C.red : C.green; g.fillRect(46, 1006, 508 * ship.hull / ship.max, 22); g.fillStyle = C.gold; g.fillRect(46, 1030, 508 * ship.energy / 100, 16);
      uiText(g, `Hull ${Math.round(ship.hull / ship.max * 100)}%`, 580, 1010, { size: 34, align: 'left' }); uiText(g, 'Energy', 580, 1046, { size: 32, align: 'left', color: C.gold });
      if (role.engineer) uiText(g, `Power to ${ship.route}`, 1880, 1030, { size: 36, align: 'right', color: C.gold });
      if (!started) letter(g, 'Star Crew', W / 2, 540, { size: 120 });
      cv.end(dt);
    },
    onButton(p, id, down) {
      if (!down) return;
      if (p === role.engineer && ['guns', 'shield', 'engine'].includes(id)) { ship.route = id; A.sfx('select'); ctx.buzz(p, 20); }
      if (p === role.shield && id === 'pulse' && ship.energy >= 40 && started && !over) { ship.energy -= 40; ship.pulse = 1; A.sfx('freeze'); ctx.buzz(p, 60); }
    },
    onEvent(p, ev) { if (ev.e === 'shake' && p === role.engineer && started && !over) { const add = 12; ship.energy = Math.min(100, ship.energy + add); stat.get(p).charge += add; A.sfx('coin', { pitch: .7, vol: .3 }); } },
    destroy() {},
  };
}
