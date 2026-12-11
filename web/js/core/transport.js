/* Phone <-> TV connection.
   Real play: PeerJS (WebRTC data channels). Each phone opens two channels to the TV:
     'ka-ctl'  reliable + ordered JSON (join, buttons, gestures, layouts, results)
     'ka-fast' unreliable + unordered binary motion packets (a late packet is simply replaced by the next)
   Local test mode (?local): BroadcastChannel between tabs of one browser, same API, no network. */
import { TV_PREFIX } from './proto.js';

const PEER_OPTS = { debug: 0, config: { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:global.stun.twilio.com:3478' }] } };

class Link {
  constructor(pid, sendFn, closeFn) { this.pid = pid; this._send = sendFn; this._close = closeFn; this.open = true; this.onmsg = null; this.onfast = null; this.onclose = null; }
  send(m) { if (this.open) { try { this._send(m); } catch (e) { /* channel closing */ } } }
  close() { if (this._close) try { this._close(); } catch (e) { /* already closed */ } }
  _ended() { if (!this.open) return; this.open = false; this.onclose && this.onclose(); }
}

/* ------------------------------------------------------------------ TV side */
export function createHost({ code, local, onLink, onStatus }) {
  return local ? localHost(code, onLink, onStatus) : peerHost(code, onLink, onStatus);
}

function peerHost(code, onLink, onStatus) {
  let peer = null, gen = 0, tries = 0, dead = false;
  const fastRoute = new Map(); // pid -> Link
  const status = (s, d) => onStatus && onStatus(s, d);
  function make() {
    const my = ++gen; const live = () => my === gen && !dead;
    try { peer && peer.destroy(); } catch (e) { /* ignore */ }
    status('connecting');
    peer = new window.Peer(TV_PREFIX + code, PEER_OPTS);
    peer.on('open', () => { if (!live()) return; tries = 0; status('ready'); });
    peer.on('error', (e) => {
      if (!live()) return;
      if (e.type === 'unavailable-id') { // an older TV page may still hold the code for a few seconds
        tries++; status(tries > 5 ? 'taken' : 'connecting'); setTimeout(() => live() && make(), tries > 5 ? 8000 : 3000);
      } else if (['network', 'server-error', 'socket-error', 'socket-closed', 'disconnected'].includes(e.type)) {
        status('offline'); setTimeout(() => { if (!live()) return; try { if (peer.destroyed) make(); else peer.reconnect(); } catch (x) { make(); } }, 3000);
      }
    });
    peer.on('disconnected', () => setTimeout(() => { if (!live()) return; try { if (!peer.destroyed) peer.reconnect(); } catch (e) { make(); } }, 1500));
    peer.on('connection', (c) => {
      const pid = c.metadata && typeof c.metadata.pid === 'string' ? c.metadata.pid.slice(0, 40) : null;
      if (!pid) { try { c.close(); } catch (e) { /* ignore */ } return; }
      if (c.label === 'ka-fast') {
        c.on('data', (d) => { const L = fastRoute.get(pid); if (L && L.onfast) L.onfast(d); });
        c.on('error', () => {});
        return;
      }
      c.on('open', () => {
        const L = new Link(pid, (m) => c.send(m), () => c.close());
        fastRoute.set(pid, L);
        c.on('data', (d) => { if (L.onmsg && d && typeof d === 'object') L.onmsg(d); });
        c.on('close', () => { if (fastRoute.get(pid) === L) fastRoute.delete(pid); L._ended(); });
        c.on('error', () => {});
        onLink(L);
      });
    });
  }
  make();
  return { destroy() { dead = true; try { peer && peer.destroy(); } catch (e) { /* ignore */ } } };
}

function localHost(code, onLink, onStatus) {
  const bc = new BroadcastChannel('ka-local-' + code);
  const links = new Map();
  bc.onmessage = (ev) => {
    const m = ev.data; if (!m || !m.pid || m.to) return;
    let L = links.get(m.pid);
    if (m.k === 'open') {
      if (L) L._ended();
      L = new Link(m.pid, (d) => bc.postMessage({ to: m.pid, k: 'ctl', d }), () => { bc.postMessage({ to: m.pid, k: 'close' }); });
      links.set(m.pid, L); onLink(L);
      bc.postMessage({ to: m.pid, k: 'opened' });
    } else if (!L) {
      if (m.k !== 'close') bc.postMessage({ to: m.pid, k: 'close' }); // TV restarted: tell the phone to reopen
    } else if (m.k === 'ctl') { L.onmsg && L.onmsg(m.d); }
    else if (m.k === 'fast') { L.onfast && L.onfast(m.d); }
    else if (m.k === 'close') { links.delete(m.pid); L._ended(); }
  };
  setTimeout(() => { onStatus && onStatus('ready'); bc.postMessage({ k: 'tv-up', pid: '*' }); }, 50);
  return { destroy() { bc.close(); } };
}

/* --------------------------------------------------------------- phone side */
export function createClient({ code, pid, local, onOpen, onMsg, onClose, onStatus }) {
  return local ? localClient(code, pid, onOpen, onMsg, onClose, onStatus) : peerClient(code, pid, onOpen, onMsg, onClose, onStatus);
}

function peerClient(code, pid, onOpen, onMsg, onClose, onStatus) {
  let peer = null, ctl = null, fast = null, isOpen = false, closed = false, timer = 0;
  const status = (s) => onStatus && onStatus(s);
  function dial() {
    if (closed) return;
    status('dialing');
    try { ctl && ctl.close(); } catch (e) { /* ignore */ }
    try { fast && fast.close(); } catch (e) { /* ignore */ }
    const id = TV_PREFIX + code;
    ctl = peer.connect(id, { label: 'ka-ctl', reliable: true, serialization: 'json', metadata: { pid } });
    fast = peer.connect(id, { label: 'ka-fast', reliable: false, serialization: 'raw', metadata: { pid } });
    const myCtl = ctl;
    clearTimeout(timer);
    timer = setTimeout(() => { if (!isOpen && myCtl === ctl && !closed) { status('slow'); retry(); } }, 9000);
    ctl.on('open', () => { if (myCtl !== ctl) return; clearTimeout(timer); isOpen = true; status('open'); onOpen && onOpen(); });
    ctl.on('data', (d) => { if (myCtl === ctl && d && typeof d === 'object') onMsg && onMsg(d); });
    ctl.on('close', () => { if (myCtl !== ctl) return; const was = isOpen; isOpen = false; if (was) onClose && onClose(); retry(); });
    ctl.on('error', () => {});
    fast.on('error', () => {});
  }
  let retryT = 0;
  function retry() { if (closed) return; clearTimeout(retryT); retryT = setTimeout(() => { if (closed) return; if (!peer || peer.destroyed) start(); else if (peer.disconnected) { try { peer.reconnect(); } catch (e) { start(); } } else dial(); }, 1800); }
  function start() {
    try { peer && peer.destroy(); } catch (e) { /* ignore */ }
    status('connecting');
    peer = new window.Peer(PEER_OPTS);
    peer.on('open', dial);
    peer.on('error', (e) => {
      if (e.type === 'peer-unavailable') { status('notfound'); retry(); }
      else if (['network', 'server-error', 'socket-error', 'socket-closed'].includes(e.type)) { status('offline'); retry(); }
    });
    peer.on('disconnected', () => { if (!closed) setTimeout(() => { try { if (!peer.destroyed) peer.reconnect(); } catch (e) { start(); } }, 1200); });
  }
  start();
  return {
    send(m) { if (isOpen) try { ctl.send(m); } catch (e) { /* ignore */ } },
    sendFast(buf) { if (isOpen && fast && fast.open) try { fast.send(buf); } catch (e) { /* ignore */ } },
    get open() { return isOpen; },
    poke() { if (!isOpen) retry(); },
    close() { closed = true; isOpen = false; clearTimeout(retryT); clearTimeout(timer); try { peer && peer.destroy(); } catch (e) { /* ignore */ } },
  };
}

function localClient(code, pid, onOpen, onMsg, onClose, onStatus) {
  const bc = new BroadcastChannel('ka-local-' + code);
  let isOpen = false, closed = false, t = 0;
  const hello = () => { if (!closed && !isOpen) { bc.postMessage({ pid, k: 'open' }); t = setTimeout(hello, 1500); } };
  bc.onmessage = (ev) => {
    const m = ev.data; if (!m) return;
    if (m.k === 'tv-up') { if (isOpen) { isOpen = false; onClose && onClose(); } clearTimeout(t); hello(); return; }
    if (m.to !== pid) return;
    if (m.k === 'opened') { clearTimeout(t); if (!isOpen) { isOpen = true; onStatus && onStatus('open'); onOpen && onOpen(); } }
    else if (m.k === 'ctl') onMsg && onMsg(m.d);
    else if (m.k === 'close') { const was = isOpen; isOpen = false; if (was) onClose && onClose(); clearTimeout(t); t = setTimeout(hello, 1000); }
  };
  onStatus && onStatus('connecting');
  hello();
  addEventListener('pagehide', () => bc.postMessage({ pid, k: 'close' }));
  return {
    send(d) { if (isOpen) bc.postMessage({ pid, k: 'ctl', d }); },
    sendFast(buf) { if (isOpen) bc.postMessage({ pid, k: 'fast', d: buf }); },
    get open() { return isOpen; },
    poke() {},
    close() { closed = true; bc.postMessage({ pid, k: 'close' }); bc.close(); },
  };
}
