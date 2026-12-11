/* Family Arcade phone controller: joins the TV, streams motion, shows the controls the TV asks for. */
import { h, $, store, uid, esc, clamp } from '../core/util.js';
import { PLAYER_COLORS, CODE_CHARS, PROTO_VERSION } from '../core/proto.js';
import { GAMES, CATEGORIES, DIFFICULTIES, GRIPS, gameById } from '../core/catalog.js';
import { badgeSVG, markSVG, starburstSVG, uiIcon } from '../core/art.js';
import { createClient } from '../core/transport.js';
import { Motion } from './motion.js';

const Q = new URLSearchParams(location.search);
const LOCAL = Q.has('local');
const SIM = Q.has('sim');
const app = $('#app');
const motion = new Motion();
motion.sens = store.get('sens', 1);

const S = {
  pid: store.get('pid', null) || uid(12),
  name: Q.get('name') || store.get('name', ''),
  code: (location.hash.slice(1) || Q.get('code') || store.get('code', '')).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4),
  client: null, open: false, everOpen: false,
  slot: 0, color: PLAYER_COLORS[0], host: false, hostName: '',
  view: null, layout: null, btnIds: [], cat: 'all', centered: false,
  status: '',
};
store.set('pid', S.pid);
if (S.pid && SIM) S.pid = S.pid + '-' + uid(3); // several simulator tabs = several players

/* ------------------------------------------------------------------ helpers */
const vib = (p) => { try { navigator.vibrate && navigator.vibrate(p); } catch (e) { /* ignore */ } };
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
    h('div.hero', h('div', { html: starburstSVG('#e4007c', '#ffb000', '18', 'GAMES') }), h('div.title', 'Family Arcade')),
    form,
    h('div.how',
      h('div', h('b', '1'), h('span.small', 'Open Family Arcade on the TV. The code is on the paper ticket in the corner.')),
      h('div', h('b', '2'), h('span.small', 'Join here, then hold your phone the way each game asks.')),
      h('div', h('b', '3'), h('span.small', 'Your phone stays awake while you play. Keep it in your hand, not in your pocket.')))));
  if (!S.name) setTimeout(() => name.focus(), 300);
}

async function join(name, code) {
  name = (name || '').trim().slice(0, 14); code = (code || '').toUpperCase();
  if (!name) return viewJoin('Type your name first.');
  if (!/^[A-Z0-9]{4}$/.test(code) || [...code].some((c) => !CODE_CHARS.includes(c))) return viewJoin('The code is the 4 letters on the TV ticket.');
  S.name = name; S.code = code; store.set('name', name); store.set('code', code);
  if (!SIM) { await fullscreen(); lockOrient('portrait'); }
  keepAwake();
  await motion.start();
  connect();
  viewConnecting();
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
      send({ t: 'hello', pid: S.pid, name: S.name, v: PROTO_VERSION, site: location.href.split('#')[0].split('?')[0], sens: motion.sens });
      if (S.centered) send({ t: 'cal' });
    },
    onMsg: onMsg,
    onClose: () => { S.open = false; vib(80); if (S.view !== 'join') viewConnecting(); },
  });
  clearInterval(fastTimer);
  fastTimer = setInterval(() => { if (S.open) { if (SIM) simTick(); S.client.sendFast(motion.packet()); } }, 16);
}

motion.on((ev) => {
  if (ev.e === 'cal') return;
  if (S.view === 'play' && S.open) send({ t: 'ev', ...ev });
  if (ev.e === 'rep') { const c = $('#reps'); if (c) { c.textContent = ev.n; vib(25); } }
  if (ev.e === 'swing' && S.view === 'play') vib(12);
});

function onMsg(m) {
  switch (m.t) {
    case 'welcome':
      S.slot = m.slot | 0; S.color = PLAYER_COLORS[S.slot % PLAYER_COLORS.length]; S.host = !!m.host; setMe();
      break;
    case 'host': S.host = !!m.host; S.hostName = m.name || ''; if (S.view === 'lobby' || S.view === 'intro' || S.view === 'results') render(S.last); break;
    case 'view': S.last = m; render(m); break;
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
  if (!m) return;
  motion.setExercise(null);
  switch (m.v) {
    case 'lobby': return viewLobby(m);
    case 'intro': return viewIntro(m);
    case 'play': S.layout = m.layout || {}; return renderPlay();
    case 'results': return viewResults(m);
    case 'paused': return viewPaused(m);
    case 'wait': return viewWait(m.text, m.sub);
    default: return viewWait('Watch the TV');
  }
}

/* ------------------------------------------------------------------ lobby */
function viewLobby(m) {
  S.view = 'lobby'; lockOrient('portrait');
  if (!S.host) {
    show(h('div.view', bar(), h('div.mid', h('div.bigmark', { html: markSVG(S.color, 130) }),
      h('div.h2', 'You are in'), h('div.lead', `${esc(m.hostName || 'The host')} is choosing a game on their phone.`),
      h('div.small', 'Tip: you can practise aiming now. Point at the TV and tap Centre.'),
      centerButton())));
    return;
  }
  const chips = h('div.chips', CATEGORIES.map((c) => h('button.chip' + (S.cat === c.id ? '.on' : ''), { onclick: () => { S.cat = c.id; viewLobby(m); } }, c.name)));
  const list = h('div.glist', GAMES.filter((g) => S.cat === 'all' || g.cat === S.cat).map((g) => {
    const tooMany = (m.count || 1) > g.players[1];
    return h('button.grow' + (m.sel === g.id ? '.sel' : ''), { style: { '--ink-c': g.ink }, onclick: () => { vib(15); send({ t: 'nav', a: 'pick', game: g.id }); } },
      h('span.no', 'No.' + String(g.no).padStart(2, '0')),
      h('span.med', { html: badgeSVG(g.id) }),
      h('span.tx', h('b', g.title), h('span', tooMany ? `Up to ${g.players[1]} players` : `${g.players[0] === g.players[1] ? g.players[0] : g.players[0] + '–' + g.players[1]} players · ${GRIPS[g.grip].name}`)));
  }));
  show(h('div.view', bar([h('button.ibtn', { onclick: settings, 'aria-label': 'Settings', html: uiIcon('gear') })]),
    h('div.h2', { style: { marginBottom: '10px' } }, 'Pick a game'), chips, h('div.scroll', list)));
}

function centerButton(label = 'Centre') {
  const b = h('button.centerbtn' + (S.centered ? '.done' : ''), { html: uiIcon(S.centered ? 'check' : 'center') + `<span>${label}</span><small>Point the top of your phone at the middle of the TV, then tap.</small>` });
  b.onclick = () => { motion.center(); S.centered = true; vib([20, 40, 20]); send({ t: 'cal' }); b.classList.add('done'); b.querySelector('svg').outerHTML = uiIcon('check'); };
  return b;
}

function settings() {
  const back = S.last;
  const seg = h('div.seg', [['Low', .7], ['Normal', 1], ['High', 1.4]].map(([n, v]) => h('button' + (Math.abs(motion.sens - v) < .01 ? '.on' : ''), { onclick: () => { motion.sens = v; store.set('sens', v); settings(); } }, n)));
  show(h('div.view', bar([h('button.ibtn', { onclick: () => render(back), 'aria-label': 'Close', html: uiIcon('close') })]),
    h('div.h2', 'Settings'), h('label.label', { style: { margin: '14px 0 6px' } }, 'Aim speed'), seg,
    h('div.small', 'Low is steadier, High needs smaller hand movements.'),
    h('div.foot', h('button.pb', { onclick: () => { S.client && S.client.close(); S.client = null; S.open = false; viewJoin(); } }, 'Leave the TV'))));
}

/* ------------------------------------------------------------------ intro */
function viewIntro(m) {
  S.view = 'intro'; lockOrient('portrait');
  const g = gameById(m.game); if (!g) return;
  const grip = GRIPS[g.grip];
  const parts = [bar([h('button.ibtn', { onclick: settings, 'aria-label': 'Settings', html: uiIcon('gear') })])];
  parts.push(h('div.grow', { style: { '--ink-c': g.ink, marginBottom: '12px', boxShadow: 'none' } }, h('span.med', { html: badgeSVG(g.id) }), h('span.tx', h('b', g.title), h('span', g.tag))));
  const body = h('div.scroll');
  if (S.host) {
    body.append(h('label.label', 'Mode'), h('div.modes', g.modes.map((md) => {
      const blocked = md.min && (m.count || 1) < md.min;
      return h('button.mode' + (m.mode === md.id ? '.on' : ''), { disabled: blocked || null, style: blocked ? { opacity: .45 } : null, onclick: () => send({ t: 'nav', a: 'mode', mode: md.id }) }, h('b', md.name), h('span', blocked ? `Needs ${md.min} players. ` + md.desc : md.desc));
    })));
    body.append(h('label.label', 'Difficulty'), h('div.seg', DIFFICULTIES.map((d) => h('button' + (m.diff === d.id ? '.on' : ''), { onclick: () => send({ t: 'nav', a: 'diff', diff: d.id }) }, d.name))));
  }
  body.append(h('div.grip', h('div', h('b', grip.name), h('div.small', grip.text))));
  body.append(h('div.mid', { style: { padding: '6px 0' } }, centerButton()));
  parts.push(body);
  if (S.host) parts.push(h('div.foot.two', h('button.pb', { onclick: () => send({ t: 'nav', a: 'back' }) }, 'Games'), h('button.pb.gold', { disabled: m.canStart ? null : true, onclick: () => { vib(30); send({ t: 'nav', a: 'start' }); } }, m.canStart ? 'Start' : (m.why || 'Start'))));
  else parts.push(h('div.small', { style: { textAlign: 'center' } }, `${esc(m.hostName || 'The host')} will start the game.`));
  show(h('div.view', ...parts));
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
  send({ t: 'btn', id, d: down ? 1 : 0 });
}
function holdable(el, id) {
  const dn = (e) => { e.preventDefault(); pressBtn(id, true, el); };
  const up = (e) => { e.preventDefault(); pressBtn(id, false, el); };
  el.addEventListener('pointerdown', dn); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('pointerleave', up);
  el.addEventListener('contextmenu', (e) => e.preventDefault());
  return el;
}

function renderPlay() {
  S.view = 'play';
  const L = S.layout || {};
  for (const [id, d] of btnState) if (d) send({ t: 'btn', id, d: 0 });
  btnState.clear(); motion.buttons = 0;
  S.btnIds = (L.buttons || []).map((b) => b.id);
  motion.setExercise(L.kind === 'fit' ? L.exercise : null);
  const centreB = L.noCenter ? null : h('button.ibtn', { 'aria-label': 'Centre', html: uiIcon('center'), onclick: () => { motion.center(); vib([20, 40, 20]); send({ t: 'cal' }); } });
  const pauseB = h('button.ibtn', { 'aria-label': 'Pause', html: uiIcon('pause'), onclick: () => send({ t: 'pause' }) });
  const mkBtn = (b, extra = '') => holdable(h('button.trig' + extra + (b.alt ? '.alt' : ''), { style: b.ink ? { background: b.ink, color: b.fg || '#111' } : null, html: `${esc(b.label)}${b.sub ? `<small>${esc(b.sub)}</small>` : ''}` }), b.id);

  if (L.kind === 'wheel') {
    lockOrient('landscape');
    const btns = L.buttons || [];
    const left = btns.find((b) => b.side === 'left'), right = btns.find((b) => b.side === 'right'), mid = btns.filter((b) => b.side === 'mid');
    const dial = h('div.dial#dial');
    const wrap = h('div.view.play.needs-land', { style: { padding: 0 } },
      h('div.wheelv', left ? mkBtn(left) : h('div'), h('div.mid', h('div.row', { style: { alignSelf: 'stretch', flex: 'none' } }, pauseB, h('div'), centreB || h('div')), dial, ...mid.map((b) => mkBtn(b)), L.meter ? meterEl(L.meter) : null, h('div.small', L.hint || '')), right ? mkBtn(right) : h('div')),
      h('div.mid.rotate-hint', h('div.watch', 'Turn your phone sideways'), h('div.small', 'Hold it like a steering wheel.')));
    show(wrap);
    const tick = () => { if (S.view !== 'play' || !$('#dial')) return; $('#dial').style.transform = `rotate(${(motion.d.steer * 180 / Math.PI).toFixed(1)}deg)`; requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
    return;
  }
  lockOrient('portrait');
  const stage = h('div.stage');
  if (L.kind === 'choices') {
    stage.append(h('div.choices', (L.choices || []).map((c, i) => h('button.choice' + (L.picked === i ? '.picked' : '') + (L.picked != null && L.picked !== i ? '.dim' : ''), { disabled: L.picked != null, onclick: () => { if (S.layout.picked != null) return; vib(20); send({ t: 'choice', i }); S.layout.picked = i; renderPlay(); } }, c))));
  } else if (L.kind === 'fit') {
    stage.append(h('div.mid', h('div.label', L.title || 'Reps'), h('div.counter.num#reps', String(motion.reps)), h('div.small', L.hint2 || 'Your phone counts every rep.')));
  } else if (L.kind === 'watch') {
    stage.append(h('div.mid', h('div.bigmark', { html: markSVG(S.color, 110) }), h('div.watch', L.text || 'Watch the TV'), L.sub ? h('div.small', L.sub) : null));
  } else if (L.kind === 'draw') {
    const pal = L.palette ? h('div.palette', L.palette.map((c, i) => h('button' + ((L.color | 0) === i ? '.on' : ''), { style: { background: c }, 'aria-label': 'Colour ' + (i + 1), onclick: () => { S.layout.color = i; send({ t: 'ev', e: 'color', i }); renderPlay(); } }))) : null;
    const tools = h('div.row', { style: { flex: 'none' } }, ...(L.tools || []).map((t) => h('button.pb', { onclick: () => send({ t: 'ev', e: 'tool', id: t.id }), html: uiIcon(t.icon || 'undo') + `<span>${esc(t.label)}</span>` })));
    stage.append(pal || h('div'), ...(L.buttons || []).map((b) => mkBtn(b)), tools);
  } else {
    const btns = L.buttons || [];
    if (L.meter) stage.append(meterEl(L.meter));
    if (btns.length === 1) stage.append(mkBtn(btns[0], btns[0].round ? '.round' : ''));
    else if (btns.length > 1) {
      const main = btns.filter((b) => !b.small), small = btns.filter((b) => b.small);
      main.forEach((b) => stage.append(mkBtn(b)));
      if (small.length) stage.append(h('div.row', { style: { flex: 'none' } }, small.map((b) => holdable(h('button.pb' + (b.alt ? '' : '.gold'), { html: esc(b.label) }), b.id))));
    } else stage.append(h('div.mid', h('div.bigmark', { html: markSVG(S.color, 110) }), h('div.watch', L.big || 'Play on the TV')));
  }
  show(h('div.view.play', bar([centreB, pauseB].filter(Boolean)), L.hint ? h('div.hint', L.hint) : null, stage));
}
function meterEl(m) { return h('div.meter', h('i#meterFill', { style: { width: clamp(m.value || 0, 0, 1) * 100 + '%', background: m.ink || '' } }), h('span#meterText', m.label || '')); }
function applySet(m) {
  if (m.meter) { const f = $('#meterFill'), t = $('#meterText'); if (f) f.style.width = clamp(m.meter.value || 0, 0, 1) * 100 + '%'; if (t && m.meter.label != null) t.textContent = m.meter.label; }
  if (m.reveal && S.view === 'play' && S.layout && S.layout.kind === 'choices') { const els = app.querySelectorAll('.choice'); els.forEach((e, i) => { if (i === m.reveal.right) e.classList.add('right'); else if (i === S.layout.picked) e.classList.add('wrong'); }); }
}

/* ------------------------------------------------------------------ results / pause / wait */
function viewResults(m) {
  S.view = 'results'; lockOrient('portrait');
  const ord = (n) => n + (['th', 'st', 'nd', 'rd'][(n % 100 - 20) % 10] || ['th', 'st', 'nd', 'rd'][n % 100] || 'th');
  show(h('div.view', bar(), h('div.mid',
    m.rank ? h('div.rank', ord(m.rank)) : h('div.h2', m.title || 'Well played'),
    h('div.lead', m.line || ''),
    m.best ? h('div.small', 'New personal best!') : null),
  S.host ? h('div.foot.two', h('button.pb', { onclick: () => send({ t: 'nav', a: 'menu' }) }, 'Games'), h('button.pb.gold', { onclick: () => send({ t: 'nav', a: 'again' }) }, 'Play again')) :
    h('div.small', { style: { textAlign: 'center' } }, 'The host picks what is next.')));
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
  motion.d.steer = sim.steer; motion.d.lean = sim.lean;
}
function setupSim() {
  const dot = h('i');
  const pad = h('div.pad', dot);
  let last = null;
  pad.addEventListener('pointermove', (e) => {
    const r = pad.getBoundingClientRect(); const u = (e.clientX - r.left) / r.width, v = (e.clientY - r.top) / r.height;
    const ny = (u - .5) * 70, np = (.5 - v) * 50;
    if (last) { const dx = ny - last[0], dy = np - last[1], sp = Math.hypot(dx, dy) * 40; motion.rotMag = sp; motion.energy *= .9; }
    sim.yaw = ny; sim.pitch = np; last = [ny, np];
    dot.style.left = u * 100 + '%'; dot.style.top = v * 100 + '%';
  });
  let lastMove = [0, 0], prev = [0, 0];
  setInterval(() => { lastMove = [sim.yaw - prev[0], sim.pitch - prev[1]]; prev = [sim.yaw, sim.pitch]; }, 80);
  const fire = (ev) => { if (S.view === 'play' && S.open) send({ t: 'ev', ...ev }); };
  addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT') return;
    const k = e.key.toLowerCase(); sim.keys[k] = true;
    if (k === 's') { const L = Math.hypot(...lastMove) || 1; fire({ e: 'swing', dx: lastMove[0] / L * .5, dy: lastMove[1] / L * .5, spd: 600 }); }
    if (k === 'f') fire({ e: 'flick', dir: 'fwd', g: 2.2 });
    if (k === 'u') fire({ e: 'flick', dir: 'up', g: 1.8 });
    if (k === 'd') fire({ e: 'flick', dir: 'down', g: 1.8 });
    if (k === 'j') { fire({ e: 'jump' }); if (motion.exercise) { motion.extRep(performance.now()); } }
    if (k === 'k') { fire({ e: 'shake', en: 12 }); motion.energy = 14; }
    if (k === 'p') fire({ e: 'spin' });
    if (k === 'r' && motion.exercise) motion.extRep(performance.now());
    if (k === 'z') sim.roll = Math.max(-80, sim.roll - 15);
    if (k === 'c') sim.roll = Math.min(80, sim.roll + 15);
    if (k === 'v') sim.roll = 0;
  });
  addEventListener('keyup', (e) => { sim.keys[e.key.toLowerCase()] = false; });
  document.body.append(h('div.sim', pad, h('div', 'Mouse on pad = aim. S swing · F punch/throw · U/D flick · J jump · K shake · P spin · R rep · Z/C twist · Q/E steer · W/X lean')));
}

/* ------------------------------------------------------------------ start */
setMe();
if (SIM) setupSim();
if (S.name && S.code && (SIM || LOCAL) && Q.has('auto')) join(S.name, S.code);
else viewJoin();
