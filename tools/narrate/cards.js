#!/usr/bin/env node
// Every card's lines, recorded (Dec 2026): what A spasso says of each card, the Italian and the English, a small MP3 a
// line, made exactly as the sync server makes them (the same Google voices, from worker/wrangler.toml, speeds and format).
// The site publishes them (audio/cards/) and the app joins them into its track, so Google isn't asked while you listen.
// Run by hand, after `npm ci` (it opens the app, as the tests do, to ask it what it says), then commit audio/ and data.js.
//
//   node tools/narrate/cards.js --list             how many lines there are, and how many aren't recorded; asks for nothing
//   node tools/narrate/cards.js                    records what's missing, at 20 lines a minute
//   node tools/narrate/cards.js --per-minute 300   faster, once Google's Neural2 quota is raised to match
//   node tools/narrate/cards.js --slow             the Italian at the slow speed too
//
// It asks for the Text-to-Speech API key, as audition.js does. Stop it whenever you like: each line is kept as it's made,
// and the next run does the rest. Once a language is whole, data.js's CARD_AUDIO tells the app where it is, and the
// recordings of lines no card says any more are deleted.
const fs = require('fs'), path = require('path');
const { askKey } = require('./audition.js');

const TTS_URL = 'https://texttospeech.googleapis.com/v1/text:synthesize';
const HZ = 24000;                       // as the Worker's TTS_RATE: every line alike, or they couldn't be joined
const SLOW = 0.7;                       // the Speed setting's *slow* (renderAudioRow)
const PER_MINUTE = 20;                  // Google's quota for the project, as Nassim set it
const AT_ONCE = 8;
const WAIT_MS = 15000, WAITS = 20;      // over the quota: wait, and ask again, for up to five minutes a line
const STUMBLE_MS = 5000, STUMBLES = 5;  // no connection, or Google in trouble: again, waiting longer each time
const ROOT = path.join(__dirname, '..', '..');
const NO_QUOTA = 'Google’s quota for the Neural2 voices is 0. Raise its requests per minute in the console: APIs & Services → Cloud Text-to-Speech API → Quotas.';

// ---- What the cards say ---- runs inside the app: every section's cards in every way they're practised (infinitives and
// conjugations, an adjective's forms, a participle's persons), and every word a story could add to your cards
function gather() {
  /* global SUBJECTS, inSection, nounData, cardsForItem, sayText, spokenEnglish, STORY_FN, RACCONTI_WORDS, verbMode:writable, adjMode:writable, ppMode:writable */
  const it = new Set(), en = new Set(), kept = [verbMode, adjMode, ppMode];
  const add = card => { const a = sayText(card), b = spokenEnglish(card.english); if (a) it.add(a); if (b) en.add(b); };
  try {
    for (const s of Object.keys(SUBJECTS).filter(k => !SUBJECTS[k].hidden)) inSection(s, () => {
      for (const ways of [['infinitives', 'dictionary', 'participio'], ['conjugations', 'forms', 'coniugazioni']]) {
        [verbMode, adjMode, ppMode] = ways;
        nounData.flatMap(n => cardsForItem(n)).forEach(add);
      }
    });
    inSection('racconti', () => {
      for (const [italian, english] of Object.entries(STORY_FN)) add({ italian, english });
      for (const w of Object.values(RACCONTI_WORDS)) add({ italian: w.it, english: w.en });
    });
  } finally { [verbMode, adjMode, ppMode] = kept; }
  return { it: [...it], en: [...en] };
}
// The app itself, opened as the tests open it: what it says, what it calls each line's file, and its reader of MP3s
function openApp() {
  const { boot } = require('../../tests/harness');
  const B = boot({ 'flipcards-subject': 'nouns' }), frames = B.ev('mp3Frames');
  return {
    said: JSON.parse(B.ev(`JSON.stringify((${gather})())`)),
    rates: { it: B.ev('audioPrefs.rate'), en: B.ev('SPASSO.enRate') },
    fileOf: B.ev('cardClipFile'),
    sound: bytes => { const m = frames(new B.w.Uint8Array(bytes)); return m.frames.length > 0 && m.hz === HZ; },
    close: () => B.w.close()
  };
}

// data.js's CARD_AUDIO: a line a language, { speed: folder }; the rest of the file untouched
const BLOCK = /(const CARD_AUDIO = \{\n)([\s\S]*?)( *\};\n)/;
function readBlock(src) {
  const m = src.match(BLOCK);
  if (!m) throw new Error('data.js has no CARD_AUDIO block.');
  return JSON.parse(`{${m[2].trim().replace(/,$/, '')}}`);
}
function writeBlock(src, audio) {
  const lines = Object.entries(audio).map(([lang, a]) => `    ${JSON.stringify(lang)}: ${JSON.stringify(a)},\n`).join('');
  return src.replace(BLOCK, (all, open, old, close) => open + lines + close);
}

// The voices the server uses
function voices(root) {
  const toml = fs.readFileSync(path.join(root, 'worker', 'wrangler.toml'), 'utf8');
  return Object.fromEntries([['it', 'TTS_VOICE_IT'], ['en', 'TTS_VOICE_EN']].map(([lang, name]) => {
    const m = toml.match(new RegExp(`^${name} = "([\\w-]+)"`, 'm'));
    if (!m) throw new Error(`worker/wrangler.toml has no ${name}.`);
    return [lang, m[1]];
  }));
}
// What there is to record: for each language and speed, its folder, and each line's file there
function sets(app, root, slow) {
  const v = voices(root);
  return [['it', app.rates.it], ['en', app.rates.en], ...(slow ? [['it', SLOW]] : [])].map(([lang, rate]) => {
    const dir = `${v[lang]}-${rate}`, lines = app.said[lang].map(text => ({ text, file: app.fileOf(text) }));
    const names = new Map();
    for (const l of lines) {
      if (names.has(l.file)) throw new Error(`“${names.get(l.file)}” and “${l.text}” would share a file, ${l.file}.`);
      names.set(l.file, l.text);
    }
    const there = path.join(root, 'audio', 'cards', dir), have = new Set(fs.existsSync(there) ? fs.readdirSync(there) : []);
    return { lang, rate, voice: v[lang], dir, there, lines, missing: lines.filter(l => !have.has(l.file)), spare: [...have].filter(f => /\.(mp3|part)$/.test(f) && !names.has(f)) };
  });
}

function options(args) {
  const o = { list: false, slow: false, perMinute: PER_MINUTE };
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--list') o.list = true;
    else if (args[i] === '--slow') o.slow = true;
    else if (args[i] === '--per-minute') o.perMinute = Number(args[++i]);
    else throw new Error(`I don’t know “${args[i]}”. There’s --list, --slow and --per-minute 300.`);
  }
  if (!(o.perMinute >= 1 && o.perMinute <= 1000)) throw new Error('--per-minute takes a number from 1 to 1000.');
  return o;
}

const count = n => n.toLocaleString('en-GB');
const characters = lines => lines.reduce((n, l) => n + l.text.length, 0);
const howLong = mins => (mins < 1.5 ? 'about a minute' : mins < 90 ? `about ${Math.round(mins)} minutes` : `about ${Math.round(mins / 60)} hours`);

async function record({ list = false, slow = false, perMinute = PER_MINUTE } = {}, { key, app = openApp(), root = ROOT, fetch = globalThis.fetch, log = console.log, now = Date.now, wait = ms => new Promise(r => setTimeout(r, ms)) }) {
  const file = path.join(root, 'data.js'), was = readBlock(fs.readFileSync(file, 'utf8'));
  const all = sets(app, root, slow || !!(was.it && was.it[SLOW])), todo =   // the slow ones once recorded are kept up like the rest
    all.flatMap(s => s.missing.map(l => ({ ...l, set: s })));
  for (const s of all) log(`${s.lang === 'it' ? 'Italian' : 'English'} at ${s.rate}: ${count(s.lines.length)} lines, ${s.missing.length ? `${count(s.missing.length)} to record (${count(characters(s.missing))} characters)` : 'all recorded'}`);
  if (list) return;
  if (todo.length) {
    const k = await key();
    log(`\n${count(todo.length)} lines at ${perMinute} a minute: ${howLong(todo.length / perMinute)}. Stop it whenever you like; the next run carries on.`);
    // The lines leave evenly spaced, however many are on their way at once; over Google's quota, they all hold off
    let next = 0;
    const turn = async () => { const t = now(), at = Math.max(t, next); next = at + 60000 / perMinute; if (at > t) await wait(at - t); };
    const make = async ({ text, file, set }) => {
      for (let waited = 0, stumbled = 0; ;) {
        await turn();
        let res = null, body = null;
        try {
          res = await fetch(TTS_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': k },
            body: JSON.stringify({ input: { text }, voice: { languageCode: set.voice.slice(0, 5), name: set.voice }, audioConfig: { audioEncoding: 'MP3', sampleRateHertz: HZ, speakingRate: set.rate } })
          });
          body = await res.json();
        } catch (e) { body = null; }   // no connection, or an answer cut short
        if (res && res.ok && body) {
          const bytes = Buffer.from(body.audioContent || '', 'base64');
          if (!app.sound(bytes)) throw new Error(`Google sent something for “${text}” that isn’t a ${HZ} Hz MP3.`);
          fs.mkdirSync(set.there, { recursive: true });
          fs.writeFileSync(path.join(set.there, `${file}.part`), bytes);   // whole or not at all: a half-written line would be kept for good
          fs.renameSync(path.join(set.there, `${file}.part`), path.join(set.there, file));
          return;
        }
        const error = (body && body.error) || {};
        if (res && res.status === 429) {
          if ((error.details || []).some(d => d.metadata && String(d.metadata.quota_limit_value) === '0')) throw new Error(NO_QUOTA);
          if (waited++ < WAITS) { next = Math.max(next, now() + WAIT_MS); continue; }
        } else if ((!res || res.ok || res.status >= 500) && stumbled++ < STUMBLES) { await wait(STUMBLE_MS * stumbled); continue; }
        throw new Error(res ? `Google answered ${res.status} for “${text}”: ${error.message || 'no reason given'}` : 'Google can’t be reached.');
      }
    };
    let made = 0, stop = null;
    const queue = [...todo];
    await Promise.all(Array.from({ length: AT_ONCE }, async () => {
      while (queue.length && !stop) {
        try { await make(queue.shift()); } catch (e) { stop = stop || e; return; }
        if (++made % 100 === 0) log(`  ${count(made)} of ${count(todo.length)}, ${howLong((todo.length - made) / perMinute)} left`);
      }
    }));
    if (stop) throw new Error(`${stop.message}\n${count(made)} lines were recorded and kept. Run it again to carry on.`);
  }
  // Whole: the app is told, and what no card says any more goes
  const src = fs.readFileSync(file, 'utf8'), audio = readBlock(src);
  for (const s of all) {
    const old = (audio[s.lang] || {})[s.rate];
    if (old && old !== s.dir) fs.rmSync(path.join(root, 'audio', 'cards', old), { recursive: true, force: true });   // the voice before this one
    audio[s.lang] = { ...audio[s.lang], [s.rate]: s.dir };
    s.spare.forEach(f => fs.rmSync(path.join(s.there, f)));
    if (s.spare.length) log(`${count(s.spare.length)} recordings no card uses any more: deleted`);
  }
  const out = writeBlock(src, audio);
  if (out !== src) fs.writeFileSync(file, out);
}

module.exports = { record, openApp, sets, options, readBlock, writeBlock, SLOW, HZ };

if (require.main === module) {
  (async () => {
    const o = options(process.argv.slice(2));
    await record(o, { key: async () => process.env.GOOGLE_TTS_KEY || askKey() });
    if (!o.list) console.log('\nDone. Commit audio/cards and data.js.');
  })().then(() => process.exit(0), e => { console.error(`\n${e.message}`); process.exit(1); });   // the app it opened has timers of its own
}
