#!/usr/bin/env node
// The Racconti, narrated in full (Dec 2026): Charon, one of Google's Chirp 3 HD voices, at 0.65 (Nassim's pick from
// the audition), and again slowly, at 0.5, for the player's Slow. Each reading becomes one file, audio/<id>.m4a and
// audio/<id>-slow.m4a, which the site publishes and the reader plays; where each paragraph starts, and each word, goes into
// data.js (RACCONTI_AUDIO, the slow one under its story's `slow`). Run by hand on a Mac (it uses afconvert, and words.js the
// Mac's voices) after a story is added or its Italian changes, then commit audio/ and data.js.
//
//   node tools/narrate/record.js              every story, both ways
//   node tools/narrate/record.js lista        one
//
// It asks for the Text-to-Speech API key, as audition.js does; the Chirp 3 HD quota has to be above 0. Google is asked
// only for what it hasn't said before: each take is kept in tools/narrate/takes/ (git-ignored), by voice, speed and words.
const fs = require('fs'), path = require('path'), crypto = require('crypto'), { execFileSync } = require('child_process');
const { parts, speak, askKey, samples, wavFile, HZ, GAP } = require('./audition.js'), { storyWords } = require('./words.js');

const VOICE = 'Charon', RATE = 0.65, SLOW = 0.5;
const READINGS = [{ rate: RATE, tail: '', name: '' }, { rate: SLOW, tail: '-slow', name: ', slowly' }];
const REST = 1.2;       // seconds more at a scene break
const TAIL = 0.6;       // and of silence at the very end
const BITS = 48000;     // AAC, mono: about 6 KB a second
const ROOT = path.join(__dirname, '..', '..');
const sha = s => crypto.createHash('sha256').update(s).digest('hex');
const textMark = (paragraphs, rate = RATE) => sha([VOICE, rate, ...paragraphs].join('\n')).slice(0, 8);   // changes when the Italian does (or the voice, or the speed): the tests ask for a new recording
const silence = secs => Buffer.alloc(Math.round(HZ * secs) * 2);
const seconds = pcm => pcm.length / 2 / HZ;

// The quiet stretches inside a take: [middle, length] in seconds
function quiets(pcm, least = 0.2, level = 400) {
  const step = Math.round(HZ * 0.01), n = Math.floor(pcm.length / 2), out = [];
  let from = -1;
  for (let i = 0; i <= n; i += step) {
    let loud = i + step > n;
    for (let j = i; !loud && j < i + step; j++) loud = Math.abs(pcm.readInt16LE(j * 2)) > level;
    if (!loud && from < 0) from = i;
    if (loud && from >= 0) {
      const len = (i - from) / HZ;
      if (from > 0 && i + step <= n && len >= least) out.push([(from + i) / 2 / HZ, len]);
      from = -1;
    }
  }
  return out;
}
// Where each line of a take of talk starts. Google says all of it in one go, so the joins are found by ear: of the quiet
// stretches, the long ones nearest to where each line should end, going by its length. Nearness is in spoken time, the
// quiet left out: a long breath inside a line (Ah, bene! … Avete anche il pane?) would push every guess after it along
function lineStarts(pcm, lines) {
  const joins = lines.length - 1, total = lines.join('').length, q = quiets(pcm);
  if (!joins) return [0];
  const share = lines.slice(0, -1).map((l, k) => lines.slice(0, k + 1).join('').length / total);
  if (q.length < joins) return [0, ...share.map(x => x * seconds(pcm))];
  let hush = 0;
  const spoken = q.map(([mid, len]) => { const t = mid - len / 2 - hush; hush += len; return t; }), all = seconds(pcm) - hush;
  const cost = (k, i) => Math.abs(spoken[i] - share[k] * all) - 2 * q[i][1];
  const best = q.map((_, i) => [cost(0, i), [i]]);   // best[i]: the cheapest way to have made the joins so far, the last at i
  for (let k = 1; k < joins; k++) {
    for (let i = q.length - 1; i >= 0; i--) {
      let from = null;
      for (let j = 0; j < i; j++) if (best[j] && (!from || best[j][0] < from[0])) from = best[j];
      best[i] = from && from[1].length === k ? [from[0] + cost(k, i), [...from[1], i]] : null;
    }
  }
  const won = best.filter(b => b && b[1].length === joins).sort((a, b) => a[0] - b[0])[0];
  return [0, ...won[1].map(i => q[i][0] + q[i][1] / 2 - 0.1)];   // just before the line is heard
}

// One story: its sound, and where each paragraph starts (a scene break starts where the next paragraph does)
function assemble(paragraphs, said, takes) {
  const pcm = [], marks = Array(paragraphs.length).fill(null);
  let at = 0;
  const add = b => { pcm.push(b); at += seconds(b); };
  said.forEach((part, n) => {
    if (n) add(silence(GAP + (part.rest ? REST : 0)));
    const starts = lineStarts(takes[n], part.paras.map(i => paragraphs[i]));
    part.paras.forEach((i, k) => { marks[i] = Math.round((at + starts[k]) * 100) / 100; });
    add(takes[n]);
  });
  add(silence(TAIL));
  for (let i = marks.length - 1; i >= 0; i--) if (marks[i] === null) marks[i] = i + 1 < marks.length ? marks[i + 1] : Math.round(at * 100) / 100;
  return { pcm: Buffer.concat(pcm), marks, secs: Math.round(at * 100) / 100 };
}

// data.js's RACCONTI_AUDIO: one line of JSON a story, the rest of the file untouched
const BLOCK = /(const RACCONTI_AUDIO = \{\n)([\s\S]*?)( *\};\n)/;
function readBlock(src) {
  const m = src.match(BLOCK);
  if (!m) throw new Error('data.js has no RACCONTI_AUDIO block.');
  return JSON.parse(`{${m[2].trim().replace(/,$/, '')}}`);
}
function writeBlock(src, audio) {
  const lines = Object.entries(audio).map(([id, a]) => `    ${JSON.stringify(id)}: ${JSON.stringify(a)},\n`).join('');
  return src.replace(BLOCK, (all, open, old, close) => open + lines + close);
}

const afconvert = (wav, m4a) => execFileSync('/usr/bin/afconvert', ['-f', 'm4af', '-d', 'aac', '-b', String(BITS), wav, m4a]);
const decoded = (m4a, wav) => { execFileSync('/usr/bin/afconvert', ['-f', 'WAVE', '-d', `LEI16@${HZ}`, '-c', '1', m4a, wav]); return samples(fs.readFileSync(wav)); };

async function record(ids, { key, root = ROOT, takesDir = path.join(__dirname, 'takes'), encode = afconvert, decode = decoded, words = storyWords, fetch = globalThis.fetch, log = console.log, wait = ms => new Promise(r => setTimeout(r, ms)) }) {
  const dataFile = path.join(root, 'data.js');
  const all = require('vm').runInNewContext(fs.readFileSync(dataFile, 'utf8') + '\n;RACCONTI');
  const unknown = ids.find(id => !all.some(s => s.id === id));
  if (unknown) throw new Error(`There’s no story “${unknown}”. There’s ${all.map(s => s.id).join(', ')}.`);
  fs.mkdirSync(takesDir, { recursive: true });
  fs.mkdirSync(path.join(root, 'audio'), { recursive: true });
  const read = () => readBlock(fs.readFileSync(dataFile, 'utf8'));
  // Each reading's own record: the story's, or its `slow`. Saving one keeps the other
  const entry = (audio, id, slow) => (slow ? (audio[id] || {}).slow : audio[id]);
  const save = (id, slow, a) => {
    const src = fs.readFileSync(dataFile, 'utf8'), audio = readBlock(src), was = audio[id] || {};
    audio[id] = slow ? { ...was, slow: a } : { ...a, ...(was.slow ? { slow: was.slow } : {}) };
    fs.writeFileSync(dataFile, writeBlock(src, audio));
  };
  for (const s of all.filter(x => !ids.length || ids.includes(x.id))) for (const { rate, tail, name } of READINGS) {
    const paragraphs = [...s.paragraphs], said = parts(paragraphs), takes = [], file = `${s.id}${tail}`, m4a = path.join(root, 'audio', `${file}.m4a`), slow = rate === SLOW, text = textMark(paragraphs, rate);
    const time = async () => {   // where each word is said; done after the recording's kept, so if it fails the recording isn't lost, and the next run does only this
      log('  finding where each word is said');
      const wav = path.join(takesDir, `${file}.words.wav`), found = await words(paragraphs, entry(read(), s.id, slow).marks, decode(m4a, wav), HZ);
      fs.rmSync(wav, { force: true });
      save(s.id, slow, { ...entry(read(), s.id, slow), words: found });
    };
    const had = entry(read(), s.id, slow);
    if (had && had.text === text && fs.existsSync(m4a) && sha(fs.readFileSync(m4a)).slice(0, 8) === had.v) {
      log(`${s.title}${name}: recorded already`);   // left alone: encoded again it would differ (the file has its date in it), for git to keep twice
      if (!had.words) await time();
      continue;
    }
    log(`${s.title}${name}: ${said.length} takes`);
    for (const [n, part] of said.entries()) {
      const take = path.join(takesDir, `${sha(`${VOICE}|${rate}|${part.markup}`).slice(0, 24)}.wav`);
      if (!fs.existsSync(take)) {
        const pcm = await speak(part.markup, VOICE, { key: await key(), rate, fetch, wait, log });
        fs.writeFileSync(`${take}.part`, wavFile(pcm));   // whole or not at all: a half-written take would be kept for good
        fs.renameSync(`${take}.part`, take);
      }
      takes.push(samples(fs.readFileSync(take)));
      if ((n + 1) % 10 === 0) log(`  ${n + 1} of ${said.length}`);
    }
    const { pcm, marks, secs } = assemble(paragraphs, said, takes);
    const wav = path.join(takesDir, `${file}.whole.wav`);
    fs.writeFileSync(wav, wavFile(pcm));
    encode(wav, m4a);
    fs.rmSync(wav);
    const bytes = fs.readFileSync(m4a);
    save(s.id, slow, { v: sha(bytes).slice(0, 8), text, secs, marks });
    log(`  audio/${file}.m4a: ${Math.floor(secs / 60)} min ${Math.round(secs % 60)} s, ${(bytes.length / 1e6).toFixed(1)} MB`);
    await time();
  }
}

module.exports = { record, assemble, lineStarts, quiets, readBlock, writeBlock, textMark, VOICE, RATE, SLOW, READINGS, REST, TAIL };

if (require.main === module) {
  let typed;
  const key = () => (typed = typed || (process.env.GOOGLE_TTS_KEY ? Promise.resolve(process.env.GOOGLE_TTS_KEY) : askKey()));   // asked for once, and only if something's new
  record(process.argv.slice(2), { key }).then(() => console.log('\nDone.'), e => { console.error(`\n${e.message}`); process.exitCode = 1; });
}
