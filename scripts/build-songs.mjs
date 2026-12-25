// Builds data/songs.json from the Open Hymnal Project's ABC files and two smaller collections.
// Usage: node scripts/build-songs.mjs <openhymnal> <christmas-carols> <freehymns>
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { harmonyToChords } from '../music.js';

const LETTER = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const MAJOR = { C: 0, G: 1, D: 2, A: 3, E: 4, B: 5, 'F#': 6, F: -1, Bb: -2, Eb: -3, Ab: -4, Db: -5, Gb: -6 };
export const TICKS = 48; // per quarter note

export function keyInfo(sig) {
  const fifths = MAJOR[sig];
  if (fifths === undefined) throw new Error('unknown key ' + sig);
  const acc = {};
  [...'FCGDAEB'].slice(0, Math.max(0, fifths)).forEach(l => (acc[l] = 1));
  [...'BEADGCF'].slice(0, Math.max(0, -fifths)).forEach(l => (acc[l] = -1));
  return { acc, tonic: (LETTER[sig[0]] + (sig[1] === '#' ? 1 : sig[1] === 'b' ? -1 : 0) + 12) % 12 };
}

function duration(s, unit) {
  if (!s) return unit;
  const m = s.match(/^(\d*)(\/*)(\d*)$/);
  let d = unit * (m[1] ? +m[1] : 1);
  if (m[2]) d /= m[3] ? +m[3] : 2 ** m[2].length;
  return d;
}

// Tokenises one line of music and appends to the voice's state.
export function parseMusic(line, v, unit) {
  const src = line.replace(/![^!]*!/g, '').replace(/"[^"]*"/g, '').replace(/\{[^}]*\}/g, '')
    .replace(/\[[A-Z]:[^\]]*\]/g, '').replace(/%.*/, '').replace(/\\/g, '');
  const re = /(\((\d)(?::(\d*))?(?::(\d*))?)|(\[[^\]|]*\])([\d/]*)(-?)|([_^=]*)([A-Ga-gzxZ])([,']*)([\d/]*)(-?)|(:?\|+[\]:]?|\[\||:\|)|([<>]+)/g;
  let m;
  const pitch = (a, l, o) => {
    const up = l.toUpperCase(), slot = l + o;
    if (a) v.bar[slot] = [...a].reduce((s, c) => s + (c === '^' ? 1 : c === '_' ? -1 : 0), 0);
    let alt = v.bar[slot] ?? v.acc[up] ?? 0;
    const base = 60 + LETTER[up] + (l === up ? 0 : 12) + [...o].reduce((s, c) => s + (c === "'" ? 12 : -12), 0);
    if (!a && v.tie && v.tie.slots[slot] !== undefined) alt = v.tie.slots[slot];
    return [base + alt, slot, alt];
  };
  while ((m = re.exec(src))) {
    if (m[1]) {
      const p = +m[2], q = m[3] ? +m[3] : { 2: 3, 3: 2, 4: 3, 6: 2, 8: 3 }[p] ?? 2;
      v.tup = { f: q / p, n: m[4] ? +m[4] : p };
    } else if (m[13]) { v.bar = {}; v.bars.push(v.time); if (m[13].includes(':')) v.repeat = true; }
    else if (m[14]) {
      v.broken = m[14];
      const last = v.notes.at(-1), f = m[14][0] === '>' ? 1.5 : 0.5;
      const d = last.d * f; v.time += d - last.d; last.d = d;
    } else {
      let pitches, dur, tie, slots = {};
      if (m[5]) {
        const inner = [...m[5].matchAll(/([_^=]*)([A-Ga-g])([,']*)([\d/]*)(-?)/g)];
        pitches = inner.map(x => { const [p, s, a] = pitch(x[1], x[2], x[3]); slots[s] = a; return p; });
        dur = duration(inner[0][4], unit) * (m[6] ? duration(m[6], 1) : 1);
        tie = m[7] || inner.some(x => x[5]);
      } else {
        const rest = /[zxZ]/.test(m[9]);
        dur = duration(m[11], unit); tie = m[12];
        if (rest) pitches = [];
        else { const [p, s, a] = pitch(m[8], m[9], m[10]); pitches = [p]; slots[s] = a; }
      }
      if (v.tup) { dur *= v.tup.f; if (!--v.tup.n) v.tup = null; }
      if (v.broken) { dur *= v.broken[0] === '>' ? 0.5 : 1.5; v.broken = null; }
      v.notes.push({ t: v.time, d: dur, p: pitches, tied: !!v.tie && pitches.length > 0 && v.tie.pitches.includes(Math.max(...pitches)) });
      v.time += dur;
      v.tie = tie && pitches.length ? { slots, pitches } : null;
    }
  }
}

// Splits a w: line into one entry per note: text, '*' (no syllable) or null.
export function parseWords(line) {
  const out = [];
  for (const raw of line.trim().split(/\s+/)) {
    if (!raw || raw === '|') continue;
    const tok = raw.replace(/\\-/g, '\u2011');
    if (/^[*_-]+$/.test(tok)) { for (const _ of tok) out.push(''); continue; }
    for (const part of tok.match(/[^-_*]+-?|[_*-]/g) ?? []) {
      if (/^[_*-]$/.test(part)) { out.push(''); continue; }
      out.push(part.replace(/~/g, ' ').replace(/\u2011(?!$)/g, '\u2011'));
    }
  }
  return out;
}

const readText = f => {
  const b = readFileSync(f);
  try { return new TextDecoder('utf-8', { fatal: true }).decode(b); } catch { return new TextDecoder('windows-1252').decode(b); }
};
// Words that are only capitalised because they open a line of verse.
const OPENERS = /^(A|An|And|All|Are|As|At|Be|Bid|But|By|Can|Did|Do|Echo-|Ere|For|From|Give|Has|Have|Here|Both|Lift|See|Three|Ye|How|If|In|Is|It|Let|Like|Make|May|My|No|Nor|Not|Now|Of|Oh?|On|Or|Our|Shall|So|Still|Sweet-|Than|That|The|Their|Then|There|They|This|Though|Through|Till|To|Un-|Up|Was|We|Were|What|When|Where|Which|While|Who|Whom|Whose|Will|With|Won-|Yet|Your?)$/;
// Hymns whose last bar is not on the home chord (they lead back into a refrain).
const major = t => [t, ''], minor = t => [(t + 9) % 12, 'm'];
const TONAL = {
  'lift-high-the-cross-crucifier': major, 'he-was-not-willing-he-was-not-willing': major,
  'gabriels-message-gabriel': minor, 'i-bind-unto-myself-today-st-patricks-breastplate': minor,
};
const sentence = s => s.charAt(0) + s.slice(1).toLowerCase();

export function parseHymn(text, id, warn = () => {}) {
  const field = k => (text.match(new RegExp(`^${k}:\\s*(.*)$`, 'm'))?.[1] ?? '').replace(/%.*/, '').trim();
  const meta = k => (text.match(new RegExp(`^%OH${k} (.*)$`, 'm'))?.[1] ?? '').trim();
  const credits = [...text.matchAll(/^C:\s*(.*)$/gm)].map(m => m[1].trim()).join(' ').replace(/\s+/g, ' ');
  if (/copyright\s+(\d{4}|©)|©|\(c\)\s*\d{4}|may be freely/i.test(credits)) return { skipped: credits };
  const L = field('L').split('/'), unit = (TICKS * 4 * +L[0]) / +L[1];
  const { acc, tonic } = keyInfo(field('K').split(/\s/)[0]);
  const voices = {}, order = [], lines = [];
  let cur = null;
  for (const line of text.slice(text.search(/^K:/m)).split(/\r?\n/).slice(1)) {
    const vm = line.match(/^\[V:\s*(\w+)\s*\](.*)$/);
    if (vm) {
      const v = (voices[vm[1]] ??= (order.push(vm[1]), { notes: [], time: 0, acc, bar: {}, bars: [], tie: null, tup: null }));
      const from = v.notes.length;
      parseMusic(vm[2], v, unit);
      cur = vm[1] === order[0] ? { from, to: v.notes.length, w: [] } : null;
      if (cur) lines.push(cur);
    } else if (cur && /^w:/.test(line)) cur.w.push(parseWords(line.slice(2).replace(/%.*/, '')));
  }
  const mel = voices[order[0]];

  // Attach syllables: verses[v][noteIndex]
  const count = Math.max(...lines.map(l => l.w.length));
  if (!count) return { skipped: 'no words' };
  const verses = Array.from({ length: count }, () => ({}));
  for (const l of lines) {
    const slots = [];
    for (let i = l.from; i < l.to; i++) if (mel.notes[i].p.length) slots.push(i);
    l.w.forEach((w, k) => {
      while (w.length > slots.length && w.at(-1) === '') w.pop();
      if (w.length > slots.length) warn(`${id}: verse ${k + 1} has ${w.length} syllables for ${slots.length} notes: ${w.slice(slots.length - 1).join(' ')}`);
      w.forEach((s, i) => { if (s) { const n = slots[Math.min(i, slots.length - 1)]; verses[k][n] = verses[k][n] ? verses[k][n] + (verses[k][n].endsWith('-') ? '' : ' ') + s : s; } });
    });
  }
  // Merge tied notes, remapping indexes.
  const map = [], notes = [];
  mel.notes.forEach((n, i) => {
    if (n.tied) { notes.at(-1).d += n.d; map[i] = notes.length - 1; }
    else { notes.push({ ...n }); map[i] = notes.length - 1; }
  });
  let vs = verses.map(v => {
    const o = {};
    for (const [i, s] of Object.entries(v)) { const j = map[i]; o[j] = o[j] ? o[j] + ' ' + s : s; }
    return o;
  });
  // Printed verse numbers can also start part-way through a long score.
  const starts = vs.map(() => []);
  vs.forEach((v, k) => { for (const [i, t] of Object.entries(v)) { const m = t.match(/^\s*(\d+)[.,)]\s*(.*)$/); if (m) { starts[k].push([+i, +m[1]]); if (m[2]) v[i] = m[2]; else delete v[i]; } } });
  vs = vs.filter((v, i) => i === 0 || Object.keys(v).length > 3);

  // A run of 4+ syllables that only verse 1 carries is a refrain.
  const shared = new Set();
  if (vs.length > 1) {
    let run = [];
    const flush = () => { if (run.filter(i => vs[0][i]).length >= 4) run.forEach(i => shared.add(i)); run = []; };
    notes.forEach((_, i) => { if (vs.slice(1).some(v => v[i])) flush(); else run.push(i); });
    flush();
    // Trim silent notes and finish any word the refrain started inside.
    let open = false;
    notes.forEach((_, i) => { if (!vs[0][i]) return; if (open && shared.has(i) && !shared.has(i - 1)) shared.delete(i); open = vs[0][i].endsWith('-'); });
  }

  // Line breaks: hymn metre when it adds up, otherwise punctuation + capital.
  const metre = meta('METRICAL').match(/^[\d\s]+$/) ? meta('METRICAL').trim().split(/\s+/).map(Number) : null;
  const sung = (v, only) => Object.keys(v).map(Number).filter(i => !only || !shared.has(i));
  let metreBreaks = null;
  if (metre && metre.length > 1) {
    const total = metre.reduce((a, b) => a + b);
    for (const only of [false, true]) {
      const s = sung(vs[0], only);
      if (metreBreaks || s.length !== total) continue;
      let c = 0; const br = metre.slice(0, -1).map(n => s[(c += n)]);
      if (br.every(i => { const p = s[s.indexOf(i) - 1]; return !vs[0][p].endsWith('-'); })) metreBreaks = new Set(br);
    }
  }
  // Without a usable metre, verses vote on where their shared line breaks fall.
  const votes = {};
  let voted = null;
  const layout = (v, idx) => {
    // A verse with a pickup word of its own may break one note either side of the vote.
    const own = i => { const p = idx[idx.indexOf(i) - 1]; return p !== undefined && /[,;:.!?]["'”’)]*$/.test(v[p].trim()) && /^["'“‘(]*[A-Z]/.test(v[i]); };
    const near = i => [idx[idx.indexOf(i) - 1], idx[idx.indexOf(i) + 1]].filter(j => j !== undefined);
    const byVote = i => voted.has(i) ? own(i) || !near(i).some(own) : own(i) && near(i).some(j => voted.has(j) && !own(j));
    const out = []; let line = [], prev = null;
    for (const i of idx) {
      const t = v[i], sep = prev !== null && !v[prev].endsWith('-');
      const natural = sep && /^["'“‘(]*[A-Z]/.test(t) && ((/[,;:.!?]["'”’)]*$/.test(v[prev].trim()) && line.length >= 4) || (line.length >= 5 && OPENERS.test(t)));
      const byMetre = metreBreaks && [...metreBreaks].some(b => b > prev && b <= i) && prev !== null;
      if (line.length && sep && (metreBreaks && !shared.has(i) ? byMetre : voted && !shared.has(i) ? byVote(i) || (natural && line.length >= 12) : natural)) {
        votes[i] = (votes[i] ?? 0) + 1; out.push(line); line = []; }
      line.push([i, t]); prev = i;
    }
    if (line.length) out.push(line);
    return out;
  };
  if (!metreBreaks && vs.length > 2) {
    vs.forEach(v => layout(v, sung(v, true)));
    voted = new Set(Object.keys(votes).filter(i => votes[i] > vs.length / 2).map(Number));
  }
  const stanzas = [];
  vs.forEach((v, k) => {
    const cuts = starts[k].length ? starts[k] : [[0, k + 1]], idx = sung(v, true);
    cuts.forEach(([, n], c) => {
      const own = idx.filter(i => (c === 0 || i >= cuts[c][0]) && (!cuts[c + 1] || i < cuts[c + 1][0]));
      if (own.length) stanzas.push({ n, lines: layout(v, own) });
    });
  });
  stanzas.sort((a, b) => a.n - b.n);
  const refrain = shared.size ? layout(vs[0], sung(vs[0]).filter(i => shared.has(i))) : null;
  const first = sung(vs[0], true)[0];
  const refrainFirst = refrain?.length ? refrain[0][0][0] < first : false;

  // Further verses printed below the score.
  const below = [...text.matchAll(/^(?:W:|%%(?!\w+ ))[ \t]?(.*)$/gm)].map(m => m[1].replace(/\\t/g, ' ').trim());
  const extra = []; let ex = null;
  for (const raw of below) {
    const m = raw.match(/^(\d+)\s*[.)]\s*(.*)$/);
    if (m) { ex = { n: +m[1], lines: m[2] ? [m[2]] : [] }; extra.push(ex); }
    else if (!raw) ex = null;
    else if (ex && !/^(begintext|endtext|multicol|vskip|%)/.test(raw)) ex.lines.push(raw);
  }

  // Other voices, for playback and harmony.
  const compact = ns => {
    const out = [];
    for (const n of ns) { if (n.tied && out.length) out.at(-1)[1] += n.d; else out.push([n.p.length ? Math.max(...n.p) : 0, n.d]); }
    return out.map(([p, d]) => [p, Math.round(d)]);
  };
  // Some scores write two voices on one staff as chords: split them apart.
  const split = v => v.notes.filter(n => n.p.length > 1).length > v.notes.length / 3
    ? [v, { ...v, notes: v.notes.map(n => ({ ...n, p: n.p.length ? [Math.min(...n.p)] : [] })) }] : [v];
  const parts = order.flatMap((k, i) => i ? split(voices[k]) : split(voices[k]).slice(1)).filter(v => Math.abs(v.time - mel.time) < 1 && v.notes.some(n => n.p.length));
  const melody = notes.map(n => [n.p.length ? Math.max(...n.p) : 0, Math.round(n.d)]);
  const total = melody.reduce((a, n) => a + n[1], 0);
  const p4 = parts.map(v => compact(v.notes));
  const chords = parts.length >= 2 ? harmonyToChords([mel, ...parts].map(v => v.notes), /\/8/.test(field('M')) ? TICKS * 1.5 : TICKS, notes) : [];

  const pitched = notes.map((n, i) => [n, i]).filter(([n]) => n.p.length).map(([n]) => Math.max(...n.p));
  // The source writes minor and modal hymns with the relative major's signature,
  // so the real tonal centre is read from where melody and bass come to rest.
  const bassEnd = p4.length ? p4.at(-1).filter(n => n[0]).at(-1)[0] % 12 : null, melEnd = pitched.at(-1) % 12;
  const deg = (n) => (n - tonic + 12) % 12, MODES = { 0: '', 9: 'm', 2: 'dorian', 7: 'mixolydian', 4: 'phrygian' };
  // Dorian tunes are called minor in every modern hymnal.
  MODES[2] = 'm';
  let mode = '', home = tonic;
  const end = bassEnd ?? melEnd;
  if (MODES[deg(end)] && (melEnd === end || deg(end) === 9)) { mode = MODES[deg(end)]; home = end; }
  if (TONAL[id]) [home, mode] = TONAL[id](tonic);
  const tune = (credits.match(/['‘]([^']{2,60}?)['’](?=[\s,.]|$)/g) ?? []).map(s => s.slice(1, -1));
  const c = credits.replace(/copyright:.*$/i, '').replace(/'untitled' (by )?/, '').replace(/^\W+/, '').trim();
  return {
    song: {
      id, title: field('T').replace(/\s+/g, ' '),
      tune: id.tune, credits: c, theme: sentence(meta('CATEGORY')),
      topics: [...meta('TOPICS').matchAll(/\{([^}[]*)/g)].map(m => m[1].trim()),
      tonic: home, sig: tonic, mode, lo: Math.min(...pitched), hi: Math.max(...pitched),
      time: field('M'), bpm: +(text.match(/\[Q:\s*1\/4\s*=\s*(\d+)/)?.[1] ?? 100),
      melody, parts: p4, bars: [...new Set(mel.bars.map(Math.round))].filter(b => b > 0 && b < total),
      chords, stanzas: stanzas.map(s => s.lines), refrain, refrainFirst, extra: extra.filter(e => e.lines.length > 1),
    },
    repeat: mel.repeat, metre: !!metreBreaks, tune,
  };
}

async function main() {
  const { CAROLS, FREE, FIXES, KEEP } = await import('./catalog.mjs'), { parseCarol, header } = await import('./lilypond.mjs');
  const { library, readFree } = await import('./freehymns.mjs'), { labelsFor } = await import('./labels.mjs'), { slug } = await import('./finish.mjs');
  const [hymnal, carols, free] = process.argv.slice(2), songs = [], skipped = [], warns = [];
  if (!free) throw new Error('Give three folders: openhymnal, christmas-carols and freehymns. See the README.');
  const root = join(hymnal, 'Complete');
  for (const dir of readdirSync(root).sort()) for (const f of readdirSync(join(root, dir)).filter(f => f.endsWith('.abc')).sort()) {
    const base = f.slice(0, -4), dash = base.indexOf('-');
    const id = base.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    try {
      const r = parseHymn(readText(join(root, dir, f)), id, w => warns.push(w));
      if (r.skipped) { skipped.push(`${id}: ${r.skipped.slice(0, 200)}`); continue; }
      const t = base.slice(dash + 1).split('-')[0].replace(/_/g, ' ');
      r.song.tune = /^untitled$/i.test(t) ? '' : t;
      r.song.labels = labelsFor(r.song.theme, r.song.topics);
      if (r.repeat) warns.push(id + ': has repeats');
      songs.push(r.song);
    } catch (e) { skipped.push(`${id}: ERROR ${e.message}`); }
  }
  // Two sources can hold the same hymn: compare titles and opening words.
  const bare = s => s.normalize('NFD').toLowerCase().replace(/[^a-z]/g, ''), opening = s => bare(s.stanzas[0].flat().map(x => x[1]).join('')).slice(0, 24);
  const add = song => {
    const twin = songs.find(s => s.id === song.id || bare(s.title) === bare(song.title) || (opening(s) === opening(song) && s.tune === song.tune));
    if (twin) { skipped.push(`${song.id}: same as ${twin.id}`); return; }
    songs.push(song);
  };
  const plainTitle = t => t.replace(/[’‘]/g, "'").replace(/[!,]$/, ''), stop = t => t.trim().replace(/\s+/g, ' ').replace(/[.,;]*$/, '.').replace('Josesph', 'Joseph').replace('Garbriel', 'Gabriel').replace('Hoffmann', 'Hoffman');
  for (const [file, { title = plainTitle(file), labels = ['Christmas'], tune = '', ...options } = {}] of CAROLS) {
    const text = readFileSync(join(carols, 'ly/unmapped', file + '.ly'), 'utf8'), h = { ...header(text), ...options };
    const from = h.tagline.replace(/^from\s*|,?\s*(via\s*)?[\w.\s-]*\.(com|org)\b.*$/gi, '').trim();
    const credits = [h.poet && 'Words: ' + stop(h.poet), h.composer && 'Music: ' + stop(h.composer.replace(/^Arranged/, 'arranged')), h.arranger && stop(h.arranger), from && 'From ' + stop(from)].filter(Boolean).join(' ');
    const { poet, composer, ...settings } = options;
    add(parseCarol(text, { id: slug(title), title, tune, credits, theme: labels[0], topics: [], labels, ...settings }, w => warns.push(`${file}: ${w}`)));
  }
  const lib = library(free);
  for (const [label, names] of Object.entries(FREE)) for (const name of names.split(' ')) {
    try {
      const r = readFree(lib, name, { id: '', title: '', tune: '', credits: '', theme: label, topics: [], labels: [label] }, FIXES[name]), s = r.song;
      s.title = plainTitle(r.heading); s.id = slug(s.title); if (KEEP[name]) s.stanzas.length = KEEP[name];
      const by = r.meta.split('\n').flatMap(l => { const m = l.match(/^\s*(Author|Translat\w+)[^:]*:\s*(.*\S)/); return m ? [(m[1] === 'Author' ? '' : 'translated by ') + m[2]] : []; }).filter(x => !KEEP[name] || !/unknown/i.test(x));
      s.credits = `Words: ${stop(by.join('; '))} Music: ${stop(r.composer)}`; add(s);
    } catch (e) { skipped.push(`${name}: ERROR ${e.message}`); }
  }
  const out = join(dirname(fileURLToPath(import.meta.url)), '../data/songs.json');
  writeFileSync(out, '[\n' + songs.map(s => JSON.stringify(s)).join(',\n') + '\n]\n');
  console.log(`${songs.length} songs written, ${skipped.length} skipped, ${warns.length} warnings`);
  console.log(skipped.join('\n')); console.log(warns.join('\n'));
}
if (process.argv[1] === fileURLToPath(import.meta.url)) main();
