import { mod12, keyName, pitchName, noteName, isBlack, freq, keyOptions, capoOptions, transposeChord, isChord } from './music.js';
import { Follower, Gate, versePasses, chroma, roughness } from './follow.js';

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const TICKS = 48;
const VOICES = [ // comfortable melody ranges, sounding pitch
  ['Congregation', 74, 57], ['Soprano', 79, 60], ['Mezzo', 76, 57], ['Alto', 72, 53],
  ['Tenor', 67, 48], ['Baritone', 64, 45], ['Bass', 60, 41], ['Children', 74, 60],
];
const KNOWN = `a-mighty-fortress-is-our-god-ein-feste-burg-isorhythmic abide-with-me all-creatures all-hail-the-power amazing-grace and-can-it-be angels-we-have away-in-a-manger be-still-my-soul be-thou-my-vision beautiful-savior blessed-assurance blessed-be-the-name christ-arose christ-the-lord-is-risen-today-llanfair come-thou-fount come-thou-long coventry-carol crown-him deck-the-halls ding-dong eternal-father fairest-lord faith-of-our-fathers for-all-the-saints for-the-beauty go-tell-it god-be-with-you god-rest-ye good-christian-men good-king great-is-thy guide-me-o hallelujah-what hark-the-herald have-thine-own he-hideth he-leadeth here-we-come-a holy-holy-holy how-firm i-love-to-tell i-need-thee i-saw-three i-surrender-all i-will-sing-of immortal-invisible in-the-garden it-came-upon it-is-well jesus-christ-is-risen jesus-loves-me jesus-paid jingle-bells joy-to-the-world joyful-joyful just-as-i-am leaning-on let-all-mortal love-divine more-love my-faith-looks my-hope-is-built my-saviors-love nearer-my-god nothing-but-the-blood now-thank-we o-christmas-tree o-come-all o-come-o-come o-for-a-thousand o-holy-night o-little-town o-sacred-head o-the-deep o-worship once-in-royal onward-christian our-god-our-help pass-me-not praise-god praise-my-soul praise-to-the-lord rock-of-ages savior-like-a shall-we-gather silent-night softly-and standing-on-the sweet-hour take-my-life the-churchs-one the-first-noel the-holly the-love-of-god the-old-rugged there-is-a-fountain there-is-power this-is-my tis-so-sweet to-god-be trust-and-obey turn-your-eyes we-three-kings we-wish-you were-you-there what-a-friend what-child what-wondrous when-i-survey-the-wondrous-cross-hamburg when-the-roll while-shepherds whiter-than-snow`.split(/\s+/);

// Seasons in the order of the church year, then everything else. Labels people make up follow these.
const LABELS = ['Advent', 'Christmas', 'Festive', 'New Year', 'Epiphany', 'Holy Week and Lent', 'Easter', 'Holy Spirit', 'Thanksgiving', 'Praise', 'Prayer', 'Trust and comfort', 'Grace and salvation', 'Following Jesus', 'Word of God', 'Communion', 'Baptism', 'Missions', 'Church and home', 'Morning and evening', 'Heaven and hope'];

// ---------- State, remembered in this browser ----------
const STORE = 'high-note-v1';
const state = { top: 74, low: 57, voice: 'Congregation', song: 'come-thou-fount-nettleton', below: {}, set: [], mine: [], chords: 'off', size: 19, filter: 'known', part: 'melody' };
try { Object.assign(state, JSON.parse(localStorage.getItem(STORE)) ?? {}); } catch { /* private mode: run without memory */ }
const save = () => { try { localStorage.setItem(STORE, JSON.stringify(state)); } catch { /* same */ } };

let hymns = [], song = null, verse = 0, view = null;
const all = () => [...state.mine, ...hymns];
const byId = id => all().find(s => s.id === id);

// ---------- Key arithmetic for a song and this singer ----------
function placement(s) {
  const o = keyOptions(s, state.top)[state.below[s.id] ?? 0];
  return { ...o, sig: mod12(s.sig + o.shift) };
}
function keyLabel(tonic, sig, mode, long) {
  if (!mode) return keyName(tonic) + (long ? ' major' : '');
  const name = pitchName(tonic, sig);
  return mode === 'm' ? name + (long ? ' minor' : 'm') : long ? `${name} ${mode}` : name;
}
const shownKey = (s, long) => { const p = placement(s); return keyLabel(p.tonic, p.sig, s.mode, long); };

// ---------- Library ----------
const plain = s => s.normalize('NFD').replace(/[\u0300-\u036f‑'’.,;:!?"]/g, '').toLowerCase();
const words = line => line.map(([, t]) => t).join(' ').replace(/- /g, '').replace(/‑ /g, '-');
function haystack(s) {
  return (s.hay ??= plain([s.title, s.tune, s.credits, s.theme, ...(s.labels ?? []), ...(s.topics ?? []), s.text ?? '',
    ...(s.stanzas ?? []).flat().map(words), ...(s.refrain ?? []).map(words), ...(s.extra ?? []).flatMap(e => e.lines)].join(' ')));
}
const known = s => KNOWN.some(k => s.id.startsWith(k));
function matches() {
  const q = plain($('search').value).trim(), f = state.filter;
  if (q) {
    const terms = q.split(/\s+/);
    return all().filter(s => terms.every(t => haystack(s).includes(t)))
      .sort((a, b) => plain(b.title).includes(q) - plain(a.title).includes(q) || haystack(b).includes(q) - haystack(a).includes(q) || a.title.localeCompare(b.title));
  }
  if (f === 'set') return state.set.map(byId).filter(Boolean);
  const pick = { known, all: () => true, mine: s => s.text !== undefined }[f] ?? (s => s.labels?.includes(f.slice(6)));
  return all().filter(pick).sort((a, b) => a.title.localeCompare(b.title));
}
/** Fills the label part of the filter, and falls back to the best known songs if the chosen label is gone. */
function drawFilter() {
  const used = new Map(); all().forEach(s => s.labels?.forEach(l => used.set(l, (used.get(l) ?? 0) + 1)));
  const names = [...LABELS.filter(l => used.has(l)), ...[...used.keys()].filter(l => !LABELS.includes(l)).sort((a, b) => a.localeCompare(b))];
  $('labels').innerHTML = names.map(l => `<option value="label:${esc(l)}">${esc(l)} (${used.get(l)})</option>`).join('');
  $('label-names').innerHTML = names.map(l => `<option value="${esc(l)}">`).join('');
  $('filter').value = state.filter; if ($('filter').selectedIndex < 0) $('filter').value = state.filter = 'known';
}
function drawList() {
  const rows = matches(), empty = { set: 'Your set list is empty. Open a song and choose Add to set.', mine: 'No songs added yet. Use Add a song, top right.' };
  $('count').textContent = rows.length ? `${rows.length} ${rows.length === 1 ? 'song' : 'songs'}, each with your key` : $('search').value ? 'No song matches. Try a line you remember, or add it yourself.' : empty[state.filter] ?? '';
  $('list').innerHTML = rows.map(s => `<li><button data-id="${esc(s.id)}" aria-current="${s === song}"><span>${esc(s.title)}</span><small>${esc([s.text !== undefined ? s.credits || 'Added by you' : s.tune, ...(s.labels ?? [])].filter(Boolean).join(' · '))}</small><b>${shownKey(s)}</b></button></li>`).join('');
  if (state.filter === 'set' && rows.length && !$('search').value) $('list').insertAdjacentHTML('beforeend', '<li><button id="copy-set"><span>Copy set list with keys</span></button></li>');
}
const refreshListKeys = () => $('list').querySelectorAll('[data-id]').forEach(b => { b.querySelector('b').textContent = shownKey(byId(b.dataset.id)); b.setAttribute('aria-current', b.dataset.id === song.id); });
function toggleLibrary(open) {
  $('library').classList.toggle('open', open); $('open-library').setAttribute('aria-expanded', open);
  $('open-library').textContent = open ? 'Close' : 'Songs';
  if (open) $('search').focus();
}

// ---------- Melody graph ----------
let geo = null, dragging = false;
function drawRoll() {
  const svg = $('roll'), W = svg.clientWidth, H = svg.clientHeight;
  if (!song || !W) return;
  const p = placement(song);
  if (!dragging) view = [Math.min(p.lo, state.low) - 2, Math.max(p.hi, state.top) + 3];
  const [a, b] = view, rows = b - a + 1, h = H / rows, x0 = 40, total = song.melody?.reduce((t, n) => t + n[1], 0) ?? 1;
  const y = m => (b - m) * h, x = t => x0 + 8 + (t / total) * (W - x0 - 16);
  geo = { x, y, h, x0, total, W, b };
  let out = `<rect width="${W}" height="${H}" fill="var(--wine3)"/>`;
  out += `<rect x="${x0}" y="${y(state.top)}" width="${W}" height="${(state.top - state.low + 1) * h}" fill="var(--wine2)"/>`;
  for (let m = a; m <= b; m++) out += `<rect x="0" y="${y(m) + .5}" width="${isBlack(m) ? 25 : x0 - 4}" height="${Math.max(1, h - 1)}" rx="2" fill="${m === state.top ? '#ffd23f' : isBlack(m) ? '#1c0510' : '#fff'}"/>`;
  for (let m = a; m <= b; m++) if (mod12(m) === 0 && h > 6 && m !== state.top) out += `<text x="${x0 - 7}" y="${y(m) + h / 2}" text-anchor="end" dominant-baseline="central" fill="#470a23" style="font-size:${Math.min(13, h + 2)}px">C${m / 12 - 1}</text>`;
  if (song.melody) {
    let t = 0, path = '';
    for (const [m, d] of song.melody) { if (m) path += `${path ? 'L' : 'M'}${x(t).toFixed(1)} ${(y(m + p.shift) + h / 2).toFixed(1)}H${x(t + d).toFixed(1)}`; t += d; }
    out += `<path d="${path}" fill="none" stroke="#f6d3dc" stroke-opacity=".4" stroke-width="1.5" stroke-linejoin="round"/>`;
    t = 0;
    song.melody.forEach(([m, d], i) => {
      if (m) { const top = m === song.hi; out += `<rect data-n="${i}" x="${x(t) + .5}" y="${y(m + p.shift) + (h < 9 ? 0 : 1)}" width="${Math.max(3, x(t + d) - x(t) - 1.5)}" height="${Math.max(3, h < 9 ? h : h - 2)}" rx="${Math.min(3, h / 3)}" fill="${top ? '#ffd23f' : '#f6d3dc'}"/>`; }
      t += d;
    });
  } else {
    out += `<rect x="${x(0) + 20}" y="${y(p.hi)}" width="${W - x0 - 70}" height="${(p.hi - p.lo + 1) * h}" rx="6" fill="#f6d3dc"/><text x="${(W + x0) / 2}" y="${y((p.hi + p.lo) / 2) + h / 2}" text-anchor="middle" dominant-baseline="central" fill="#470a23">${esc(song.title.slice(0, 28))}: ${noteName(p.lo, p.sig)} to ${noteName(p.hi, p.sig)}</text>`;
  }
  const ly = y(state.top), label = `Your high note ${noteName(state.top)}`;
  out += `<line id="head" y1="0" y2="${H}" stroke="#fff" stroke-width="2" visibility="hidden"/>`;
  out += `<g class="handle" tabindex="0" role="slider" aria-orientation="vertical" aria-label="Your highest note" aria-valuemin="48" aria-valuemax="86" aria-valuenow="${state.top}" aria-valuetext="${noteName(state.top)}"><rect x="${x0}" y="${ly - 22}" width="${W}" height="44" fill="transparent"/><line x1="0" x2="${W}" y1="${ly}" y2="${ly}" stroke="#ffd23f" stroke-width="2"/><rect class="tag" x="${W - 166}" y="${Math.max(2, ly - 28)}" width="160" height="26" rx="6" fill="#ffd23f"/><text x="${W - 86}" y="${Math.max(2, ly - 28) + 13}" text-anchor="middle" dominant-baseline="central" fill="#2a0d18">↕ ${label}</text></g>`;
  const refocus = document.activeElement?.classList?.contains('handle');
  svg.innerHTML = out;
  if (refocus) svg.querySelector('.handle').focus();
}
function setNote(which, midi) {
  midi = which === 'top' ? Math.min(86, Math.max(48, midi)) : Math.min(76, Math.max(33, midi));
  if (which === 'top' && midi - state.low < 5) state.low = midi - 5;
  if (which === 'low' && state.top - midi < 5) midi = state.top - 5;
  if (state[which] === midi) return;
  state[which] = midi; state.voice = '';
  update(); blip(midi);
}
$('roll').addEventListener('pointerdown', e => {
  const r = $('roll').getBoundingClientRect();
  if (e.target.closest('.handle') && Math.abs(e.clientY - r.top - geo.y(state.top)) < 30) {
    e.preventDefault(); dragging = true; $('roll').setPointerCapture(e.pointerId);
  } else if (song.melody && e.clientX - r.left > geo.x0) {
    const t = ((e.clientX - r.left - geo.x(0)) / (geo.x(geo.total) - geo.x(0))) * geo.total;
    start(Math.max(0, Math.min(geo.total - 1, t)));
  }
});
$('roll').addEventListener('pointermove', e => { if (dragging) setNote('top', Math.round(geo.b - (e.clientY - $('roll').getBoundingClientRect().top) / geo.h)); });
for (const type of ['pointerup', 'pointercancel']) $('roll').addEventListener(type, () => { if (dragging) { dragging = false; drawRoll(); } });
$('roll').addEventListener('keydown', e => {
  const d = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1, PageUp: 12, PageDown: -12 }[e.key];
  if (d) { e.preventDefault(); setNote('top', state.top + d); }
});

// ---------- Lyrics ----------
function chordLayer(sig, shift) {
  if (state.chords === 'off') return null;
  const o = state.chords === 'on' ? { fret: 0, shape: sig } : capoOptions(sig).find(c => c.shape === +state.chords) ?? { fret: 0, shape: sig };
  return { ...o, shift: shift - o.fret };
}
function verseHTML(lines, notes, chords, highs) {
  return lines.map(line => {
    let html = '', open = false;
    line.forEach(([n, text], k) => {
      const joins = /[-‑]$/.test(text) && k < line.length - 1, shown = text.replace(/-$/, '').replace('‑', '-');
      if (!open) html += '<span class="w">';
      html += `<span class="s${highs.has(n) ? ' hi' : ''}${joins ? ' j' : ''}" data-n="${n}"${chords ? ` data-c="${esc((chords[n] ?? []).join(' '))}"` : ''}>${esc(shown)}</span>`;
      open = joins; if (!open) html += '</span> ';
    });
    return `<div class="line">${html}${open ? '</span>' : ''}</div>`;
  }).join('');
}
const owner = (idx, n) => { let r = idx[0]; for (const i of idx) { if (i <= n) r = i; else break; } return r; };
function drawLyrics() {
  const p = placement(song), layer = chordLayer(p.sig, p.shift), box = $('lyrics');
  box.className = layer ? 'chorded' : ''; box.style.setProperty('--fs', state.size + 'px');
  if (song.text !== undefined) {
    box.innerHTML = song.text.split(/\n\s*\n/).map(b => `<div class="stanza">${b.split('\n').map(l => `<div class="line">${customLine(l, layer)}</div>`).join('')}</div>`).join('');
    $('hint').hidden = true; return;
  }
  $('hint').hidden = false;
  if (following) return drawFollowLyrics(layer);
  const highNotes = song.melody.flatMap(([m], i) => (m === song.hi ? [i] : []));
  const refIdx = (song.refrain ?? []).flat().map(s => s[0]);
  const build = (lines, keep) => {
    const mine = lines.flat().map(s => s[0]), idx = [...new Set([...mine, ...refIdx])].sort((a, b) => a - b);
    const highs = new Set(highNotes.map(n => owner(idx, n))), chords = layer ? {} : null;
    if (layer) for (const [n, root, suffix] of song.chords) (chords[owner(idx, n)] ??= []).push(pitchName(root + layer.shift, layer.shape) + suffix);
    return verseHTML(keep ?? lines, idx, chords, highs);
  };
  const ref = song.refrain && `<div class="stanza refrain"><b>Refrain</b>${build(song.stanzas[0], song.refrain)}</div>`;
  box.innerHTML = (song.refrainFirst ? ref : '') + song.stanzas.map((lines, i) =>
    `<div class="stanza" data-v="${i}"><button aria-label="Play verse ${i + 1}" title="Play this verse">${i + 1}</button>${build(lines)}</div>${i === 0 && ref && !song.refrainFirst ? ref : ''}`).join('') +
    song.extra.map(e => `<div class="stanza"><i>${e.n}</i>${e.lines.map(l => `<div class="line">${esc(l)}</div>`).join('')}</div>`).join('');
  markVerse();
}
const markVerse = () => $('lyrics').querySelectorAll('[data-v]').forEach(d => d.classList.toggle('on', +d.dataset.v === verse));
function customLine(line, layer) {
  const bits = line.split(/\[([^\]]+)\]/); // text, chord, text, chord…
  if (!layer) return esc(bits.filter((_, i) => i % 2 === 0 || !isChord(bits[i].trim())).join('')) || '&nbsp;';
  let html = bits[0] ? `<span class="s free" data-c="">${esc(bits[0])}</span>` : '';
  for (let i = 1; i < bits.length; i += 2) {
    const c = bits[i].trim();
    html += isChord(c) ? `<span class="s free" data-c="${esc(transposeChord(c, layer.shift, layer.shape))}">${esc(bits[i + 1]) || '&nbsp;'}</span>` : `<span class="s free" data-c="">[${esc(bits[i])}]${esc(bits[i + 1])}</span>`;
  }
  return `<span class="w" style="flex-wrap:wrap">${html}</span>`;
}

// ---------- Everything that depends on the key ----------
function update() {
  if (!song) return;
  const p = placement(song), low = p.lo - state.low;
  $('key').textContent = shownKey(song, true);
  const original = keyLabel(song.tonic, song.sig, song.mode, true), moved = mod12(p.shift);
  $('from').textContent = `${song.text !== undefined ? 'Written' : 'The hymnal has it'} in ${original}${moved ? '' : ', the same key'}. You’ll sing ${noteName(p.lo, p.sig)} to ${noteName(p.hi, p.sig)}.`;
  $('top').textContent = noteName(state.top); $('low').textContent = noteName(state.low);
  $('voice').value = state.voice;
  $('fit').textContent = low >= 0 ? (p.below ? `The top note sits ${p.below} semitone${p.below > 1 ? 's' : ''} under your limit, and the low notes still fit.` : 'The whole melody fits your voice, right up to your top note.')
    : `Heads up: the lowest note, ${noteName(p.lo, p.sig)}, is ${-low} semitone${low < -1 ? 's' : ''} below your range.${p.below ? ' Try a higher key.' : ' This song is wider than your range.'}`;
  $('keys').innerHTML = keyOptions(song, state.top).map(o => {
    const sig = mod12(song.sig + o.shift);
    return `<button data-below="${o.below}" aria-pressed="${o.below === p.below}" class="${o.lo < state.low ? 'deep' : ''}" title="Sings ${noteName(o.lo, sig)} to ${noteName(o.hi, sig)}${o.lo < state.low ? ', too low for you' : ''}">${keyLabel(o.tonic, sig, song.mode)}<small>${noteName(o.hi, sig)}</small></button>`;
  }).join('');
  const has = song.text !== undefined ? /\[[A-G]/.test(song.text) : song.chords.length;
  $('chords').innerHTML = !has ? '<option value="off">No chords for this song</option>' : `<option value="off">Lyrics only</option><option value="on">Chords in ${shownKey(song)}</option>` +
    capoOptions(p.sig).filter(c => c.fret).map(c => `<option value="${c.shape}">Capo ${c.fret}, ${song.mode === 'm' ? pitchName(c.shape + 9, c.shape) + 'm' : keyName(c.shape)} shapes</option>`).join('');
  $('chords').value = state.chords;
  if ($('chords').selectedIndex < 0) $('chords').value = has ? 'on' : 'off';
  if (following?.tracker && following.shift !== p.shift) { const { cell } = following.tracker; following.tracker = new Follower(song, p.shift); following.tracker.seek(cell); following.shift = p.shift; }
  drawRoll(); drawLyrics(); refreshListKeys(); save();
}
function openSong(id, push = true) {
  const next = byId(id); if (!next) return;
  stop(); stopFollowing(); song = next; state.song = id; verse = 0;
  if (push && location.hash.slice(1) !== id) location.hash = id;
  $('title').textContent = song.title;
  $('credit').textContent = song.text !== undefined ? song.credits : song.tune && `Tune: ${song.tune}`;
  $('song-labels').innerHTML = (song.labels ?? []).map(l => `<button data-label="${esc(l)}" aria-label="Show all songs labelled ${esc(l)}">${esc(l)}</button>`).join('');
  $('source').textContent = song.text !== undefined ? '' : song.credits;
  $('mine-tools').hidden = song.text === undefined;
  const names = song.parts?.length === 3 ? ['alto', 'tenor', 'bass'] : [];
  $('part').innerHTML = `<option value="melody">Melody</option>${song.parts?.length ? '<option value="all">Full harmony</option>' : ''}${names.map(n => `<option value="${n}">${n[0].toUpperCase() + n.slice(1)} part</option>`).join('')}`;
  $('part').value = state.part; if ($('part').selectedIndex < 0) $('part').value = 'melody';
  $('play').hidden = $('part').hidden = $('tempo').hidden = !song.melody;
  $('pitch').textContent = song.melody ? 'Starting note' : 'Key note';
  drawStar(); update(); $('main').scrollTop = 0;
}
const drawStar = () => { const on = state.set.includes(song.id); $('star').setAttribute('aria-pressed', on); $('star').textContent = on ? 'In your set' : 'Add to set'; };

// ---------- Sound ----------
let ctx, bus, playing = null, blipAt = 0;
function audio() {
  if (!ctx) {
    ctx = new (window.AudioContext ?? window.webkitAudioContext)();
    const comp = ctx.createDynamicsCompressor(); bus = ctx.createGain(); bus.gain.value = 0.5; bus.connect(comp).connect(ctx.destination);
  }
  if (ctx.state !== 'running') ctx.resume().catch(() => {});
  return ctx;
}
function tone(midi, at, len, vol = 0.3, dest = bus) {
  const g = ctx.createGain(); g.connect(dest);
  const end = at + Math.max(0.08, len);
  g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vol, at + 0.025);
  g.gain.setTargetAtTime(vol * 0.6, at + 0.03, 0.4); g.gain.setTargetAtTime(0, end - 0.05, 0.04);
  [[1, 1], [2, 0.35], [3, 0.12], [4, 0.06]].forEach(([mult, amp]) => {
    const o = ctx.createOscillator(), a = ctx.createGain();
    o.frequency.value = freq(midi) * mult; a.gain.value = amp; o.connect(a).connect(g); o.start(at); o.stop(end + 0.3);
  });
}
function blip(midi) { if (playing) return; const c = audio(); if (c.currentTime - blipAt < 0.07) return; blipAt = c.currentTime; tone(midi, c.currentTime + 0.01, 0.35); }

function start(from = 0) {
  stop(); stopFollowing();
  const c = audio(), p = placement(song), part = $('part').value, spt = 60 / (song.bpm * +$('tempo').value) / TICKS;
  const dest = c.createGain(); dest.connect(bus);
  // Singing an octave down is normal for men; keep the accompaniment in its own register.
  const under = p.shift < -6 ? p.shift + 12 : p.shift, events = [];
  const add = (notes, shift, vol) => { let t = 0; for (const [m, d] of notes) { if (m && t + d > from) events.push([Math.max(t, from), m + shift, Math.min(d, t + d - from), vol]); t += d; } };
  const solo = ['alto', 'tenor', 'bass'].indexOf(part);
  if (solo >= 0) { add(song.parts[solo], under, 0.32); add(song.melody, p.shift, 0.07); }
  else { add(song.melody, p.shift, 0.32); if (part === 'all') song.parts.forEach(v => add(v, under, 0.16)); }
  events.sort((a, b) => a[0] - b[0]);
  const t0 = c.currentTime + 0.12;
  let k = 0, last = -1;
  const pump = () => { while (k < events.length && t0 + (events[k][0] - from) * spt < c.currentTime + 0.6) { const [t, m, d, v] = events[k++]; tone(m, t0 + (t - from) * spt, d * spt * 0.94, v, dest); } };
  const me = (playing = { dest, timer: setInterval(pump, 150) });
  pump(); $('play').textContent = 'Stop';
  const starts = []; song.melody.reduce((t, n) => (starts.push(t), t + n[1]), 0);
  const frame = () => {
    if (playing !== me) return;
    const t = from + Math.max(0, c.currentTime - t0) / spt;
    if (t >= geo.total) return stop();
    const head = $('head'); head.setAttribute('visibility', 'visible'); head.setAttribute('x1', geo.x(t)); head.setAttribute('x2', geo.x(t));
    let n = 0; while (n + 1 < starts.length && starts[n + 1] <= t) n++;
    if (n !== last) { last = n; light(n); }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
function light(n) {
  $('lyrics').querySelectorAll('.now').forEach(e => e.classList.remove('now'));
  $('roll').querySelectorAll('[data-lit]').forEach(e => { e.setAttribute('fill', e.dataset.lit); delete e.dataset.lit; });
  if (n < 0) return;
  const bar = $('roll').querySelector(`[data-n="${n}"]`);
  if (bar) { bar.dataset.lit = bar.getAttribute('fill'); bar.setAttribute('fill', '#fff'); }
  let best = null;
  $('lyrics').querySelectorAll(`[data-v="${verse}"] [data-n], .refrain [data-n]`).forEach(e => { if (+e.dataset.n <= n && (!best || +e.dataset.n > +best.dataset.n)) best = e; });
  best?.classList.add('now');
}
function stop() {
  if (!playing) return;
  clearInterval(playing.timer); playing.dest.gain.setTargetAtTime(0, ctx.currentTime, 0.02);
  const d = playing.dest; setTimeout(() => d.disconnect(), 200);
  playing = null; $('play').textContent = 'Play'; $('head')?.setAttribute('visibility', 'hidden'); light(-1);
}

// ---------- Following a singer ----------
let following = null;
// Browsers only hand a page the microphone when it is opened directly on a secure address.
const canListen = !!navigator.mediaDevices?.getUserMedia && window.top === window;
$('follow').hidden = !canListen;

/** Every verse written out in singing order, refrain included, so the page only moves forward. */
function drawFollowLyrics(layer) {
  const highNotes = song.melody.flatMap(([m], i) => (m === song.hi ? [i] : [])), first = song.stanzas[0];
  $('lyrics').innerHTML = versePasses(song).map((pass, n) => {
    const extra = song.extra[n - song.stanzas.length];
    const own = extra ? extra.lines.map((l, i) => ({ at: first[Math.floor((i * first.length) / extra.lines.length)][0][0], plain: l })) : song.stanzas[n].map(line => ({ at: line[0][0], line }));
    const ref = (song.refrain ?? []).map(line => ({ at: line[0][0], line, ref: true })).filter(l => l.at >= pass.from && l.at <= pass.to);
    const lines = [...own, ...ref].sort((a, b) => a.at - b.at), idx = lines.flatMap(l => (l.line ?? []).map(s => s[0]));
    const highs = new Set(highNotes.map(i => owner(idx, i))), chords = layer ? {} : null;
    if (layer && !extra) for (const [i, root, suffix] of song.chords) if (i >= pass.from && i <= pass.to) (chords[owner(idx, i)] ??= []).push(pitchName(root + layer.shift, layer.shape) + suffix);
    return `<div class="stanza"><i>${extra ? extra.n : n + 1}</i>${lines.map(l => {
      const tag = `<div class="line${l.ref ? ' ref' : ''}" data-p="${n}" data-at="${l.at}"`;
      return l.plain !== undefined ? `${tag}>${esc(l.plain)}</div>` : verseHTML([l.line], idx, chords, extra ? new Set() : highs).replace('<div class="line"', tag);
    }).join('')}</div>`;
  }).join('');
  if (following.line) showLine(following.spot, true);
}
function showLine(spot, force) {
  let line = null;
  $('lyrics').querySelectorAll(`[data-p="${spot.pass}"]`).forEach(l => { if (!line || +l.dataset.at <= spot.note) line = l; });
  following.spot = spot;
  if (!line || (line === following.line && !force)) return;
  following.line?.classList.remove('cur'); following.line = line; line.classList.add('cur');
  if (performance.now() < following.hands) return; // the reader is scrolling by hand
  const main = $('main'), box = main.getBoundingClientRect();
  main.scrollTo({ top: main.scrollTop + line.getBoundingClientRect().top - box.top - box.height * 0.3 });
}
/** Connects the microphone to the current audio context. */
function plugIn(me) {
  me.source?.disconnect(); me.ear?.disconnect();
  me.ear = ctx.createAnalyser(); me.source = ctx.createMediaStreamSource(me.stream);
  me.ear.fftSize = ctx.sampleRate > 32000 ? 16384 : 8192; me.ear.smoothingTimeConstant = 0;
  const mute = ctx.createGain(); mute.gain.value = 0; // some browsers only run what leads to the speakers
  me.source.connect(me.ear).connect(mute).connect(ctx.destination);
  me.wave = new Float32Array(me.ear.fftSize); me.bins = new Float32Array(me.ear.frequencyBinCount);
}
/** Turning the microphone on can pause a phone's audio or change its sample rate, leaving pure silence. */
function revive(me) {
  if (ctx.state !== 'running') ctx.resume().catch(() => {});
  else if (me.retries++ < 2) { ctx.close().catch(() => {}); ctx = null; audio(); plugIn(me); }
}
addEventListener('click', () => { if (following && ctx.state !== 'running') ctx.resume().catch(() => {}); });
async function startFollowing() {
  stop(); $('follow').disabled = true;
  const wanted = song; let stream;
  audio(); // made inside the tap, which phones insist on
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
  } catch (e) {
    return toast(e.name === 'NotAllowedError' ? 'The microphone is blocked. Allow it for this site in your browser settings, then try again.' : e.name === 'NotFoundError' ? 'No microphone was found on this device.' : 'The microphone couldn’t start. Another app may be using it.');
  } finally { $('follow').disabled = false; }
  if (song !== wanted || following) return stream.getTracks().forEach(t => t.stop());
  const shift = placement(song).shift;
  const me = following = { stream, shift, tracker: song.melody ? new Follower(song, shift) : null, line: null, hands: 0, deaf: 0, quiet: 0, dead: 0, retries: 0, gate: new Gate(), pace: 1, lock: null };
  audio(); plugIn(me);
  stream.getTracks()[0].onended = () => { if (following === me) { stopFollowing(); toast('The microphone was disconnected.'); } };
  document.body.classList.add('following');
  $('listen').hidden = $('privacy').hidden = false; $('follow').hidden = true; $('pace').hidden = !!me.tracker;
  const ready = 'Listening. Start singing when you’re ready.', say = text => { if ($('heard').textContent !== text) $('heard').textContent = text; };
  say(ready);
  drawLyrics();
  if (me.tracker) { me.tracker.seek(me.tracker.passes[verse].start); showLine(me.tracker.cells[me.tracker.cell]); }
  else $('main').scrollTo({ top: $('main').scrollTop + $('lyrics').getBoundingClientRect().top - 120 });
  navigator.wakeLock?.request('screen').then(l => { if (following === me) me.lock = l; else l.release(); }).catch(() => {});
  let last = performance.now(), scroll = null;
  me.timer = setInterval(() => {
    const now = performance.now(), dt = Math.min(0.25, (now - last) / 1000); last = now;
    const { ear, wave, bins } = me;
    ear.getFloatTimeDomainData(wave);
    let sum = 0; for (let i = wave.length - 4096; i < wave.length; i++) sum += wave[i] ** 2;
    const rms = Math.sqrt(sum / 4096);
    $('level').value = Math.min(1, Math.max(0, (20 * Math.log10(rms + 1e-9) + 75) / 60)); // -75 dB to -15 dB
    if (rms === 0 || ctx.state !== 'running') { // a live microphone always has some hiss
      const before = me.dead; me.dead += dt; me.quiet += dt; scroll = null;
      if (Math.floor(before / 1.5) < Math.floor(me.dead / 1.5)) revive(me);
      if (me.dead > 3) say(ctx.state === 'running' ? 'No sound from the microphone. Another app may be using it.' : 'Tap anywhere to turn the microphone on.');
      return;
    }
    if (me.dead) { me.dead = 0; say(ready); }
    if (now < me.deaf) return;
    ear.getFloatFrequencyData(bins);
    const mags = bins.map(d => 10 ** (d / 20));
    if (!me.gate.open(rms, roughness(mags, ctx.sampleRate, ear.fftSize), dt)) {
      me.quiet += dt; scroll = null;
      if (me.done && me.quiet > 6) { stopFollowing(); toast('That’s the end of the song'); }
      return;
    }
    me.quiet = 0;
    if (!me.tracker) { // no tune on file: scroll steadily for as long as there is sound
      if (now < me.hands) { scroll = null; return; }
      const line = $('lyrics').querySelector('.line')?.offsetHeight ?? 30;
      scroll = (scroll ?? $('main').scrollTop) + (line / 3.5) * me.pace * dt;
      $('main').scrollTo({ top: scroll, behavior: 'instant' }); say('Scrolling while you sing'); return;
    }
    const spot = me.tracker.hear(chroma(mags, ctx.sampleRate, ear.fftSize), dt), n = song.stanzas.length;
    me.done = spot.end;
    say(`Verse ${spot.pass < n ? spot.pass + 1 : song.extra[spot.pass - n].n} of ${me.tracker.passes.length}`);
    showLine(spot);
  }, 100);
}
function stopFollowing() {
  if (!following) return;
  const f = following; following = null; clearInterval(f.timer);
  f.stream.getTracks().forEach(t => { t.onended = null; t.stop(); }); f.source.disconnect(); f.ear.disconnect(); f.lock?.release().catch(() => {});
  document.body.classList.remove('following');
  $('listen').hidden = $('privacy').hidden = true; $('follow').hidden = false;
  drawLyrics();
}
$('follow').onclick = startFollowing;
$('unfollow').onclick = () => { stopFollowing(); $('follow').focus(); };
$('pace').onclick = e => { const b = e.target.closest('button'); if (b && following) following.pace = Math.min(4, Math.max(0.3, following.pace * +b.dataset.pace)); };
for (const type of ['wheel', 'touchmove']) $('main').addEventListener(type, () => { if (following) following.hands = performance.now() + 4000; }, { passive: true });

// ---------- Copying ----------
let toastTimer;
function toast(msg) { $('toast').textContent = msg; $('toast').classList.add('on'); clearTimeout(toastTimer); toastTimer = setTimeout(() => $('toast').classList.remove('on'), 2600); }
async function copy(text, ok) {
  try { await navigator.clipboard.writeText(text); toast(ok); } catch { toast('This browser blocked copying. Select the lyrics and copy them instead.'); }
}
function lyricsText() {
  const line = el => el.querySelector('.s') ? [...el.querySelectorAll('.w')].map(w => [...w.querySelectorAll('.s')].map(s => (s.dataset.c ? s.dataset.c.split(' ').map(c => `[${c}]`).join('') : '') + s.textContent).join('')).join(' ') : el.textContent;
  const blocks = [...$('lyrics').querySelectorAll('.stanza')].map(b => {
    const tag = b.classList.contains('refrain') ? 'Refrain\n' : b.querySelector('button,i')?.textContent.concat('. ') ?? '';
    return tag + [...b.querySelectorAll('.line')].map(line).join('\n');
  });
  const chords = $('chords').value === 'off' ? '' : `\n${$('chords').selectedOptions[0].textContent}`;
  return `${song.title}\nKey: ${shownKey(song, true)}${chords}\n\n${blocks.join('\n\n')}\n${song.credits ? `\n${song.credits}\n` : ''}`;
}

// ---------- Adding songs ----------
let editing = null;
const FIELDS = ['title', 'by', 'labels', 'key', 'hi', 'lo', 'text'];
$('f-key').innerHTML = ['', 'm'].flatMap(m => Array.from({ length: 12 }, (_, i) => `<option value="${i}${m}">${m ? pitchName(i, i + 3) + ' minor' : keyName(i) + ' major'}</option>`)).join('');
$('f-hi').innerHTML = $('f-lo').innerHTML = Array.from({ length: 49 }, (_, i) => `<option value="${88 - i}">${noteName(88 - i)}</option>`).join('');
function openForm(s, draft) {
  editing = s?.id ?? null; $('form-h').textContent = s ? 'Edit song' : 'Add a song'; $('f-err').textContent = '';
  const v = draft ?? (s ? { title: s.title, by: s.credits, labels: (s.labels ?? []).join(', '), key: s.tonic + s.mode, hi: s.hi, lo: s.lo, text: s.text } : { title: '', by: '', labels: '', key: '7', hi: 74, lo: 62, text: '' });
  FIELDS.forEach(f => ($('f-' + f).value = v[f] ?? '')); $('song-dialog').showModal();
}
/** "christmas, Youth night" becomes ['Christmas', 'Youth night'], reusing labels that already exist. */
function readLabels(text) {
  const have = [...LABELS, ...all().flatMap(s => s.labels ?? [])], out = new Map();
  for (const l of text.split(',').map(l => l.trim().replace(/\s+/g, ' ')).filter(Boolean)) if (!out.has(l.toLowerCase())) out.set(l.toLowerCase(), have.find(h => h.toLowerCase() === l.toLowerCase()) ?? l);
  return [...out.values()];
}
$('song-form').addEventListener('submit', e => {
  e.preventDefault();
  const v = Object.fromEntries(FIELDS.map(f => [f, $('f-' + f).value]));
  if (+v.lo >= +v.hi) { $('f-err').textContent = 'The lowest note needs to be below the highest note.'; return; }
  const mode = v.key.endsWith('m') ? 'm' : '', tonic = parseInt(v.key, 10);
  const s = { id: editing ?? 'my-' + Date.now().toString(36), title: v.title.trim() || 'Untitled', credits: v.by.trim(), labels: readLabels(v.labels), tonic, mode, sig: mode ? mod12(tonic + 3) : tonic, hi: +v.hi, lo: +v.lo, text: v.text.replace(/\r/g, '') };
  const at = state.mine.findIndex(m => m.id === s.id);
  if (at >= 0) state.mine[at] = s; else state.mine.unshift(s);
  if (!editing) state.filter = 'mine';
  drawFilter();
  $('song-dialog').close(); $('search').value = ''; song = s; drawList(); openSong(s.id); toast('Saved in this browser');
});

// ---------- Wiring ----------
$('voice').innerHTML = '<option value="">Custom</option>' + VOICES.map(([n]) => `<option>${n}</option>`).join('');
$('voice').onchange = e => { const v = VOICES.find(v => v[0] === e.target.value); state.voice = e.target.value; if (v) [, state.top, state.low] = v; update(); };
document.querySelectorAll('[data-step]').forEach(b => (b.onclick = () => { const [k, d] = b.dataset.step.split(','); setNote(k, state[k] + +d); }));
document.querySelectorAll('[data-size]').forEach(b => (b.onclick = () => { state.size = Math.min(34, Math.max(15, state.size + 2 * +b.dataset.size)); $('lyrics').style.setProperty('--fs', state.size + 'px'); save(); }));
$('keys').onclick = e => { const b = e.target.closest('button'); if (!b) return; const n = +b.dataset.below; if (n) state.below[song.id] = n; else delete state.below[song.id]; const again = !!playing; stop(); update(); $('keys').children[n].focus(); if (again) start(); };
$('chords').onchange = e => { state.chords = e.target.value; drawLyrics(); save(); };
$('part').onchange = e => { state.part = e.target.value; save(); if (playing) start(); };
$('tempo').onchange = () => { if (playing) start(); };
$('play').onclick = () => (playing ? stop() : start());
$('pitch').onclick = () => { stop(); if (following) following.deaf = performance.now() + 2200; const p = placement(song), c = audio(); const first = song.melody ? song.melody.find(n => n[0])[0] + p.shift : 60 + p.tonic; tone(first, c.currentTime + 0.02, 1.8); toast(`${song.melody ? 'First note' : 'Key note'}: ${noteName(first, p.sig)}`); };
$('lyrics').onclick = e => {
  const spot = following?.tracker && e.target.closest('[data-p]');
  if (spot) { const t = following.tracker; t.seek(t.cellOf(+spot.dataset.p, +spot.dataset.at)); following.hands = 0; return showLine(t.cells[t.cell]); }
  const b = e.target.closest('[data-v] > button'); if (!b) return; stop(); verse = +b.parentElement.dataset.v; markVerse(); start(); };
$('copy').onclick = () => copy(lyricsText(), 'Lyrics copied');
$('star').onclick = () => { const i = state.set.indexOf(song.id); if (i < 0) state.set.push(song.id); else state.set.splice(i, 1); drawStar(); save(); if (state.filter === 'set') drawList(); };
$('list').onclick = e => {
  if (e.target.closest('#copy-set')) return copy(state.set.map(byId).filter(Boolean).map((s, i) => `${i + 1}. ${s.title}, ${shownKey(s, true)}`).join('\n'), 'Set list copied');
  const b = e.target.closest('[data-id]'); if (b) { openSong(b.dataset.id); toggleLibrary(false); }
};
$('search').oninput = drawList;
$('filter').onchange = e => { state.filter = e.target.value; $('search').value = ''; drawList(); save(); };
$('song-labels').onclick = e => {
  const b = e.target.closest('button'); if (!b) return;
  state.filter = $('filter').value = 'label:' + b.dataset.label; $('search').value = ''; drawList(); save();
  if (innerWidth <= 940) toggleLibrary(true); else $('list').scrollTop = 0;
};
$('open-library').onclick = () => toggleLibrary(!$('library').classList.contains('open'));
$('add-song').onclick = () => openForm(); $('edit-song').onclick = () => openForm(song); $('f-cancel').onclick = () => $('song-dialog').close();
let armed = 0;
$('delete-song').onclick = e => {
  if (Date.now() - armed > 4000) { armed = Date.now(); e.target.textContent = 'Delete for good?'; setTimeout(() => (e.target.textContent = 'Delete'), 4000); return; }
  state.mine = state.mine.filter(s => s.id !== song.id); state.set = state.set.filter(i => i !== song.id); delete state.below[song.id]; armed = 0;
  drawFilter(); drawList(); openSong('come-thou-fount-nettleton');
};
addEventListener('hashchange', () => { const id = location.hash.slice(1); if (id && id !== song?.id) openSong(id, false); });
addEventListener('keydown', e => {
  if (e.key === 'Escape') { if (!$('song-dialog').open) toggleLibrary(false); return; }
  if (e.target.closest('input,select,textarea,button,dialog') || e.ctrlKey || e.metaKey) return;
  if (e.key === ' ' && song?.melody) { e.preventDefault(); $('play').click(); }
  if (e.key === '/') { e.preventDefault(); if (innerWidth <= 940) toggleLibrary(true); $('search').focus(); }
});
const resize = new ResizeObserver(() => drawRoll()); resize.observe($('roll'));

// A half-typed song survives the page being updated underneath it.
const hot = window.claude?.hot;
hot?.snapshot?.(() => ({ draft: $('song-dialog').open ? { editing, v: Object.fromEntries(FIELDS.map(f => [f, $('f-' + f).value])) } : null }));

try {
  const res = await fetch('data/songs.json'); if (!res.ok) throw new Error(res.status);
  hymns = await res.json();
  drawFilter();
  const wanted = [location.hash.slice(1), state.song, 'come-thou-fount-nettleton'].find(byId);
  song = byId(wanted); drawList(); openSong(wanted, false);
  $('list').querySelector('[aria-current=true]')?.scrollIntoView({ block: 'nearest' });
  const reopen = d => { if (d?.draft) openForm(byId(d.draft.editing), d.draft.v); };
  hot?.ready ? hot.ready(reopen) : reopen(hot?.data);
} catch (e) {
  $('title').textContent = 'The hymnal didn’t load'; $('credit').textContent = 'Check your connection and reload the page.'; console.error(e);
}
if ('serviceWorker' in navigator && location.protocol === 'https:' && window.top === window) navigator.serviceWorker.register('sw.js').catch(() => {});
