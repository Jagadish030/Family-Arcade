/* Family Arcade TV: pairing, library, game intro, game runner, results, pause and the remote. */
import { h, $, $$, esc, store, sleep, now, clamp } from '../core/util.js';
import { CODE_CHARS } from '../core/proto.js';
import { GAMES, GRIPS, DIFFICULTIES, gameById } from '../core/catalog.js';
import { badgeSVG, markSVG, SPARK_SVG, gripSVG, uiIcon } from '../core/art.js';
import { createHost } from '../core/transport.js';
import { Players } from './players.js';
import { audio } from './audio.js';
import { HUD } from './hud.js';
import { Stage3D } from './stage3d.js';
import { Canvas2D } from './fx2d.js';

const Q = new URLSearchParams(location.search);
const LOCAL = Q.has('local');
const CFG = window.FA_CONFIG || {};
const APP = !!window.FAApp || /androidplatform\.net$/.test(location.hostname);
const DIFF_K = { easy: .72, normal: 1, hard: 1.32 };
/* one jewel-tone accent per game for the TV menus (the phone keeps the catalog inks) */
const ACCENT = { blade: '#7c5cff', glide: '#2ec5a0', wheel: '#ff5a3c', wingshot: '#f6b73c', sketch: '#ff4d9d', spray: '#3dd68c', slice: '#ff7a45', runner: '#3fa9ff',
  bowl: '#ff9f1c', punch: '#ff3b5c', darts: '#2bd4c4', hockey: '#39c6ff', brawl: '#4cc9ff' };
const accent = (g) => ACCENT[g.id] || g.ink;
const EMBLEM = '<svg viewBox="0 0 120 120" aria-hidden="true"><defs><linearGradient id="emg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe7ae"/><stop offset="1" stop-color="#e0a53a"/></linearGradient></defs>'
  + '<path d="M60 6 L106 32 V88 L60 114 L14 88 V32 Z" fill="#0d1532" stroke="url(#emg)" stroke-width="4" stroke-linejoin="round"/>'
  + '<path d="M60 17 L96 38 V82 L60 103 L24 82 V38 Z" fill="none" stroke="rgba(255,255,255,.18)" stroke-width="1.5"/>'
  + '<text x="60" y="80" text-anchor="middle" font-family="Teko" font-weight="600" font-size="52" letter-spacing="1" fill="#fff">FA</text></svg>';

/* ------------------------------------------------------------------ state */
const T = {
  screen: 'boot', sel: store.get('lastGame', 'blade'), cat: 'all',
  game: null, mode: null, diff: store.get('diff', 'normal'),
  run: null, paused: false, pauseWhy: '', netState: 'connecting',
  code: store.get('tvcode', ''),
};
if (!/^[A-Z0-9]{4}$/.test(T.code) || [...T.code].some((c) => !CODE_CHARS.includes(c))) { T.code = Array.from({ length: 4 }, () => CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]).join(''); store.set('tvcode', T.code); }
if (Q.get('code')) T.code = Q.get('code').toUpperCase();

let libBuilt = false; // declared before networking starts: the host reports its status straight away
const players = new Players();
const scr = { lib: $('#lib'), intro: $('#intro'), game: $('#game'), results: $('#results') };

/* ------------------------------------------------------------------ boot */
$('#boot').innerHTML = EMBLEM;
if (document.fonts) { document.fonts.load('600 40px Teko').catch(() => {}); document.fonts.load('400 40px Teko').catch(() => {}); }
addEventListener('pointermove', () => document.body.classList.add('mouse'), { once: true });
const unlockAudio = () => { audio.unlock(); if (audio.ctx && !audio.music.playing && (T.screen === 'lib' || T.screen === 'intro')) audio.music.play('menu'); };
addEventListener('keydown', unlockAudio); addEventListener('pointerdown', unlockAudio);
audio.unlock(); // allowed straight away inside the TV app

/* ------------------------------------------------------------------ site address for the QR code */
function siteBase() {
  if (/^https?:$/.test(location.protocol) && !/androidplatform\.net$/.test(location.hostname)) return new URL('.', location.href).href;
  let s = store.get('site', '') || CFG.site || (CFG.sites || [])[0] || '';
  if (!s) return '';
  if (!/^https?:\/\//i.test(s)) s = 'https://' + s;
  try { return new URL('.', /\/$|\.html$/i.test(s) ? s : s + '/').href; } catch (e) { return ''; }
}
function joinUrl() { const b = siteBase(); if (!b) return ''; return b + 'play.html' + (LOCAL ? '?local' : '') + '#' + T.code; }

/* ------------------------------------------------------------------ networking */
createHost({
  code: T.code, local: LOCAL,
  onLink: (link) => players.attach(link),
  onStatus: (s) => { T.netState = s; paintTicketNet(); },
});
players.onJoin = (p) => { audio.sfx('join'); toast(markSVG(p.color, 34) + `<span>${esc(p.name)} joined</span>`); pushView(p); if (T.run) T.run.playerBack(p); };
players.onLeave = (p) => { audio.sfx('leave'); if (T.run) T.run.playerLeft(p); };
players.onChange = () => { if (T.screen === 'lib') paintStamps(); if (T.screen === 'intro') { paintReady(); pushAll(); } };
players.onMsg = onPhone;
setInterval(() => players.ping(), 2000);
setInterval(() => { // forget players who left the lobby long ago
  if (T.run) return;
  for (const p of players.list) if (!p.connected && now() - p.leftAt > 45) players.remove(p);
}, 5000);

function onPhone(p, m) {
  if (m.t === 'hello') { // a phone can re-send hello (e.g. name change); learn the site address for the TV app
    if (typeof m.site === 'string' && /^https:\/\/[^\s"'<>]+$/i.test(m.site) && APP) { const s = m.site.replace(/play\.html.*$/, ''); if (s !== store.get('site', '')) { store.set('site', s); paintTicket(); } }
    return;
  }
  if (m.t === 'nav') return nav(p, m);
  if (m.t === 'pause') { if (T.run && !T.paused) setPause(true, `${p.name} paused the game.`); return; }
  if (m.t === 'resume') { if (T.paused) resume(); return; }
  if (m.t === 'cal') { if (T.run) T.run.onCal(p); return; }
  if (!T.run || T.paused) return;
  if (m.t === 'btn') T.run.onButton(p, m.id, !!m.d);
  else if (m.t === 'ev') T.run.onEvent(p, m);
  else if (m.t === 'choice') T.run.onChoice(p, m.i | 0);
}

function nav(p, m) {
  if (!p.host && !['again'].includes(m.a)) return; // only the host drives menus
  if (m.a === 'pick' && (T.screen === 'lib' || T.screen === 'intro')) { const g = gameById(m.game); if (g) { focusGame(g.id); openIntro(g.id); } }
  else if (m.a === 'mode' && T.screen === 'intro') setMode(m.mode);
  else if (m.a === 'diff' && T.screen === 'intro') setDiff(m.diff);
  else if (m.a === 'start' && T.screen === 'intro') startGame();
  else if (m.a === 'back' && T.screen === 'intro') showLib();
  else if (m.a === 'again' && T.screen === 'results' && p.host) startGame();
  else if (m.a === 'menu' && T.screen === 'results') showLib();
  else if (m.a === 'quit' && T.run) { quitRun(); showLib(); }
}

/* ------------------------------------------------------------------ views sent to phones */
function pushView(p) {
  const host = players.host;
  const base = { t: 'view', hostName: host ? host.name : '', count: players.connected.length };
  if (T.screen === 'lib' || T.screen === 'boot') players.send(p, { ...base, v: 'lobby', sel: T.sel });
  else if (T.screen === 'intro') { const st = canStart(); players.send(p, { ...base, v: 'intro', game: T.game.id, mode: T.mode, diff: T.diff, canStart: st.ok, why: st.why }); }
  else if (T.screen === 'game' && T.run) T.run.resend(p);
  else if (T.screen === 'results' && T.lastResults) players.send(p, { ...base, ...(T.lastResults.get(p) || { v: 'results', title: 'Watch the TV' }) });
}
function pushAll() { for (const p of players.connected) pushView(p); }

/* ------------------------------------------------------------------ screens */
function setScreen(name) {
  T.screen = name;
  for (const k in scr) scr[k].classList.toggle('on', k === name);
}

/* ---------- library ---------- */
function buildLib() {
  const head = h('header.lib-head',
    h('div.brand', h('div.burst', { html: EMBLEM }), h('div', h('h1', { html: 'Family <em>Arcade</em>' }), h('p', { html: '13 games &nbsp;·&nbsp; motion or touch controls' }))),
    h('div.ticket', h('div.qr#qr'), h('div.tk', h('div.code#code', T.code), h('p.how', 'Scan the QR, or type this code on your phone'), h('p', h('span.net#net', h('i'), h('span#netT', 'Starting…')), h('span#pcount', '')))));
  const spot = h('div.spot#spot');
  const grid = h('div.grid', spot, ...GAMES.map((g) => h('div.lab', { 'data-id': g.id, style: { '--c': accent(g) } },
    h('div.in', h('span.no', 'No.' + String(g.no).padStart(2, '0')), h('span.pl', g.players[0] === g.players[1] ? g.players[0] + 'P' : `${g.players[0]}–${g.players[1]}P`), h('div.med', { html: badgeSVG(g.id) }), h('div.nm', g.title)))));
  const rays = h('div.rays#rays', { html: raysSVG() });
  // built through innerHTML so the paths land in the SVG namespace (document.createElement('svg') would be inert)
  const fuse = h('div', { html: '<svg class="fuse" viewBox="0 0 1920 1080" aria-hidden="true"><path class="p1" id="fz1"/><path class="p2" id="fz2"/></svg>' }).firstChild;
  const spark = h('div.spark#spark', { html: SPARK_SVG });
  const foot = h('footer.lib-foot', h('div#stamps', { style: { display: 'flex', gap: '1.6rem', alignItems: 'center' } }), h('div.hint#libHint'));
  scr.lib.replaceChildren(rays, head, grid, fuse, spark, foot);
  grid.addEventListener('click', (e) => { const l = e.target.closest('.lab'); if (l) { focusGame(l.dataset.id); openIntro(l.dataset.id); } });
  libBuilt = true;
  paintTicket(); paintStamps();
}
function raysSVG() { let s = ''; for (let i = 0; i < 24; i++) { const a0 = i * 15 * Math.PI / 180, a1 = (i * 15 + 7.5) * Math.PI / 180; s += `<path d="M220 220 L${220 + Math.cos(a0) * 220} ${220 + Math.sin(a0) * 220} L${220 + Math.cos(a1) * 220} ${220 + Math.sin(a1) * 220} Z" fill="#ffb000" opacity=".28"/>`; } return `<svg viewBox="0 0 440 440">${s}</svg>`; }
function paintTicket() {
  if (!libBuilt) return;
  $('#code').textContent = T.code;
  const q = $('#qr'); q.innerHTML = ''; const url = joinUrl();
  if (url && window.QRCode) { try { new window.QRCode(q, { text: url, width: 244, height: 244, colorDark: '#111111', colorLight: '#f4e9d4', correctLevel: window.QRCode.CorrectLevel.M }); } catch (e) { /* ignore */ } }
  else q.append(h('div', { style: { font: '600 1.7rem Hind', textAlign: 'center', padding: '1rem' } }, 'Open the game website on your phone and type the code'));
  paintTicketNet();
}
function paintTicketNet() {
  if (!libBuilt) return;
  const n = $('#net'), t = $('#netT');
  const map = { ready: ['Ready', false], connecting: ['Connecting…', true], offline: ['No internet, retrying', true], taken: ['Code busy, retrying', true] };
  const [txt, bad] = map[T.netState] || ['…', true];
  n.classList.toggle('bad', bad); t.textContent = txt;
  const c = players.connected.length; $('#pcount').textContent = c ? ` · ${c} playing` : ' · up to 8 players';
}
function paintStamps() {
  if (!libBuilt) return;
  const box = $('#stamps'); box.replaceChildren();
  for (const p of players.list) box.append(stampEl(p));
  if (!players.list.length) box.append(h('div.empty-stamp', 'Scan the code with your phone camera to join'));
  const host = players.host;
  $('#libHint').innerHTML = host ? `${esc(host.name)} picks on the phone &nbsp;<b>▸ ${esc(gameById(T.sel).title)}</b>` : 'Or use the remote: <b>arrows + OK</b>';
  paintTicketNet();
}
function stampEl(p, withReady = false) {
  return h('div.stamp' + (p.connected ? '' : '.away'), { html: markSVG(p.color, 40) + `<span>${esc(p.name)}</span>` + (p.host ? `<span class="crown">${uiIcon('crown', 22)}</span>` : '') + (withReady && p.centered ? `<span class="ok">${uiIcon('check', 18)}</span>` : '') });
}
function focusGame(id, sound = true) {
  if (!gameById(id)) return;
  const changed = T.sel !== id; T.sel = id; store.set('lastGame', id);
  $$('.lab', scr.lib).forEach((l) => l.classList.toggle('lit', l.dataset.id === id));
  paintSpot(gameById(id));
  placeFuse();
  if (changed && sound) audio.sfx('nav');
  if (T.screen === 'lib') { paintStamps(); for (const p of players.connected) if (p.host) players.send(p, { t: 'view', v: 'lobby', sel: id, hostName: p.name, count: players.connected.length }); }
}
/* the spotlight: everything about the highlighted game, big enough to read from the sofa */
function paintSpot(g) {
  const el = $('#spot'); if (!el || !g) return;
  const CAT = { swing: 'Swing', aim: 'Aim', tilt: 'Tilt', party: 'Party', active: 'Active' };
  const n = g.players[0] === g.players[1] ? `${g.players[0]} player${g.players[0] > 1 ? 's' : ''}` : `${g.players[0]}–${g.players[1]} players`;
  el.style.setProperty('--c', accent(g));
  el.replaceChildren(
    h('div.sp-art', h('i.sp-ring'), h('div.sp-med', { html: badgeSVG(g.id) })),
    h('div.sp-tag', CAT[g.cat] || ''),
    h('div.sp-title', g.title),
    h('p.sp-line', g.tag),
    h('div.sp-chips', h('span', n), h('span.mo', 'Motion'), g.touch ? h('span.to', 'Touch') : null),
    h('div.sp-modes', g.modes.map((m) => h('span', m.name))));
  el.classList.remove('swap'); void el.offsetWidth; el.classList.add('swap');
}
function placeFuse() {
  const lab = $(`.lab[data-id="${T.sel}"]`, scr.lib); if (!lab) return;
  const tv = $('#tv').getBoundingClientRect(), r = lab.getBoundingClientRect(), k = 1920 / tv.width;
  if (!tv.width || !r.width) return;   // page hidden or not laid out yet
  const ex = (r.right - tv.left) * k + 16, ey = (r.top - tv.top) * k - 16;
  // the fuse runs from the players' stamps along the gutter under the grid, then up the column gutter to the lit label
  const grid = $('.grid', scr.lib).getBoundingClientRect(), gy = (grid.bottom - tv.top) * k + 14, gx = ex - 4;
  const sx = 96, sy = 1004;
  const d = `M ${sx} ${sy} Q ${sx} ${gy} ${sx + 40} ${gy} L ${gx - 36} ${gy} Q ${gx} ${gy} ${gx} ${gy - 36} L ${gx} ${ey + 30} Q ${gx} ${ey} ${ex} ${ey}`;
  $('#fz1').setAttribute('d', d); $('#fz2').setAttribute('d', d);
  const sp = $('#spark'); sp.style.left = ex / 19.2 + '%'; sp.style.top = ey / 10.8 + '%';
  const ry = $('#rays'); ry.style.left = ((r.left + r.width / 2 - tv.left) * k) / 19.2 + '%'; ry.style.top = ((r.top + r.height / 2 - tv.top) * k) / 10.8 + '%';
}
function showLib() {
  if (!libBuilt) buildLib();
  setScreen('lib'); T.game = null;
  requestAnimationFrame(() => focusGame(T.sel, false));
  audio.music.play('menu');
  pushAll();
}

/* ---------- intro ---------- */
function openIntro(id) {
  const g = gameById(id); if (!g) return;
  if (T.screen === 'lib') { const l = $(`.lab[data-id="${id}"]`, scr.lib); if (l) { l.classList.add('burst'); setTimeout(() => l.classList.remove('burst'), 700); } audio.sfx('select'); }
  T.game = g;
  const savedMode = store.get('mode.' + g.id, g.modes[0].id);
  T.mode = g.modes.some((m) => m.id === savedMode) ? savedMode : g.modes[0].id;
  const grip = GRIPS[g.grip];
  scr.intro.replaceChildren(
    h('div.big', { style: { '--c': accent(g) } }, h('div.in', h('div.ray', { html: raysSVG() }), h('span.no', 'No.' + String(g.no).padStart(2, '0')), h('div.med', { html: badgeSVG(g.id) }), h('div', { style: { alignSelf: 'stretch', position: 'relative' } }, h('div.nm', g.title), h('div.tg', g.tag)))),
    h('div.col',
      h('div', h('h3', 'Choose a mode'), h('div.slips#slips'), h('div.diffs#diffs')),
      h('div', h('div.gripcard', h('div', { html: gripSVG(g.grip) }), h('div', h('b', grip.name), h('p', grip.text))), h('h3', 'How to play'), h('ol.steps', g.how.map((s) => h('li', s))))),
    h('div.ready#ready'));
  setTimeout(() => { setScreen('intro'); paintModes(); paintReady(); pushAll(); }, T.screen === 'lib' ? 380 : 0);
}
function paintModes() {
  const g = T.game; if (!g) return; const n = players.connected.length;
  $('#slips').replaceChildren(...g.modes.map((m) => h('div.slip' + (m.id === T.mode ? '.on' : '') + (m.min && n < m.min ? '.off' : ''), h('b', m.name), h('span', m.min && n < m.min ? `Needs ${m.min} players. ${m.desc}` : m.desc))));
  $('#diffs').replaceChildren(...DIFFICULTIES.map((d) => h('div' + (d.id === T.diff ? '.on' : ''), d.name)));
}
function canStart() {
  const g = T.game; if (!g) return { ok: false };
  const n = players.connected.length, md = g.modes.find((m) => m.id === T.mode) || {};
  const min = Math.max(g.players[0], md.min || 1);
  if (n < min) return { ok: false, why: `Needs ${min} players` };
  return { ok: true, why: n > g.players[1] ? `First ${g.players[1]} play` : '' };
}
function paintReady() {
  const box = $('#ready'); if (!box || !T.game) return;
  const st = canStart(), host = players.host;
  box.replaceChildren(...players.connected.map((p) => stampEl(p, true)),
    h('div.msg' + (st.ok ? '' : '.warn'), st.ok ? h('span', `Point at the TV and tap Centre`) : h('span', 'Waiting for players'), h('b', st.ok ? (host ? `${host.name}: press Start` : 'Press OK to start') : st.why)));
}
function setMode(id) { if (!T.game || !T.game.modes.some((m) => m.id === id)) return; T.mode = id; store.set('mode.' + T.game.id, id); audio.sfx('nav'); paintModes(); paintReady(); pushAll(); }
function setDiff(d) { if (!DIFF_K[d]) return; T.diff = d; store.set('diff', d); audio.sfx('nav'); paintModes(); pushAll(); }

/* ---------- game runner ---------- */
async function startGame() {
  const st = canStart(); if (!st.ok || T.run) { audio.sfx('miss'); return; }
  const g = T.game, md = g.modes.find((m) => m.id === T.mode);
  const active = players.connected.slice(0, g.players[1]);
  audio.sfx('select'); audio.music.stop(.4);
  setScreen('game');
  const root = scr.game.querySelector('.root'); root.replaceChildren();
  for (const p of players.connected) if (!active.includes(p)) players.send(p, { t: 'view', v: 'wait', text: 'Watching this one', sub: `${g.title} takes up to ${g.players[1]} players.` });
  const run = new Run(g, md, T.diff, active, root);
  T.run = run;
  try { await run.load(); } catch (e) { console.error(e); toast(uiIcon('close', 34) + `<span>Could not start ${esc(g.title)}</span>`); quitRun(); showLib(); }
}
function quitRun() { if (!T.run) return; const r = T.run; T.run = null; r.destroy(); setPause(false); }

class Run {
  constructor(g, md, diff, active, root) {
    this.g = g; this.md = md; this.diff = diff; this.players = active; this.root = root;
    this.layouts = new Map(); this.t = 0; this.alive = true; this.inst = null; this.disposers = [];
    this.hud = new HUD(root); this.waiters = [];
  }
  async load() {
    const mod = await import(`../games/${this.g.id}.js`);
    if (!this.alive) return;
    const ctx = this.ctx();
    this.inst = await mod.default(ctx);
    if (!this.alive) { this.inst && this.inst.destroy && this.inst.destroy(); return; }
    this.last = performance.now();
    const loop = (t) => { if (!this.alive) return; const dt = Math.min(.05, (t - this.last) / 1000); this.last = t; if (!T.paused) { this.t += dt; this.tickWaiters(); try { this.inst.update && this.inst.update(dt, this.t); } catch (e) { console.error(e); } } else if (this.inst.paint) this.inst.paint(); requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
  }
  tickWaiters() { this.waiters = this.waiters.filter((w) => { if (this.t >= w.at) { w.res(); return false; } return true; }); }
  ctx() {
    const run = this;
    return {
      id: this.g.id, meta: this.g, mode: this.md.id, modeMeta: this.md, diff: this.diff, D: DIFF_K[this.diff],
      root: this.root, hud: this.hud, audio, players: this.players,
      get time() { return run.t; },
      stage3d: (o) => { const s = new Stage3D(run.root, o); run.disposers.push(() => s.dispose()); return s; },
      canvas2d: (o) => { const c = new Canvas2D(run.root, o); run.disposers.push(() => c.dispose()); return c; },
      layout: (p, L) => { if (run.alive) run.setLayout(p, L); },
      patch: (p, L) => { if (!run.alive) return; for (const q of p ? [p] : run.players) { const cur = run.layouts.get(q) || {}; Object.assign(cur, L); run.layouts.set(q, cur); if (L.buttons) q.btnIds = L.buttons.map((b) => b.id); players.send(q, { t: 'layout', layout: L }); } },
      set: (p, msg) => { if (!run.alive) return; for (const q of p ? [p] : run.players) players.send(q, { t: 'set', ...msg }); },
      buzz: (p, pat = 40) => { if (!run.alive) return; for (const q of p ? [p] : run.players) players.send(q, { t: 'buzz', p: pat }); },
      btn: (p, id) => { const i = (p.btnIds || []).indexOf(id); return i >= 0 && !!(p.m.btn & (1 << i)); },
      wait: (sec) => new Promise((res) => run.waiters.push({ at: run.t + sec, res })),
      say: (t) => { if (run.alive && t) audio.say(t); }, sfx: (n, o) => { if (run.alive) audio.sfx(n, o); },
      finish: (r) => run.finish(r),
      best: (p, score, lowerIsBetter = false) => bestCheck(run.g.id + '.' + run.md.id, p, score, lowerIsBetter),
      get paused() { return T.paused; },
    };
  }
  setLayout(p, L) { for (const q of p ? [p] : this.players) { this.layouts.set(q, L); q.btnIds = (L.buttons || []).map((b) => b.id); q.m.btn = 0; players.send(q, { t: 'view', v: 'play', layout: L }); } }
  resend(p) {
    if (!this.players.includes(p)) { players.send(p, { t: 'view', v: 'wait', text: 'Watching this one', sub: 'Join the next game.' }); return; }
    if (T.paused) players.send(p, { t: 'view', v: 'paused', reason: T.pauseWhy });
    else { const L = this.layouts.get(p); if (L) { p.btnIds = (L.buttons || []).map((b) => b.id); players.send(p, { t: 'view', v: 'play', layout: L }); } }
  }
  onButton(p, id, d) { if (this.players.includes(p) && this.inst && this.inst.onButton) this.inst.onButton(p, id, d); }
  onEvent(p, m) { if (this.players.includes(p) && this.inst && this.inst.onEvent) this.inst.onEvent(p, m); }
  onChoice(p, i) { if (this.players.includes(p) && this.inst && this.inst.onChoice) this.inst.onChoice(p, i); }
  onCal(p) { if (this.inst && this.inst.onCal) this.inst.onCal(p); }
  playerLeft(p) {
    if (!this.players.includes(p)) return;
    setTimeout(() => { if (T.run === this && !p.connected && !T.paused) setPause(true, `Waiting for ${p.name} to reconnect…`, true); }, 1500);
  }
  playerBack(p) {
    if (!this.players.includes(p)) { this.resend(p); return; }
    this.resend(p);
    if (T.paused && T.autoPaused && this.players.every((q) => q.connected)) resume();
  }
  finish(R) {
    if (!this.alive || this.finished) return; this.finished = true;
    setTimeout(() => { if (T.run !== this) return; showResults(this.g, this.md, R); quitRun(); }, 1600);
  }
  destroy() {
    this.alive = false;
    try { this.inst && this.inst.destroy && this.inst.destroy(); } catch (e) { console.error(e); }
    for (const d of this.disposers) try { d(); } catch (e) { /* ignore */ }
    this.hud.destroy(); this.root.replaceChildren();
    for (const p of this.players) { p.btnIds = []; p.m.btn = 0; }
  }
}

function bestCheck(key, p, score, lower) {
  const all = store.get('best', {}); const k = key + '.' + p.name.toLowerCase();
  const old = all[k]; const better = old == null || (lower ? score < old : score > old);
  if (better && score > 0) { all[k] = score; store.set('best', all); }
  return better && score > 0 && old != null;
}

/* ---------- pause ---------- */
function setPause(on, why = '', auto = false) {
  T.paused = on; T.pauseWhy = why; T.autoPaused = on && auto;
  $('#pause').classList.toggle('on', on);
  $('#pauseWhy').textContent = why;
  if (on) { audio.music.duck(.2); if (T.run && T.run.inst && T.run.inst.onPause) T.run.inst.onPause(true); }
  else { audio.music.unduck(); if (T.run && T.run.inst && T.run.inst.onPause) T.run.inst.onPause(false); }
  if (T.run) for (const p of T.run.players) T.run.resend(p);
}
let resuming = false;
async function resume() {
  if (resuming || !T.paused) return; resuming = true;
  $('#pause').classList.remove('on'); T.paused = false; T.autoPaused = false;
  if (T.run) { for (const p of T.run.players) T.run.resend(p); T.paused = true; await T.run.hud.countdown(3); T.paused = false; setPause(false); }
  resuming = false;
}

/* ---------- results ---------- */
function showResults(g, md, R) {
  const rows = (R.ranking || []).slice(0, 8);
  const ord = (n) => n + (['th', 'st', 'nd', 'rd'][(n % 100 - 20) % 10] || ['th', 'st', 'nd', 'rd'][n % 100] || 'th');
  T.lastResults = new Map();
  let rank = 0, prev = null;
  const items = rows.map((r, i) => {
    if (prev == null || r.score !== prev) rank = i + 1; prev = r.score;
    const s = typeof r.display === 'string' ? r.display : String(Math.round(r.display != null ? r.display : r.score));
    const best = r.p ? bestCheckSaved(g, md, r) : false;
    if (r.p) T.lastResults.set(r.p, { t: 'view', v: 'results', rank: R.coop ? 0 : rank, title: R.coop ? (R.title || 'Team result') : '', line: `${r.line || ''}`.trim() || `${s} points`, best });
    return { r, rank, s, best, name: r.name || (r.p ? r.p.name : '') };
  });
  const digitsOf = (s) => h('div.sc', [...s].map((d) => h('span', d)));
  const row = (it, i) => h('div.rrow', { style: { animationDelay: (i * .12 + .2) + 's' } },
    h('div.rk', { html: `<b>${R.coop ? '' : ord(it.rank)}</b>` }),
    h('div.mk', { html: it.r.p ? markSVG(it.r.p.color, 50) : '' }),
    h('div.who', h('b', it.name), h('span', it.r.line || '')),
    h('div.scw', digitsOf(it.s), it.best ? h('div.best', 'Best') : null));
  // a podium for the top three: 2nd left, 1st centre and tallest, 3rd right
  const podium = !R.coop && items.length >= 2;
  const step = (it, cls, delay) => {
    return h('div.step.' + cls, { style: { '--pc': it.r.p ? it.r.p.color.hex : '#111111', animationDelay: delay + 's' } },
      h('div.ros', h('span', ord(it.rank))),
      h('div.mk', { html: it.r.p ? markSVG(it.r.p.color, 44) : '' }),
      h('b', it.name), h('span', it.r.line || ''),
      h('div.scw', digitsOf(it.s), it.best ? h('div.best', 'Best') : null)); };
  const top = podium ? h('div.podium', items[1] ? step(items[1], 's2', .35) : null, step(items[0], 's1', .15), items[2] ? step(items[2], 's3', .5) : null) : null;
  const els = (podium ? items.slice(3) : items).map((it, i) => row(it, i + (podium ? 3 : 0)));
  scr.results.replaceChildren(
    h('div.sheet', h('h2', { html: esc(R.title || (rows[0] && !R.coop ? `${rows[0].name || rows[0].p.name} wins` : g.title)) }), h('div.sub', `${g.title} · ${md.name} · ${DIFFICULTIES.find((d) => d.id === T.diff).name}`), top, h('div.rows', els)),
    h('div.next', { html: players.host ? `${esc(players.host.name)}: <b>Play again</b> or <b>Games</b> on your phone` : 'Press <b>OK</b> to play again, <b>Back</b> for games' }));
  setScreen('results');
  audio.sfx(R.coop && R.lost ? 'lose' : 'win'); audio.music.play('chill');
  if (rows[0] && !R.coop) audio.say(`${rows[0].name || rows[0].p.name} wins!`);
  for (const p of players.connected) pushView(p);
}
function bestCheckSaved(g, md, r) { return !!r.best; }

/* ---------- toast ---------- */
let toastEl = null;
function toast(html) {
  if (toastEl) toastEl.remove();
  const el = h('div.toast', { html }); $('#tv').append(el); toastEl = el;
  setTimeout(() => { el.classList.add('leave'); setTimeout(() => el.remove(), 400); }, 2600);
}

/* ------------------------------------------------------------------ remote control / keyboard */
const COLS = 5;   // the library grid: spotlight on the left, five game columns
addEventListener('keydown', (e) => {
  const k = e.key;
  if (k === 'm' || k === 'M') { audio.setOn(!audio.on); toast(uiIcon(audio.on ? 'sound' : 'mute', 34) + `<span>Sound ${audio.on ? 'on' : 'off'}</span>`); return; }
  if (T.paused) { if (k === 'Enter' || k === ' ') resume(); else if (k === 'Escape' || k === 'Backspace' || k === 'GoBack') { quitRun(); showLib(); } return; }
  if (T.screen === 'lib') {
    const i = GAMES.findIndex((g) => g.id === T.sel); let j = i;
    if (k === 'ArrowRight') j = Math.min(GAMES.length - 1, i + 1); else if (k === 'ArrowLeft') j = Math.max(0, i - 1);
    else if (k === 'ArrowDown') j = Math.min(GAMES.length - 1, i + COLS); else if (k === 'ArrowUp') j = Math.max(0, i - COLS);
    else if (k === 'Enter' || k === ' ') { openIntro(T.sel); e.preventDefault(); return; }
    if (j !== i) { focusGame(GAMES[j].id); e.preventDefault(); }
  } else if (T.screen === 'intro') {
    const g = T.game, mi = g.modes.findIndex((m) => m.id === T.mode), di = DIFFICULTIES.findIndex((d) => d.id === T.diff);
    if (k === 'ArrowDown') setMode(g.modes[Math.min(g.modes.length - 1, mi + 1)].id);
    else if (k === 'ArrowUp') setMode(g.modes[Math.max(0, mi - 1)].id);
    else if (k === 'ArrowRight') setDiff(DIFFICULTIES[Math.min(2, di + 1)].id);
    else if (k === 'ArrowLeft') setDiff(DIFFICULTIES[Math.max(0, di - 1)].id);
    else if (k === 'Enter' || k === ' ') startGame();
    else if (k === 'Escape' || k === 'Backspace') { audio.sfx('back'); showLib(); }
  } else if (T.screen === 'game') {
    if (k === 'Escape' || k === 'Backspace' || k === 'Enter') setPause(true, 'Paused from the remote.');
  } else if (T.screen === 'results') {
    if (k === 'Enter' || k === ' ') { if (T.game) { openIntro(T.game.id); } }
    else if (k === 'Escape' || k === 'Backspace') showLib();
  }
});
/* The Android TV app asks the page first when Back is pressed; true = the page used it. */
window.faBack = () => {
  if (T.paused) { quitRun(); showLib(); return true; }
  if (T.screen === 'game') { setPause(true, 'Paused from the remote.'); return true; }
  if (T.screen === 'intro' || T.screen === 'results') { showLib(); return true; }
  return false;
};
addEventListener('resize', () => { if (T.screen === 'lib') placeFuse(); });

/* ------------------------------------------------------------------ ambient light motes behind the menus
   Drawn at a quarter of 1080p into one canvas and stopped while a game runs, so it costs the TV almost nothing. */
(function ambient() {
  const cv = $('#amb'); if (!cv) return; const g = cv.getContext('2d'); cv.width = 960; cv.height = 540;
  const tints = ['255,214,140', '140,180,255', '255,214,140', '220,230,255'];
  const P = Array.from({ length: 42 }, () => ({ x: Math.random() * 960, y: Math.random() * 540, r: .8 + Math.random() * 2.4, v: 4 + Math.random() * 10, w: Math.random() * 6.28, a: .08 + Math.random() * .26, c: tints[Math.floor(Math.random() * tints.length)] }));
  let last = performance.now();
  const frame = (t) => {
    const dt = Math.min(.05, (t - last) / 1000); last = t;
    if (T.screen !== 'game' && !document.body.classList.contains('calm')) {
      g.clearRect(0, 0, 960, 540);
      for (const p of P) {
        p.y -= p.v * dt; p.w += dt * .6; p.x += Math.sin(p.w) * 6 * dt; if (p.y < -10) { p.y = 550; p.x = Math.random() * 960; }
        const tw = .6 + .4 * Math.sin(p.w * 2.3);
        const gr = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 4); gr.addColorStop(0, `rgba(${p.c},${p.a * tw})`); gr.addColorStop(1, `rgba(${p.c},0)`);
        g.fillStyle = gr; g.beginPath(); g.arc(p.x, p.y, p.r * 4, 0, 6.283); g.fill();
      }
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
})();

/* ------------------------------------------------------------------ keep the TV awake (browser only; the app does it natively) */
async function keepAwake() { try { if ('wakeLock' in navigator) await navigator.wakeLock.request('screen'); } catch (e) { /* ignore */ } }
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { keepAwake(); wakeSound(); } else hushSound(); });
// TV browsers (TV Bro and others) often keep the page running after you leave the app or close the tab:
// silence everything as soon as the page is hidden, frozen, unloaded or loses focus, and bring it back on return.
function hushSound() {
  try { if (audio.ctx && audio.ctx.state === 'running') audio.ctx.suspend(); } catch (e) { /* ignore */ }
  try { window.speechSynthesis && speechSynthesis.cancel(); } catch (e) { /* ignore */ }
  if (T.screen === 'game' && T.run && !T.paused) { try { setPause(true, 'The TV app was left'); } catch (e) { /* ignore */ } }
}
function wakeSound() { try { if (audio.ctx && audio.ctx.state === 'suspended' && document.visibilityState === 'visible') audio.ctx.resume(); } catch (e) { /* ignore */ } }
addEventListener('pagehide', hushSound); addEventListener('freeze', hushSound); addEventListener('beforeunload', hushSound);
addEventListener('blur', () => setTimeout(() => { if (!document.hasFocus()) hushSound(); }, 400));
addEventListener('focus', wakeSound); addEventListener('keydown', wakeSound, true); addEventListener('pointerdown', wakeSound, true);
keepAwake();

/* ------------------------------------------------------------------ go */
(async () => {
  try { await Promise.race([document.fonts.ready, sleep(1500)]); } catch (e) { /* ignore */ }
  buildLib(); showLib();
  $('#boot').classList.add('gone'); setTimeout(() => $('#boot').remove(), 600);
  if (Q.has('debug')) window.FA = { T, players, audio, nav, onPhone, openIntro, setMode, setDiff, startGame, showLib, quitRun: () => { if (T.run) quitRun(); showLib(); } };
})();
void clamp;
