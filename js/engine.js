// The rules of Feverfall. No graphics and no network in here: state goes in, state and a list of events come out.
import { CARDS, HEROES, LANDS, BOARDS, QUESTS, EVENTS, RULES as R } from './data.js';

const clone = o => JSON.parse(JSON.stringify(o));
const DIR = [[1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1]];

// ------------------------------------------------------------------ the board
const MAPS = {};
/** Fixed facts about a board of radius n: where each space is and who its neighbours are. */
export function map(n) {
  if (MAPS[n]) return MAPS[n]; const at = [], idx = {}; for (let r = -n; r <= n; r++) for (let q = -n; q <= n; q++) if (Math.abs(q + r) <= n) { idx[q + ',' + r] = at.length; at.push([q, r]); }
  const nb = at.map(([q, r]) => DIR.map(([a, b]) => idx[`${q + a},${r + b}`]).filter(i => i !== undefined)); return MAPS[n] = { at, nb, idx, dist: (a, b) => { const [q, r] = at[a], [x, y] = at[b]; return (Math.abs(q - x) + Math.abs(r - y) + Math.abs(q + r - x - y)) / 2; } };
}
/** The spaces next to this one that somebody could stand on. */
export const near = (g, i) => map(g.n).nb[i].filter(b => !g.tiles[b].peak);
/** A new land for every game: mountain ranges, hills and valleys. It mirrors itself so that every seat gets the same one. */
function terrain(k, n, rnd, flat) {
  const M = map(n), C = [0, 0], same = c => c, OPS = { 2: [same, ([q, r]) => [-q, -r]], 3: [same, ([q, r]) => [-q - r, q], ([q, r]) => [r, -q - r]], 4: [same, ([q, r]) => [-q, -r], ([q, r]) => [-q - r, r], ([q, r]) => [q + r, -r]] }[k];
  const seats = { 2: [[0, n], [0, -n]], 3: [[0, n], [-n, 0], [n, -n]], 4: [[-n, n], [0, -n], [n, -n], [0, n]] }[k], id = c => M.idx[c.join(',')], orbit = i => [...new Set(OPS.map(f => id(f(M.at[i]))))].sort((a, b) => a - b), S = seats.map(id), mid = id(C), far = i => Math.min(...S.map(s => M.dist(s, i)));
  const T = M.at.map(() => ({ hi: 0, peak: 0, h: 0, land: null })), orbits = M.at.map((_, i) => orbit(i)).filter((o, i) => o[0] === i); T[mid].land = 'door'; if (flat) return { T, seats: S };
  const bumps = Array.from({ length: 9 }, () => { const a = rnd() * 6.283, d = Math.sqrt(rnd()) * n, t = rnd() * 3.14; return [Math.cos(a) * d, Math.sin(a) * d, Math.cos(t), Math.sin(t), rnd() < .72 ? 1 : -.8]; }), at = c => { const [x, y] = hex(c); return bumps.reduce((s, [a, b, c, d, k]) => { const u = (x - a) * c + (y - b) * d, v = (y - b) * c - (x - a) * d; return s + k * Math.exp(-u * u / 7 - v * v / .9); }, 0); };
  const f = orbits.map(o => { const v = OPS.reduce((s, op) => s + at(op(M.at[o[0]])), 0) / OPS.length + rnd() * .12; o.forEach(i => { T[i].h = v; }); return [v, o]; }).sort((a, b) => b[0] - a[0]);
  const lo = f[f.length - 1][0], hi = f[0][0]; T.forEach(t => { t.h = Math.round((t.h - lo) / (hi - lo) * 100) / 100; }); const whole = () => { const seen = new Set([mid]), q = [mid]; for (const i of q) for (const b of M.nb[i]) if (!T[b].peak && !seen.has(b)) { seen.add(b); q.push(b); } return seen.size === T.filter(t => !t.peak).length; };
  let left = Math.round(T.length * .15), up = Math.round(T.length * .22); for (const [, o] of f) { if (o.some(i => far(i) <= 2 || M.dist(i, mid) <= 1)) continue; if (left > 0) { o.forEach(i => { T[i].peak = 1; }); if (whole()) { left -= o.length; continue; } o.forEach(i => { T[i].peak = 0; }); } if (up > 0) { o.forEach(i => { T[i].hi = 1; }); up -= o.length; } }
  const put = (land, a, b, full) => { const c = orbits.filter(o => (!full || o.length === k) && o.every(i => !T[i].peak && !T[i].land && far(i) >= a && far(i) <= b && i !== mid && !M.nb[i].some(z => T[z].land))); if (c.length) c[Math.floor(rnd() * c.length)].forEach(i => { T[i].land = land; }); };
  put('farm', 3, 3, 1); put('camp', 3, 4, 1); put('well', n - 1, 9); put('farm', 4, 9); if (k === 2) put('camp', 5, 9); return { T, seats: S };
}
/** How much of the board a player holds. The Dream Door counts as three. */
export const space = (g, p) => g.tiles.reduce((n, t) => n + (t.o === p && !t.dead ? (t.land === 'door' ? R.door : 1) : 0), 0);
/** A king's safe zone stays shut until the siege round, and after that to anyone who does not hold more of the board than that king. */
export function locked(g, pi, t) { return t.zone >= 0 && t.o === t.zone && t.zone !== pi && !open(g, pi, t.zone); }
export const shutWhy = (g, t) => g.round < R.siege ? `Safe zone. No castle opens before round ${R.siege}` : `Safe zone. Hold more spaces than ${g.players[t.zone].name} to open it`;
export const open = (g, pi, p) => g.round >= R.siege && space(g, pi) > space(g, p);
const held = (g, p, land) => g.tiles.filter(t => t.o === p && t.land === land).length;

export function newGame(seats, seed = (Math.random() * 2 ** 31) | 0, { n = BOARDS[seats.length].n, flat } = {}) {
  const B = BOARDS[seats.length], M = map(n), tr = { rng: (seed || 1) ^ 0x51ab3c }, L = terrain(seats.length, n, () => rand(tr), flat);
  const g = { seed, rng: seed || 1, uid: 1, round: 1, turn: 0, phase: 'roll', event: null, winner: -1, by: '', n, tiles: M.at.map(([q, r], i) => ({ i, q, r, o: -1, ...L.T[i], zone: -1, castle: -1, unit: null, defs: [], burn: null })), storms: [], deck: [], discard: [], players: [], ev: [] };
  for (const [k, c] of Object.entries(CARDS)) for (let i = 0; i < c.q; i++) g.deck.push({ u: g.uid++, id: k }); shuffle(g, g.deck);
  seats.forEach((s, i) => {
    const p = { i, name: s.name, hero: s.hero, bot: !!s.bot, alive: true, castle: L.seats[i], king: R.king, hand: [], mana: 0, dice: null, fever: 0, level: 1, quest: null, played: 0, stuck: 0, stats: { taken: 0, killed: 0, stopped: 0, played: 0 } };
    const c = g.tiles[p.castle]; c.castle = i; for (const k of [p.castle, ...M.nb[p.castle]]) { g.tiles[k].o = g.tiles[k].zone = i; } const front = M.nb[p.castle].reduce((a, b) => Math.hypot(...hex(M.at[a])) < Math.hypot(...hex(M.at[b])) ? a : b);
    g.players.push(p); g.tiles[front].unit = unit(g, 'watch', CARDS.watch.army, 4 + B.head[i]); for (let n = 0; n < R.hand + (i ? 1 : 0); n++) p.hand.push(pull(g)); newQuest(g, p);
  });
  say(g, { t: 'turn', p: 0, round: 1 }); return g;
}
const hex = ([q, r]) => [q + r / 2, r * .866];

export function rand(g) { g.rng = (g.rng + 0x6d2b79f5) | 0; let t = Math.imul(g.rng ^ (g.rng >>> 15), 1 | g.rng); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
const pick = (g, a) => a[Math.floor(rand(g) * a.length)];
function shuffle(g, a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand(g) * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } }
function pull(g) { if (!g.deck.length) { g.deck = g.discard; g.discard = []; shuffle(g, g.deck); } return g.deck.pop(); }
const say = (g, e) => { g.ev.push(clone(e)); return e; };
const mkDef = (g, id, d) => ({ u: g.uid++, id, ...clone(d) });
function unit(g, id, a, str) { const { count, model, rush, ...k } = a; return { u: g.uid++, id, ...k, str: Math.min(R.most, str), done: !rush, ice: 0 }; }

export function cost(g, p, card) { const c = CARDS[card.id], h = p.hero; let k = c.c; if (h === 'knight' && c.t === 'defend') k--; if (h === 'wizard' && (c.t === 'spell' || c.t === 'storm')) k--; return Math.max(c.c ? 1 : 0, k); }
export const redreamCost = p => (p.hero === 'scholar' ? R.redream - 1 : R.redream);

function draw(g, p, n, why) { const got = []; while (n-- > 0 && p.hand.length < R.handMax) { const c = pull(g); if (!c) break; p.hand.push(c); got.push(c); } if (got.length) say(g, { t: 'draw', p: p.i, n: got.length, cards: got, why }); }
function newQuest(g, p) { p.quest = { id: pick(g, Object.keys(QUESTS).filter(q => q !== p.quest?.id)), n: 0 }; }
function quest(g, p, id, n = 1, set = false) {
  if (!p?.alive || p.quest.id !== id) return; const q = QUESTS[id]; p.quest.n = set ? Math.max(p.quest.n, n) : p.quest.n + n;
  if (p.quest.n >= q.goal) { p.level++; say(g, { t: 'quest', p: p.i, id, level: p.level }); newQuest(g, p); draw(g, p, 2, 'quest'); heal(g, p, 2); fever(g, p, 1); }
}
function fever(g, p, n) { if (!p?.alive) return; const was = p.fever; p.fever = Math.min(R.feverMax, p.fever + n); if (p.fever !== was) say(g, { t: 'fever', p: p.i, v: p.fever }); }
function heal(g, p, n) { const v = Math.min(R.king, p.king + n) - p.king; if (v > 0 && p.alive) { p.king += v; say(g, { t: 'heal', p: p.i, i: p.castle, n: v, hp: p.king }); } }

// ------------------------------------------------------------------ taking and losing spaces
function claim(g, p, t, how) { const was = t.o; if (was === p.i) return; t.o = p.i; if (t.dead) { t.burn = null; t.defs = []; say(g, { t: 'claim', p: p.i, i: t.i, was, how: 'dead' }); return; } t.burn = null; if (was >= 0) { t.defs = []; p.stats.taken++; quest(g, p, 'take'); fever(g, g.players[was], 1); } else quest(g, p, 'claim'); say(g, { t: 'claim', p: p.i, i: t.i, was, how }); }
/** Dead land: nobody can own it ever again. Armies may still stand on it and cards may still be played there; it is held only while something is on it. */
function die(g, t) { if (t.dead || t.castle >= 0 || t.land === 'door') return; t.dead = 1; t.land = null; t.burn = null; say(g, { t: 'dead', i: t.i }); fade(g); }
function fade(g) { for (const t of g.tiles) if (t.dead && t.o >= 0 && !t.unit && !t.defs.length) { const was = t.o; t.o = -1; t.burn = null; say(g, { t: 'claim', p: -1, i: t.i, was, how: 'dead' }); } }
/** Marks the land keeps until the game ends. '~' means it was beside the spot. */
function scar(t, k) { (t.scars ||= []).includes(k) || t.scars.push(k); return [t.i, k]; }
function drop(g, t, d) { const i = t.defs.indexOf(d); if (i >= 0) { t.defs.splice(i, 1); say(g, { t: 'defgone', i: t.i, u: d.u }); } }
function kill(g, t, by) { const u = t.unit; t.unit = null; say(g, { t: 'die', i: t.i, u: u.u }); if (by && by.i !== t.o) { by.stats.killed++; fever(g, g.players[t.o], 1); } }
function king(g, by, p, n) {
  if (by && !by.alive) by = null; // a storm or a fire can outlive the player who sent it
  n = Math.min(n, p.king); if (n <= 0 || !p.alive) return; p.king -= n; say(g, { t: 'king', p: p.i, i: p.castle, n, hp: p.king, by: by?.i ?? -1 }); fever(g, p, Math.ceil(n / 2)); if (p.king > 0) return;
  p.alive = false; g.discard.push(...p.hand); p.hand = []; const mine = g.tiles.filter(t => t.o === p.i); mine.forEach(t => { t.unit = null; t.defs = []; t.burn = null; t.o = by ? by.i : -1; }); g.tiles.forEach(t => { if (t.zone === p.i) t.zone = -1; }); say(g, { t: 'out', p: p.i, by: by?.i ?? -1, tiles: mine.map(t => t.i) }); if (by) by.stats.taken += mine.length;
  for (const s of g.storms.filter(s => s.to === p.i)) { g.storms.splice(g.storms.indexOf(s), 1); say(g, { t: 'calm', u: s.u }); }
  const a = g.players.filter(q => q.alive); if (a.length <= 1) finish(g, a[0]?.i ?? -1, 'king');
}
function finish(g, w, by) { if (g.phase === 'over') return; g.phase = 'over'; g.winner = w; g.by = by; say(g, { t: 'win', p: w, by, space: g.players.map(p => p.alive ? space(g, p.i) : 0) }); }
/** Damage from a spell or a fire. Walls first, then the army, then the king if this is a castle. */
function hurt(g, by, t, n, { pierce, raw } = {}) {
  if (!pierce && !raw) n = soak(g, t, n); if (n <= 0) return;
  if (t.unit) { const k = Math.min(n, t.unit.str); t.unit.str -= k; say(g, { t: 'wound', i: t.i, u: t.unit.u, n: k, left: t.unit.str }); if (t.unit.str <= 0) kill(g, t, by); } else if (t.castle >= 0 && g.players[t.castle].alive && t.o === t.castle) king(g, by, g.players[t.castle], n);
}
function soak(g, t, n, siege) { for (const d of [...t.defs]) if (d.wall > 0 && n > 0) { const pow = siege ? n * 2 : n, s = Math.min(d.wall, pow); d.wall -= s; n -= Math.ceil(siege ? s / 2 : s); say(g, { t: 'soak', i: t.i, u: d.u, n: s, left: d.wall }); if (d.wall <= 0 && !(d.uses > 0) && !d.spellproof) drop(g, t, d); } return n; }

// ------------------------------------------------------------------ armies
/** What would happen if this army attacked this space? The same sums as the real fight. */
export function forecast(g, u, t) {
  let s = u.str + (g.event === 'bloodmoon' ? 2 : 0); const w = t.defs.find(d => d.ward || d.mirror); if (w) return { win: false, left: w.mirror ? Math.floor(u.str / 2) : u.str, stopped: 1, kill: 0, king: 0 }; let ice = 0;
  if (!u.ghost) for (const d of t.defs) if (d.tower > 0 && d.uses > 0 && s > 0) { let h = d.tower; if (u.tough) h = Math.ceil(h / 2); if (g.event === 'fog') h = Math.ceil(h / 2); s -= h; if (d.chill) ice = 1; }
  if (s > 0 && ice) return { win: false, left: Math.min(u.str, s), stopped: 1, kill: 0, king: 0 };
  if (!u.fly) for (const d of t.defs) if (d.wall > 0 && s > 0) s -= u.siege ? Math.ceil(Math.min(d.wall, s * 2) / 2) : d.wall; s = Math.max(0, s);
  if (t.castle >= 0 && t.o === t.castle) return { win: s >= g.players[t.castle].king, left: 0, kill: 0, king: s }; if (t.unit && t.hi) s = Math.max(0, s - R.hill); const D = t.unit?.str || 0; return { win: s > D, left: Math.min(u.str, Math.max(0, s - D)), kill: Math.min(s, D), king: 0 };
}
/** Where this army can go this turn: each space with the way to get there. */
export function ways(g, pi, i) {
  const u = g.tiles[i]?.unit, out = new Map(); if (!u || g.tiles[i].o !== pi || u.done || u.ice > 0 || g.players[pi].stuck) return out; const M = map(g.n), way = { [i]: [] }; let edge = [i];
  for (let k = u.move || R.move; k > 0; k--) { const next = []; for (const a of edge) for (const b of M.nb[a]) { if (way[b]) continue; const t = g.tiles[b]; if (t.peak && !u.fly) continue; if (!u.siege && locked(g, pi, t)) continue; way[b] = [...way[a], b]; const home = t.castle >= 0 && t.o === pi; if (!t.peak && !home) out.set(b, way[b]); if (u.fly || !home && (t.o === pi || t.o < 0) && !t.unit) next.push(b); } edge = next; } return out;
}
export const moves = (g, pi, i) => [...ways(g, pi, i).keys()];
function join(g, t, u) { const a = t.unit, big = a.str >= u.str ? a : u, str = Math.min(R.most, a.str + u.str); t.unit = { ...big, str, done: a.done || u.done, ice: Math.max(a.ice, u.ice) }; say(g, { t: 'join', i: t.i, a: a.u, b: u.u, unit: t.unit }); }
function attack(g, p, from, t) {
  const u = from.unit, q = g.players[t.o]; say(g, { t: 'charge', u: u.u, from: from.i, i: t.i }); u.done = true; const held = () => { q.stats.stopped++; quest(g, q, 'hold'); };
  const back = () => say(g, { t: 'back', u: u.u, i: from.i, str: u.str }), dead = () => { from.unit = null; say(g, { t: 'die', i: from.i, u: u.u, at: t.i }); fever(g, p, 1); if (u.split && !u.small && from.o === p.i) { from.unit = { ...u, u: g.uid++, str: 2, small: 1 }; say(g, { t: 'spawn', i: from.i, unit: from.unit, how: 'crawl' }); } };
  const w = t.defs.find(d => d.ward || d.mirror); if (w) { drop(g, t, w); if (w.mirror) { u.str = Math.floor(u.str / 2); say(g, { t: 'mirror', i: t.i, u: u.u, to: from.i }); held(); return u.str > 0 ? back() : dead(); } say(g, { t: 'ward', i: t.i }); held(); return back(); }
  let s = u.str + (g.event === 'bloodmoon' ? 2 : 0), ice = false;
  if (!u.ghost) for (const d of [...t.defs]) { if (!(d.tower > 0 && d.uses > 0) || s <= 0) continue; let h = d.tower; if (u.tough) h = Math.ceil(h / 2); if (g.event === 'fog') h = Math.ceil(h / 2); s = Math.max(0, s - h); d.uses--; if (d.chill) ice = true; say(g, { t: 'tower', i: t.i, u: d.u, id: d.id, m: u.u, n: h, left: s }); if (d.uses <= 0) { d.tower = 0; if (!(d.wall > 0) && !d.spellproof) drop(g, t, d); } }
  if (s <= 0) { held(); return dead(); } if (ice) { u.str = Math.min(u.str, s); u.ice = 1; say(g, { t: 'freeze', u: u.u, i: from.i, str: u.str }); held(); return back(); }
  if (!u.fly) { s = soak(g, t, s, u.siege); if (s <= 0) { held(); return dead(); } }
  if (t.castle >= 0 && t.o === t.castle) { from.unit = null; say(g, { t: 'spent', u: u.u, i: t.i }); king(g, p, q, s); return; }
  if (t.unit && t.hi) { say(g, { t: 'hill', i: t.i, n: Math.min(s, R.hill) }); s -= R.hill; if (s <= 0) { held(); return dead(); } }
  if (t.unit) { const D = t.unit.str; if (s <= D) { t.unit.str -= s; say(g, { t: 'wound', i: t.i, u: t.unit.u, n: s, left: t.unit.str }); if (t.unit.str <= 0) kill(g, t, p); held(); return dead(); } say(g, { t: 'wound', i: t.i, u: t.unit.u, n: D, left: 0 }); kill(g, t, p); s -= D; }
  u.str = Math.min(u.str, s); from.unit = null; for (const d of [...t.defs]) drop(g, t, d); claim(g, p, t, 'fight'); t.unit = u; say(g, { t: 'arrive', u: u.u, i: t.i, str: u.str }); if (u.steal) steal(g, p, q);
}
function steal(g, o, p) { if (!p.hand.length || o.hand.length >= R.handMax) return; const c = p.hand.splice(Math.floor(rand(g) * p.hand.length), 1)[0]; o.hand.push(c); say(g, { t: 'steal', p: o.i, from: p.i, card: c }); }
const strOf = (g, p, a) => a.str + held(g, p.i, 'camp') + (p.hero === 'hollow' ? 1 : 0);
function land(g, p, t, u) { if (t.o !== p.i) claim(g, p, t, 'army'); if (t.unit) { say(g, { t: 'spawn', i: t.i, unit: u, how: 'join' }); join(g, t, u); } else { t.unit = u; say(g, { t: 'spawn', i: t.i, unit: u, how: 'card' }); } }

// ------------------------------------------------------------------ turns
function beginTurn(g) {
  const p = g.players[g.turn]; p.mana = 0; p.dice = null; p.played = 0; g.phase = 'roll'; say(g, { t: 'turn', p: p.i, round: g.round });
  for (const t of g.tiles) if (t.o === p.i) { if (t.unit) { t.unit.done = false; } if (t.burn) { say(g, { t: 'burntick', i: t.i }); hurt(g, g.players[t.burn.o], t, t.burn.n, { raw: 1 }); if (!p.alive) break; if (t.burn && --t.burn.t <= 0) t.burn = null; } } if (!p.alive && g.phase !== 'over') nextTurn(g);
}
function endTurn(g, p) { for (const t of g.tiles) if (t.o === p.i && t.unit?.ice > 0 && --t.unit.ice === 0) say(g, { t: 'thaw', i: t.i, u: t.unit.u }); p.stuck = 0; for (const s of g.storms.filter(s => s.to === p.i)) { if (g.phase === 'over') return; strike(g, s); } nextTurn(g); }
function nextTurn(g) {
  if (g.phase === 'over') return; let n = g.turn; do { n++; if (n >= g.players.length) { n = 0; g.round++; if (g.round > R.dawn) return dawnBreaks(g); omen(g); } } while (!g.players[n].alive); g.turn = n; beginTurn(g);
}
function dawnBreaks(g) { const live = g.players.filter(p => p.alive).sort((a, b) => space(g, b.i) - space(g, a.i) || b.king - a.king || b.i - a.i); g.round = R.dawn; finish(g, live[0].i, 'space'); }
function omen(g) {
  const k = g.round < 3 ? null : pick(g, Object.keys(EVENTS).filter(e => e !== g.event)); g.event = k; if (!k) return; say(g, { t: 'event', id: k }); const live = g.players.filter(p => p.alive);
  if (k === 'harvest') for (const t of g.tiles) if (t.unit && t.unit.str < R.most) { t.unit.str++; say(g, { t: 'rally', i: t.i, u: t.unit.u, n: 1, str: t.unit.str }); }
  if (k === 'laugh') live.forEach(p => draw(g, p, 1, 'event')); if (k === 'starfall') live.forEach(p => { const t = g.tiles.filter(t => t.o === p.i && t.unit).sort((a, b) => b.unit.str - a.unit.str)[0]; if (t) hurt(g, null, t, 3, { raw: 1 }); });
}

/** Can this card be played on this target? Returns '' or the reason it cannot. */
export function whyNot(g, pi, card, tg) {
  const p = g.players[pi], c = CARDS[card.id]; if (cost(g, p, card) > p.mana) return 'Not enough mana'; if (c.target === 'none') return ''; if (!tg) return 'Pick a target';
  if (c.target === 'player') { const q = g.players[tg.p]; return q && q.alive && tg.p !== pi ? '' : 'Pick an enemy'; }
  const t = g.tiles[tg.i]; if (!t) return 'Pick a space'; if (t.peak) return 'Nobody can stand on a mountain'; const mine = t.o === pi, touch = () => near(g, t.i).some(i => g.tiles[i].o === pi);
  if (c.target === 'own') return !mine && !(t.dead && t.o < 0 && touch()) ? 'Pick a space you hold' : t.defs.length >= R.defs ? 'No room for more defences here' : '';
  if (c.target === 'deploy') return mine ? (t.castle >= 0 ? 'Leave your king some room' : t.unit?.str >= R.most ? 'That army cannot grow any more' : '') : t.o >= 0 ? 'Armies land on your own or free spaces' : touch() ? '' : 'Pick a space next to yours';
  if (c.target === 'free') return t.dead ? 'Dead land. Nobody can live here again' : t.o >= 0 ? 'Pick a free space' : touch() ? '' : 'Pick a space next to yours';
  if (c.target === 'mend') return !mine ? 'Pick your own army or king' : t.castle === pi ? (p.king < R.king ? '' : 'Your king is in good health') : !t.unit ? 'Nobody is there' : t.unit.str >= R.most ? 'That army cannot grow any more' : '';
  if (c.target === 'storm' && g.storms.some(s => s.i === t.i)) return 'A storm is already on its way there';
  if (mine || t.o < 0) return 'Pick an enemy space'; if (locked(g, pi, t)) return shutWhy(g, t);
  if (c.target === 'storm') return ''; if (c.target === 'army') return t.unit ? '' : 'Pick an enemy army'; if (c.spell?.rust) return t.defs.length ? '' : 'No defences to break there'; return t.unit || t.defs.length || (t.castle >= 0 && t.castle === t.o) ? '' : 'Nothing to hit there';
}
export function targets(g, pi, card) { const c = CARDS[card.id]; if (c.target === 'none') return []; return (c.target === 'player' ? g.players.map(q => ({ p: q.i })) : g.tiles.map(t => ({ i: t.i }))).filter(t => !whyNot(g, pi, card, t)); }

function cast(g, p, t, s) {
  const gar = t.defs.find(d => d.spellproof); if (gar) { gar.spellproof = 0; say(g, { t: 'eat', i: t.i, u: gar.u }); if (!(gar.uses > 0)) drop(g, t, gar); return; }
  const w = t.defs.find(d => d.ward || d.mirror); if (w) { drop(g, t, w); if (w.mirror) { const m = g.tiles.filter(z => z.o === p.i && z.unit).sort((a, b) => b.unit.str - a.unit.str)[0] || g.tiles[p.castle]; say(g, { t: 'mirror', i: t.i, to: m.i, spell: 1 }); hurt(g, g.players[t.o], m, s.dmg || 2, { raw: 1 }); } else say(g, { t: 'ward', i: t.i }); return; }
  if (s.scorch) { const [i, k] = scar(t, 'meteor'); say(g, { t: 'scar', i, k }); }
  if (s.rust) for (const d of [...t.defs]) drop(g, t, d); const n = s.dmg || s.all || 0, o = t.o; if (n) hurt(g, p, t, n, { pierce: s.pierce }); if (g.phase === 'over' || t.o !== o) return;
  if (s.burn) { t.burn = { n: s.burn, t: s.turns, o: p.i }; say(g, { t: 'burn', i: t.i, n: s.burn, turns: s.turns }); } if (s.scorch && !t.unit && t.castle < 0) { for (const d of [...t.defs]) drop(g, t, d); if (t.land === 'door') { t.o = -1; t.burn = null; say(g, { t: 'claim', p: -1, i: t.i, was: o, how: 'scorch' }); } else die(g, t); }
}
// ------------------------------------------------------------------ storms
/** The land strikes. It hits whoever stands there, even the one who called it. Kings are only hurt when they are the spot. */
function strike(g, s) {
  if (!g.storms.includes(s)) return; g.storms.splice(g.storms.indexOf(s), 1); const S = CARDS[s.id].storm, p = g.players[s.by], mid = g.tiles[s.i], q = g.players[s.to], shield = mid.defs.find(d => d.spellproof || d.ward || d.mirror), thru = S.dmg > mid.defs.reduce((n, d) => n + (d.wall || 0), 0), scars = shield ? [] : [scar(mid, s.id)]; if (S.wide) for (const i of near(g, mid.i)) if (g.tiles[i].castle < 0) scars.push(scar(g.tiles[i], '~' + s.id)); say(g, { t: 'strike', u: s.u, id: s.id, i: s.i, by: s.by, scars }); const was = mid.unit ? mid.unit.str : mid.o === s.to && mid.castle === s.to ? q.king : 0, own = mid.o;
  const ring = S.wide ? near(g, mid.i).map(i => g.tiles[i]) : [], hit = (t, n) => { const o = t.o; hurt(g, o === s.by ? null : p, t, n); if (g.phase === 'over') return; if (S.chill && t.unit && !(t.unit.ice > 0)) { t.unit.ice = 1; say(g, { t: 'freeze', u: t.unit.u, i: t.i, str: t.unit.str }); } if (S.wash && t.o === o && o >= 0 && o !== s.by && !t.unit && !t.defs.length && t.castle < 0) { t.o = -1; t.burn = null; say(g, { t: 'claim', p: -1, i: t.i, was: o, how: 'scorch' }); } };
  if (shield) cast(g, p, mid, { dmg: S.dmg }); else { hit(mid, S.dmg); if (g.phase !== 'over' && S.dead && thru) die(g, mid); if (g.phase !== 'over' && S.burn && mid.o >= 0 && mid.o !== s.by) { mid.burn = { n: S.burn, t: S.turns, o: s.by }; say(g, { t: 'burn', i: mid.i, n: S.burn, turns: S.turns }); } }
  if (g.phase === 'over') return; const now = mid.unit ? mid.unit.str : mid.o === s.to && mid.castle === s.to ? q.king : 0; if (was && now >= was && own === s.to && q.alive) { q.stats.stopped++; quest(g, q, 'hold'); say(g, { t: 'braved', i: mid.i, p: q.i }); }
  for (const t of ring) if (t.castle < 0) hit(t, S.wide);
}
/** What this storm would do to its spot if it hit right now. */
export function outlook(g, s) { const t = g.tiles[s.i], S = CARDS[s.id].storm; if (t.defs.some(d => d.spellproof || d.ward || d.mirror)) return { safe: 1, n: 0, dies: 0 }; const n = Math.max(0, S.dmg - t.defs.reduce((n, d) => n + (d.wall || 0), 0)), hp = t.unit ? t.unit.str : t.castle >= 0 && t.o === t.castle ? g.players[t.castle].king : 0; return { safe: !n, n, hp, dies: hp > 0 && n >= hp }; }
/** Storm damage waiting for one player on one space. */
export const doom = (g, pi, i) => g.storms.reduce((n, s) => { if (s.to !== pi) return n; const S = CARDS[s.id].storm; return n + (s.i === i ? outlook(g, s).n : S.wide && g.tiles[i].castle < 0 && near(g, s.i).includes(i) ? S.wide : 0); }, 0);
export const worth = d => (d.wall || 0) + (d.tower || 0) * Math.min(d.uses || 0, 3) * .8 + (d.ward ? 7 : 0) + (d.mirror ? 8 : 0) + (d.spellproof ? 2 : 0);
const exposed = (g, pi, q) => g.tiles.filter(t => t.o === q && t.unit && !locked(g, pi, t));

const ACT = {
  roll(g, p) {
    if (g.phase !== 'roll') return 'You already rolled'; const a = 1 + Math.floor(rand(g) * 20), b = 1 + Math.floor(rand(g) * 20), w = held(g, p.i, 'well') * 3; let bonus = w; const bits = []; if (w) bits.push('Moonwell +' + w); if (g.event === 'tide') { bonus += 5; bits.push('Mana Tide +5'); }
    if (p.hero === 'scholar') { bonus += 1; bits.push('Night reading +1'); } let m = a + b; if (g.round === 1 && p.i === 0) { m = Math.ceil(m / 2); bits.push('Half asleep: first roll is halved'); } if (m < R.mercy) { m = R.mercy; bits.push('Mercy: at least ' + R.mercy); } p.dice = [a, b]; p.mana = m + bonus; g.phase = 'play';
    say(g, { t: 'roll', p: p.i, dice: [a, b], mana: p.mana, bits }); draw(g, p, R.draw + held(g, p.i, 'farm'), 'turn'); if (a === b) { say(g, { t: 'double', p: p.i }); draw(g, p, 1, 'double'); fever(g, p, 2); } return '';
  },
  move(g, p, { from, to }) {
    if (g.phase !== 'play') return 'Roll the dice first'; const a = g.tiles[from], b = g.tiles[to]; if (!a?.unit || a.o !== p.i) return 'Pick one of your armies'; if (p.stuck) return 'Time Hiccup: your armies are stuck this turn'; if (a.unit.ice > 0) return 'That army is frozen'; if (a.unit.done) return 'That army has already moved'; if (!b) return 'Pick a space'; const way = ways(g, p.i, from).get(to); if (b.peak) return 'Nobody can stand on a mountain'; if (!way) return b.zone >= 0 && locked(g, p.i, b) ? shutWhy(g, b) : 'Too far away';
    const u = a.unit, foe = b.o >= 0 && b.o !== p.i, steps = u.fly ? (foe ? [] : [to]) : foe ? way.slice(0, -1) : way; if (b.o === p.i && b.unit && b.unit.str >= R.most) return 'That army cannot grow any more'; let at = a;
    for (const i of steps) { const t = g.tiles[i]; at.unit = null; u.done = true; say(g, { t: 'walk', u: u.u, from: at.i, i }); if (t.o < 0) claim(g, p, t, 'walk'); if (t.unit) join(g, t, u); else t.unit = u; at = t; } if (foe) attack(g, p, at, b); return '';
  },
  play(g, p, { u, tg }) {
    if (g.phase !== 'play') return 'Roll the dice first'; const i = p.hand.findIndex(c => c.u === u); if (i < 0) return 'That card is not in your hand'; const card = p.hand[i], c = CARDS[card.id], no = whyNot(g, p.i, card, tg); if (no) return no; const k = cost(g, p, card), t = tg && g.tiles[tg.i];
    p.hand.splice(i, 1); g.discard.push(card); p.mana -= k; p.played++; p.stats.played++; say(g, { t: 'play', p: p.i, card, tg: c.target === 'none' ? null : tg, mana: p.mana });
    if (c.t === 'defend') {
      if (c.def) { if (t.o !== p.i) claim(g, p, t, 'dead'); const d = mkDef(g, card.id, c.def); t.defs.push(d); say(g, { t: 'def', i: t.i, d }); } if (c.boost) { if (t.unit) { const n = Math.min(R.most - t.unit.str, c.boost); t.unit.str += n; say(g, { t: 'rally', i: t.i, u: t.unit.u, n, str: t.unit.str, sprites: 1 }); } else heal(g, p, c.heal); }
      if (c.settle) { claim(g, p, t, 'settle'); near(g, t.i).map(z => g.tiles[z]).filter(z => z.o < 0 && !z.dead).sort((a, b) => !!b.land - !!a.land).slice(0, c.settle - 1).forEach(z => claim(g, p, z, 'settle')); } quest(g, p, 'build');
    }
    if (c.t === 'army') { land(g, p, t, unit(g, card.id, c.army, strOf(g, p, c.army))); quest(g, p, 'march'); }
    if (c.t === 'spell') { const s = c.spell; say(g, { t: 'cast', p: p.i, id: card.id, tp: tg.p ?? t.o, i: tg.i ?? null }); if (s.all) for (const z of exposed(g, p.i, tg.p)) cast(g, p, z, s); else cast(g, p, t, s); if (s.drain) heal(g, p, s.drain); quest(g, p, 'cast'); }
    if (c.t === 'storm') { const s = { u: card.u, id: card.id, i: t.i, by: p.i, to: t.o }; g.storms.push(s); say(g, { t: 'storm', s }); quest(g, p, 'cast'); }
    if (c.t === 'dream') {
      const d = c.dream; say(g, { t: 'dream', p: p.i, id: card.id, tg: tg || null }); if (d.mana) { p.mana += d.mana; say(g, { t: 'mana', p: p.i, v: p.mana }); } if (d.draw) draw(g, p, d.draw, 'card'); if (d.steal) steal(g, p, g.players[tg.p]);
      if (d.rally) for (const z of g.tiles) if (z.o === p.i && z.unit && z.unit.str < R.most) { const n = Math.min(d.rally, R.most - z.unit.str); z.unit.str += n; say(g, { t: 'rally', i: z.i, u: z.unit.u, n, str: z.unit.str }); }
      if (d.delay) { g.players[tg.p].stuck = 1; say(g, { t: 'stuck', p: tg.p }); }
      if (d.banish) { const o = g.players[t.o], z = near(g, o.castle).map(z => g.tiles[z]).find(z => z.o === o.i && !z.unit && z !== t), m = t.unit; t.unit = null; if (z) { z.unit = m; say(g, { t: 'banish', u: m.u, from: t.i, i: z.i }); } else say(g, { t: 'banish', u: m.u, from: t.i, i: -1 }); } quest(g, p, 'dream');
    }
    if (g.phase !== 'over') quest(g, p, 'flurry', p.played, true); return '';
  },
  redream(g, p) { if (g.phase !== 'play') return 'Roll the dice first'; const k = redreamCost(p); if (p.mana < k) return 'Not enough mana'; if (p.hand.length >= R.handMax) return 'Your hand is full'; p.mana -= k; say(g, { t: 'mana', p: p.i, v: p.mana }); draw(g, p, 1, 'redream'); return ''; },
  ult(g, p, { tg }) {
    if (g.phase !== 'play') return 'Roll the dice first'; if (p.fever < R.feverMax) return 'Your fever is not high enough yet'; const h = HEROES[p.hero]; if (h.ultTarget === 'player' && (!tg || tg.p === p.i || !g.players[tg.p]?.alive)) return 'Pick an enemy'; p.fever = 0; say(g, { t: 'ult', p: p.i, hero: p.hero, tg: tg || null });
    if (p.hero === 'knight') for (const t of g.tiles) if (t.o === p.i && (t.unit || t.castle === p.i) && t.defs.length < R.defs) { const d = mkDef(g, 'oath', { wall: 5 }); t.defs.push(d); say(g, { t: 'def', i: t.i, d, quick: 1 }); }
    if (p.hero === 'wizard') for (const t of exposed(g, p.i, tg.p)) cast(g, p, t, { dmg: 4 }); if (p.hero === 'scholar') { p.mana += 8; say(g, { t: 'mana', p: p.i, v: p.mana }); draw(g, p, 4, 'ult'); }
    if (p.hero === 'hollow') { const free = g.tiles.filter(t => t.o === p.i && !t.unit && t.castle < 0).sort((a, b) => foes(g, p.i, b) - foes(g, p.i, a)).slice(0, 3); for (const t of free) { const u = unit(g, 'choir', CARDS.choir.army, 5); t.unit = u; say(g, { t: 'spawn', i: t.i, unit: u, how: 'card' }); } } return '';
  },
  end(g, p) { if (g.phase === 'roll') return 'Roll the dice first'; endTurn(g, p); return ''; },
};
const foes = (g, pi, t) => near(g, t.i).filter(i => g.tiles[i].o >= 0 && g.tiles[i].o !== pi).length;

/** Apply one action. Returns { ok, why, events }. The state only changes when ok is true. */
export function act(g, pi, a) {
  if (g.phase === 'over') return { ok: false, why: 'The game is over' }; if (pi !== g.turn) return { ok: false, why: 'It is not your turn' }; if (!Object.hasOwn(ACT, a?.t)) return { ok: false, why: 'Unknown action' };
  g.ev = []; const why = ACT[a.t](g, g.players[pi], a); if (!why && g.phase !== 'over') fade(g); const events = g.ev; g.ev = []; return { ok: !why, why, events };
}

/** What one player may see: other hands are hidden, and so are quests and the deck. */
export function viewFor(g, me) { const v = clone({ ...g, deck: g.deck.length, discard: g.discard.length, ev: undefined, rng: 0, seed: 0 }); v.me = me; v.players.forEach(p => { p.handN = p.hand.length; p.space = space(g, p.i); if (p.i !== me) { p.hand = []; p.quest = null; } }); return v; }
export function eventsFor(ev, me) { return ev.map(e => { if (e.t === 'draw' && e.p !== me) return { ...e, cards: null }; if (e.t === 'steal' && e.p !== me && e.from !== me) return { ...e, card: null }; if (e.t === 'quest' && e.p !== me) return { ...e, id: null }; return e; }); }
export { LANDS };
