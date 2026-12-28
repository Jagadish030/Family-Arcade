/* Touch controls: the "no motion" way to play. Each surface writes into motion.touch (pointer, steering, lean,
   twist, swing speed), which replaces the sensor values in the packet the TV reads, and fires the same gesture
   events the motion engine fires (swing, flick, jump, shake), so every game works with either control style.

   Surfaces (a game picks one with layout.touch, or it is inferred from the layout kind):
     pad    trackpad: drag to move your cursor (relative, accelerated, like a laptop pad). Fast swipe = swing.
     slash  the pad is a mini TV: your finger IS the blade. Fast strokes = swings.
     draw   the pad is a mini TV and touching it presses the draw button.
     steer  floating thumb slider for steering (springs back to straight).
     fly    floating thumb stick: left/right banks, up climbs, down dives.
     lanes  swipe left/right to change lane, swipe up to jump, tap to swing.
     throw  drag to aim, then flick your finger up the screen to throw (faster flick = harder throw).
     punch  tap the pad to punch (a harder, quicker tap hits harder); swipe up for an uppercut. */
import { h, clamp } from '../core/util.js';

const now = () => performance.now();

export function touchMode(L) {
  const t = typeof L.touch === 'string' ? L.touch : L.touch && L.touch.mode;
  if (t) return t;
  if (L.kind === 'wheel') return 'steer';
  if (L.kind === 'draw') return 'draw';
  if (L.kind === 'buttons') return 'pad';
  return null; // watch / choices / fit: nothing to drive
}

/** Builds the touch surface element. fire(ev) sends a gesture to the TV; press(id, down) presses a layout button. */
export function touchSurface(mode, motion, fire, press, opt = {}) {
  const T = motion.touch = { px: motion.touch ? motion.touch.px : 0, py: motion.touch ? motion.touch.py : 0, steer: 0, lean: 0, roll: null, rot: 0 };
  if (mode === 'lanes') { T.roll = 0; T.px = 0; }
  const label = {
    pad: 'Drag to aim', slash: 'Swipe to slice', draw: 'Touch to draw', steer: 'Slide to steer', fly: 'Push to fly',
    lanes: 'Swipe to move, jump, slide · tap to strike', throw: 'Drag to aim · flick up to throw', punch: 'Tap = jab · swipe = hook or uppercut',
  }[mode] || '';
  const knob = h('i.tk-knob'), base = h('i.tk-base');
  const el = h('div.tpad.tp-' + mode, base, knob, h('span.tp-label', opt.label || label));
  let id = null, x0 = 0, y0 = 0, lx = 0, ly = 0, t0 = 0, hist = [], lastSwing = 0, lane = 0;
  const R = () => el.getBoundingClientRect();
  const vel = () => {                       // px/s over the last ~90 ms
    const t = now(); while (hist.length > 2 && t - hist[0][2] > 90) hist.shift();
    if (hist.length < 2) return [0, 0];
    const a = hist[0], b = hist[hist.length - 1], dt = Math.max(8, b[2] - a[2]) / 1000;
    return [(b[0] - a[0]) / dt, (b[1] - a[1]) / dt];
  };
  const showStick = (on, cx, cy) => {
    el.classList.toggle('held', on);
    if (cx != null) { const r = R(); base.style.left = knob.style.left = (cx - r.left) + 'px'; base.style.top = knob.style.top = (cy - r.top) + 'px'; }
  };
  const absolute = (cx, cy) => { const r = R(); T.px = clamp(((cx - r.left) / r.width) * 2.2 - 1.1, -1.1, 1.1); T.py = clamp(1.1 - ((cy - r.top) / r.height) * 2.2, -1.1, 1.1); };
  const swingFrom = (vx, vy) => {
    const sp = Math.hypot(vx, vy), r = R(), n = sp / Math.max(200, r.width);   // pad-widths per second
    if (n < 2.2 || now() - lastSwing < 150) return false;
    lastSwing = now();
    const L = sp || 1;
    fire({ e: 'swing', dx: +(vx / L * .5).toFixed(3), dy: +(-vy / L * .5).toFixed(3), spd: Math.round(clamp(260 + n * 120, 260, 1400)) });
    return true;
  };

  let rest = [0, 0];
  el.addEventListener('pointerdown', (e) => {
    if (id != null) return; e.preventDefault(); el.setPointerCapture(e.pointerId);
    id = e.pointerId; x0 = lx = e.clientX; y0 = ly = e.clientY; t0 = now(); hist = [[x0, y0, t0]]; rest = [T.px, T.py];
    if (mode === 'slash' || mode === 'draw') absolute(x0, y0);
    if (mode === 'draw' && opt.drawBtn) press(opt.drawBtn, true);
    if (mode === 'steer' || mode === 'fly') showStick(true, x0, y0);
    if (mode === 'throw' && opt.aimBtn) press(opt.aimBtn, true);
    if (mode === 'pad' || mode === 'throw') el.classList.add('held');
  });
  el.addEventListener('pointermove', (e) => {
    if (e.pointerId !== id) return; e.preventDefault();
    const x = e.clientX, y = e.clientY, dx = x - lx, dy = y - ly; lx = x; ly = y;
    hist.push([x, y, now()]);
    const r = R(), [vx, vy] = vel(), sp = Math.hypot(vx, vy);
    if (mode === 'pad' || mode === 'throw') {
      // relative with pointer acceleration: slow = precise, fast = covers the whole TV
      const g = (2.2 / r.width) * (opt.sens || 1) * clamp(.55 + sp / 1400, .55, 2.1);
      if (mode === 'throw' && -vy / Math.max(200, r.height) < .7) rest = [T.px, T.py]; // where the aim was before the flick began
      T.px = clamp(T.px + dx * g, -1.1, 1.1); T.py = clamp(T.py - dy * g * 1.25, -1.1, 1.1);
      if (mode === 'pad') { T.rot = sp * .5; swingFrom(vx, vy); }
    } else if (mode === 'slash' || mode === 'draw') {
      absolute(x, y); T.rot = sp * .9;
      if (mode === 'slash') swingFrom(vx, vy);
    } else if (mode === 'steer') {
      const s = clamp((x - x0) / (r.width * .28), -1, 1);
      T.steer = Math.sign(s) * Math.min(1.1, Math.abs(s) * .5 + s * s * .6);
      knob.style.left = (x0 - r.left + clamp(x - x0, -r.width * .28, r.width * .28)) + 'px';
    } else if (mode === 'fly') {
      const k = Math.min(r.width, r.height) * .3, sx = clamp((x - x0) / k, -1, 1), sy = clamp((y - y0) / k, -1, 1);
      T.steer = sx * 1.1; T.lean = -sy * .9;           // drag down = nose up (climb), like a flight stick pulled back
      knob.style.left = (x0 - r.left + sx * k) + 'px'; knob.style.top = (y0 - r.top + sy * k) + 'px';
    }
  });
  const up = (e) => {
    if (e.pointerId !== id) return; e.preventDefault(); id = null;
    const dt = now() - t0, dx = lx - x0, dy = ly - y0, dist = Math.hypot(dx, dy), [vx, vy] = vel();
    const r = R(), tap = dt < 260 && dist < 14;
    if (mode === 'draw' && opt.drawBtn) press(opt.drawBtn, false);
    if (mode === 'steer') { T.steer = 0; showStick(false); }
    if (mode === 'fly') { T.steer = 0; T.lean = 0; showStick(false); }
    el.classList.remove('held');
    if (mode === 'pad') { if (tap && opt.tapBtn) { press(opt.tapBtn, true); setTimeout(() => press(opt.tapBtn, false), 70); } }
    if (mode === 'lanes') {
      if (tap) fire({ e: 'flick', dir: 'fwd', g: 2 });
      else if (Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > 30) { lane = clamp(lane + Math.sign(dx), -1, 1); T.px = lane * .7; T.roll = lane * .62; fire({ e: 'lane', d: Math.sign(dx) }); }
      else if (dy < -30) { fire({ e: 'flick', dir: 'up', g: 1.8 }); }
      else if (dy > 30) fire({ e: 'flick', dir: 'down', g: 1.6 });
    }
    if (mode === 'throw') {
      const up = -vy / Math.max(200, r.height);   // screen-heights per second, upward
      if (up > 1.2 && dy < -25) {
        const g = clamp(1.1 + (up - 1.2) * .55, 1.1, 4);
        [T.px, T.py] = rest; // throwing must not move the aim
        fire({ e: 'flick', dir: 'fwd', g: +g.toFixed(2), ax: T.px, ay: T.py });
        fire({ e: 'swing', dx: +(vx / Math.max(1, Math.hypot(vx, vy)) * .3).toFixed(3), dy: .5, ax: T.px, ay: T.py, touch: 1, spd: Math.round(300 + g * 220) });
      }
      if (opt.aimBtn) setTimeout(() => press(opt.aimBtn, false), 30);
    }
    if (mode === 'punch') {
      const sp = Math.hypot(vx, vy) / Math.max(200, r.height);
      const g = tap ? clamp(2.8 - dt / 160, 1.4, 2.8) : clamp(1.6 + sp * .6, 1.6, 5.8);   // a fast upward swipe can ring the bell
      fire({ e: 'flick', dir: tap ? 'fwd' : Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : 'up', g: +g.toFixed(2) });
    }
    hist = [];
  };
  el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  el.addEventListener('contextmenu', (e) => e.preventDefault());
  // swing speed decays when the finger slows or lifts
  const decay = setInterval(() => { if (!el.isConnected) { clearInterval(decay); return; } T.rot *= id == null ? .5 : .82; }, 50);
  return el;
}

/** Small buttons that stand in for whole-body gestures in touch mode (shake to refill, jump, reload...). */
export function gestureButtons(list, fire) {
  if (!list || !list.length) return null;
  return h('div.tg-row', list.map((g) => {
    const b = h('button.tg', g.label);
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); b.classList.add('down'); fire({ e: g.e, ...(g.ev || {}) }); });
    const off = () => b.classList.remove('down');
    b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off); b.addEventListener('pointerleave', off);
    return b;
  }));
}
