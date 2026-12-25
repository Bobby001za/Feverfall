// The rules of Feverfall. No graphics and no network in here: state goes in, state and a list of events come out.
import { CARDS, HEROES, LANDS, BOARDS, QUESTS, EVENTS, EASY, RULES as R } from './data.js';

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
const held = (g, p, land) => g.tiles.filter(t => t.o === p && t.land === land).length;

export function newGame(seats, seed = (Math.random() * 2 ** 31) | 0, { n = BOARDS[seats.length].n, flat, easy } = {}) {
  const B = BOARDS[seats.length], M = map(n), tr = { rng: (seed || 1) ^ 0x51ab3c }, L = terrain(seats.length, n, () => rand(tr), flat);
  const g = { easy: easy ? 1 : 0, seed, rng: seed || 1, uid: 1, round: 1, turn: 0, phase: 'roll', event: null, winner: -1, by: '', n, tiles: M.at.map(([q, r], i) => ({ i, q, r, o: -1, ...L.T[i], zone: -1, castle: -1, unit: null, defs: [], burn: null })), storms: [], deck: [], discard: [], players: [], ev: [] };
  for (const [k, c] of Object.entries(CARDS)) if (!easy || EASY.cards.includes(k)) for (let i = 0; i < c.q; i++) g.deck.push({ u: g.uid++, id: k }); shuffle(g, g.deck);
  seats.forEach((s, i) => {
    const p = { i, name: s.name, hero: s.hero, bot: !!s.bot, alive: true, castle: L.seats[i], king: R.king, lock: R.lock, bank: 0, rolled: 0, hand: [], mana: 0, dice: null, fever: 0, level: 1, quest: null, played: 0, stuck: 0, stats: { taken: 0, killed: 0, stopped: 0, played: 0 } };
    const c = g.tiles[p.castle]; c.castle = i; for (const k of [p.castle, ...M.nb[p.castle]]) { g.tiles[k].o = g.tiles[k].zone = i; } const front = M.nb[p.castle].reduce((a, b) => Math.hypot(...hex(M.at[a])) < Math.hypot(...hex(M.at[b])) ? a : b);
    g.players.push(p); g.tiles[front].unit = unit(g, 'watch', CARDS.watch.army, 4 + B.head[i]); for (let n = 0; n < (easy ? EASY.hand : R.hand) + (i ? 1 : 0); n++) p.hand.push(pull(g, p)); newQuest(g, p);
  });
  say(g, { t: 'turn', p: 0, round: 1 }); return g;
}
const hex = ([q, r]) => [q + r / 2, r * .866];

export function rand(g) { g.rng = (g.rng + 0x6d2b79f5) | 0; let t = Math.imul(g.rng ^ (g.rng >>> 15), 1 | g.rng); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
const pick = (g, a) => a[Math.floor(rand(g) * a.length)];
function shuffle(g, a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand(g) * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } }
/** The next card. It skips what is already in this hand or came by lately, so that a hand is never four of the same. */
function pull(g, p) { if (!g.deck.length) { g.deck = g.discard; g.discard = []; shuffle(g, g.deck); } let k = g.deck.length - 1; if (p) { const old = p.seen ||= []; for (let i = k; i >= 0; i--) if (!p.hand.some(c => c.id === g.deck[i].id) && !old.includes(g.deck[i].id)) { k = i; break; } if (g.deck[k]) { old.push(g.deck[k].id); if (old.length > 10) old.shift(); } } return g.deck.splice(k, 1)[0]; }
const say = (g, e) => { g.ev.push(clone(e)); return e; };
const mkDef = (g, id, d) => ({ u: g.uid++, id, ...clone(d) });
function unit(g, id, a, str) { const { count, model, rush, ...k } = a; return { u: g.uid++, id, ...k, str: Math.min(R.most, str), done: !rush, ice: 0 }; }

export function cost(g, p, card) { const c = CARDS[card.id], h = p.hero; let k = c.c; if (h === 'knight' && c.t === 'defend') k--; if (h === 'wizard' && (c.t === 'spell' || c.t === 'storm')) k--; return Math.max(c.c ? 1 : 0, k); }
/** The most cards a hand can hold. */
export const handMax = g => (g.easy ? EASY.handMax : R.handMax);
export const redreamCost = p => (p.hero === 'scholar' ? R.redream - 1 : R.redream);

function draw(g, p, n, why) { const got = []; while (n-- > 0 && p.hand.length < handMax(g)) { const c = pull(g, p); if (!c) break; p.hand.push(c); got.push(c); } if (got.length) say(g, { t: 'draw', p: p.i, n: got.length, cards: got, why }); }
function newQuest(g, p) { if (g.easy) return; p.quest = { id: pick(g, Object.keys(QUESTS).filter(q => q !== p.quest?.id)), n: 0 }; }
function quest(g, p, id, n = 1, set = false) {
  if (!p?.alive || p.quest?.id !== id) return; const q = QUESTS[id]; p.quest.n = set ? Math.max(p.quest.n, n) : p.quest.n + n;
  if (p.quest.n >= q.goal) { p.level++; say(g, { t: 'quest', p: p.i, id, level: p.level }); newQuest(g, p); draw(g, p, 2, 'quest'); heal(g, p, 2); fever(g, p, 1); }
}
function fever(g, p, n) { if (!p?.alive || g.easy) return; const was = p.fever; p.fever = Math.min(R.feverMax, p.fever + n); if (p.fever !== was) say(g, { t: 'fever', p: p.i, v: p.fever }); }
function heal(g, p, n) { const v = Math.min(R.king, p.king + n) - p.king; if (v > 0 && p.alive) { p.king += v; say(g, { t: 'heal', p: p.i, i: p.castle, n: v, hp: p.king }); } }

// ------------------------------------------------------------------ taking and losing spaces
function claim(g, p, t, how) { const was = t.o; if (was === p.i) return; t.o = p.i; if (t.dead) { t.burn = null; t.defs = []; say(g, { t: 'claim', p: p.i, i: t.i, was, how: 'dead' }); return; } t.burn = null; if (was >= 0) { t.defs = []; p.stats.taken++; quest(g, p, 'take'); fever(g, g.players[was], 1); } else quest(g, p, 'claim'); say(g, { t: 'claim', p: p.i, i: t.i, was, how }); }
/** Dead land: nobody can own it ever again. Armies may still stand on it and cards may still be played there; it is held only while something is on it. */
function die(g, t) { if (t.dead || t.castle >= 0 || t.land === 'door') return; t.dead = 1; if (t.land) t.had = t.land; t.land = null; t.burn = null; say(g, { t: 'dead', i: t.i }); fade(g); }
function fade(g) { for (const t of g.tiles) if (t.dead && t.o >= 0 && !t.unit && !t.defs.length) { const was = t.o; t.o = -1; t.burn = null; say(g, { t: 'claim', p: -1, i: t.i, was, how: 'dead' }); } }
/** Marks the land keeps until the game ends. '~' means it was beside the spot. */
function scar(t, k) { (t.scars ||= []).includes(k) || t.scars.push(k); return [t.i, k]; }
function drop(g, t, d) { const i = t.defs.indexOf(d); if (i >= 0) { t.defs.splice(i, 1); say(g, { t: 'defgone', i: t.i, u: d.u }); } }
function kill(g, t, by) { const u = t.unit; t.unit = null; say(g, { t: 'die', i: t.i, u: u.u }); if (by && by.i !== t.o) { by.stats.killed++; fever(g, g.players[t.o], 1); } }
function king(g, by, p, n) {
  if (by && !by.alive) by = null; // a storm or a fire can outlive the player who sent it
  // no king falls in one blow, whatever the dice say: he can lose only so much in one turn
  n = Math.min(n, p.king, R.gash - (p.hurt || 0)); if (n <= 0 || !p.alive) return; p.hurt = (p.hurt || 0) + n; p.king -= n; say(g, { t: 'king', p: p.i, i: p.castle, n, hp: p.king, by: by?.i ?? -1 }); fever(g, p, Math.ceil(n / 2)); if (p.king > 0) return;
  p.alive = false; g.discard.push(...p.hand); p.hand = []; const mine = g.tiles.filter(t => t.o === p.i); mine.forEach(t => { t.unit = null; t.defs = []; t.burn = null; t.o = by ? by.i : -1; }); say(g, { t: 'out', p: p.i, by: by?.i ?? -1, tiles: mine.map(t => t.i) }); if (by) by.stats.taken += mine.length;
  for (const s of g.storms.filter(s => s.to === p.i || s.by === p.i)) { g.storms.splice(g.storms.indexOf(s), 1); say(g, { t: 'calm', u: s.u }); }
  const a = g.players.filter(q => q.alive); if (a.length <= 1) finish(g, a[0]?.i ?? -1, 'king');
}
function finish(g, w, by) { if (g.phase === 'over') return; g.phase = 'over'; g.winner = w; g.by = by; say(g, { t: 'win', p: w, by, space: g.players.map(p => p.alive ? space(g, p.i) : 0) }); }
// ------------------------------------------------------------------ mana against mana
const kindOf = id => CARDS[id]?.k;
/** What one defend card stops of this kind of attack. A counter stops double. */
export const worth = (d, k) => (d.wall || 0) * (k && d.vs === k ? 2 : 1);
const walls = (t, k) => t.defs.reduce((n, d) => n + worth(d, k), 0);
/** Defend cards take n between them: the right counter first, counters for something else last. Returns what is left of n. */
function spend(defs, n, k, each) { const rank = d => k && d.vs === k ? 0 : d.vs ? 2 : 1; for (const d of [...defs].sort((a, b) => rank(a) - rank(b))) if (d.wall > 0 && n > 0) { const x = k && d.vs === k ? 2 : 1, m = Math.min(d.wall * x, n); d.wall -= Math.ceil(m / x); n -= m; each?.(d, m); } return n; }
/** What stands against an attack here: every defend card, the army, and what the place itself gives. */
export const guard = (g, t, siege, k) => Math.max(0, walls(t, k) + (t.unit ? t.unit.str : 0) + firm(g, t, siege) - (siege && t.castle >= 0 ? 0 : t.used || 0));
/** The part of a defence that is there for free and is whole again every turn: a hill under an army, or the locked defence of a capital. */
export const firm = (g, t, siege) => t.castle >= 0 && t.o === t.castle ? (siege ? 0 : g.players[t.castle].lock) : t.unit && t.hi ? R.hill : 0;
const tired = d => !(d.wall > 0) && !d.grow;
/** A defence that held is used up by as much as it stopped. An army that held always keeps at least 1. `used` is what is spent for this turn only, so that all attacks on one space add up against one total. */
function wear(g, t, n, siege, kind) {
  const cap = t.castle >= 0 && t.o === t.castle, free = () => { const k = Math.min(n, Math.max(0, firm(g, t, siege) - (t.used || 0))); if (k > 0) { n -= k; t.used = (t.used || 0) + k; if (cap) t.cracks = (t.cracks || 0) + 1; say(g, { t: 'hill', i: t.i, n: k, lock: cap ? 1 : 0 }); } }; if (!cap) free(); // cards guard a capital first, its own walls last
  n = spend(t.defs, n, kind, (d, m) => { say(g, { t: 'soak', i: t.i, u: d.u, n: m, left: d.wall, ...(kind && d.vs === kind ? { vs: 1 } : {}) }); if (tired(d)) drop(g, t, d); });
  if (cap) free();
  if (n > 0 && t.unit) { const k = Math.min(n, t.unit.str - 1); if (k > 0) { t.unit.str -= k; say(g, { t: 'wound', i: t.i, u: t.unit.u, n: k, left: t.unit.str }); } if (n > k) t.used = (t.used || 0) + n - k; }
}
/** Something worth n hits this space. Same or more on the space: it holds. Less: everything there is gone. Returns what is left of the hit. */
function hit(g, by, t, n, siege, kind) {
  if (n <= 0) return 0; const G = guard(g, t, siege, kind); if (G >= n) { if (!t.defs.some(d => d.keep && d.wall > 0)) wear(g, t, n, siege, kind); return 0; } if (t.castle >= 0 && t.o === t.castle) t.cracks = (t.cracks || 0) + 1; for (const d of [...t.defs]) drop(g, t, d); if (t.unit) { say(g, { t: 'wound', i: t.i, u: t.unit.u, n: t.unit.str, left: 0 }); kill(g, t, by); } return n - G;
}
/** Hurt an army and nothing else: fire, stars, and defences that strike back. */
function sting(g, by, t, n) { if (!t.unit) return; const k = Math.min(n, t.unit.str); t.unit.str -= k; say(g, { t: 'wound', i: t.i, u: t.unit.u, n: k, left: t.unit.str }); if (t.unit.str <= 0) kill(g, t, by); }
const closest = (g, pi, i, not = -1) => { const M = map(g.n); return g.tiles.filter(t => t.o === pi && t.unit && t.i !== not).sort((a, b) => M.dist(a.i, i) - M.dist(b.i, i) || b.unit.str - a.unit.str)[0]; };

// ------------------------------------------------------------------ attacks wait until the victim has had a turn
/** What an attack is worth. Marching armies are worth their strength, everything else the mana on the card. */
export function power(g, s) { if (s.kind === 'march') { const u = g.tiles[s.from].unit; return u && u.u === s.unit ? u.str + (g.event === 'bloodmoon' ? 1 : 0) : 0; } return Math.max(1, s.pow + (s.kind === 'card' ? (g.event === 'bloodmoon' ? 1 : 0) : g.event === 'fog' ? -1 : 0)); }
function queue(g, p, t, s) { const q = { u: s.u, id: s.id, kind: s.kind, i: t.i, by: p.i, to: t.o, pow: s.pow, from: s.from, unit: s.unit }; g.storms.push(q); say(g, { t: 'aim', s: q }); }
const calm = (g, s) => say(g, { t: 'calm', u: s.u });
/** Everything aimed at one space, what stands against it, and how much more is needed so that all of it is stopped. plus = a defence to try out. */
export function siege(g, i, plus) {
  const t = g.tiles[i], L = []; for (const s of g.storms) { const S = CARDS[s.id].storm || CARDS[s.id].spell; if (s.i === i) L.push({ s, n: power(g, s) }); else if (S?.wide && t.castle < 0 && s.kind !== 'march' && s.kind !== 'card' && near(g, s.i).includes(i)) L.push({ s, n: S.wide, side: 1 }); } L.sort((a, b) => !!a.side - !!b.side);
  const defs = plus ? [...t.defs, plus] : t.defs, cap = t.castle >= 0 && t.o === t.castle, F = firm(g, t), army = t.unit?.str || 0, keep = defs.some(d => d.keep && d.wall > 0), bessie = a => !!CARDS[a.s.id].army?.siege, kinds = [...new Set(L.map(a => kindOf(a.s.id)))];
  const holds = extra => { const D = [...defs.map(d => ({ ...d })), { wall: extra }]; let u = army, f = F; for (const a of L) { const k = kindOf(a.s.id), free = bessie(a) ? 0 : f; let n = a.n; if (u + free + D.reduce((m, d) => m + worth(d, k), 0) < n) return false; if (keep) continue; const hold = () => { const x = Math.min(free, n); f -= x; n -= x; }; if (!cap) hold(); n = spend(D, n, k); if (cap) hold(); u -= n; } return true; };
  let need = 0; while (!holds(need) && need < 99) need++; const sum = L.reduce((n, a) => keep ? Math.max(n, a.n) : n + a.n, 0);
  return { list: L, kinds, keep, sum, guard: need ? Math.max(0, sum - need) : army + defs.reduce((n, d) => n + Math.max(...[...kinds, ''].map(k => worth(d, k))), 0) + (L.length && L.every(bessie) ? 0 : F), need };
}
/** An attack lands. */
function resolve(g, s) {
  if (!g.storms.includes(s)) return; g.storms.splice(g.storms.indexOf(s), 1); const C = CARDS[s.id], S = C.storm || C.spell || {}, p = g.players[s.by], t = g.tiles[s.i], from = s.kind === 'march' ? g.tiles[s.from] : null, n = power(g, s), troops = s.kind === 'march' || s.kind === 'card', M = map(g.n);
  if (!p.alive || n <= 0 || (from && (from.o !== p.i || from.unit.ice > 0)) || (t.o === p.i && !troops)) return calm(g, s);
  const mk = v => { const str = Math.min(R.most, v); return from ? { ...from.unit, str, done: true } : { ...unit(g, s.id, C.army, str), done: true }; }, leave = () => { if (from) from.unit = null; };
  if (t.o === p.i) { if (t.castle >= 0) return calm(g, s); const u = mk(n); leave(); say(g, { t: 'strike', ...s, n, home: 1, scars: [] }); say(g, { t: 'spawn', i: t.i, unit: u, how: t.unit ? 'join' : 'card', from: from?.i }); if (t.unit) join(g, t, u); else t.unit = u; return; }
  const sg = !!C.army?.siege, kind = C.k, G = guard(g, t, sg, kind), o = t.o, q = o >= 0 ? g.players[o] : null, held = G >= n, keep = t.defs.map(d => ({ ...d })), ring = S.wide ? near(g, t.i).map(i => g.tiles[i]).filter(z => z.castle < 0) : [], scars = []; if (C.storm || S.dead) scars.push(scar(t, s.id)); if (C.storm) for (const z of ring) scars.push(scar(z, '~' + s.id));
  say(g, { t: 'strike', ...s, n, guard: G, held, scars }); if (C.army?.dig && t.castle >= 0 && o === t.castle && G - walls(t, kind) >= 0 && n > walls(t, kind)) t.dug = 1; const left = hit(g, p, t, n, sg, kind);
  if (held) {
    say(g, { t: 'held', i: t.i, p: o, n, guard: G }); q.stats.stopped++; quest(g, q, 'hold');
    if (troops) { fever(g, p, 1); if (from) { const u = from.unit; from.unit = null; say(g, { t: 'die', i: from.i, u: u.u, at: t.i }); } else say(g, { t: 'lost', u: s.u, i: t.i }); if (C.army.split && !(from && s.small)) { const home = from || g.tiles.filter(z => z.o === p.i && !z.unit && z.castle < 0).sort((a, b) => M.dist(a.i, t.i) - M.dist(b.i, t.i))[0]; if (home && home.o === p.i && !home.unit) { home.unit = { ...unit(g, s.id, C.army, 1), done: true, split: 0, small: 1 }; say(g, { t: 'spawn', i: home.i, unit: home.unit, how: 'crawl' }); } } }
    for (const d of keep) { if (!(d.wall > 0)) continue; if (d.draw) draw(g, q, d.draw, 'guard'); if (d.heal) heal(g, q, d.heal); if (d.fever) fever(g, q, d.fever); if (d.jar) q.jar = (q.jar || 0) + d.jar; const z = d.back || d.chill ? closest(g, p.i, t.i) : null; if (!z) continue; say(g, { t: 'back', i: t.i, to: z.i, id: d.id }); if (d.chill && !(z.unit.ice > 0)) { z.unit.ice = 1; say(g, { t: 'freeze', u: z.unit.u, i: z.i, str: z.unit.str }); } if (d.back) sting(g, q, z, Math.min(d.back, n)); }
    if (S.chill && t.unit) freeze(g, t);
  } else {
    if (q && t.castle >= 0 && t.castle === o) { if (from) { say(g, { t: 'spent', u: from.unit.u, i: t.i, from: from.i }); from.unit = null; } king(g, p, q, left); }
    else if (troops) { const lost = n - left, u = mk(Math.max(1, C.army.tough ? n - Math.floor(lost / 2) : left)); if (from) { from.unit = null; } claim(g, p, t, 'fight'); t.unit = u; say(g, from ? { t: 'arrive', u: u.u, i: t.i, from: from.i, str: u.str } : { t: 'spawn', i: t.i, unit: u, how: 'attack' }); if (C.army.steal && q) steal(g, p, q); if (C.army.loot) draw(g, p, C.army.loot, 'loot'); if (o >= 0) for (const z of near(g, t.i).map(i => g.tiles[i])) if (z.o === o && z.castle < 0) { if (C.army.scorch) for (const d of [...z.defs]) drop(g, z, d); if (C.army.stomp) hit(g, p, z, C.army.stomp, 0, kind); } }
    if (g.phase === 'over') return; if (S.drain) heal(g, p, S.drain); if (S.loot) draw(g, p, S.loot, 'loot'); if (S.cheer) fever(g, p, S.cheer); if (S.raise && t.castle < 0 && t.o !== p.i && !t.unit) { claim(g, p, t, 'fight'); t.unit = { ...unit(g, 'choir', CARDS.choir.army, S.raise), done: true }; say(g, { t: 'spawn', i: t.i, unit: t.unit, how: 'raise' }); } if (S.rust) for (const z of near(g, t.i).map(i => g.tiles[i])) if (z.o === o && o >= 0) for (const d of [...z.defs]) drop(g, z, d);
    if (S.jump && o >= 0) { const z = closest(g, o, t.i, t.i); if (z) { say(g, { t: 'jump', i: t.i, to: z.i, id: s.id }); hit(g, p, z, S.jump, 0, kind); } } if (S.dead) die(g, t); if (S.wash) wash(g, t, p); if (S.burn && t.castle < 0 && t.o !== p.i) { t.burn = { n: S.burn, t: S.turns, o: p.i }; say(g, { t: 'burn', i: t.i, n: S.burn, turns: S.turns, id: s.id }); }
  }
  for (const z of ring) { hit(g, z.o === p.i ? null : p, z, S.wide, 0, kind); if (S.wash) wash(g, z, p); if (S.chill && z.unit) freeze(g, z); }
}
function freeze(g, t) { if (t.unit.ice > 0) return; t.unit.ice = 1; say(g, { t: 'freeze', u: t.unit.u, i: t.i, str: t.unit.str }); }
function wash(g, t, p) { if (t.o >= 0 && t.o !== p.i && !t.unit && !t.defs.length && t.castle < 0) { const was = t.o; t.o = -1; t.burn = null; say(g, { t: 'claim', p: -1, i: t.i, was, how: 'scorch' }); } }

// ------------------------------------------------------------------ armies
/** What would happen if this army attacked this space and nobody answered. */
export function forecast(g, u, t) { const n = u.str + (g.event === 'bloodmoon' ? 1 : 0), G = guard(g, t, u.siege, kindOf(u.id)); return { win: n > G, n, guard: G, left: Math.max(1, n - G), kill: t.unit?.str || 0, king: t.castle >= 0 && t.o === t.castle ? Math.min(R.gash, Math.max(0, n - G)) : 0 }; }
/** Where this army can go this turn: each space with the way to get there. */
export function ways(g, pi, i) {
  const u = g.tiles[i]?.unit, out = new Map(); if (!u || g.tiles[i].o !== pi || u.done || u.ice > 0 || g.players[pi].stuck) return out; const M = map(g.n), way = { [i]: [] }; let edge = [i];
  for (let k = u.move || R.move; k > 0; k--) { const next = []; for (const a of edge) for (const b of M.nb[a]) { if (way[b]) continue; const t = g.tiles[b]; if (t.peak && !u.fly) continue; way[b] = [...way[a], b]; const home = t.castle >= 0 && t.o === pi; if (!t.peak && !home) out.set(b, way[b]); if (u.fly || !home && (t.o === pi || t.o < 0) && !t.unit) next.push(b); } edge = next; } return out;
}
export const moves = (g, pi, i) => [...ways(g, pi, i).keys()];
function join(g, t, u) { const a = t.unit, big = a.str >= u.str ? a : u, str = Math.min(R.most, a.str + u.str); t.unit = { ...big, str, done: a.done || u.done, ice: Math.max(a.ice, u.ice) }; say(g, { t: 'join', i: t.i, a: a.u, b: u.u, unit: t.unit }); }
function steal(g, o, p) { if (!p.hand.length || o.hand.length >= handMax(g)) return; const c = p.hand.splice(Math.floor(rand(g) * p.hand.length), 1)[0]; o.hand.push(c); say(g, { t: 'steal', p: o.i, from: p.i, card: c }); }
const strOf = (g, p, a) => a.str + held(g, p.i, 'camp') + (p.hero === 'hollow' ? 1 : 0);
function land(g, p, t, u) { if (t.o !== p.i) claim(g, p, t, 'army'); if (t.unit) { say(g, { t: 'spawn', i: t.i, unit: u, how: 'join' }); join(g, t, u); } else { t.unit = u; say(g, { t: 'spawn', i: t.i, unit: u, how: 'card' }); } }

// ------------------------------------------------------------------ turns
function beginTurn(g) {
  const p = g.players[g.turn]; p.mana = 0; p.dice = null; p.played = 0; g.phase = 'roll'; say(g, { t: 'turn', p: p.i, round: g.round });
  for (const t of g.tiles) if (t.o === p.i) { if (t.unit) { t.unit.done = false; } for (const d of t.defs) if (d.grow && d.wall !== CARDS[d.id].def.wall) { d.wall = CARDS[d.id].def.wall; say(g, { t: 'grow', i: t.i, u: d.u, wall: d.wall }); } if (t.burn) { say(g, { t: 'burntick', i: t.i }); sting(g, g.players[t.burn.o].alive ? g.players[t.burn.o] : null, t, t.burn.n); if (--t.burn.t <= 0) t.burn = null; } } if (!p.alive && g.phase !== 'over') nextTurn(g);
}
/** Dice mana you did not spend fills a bar. Every 10 makes the capital 1 stronger, or mends one crack. */
function bank(g, p) { if (p.mana <= 0) return; const n = p.mana; p.mana = 0; p.bank += n; let up = 0; while (p.bank >= R.bank) { p.bank -= R.bank; p.lock++; up++; } say(g, { t: 'bank', p: p.i, n, bank: p.bank, up, lock: p.lock }); }
function endTurn(g, p) { for (const t of g.tiles) if (t.o === p.i && t.unit?.ice > 0 && --t.unit.ice === 0) say(g, { t: 'thaw', i: t.i, u: t.unit.u }); p.stuck = 0; bank(g, p); for (const s of g.storms.filter(s => s.to === p.i)) { if (g.phase === 'over') return; resolve(g, s); } if (p.jar) { p.mana = p.jar; delete p.jar; bank(g, p); } for (const t of g.tiles) { if (t.cracks && t.castle === p.i && p.alive) { const n = Math.min(Math.min(t.cracks, R.crack) + (t.dug || 0), p.lock - R.floor); if (n > 0) { p.lock -= n; say(g, { t: 'crack', p: p.i, i: t.i, n, lock: p.lock }); } } delete t.used; delete t.cracks; delete t.dug; } p.hurt = 0; nextTurn(g); }
function nextTurn(g) {
  if (g.phase === 'over') return; let n = g.turn; do { n++; if (n >= g.players.length) { n = 0; g.round++; if (g.round > R.dawn) return dawnBreaks(g); for (const q of g.players) if (q.alive) draw(g, q, R.draw + held(g, q.i, 'farm') + (q.hero === 'scholar' ? 1 : 0), 'round'); omen(g); } } while (!g.players[n].alive); g.turn = n; beginTurn(g);
}
function dawnBreaks(g) { const live = g.players.filter(p => p.alive).sort((a, b) => space(g, b.i) - space(g, a.i) || b.king - a.king || b.i - a.i); g.round = R.dawn; finish(g, live[0].i, 'space'); }
function omen(g) {
  const k = g.round < 3 || g.easy ? null : pick(g, Object.keys(EVENTS).filter(e => e !== g.event)); g.event = k; if (!k) return; say(g, { t: 'event', id: k }); const live = g.players.filter(p => p.alive);
  if (k === 'harvest') for (const t of g.tiles) if (t.unit && t.unit.str < R.most) { t.unit.str++; say(g, { t: 'rally', i: t.i, u: t.unit.u, n: 1, str: t.unit.str }); }
  if (k === 'laugh') live.forEach(p => draw(g, p, 1, 'event')); if (k === 'starfall') live.forEach(p => { const t = g.tiles.filter(t => t.o === p.i && t.unit).sort((a, b) => b.unit.str - a.unit.str)[0]; if (t) sting(g, null, t, 2); });
}

/** Can this card be played on this target? Returns '' or the reason it cannot. */
export function whyNot(g, pi, card, tg) {
  const p = g.players[pi], c = CARDS[card.id]; if (cost(g, p, card) > p.mana) return 'Not enough mana'; if (c.target === 'none') return ''; if (!tg) return 'Pick a target';
  if (c.target === 'player') { const q = g.players[tg.p]; return q && q.alive && tg.p !== pi ? '' : 'Pick an enemy'; }
  const t = g.tiles[tg.i]; if (!t) return 'Pick a space'; if (t.peak) return 'Nobody can stand on a mountain'; const mine = t.o === pi, touch = () => near(g, t.i).some(i => g.tiles[i].o === pi);
  if (c.target === 'own') return !mine && !(t.dead && t.o < 0 && touch()) ? 'Pick a space you hold' : t.defs.length >= R.defs ? 'No room for more defences here' : '';
  if (c.target === 'fort') return t.dead ? 'Dead land. Nobody can build here' : t.castle >= 0 && t.o === t.castle ? 'Not on a capital' : t.o >= 0 && !mine ? 'Not on enemy land' : !mine && !touch() ? 'Build it next to your land' : t.defs.length >= R.defs ? 'No room for more defences here' : '';
  if (t.castle >= 0 && t.o === t.castle && !mine && !touch()) return 'Take a space beside this capital first';
  if (c.target === 'deploy' && t.o >= 0 && !mine) return '';
  if (c.target === 'deploy') return mine ? (t.castle >= 0 ? 'Leave your king some room' : t.unit?.str >= R.most ? 'That army cannot grow any more' : '') : touch() ? '' : 'Pick a space next to yours';
  if (c.target === 'free') return t.dead ? 'Dead land. Nobody can live here again' : t.o >= 0 ? 'Pick a free space' : touch() ? '' : 'Pick a space next to yours';
  if (c.target === 'mend') return !mine ? 'Pick your own army or king' : t.castle === pi ? (p.king < R.king ? '' : 'Your king is in good health') : !t.unit ? 'Nobody is there' : t.unit.str >= R.most ? 'That army cannot grow any more' : '';
  if (mine || t.o < 0) return 'Pick an enemy space';
  return c.target === 'army' && !t.unit ? 'Pick an enemy army' : '';
}
export function targets(g, pi, card) { const c = CARDS[card.id]; if (c.target === 'none') return []; return (c.target === 'player' ? g.players.map(q => ({ p: q.i })) : g.tiles.map(t => ({ i: t.i }))).filter(t => !whyNot(g, pi, card, t)); }

/** Free land around a space, special spaces first. */
export const around = (g, t) => near(g, t.i).map(z => g.tiles[z]).filter(z => z.o < 0 && !z.dead).sort((a, b) => !!b.land - !!a.land);
/** Spare mana sends troops out of the capital: they take free land beside yours, a few steps from the walls. '' or the reason they cannot. */
export function noTroops(g, pi, i) {
  const p = g.players[pi], t = g.tiles[i]; if (!t) return 'Pick a space'; if (p.mana < R.troops) return 'Not enough mana'; if (t.peak) return 'Nobody can stand on a mountain'; if (t.o === pi) return 'This is already yours'; if (t.o >= 0) return 'Troops only take free land'; if (t.dead) return 'Dead land. Nobody can live here again';
  return map(g.n).dist(p.castle, i) > R.march ? 'Too far from your capital' : near(g, i).some(k => g.tiles[k].o === pi) ? '' : 'Pick a space next to yours';
}
export const troops = (g, pi) => g.tiles.filter(t => !noTroops(g, pi, t.i)).map(t => t.i);
const exposed = (g, pi, q) => g.tiles.filter(t => t.o === q && t.unit);

const ACT = {
  roll(g, p) {
    if (g.phase !== 'roll') return 'You already rolled'; const d20 = () => 1 + Math.floor(rand(g) * 20), wells = held(g, p.i, 'well'), more = wells + (g.event === 'tide' ? 1 : 0), first = g.round === 1 && p.i === 0, all = Array.from({ length: 2 + more }, d20), bits = []; if (wells) bits.push('Moonwell'); if (g.event === 'tide') bits.push('Mana Tide'); if (more) { bits[bits.length - 1] += `: best two of ${all.join(', ')}`; all.sort((a, b) => b - a); }
    const [a, b] = all; p.dice = [a, b]; p.mana = first ? Math.max(a, b) : a + b; if (first) bits.push('Half asleep: only the better die counts'); p.rolled = p.mana; g.phase = 'play'; say(g, { t: 'roll', p: p.i, dice: [a, b], mana: p.mana, bits }); if (a === b) { say(g, { t: 'double', p: p.i }); draw(g, p, 1, 'double'); fever(g, p, 2); } return '';
  },
  move(g, p, { from, to }) {
    if (g.phase !== 'play') return 'Roll the dice first'; const a = g.tiles[from], b = g.tiles[to]; if (!a?.unit || a.o !== p.i) return 'Pick one of your armies'; if (p.stuck) return 'Time Hiccup: your armies are stuck this turn'; if (a.unit.ice > 0) return 'That army is frozen'; if (a.unit.done) return 'That army has already moved'; if (!b) return 'Pick a space'; const way = ways(g, p.i, from).get(to); if (b.peak) return 'Nobody can stand on a mountain'; if (!way) return 'Too far away';
    const u = a.unit, foe = b.o >= 0 && b.o !== p.i, steps = u.fly ? (foe ? [] : [to]) : foe ? way.slice(0, -1) : way; if (b.o === p.i && b.unit && b.unit.str >= R.most) return 'That army cannot grow any more'; let at = a;
    for (const i of steps) { const t = g.tiles[i]; at.unit = null; u.done = true; say(g, { t: 'walk', u: u.u, from: at.i, i }); if (t.o < 0) claim(g, p, t, 'walk'); if (t.unit) join(g, t, u); else t.unit = u; at = t; } if (foe) { u.done = true; queue(g, p, b, { u: g.uid++, id: u.id, kind: 'march', pow: u.str, from: at.i, unit: u.u }); } return '';
  },
  play(g, p, { u, tg }) {
    if (g.phase !== 'play') return 'Roll the dice first'; const i = p.hand.findIndex(c => c.u === u); if (i < 0) return 'That card is not in your hand'; const card = p.hand[i], c = CARDS[card.id], no = whyNot(g, p.i, card, tg); if (no) return no; const k = cost(g, p, card), t = tg && g.tiles[tg.i];
    p.hand.splice(i, 1); g.discard.push(card); p.mana -= k; p.played++; p.stats.played++; say(g, { t: 'play', p: p.i, card, tg: c.target === 'none' ? null : tg, mana: p.mana });
    if (c.t === 'defend') {
      if (c.def) { if (t.o !== p.i) claim(g, p, t, c.grab ? 'fort' : 'dead'); const d = mkDef(g, card.id, c.def); t.defs.push(d); say(g, { t: 'def', i: t.i, d }); } if (c.grab) around(g, t).slice(0, c.grab).forEach(z => claim(g, p, z, 'fort')); if (c.boost) { if (t.unit) { const n = Math.min(R.most - t.unit.str, c.boost); t.unit.str += n; say(g, { t: 'rally', i: t.i, u: t.unit.u, n, str: t.unit.str, sprites: 1 }); } else heal(g, p, c.heal); }
      if (c.settle) { claim(g, p, t, 'settle'); around(g, t).slice(0, c.settle - 1).forEach(z => claim(g, p, z, 'settle')); } quest(g, p, 'build');
    }
    if (c.t === 'army' && t.o >= 0 && t.o !== p.i) { queue(g, p, t, { u: card.u, id: card.id, kind: 'card', pow: strOf(g, p, c.army) }); quest(g, p, 'march'); }
    else if (c.t === 'army') { land(g, p, t, unit(g, card.id, c.army, strOf(g, p, c.army))); quest(g, p, 'march'); }
    if (c.t === 'spell' || c.t === 'storm') { queue(g, p, t, { u: card.u, id: card.id, kind: c.t, pow: c.c }); quest(g, p, 'cast'); }
    if (c.t === 'dream') {
      const d = c.dream; say(g, { t: 'dream', p: p.i, id: card.id, tg: tg || null }); if (d.reroll) { const lo = Math.min(...p.dice), hi = Math.max(...p.dice), n = 1 + Math.floor(rand(g) * 20), up = Math.max(0, n - lo); p.dice = [hi, Math.max(lo, n)]; p.mana += up; p.rolled += up; say(g, { t: 'reroll', p: p.i, was: lo, n, up, v: p.mana, rolled: p.rolled }); } if (d.draw) draw(g, p, d.draw, 'card'); if (d.steal) steal(g, p, g.players[tg.p]);
      if (d.rally) for (const z of g.tiles) if (z.o === p.i && z.unit && z.unit.str < R.most) { const n = Math.min(d.rally, R.most - z.unit.str); z.unit.str += n; say(g, { t: 'rally', i: z.i, u: z.unit.u, n, str: z.unit.str }); }
      if (d.delay) { g.players[tg.p].stuck = 1; say(g, { t: 'stuck', p: tg.p }); }
      if (d.banish) { const o = g.players[t.o], z = near(g, o.castle).map(z => g.tiles[z]).find(z => z.o === o.i && !z.unit && z !== t), m = t.unit; t.unit = null; if (z) { z.unit = m; say(g, { t: 'banish', u: m.u, from: t.i, i: z.i }); } else say(g, { t: 'banish', u: m.u, from: t.i, i: -1 }); } quest(g, p, 'dream');
    }
    if (g.phase !== 'over') quest(g, p, 'flurry', p.played, true); return '';
  },
  troops(g, p, { to }) { if (g.phase !== 'play') return 'Roll the dice first'; const no = noTroops(g, p.i, to); if (no) return no; p.mana -= R.troops; say(g, { t: 'troops', p: p.i, from: p.castle, i: to, mana: p.mana }); claim(g, p, g.tiles[to], 'troops'); return ''; },
  redream(g, p) { if (g.easy) return 'Not in a simple game'; if (g.phase !== 'play') return 'Roll the dice first'; const k = redreamCost(p); if (p.mana < k) return 'Not enough mana'; if (p.hand.length >= handMax(g)) return 'Your hand is full'; p.mana -= k; say(g, { t: 'mana', p: p.i, v: p.mana }); draw(g, p, 1, 'redream'); return ''; },
  ult(g, p, { tg }) {
    if (g.phase !== 'play') return 'Roll the dice first'; if (p.fever < R.feverMax) return 'Your fever is not high enough yet'; const h = HEROES[p.hero]; if (h.ultTarget === 'player' && (!tg || tg.p === p.i || !g.players[tg.p]?.alive)) return 'Pick an enemy'; p.fever = 0; say(g, { t: 'ult', p: p.i, hero: p.hero, tg: tg || null });
    if (p.hero === 'knight') for (const t of g.tiles) if (t.o === p.i && (t.unit || t.castle === p.i) && t.defs.length < R.defs) { const d = mkDef(g, 'oath', { wall: 5 }); t.defs.push(d); say(g, { t: 'def', i: t.i, d, quick: 1 }); }
    if (p.hero === 'wizard') for (const t of exposed(g, p.i, tg.p)) hit(g, p, t, 4); if (p.hero === 'scholar') { const n = 1 + Math.floor(rand(g) * 20); p.mana += n; p.rolled += n; say(g, { t: 'reroll', p: p.i, was: 0, n, up: n, v: p.mana, rolled: p.rolled }); draw(g, p, 4, 'ult'); }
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
export function viewFor(g, me) { const v = clone({ ...g, deck: g.deck.length, discard: g.discard.length, ev: undefined, rng: 0, seed: 0 }); v.me = me; v.players.forEach(p => { p.handN = p.hand.length; p.space = space(g, p.i); if (p.i !== me) { p.hand = []; p.quest = null; } delete p.seen; }); return v; }
export function eventsFor(ev, me) { return ev.map(e => { if (e.t === 'draw' && e.p !== me) return { ...e, cards: null }; if (e.t === 'steal' && e.p !== me && e.from !== me) return { ...e, card: null }; if (e.t === 'quest' && e.p !== me) return { ...e, id: null }; return e; }); }
export { LANDS };
