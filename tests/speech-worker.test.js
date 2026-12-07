// A spasso's recordings, the server side (Dec 2026): POST /v1/speech asks Google Cloud
// Text-to-Speech for a line once, keeps it, and sends the MP3. Signed-in only; with no key
// set it says so (503) and the app uses the phone's own voice. A stand-in Google here.
const { ok, done } = require('./harness');
const path = require('path');
const { makeD1 } = require('./d1-fixture');
const { makeGoogle, CLIENT_ID, ME } = require('./google-fixture');

(async () => {
  const google = await makeGoogle();
  google.install();
  const signInFetch = globalThis.fetch, asked = [];
  let ttsReply = null;   // set to make Google answer differently
  globalThis.fetch = async (url, init) => {
    if (String(url) !== 'https://texttospeech.googleapis.com/v1/text:synthesize') return signInFetch(url, init);
    const req = { key: init.headers['X-Goog-Api-Key'], body: JSON.parse(init.body) };
    asked.push(req);
    if (ttsReply) return ttsReply(req);
    const fake = Buffer.from(`MP3:${req.body.voice.name || 'default'}:${req.body.audioConfig.speakingRate}:${req.body.input.text}`).toString('base64');
    return new Response(JSON.stringify({ audioContent: fake }), { headers: { 'Content-Type': 'application/json' } });
  };
  const worker = (await import(path.join(__dirname, '..', 'worker', 'src', 'index.js'))).default;
  const env = { DB: makeD1(), GOOGLE_CLIENT_ID: CLIENT_ID, ALLOWED_EMAILS: ME, GOOGLE_TTS_KEY: 'tts-key', TTS_VOICE_IT: 'it-IT-Test-A' };
  const ORIGIN = 'https://nassim55.github.io';
  const call = async (method, p, { auth, body, e = env } = {}) => {
    const h = { Origin: ORIGIN };
    if (auth) h.Authorization = `Bearer ${auth}`;
    if (body !== undefined) h['Content-Type'] = 'application/json';
    return worker.fetch(new Request(`https://il-mazzo-sync.il-mazzo.workers.dev${p}`, { method, headers: h, body: body === undefined ? undefined : (typeof body === 'string' ? body : JSON.stringify(body)) }), e);
  };
  const T = (await (await call('POST', '/v1/session', { body: { credential: await google.token() } })).json()).token;
  const say = (body, opts = {}) => call('POST', '/v1/speech', { auth: T, body, ...opts });

  // ---- Who may ask ----
  ok((await call('POST', '/v1/speech', { body: { lang: 'it', text: 'la casa', rate: 0.9 } })).status === 401 && asked.length === 0, 'signed out: refused, and Google never asked');
  let r = await say({ lang: 'it', text: 'la casa', rate: 0.9 }, { e: { ...env, GOOGLE_TTS_KEY: '' } });
  ok(r.status === 503 && (await r.json()).error === 'no-speech' && asked.length === 0, 'no key set on the server: 503, so the app uses the phone\'s voice');
  const bad = [{ lang: 'fr', text: 'bonjour', rate: 1 }, { lang: 'it', text: '  ', rate: 1 }, { lang: 'it', text: 'x'.repeat(401), rate: 1 }, { lang: 'it', text: 'casa', rate: 4 }, { lang: 'it', text: 'casa' }, 'not json'];
  const statuses = [];
  for (const b of bad) statuses.push((await say(b)).status);
  ok(statuses.every(s => s === 400) && asked.length === 0, 'another language, an empty or overlong line, an odd speed or no body: refused');

  // ---- A line, made once ----
  r = await say({ lang: 'it', text: ' la casa ', rate: 0.9 });
  const bytes = Buffer.from(await r.arrayBuffer()).toString();
  ok(r.status === 200 && r.headers.get('Content-Type') === 'audio/mpeg' && r.headers.get('Access-Control-Allow-Origin') === ORIGIN && bytes === 'MP3:it-IT-Test-A:0.9:la casa',
     'the line comes back as MP3, to the app\'s site');
  const q = asked[0];
  ok(asked.length === 1 && q.key === 'tts-key' && q.body.voice.languageCode === 'it-IT' && q.body.voice.name === 'it-IT-Test-A' && q.body.audioConfig.audioEncoding === 'MP3'
     && q.body.audioConfig.sampleRateHertz === 24000 && q.body.audioConfig.speakingRate === 0.9, 'Google is asked once: the key in a header, the Italian voice set on the server, MP3 at 24 kHz, the speed');
  r = await say({ lang: 'it', text: 'la casa', rate: 0.9 });
  ok(r.status === 200 && Buffer.from(await r.arrayBuffer()).toString() === bytes && asked.length === 1, 'asked again: the kept copy, Google not asked');
  await say({ lang: 'it', text: 'la casa', rate: 0.7 });
  r = await say({ lang: 'en', text: 'the house', rate: 0.95 });
  ok(asked.length === 3 && asked[2].body.voice.languageCode === 'en-GB' && asked[2].body.voice.name === 'en-GB-Neural2-B' && Buffer.from(await r.arrayBuffer()).toString() === 'MP3:en-GB-Neural2-B:0.95:the house',
     'another speed is another line; the English in a British voice (the default when none is set)');
  ok(env.DB.raw.prepare('SELECT COUNT(*) AS n FROM speech').get().n === 3, 'three lines kept');

  // ---- When Google says no ----
  ttsReply = req => req.body.voice.name ? new Response('{}', { status: 400 }) : new Response(JSON.stringify({ audioContent: Buffer.from('MP3:default').toString('base64') }));
  r = await say({ lang: 'it', text: 'il pane', rate: 0.9 });
  ok(r.status === 200 && Buffer.from(await r.arrayBuffer()).toString() === 'MP3:default' && !asked[asked.length - 1].body.voice.name, 'a voice Google doesn\'t know: its default voice for Italian instead');
  ttsReply = () => new Response('{}', { status: 429 });
  r = await say({ lang: 'it', text: 'il vino', rate: 0.9 });
  ok(r.status === 429 && (await r.json()).error === 'speech-busy' && env.DB.raw.prepare('SELECT COUNT(*) AS n FROM speech').get().n === 4, 'over Google\'s per-minute limit: 429, so the app waits and asks again; nothing kept');
  ttsReply = () => new Response('{}', { status: 500 });
  r = await say({ lang: 'it', text: 'il vino', rate: 0.9 });
  ok(r.status === 502 && env.DB.raw.prepare('SELECT COUNT(*) AS n FROM speech').get().n === 4, 'Google failing: 502, nothing kept');
  done();
})().catch(e => { console.error(e); process.exit(1); });
