import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { keyOptions, keyName, noteName, capoOptions, nameChord, transposeChord, isChord } from '../music.js';

const songs = JSON.parse(readFileSync(new URL('../data/songs.json', import.meta.url)));
const LABELS = [...readFileSync(new URL('../app.js', import.meta.url), 'utf8').match(/const LABELS = \[(.*)\]/)[1].matchAll(/'([^']+)'/g)].map(m => m[1]);
const get = id => songs.find(s => s.id.startsWith(id));

test('the best key puts the highest note exactly on the singer\'s top note', () => {
  const s = get('come-thou-fount'); // E flat major, top note Eb5
  assert.equal(noteName(s.hi), 'E♭5');
  const [best] = keyOptions(s, 74); // D5
  assert.equal(keyName(best.tonic), 'D'); assert.equal(best.hi, 74);
  assert.equal(keyName(keyOptions(s, 64)[0].tonic), 'E'); // a baritone topping out at E4
});
test('known keys and ranges match the printed scores', () => {
  for (const [id, key, mode, lo, hi] of [['amazing-grace', 'G', '', 'D4', 'D5'], ['o-come-o-come', 'E', 'm', 'D4', 'D5'], ['silent-night', 'B♭', '', 'B♭3', 'E♭5'], ['joy-to-the-world', 'D', '', 'D4', 'D5'], ['the-first-noel', 'D', '', 'D4', 'D5'], ['we-three-kings', 'G', '', 'D4', 'D5'], ['coventry-carol', 'G', 'm', 'G♭4', 'D5'], ['deck-the-halls', 'F', '', 'E4', 'F5'], ['great-is-thy-faithfulness', 'D', '', 'D♭4', 'D5']]) {
    const s = get(id); assert.deepEqual([keyName(s.tonic), s.mode, noteName(s.lo), noteName(s.hi)], [key, mode, lo, hi], id);
  }
});
test('every song is complete and internally consistent', () => {
  assert.equal(new Set(songs.map(s => s.id)).size, songs.length);
  for (const s of songs) {
    const notes = s.melody.map(n => n[0]).filter(Boolean);
    assert.equal(Math.max(...notes), s.hi, s.id); assert.equal(Math.min(...notes), s.lo, s.id);
    assert.ok(s.hi - s.lo >= 5 && s.hi - s.lo <= 20, s.id + ' range');
    assert.ok(s.stanzas.length && s.stanzas.every(v => v.flat().length > 3), s.id + ' lyrics');
    for (const [n] of [...s.stanzas.flat(2), ...(s.refrain ?? []).flat()]) assert.ok(s.melody[n]?.[0], s.id + ' syllable on a note');
    assert.ok(s.labels.length && s.labels.every(l => LABELS.includes(l)), s.id + ' labels');
    const len = v => v.reduce((t, n) => t + n[1], 0);
    for (const p of s.parts) assert.ok(Math.abs(len(p) - len(s.melody)) <= 4, s.id + ' parts line up');
    assert.doesNotMatch(s.credits, /copyright \d{4}/i, s.id);
  }
});
test('chords', () => {
  assert.deepEqual(nameChord([48, 64, 67, 72]), [0, '']); assert.deepEqual(nameChord([50, 57, 62, 65]), [2, 'm']);
  assert.deepEqual(nameChord([43, 59, 62, 65]), [7, '7']);
  assert.equal(transposeChord('F#m7/C#', 1, 0), 'Gm7/D'); assert.equal(transposeChord('Bb', 2, 0), 'C');
  assert.ok(isChord('Bbmaj7/D') && isChord('G') && !isChord('Chorus') && !isChord('Bridge'));
  assert.deepEqual(capoOptions(3)[0], { shape: 2, fret: 1 }); // E flat: capo 1, D shapes
});
