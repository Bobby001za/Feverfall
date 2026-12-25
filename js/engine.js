// The rules of Feverfall. No graphics and no network in here: state goes in, state and a list of events come out.
import { CARDS, HEROES, LANDS, PLACES, QUESTS, EVENTS, RULES as R } from './data.js';

const clone = o => JSON.parse(JSON.stringify(o));

export function newGame(seats, seed = (Math.random() * 2 ** 31) | 0) {
  const g = { seed, rng: seed || 1, uid: 1, round: 1, turn: 0, phase: 'roll', event: null, winner: -1, deck: [], discard: [], marches: [], players: [], ev: [] };
  for (const [id, c] of Object.entries(CARDS)) for (let i = 0; i < c.q; i++) g.deck.push({ u: g.uid++, id });
  shuffle(g, g.deck);
  seats.forEach((s, i) => {
    const p = { i, name: s.name, hero: s.hero, bot: !!s.bot, alive: true, hand: [], mana: 0, dice: null, fever: 0, level: 1, quest: null, redreams: 0, played: 0, places: {}, stats: { dmg: 0, razed: 0, stopped: 0, played: 0 } };
    for (const k of PLACES) p.places[k] = { hp: k === 'keep' ? R.keep : R.land, max: k === 'keep' ? R.keep : R.land, defs: [], burn: null };
    for (let n = 0; n < R.hand; n++) p.hand.push(pull(g));
    g.players.push(p); newQuest(g, p);
  });
  // Later seats start with a little extra to make up for moving second
  g.players.forEach((p, i) => { if (i) { for (const k of seats.length > 2 ? ['farm'] : ['farm', 'camp', 'well']) p.places[k].defs.push(mkDef(g, 'pillow', { wall: seats.length > 2 ? i : R.pillow })); p.hand.push(pull(g)); } });
  g.turn = 0; say(g, { t: 'turn', p: 0, round: 1 });
  return g;
}

export function rand(g) { g.rng = (g.rng + 0x6d2b79f5) | 0; let t = Math.imul(g.rng ^ (g.rng >>> 15), 1 | g.rng); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
const pick = (g, a) => a[Math.floor(rand(g) * a.length)];
function shuffle(g, a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand(g) * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } }
function pull(g) { if (!g.deck.length) { g.deck = g.discard; g.discard = []; shuffle(g, g.deck); } return g.deck.pop(); }
const say = (g, e) => { g.ev.push(e); return e; };
const mkDef = (g, id, d) => ({ u: g.uid++, id, ...clone(d) });
const lands = p => PLACES.filter(k => k !== 'keep' && p.places[k].hp > 0);
export const keepOpen = p => lands(p).length < 3;

export function cost(g, p, card) { const c = CARDS[card.id], h = p.hero; let k = c.c; if (h === 'knight' && c.t === 'defend') k--; if (h === 'wizard' && c.t === 'spell') k--; return Math.max(c.c ? 1 : 0, k); }
export const redreamCost = p => (p.hero === 'scholar' ? R.redream - 1 : R.redream);

function draw(g, p, n, why) { const got = []; while (n-- > 0 && p.hand.length < R.handMax) { const c = pull(g); if (!c) break; p.hand.push(c); got.push(c); } if (got.length) say(g, { t: 'draw', p: p.i, n: got.length, cards: got, why }); }
function newQuest(g, p) { const k = Object.keys(QUESTS).filter(q => q !== p.quest?.id); p.quest = { id: pick(g, k), n: 0 }; }
function quest(g, p, id, n = 1, set = false) {
  if (!p.alive || p.quest.id !== id) return; const q = QUESTS[id]; p.quest.n = set ? Math.max(p.quest.n, n) : p.quest.n + n;
  if (p.quest.n >= q.goal) { p.level++; say(g, { t: 'quest', p: p.i, id, level: p.level }); newQuest(g, p); draw(g, p, 2, 'quest'); heal(g, p, 'keep', 2); fever(g, p, 1); }
}
function fever(g, p, n) { if (!p.alive) return; const was = p.fever; p.fever = Math.min(R.feverMax, p.fever + n); if (p.fever !== was) say(g, { t: 'fever', p: p.i, v: p.fever }); }
function heal(g, p, k, n) { const x = p.places[k]; if (x.hp <= 0) return; const v = Math.min(x.max, x.hp + n) - x.hp; if (v > 0) { x.hp += v; say(g, { t: 'heal', p: p.i, k, n: v, hp: x.hp }); } }

/** Take health from a place. Walls first unless told otherwise. */
function hurt(g, from, p, k, dmg, { pierce, siege, raw } = {}) {
  const x = p.places[k]; if (x.hp <= 0 || !p.alive || dmg <= 0) return 0;
  if (!pierce && !raw) for (const d of [...x.defs]) if (d.wall > 0 && dmg > 0) {
    const pow = siege ? dmg * 2 : dmg, soak = Math.min(d.wall, pow); d.wall -= soak; dmg -= Math.ceil(siege ? soak / 2 : soak); say(g, { t: 'soak', p: p.i, k, u: d.u, n: soak, left: d.wall });
    if (d.wall <= 0) { d.wall = 0; if (!(d.uses > 0)) drop(g, p, k, d); }
  }
  dmg = Math.max(0, Math.min(dmg, x.hp)); if (!dmg) return 0;
  x.hp -= dmg; say(g, { t: 'hit', p: p.i, k, n: dmg, hp: x.hp, from: from?.i ?? -1 }); fever(g, p, Math.ceil(dmg / 3));
  if (from && from !== p) { from.stats.dmg += dmg; quest(g, from, 'hurt', dmg); }
  if (x.hp <= 0) {
    x.defs = []; x.burn = null;
    if (k === 'keep') { p.alive = false; g.marches = g.marches.filter(m => m.o !== p.i && m.p !== p.i); g.discard.push(...p.hand); p.hand = []; say(g, { t: 'out', p: p.i, by: from?.i ?? -1 }); checkWin(g); }
    else { say(g, { t: 'raze', p: p.i, k, by: from?.i ?? -1 }); fever(g, p, 2); if (from && from !== p) { from.stats.razed++; quest(g, from, 'raze'); } }
  }
  return dmg;
}
function drop(g, p, k, d) { const a = p.places[k].defs, i = a.indexOf(d); if (i >= 0) { a.splice(i, 1); say(g, { t: 'defgone', p: p.i, k, u: d.u }); } }
function checkWin(g) { const a = g.players.filter(p => p.alive); if (a.length <= 1 && g.phase !== 'over') { g.phase = 'over'; g.winner = a[0]?.i ?? -1; say(g, { t: 'win', p: g.winner }); } }

/** An army whose target has fallen walks on to whatever is left. */
function retarget(g, m) { const p = g.players[m.p]; if (p.places[m.k].hp > 0 && (m.k !== 'keep' || keepOpen(p) || m.siege)) return; const l = lands(p); const was = m.k; m.k = l.length && !keepOpen(p) ? pick(g, l) : 'keep'; if (was !== m.k) say(g, { t: 'reroute', u: m.u, p: m.p, k: m.k }); }

function strike(g, m) {
  const o = g.players[m.o], p = g.players[m.p]; g.marches = g.marches.filter(z => z !== m); if (!p.alive || !o.alive) return;
  retarget(g, m); const x = p.places[m.k]; let s = m.str;
  say(g, { t: 'arrive', u: m.u, id: m.id, o: m.o, p: m.p, k: m.k, str: s });
  const w = x.defs.find(d => d.ward || d.mirror);
  if (w) {
    drop(g, p, m.k, w);
    if (w.mirror && !m.turned) { const back = { ...m, u: g.uid++, o: m.p, p: m.o, turned: 1, delay: 0 }; retargetQuiet(g, back); say(g, { t: 'mirror', p: m.p, k: m.k, u: m.u, nu: back.u, np: back.p, nk: back.k }); g.marches.push(back); }
    else { say(g, { t: 'ward', p: m.p, k: m.k, u: m.u }); }
    p.stats.stopped++; quest(g, p, 'hold'); return;
  }
  let chilled = false;
  if (!m.ghost) for (const d of [...x.defs]) {
    if (!(d.tower > 0 && d.uses > 0) || s <= 0) continue;
    let hit = d.tower; if (m.tough) hit = Math.ceil(hit / 2); if (g.event === 'fog') hit = Math.ceil(hit / 2);
    s = Math.max(0, s - hit); d.uses--; if (d.chill) chilled = true; say(g, { t: 'tower', p: p.i, k: m.k, u: d.u, id: d.id, m: m.u, n: hit, left: s });
    if (d.uses <= 0) { d.tower = 0; if (!(d.wall > 0) && !d.spellproof) drop(g, p, m.k, d); }
  }
  if (s <= 0) { say(g, { t: 'stopped', u: m.u, p: p.i, k: m.k }); p.stats.stopped++; quest(g, p, 'hold'); if (m.split && !m.small) { const b = { ...m, u: g.uid++, str: 2, small: 1, delay: 0 }; g.marches.push(b); say(g, { t: 'march', m: clone(b), again: 1 }); } return; }
  if (chilled && !m.frozen) { m.str = s; m.frozen = 1; m.delay = 0; g.marches.push(m); say(g, { t: 'freeze', u: m.u, str: s, p: m.p, k: m.k }); return; }
  if (g.event === 'bloodmoon') s += 2;
  const wasAlive = p.places[m.k].hp > 0, d = hurt(g, o, p, m.k, s, { pierce: m.fly, siege: m.siege });
  if (d <= 0) { p.stats.stopped++; quest(g, p, 'hold'); }
  if (d > 0 && m.steal && p.alive && p.hand.length) steal(g, o, p);
  if (m.burn && wasAlive && x.hp > 0 && p.alive) setBurn(g, p, m.k, m.burn, 2, o);
  say(g, { t: 'done', u: m.u });
}
function retargetQuiet(g, m) { const p = g.players[m.p]; if (p.places[m.k].hp <= 0 || (m.k === 'keep' && !keepOpen(p))) { const l = lands(p); m.k = l.length ? pick(g, l) : 'keep'; } }
function steal(g, o, p) { if (!p.hand.length || o.hand.length >= R.handMax) return; const c = p.hand.splice(Math.floor(rand(g) * p.hand.length), 1)[0]; o.hand.push(c); say(g, { t: 'steal', p: o.i, from: p.i, card: c }); }
function setBurn(g, p, k, n, t, o) { const x = p.places[k]; x.burn = { n: Math.max(n, x.burn?.n || 0), t: Math.max(t, x.burn?.t || 0), o: o.i }; say(g, { t: 'burn', p: p.i, k, n: x.burn.n, turns: x.burn.t }); }

function beginTurn(g) {
  const p = g.players[g.turn]; p.mana = 0; p.dice = null; p.redreams = 0; p.played = 0; g.phase = 'roll'; say(g, { t: 'turn', p: p.i, round: g.round });
  for (const k of PLACES) { const b = p.places[k].burn; if (b && p.alive) { say(g, { t: 'burntick', p: p.i, k }); hurt(g, g.players[b.o], p, k, b.n, { raw: 1 }); if (p.places[k].burn && --p.places[k].burn.t <= 0) p.places[k].burn = null; } }
  if (!p.alive) return g.phase === 'over' ? null : nextTurn(g);
  for (const m of g.marches.filter(m => m.o === p.i)) { if (g.phase === 'over') return; if (!g.marches.includes(m)) continue; if (m.delay > 0) { m.delay--; continue; } strike(g, m); }
  if (g.round > R.collapse && p.alive && g.phase !== 'over') { say(g, { t: 'collapse', p: p.i }); hurt(g, null, p, 'keep', (g.round - R.collapse) * 2, { raw: 1 }); if (!p.alive && g.phase !== 'over') nextTurn(g); }
}
function nextTurn(g) {
  if (g.phase === 'over') return; let n = g.turn;
  do { n++; if (n >= g.players.length) { n = 0; g.round++; dawn(g); } } while (!g.players[n].alive);
  g.turn = n; beginTurn(g);
}
function dawn(g) {
  const k = g.round < 3 ? null : pick(g, Object.keys(EVENTS).filter(e => e !== g.event)); g.event = k; if (!k) return; say(g, { t: 'event', id: k });
  const live = g.players.filter(p => p.alive);
  if (k === 'harvest') live.forEach(p => lands(p).forEach(l => heal(g, p, l, 3)));
  if (k === 'laugh') live.forEach(p => draw(g, p, 1, 'event'));
  if (k === 'starfall') live.forEach(p => { const l = lands(p).sort((a, b) => p.places[b].hp - p.places[a].hp)[0]; if (l) hurt(g, null, p, l, Math.min(2, p.places[l].hp), { raw: 1 }); });
}

/** Can this card be played on this target? Returns '' or the reason it cannot. */
export function whyNot(g, pi, card, tg) {
  const p = g.players[pi], c = CARDS[card.id]; if (cost(g, p, card) > p.mana) return 'Not enough mana';
  if (c.target === 'none') return ''; if (!tg) return 'Pick a target';
  if (c.target === 'march') { const m = g.marches.find(m => m.u === tg.m); return m && m.p === pi ? '' : 'Pick an army marching at you'; }
  const q = g.players[tg.p]; if (!q || !q.alive) return 'Pick someone still in the dream';
  if (c.target === 'player') return tg.p !== pi ? '' : 'Pick an enemy';
  const x = q.places[tg.k]; if (!x) return 'Pick a place';
  if (c.target === 'own') { if (tg.p !== pi) return 'Pick one of your own places'; if (x.hp <= 0) return c.rebuild ? '' : 'That land has fallen'; if (c.heal && x.hp >= x.max) return 'Already at full health'; return ''; }
  if (tg.p === pi) return 'Pick an enemy place'; if (x.hp <= 0) return 'Already in ruins';
  if (tg.k === 'keep' && !keepOpen(q) && !c.army?.siege) return 'Topple one of their lands first'; return '';
}
export function targets(g, pi, card) {
  const c = CARDS[card.id], out = []; if (c.target === 'march') g.marches.filter(m => m.p === pi).forEach(m => out.push({ m: m.u }));
  else if (c.target === 'player') g.players.forEach(q => q.i !== pi && q.alive && out.push({ p: q.i }));
  else if (c.target !== 'none') g.players.forEach(q => PLACES.forEach(k => out.push({ p: q.i, k })));
  return out.filter(t => !whyNot(g, pi, card, t));
}

function cast(g, p, q, k, s, id) {
  const x = q.places[k]; if (x.hp <= 0 || !q.alive) return 0;
  const gar = x.defs.find(d => d.spellproof); if (gar) { gar.spellproof = 0; say(g, { t: 'eat', p: q.i, k, u: gar.u }); if (!(gar.uses > 0)) drop(g, q, k, gar); return 0; }
  const w = x.defs.find(d => d.ward || d.mirror);
  if (w) { drop(g, q, k, w); if (w.mirror) { const l = p.places[k].hp > 0 ? k : 'keep'; say(g, { t: 'mirror', p: q.i, k, np: p.i, nk: l, spell: id }); hurt(g, q, p, l, s.dmg || s.all || 2, { pierce: s.pierce }); } else say(g, { t: 'ward', p: q.i, k }); return 0; }
  if (s.rust) { const d = [...x.defs].sort((a, b) => worth(b) - worth(a))[0]; if (d) drop(g, q, k, d); }
  let n = s.dmg || s.all || 0; if (n && g.event === 'bloodmoon') n += 2;
  const did = n ? hurt(g, p, q, k, n, { pierce: s.pierce }) : 0;
  if (s.burn && x.hp > 0 && q.alive) setBurn(g, q, k, s.burn, s.turns, p); return did;
}
export const worth = d => (d.wall || 0) + (d.tower || 0) * Math.min(d.uses || 0, 3) * .8 + (d.ward ? 7 : 0) + (d.mirror ? 9 : 0) + (d.spellproof ? 3 : 0);
function send(g, p, id, a, tp, tk) { const m = { u: g.uid++, id, o: p.i, p: tp, k: tk, delay: 0, ...clone(a) }; if (p.places.camp.hp > 0) m.str++; if (p.hero === 'hollow') m.str += 2; g.marches.push(m); say(g, { t: 'march', m: clone(m) }); return m; }

const ACT = {
  roll(g, p) {
    if (g.phase !== 'roll') return 'You already rolled'; const a = 1 + Math.floor(rand(g) * 20), b = 1 + Math.floor(rand(g) * 20); let bonus = 0; const bits = [];
    if (p.places.well.hp > 0) { bonus += 3; bits.push('Moonwell +3'); } if (g.event === 'tide') { bonus += 5; bits.push('Mana Tide +5'); }
    let m = a + b; if (g.round === 1 && p.i === 0 && g.players.length === 2) { m = Math.ceil(m / 2); bits.push('Half asleep: first roll is halved'); } if (m < R.mercy) { m = R.mercy; bits.push('Mercy: at least ' + R.mercy); } p.dice = [a, b]; p.mana = m + bonus; g.phase = 'play';
    say(g, { t: 'roll', p: p.i, dice: [a, b], mana: p.mana, bits }); draw(g, p, R.draw + (p.places.farm.hp > 0 ? 1 : 0), 'turn'); if (a === b) { say(g, { t: 'double', p: p.i }); draw(g, p, 1, 'double'); fever(g, p, 2); } return '';
  },
  play(g, p, { u, tg }) {
    if (g.phase !== 'play') return 'Roll the dice first'; const i = p.hand.findIndex(c => c.u === u); if (i < 0) return 'That card is not in your hand';
    const card = p.hand[i], c = CARDS[card.id], no = whyNot(g, p.i, card, tg); if (no) return no; const k = cost(g, p, card);
    p.hand.splice(i, 1); g.discard.push(card); p.mana -= k; p.played++; p.stats.played++; say(g, { t: 'play', p: p.i, card, tg: tg || null, mana: p.mana });
    if (c.t === 'defend') {
      const x = p.places[tg.k]; if (c.def) { const d = mkDef(g, card.id, c.def); x.defs.push(d); say(g, { t: 'def', p: p.i, k: tg.k, d: clone(d) }); }
      if (c.rebuild && x.hp <= 0) { x.hp = c.heal; say(g, { t: 'rebuild', p: p.i, k: tg.k, hp: x.hp }); } else if (c.heal) heal(g, p, tg.k, c.heal); quest(g, p, 'build');
    }
    if (c.t === 'army') { const m = send(g, p, card.id, c.army, tg.p, tg.k); quest(g, p, 'march'); if (m.rush) strike(g, m); }
    if (c.t === 'spell') {
      const s = c.spell, q = g.players[tg.p]; say(g, { t: 'cast', p: p.i, id: card.id, tp: tg.p, k: tg.k || null });
      if (s.all) { for (const l of PLACES) if (l !== 'keep' || keepOpen(q)) cast(g, p, q, l, s, card.id); } else cast(g, p, q, tg.k, s, card.id);
      if (s.drain && p.alive) heal(g, p, 'keep', s.drain); quest(g, p, 'cast');
    }
    if (c.t === 'dream') {
      const d = c.dream; say(g, { t: 'dream', p: p.i, id: card.id, tg: tg || null }); if (d.mana) { p.mana += d.mana; say(g, { t: 'mana', p: p.i, v: p.mana }); } if (d.draw) draw(g, p, d.draw, 'card'); if (d.steal) steal(g, p, g.players[tg.p]);
      if (d.rally) for (const m of g.marches) if (m.o === p.i) { m.str += d.rally; say(g, { t: 'rally', u: m.u, str: m.str }); }
      if (d.delay) for (const m of g.marches) if (m.p === p.i) { m.delay++; say(g, { t: 'delay', u: m.u, delay: m.delay }); }
      if (d.banish) { g.marches = g.marches.filter(m => m.u !== tg.m); say(g, { t: 'banish', u: tg.m }); } quest(g, p, 'dream');
    }
    quest(g, p, 'flurry', p.played, true); return '';
  },
  redream(g, p) { if (g.phase !== 'play') return 'Roll the dice first'; const k = redreamCost(p); if (p.mana < k) return 'Not enough mana'; if (p.hand.length >= R.handMax) return 'Your hand is full'; p.mana -= k; p.redreams++; say(g, { t: 'mana', p: p.i, v: p.mana }); draw(g, p, 1, 'redream'); return ''; },
  ult(g, p, { tg }) {
    if (g.phase !== 'play') return 'Roll the dice first'; if (p.fever < R.feverMax) return 'Your fever is not high enough yet'; const h = HEROES[p.hero]; if (h.ultTarget === 'player' && (!tg || tg.p === p.i || !g.players[tg.p]?.alive)) return 'Pick an enemy';
    p.fever = 0; say(g, { t: 'ult', p: p.i, hero: p.hero, tg: tg || null });
    if (p.hero === 'knight') for (const k of PLACES) if (p.places[k].hp > 0) { const d = mkDef(g, 'oath', { wall: 4 }); p.places[k].defs.push(d); say(g, { t: 'def', p: p.i, k, d: clone(d) }); }
    if (p.hero === 'wizard') { const q = g.players[tg.p]; for (const k of PLACES) if (k !== 'keep' || keepOpen(q)) cast(g, p, q, k, { dmg: 4 }, 'moonfall'); }
    if (p.hero === 'scholar') { p.mana += 5; say(g, { t: 'mana', p: p.i, v: p.mana }); draw(g, p, 3, 'ult'); }
    if (p.hero === 'hollow') for (const q of g.players) if (q.alive && q !== p) { const l = lands(q); send(g, p, 'choir', { ...CARDS.choir.army, str: 5 }, q.i, l.length ? pick(g, l) : 'keep'); } return '';
  },
  end(g) { if (g.phase === 'roll') return 'Roll the dice first'; nextTurn(g); return ''; },
};

/** Apply one action. Returns { ok, why, events }. The state only changes when ok is true. */
export function act(g, pi, a) {
  if (g.phase === 'over') return { ok: false, why: 'The game is over' }; if (pi !== g.turn) return { ok: false, why: 'It is not your turn' }; if (!Object.hasOwn(ACT, a?.t)) return { ok: false, why: 'Unknown action' };
  g.ev = []; const why = ACT[a.t](g, g.players[pi], a); const events = g.ev; g.ev = []; return { ok: !why, why, events };
}

/** What one player may see: other hands are hidden, and so are quests and the deck. */
export function viewFor(g, me) {
  const v = clone({ ...g, deck: g.deck.length, discard: g.discard.length, ev: undefined, rng: 0, seed: 0 }); v.me = me;
  v.players.forEach(p => { p.handN = p.hand.length; if (p.i !== me) { p.hand = []; p.quest = null; } }); return v;
}
export function eventsFor(ev, me) { return ev.map(e => { if (e.t === 'draw' && e.p !== me) return { ...e, cards: null }; if (e.t === 'steal' && e.p !== me && e.from !== me) return { ...e, card: null }; if (e.t === 'quest' && e.p !== me) return { ...e, id: null }; return e; }); }
export { LANDS };
