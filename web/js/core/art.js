/* Authored artwork shared by the TV and the phone: player marks, the starburst rosette,
   the fuse spark and one two-ink badge per game (64x64, black keyline + spot inks + label paper). */

const INK = '#111111', PAPER = '#f4e9d4', BLUE = '#1c2fa8', PINK = '#e4007c', GOLD = '#ffb000', GREEN = '#12a150', RED = '#e8341c';

/** SVG path data for a player's mark, centred on (cx,cy) with radius r. Also usable with new Path2D(). */
export function shapePath(shape, cx = 0, cy = 0, r = 1) {
  const P = (pts) => 'M' + pts.map(([x, y]) => `${(cx + x * r).toFixed(2)} ${(cy + y * r).toFixed(2)}`).join(' L') + ' Z';
  const poly = (n, rot = -Math.PI / 2, k = 1) => P(Array.from({ length: n }, (_, i) => { const a = rot + i * 2 * Math.PI / n; return [Math.cos(a) * k, Math.sin(a) * k]; }));
  switch (shape) {
    case 'triangle': return poly(3, -Math.PI / 2, 1.12);
    case 'square': return poly(4, Math.PI / 4, 1.05);
    case 'diamond': return poly(4, -Math.PI / 2, 1.12);
    case 'hexagon': return poly(6, 0, 1.02);
    case 'star': return P(Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + i * Math.PI / 5, k = i % 2 ? .48 : 1.15; return [Math.cos(a) * k, Math.sin(a) * k]; }));
    case 'plus': { const a = .36, b = 1; return P([[-a, -b], [a, -b], [a, -a], [b, -a], [b, a], [a, a], [a, b], [-a, b], [-a, a], [-b, a], [-b, -a], [-a, -a]]); }
    case 'bolt': return P([[.2, -1.1], [-.62, .12], [-.04, .12], [-.22, 1.1], [.66, -.18], [.06, -.18]]);
    default: { // circle as a path
      return `M${cx - r} ${cy} a${r} ${r} 0 1 0 ${2 * r} 0 a${r} ${r} 0 1 0 ${-2 * r} 0 Z`;
    }
  }
}

/** Small SVG of a player's mark in their ink with a black keyline. */
export function markSVG(color, size = 40, inner = '') {
  return `<svg viewBox="-1.5 -1.5 3 3" width="${size}" height="${size}" aria-hidden="true"><path d="${shapePath(color.shape, 0, 0, 1)}" fill="${color.hex}" stroke="${INK}" stroke-width=".22" stroke-linejoin="round"/>${inner}</svg>`;
}

export function starburstSVG(fill = PINK, center = GOLD, label = '', sub = '') {
  const pts = []; for (let i = 0; i < 24; i++) { const a = -Math.PI / 2 + i * Math.PI / 12, k = i % 2 ? 44 : 58; pts.push(`${(60 + Math.cos(a) * k).toFixed(1)},${(60 + Math.sin(a) * k).toFixed(1)}`); }
  return `<svg viewBox="0 0 120 120" aria-hidden="true"><polygon points="${pts.join(' ')}" fill="${fill}" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>` +
    `<circle cx="60" cy="60" r="29" fill="${center}" stroke="${INK}" stroke-width="4"/>` +
    (label ? `<text x="60" y="${sub ? 63 : 70}" text-anchor="middle" font-family="Yatra One" font-size="${sub ? 28 : 30}" fill="${INK}">${label}</text>` : '') +
    (sub ? `<text x="60" y="76" text-anchor="middle" font-family="Hind" font-weight="700" font-size="9" letter-spacing=".6" fill="${INK}">${sub}</text>` : '') + `</svg>`;
}

export const SPARK_SVG = `<svg viewBox="0 0 80 80" aria-hidden="true"><g stroke="${GOLD}" stroke-width="5" stroke-linecap="round"><path d="M40 4V22M40 58V76M4 40H22M58 40H76M14 14L27 27M53 53L66 66M66 14L53 27M27 53L14 66"/></g><g stroke="${PINK}" stroke-width="3" stroke-linecap="round"><path d="M40 12V20M40 60V68M12 40H20M60 40H68"/></g><circle cx="40" cy="40" r="10" fill="#fff4c6" stroke="${PINK}" stroke-width="3"/></svg>`;

/* ---- game badges ---- */
const B = {
  blade: `<path d="M12 53 L48 17" stroke="${INK}" stroke-width="10" stroke-linecap="round"/><path d="M15 50 L48 17" stroke="${BLUE}" stroke-width="4" stroke-linecap="round"/><path d="M48 17 L52 13" stroke="${PINK}" stroke-width="4" stroke-linecap="round"/><rect x="4" y="49" width="16" height="10" rx="2" transform="rotate(-45 12 54)" fill="${INK}"/><path d="M6 44 L20 58" stroke="${INK}" stroke-width="4" stroke-linecap="round"/><circle cx="54" cy="36" r="4" fill="${PINK}" stroke="${INK}" stroke-width="2.5"/><circle cx="30" cy="10" r="3" fill="${PINK}" stroke="${INK}" stroke-width="2"/>`,
  glide: `<ellipse cx="34" cy="34" rx="22" ry="24" fill="none" stroke="${INK}" stroke-width="5"/><ellipse cx="34" cy="34" rx="22" ry="24" fill="none" stroke="${GOLD}" stroke-width="2" stroke-dasharray="5 5"/><path d="M6 32 L58 22 L32 40 L27 54 L22 39 Z" fill="${GREEN}" stroke="${INK}" stroke-width="3.5" stroke-linejoin="round"/><path d="M32 40 L58 22" stroke="${INK}" stroke-width="2"/>`,
  wheel: `<circle cx="32" cy="32" r="24" fill="none" stroke="${INK}" stroke-width="8"/><circle cx="32" cy="32" r="24" fill="none" stroke="${RED}" stroke-width="3" stroke-dasharray="3 10"/><circle cx="32" cy="32" r="8" fill="${RED}" stroke="${INK}" stroke-width="3.5"/><path d="M9 29 H24 M40 29 H55 M32 40 V56" stroke="${INK}" stroke-width="6.5" stroke-linecap="round"/>`,
  wingshot: `<path d="M6 40 C 14 30 22 30 28 36 C 34 26 44 22 58 26 C 48 30 42 36 40 44 C 32 40 24 40 18 46 Z" fill="${GOLD}" stroke="${INK}" stroke-width="3.5" stroke-linejoin="round"/><circle cx="46" cy="18" r="9" fill="none" stroke="${INK}" stroke-width="3"/><path d="M46 4 V12 M46 24 V32 M32 18 H40 M52 18 H60" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>`,
  brawl: `<rect x="6" y="30" width="26" height="18" rx="7" fill="${BLUE}" stroke="${INK}" stroke-width="3.5"/><rect x="32" y="18" width="26" height="18" rx="7" fill="${RED}" stroke="${INK}" stroke-width="3.5" transform="rotate(-18 45 27)"/><path d="M30 30 L36 24" stroke="${GOLD}" stroke-width="4" stroke-linecap="round"/><path d="M4 56 H60" stroke="${INK}" stroke-width="4" stroke-dasharray="6 5"/>`,
  target: `<circle cx="32" cy="32" r="25" fill="${RED}" stroke="${INK}" stroke-width="4"/><circle cx="32" cy="32" r="16" fill="${PAPER}" stroke="${INK}" stroke-width="4"/><circle cx="32" cy="32" r="7" fill="${RED}" stroke="${INK}" stroke-width="3"/><path d="M32 1 V13 M32 51 V63 M1 32 H13 M51 32 H63" stroke="${INK}" stroke-width="4.5" stroke-linecap="round"/>`,
  sketch: `<path d="M7 48 C 16 26, 26 52, 34 33 S 48 22, 56 38" fill="none" stroke="${PINK}" stroke-width="5.5" stroke-linecap="round"/><path d="M41 8 L56 23 L30 49 L16 52 L19 38 Z" fill="${GOLD}" stroke="${INK}" stroke-width="3.5" stroke-linejoin="round"/><path d="M19 38 L30 49" stroke="${INK}" stroke-width="3"/><path d="M16 52 L19 45 L23 49 Z" fill="${INK}"/>`,
  spray: `<rect x="14" y="22" width="24" height="37" rx="4" fill="${GREEN}" stroke="${INK}" stroke-width="4"/><path d="M14 34 H38" stroke="${INK}" stroke-width="3"/><rect x="20" y="11" width="12" height="11" fill="${INK}"/><rect x="30" y="13" width="7" height="5" fill="${INK}"/><g fill="${PINK}" stroke="${INK}" stroke-width="1.2"><circle cx="45" cy="13" r="3.4"/><circle cx="54" cy="19" r="3.2"/><circle cx="51" cy="8" r="2.6"/><circle cx="59" cy="10" r="2.4"/><circle cx="57" cy="28" r="2.6"/><circle cx="47" cy="24" r="2.2"/></g>`,
  beat: `<rect x="11" y="13" width="35" height="35" rx="3" fill="${BLUE}" stroke="${INK}" stroke-width="4"/><path d="M28.5 21 V39 M20 31 L28.5 39.5 L37 31" stroke="${PAPER}" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M5 59 L59 5" stroke="${INK}" stroke-width="8" stroke-linecap="round"/><path d="M5 59 L59 5" stroke="${PINK}" stroke-width="3.5" stroke-linecap="round"/>`,
  slice: `<path d="M8 38 A 21 21 0 0 0 50 38 Z" fill="${RED}" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/><path d="M14 38 A 15 15 0 0 0 44 38" fill="${PAPER}"/><g fill="${INK}"><circle cx="22" cy="42" r="1.6"/><circle cx="29" cy="46" r="1.6"/><circle cx="36" cy="42" r="1.6"/></g><path d="M16 30 A 21 21 0 0 1 58 30 Z" fill="${GREEN}" stroke="${INK}" stroke-width="4" stroke-linejoin="round" transform="rotate(-16 37 30)"/><path d="M3 54 L61 12" stroke="${INK}" stroke-width="2.6" stroke-dasharray="4 4"/>`,
  runner: `<path d="M4 56 H60" stroke="${INK}" stroke-width="5" stroke-linecap="round"/><path d="M10 56 L18 46 M26 56 L34 46 M42 56 L50 46" stroke="${GOLD}" stroke-width="3"/><circle cx="34" cy="11" r="6.5" fill="${INK}"/><path d="M32 19 L26 34 L36 42 L33 52 M26 34 L16 46 M30 23 L42 29 L52 19" stroke="${INK}" stroke-width="5.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M52 19 L60 3" stroke="${PINK}" stroke-width="4.5" stroke-linecap="round"/>`,
  tennis: `<ellipse cx="25" cy="24" rx="16" ry="19" fill="${PAPER}" stroke="${INK}" stroke-width="5" transform="rotate(-32 25 24)"/><path d="M16 12 L34 36 M12 22 L28 42 M22 8 L38 30 M10 30 L34 16 M14 38 L38 24" stroke="${INK}" stroke-width="1.5" opacity=".55"/><path d="M35 40 L54 61" stroke="${INK}" stroke-width="8" stroke-linecap="round"/><circle cx="50" cy="15" r="8.5" fill="#c9de2b" stroke="${INK}" stroke-width="3.5"/><path d="M44 10 C 48 14 48 18 44 21" stroke="${INK}" stroke-width="1.6" fill="none"/>`,
  bowl: `<path d="M45 6 C 53 6 53 18 49 25 C 57 35 55 51 51 58 H 39 C 35 51 33 35 41 25 C 37 18 37 6 45 6 Z" fill="${PAPER}" stroke="${INK}" stroke-width="3.5"/><path d="M40.5 20 H49.5 M39.5 24 H50.5" stroke="${RED}" stroke-width="2.6"/><circle cx="21" cy="44" r="16" fill="${BLUE}" stroke="${INK}" stroke-width="4"/><circle cx="16" cy="39" r="2.8" fill="${INK}"/><circle cx="24" cy="37" r="2.8" fill="${INK}"/><circle cx="21" cy="45" r="2.8" fill="${INK}"/>`,
  punch: `<path d="M12 27 C 12 11 40 7 49 18 C 57 28 54 45 43 47 L 22 47 C 15 47 12 41 12 35 Z" fill="${RED}" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/><rect x="17" y="47" width="28" height="12" fill="${PAPER}" stroke="${INK}" stroke-width="4"/><path d="M12 31 C 19 33 26 31 28 24" stroke="${INK}" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M54 10 L60 4 M56 20 L63 19 M48 4 L50 -2" stroke="${GOLD}" stroke-width="3" stroke-linecap="round"/>`,
  darts: `<circle cx="28" cy="36" r="24" fill="${INK}"/><circle cx="28" cy="36" r="18.5" fill="${PAPER}"/><path d="M28 17.5 L28 54.5 M9.5 36 L46.5 36 M15 23 L41 49 M41 23 L15 49" stroke="${INK}" stroke-width="1.4"/><circle cx="28" cy="36" r="11" fill="${GREEN}" stroke="${INK}" stroke-width="2"/><circle cx="28" cy="36" r="4.5" fill="${RED}" stroke="${INK}" stroke-width="1.5"/><path d="M30 34 L55 9" stroke="${INK}" stroke-width="4" stroke-linecap="round"/><path d="M50 7 L61 3 L57 14 Z" fill="${PINK}" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/>`,
  runes: `<path d="M32 5 L39 25 L60 26 L43 38 L49 59 L32 47 L15 59 L21 38 L4 26 L25 25 Z" fill="none" stroke="${INK}" stroke-width="5.5" stroke-linejoin="round"/><path d="M32 5 L39 25 L60 26 L43 38 L49 59 L32 47 L15 59 L21 38 L4 26 L25 25 Z" fill="none" stroke="${PINK}" stroke-width="2" stroke-linejoin="round"/><circle cx="32" cy="34" r="7" fill="${GOLD}" stroke="${INK}" stroke-width="3"/>`,
  crew: `<path d="M32 3 L44 33 L57 44 L44 46 L40 56 H24 L20 46 L7 44 L20 33 Z" fill="${PAPER}" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/><circle cx="32" cy="25" r="6.5" fill="${BLUE}" stroke="${INK}" stroke-width="3"/><path d="M25 57 L32 64 L39 57 Z" fill="${RED}" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/><path d="M20 33 L44 33" stroke="${INK}" stroke-width="2.5"/>`,
  hockey: `<ellipse cx="32" cy="48" rx="23" ry="9.5" fill="${INK}"/><ellipse cx="32" cy="44" rx="23" ry="9.5" fill="${BLUE}" stroke="${INK}" stroke-width="3.5"/><path d="M21 20 a11 11 0 1 0 22 0 a11 11 0 1 0 -22 0" fill="${RED}" stroke="${INK}" stroke-width="4"/><circle cx="32" cy="20" r="4.5" fill="${PAPER}" stroke="${INK}" stroke-width="2.5"/><path d="M8 58 L56 58" stroke="${GOLD}" stroke-width="3" stroke-dasharray="4 4"/>`,
  moves: `<circle cx="32" cy="11" r="7" fill="${INK}"/><path d="M32 19 V39 M32 39 L21 58 M32 39 L43 58 M13 17 L32 27 L52 11" stroke="${INK}" stroke-width="5.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M57 7 L47 9 L53 17 Z" fill="${PINK}" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/><path d="M8 22 C 4 30 6 38 12 44" stroke="${GOLD}" stroke-width="3.5" fill="none" stroke-linecap="round"/>`,
  fit: `<rect x="4" y="23" width="9" height="18" rx="1.5" fill="${INK}"/><rect x="51" y="23" width="9" height="18" rx="1.5" fill="${INK}"/><rect x="13" y="16" width="9" height="32" rx="1.5" fill="${GREEN}" stroke="${INK}" stroke-width="3"/><rect x="42" y="16" width="9" height="32" rx="1.5" fill="${GREEN}" stroke="${INK}" stroke-width="3"/><rect x="22" y="28.5" width="20" height="7" fill="${INK}"/><path d="M26 8 L30 14 L34 4 L38 14" stroke="${PINK}" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`,
};
export function badgeSVG(id, size) { return `<svg viewBox="0 0 64 64"${size ? ` width="${size}" height="${size}"` : ''} aria-hidden="true">${B[id] || ''}</svg>`; }

/* ---- grip pictograms (160x120): how to hold the phone for a game ---- */
const SK = '#e9dcc1';
const phoneV = (x, y, w = 30, hgt = 58, r = 0) => `<g transform="rotate(${r} ${x + w / 2} ${y + hgt / 2})"><rect x="${x}" y="${y}" width="${w}" height="${hgt}" rx="6" fill="${PAPER}" stroke="${INK}" stroke-width="4"/><rect x="${x + 5}" y="${y + 7}" width="${w - 10}" height="${hgt - 16}" rx="2" fill="${BLUE}"/><circle cx="${x + w / 2}" cy="${y + 3.5}" r="1.6" fill="${INK}"/></g>`;
const arrow = (d, c = GOLD) => `<path d="${d}" fill="none" stroke="${INK}" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="${c}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>`;
const GRIP = {
  sword: `${arrow('M30 70 Q 28 30 58 16', PINK)}${arrow('M52 12 L59 16 L54 23', PINK)}${arrow('M130 70 Q 132 30 102 16', PINK)}${arrow('M108 12 L101 16 L106 23', PINK)}<path d="M80 6 V 34" stroke="${INK}" stroke-width="9" stroke-linecap="round"/><path d="M80 8 V 32" stroke="${GOLD}" stroke-width="4" stroke-linecap="round"/>${phoneV(65, 34)}<rect x="58" y="70" width="44" height="34" rx="14" fill="${SK}" stroke="${INK}" stroke-width="4"/><path d="M60 80 H100 M60 90 H100" stroke="${INK}" stroke-width="2.5"/>`,
  remote: `<rect x="112" y="22" width="44" height="30" rx="3" fill="${INK}"/><rect x="116" y="26" width="36" height="22" fill="${BLUE}"/><path d="M128 52 L126 60 M140 52 L142 60" stroke="${INK}" stroke-width="4"/><path d="M60 74 L130 38" stroke="${GOLD}" stroke-width="4" stroke-dasharray="6 7" stroke-linecap="round"/><circle cx="134" cy="37" r="6" fill="${PINK}" stroke="${INK}" stroke-width="3"/>${phoneV(22, 58, 24, 52, 62)}<rect x="10" y="86" width="40" height="26" rx="12" fill="${SK}" stroke="${INK}" stroke-width="4"/>`,
  wheel: `<g><rect x="40" y="44" width="80" height="40" rx="7" fill="${PAPER}" stroke="${INK}" stroke-width="4"/><rect x="48" y="50" width="64" height="28" rx="2" fill="${BLUE}"/></g><rect x="22" y="50" width="26" height="40" rx="11" fill="${SK}" stroke="${INK}" stroke-width="4"/><rect x="112" y="50" width="26" height="40" rx="11" fill="${SK}" stroke="${INK}" stroke-width="4"/>${arrow('M38 30 Q 80 4 122 30', PINK)}${arrow('M114 22 L122 30 L112 34', PINK)}${arrow('M46 36 L38 30 L42 21', PINK)}`,
  racket: `<path d="M24 92 Q 80 118 138 70" fill="none" stroke="${INK}" stroke-width="3" stroke-dasharray="5 6"/>${arrow('M128 62 L139 69 L130 80', PINK)}<circle cx="122" cy="34" r="10" fill="#c9de2b" stroke="${INK}" stroke-width="3.5"/>${phoneV(66, 10, 28, 54, -18)}<rect x="62" y="56" width="40" height="36" rx="14" fill="${SK}" stroke="${INK}" stroke-width="4"/><path d="M64 66 H100 M64 76 H100" stroke="${INK}" stroke-width="2.5"/>`,
  hand: `${phoneV(42, 30, 28, 52, 90)}<rect x="30" y="50" width="44" height="40" rx="15" fill="${SK}" stroke="${INK}" stroke-width="4"/><path d="M34 62 H70 M34 74 H70" stroke="${INK}" stroke-width="2.5"/>${arrow('M92 66 H 146', PINK)}${arrow('M136 56 L147 66 L136 76', PINK)}<path d="M98 50 H118 M100 82 H120" stroke="${GOLD}" stroke-width="4" stroke-linecap="round"/>`,
  body: `<circle cx="80" cy="18" r="12" fill="${SK}" stroke="${INK}" stroke-width="4"/><path d="M52 112 V 52 Q 52 36 80 36 Q 108 36 108 52 V 112" fill="${PINK}" stroke="${INK}" stroke-width="4"/>${phoneV(66, 52, 28, 46)}<rect x="56" y="78" width="48" height="22" rx="10" fill="${SK}" stroke="${INK}" stroke-width="4"/>${arrow('M136 40 V 90', GOLD)}${arrow('M128 48 L136 38 L144 48', GOLD)}${arrow('M128 82 L136 92 L144 82', GOLD)}`,
};
export function gripSVG(id) { return `<svg viewBox="0 0 160 120" aria-hidden="true">${GRIP[id] || GRIP.hand}</svg>`; }

/* Small UI icons (24x24, 2.5 stroke) */
const UI = {
  center: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="2.5" fill="currentColor"/><path d="M12 1v4M12 19v4M1 12h4M19 12h4"/>',
  pause: '<path d="M8 5v14M16 5v14"/>',
  play: '<path d="M7 4l13 8-13 8z" fill="currentColor"/>',
  back: '<path d="M15 5l-7 7 7 7"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  check: '<path d="M4 12l5 5L20 6"/>',
  sound: '<path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/><path d="M16 8c2 2 2 6 0 8M19 5c4 4 4 10 0 14"/>',
  mute: '<path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/><path d="M17 9l5 6M22 9l-5 6"/>',
  phone: '<rect x="6" y="2" width="12" height="20" rx="2.5"/><path d="M10 18h4"/>',
  tv: '<rect x="2" y="4" width="20" height="13" rx="1.5"/><path d="M8 21h8M12 17v4"/>',
  crown: '<path d="M3 18h18L19 7l-4.5 4L12 4 9.5 11 5 7z" fill="currentColor"/>',
  wifi: '<path d="M2 9c6-5 14-5 20 0M5 13c4-3.4 10-3.4 14 0M8.5 16.5c2-1.6 5-1.6 7 0"/><circle cx="12" cy="20" r="1.4" fill="currentColor"/>',
  restart: '<path d="M4 12a8 8 0 1 0 3-6.2"/><path d="M4 3v5h5"/>',
  grid: '<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/>',
  up: '<path d="M12 19V5M5 12l7-7 7 7"/>', down: '<path d="M12 5v14M5 12l7 7 7-7"/>', left: '<path d="M19 12H5M12 5l-7 7 7 7"/>', right: '<path d="M5 12h14M12 5l7 7-7 7"/>',
  undo: '<path d="M9 14L4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
  bolt: '<path d="M13 2L4 14h7l-1 8 9-12h-7z" fill="currentColor"/>',
  shield: '<path d="M12 2l8 3v6c0 5-3.5 9-8 11-4.5-2-8-6-8-11V5z"/>',
  gear: '<circle cx="12" cy="12" r="3.2"/><path d="M12 2.5v2.6M12 18.9v2.6M21.5 12h-2.6M5.1 12H2.5M18.7 5.3l-1.8 1.8M7.1 16.9l-1.8 1.8M18.7 18.7l-1.8-1.8M7.1 7.1L5.3 5.3"/><circle cx="12" cy="12" r="6.6"/>',
};
export function uiIcon(name, size = 24) { return `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${UI[name] || ''}</svg>`; }
