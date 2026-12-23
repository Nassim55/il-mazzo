#!/usr/bin/env node
// The Racconti, narrated: an audition (Dec 2026). Records the opening of Il treno per Boarezzo in a few of Google's
// Chirp 3 HD voices and writes a page to hear them side by side. Run by hand, on the laptop; nothing here is published.
//
//   node tools/narrate/audition.js                     the four voices below
//   node tools/narrate/audition.js Gacrux Iapetus      others (they join the page)
//   node tools/narrate/audition.js --rate 0.8          another speed (joins the page too)
//
// It asks for the Text-to-Speech API key, unseen as it's typed (or reads GOOGLE_TTS_KEY), and keeps it nowhere.
// The recordings go to tools/narrate/audition/, which git ignores.
const fs = require('fs'), path = require('path'), vm = require('vm');

const TTS_URL = 'https://texttospeech.googleapis.com/v1/text:synthesize';
const VOICES = ['Charon', 'Algieba', 'Umbriel', 'Sulafat'];   // three men, as Paolo tells the story, and a woman
const STORY = 'fontanella', PARAS = 10;   // the first ten paragraphs: telling, then talk at the ticket office
const RATE = 0.85;      // slowed as it's spoken: slowing the playback smears it
const GAP = 0.9;        // seconds of silence between paragraphs
const HZ = 24000;       // 16-bit mono WAV
const WAIT_MS = 15000, WAITS = 6;   // over the per-minute quota: wait, and ask again
const OUT = path.join(__dirname, 'audition');
const NO_QUOTA = 'Google’s quota for the Chirp 3 HD voices is 0. Raise its requests per minute (20 is plenty) in the console: APIs & Services → Cloud Text-to-Speech API → Quotas.';

function story(id) {
  const all = vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', '..', 'data.js'), 'utf8') + '\n;RACCONTI');
  return all.find(s => s.id === id);
}
// One request per paragraph, so its intonation carries through; lines of talk in a row go as one, or each would sound
// like the start of something new. `rest`: a scene break (---) comes before it
function parts(paragraphs) {
  const out = [];
  let talking = false, rest = false;
  paragraphs.forEach((p, i) => {
    if (p === '---') { rest = true; talking = false; return; }
    const talk = /^«.*»$/.test(p), last = out[out.length - 1];
    if (talk && talking) { last.markup += ' [pause] ' + p; last.paras.push(i); }
    else out.push({ markup: p, paras: [i], rest });
    talking = talk; rest = false;
  });
  return out;
}
const takes = paragraphs => parts(paragraphs).map(t => t.markup);

// ---- WAV: the samples out of Google's file, and a file round ours ----
function samples(wav) {
  if (wav.toString('latin1', 0, 4) !== 'RIFF') throw new Error('Google sent something that isn’t a WAV file.');
  for (let at = 12; at + 8 <= wav.length;) {
    const id = wav.toString('latin1', at, at + 4), size = wav.readUInt32LE(at + 4), from = at + 8;
    if (id === 'fmt ' && (wav.readUInt16LE(from + 2) !== 1 || wav.readUInt32LE(from + 4) !== HZ || wav.readUInt16LE(from + 14) !== 16)) {
      throw new Error(`Google sent a WAV that isn’t ${HZ} Hz, 16-bit, mono.`);
    }
    if (id === 'data') return wav.subarray(from, from + size);
    at = from + size + (size % 2);
  }
  throw new Error('Google sent a WAV file with no sound in it.');
}
function wavFile(pcm) {
  const h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVEfmt ', 8);
  h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22);
  h.writeUInt32LE(HZ, 24); h.writeUInt32LE(HZ * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34);
  h.write('data', 36); h.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([h, pcm]);
}

// ---- Google ----
async function speak(markup, voice, { key, rate, fetch, wait, log }) {
  for (let waited = 0; ; waited++) {
    const res = await fetch(TTS_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': key },
      body: JSON.stringify({
        input: { markup },   // not `text`: only markup reads [pause]
        voice: { languageCode: 'it-IT', name: `it-IT-Chirp3-HD-${voice}` },
        audioConfig: { audioEncoding: 'LINEAR16', sampleRateHertz: HZ, speakingRate: rate }
      })
    });
    if (res.ok) return samples(Buffer.from((await res.json()).audioContent || '', 'base64'));
    const error = ((await res.json().catch(() => null)) || {}).error || {};
    if (res.status === 429) {
      // a quota of 0 is never waited out
      if ((error.details || []).some(d => d.metadata && String(d.metadata.quota_limit_value) === '0')) throw new Error(NO_QUOTA);
      if (waited < WAITS) { log(`  Google’s per-minute limit: waiting ${WAIT_MS / 1000} seconds…`); await wait(WAIT_MS); continue; }
    }
    throw new Error(`Google answered ${res.status} for ${voice}: ${error.message || 'no reason given'}`);
  }
}

// ---- The page ----
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function page(files, title, paragraphs) {
  const rows = files.map(f => {
    const [, voice, rate] = f.match(/^([A-Za-z]+)-([\d.]+)\.wav$/);
    return `<section><h2>${esc(voice)} <small>speed ${esc(rate)}</small></h2><audio controls preload="metadata" src="${esc(f)}"></audio></section>`;
  }).join('\n');
  return `<!DOCTYPE html>
<html lang="en-GB"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Racconti: the voices</title>
<style>
body { max-width: 640px; margin: 40px auto; padding: 0 20px; font: 17px/1.6 Georgia, serif; color: #2b2620; background: #f7f1e5; }
h1 { font-size: 26px; } h2 { font-size: 19px; margin: 24px 0 6px; } small { font-weight: normal; color: #6f6555; }
audio { width: 100%; } article { margin-top: 36px; border-top: 1px solid #cdbfa5; padding-top: 12px; }
</style>
<h1>${esc(title)}: the voices</h1>
${rows}
<article lang="it">${paragraphs.map(p => `<p>${esc(p)}</p>`).join('\n')}</article>
<script>
// one voice at a time
const all = [...document.querySelectorAll('audio')];
all.forEach(a => a.addEventListener('play', () => all.forEach(b => { if (b !== a) b.pause(); })));
</script>
</html>
`;
}

function options(args) {
  const o = { voices: [], rate: RATE };
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--rate') o.rate = Number(args[++i]);
    else if (/^[A-Za-z]+$/.test(args[i])) o.voices.push(args[i][0].toUpperCase() + args[i].slice(1).toLowerCase());
    else throw new Error(`I don’t know “${args[i]}”. Give voice names, and --rate 0.8 for another speed.`);
  }
  if (!(o.rate >= 0.25 && o.rate <= 1.5)) throw new Error('--rate takes a number from 0.25 (Google’s slowest) to 1.5.');
  if (!o.voices.length) o.voices = VOICES;
  return o;
}

async function audition(args, { key, out = OUT, fetch = globalThis.fetch, log = console.log, wait = ms => new Promise(r => setTimeout(r, ms)) }) {
  const { voices, rate } = options(args);
  const s = story(STORY), paragraphs = s.paragraphs.slice(0, PARAS), said = takes(paragraphs);
  const gap = Buffer.alloc(Math.round(HZ * GAP) * 2);
  log(`${voices.length} voices, about ${(voices.length * said.join('').length).toLocaleString('en-GB')} characters.`);
  fs.mkdirSync(out, { recursive: true });
  const index = path.join(out, 'index.html');
  for (const voice of voices) {
    log(`${voice}…`);
    const pcm = [];
    for (const part of said) {
      if (pcm.length) pcm.push(gap);
      pcm.push(await speak(part, voice, { key, rate, fetch, wait, log }));
    }
    fs.writeFileSync(path.join(out, `${voice}-${rate}.wav`), wavFile(Buffer.concat(pcm)));
    // after each voice, so one that fails leaves the others to hear
    fs.writeFileSync(index, page(fs.readdirSync(out).filter(f => /^[A-Za-z]+-[\d.]+\.wav$/.test(f)).sort(), s.title, paragraphs));
  }
  return index;
}

// The key, typed or pasted, never shown
function askKey() {
  const { stdin, stdout } = process;
  if (!stdin.isTTY) throw new Error('No key: run this in a terminal, or set GOOGLE_TTS_KEY.');
  return new Promise((resolve, reject) => {
    let typed = '';
    const end = () => { stdin.setRawMode(false); stdin.pause(); stdin.removeListener('data', read); stdout.write('\n'); };
    const read = chunk => {
      for (const c of chunk) {
        if (c === '\r' || c === '\n') { end(); return typed.trim() ? resolve(typed.trim()) : reject(new Error('No key given.')); }
        if (c === '\u0003') { end(); return reject(new Error('Stopped.')); }
        if (c === '\u007f' || c === '\b') typed = typed.slice(0, -1);
        else if (c >= ' ') typed += c;
      }
    };
    stdin.setRawMode(true);   // before the prompt: a key pasted the moment it appears would show
    stdin.setEncoding('utf8'); stdin.resume(); stdin.on('data', read);
    stdout.write('Text-to-Speech API key (it won’t show): ');
  });
}

module.exports = { audition, parts, takes, speak, askKey, samples, wavFile, options, story, VOICES, STORY, PARAS, RATE, GAP, HZ, WAITS };

if (require.main === module) {
  (async () => {
    options(process.argv.slice(2));   // a slip in the command, before the key is asked for
    const index = await audition(process.argv.slice(2), { key: process.env.GOOGLE_TTS_KEY || await askKey() });
    console.log(`\nDone. To hear them:\n  open "${index}"`);
  })().catch(e => { console.error(`\n${e.message}`); process.exitCode = 1; });
}
