// The table: the host's browser runs the rules and tells everyone what happened. Solo games use it too, without a network.
import { newGame, act, viewFor, eventsFor } from './engine.js';
import { botAct } from './bot.js';
import { RULES } from './data.js';
const num = v => Number.isInteger(v) ? v : undefined;
/** Never trust what another browser sends. */
export function cleanAction(a) { if (!a || typeof a !== 'object') return null; const o = { t: String(a.t).slice(0, 10) }; for (const k of ['u', 'from', 'to']) if (a[k] !== undefined) o[k] = num(a[k]); if (a.tg && typeof a.tg === 'object') { o.tg = {}; if (num(a.tg.p) !== undefined) o.tg.p = a.tg.p; if (num(a.tg.i) !== undefined) o.tg.i = a.tg.i; } return o; }
export class Table {
  /** seats: [{name, hero, bot, send(msg)}]  busy(): resolves when the host's own screen has caught up */
  constructor(seats, { busy, online, seed, easy, setup, script }) { this.seats = seats; this.busy = busy; this.online = online; this.g = newGame(seats, seed, { easy }); setup?.(this.g); this.script = script; this.g.ev = []; seats.forEach((s, i) => s.send?.({ t: 'start', view: viewFor(this.g, i), online })); this.next(); }
  do(i, a) { const r = act(this.g, i, cleanAction(a)); if (!r.ok) { this.seats[i].send?.({ t: 'no', why: r.why }); return false; } this.seats.forEach((s, k) => s.send?.({ t: 'ev', events: eventsFor(r.events, k), view: viewFor(this.g, k) })); this.next(); return true; }
  resend(i) { this.seats[i].send?.({ t: 'start', view: viewFor(this.g, i), online: this.online, again: true }); }
  async next() {
    const tk = this.tk = (this.tk || 0) + 1; clearTimeout(this.clock); if (this.g.phase === 'over' || this.dead) return; const i = this.g.turn, s = this.seats[i]; await this.busy(); if (tk !== this.tk || this.dead) return;
    if (s.bot || s.away) { this.clock = setTimeout(() => { if (tk === this.tk && !this.dead && !this.do(i, this.script?.(this.g, i) || botAct(this.g, i, this.g.easy ? 1 : 3))) this.do(i, { t: this.g.phase === 'roll' ? 'roll' : 'end' }); }, 180); return; }
    if (this.online) { if (this.turnOf !== i || this.turnRound !== this.g.round) { this.turnOf = i; this.turnRound = this.g.round; this.until = Date.now() + RULES.turnSeconds * 1000; } this.seats.forEach(z => z.send?.({ t: 'clock', p: i, left: this.until - Date.now() })); this.clock = setTimeout(() => { if (tk !== this.tk || this.dead) return; if (this.g.phase === 'roll') this.do(i, { t: 'roll' }); if (this.g.turn === i) this.do(i, { t: 'end' }); }, Math.max(500, this.until - Date.now())); }
  }
  away(i, v) { this.seats[i].away = v; if (this.g.turn === i) this.next(); }
  stop() { this.dead = true; clearTimeout(this.clock); }
}
