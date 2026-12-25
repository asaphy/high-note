// Reads songs from freehymns.org: words in one file, the tune in another. The tune's
// syllable line holds labels such as B3, meaning line B, syllable 3.
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { keyInfo, parseMusic, parseWords } from './build-songs.mjs';
import { finish, homeKey, TICKS } from './finish.mjs';

const files = (dir, ext) => Object.fromEntries(readdirSync(dir, { recursive: true }).filter(f => f.endsWith(ext)).map(f => [f.split('/').at(-1).slice(0, -ext.length), join(dir, f)]));
export const library = root => ({ words: files(join(root, 'en'), '.txt'), tunes: files(join(root, 'music'), '.abc') });

/** Slots of one printed line: text, or '' where the note before is held on. */
function slots(line) {
  const out = [], src = line.replace(/\/:|:\/|\\n|\(x2\)/g, ' ').replace(/\\-/g, '\u2011').replace(/-+(?=\s|$)/g, '').trim();
  for (const word of src.split(/\s+/)) {
    for (const part of word.match(/[^-_=\u2011]+[-\u2011]?|[_=]/g) ?? []) {
      if (/^[_=]$/.test(part)) {
        const more = word.endsWith(part) || out.at(-1).endsWith?.('-') ? '' : '-'; // "mount_ain" is one word
        if (more) for (let k = out.length - 1; k >= 0; k--) if (out[k]) { out[k] += more; break; }
        out.push('');
      } else out.push(part.replace(/~/g, ' '));
    }
  }
  return out;
}

/** Ways a word is squeezed onto one note fewer: heav-en, trav-el-ing, learn-ed. */
const SQUEEZE = [/\b(ev)-(['’]?ry)/i, /(pow|tow|heav|pray|flow|show|giv|ov|ev|driv|ris)-(e[nr])\b/i, /(\w)-(['’e]r-ing|el-ing|en-ing)\b/i, /(o-be)-(dience|di)/i, /(tin)-(u)/i, /(co)-(mes)/i, /(\w)-(ed)\b/i, /(\w)-(['’]\w)/];
export function parseFree(wordsText, tuneText, info) {
  let [body, ...rest] = wordsText.replace(/\r/g, '').split(/^---/m); const meta = rest.join('\n');
  // The site notes where it has reworded a hymn, as new=original. Sing the original.
  for (const [, now, was] of (rest.find(r => /^\s*Original\s*\n/.test(r)) ?? '').matchAll(/^(.+?)=(.+)$/gm)) {
    if (!body.includes(now)) throw new Error(`cannot restore "${was}"`); body = body.replaceAll(now, was);
  }
  const field = k => (tuneText.match(new RegExp(`^${k}:\\s*(.*)$`, 'm'))?.[1] ?? '').replace(/%.*/, '').trim();
  const L = field('L').split('/'), unit = (TICKS * 4 * +L[0]) / +L[1], { acc, tonic } = keyInfo(field('K').replace(/maj$/, ''));
  const after = tuneText.replace(/\r/g, '').replace(/\n\+:/g, ' ').slice(tuneText.search(/^K:/m)).split('\n').slice(1);
  if (after.some(l => /^K:|\[K:/.test(l))) throw new Error('changes key');
  const voices = {}, labels = {}; let v = null, line = null;
  for (const l of after) {
    const head = l.match(/^V:\s*(\w+)/);
    if (head) { v = voices[head[1]] ??= { notes: [], time: 0, acc, bar: {}, bars: [], tie: null, tup: null }; continue; }
    if (/^w:/.test(l)) {
      if (v !== Object.values(voices)[0] || !line) continue;
      const at = []; for (let i = line[0]; i < line[1]; i++) if (v.notes[i].p.length) at.push(i);
      parseWords(l.slice(2)).forEach((w, k) => { const m = w.match(/^([A-Z])(\d+)$/); if (m) { if (at[k] === undefined) throw new Error('label without a note: ' + w); (labels[m[1]] ??= [])[+m[2] - 1] = at[k]; } });
    } else if (l.trim() && !/^[A-Za-z]:|^%/.test(l) && v) { const from = v.notes.length; parseMusic(l, v, unit); line = [from, v.notes.length]; if (v.repeat) throw new Error('has repeats'); }
  }
  const verses = []; let refrain = null, next = 'A';
  for (const block of body.split(/\n\s*\n/)) {
    const [head, ...lines] = block.trim().split('\n'), m = head.match(/^(Verse|Refrain)\s*\d*:\s*\d*(?:@(\w)(\d+))?/);
    if (!m) continue;
    if (m[2] && (/[a-z]/.test(m[2]) || m[3] !== '1')) { if (/[A-Z]/.test(m[2])) throw new Error('starts mid-line'); continue; }
    let letter = m[2] ?? (m[1] === 'Verse' ? 'A' : next);
    const placed = lines.filter(l => l.trim()).map(l => {
      const at = labels[letter]; let s = slots(l);
      if (s.length === at?.length + 1) { const r = SQUEEZE.find(r => r.test(l)); if (r) s = slots(l.replace(r, '$1$2')); }
      if (s.length !== at?.length) throw new Error(`${head} line ${letter} has ${s.length} syllables for ${at?.length} places: ${l}`);
      letter = String.fromCharCode(letter.charCodeAt(0) + 1);
      return s.map((t, i) => [at[i], t]).filter(x => x[1]);
    });
    if (m[1] === 'Verse') { verses.push(placed); if (!m[2]) next = letter; } else if (!refrain) refrain = placed; else throw new Error('has two refrains');
  }
  const [mel, ...parts] = Object.values(voices).map(x => x.notes), low = parts.at(-1)?.filter(n => n.p.length).at(-1), d = +field('M').split('/')[1];
  const end = mel.filter(n => n.p.length).at(-1), home = homeKey(tonic, low ? Math.min(...low.p) % 12 : null, Math.max(...end.p) % 12);
  return {
    song: finish({
      ...info, ...home, sig: tonic, time: { C: '4/4', 'C|': '2/2' }[field('M')] ?? field('M'), bpm: Math.round(+(field('Q').match(/=\s*(\d+)/)?.[1] ?? 100)),
      voices: [mel, ...parts], verses, refrain, bars: Object.values(voices)[0].bars, beat: d === 8 ? TICKS * 1.5 : TICKS,
    }), meta, composer: [...tuneText.matchAll(/^C:\s*(.*)$/gm)].map(m => m[1].trim()).join('; '), tune: field('T'),
    source: tuneText.match(/^Z:Sources?:\s*(.*)$/m)?.[1] ?? '', terms: tuneText.match(/^Z:Terms:\s*(.*)$/m)?.[1] ?? '',
  };
}
export function readFree(lib, name, info, fixes = []) {
  let text = readFileSync(lib.words[name], 'utf8');
  for (const [a, b] of fixes) { if (!text.includes(a)) throw new Error(`${name}: nothing to correct at "${a}"`); text = text.replaceAll(a, b); }
  const heading = text.split(/\r?\n/)[0].trim(), tune = text.split(/^---/m).slice(1).join('\n').match(/^\s*Tune:\s*(\w+)/m)?.[1] ?? name;
  if (!lib.tunes[tune]) throw new Error('no tune ' + tune);
  return { ...parseFree(text, readFileSync(lib.tunes[tune], 'utf8'), info), heading };
}
