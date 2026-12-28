/* Shared parts for the 3D games: finishes players unlock, jointed characters, water, weather, crowds,
   sky dressing, blade trails and the speed test that picks 3D or the lighter classic look. */
import { THREE, glowTexture } from './stage3d.js';
import { rand, store, clamp } from '../core/util.js';
import { STYLES } from '../core/style.js';

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const styleOf = (p) => STYLES[p.style] || STYLES[0];
/** a player's material: their colour in the finish they picked on their phone */
export function finish(p, o = {}) {
  const s = styleOf(p), c = new THREE.Color(s.color || p.color.hex);
  return new THREE.MeshPhysicalMaterial({ color: c, roughness: s.rough, metalness: s.metal, clearcoat: s.coat, clearcoatRoughness: .1, emissive: c, emissiveIntensity: s.glow, envMapIntensity: 1.25, ...o });
}
export const glowOf = (p) => new THREE.Color(styleOf(p).trail || p.color.hex);

export const mat = (color, roughness = .6, metalness = .05, o = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...o });
export function mesh(geo, m, x = 0, y = 0, z = 0, parent = null, shadow = true) { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = shadow; o.receiveShadow = shadow; if (parent) parent.add(o); return o; }
export const still = (o) => { o.userData.still = true; return o; };

/** a small picture painted once and used as a texture */
export function canvasTex(w, h, paint, { repeat = null, srgb = true } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; paint(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); } return t;
}
/** speckled surface (stone, soil, asphalt, plaster) */
export const grainTex = (base, dark, light, rep, n = 2600) => canvasTex(256, 256, (g) => { g.fillStyle = base; g.fillRect(0, 0, 256, 256); for (let i = 0; i < n; i++) { g.globalAlpha = Math.random() * .3; g.fillStyle = Math.random() < .5 ? dark : light; const s = 1 + Math.random() * 3; g.fillRect(Math.random() * 256, Math.random() * 256, s, s); } }, { repeat: rep });
/** building front: rows of windows, some lit. Use as map (wall) and emissiveMap (lit) */
export const windowTex = (lit = .4, rep = [2, 5]) => canvasTex(256, 256, (g) => { g.fillStyle = '#000'; g.fillRect(0, 0, 256, 256); for (let y = 0; y < 8; y++) for (let x = 0; x < 6; x++) { const on = Math.random() < lit, v = on ? 150 + Math.random() * 105 | 0 : 16; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x * 42 + 9, y * 32 + 7, 26, 18); } }, { repeat: rep });
export const plankTex = (cols, rep, n = 8) => canvasTex(512, 512, (g) => { const w = 512 / n; for (let i = 0; i < n; i++) { g.fillStyle = cols[i % cols.length]; g.fillRect(i * w, 0, w, 512); for (let k = 0; k < 26; k++) { g.strokeStyle = `rgba(30,14,4,${Math.random() * .13})`; g.lineWidth = 1 + Math.random() * 2; const x = i * w + Math.random() * w; g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + 8, 170, x - 8, 340, x + 3, 512); g.stroke(); } g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(i * w, 0, 2, 512); const y = (i * 197) % 512; g.fillRect(i * w, y, w, 2); } }, { repeat: rep });

/** rippling water: call .tick(dt) */
export function water(size, color = 0x0d4a78, rep = 60, o = {}) {
  const n = canvasTex(256, 256, (g) => { // tiling waves turned into a normal map
    const H = new Float32Array(65536), W = Array.from({ length: 14 }, () => [Math.round(rand(-7, 7)), Math.round(rand(-7, 7)), rand(0, 6.28), rand(.3, 1)]);
    for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) { let h = 0; for (const [a, b, p, k] of W) h += Math.sin((a * x + b * y) / 256 * 6.283 + p) * k; H[y * 256 + x] = h; }
    const im = g.createImageData(256, 256); for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) { const i = y * 256 + x, dx = H[y * 256 + (x + 1) % 256] - H[i], dy = H[((y + 1) % 256) * 256 + x] - H[i]; im.data.set([128 - dx * 170, 128 - dy * 170, 255, 255], i * 4); } g.putImageData(im, 0, 0);
  }, { repeat: [rep, rep], srgb: false });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshStandardMaterial({ color, roughness: .1, metalness: .35, envMapIntensity: 1.5, normalMap: n, normalScale: new THREE.Vector2(.5, .5), ...o }));
  m.rotation.x = -Math.PI / 2; still(m); m.tick = (dt) => { n.offset.x += dt * .02; n.offset.y += dt * .034; }; return m;
}
/** one soft cloud picture, for a single sprite per cloud */
let cloudT = null; export const cloudTex = () => cloudT || (cloudT = canvasTex(256, 128, (g) => { for (let i = 0; i < 46; i++) { const x = 128 + (Math.random() - .5) * 170, y = 78 - Math.random() * 40 * (1 - Math.abs(x - 128) / 130), r = 14 + Math.random() * 26, q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, 'rgba(255,255,255,.34)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 256, 128); } }));
/** falling weather around the camera: rain, snow, petals or drifting dust */
export function weather(st, kind, n = 500, box = 40) {
  const K = { rain: [0x9fb8d8, .1, -26, .5], snow: [0xffffff, .16, -2.4, .9], petals: [0xffb7c9, .2, -1.6, .95], dust: [0xffd9a0, .09, .15, .5], embers: [0xff9a4a, .12, 1.4, .9] }[kind], a = new Float32Array(n * 3);
  for (let i = 0; i < n * 3; i++) a[i] = rand(-box / 2, box / 2);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3));
  const pts = still(new THREE.Points(g, new THREE.PointsMaterial({ color: K[0], size: K[1], map: glowTexture(), transparent: true, opacity: K[3], depthWrite: false }))); pts.frustumCulled = false; st.scene.add(pts); let t = 0;
  pts.tick = (dt) => { t += dt; const c = st.camera.position; for (let i = 0; i < n; i++) { const k = i * 3; a[k + 1] += K[2] * dt * (.7 + (i % 7) * .08); if (kind !== 'rain') a[k] += Math.sin(t + i) * dt * .6; for (let j = 0; j < 3; j++) { const m = j === 0 ? c.x : j === 1 ? c.y : c.z; if (a[k + j] < m - box / 2) a[k + j] += box; else if (a[k + j] > m + box / 2) a[k + j] -= box; } } g.attributes.position.needsUpdate = true; };
  return pts;
}
export function stars(st, n = 700, r = 300) { const a = []; for (let i = 0; i < n; i++) { const t = rand(0, 6.283), e = rand(.02, 1.45); a.push(Math.cos(t) * r * Math.cos(e), Math.sin(e) * r, Math.sin(t) * r * Math.cos(e)); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(a, 3)); const p = still(new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, fog: false, transparent: true, opacity: .8 }))); st.scene.add(p); return p; }

/** spectators: one draw call, they bounce when you call cheer(k) */
export function crowd(st, seats) {
  const g = new THREE.CapsuleGeometry(.24, .5, 3, 8), h = new THREE.SphereGeometry(.17, 8, 6), a = new THREE.InstancedMesh(g, mat(0xffffff, .85), seats.length), b = new THREE.InstancedMesh(h, mat(0xffffff, .7), seats.length), m = new THREE.Matrix4(), c = new THREE.Color();
  const skins = [0xc98e62, 0x9b6a43, 0xe0ac7e, 0x7a4e30], cl = [0x31435f, 0x7b2f35, 0x3d5c49, 0xb08a4a, 0x50545f, 0x8d97a8, 0x24324a];
  seats.forEach((s, i) => { a.setColorAt(i, c.set(cl[i * 7 % cl.length]).multiplyScalar(rand(.22, .5))); b.setColorAt(i, c.set(skins[i * 5 % 4]).multiplyScalar(rand(.3, .55))); }); let k = 0, t = 0;
  const grp = new THREE.Group(); grp.add(a, b); still(grp); a.frustumCulled = b.frustumCulled = false; st.scene.add(grp);
  grp.cheer = (v = 1) => { k = Math.max(k, v); };
  grp.tick = (dt) => { t += dt; k = Math.max(0, k - dt * .35); if (grp._still && k <= 0) return; grp._still = k <= 0; seats.forEach((s, i) => { const y = s.y + Math.abs(Math.sin(t * 7 + i * 1.7)) * k * .3; m.makeTranslation(s.x, y + .45, s.z); a.setMatrixAt(i, m); m.makeTranslation(s.x, y + 1.03, s.z); b.setMatrixAt(i, m); }); a.instanceMatrix.needsUpdate = b.instanceMatrix.needsUpdate = true; };
  grp.tick(0); return grp;
}

/** split screen frame: thin lines between views, and in each view a name tag, a status line and a short message */
export function views(ctx, ps) {
  const n = ps.length, nx = n < 3 ? n : n > 4 ? 3 : 2, ny = n < 3 ? 1 : 2, box = document.createElement('div'); box.className = 'views'; ctx.hud.el.prepend(box);
  for (let i = 1; i < nx; i++) { const l = document.createElement('i'); l.style.cssText = `left:${i / nx * 100}%;top:0;bottom:0;width:4px;margin-left:-2px`; box.append(l); } if (ny > 1) { const l = document.createElement('i'); l.style.cssText = 'top:50%;left:0;right:0;height:4px;margin-top:-2px'; box.append(l); }
  const V2 = ps.map((p, i) => { const d = document.createElement('div'); d.className = 'view'; d.style.cssText = `left:${(i % nx) / nx * 100}%;top:${Math.floor(i / nx) / ny * 100}%;width:${100 / nx}%;height:${100 / ny}%;--c:${p.color.hex}`; d.innerHTML = '<b></b><span></span><em></em>'; d.children[0].textContent = p.name; if (n === 1) d.children[0].style.display = 'none'; box.append(d); return d; }); let tm = [];
  return { box, nx, ny, text(i, t) { if (V2[i].children[1].textContent !== t) V2[i].children[1].textContent = t; }, say(i, t, tone = '') { const e = V2[i].children[2]; e.textContent = t; e.className = tone; void e.offsetWidth; e.classList.add('go'); clearTimeout(tm[i]); tm[i] = setTimeout(() => { e.textContent = ''; }, 1100); }, /** view centre in 0..1 */ at(i, x = .5, y = .5) { return [((i % nx) + x) / nx, (Math.floor(i / nx) + y) / ny]; } };
}

/** a glowing ribbon that follows two points (blade edge, wing tip, ball) */
export function ribbon(scene, color, N = 14, opacity = .8) {
  const g = new THREE.BufferGeometry(), pos = new Float32Array(N * 6), col = new Float32Array(N * 6), idx = [], c = new THREE.Color(color), h = [];
  for (let k = 0; k < N - 1; k++) { const a = k * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  g.setIndex(idx); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const m = still(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false }))); m.frustumCulled = false; scene.add(m);
  m.push = (a, b, k = 1) => { h.unshift([a.x, a.y, a.z, b.x, b.y, b.z]); if (h.length > N) h.pop(); for (let i = 0; i < N; i++) { const q = h[Math.min(i, h.length - 1)], f = (1 - i / N) * k; pos.set(q, i * 6); col.set([c.r * f * .3, c.g * f * .3, c.b * f * .3, c.r * f, c.g * f, c.b * f], i * 6); } g.attributes.position.needsUpdate = g.attributes.color.needsUpdate = true; };
  m.clear = () => { h.length = 0; }; return m;
}

/* ---------------------------------------------------------------- people */
/* A jointed athlete in a fitted suit and helmet: hips, spine, neck, shoulders, elbows, hips and knees all bend, so
   running, boxing and celebrating look like a body moving. Pose it with run(), box(), cheer(), or set joints. */
export function person(p, { hex = null, robot = false } = {}) {
  const g = new THREE.Group(), suit = p ? finish(p, { roughness: Math.min(.55, styleOf(p).rough + .2) }) : mat(hex || 0x9aa4b8, robot ? .28 : .5, robot ? .9 : .1), dark = mat(robot ? 0x2a2f3a : 0x15181f, .6, robot ? .7 : .1), skin = robot ? mat(0x596273, .3, .9) : mat(0x1b1f28, .7);
  const trim = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: p ? glowOf(p) : new THREE.Color(hex || 0xff5a4e), emissiveIntensity: 1.1, roughness: .4 });
  const limb = (r1, r2, L, m, par) => mesh(new THREE.CapsuleGeometry(1, 1, 5, 12), m, 0, -L / 2, 0, par).scale.set((r1 + r2) / 2, L / 3 * 1.05, (r1 + r2) / 2) && par;
  const J = (x, y, z, par) => { const o = new THREE.Group(); o.position.set(x, y, z); par.add(o); return o; };
  const hips = J(0, .98, 0, g); mesh(new THREE.SphereGeometry(.17, 16, 12), dark, 0, 0, 0, hips).scale.set(1.02, .8, .82);
  const spine = J(0, .07, 0, hips);
  const torso = new THREE.LatheGeometry([[.02, 0], [.135, .01], [.14, .1], [.165, .26], [.19, .38], [.17, .47], [.07, .53], [.02, .54]].map(([a, b]) => new THREE.Vector2(a, b)), 18); mesh(torso, suit, 0, 0, 0, spine).scale.z = .7;
  mesh(new THREE.BoxGeometry(.025, .3, .012), trim, 0, .27, -.132, spine); mesh(new THREE.BoxGeometry(.025, .3, .012), trim, 0, .27, .132, spine);
  const neck = J(0, .53, 0, spine); mesh(new THREE.CylinderGeometry(.05, .06, .1, 10), skin, 0, .03, 0, neck);
  const head = J(0, .16, 0, neck); mesh(new THREE.SphereGeometry(.125, 20, 16), suit, 0, .03, 0, head).scale.set(.9, 1.12, 1); mesh(new THREE.SphereGeometry(.118, 20, 12, 0, 6.3, .95, .95), mat(0x05070c, .08, .6, { envMapIntensity: 2 }), 0, .035, -.022, head).scale.set(.92, 1.05, 1.04);
  mesh(new THREE.BoxGeometry(.13, .012, .01), trim, 0, .045, -.143, head);
  const arm = (s) => { const sh = J(s * .2, .43, 0, spine); mesh(new THREE.SphereGeometry(.075, 12, 10), suit, 0, 0, 0, sh); limb(.058, .048, .29, suit, sh); const el = J(0, -.29, 0, sh); limb(.048, .036, .26, dark, el); const ha = J(0, -.28, 0, el); mesh(new THREE.SphereGeometry(.05, 10, 8), robot ? dark : skin, 0, 0, 0, ha).scale.set(.8, 1.1, 1); return { sh, el, ha }; };
  const leg = (s) => { const hi = J(s * .095, -.05, 0, hips); limb(.088, .066, .43, dark, hi); const kn = J(0, -.43, 0, hi); limb(.062, .044, .42, suit, kn); const ft = J(0, -.43, 0, kn); const shoe = mesh(new THREE.CapsuleGeometry(.05, .16, 4, 10), dark, 0, -.02, -.055, ft); shoe.rotation.x = Math.PI / 2; mesh(new THREE.BoxGeometry(.09, .018, .25), trim, 0, -.066, -.055, ft); return { hi, kn, ft }; };
  const L = { arm: arm(-1), leg: leg(-1) }, R = { arm: arm(1), leg: leg(1) };
  const P = { g, hips, spine, neck, head, L, R, suit, trim, dark };
  const to = (o, x, y = 0, z = 0, k = 1) => { o.rotation.x += (x - o.rotation.x) * k; o.rotation.y += (y - o.rotation.y) * k; o.rotation.z += (z - o.rotation.z) * k; };
  P.to = to;
  P.run = (ph, k = 1, lean = .22) => { for (const [S, o] of [[L, 0], [R, Math.PI]]) { const a = Math.sin(ph + o), b = Math.cos(ph + o); to(S.leg.hi, .25 * k + a * .95 * k); to(S.leg.kn, -(.35 + Math.max(0, b) * 1.45) * k); to(S.leg.ft, -.1 + Math.max(0, -b) * .35 * k); to(S.arm.sh, -a * .85 * k, 0, 0); to(S.arm.el, 1.55); } to(spine, -lean, Math.sin(ph) * .13 * k); hips.position.y = .95 + Math.abs(Math.cos(ph)) * .055 * k; to(head, lean * .8, -Math.sin(ph) * .1 * k); };
  P.jump = (k) => { to(L.leg.hi, 1.25, 0, 0, k); to(L.leg.kn, -1.5, 0, 0, k); to(R.leg.hi, -.2, 0, 0, k); to(R.leg.kn, -.8, 0, 0, k); to(L.arm.sh, 1.6, 0, 0, k); to(R.arm.sh, -.9, 0, 0, k); to(spine, -.25, 0, 0, k); };
  P.slide = (k) => { to(L.leg.hi, 1.45, 0, 0, k); to(L.leg.kn, -.1, 0, 0, k); to(R.leg.hi, .9, 0, 0, k); to(R.leg.kn, -2.0, 0, 0, k); to(spine, .85, 0, 0, k); to(head, -.7, 0, 0, k); to(L.arm.sh, -.9, 0, 0, k); to(R.arm.sh, -.5, 0, -.5, k); hips.position.y += (.3 - hips.position.y) * k; };
  P.cheer = (t, k = 1) => { const b = Math.abs(Math.sin(t * 5)); hips.position.y = .98 + b * .2 * k; for (const [S, s] of [[L, -1], [R, 1]]) { to(S.arm.sh, 2.75 + Math.sin(t * 10 + s) * .15, 0, s * .35); to(S.arm.el, .35); to(S.leg.hi, .25 * (1 - b)); to(S.leg.kn, -.5 * (1 - b)); to(S.leg.ft, .1); } to(spine, .05, Math.sin(t * 2.5) * .2); to(head, .1); };
  P.stand = (t) => { hips.position.y = .98; for (const [S, s] of [[L, -1], [R, 1]]) { to(S.arm.sh, .05 + Math.sin(t * 1.6) * .03, 0, s * .16); to(S.arm.el, .3); to(S.leg.hi, .02, 0, s * .06); to(S.leg.kn, -.05); to(S.leg.ft, 0); } to(spine, -.02 + Math.sin(t * 1.6) * .015); to(head, 0); };
  P.clap = (t) => { P.stand(t); const c = Math.abs(Math.sin(t * 9)) * .3; for (const [S, s] of [[L, -1], [R, 1]]) { to(S.arm.sh, .9, -s * (.25 + c * .4), 0); to(S.arm.el, 1.3, 0, -s * .5); } };
  /** boxing stance: guard 0..1, and how far each fist is extended */
  P.box = (t, { guard = 1, l = 0, r = 0, hook = 0, upper = 0, lean = 0, duck = 0 } = {}) => {
    hips.position.y = .93 + Math.sin(t * 4) * .012 - duck * .3; to(L.leg.hi, .35 + duck * .7, .3, -.1); to(L.leg.kn, -.55 - duck * 1.1); to(R.leg.hi, -.12 + duck * .7, -.5, .12); to(R.leg.kn, -.4 - duck * 1.1); to(L.leg.ft, .2 + duck * .4); to(R.leg.ft, .3 + duck * .4);
    to(spine, -.16 - (l + r) * .1, .35 + l * -.55 + r * .75 + hook * .7, lean * .45); to(head, .1, -.35 + l * .5 - r * .6, -lean * .3);
    const A = (S, e, s) => { const o = 1 - guard, h = Math.abs(hook) * e, u = upper * e; to(S.arm.sh, .75 + e * .78 - o * .55 - u * .4, s * (.25 - e * .25), s * (.12 + h * 1.15 + o * .35)); to(S.arm.el, 2.25 - e * 2.15 - o * 1.5 + h * 1.25 + u * 1.5); }; A(L, l, -1); A(R, r, 1);
  };
  return P;
}
export function gloves(P, m) { for (const S of [P.L, P.R]) { const a = mesh(new THREE.SphereGeometry(.1, 16, 12), m, 0, -.04, 0, S.arm.ha); a.scale.set(.95, 1.15, 1.1); mesh(new THREE.SphereGeometry(.045, 10, 8), m, 0, .0, -.085, S.arm.ha); mesh(new THREE.CylinderGeometry(.055, .06, .09, 12), mat(0xf0ede6, .8), 0, .09, 0, S.arm.ha); } }

/* ---------------------------------------------------------------- 3D or classic */
/** Draws a small heavy scene for a moment and times it. Returns ms per frame at full size (once per TV, kept). */
export async function speedTest() {
  const old = store.get('gfx.ms', null); if (old != null) return old;
  let r = null; try {
    r = new THREE.WebGLRenderer({ antialias: true }); r.setSize(1280, 720, false); const s = new THREE.Scene(), c = new THREE.PerspectiveCamera(50, 16 / 9, .1, 100); c.position.z = 9; s.add(new THREE.HemisphereLight(0xffffff, 0x222222, 1)); const l = new THREE.DirectionalLight(0xffffff, 2); l.position.set(3, 5, 4); s.add(l);
    const g = new THREE.SphereGeometry(.7, 24, 16), m = new THREE.MeshPhysicalMaterial({ color: 0x8899aa, roughness: .3, metalness: .4, clearcoat: 1 }); for (let i = 0; i < 90; i++) { const o = new THREE.Mesh(g, m); o.position.set(rand(-6, 6), rand(-3.4, 3.4), rand(-6, 2)); s.add(o); }
    const gl = r.getContext(), px = new Uint8Array(4), go = () => { r.render(s, c); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); }; go(); go(); await new Promise((f) => setTimeout(f, 60)); const t = performance.now(); let n = 0; while (n < 24 && performance.now() - t < 900) { go(); n++; }
    const ms = clamp((performance.now() - t) / n * 1.6, .5, 999); g.dispose(); m.dispose(); store.set('gfx.ms', +ms.toFixed(1)); return ms;
  } catch (e) { return 999; } finally { if (r) { r.dispose(); r.forceContextLoss && r.forceContextLoss(); } }
}
export async function wantClassic() { const g = store.get('gfx', 'auto'); return g === 'classic' || (g !== '3d' && await speedTest() > 34); }

/** an out-of-focus backdrop, like a photo taken with a fast lens: paint(g,w,h) is drawn sharp, then blurred.
    lights: [[x,y,r,color,alpha]] are drawn after the blur as lens discs. Follows the camera's frustum at depth z. */
export function backdrop(st, paint, { z = -30, blur = 14, lights = [], bright = 1, w = 1280, h = 720 } = {}) {
  const a = document.createElement('canvas'); a.width = w; a.height = h; paint(a.getContext('2d'), w, h);
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.filter = `blur(${blur}px)`; g.drawImage(a, -blur * 2, -blur * 2, w + blur * 4, h + blur * 4); g.filter = 'none'; g.globalCompositeOperation = 'lighter';
  for (const [x, y, r, col, al] of lights) { const q = g.createRadialGradient(x, y, r * .1, x, y, r); q.addColorStop(0, col); q.addColorStop(.82, col); q.addColorStop(.93, col); q.addColorStop(1, 'rgba(0,0,0,0)'); g.globalAlpha = al; g.fillStyle = q; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.globalAlpha = al * .5; g.lineWidth = 1.5; g.strokeStyle = col; g.beginPath(); g.arc(x, y, r * .95, 0, 7); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const cam = st.camera, d = Math.abs(cam.position.z - z) * 1.02, H = 2 * d * Math.tan(cam.fov * Math.PI / 360) * 1.16, m = new THREE.Mesh(new THREE.PlaneGeometry(H * 16 / 9, H), new THREE.MeshBasicMaterial({ map: t, fog: false, toneMapped: false, color: new THREE.Color(bright, bright, bright) })); m.position.set(cam.position.x, cam.position.y, z); m.renderOrder = -5; m.userData.still = true; st.scene.add(m); return m;
}

/** a sword streak: tapered, hot white in the middle. push(point, half width, brightness) every frame */
export function streak(scene, color, N = 16) {
  const g = new THREE.BufferGeometry(), pos = new Float32Array(N * 9), col = new Float32Array(N * 12), idx = [], c = new THREE.Color(color), h = [];
  for (let k = 0; k < N - 1; k++) { const a = k * 3; idx.push(a, a + 1, a + 3, a + 1, a + 4, a + 3, a + 1, a + 2, a + 4, a + 2, a + 5, a + 4); }
  g.setIndex(idx); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 4));
  const m = still(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, side: THREE.DoubleSide, depthWrite: false, toneMapped: false }))); m.frustumCulled = false; scene.add(m); let w0 = 0;
  m.push = (p, w, k = 1) => { w0 += (w - w0) * .45; h.unshift([p.x, p.y, p.z, w0, k]); if (h.length > N) h.pop();
    for (let i = 0; i < N; i++) { const j = Math.min(i, h.length - 1), q = h[j], a = h[Math.max(0, j - 1)], b = h[Math.min(h.length - 1, j + 1)]; let dx = a[0] - b[0], dy = a[1] - b[1]; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l; const f = 1 - i / (N - 1), W = q[3] * Math.pow(f, .8) * Math.min(1, .35 + i * .3), e = f * q[4]; pos.set([q[0] - dy * W, q[1] + dx * W, q[2], q[0], q[1], q[2], q[0] + dy * W, q[1] - dx * W, q[2]], i * 9); col.set([c.r, c.g, c.b, e * .5, .35 + c.r * .65, .35 + c.g * .65, .35 + c.b * .65, e, c.r, c.g, c.b, e * .5], i * 12); }
    g.attributes.position.needsUpdate = g.attributes.color.needsUpdate = true; };
  m.clear = () => { h.length = 0; }; return m;
}

/** real ground with hills: height(x,z) in metres, tint(h, slope, x, z) → [r,g,b] 0..1 */
export function terrain(w, d, nx, nz, height, tint, { rough = .95 } = {}) {
  const g = new THREE.PlaneGeometry(w, d, nx, nz); g.rotateX(-Math.PI / 2); const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, height(p.getX(i), p.getZ(i))); g.computeVertexNormals();
  const n = g.attributes.normal, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) c.set(tint(p.getY(i), 1 - n.getY(i), p.getX(i), p.getZ(i)), i * 3); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: rough })); m.userData.still = true; return m;
}
const vh = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
/** smooth noise 0..1, and a few octaves of it */
export const noise = (x, y) => { const X = Math.floor(x), Y = Math.floor(y), f = x - X, g = y - Y, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return (vh(X, Y) * (1 - u) + vh(X + 1, Y) * u) * (1 - v) + (vh(X, Y + 1) * (1 - u) + vh(X + 1, Y + 1) * u) * v; };
export const fbm = (x, y, n = 4, ridge = false) => { let a = .5, s = 0, k = 0; for (let i = 0; i < n; i++) { const v = noise(x, y); s += a * (ridge ? 1 - Math.abs(v * 2 - 1) : v); k += a; a *= .5; x = x * 2.03 + 11; y = y * 2.03 + 7; } return s / k; };
/** a painted tree on a clear sheet: 'pine' or 'leaf'. Thousands of dabs, dark inside, sunlit on top */
export const treeTex = (kind, cols) => canvasTex(256, 384, (g) => {
  g.clearRect(0, 0, 256, 384); const R = Math.random; g.fillStyle = '#3a2a1e'; g.beginPath(); g.moveTo(119, 384); g.lineTo(124, 120); g.lineTo(132, 120); g.lineTo(138, 384); g.fill();
  const dab = (x, y, s, k) => { g.fillStyle = cols[Math.min(cols.length - 1, Math.max(0, Math.floor(k * cols.length)))]; g.beginPath(); g.ellipse(x, y, s, s * .55, R() * 3, 0, 7); g.fill(); };
  if (kind === 'pine') for (let y = 340; y > 8; y -= 3) { const f = (y - 4) / 340, tier = 1 - ((y / 30) % 1) * .42, w = 112 * Math.pow(f, .85) * tier + 3; for (let i = 0; i < 6 + w * .34; i++) { const x = (R() * 2 - 1) * w; dab(128 + x, y + Math.abs(x) * .22 + R() * 5, 2 + R() * 4.5, .15 + R() * .45 + (x > 0 ? .22 : 0) - (tier < .75 ? .12 : 0)); } }
  else { const L = Array.from({ length: 15 }, () => { const a = R() * 6.28, r = Math.sqrt(R()); return [128 + Math.cos(a) * r * 74, 132 + Math.sin(a) * r * 78, 30 + R() * 20]; }).sort((a, b) => b[1] - a[1]); g.strokeStyle = '#3a2a1e'; g.lineWidth = 6; for (const [x, y] of L) { g.beginPath(); g.moveTo(128, 260); g.lineTo(x, y); g.stroke(); } for (const [x, y, r] of L) for (let i = 0; i < 260; i++) { const a = R() * 6.28, d = Math.sqrt(R()) * r, dx = Math.cos(a) * d, dy = Math.sin(a) * d; dab(x + dx, y + dy, 2.5 + R() * 4, .42 + (dx - dy) / r * .3 + (R() - .5) * .3); } }
});
/** many trees in one draw: list of [x, y, z, height]. Two crossed sheets each, lit from above */
export function forest(scene, list, kind, cols) {
  const a = new THREE.PlaneGeometry(.68, 1), b = a.clone().rotateY(Math.PI / 2), g = new THREE.BufferGeometry(); for (const k of ['position', 'uv']) { const A = a.attributes[k], B = b.attributes[k], o = new Float32Array(A.array.length * 2); o.set(A.array); o.set(B.array, A.array.length); g.setAttribute(k, new THREE.BufferAttribute(o, A.itemSize)); } const n = new Float32Array(24); for (let i = 0; i < 8; i++) n.set([.25, .9, .35], i * 3); g.setAttribute('normal', new THREE.BufferAttribute(n, 3)); g.setIndex([...a.index.array, ...[...b.index.array].map((i) => i + 4)]); g.translate(0, .49, 0);
  const t = treeTex(kind, cols), mt = new THREE.MeshLambertMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: .3, alphaTest: .45, side: THREE.DoubleSide }); mt.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize( vNormal ); vec3 nonPerturbedNormal = normal;'); }; // both sides of a leaf sheet catch the same light
  const m = new THREE.InstancedMesh(g, mt, list.length), M = new THREE.Matrix4(), q = new THREE.Quaternion(), c = new THREE.Color(); list.forEach(([x, y, z, h], i) => { M.compose(V(x, y, z), q.setFromAxisAngle(V(0, 1, 0), i * 1.7), V(h * (.85 + (i % 5) * .07), h, h * (.85 + (i % 5) * .07))); m.setMatrixAt(i, M); m.setColorAt(i, c.setScalar(.72 + (i * 7 % 10) * .045)); }); m.frustumCulled = false; m.userData.still = true; scene.add(m); return m;
}
export const PINE = ['#0d1f12', '#15301a', '#1f4224', '#2c5630', '#40703e', '#5c8a4e'], LEAF = ['#16280f', '#233d17', '#355521', '#4b702c', '#698f3c', '#93b257'];
/** a ring of mountains round the middle of the world. tint as in terrain() */
export function mountains(scene, { cx = 0, cz = 0, r = 300, size = 1500, h = 120, tint, gap = 0 }) {
  const m = terrain(size, size, 120, 120, (x, z) => { const d = clamp((Math.hypot(x, z) - r) / 230, 0, 1), k = fbm(x * .0062 + 9, z * .0062 + 4, 5, true), v = gap ? clamp((Math.abs(x) - gap) / 160, 0, 1) : 1; return -6 + Math.pow(d, 1.1) * v * h * (Math.pow(k, 2.2) * 1.5 + .1); }, tint); m.position.set(cx, 0, cz); m.castShadow = m.receiveShadow = false; scene.add(m); return m;
}
