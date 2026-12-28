/* Players on the TV: joining, reconnecting, host hand-over and each phone's live motion. */
import { PK, PK_LEN, PLAYER_COLORS, MAX_PLAYERS } from '../core/proto.js';
import { OneEuro, clamp, now } from '../core/util.js';

const LEAD = .028;   // seconds

export class PlayerMotion {
  constructor() {
    this.f = [0, 0, -1]; this.px = 0; this.py = 0; this.rawPx = 0; this.rawPy = 0;
    this.roll = 0; this.steer = 0; this.lean = 0; this.up = [0, 1, 0];
    this.rot = 0; this.lin = 0; this.en = 0; this.btn = 0; this.seq = -1; this.t = -9;
    this.fxF = new OneEuro(1.8, 3.2, 4); this.fyF = new OneEuro(1.8, 3.2, 4);   // steady when still, instant when moving
    this.vx = 0; this.vy = 0; // pointer velocity (screen units / s)
    this._lp = null;
  }
  feed(buf) {
    let f;
    if (buf instanceof ArrayBuffer) f = new Float32Array(buf);
    else if (ArrayBuffer.isView(buf)) f = new Float32Array(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
    else return false;
    if (f.length < PK_LEN) return false;
    const seq = f[PK.SEQ];
    if (seq <= this.seq && this.seq - seq < 5000) return false; // late packet
    this.seq = seq;
    const t = now(); this.t = t;
    this.btn = f[PK.BTN] | 0;
    const L = Math.hypot(f[PK.FX], f[PK.FY], f[PK.FZ]) || 1;
    this.f = [f[PK.FX] / L, f[PK.FY] / L, f[PK.FZ] / L];
    this.rawPx = f[PK.PX]; this.rawPy = f[PK.PY];
    const npx = this.fxF.filter(this.rawPx, t), npy = this.fyF.filter(this.rawPy, t);
    if (this._lp) { const dt = Math.max(0.008, t - this._lp[2]); this.vx = this.vx * 0.5 + ((npx - this._lp[0]) / dt) * 0.5; this.vy = this.vy * 0.5 + ((npy - this._lp[1]) / dt) * 0.5; }
    this._lp = [npx, npy, t];
    this.px = npx; this.py = npy;
    this.roll = f[PK.ROLL]; this.steer = f[PK.STEER]; this.lean = f[PK.LEAN];
    this.up = [f[PK.UX], f[PK.UY], f[PK.UZ]];
    this.rot = f[PK.ROT]; this.lin = f[PK.LIN]; this.en = f[PK.EN];
    return true;
  }
  /** pointer in [0..1] screen space (clamped), y down. Looks a few hundredths of a second ahead while you move,
      which cancels the time the reading took to reach the TV. */
  screen(clampIt = true) {
    const sp = Math.hypot(this.vx, this.vy), k = Math.min(1, Math.max(0, (sp - .5) / 2)) * LEAD * (now() - this.t < .12 ? 1 : 0);
    const x = (this.px + this.vx * k + 1) / 2, y = (1 - this.py - this.vy * k) / 2;
    return clampIt ? [clamp(x, 0, 1), clamp(y, 0, 1)] : [x, y];
  }
  /** pointer with aim help: near a target {x,y,r} (same units as screen()) it is drawn gently toward it. k = 0..1 */
  assisted(targets, k = .3, clampIt = true) {
    const [x, y] = this.screen(clampIt); let bx = x, by = y, bd = 1;
    for (const t of targets) { const d = Math.hypot((t.x - x) * 1.78, t.y - y) / t.r; if (d < bd) { bd = d; bx = t.x; by = t.y; } }
    const f = k * (1 - bd) * (bd > .3 ? 1 : bd / .3 * .6 + .4); return [x + (bx - x) * f, y + (by - y) * f];
  }
  /** screen position carried by a gesture or button message (the aim from just before the move), or the live one */
  evScreen(ev) { return ev && ev.ax != null ? [clamp((ev.ax + 1) / 2, 0, 1), clamp((1 - ev.ay) / 2, 0, 1)] : this.screen(); }
  stale() { return now() - this.t > 1.2; }
}

export class Players {
  constructor() {
    this.list = [];            // all known players (connected or briefly away), join order
    this.onChange = () => {};
    this.onMsg = () => {};     // (player, msg)
    this.onJoin = () => {};
    this.onLeave = () => {};
  }
  get connected() { return this.list.filter((p) => p.connected); }
  get host() { return this.list.find((p) => p.host) || null; }
  byPid(pid) { return this.list.find((p) => p.pid === pid); }

  attach(link) {
    let pendingHello = true;
    link.onmsg = (m) => {
      if (pendingHello) {
        if (m.t !== 'hello' || typeof m.pid !== 'string') return;
        pendingHello = false;
        this.hello(link, m);
        return;
      }
      const p = link.player; if (!p || p.link !== link) return;
      p.lastMsg = now();
      if (m.t === 'pong') { const rtt = performance.now() - m.a; if (rtt >= 0 && rtt < 3000) p.rtt = p.rtt ? p.rtt * 0.8 + rtt * 0.2 : rtt; return; }
      if (m.t === 'me') { p.help = m.help | 0; p.style = m.style | 0; }
      if (m.t === 'btn') { const ids = p.btnIds || []; const i = ids.indexOf(m.id); if (i >= 0) { if (m.d) p.m.btn |= 1 << i; else p.m.btn &= ~(1 << i); } }
      if (m.t === 'cal') { p.centered = true; p.m.fxF.reset(); p.m.fyF.reset(); this.onChange(); }
      this.onMsg(p, m);
    };
    link.onfast = (d) => { const p = link.player; if (p && p.link === link) p.m.feed(d); };
    link.onclose = () => {
      const p = link.player; if (!p || p.link !== link) return;
      p.connected = false; p.leftAt = now(); p.link = null;
      this.reassignHost(); this.onLeave(p); this.onChange();
    };
  }

  hello(link, m) {
    const name = String(m.name || 'Player').replace(/[<>]/g, '').trim().slice(0, 14) || 'Player';
    let p = this.byPid(m.pid);
    // a phone that lost its saved id (cleared browser, new tab) takes back a seat left empty under the same name
    if (!p) { const seat = this.list.find((x) => !x.connected && x.name.toLowerCase() === name.toLowerCase()); if (seat) { seat.pid = m.pid; p = seat; } }
    if (p) { // reconnect: same player, same colour, same score
      if (p.link && p.link !== link) { try { p.link.onclose = null; p.link.close(); } catch (e) { /* ignore */ } }
      p.link = link; p.connected = true; p.name = name; p.m.seq = -1;
    } else {
      const used = new Set(this.list.map((x) => x.slot));
      if (this.list.length >= MAX_PLAYERS) {
        // drop the longest-gone player to make room, or refuse
        const gone = this.list.filter((x) => !x.connected).sort((a, b) => a.leftAt - b.leftAt)[0];
        if (gone) this.remove(gone); else { link.send({ t: 'kick', why: 'The TV already has 8 players.' }); setTimeout(() => link.close(), 300); return; }
      }
      const used2 = new Set(this.list.map((x) => x.slot));
      let slot = 0; while (used2.has(slot)) slot++;
      void used;
      p = { pid: m.pid, slot, name, color: PLAYER_COLORS[slot], link, connected: true, host: false, m: new PlayerMotion(), centered: false, help: 0, style: 0, tried: 0, rtt: 0, joinedAt: now(), lastMsg: now(), btnIds: [] };
      this.list.push(p);
    }
    p.help = m.help | 0; p.style = m.style | 0;
    link.player = p;
    if (!this.host) p.host = true;
    link.send({ t: 'welcome', slot: p.slot, host: p.host, name: p.name, ...(this.extra ? this.extra(p) : {}) });
    this.onJoin(p); this.onChange();
  }

  reassignHost() {
    const h = this.host;
    if (h && h.connected) return;
    const next = this.list.find((p) => p.connected);
    if (!next) return; // keep the old host marked until someone is back
    if (h) h.host = false;
    next.host = true;
    for (const p of this.connected) p.link.send({ t: 'host', host: p.host, name: next.name });
  }
  remove(p) { this.list = this.list.filter((x) => x !== p); if (p.host) { p.host = false; this.reassignHost(); } this.onChange(); }
  send(p, m) { if (p && p.connected && p.link) p.link.send(m); }
  sendAll(m) { for (const p of this.connected) p.link.send(m); }
  ping() { const a = performance.now(); for (const p of this.connected) p.link.send({ t: 'ping', a }); }
}
