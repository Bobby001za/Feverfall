// The coach on the screen: says what to do, points at it, and can do it for you.
import { STEPS, allowed, cardOf } from './lesson.js';
import { sfx } from './audio.js';
const $ = s => document.querySelector(s), HAND = '<svg viewBox="0 0 32 40" aria-hidden="true"><path d="M11 3c0-3 5-3 5 0v13l1-1c1-2 4-1 4 1 1-2 4-1 4 1 1-1 4-1 4 2v9c0 6-4 11-10 11-5 0-8-2-10-6L3 23c-2-3 2-6 4-3l4 4z" fill="#fbf7ff" stroke="#140b22" stroke-width="2.600" stroke-linejoin="round"/></svg>';

export class Tutor {
  /** act(a) plays an action, look(where) moves the camera, done(again) ends the lesson. */
  constructor(ui, { act, look, done, screen }) {
    Object.assign(this, { ui, act, look, done, screen, n: -1, sent: false, auto: false, busy: true, pace: 1 }); const e = this.e = document.createElement('div'); e.id = 'coach'; document.body.classList.add('lesson');
    e.innerHTML = `<img src="assets/cards/hero_wizard.webp" alt=""><div><small></small><p></p><div class="row"></div></div>`; document.body.append(e); const h = this.h = document.createElement('div'); h.className = 'pointer'; h.innerHTML = HAND; document.body.append(h); h.hidden = true;
    this.box('Mumblewick', 'Welcome! I will take you through your first turns in a <b>real game against a bot</b>. Do you want to play along, or watch me first?', [['Let me play', () => this.go(false), 'gold'], ['Show me', () => this.go(true), 'dim'], ['Back', () => this.done('home'), 'dim']]); this.t0 = performance.now(); const tick = () => { if (this.dead) return; this.point(); requestAnimationFrame(tick); }; tick();
  }
  box(head, text, buttons = []) { const e = this.e; e.querySelector('small').textContent = head; e.querySelector('p').innerHTML = text; const r = e.querySelector('.row'); r.innerHTML = ''; for (const [t, f, c] of buttons) { const b = document.createElement('button'); b.className = 'btn ' + c; b.textContent = t; b.onclick = () => { sfx('tap'); f(); }; r.append(b); } }
  get step() { return STEPS[this.n]; }
  get v() { return this.ui.v; }
  go(auto) { this.auto = auto; this.next(); }
  /** The screen has caught up with the game. */
  tick() { if (this.dead || this.n < 0 || !this.v) return; const mine = this.v.turn === this.v.me && this.v.phase !== 'over'; if (!mine) { this.busy = true; return; } if (this.sent) { this.sent = false; this.next(); } else this.busy = false; }
  next() {
    clearTimeout(this.tm); this.n++; const s = this.step, v = this.v; if (!s) return this.done('play'); if ((s.want && !s.want(v)) || s.skip?.(v)) return this.next(); this.busy = false; this.placed = false; if (s.view) this.look(s.view); this.t0 = performance.now(); sfx('step');
    const head = `Step ${this.n + 1} of ${STEPS.length}`, stop = ['Skip', () => this.done('play'), 'dim'];
    if (s.last) return this.box('Well done', s.say, [['Finish this game', () => this.done('play'), 'gold'], ['Back to the start', () => this.done('home'), 'dim']]);
    this.box(head, s.say, this.auto ? [['Let me play', () => { this.auto = false; this.n--; this.next(); }, 'gold'], stop] : s.want ? [['Show me', () => this.demo(), 'dim'], stop] : [['Next', () => this.next(), 'gold'], stop]);
    if (this.auto) this.tm = setTimeout(() => (s.want ? this.demo() : this.next()), 1600 + s.say.replace(/<[^>]+>/g, '').length * 42 * this.pace);
  }
  /** Do the step for the player: the hand goes through it once, then it happens. */
  demo() { if (this.busy || this.sent || this.showing) return; this.ui.unselect(); this.showing = true; this.t0 = performance.now(); clearTimeout(this.tm); this.tm = setTimeout(() => { this.showing = false; const a = this.step?.want?.(this.v); if (a && !this.dead) this.act(a); }, 1500); }
  /** Every action of the player comes through here first. */
  gate(a) {
    if (this.dead) return true; const s = this.step; if (!s || !s.want || this.showing) return false; if (allowed(s, a, this.v)) { this.sent = true; this.busy = true; if (s.wait) this.box(`Step ${this.n + 1} of ${STEPS.length}`, s.wait); return true; }
    this.ui.toast(s.no || (a.t === 'end' ? 'Not yet. Do this step first.' : 'Follow the hand first.')); sfx('nope'); return false;
  }
  /** Where the hand goes: from a card, an army or the capital to a space, or just to a button. */
  way() {
    const s = this.step, v = this.v, a = s?.want?.(v); if (!a) return null; const mid = e => { if (!e) return null; const r = e.getBoundingClientRect(); if (!r.width) return null; const y = r.top + Math.min(r.height / 2, 60); for (const k of [.5, .3, .18, .7]) { const x = r.left + r.width * k; if (e.contains(document.elementFromPoint(x, y))) return [x, y]; } return [r.left + r.width / 2, y]; };
    if (a.t === 'roll' || a.t === 'end') return [mid($('#go'))]; const to = this.screen(a.t === 'play' ? a.tg.i : a.to); if (a.t === 'play') { const b = $(`#pick:not([hidden]) [data-c="${a.u}"]`); return b ? [mid(b)] : [mid($(`#hand [data-u="${cardOf(s, v).u}"]`)), to]; } return [this.screen(a.t === 'move' ? a.from : v.players[v.me].castle), to];
  }
  /** Two places for the box. Take the one that covers less of what this step is about. */
  place() {
    const s = this.step, w = (this.way() || []).filter(Boolean), pts = [...w, ...w, ...w, ...(s.spots?.(this.v) || []).filter(i => i !== undefined).map(i => this.screen(i))], n = low => { this.e.classList.toggle('low', low); const b = this.e.getBoundingClientRect(); return pts.filter(([x, y]) => x > b.left - 18 && x < b.right + 18 && y > b.top - 18 && y < b.bottom + 26).length; };
    const a = n(false); if (a && n(true) >= a) n(false);
  }
  point() {
    const s = this.step, h = this.h, off = !s || this.busy || this.sent || document.body.classList.contains('drag') || !$('#modal').hidden; h.hidden = true; if (off) return; const now = performance.now(), ui = this.ui; if (!this.placed && now - this.t0 > 750) { this.placed = true; this.place(); } if (s.spots && now - (this.lit || 0) > 400 && !ui.sel && ui.from === null) { this.lit = now; ui.on.mark?.(s.spots(this.v).filter(i => i !== undefined).map(i => ({ i, c: s.want ? this.v.tiles[i].o === 1 ? '#ff5a4a' : '#8dff6a' : '#ffe14d' }))); }
    const w = this.way(); if (!w || !w[0]) return; h.hidden = false; const T = 1700, k = ((now - this.t0) % T) / T, [a, b] = w; let x = a[0], y = a[1], sc = 1; if (b) { const e = Math.min(1, Math.max(0, (k - .18) / .55)), q = e * e * (3 - 2 * e); x += (b[0] - x) * q; y += (b[1] - y) * q; sc = k > .12 && k < .8 ? .86 : 1; h.style.opacity = k > .88 ? (1 - k) / .12 : Math.min(1, k * 10); } else { sc = 1 - Math.max(0, Math.sin(k * Math.PI * 2)) * .2; h.style.opacity = 1; } h.style.transform = `translate(${x - 14}px,${y - 4}px) scale(${sc})`;
  }
  stop() { this.dead = true; clearTimeout(this.tm); this.e.remove(); this.h.remove(); document.body.classList.remove('lesson'); }
}
