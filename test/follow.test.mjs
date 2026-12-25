import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Follower, chroma, versePasses } from '../follow.js';
import { sing, spectrum, RATE, SIZE } from './synth.mjs';

const songs = JSON.parse(readFileSync(new URL('../data/songs.json', import.meta.url)));
const get = id => songs.find(s => s.id.startsWith(id));

/** Share of the time the follower is within three beats of the truth. */
export function accuracy(song, how = {}) {
  const { audio, truth } = sing(song, how), f = new Follower(song, 0), hop = RATE / 10;
  const beats = n => song.melody.slice(0, n).reduce((t, x) => t + x[1], 0) / 48;
  let good = 0, all = 0;
  for (let e = SIZE; e < audio.length; e += hop) {
    let power = 0; for (let i = e - hop; i < e; i++) power += audio[i] ** 2;
    if (Math.sqrt(power / hop) < 0.03) continue;
    const at = f.hear(chroma(spectrum(audio, e), RATE, SIZE), 0.1);
    all++; if (Math.abs(beats(at.note) - beats(truth[e - SIZE / 4])) <= 3) good++;
  }
  return good / all;
}
const cases = {
  'a steady singer': [{}, 0.95], 'slowly, an octave down': [{ tempo: 0.7, shift: -12 }, 0.95], 'quickly': [{ tempo: 1.4 }, 0.95],
  'in a different key': [{ shift: -3 }, 0.95], 'in a noisy room': [{ noise: 0.12 }, 0.9], 'with full harmony': [{ parts: true }, 0.85],
};
for (const [name, [how, want]] of Object.entries(cases)) test('follows ' + name, () => {
  for (const id of ['amazing-grace', 'silent-night', 'be-thou']) { const got = accuracy(get(id), how); assert.ok(got >= want, `${id}: ${got.toFixed(2)}`); }
});
test('finds its place again when the singer starts half-way through', () => {
  assert.ok(accuracy(get('amazing-grace'), { from: 18 }) > 0.4);
});
test('every hymn can be followed from its first verse to its last', () => {
  for (const s of songs) {
    const passes = versePasses(s); assert.equal(passes.length, s.stanzas.length + s.extra.length, s.id);
    for (const p of passes) assert.ok(p.from <= p.to && p.to < s.melody.length, s.id);
    const f = new Follower(s, 0); passes.forEach((p, i) => assert.equal(f.cells[f.cellOf(i, p.from)].pass, i, s.id));
  }
});
