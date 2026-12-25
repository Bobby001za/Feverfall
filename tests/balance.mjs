// Bots play each other so the numbers in data.js can be checked. npm run balance
import { newGame, act } from '../js/engine.js'; import { botAct } from '../js/bot.js'; import { HEROES, CARDS } from '../js/data.js';
const H = Object.keys(HEROES), N = +process.env.N || 2500;
for (const k of (process.env.K || '2,3,4').split(',').map(Number)) { const w = {}, pl = {}, seat = Array(k).fill(0); let rounds = 0, max = 0, draws = 0, coll = 0; const cw = {}, cp = {};
  for (let s = 1; s <= N; s++) { const hs = [...H].sort(() => Math.random() - .5).slice(0, k), g = newGame(hs.map(h => ({ name: h, hero: h, bot: 1 })), s * 7 + k); const used = hs.map(() => new Set()); while (g.phase !== 'over') { const a = botAct(g, g.turn, 2), t = g.turn; if (a.t === 'play') used[t].add(g.players[t].hand.find(c => c.u === a.u).id); act(g, t, a); }
    hs.forEach(h => pl[h] = (pl[h] || 0) + 1); if (g.winner < 0) draws++; else { w[hs[g.winner]] = (w[hs[g.winner]] || 0) + 1; seat[g.winner]++; } rounds += g.round; max = Math.max(max, g.round); if (g.round > 9) coll++; used.forEach((u, i) => u.forEach(c => { cp[c] = (cp[c] || 0) + 1; if (i === g.winner) cw[c] = (cw[c] || 0) + 1; })); }
  console.log(`${k} players: ${(rounds / N).toFixed(1)} rounds (max ${max}), collapse ${(coll / N * 100).toFixed(0)}%, draws ${draws}`, 'heroes', Object.fromEntries(H.map(h => [h, (w[h] / pl[h] * 100).toFixed(0) + '%'])), 'seats', seat.map(x => (x / N * 100).toFixed(0) + '%').join(' '));
  if (k === 2) console.log(Object.keys(CARDS).map(c => c + ' ' + (cw[c] / cp[c] * 100).toFixed(0)).join(', ')); }
