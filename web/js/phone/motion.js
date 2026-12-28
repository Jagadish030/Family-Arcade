/* Phone motion engine, version 3.
   Everything is measured as "how far has the phone turned since Centre", as one smooth rotation (a rotation vector).
   That has no blind spots: it works the same for a phone held flat like a remote, upright like a sword or sideways
   like a wheel, and never jumps when the phone passes through an awkward angle.

     turn  pointing left / right        (degrees, right = +)
     tilt  rolling the wrist left/right (degrees, right = +)
     lift  tipping up / down            (degrees, up = +)

   Aim: people move sideways in two ways, by turning or by tilting. The engine learns which one you use (or reads it
   from the 15-second setup) and ignores the other, so a natural wrist roll does not throw the pointer off.
   Gestures fire at the START of the move, with the direction your hand actually goes. */
import { PK, PK_LEN } from '../core/proto.js';

const DEG = Math.PI / 180;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const OPP = { up: 'down', down: 'up', left: 'right', right: 'left', back: 'fwd' };
const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const len3 = (a) => Math.hypot(a[0], a[1], a[2]);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

export function eulerQuat(alpha, beta, gamma) {
  const x = beta * DEG / 2, y = gamma * DEG / 2, z = alpha * DEG / 2;
  const cX = Math.cos(x), cY = Math.cos(y), cZ = Math.cos(z), sX = Math.sin(x), sY = Math.sin(y), sZ = Math.sin(z);
  return [sX * cY * cZ - cX * sY * sZ, cX * sY * cZ + sX * cY * sZ, cX * cY * sZ + sX * sY * cZ, cX * cY * cZ - sX * sY * sZ];
}
export const qmul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
  a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const conj = (q) => [-q[0], -q[1], -q[2], q[3]];
/** rotate vector v by quaternion q (x,y,z,w) */
export function rot(q, v) {
  const u = [q[0], q[1], q[2]], t = cross(u, v).map((x) => x * 2), c = cross(u, t);
  return [v[0] + q[3] * t[0] + c[0], v[1] + q[3] * t[1] + c[1], v[2] + q[3] * t[2] + c[2]];
}
/** the rotation that takes b to a, as a vector: direction = axis, length = degrees */
function rotVec(a, b) {
  let d = qmul(a, conj(b)); if (d[3] < 0) d = d.map((x) => -x);
  const s = Math.hypot(d[0], d[1], d[2]); if (s < 1e-7) return [0, 0, 0];
  const k = 2 * Math.atan2(s, d[3]) / DEG / s; return [d[0] * k, d[1] * k, d[2] * k];
}

export const DEFAULT_TUNE = { d: null, H: 24, V: 16, swing: 190, punch: 8.5, wheel: 40, done: false };

export class Motion {
  constructor() {
    this.q = [0, 0, 0, 1]; this.q0 = [0, 0, 0, 1];
    this.fr = { r: [1, 0, 0], u: [0, 0, 1], f: [0, 1, 0], n: [0, 0, -1] };   // right, up, toward the TV, into the screen (at Centre)
    this.set = false; this.grip = 'aim';
    this.gotOrient = false; this.gotMotion = false; this.hz = 0; this.lastEvt = 0;
    this.sens = 1;                      // Steady .75 · Normal 1 · Quick 1.35
    this.tune = { ...DEFAULT_TUNE };
    this.w = .5; this.eT = .01; this.eR = .01;       // learned: 1 = this player turns, 0 = this player tilts
    this.off = [0, 0]; this.last = null;             // pointer offset built up when you push past the edge
    this.touch = null; this.hist = []; this.lastF = null;
    this.om = [0, 0, 0];                // angular velocity, world frame, deg/s
    this.rate = 0; this.tip = [0, 0, 0];
    this.lin = [0, 0, 0]; this.gLP = null; this.linMag = 0; this.energy = 0;
    this.buttons = 0; this.seq = 0;
    this.listeners = new Set();
    this.wants = null;                  // which gestures the current game listens for (null = all)
    this.g = { sw: { on: false, t0: 0, tf: -999, last: -999, peak: 0, dir: null, sent: false }, fl: { on: false, t0: 0, sent: false, v: [0, 0, 0], peak: 0, low: 0, last: -999, dir: '' }, sh: { n: 0, t: 0, dir: null, last: -999 }, sup: -999 };
    this.d = this.derive();
    this._onOrient = (e) => this.onOrient(e); this._onMotion = (e) => this.onMotion(e);
  }
  on(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); }
  emit(ev) { if (ev.e === 'swing' || ev.e === 'flick') { const [x, y] = this.aimBefore(); ev.ax = +x.toFixed(3); ev.ay = +y.toFixed(3); } for (const f of this.listeners) f(ev); }
  want(id) { return !this.wants || this.wants.includes(id); }

  async start() {
    try { if (typeof DeviceOrientationEvent !== 'undefined' && DeviceOrientationEvent.requestPermission) await DeviceOrientationEvent.requestPermission(); } catch (e) { /* ignore */ }
    try { if (typeof DeviceMotionEvent !== 'undefined' && DeviceMotionEvent.requestPermission) await DeviceMotionEvent.requestPermission(); } catch (e) { /* ignore */ }
    this.stop();
    addEventListener('deviceorientation', this._onOrient); addEventListener('devicemotion', this._onMotion);
  }
  stop() { removeEventListener('deviceorientation', this._onOrient); removeEventListener('devicemotion', this._onMotion); }
  /** true while sensor readings keep arriving */
  alive(now = performance.now()) { return this.gotOrient && now - this.lastEvt < 700; }

  /* ------------------------------------------------------------ sensors */
  onOrient(e) {
    if (e.alpha == null && e.beta == null) return;
    this.sample(eulerQuat(e.alpha || 0, e.beta || 0, e.gamma || 0), e.timeStamp > 0 ? e.timeStamp : performance.now());
  }
  /** one orientation reading at time t (ms). Also the entry point for the tests and the simulator. */
  sample(q, t) {
    if (this.gotOrient) {
      const dt = (t - this.lastS) / 1000;
      if (dt < .003) { this.q = q; return; }
      if (dt < .2) {
        const rv = rotVec(q, this.q), k = .6;
        for (let i = 0; i < 3; i++) this.om[i] += (clamp(rv[i] / dt, -3000, 3000) - this.om[i]) * k;
        this.hz += (1 / dt - this.hz) * .05;
      } else this.om = [0, 0, 0];
    }
    this.gotOrient = true; this.q = q; this.lastS = t; this.lastEvt = performance.now();
    if (!this.set) this.center(this.grip, true);
    // how fast the tip of the phone moves (twisting about its own length does not count as a swing)
    const top = rot(q, [0, 1, 0]), along = dot3(this.om, top);
    const across = [this.om[0] - top[0] * along, this.om[1] - top[1] * along, this.om[2] - top[2] * along];
    this.rate = len3(across); this.tip = cross(this.om, top); this.twist = along;
    this.d = this.derive();
    this.hist.push([t, this.d.px, this.d.py, this.rate]); if (this.hist.length > 60) this.hist.shift();
    if (!this.touch) this.detectSwing(t);
    this.onSample && this.onSample(t);
  }
  setQuat(q) { this.gotOrient = true; this.q = q; this.lastS = this.lastEvt = performance.now(); this.d = this.derive(); }

  onMotion(e) {
    const ag = e.accelerationIncludingGravity, a = e.acceleration; let lin = null;
    if (a && a.x != null) lin = [a.x, a.y, a.z];
    else if (ag && ag.x != null) {
      if (!this.gLP) this.gLP = [ag.x, ag.y, ag.z];
      const g = [ag.x, ag.y, ag.z]; for (let i = 0; i < 3; i++) this.gLP[i] += (g[i] - this.gLP[i]) * .08;
      lin = [g[0] - this.gLP[0], g[1] - this.gLP[1], g[2] - this.gLP[2]];
    }
    if (lin) this.accel(lin, e.timeStamp > 0 ? e.timeStamp : performance.now());
  }
  /** one linear-acceleration reading (phone axes, m/s², gravity removed) */
  accel(lin, t) {
    this.gotMotion = true; this.lin = lin; this.linMag = len3(lin);
    this.energy += (this.linMag - this.energy) * .1;
    if (!this.touch) this.detectAccel(t);
  }

  /* ------------------------------------------------------------ aim, steering */
  toTV(v) { const F = this.fr; return [dot3(v, F.r), v[2], -dot3(v, F.f)]; }

  derive() {
    const F = this.fr, T = this.touch, U = this.tune, rv = rotVec(this.q, this.q0);
    const turn = -rv[2], tilt = dot3(rv, F.f), lift = dot3(rv, F.r);
    let x, y = lift / U.V * this.sens;
    if (U.d) x = (turn * U.d[0] + tilt * U.d[1]) / U.H * this.sens;
    else {
      // learn from the movement itself: only while moving, so a still hand never shifts the pointer
      if (this.last) {
        const a = turn - this.last[0], b = tilt - this.last[1];
        const m = Math.min(1, (Math.abs(a) + Math.abs(b)) / 60);
        this.eT += (a * a - this.eT * m * 2.2); this.eR += (b * b - this.eR * m * 2.2);
        const s = clamp((this.eT / Math.max(1e-6, this.eT + this.eR) - .3) / .4, 0, 1);
        this.w += (s * s * (3 - 2 * s) - this.w) * Math.min(1, m * 1.6);
      }
      x = (turn / U.H * this.w + tilt / U.H * (1 - this.w)) / Math.max(this.w, 1 - this.w) * this.sens;
    }
    this.last = [turn, tilt];
    // pushing past the edge drags the centre along, so coming back responds at once (as on a TV air remote)
    const E = 1.12;
    let px = x - this.off[0], py = y - this.off[1];
    if (px > E) { this.off[0] += px - E; px = E; } else if (px < -E) { this.off[0] += px + E; px = -E; }
    if (py > E) { this.off[1] += py - E; py = E; } else if (py < -E) { this.off[1] += py + E; py = -E; }
    // ...and the dragged centre finds its way home while you move, so small drifts correct themselves
    const mv = this.lp ? Math.min(.2, Math.hypot(px - this.lp[0], py - this.lp[1])) : 0;
    this.off[0] *= 1 - mv * .12; this.off[1] *= 1 - mv * .12; this.lp = [px, py];
    // steering wheel: rotation about the line through the screen, 2.5° of rest zone
    const wheel = (a, dz, full, max) => { const m = Math.max(0, Math.abs(a) - dz) / (full - dz); return Math.sign(a) * Math.min(max, .7 * m + .3 * m * m); };
    let steer = wheel(dot3(rv, F.n), 2.5, U.wheel / this.sens, 1.1), lean = wheel(-lift, 3, 30 / this.sens, .95), roll = tilt * DEG;
    let f3 = this.toTV(rot(this.q, [0, 1, 0])), rate = this.rate;
    if (T) {
      px = T.px; py = T.py; if (T.steer != null) steer = T.steer; if (T.lean != null) lean = T.lean; if (T.roll != null) roll = T.roll; if (T.rot != null) rate = T.rot;
      const v = [px * 1.1, 1, -.35 - Math.max(0, py) * .6], L = len3(v); f3 = v.map((c) => c / L);
    }
    return { px, py, steer, lean, roll, turn, tilt, lift, f3, rate, up: rot(conj(this.q), [0, 0, 1]) };
  }

  /** "Centre": the way you hold the phone now means "straight at the middle of the TV". Any grip works. */
  center(grip = this.grip, quiet = false) {
    this.grip = grip; const q = this.q, back = rot(q, [0, 0, -1]);
    let edge = rot(q, [0, 1, 0]);                                     // the edge of the phone that points away from you
    if (grip === 'wheel') { const x = rot(q, [1, 0, 0]); const s = Math.abs(x[2]) > .1 ? Math.sign(x[2]) : (this.landSign || 1); edge = x.map((c) => c * s); }
    let f = [edge[0] + back[0], edge[1] + back[1]], L = Math.hypot(f[0], f[1]);
    if (L < .2) { f = [this.fr.f[0], this.fr.f[1]]; L = 1; }
    f = [f[0] / L, f[1] / L];
    this.fr = { f: [f[0], f[1], 0], r: [f[1], -f[0], 0], u: [0, 0, 1], n: back };
    this.q0 = q.slice(); this.set = true; this.off = [0, 0]; this.last = null; this.lp = null;
    this.d = this.derive();
    if (!quiet) this.emit({ e: 'cal' });
  }

  packet() {
    const d = this.d = this.derive(), b = new Float32Array(PK_LEN);
    b[PK.SEQ] = ++this.seq; b[PK.BTN] = this.buttons;
    b[PK.FX] = d.f3[0]; b[PK.FY] = d.f3[1]; b[PK.FZ] = d.f3[2];
    b[PK.PX] = d.px; b[PK.PY] = d.py; b[PK.ROLL] = d.roll; b[PK.STEER] = d.steer; b[PK.LEAN] = d.lean;
    b[PK.UX] = d.up[0]; b[PK.UY] = d.up[1]; b[PK.UZ] = d.up[2];
    b[PK.ROT] = d.rate; b[PK.LIN] = this.linMag; b[PK.EN] = this.energy;
    return b.buffer;
  }

  /* ------------------------------------------------------------ gestures */
  /* Swing: the tip of the phone moves fast. Fires within ~30 ms; a quick back-and-forth counts as separate swings. */
  detectSwing(t) {
    const S = this.g.sw, thr = this.tune.swing / Math.sqrt(this.sens), r = this.rate;
    const v = [dot3(this.tip, this.fr.r), this.tip[2]], L = Math.hypot(v[0], v[1]) || 1, dir = [v[0] / L, v[1] / L];
    if (!S.on) {
      if (r < thr || t - S.last < 60) return;
      S.on = true; S.t0 = t; S.peak = r; S.sent = false;
    }
    S.peak = Math.max(S.peak, r);
    const turnBack = S.sent && S.dir && dir[0] * S.dir[0] + dir[1] * S.dir[1] < -.3 && r > thr && t - S.tf > 110;
    if ((!S.sent && (t - S.t0 >= 26 || r > thr * 1.5)) || turnBack) {
      S.sent = true; S.tf = t; S.dir = dir; if (turnBack) S.peak = r;
      this.fireSwing(dir, r, t);
    }
    if (r < thr * .5) { S.on = false; S.last = t; if (S.sent) this.emit({ e: 'swingEnd', spd: Math.round(S.peak) }); }
  }
  fireSwing(dir, r, t) {
    // one move, one action: a mostly-upward flick is "up" when the game listens for it, otherwise it is a swing
    const upish = dir[1] > .72, downish = dir[1] < -.72;
    if (this.wants) {
      if (upish && this.want('up')) return this.flick('up', clamp(r / 190, 1, 5), t);
      if (downish && this.want('down')) return this.flick('down', clamp(r / 190, 1, 5), t);
      if (downish && this.want('throw')) return this.flick('fwd', clamp(r / 210, 1, 5), t);
      if (!this.want('swing') || t < this.g.sup) return;
    }
    this.emit({ e: 'swing', dx: +dir[0].toFixed(3), dy: +dir[1].toFixed(3), spd: Math.round(r) });
  }
  flick(dir, g, t) {
    if (t < this.g.sup) return;
    if (this.lastF && OPP[dir] === this.lastF.dir && t - this.lastF.t < 480) return;     // your hand coming back is not a second move
    this.lastF = { dir, t }; this.g.sup = t + 200; this.emit({ e: 'flick', dir, g: +g.toFixed(2) });
  }
  /** where you were aiming just before the current quick move began (so a throw or a tap never spoils the aim) */
  aimBefore(ms = 0) {
    const h = this.hist, t = this.lastS || 0; if (!h.length) return [this.d.px, this.d.py];
    if (ms) { for (let i = h.length - 1; i >= 0; i--) if (t - h[i][0] >= ms) return [h[i][1], h[i][2]]; return [h[0][1], h[0][2]]; }
    for (let i = h.length - 1; i >= 0; i--) if (h[i][3] < 45 && t - h[i][0] < 520) return [h[i][1], h[i][2]];
    return this.aimBefore(170);
  }

  /* Punch / throw / shove: a burst of speed. The direction is the way the hand has started to move (the sum of the
     first milliseconds), never the braking at the end, which is often the stronger half. */
  detectAccel(t) {
    const S = this.g.fl, aW = rot(this.q, this.lin), a = [dot3(aW, this.fr.r), aW[2], dot3(aW, this.fr.f)], m = this.linMag, thr = this.tune.punch / Math.sqrt(this.sens);
    const dt = clamp((t - (this.lastA || t)) / 1000, .004, .04); this.lastA = t;
    if (!S.on) { if (m > 4 && t - S.last > 90) { S.on = true; S.t0 = t; S.v = [0, 0, 0]; S.sent = false; S.peak = 0; S.low = 0; } }
    if (S.on) {
      if (!S.sent && dot3(a, S.v) < 0 && m > 4) { S.v = [0, 0, 0]; S.t0 = t; }     // the wind-up ended: the real move starts here
      for (let i = 0; i < 3; i++) S.v[i] += a[i] * dt;
      if (S.sent) S.peak = Math.max(S.peak, m);
      if (!S.sent && m > thr && (t - S.t0 >= 14 || m > thr * 1.6)) {
        const L = len3(S.v) || 1, D = { right: S.v[0] / L, left: -S.v[0] / L, up: S.v[1] / L, down: -S.v[1] / L, fwd: S.v[2] / L * 1.15, back: -S.v[2] / L };
        let best = '', bv = .55; for (const k in D) if (this.want(k === 'fwd' && this.wants && this.wants.includes('throw') ? 'throw' : k) && D[k] > bv) { bv = D[k]; best = k; }
        if (best && t >= this.g.sup) { S.sent = true; S.peak = m; S.dir = best; this.flick(best, m / 9.81 * 1.15, t); }
      }
      S.low = m < 3.2 ? (S.low || t) : 0;
      if ((S.low && t - S.low > 45) || t - S.t0 > 420) { S.on = false; S.last = t; if (S.sent) this.emit({ e: 'flickEnd', dir: S.dir, g: +(S.peak / 9.81).toFixed(2) }); }
    }
    // shake: three quick changes of direction
    const H = this.g.sh;
    if (m > 6.5 && this.want('shake')) {
      if (!H.dir || t - H.t > 420) { H.dir = a; H.n = 1; H.t = t; }
      else if (dot3(a, H.dir) < -.3 * m * len3(H.dir)) { H.dir = a; H.n++; H.t = t; if (H.n >= 4 && t - H.last > 450) { H.last = t; H.n = 1; this.emit({ e: 'shake', en: +m.toFixed(1) }); } }
    }
  }

  /* ------------------------------------------------------------ the 15-second setup */
  /** Work out this player's own aim from a recording of [turn, tilt] while they swept across the TV. */
  static fitSweep(pts) {
    if (pts.length < 20) return null;
    const mx = pts.reduce((s, p) => s + p[0], 0) / pts.length, my = pts.reduce((s, p) => s + p[1], 0) / pts.length;
    let a = 0, b = 0, c = 0; for (const [x, y] of pts) { a += (x - mx) ** 2; b += (x - mx) * (y - my); c += (y - my) ** 2; }
    const th = .5 * Math.atan2(2 * b, a - c); let d = [Math.cos(th), Math.sin(th)];
    if ((Math.abs(d[0]) > Math.abs(d[1]) ? d[0] : d[1]) < 0) d = [-d[0], -d[1]];
    const s = pts.map((p) => p[0] * d[0] + p[1] * d[1]).sort((p, q) => p - q), lo = s[Math.floor(s.length * .04)], hi = s[Math.floor(s.length * .96)];
    const half = (hi - lo) / 2; if (half < 7) return null;
    return { d, H: clamp(half * .8, 9, 42) };
  }
  static fitLift(v) { const s = v.slice().sort((p, q) => p - q), half = (s[Math.floor(s.length * .96)] - s[Math.floor(s.length * .04)]) / 2; return half < 5 ? null : clamp(half * .8, 7, 32); }
}
