// Pure music theory helpers: no DOM, shared by the app, the data build and the tests.
const SHARP = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
const FLAT = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B'];
const KEY = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
const FLAT_KEYS = new Set([1, 3, 5, 8, 10]);

export const mod12 = n => ((n % 12) + 12) % 12;
export const keyName = pc => KEY[mod12(pc)];
export const pitchName = (pc, key = 0) => (FLAT_KEYS.has(mod12(key)) ? FLAT : SHARP)[mod12(pc)];
export const noteName = (midi, key = 5) => pitchName(midi, key) + (Math.floor(midi / 12) - 1);
export const isBlack = midi => [1, 3, 6, 8, 10].includes(mod12(midi));
export const freq = midi => 440 * 2 ** ((midi - 69) / 12);

/** Semitones to move a song so its highest note lands exactly on the singer's top note. */
export const fitShift = (song, top) => top - song.hi;

/** Every key, highest placement that keeps the song at or under the singer's top note. */
export function keyOptions(song, top) {
  return Array.from({ length: 12 }, (_, below) => {
    const shift = fitShift(song, top) - below;
    return { below, shift, tonic: mod12(song.tonic + shift), hi: song.hi + shift, lo: song.lo + shift };
  });
}

/** Capo positions that let a guitarist finger open shapes, lowest fret first. */
export function capoOptions(tonic, maxFret = 7) {
  const shapes = [0, 2, 4, 7, 9]; // C D E G A
  return shapes.map(s => ({ shape: s, fret: mod12(tonic - s) })).filter(o => o.fret <= maxFret).sort((a, b) => a.fret - b.fret);
}

const TEMPLATES = [
  ['', [0, 4, 7]], ['m', [0, 3, 7]], ['7', [0, 4, 7, 10]], ['m7', [0, 3, 7, 10]], ['dim', [0, 3, 6]],
  ['7', [0, 4, 10]], ['maj7', [0, 4, 7, 11]], ['m7♭5', [0, 3, 6, 10]], ['dim7', [0, 3, 6, 9]], ['', [0, 4]], ['m', [0, 3]],
];

/** Names the chord formed by a set of pitches, or null when it is only a passing sonority. */
export function nameChord(pitches) {
  if (pitches.length < 2) return null;
  const bass = mod12(Math.min(...pitches)), pcs = [...new Set(pitches.map(mod12))];
  for (const [suffix, shape] of TEMPLATES) {
    if (shape.length !== pcs.length) continue;
    for (const root of [bass, ...pcs]) if (shape.every(i => pcs.includes(mod12(root + i)))) return [root, suffix];
  }
  return null;
}

/** Reads one chord per beat out of the parts; returns [melodyNoteIndex, rootPitchClass, suffix]. */
export function harmonyToChords(voices, beat, melody) {
  const end = melody.at(-1).t + melody.at(-1).d, times = new Set();
  const first = melody.find(n => n.p.length).t;
  // Beats are counted from where a melody note starts, so pickups stay aligned.
  for (const n of melody) if (n.p.length && n.d >= beat / 2) times.add(n.t);
  for (let t = first; t < end; t += beat) times.add(t);
  const out = []; let last = '';
  for (const t of [...times].sort((a, b) => a - b)) {
    const on = voices.flatMap(v => v.find(n => n.t <= t + 0.5 && n.t + n.d > t + 0.5)?.p ?? []);
    if (on.length < 3) continue;
    const c = nameChord(on);
    if (!c || c.join() === last) continue;
    const i = melody.findIndex(n => n.t <= t + 0.5 && n.t + n.d > t + 0.5);
    last = c.join();
    out.push([i, ...c]);
  }
  return out;
}

/** Transposes the chord symbols in "[G] text" lyrics or a lone chord such as "F♯m/C♯". */
export function transposeChord(chord, shift, key) {
  return chord.replace(/([A-G])([#♯b♭]?)/g, (_, l, a) =>
    pitchName({ C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[l] + (/[#♯]/.test(a) ? 1 : a ? -1 : 0) + shift, key));
}
export const isChord = s => /^[A-G][#♯b♭]?(m|maj|min|dim|aug|sus|add|no|[0-9]|[#♯b♭+°()])*(\/[A-G][#♯b♭]?)?$/.test(s);
