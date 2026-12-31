// A spasso, recorded (Dec 2026): phones stop the browser's voice when the screen locks, but
// play real audio on. Each line is one of the site's own recordings (audio/cards/, made beforehand
// by tools/narrate/cards.js; tiny MP3s here), fetched once, kept on the device, and the round joined
// into one continuous track — pauses and all — that loops. The lock screen gets the card and its
// buttons; when a line can't be had, the phone's own voice. Nothing asks Google or the sync server
// (Dec 23 2026; until then the server had each line made as it was wanted).
const { boot, ok, done } = require('./harness');
const path = require('path');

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
const VOICES = [{ name: 'Alice', lang: 'it-IT', voiceURI: 'alice', localService: true }, { name: 'Daniel', lang: 'en-GB', voiceURI: 'daniel', localService: true }];

(async () => {
  // The site: every noun's lines, by address. A line gets its number the first time it's asked for
  const CLIPS = { it: { 0.9: 'it-voice-0.9' }, en: { 0.95: 'en-voice-0.95' } }, site = new Map(), ids = new Map();
  const net = { online: true, files: [], other: [], gone: new Set(), down: 0, status: 503 };   // files: the recordings asked for; other: anything else but Sign in with Google's settings; gone: not on the site
  const lineId = (lang, text) => ids.get(`${lang}|${text}`);
  const shelf = new Map();   // the device's Cache Storage, kept between visits
  const device = (signedIn = false, voices = VOICES, clips = CLIPS) => { const B = open(signedIn, voices); B.ev(`for (const k in CARD_AUDIO) delete CARD_AUDIO[k]; Object.assign(CARD_AUDIO, ${JSON.stringify(clips)})`); return B; };
  const open = (signedIn, voices) => boot({ 'flipcards-subject': 'nouns', ...(signedIn ? { 'mazzo-sync-meta-v1': JSON.stringify({ session: 'a'.repeat(43), epochs: {} }) } : {}) }, w => {
    w.fetch = async url => {
      if (!net.online) throw new TypeError('Failed to fetch');
      if (!/^audio\/cards\//.test(url)) { if (!/\/v1\/config$/.test(url)) net.other.push(String(url)); return new Response('{}', { status: 503 }); }
      net.files.push(url);
      if (net.down > 0) { net.down--; return new Response('', { status: net.status }); }
      const l = site.get(url);
      if (!l || net.gone.has(l.text)) return new Response('', { status: 404 });
      const k = `${l.lang}|${l.text}`;
      if (!ids.has(k)) ids.set(k, ids.size + 1);
      return new Response(fakeMp3(ids.get(k), l.text));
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
  const tune = B => B.ev(`Object.assign(PASSIVE_GAPS, { itEn: ${2 * MS}, again: ${3 * MS}, next: ${5 * MS} }); SPASSO.min = 0; SPASSO.repsWait = 20; SPASSO.waitMs = 5; passivePrefs.reps = 2;`);

  // ---- The pieces: MP3 frames and silence ----
  let B = device(false, VOICES, {});
  for (const [lang, text, file] of B.ev(`NOUN_ITEMS.flatMap(n => cardsForItem(n)).flatMap(c => [['it', sayText(c)], ['en', spokenEnglish(c.english)]]).map(([l, t]) => [l, t, cardClipFile(t)])`))
    site.set(`audio/cards/${lang === 'it' ? CLIPS.it[0.9] : CLIPS.en[0.95]}/${file}`, { lang, text });
  const clip = [...fakeMp3(9, 'la casa')];
  ok(B.ev(`(() => { const m = mp3Frames(Uint8Array.from(${JSON.stringify(clip)})); return m.frames.length === ${framesFor('la casa')} && Math.abs(m.secs - ${framesFor('la casa') * MS / 1000}) < 1e-9 && m.hz === 24000 && m.head.join() === '${HEAD.join()}'; })()`),
     'an MP3 read frame by frame: the tag in front, the encoder\'s info frame and the tag at the end left out; timed to the frame');
  ok(B.ev(`(() => { const s = mp3Silence(Uint8Array.of(0xFF, 0xF2, 0x46, 0xC4), 0.1); return s.bytes.length === 4 * ${FRAME} && Math.abs(s.secs - 0.096) < 1e-9 && s.bytes[1] === 0xF3 && s.bytes[2] === 0x44 && s.bytes.slice(4, ${FRAME}).every(x => x === 0); })()`),
     'silence made to match: whole frames to the nearest (0.1 s → four of 24 ms), no checksum or padding, no data');
  ok(B.ev('speechReady()') === false, 'no recordings published: the phone\'s voice');
  const sw = require('fs').readFileSync(path.join(__dirname, '..', 'sw.js'), 'utf8');
  ok(/keys\.filter\(k => k\.startsWith\('il-mazzo-'\) && k !== CACHE\)/.test(sw) && B.ev('SPEECH_CACHE').startsWith('mazzo-speech-'), 'the service worker\'s clean-up leaves the recordings on the device alone');

  // ---- The round as one track ----
  B = device();
  await wait(B, 30);
  tune(B);
  start(B, ['casa', 'pane']);
  ok(B.d.querySelector('.container').dataset.view === 'passive' && playLbl(B) === 'Preparing the audio' && B.d.getElementById('passive-play').disabled,
     'Hands-free opens at once, its button waiting while the audio is made');
  const primed = B.w.__plays[0];
  ok(primed && B.w.__blobs.get(primed).size === 4 * FRAME && B.w.__said.length === 1 && B.w.__said[0].volume === 0,
     'the tap itself plays a moment of silence (so the track may play later) and primes the phone\'s voice silently (so it can take over)');
  await until(B, '!!(passive && passive.track)');
  const cards = B.ev('passive.cards.map(c => ({ it: sayText(c), en: spokenEnglish(c.english) }))');
  const fileOf = (B, lang, text) => `audio/cards/${lang === 'it' ? CLIPS.it[0.9] : CLIPS.en[0.95]}/${B.ev(`cardClipFile(${JSON.stringify(text)})`)}`;
  ok(net.files.length === 4 && cards.every(c => net.files.includes(fileOf(B, 'it', c.it)) && net.files.includes(fileOf(B, 'en', c.en))) && !net.other.length,
     'signed out: a file of the site\'s for each line, asked for once — the Italian at the usual speed, the English at 0.95 — and nothing else');
  const track = B.ev('passive.track.url');
  ok(audio(B).src === track && audio(B).loop === true && B.w.__plays[B.w.__plays.length - 1] === track && playLbl(B) === 'Pause',
     'then the track plays, on a loop');
  ok(B.w.__wakes.length >= 1 && B.w.__wakes.every(l => l.released), 'the screen was kept on while the audio was made, and is let go once it plays');
  ok(!B.d.getElementById('passive-lock') && !B.d.getElementById('passive-note'), 'no pocket lock and no note: the card alone');
  const want = [];
  for (const c of cards) for (let r = 0; r < 2; r++) {
    want.push([lineId('it', c.it), framesFor(c.it)], [0, 2], [lineId('en', c.en), framesFor(c.en)], [0, r === 0 ? 3 : 5]);
  }
  const got = runs(await bytesOf(B, track));
  ok(JSON.stringify(got) === JSON.stringify(want), 'the track: each card\'s Italian, a pause, its English, a pause — twice — then the next card, the silences to the frame');
  const marks = B.ev('passive.track.marks.map(m => ({ t: m.t, phase: m.phase, rep: m.rep, i: m.i }))');
  ok(marks.length === 8 && marks[0].t === 0 && Math.abs(marks[1].t - (framesFor(cards[0].it) + 2) * MS / 1000) < 1e-9 && marks[1].phase === 'en' && marks[4].i === 1 && marks[4].rep === 0,
     'and where each line starts in it');
  const ms = B.w.navigator.mediaSession;
  ok(['play', 'pause', 'previoustrack', 'nexttrack'].every(a => typeof ms.handlers[a] === 'function') && ms.metadata && ms.metadata.title === cards[0].it && ms.metadata.album === 'Hands-free · Memento Vocabula' && /icons\/icon-512\.png$/.test(ms.metadata.artwork[0].src),
     'the lock screen: the card\'s Italian as the title, with play, pause, previous and next');

  // ---- Following the track ----
  await at(B, marks[1].t + 0.001);
  ok(B.d.getElementById('passive-en').classList.contains('speaking') && txt(B, 'passive-rep') === 'Repeat 1 of 2', 'as it plays, the screen follows: the English now');
  await at(B, marks[2].t);
  ok(B.d.getElementById('passive-it').classList.contains('speaking') && txt(B, 'passive-rep') === 'Repeat 2 of 2', '…the second time round');
  await at(B, marks[4].t + 0.01);
  ok(txt(B, 'passive-it') === cards[1].it && /^Card 2 of 2 · round 1$/.test(txt(B, 'passive-where')) && ms.metadata.title === cards[1].it, '…the next card, on the lock screen too');
  B.d.getElementById('passive-next').click(); await wait(B, 1);
  ok(audio(B).currentTime === 0 && txt(B, 'passive-it') === cards[0].it, '⏭ from the last card: round to the first');
  ms.handlers.nexttrack(); await wait(B, 1);
  ok(Math.abs(audio(B).currentTime - marks[4].t) < 1e-9 && txt(B, 'passive-it') === cards[1].it, 'next on the lock screen: the start of the next card');
  B.d.getElementById('passive-prev').click(); await wait(B, 1);
  ok(audio(B).currentTime === 0, '⏮ back to the start of the card before');
  await at(B, B.ev('passive.track.secs') - 0.01); await at(B, 0.01);
  ok(/round 2$/.test(txt(B, 'passive-where')), 'when the track comes round again, the next round is counted');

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
  const asked = net.files.length, old = track, builds = B.ev('passive.build');
  tapLoopTo(B, 1);   // 2 → 3 … 10 → 1: nine taps
  ok(txt(B, 'passive-reps') === '1' && B.ev('passive.build') === builds && B.ev('passive.track.url') === old, 'the loop tapped round to 1: the count follows at once, the track waits for the taps to stop');
  await until(B, `passive.track && passive.track.url !== ${JSON.stringify(old)}`);
  ok(B.ev('passive.build') === builds + 1, '…then is made again once, not once a tap');
  ok(B.ev('passive.track.marks.length') === 4 && net.files.length === asked && B.w.__revoked.includes(old) && audio(B).src === B.ev('passive.track.url') && !audio(B).paused,
     'fewer repeats: the track made again at once from the lines it has, the old one let go, still playing');
  ok(!B.d.getElementById('passive-speed'), 'no Lento');
  const clipOf = (B, text, rate = 0.9) => B.ev(`speechClip('it', ${JSON.stringify(text)}, ${rate}).then(b => mp3Frames(b).frames.length, () => 'none')`);
  let n = net.files.length;
  net.down = 2;
  ok(await clipOf(B, 'il mare') === framesFor('il mare') && net.files.length === n + 3, 'the site stumbles, twice: asked again after a wait, and the line comes');
  net.down = 1; net.status = 429; n = net.files.length;
  ok(await clipOf(B, 'il sole') === framesFor('il sole') && net.files.length === n + 2, '…or is asked too much of');
  net.down = 100; net.status = 503; n = net.files.length;
  ok(await clipOf(B, 'la luna') === 'none' && net.files.length === n + 3, '…but not for ever: three times in all, then the round falls back to the phone\'s voice');
  net.down = 0; n = net.files.length;
  ok(await clipOf(B, 'il mare', 0.7) === 'none' && net.files.length === n, 'a speed that isn\'t recorded: not asked for');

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

  // ---- A big hand: no limit on the cards ----
  B.ev('stopPassive()');
  const many = B.ev('NOUN_ITEMS.slice(0, 120).map(n => n.noun)');
  B.ev('passivePrefs.reps = 1');
  start(B, many);
  const told = [];
  for (let k = 0; k < 400 && !B.ev('!!passive.track'); k++) { told.push(B.ev('passive.prepMsg || ""')); await wait(B, 2); }
  const played = B.ev('passive.track.marks.filter(m => m.rep === 0 && m.phase === "it").map(m => m.card.noun)');
  ok(played.length === many.length && new Set(played).size === many.length, '120 cards chosen: all 120 in the track, each once a round');
  const pcts = told.map(x => +(/(\d+)%/.exec(x) || [0, 0])[1]);
  ok(pcts.every((x, i) => !i || x >= pcts[i - 1]) && Math.max(...pcts) <= 99, 'and the count of how much is ready only goes up');
  ok(B.ev('passiveDeck().length') === many.length, 'the hand isn\'t cut to a few');

  // ---- Fine ----
  const last = B.ev('passive.track.url');
  B.d.getElementById('passive-end').click(); await wait(B);
  ok(B.d.querySelector('.container').dataset.view === 'setup' && audio(B).paused && !audio(B).getAttribute('src') && B.w.__revoked.includes(last)
     && ms.handlers.play === null && ms.handlers.nexttrack === null && ms.metadata === null, 'Fine: the track stopped and let go, the lock screen cleared');
  ok(B.errors.length === 0 && B.warns.length === 0, 'no errors along the way');

  // ---- Another visit: the lines are on the device ----
  const asked2 = net.files.length;
  net.online = false;
  B = device();
  tune(B);
  B.w.__lockDelay = 40;
  start(B, ['casa', 'pane']);
  await until(B, '!!(passive && passive.track)');
  ok(net.files.length === asked2 && B.ev('passive.mode') === 'rec', 'next time, even offline, the lines come from the device: nothing fetched');
  await until(B, 'window.__wakes.length > 0');
  await wait(B, 5);
  ok(B.w.__wakes.length >= 1 && B.w.__wakes.every(l => l.released), '…and the screen is let go even when the track is ready before the screen lock is granted');

  // ---- No recordings: the phone's voice takes over, with no tap ----
  shelf.clear();
  start(B, ['sole']);
  await until(B, 'passive && passive.mode === "voice"');
  const sole = B.ev('sayText(passive.cards[0])');
  ok(B.w.__said.length >= 2 && B.w.__said[B.w.__said.length - 1].text === sole && B.w.__said[B.w.__said.length - 1].voice.name === 'Alice',
     'a line never fetched and no connection: the phone\'s voice carries on from the same card');
  net.online = true;
  B.ev('stopPassive()');
  const luna = B.ev("sayText(cardsForItem(NOUN_ITEMS.find(n => n.noun === 'luna'))[0])");
  net.gone.add(luna);
  B = device();
  tune(B);
  start(B, ['luna']);
  await until(B, 'passive && passive.mode === "voice"');
  ok(B.w.__said[B.w.__said.length - 1].text === luna && net.files.filter(f => f === fileOf(B, 'it', luna)).length <= 4 && B.ev('speechReady()'),
     'a line the site hasn\'t got: the phone\'s voice for that round, not asked for again and again, and the recordings still there for the next');
  net.gone.clear();

  // ---- No Italian voice on the device, but recordings ----
  B = device(false, [VOICES[1]]);
  tune(B);
  start(B, ['casa']);
  await until(B, '!!(passive && passive.track)');
  ok(B.ev('passive.mode') === 'rec' && !B.w.__said.length, 'no Italian voice on the device: the recordings play all the same');
  ok(B.errors.length === 0 && B.warns.length === 0, 'no errors');

  // ---- Signed in, it's the same ----
  shelf.clear();
  B = device(true);
  tune(B);
  await wait(B, 30);
  net.other.length = 0; n = net.files.length;
  start(B, ['mare', 'stella']);
  await until(B, '!!(passive && passive.track)');
  ok(B.ev('passive.mode') === 'rec' && net.files.length === n + 4 && !net.other.length, 'signed in: the same files, and the server asked for nothing');
  B.ev('stopPassive()');
  const code = ['app.js', 'data.js', 'index.html', 'sw.js', 'worker/src/index.js', 'worker/wrangler.toml', '.github/workflows/tests.yml'].map(f => require('fs').readFileSync(path.join(__dirname, '..', f), 'utf8')).join('\n');
  ok(!/texttospeech|GOOGLE_TTS|\/v1\/speech['`]/.test(code), 'neither the app, the server nor its deploy can ask Google for speech: it costs money, and only the recorder does it, by hand');
  B = device(false, VOICES, { it: CLIPS.it });
  ok(!B.ev('speechReady()'), 'one language recorded and not the other: the phone\'s voice for both');
  ok(B.errors.length === 0 && B.warns.length === 0, 'no errors');
  done();
})().catch(e => { console.error(e); process.exit(1); });
