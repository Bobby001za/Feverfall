// A sleepy but decent opponent. It only looks at things a human in its seat could see.
import { CARDS, HEROES, PLACES, RULES as R } from './data.js';
import { cost, targets, keepOpen, worth, redreamCost } from './engine.js';
const LV = { farm: 3, well: 3.2, camp: 2, keep: 6 };

function incoming(g, pi, k) { return g.marches.filter(m => m.p === pi && m.k === k).reduce((s, m) => s + m.str, 0); }
function guardOf(x, m) { let t = 0; for (const d of x.defs) t += (m?.fly ? 0 : d.wall || 0) + (m?.ghost ? 0 : d.uses > 0 ? (m?.tough ? d.tower / 2 : d.tower || 0) : 0) + (d.ward || d.mirror ? 9 : 0); return t; }

export function score(g, pi, card, t, skill = 1) {
  const p = g.players[pi], c = CARDS[card.id], k = cost(g, p, card); let s = 0;
  if (c.target === 'own') {
    const x = p.places[t.k], inc = incoming(g, pi, t.k), have = guardOf(x);
    if (c.def) { const need = Math.max(0, inc - have), v = worth(c.def); s = Math.min(need, v) * 1.6 + (need >= x.hp ? 5 : 0) + LV[t.k] * .4 + (have > 8 ? -4 : 1) + (t.k === 'keep' && !keepOpen(p) ? -4 : 0); if (c.def.spellproof && !inc) s += 1; }
    if (c.heal) { const miss = x.hp <= 0 ? 0 : x.max - x.hp; s = x.hp <= 0 ? 9 + LV[t.k] : Math.min(miss, c.heal) * 1.1 + (t.k === 'keep' ? 1 : 0); if (c.rebuild && x.hp > 0) s -= 4; }
  } else if (c.target === 'foe') {
    const q = g.players[t.p], x = q.places[t.k], a = c.army, sp = c.spell, mine = g.marches.filter(m => m.o === pi && m.p === t.p && m.k === t.k).reduce((n, m) => n + m.str, 0);
    let d = a ? Math.max(0, a.str + (p.places.camp.hp > 0 ? 1 : 0) + mine - guardOf(x, a)) : Math.max(0, (sp.dmg || 0) + (sp.burn || 0) * (sp.turns || 0) * .8 + mine - (sp.pierce ? 0 : x.defs.reduce((n, d) => n + (d.wall || 0) + (d.ward || d.mirror ? 9 : 0) + (d.spellproof ? 9 : 0), 0)));
    if (sp?.rust) d += Math.min(8, Math.max(0, ...x.defs.map(worth), 0));
    s = Math.min(d, x.hp) * 1.15 + (d >= x.hp ? (t.k === 'keep' ? 60 : 5) : 0) + (t.k === 'keep' ? 4 : LV[t.k] * .5) + (x.max - x.hp) * .25 - (mine >= x.hp + 2 ? 8 : 0);
    const foes = g.players.filter(z => z.alive && z.i !== pi); if (foes.length > 1) s += (R.keep - q.places.keep.hp) * .08 + (q.places.keep.hp === Math.max(...foes.map(f => f.places.keep.hp)) ? .8 : 0);
    if (sp?.drain) s += Math.min(4, p.places.keep.max - p.places.keep.hp);
  } else if (card.id === 'ravens') { const q = g.players[t.p]; s = PLACES.filter(l => q.places[l].hp > 0 && (l !== 'keep' || keepOpen(q))).length * 2 + 1; }
  else if (card.id === 'crow') s = g.players[t.p].hand.length || g.players[t.p].handN ? 4 : -1;
  else if (card.id === 'tea') s = p.hand.length > 1 ? 9 : 1; else if (card.id === 'page') s = p.hand.length <= 7 ? 8 : 1;
  else if (card.id === 'horn') s = g.marches.filter(m => m.o === pi).length * 3.4 - 1; else if (card.id === 'hiccup') s = g.marches.filter(m => m.p === pi).length * 2.6 - 1;
  else if (card.id === 'banish') s = (g.marches.find(m => m.u === t.m)?.str || 0) - 1;
  return s - k * .55 + (Math.random() - .5) * (3 / skill);
}

export function botAct(g, pi, skill = 1) {
  const p = g.players[pi]; if (g.phase === 'roll') return { t: 'roll' };
  if (p.fever >= R.feverMax) { const h = HEROES[p.hero]; if (h.ultTarget === 'player') { const f = g.players.filter(q => q.alive && q.i !== pi).sort((a, b) => a.places.keep.hp - b.places.keep.hp)[0]; return { t: 'ult', tg: { p: f.i } }; } return { t: 'ult' }; }
  let best = null, bs = .4;
  for (const card of p.hand) { if (cost(g, p, card) > p.mana) continue; const ts = CARDS[card.id].target === 'none' ? [null] : targets(g, pi, card); for (const t of ts) { const s = score(g, pi, card, t, skill); if (s > bs) { bs = s; best = { t: 'play', u: card.u, tg: t }; } } }
  if (best) return best; if (p.mana >= redreamCost(p) + (redreamCost(p) ? 3 : 0) && p.hand.length < 7) return { t: 'redream' }; return { t: 'end' };
}
