// A spasso, recorded (Dec 2026): phones stop the browser's voice when the screen locks, but
// play real audio on. Signed in, each line is fetched once from the sync server (the real
// Worker here, on real SQLite, with a stand-in Google Text-to-Speech making tiny MP3s), kept on
// the device, and the round joined into one continuous track — pauses and all — that loops.
// The lock screen gets the card and its buttons; without recordings, the phone's own voice.
// Since Dec 23 2026 the site has recordings of its own (audio/cards/, tools/narrate/cards.js), asked
// first, signed in or out; the suite starts without them (the server's part), then gives the app some.
const { boot, ok, done } = require('./harness');
const path = require('path');
const { makeD1 } = require('./d1-fixture');
const { makeGoogle, CLIENT_ID, ME } = require('./google-fixture');

// Tiny MP3s: MPEG-2 Layer III, 32 kbps, 24 kHz, mono — 96-byte frames of 24 ms. Each line's
// frames carry its number (byte 20), so the track can be read back; silence carries zeros.
const HEAD = [0xFF, 0xF3, 0x44, 0xC4], FRAME = 96, MS = 24;
const frame = id => { const f = Buffer.alloc(FRAME, 0); f.set(HEAD, 0); if (id) f.fill(id, 13); return f; };
const framesFor = text => 4 + (text.length % 4);
function fakeMp3(id, text) {
  const id3 = Buffer.from([0x49, 0x44, 0x33, 3, 0, 0, 0, 0, 0, 10, ...Array(10).fill(7)]);   // a tag in front
  const xing = frame(0); xing.write('Xing', 4 + 9);   // the encoder's info frame
  return Buffer.concat([id3, xing, ...Array.from({ length: framesFor(text) }, () => frame(id)), Buffer.from('TAG')]);
}
const TTS_URL = 'https://texttospeech.googleapis.com/v1/text:synthesize';
const VOICES = [{ name: 'Alice', lang: 'it-IT', voiceURI: 'alice', localService: true }, { name: 'Daniel', lang: 'en-GB', voiceURI: 'daniel', localService: true }];

(async () => {
  const google = await makeGoogle();
  google.install();
  const signInFetch = globalThis.fetch, ids = new Map(), tts = { calls: 0, busy: 0 };
  globalThis.fetch = async (url, init) => {
    if (String(url) !== TTS_URL) return signInFetch(url, init);
    if (tts.busy > 0) { tts.busy--; return new Response('{}', { status: 429 }); }   // over the per-minute quota
    const b = JSON.parse(init.body), k = `${b.voice.languageCode}|${b.audioConfig.speakingRate}|${b.input.text}`;
    if (!ids.has(k)) ids.set(k, ids.size + 1);
    tts.calls++;
    return new Response(JSON.stringify({ audioContent: fakeMp3(ids.get(k), b.input.text).toString('base64') }));
  };
  const lineId = (lang, rate, text) => ids.get(`${lang === 'it' ? 'it-IT' : 'en-GB'}|${rate}|${text}`);
  const worker = (await import(path.join(__dirname, '..', 'worker', 'src', 'index.js'))).default;
  const env = { DB: makeD1(), GOOGLE_CLIENT_ID: CLIENT_ID, ALLOWED_EMAILS: ME, GOOGLE_TTS_KEY: 'tts-key' };
  const ORIGIN = 'https://nassim55.github.io';
  const T = await (await worker.fetch(new Request('https://il-mazzo-sync.il-mazzo.workers.dev/v1/session', { method: 'POST', headers: { Origin: ORIGIN, 'Content-Type': 'application/json' }, body: JSON.stringify({ credential: await google.token() }) }), env)).json();

  const net = { online: true, speech: [], env, site: new Map(), files: [], siteDown: 0 };   // site: the recordings the site has, by address
  const shelf = new Map();   // the device's Cache Storage, kept between visits
  const device = (signedIn = true, voices = VOICES, clips = {}) => { const B = open(signedIn, voices); B.ev(`for (const k in CARD_AUDIO) delete CARD_AUDIO[k]; Object.assign(CARD_AUDIO, ${JSON.stringify(clips)})`); return B; };
  const open = (signedIn, voices) => boot({ 'flipcards-subject': 'nouns', ...(signedIn ? { 'mazzo-sync-meta-v1': JSON.stringify({ session: T.token, epochs: {} }) } : {}) }, w => {
    w.fetch = async (url, opts = {}) => {
      if (!net.online) throw new TypeError('Failed to fetch');
      if (/^audio\/cards\//.test(url)) {
        net.files.push(url);
        if (net.siteDown > 0) { net.siteDown--; return new Response('', { status: 503 }); }
        return net.site.has(url) ? new Response(net.site.get(url)) : new Response('', { status: 404 });
      }
      const u = new URL(url);
      if (u.pathname === '/v1/speech') net.speech.push({ auth: opts.headers.Authorization, ...JSON.parse(opts.body) });
      return worker.fetch(new Request(url, { method: opts.method || 'GET', headers: { ...(opts.headers || {}), Origin: ORIGIN }, body: opts.body }), net.env);
    };
    w.Response = Response;
    w.caches = { open: async name => ({
      match: async url => shelf.has(`${name} ${url}`) ? { arrayBuffer: async () => shelf.get(`${name} ${url}`) } : undefined,
      put: async (url, res) => { shelf.set(`${name} ${url}`, await res.arrayBuffer()); }
    }) };
    w.__blobs = new Map(); w.__revoked = []; let nBlob = 0;
    w.URL.createObjectURL = b => { const u = `blob:mazzo/${++nBlob}`; w.__blobs.set(u, b); return u; };
    w.URL.revokeObjectURL = u => { w.__revoked.push(u); };
    w.__plays = []; w.__pauses = 0;
    const P = w.HTMLMediaElement.prototype;
    P.play = function () { w.__plays.push(this.src); w.__audio = this; this.__paused = false; this.dispatchEvent(new w.Event('play')); return Promise.resolve(); };
    P.pause = function () { w.__pauses++; if (this.__paused === false) { this.__paused = true; this.dispatchEvent(new w.Event('pause')); } };
    P.load = function () {};
    Object.defineProperty(P, 'currentTime', { configurable: true, get() { return this.__t || 0; }, set(v) { this.__t = v; } });
    Object.defineProperty(P, 'paused', { configurable: true, get() { return this.__paused !== false; } });
    const ms = { handlers: {}, metadata: null, setActionHandler(a, f) { this.handlers[a] = f; } };
    Object.defineProperty(w.navigator, 'mediaSession', { configurable: true, value: ms });
    w.MediaMetadata = function (o) { Object.assign(this, o); };
    w.__said = [];
    w.SpeechSynthesisUtterance = function (text) { this.text = text; };
    Object.defineProperty(w, 'speechSynthesis', { configurable: true, value: { getVoices: () => voices, cancel() {}, speak(u) { w.__said.push(u); }, addEventListener() {}, speaking: false } });
    w.__wakes = [];
    Object.defineProperty(w.navigator, 'wakeLock', { configurable: true, value: { request: async () => {
      if (w.__lockDelay) await new Promise(r => w.setTimeout(r, w.__lockDelay));   // a lock granted late
      const l = { released: false, release: async () => { l.released = true; }, addEventListener() {} }; w.__wakes.push(l); return l;
    } } });
    w.__vis = 'visible';
    Object.defineProperty(w.document, 'visibilityState', { configurable: true, get: () => w.__vis });
  });
  const wait = (B, ms = 10) => new Promise(r => B.w.setTimeout(r, ms));
  const until = async (B, expr, tries = 300) => { for (let i = 0; i < tries && !B.ev(expr); i++) await wait(B, 5); return B.ev(expr); };
  const txt = (B, id) => B.d.getElementById(id).textContent.trim();
  const playLbl = B => B.d.getElementById('passive-play').getAttribute('aria-label');
  const tapLoopTo = (B, n) => { for (let k = 0; k < 10 && B.ev('passivePrefs.reps') !== n; k++) B.d.getElementById('passive-loop').click(); };
  const audio = B => B.w.__audio;
  const at = async (B, t) => { audio(B).currentTime = t; audio(B).dispatchEvent(new B.w.Event('timeupdate')); await wait(B, 1); };
  const bytesOf = (B, url) => new Promise(r => { const fr = new B.w.FileReader(); fr.onload = () => r(Buffer.from(fr.result)); fr.readAsArrayBuffer(B.w.__blobs.get(url)); });
  const runs = buf => {   // the track read back: [line number or 0 for silence, frames]
    const out = [];
    for (let i = 0; i < buf.length; i += FRAME) { const id = buf[i + 20]; if (out.length && out[out.length - 1][0] === id) out[out.length - 1][1]++; else out.push([id, 1]); }
    return out;
  };
  const start = (B, keys) => B.ev(`selectedNouns = new Set(${JSON.stringify(keys)}); updateReadout(); startPassiveHand();`);
  const tune = B => B.ev(`Object.assign(PASSIVE_GAPS, { itEn: ${2 * MS}, again: ${3 * MS}, next: ${5 * MS} }); SPASSO.min = 0; SPASSO.repsWait = 20; passivePrefs.reps = 2;`);

  // ---- The pieces: MP3 frames and silence ----
  let B = device(false);
  const clip = [...fakeMp3(9, 'la casa')];
  ok(B.ev(`(() => { const m = mp3Frames(Uint8Array.from(${JSON.stringify(clip)})); return m.frames.length === ${framesFor('la casa')} && Math.abs(m.secs - ${framesFor('la casa') * MS / 1000}) < 1e-9 && m.hz === 24000 && m.head.join() === '${HEAD.join()}'; })()`),
     'an MP3 read frame by frame: the tag in front, the encoder\'s info frame and the tag at the end left out; timed to the frame');
  ok(B.ev(`(() => { const s = mp3Silence(Uint8Array.of(0xFF, 0xF2, 0x46, 0xC4), 0.1); return s.bytes.length === 4 * ${FRAME} && Math.abs(s.secs - 0.096) < 1e-9 && s.bytes[1] === 0xF3 && s.bytes[2] === 0x44 && s.bytes.slice(4, ${FRAME}).every(x => x === 0); })()`),
     'silence made to match: whole frames to the nearest (0.1 s → four of 24 ms), no checksum or padding, no data');
  ok(B.ev('speechReady()') === false, 'signed out: no recordings (the phone\'s voice, as before)');
  const sw = require('fs').readFileSync(path.join(__dirname, '..', 'sw.js'), 'utf8');
  ok(/keys\.filter\(k => k\.startsWith\('il-mazzo-'\) && k !== CACHE\)/.test(sw) && B.ev('SPEECH_CACHE').startsWith('mazzo-speech-'), 'the service worker\'s clean-up leaves the recordings on the device alone');

  // ---- Signed in: the round as one track ----
  B = device();
  await wait(B, 30);
  tune(B);
  start(B, ['casa', 'pane']);
  ok(B.d.querySelector('.container').dataset.view === 'passive' && playLbl(B) === 'Preparing the audio' && B.d.getElementById('passive-play').disabled,
     'A spasso opens at once, its button waiting while the audio is made');
  const primed = B.w.__plays[0];
  ok(primed && B.w.__blobs.get(primed).size === 4 * FRAME && B.w.__said.length === 1 && B.w.__said[0].volume === 0,
     'the tap itself plays a moment of silence (so the track may play later) and primes the phone\'s voice silently (so it can take over)');
  await until(B, '!!(passive && passive.track)');
  const cards = B.ev('passive.cards.map(c => ({ it: sayText(c), en: spokenEnglish(c.english) }))');
  ok(net.speech.length === 4 && net.speech.every(s => s.auth === `Bearer ${T.token}`) && cards.every(c => net.speech.some(s => s.lang === 'it' && s.text === c.it && s.rate === 0.9) && net.speech.some(s => s.lang === 'en' && s.text === c.en && s.rate === 0.95)),
     'each line asked for once, signed in: the Italian at the usual speed, the English at 0.95');
  const track = B.ev('passive.track.url');
  ok(audio(B).src === track && audio(B).loop === true && B.w.__plays[B.w.__plays.length - 1] === track && playLbl(B) === 'Pause',
     'then the track plays, on a loop');
  ok(B.w.__wakes.length >= 1 && B.w.__wakes.every(l => l.released), 'the screen was kept on while the audio was made, and is let go once it plays');
  ok(!B.d.getElementById('passive-lock') && !B.d.getElementById('passive-note'), 'no pocket lock and no note: the card alone');
  const want = [];
  for (const c of cards) for (let r = 0; r < 2; r++) {
    want.push([lineId('it', 0.9, c.it), framesFor(c.it)], [0, 2], [lineId('en', 0.95, c.en), framesFor(c.en)], [0, r === 0 ? 3 : 5]);
  }
  const got = runs(await bytesOf(B, track));
  ok(JSON.stringify(got) === JSON.stringify(want), 'the track: each card\'s Italian, a pause, its English, a pause — twice — then the next card, the silences to the frame');
  const marks = B.ev('passive.track.marks.map(m => ({ t: m.t, phase: m.phase, rep: m.rep, i: m.i }))');
  ok(marks.length === 8 && marks[0].t === 0 && Math.abs(marks[1].t - (framesFor(cards[0].it) + 2) * MS / 1000) < 1e-9 && marks[1].phase === 'en' && marks[4].i === 1 && marks[4].rep === 0,
     'and where each line starts in it');
  const ms = B.w.navigator.mediaSession;
  ok(['play', 'pause', 'previoustrack', 'nexttrack'].every(a => typeof ms.handlers[a] === 'function') && ms.metadata && ms.metadata.title === cards[0].it && ms.metadata.album === 'A spasso · Il Mazzo' && /icons\/icon-512\.png$/.test(ms.metadata.artwork[0].src),
     'the lock screen: the card\'s Italian as the title, with play, pause, previous and next');

  // ---- Following the track ----
  await at(B, marks[1].t + 0.001);
  ok(B.d.getElementById('passive-en').classList.contains('speaking') && txt(B, 'passive-rep') === 'Ripetizione 1 di 2', 'as it plays, the screen follows: the English now');
  await at(B, marks[2].t);
  ok(B.d.getElementById('passive-it').classList.contains('speaking') && txt(B, 'passive-rep') === 'Ripetizione 2 di 2', '…the second time round');
  await at(B, marks[4].t + 0.01);
  ok(txt(B, 'passive-it') === cards[1].it && /^Carta 2 di 2 · giro 1$/.test(txt(B, 'passive-where')) && ms.metadata.title === cards[1].it, '…the next card, on the lock screen too');
  B.d.getElementById('passive-next').click(); await wait(B, 1);
  ok(audio(B).currentTime === 0 && txt(B, 'passive-it') === cards[0].it, '⏭ from the last card: round to the first');
  ms.handlers.nexttrack(); await wait(B, 1);
  ok(Math.abs(audio(B).currentTime - marks[4].t) < 1e-9 && txt(B, 'passive-it') === cards[1].it, 'next on the lock screen: the start of the next card');
  B.d.getElementById('passive-prev').click(); await wait(B, 1);
  ok(audio(B).currentTime === 0, '⏮ back to the start of the card before');
  await at(B, B.ev('passive.track.secs') - 0.01); await at(B, 0.01);
  ok(/giro 2$/.test(txt(B, 'passive-where')), 'when the track comes round again, the next round is counted');

  // ---- Pause, play, and the screen going off ----
  B.d.getElementById('passive-play').click(); await wait(B, 1);
  ok(B.w.__pauses >= 1 && audio(B).paused && playLbl(B) === 'Carry on', 'pause pauses the track');
  const plays = B.w.__plays.length;
  ms.handlers.play(); await wait(B, 1);
  ok(B.w.__plays.length === plays + 1 && playLbl(B) === 'Pause', 'play on the lock screen carries on');
  audio(B).pause(); await wait(B, 1);
  ok(playLbl(B) === 'Carry on', 'paused from outside (the lock screen, a phone call): the screen says so');
  ms.handlers.play(); await wait(B, 1);
  const pauses = B.w.__pauses, said = B.w.__said.length;
  B.w.__vis = 'hidden'; B.d.dispatchEvent(new B.w.Event('visibilitychange')); await wait(B);
  ok(B.w.__pauses === pauses && !audio(B).paused && B.w.__said.length === said, 'the screen going off changes nothing: it plays on');
  B.w.__vis = 'visible'; B.d.dispatchEvent(new B.w.Event('visibilitychange')); await wait(B);
  ok(!audio(B).paused && B.w.__wakes.every(l => l.released), '…and back on, it doesn\'t keep the screen on again');

  // ---- Repeats and speed: the track made again ----
  const asked = net.speech.length, old = track, builds = B.ev('passive.build');
  tapLoopTo(B, 1);   // 2 → 3 … 10 → 1: nine taps
  ok(txt(B, 'passive-reps') === '1' && B.ev('passive.build') === builds && B.ev('passive.track.url') === old, 'the loop tapped round to 1: the count follows at once, the track waits for the taps to stop');
  await until(B, `passive.track && passive.track.url !== ${JSON.stringify(old)}`);
  ok(B.ev('passive.build') === builds + 1, '…then is made again once, not once a tap');
  ok(B.ev('passive.track.marks.length') === 4 && net.speech.length === asked && B.w.__revoked.includes(old) && audio(B).src === B.ev('passive.track.url') && !audio(B).paused,
     'fewer repeats: the track made again at once from the lines it has, the old one let go, still playing');
  ok(!B.d.getElementById('passive-speed') && net.speech.length && net.speech.every(s => s.rate === (s.lang === 'it' ? 0.9 : 0.95)), 'no Lento: each line at its one speed, so a deck\'s lines are made once');
  ok(await B.ev("speechClip('it', 'x'.repeat(401), 0.9)") === null && B.ev('speechReady()'), 'a line the server won\'t say (too long): left out, the recordings carry on');
  B.ev('SPASSO.waitMs = 5');
  tts.busy = 3;
  const gotBusy = await B.ev("speechClip('it', 'la tazza', 0.9).then(b => b && mp3Frames(b).frames.length)");
  ok(gotBusy === framesFor('la tazza') && tts.busy === 0 && B.ev('speechReady()'), 'over Google\'s per-minute limit: it waits and asks again, and the line comes');
  tts.busy = 100;
  const gaveUp = await B.ev("speechClip('it', 'il piatto', 0.9).then(() => 'came', () => 'gave up')");
  ok(gaveUp === 'gave up' && B.ev('speechReady()'), '…but not for ever: after 30 waits (2½ minutes in real life) it gives up on the line, and the round falls back to the phone\'s voice');
  tts.busy = 0;

  // ---- Long enough: whole rounds, reshuffled, then the loop ----
  const one = B.ev('passive.track.secs');
  B.ev(`SPASSO.min = ${one * 4.5}`);   // one: the track at one repeat; the next has two
  B.d.getElementById('passive-loop').click();
  await until(B, '!passive.preparing && passive.track.passes > 1');
  const passes = B.ev('[...new Set(passive.track.marks.map(m => m.pass))]'), each = B.ev('passive.track.marks.filter(m => m.rep === 0 && m.phase === "it").map(m => m.pass + ":" + sayText(m.card))');
  ok(passes.length >= 3 && passes.every(p => each.filter(x => x.startsWith(`${p}:`)).length === 2), 'a short hand plays whole rounds, each card once a round, until the track is long enough');
  B.ev(`SPASSO.max = ${one * 0.3}; SPASSO.min = 0`);
  tapLoopTo(B, 1);
  await until(B, '!passive.preparing && passive.track.passes === 1');
  ok(B.ev('passive.track.marks.filter(m => m.rep === 0 && m.phase === "it").length') === 1, 'and a track never runs past its longest: here, one card');
  B.ev('SPASSO.max = 5400');

  // ---- Fine ----
  const last = B.ev('passive.track.url');
  B.d.getElementById('passive-end').click(); await wait(B);
  ok(B.d.querySelector('.container').dataset.view === 'setup' && audio(B).paused && !audio(B).getAttribute('src') && B.w.__revoked.includes(last)
     && ms.handlers.play === null && ms.handlers.nexttrack === null && ms.metadata === null, 'Fine: the track stopped and let go, the lock screen cleared');
  ok(B.errors.length === 0 && B.warns.length === 0, 'no errors along the way');

  // ---- Another visit: the lines are on the device ----
  const asked2 = net.speech.length;
  net.online = false;
  B = device();
  tune(B);
  B.w.__lockDelay = 40;
  start(B, ['casa', 'pane']);
  await until(B, '!!(passive && passive.track)');
  ok(net.speech.length === asked2 && B.ev('passive.mode') === 'rec', 'next time, even offline, the lines come from the device: nothing fetched');
  await until(B, 'window.__wakes.length > 0');
  await wait(B, 5);
  ok(B.w.__wakes.length >= 1 && B.w.__wakes.every(l => l.released), '…and the screen is let go even when the track is ready before the screen lock is granted');

  // ---- No recordings: the phone's voice takes over, with no tap ----
  start(B, ['sole']);
  await until(B, 'passive && passive.mode === "voice"');
  const sole = B.ev('sayText(passive.cards[0])');
  ok(B.w.__said.length >= 2 && B.w.__said[B.w.__said.length - 1].text === sole && B.w.__said[B.w.__said.length - 1].voice.name === 'Alice',
     'a line never fetched and no connection: the phone\'s voice carries on from the same card');
  net.online = true;
  B.ev('stopPassive()');
  net.env = { ...env, GOOGLE_TTS_KEY: '' };
  B = device();
  tune(B);
  start(B, ['luna']);
  await until(B, 'passive && passive.mode === "voice"');
  const fetched = net.speech.length;
  B.ev('stopPassive()');
  start(B, ['luna']);
  ok(net.speech.length === fetched && B.ev('passive.mode') === 'voice' && B.w.__said[B.w.__said.length - 1].text === B.ev('sayText(passive.cards[0])'),
     'a server without recordings: the phone\'s voice, and this page doesn\'t ask again');
  net.env = env;

  // ---- No Italian voice on the device, but recordings ----
  B = device(true, [VOICES[1]]);
  tune(B);
  start(B, ['casa']);
  await until(B, '!!(passive && passive.track)');
  ok(B.ev('passive.mode') === 'rec' && !B.w.__said.length, 'no Italian voice on the device: the recordings play all the same');
  ok(B.errors.length === 0 && B.warns.length === 0, 'no errors');

  // ---- The site's own recordings (Dec 23 2026) ----
  const CLIPS = { it: { 0.9: 'it-voice-0.9' }, en: { 0.95: 'en-voice-0.95' } };
  const record = (B, lang, text, id) => net.site.set(`audio/cards/${CLIPS[lang][lang === 'it' ? 0.9 : 0.95]}/${B.ev(`cardClipFile(${JSON.stringify(text)})`)}`, fakeMp3(id, text));
  const linesOf = (B, key) => B.ev(`(() => { const c = cardsForItem(NOUN_ITEMS.find(n => n.noun === ${JSON.stringify(key)}))[0]; return { it: sayText(c), en: spokenEnglish(c.english) }; })()`);
  shelf.clear();
  B = device(false, VOICES, CLIPS);
  tune(B);
  ok(B.ev('speechReady()'), 'the cards recorded: signed out, there are recordings all the same');
  const [mare, monte] = ['mare', 'montagna'].map(k => linesOf(B, k));
  record(B, 'it', mare.it, 201); record(B, 'en', mare.en, 202); record(B, 'it', monte.it, 203); record(B, 'en', monte.en, 204);
  let posts = net.speech.length, googled = tts.calls;
  start(B, ['mare', 'montagna']);
  await until(B, '!!(passive && passive.track)');
  const first = B.ev('sayText(passive.cards[0])') === mare.it ? [[mare.it, 201], [mare.en, 202]] : [[monte.it, 203], [monte.en, 204]];
  const heard = runs(await bytesOf(B, B.ev('passive.track.url')));
  ok(B.ev('passive.mode') === 'rec' && JSON.stringify(heard.slice(0, 4)) === JSON.stringify([[first[0][1], framesFor(first[0][0])], [0, 2], [first[1][1], framesFor(first[1][0])], [0, 3]]),
     'the site\'s files joined into the track, Google\'s own bytes, with the same pauses');
  ok(net.files.length === 4 && net.speech.length === posts && tts.calls === googled, 'a file a line, and neither the server nor Google asked');
  B.ev('stopPassive()');
  net.online = false;
  B = device(false, VOICES, CLIPS);
  tune(B);
  start(B, ['mare']);
  await until(B, '!!(passive && passive.track)');
  ok(B.ev('passive.mode') === 'rec' && net.files.length === 4, 'heard once, they\'re on the device: offline too');
  net.online = true;

  // a word added since they were made
  B = device(true, VOICES, CLIPS);
  tune(B);
  start(B, ['mare', 'stella']);
  await until(B, '!!(passive && passive.track)');
  const stella = linesOf(B, 'stella');
  ok(B.ev('passive.mode') === 'rec' && net.speech.length === posts + 2 && net.speech.slice(posts).map(s => s.text).sort().join() === [stella.it, stella.en].sort().join(), 'a line not recorded yet: the server is asked for that one, signed in');
  B.ev('stopPassive()');
  B = device(false, VOICES, CLIPS);
  tune(B);
  start(B, ['fiore']);
  await until(B, 'passive && passive.mode === "voice"');
  ok(B.w.__said[B.w.__said.length - 1].text === linesOf(B, 'fiore').it && B.ev('speechReady()'), '…signed out, the phone\'s voice for that round, and the recordings are still there for the next');
  B.ev('stopPassive()');
  shelf.clear();
  net.siteDown = 1; posts = net.speech.length;
  B = device(true, VOICES, CLIPS);
  ok(await B.ev(`speechClip('it', ${JSON.stringify(mare.it)}, 0.9).then(b => mp3Frames(b).frames.length)`) === framesFor(mare.it) && net.speech.length === posts, 'the site stumbles: asked again');
  const files = net.files.length;
  await B.ev(`speechClip('it', ${JSON.stringify(mare.it)}, 0.7)`);
  ok(net.files.length === files && net.speech.length === posts + 1 && net.speech[posts].rate === 0.7, 'a speed that isn\'t recorded (slow): the server, without asking the site');
  ok(B.errors.length === 0 && B.warns.length === 0, 'no errors');
  done();
})().catch(e => { console.error(e); process.exit(1); });
