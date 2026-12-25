// A small studio in plain JavaScript: every instrument and effect in Feverfall is made here, from nothing but maths.
import fs from 'fs';
export const SR = 44100, TAU = Math.PI * 2, hz = m => 440 * 2 ** ((m - 69) / 12), clamp = (x, a, b) => Math.min(b, Math.max(a, x));
let S = 1; export const seed = n => { S = (n * 2654435761) >>> 0 || 1; }; export const rnd = () => { S = (S + 0x6d2b79f5) | 0; let t = Math.imul(S ^ (S >>> 15), 1 | S); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export const R = (a, b = 0) => b + (a - b) * rnd(), pick = L => L[Math.floor(rnd() * L.length)];

/** A stereo tape with a second pair of tracks that goes to the reverb. */
export class Tape {
  constructor(sec) { this.n = Math.ceil(sec * SR); for (const k of ['L', 'R', 'A', 'B']) this[k] = new Float32Array(this.n); }
  /** Lay a mono sound on the tape. */
  put(b, t, { v = 1, pan = 0, send = .3 } = {}) { const o = Math.round(t * SR), l = Math.cos((pan + 1) * Math.PI / 4) * v * 1.2, r = Math.sin((pan + 1) * Math.PI / 4) * v * 1.2; for (let i = Math.max(0, -o); i < b.length; i++) { const k = o + i; if (k >= this.n) break; const x = b[i]; this.L[k] += x * l; this.R[k] += x * r; this.A[k] += x * l * send; this.B[k] += x * r * send; } }
}

// ------------------------------------------------------------------ building blocks
export const buf = s => new Float32Array(Math.ceil(s * SR));
export const make = (s, f) => { const b = buf(s); for (let i = 0; i < b.length; i++) b[i] = f(i / SR, i); return b; };
export const white = s => make(s, () => rnd() * 2 - 1);
export const shape = (b, f) => { for (let i = 0; i < b.length; i++) b[i] *= f(i / SR); return b; };
export const add = (a, b, t = 0, v = 1) => { const o = Math.round(t * SR), n = Math.max(a.length, o + b.length), c = n > a.length ? new Float32Array(n) : a; if (c !== a) c.set(a); for (let i = 0; i < b.length; i++) c[o + i] += b[i] * v; return c; };
export const sat = (b, k = 2) => { const n = Math.tanh(k); for (let i = 0; i < b.length; i++) b[i] = Math.tanh(b[i] * k) / n; return b; };
export const peak = b => { let p = 0; for (const x of b) p = Math.max(p, Math.abs(x)); return p; };
export const norm = (b, v = 1) => { const p = peak(b) || 1; for (let i = 0; i < b.length; i++) b[i] *= v / p; return b; };
export const ad = (a, d, c = 1) => t => (t < a ? t / a : Math.exp(-(t - a) / d) ** c), hump = (len, p = 1) => t => (t > len ? 0 : Math.sin(Math.PI * t / len) ** p);
/** A filter whose pitch may move. type: lp, hp, bp */
export function filt(b, f, q = .7, type = 'lp') { let a = 0, c = 0, g = 0, k = 1 / q, a1 = 0; const o = new Float32Array(b.length), F = typeof f === 'function' ? f : () => f; for (let i = 0; i < b.length; i++) { if (i % 16 === 0) { g = Math.tan(Math.PI * clamp(F(i / SR), 15, 19000) / SR); a1 = 1 / (1 + g * (g + k)); } const v3 = b[i] - c, v1 = a1 * a + g * a1 * v3, v2 = c + g * v1; a = 2 * v1 - a; c = 2 * v2 - c; o[i] = type === 'lp' ? v2 : type === 'bp' ? v1 * k : b[i] - k * v1 - v2; } return o; }
/** A sine whose pitch may move. */
export const sweep = (s, f, ph = 0) => { let p = ph; const F = typeof f === 'function' ? f : () => f; return make(s, t => { p += F(t) / SR; return Math.sin(p * TAU); }); };
/** Ringing bodies: [ratio, loudness, seconds] */
export function ring(s, f, parts) { const b = buf(s); for (const [r, v, d] of parts) { const w = TAU * f * r / SR; if (f * r > 17000) continue; const c = 2 * Math.cos(w), k = Math.exp(-1 / (d * SR)); let ph = R(TAU), y1 = Math.sin(ph - w), y2 = Math.sin(ph - 2 * w), e = v; for (let i = 0; i < b.length; i++) { const y = c * y1 - y2; y2 = y1; y1 = y; b[i] += y * e; e *= k; } } const A = Math.min(b.length, 90); for (let i = 0; i < A; i++) b[i] *= i / A; return b; }
const TN = 2048, tabs = new Map();
/** One turn of a wave from its overtones, cut off before they fold back. */
function table(key, m, amp) { const id = key + ':' + Math.round(m); let T = tabs.get(id); if (T) return T; T = new Float32Array(TN + 1); const f = hz(m), K = Math.min(180, Math.floor(15000 / f)); let e = 0; for (let k = 1; k <= K; k++) { const a = amp(k, k * f); if (a < 1e-5) continue; e += a * a; const ph = (k * k * .7 + k * 1.3) % TAU; for (let i = 0; i < TN; i++) T[i] += a * Math.sin(TAU * k * i / TN + ph); } e = Math.sqrt(e) || 1; for (let i = 0; i < TN; i++) T[i] /= e; T[TN] = T[0]; tabs.set(id, T); return T; }
/** Many players holding one note. u goes 0 to 1 through the note; morph(u) blends the two waves. */
function section(tape, t, d, m, { A, B, morph = () => 0, n = 5, det = 9, vib = 10, rate = 5.2, a = .3, r = .5, v = .2, pan = 0, wide = .6, send = .45, late = .03, shape: sh = () => 1, bend = 0 }) {
  for (let j = 0; j < n; j++) {
    const dt = (n > 1 ? (j / (n - 1) - .5) * 2 : 0) * det + R(2, -2), f0 = hz(m + dt / 100), vr = rate * R(1.12, .88), vp = R(TAU), t0 = t + R(late), len = d + r, N = Math.floor(len * SR), o = Math.floor(t0 * SR), p = clamp(pan + (n > 1 ? (((j * 2) % n) / (n - 1) - .5) * 2 * wide : 0), -1, 1), gl = Math.cos((p + 1) * Math.PI / 4), gr = Math.sin((p + 1) * Math.PI / 4), am = R(TAU), ar = R(1.1, .3), g = v / Math.sqrt(n) * R(1.1, .9);
    let ph = R(1), inc = 0, e = 0, de = 0, mo = 0; for (let i = 0; i < N; i++) {
      if (i % 32 === 0) { const s = i / SR, u = s / d, vk = Math.min(1, s / .7); inc = f0 * 2 ** ((Math.sin(vp + s * vr * TAU) * vib * vk + bend * Math.max(0, 1 - s / .12)) / 1200) / SR; const E = s2 => (s2 < a ? Math.sin(s2 / a * Math.PI / 2) ** 2 : 1) * (s2 > d ? Math.max(0, 1 - (s2 - d) / r) ** 2 : 1) * sh(Math.min(1, s2 / d)) * (1 + Math.sin(am + s2 * ar * TAU) * .13); if (i === 0) e = E(0); const e1 = E(s + 32 / SR); de = (e1 - e) / 32; mo = clamp(morph(Math.min(1, u)), 0, 1); }
      ph += inc; if (ph >= 1) ph -= 1; const x = ph * TN, k = x | 0, z = x - k; let y = A[k] + (A[k + 1] - A[k]) * z; if (mo) y += (B[k] + (B[k + 1] - B[k]) * z - y) * mo; y *= e * g; e += de; const q = o + i; if (q < 0 || q >= tape.n) continue; tape.L[q] += y * gl; tape.R[q] += y * gr; tape.A[q] += y * gl * send; tape.B[q] += y * gr * send;
    }
  }
}
const peakAt = (f, c, w) => 1 / (1 + ((f - c) / w) ** 2), VOW = { a: [[730, 1, 110], [1090, .55, 120], [2600, .16, 200], [3400, .1, 260]], o: [[430, 1, 90], [820, .5, 100], [2500, .07, 180], [3300, .05, 240]], u: [[320, 1, 80], [700, .22, 90], [2300, .03, 180]], e: [[480, 1, 90], [1750, .4, 130], [2550, .2, 180], [3500, .1, 240]] };
const vowel = q => (k, f) => { let a = 0; for (const [c, g, w] of VOW[q]) a += g * peakAt(f, c, w); return a / k ** .55 + (k === 1 ? .12 : 0); };
const strA = (k, f) => 1 / k ** 1.05 * (.55 + .7 * peakAt(f, 300, 160) + .8 * peakAt(f, 1100, 500) + .4 * peakAt(f, 2700, 800)) / (1 + (f / 5200) ** 3), strB = (k, f) => 1 / k ** 1.7 / (1 + (f / 1500) ** 3);

// ------------------------------------------------------------------ instruments: (tape, time, length, note, loudness, side)
export const I = {
  choir: (T, t, d, m, v, pan = 0) => section(T, t, d, m, { A: table('u', m, vowel('u')), B: table('a', m, vowel('a')), morph: u => Math.sin(u * Math.PI) * .85, n: 8, det: 15, vib: 17, rate: 5, a: Math.min(1.1, d * .4), r: 1.3, v: v * .3, pan, wide: .85, send: .8, late: .09 }),
  mutter: (T, t, d, m, v, pan = 0) => section(T, t, d, m, { A: table('o', m, vowel('o')), B: table('e', m, vowel('e')), morph: u => .5 + .5 * Math.sin(u * 23), n: 5, det: 22, vib: 24, a: .08, r: .35, v: v * .3, pan, wide: .9, send: .7, late: .06 }),
  chant: (T, t, d, m, v, pan = 0) => section(T, t, d, m, { A: table('o', m, vowel('o')), B: table('a', m, vowel('a')), morph: u => .6 - u, n: 8, det: 14, vib: 8, a: .035, r: .4, v: v * .42, pan, wide: .8, send: .65, late: .025, shape: u => 1 - u * .45, bend: -60 }),
  strings: (T, t, d, m, v, pan = 0) => section(T, t, d, m, { A: table('sb', m, strB), B: table('sa', m, strA), morph: u => .35 + .5 * Math.sin(u * Math.PI), n: 7, det: 11, vib: 13, a: Math.min(.55, d * .35), r: .7, v: v * .26, pan, wide: .65, send: .5 }),
  cello: (T, t, d, m, v, pan = 0) => section(T, t, d, m, { A: table('sb', m, strB), B: table('sa', m, strA), morph: u => .5 + .3 * Math.sin(u * Math.PI), n: 2, det: 5, vib: 19, rate: 5.5, a: Math.min(.16, d * .3), r: .45, v: v * .3, pan, wide: .2, send: .5, bend: -35 }),
  spic: (T, t, d, m, v, pan = 0) => section(T, t, Math.min(d, .13), m, { A: table('sa', m, strA), B: table('sb', m, strB), morph: u => u, n: 6, det: 10, vib: 0, a: .012, r: .17, v: v * .34, pan, wide: .5, send: .3, late: .014, shape: u => 1 - u * .4 }),
  shiver: (T, t, d, m, v, pan = 0) => section(T, t, d, m, { A: table('sa', m, strA), B: table('sb', m, strB), morph: () => .2, n: 7, det: 16, vib: 34, rate: 7.4, a: Math.min(1.5, d * .5), r: .8, v: v * .2, pan, wide: .9, send: .65 }),
  organ: (T, t, d, m, v, pan = 0) => section(T, t, d, m, { A: table('or', m, k => ({ 1: 1, 2: .7, 3: .35, 4: .5, 6: .22, 8: .3, 12: .1, 16: .1 })[k] || 0), B: table('or', m, () => 0), n: 3, det: 5, vib: 5, rate: 5.9, a: .05, r: .3, v: v * .2, pan, wide: .7, send: .7 }),
  gurdy: (T, t, d, m, v, pan = 0) => section(T, t, d, m, { A: table('gu', m, (k, f) => 1 / k ** .8 * (.25 + peakAt(f, 900, 300) + .7 * peakAt(f, 2300, 500)) / (1 + (f / 5500) ** 4)), B: table('sa', m, strA), morph: u => .3 + .3 * Math.sin(u * 40), n: 2, det: 9, vib: 7, a: .05, r: .15, v: v * .17, pan, wide: .15, send: .35 }),
  brass: (T, t, d, m, v, pan = 0) => section(T, t, d, m, { A: table('b1', m, (k, f) => 1 / k ** 1.6 / (1 + (f / 900) ** 2)), B: table('b2', m, (k, f) => 1 / k ** .7 * (.5 + peakAt(f, 650, 400)) / (1 + (f / 2900) ** 3)), morph: u => Math.min(1, u * 5) * (1 - u * .45), n: 5, det: 9, vib: 5, a: .06, r: .35, v: v * .32, pan, wide: .5, send: .55, bend: -45, late: .02 }),
  reed: (T, t, d, m, v, pan = 0) => section(T, t, d, m, { A: table('re', m, (k, f) => (k % 2 ? 1 : .22) / k ** .9 / (1 + (f / 2300) ** 3)), B: table('sb', m, strB), morph: () => .15, n: 1, det: 0, vib: 14, rate: 5, a: .07, r: .16, v: v * .18, pan, send: .6, bend: -50, late: .01 }),
  box: (T, t, d, m, v, pan = 0) => { const f = hz(m) * R(1.004, .996), b = ring(2.6, f, [[1, 1, .8], [2.01, .24, .5], [3.02, .13, .3], [5.42, .22, .12], [8.9, .1, .05]]); T.put(add(b, shape(filt(white(.02), 4200, 1, 'bp'), ad(.001, .004)), 0, .5), t + R(.012), { v: v * .24, pan, send: .55 }); },
  celesta: (T, t, d, m, v, pan = 0) => T.put(ring(2.2, hz(m), [[1, 1, .7], [2, .12, .5], [4.02, .3, .22], [9.7, .06, .05]]), t + R(.01), { v: v * .26, pan, send: .5 }),
  toll: (T, t, d, m, v, pan = 0) => T.put(ring(9, hz(m), [[.5, .7, 4.5], [1, .8, 3.2], [1.19, .7, 2.6], [1.5, .35, 1.8], [2, .6, 1.5], [2.52, .3, .9], [2.67, .25, .8], [3.01, .25, .6], [4.17, .2, .35], [5.44, .12, .2]]), t, { v: v * .2, pan, send: .7 }),
  harp: (T, t, d, m, v, pan = 0) => pluck(T, t, m, v, pan, .9965, .5, 2.6), pizz: (T, t, d, m, v, pan = 0) => pluck(T, t, m, v * 1.25, pan, .972, .42, .7), lute: (T, t, d, m, v, pan = 0) => pluck(T, t, m, v, pan, .993, .75, 1.7),
  sub: (T, t, d, m, v) => T.put(shape(sweep(d + .4, hz(m)), s => Math.min(1, s / .08) * (s > d ? Math.max(0, 1 - (s - d) / .4) : 1)), t, { v: v * .3, send: .02 }),
};
function pluck(T, t, m, v, pan, damp, bright, len) { const f = hz(m), P = SR / f - .5, N = Math.floor(P), fr = P - N, D = new Float32Array(N + 1), b = buf(len); let z = 0; for (let i = 0; i <= N; i++) { z += ((rnd() * 2 - 1) - z) * bright; D[i] = z; } const at = Math.floor(N * .18); const C = D.slice(); for (let i = 0; i <= N; i++) D[i] = C[i] - C[(i + at) % (N + 1)]; let p = 0, lp = 0, g = damp ** (110 / f); for (let i = 0; i < b.length; i++) { const a = D[p], c = D[(p + 1) % (N + 1)], y = a * (1 - fr) + c * fr; lp = y * .72 + lp * .28; D[p] = lp * g; b[i] = y; p = (p + 1) % (N + 1); } const F = Math.floor(.05 * SR); for (let i = 0; i < F; i++) b[b.length - 1 - i] *= i / F; T.put(norm(b), t + R(.008), { v: v * .3, pan, send: .42 }); }

// ------------------------------------------------------------------ drums and noises
export const D = {
  taiko: (v = 1, f = 62) => { let b = shape(sweep(1.5, t => f * (1 + 1.4 * Math.exp(-t * 34))), ad(.002, .34)); b = add(b, shape(sweep(.7, t => f * 1.6 * (1 + .6 * Math.exp(-t * 30))), ad(.001, .13)), 0, .5); b = add(b, shape(filt(white(.2), 900 + 1600 * v, .8), ad(.001, .025)), 0, .9 * v); return sat(b, 1.6); },
  frame: (v = 1) => { let b = shape(sweep(.5, t => 105 * (1 + .5 * Math.exp(-t * 40))), ad(.001, .11)); b = add(b, shape(filt(white(.3), 2200, 1.2, 'bp'), ad(.001, .03)), 0, .5 * v); return b; },
  rim: () => shape(add(ring(.12, 820, [[1, 1, .02], [1.7, .6, .015]]), filt(white(.1), 3200, 2, 'bp'), 0, .4), ad(.0005, .02)),
  anvil: () => ring(1.6, R(1250, 1050), [[1, 1, .35], [1.47, .8, .3], [2.09, .7, .24], [2.56, .5, .2], [3.7, .4, .1], [5.1, .3, .06]]),
  shaker: (v = 1) => shape(filt(white(.09), 6200, 1.2, 'bp'), hump(.08, .8)),
  cymbal: (len = 3) => { let b = shape(filt(white(len), 5200, .5, 'hp'), ad(.002, len * .28)); return add(b, ring(len, 410, Array.from({ length: 16 }, (_, i) => [1.3 + i * 1.37 + R(.6), .3, len * .2])), 0, .22); },
  swell: (len = 3) => shape(filt(white(len), t => 600 + 7000 * (t / len) ** 2, .6), t => (t / len) ** 3 * (t > len - .03 ? (len - t) / .03 : 1)),
  drop: (len = 2.6) => shape(sweep(len, t => 24 + 60 * Math.exp(-t * 1.7)), ad(.01, len * .35)),
  heart: () => add(D.taiko(.1, 44), D.taiko(.05, 40), .24, .7),
  tick: hi => ring(.09, hi ? 2300 : 1750, [[1, 1, .012], [2.3, .5, .007], [4.1, .3, .004]]),
  /** Voices that say nothing. */
  whisper: (len = 2.5) => { const n = white(len), a = filt(n, t => 900 + 700 * Math.sin(t * 9 + 2 * Math.sin(t * 5)), 5, 'bp'), b = filt(n, t => 2600 + 900 * Math.sin(t * 13 + 3 * Math.sin(t * 3.1)), 6, 'bp'), g = Array.from({ length: 40 }, () => rnd()); return shape(add(a, b, 0, .8), t => hump(len, .7)(t) * (.15 + .85 * (g[Math.floor(t * 7.5) % 40] > .35 ? Math.abs(Math.sin(t * 7.5 * Math.PI)) : .1))); },
  wind: (len = 5) => shape(filt(white(len), t => 500 + 380 * Math.sin(t * 1.3) + 160 * Math.sin(t * 3.7), 6, 'bp'), hump(len, 1)),
};

// ------------------------------------------------------------------ the hall, and the master
function fft(re, im, inv) { const n = re.length; for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } } for (let len = 2; len <= n; len <<= 1) { const h = len >> 1, a = (inv ? TAU : -TAU) / len, C = new Float64Array(h), Q = new Float64Array(h); for (let k = 0; k < h; k++) { C[k] = Math.cos(a * k); Q[k] = Math.sin(a * k); } for (let i = 0; i < n; i += len) for (let k = 0; k < h; k++) { const p = i + k, q = p + h, x = re[q] * C[k] - im[q] * Q[k], y = re[q] * Q[k] + im[q] * C[k]; re[q] = re[p] - x; im[q] = im[p] - y; re[p] += x; im[p] += y; } } if (inv) for (let i = 0; i < n; i++) { re[i] /= n; im[i] /= n; } }
function hall(sec, dark) { const one = () => { const n = white(sec), bands = [[180, 'lp', sec * .2, .9], [700, 'bp', sec * .17, 1], [2200, 'bp', sec * .12, .75 * dark], [6000, 'hp', sec * .05, .4 * dark]]; let o = buf(sec); for (const [f, ty, d, g] of bands) o = add(o, shape(filt(n, f, .6, ty), t => Math.exp(-t / d) * Math.min(1, t / .03)), 0, g); const pre = buf(sec + .03); pre.set(o, Math.floor(.026 * SR)); for (let k = 0; k < 9; k++) pre[Math.floor(R(.08, .012) * SR)] += R(.7, -.7) * 3; let e = 0; for (const x of pre) e += x * x; e = Math.sqrt(e); for (let i = 0; i < pre.length; i++) pre[i] /= e; return pre; }; return [one(), one()]; }
function conv(x, h) { const N = 2 ** Math.ceil(Math.log2(h.length * 2.2)), B = N - h.length, out = new Float32Array(x.length), hr = new Float64Array(N), hi = new Float64Array(N); hr.set(h); fft(hr, hi); for (let o = 0; o < x.length; o += B * 2) { const re = new Float64Array(N), im = new Float64Array(N); for (let i = 0; i < B; i++) { re[i] = x[o + i] || 0; im[i] = x[o + B + i] || 0; } fft(re, im); for (let i = 0; i < N; i++) { const a = re[i] * hr[i] - im[i] * hi[i]; im[i] = re[i] * hi[i] + im[i] * hr[i]; re[i] = a; } fft(re, im, true); for (let i = 0; i < N; i++) { if (o + i < out.length) out[o + i] += re[i]; if (o + B + i < out.length) out[o + B + i] += im[i]; } } return out; }
/** Reverb, a slow seasick wobble, warmth. Gives back [left, right]. */
export function master(T, { hall: sec = 4.2, wet = .5, dark = .8, wow = 0, drive = 1.1, level = .9, low = .3, air = .8, ride = () => 1 } = {}) {
  const [a, b] = hall(sec, dark), wl = conv(T.A, a), wr = conv(T.B, b), out = [new Float32Array(T.n), new Float32Array(T.n)]; let p = 0;
  for (let i = 0; i < T.n; i++) { out[0][i] = T.L[i] + (wl[i] * .85 + wr[i] * .15) * wet; out[1][i] = T.R[i] + (wr[i] * .85 + wl[i] * .15) * wet; } for (const c of out) { const f = filt(c, 34, .7, 'hp'), lo = filt(f, 105, .6), hi = filt(f, 2300, .6, 'hp'); for (let i = 0; i < c.length; i++) c[i] = (f[i] - lo[i] * low + hi[i] * air) * ride(i / SR); p = Math.max(p, peak(c)); }
  if (wow) for (const c of out) { const s = c.slice(); for (let i = 0; i < c.length; i++) { const t = i / SR, d = wow * SR * (1 + .7 * Math.sin(TAU * .43 * t) + .3 * Math.sin(TAU * 1.13 * t)), x = Math.max(0, i - d), k = x | 0; c[i] = s[k] + ((s[k + 1] || 0) - s[k]) * (x - k); } }
  for (const c of out) for (let i = 0; i < c.length; i++) c[i] = Math.tanh(c[i] / p * drive * 1.3) / Math.tanh(drive * 1.3) * level; return out;
}
export function wav(file, ch) { const n = ch[0].length, c = ch.length, b = Buffer.alloc(44 + n * c * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + n * c * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(c, 22); b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * c * 2, 28); b.writeUInt16LE(c * 2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * c * 2, 40); for (let i = 0; i < n; i++) for (let k = 0; k < c; k++) b.writeInt16LE(Math.round(clamp(ch[k][i], -1, 1) * 32767), 44 + (i * c + k) * 2); fs.writeFileSync(file, b); }
