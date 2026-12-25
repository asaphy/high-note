// Shared last step for songs that don't come from the Open Hymnal: turns voices
// and syllables placed on notes into one entry of data/songs.json.
import { harmonyToChords } from '../music.js';

export const TICKS = 48; // per quarter note
export const slug = s => s.normalize('NFD').replace(/[\u0300-\u036f'’‘]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const top = p => (p.length ? Math.max(...p) : 0);
const length = v => v.reduce((t, n) => t + n.d, 0);

/** Joins tied notes. Returns the new notes and where each old index went. */
export function mergeTies(notes) {
  const out = [], map = [];
  for (const n of notes) {
    if (n.tied && out.length) out.at(-1).d += n.d; else out.push({ ...n });
    map.push(out.length - 1);
  }
  let t = 0; for (const n of out) { n.t = t; t += n.d; }
  return { notes: out, map };
}

/** The real tonal centre, for sources that write minor tunes under the relative major's signature. */
export function homeKey(tonic, bassEnd, melodyEnd) {
  const MINOR = { 0: '', 9: 'm', 2: 'm', 7: 'mixolydian', 4: 'phrygian' }, end = bassEnd ?? melodyEnd, deg = (end - tonic + 12) % 12;
  return MINOR[deg] !== undefined && (melodyEnd === end || deg === 9) ? { tonic: end, mode: MINOR[deg] } : { tonic, mode: '' };
}

/** Pulls apart a staff that has two voices written as chords. */
const split = v => (v.filter(n => n.p.length > 1).length > v.length / 3
  ? [v.map(n => ({ ...n, p: n.p.length ? [top(n.p)] : [] })), v.map(n => ({ ...n, p: n.p.length ? [Math.min(...n.p)] : [] }))] : [v]);

/**
 * voices: melody first, each [{ d, p: [midi], tied }]; under: extra voices used only to find chords.
 * verses and refrain: lines of [index into the melody as written, syllable], where a syllable ending in "-" joins the next.
 */
export function finish({ voices, under = [], verses, refrain = null, bars = [], beat = TICKS, ...song }) {
  const { notes, map } = mergeTies(voices[0]);
  const parts = [...split(voices[0]).slice(1), ...voices.slice(1).flatMap(split)].filter(v => v.some(n => n.p.length));
  const merged = parts.map(v => mergeTies(v).notes);
  // Drop bars of silence before the singing starts.
  const lead = notes[0].p.length ? 0 : notes[0].d;
  const cut = v => { let left = lead; const o = []; for (const n of v) { const d = Math.min(left, n.d); left -= d; if (n.d - d > 0) o.push({ ...n, t: n.t + d - lead, d: n.d - d }); } return o; };
  const mel = cut(notes), dropped = lead ? 1 : 0, total = length(mel);
  const place = lines => lines.map(line => {
    const at = new Map();
    for (const [i, s] of line) { const n = map[i] - dropped; at.set(n, at.has(n) ? (at.get(n) + ' ').replace(/- $/, '') + s : s); }
    return [...at];
  });
  const shape = v => v.map(n => [top(n.p), Math.round(n.d)]);
  const fits = merged.map(cut).filter(v => Math.abs(length(v) - total) < 1);
  const deep = [mel, ...fits, ...under.map(v => cut(mergeTies(v).notes))];
  const pitched = mel.filter(n => n.p.length).map(n => top(n.p));
  const stanzas = verses.map(place), ref = refrain && place(refrain);
  return {
    ...song, lo: Math.min(...pitched), hi: Math.max(...pitched), melody: shape(mel), parts: fits.map(shape),
    bars: [...new Set(bars.map(b => Math.round(b - lead)))].filter(b => b > 0 && b < total),
    chords: deep.length > 2 ? harmonyToChords(deep, beat, mel) : [],
    stanzas, refrain: ref, refrainFirst: ref ? ref[0][0][0] < stanzas[0][0][0][0] : false, extra: [],
  };
}
