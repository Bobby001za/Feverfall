// A sleepy but decent opponent. It only looks at things a human in its seat could see.
import { CARDS, HEROES, RULES as R } from './data.js';
import { cost, targets, redreamCost, ways, guard, siege, power, near, map, space, whyNot, troops, around } from './engine.js';
const LV = { door: 5, well: 3.5, farm: 3, camp: 2.4 }, val = t => t.dead ? .15 : 2.2 + (LV[t.land] || 0);

/** How far each space is from something worth taking. */
function pull(g, pi) { const d = g.tiles.map(t => t.o !== pi && !t.peak ? 0 : 99), q = g.tiles.filter(t => !d[t.i]).map(t => t.i); for (let k = 0; k < q.length; k++) for (const b of near(g, q[k])) if (d[b] === 99 && g.tiles[b].o === pi) { d[b] = d[q[k]] + 1; q.push(b); } return d; }
/** A foothold: land beside an enemy capital that this player cannot reach yet. */
const GATE = +(globalThis.process?.env.FOOT ?? 4), foot = (g, pi, z) => near(g, z.i).some(i => { const t = g.tiles[i]; return t.castle >= 0 && t.o === t.castle && t.o !== pi && !near(g, i).some(k => g.tiles[k].o === pi); }) ? GATE : 0;
/** What this player loses if nothing more is done about the attacks on a space. */
function risk(g, pi, i, S = siege(g, i)) { const t = g.tiles[i], p = g.players[pi]; if (!S.need) return 0; if (t.castle === pi) return Math.min(S.need, R.gash) >= p.king ? 90 : Math.min(S.need, R.gash) * (1.4 + 14 / p.king); return val(t) * 1.5 + (t.unit?.str || 0) * .9; }
/** How much block this hand could still add there with the mana that is left. */
function reach(g, pi, i) { const K = siege(g, i).kinds; const p = g.players[pi]; let m = p.mana, n = 0, room = R.defs - g.tiles[i].defs.length; for (const c of p.hand.filter(c => CARDS[c.id].def || (CARDS[c.id].boost && g.tiles[i].unit)).sort((a, b) => (CARDS[b.id].def?.wall || 2) - (CARDS[a.id].def?.wall || 2))) { const k = cost(g, p, c), D = CARDS[c.id].def; if (k > m || (D && room <= 0)) continue; m -= k; if (D) room--; n += D ? D.wall * (K.includes(D.vs) ? 2 : 1) : CARDS[c.id].boost; } return n; }
/** How much more attack this hand could still send after paying for the card in question. */
function follow(g, pi, card) { const p = g.players[pi]; let m = p.mana - (card ? cost(g, p, card) : 0), n = 0; for (const c of p.hand.filter(c => c !== card && ['spell', 'storm'].includes(CARDS[c.id].t)).sort((a, b) => CARDS[b.id].c - CARDS[a.id].c)) { const k = cost(g, p, c); if (k <= m) { m -= k; n += CARDS[c.id].c; } } return n; }
const walled = t => t.defs.reduce((n, d) => n + (d.wall || 0), 0);
/** Is an attack worth n on this space a good idea, next to what is already on its way there? */
function strike(g, pi, z, n, troops, sg, more = 0, kind) {
  const mine = g.storms.filter(s => s.by === pi && s.i === z.i), sent = mine.reduce((a, s) => a + power(g, s), 0), army = mine.some(s => s.kind === 'march' || s.kind === 'card'), G = guard(g, z, sg, kind), was = sent > G, all = sent + n, q = g.players[z.o];
  if (z.castle >= 0 && z.castle === z.o) { const open = Math.max(0, R.gash - Math.max(0, sent - G)), d = Math.min(open, Math.max(0, n - Math.max(0, G - sent))); return d > 0 && q.king <= R.gash && sent + n - G >= q.king ? 60   : d * (1 + 7 / q.king) - (troops ? n * .3 : 0) - .5 + (d <= 0 && q.lock > R.floor && sent + n > walled(z) && mine.length < R.crack ? .9 : 0) + (d <= 0 && more && sent + n + more > G + 3 ? 2.4 : 0); }
  const prize = (troops || army ? val(z) * 1.7 + foot(g, pi, z) : .3) + (z.unit?.str || 0) * .8 + z.defs.length * .4; if (all <= G) return all + more > G + 1 ? prize * .5 : -2; return (was ? (troops && !army ? prize * .8 : .7) : prize * .85) + Math.min(6, all - G) * (troops ? .3 : .12) - (troops && army ? 2 : 0);
}
function moveScore(g, pi, from, to, D) {
  const a = g.tiles[from], b = g.tiles[to], u = a.unit, SA = siege(g, from), n = u.str; let s = 0; if (SA.list.length) { const stay = SA.need <= 0; s += stay ? -n * .5 - val(a) : n * .8; }
  if (b.o < 0) return s + val(b) + near(g, b.i).filter(i => g.tiles[i].o !== pi).length * .22; if (b.o !== pi) return s * .4 + strike(g, pi, b, n + (g.event === 'bloodmoon' ? 1 : 0), 1, u.siege, 0, CARDS[u.id].k) - (u.str > 5 ? .4 : 0);
  if (b.unit && b.unit.str + n > R.most) return -9; const SB = siege(g, to); return s + (D[from] - D[to]) * .9 - .5 + (b.unit ? (D[to] <= 1 ? .5 : -.2) : 0) + (SB.need ? (n >= SB.need ? risk(g, pi, to, SB) * .8 : -n) : 0);
}
export function score(g, pi, card, t, skill = 1, D = pull(g, pi)) {
  const p = g.players[pi], c = CARDS[card.id], k = cost(g, p, card), z = t && t.i !== undefined ? g.tiles[t.i] : null; let s = 0;
  if (c.grab) { const L = around(g, z).filter(q => q !== z).slice(0, c.grab), S = siege(g, z.i); s = (z.o === pi ? 0 : val(z)) + L.reduce((n, q) => n + val(q), 0) * .95 + c.def.wall * .35 + (z.land ? 1 : 0) + (S.need && c.def.wall >= S.need ? risk(g, pi, z.i, S) * .8 : 0) - (L.length < 2 ? 3 : 0); }
  else if (c.def || c.boost) {
    const S = siege(g, z.i), w = c.def ? (S.need ? Math.max(c.def.wall, S.need - siege(g, z.i, c.def).need) : c.def.wall) : z.unit ? c.boost : 0; if (S.need && w) { const can = reach(g, pi, z.i), R0 = risk(g, pi, z.i, S), sure = can >= S.need, part = !sure && z.castle === pi && S.need - can < R.gash; if (sure || part) s = (sure ? 1 : .5) * R0 * Math.min(1, w / S.need) + (w >= S.need ? 1 : 0) - Math.max(0, w - S.need) * .15; else s = -2; }
    else if (c.boost) s = z.castle === pi ? Math.min(R.king - p.king, c.heal) * .9 : 1.4 - D[z.i] * .4; else s = (c.def.grow ? 2.4 : .4) + val(z) * .15 - (D[z.i] > 1 ? 2 : 0) - z.defs.length * 1.2;
  } else if (c.t === 'army') { const n = c.army.str + (p.hero === 'hollow' ? 1 : 0); if (z.o >= 0 && z.o !== pi) s = strike(g, pi, z, n, 1, c.army.siege, follow(g, pi, card), c.k); else { const S = siege(g, z.i); s = n * .55 + (z.o < 0 ? val(z) + near(g, z.i).filter(i => g.tiles[i].o !== pi).length * .2 : 1.2 - D[z.i] * 1.2 - (z.unit ? 1 : 0)) + (S.need ? (n >= S.need ? risk(g, pi, z.i, S) : -n) : 0) + (c.army.rush ? .8 : 0); } }
  else if (c.settle) s = val(z) + near(g, z.i).map(i => g.tiles[i]).filter(q => q.o < 0 && !q.dead).sort((a, b) => !!b.land - !!a.land).slice(0, 2).reduce((n, q) => n + val(q), 0);
  else if (c.t === 'spell' || c.t === 'storm') { const S = c.storm || c.spell; s = strike(g, pi, z, c.c, 0, 0, follow(g, pi, card), c.k); if (S.raise && z.castle < 0 && c.c > guard(g, z, 0, c.k)) s += val(z) * 1.3 + S.raise * .5; if (S.loot || S.cheer) s += .8; if (S.wide) for (const i of near(g, z.i)) { const q = g.tiles[i]; if (q.castle >= 0) continue; const h = q.unit ? q.unit.str : 0, v = S.wide > guard(g, q) ? h * .8 + (S.wash && q.o >= 0 && !h ? 1 : 0) : S.wide * .25; if (h || q.defs.length || S.wash) s += q.o === pi ? -v * 1.2 : q.o < 0 ? 0 : v; } if (S.dead && z.castle < 0) s += (LV[z.land] || .8) * .8; if (S.jump) s += 1; if (S.drain) s += Math.min(S.drain, R.king - p.king) * .4; if (c.t === 'storm') s += 2.2; }
  else if (card.id === 'crow') s = g.players[t.p].hand.length || g.players[t.p].handN ? 3 : -1; else if (card.id === 'tea') s = Math.min(...p.dice) < 11 ? 9 : 2; else if (card.id === 'page') s = p.hand.length <= 8 ? 5 : 0;
  else if (card.id === 'horn') s = g.tiles.filter(q => q.o === pi && q.unit).length * 1.1 - 1; else if (card.id === 'hiccup') s = g.tiles.filter(q => q.o === t.p && q.unit).length * .9 - .5;
  else if (card.id === 'banish') s = z.unit.str * .5 - .5 + (g.storms.some(q => q.to === pi && q.from === z.i) ? z.unit.str * .7 : 0) + (z.land ? 1 : 0);
  return s - k * .24 + (Math.random() - .5) * (2 / skill);
}

export function botAct(g, pi, skill = 1, save = .3) {
  const p = g.players[pi]; if (g.phase === 'roll') return { t: 'roll' };
  if (p.fever >= R.feverMax) { const h = HEROES[p.hero]; if (h.ultTarget === 'player') { const f = g.players.filter(q => q.alive && q.i !== pi).sort((a, b) => space(g, b.i) - space(g, a.i))[0]; return { t: 'ult', tg: { p: f.i } }; } return { t: 'ult' }; }
  const D = pull(g, pi); let best = null, bs = save + Math.max(0, R.lock - p.lock) * .25; const go = (s, a) => { if (s > bs) { bs = s; best = a; } };
  for (const z of g.tiles) if (z.o === pi && z.unit) for (const [to, way] of ways(g, pi, z.i)) go(moveScore(g, pi, z.i, to, D) + (z.unit.fly ? 0 : way.slice(0, -1).reduce((n, i) => n + (g.tiles[i].o < 0 ? val(g.tiles[i]) : 0), 0)) + Math.random() / skill, { t: 'move', from: z.i, to });
  for (const card of p.hand) { if (cost(g, p, card) > p.mana) continue; if (CARDS[card.id].target === 'none') go(score(g, pi, card, null, skill, D), { t: 'play', u: card.u }); else for (const t of targets(g, pi, card)) go(score(g, pi, card, t, skill, D), { t: 'play', u: card.u, tg: t }); }
  for (const i of troops(g, pi)) { const z = g.tiles[i]; go(val(z) * .8 + near(g, i).filter(k => g.tiles[k].o !== pi).length * .15 - .5, { t: 'troops', to: i }); }
  if (best) return best; if (!g.easy && p.mana >= redreamCost(p) + 2 && p.hand.length < 7) return { t: 'redream' }; return { t: 'end' };
}
