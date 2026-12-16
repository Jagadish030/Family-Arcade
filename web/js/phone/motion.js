/* Phone motion engine.
   Orientation: 'deviceorientation' (relative, ~60 Hz on Android Chrome) turned into a quaternion (device -> world,
   world = x east-ish, y north-ish, z up). Motion: 'devicemotion' for linear acceleration and rotation speed.
   From these it builds the 16-value packet (see core/proto.js) and fires gesture events:
   swing, flick (fwd/back/left/right/up/down), jump, shake, spin, plus exercise reps for Fit Rush. */
import { PK, PK_LEN } from '../core/proto.js';

const DEG = Math.PI / 180;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const wrap = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };

function eulerQuat(alpha, beta, gamma) {
  const x = beta * DEG / 2, y = gamma * DEG / 2, z = alpha * DEG / 2;
  const cX = Math.cos(x), cY = Math.cos(y), cZ = Math.cos(z), sX = Math.sin(x), sY = Math.sin(y), sZ = Math.sin(z);
  return [sX * cY * cZ - cX * sY * sZ, cX * sY * cZ + sX * cY * sZ, cX * cY * sZ + sX * sY * cZ, cX * cY * cZ - sX * sY * sZ];
}
/** rotate vector v by quaternion q (x,y,z,w) */
function rot(q, v) {
  const [qx, qy, qz, qw] = q, [vx, vy, vz] = v;
  const ix = qw * vx + qy * vz - qz * vy, iy = qw * vy + qz * vx - qx * vz, iz = qw * vz + qx * vy - qy * vx, iw = -qx * vx - qy * vy - qz * vz;
  return [ix * qw + iw * -qx + iy * -qz - iz * -qy, iy * qw + iw * -qy + iz * -qx - ix * -qz, iz * qw + iw * -qz + ix * -qy - iy * -qx];
}
const conj = (q) => [-q[0], -q[1], -q[2], q[3]];

export class Motion {
  constructor() {
    this.q = [0, 0, 0, 1];
    this.gotOrient = false; this.gotMotion = false;
    this.cal = { yaw: 0, pitch: 0, lean: 0, steer: null };
    this.sens = 1;            // pointer sensitivity (Low .7 · Normal 1 · High 1.4)
    // aim comes from the phone's orientation (reliable on every Android phone), measured in a "TV frame" fixed at Centre
    this.tv = { yaw: 0, set: false, axis: 'top', pitch0: 0, side0: 0 };
    this.qPrev = null; this.qT = 0; this.qRate = 0;   // turn speed measured from orientation changes (unit-proof)
    this.ptrS = [0, 0];
    this.steerS = 0; this.leanS = 0;   // smoothed, shaped steering / lean sent to the TV
    this.touch = null;        // touch-gamepad overrides ({px,py,steer,lean,rot}) when the player picks Touch
    this.flip = false;        // left-handed etc. not needed yet
    this.lin = [0, 0, 0];     // device frame, m/s^2, gravity removed
    this.accG = [0, 0, 9.81]; // device frame incl. gravity
    this.gLP = [0, 0, 9.81];
    this.rr = [0, 0, 0];      // rotation rate deg/s (alpha=z, beta=x, gamma=y)
    this.rotMag = 0; this.linMag = 0; this.energy = 0;
    this.buttons = 0;
    this.seq = 0;
    this.listeners = new Set();
    this.exercise = null; this.reps = 0;
    this._g = { sw: { on: false, t0: 0, peak: 0, f0: null, sent: false, low: 0, last: 0 }, fl: { peak: 0, vec: null, last: 0 }, ff: { t: 0, last: 0 }, sh: { last: 0 }, spin: { acc: 0, t: 0, last: 0 } };
    this._rep = {};
    this.d = this.derive();
    this._onOrient = (e) => this.onOrient(e);
    this._onMotion = (e) => this.onMotion(e);
  }
  on(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); }
  emit(ev) { for (const f of this.listeners) f(ev); }

  async start() {
    // iOS needs a permission prompt; Android Chrome grants it silently.
    try { if (typeof DeviceOrientationEvent !== 'undefined' && DeviceOrientationEvent.requestPermission) await DeviceOrientationEvent.requestPermission(); } catch (e) { /* ignore */ }
    try { if (typeof DeviceMotionEvent !== 'undefined' && DeviceMotionEvent.requestPermission) await DeviceMotionEvent.requestPermission(); } catch (e) { /* ignore */ }
    addEventListener('deviceorientation', this._onOrient);
    addEventListener('devicemotion', this._onMotion);
  }
  stop() { removeEventListener('deviceorientation', this._onOrient); removeEventListener('devicemotion', this._onMotion); }

  /* ------------------------------------------------------------ sensors */
  onOrient(e) {
    if (e.alpha == null && e.beta == null) return;
    this.gotOrient = true;
    const q = eulerQuat(e.alpha || 0, e.beta || 0, e.gamma || 0), t = performance.now();
    if (this.qPrev) {
      const dot = Math.abs(q[0] * this.qPrev[0] + q[1] * this.qPrev[1] + q[2] * this.qPrev[2] + q[3] * this.qPrev[3]);
      const dt = Math.max(8, t - this.qT) / 1000, ang = 2 * Math.acos(Math.min(1, dot)) / DEG / dt;
      this.qRate = this.qRate * .4 + Math.min(2500, ang) * .6;
    }
    this.qPrev = q; this.qT = t; this.q = q;
    if (!this.tv.set) this.center(true);
    this.d = this.derive();
  }
  /** Simulator / tests: set orientation directly. */
  setQuat(q) { this.gotOrient = true; this.q = q; this.d = this.derive(); }

  onMotion(e) {
    const now = performance.now();
    const ag = e.accelerationIncludingGravity, a = e.acceleration, r = e.rotationRate;
    if (ag && ag.x != null) {
      this.gotMotion = true;
      this.accG = [ag.x, ag.y, ag.z];
      for (let i = 0; i < 3; i++) this.gLP[i] += (this.accG[i] - this.gLP[i]) * 0.12;
    }
    if (a && a.x != null) this.lin = [a.x, a.y, a.z];
    else if (ag && ag.x != null) this.lin = [this.accG[0] - this.gLP[0], this.accG[1] - this.gLP[1], this.accG[2] - this.gLP[2]];
    if (r && r.alpha != null) this.rr = [r.alpha, r.beta, r.gamma];
    const gyro = Math.hypot(this.rr[0], this.rr[1], this.rr[2]);
    this.rotMag = Math.max(gyro < 40 && this.qRate > 120 ? 0 : gyro, this.qRate);   // some phones report rad/s: fall back to orientation speed
    this.linMag = Math.hypot(this.lin[0], this.lin[1], this.lin[2]);
    this.energy = this.energy * 0.92 + this.linMag * 0.08;
    this.detect(now);
  }

  /** World vector -> TV frame (x right, y up, z toward the player), using the heading fixed at Centre. */
  toTV(v) {
    const sy = Math.sin(this.tv.yaw), cy = Math.cos(this.tv.yaw);
    const fwd = v[0] * sy + v[1] * cy, right = v[0] * cy - v[1] * sy;
    return [right, v[2], -fwd];
  }

  /** How far the phone is tilted to the side for the current grip (radians, right = positive). */
  sideTilt(q, up, xW, zW) {
    if (this.tv.axis === 'top') return Math.atan2(-xW[2], zW[2]);            // remote / flat grip: roll about the phone's top
    return Math.atan2(-up[0], up[1]);                                         // upright grip: lean left/right in the screen plane
  }

  /** Everything the games need, derived from the orientation and the calibration. */
  derive() {
    const q = this.q, T = this.touch;
    const fW = rot(q, [0, 1, 0]), xW = rot(q, [1, 0, 0]), zW = rot(q, [0, 0, 1]);
    const up = rot(conj(q), [0, 0, 1]);
    // the phone's top, in TV space: the blade direction in Blade Storm (upright phone = blade straight up)
    let f3 = this.toTV(fW);
    // aim: the phone axis that points at the TV (the top for a remote grip, the back for an upright grip)
    const aW = this.tv.axis === 'top' ? fW : rot(q, [0, 0, -1]);
    const a = this.toTV(aW);
    const yawRel = Math.atan2(a[0], -a[2]), pitchRel = Math.asin(clamp(a[1], -1, 1)) - this.tv.pitch0;
    // sideways also counts as TILTING the phone left/right (rolling it), not only turning it: that is what most
    // people do, and gravity measures it on every phone. Flat/remote grip: roll about the top; upright: lean in the screen plane.
    const sideRaw = this.sideTilt(q, up, xW, zW);
    const sideRel = wrap(sideRaw - this.tv.side0);
    const RX = 30 * DEG / this.sens, RR = 28 * DEG / this.sens, RY = 20 * DEG / this.sens;   // movement needed to reach the edge
    let px = clamp(yawRel / RX + sideRel / RR, -1.6, 1.6), py = clamp(pitchRel / RY, -1.6, 1.6);
    // light smoothing on the phone (the TV smooths again): removes hand shake without adding lag to real moves
    const k = Math.min(1, .35 + Math.hypot(px - this.ptrS[0], py - this.ptrS[1]) * 3);
    this.ptrS[0] += (px - this.ptrS[0]) * k; this.ptrS[1] += (py - this.ptrS[1]) * k;
    px = this.ptrS[0]; py = this.ptrS[1];
    if (T) {
      px = T.px; py = T.py;
      // touch: a sword that leans left/right and forward/back with your finger
      const v = [px * 1.1, 1, -.35 - Math.max(0, py) * .6], L = Math.hypot(...v); f3 = [v[0] / L, v[1] / L, v[2] / L];
    }
    const roll = T && T.roll != null ? T.roll : Math.atan2(-xW[2], zW[2]);
    // steering wheel: rotation of the phone in the plane of its screen, measured from the player's own neutral grip.
    // Dead zone 3 deg, full lock at 38 deg. When the screen faces the sky the reading is unreliable: hold the last value.
    const flatness = Math.hypot(up[0], up[1]);
    const raw = flatness > .25 ? Math.atan2(-up[0], up[1]) : (this._raw != null ? this._raw : Math.PI / 2);
    this._raw = raw;
    const side = Math.abs(wrap(raw - Math.PI / 2)) < Math.abs(wrap(raw + Math.PI / 2)) ? Math.PI / 2 : -Math.PI / 2;
    const neutral = this.cal.steer != null && Math.abs(wrap(this.cal.steer - side)) < 40 * DEG ? this.cal.steer : side;
    const shape = (x, dzDeg, fullDeg, max) => { const sg = Math.sign(x), m = Math.max(0, Math.abs(x) - dzDeg * DEG) / ((fullDeg - dzDeg) * DEG); return sg * Math.min(max, .45 * m + .55 * m * m); };
    const steer = T && T.steer != null ? T.steer : shape(wrap(raw - neutral), 3, 38, 1.1);
    const lean = T && T.lean != null ? T.lean : shape(Math.asin(clamp(up[2], -1, 1)) - this.cal.lean, 4, 34, .95);
    this.steerS += (steer - this.steerS) * .5; this.leanS += (lean - this.leanS) * .4;
    const yaw = Math.atan2(fW[0], fW[1]), pitch = Math.asin(clamp(fW[2], -1, 1));
    return { fW, yaw, pitch, yawRel, pitchRel, f3, px, py, roll, steer: this.steerS, lean: this.leanS, up, rawSteer: raw };
  }

  /** "Centre": the way the phone points now becomes straight at the TV. Works for any grip: if the phone's top is
      level-ish (remote grip) the top is the aiming axis; if the phone is upright (sword grip) its back is. */
  center(quiet = false) {
    const q = this.q, top = rot(q, [0, 1, 0]), back = rot(q, [0, 0, -1]);
    const ht = Math.hypot(top[0], top[1]), hb = Math.hypot(back[0], back[1]);
    const ax = ht >= hb ? top : back;
    this.tv.axis = ht >= hb ? 'top' : 'back';
    this.tv.yaw = Math.atan2(ax[0], ax[1]); this.tv.set = true;
    this.tv.pitch0 = clamp(Math.asin(clamp(ax[2], -1, 1)), -35 * DEG, 35 * DEG);
    const up = rot(conj(q), [0, 0, 1]);
    this.tv.side0 = this.sideTilt(q, up, rot(q, [1, 0, 0]), rot(q, [0, 0, 1]));
    this.cal.lean = Math.asin(clamp(up[2], -1, 1));
    // held like a wheel (landscape, within 40 deg of level): this exact grip becomes straight ahead
    if (Math.hypot(up[0], up[1]) > .6) { const raw = Math.atan2(-up[0], up[1]); if (Math.min(Math.abs(wrap(raw - Math.PI / 2)), Math.abs(wrap(raw + Math.PI / 2))) < 40 * DEG) this.cal.steer = raw; }
    this.ptrS = [0, 0]; this.steerS = 0; this.leanS = 0;
    this.d = this.derive();
    if (!quiet) this.emit({ e: 'cal' });
  }

  packet() {
    this.d = this.derive();
    const d = this.d, b = new Float32Array(PK_LEN);
    b[PK.SEQ] = ++this.seq; b[PK.BTN] = this.buttons;
    b[PK.FX] = d.f3[0]; b[PK.FY] = d.f3[1]; b[PK.FZ] = d.f3[2];
    b[PK.PX] = d.px; b[PK.PY] = d.py; b[PK.ROLL] = d.roll; b[PK.STEER] = d.steer; b[PK.LEAN] = d.lean;
    b[PK.UX] = d.up[0]; b[PK.UY] = d.up[1]; b[PK.UZ] = d.up[2];
    b[PK.ROT] = this.touch && this.touch.rot != null ? this.touch.rot : this.rotMag; b[PK.LIN] = this.linMag; b[PK.EN] = this.energy;
    return b.buffer;
  }

  /* ------------------------------------------------------------ gestures */
  detect(now) {
    if (this.touch) return;          // touch controls fire their own gestures; ignore the hand's movement
    const G = this._g, d = this.d;
    // Swing: fast rotation. Fired ~70 ms in, with the direction the blade tip has moved.
    const sw = G.sw;
    if (!sw.on) {
      if (this.rotMag > 230 && now - sw.last > 140) { sw.on = true; sw.t0 = now; sw.peak = this.rotMag; sw.f0 = d.f3.slice(); sw.sent = false; sw.low = 0; }
    } else {
      sw.peak = Math.max(sw.peak, this.rotMag);
      if (!sw.sent && now - sw.t0 > 65) {
        sw.sent = true;
        const dx = d.f3[0] - sw.f0[0], dy = d.f3[1] - sw.f0[1];
        this.emit({ e: 'swing', dx: +dx.toFixed(3), dy: +dy.toFixed(3), spd: Math.round(sw.peak) });
      }
      if (this.rotMag < 110) { if (!sw.low) sw.low = now; else if (now - sw.low > 60) { sw.on = false; sw.last = now; if (sw.sent) this.emit({ e: 'swingEnd', spd: Math.round(sw.peak) }); } } else sw.low = 0;
      if (now - sw.t0 > 1500) { sw.on = false; sw.last = now; }
    }
    // Flick / punch: a burst of linear acceleration; direction measured in TV space.
    const fl = G.fl;
    const aW = rot(this.q, this.lin);
    const cy = Math.cos(this.cal.yaw), sy = Math.sin(this.cal.yaw);
    const fwd = aW[0] * sy + aW[1] * cy, right = aW[0] * cy - aW[1] * sy, upA = aW[2];
    if (this.linMag > 12 && now - fl.last > 380) {
      if (this.linMag > fl.peak) { fl.peak = this.linMag; fl.vec = [fwd, right, upA]; }
    } else if (fl.peak > 0 && (this.linMag < fl.peak * 0.7 || now - fl.last > 900)) {
      const [f, r, u] = fl.vec, af = Math.abs(f), ar = Math.abs(r), au = Math.abs(u);
      let dir = af >= ar && af >= au ? (f > 0 ? 'fwd' : 'back') : ar >= au ? (r > 0 ? 'right' : 'left') : (u > 0 ? 'up' : 'down');
      this.emit({ e: 'flick', dir, g: +(fl.peak / 9.81).toFixed(2) });
      if (this.exercise === 'punch' && dir === 'fwd') this.extRep(now);
      fl.peak = 0; fl.last = now;
    }
    // Jump: a short free fall (the whole body and the phone in the air together).
    const ff = G.ff, gMag = Math.hypot(this.accG[0], this.accG[1], this.accG[2]);
    if (this.gotMotion && gMag < 3.2) { if (!ff.t) ff.t = now; else if (now - ff.t > 70 && now - ff.last > 550) { ff.last = now; this.emit({ e: 'jump' }); if (this.exercise === 'jump') this.extRep(now); } } else ff.t = 0;
    // Shake
    const sh = G.sh;
    if (this.energy > 8.5 && now - sh.last > 600) { sh.last = now; this.emit({ e: 'shake', en: +this.energy.toFixed(1) }); }
    // Spin: turning the whole body around (rotation about the world vertical axis).
    const sp = G.spin;
    const wz = rot(this.q, [this.rr[1], this.rr[2], this.rr[0]])[2]; // rotationRate is (alpha=z, beta=x, gamma=y)
    const dt = sp.t ? Math.min(0.05, (now - sp.t) / 1000) : 0; sp.t = now;
    sp.acc = sp.acc * Math.pow(0.35, dt) + wz * dt; // leaks away over ~1 s
    if (Math.abs(sp.acc) > 250 && now - sp.last > 1200) { sp.last = now; sp.acc = 0; this.emit({ e: 'spin' }); }
    if (this.exercise) this.countRep(now, upA, d);
  }

  /* ------------------------------------------------------------ exercise reps */
  extRep(now) { this.reps++; this._rep.last = now; this.emit({ e: 'rep', ex: this.exercise, n: this.reps }); }
  setExercise(ex) { this.exercise = ex || null; this.reps = 0; this._rep = { st: 0, t: 0, last: 0, a: 0, side: 0 }; }
  countRep(now, upA, d) {
    const R = this._rep; R.a += (upA - R.a) * 0.22;
    const rep = () => { this.reps++; R.last = now; this.emit({ e: 'rep', ex: this.exercise, n: this.reps }); };
    switch (this.exercise) {
      case 'squat': { // down-accel, then up (long), then top braking
        const a = R.a; if (R.st && now - R.t > 3500) R.st = 0;
        if (R.st === 0 && a < -0.9) { R.st = 1; R.t = now; }
        else if (R.st === 1 && a > 0.9) R.st = 2;
        else if (R.st === 2 && a < -0.7) { R.st = 3; if (now - R.last > 700) rep(); }
        else if (R.st === 3 && Math.abs(a) < 0.35) R.st = 0;
        break;
      }
      case 'jack': { // arm from down to overhead and back: the phone flips end over end
        const uy = d.up[1]; const s = uy > 0.45 ? 1 : uy < -0.45 ? -1 : 0;
        if (s && s !== R.side) { if (R.side) { R.half = (R.half || 0) + 1; if (R.half % 2 === 0 && now - R.last > 450) rep(); } R.side = s; }
        break;
      }
      case 'jump': break; // counted from jump events (see main)
      case 'knees': { const a = R.a; if (R.st === 0 && a > 3.2 && now - R.last > 260) { R.st = 1; rep(); } else if (R.st === 1 && a < 0.5) R.st = 0; break; }
      case 'punch': break; // counted from flick 'fwd' events
      default: break;
    }
  }
}
