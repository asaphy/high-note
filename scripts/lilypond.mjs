// Reads the LilyPond scores of Benjamin Bloomfield's "A Collection of Christmas Carols".
// Only the parts of the language those files use.
import { finish, homeKey, TICKS } from './finish.mjs';

const STEP = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 }, LETTERS = 'cdefgab';
const FIFTHS = { c: 0, g: 1, d: 2, a: 3, e: 4, b: 5, fis: 6, f: -1, bes: -2, ees: -3, aes: -4, des: -5, ges: -6 };
const MODE = { major: 0, minor: -3, dorian: -2, mixolydian: -1 };
const VALUE = String.raw`(?:##[tf]|#?"[^"]*"|#'?\((?:[^()]|\([^()]*\))*\)|#?'?[-\w.:]+)`;

function block(src, name) {
  const m = new RegExp(String.raw`^\s*${name}\s*=\s*`, 'm').exec(src);
  if (!m) return null;
  const open = src.indexOf('{', m.index + m[0].length);
  let depth = 0, i = open;
  for (; i < src.length; i++) { if (src[i] === '{') depth++; else if (src[i] === '}' && !--depth) break; }
  return { head: src.slice(m.index + m[0].length, open), body: src.slice(open + 1, i) };
}
const clean = s => s
  .replace(new RegExp(String.raw`\\(?:override|set)\s+[\w.]+(?:\s*#'[-\w]+)*\s*=\s*${VALUE}`, 'g'), '')
  .replace(/\\(?:unset|revert)\s+[\w.]+(?:\s*#'[-\w]+)*/g, '')
  .replace(/(?:\\mark|[-^_]?\\markup)\s*(?:\\markup\s*)?(?:\\[-\w]+\s*(?:#\S+\s*)?)*(?:"[^"]*"|\{(?:[^{}]|\{[^{}]*\})*\})/g, '')
  .replace(/\\tempo\s*(?:"[^"]*")?\s*(?:\d+\.*\s*=\s*\d+)?/g, '').replace(/\\(?:bar|clef)\s*(?:"[^"]*"|\w+)/g, '')
  .replace(/\\(?:key\s+\w+\s*\\\w+|time\s+\d+\/\d+|partial\s+[\d.*]+|ottava\s*#-?\d)/g, '')
  .replace(/\\(?:grace|acciaccatura|appoggiatura)\s*(?:\{[^{}]*\}|\S+)/g, '').replace(/[-^_]"[^"]*"/g, '');

/** Notes of one voice as [{ d, p, tied, held }], where held notes carry no syllable of their own. */
export function parseVoice({ head, body }, unfold = false) {
  const ref = head.match(/\\relative\s+([a-g](?:is|es|s)*)([',]*)/);
  const toks = clean(body).match(/<<|>>|\\\\|\\[a-zA-Z]+|<(?=[^<>]*>)[^<>]*>[\d.]*(?:\*\d+(?:\/\d+)?)?|[a-gqrsR](?:is|es|s)*(?![a-z])[',]*[!?]?\d*\.*(?:\*\d+(?:\/\d+)?)?|\d+\/\d+|[{}()[\]~|]|\S+?/g) ?? [];
  const st = { step: ref ? LETTERS.indexOf(ref[1][0]) + 7 * oct(ref[2]) : 0, d: TICKS, q: [] };
  function oct(s) { return 3 + (s.match(/'/g)?.length ?? 0) - (s.match(/,/g)?.length ?? 0); }
  const pitch = (tok, from) => {
    const m = tok.match(/^([a-g])((?:is|es|s)*)([',]*)/); let step = LETTERS.indexOf(m[1]) + 7 * Math.floor(from / 7);
    while (step - from > 3) step -= 7; while (from - step > 3) step += 7;
    step += 7 * (oct(m[3]) - 3);
    const alt = (m[2].match(/is/g)?.length ?? 0) - (m[2].replace(/is/g, '').match(/s/g)?.length ?? 0);
    return [12 * (Math.floor(step / 7) + 1) + STEP[m[1]] + alt, step];
  };
  const dur = s => {
    const m = s.match(/(\d+)?(\.*)(?:\*(\d+)(?:\/(\d+))?)?$/);
    if (m[1]) { let d = (TICKS * 4) / +m[1], add = d; for (const _ of m[2]) d += add /= 2; st.d = d; }
    return st.d * (m[3] ? +m[3] / +(m[4] ?? 1) : 1);
  };
  const beamed = /\\autoBeamOff/.test(body); let i = 0;
  const run = (scale, end) => {
    let out = [], tie = false, slur = 0, beam = 0;
    const push = (p, d) => { out.push({ d: d * scale, p, tied: tie && p.length > 0, held: slur > 0 || beam > 0 }); tie = false; };
    while (i < toks.length) {
      const t = toks[i++];
      if (t === end || (end === '\\\\' && t === '>>')) { if (t === '>>') i--; return out; }
      if (t === '{') out.push(...run(scale, '}'));
      else if (t === '<<') { const start = st.step, a = run(scale, '\\\\'); st.step = start; if (toks[i] === '>>') i++; else run(scale, '>>'); out.push(...a); }
      else if (t === '\\times') { const [a, b] = toks[i++].split('/'); i++; out.push(...run((scale * a) / b, '}')); }
      else if (t === '\\repeat') {
        const kind = toks.slice(i, i + 8).join(''); while (toks[i] !== '{') i++; i++;
        const n = +kind.match(/(?:unfold|volta)(\d)/)[1], times = unfold || /unfold/.test(kind) ? n : 1, a = run(scale, '}');
        const ends = [];
        if (toks[i] === '\\alternative') { i += 2; while (toks[i] === '{') { i++; ends.push(run(scale, '}')); } i++; }
        for (let k = 0; k < times; k++) out.push(...a.map(x => ({ ...x })), ...(times === 1 ? ends.flat() : ends[Math.max(0, k - n + ends.length)] ?? []));
      }
      else if (t === '~') tie = true;
      else if (t === '(') { slur = 1; } else if (t === ')') { slur = 0; }
      else if (t === '[' && beamed) beam = 1; else if (t === ']') beam = 0;
      else if (t === '\\rest') { const n = out.at(-1); n.p = []; }
      else if (t[0] === '<' && t !== '<') {
        const inner = t.slice(1, t.indexOf('>')).match(/[a-g](?:is|es|s)*[',]*/g); let at = st.step, first = null; const p = [];
        for (const x of inner) { const [m, s] = pitch(x, at); at = s; first ??= s; p.push(m); }
        st.step = first; st.q = p; push(p, dur(t.slice(t.indexOf('>') + 1)));
      } else if (/^q/.test(t)) push(st.q, dur(t.slice(1)));
      else if (/^[rsR]/.test(t)) push([], dur(t.slice(1)));
      else if (/^[a-g]/.test(t)) { const [m, s] = pitch(t, st.step); st.step = s; push([m], dur(t)); }
    }
    return out;
  };
  const out = run(1, null); return out;
}

/** Words as '\n', { s, free } syllables, { verse } where a printed number starts a verse, and { voice } where they follow another part. */
function parseLyrics(body) {
  const out = []; let free = false;
  const src = body.replace(/\\set\s+stanza\s*=(.*)$/gm, (_, v) => { const n = v.match(/"\s*(\d+)[.,]/); return n ? `\\verse${'i'.repeat(+n[1])}` : ''; })
    .replace(/\\markup\s*(?:\\[-\w]+\s*)*\{[^{}]*\}/g, '_').replace(/\\markup\s*(?:\\[-\w]+\s*)*/g, '')
    .replace(new RegExp(String.raw`\\override\s+[\w.]+(?:\s*#'[-\w]+)*\s*=\s*${VALUE}`, 'g'), '')
    .replace(/\\repeat\s+unfold\s*(\d+)\s*(?:\{\s*\\skip\s*\d+\s*\}|\\skip\s*\d+)/g, (_, n) => ' _'.repeat(+n))
    .replace(/\\set\s+ignoreMelismata\s*=\s*##(t|f)/g, (_, x) => (x === 't' ? '\\free' : '\\bound')).replace(/\\unset\s+ignoreMelismata/g, '\\bound')
    .replace(/\\set\s+associatedVoice\s*=\s*#?"(\w+)"/g, '\\to$1').replace(/\\unset\s+associatedVoice/g, '\\tobase')
    .replace(new RegExp(String.raw`\\set\s+[\w.]+\s*=\s*${VALUE}`, 'g'), '').replace(/\\unset\s+[\w.]+/g, '');
  for (const t of src.match(/\n|"[^"]*"|\\skip\s*\d[\d.*]*|\\[a-zA-Z]+|[{}]|[^\s"{}\\]+/g) ?? []) {
    if (t === '\n') out.push('\n');
    else if (t === '\\free') free = true; else if (t === '\\bound') free = false;
    else if (/^\\verse/.test(t)) out.push({ verse: t.length - 6 });
    else if (/^\\to(base|sopranos|altos|tenors|basses)$/.test(t)) out.push({ voice: t.slice(3) });
    else if (/^\\skip/.test(t) || t === '_' || t === '""') out.push({ s: '', free });
    else if (t[0] === '\\' || t === '{' || t === '}' || t === '__') continue;
    else if (t === '--') { const l = out.findLast(x => x.s); if (l && !/[-\u2011]$/.test(l.s)) l.s += '-'; }
    else out.push({ s: t.replace(/^"|"$/g, '').replace(/[~_]/g, ' ').trim(), free });
  }
  return out;
}
/** Puts syllables on melody notes; returns [{ n, lines }], one for each verse number met. */
function sing(words, voices, base, first, cut, warn) {
  const mel = voices.sopranos, out = [{ n: first, lines: [[]] }]; let v = voices[base], i = 0, now = 0;
  for (const w of words) {
    const lines = out.at(-1).lines;
    if (w === '\n') { if (lines.at(-1).length && !/[-\u2011]$/.test(lines.at(-1).at(-1)[1])) lines.push([]); continue; }
    if (w.verse) { if (lines.flat().length) { out.push({ n: w.verse, lines: [[]] }); if (i > v.length - 2) i = now = 0; } else out.at(-1).n = w.verse; continue; }
    if (w.voice) { v = voices[w.voice === 'base' ? base : w.voice]; i = v.findIndex(n => n.t >= now - 0.5); if (i < 0) i = v.length; continue; }
    while (i < v.length && (!v[i].p.length || (!w.free && (v[i].held || v[i].tied)))) i++;
    if (i >= v.length) {
      // Some scores print a last line twice for a tune that sings it once.
      const left = words.slice(words.indexOf(w)).map(x => x.s ?? '').join(' ').trim(), last = lines.findLast(l => l.length), bare = t => t.replace(/[^\p{L} ]/gu, '').replace(/ +/g, ' ');
      if (last && bare(left) === bare(last.map(x => x[1]).join(' '))) last.at(-1)[1] = left.split(' ').at(-1); else if (!cut) warn(`too many syllables from "${w.s}"`);
      break;
    }
    let at = mel.findLastIndex(n => n.t <= v[i].t + 0.5); if (!mel[at].p.length) at = mel.findIndex((n, k) => k > at && n.p.length);
    if (w.s) lines.at(-1).push([at, w.s]);
    now = v[i].t + v[i].d; i++;
  }
  return out.map(x => ({ n: x.n, lines: tidy(x.lines.filter(l => l.length)) })).filter(x => x.lines.length);
}
/** Undoes line breaks the printed page needed but the verse doesn't. */
function tidy(lines) {
  const out = [];
  for (const l of lines) {
    const prev = out.at(-1);
    if (prev && (/^[a-z]/.test(l[0][1]) && Math.min(l.length, prev.length) <= (/[,;:.!?]\W*$/.test(prev.at(-1)[1]) ? 4 : 6) || l.length < 2 && !/[.!?]$/.test(prev.at(-1)[1]) || prev.length < 2 && !/[,.!?]$/.test(prev[0][1]))) prev.push(...l); else out.push([...l]);
  }
  return out;
}

/** Repeats are written out only when the words need the second time through. */
export function parseCarol(text, info, warn = () => {}) {
  let out;
  for (const unfold of info.unfold !== undefined ? [info.unfold] : [false, true]) {
    const said = [], song = read(text, info, unfold, m => said.push(m));
    if (!out || said.length < out.said.length) out = { song, said };
    if (!said.length) break;
  }
  out.said.forEach(m => warn(m));
  return out.song;
}
const NUMERAL = { '': 1, II: 2, III: 3, IV: 4, V: 5, VI: 6, VII: 7, VIII: 8, IX: 9, X: 10, XI: 11, XII: 12 };
function read(text, { unfold: _, skip = [], fix = [], pre = false, fold = false, piano = false, beats = Infinity, ...info }, unfold, warn) {
  let src = text.replace(/^\uFEFF/, '').replace(/\r/g, '').replace(/%\{[\s\S]*?%\}/g, '').replace(/%.*$/gm, '');
  for (const [a, b] of fix) { if (!src.includes(a)) throw new Error(`${info.id}: nothing to correct at "${a}"`); src = src.replaceAll(a, b); }
  const get = n => block(src, n), global = get('global').body;
  const voice = n => {
    const one = m => { const b = get(m); return b ? parseVoice(/\\autoBeamOff/.test(global) ? { ...b, body: '\\autoBeamOff ' + b.body } : b, unfold) : []; };
    const lead = pre ? one('sopMusicPre').reduce((s, x) => s + x.d, 0) : 0, intro = pre ? one(n + 'Pre') : [];
    let t = 0; const all = [...(lead && !intro.length ? [{ d: lead, p: [] }] : intro), ...one(n)].map(x => { const o = { ...x, t }; t += x.d; return o; });
    return all.filter(x => x.t < beats * TICKS);
  };
  const voices = { sopranos: voice('sopMusic'), altos: voice('altoMusic'), tenors: voice('tenorMusic'), basses: voice('bassMusic') }, mel = voices.sopranos;
  const [, key, mode] = global.match(/\\key\s+(\w+)\s*\\(\w+)/) ?? src.match(/\\key\s+(\w+)\s*\\(\w+)/);
  const names = [...src.matchAll(/^\s*(\w*Words\w*)\s*=\s*(?:\\lyricmode|\{)/gm)].map(m => m[1]).filter(n => !/tenor|bass/.test(n) && !skip.includes(n));
  const sung = names.flatMap(n => {
    const to = src.match(new RegExp(String.raw`\\lyricsto\s*"?(\w+)"?\s*\\${n}\b`))?.[1], base = voices[to]?.length ? to : 'sopranos';
    const tail = pre && n.startsWith('alto') ? get(n.replace('alto', 'chorus'))?.body ?? '' : '';
    if (pre && n.startsWith('chorus')) return [];
    return sing(parseLyrics(get(n).body + tail), voices, base, NUMERAL[n.split('Words')[1]] ?? 99, beats < Infinity, m => warn(`${n}: ${m}`)).map(v => ({ ...v, name: n }));
  });
  const main = sung.some(v => /^altoWords/.test(v.name)) ? /^altoWords/ : /^sopWords/;
  const own = sung.filter(v => main.test(v.name) && v.n < 99).sort((a, b) => a.n - b.n), numbers = own.map(v => v.n);
  let verses = own.map(v => v.lines);
  if (fold) { // the tune is printed once and the words go round it twice
    const end = mel.at(-1).t + mel.at(-1).d, half = mel.findIndex(n => n.t >= end / 2 - 0.5); verses = own.flatMap(v => { const a = v.lines.filter(l => l[0][0] < half), b = v.lines.filter(l => l[0][0] >= half).map(l => l.map(([i, s]) => [i - half, s])); return [a, b]; });
    verses = [...verses.filter((_, i) => i % 2 === 0), ...verses.filter((_, i) => i % 2)].filter(v => v.length);
    for (const v of Object.values(voices)) { const k = v.findIndex(n => n.t >= end / 2 - 0.5); if (k >= 0) v.length = k; }
  }
  // Words printed above the staff, or carried by a single verse, belong to everyone: a refrain.
  const count = {}; verses.forEach(v => v.flat().forEach(([i]) => (count[i] = (count[i] ?? 0) + 1)));
  let refrain = sung.filter(v => !main.test(v.name) || v.n === 99).flatMap(v => v.lines).filter(l => l.every(([i]) => !count[i]));
  if (verses.length > 1) verses = verses.map(v => {
    const only = v.filter(l => l.every(([i]) => count[i] === 1));
    if (only.flat().length < 4 || (only.length === v.length && verses.length < 4)) return v;
    refrain.push(...only); return v.filter(l => !only.includes(l));
  }).filter(v => v.length);
  refrain = refrain.length ? refrain.sort((a, b) => a[0][0] - b[0][0]) : null;
  const f = FIFTHS[key] + MODE[mode], sig = (f * 7 + 120) % 12, tonic = (Object.fromEntries(Object.entries(FIFTHS).map(([k, v]) => [k, (v * 7 + 120) % 12])))[key];
  const time = global.match(/\\time\s+(\d+\/\d+)/)?.[1] ?? '4/4';
  const t = src.match(/\\tempo\s+(\d+)(\.?)\s*=\s*(\d+)/), bpm = t ? (4 / +t[1]) * (t[2] ? 1.5 : 1) * +t[3] : 100;
  const [n, d] = time.split('/').map(Number), bar = (n * 4 * TICKS) / d, total = mel.reduce((s, x) => s + x.d, 0);
  const p = global.match(/\\partial\s+(\d+)(\.?)/), pick = p ? ((4 * TICKS) / +p[1]) * (p[2] ? 1.5 : 1) : 0;
  const last = (v, pick) => { const n = v.findLast(n => n.p.length); return n && pick(...n.p) % 12; };
  const home = mode === 'major' ? homeKey(tonic, last(voices.basses, Math.min), last(mel, Math.max)) : { tonic, mode: { minor: 'm', dorian: 'm' }[mode] ?? mode };
  return finish({
    ...info, ...home, sig, time, bpm: Math.round(bpm),
    voices: Object.values(voices), under: ['pianoRH', 'pianoLH'].filter(() => piano).map(voice),
    bars: Array.from({ length: Math.ceil(total / bar) }, (_, k) => (pick || bar) + k * bar), beat: d === 8 ? TICKS * 1.5 : TICKS, verses, refrain,
  });
}
export const header = text => Object.fromEntries(['title', 'poet', 'composer', 'arranger', 'tagline'].map(k => [k, [...(text.match(new RegExp(String.raw`^\s*${k}\s*=(.*(?:\n\s+[^\s=]+[^=\n]*$)*)`, 'm'))?.[1] ?? '').replace(/font-name \. "[^"]*"/g, '').matchAll(/"([^"]*)"/g)].map(m => m[1]).join('').trim()]));
