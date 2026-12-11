/* In-game overlay in the cracker-box style: score slips with rolling digit slots, a starburst timer,
   stamped banners, the 3-2-1 countdown and a prompt slip. DOM only, sits above the game canvas. */
import { h, esc, sleep } from '../core/util.js';
import { markSVG, starburstSVG } from '../core/art.js';
import { audio } from './audio.js';

export class HUD {
  constructor(root) {
    this.el = h('div.hud'); root.append(this.el);
    this.top = h('div.hud-top'); this.el.append(this.top);
    this.chips = new Map();
    this.timerEl = null; this.promptEl = null; this.bannerEl = null; this.live = false;
  }
  /** score slips for these players. opts.digits = fixed digit slots; opts.label = text above score */
  players(list, { digits = 4, label = null } = {}) {
    this.top.replaceChildren(); this.chips.clear();
    for (const p of list) {
      const dg = h('div.dg.num'); for (let i = 0; i < digits; i++) dg.append(h('span', '0'));
      const st = h('div.st');
      const chip = h('div.chip', { style: { '--pc': p.color.hex } }, h('div.mk', { html: markSVG(p.color, 34) }), h('div.nm', h('b', p.name), label ? h('small', label) : st), dg);
      this.top.append(chip); this.chips.set(p, { chip, dg, st, v: 0, digits });
    }
  }
  score(p, v) {
    const c = this.chips.get(p); if (!c) return;
    v = Math.max(0, Math.round(v)); if (v === c.v) return;
    const s = String(Math.min(v, Math.pow(10, c.digits) - 1)).padStart(c.digits, '0');
    const spans = c.dg.children; const lead = s.search(/[1-9]/);
    for (let i = 0; i < c.digits; i++) { const ch = s[i]; const sp = spans[i]; sp.classList.toggle('lz', lead < 0 ? i < c.digits - 1 : i < lead); if (sp.textContent !== ch) { sp.textContent = ch; sp.classList.remove('roll'); void sp.offsetWidth; sp.classList.add('roll'); } }
    if (v > c.v) { c.chip.classList.remove('bump'); void c.chip.offsetWidth; c.chip.classList.add('bump'); }
    c.v = v;
  }
  status(p, text, tone = '') { const c = this.chips.get(p); if (!c) return; c.st.textContent = text || ''; c.st.className = 'st ' + tone; }
  out(p, on = true) { const c = this.chips.get(p); if (c) c.chip.classList.toggle('out', on); }
  active(p) { for (const [q, c] of this.chips) c.chip.classList.toggle('turn', q === p); }
  timer(sec, { label = '' } = {}) {
    if (sec == null) { this.timerEl && this.timerEl.remove(); this.timerEl = null; return; }
    if (!this.timerEl) { this.timerEl = h('div.hud-timer', { html: starburstSVG('#e4007c', '#ffb000') }, h('b.num'), h('small')); this.el.append(this.timerEl); }
    const b = this.timerEl.querySelector('b'); const t = typeof sec === 'number' ? String(Math.max(0, Math.ceil(sec))) : String(sec);
    if (b.textContent !== t) { b.textContent = t; if (typeof sec === 'number' && !label && sec <= 5 && sec > 0) { this.timerEl.classList.remove('hot'); void this.timerEl.offsetWidth; this.timerEl.classList.add('hot'); audio.sfx('tick'); } }
    this.timerEl.querySelector('small').textContent = label;
  }
  /** Big centred title before play starts; once the action is live (after the countdown) banners become a slim
      strip near the top so they never cover the play field. opts.center forces the big centred style. */
  banner(text, { sub = '', ms = 1500, tone = '', center = false } = {}) {
    this.bannerEl && this.bannerEl.remove();
    const mini = this.live && !center;
    const el = h('div.hud-banner' + (mini ? '.mini' : '') + (tone ? '.' + tone : ''), h('div.bt', text), sub ? h('div.bs', sub) : null);
    this.el.append(el); this.bannerEl = el;
    if (ms) setTimeout(() => { el.classList.add('leave'); setTimeout(() => el.remove(), 400); }, mini ? Math.min(ms, 1300) : ms);
    return el;
  }
  /** 3-2-1 as a small ring badge at the top centre (never over the play field). */
  async countdown(n = 3) {
    this.bannerEl && this.bannerEl.remove(); this.bannerEl = null;
    this.el.classList.add('counting');
    const el = h('div.hud-count', h('i'), h('b.num')); this.el.append(el);
    for (let i = n; i > 0; i--) {
      const b = el.querySelector('b'); b.textContent = String(i);
      el.classList.remove('tick'); void el.offsetWidth; el.classList.add('tick');
      audio.sfx('count'); await sleep(700);
    }
    el.classList.add('go'); el.querySelector('b').textContent = 'GO'; audio.sfx('go');
    this.el.classList.remove('counting'); this.live = true;
    setTimeout(() => { el.classList.add('leave'); setTimeout(() => el.remove(), 350); }, 520);
  }
  prompt(text, sub = '') {
    if (!text) { this.promptEl && this.promptEl.remove(); this.promptEl = null; return; }
    if (!this.promptEl) { this.promptEl = h('div.hud-prompt'); this.el.append(this.promptEl); }
    this.promptEl.innerHTML = `<b>${esc(text)}</b>${sub ? `<span>${esc(sub)}</span>` : ''}`;
  }
  flash(color = '#fff', a = .5) { if (document.body.classList.contains('calm')) a *= .3; const f = h('div.hud-flash', { style: { background: color, opacity: a } }); this.el.append(f); setTimeout(() => f.remove(), 260); }
  corner(text) { let c = this.el.querySelector('.hud-corner'); if (!c) { c = h('div.hud-corner'); this.el.append(c); } c.textContent = text; }
  add(el) { this.el.append(el); return el; }
  destroy() { this.el.remove(); }
}
