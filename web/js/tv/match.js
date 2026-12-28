/* What surrounds a game: the Family Cup, teams and together, levels, today's challenge. No drawing here. */
import { store, shuffle } from '../core/util.js';
import { GAMES, daily } from '../core/catalog.js';
import { STYLES, levelOf, xpFor } from '../core/style.js';

export const CUP_POINTS = [10, 7, 5, 4, 3, 2, 1, 1];
export const ORD = (n) => n + (['th', 'st', 'nd', 'rd'][(n % 100 - 20) % 10] || ['th', 'st', 'nd', 'rd'][n % 100] || 'th');
export const TEAMS = [{ name: 'Blue team', hex: '#3fa9ff' }, { name: 'Orange team', hex: '#ff8a3a' }];

/* ---------- levels ---------- */
const key = (p) => p.name.toLowerCase();
export function prof(p) { const xp = (store.get('xp', {})[key(p)]) || 0, l = levelOf(xp); return { xp, lvl: l, a: xpFor(l), b: xpFor(l + 1) }; }
export function addXP(p, n) { const all = store.get('xp', {}), o = levelOf(all[key(p)] || 0); all[key(p)] = (all[key(p)] || 0) + n; store.set('xp', all); const l = levelOf(all[key(p)]); const u = STYLES.filter((s) => s.lvl > o && s.lvl <= l).pop(); return { xp: n, unlock: u ? u.name : '', lvl: l, up: l > o }; }

/* ---------- today's challenge ---------- */
export const dayDone = () => store.get('day', 0) === daily().key;
export function checkDay(g, md, ranking) { const d = daily(); if (g.id !== d.game || md.id !== d.mode || dayDone()) return []; const won = ranking.filter((r) => r.p && Number(r.goal ?? r.display ?? r.score) >= d.score).map((r) => r.p); if (won.length) store.set('day', d.key); return won; }

/* ---------- Family Cup ---------- */
/** n different games, mixed kinds, every one of which seats all players when it can */
export function makeCup(n, count) {
  const fits = GAMES.filter((g) => g.players[1] >= count), pool = shuffle(fits.length >= n ? fits : GAMES), out = [], cats = new Set();
  for (const g of pool) if (out.length < n && !cats.has(g.cat)) { out.push(g); cats.add(g.cat); }
  for (const g of pool) if (out.length < n && !out.includes(g)) out.push(g);
  return { list: shuffle(out), i: 0, pts: new Map(), n };
}
export function cupScore(cup, ranking) { const got = new Map(); let rank = 0, prev = null; ranking.forEach((r, i) => { if (prev == null || r.score !== prev) rank = i; prev = r.score; if (r.p) { const v = CUP_POINTS[Math.min(rank, 7)]; got.set(r.p, v); cup.pts.set(r.p, (cup.pts.get(r.p) || 0) + v); } }); return got; }
export const cupTable = (cup) => [...cup.pts].map(([p, v]) => ({ p, v })).sort((a, b) => b.v - a.v);

/* ---------- teams and together ---------- */
/** turns a normal ranking into a team result (average place points, so uneven teams are fair) */
export function teamResult(ranking, teamOf) {
  const pts = [[], []]; ranking.forEach((r, i) => { if (r.p) pts[teamOf(r.p)].push(CUP_POINTS[Math.min(i, 7)]); });
  const v = pts.map((a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0)); return { v, win: Math.abs(v[0] - v[1]) < .01 ? -1 : v[0] > v[1] ? 0 : 1 };
}
/** together: everyone's score added up against the family's own record for this game, mode and number of players */
export function togetherResult(g, md, ranking) {
  const total = Math.round(ranking.filter((r) => r.p).reduce((a, r) => a + Math.max(0, r.score), 0)), k = `${g.id}.${md.id}.${ranking.length}`, all = store.get('family', {}), old = all[k] || 0;
  if (total > old) { all[k] = total; store.set('family', all); } return { total, old, record: total > old, pct: old ? Math.round(total / old * 100) : 100 };
}
