// The tutorial, without any graphics: a real game against a bot whose first turns are planned, and what to do at each step.
import { targets, troops, moves, near, around, guard, map, siege } from './engine.js';

/** With this seed the dice are kind enough for every step. tests/engine.test.mjs plays the whole lesson. */
export const SEED = 1217;
const HAND = ['skeletons', 'watchtower', 'lantern', 'dread'], FOE = ['skeletons', 'goblins'];

/** Give both players the cards the lesson talks about. */
export function setup(g) {
  const take = id => g.deck.splice(g.deck.findIndex(c => c.id === id), 1)[0]; for (const p of g.players) g.deck.unshift(...p.hand.splice(0));
  g.players[0].hand = HAND.map(take); g.players[1].hand = FOE.map(take); g.players.forEach(p => { p.seen = []; }); g.deck.push(take('train'));
}
const mine = (v, id) => v.players[0].hand.find(c => c.id === id), sort = (L, f) => L.map(x => [f(x), x]).sort((a, b) => b[0] - a[0]).map(x => x[1]);
const spots = (v, id) => { const c = mine(v, id); return c ? targets(v, 0, c).map(t => t.i) : []; }, play = (v, id, i) => (i === undefined || !mine(v, id) ? null : { t: 'play', u: mine(v, id).u, tg: { i } });
const free = (v, i) => v.tiles[i].o < 0 && !v.tiles[i].dead, inland = (v, i) => map(v.n).dist(i, v.players[0].castle), attacked = v => v.storms.find(s => s.to === 0)?.i;
const walker = v => sort(v.tiles.filter(t => t.o === 0 && t.unit && moves(v, 0, t.i).some(i => free(v, i))), t => (t.unit.id === 'skeletons' ? 5 : 0) - (v.storms.some(s => s.i === t.i) ? 9 : 0))[0];
const doorstep = v => near(v, v.players[1].castle).filter(i => v.tiles[i].o === 1 && guard(v, v.tiles[i], 0, 'ghost') < 7);

/** What the other king does while the lesson lasts. undefined: play like a normal bot. */
export function script(g, i) {
  if (i !== 1 || g.lesson === 0) return; if (g.phase === 'roll') return { t: 'roll' }; const p = g.players[1], has = id => p.hand.find(c => c.id === id);
  if (g.round === 1) {
    const a = has('goblins'), at = a && targets(g, 1, a).find(t => g.tiles[t.i].o < 0); if (at) return { t: 'play', u: a.u, tg: at };
    const s = has('skeletons'), z = g.tiles.filter(t => t.o === 0 && t.castle < 0 && !t.unit && !t.defs.length).sort((x, y) => inland(g, x.i) - inland(g, y.i))[0]; if (s && z && !g.storms.length) return { t: 'play', u: s.u, tg: { i: z.i } };
  }
  const go = troops(g, 1); return go.length && p.mana > 3 ? { t: 'troops', to: go[0] } : { t: 'end' };
}

/** say: what the coach tells. want: a good action. ok: may the player do this instead? spots: spaces to light up. view: home or all. */
export const STEPS = [
  { say: 'This is <b>your land</b>. It has your colour and your flags. Hold more land than the others when dawn comes, after round 12, and you win.', spots: v => v.tiles.filter(t => t.o === 0).map(t => t.i), view: 'home' },
  { say: 'It is your turn. <b>Roll the dice.</b> What you roll is the mana you can spend this turn.', want: () => ({ t: 'roll' }), ok: a => a.t === 'roll' },
  { say: 'Now take some land. <b>Drag the Skeleton Army</b> onto free land beside yours.', card: 'skeletons', spots: v => spots(v, 'skeletons').filter(i => free(v, i)), want(v) { return play(v, 'skeletons', sort(this.spots(v), i => near(v, i).filter(k => free(v, k)).length)[0]); }, no: 'Drop the Skeleton Army on a glowing space.', view: 'home' },
  { say: 'A <b>stronghold</b> takes the free land around it too. <b>Drag the Nosy Watchtower</b> onto a glowing space.', card: 'watchtower', spots: v => sort(spots(v, 'watchtower').filter(i => free(v, i)), i => around(v, v.tiles[i]).length).slice(0, 5), want(v) { return play(v, 'watchtower', this.spots(v)[0]); }, no: 'Drop the Watchtower on a glowing space.', view: 'home' },
  { say: 'Some mana left? <b>Drag from your capital</b> to free land near it. Your troops take it for 2 mana.', spots: v => troops(v, 0), want: v => { const i = troops(v, 0)[0]; return i === undefined ? null : { t: 'troops', to: i }; }, ok: a => a.t === 'troops', no: 'Drag from your capital to a glowing space.', view: 'home' },
  { say: 'Good. Now <b>end your turn</b>. Mana you did not spend makes your walls stronger.', want: () => ({ t: 'end' }), ok: a => a.t === 'end', wait: 'Now the other king has a turn. Watch closely.' },
  { say: '<b>You are under attack!</b> The red number is what you must add to stop it. Attacks wait until your turn ends, so you have time. <b>Roll first.</b>', spots: v => [attacked(v)], want: () => ({ t: 'roll' }), ok: a => a.t === 'roll', view: 'home' },
  { say: 'Skeletons are <b>ghosts</b>. Grandma\'s Lantern is a <b>counter</b>: it blocks double against ghosts, so 2 becomes 4. <b>Put it on the space under attack.</b>', card: 'lantern', spots: v => [attacked(v)], want: v => play(v, 'lantern', attacked(v)), no: 'Put the Lantern on the space with the red number.', skip: v => !siege(v, attacked(v) ?? 0).need, view: 'home' },
  { say: 'Safe! Armies can walk, too, and free land they cross becomes yours. <b>Drag the glowing army</b> to free land.', spots: v => { const t = walker(v); return t ? [t.i, ...moves(v, 0, t.i).filter(i => free(v, i))] : []; }, want: v => { const t = walker(v); return t ? { t: 'move', from: t.i, to: sort(moves(v, 0, t.i).filter(i => free(v, i)), i => inland(v, i))[0] } : null; }, ok: (a, v) => a.t === 'move' && free(v, a.to), no: 'Drag your army to free land.', view: 'home' },
  { say: 'Time to attack. You can hit <b>any enemy space you like</b>. <b>Drag the Dread Knights</b> onto land beside their castle.', card: 'dread', spots: doorstep, want: v => play(v, 'dread', doorstep(v)[0]), no: 'Choose a glowing space beside their castle.', view: 'all' },
  { say: 'It says <b>Hits</b>: your 7 beats what stands there. They get one turn to answer, then it lands. <b>End your turn.</b>', want: () => ({ t: 'end' }), ok: a => a.t === 'end', wait: 'If they do not defend, that land is yours.' },
  { say: 'You took it! Your flag stands beside their castle. You also got <b>4 new cards</b>, as after every round. <b>Roll again.</b>', want: () => ({ t: 'roll' }), ok: a => a.t === 'roll', view: 'all' },
  { say: 'You hold land beside their capital, so now you can hit <b>the king himself</b>. What gets past the walls hurts him. <b>Drag the Ghost Train</b> onto their castle.', card: 'train', spots: v => [v.players[1].castle], want: v => play(v, 'train', v.players[1].castle), no: 'Drop the Ghost Train on their castle.', view: 'all' },
  { say: '<b>End your turn</b> and watch it arrive.', want: () => ({ t: 'end' }), ok: a => a.t === 'end', wait: 'Here it comes.' },
  { say: 'A hit! A king with no health left falls, and you take all that land. That is the whole game: <b>take land, defend it, attack</b>. Tap a card at any time to read it.', last: true, view: 'all' },
];
/** Is this the thing the coach asked for? */
export const allowed = (step, a, v) => (step.card ? a.t === 'play' && a.u === mine(v, step.card)?.u && step.spots(v).includes(a.tg?.i) : !!step.ok?.(a, v));
export const cardOf = (step, v) => step.card && mine(v, step.card);
