/* Spray Wars: hold SPRAY and point at the wall. The can empties; shake the phone to refill it.
   Turf: most wall in your colour after 60 s (paint over rivals to take their turf).
   Stencil: fill the shapes; paint outside the lines costs points. */
import { C, W, H, uiText, drawMark, roundRect } from '../../tv/fx2d.js';
import { clamp, rand, pick } from '../../core/util.js';

const GW = 192, GH = 108, CELL = 10; // coverage grid
const WALL = { x: 0, y: 0, w: W, h: H };

export default async function create(ctx) {
  const cv = ctx.canvas2d(), ps = ctx.players, A = ctx.audio, D = ctx.D, stencil = ctx.mode === 'stencil';
  const S = new Map(ps.map((p) => [p, { tank: 1, spraying: false, cells: 0, inside: 0, outside: 0, refillMsg: 0, lastX: 0, lastY: 0 }]));
  ctx.hud.players(ps, { digits: 3, label: stencil ? 'points' : 'percent' });
  ctx.layout(null, { kind: 'buttons', hint: 'Point at the wall. Hold SPRAY. Shake to refill.', buttons: [{ id: 'spray', label: 'SPRAY', sub: 'hold' }], meter: { label: 'Paint 100%', value: 1, ink: '#12a150' }, touch: { mode: 'pad', extra: [{ e: 'shake', label: 'Refill' }], hint: 'Drag the pad to aim · hold SPRAY · tap REFILL when empty' } });
  const pickups = []; let pickT = 6, final10 = false;

  const owner = new Int8Array(GW * GH).fill(-1);
  const mask = new Uint8Array(GW * GH); // stencil: 1 = inside
  const paint = document.createElement('canvas'); paint.width = GW * 5; paint.height = GH * 5; const pg = paint.getContext('2d');
  const wall = document.createElement('canvas'); wall.width = W; wall.height = H; paintWall(wall.getContext('2d'));
  let stencilImg = null;
  if (stencil) { stencilImg = document.createElement('canvas'); stencilImg.width = W; stencilImg.height = H; buildStencil(stencilImg.getContext('2d')); }
  let time = Math.round((stencil ? 50 : 60) / Math.sqrt(D)), started = false, over = false, spLoop = null;
  let insideTotal = 0; for (let i = 0; i < mask.length; i++) insideTotal += mask[i];

  (async () => {
    ctx.hud.banner(stencil ? 'Stencil' : 'Turf War', { sub: stencil ? 'Fill the shapes. Stay inside the lines.' : 'Cover the most wall in your colour', ms: 2200 });
    await ctx.wait(2.4); await ctx.hud.countdown(3); started = true; A.music.play('action'); spLoop = A.loop('spray');
  })();

  function stamp(p, x, y, big = 0) {
    const s = S.get(p);
    const r = big || (s.wide > 0 ? 10 : 6.2); const cx = x / CELL, cy = y / CELL;
    for (let gy = Math.floor(cy - r); gy <= Math.ceil(cy + r); gy++) for (let gx = Math.floor(cx - r); gx <= Math.ceil(cx + r); gx++) {
      if (gx < 0 || gy < 0 || gx >= GW || gy >= GH) continue;
      const d = Math.hypot(gx + .5 - cx, gy + .5 - cy); if (d > r || (d > r * .7 && Math.random() < .5)) continue;
      const i = gy * GW + gx, prev = owner[i]; if (prev === p.slot) continue;
      if (prev >= 0) { const q = ps.find((o) => o.slot === prev); if (q) { const qs = S.get(q); qs.cells--; if (mask[i]) qs.inside--; else qs.outside--; } }
      owner[i] = p.slot; s.cells++; if (mask[i]) s.inside++; else s.outside++;
    }
    // soft paint on the low-res paint layer + speckles
    const k = 5 / CELL, px = x * k, py = y * k;
    pg.fillStyle = p.color.hex; pg.globalAlpha = .9; pg.beginPath(); pg.arc(px, py, r * 5 * .78, 0, Math.PI * 2); pg.fill();
    pg.globalAlpha = .7; for (let i = 0; i < 6; i++) { const a = rand(0, 6.3), d = rand(r * 4, r * 6.5); pg.beginPath(); pg.arc(px + Math.cos(a) * d, py + Math.sin(a) * d, rand(1, 3.2), 0, Math.PI * 2); pg.fill(); }
    if (Math.random() < .04) { pg.globalAlpha = .85; pg.fillRect(px - 2, py, 4, rand(20, 60)); } // a drip
    pg.globalAlpha = 1;
  }

  function score(p) { const s = S.get(p); return stencil ? Math.max(0, Math.round(s.inside * 1000 / Math.max(1, insideTotal) - s.outside * 1000 / (GW * GH) * 2.2)) : Math.round(s.cells * 100 / (GW * GH)); }

  function end() {
    if (over) return; over = true; spLoop && spLoop.stop(); A.music.stop(.8); ctx.hud.timer(null);
    ctx.hud.banner('Cans down!', { ms: 1400 });
    const ranking = ps.map((p) => { const sc = score(p); const s = S.get(p); return { p, score: sc, line: stencil ? `${Math.round(s.inside * 100 / Math.max(1, insideTotal))}% of the stencil · ${Math.round(s.outside * 100 / (GW * GH))}% outside` : `${sc}% of the wall`, best: ctx.best(p, sc) }; }).sort((a, b) => b.score - a.score);
    ctx.finish({ ranking });
  }

  function paintWall(g) {
    g.fillStyle = '#3a3f6e'; g.fillRect(0, 0, W, H);
    const bw = 120, bh = 54;
    for (let row = 0; row * bh < H; row++) for (let col = -1; col * bw < W; col++) {
      const x = col * bw + (row % 2 ? bw / 2 : 0), y = row * bh;
      g.fillStyle = ['#464b80', '#4d5288', '#41467a'][(row * 7 + col * 3) % 3]; g.fillRect(x + 3, y + 3, bw - 6, bh - 6);
    }
    g.fillStyle = 'rgba(0,0,0,.25)'; for (let i = 0; i < 400; i++) g.fillRect(rand(0, W), rand(0, H), 2, 2);
  }
  function buildStencil(g) {
    // three shapes, each rasterised into the mask and drawn as a dashed outline
    const shapes = [
      (c) => { c.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 110 : 250; c.lineTo(430 + Math.cos(a) * r, 560 + Math.sin(a) * r); } c.closePath(); },
      (c) => { c.beginPath(); c.moveTo(960, 820); c.bezierCurveTo(700, 640, 760, 330, 960, 450); c.bezierCurveTo(1160, 330, 1220, 640, 960, 820); c.closePath(); },
      (c) => { c.beginPath(); c.moveTo(1500, 300); c.lineTo(1380, 590); c.lineTo(1480, 590); c.lineTo(1420, 840); c.lineTo(1640, 500); c.lineTo(1530, 500); c.lineTo(1610, 300); c.closePath(); },
    ];
    const m = document.createElement('canvas'); m.width = GW; m.height = GH; const mg = m.getContext('2d'); mg.scale(GW / W, GH / H); mg.fillStyle = '#fff';
    for (const sh of shapes) { sh(mg); mg.fill(); }
    const d = mg.getImageData(0, 0, GW, GH).data; for (let i = 0; i < GW * GH; i++) mask[i] = d[i * 4] > 128 ? 1 : 0;
    g.setLineDash([22, 16]); g.lineWidth = 10; g.strokeStyle = C.paper; g.lineJoin = 'round';
    for (const sh of shapes) { sh(g); g.fillStyle = 'rgba(244,233,212,.08)'; g.fill(); g.stroke(); }
    g.setLineDash([]);
  }

  return {
    update(dt) {
      const g = cv.begin(dt);
      g.drawImage(wall, 0, 0); g.drawImage(paint, 0, 0, W, H); if (stencilImg) g.drawImage(stencilImg, 0, 0);
      let anySpray = 0;
      if (started && !over) {
        time -= dt; ctx.hud.timer(time); if (time <= 0) end();
        if (!final10 && time < 10) { final10 = true; ctx.hud.banner('Final 10 seconds!', { ms: 1200 }); A.sfx('tick'); }
        pickT -= dt; if (pickT <= 0 && pickups.length < 2) { pickups.push({ kind: Math.random() < .55 ? 'bomb' : 'wide', x: rand(200, W - 200), y: rand(170, H - 180), t: 0 }); pickT = rand(6, 9); }
        for (const p of ps) {
          const s = S.get(p); const [ux, uy] = p.m.screen(); const x = ux * W, y = uy * H;
          // refill from shaking (continuous energy, so it feels like a real can)
          if (p.m.en > 5.5 && s.tank < 1) { s.tank = Math.min(1, s.tank + dt * (p.m.en / 18)); }
          const wants = s.spraying && p.connected;
          if (wants && s.tank > 0) {
            const steps = Math.max(1, Math.ceil(Math.hypot(x - s.lastX, y - s.lastY) / 18));
            for (let k = 1; k <= steps; k++) stamp(p, s.lastX + (x - s.lastX) * k / steps, s.lastY + (y - s.lastY) * k / steps);
            s.tank = Math.max(0, s.tank - dt * .26 * D); anySpray++;
            if (s.tank === 0) { A.sfx('miss', { pitch: 1.5, vol: .5 }); ctx.buzz(p, [40, 40, 40]); s.refillMsg = 2; }
          }
          if (wants && s.tank > 0) for (let i = pickups.length - 1; i >= 0; i--) {
            const pk = pickups[i]; if (Math.hypot(pk.x - x, pk.y - y) > 70) continue;
            pickups.splice(i, 1); ctx.buzz(p, [30, 30, 60]); A.sfx('power');
            if (pk.kind === 'bomb') { for (let k = 0; k < 7; k++) stamp(p, pk.x + rand(-140, 140), pk.y + rand(-110, 110), 9); stamp(p, pk.x, pk.y, 16); A.sfx('boom', { vol: .5 }); cv.shake(10); cv.pop(pk.x, pk.y - 80, 'PAINT BOMB!', { color: p.color.hex, shadow: null, size: 60 }); }
            else { s.wide = 6; cv.pop(pk.x, pk.y - 80, 'WIDE NOZZLE', { color: p.color.hex, shadow: null, size: 56 }); }
            cv.particles.burst(pk.x, pk.y, { n: 30, colors: [p.color.hex, '#fff'], speed: 600 });
          }
          if (s.wide > 0) s.wide -= dt;
          s.lastX = x; s.lastY = y;
          s.refillMsg = Math.max(0, s.refillMsg - dt);
          ctx.hud.score(p, score(p));
          if ((s._t = (s._t || 0) + dt) > .15) { s._t = 0; ctx.set(p, { meter: { value: s.tank, label: s.tank < .02 ? 'Empty: shake to refill!' : `Paint ${Math.round(s.tank * 100)}%` } }); }
        }
      }
      spLoop && spLoop.set({ vol: anySpray ? .14 + anySpray * .04 : 0 });
      for (const pk of pickups) {
        pk.t += dt; const pulse = 1 + Math.sin(pk.t * 5) * .08, col = pk.kind === 'bomb' ? '#ff5a4e' : '#4cc9ff';
        g.save(); g.shadowColor = col; g.shadowBlur = 30; g.fillStyle = 'rgba(10,14,26,.75)'; g.beginPath(); g.arc(pk.x, pk.y, 46 * pulse, 0, 7); g.fill();
        g.lineWidth = 5; g.strokeStyle = col; g.stroke(); g.restore();
        uiText(g, pk.kind === 'bomb' ? 'BOMB' : 'WIDE', pk.x, pk.y + 2, { size: 26, color: col });
      }
      for (const p of ps) {
        if (!p.connected) continue; const s = S.get(p); const [ux, uy] = p.m.screen(); const x = ux * W, y = uy * H;
        drawMark(g, p.color, x, y, 20, { ring: true });
        // can gauge beside the mark
        roundRect(g, x + 44, y - 34, 16, 68, 4); g.fillStyle = C.ink; g.fill(); g.fillStyle = s.tank > .25 ? p.color.hex : C.red; g.fillRect(x + 47, y + 31 - 62 * s.tank, 10, 62 * s.tank);
        if (s.tank < .02) uiText(g, 'Shake to refill!', x, y + 70, { size: 36, color: C.paper });
      }
      // live share bar (turf)
      if (!stencil) { let x0 = 0; const total = GW * GH; for (const p of ps) { const w = S.get(p).cells / total * W; g.fillStyle = p.color.hex; g.fillRect(x0, H - 16, w, 16); x0 += w; } g.fillStyle = C.ink; g.fillRect(0, H - 20, W, 4); }
      cv.end(dt);
    },
    onButton(p, id, down) { if (id === 'spray') { const s = S.get(p); s.spraying = down; const [ux, uy] = p.m.screen(); s.lastX = ux * W; s.lastY = uy * H; } },
    onEvent(p, ev) { if (ev.e === 'shake') { const s = S.get(p); if (s.tank < 1) { s.tank = Math.min(1, s.tank + .34); A.sfx('whoosh', { pitch: .7 }); A.sfx('pop', { pitch: .6 }); } } },
    destroy() { spLoop && spLoop.stop(); },
  };
  void pick; void clamp; void WALL;
}
