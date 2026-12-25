// A closer look than balance.mjs: do defences matter, do leads change, does every rule get used? K=2 N=200 node tests/playtest.mjs
import { newGame, act, space, targets, moves, cost } from '../js/engine.js'; import { botAct } from '../js/bot.js'; import { CARDS, HEROES, RULES, BOARDS } from '../js/data.js';
if (process.env.SET) Object.assign(RULES, JSON.parse(process.env.SET));
if (process.env.HEAD) BOARDS[process.env.K || 2].head = JSON.parse(process.env.HEAD);
const SAVE = process.env.SAVE && +process.env.SAVE; let saver = 0; // SAVE: one seat that would rather bank mana than play weak cards
// STYLE: how one seat plays. spender = throws every card it can pay for anywhere legal, rusher = everything at the nearest capital, reckless = never answers an attack, beginner = sloppy choices
const old = process.env.OLD && await import(process.env.OLD); // OLD + STYLE=old: an earlier bot.js against the current one
const STYLE = process.env.STYLE, SK = +process.env.SKILL || 2, rnd = a => a[Math.floor(Math.random() * a.length)];
function odd(g, t) {
  if (g.phase === 'roll') return { t: 'roll' }; const p = g.players[t], opts = []; if (STYLE === 'beginner') return botAct(g, t, .25); if (STYLE === 'old') return old.botAct(g, t, 2);
  for (const c of p.hand) { if (cost(g, p, c) > p.mana) continue; const C = CARDS[c.id], T = C.target === 'none' ? [undefined] : targets(g, t, c); for (const tg of T) { const z = tg?.i !== undefined ? g.tiles[tg.i] : null, cap = z && z.castle >= 0 && z.o === z.castle && z.o !== t; if (STYLE === 'rusher' && z && z.o >= 0 && z.o !== t && !cap) continue; opts.push([cap && STYLE === 'rusher' ? 9 : 1, { t: 'play', u: c.u, tg }]); } }
  if (STYLE === 'spender') for (const z of g.tiles) if (z.o === t && z.unit) for (const to of moves(g, t, z.i)) if (!(g.tiles[to].o === t && g.tiles[to].unit)) opts.push([1, { t: 'move', from: z.i, to }]);
  if (STYLE === 'reckless') { const s = g.storms; g.storms = s.filter(x => x.to !== t); const a = botAct(g, t, 2); g.storms = s; return a; }
  if (!opts.length) return { t: 'end' }; const top = Math.max(...opts.map(o => o[0])); if (STYLE === 'rusher' && top < 9) return botAct(g, t, 2); return rnd(opts.filter(o => o[0] === top))[1];
}
const H = Object.keys(HEROES), N = +process.env.N || 150, k = +process.env.K || 2, S = {}, add = (a, n = 1) => S[a] = (S[a] || 0) + n, w = {}, pl = {}, seat = Array(k).fill(0), lens = [];
for (let s = 1; s <= N; s++) {
  const hs = [...H].sort(() => Math.random() - .5).slice(0, k), g = newGame(hs.map(h => ({ name: h, hero: h, bot: 1 })), s * 31 + k, { easy: !!process.env.EASY }); let lead = -1, mid = -1, i = 0;
  while (g.phase !== 'over') {
    const t = g.turn, a = STYLE && t === s % k ? odd(g, t) : botAct(g, t, SK, SAVE !== undefined && t === s % k ? SAVE : .3), p = g.players[t], hand = p.hand.length; if (a.t === 'end') { add('turns'); add('rolled', p.rolled); add('left', p.mana); add('played', p.played); add('hand', hand); if (!p.played) add('idle'); }
    const r = act(g, t, a); if (!r.ok) throw Error(r.why); if (++i > 6000) throw Error('stuck');
    for (const e of r.events) { if (e.t === 'aim') { add('aim_' + e.s.kind); if (g.tiles[e.s.i].castle >= 0) add('atcapital'); } if (e.t === 'strike' && !e.home) { add('land'); add(e.held ? 'held' : 'through'); add((e.held ? 'held_' : 'through_') + e.kind); } if (e.t === 'bank') add('lockup', e.up); if (e.t === 'crack') add('crack', e.n); if (e.t === 'out') add('out'); if (e.t === 'dead') add('dead'); if (e.t === 'king') add('kingdmg', e.n);
      if (e.t === 'turn' && e.p === g.players.findIndex(p => p.alive)) { const o = g.players.map((p, i) => [p.alive ? space(g, i) : 0, i]).sort((a, b) => b[0] - a[0]); if (o[0][0] > o[1][0]) { if (lead >= 0 && lead !== o[0][1]) add('leadchange'); lead = o[0][1]; } if (g.round === 5) mid = lead; } }
  }
  if (mid >= 0) { add('mid'); if (mid !== g.winner) add('comeback'); } add('lock', g.players[g.winner].lock); hs.forEach(h => pl[h] = (pl[h] || 0) + 1); w[hs[g.winner]] = (w[hs[g.winner]] || 0) + 1; seat[g.winner]++; if (g.winner === s % k) saver++; lens.push(g.round); if (g.by === 'space') add('dawn');
}
const f = (a, b, d = 1) => ((S[a] || 0) / b).toFixed(d), pc = (a, b) => Math.round((S[a] || 0) / b * 100) + '%'; lens.sort((a, b) => a - b);
console.log(`${k}p ${process.env.SET || ''} | rounds ${lens[N * .1 | 0]}/${lens[N * .5 | 0]}/${lens[N * .9 | 0]} dawn ${pc('dawn', N)} kings ${f('out', N, 2)} | seats ${seat.map(x => Math.round(x / N * 100)).join('/')} | ${H.map(h => h + ' ' + Math.round((w[h] || 0) / pl[h] * 100)).join(' ')}\n   a turn: roll ${f('rolled', S.turns)} unspent ${f('left', S.turns)} cards ${f('played', S.turns)} hand after ${f('hand', S.turns)} no card ${pc('idle', S.turns)} | attacks a game ${f('land', N)}: stopped ${pc('held', S.land)} (march ${pc('held_march', (S.held_march || 0) + S.through_march)} card ${pc('held_card', (S.held_card || 0) + S.through_card)} spell ${pc('held_spell', (S.held_spell || 0) + S.through_spell)} storm ${pc('held_storm', (S.held_storm || 0) + S.through_storm)}) at capitals ${pc('atcapital', S.land)} | storms ${f('aim_storm', N)} dead land ${f('dead', N)} | capital upgrades ${f('lockup', N)} cracks ${f('crack', N)} winner walls ${f('lock', N)} | lead changes ${f('leadchange', N)} comeback from behind at round 5 ${pc('comeback', S.mid)}${SAVE !== undefined || STYLE ? ` | THE ${STYLE || 'SAVER ' + SAVE} WINS ${Math.round(saver / N * 100)}%` : ''}`);
