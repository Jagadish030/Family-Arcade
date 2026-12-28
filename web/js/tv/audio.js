/* Family Arcade sound: everything is synthesised (no audio files).
   - sfx(name, opts): short effects
   - loop(kind): continuous sounds (engine, spray, wind) with .set() and .stop()
   - music.play(track): a look-ahead step sequencer; rhythm games read music.songTime() and music.beat
   - say(text): the announcer (Android TV text-to-speech through the app, or the browser voice) */
import { store } from '../core/util.js';

const NOTE = (n) => 440 * Math.pow(2, (n - 69) / 12); // MIDI note -> Hz

class Audio {
  constructor() {
    this.ctx = null; this.on = store.get('sound', true); this.voice = store.get('voice', true);
    this.musicVol = store.get('musicVol', 0.55); this.sfxVol = 0.9;
  }
  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      const c = this.ctx = new AC({ latencyHint: 'interactive' });
      this.comp = c.createDynamicsCompressor(); this.comp.threshold.value = -14; this.comp.knee.value = 10; this.comp.ratio.value = 4; this.comp.attack.value = .004; this.comp.release.value = .2;
      this.master = c.createGain(); this.master.gain.value = this.on ? 0.9 : 0;
      this.master.connect(this.comp).connect(c.destination);
      this.sfxBus = c.createGain(); this.sfxBus.gain.value = this.sfxVol; this.sfxBus.connect(this.master);
      this.musBus = c.createGain(); this.musBus.gain.value = this.musicVol; this.musBus.connect(this.master);
      // short room reverb for warmth
      this.verb = c.createConvolver(); this.verb.buffer = this.impulse(1.6, 2.4); const vg = c.createGain(); vg.gain.value = .22; this.verb.connect(vg).connect(this.master);
      this.noiseBuf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate); const d = this.noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      this.music = new Music(this);
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
  }
  get ready() { return !!this.ctx && this.ctx.state === 'running'; }
  setOn(v) { this.on = v; store.set('sound', v); if (this.master) this.master.gain.setTargetAtTime(v ? .9 : 0, this.ctx.currentTime, .05); }
  impulse(sec, decay) { const c = this.ctx, n = c.sampleRate * sec, b = c.createBuffer(2, n, c.sampleRate); for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, decay); } return b; }

  /* ---------- building blocks ---------- */
  tone({ f = 440, f2 = null, d = .15, type = 'sine', v = .3, a = .005, t = 0, bus = null, verb = 0, filter = null, detune = 0 }) {
    const c = this.ctx; if (!c) return; const t0 = c.currentTime + t;
    const o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t0); if (detune) o.detune.value = detune;
    if (f2) o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t0 + d);
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(v, t0 + a); g.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
    let node = o; if (filter) { const fl = c.createBiquadFilter(); fl.type = filter.type || 'lowpass'; fl.frequency.value = filter.f || 2000; fl.Q.value = filter.q || 1; node.connect(fl); node = fl; }
    node.connect(g).connect(bus || this.sfxBus); if (verb) { const s = c.createGain(); s.gain.value = verb; g.connect(s).connect(this.verb); }
    o.start(t0); o.stop(t0 + d + .05);
  }
  noise({ d = .2, f = 2000, f2 = null, q = 1, type = 'bandpass', v = .3, a = .003, t = 0, bus = null, verb = 0 }) {
    const c = this.ctx; if (!c) return; const t0 = c.currentTime + t;
    const s = c.createBufferSource(); s.buffer = this.noiseBuf; const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.setValueAtTime(f, t0); fl.Q.value = q;
    if (f2) fl.frequency.exponentialRampToValueAtTime(Math.max(30, f2), t0 + d);
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(v, t0 + a); g.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
    s.connect(fl).connect(g).connect(bus || this.sfxBus); if (verb) { const sg = c.createGain(); sg.gain.value = verb; g.connect(sg).connect(this.verb); }
    s.start(t0, Math.random() * 1.5); s.stop(t0 + d + .05);
  }

  /* ---------- effects ---------- */
  sfx(name, o = {}) {
    if (!this.ctx || !this.on) return;
    const p = o.pitch || 1, v = o.vol == null ? 1 : o.vol;
    switch (name) {
      case 'nav': this.tone({ f: 880 * p, d: .06, type: 'triangle', v: .12 * v }); break;
      case 'select': this.tone({ f: 660 * p, d: .09, type: 'triangle', v: .2 * v }); this.tone({ f: 990 * p, d: .14, type: 'triangle', v: .2 * v, t: .07, verb: .3 }); break;
      case 'back': this.tone({ f: 600 * p, f2: 380 * p, d: .12, type: 'triangle', v: .16 * v }); break;
      case 'join': [0, 4, 7, 12].forEach((s, i) => this.tone({ f: NOTE(72 + s) * p, d: .28, type: 'triangle', v: .16 * v, t: i * .06, verb: .4 })); break;
      case 'leave': [7, 3, 0].forEach((s, i) => this.tone({ f: NOTE(67 + s), d: .2, type: 'triangle', v: .12 * v, t: i * .07 })); break;
      case 'count': this.tone({ f: 523 * p, d: .16, type: 'square', v: .12 * v, filter: { f: 2400 } }); break;
      case 'go': this.tone({ f: 1046 * p, d: .4, type: 'square', v: .14 * v, filter: { f: 3000 }, verb: .4 }); this.noise({ d: .3, f: 6000, type: 'highpass', v: .08 * v }); break;
      case 'tick': this.tone({ f: 1800, d: .03, type: 'square', v: .06 * v, filter: { f: 4000 } }); break;
      case 'hit': this.tone({ f: 180 * p, f2: 60, d: .18, v: .5 * v }); this.noise({ d: .08, f: 1800, v: .25 * v }); break;
      case 'block': this.tone({ f: 1250 * p, f2: 900 * p, d: .22, type: 'square', v: .12 * v, filter: { f: 4200, q: 6 }, verb: .3 }); this.noise({ d: .12, f: 5200, q: 4, v: .22 * v }); break;
      case 'slice': this.noise({ d: .16, f: 1800 * p, f2: 7000, q: 2.5, v: .35 * v }); this.tone({ f: 260 * p, f2: 140, d: .1, v: .2 * v }); break;
      case 'whoosh': this.noise({ d: .3, f: 500 * p, f2: 3000, q: 1.2, v: .22 * v }); break;
      case 'zap': this.tone({ f: 1400 * p, f2: 220, d: .2, type: 'sawtooth', v: .1 * v, filter: { f: 3000 } }); break;
      case 'shot': this.noise({ d: .14, f: 1200 * p, f2: 300, type: 'lowpass', v: .5 * v }); this.tone({ f: 140 * p, f2: 50, d: .14, v: .4 * v }); break;
      case 'boom': this.noise({ d: .9, f: 900, f2: 60, type: 'lowpass', v: .7 * v, verb: .5 }); this.tone({ f: 90, f2: 30, d: .7, v: .6 * v }); break;
      case 'pop': this.tone({ f: 500 * p, f2: 1200 * p, d: .07, v: .25 * v }); break;
      case 'coin': this.tone({ f: 988 * p, d: .07, type: 'square', v: .1 * v, filter: { f: 5000 } }); this.tone({ f: 1318 * p, d: .22, type: 'square', v: .1 * v, t: .07, filter: { f: 5000 }, verb: .3 }); break;
      case 'miss': this.tone({ f: 160 * p, f2: 110, d: .3, type: 'sawtooth', v: .12 * v, filter: { f: 900 } }); break;
      case 'power': this.tone({ f: 220 * p, f2: 880 * p, d: .45, type: 'sawtooth', v: .1 * v, filter: { f: 2200 }, verb: .3 }); break;
      case 'thwack': this.noise({ d: .09, f: 2400 * p, q: 2, v: .5 * v }); this.tone({ f: 320 * p, f2: 160, d: .09, type: 'triangle', v: .35 * v }); break;
      case 'bounce': this.tone({ f: 220 * p, f2: 150, d: .08, v: .3 * v }); break;
      case 'dart': this.noise({ d: .05, f: 3000, q: 3, v: .3 * v }); this.tone({ f: 210, f2: 120, d: .08, type: 'triangle', v: .35 * v, t: .02 }); break;
      case 'punch': this.tone({ f: 120 * p, f2: 45, d: .22, v: .7 * v }); this.noise({ d: .12, f: 900, type: 'lowpass', v: .5 * v }); break;
      case 'pin': for (let i = 0; i < (o.n || 3); i++) this.tone({ f: 700 + Math.random() * 900, f2: 300, d: .12, type: 'triangle', v: .14 * v, t: i * .025 + Math.random() * .02 }); this.noise({ d: .1, f: 2500, q: 3, v: .15 * v }); break;
      case 'roll': this.noise({ d: o.d || 1, f: 220, type: 'lowpass', v: .14 * v }); break;
      case 'crowd': this.noise({ d: 1.6, f: 1400, q: .7, v: .16 * v, a: .4, verb: .3 }); break;
      case 'win': [0, 4, 7, 12, 16].forEach((s, i) => { this.tone({ f: NOTE(64 + s), d: .5, type: 'square', v: .07, t: i * .09, filter: { f: 3200 }, verb: .4 }); this.tone({ f: NOTE(64 + s) / 2, d: .5, type: 'triangle', v: .12, t: i * .09 }); }); break;
      case 'lose': [7, 6, 5, 0].forEach((s, i) => this.tone({ f: NOTE(60 + s), d: .32, type: 'triangle', v: .14, t: i * .16 })); break;
      case 'bell': this.tone({ f: 1318 * p, d: 1.2, type: 'sine', v: .18 * v, verb: .6 }); this.tone({ f: 1318 * 2.76 * p, d: .5, type: 'sine', v: .05 * v }); break;
      case 'spell': this.tone({ f: 660 * p, f2: 1980 * p, d: .5, type: 'triangle', v: .14 * v, verb: .6 }); this.noise({ d: .5, f: 5000, type: 'highpass', v: .08 * v }); break;
      case 'freeze': this.tone({ f: 2400 * p, f2: 1600, d: .5, type: 'sine', v: .12 * v, verb: .7 }); break;
      case 'combo': this.tone({ f: NOTE(72 + (o.n || 0) % 12) , d: .12, type: 'square', v: .08 * v, filter: { f: 3000 } }); break;
      // 3.0: fuller, layered effects
      case 'perfect': [0, 7, 12, 19].forEach((n, i) => this.tone({ f: NOTE(79 + n) * p, d: .7, type: 'sine', v: .1 * v, t: i * .035, verb: .8 })); this.noise({ d: .5, f: 8000, type: 'highpass', v: .05 * v, verb: .5 }); this.tone({ f: 90, f2: 45, d: .4, v: .4 * v }); break;
      case 'parry': this.tone({ f: 1900 * p, f2: 1700 * p, d: .5, type: 'triangle', v: .16 * v, verb: .6 }); this.tone({ f: 2870 * p, d: .35, v: .08 * v, verb: .5 }); this.noise({ d: .08, f: 6000, q: 2, v: .3 * v }); break;
      case 'splash': this.noise({ d: .5, f: 1400, f2: 500, q: .8, v: .3 * v, verb: .3 }); this.tone({ f: 420, f2: 160, d: .14, v: .15 * v }); break;
      case 'squish': this.noise({ d: .13, f: 900 * p, f2: 380, q: 1.8, v: .5 * v }); this.tone({ f: 300 * p, f2: 110, d: .1, v: .28 * v }); this.noise({ d: .2, f: 3200 * p, q: 1.4, v: .16 * v, t: .02 }); break;
      case 'skid': this.noise({ d: .35, f: 2600 * p, f2: 1900, q: 7, v: .2 * v }); break;
      case 'slide': this.noise({ d: .45, f: 1700, f2: 600, q: 1.2, v: .22 * v }); break;
      case 'crack': this.noise({ d: .06, f: 3600, q: .8, v: .6 * v }); for (let i = 0; i < (o.n || 6); i++) this.tone({ f: 620 + Math.random() * 700, f2: 340, d: .1 + Math.random() * .08, type: 'triangle', v: .16 * v, t: Math.random() * .16, verb: .25 }); this.tone({ f: 130, f2: 60, d: .2, v: .4 * v }); break;
      case 'cheer': this.noise({ d: 2.2, f: 1100, f2: 1700, q: .6, v: .2 * v, a: .25, verb: .4 }); this.noise({ d: 1.6, f: 2500, q: 1.4, v: .07 * v, a: .4, t: .1 }); for (let i = 0; i < 9; i++) this.noise({ d: .04, f: 1500 + Math.random() * 900, q: 1.5, v: .1 * v, t: .2 + Math.random() * 1.3 }); break;
      case 'fanfare': [[0, 0], [0, .14], [0, .28], [5, .42], [9, .62], [12, .82]].forEach(([n, t]) => { for (const k of [0, 4, 7]) this.tone({ f: NOTE(60 + n + k), d: t > .7 ? 1.2 : .18, type: 'sawtooth', v: .06 * v, t, filter: { f: 2600 }, verb: .4 }); this.tone({ f: NOTE(36 + n), d: .3, type: 'triangle', v: .2 * v, t }); }); break;
      case 'boss': this.tone({ f: 58, f2: 42, d: 1.6, type: 'sawtooth', v: .3 * v, filter: { f: 500 }, verb: .5 }); this.tone({ f: 61, f2: 44, d: 1.6, type: 'sawtooth', v: .25 * v, filter: { f: 600 } }); break;
      case 'whistle': this.tone({ f: 2350, d: .45, type: 'square', v: .06 * v, filter: { f: 5000 } }); this.tone({ f: 2420, d: .45, type: 'square', v: .05 * v, filter: { f: 5000 } }); break;
      case 'glove': this.noise({ d: .09, f: 1300 * p, f2: 300, type: 'lowpass', v: .8 * v }); this.tone({ f: 150 * p, f2: 48, d: .2, v: .7 * v }); this.noise({ d: .18, f: 420, q: .8, v: .3 * v, verb: .3 }); break;
      case 'wing': for (let i = 0; i < 4; i++) this.noise({ d: .07, f: 700 * p, q: 1.2, v: .16 * v, t: i * .075 }); break;
      case 'quack': this.tone({ f: 330 * p, f2: 240 * p, d: .13, type: 'sawtooth', v: .1 * v, filter: { type: 'bandpass', f: 1100, q: 3 } }); break;
      case 'engine': this.tone({ f: 70, f2: 190, d: .7, type: 'sawtooth', v: .16 * v, filter: { f: 900 } }); break;
      default: break;
    }
  }

  /** Continuous sound with a .set({pitch, vol}) and .stop(). kinds: engine, spray, wind, hum */
  loop(kind) {
    if (!this.ctx) return { set() {}, stop() {} };
    const c = this.ctx, g = c.createGain(); g.gain.value = 0; g.connect(this.sfxBus);
    let src, fl = c.createBiquadFilter(), osc2 = null;
    if (kind === 'engine') { src = c.createOscillator(); src.type = 'sawtooth'; src.frequency.value = 60; osc2 = c.createOscillator(); osc2.type = 'square'; osc2.frequency.value = 30; const g2 = c.createGain(); g2.gain.value = .5; osc2.connect(g2).connect(fl); fl.type = 'lowpass'; fl.frequency.value = 700; osc2.start(); }
    else if (kind === 'hum') { src = c.createOscillator(); src.type = 'sawtooth'; src.frequency.value = 110; fl.type = 'lowpass'; fl.frequency.value = 500; }
    else { src = c.createBufferSource(); src.buffer = this.noiseBuf; src.loop = true; fl.type = kind === 'spray' ? 'highpass' : 'bandpass'; fl.frequency.value = kind === 'spray' ? 3500 : 600; fl.Q.value = kind === 'wind' ? .6 : .9; }
    src.connect(fl).connect(g); src.start();
    let dead = false;
    return {
      set({ pitch = 1, vol = .3 } = {}) {
        if (dead) return; const t = c.currentTime;
        g.gain.setTargetAtTime(vol, t, .05);
        if (kind === 'engine') { src.frequency.setTargetAtTime(50 + pitch * 90, t, .05); osc2.frequency.setTargetAtTime(25 + pitch * 45, t, .05); fl.frequency.setTargetAtTime(500 + pitch * 900, t, .05); }
        else if (kind === 'hum') { src.frequency.setTargetAtTime(80 * pitch, t, .05); }
        else if (kind === 'wind') fl.frequency.setTargetAtTime(300 + pitch * 1200, t, .1);
      },
      stop() { if (dead) return; dead = true; const t = c.currentTime; g.gain.setTargetAtTime(0, t, .06); setTimeout(() => { try { src.stop(); osc2 && osc2.stop(); } catch (e) { /* ignore */ } g.disconnect(); }, 400); },
    };
  }

  /* ---------- announcer ---------- */
  say(text) {
    if (!this.voice || !this.on || !text) return;
    try {
      if (window.FAApp && window.FAApp.speak) { window.FAApp.speak(String(text)); return; }
      if (!('speechSynthesis' in window)) return;
      const u = new SpeechSynthesisUtterance(text);
      const vs = speechSynthesis.getVoices(); const v = vs.find((x) => /en[-_]IN/i.test(x.lang)) || vs.find((x) => /^en/i.test(x.lang));
      if (v) u.voice = v; u.rate = 1.05; u.pitch = 1.05; u.volume = .9;
      speechSynthesis.cancel(); speechSynthesis.speak(u);
    } catch (e) { /* no voice */ }
  }
}

/* ======================================================================= music */
/* Tracks are written on a 16-step grid per bar.
   drums: k kick, s snare/clap, h hat, o open hat, t tabla low ("dha"), n tabla high ("na"), '.' rest
   bass/lead: arrays of MIDI notes per step (null = rest). chords: one per bar. */
const D_MINOR = [62, 64, 65, 67, 69, 70, 72, 74]; // D dorian-ish colour notes used by the leads
const TRACKS = {
  menu: { bpm: 94, swing: .12, bars: 4, drums: { t: 't.....t...t.....', n: '..n.n.....n.nn..', h: '....h.......h...' },
    chords: [[50, 57, 60, 65], [46, 53, 57, 62], [48, 55, 60, 64], [45, 52, 57, 60]], pad: .07,
    bass: [[38, null, null, null, null, null, 45, null, 38, null, null, null, 50, null, 45, null], [34, null, null, null, null, null, 41, null, 34, null, null, null, 46, null, 41, null], [36, null, null, null, null, null, 43, null, 36, null, null, null, 48, null, 43, null], [33, null, null, null, null, null, 40, null, 33, null, null, null, 45, null, 40, null]],
    lead: { notes: [74, null, 72, 69, null, 67, 69, null, null, null, 65, 67, 69, null, null, null, 72, null, 70, 69, null, 65, 67, null, null, null, 64, 65, 62, null, null, null], every: 2, pluck: true, v: .07 } },
  action: { bpm: 124, swing: 0, bars: 4, drums: { k: 'k...k...k...k...', s: '....s.......s...', h: '..h...h...h...h.', o: '..............o.', n: '.......n......n.' },
    chords: [[57, 60, 64], [53, 57, 60], [55, 59, 62], [52, 55, 59]], pad: .045, stab: true,
    bass: [[33, null, 45, null, 33, null, 45, 33, null, 33, 45, null, 33, null, 45, 47], [29, null, 41, null, 29, null, 41, 29, null, 29, 41, null, 29, null, 41, 43], [31, null, 43, null, 31, null, 43, 31, null, 31, 43, null, 31, null, 43, 45], [28, null, 40, null, 28, null, 40, 28, null, 28, 40, null, 28, null, 40, 43]],
    arp: { pattern: [0, 1, 2, 1, 0, 2, 1, 2], oct: 12, v: .05 } },
  chill: { bpm: 100, swing: .16, bars: 4, drums: { k: 'k.......k.k.....', s: '....s.......s...', h: 'h.h.h.h.h.h.h.hh', t: '..........t.....' },
    chords: [[50, 57, 60, 64], [55, 59, 62, 65], [52, 55, 59, 62], [57, 61, 64, 67]], pad: .06,
    bass: [[38, null, null, 38, null, null, 45, null, null, null, 38, null, null, null, 43, null], [43, null, null, 43, null, null, 50, null, null, null, 43, null, null, null, 47, null], [40, null, null, 40, null, null, 47, null, null, null, 40, null, null, null, 45, null], [45, null, null, 45, null, null, 52, null, null, null, 45, null, null, null, 49, null]],
    lead: { notes: [69, null, null, 72, null, 74, null, null, 76, null, 74, null, 72, null, 69, null, 67, null, null, 69, null, 72, null, null, 69, null, null, null, null, null, null, null], every: 4, pluck: true, v: .06 } },
  tension: { bpm: 132, swing: 0, bars: 2, drums: { k: 'k..k..k.k..k..k.', s: '....s.......s..s', h: 'hhhhhhhhhhhhhhhh', t: '...........t....' },
    chords: [[50, 53, 57], [49, 52, 56]], pad: .05,
    bass: [[26, 26, 38, 26, 26, 38, 26, 38, 26, 26, 38, 26, 26, 38, 41, 38], [25, 25, 37, 25, 25, 37, 25, 37, 25, 25, 37, 25, 25, 37, 40, 37]],
    arp: { pattern: [0, 2, 1, 2], oct: 24, v: .035 } },
  monsoon: { bpm: 100, swing: .1, bars: 4, drums: { k: 'k.....k...k.....', s: '....s.......s...', h: '..h...h...h...h.', t: 't.......t..t....', n: '...n.n.....n..n.' },
    chords: [[50, 57, 60, 65], [48, 55, 60, 64], [46, 53, 58, 62], [45, 52, 57, 61]], pad: .06,
    bass: [[38, null, null, 38, null, null, 50, null, 38, null, null, 45, null, 43, null, 41], [36, null, null, 36, null, null, 48, null, 36, null, null, 43, null, 41, null, 40], [34, null, null, 34, null, null, 46, null, 34, null, null, 41, null, 40, null, 38], [33, null, null, 33, null, null, 45, null, 33, null, null, 40, null, 43, null, 45]],
    lead: { notes: [74, null, 76, 77, null, 76, 74, null, 72, null, 74, null, 69, null, null, null], every: 4, pluck: true, v: .06 } },
  bazaar: { bpm: 120, swing: .06, bars: 4, drums: { k: 'k...k...k...k...', s: '....s.......s...', h: '.hh..hh..hh..hh.', t: 't.....t.t.......', n: '..n.n.....n.n.nn' },
    chords: [[50, 54, 57, 60], [55, 58, 62, 65], [50, 54, 57, 60], [57, 61, 64, 67]], pad: .05, stab: true,
    bass: [[38, null, 38, 50, null, 38, null, 48, 38, null, 38, 50, null, 45, 48, null], [43, null, 43, 55, null, 43, null, 53, 43, null, 43, 55, null, 50, 53, null], [38, null, 38, 50, null, 38, null, 48, 38, null, 38, 50, null, 45, 48, null], [45, null, 45, 57, null, 45, null, 55, 45, null, 45, 57, null, 52, 55, null]],
    lead: { notes: [74, 75, 78, 79, 81, null, 79, 78, 75, null, 74, null, null, null, null, null, 81, 82, 81, 79, 78, null, 75, 74, 72, null, 74, null, null, null, null, null], every: 2, pluck: true, v: .055 } },
  cracker: { bpm: 140, swing: 0, bars: 4, drums: { k: 'k...k...k...k...', s: '....s.......s.s.', h: 'h.hhh.hhh.hhh.hh', o: '..o...o...o...o.', n: '.n....n..n....n.' },
    chords: [[52, 55, 59, 64], [48, 52, 55, 60], [50, 53, 57, 62], [47, 50, 54, 59]], pad: .045, stab: true,
    bass: [[28, 40, 28, 40, 28, 40, 28, 40, 28, 40, 28, 40, 31, 43, 33, 45], [24, 36, 24, 36, 24, 36, 24, 36, 24, 36, 24, 36, 26, 38, 28, 40], [26, 38, 26, 38, 26, 38, 26, 38, 26, 38, 26, 38, 29, 41, 31, 43], [23, 35, 23, 35, 23, 35, 23, 35, 23, 35, 23, 35, 26, 38, 30, 42]],
    arp: { pattern: [0, 1, 2, 3, 2, 1], oct: 12, v: .04 } },
};
void D_MINOR;

/* One theme per game, written as a short recipe: key, chord steps, groove, bass figure and melody.
   Layers come in as the match heats up: drums and bass first, then chords stabs, arpeggio, melody, extra percussion. */
const SCALE = { min: [0, 2, 3, 5, 7, 8, 10], maj: [0, 2, 4, 5, 7, 9, 11], dor: [0, 2, 3, 5, 7, 9, 10], phr: [0, 1, 4, 5, 7, 8, 10], mix: [0, 2, 4, 5, 7, 9, 10] };
const KITS = {
  drive: { k: 'k...k...k...k...', s: '....s.......s...', h: '..h...h...h...h.', o: '......o.......o.' }, half: { k: 'k.....k.........', s: '........s.......', h: 'h.h.h.h.h.h.h.hh' }, swing: { k: 'k.......k.k.....', s: '....s.......s...', h: 'h..hh..hh..hh..h' },
  break: { k: 'k..k......k..k..', s: '....s..s....s..s', h: 'h.h.h.h.h.h.h.h.' }, taiko: { t: 't..t..t.t..t..t.', k: 'k.......k.......', s: '............s...', n: '....n.....n...nn' }, train: { k: 'k.k.k.k.k.k.k.k.', s: '..s...s...s...ss', h: 'hhhhhhhhhhhhhhhh' }, bhang: { t: 't..t..t.t..t..t.', n: '..n.nn.n..n.nn.n', k: 'k...k...k...k...', s: '....s.......s...' }, soft: { h: '..h...h...h...h.', t: 't.......t.......', n: '......n.......n.' },
};
const BASSES = { pulse: [0, , 7, , 0, , 7, 0, , 0, 7, , 0, , 7, 5], root: [0, , , 0, , , 7, , 0, , , , 5, , 7, ], run: [0, 0, 7, 0, 0, 7, 0, 7, 0, 0, 7, 0, 0, 7, 10, 7], walk: [0, , , , 4, , , , 7, , , , 5, , 4, ], jump: [0, , 12, , , 0, 12, , 0, , 12, , 7, , 10, ] };
const THEMES = {
  blade: ['min', 38, [0, 5, 3, 4], 138, 'taiko', 'run', [0, , 2, , 4, 3, 2, , 1, , 2, , 0, , , ]], slice: ['mix', 45, [0, 6, 3, 0], 128, 'bhang', 'jump', [4, , 4, 5, 4, , 2, , 3, , 2, 1, 0, , , ]], wingshot: ['dor', 40, [0, 3, 0, 4], 104, 'swing', 'root', [0, , , 2, , 4, , , 5, , 4, , 2, , , ]], sketch: ['maj', 43, [0, 3, 4, 0], 96, 'soft', 'walk', [2, , 4, , 5, , 4, , 2, , 1, , 0, , , ]], spray: ['min', 41, [0, 2, 5, 6], 112, 'break', 'jump', [0, , , 0, , 2, , 3, , 2, , 0, , , 6, ]],
  glide: ['maj', 38, [0, 4, 5, 3], 100, 'half', 'root', [4, , , , 5, , 7, , 6, , , , 4, , , ]], wheel: ['min', 40, [0, 5, 2, 6], 146, 'drive', 'pulse', [0, , 0, , 2, , 4, , 4, , 3, , 2, , 1, ]], runner: ['dor', 45, [0, 3, 6, 4], 134, 'drive', 'run', [0, 2, 4, , 7, , 4, 2, 3, , 5, , 4, , , ]], hockey: ['min', 43, [0, 5, 0, 6], 130, 'break', 'pulse', [0, , , 4, , , 3, , 2, , , 0, , , 1, ]],
  brawl: ['phr', 38, [0, 1, 0, 6], 126, 'break', 'jump', [0, 1, 2, , 1, , 0, , 4, , 2, , 1, , 0, ]], bowl: ['mix', 41, [0, 3, 0, 4], 108, 'swing', 'walk', [4, , 2, , 0, , 2, , 4, , 5, , 4, , , ]], darts: ['dor', 40, [0, 0, 3, 4], 98, 'swing', 'root', [0, , , 4, , , 3, , 2, , , , 0, , , ]], punch: ['min', 36, [0, 0, 5, 6], 116, 'train', 'pulse', [0, , , 0, 2, , 0, , 3, , 2, , 0, , , ]],
};
function buildTheme([sc, root, prog, bpm, kit, bass, mel]) {
  const S = SCALE[sc], deg = (d) => { const o = Math.floor(d / 7), i = ((d % 7) + 7) % 7; return S[i] + o * 12; }, F = (a) => Array.from({ length: 16 }, (_, i) => (a[i] == null ? null : a[i]));
  return { bpm, swing: kit === 'swing' ? .16 : 0, bars: 4, drums: KITS[kit], chords: prog.map((d) => [0, 2, 4, 6].map((k) => root + 12 + deg(d + k))), pad: .05, stab: true, bass: prog.map((d) => F(BASSES[bass]).map((x) => (x == null ? null : root - 12 + deg(d) + x))),
    arp: { pattern: [0, 2, 1, 3, 2, 1, 3, 2], oct: 12, v: .036 }, lead: { notes: prog.flatMap((d, b) => F(mel).map((x) => (x == null || (b === 3 && x === 0) ? null : root + 36 + deg(d % 3 + x)))), every: 1, pluck: true, v: .055 }, layered: true };
}
for (const k in THEMES) TRACKS['g_' + k] = buildTheme(THEMES[k]);

class Music {
  constructor(A) { this.A = A; this.c = A.ctx; this.track = null; this.name = null; this.step = 0; this.next = 0; this.timer = 0; this.start0 = 0; this.out = null; this.onStep = null; }
  get playing() { return !!this.track; }
  /** the theme for a game: action/tension/chill calls inside that game then play its own theme */
  game(id) { this.gameId = TRACKS['g_' + id] ? 'g_' + id : null; this.lv = this.want = .35; }
  /** 0..1, how hot the action is; the arrangement grows and thins with it, smoothly */
  heat(v) { this.want = Math.max(0, Math.min(1, v)); }
  get bpm() { return this.track ? this.track.bpm : 120; }
  get beatDur() { return 60 / this.bpm; }
  /** seconds since beat 0 of the current track, on the audio clock */
  songTime() { return this.track ? this.c.currentTime - this.start0 : 0; }
  play(name, { fade = .6, at = 0 } = {}) {
    if (!this.c) return; if (this.gameId && ['action', 'tension', 'chill'].includes(name) && document.querySelector('#game.on')) name = this.gameId;
    if (this.name === name && this.track) return;
    this.stop(fade);
    const T = TRACKS[name]; if (!T) return;
    this.track = T; this.name = name; this.step = 0;
    this.out = this.c.createGain(); this.out.gain.value = 0; this.out.connect(this.A.musBus);
    this.out.gain.setTargetAtTime(1, this.c.currentTime, fade / 3);
    this.start0 = this.next = this.c.currentTime + .12 + at;
    clearInterval(this.timer); this.timer = setInterval(() => this.pump(), 25);
  }
  stop(fade = .5) {
    clearInterval(this.timer); this.timer = 0;
    if (this.out) { const o = this.out; o.gain.setTargetAtTime(0, this.c.currentTime, fade / 3); setTimeout(() => o.disconnect(), fade * 1000 + 400); }
    this.out = null; this.track = null; this.name = null;
  }
  duck(v = .35, t = .2) { if (this.out) this.out.gain.setTargetAtTime(v, this.c.currentTime, t); }
  unduck() { if (this.out) this.out.gain.setTargetAtTime(1, this.c.currentTime, .3); }
  pump() {
    const T = this.track; if (!T) return;
    const sd = 60 / T.bpm / 4;
    while (this.next < this.c.currentTime + .14) {
      const s = this.step, inBar = s % 16, bar = Math.floor(s / 16) % T.bars;
      const sw = (inBar % 2 === 1) ? T.swing * sd : 0;
      this.playStep(T, inBar, bar, s, this.next + sw);
      if (this.onStep) try { this.onStep(s, this.next); } catch (e) { /* ignore */ }
      this.step++; this.next += sd;
    }
  }
  playStep(T, i, bar, s, t) {
    const A = this.A, c = this.c, out = this.out; if (!out) return;
    const at = (fn) => fn(t);
    const L0 = T.layered, D = T.drums; if (this.lv == null) this.lv = this.want = .5; if (i === 0) this.lv += (this.want - this.lv) * .6; const H = L0 ? this.lv : 1;
    for (const k in D) if (D[k][i] && D[k][i] !== '.' && !(L0 && (k === 'h' || k === 'n') && H < .15)) at((t0) => this.drum(k, t0));
    if (L0 && H > .75) { if (i % 2) this.drum('h', t); if (bar === 3 && i > 11) this.drum('s', t); if (i === 0 && bar === 0) this.drum('o', t); }
    const bn = T.bass[bar][i]; if (bn != null) this.synth({ f: NOTE(bn), t, d: .22, type: 'sawtooth', v: .1, cut: 450 + H * 500, q: 4 });
    if (i === 0) for (const n of T.chords[bar]) this.synth({ f: NOTE(n + 12), t, d: 60 / T.bpm * 4 * .98, type: 'sawtooth', v: T.pad, cut: 1300, a: .25, detune: (Math.random() - .5) * 14, verb: .35 });
    if (T.stab && H > .3 && (i === 6 || i === 14)) for (const n of T.chords[bar]) this.synth({ f: NOTE(n + 12), t, d: .12, type: 'square', v: .03, cut: 2200 });
    if (T.arp && H > .5 && i % 2 === 0) { const ch = T.chords[bar], p = T.arp.pattern; const n = ch[p[(i / 2) % p.length] % ch.length] + T.arp.oct; this.synth({ f: NOTE(n), t, d: .14, type: 'square', v: T.arp.v, cut: 2600 }); }
    if (T.lead && (!L0 || H > .22 && (H > .6 || bar % 2 === 0))) { const L = T.lead, idx = Math.floor(s / 1) % (L.notes.length * L.every); if (idx % L.every === 0) { const n = L.notes[(idx / L.every) % L.notes.length]; if (n != null) this.pluck(NOTE(n), t, L.v); } }
    void A; void c;
  }
  synth({ f, t, d, type, v, cut = 2000, q = 1, a = .005, detune = 0, verb = 0 }) {
    const c = this.c; const o = c.createOscillator(), g = c.createGain(), fl = c.createBiquadFilter();
    o.type = type; o.frequency.value = f; o.detune.value = detune; fl.type = 'lowpass'; fl.frequency.value = cut; fl.Q.value = q;
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + a); g.gain.setValueAtTime(v, t + Math.max(a, d * .6)); g.gain.exponentialRampToValueAtTime(.0001, t + d);
    o.connect(fl).connect(g).connect(this.out); if (verb) { const s = c.createGain(); s.gain.value = verb; g.connect(s).connect(this.A.verb); }
    o.start(t); o.stop(t + d + .05);
  }
  /** plucked string (sitar-ish): bright saw with a fast filter close and a tiny pitch bend up */
  pluck(f, t, v) {
    const c = this.c; const o = c.createOscillator(), o2 = c.createOscillator(), g = c.createGain(), fl = c.createBiquadFilter();
    o.type = 'sawtooth'; o2.type = 'square'; o.frequency.setValueAtTime(f * .985, t); o.frequency.exponentialRampToValueAtTime(f, t + .04); o2.frequency.value = f * 2.005;
    fl.type = 'lowpass'; fl.Q.value = 6; fl.frequency.setValueAtTime(4200, t); fl.frequency.exponentialRampToValueAtTime(700, t + .35);
    const g2 = c.createGain(); g2.gain.value = .25;
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + .004); g.gain.exponentialRampToValueAtTime(.0001, t + .7);
    o.connect(fl); o2.connect(g2).connect(fl); fl.connect(g).connect(this.out); const s = c.createGain(); s.gain.value = .35; g.connect(s).connect(this.A.verb);
    o.start(t); o2.start(t); o.stop(t + .75); o2.stop(t + .75);
  }
  drum(k, t) {
    const c = this.c, out = this.out;
    const env = (g, v, d) => { g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + .002); g.gain.exponentialRampToValueAtTime(.0001, t + d); };
    if (k === 'k') { const o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(42, t + .12); env(g, .55, .28); o.connect(g).connect(out); o.start(t); o.stop(t + .3); }
    else if (k === 't') { const o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(95, t); o.frequency.exponentialRampToValueAtTime(140, t + .06); o.frequency.exponentialRampToValueAtTime(80, t + .3); env(g, .35, .38); o.connect(g).connect(out); o.start(t); o.stop(t + .4); }
    else if (k === 'n') { const o = c.createOscillator(), g = c.createGain(), o2 = c.createOscillator(), g2 = c.createGain(); o.frequency.value = 620; o2.frequency.value = 1240 * 1.01; env(g, .16, .16); env(g2, .05, .08); o.connect(g).connect(out); o2.connect(g2).connect(out); o.start(t); o2.start(t); o.stop(t + .2); o2.stop(t + .2); }
    else {
      const s = c.createBufferSource(); s.buffer = this.A.noiseBuf; const f = c.createBiquadFilter(), g = c.createGain();
      if (k === 's') { f.type = 'bandpass'; f.frequency.value = 1600; f.Q.value = .8; env(g, .28, .16); const sg = c.createGain(); sg.gain.value = .5; g.connect(sg).connect(this.A.verb); }
      else if (k === 'h') { f.type = 'highpass'; f.frequency.value = 7500; env(g, .07, .05); }
      else { f.type = 'highpass'; f.frequency.value = 6000; env(g, .07, .22); }
      s.connect(f).connect(g).connect(out); s.start(t, Math.random()); s.stop(t + .3);
    }
  }
}

export const audio = new Audio();
