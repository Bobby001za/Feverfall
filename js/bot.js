// A sleepy but decent opponent. It only looks at things a human in its seat could see.
import { CARDS, HEROES, RULES as R } from './data.js';
import { cost, targets, worth, redreamCost, ways, forecast, near, map, locked, space, open, outlook, doom } from './engine.js';
const LV = { door: 5, well: 3.5, farm: 3, camp: 2.4 }, val = t => t.dead ? .15 : 2.2 + (LV[t.land] || 0);

/** The strongest enemy army that could walk in here next turn. */
function threat(g, pi, t) { let m = 0; const M = map(g.n); for (const z of g.tiles) if (z.unit && z.o !== pi && M.dist(z.i, t.i) <= (z.unit.move || R.move)) { if (t.zone === pi && !open(g, z.o, pi) && !z.unit.siege) continue; m = Math.max(m, z.unit.str); } return m; }
function guard(t) { return (t.unit ? t.unit.str + (t.hi ? R.hill : 0) : 0) + t.defs.reduce((n, d) => n + worth(d) * .9, 0); }
/** How far each space is from something worth taking. */
function pull(g, pi) { const d = g.tiles.map(t => t.o !== pi && !t.peak && !locked(g, pi, t) ? 0 : 99), q = g.tiles.filter(t => !d[t.i]).map(t => t.i); for (let k = 0; k < q.length; k++) for (const b of near(g, q[k])) if (d[b] === 99 && g.tiles[b].o === pi) { d[b] = d[q[k]] + 1; q.push(b); } return d; }
function prey(g, pi) { return g.players.filter(q => q.alive && q.i !== pi && open(g, pi, q.i)).sort((a, b) => a.king - b.king)[0]; }

function takes(g, pi, u, t) {
  if (t.o < 0) return val(t) + near(g, t.i).filter(i => g.tiles[i].o !== pi).length * .22; const f = forecast(g, u, t);
  if (t.castle >= 0 && t.castle === t.o) return f.win ? 200 : f.stopped ? 1 : f.king * 1.3 - u.str * .35 + 1; const w = t.defs.reduce((n, d) => n + worth(d), 0);
  if (f.win) return val(t) + 1.8 + f.kill * .75 + w * .25 - (u.str - f.left) * .45; if (f.stopped) return w * .5 - (u.str - f.left) * .5 - 1; return f.kill * .7 - u.str * .75 + w * .1;
}
function moveScore(g, pi, from, to, D, P) {
  const a = g.tiles[from], b = g.tiles[to], u = a.unit, th = threat(g, pi, a), M = map(g.n), left = a.zone === pi ? 1.5 : 1; let s = th && u.str + 2 >= th ? -val(a) * .45 * left : 0; const c = P && P.castle; if (P) s += (M.dist(from, c) - M.dist(to, c)) * 1.5;
  if (g.storms.length) s += (Math.min(doom(g, pi, from), u.str) - Math.min(doom(g, pi, to), u.str)) * .7;
  if (b.o !== pi) return s + takes(g, pi, u, b); if (b.unit && b.unit.str + u.str > R.most) return -9; const tb = threat(g, pi, b); return s + (D[from] - D[to]) * .9 - .5 + (b.unit ? (D[to] <= 1 ? .5 : -.2) : 0) + (tb > guard(b) && tb <= guard(b) + u.str ? val(b) * .6 : 0);
}
export function score(g, pi, card, t, skill = 1, D = pull(g, pi), P = prey(g, pi)) {
  const p = g.players[pi], c = CARDS[card.id], k = cost(g, p, card), z = t && t.i !== undefined ? g.tiles[t.i] : null; let s = 0;
  if (c.def) { const th = threat(g, pi, z), have = guard(z), v = worth(c.def); s = Math.min(Math.max(0, th - have), v) * 1.1 + val(z) * .3 + (z.castle === pi ? (g.players.some(q => q.alive && q.i !== pi && open(g, q.i, pi)) ? 3.5 : -2) : 0) + (D[z.i] <= 1 ? 1 : -2.5) - z.defs.length * 1.5 + (z.unit ? .8 : 0); const st = g.storms.find(q => q.to === pi && q.i === z.i); if (st) { const o = outlook(g, st), soak = c.def.ward || c.def.mirror || c.def.spellproof ? o.n : Math.min(o.n, c.def.wall || 0); if (o.hp) s += Math.min(soak, o.hp) * .7 + (o.dies && soak > o.n - o.hp ? (z.castle === pi ? 60 : o.hp * .4) : 0); } }
  else if (c.t === 'army') { const a = c.army; s = a.str * .5 + (z.o < 0 ? val(z) + near(g, z.i).filter(i => g.tiles[i].o !== pi).length * .2 : 1.4 - D[z.i] * 1.2 - (z.unit ? 1.6 : 0)); const th = threat(g, pi, z); if (th > guard(z) + a.str) s -= a.str * .3; else if (th > guard(z)) s += val(z) * .7; if (P) s -= map(g.n).dist(z.i, P.castle) * .6; if (a.rush) { let b = 0; for (const i of near(g, z.i)) if (!locked(g, pi, g.tiles[i]) && g.tiles[i].o !== pi) b = Math.max(b, takes(g, pi, a, g.tiles[i])); s += b * .6; } if (a.siege && !P) s += .6; }
  else if (c.settle) { s = val(z) + near(g, z.i).map(i => g.tiles[i]).filter(q => q.o < 0).sort((a, b) => !!b.land - !!a.land).slice(0, 2).reduce((n, q) => n + val(q), 0); }
  else if (c.boost) s = z.castle === pi ? Math.min(R.king - p.king, 5) * 1.1 : 2.4 + (threat(g, pi, z) ? 1 : 0) - D[z.i] * .4;
  else if (c.t === 'spell') { const sp = c.spell; if (sp.all) s = g.tiles.filter(q => q.o === t.p && q.unit && !locked(g, pi, q)).reduce((n, q) => n + Math.min(2, q.unit.str) * 1.0, 0); else { const w = z.defs.reduce((n, d) => n + worth(d), 0), wall = sp.pierce ? 0 : z.defs.reduce((n, d) => n + (d.wall || 0), 0), ban = z.defs.some(d => d.ward || d.mirror || d.spellproof); let n = sp.dmg + (sp.burn || 0) * (sp.turns || 0) * .7 || 0; if (sp.rust) s = w * .9; else if (ban) s = 1; else { n = Math.max(0, n - wall); const h = z.castle === z.o && !z.unit ? g.players[z.o].king : z.unit?.str || 0; s = Math.min(n, h) * .95 + (z.unit && n >= h ? 2 : 0) + (z.castle === z.o ? (n >= h ? 200 : 1.5) : 0) + (sp.scorch && n >= h ? 2 + (LV[z.land] || 0) * .5 : 0); } if (sp.drain) s += Math.min(4, R.king - p.king); } }
  else if (c.t === 'storm') { const S = c.storm, one = (q, n) => { const w = Math.max(0, n - q.defs.reduce((m, d) => m + (d.wall || 0), 0)), h = q.unit ? q.unit.str : 0; return (q.o === pi ? -1.1 : 1) * Math.min(w, h) * (n >= S.dmg ? .72 : .8); }; s = one(z, S.dmg); if (z.castle === z.o) { const o = g.players[z.o].king; s = S.dmg >= o ? 45 : S.dmg * .75; } if (z.defs.some(d => d.ward || d.mirror || d.spellproof)) s = 1; if (S.wide) for (const i of near(g, z.i)) if (g.tiles[i].castle < 0) s += one(g.tiles[i], S.wide) + (S.wash && g.tiles[i].o >= 0 && g.tiles[i].o !== pi && !g.tiles[i].unit ? .9 : 0); if (z.unit) s += 1.5; if (S.dead && z.castle < 0) s += LV[z.land] || .8; s += k * .1; }
  else if (card.id === 'crow') s = g.players[t.p].hand.length || g.players[t.p].handN ? 4 : -1; else if (card.id === 'tea') s = p.hand.length > 1 ? 9 : 1; else if (card.id === 'page') s = p.hand.length <= 7 ? 7 : 1;
  else if (card.id === 'horn') s = g.tiles.filter(q => q.o === pi && q.unit).length * 1.7 - 1; else if (card.id === 'hiccup') s = g.tiles.filter(q => q.o === t.p && q.unit).length * 1.1 - .5;
  else if (card.id === 'banish') s = z.unit.str * .5 - .5 + (near(g, z.i).some(i => g.tiles[i].o === pi) ? 1.5 : 0) + (z.land ? 1 : 0);
  return s - k * .33 + (Math.random() - .5) * (2 / skill);
}

export function botAct(g, pi, skill = 1) {
  const p = g.players[pi]; if (g.phase === 'roll') return { t: 'roll' };
  if (p.fever >= R.feverMax) { const h = HEROES[p.hero]; if (h.ultTarget === 'player') { const f = g.players.filter(q => q.alive && q.i !== pi).sort((a, b) => space(g, b.i) - space(g, a.i))[0]; return { t: 'ult', tg: { p: f.i } }; } return { t: 'ult' }; }
  const D = pull(g, pi), P = prey(g, pi); let best = null, bs = .3; const go = (s, a) => { if (s > bs) { bs = s; best = a; } };
  for (const z of g.tiles) if (z.o === pi && z.unit) for (const [to, way] of ways(g, pi, z.i)) go(moveScore(g, pi, z.i, to, D, P) + (z.unit.fly ? 0 : way.slice(0, -1).reduce((n, i) => n + (g.tiles[i].o < 0 ? val(g.tiles[i]) : 0), 0)) + Math.random() / skill, { t: 'move', from: z.i, to });
  for (const card of p.hand) { if (cost(g, p, card) > p.mana) continue; if (CARDS[card.id].target === 'none') go(score(g, pi, card, null, skill, D, P), { t: 'play', u: card.u }); else for (const t of targets(g, pi, card)) go(score(g, pi, card, t, skill, D, P), { t: 'play', u: card.u, tg: t }); }
  if (best) return best; if (p.mana >= redreamCost(p) + 2 && p.hand.length < 7) return { t: 'redream' }; return { t: 'end' };
}
