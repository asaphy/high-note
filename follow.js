// Score following: works out where in a hymn someone is singing, from sound alone.
// Pure code with no page or microphone access, so it can be tested with made-up audio.
import { mod12 } from './music.js';

const CELL = 12;                                // position grid: a sixteenth note, in ticks
const TEMPI = [0.5, 0.65, 0.82, 1, 1.22, 1.5, 1.85]; // speeds considered, relative to the hymnal's
// Tuned on synthetic singing: how strongly each moment of sound counts, how much the
// melody outweighs the harmony, how readily it jumps, and the chance of another key.
const TRUST = 2, SOLO = 0.5, DOUBT = 1e-3, OTHER_KEY = 0.002;
const LOW = 40, HIGH = 86;                      // fundamentals searched, E2 to D6

/**
 * Folds a magnitude spectrum into 12 pitch-class weights that sum to 1.
 * Each candidate note is scored by its harmonics, so a voice whose overtones
 * are louder than its fundamental still counts as the note being sung.
 */
export function chroma(mags, sampleRate, fftSize) {
  const perBin = sampleRate / fftSize, last = mags.length - 2;
  const at = f => { // strongest value within about a third of a semitone
    let best = 0;
    for (let b = Math.max(1, Math.floor((f * 0.982) / perBin)), e = Math.min(last, Math.ceil((f * 1.018) / perBin)); b <= e; b++) if (mags[b] > best && mags[b] >= mags[b - 1] && mags[b] >= mags[b + 1]) best = mags[b];
    return Math.sqrt(best);
  };
  const score = [];
  for (let m = LOW; m <= HIGH; m++) {
    const f = 440 * 2 ** ((m - 69) / 12);
    let s = 0;
    for (let h = 1, w = 1; h <= 6; h++, w *= 0.78) s += w * at(f * h);
    score.push(s);
  }
  const out = new Float32Array(12), peak = Math.max(...score) || 1;
  score.forEach((s, i) => { const v = (s / peak) ** 4, pc = (LOW + i) % 12; if (v > out[pc]) out[pc] = v; });
  const sum = out.reduce((a, b) => a + b, 0) || 1;
  return out.map(v => v / sum);
}

/** How noise-like a spectrum is between 150 Hz and 2 kHz: near 0 for a held note, about 0.5 for hiss. */
export function roughness(mags, sampleRate, fftSize) {
  const from = Math.ceil((150 * fftSize) / sampleRate), to = Math.floor((2000 * fftSize) / sampleRate);
  let logs = 0, sum = 0;
  for (let i = from; i < to; i++) { const p = mags[i] ** 2 + 1e-20; logs += Math.log(p); sum += p; }
  return Math.exp(logs / (to - from)) / (sum / (to - from));
}

/**
 * Tells singing from background sound. Phone microphones differ hugely in level, and iPhones are
 * very quiet, so it goes by how musical the sound is and how far it stands above the room.
 */
export class Gate {
  floor = 0.0003; quiet = Infinity;
  /** level is the RMS of the last moment of sound, rough its roughness, dt the seconds since the last call. */
  open(level, rough, dt) {
    const musical = rough < 0.17 && level > Math.max(0.0002, this.floor * 1.5);
    const carry = this.quiet < 0.5 && level > Math.max(0.006, this.floor * 4); // a consonant between notes
    if (level < this.floor) this.floor = this.floor * 0.8 + level * 0.2;
    else if (rough >= 0.17) this.floor += (level - this.floor) * (this.quiet < 0.5 ? 0.02 : 0.2);
    this.quiet = musical ? 0 : this.quiet + dt;
    return musical || carry;
  }
}

/** The notes sung for each verse, in order: [{ verse, from, to }] as melody note indexes. */
export function versePasses(song) {
  const spans = song.stanzas.map(lines => { const i = lines.flat().map(s => s[0]); return [Math.min(...i), Math.max(...i)]; });
  const end = song.melody.length - 1, n = song.stanzas.length;
  // Usually every verse uses the whole tune; a few scores print later verses further along.
  const passes = spans.map(([a, b], verse) => {
    if (!spans.some(([c]) => c > b) && !spans.some(([, d]) => d < a)) return { verse, from: 0, to: end };
    const next = Math.min(...spans.map(([c]) => c).filter(c => c > b), end + 1);
    return { verse, from: spans.some(([, d]) => d < a) ? a : 0, to: next - 1 };
  });
  return [...passes, ...song.extra.map((_, i) => ({ ...passes[0], verse: n + i }))];
}

/** Tracks key offset, tempo and position together, as probabilities updated with each slice of sound. */
export class Follower {
  constructor(song, shift) {
    this.passes = versePasses(song);
    this.cells = []; // { pass, note }
    const solo = [], sets = [], starts = [];
    song.melody.reduce((t, n) => (starts.push(t), t + n[1]), 0);
    const sounding = (part, t) => { let s = 0; for (const [m, d] of part) { if (t < s + d) return m; s += d; } return 0; };
    this.passes.forEach((p, pass) => {
      p.start = this.cells.length;
      const t0 = starts[p.from], t1 = starts[p.to] + song.melody[p.to][1];
      for (let t = t0, note = p.from; t < t1; t += CELL) {
        while (note < p.to && starts[note + 1] <= t + 1) note++;
        const m = song.melody[note][0];
        this.cells.push({ pass, note });
        solo.push(m ? mod12(m + shift) : -1);
        sets.push([...new Set([m, ...song.parts.map(v => sounding(v, t))].filter(Boolean).map(x => mod12(x + shift)))]);
      }
    });
    this.solo = solo; this.sets = sets;
    this.N = this.cells.length;
    this.rate = song.bpm / 60 * 48 / CELL; // cells per second at the hymnal's tempo
    this.p = new Float32Array(12 * TEMPI.length * this.N);
    this.q = new Float32Array(this.p.length);
    this.seek(0);
  }
  /** Says "I am here": used at the start and whenever the singer taps a line. */
  seek(cell) {
    const T = TEMPI.length, prior = [0.05, 0.12, 0.2, 0.26, 0.2, 0.12, 0.05];
    this.p.fill(0);
    for (let k = 0; k < 12; k++) for (let t = 0; t < T; t++) this.p[(k * T + t) * this.N + cell] = (k ? OTHER_KEY : 1 - 11 * OTHER_KEY) * prior[t];
    this.cell = cell; this.wander = 0;
  }
  cellOf(pass, note) { const p = this.passes[pass]; for (let c = p.start; c < this.N && this.cells[c].pass === pass; c++) if (this.cells[c].note >= note) return c; return p.start; }

  /** Feeds dt seconds of sound. Call it only while someone is singing or playing. */
  hear(c, dt) {
    const { p, q, N } = this, T = TEMPI.length;
    q.fill(0);
    for (let k = 0; k < 12; k++) for (let t = 0; t < T; t++) {
      const row = (k * T + t) * N, step = this.rate * TEMPI[t] * dt, whole = Math.floor(step), frac = step - whole;
      for (let i = 0; i < N; i++) {
        const v = p[row + i]; if (v < 1e-9) continue;
        const put = (r, d, w) => { q[r + Math.min(N - 1, i + d)] += v * w; };
        put(row, whole, 0.9 * (1 - frac)); put(row, whole + 1, 0.9 * frac);
        put(row, 0, 0.05); put(row, whole * 2 + 1, 0.02);
        put((k * T + Math.max(0, t - 1)) * N, whole, 0.015); put((k * T + Math.min(T - 1, t + 1)) * N, whole, 0.015);
      }
    }
    // A sliver of doubt spread everywhere lets it recover after a skipped or repeated line.
    // Verses share a tune, so a jump is assumed to stay in this verse unless told otherwise.
    const here = this.cells[this.cell].pass, doubt = i => (this.cells[i].pass === here ? DOUBT : DOUBT / 50) / N;
    const like = new Float32Array(N), spread = Float32Array.from({ length: N }, (_, i) => doubt(i));
    let sum = 0;
    for (let k = 0; k < 12; k++) {
      for (let i = 0; i < N; i++) {
        if (this.solo[i] < 0) { like[i] = 1.2; continue; }
        const one = c[(this.solo[i] + k) % 12], set = this.sets[i];
        let all = 0; for (const pc of set) all += c[(pc + k) % 12];
        const chance = set.length / 12;
        like[i] = Math.exp(TRUST * (SOLO * (one * 12 - 1) / 11 + (1 - SOLO) * (all - chance) / (1 - chance)) * dt * 10);
      }
      for (let t = 0; t < T; t++) { const row = (k * T + t) * N; for (let i = 0; i < N; i++) sum += q[row + i] = (q[row + i] + (k ? spread[i] / 100 : spread[i])) * like[i]; }
    }
    for (let i = 0; i < q.length; i++) q[i] /= sum;
    this.p = q; this.q = p;
    return this.locate(dt);
  }
  locate(dt) {
    const { p, N } = this, at = new Float32Array(N);
    for (let r = 0; r < p.length; r += N) for (let i = 0; i < N; i++) at[i] += p[r + i];
    let best = 0, mass = -1, run = 0; const W = 8; // probability within half a bar or so
    for (let i = 0; i < N + W; i++) { run += (at[i] ?? 0) - (at[i - 2 * W] ?? 0); if (run > mass) { mass = run; best = i; } }
    let sum = 0, mean = 0;
    for (let i = Math.max(0, best - 2 * W + 1); i <= Math.min(N - 1, best); i++) { sum += at[i]; mean += at[i] * i; }
    const cell = Math.round(mean / sum), far = cell < this.cell - 6 || cell > this.cell + 20;
    // Big jumps have to look right for a while before the page moves.
    this.wander = far && mass > 0.6 ? this.wander + dt : 0;
    if (!far || this.wander > 1.2) { this.cell = cell; this.wander = 0; }
    return { ...this.cells[this.cell], cell: this.cell, sure: mass, end: this.cell >= N - 4 };
  }
}
