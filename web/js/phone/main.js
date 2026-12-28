/* Family Arcade phone controller: joins the TV, streams motion, shows the controls the TV asks for. */
import { h, $, store, uid, esc, clamp } from '../core/util.js';
import { PLAYER_COLORS, CODE_CHARS, PROTO_VERSION } from '../core/proto.js';
import { GAMES, CATEGORIES, DIFFICULTIES, GRIPS, gameById, daily } from '../core/catalog.js';
import { badgeSVG, markSVG, uiIcon } from '../core/art.js';
import { createClient } from '../core/transport.js';
import { Motion, DEFAULT_TUNE } from './motion.js';
import { movePic, MATCH } from '../core/moves.js';
import { STYLES } from '../core/style.js';
import { touchSurface, touchMode, gestureButtons } from './touch.js';

const EMBLEM = '<svg viewBox="0 0 120 120" aria-hidden="true"><defs><linearGradient id="emg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe7ae"/><stop offset="1" stop-color="#e0a53a"/></linearGradient></defs>'
  + '<path d="M60 6 L106 32 V88 L60 114 L14 88 V32 Z" fill="#0d1532" stroke="url(#emg)" stroke-width="4" stroke-linejoin="round"/>'
  + '<text x="60" y="80" text-anchor="middle" font-family="Teko" font-weight="600" font-size="52" fill="#fff">FA</text></svg>';
const Q = new URLSearchParams(location.search);
const LOCAL = Q.has('local');
const SIM = Q.has('sim');
const app = $('#app');
const motion = new Motion();
motion.sens = store.get('sens', 1);
motion.tune = { ...DEFAULT_TUNE, ...store.get('tune', {}) };

const S = {
  pid: store.get('pid', null) || uid(12),
  name: Q.get('name') || store.get('name', ''),
  code: (location.hash.slice(1) || Q.get('code') || store.get('code', '')).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4),
  client: null, open: false, everOpen: false,
  slot: 0, color: PLAYER_COLORS[0], host: false, hostName: '',
  view: null, layout: null, btnIds: [], cat: 'all', centered: false,
  status: '',
  ctl: store.get('ctl', 'motion'),   // 'motion' | 'touch'
  help: store.get('help', 0), style: store.get('style', 0), prof: { lvl: 1, xp: 0, a: 0, b: 50 }, tried: new Set(), game: null,
};
store.set('pid', S.pid);
if (S.pid && SIM) S.pid = S.pid + '-' + uid(3); // several simulator tabs = several players

/* ------------------------------------------------------------------ helpers */
const BUZZ = { tap: 14, hit: 28, big: [70, 30, 110], perfect: [18, 30, 18, 30, 60], bad: [90, 50, 90], win: [40, 40, 40, 40, 160], tick: 8, rumble: [30, 20, 40, 20, 50, 20, 60], ready: [12, 40, 12] };
const vib = (p) => { p = BUZZ[p] || p; try { navigator.vibrate && navigator.vibrate(p); } catch (e) { /* ignore */ } };
const send = (m) => S.client && S.client.send(m);
function setMe() {
  document.body.style.setProperty('--me', S.color.hex);
  document.body.style.setProperty('--me-fg', S.color.fg);
}
let wake = null;
async function keepAwake() { try { if ('wakeLock' in navigator && !wake) { wake = await navigator.wakeLock.request('screen'); wake.addEventListener('release', () => { wake = null; }); } } catch (e) { /* not allowed now */ } }
async function fullscreen() { try { if (!document.fullscreenElement && document.documentElement.requestFullscreen) await document.documentElement.requestFullscreen({ navigationUI: 'hide' }); } catch (e) { /* ignore */ } }
async function lockOrient(o) { try { if (screen.orientation && screen.orientation.lock && document.fullscreenElement) await screen.orientation.lock(o); } catch (e) { /* ignore */ } }
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { keepAwake(); S.client && S.client.poke(); } });

function bar(extra = []) {
  const me = h('div.me', { html: markSVG(S.color, 26) + `<span>${esc(S.name || 'Player')}</span>` + (S.host ? `<span class="crown">${uiIcon('crown', 18)}</span>` : '') });
  const dot = h('i.dot' + (S.open ? '' : '.bad'), { title: S.open ? 'Connected' : 'Reconnecting' });
  return h('div.bar', me, dot, h('div.sp'), ...extra);
}
function show(el) { app.replaceChildren(el); }

/* ------------------------------------------------------------------ join */
function viewJoin(err) {
  S.view = 'join';
  const name = h('input.inp', { value: S.name, maxlength: 14, autocomplete: 'nickname', enterkeyhint: 'next' });
  const code = h('input.inp.code', { value: S.code, maxlength: 4, placeholder: '····', autocapitalize: 'characters', autocomplete: 'off', spellcheck: 'false', enterkeyhint: 'go' });
  code.addEventListener('input', () => { code.value = code.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4); });
  const go = h('button.pb.gold', { type: 'submit', style: { width: '100%' } }, 'Join the TV');
  const form = h('form', { onsubmit: (e) => { e.preventDefault(); join(name.value, code.value); } },
    h('div.field', h('label.label', 'Your name'), name),
    h('div.field', h('label.label', 'Code on the TV'), code),
    err ? h('div.err', err) : null, go);
  show(h('div.view.join',
    h('div.hero', h('div', { html: EMBLEM }), h('div.title', { html: 'Family<br><em>Arcade</em>' })),
    form,
    h('div.how',
      h('div', h('b', '1'), h('span.small', 'Open Family Arcade on the TV. The 4-letter code is in the top corner.')),
      h('div', h('b', '2'), h('span.small', 'Join here. Play with motion, or switch to Touch controls any time.')),
      h('div', h('b', '3'), h('span.small', 'Your phone stays awake while you play. Keep it in your hand, not in your pocket.')))));
  if (!S.name) setTimeout(() => name.focus(), 300);
}

async function join(name, code) {
  name = (name || '').trim().slice(0, 14); code = (code || '').toUpperCase();
  if (!name) return viewJoin('Type your name first.');
  if (!/^[A-Z0-9]{4}$/.test(code) || [...code].some((c) => !CODE_CHARS.includes(c))) return viewJoin('The code is the 4 letters in the corner of the TV.');
  S.name = name; S.code = code; store.set('name', name); store.set('code', code);
  if (!SIM) { await fullscreen(); lockOrient('portrait'); }
  keepAwake();
  await motion.start();
  connect();
  viewConnecting();
  if (!motion.tune.done && !SIM && S.ctl === 'motion' && !store.get('skipSetup', 0)) viewSetup();
}

function viewConnecting() {
  S.view = 'connecting';
  const msg = { connecting: 'Finding the TV…', dialing: 'Connecting to the TV…', notfound: 'No TV with code ' + S.code + ' yet. Is Family Arcade open on the TV?', offline: 'No internet. Check the Wi-Fi.', slow: 'Still trying…' }[S.status] || 'Connecting…';
  show(h('div.view', bar(), h('div.mid', h('div.bigmark', { html: markSVG(S.color, 120) }), h('div.h2', S.everOpen ? 'Reconnecting' : 'Joining'), h('div.lead', msg),
    h('button.pb', { onclick: () => { S.client && S.client.close(); S.client = null; viewJoin(); } }, 'Change code'))));
}

/* ------------------------------------------------------------------ connection */
let fastTimer = 0;
function connect() {
  if (S.client) S.client.close();
  S.client = createClient({
    code: S.code, pid: S.pid, local: LOCAL,
    onStatus: (s) => { S.status = s; if (S.view === 'connecting') viewConnecting(); },
    onOpen: () => {
      S.open = true; S.everOpen = true;
      send({ t: 'hello', pid: S.pid, name: S.name, v: PROTO_VERSION, site: location.href.split('#')[0].split('?')[0], sens: motion.sens, help: S.help, style: S.style });
      if (S.centered) send({ t: 'cal' });
    },
    onMsg: onMsg,
    onClose: () => { S.open = false; vib(80); if (S.view !== 'join') viewConnecting(); },
  });
  clearInterval(fastTimer);
  // each reading goes out the moment the sensor delivers it; the timer only fills gaps
  let sent = 0; const push = () => { const t = performance.now(); if (S.open && t - sent > 11) { sent = t; S.client.sendFast(motion.packet()); } };
  motion.onSample = push;
  fastTimer = setInterval(() => { if (SIM) simTick(); if (performance.now() - sent > 22) push(); }, 16);
}
/* sensors can stall (permission, power saving): say so and offer the fix instead of doing nothing */
setInterval(() => {
  const need = !SIM && S.ctl === 'motion' && ['play', 'intro', 'setup'].includes(S.view) && document.visibilityState === 'visible' && performance.now() - motion.lastEvt > 3500; let b = $('#nomotion');
  if (need && !b) { b = h('button#nomotion', { onclick: async () => { await motion.start(); b.remove(); } }, h('b', 'No motion from the phone'), h('span', 'Move it a little. Still nothing? Tap here to restart motion, and allow motion sensors in Chrome.')); document.body.append(b); }
  else if (!need && b) b.remove();
}, 700);

motion.on((ev) => {
  if (ev.e === 'cal') return;
  if (S.view === 'play' && S.open) send({ t: 'ev', ...ev });
  if (ev.e === 'flickEnd' && S.view === 'setup') return;
  if (ev.e === 'swingEnd' || ev.e === 'flickEnd') return;
  if (S.view === 'play' || S.view === 'intro') lightMove(ev);
  if (S.view === 'play') vib('tap');
});

function onMsg(m) {
  switch (m.t) {
    case 'welcome':
      S.slot = m.slot | 0; S.color = PLAYER_COLORS[S.slot % PLAYER_COLORS.length]; S.host = !!m.host; setMe(); if (m.prof) S.prof = m.prof;
      break;
    case 'prof': S.prof = m.prof; break;
    case 'host': S.host = !!m.host; S.hostName = m.name || ''; if (S.view === 'lobby' || S.view === 'intro' || S.view === 'results') render(S.last); break;
    case 'view': S.last = m; if (['test', 'setup', 'me'].includes(S.view) && m.v !== 'play') break; motion.wants = null; render(m); break;
    case 'layout': if (S.view === 'play') { S.layout = Object.assign(S.layout || {}, m.layout); renderPlay(); } break;
    case 'set': applySet(m); break;
    case 'buzz': vib(m.p || 30); break;
    case 'ping': send({ t: 'pong', a: m.a }); break;
    case 'name?': send({ t: 'hello', pid: S.pid, name: S.name, v: PROTO_VERSION }); break;
    case 'kick': S.client && S.client.close(); S.client = null; viewJoin(m.why || 'The TV is full.'); break;
    default: break;
  }
}

function render(m) {
  if (!m) return; if (m.prof) S.prof = m.prof;
  switch (m.v) {
    case 'lobby': return viewLobby(m);
    case 'intro': return viewIntro(m);
    case 'play': {
      const entering = S.view !== 'play';
      S.layout = m.layout || {}; S.game = gameById(m.game) || S.game; motion.wants = S.layout.want || (S.game && S.game.want) || null;
      // the grip you hold at the start of a game is "straight at the TV"
      if (entering && !(S.ctl === 'touch' && touchMode(S.layout)) && motion.gotOrient) { motion.center(S.layout.kind === 'wheel' ? 'wheel' : 'aim'); S.centered = true; send({ t: 'cal' }); }
      return renderPlay();
    }
    case 'results': return viewResults(m);
    case 'paused': return viewPaused(m);
    case 'wait': return viewWait(m.text, m.sub);
    default: return viewWait('Watch the TV');
  }
}

/* a picture card for each move; it lights up and ticks when the phone feels you do it */
function moveCards(g, { tick = false, buttons = true } = {}) {
  if (!g) return null; const list = g.moves.filter((m) => buttons || m[0][0] !== '*'); if (!list.length) return null;
  return h('div.moves', list.map(([m, t]) => h('div.move' + (tick && S.tried.has(g.id + m) ? '.did' : ''), { 'data-m': m, html: movePic(m) + `<span>${esc(t)}</span>` })));
}
function lightMove(ev) {
  for (const el of app.querySelectorAll('.move')) { const m = el.dataset.m, f = MATCH[m]; if (!f || !f(ev)) continue; el.classList.remove('lit'); void el.offsetWidth; el.classList.add('lit', 'did'); if (S.game || S.view === 'intro') { const id = (S.last && S.last.game || '') + m; if (!S.tried.has(id)) { S.tried.add(id); if (S.view === 'intro') { vib('ready'); send({ t: 'tried', n: S.tried.size }); } } } }
}
/* the little TV: your aim, live, so you always see that the phone is being read */
function radar(big = false) {
  const dot = h('i.rd-dot'), el = h('div.radar' + (big ? '.big' : ''), h('i.rd-x'), h('i.rd-y'), dot, h('span', 'TV')), w = {};
  const f = () => { if (!el.isConnected && w.on) return; w.on = el.isConnected; const d = motion.d; dot.style.transform = `translate(${clamp(d.px, -1.05, 1.05) * el.clientWidth / 2}px,${-clamp(d.py, -1.05, 1.05) * el.clientHeight / 2}px)`; requestAnimationFrame(f); }; requestAnimationFrame(f); return el;
}
const lvlChip = () => h('button.lvl', { onclick: viewMe, 'aria-label': 'My level and style', html: `<b>${S.prof.lvl}</b><span>Level<i style="width:${clamp((S.prof.xp - S.prof.a) / Math.max(1, S.prof.b - S.prof.a), 0, 1) * 100}%"></i></span>` });

/* ------------------------------------------------------------------ lobby */
function viewLobby(m) {
  S.view = 'lobby'; S.tried.clear(); lockOrient('portrait');
  const top = bar([lvlChip(), h('button.ibtn', { onclick: settings, 'aria-label': 'Settings', html: uiIcon('gear') })]);
  if (!S.host) {
    show(h('div.view', top, h('div.mid', h('div.h2', 'You are in'), h('div.lead', `${esc(m.hostName || 'The host')} is choosing a game. Practise now: move the phone and watch the dot, here and on the TV.`),
      radar(true), centerButton()), h('div.foot.two', h('button.pb', { onclick: viewMe }, 'My style'), h('button.pb', { onclick: viewSetup }, 'Phone setup'))));
    return;
  }
  const chips = h('div.chips', CATEGORIES.map((c) => h('button.chip' + (S.cat === c.id ? '.on' : ''), { onclick: () => { S.cat = c.id; viewLobby(m); } }, c.name)));
  const D = daily(), n = m.count || 1;
  const cup = h('div.cupcard', h('div', h('b', 'Family Cup'), h('span', n < 2 ? 'Mixed games, one winner. Needs 2 players.' : 'Mixed games, one winner. How many games?')), h('div.cupn', [3, 5, 7].map((k) => h('button', { disabled: n < 2 || null, onclick: () => { vib('hit'); send({ t: 'nav', a: 'cup', n: k }); } }, k))));
  const day = h('button.daycard' + (m.dayDone ? '.done' : ''), { onclick: () => { vib(15); send({ t: 'nav', a: 'daily' }); } }, h('b', m.dayDone ? 'Today\u2019s challenge: done' : 'Today\u2019s challenge'), h('span', `${D.title} \u00b7 ${D.modeName}: score ${D.score.toLocaleString('en-US')}`));
  const list = h('div.glist', GAMES.filter((g) => S.cat === 'all' || g.cat === S.cat).map((g) => {
    const tooMany = n > g.players[1];
    return h('button.grow' + (m.sel === g.id ? '.sel' : ''), { style: { '--ink-c': g.ink }, onclick: () => { vib(15); send({ t: 'nav', a: 'pick', game: g.id }); } },
      h('span.med', { html: badgeSVG(g.id) }),
      h('span.tx', h('b', g.title), h('span', g.tag), h('span.pl', tooMany ? `First ${g.players[1]} play` : `${g.players[0]}\u2013${g.players[1]} players`)), h('span.mini', { html: movePic(g.moves[0][0]) }));
  }));
  show(h('div.view', top, h('div.scroll', cup, day, h('div.h2', { style: { margin: '18px 0 10px' } }, 'Pick a game'), chips, list)));
}

/* ------------------------------------------------------------------ me: level, finish, extra help */
function sendMe() { send({ t: 'me', help: S.help, style: S.style }); }
function viewMe() {
  S.view = 'me'; motion.wants = null; const P = S.prof;
  const st = h('div.styles', STYLES.map((x, i) => { const open = P.lvl >= x.lvl; return h('button.sty' + (S.style === i ? '.on' : '') + (open ? '' : '.lock'), { disabled: open ? null : true, onclick: () => { S.style = i; store.set('style', i); vib(15); sendMe(); viewMe(); } }, h('i', { style: { background: `radial-gradient(circle at 32% 28%,#fff ${x.rough > .6 ? -20 : 4}%,${x.color || S.color.hex} ${x.metal > .8 ? 30 : 48}%,#05070f 130%)`, boxShadow: x.glow > .3 ? `0 0 18px ${x.color || S.color.hex}` : '' } }), h('b', x.name), h('span', open ? (S.style === i ? 'Using' : 'Tap to use') : `Level ${x.lvl}`)); }));
  const seg = h('div.seg', [['None', 0], ['Some', 1], ['Lots', 2]].map(([n, v]) => h('button' + (S.help === v ? '.on' : ''), { onclick: () => { S.help = v; store.set('help', v); sendMe(); viewMe(); } }, n)));
  show(h('div.view', bar([h('button.ibtn', { onclick: () => { S.view = ''; render(S.last); }, 'aria-label': 'Close', html: uiIcon('close') })]),
    h('div.scroll', h('div.lvlbig', h('b', P.lvl), h('div', h('div.h2', 'Level'), h('div.meter', h('i', { style: { width: clamp((P.xp - P.a) / Math.max(1, P.b - P.a), 0, 1) * 100 + '%' } })), h('div.small', `${Math.max(0, P.b - P.xp)} points to the next level. Every game counts.`))),
      h('label.label', 'My finish'), h('div.small', { style: { marginBottom: '10px' } }, 'Your blade, ball, car, gloves and suit use it.'), st,
      h('label.label', { style: { marginTop: '18px' } }, 'Extra help'), seg, h('div.small', 'For children and new players: aim is drawn to targets more, timing is easier and hits are more forgiving. Only you get it.'))));
}

/* ------------------------------------------------------------------ setup: 15 seconds to fit your reach and strength */
function viewSetup() {
  S.view = 'setup'; motion.wants = null; const back = S.last, T = { ...DEFAULT_TUNE }; let off = () => {}, dead = false;
  const done = (save) => { dead = true; off(); if (save) { T.done = true; motion.tune = T; store.set('tune', T); vib('win'); } else { motion.tune = { ...DEFAULT_TUNE, ...store.get('tune', {}) }; store.set('skipSetup', 1); } S.view = ''; if (S.open && S.last) render(S.last); else if (back) render(back); else viewConnecting(); };
  const step = (n, pic, title, text, body, foot) => show(h('div.view.setup', bar([h('button.ibtn', { onclick: () => done(false), 'aria-label': 'Skip setup', html: uiIcon('close') })]), h('div.steps5', [1, 2, 3, 4, 5].map((i) => h('i' + (i <= n ? '.on' : '')))), h('div.mid', h('div.bigpic', { html: movePic(pic) }), h('div.h2', title), h('div.lead', text), body), foot));
  const one = () => step(1, 'aim', 'Point at the TV', 'Hold the phone the way that feels natural, with its top toward the middle of the TV.', radar(true), h('div.foot', h('button.pb.gold', { onclick: () => { motion.center('aim'); S.centered = true; send({ t: 'cal' }); vib('ready'); two(); } }, 'I am pointing at it'), h('button.pb', { onclick: () => done(false) }, 'Skip for now')));
  const sweep = (n, pic, title, text, ms, end) => { const bar2 = h('i'); step(n, pic, title, text, h('div.meter.wide', bar2)); const pts = [], t0 = performance.now(); const f = () => { if (dead) return; const k = (performance.now() - t0) / ms; bar2.style.width = clamp(k, 0, 1) * 100 + '%'; pts.push([motion.d.turn, motion.d.tilt, motion.d.lift]); if (k < 1) requestAnimationFrame(f); else end(pts); }; requestAnimationFrame(f); };
  const two = () => sweep(2, 'aim', 'Left edge, right edge', 'Point at the left edge of the TV, then the right edge. Keep going back and forth.', 4200, (p) => { const f = Motion.fitSweep(p); if (!f) return again(two); T.d = f.d; T.H = f.H; vib('ready'); three(); });
  const three = () => sweep(3, 'up', 'Top edge, bottom edge', 'Now point at the top edge, then the bottom edge, back and forth.', 3400, (p) => { const v = Motion.fitLift(p.map((x) => x[2])); if (!v) return again(three); T.V = v; vib('ready'); four(); });
  const again = (fn) => { vib('bad'); step(2, 'aim', 'That was very small', 'I could not see you reach the edges. Make the movement a little bigger.', null, h('div.foot', h('button.pb.gold', { onclick: fn }, 'Try again'), h('button.pb', { onclick: () => done(false) }, 'Skip for now'))); };
  const count = (n, pic, title, text, low, evt, end) => {
    motion.tune = { ...T, ...low }; const dots = h('div.dots3', h('i'), h('i'), h('i')), got = []; step(n, pic, title, text, dots); off();
    off = motion.on((e) => { if (dead || e.e !== evt) return; const v = evt === 'swingEnd' ? e.spd : e.g * 9.81; dots.children[got.length].classList.add('on'); got.push(v); vib('hit'); if (got.length >= 3) { off(); off = () => {}; end(got.sort((a, b) => a - b)); } });
  };
  const four = () => count(4, 'swing', 'Swing three times', 'Three quick swings from side to side, as hard as feels comfortable.', { swing: 120 }, 'swingEnd', (g) => { T.swing = clamp(g[0] * .5, 115, 300); setTimeout(five, 500); });
  const five = () => count(5, 'punch', 'Punch three times', 'Three quick, short pushes toward the TV. Hold the phone firmly.', { punch: 5.5 }, 'flickEnd', (g) => { T.punch = clamp(g[0] * .5, 5.5, 15); done(true); });
  one();
}

function setCtl(v) {
  S.ctl = v; store.set('ctl', v); if (v === 'motion') motion.touch = null;
  send({ t: 'ev', e: 'ctl', ctl: v }); vib(15);
}
function ctlChip() {
  return h('button.ctlchip' + (S.ctl === 'touch' ? '.touch' : ''), { 'aria-label': 'Switch controls', onclick: () => { setCtl(S.ctl === 'touch' ? 'motion' : 'touch'); if (S.view === 'play') renderPlay(); else render(S.last); } },
    h('b', S.ctl === 'touch' ? 'Touch' : 'Motion'), h('small', 'tap to switch'));
}

function centerButton(label = 'Centre') {
  const b = h('button.centerbtn' + (S.centered ? '.done' : ''), { html: uiIcon(S.centered ? 'check' : 'center') + `<span>${label}</span><small>Point the phone at the middle of the TV, then tap.</small>` });
  b.onclick = () => { motion.center(S.view === 'intro' && gameById((S.last || {}).game) && gameById(S.last.game).grip === 'wheel' ? 'wheel' : 'aim'); S.centered = true; vib([20, 40, 20]); send({ t: 'cal' }); b.classList.add('done'); b.querySelector('svg').outerHTML = uiIcon('check'); };
  return b;
}

function settings() {
  const back = S.last;
  const seg = h('div.seg', [['Steady', .75], ['Normal', 1], ['Quick', 1.35]].map(([n, v]) => h('button' + (Math.abs(motion.sens - v) < .01 ? '.on' : ''), { onclick: () => { motion.sens = v; store.set('sens', v); settings(); } }, n)));
  const ctl = h('div.seg', [['Motion', 'motion'], ['Touch', 'touch']].map(([n, v]) => h('button' + (S.ctl === v ? '.on' : ''), { onclick: () => { setCtl(v); settings(); } }, n)));
  show(h('div.view', bar([h('button.ibtn', { onclick: () => render(back), 'aria-label': 'Close', html: uiIcon('close') })]),
    h('div.h2', 'Settings'),
    h('label.label', { style: { margin: '14px 0 6px' } }, 'Controls'), ctl,
    h('div.small', 'Motion: move the phone. Touch: thumbsticks, swipes and buttons on the screen. You can switch any time, even mid-game.'),
    h('button.pb.gold', { style: { width: '100%', margin: '10px 0 4px' }, onclick: viewSetup }, motion.tune.done ? 'Redo phone setup' : 'Set up my phone'),
    h('div.small', 'Fits the aim, swings and punches to you. Takes 15 seconds.'),
    h('button.pb', { style: { width: '100%', margin: '10px 0 4px' }, onclick: () => viewTest(back) }, 'Test motion'),
    S.host ? h('label.label', { style: { marginTop: '18px' } }, 'TV graphics') : null,
    S.host ? h('div.seg', [['Auto', 'auto'], ['3D', '3d'], ['Classic', 'classic']].map(([n, v]) => h('button' + (((back || {}).gfx || 'auto') === v ? '.on' : ''), { onclick: (e) => { if (back) back.gfx = v; send({ t: 'nav', a: 'gfx', v }); vib(15); for (const b of e.target.parentNode.children) b.classList.toggle('on', b === e.target); } }, n))) : null,
    S.host ? h('div.small', 'Auto tests the TV once. Pick Classic if games feel slow on it.') : null,
    h('label.label', { style: { margin: '18px 0 6px' } }, 'Aim speed'), seg,
    h('div.small', 'Steady needs bigger movements. Quick needs only small ones. This also changes how light a swing can be.'),
    h('div.foot', h('button.pb', { onclick: () => { S.client && S.client.close(); S.client = null; S.open = false; viewJoin(); } }, 'Leave the TV'))));
}

/* ------------------------------------------------------------------ motion test */
function viewTest(back) {
  S.view = 'test'; lockOrient('portrait');
  const dot = h('i.mt-dot'), pad = h('div.mt-pad', h('i.mt-x'), h('i.mt-y'), dot);
  const needle = h('i.mt-needle'), wheel = h('div.mt-wheel', needle);
  const swing = h('div.mt-swing', 'Swing'), punch = h('div.mt-swing', 'Punch'), info = h('div.small.num');
  const flash = (el) => { el.classList.remove('on'); void el.offsetWidth; el.classList.add('on'); };
  const off = motion.on((ev) => { if (ev.e === 'swing') flash(swing); if (ev.e === 'flick') flash(punch); });
  show(h('div.view', bar([h('button.ibtn', { 'aria-label': 'Close', html: uiIcon('close'), onclick: () => { off(); S.view = 'settings'; render(S.last || back); } })]),
    h('div.h2', 'Test motion'),
    h('div.small', { style: { margin: '4px 0 10px' } }, 'Point the top of the phone at the TV and tap Centre. Turn left and right, tilt up and down: the dot should follow. For steering, hold the phone sideways and turn it like a wheel.'),
    pad, h('div.row', { style: { margin: '12px 0', flex: 'none' } }, wheel, h('div', { style: { display: 'grid', gap: '8px' } }, swing, punch)), info,
    h('div.foot', h('button.pb.gold', { onclick: () => { motion.center(); S.centered = true; vib([20, 40, 20]); send({ t: 'cal' }); } }, 'Centre'))));
  const tick = () => {
    if (S.view !== 'test') { off(); return; }
    const d = motion.d; if (S.view === 'test') motion.wants = null;
    dot.style.left = (clamp((d.px + 1) / 2, 0, 1) * 100) + '%'; dot.style.top = (clamp((1 - d.py) / 2, 0, 1) * 100) + '%';
    needle.style.transform = `rotate(${(d.steer * 82).toFixed(1)}deg)`;
    info.textContent = motion.gotOrient ? `aim ${d.px.toFixed(2)}, ${d.py.toFixed(2)} · steer ${d.steer.toFixed(2)} · twist ${(d.roll * 57.3).toFixed(0)}° · speed ${Math.round(d.rate)}°/s · ${Math.round(motion.hz)} readings/s` : 'No motion data yet. Allow motion sensors in Chrome (site settings).';
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

/* ------------------------------------------------------------------ intro */
function viewIntro(m) {
  const fresh = S.view !== 'intro' || S.game !== gameById(m.game); S.view = 'intro'; lockOrient('portrait');
  const g = S.game = gameById(m.game); if (!g) return; motion.wants = null;
  const keep = fresh ? 0 : (($('.scroll') || {}).scrollTop || 0), nav = (a, o) => () => { vib(12); send({ t: 'nav', a, ...o }); };
  const parts = [bar([lvlChip(), h('button.ibtn', { onclick: settings, 'aria-label': 'Settings', html: uiIcon('gear') })])];
  const body = h('div.scroll');
  body.append(h('div.introhead', { style: { '--ink-c': g.ink } }, h('span.med', { html: badgeSVG(g.id) }), h('div', h('div.h2', g.title), h('div.small', m.cup ? `Family Cup \u00b7 game ${m.cup.i} of ${m.cup.n}` : g.tag))));
  if (S.ctl === 'touch') body.append(h('div.grip', h('div', h('b', 'Touch controls'), h('div.small', g.touch || 'Your controls appear when the game starts.'))));
  else {
    body.append(h('label.label', g.want.length ? 'Your moves: try them now' : 'Your moves'), moveCards(g, { tick: true }));
    body.append(h('div.aimrow', radar(), h('div', centerButton('Centre'), h('div.small', g.grip === 'wheel' ? 'Hold the phone sideways, like a wheel, then tap Centre.' : 'Aim off? Point at the middle of the TV and tap Centre.'))));
  }
  body.append(h('div.seg', [['Motion', 'motion'], ['Touch', 'touch']].map(([n, v]) => h('button' + (S.ctl === v ? '.on' : ''), { onclick: () => { setCtl(v); viewIntro(m); } }, n))));
  if (S.host && !m.cup) {
    body.append(h('label.label', 'Mode'), h('div.modes', g.modes.filter((md) => !(md.only3d && m.classic)).map((md) => { const no = md.min && (m.count || 1) < md.min; return h('button.mode' + (m.mode === md.id ? '.on' : ''), { disabled: no || null, onclick: nav('mode', { mode: md.id }) }, h('b', md.name), h('span', no ? `Needs ${md.min} players. ` + md.desc : md.desc)); })));
    body.append(h('label.label', 'Difficulty'), h('div.seg', DIFFICULTIES.map((d) => h('button' + (m.diff === d.id ? '.on' : ''), { onclick: nav('diff', { diff: d.id }) }, d.name))));
    if (m.teamOk) body.append(h('label.label', 'Play as'), h('div.seg', [['solo', 'Everyone'], ['teams', 'Teams'], ['together', 'Together']].map(([v, n]) => h('button' + (m.team === v ? '.on' : ''), { onclick: nav('team', { v }) }, n))));
    if (g.places) body.append(h('label.label', 'Place'), h('div.chips', ['Surprise me', ...g.places].map((n, i) => h('button.chip' + (m.place === i - 1 ? '.on' : ''), { onclick: nav('place', { v: i - 1 }) }, n))));
  }
  parts.push(body);
  if (S.host) parts.push(h('div.foot.two', h('button.pb', { onclick: nav('back') }, m.cup ? 'End cup' : 'Games'), h('button.pb.gold', { disabled: m.canStart ? null : true, onclick: () => { vib('hit'); send({ t: 'nav', a: 'start' }); } }, m.canStart ? 'Start' : (m.why || 'Start'))));
  else parts.push(h('div.small', { style: { textAlign: 'center', padding: '10px' } }, `${esc(m.hostName || 'The host')} starts the game. Try your moves until they tick.`));
  show(h('div.view' + (fresh ? '' : '.calm'), ...parts)); body.scrollTop = keep;
}

/* ------------------------------------------------------------------ play */
const btnState = new Map();
function pressBtn(id, down, el) {
  const i = S.btnIds.indexOf(id); if (i < 0) return;
  if (!!btnState.get(id) === down) return;
  btnState.set(id, down);
  if (down) motion.buttons |= (1 << i); else motion.buttons &= ~(1 << i);
  el && el.classList.toggle('down', down);
  if (down) vib(14);
  const [ax, ay] = down ? motion.touch ? [motion.touch.px, motion.touch.py] : motion.aimBefore(45) : [0, 0];
  send(down ? { t: 'btn', id, d: 1, ax: +ax.toFixed(3), ay: +ay.toFixed(3) } : { t: 'btn', id, d: 0 });
}
function holdable(el, id) {
  // captured: the button stays held even if your thumb slides off it while the phone is moving
  const dn = (e) => { e.preventDefault(); try { el.setPointerCapture(e.pointerId); } catch (x) { /* ignore */ } pressBtn(id, true, el); };
  const up = (e) => { e.preventDefault(); pressBtn(id, false, el); };
  el.addEventListener('pointerdown', dn); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('lostpointercapture', up);
  el.addEventListener('contextmenu', (e) => e.preventDefault());
  return el;
}

function renderPlay() {
  S.view = 'play';
  const L = S.layout || {};
  for (const [id, d] of btnState) if (d) send({ t: 'btn', id, d: 0 });
  btnState.clear(); motion.buttons = 0;
  S.btnIds = (L.buttons || []).map((b) => b.id);
  motion.wants = L.want || (S.game && S.game.want) || null;
  const tmode = S.ctl === 'touch' ? touchMode(L) : null;
  if (!tmode) motion.touch = null;
  const fire = (ev) => { if (S.open) send({ t: 'ev', ...ev }); vib(ev.e === 'swing' ? 10 : 18); };
  const press = (id, down) => pressBtn(id, down, app.querySelector(`[data-b="${id}"]`));
  const centreB = L.noCenter || tmode ? null : h('button.ibtn.cen', { 'aria-label': 'Centre', html: uiIcon('center') + '<span>Centre</span>', onclick: () => { motion.center(L.kind === 'wheel' ? 'wheel' : 'aim'); vib([20, 40, 20]); send({ t: 'cal' }); } });
  const pauseB = h('button.ibtn', { 'aria-label': 'Pause', html: uiIcon('pause'), onclick: () => send({ t: 'pause' }) });
  const chip = touchMode(L) ? ctlChip() : null;
  const mkBtn = (b, extra = '') => { const el = holdable(h('button.trig' + extra + (b.alt ? '.alt' : ''), { style: b.ink ? { '--bk': b.ink } : null, html: `${esc(b.label)}${b.sub ? `<small>${esc(b.sub)}</small>` : ''}` }), b.id); el.dataset.b = b.id; return el; };
  const T = L.touch && typeof L.touch === 'object' ? L.touch : {};
  const surface = () => touchSurface(tmode, motion, fire, press, { sens: motion.sens, tapBtn: T.tapBtn, aimBtn: T.aimBtn, drawBtn: T.drawBtn, label: T.label });
  const gest = () => gestureButtons(tmode ? T.extra : null, fire);

  if (L.kind === 'wheel') {
    lockOrient('landscape');
    const btns = L.buttons || [];
    const left = btns.find((b) => b.side === 'left'), right = btns.find((b) => b.side === 'right'), mid = btns.filter((b) => b.side === 'mid');
    let wrap;
    if (tmode) {
      // left thumb drives (slider or stick), right thumb works the pedals
      wrap = h('div.view.play.needs-land', { style: { padding: 0 } },
        h('div.wheelv.touchy', surface(),
          h('div.mid', h('div.row', { style: { alignSelf: 'stretch', flex: 'none' } }, pauseB, chip), ...mid.map((b) => mkBtn(b)), L.meter ? meterEl(L.meter) : null, gest(), h('div.small', T.hint || L.hint || '')),
          h('div.pedals', right ? mkBtn(right) : null, left ? mkBtn(left, '.slim') : null)),
        h('div.mid.rotate-hint', h('div.watch', 'Turn your phone sideways'), h('div.small', 'Hold it in both hands.')));
      show(wrap); return;
    }
    const dial = h('div.dial#dial');
    wrap = h('div.view.play.needs-land', { style: { padding: 0 } },
      h('div.wheelv', left ? mkBtn(left) : h('div'), h('div.mid', h('div.row', { style: { alignSelf: 'stretch', flex: 'none' } }, pauseB, chip, centreB || h('div')), dial, ...mid.map((b) => mkBtn(b)), L.meter ? meterEl(L.meter) : null, tell2(L)), right ? mkBtn(right) : h('div')),
      h('div.mid.rotate-hint', h('div.watch', 'Turn your phone sideways'), h('div.small', 'Hold it like a steering wheel.')));
    show(wrap);
    const tick = () => { if (S.view !== 'play' || !$('#dial')) return; $('#dial').style.transform = `rotate(${(motion.d.steer * 82).toFixed(1)}deg)`; requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
    return;
  }
  lockOrient('portrait');
  const stage = h('div.stage' + (tmode ? '.touchy' : ''));
  const tell = h('div.tell#tell' + (S.tell && L.keepTell ? '.' + (S.tell.tone || 'on') : ''), S.tell && L.keepTell ? S.tell.text : L.hint || '');
  if (L.kind === 'choices' && L.type && L.picked == null) {
    const inp = h('input.inp', { placeholder: 'Type your guess', maxlength: 24, autocomplete: 'off', autocapitalize: 'none', enterkeyhint: 'send' });
    stage.append(h('form.typer', { onsubmit: (e) => { e.preventDefault(); const v = inp.value.trim(); if (v) { send({ t: 'ev', e: 'type', text: v }); inp.value = ''; vib(15); } } }, inp, h('button.pb.gold', { type: 'submit' }, 'Guess')), h('div.small', { style: { textAlign: 'center' } }, 'Typing the answer scores double. Or tap one:'));
  }
  if (L.kind === 'choices') {
    stage.append(h('div.choices', (L.choices || []).map((c, i) => h('button.choice' + (L.picked === i ? '.picked' : '') + (L.picked != null && L.picked !== i ? '.dim' : ''), { disabled: L.picked != null, onclick: () => { if (S.layout.picked != null) return; vib(20); send({ t: 'choice', i }); S.layout.picked = i; renderPlay(); } }, c))));
  } else if (L.kind === 'watch') {
    stage.append(h('div.mid', h('div.bigmark', { html: markSVG(S.color, 110) }), h('div.watch', L.text || 'Watch the TV'), L.sub ? h('div.small', L.sub) : null, L.cheer ? h('button.pb.gold', { onclick: () => { vib(20); send({ t: 'ev', e: 'cheer' }); } }, 'Cheer!') : null));
  } else if (L.kind === 'draw') {
    const pal = L.palette ? h('div.palette', L.palette.map((c, i) => h('button' + ((L.color | 0) === i ? '.on' : ''), { style: { background: c }, 'aria-label': 'Colour ' + (i + 1), onclick: () => { S.layout.color = i; send({ t: 'ev', e: 'color', i }); renderPlay(); } }))) : null;
    const tools = h('div.row', { style: { flex: 'none' } }, ...(L.tools || []).map((t) => h('button.pb', { onclick: () => send({ t: 'ev', e: 'tool', id: t.id }), html: uiIcon(t.icon || 'undo') + `<span>${esc(t.label)}</span>` })));
    if (tmode) stage.append(pal || h('div'), surface(), tools);
    else stage.append(pal || h('div'), ...(L.buttons || []).map((b) => mkBtn(b)), tools);
  } else {
    const btns = L.buttons || [];
    if (!tmode) stage.append(h('div.aimrow.live', radar(), moveCards(S.game, { buttons: false })));
    if (L.meter) stage.append(meterEl(L.meter));
    if (tmode) {
      stage.append(surface());
      const g = gest(); if (g) stage.append(g);
      const shown = btns.filter((b) => !(T.hide || []).includes(b.id));
      if (shown.length) stage.append(h('div.brow', shown.map((b) => mkBtn(b, '.short'))));
    } else if (btns.length === 1) stage.append(mkBtn(btns[0], btns[0].round ? '.round' : ''));
    else if (btns.length > 1) {
      const main = btns.filter((b) => !b.small), small = btns.filter((b) => b.small);
      main.forEach((b) => stage.append(mkBtn(b)));
      if (small.length) stage.append(h('div.row', { style: { flex: 'none' } }, small.map((b) => { const el = holdable(h('button.pb' + (b.alt ? '' : '.gold'), { html: esc(b.label) }), b.id); el.dataset.b = b.id; return el; })));
    } else stage.append(h('div.mid', h('div.bigmark', { html: markSVG(S.color, 84) }), h('div.watch', L.big || 'Play on the TV')));
  }
  show(h('div.view.play', bar([chip, centreB, pauseB].filter(Boolean)), tmode && T.hint ? h('div.hint', T.hint) : tell, stage));
}
function meterEl(m) { return h('div.meter', h('i#meterFill', { style: { width: clamp(m.value || 0, 0, 1) * 100 + '%', background: m.ink || '' } }), h('span#meterText', m.label || '')); }
const tell2 = (L) => h('div.tell#tell', L.hint || '');
let tellT = 0;
function applySet(m) {
  if (m.tell) { S.tell = m.tell; const el = $('#tell'); if (el) { el.textContent = m.tell.text; el.className = 'tell ' + (m.tell.tone || 'on'); void el.offsetWidth; el.classList.add('pop'); clearTimeout(tellT); if (m.tell.ms) tellT = setTimeout(() => { const e2 = $('#tell'); if (e2 && S.layout) { e2.textContent = S.layout.hint || ''; e2.className = 'tell'; } }, m.tell.ms); } }
  if (m.meter) { const f = $('#meterFill'), t = $('#meterText'); if (f) f.style.width = clamp(m.meter.value || 0, 0, 1) * 100 + '%'; if (t && m.meter.label != null) t.textContent = m.meter.label; }
  if (m.reveal && S.view === 'play' && S.layout && S.layout.kind === 'choices') { const els = app.querySelectorAll('.choice'); els.forEach((e, i) => { if (i === m.reveal.right) e.classList.add('right'); else if (i === S.layout.picked) e.classList.add('wrong'); }); }
}

/* ------------------------------------------------------------------ results / pause / wait */
function viewResults(m) {
  S.view = 'results'; lockOrient('portrait');
  const ord = (n) => n + (['th', 'st', 'nd', 'rd'][(n % 100 - 20) % 10] || ['th', 'st', 'nd', 'rd'][n % 100] || 'th');
  const btns = m.cup ? h('div.foot', h('button.pb.gold', { onclick: () => send({ t: 'nav', a: 'again' }) }, m.cup.last ? 'Finish' : 'Next game')) : h('div.foot.two', h('button.pb', { onclick: () => send({ t: 'nav', a: 'menu' }) }, 'Games'), h('button.pb.gold', { onclick: () => send({ t: 'nav', a: 'again' }) }, 'Play again'));
  if (m.rank === 1) vib('win');
  show(h('div.view', bar([lvlChip()]), h('div.mid',
    m.rank ? h('div.rank', ord(m.rank)) : h('div.h2', m.title || 'Well played'),
    h('div.lead', m.line || ''),
    m.xp ? h('div.xpgain', `+${m.xp} XP`) : null, m.unlock ? h('button.pb.gold', { onclick: viewMe }, `New finish: ${m.unlock}`) : null,
    m.day ? h('div.lead.good', 'Today\u2019s challenge done!') : null,
    m.best ? h('div.small', 'New personal best!') : null),
  S.host ? btns : h('div.small', { style: { textAlign: 'center' } }, 'The host picks what is next.')));
}
function viewPaused(m) {
  S.view = 'paused';
  show(h('div.view', bar(), h('div.mid', h('div.h2', 'Paused'), h('div.lead', m.reason || ''), centerButton('Re-centre'),
    h('button.pb.gold', { style: { width: '100%' }, onclick: () => send({ t: 'resume' }) }, 'Resume')),
  S.host ? h('div.foot', h('button.pb', { onclick: () => send({ t: 'nav', a: 'quit' }) }, 'Quit to games')) : null));
}
function viewWait(text, sub) {
  S.view = 'wait';
  show(h('div.view', bar(), h('div.mid', h('div.bigmark', { html: markSVG(S.color, 110) }), h('div.watch', text || 'Watch the TV'), sub ? h('div.small', sub) : null)));
}

/* ------------------------------------------------------------------ desktop simulator (?sim) */
const sim = { yaw: 0, pitch: 0, roll: 0, steer: 0, lean: 0, keys: {} };
function simTick() {
  const D = Math.PI / 180;
  if (sim.keys.q) sim.steer = Math.max(-1.3, sim.steer - .05); else if (sim.keys.e) sim.steer = Math.min(1.3, sim.steer + .05); else sim.steer *= .85;
  if (sim.keys.w) sim.lean = Math.min(.8, sim.lean + .04); else if (sim.keys.x) sim.lean = Math.max(-.8, sim.lean - .04); else sim.lean *= .85;
  // eulerQuat(alpha=-yaw, beta=pitch, gamma=roll)
  const a = -sim.yaw, b = sim.pitch, g = sim.roll;
  const x = b * D / 2, y = g * D / 2, z = a * D / 2, cX = Math.cos(x), cY = Math.cos(y), cZ = Math.cos(z), sX = Math.sin(x), sY = Math.sin(y), sZ = Math.sin(z);
  motion.setQuat([sX * cY * cZ - cX * sY * sZ, cX * sY * cZ + sX * cY * sZ, cX * cY * sZ + sX * sY * cZ, cX * cY * cZ - sX * sY * sZ]);
  if (S.ctl !== 'touch' || !touchMode(S.layout || {}) || S.view !== 'play') motion.touch = { px: sim.yaw / 35, py: sim.pitch / 25, steer: sim.steer, lean: sim.lean, roll: sim.roll * D, rot: sim.rot || 0 };
}
function setupSim() {
  const dot = h('i');
  const pad = h('div.pad', dot);
  let last = null;
  pad.addEventListener('pointermove', (e) => {
    const r = pad.getBoundingClientRect(); const u = (e.clientX - r.left) / r.width, v = (e.clientY - r.top) / r.height;
    const ny = (u - .5) * 70, np = (.5 - v) * 50;
    if (last) { const dx = ny - last[0], dy = np - last[1], sp = Math.hypot(dx, dy) * 40; sim.rot = sp; }
    sim.yaw = ny; sim.pitch = np; last = [ny, np];
    dot.style.left = u * 100 + '%'; dot.style.top = v * 100 + '%';
  });
  let lastMove = [0, 0], prev = [0, 0];
  setInterval(() => { lastMove = [sim.yaw - prev[0], sim.pitch - prev[1]]; prev = [sim.yaw, sim.pitch]; }, 80);
  const fire = (ev) => { lightMove(ev); if (S.view === 'play' && S.open) send({ t: 'ev', ax: sim.yaw / 35, ay: sim.pitch / 25, ...ev }); };
  window.SIM = { sim, fire, S, motion, press: (id, d) => pressBtn(id, d, null), send };
  addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT') return;
    const k = e.key.toLowerCase(); sim.keys[k] = true;
    if (k === 's') { const L = Math.hypot(...lastMove) || 1; fire({ e: 'swing', dx: lastMove[0] / L * .5, dy: lastMove[1] / L * .5, spd: 600 }); }
    if (k === 'f') fire({ e: 'flick', dir: 'fwd', g: 2.2 });
    if (k === 'u') fire({ e: 'flick', dir: 'up', g: 1.8 });
    if (k === 'd') fire({ e: 'flick', dir: 'down', g: 1.8 });
    if (k === 'j') { fire({ e: 'jump' }); }
    if (k === 'k') { fire({ e: 'shake', en: 12 }); motion.energy = 14; }
    if (k === 'p') fire({ e: 'spin' });
    if (k === 'z') sim.roll = Math.max(-80, sim.roll - 15);
    if (k === 'c') sim.roll = Math.min(80, sim.roll + 15);
    if (k === 'v') sim.roll = 0;
  });
  addEventListener('keyup', (e) => { sim.keys[e.key.toLowerCase()] = false; });
  document.body.append(h('div.sim', pad, h('div', 'Mouse on pad = aim. S swing · F punch/throw · U/D flick · K shake · Z/C twist · Q/E steer · W/X lean')));
}

/* ------------------------------------------------------------------ start */
setMe();
if (SIM) setupSim();
if (S.name && S.code && (SIM || LOCAL) && Q.has('auto')) join(S.name, S.code);
else viewJoin();
