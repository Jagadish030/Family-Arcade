/* The moves a player makes with the phone, as small moving pictures. The TV and the phones show the same ones,
   so what you see is exactly what to do. Motion lives in css/moves.css. */
const PH = '<g class="ph"><rect x="-13" y="-25" width="26" height="50" rx="5" class="b"/><rect x="-10" y="-20" width="20" height="38" rx="2" class="s"/><circle cx="0" cy="21.500" r="1.600" class="d"/></g>';
const WH = '<g class="ph"><rect x="-27" y="-13" width="54" height="26" rx="5" class="b"/><rect x="-21" y="-10" width="42" height="20" rx="2" class="s"/></g>';
const arrow = (d, tip) => `<path d="${d}" class="a"/><path d="${tip}" class="t"/>`;
const PIC = {
  aim: [PH, arrow('M20 62 Q50 78 80 62', 'M80 54 L88 60 L78 68Z')], lanes: [PH, arrow('M20 62 Q50 78 80 62', 'M80 54 L88 60 L78 68Z')],
  swing: [PH, arrow('M14 34 Q50 4 86 34', 'M80 26 L90 38 L76 38Z')], up: [PH, arrow('M80 66 L80 26', 'M72 28 L80 14 L88 28Z')], down: [PH, arrow('M80 20 L80 60', 'M72 58 L80 72 L88 58Z')],
  punch: [PH, arrow('M66 60 L84 32', 'M76 32 L90 22 L88 40Z')], hook: [PH, arrow('M16 58 Q18 18 60 18', 'M56 10 L70 18 L56 26Z')], throw: [PH, arrow('M76 18 Q92 34 80 62', 'M72 56 L76 72 L88 62Z')],
  shake: [PH, arrow('M14 30 L14 54 M86 30 L86 54', '')], wheel: [WH, arrow('M22 26 Q50 2 78 26', 'M72 18 L84 30 L68 30Z')], lean: [WH, arrow('M88 26 L88 56', 'M81 52 L88 66 L95 52Z')],
  bowl: [PH, arrow('M20 24 Q30 74 82 48', 'M76 40 L92 44 L82 56Z')], guard: [PH, arrow('M22 66 L22 30', 'M14 32 L22 18 L30 32Z')],
};
const BTN = (t) => `<svg viewBox="0 0 100 80" class="mv mv-btn" aria-hidden="true"><rect x="24" y="18" width="52" height="44" rx="12" class="k"/><text x="50" y="47" text-anchor="middle">${t}</text></svg>`;
export function movePic(m) { if (m[0] === '*') return BTN(m.slice(1)); const [a, b] = PIC[m] || PIC.aim; return `<svg viewBox="0 0 100 80" class="mv mv-${m}" aria-hidden="true">${b}<g transform="translate(50 40)">${a}</g></svg>`; }
/** does this phone event count as doing the move? */
export const MATCH = { swing: (e) => e.e === 'swing', up: (e) => e.e === 'flick' && e.dir === 'up', down: (e) => e.e === 'flick' && e.dir === 'down', punch: (e) => e.e === 'flick' && e.dir === 'fwd', hook: (e) => e.e === 'flick' && (e.dir === 'left' || e.dir === 'right'), throw: (e) => e.e === 'flick' && e.dir === 'fwd', shake: (e) => e.e === 'shake', bowl: (e) => e.e === 'swing' };
