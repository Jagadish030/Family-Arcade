/* three.js stage for the 3D games, tuned for a TV's modest GPU:
   - renders at an internal resolution that drops by itself when the frame rate falls, and climbs back
   - physically based materials lit by a generated studio environment (reflections, soft highlights),
     filmic tone mapping and a gradient sky dome: a premium, non-cartoon look without post-processing
   - pooled light particles, glow sprites, camera shake, world -> screen projection */
import * as THREE from '../../vendor/three.module.min.js';
import { RGBELoader } from '../../vendor/three-addons/RGBELoader.js';
import { GLTFLoader } from '../../vendor/three-addons/GLTFLoader.js';
export { THREE };

/* Real sky light (Poly Haven, CC0): 'day' = partly cloudy sky, 'night' = moonless night. Loaded once, shared by every game. */
const HDR = { day: 'env/kloofendal_48d_partly_cloudy_puresky_1k.hdr', night: 'env/moonless_golf_1k.hdr' };
const hdrCache = new Map();
function loadHDR(kind) {
  if (!hdrCache.has(kind)) hdrCache.set(kind, new RGBELoader().loadAsync(HDR[kind]).then((t) => { t.mapping = THREE.EquirectangularReflectionMapping; return t; }).catch((e) => { hdrCache.delete(kind); throw e; }));
  return hdrCache.get(kind);
}
/** A glTF model (cached); resolves to a fresh clone of its scene, or null if it could not load. */
const glbCache = new Map();
export function loadModel(url) {
  if (!glbCache.has(url)) glbCache.set(url, new GLTFLoader().loadAsync(url).catch((e) => { console.warn('model', url, e); glbCache.delete(url); return null; }));
  return glbCache.get(url).then((g) => (g ? g.scene.clone(true) : null));
}

/* game palette: rich, slightly deep tones that read well under filmic tone mapping */
export const INK = { blue: 0x1a2c6e, deep: 0x0f1a45, night: 0x070c24, pink: 0xe0306f, gold: 0xf2b33d, green: 0x1f9e63, red: 0xd93a2b, sky: 0x3bb4e6, ink: 0x15171d, paper: 0xe9e6df, paper2: 0xd9d4c8 };

/** kept for older callers; the look no longer uses a toon ramp */
export function ramp() { return null; }
const matCache = new Map();
/** Standard PBR material (cached by colour + options). Name kept from the printed-ink version. */
export function inkMat(color, opts = {}) {
  const { noCache, gradientMap, ...rest } = opts; void gradientMap; const key = color + JSON.stringify(rest);
  if (!noCache && matCache.has(key)) return matCache.get(key);
  const m = new THREE.MeshStandardMaterial({ color, roughness: .48, metalness: .08, envMapIntensity: 1, ...rest });
  if (!noCache) matCache.set(key, m);
  return m;
}
/** glossy painted metal (car bodies, trims) */
export function paintMat(color, opts = {}) { return new THREE.MeshPhysicalMaterial({ color, roughness: .32, metalness: .55, clearcoat: 1, clearcoatRoughness: .08, envMapIntensity: 1.25, ...opts }); }
export function flatMat(color, opts = {}) { return new THREE.MeshBasicMaterial({ color, ...opts }); }
/** Outlines were part of the printed-cartoon look; kept as a no-op so game code still runs. */
export function outline(mesh) { const o = new THREE.Object3D(); o.visible = false; return o; }

let glowTex = null;
export function glowTexture() {
  if (glowTex) return glowTex;
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.25, 'rgba(255,255,255,.7)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64); glowTex = new THREE.CanvasTexture(c); return glowTex;
}
export function glowSprite(color, size = 1, opacity = 1) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending }));
  s.scale.setScalar(size); return s;
}
/** A lamp: a hot white core inside a soft coloured glow that always faces the camera. */
const lampTex = new Map();
export function printLamp(color, size = 1, star = false) {
  const key = color + (star ? 's' : ''); let t = lampTex.get(key);
  if (!t) {
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); const col = new THREE.Color(color); const rgb = `${col.r * 255 | 0},${col.g * 255 | 0},${col.b * 255 | 0}`;
    const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.12, 'rgba(255,255,255,.95)'); r.addColorStop(.25, `rgba(${rgb},.75)`); r.addColorStop(.6, `rgba(${rgb},.18)`); r.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = r; g.fillRect(0, 0, 128, 128);
    if (star) { g.globalCompositeOperation = 'lighter'; g.strokeStyle = `rgba(${rgb},.5)`; g.lineWidth = 2; g.beginPath(); g.moveTo(64, 6); g.lineTo(64, 122); g.moveTo(6, 64); g.lineTo(122, 64); g.stroke(); }
    t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; lampTex.set(key, t);
  }
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); s.scale.setScalar(size * 1.5); return s;
}
let confTex = null;
function confettiTexture() { // a soft round spark of light
  if (confTex) return confTex;
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.3, 'rgba(255,255,255,.8)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64); confTex = new THREE.CanvasTexture(c); return confTex;
}
/** Halftone dot texture for printed grounds. */
export function halftoneTexture(bg = '#1c2fa8', dot = 'rgba(0,0,0,.28)', cell = 16, r = 3) {
  const c = document.createElement('canvas'); c.width = c.height = cell * 4; const g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height); g.fillStyle = dot;
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { g.beginPath(); g.arc(x * cell + cell / 2, y * cell + cell / 2, r, 0, Math.PI * 2); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t;
}
/** Text on a plane/sprite (Teko lettering with a soft drop shadow). */
export function textTexture(text, { size = 96, color = '#f6c453', shadow = 'rgba(0,0,0,.6)', font = 'Teko', pad = 16 } = {}) {
  const c = document.createElement('canvas'), g = c.getContext('2d'); g.font = `600 ${size}px ${font}`;
  const w = Math.ceil(g.measureText(text).width) + pad * 2 + 8, h = Math.ceil(size * 1.3) + pad * 2;
  c.width = w; c.height = h; g.font = `600 ${size}px ${font}`; g.textBaseline = 'middle'; g.textAlign = 'center';
  if (shadow) { g.shadowColor = shadow; g.shadowBlur = size * .18; g.shadowOffsetY = size * .04; }
  g.fillStyle = color; g.fillText(text, w / 2, h / 2 + size * .08);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.userData = { w, h }; return t;
}

/* A soft studio environment generated once per renderer: gradient sky + a few bright soft-boxes.
   It gives every PBR surface believable reflections and highlights without loading an HDR file. */
function makeEnvironment(renderer, skyTop, horizon, ground) {
  const env = new THREE.Scene();
  const geo = new THREE.SphereGeometry(50, 32, 16); const cols = []; const pos = geo.attributes.position; const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) { const y = pos.getY(i) / 50; if (y > 0) c.copy(horizon).lerp(skyTop, Math.pow(y, .6)); else c.copy(horizon).lerp(ground, Math.min(1, -y * 3)); cols.push(c.r, c.g, c.b); }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  env.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  const box = (w, h, x, y, z, k) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(k, k, k * .96), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); env.add(m); };
  box(30, 10, 0, 40, 10, 6); box(14, 22, -40, 14, -10, 2.2); box(14, 22, 40, 12, -14, 1.8); box(40, 6, 0, 10, -44, 1.4);
  const pm = new THREE.PMREMGenerator(renderer); const rt = pm.fromScene(env, .03); pm.dispose();
  env.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
  return rt;
}

export class Stage3D {
  constructor(root, { fov = 55, bg = INK.night, fogNear = 30, fogFar = 140, near = .1, far = 400, sky = true, exposure = 1, hdr = null, hdrBackground = false, hdrFog = 0xb9c8d8, shadows = 0 } = {}) {
    this.root = root;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', stencil: false });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping; this.renderer.toneMappingExposure = exposure;
    this.canvas = this.renderer.domElement; this.canvas.className = 'stage3d'; root.prepend(this.canvas);
    this.scene = new THREE.Scene();
    // the game's colour becomes a gradient sky: deeper overhead, a light haze at the horizon (also the fog colour)
    const base = new THREE.Color(bg), hsl = {}; base.getHSL(hsl);
    const day = hsl.l > .45;
    const top = base.clone().offsetHSL(0, .05, day ? -.12 : -.06), horizon = base.clone().lerp(new THREE.Color(day ? 0xfff3e0 : 0x8aa0ff), day ? .45 : .18), ground = base.clone().multiplyScalar(.25);
    this.horizon = horizon; this.renderer.setClearColor(horizon);
    this.scene.background = horizon.clone();
    if (fogFar) this.scene.fog = new THREE.Fog(horizon, fogNear, fogFar);
    this.camera = new THREE.PerspectiveCamera(fov, 16 / 9, near, far);
    if (sky) {
      const R = far * .92;
      this.sky = new THREE.Mesh(new THREE.SphereGeometry(R, 32, 16), new THREE.ShaderMaterial({
        side: THREE.BackSide, depthWrite: false, fog: false,
        uniforms: { top: { value: top.clone().convertLinearToSRGB() }, hor: { value: horizon.clone().convertLinearToSRGB() }, bot: { value: ground.clone().convertLinearToSRGB() } },
        vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
        fragmentShader: 'uniform vec3 top; uniform vec3 hor; uniform vec3 bot; varying vec3 vP; void main(){ float y = vP.y; vec3 c = y > 0. ? mix(hor, top, pow(clamp(y*1.6,0.,1.), .7)) : mix(hor, bot, clamp(-y*4.,0.,1.)); gl_FragColor = vec4(c,1.); }',
      }));
      this.sky.renderOrder = -1; this.sky.frustumCulled = false; this.scene.add(this.sky);
    }
    this.envRT = makeEnvironment(this.renderer, top, horizon, ground); this.scene.environment = this.envRT.texture;
    this.hemi = new THREE.HemisphereLight(day ? 0xdfefff : 0xb8c4ff, 0x2a2620, day ? .9 : .7); this.scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(day ? 0xfff1dc : 0xdfe6ff, day ? 2.6 : 1.8); this.sun.position.set(6, 12, 5); this.scene.add(this.sun);
    this.wantShadow = shadows; if (shadows) { // one soft sun shadow over a square of this half-size
      this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = THREE.PCFShadowMap; const sh = this.sun.shadow; this.sun.castShadow = true;
      sh.mapSize.set(1024, 1024); Object.assign(sh.camera, { left: -shadows, right: shadows, top: shadows, bottom: -shadows, near: 1, far: 80 }); sh.bias = -.0012; sh.normalBias = .03; this.scene.add(this.sun.target);
    }
    this.rec = []; this.recT = 0; this.replaying = null; this.recOn = false;
    this.levels = [1, .82, .68, .55]; this.level = Number(sessionStorage.getItem('ka.q3d') || 0);
    this.ft = []; this.lastAdapt = 0; this.shakeAmt = 0; this.shakeT = 0; this.camBase = null;
    this.particles = new Particles3D(this.scene);
    this.resize = this.resize.bind(this); addEventListener('resize', this.resize); this.resize();
    // swap the generated studio light for a real sky as soon as it arrives (the game never waits on it)
    this.ready = hdr ? loadHDR(hdr).then((tex) => {
      if (this.disposed) return;
      this.scene.environment = tex; this.scene.environmentIntensity = hdr === 'day' ? .9 : 1.6;
      this.hemi.intensity *= hdr === 'day' ? .45 : .8;
      if (hdrBackground) { this.scene.background = tex; if (this.sky) this.sky.visible = false; if (this.scene.fog) this.scene.fog.color.set(hdrFog); }
    }).catch(() => {}) : Promise.resolve();
  }
  /** keeps the sky dome centred on whichever camera is drawing */
  followSky(cam) { if (this.sky) this.sky.position.copy(cam.position); }
  resize() {
    if (this.wantShadow) this.sun.castShadow = this.level < 2;
    const w = this.root.clientWidth || innerWidth, h = this.root.clientHeight || innerHeight;
    const target = 1920 * this.levels[this.level];
    const pr = Math.min(target / w, 2);
    this.renderer.setPixelRatio(pr); this.renderer.setSize(w, h, false);
    this.canvas.style.width = '100%'; this.canvas.style.height = '100%';
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
  }
  /** call once per frame with real dt; lowers/raises resolution to hold ~60 fps */
  adapt(dt) {
    this.ft.push(dt); if (this.ft.length > 90) this.ft.shift();
    const t = performance.now(); if (t - this.lastAdapt < 2000 || this.ft.length < 60) return;
    const avg = this.ft.reduce((a, b) => a + b, 0) / this.ft.length;
    if (avg > 1 / 48 && this.level < this.levels.length - 1) { this.level++; this.ft = []; this.lastAdapt = t; this.resize(); sessionStorage.setItem('ka.q3d', this.level); }
    else if (avg < 1 / 58 && this.level > 0 && t - this.lastAdapt > 9000) { this.level--; this.ft = []; this.lastAdapt = t; this.resize(); sessionStorage.setItem('ka.q3d', this.level); }
  }
  shake(a = .3, t = .25) { if (document.body.classList.contains('calm')) a *= .25; this.shakeAmt = Math.max(this.shakeAmt, a); this.shakeT = t; }
  /* Instant replay: the last seconds are kept as object positions (not video), so a replay is drawn fresh, in slow
     motion and from another camera. Games switch it on with st.recOn = true and call await st.replay({...}). */
  record(dt) {
    this.recT += dt; if (this.recT < 1 / 32) return; this.recT = 0;
    const kids = this.scene.children.slice(), nodes = [], data = [];
    const add = (o) => { if (o.userData.still) return; const p = o.position, q = o.quaternion, s = o.scale; nodes.push(o); data.push(p.x, p.y, p.z, q.x, q.y, q.z, q.w, s.x, s.y, s.z, o.visible ? 1 : 0); if (!o.userData.solid) for (const c of o.children) add(c); };
    for (const k of kids) if (!k.isLight && k !== this.sky && k !== this.particles.points) add(k);
    this.rec.push({ kids, nodes, data: Float32Array.from(data), cam: [this.camera.position.clone(), this.camera.quaternion.clone(), this.camera.fov] }); if (this.rec.length > 100) this.rec.shift();
  }
  replay({ seconds = 2.2, speed = .45, camera = null } = {}) {
    const frames = this.rec.slice(-Math.round(seconds * 32)); if (frames.length < 12 || this.replaying) return Promise.resolve();
    const now = { kids: this.scene.children.slice(), cam: [this.camera.position.clone(), this.camera.quaternion.clone(), this.camera.fov] };
    const live = new Map(); for (const f of [...frames]) for (const o of f.nodes) if (!live.has(o)) live.set(o, [o.position.clone(), o.quaternion.clone(), o.scale.clone(), o.visible]);
    return new Promise((res) => { this.replaying = { frames, t: 0, speed: speed * 32, camera, res, now, live }; });
  }
  endReplay() { const R = this.replaying; if (!R) return; this.replaying = null; this.scene.children = R.now.kids; for (const [o, [p, q, s, v]] of R.live) { o.position.copy(p); o.quaternion.copy(q); o.scale.copy(s); o.visible = v; } this.camera.position.copy(R.now.cam[0]); this.camera.quaternion.copy(R.now.cam[1]); this.camera.fov = R.now.cam[2]; this.camera.updateProjectionMatrix(); this.rec = []; R.res(); }
  stepReplay(dt) {
    const R = this.replaying; R.t += dt * R.speed; const i = Math.floor(R.t); if (i >= R.frames.length - 1) { this.endReplay(); return; }
    const a = R.frames[i], b = R.frames[i + 1], f = R.t - i, bi = b.nodes === a.nodes ? null : new Map(b.nodes.map((o, k) => [o, k])); this.scene.children = a.kids; const q2 = new THREE.Quaternion();
    a.nodes.forEach((o, k) => { const d = a.data, x = k * 11, j = b.nodes[k] === o ? k : bi.get(o), e = j == null ? d : b.data, y = j == null ? x : j * 11, m = (n) => d[x + n] + (e[y + n] - d[x + n]) * f;
      o.position.set(m(0), m(1), m(2)); o.quaternion.set(d[x + 3], d[x + 4], d[x + 5], d[x + 6]); q2.set(e[y + 3], e[y + 4], e[y + 5], e[y + 6]); o.quaternion.slerp(q2, f); o.scale.set(m(7), m(8), m(9)); o.visible = d[x + 10] > .5; });
    if (R.camera) R.camera(this.camera, R.t / R.frames.length, a); else { this.camera.position.copy(a.cam[0]); this.camera.quaternion.copy(a.cam[1]); }
    this.followSky(this.camera); this.renderer.render(this.scene, this.camera);
  }
  render(dt = 1 / 60) {
    if (this.replaying) { this.stepReplay(dt); return; }
    if (this.recOn) this.record(dt);
    this.particles.update(dt);
    const cam = this.camera;
    if (this.shakeT > 0) {
      this.shakeT -= dt; const k = this.shakeAmt * Math.max(0, this.shakeT) * 4;
      const ox = (Math.random() - .5) * k, oy = (Math.random() - .5) * k;
      cam.position.x += ox; cam.position.y += oy; this.followSky(cam); this.renderer.render(this.scene, cam); cam.position.x -= ox; cam.position.y -= oy;
    } else { this.followSky(cam); this.renderer.render(this.scene, cam); }
    this.adapt(dt);
  }
  /** side-by-side views: cams = [camera, ...]; each gets an equal vertical strip */
  renderSplit(dt, cams, spare) {
    if (cams.length > 2) return this.renderGrid(dt, cams, spare);
    this.particles.update(dt);
    const r = this.renderer, w = this.root.clientWidth || innerWidth, h = this.root.clientHeight || innerHeight, n = cams.length, cw = w / n;
    r.setScissorTest(true);
    cams.forEach((c, i) => { if (c.aspect !== cw / h) { c.aspect = cw / h; c.updateProjectionMatrix(); } r.setViewport(i * cw, 0, cw, h); r.setScissor(i * cw, 0, cw, h); this.followSky(c); r.render(this.scene, c); });
    r.setScissorTest(false); r.setViewport(0, 0, w, h);
    this.adapt(dt);
  }
  /** 3 to 6 players: a grid, two or three across (an empty square shows spare's view) */
  renderGrid(dt, cams, spare) {
    this.particles.update(dt); const r = this.renderer, w = this.root.clientWidth || innerWidth, h = this.root.clientHeight || innerHeight, nx = cams.length > 4 ? 3 : 2, cw = w / nx, ch = h / 2;
    r.setScissorTest(true); const all = cams.length % nx ? [...cams, spare || this.camera] : cams;
    all.forEach((c, i) => { const x = (i % nx) * cw, y = i < nx ? ch : 0; if (c.aspect !== cw / ch) { c.aspect = cw / ch; c.updateProjectionMatrix(); } r.setViewport(x, y, cw, ch); r.setScissor(x, y, cw, ch); this.followSky(c); r.render(this.scene, c); });
    r.setScissorTest(false); r.setViewport(0, 0, w, h); this.adapt(dt);
  }
  /** repaint the sky and fog: top, horizon, below */
  setSky(top, hor, bot) { const c = (x) => new THREE.Color(x); if (this.sky) { const u = this.sky.material.uniforms; u.top.value.copy(c(top)).convertLinearToSRGB(); u.hor.value.copy(c(hor)).convertLinearToSRGB(); u.bot.value.copy(c(bot ?? hor)).convertLinearToSRGB(); } if (this.scene.fog) this.scene.fog.color.copy(c(hor)); this.scene.background = c(hor); }
  /** the point on the plane z = zp that sits under a screen position (0..1, y down) */
  at(sx, sy, zp = 0, out = new THREE.Vector3()) { this.camera.updateMatrixWorld(); out.set(sx * 2 - 1, 1 - sy * 2, .5).unproject(this.camera).sub(this.camera.position); const k = (zp - this.camera.position.z) / out.z; return out.multiplyScalar(k).add(this.camera.position); }
  /** the same for the floor plane y = yp */
  floorAt(sx, sy, yp = 0, out = new THREE.Vector3()) { this.camera.updateMatrixWorld(); out.set(sx * 2 - 1, 1 - sy * 2, .5).unproject(this.camera).sub(this.camera.position); const k = (yp - this.camera.position.y) / out.y; return out.multiplyScalar(k).add(this.camera.position); }
  /** world position -> [x,y] in 0..1 screen space (y down) */
  project(v) { const p = v.clone().project(this.camera); return [(p.x + 1) / 2, (1 - p.y) / 2, p.z]; }
  dispose() {
    this.disposed = true; if (this.scene.environment && this.scene.environment !== (this.envRT && this.envRT.texture)) this.scene.environment = null; if (this.scene.background && this.scene.background.isTexture) this.scene.background = null;
    removeEventListener('resize', this.resize);
    if (this.replaying) this.endReplay(); const shared = new Set(matCache.values());
    this.scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) { const ms = Array.isArray(o.material) ? o.material : [o.material]; for (const m of ms) { if (shared.has(m)) continue; if (m.map && m.map !== glowTex) m.map.dispose(); m.dispose(); } } });
    if (this.envRT) this.envRT.dispose();
    this.renderer.dispose(); this.renderer.forceContextLoss && this.renderer.forceContextLoss(); this.canvas.remove();
  }
}

/* Pooled additive particles (one THREE.Points, CPU-updated). */
class Particles3D {
  constructor(scene, max = 700) {
    this.max = max; this.n = 0;
    this.pos = new Float32Array(max * 3); this.col = new Float32Array(max * 3); this.vel = new Float32Array(max * 3); this.life = new Float32Array(max); this.age = new Float32Array(max); this.grav = new Float32Array(max);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('color', new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage));
    this.base = new Float32Array(max * 3);
    this.mat = new THREE.PointsMaterial({ size: .42, map: confettiTexture(), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true });
    this.points = new THREE.Points(g, this.mat); this.points.frustumCulled = false; this.geo = g; scene.add(this.points);
  }
  burst(p, { n = 24, color = INK.gold, colors = null, speed = 6, life = .8, gravity = -9, spread = 1, up = 0 } = {}) {
    const c = new THREE.Color();
    for (let i = 0; i < n; i++) {
      let k = this.n < this.max ? this.n++ : Math.floor(Math.random() * this.max);
      c.set(colors ? colors[i % colors.length] : color);
      const th = Math.random() * Math.PI * 2, ph = Math.acos(2 * Math.random() - 1), s = speed * (.35 + Math.random() * .65);
      this.pos[k * 3] = p.x; this.pos[k * 3 + 1] = p.y; this.pos[k * 3 + 2] = p.z;
      this.vel[k * 3] = Math.sin(ph) * Math.cos(th) * s * spread; this.vel[k * 3 + 1] = Math.cos(ph) * s + up; this.vel[k * 3 + 2] = Math.sin(ph) * Math.sin(th) * s * spread;
      this.base[k * 3] = this.col[k * 3] = c.r; this.base[k * 3 + 1] = this.col[k * 3 + 1] = c.g; this.base[k * 3 + 2] = this.col[k * 3 + 2] = c.b; this.life[k] = life * (.6 + Math.random() * .4); this.age[k] = 0; this.grav[k] = gravity;
    }
  }
  update(dt) {
    let w = 0;
    for (let i = 0; i < this.n; i++) {
      this.age[i] += dt; if (this.age[i] >= this.life[i]) continue;
      const f = 1 - this.age[i] / this.life[i];
      if (w !== i) { for (let j = 0; j < 3; j++) { this.pos[w * 3 + j] = this.pos[i * 3 + j]; this.vel[w * 3 + j] = this.vel[i * 3 + j]; this.base[w * 3 + j] = this.base[i * 3 + j]; } this.life[w] = this.life[i]; this.age[w] = this.age[i]; this.grav[w] = this.grav[i]; }
      this.vel[w * 3 + 1] += this.grav[w] * dt;
      for (let j = 0; j < 3; j++) { this.vel[w * 3 + j] *= 1 - dt * 1.2; this.pos[w * 3 + j] += this.vel[w * 3 + j] * dt; }
      for (let j = 0; j < 3; j++) this.col[w * 3 + j] = this.base[w * 3 + j] * f * 1.6; // light fades out
      w++;
    }
    this.n = w; this.geo.setDrawRange(0, w);
    this.geo.attributes.position.needsUpdate = true; this.geo.attributes.color.needsUpdate = true;
  }
}
