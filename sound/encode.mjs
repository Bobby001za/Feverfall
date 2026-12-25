// Turns the rendered wav files into small mp3 files at an even loudness.
// node sound/encode.mjs <ffmpeg> <wav folder> [part/parts]      wav folder: music as piece_a.wav, effects in fx/
import { spawnSync } from 'child_process'; import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const [, , ff, dir, part = '1/1'] = process.argv, [pi, pn] = part.split('/').map(Number), out = path.join(path.dirname(fileURLToPath(import.meta.url)), '../assets/sound'); fs.mkdirSync(out, { recursive: true });
const run = a => spawnSync(ff, ['-hide_banner', '-y', ...a], { encoding: 'utf8' }), WANT = { title: -18, map: -19, sleepwalk: -19, fever: -18.5, siege: -16.5, teeth: -16.5, dawn: -16.5, won: -15.5, lost: -17 };
const jobs = [...fs.readdirSync(dir).filter(f => /^[a-z]+_[ab]\.wav$/.test(f)).map(f => ({ f, m: 1 })), ...fs.readdirSync(path.join(dir, 'fx')).filter(f => f.endsWith('.wav')).map(f => ({ f: 'fx/' + f }))];
for (const [n, j] of jobs.entries()) {
  if (n % pn !== pi - 1) continue; const src = path.join(dir, j.f), to = path.join(out, path.basename(j.f, '.wav') + '.mp3');
  if (j.m) { const name = path.basename(j.f).split('_')[0], I = +run(['-i', src, '-af', 'ebur128', '-f', 'null', '-']).stderr.match(/I:\s+(-?[\d.]+) LUFS(?![\s\S]*I:\s)/)[1], g = WANT[name] - I; const r = run(['-i', src, '-af', `volume=${g.toFixed(2)}dB,alimiter=limit=0.84:level=0:attack=4:release=90`, '-c:a', 'libmp3lame', '-b:a', '128k', '-map_metadata', '-1', to]); if (r.status) throw Error(r.stderr); console.log(path.basename(to), I, '->', WANT[name], (fs.statSync(to).size / 1e6).toFixed(2) + ' MB'); }
  else { const r = run(['-i', src, '-c:a', 'libmp3lame', '-b:a', '72k', '-ac', '1', '-map_metadata', '-1', to]); if (r.status) throw Error(r.stderr); }
}
