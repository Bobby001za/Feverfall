// Plays the soundtrack and the effects. All of it was made in code too: see sound/.
const TAKES = { tap: 3, card: 3, step: 3, claim: 3, dice: 3, mana: 2, march: 3, hit: 4, soak: 3, boom: 3, fire: 3, ice: 3, zap: 3, thunder: 3, rumble: 2, flood: 2, wind: 2, heal: 2, build: 3, ward: 2, poof: 3, horn: 2, caw: 2, turn: 2, quest: 2, ult: 3, event: 2, nope: 2, alarm: 2, crack: 2, fall: 1, wail: 3, roar: 3, spell: 3, heart: 2, flip: 2 };
/** What plays when. Every piece has two versions, and none comes back before the others had a turn. */
const SCORE = { title: ['title_a', 'title_b'], calm: ['map_a', 'sleepwalk_a', 'fever_a', 'map_b', 'sleepwalk_b', 'fever_b'], war: ['siege_a', 'teeth_a', 'siege_b', 'teeth_b'], dawn: ['dawn_a', 'dawn_b'], won: ['won_a'], lost: ['lost_a'] };
const LOUD = { boom: .5, thunder: .6, ult: .55, fall: .8, alarm: .6, crack: .5, rumble: .4, event: .5, flood: .4 };
const get = k => { try { return localStorage.getItem(k); } catch { return null; } }, put = (k, v) => { try { localStorage.setItem(k, v); } catch {} }, small = matchMedia('(pointer: coarse)').matches;
let ac, out, end, fx, room, mus, duck, on = get('ff-sound') !== 'off', tunes = get('ff-music') !== 'off', mood = null, cur = null, job = 0, since = 0, danger = 0, beat = 0, ghost = 0; const raw = new Map(), ready = new Map(), last = new Map(), bag = new Map(), url = n => `assets/sound/${n}.mp3`;
const load = n => { if (!raw.has(n)) raw.set(n, fetch(url(n)).then(r => { if (!r.ok) throw Error(n); return r.arrayBuffer(); }).catch(() => { raw.delete(n); return null; })); return raw.get(n); };
/** Unpack at a lower rate on phones: it sounds the same there and takes half the memory. */
const unpack = async (n, ch) => { const b = await load(n); if (!b) return null; const O = window.OfflineAudioContext || window.webkitOfflineAudioContext; raw.delete(n); try { return await new Promise((ok, no) => new O(ch, 1, small ? (ch > 1 ? 32000 : 24000) : 44100).decodeAudioData(b, ok, no)); } catch { return null; } };
let distance = 1; /** Turns that have nothing to do with you sound further away. */
export const far = v => { distance = v ? .5 : 1; };
export const soundOn = () => on, musicOn = () => tunes;
export function setSound(v) { on = v; put('ff-sound', v ? 'on' : 'off'); if (fx) fx.gain.value = v ? .62 : 0; if (v) unlock(); }
export function setMusic(v) { tunes = v; put('ff-music', v ? 'on' : 'off'); if (v) { unlock(); if (mood) next(1); } else hush(.6); }
export function unlock() {
  if (!ac) {
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return; ac = new A(); out = ac.createDynamicsCompressor(); out.threshold.value = -9; out.ratio.value = 8; out.attack.value = .003; out.release.value = .2; end = ac.createWaveShaper(); const C = new Float32Array(2049); for (let i = 0; i < 2049; i++) { const x = (i / 1024 - 1) * 1.6; C[i] = Math.abs(x) < .6 ? x : Math.sign(x) * (.6 + .28 * Math.tanh((Math.abs(x) - .6) / .28)); } end.curve = C; const G = ac.createGain(); G.gain.value = .5 / 1.6; out.connect(G); G.connect(end); end.connect(ac.destination); fx = ac.createGain(); fx.gain.value = on ? .62 : 0; fx.connect(out); duck = ac.createGain(); duck.connect(out); mus = ac.createGain(); mus.gain.value = .8; mus.connect(duck);
    // a short, wide room gives the effects a left and a right
    room = ac.createConvolver(); const n = Math.floor(ac.sampleRate * .34), b = ac.createBuffer(2, n, ac.sampleRate); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / n * 5); } room.buffer = b; const w = ac.createGain(); w.gain.value = .3; room.connect(w); w.connect(fx);
    (async () => { for (const k of ['tap', 'card', 'turn', 'dice', 'mana', 'claim', 'march', 'alarm', ...Object.keys(TAKES)]) await Promise.all(Array.from({ length: TAKES[k] }, (_, i) => take(k + (i + 1)))); })(); setInterval(watch, 400); if (mood) next(1.2);
  }
  if (ac.state !== 'running' && !document.hidden) ac.resume().catch(() => {});
}
const take = async n => { if (!ready.has(n)) { ready.set(n, null); const b = await unpack(n, 1); if (b) ready.set(n, b); else ready.delete(n); } return ready.get(n); };
document.addEventListener('visibilitychange', () => { if (!ac) return; if (document.hidden) ac.suspend().catch(() => {}); else ac.resume().catch(() => {}); });

/** Play an effect. v: loudness, pan: -1 left to 1 right, rate: pitch. A new take every time, never quite the same pitch. */
export function sfx(name, { v = 1, pan = 0, rate = 1, at = 0 } = {}) {
  if (!ac || !on || ac.state !== 'running' || document.hidden || !TAKES[name]) return; const now = ac.currentTime, l = last.get(name) || {}; v *= distance; if (now - (l.t ?? -9) < .045 && !at) return;
  const L = Array.from({ length: TAKES[name] }, (_, i) => i + 1).filter(i => ready.get(name + i)); if (!L.length) return; const M = L.length > 1 ? L.filter(i => i !== l.k) : L, k = M[Math.floor(Math.random() * M.length)]; last.set(name, { t: now, k });
  const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = ready.get(name + k); s.playbackRate.value = rate * (1 + (Math.random() - .5) * .09); g.gain.value = v; s.connect(g); if (ac.createStereoPanner && pan) { const p = ac.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(fx); } else g.connect(fx); g.connect(room); s.start(now + at);
  const d = (LOUD[name] || 0) * Math.min(1, v); if (d) { const q = duck.gain; q.cancelScheduledValues(now); q.setTargetAtTime(1 - d, now + at, .03); q.setTargetAtTime(1, now + at + .9, .7); }
}

// ------------------------------------------------------------------ music
/** Tell the music how the game feels: title, calm, war, dawn, won, lost. */
export function score(m, hurt = false, urgent = false) {
  danger = hurt; if (m === mood) return; const t = performance.now(), end = ['won', 'lost', 'title'].includes(m); if (mood === 'war' && m === 'calm' && t - since < 34000) return; // a battle needs time to be felt
  if (mood === 'calm' && m === 'war' && !urgent && t - since < 45000) return; // and so does the quiet before it
  const first = mood === null; mood = m; since = t; if (ac && tunes) next(end || m === 'war' ? .9 : first ? 1 : 2.6);
}
function hush(sec) { job++; if (!cur) return; const { g, s } = cur, t = ac.currentTime; g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, sec / 3); try { s.stop(t + sec * 1.8); } catch {} cur = null; }
function draw(m) { let b = bag.get(m); if (!b?.length) { b = SCORE[m].slice().sort(() => Math.random() - .5); if (b.length > 1 && b[b.length - 1] === last.get('tune')) b.reverse(); bag.set(m, b); } const n = b.pop(); last.set('tune', n); return n; }
async function next(fade) {
  const me = ++job, m = mood, n = draw(m); const b = await unpack(n, 2); if (me !== job || !tunes || m !== mood) return; if (!b) { cur = null; since = performance.now(); return; } hush(fade); job = me;
  const s = ac.createBufferSource(), g = ac.createGain(), t = ac.currentTime + .05; s.buffer = b; s.connect(g); g.connect(mus); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + Math.min(fade, 1.6)); s.start(t); cur = { s, g, n, end: t + b.duration }; s.onended = () => { g.disconnect(); };
}
/** Keeps the music going, and lets the dark make a noise of its own now and then. */
function watch() {
  if (ac.state !== 'running' || document.hidden) return; const t = ac.currentTime; if (tunes && mood && cur && t > cur.end - 3.4 && !cur.asked) { if (!['won', 'lost'].includes(mood)) { cur.asked = true; next(3); } else if (t > cur.end - .2) { cur.asked = true; mood = 'title'; next(2); } }
  if (danger && mood !== 'title' && t - beat > 1.25) { beat = t; sfx('heart', { v: .4 }); }
  if (['calm', 'title'].includes(mood)) { if (!ghost) ghost = t + 14; else if (t > ghost) { ghost = t + 16 + Math.random() * 26; const [n, v, r] = [['wind', .3, .9], ['wail', .13, .7], ['caw', .16, .85], ['turn', .16, .6], ['wind', .25, 1.2], ['roar', .07, .6], ['heart', .3, .85]][Math.floor(Math.random() * 7)]; sfx(n, { v, rate: r, pan: Math.random() * 1.8 - .9 }); } }
}
export const nowPlaying = () => ({ mood, tune: cur?.n || null, state: ac?.state, loaded: [...ready.values()].filter(Boolean).length, left: cur ? cur.end - ac.currentTime : 0, bus: end, ac });
