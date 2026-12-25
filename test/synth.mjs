// Made-up singing for the tests: vibrato, wobbly tuning, strong overtones, breaths and noise.
export const RATE = 16000, SIZE = 4096;
let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
export function sing(song, { shift = 0, tempo = 1, cents = 25, noise = 0.02, parts = false, from = 0, to = song.melody.length, breath = 0.25, times = 1, gain = 1 } = {}) {
  seed = 7;
  const spt = 60 / (song.bpm * tempo) / 48, out = [], truth = [];
  const starts = []; song.melody.reduce((t, n) => (starts.push(t), t + n[1]), 0);
  const partAt = (v, t) => { let s = 0; for (const [m, d] of v) { if (t < s + d) return m; s += d; } return 0; };
  const phase = new Float64Array(8), smooth = new Float64Array(8);
  for (let r = 0; r < times; r++) for (let i = from; i < to; i++) {
    const [m, d] = song.melody[i], len = Math.round(d * spt * RATE), off = (rnd() - 0.5) * 2 * cents / 100;
    for (let s = 0; s < len; s++) {
      const time = out.length / RATE, tick = starts[i] + s / RATE / spt;
      const voices = [m, ...(parts && s % 1 === 0 ? song.parts.map(v => partAt(v, tick)) : [])];
      let x = (rnd() - 0.5) * 2 * noise;
      const env = Math.min(1, s / 600, (len - s) / 600);
      voices.forEach((n, v) => {
        if (!n) return;
        const f = 440 * 2 ** ((n + shift + (v ? 0 : off + 0.35 * Math.sin(time * 34)) - 69) / 12);
        phase[v] += f / RATE * 2 * Math.PI;
        for (let h = 1; h <= 5; h++) x += (v ? 0.07 : 0.12) * env * [0, 0.6, 1, 0.8, 0.35, 0.2][h] * Math.sin(phase[v] * h);
      });
      out.push(x); truth.push(i);
    }
    if (breath && i % 9 === 8) for (let s = 0; s < breath * RATE; s++) { out.push((rnd() - 0.5) * 2 * noise); truth.push(i); }
  }
  return { audio: Float32Array.from(out, x => x * gain), truth };
}
export function spectrum(audio, end) { // Hann window + radix-2 FFT
  const re = new Float64Array(SIZE), im = new Float64Array(SIZE);
  for (let i = 0, j = 0; i < SIZE; i++) {
    re[j] = (audio[end - SIZE + i] ?? 0) * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / SIZE));
    let b = SIZE >> 1; for (; j & b; b >>= 1) j ^= b; j |= b;
  }
  for (let n = 2; n <= SIZE; n *= 2) for (let k = 0; k < n / 2; k++) {
    const c = Math.cos((-2 * Math.PI * k) / n), s = Math.sin((-2 * Math.PI * k) / n);
    for (let i = k; i < SIZE; i += n) { const j = i + n / 2, a = re[j] * c - im[j] * s, b = re[j] * s + im[j] * c; re[j] = re[i] - a; im[j] = im[i] - b; re[i] += a; im[i] += b; }
  }
  return Float32Array.from({ length: SIZE / 2 }, (_, i) => Math.hypot(re[i], im[i]) / SIZE);
}
export function wav(audio) {
  const b = Buffer.alloc(44 + audio.length * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + audio.length * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(RATE, 24); b.writeUInt32LE(RATE * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(audio.length * 2, 40);
  audio.forEach((x, i) => b.writeInt16LE(Math.max(-1, Math.min(1, x)) * 32000, 44 + i * 2)); return b;
}
