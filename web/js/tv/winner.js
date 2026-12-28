/* The winner scene behind the results: the players themselves on a lit podium, celebrating. */
import { Stage3D, THREE, glowSprite } from './stage3d.js';
import { person, mat, mesh, crowd, V, canvasTex } from './kit.js';
import { rand } from '../core/util.js';

export class Winner {
  /** list: players in finishing order (up to 8), team: true when the first `won` of them won together */
  constructor(root, list, { won = 1 } = {}) {
    this.st = new Stage3D(root, { fov: 34, bg: 0x070c24, fogNear: 22, fogFar: 60, hdr: 'night', shadows: 8 }); const st = this.st, s = st.scene; this.t = 0; this.alive = true;
    const floor = mesh(new THREE.CircleGeometry(16, 64), mat(0x141a30, .28, .6), 0, 0, 0, s); floor.rotation.x = -Math.PI / 2;
    const gold = new THREE.MeshStandardMaterial({ color: 0xf6c453, metalness: 1, roughness: .25, emissive: 0x5a3c00, emissiveIntensity: .5 });
    const spot = [[0, 1.15], [-1.75, .75], [1.75, .5], [-3.2, 0], [3.2, 0], [-4.4, 0], [4.4, 0], [5.6, 0]];
    this.men = list.slice(0, 8).map((p, i) => { const [x, y] = spot[i], a = person(p); if (y) { mesh(new THREE.CylinderGeometry(.78, .84, y, 48), mat(0x1d2542, .35, .5), x, y / 2, 0, s); const r = mesh(new THREE.TorusGeometry(.79, .03, 8, 48), i ? mat(0xcdd5e6, .2, 1) : gold, x, y, 0, s); r.rotation.x = Math.PI / 2;
      const n = mesh(new THREE.PlaneGeometry(.6, .6), new THREE.MeshBasicMaterial({ transparent: true, map: canvasTex(128, 128, (g) => { g.font = '600 120px Teko'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = i ? '#cdd5e6' : '#f6c453'; g.fillText(String(i + 1), 64, 74); }) }), x, y * .5, .86, s, false); void n; }
      a.g.position.set(x, y, y ? 0 : .9); a.g.rotation.y = Math.PI - x * .07; s.add(a.g); const gl = glowSprite(p.color.hex, 3.2, .3); gl.position.set(x, y + 1, -1); s.add(gl); return { a, y, i }; });
    this.won = won; const seats = []; for (let r = 0; r < 4; r++) for (let i = -14; i <= 14; i++) seats.push({ x: i * .8 + (r % 2) * .4 + rand(-.1, .1), y: r * .55, z: -6 - r * .9 }); this.crowd = crowd(st, seats);
    for (const x of [-5, 0, 5]) { const c = mesh(new THREE.ConeGeometry(1.7, 9, 32, 1, true), new THREE.MeshBasicMaterial({ color: 0xffe2a8, transparent: true, opacity: .05, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false }), x, 5, -2, s, false); c.userData.b = x; (this.beams = this.beams || []).push(c); }
    st.sun.position.set(3, 9, 7); this.last = performance.now(); this.boom = .4;
    const loop = (t) => { if (!this.alive) return; const dt = Math.min(.05, (t - this.last) / 1000); this.last = t; this.step(dt); requestAnimationFrame(loop); }; requestAnimationFrame(loop);
  }
  step(dt) {
    const st = this.st, t = this.t += dt; for (const m of this.men) { if (m.i < this.won) m.a.cheer(t + m.i * .13); else if (m.i < 3) m.a.clap(t + m.i); else m.a.clap(t * .9 + m.i * .7); }
    this.boom -= dt; if (this.boom <= 0 && t < 9) { this.boom = .7; this.crowd.cheer(1); st.particles.burst(V(rand(-3, 3), rand(3.2, 4.4), rand(-1.5, .5)), { n: 46, colors: [0xf6c453, 0xffffff, 0x4cc9ff, 0xff4d8d], speed: 4.5, life: 1.7, gravity: 3 }); }
    this.crowd.tick(dt); for (const b of this.beams) b.rotation.z = Math.sin(t * .6 + b.userData.b) * .25;
    const a = Math.sin(t * .18) * .22; st.camera.position.set(Math.sin(a) * 10.5, 2.5 + Math.max(0, 1.6 - t) * 1.2, Math.cos(a) * 10.5); st.camera.lookAt(0, 1.05, 0); st.render(dt);
  }
  destroy() { if (!this.alive) return; this.alive = false; this.st.dispose(); }
}
