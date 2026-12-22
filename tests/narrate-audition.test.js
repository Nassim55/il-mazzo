// The Racconti's voices, auditioned (tools/narrate/audition.js, Dec 2026): the opening of a story recorded in a few of
// Google's voices, with a page to hear them. Google is stood in for here; nothing leaves the machine.
const fs = require('fs'), os = require('os'), path = require('path');
const { ok, done } = require('./harness');
const N = require('../tools/narrate/audition.js');

const SECOND = Buffer.alloc(N.HZ * 2, 1);   // a second of not-quite-silence
// A stand-in Google: a second of sound for each request, after any answers lined up first
function google(first = []) {
  const calls = [], answers = first.slice();
  const fetch = async (url, opts) => {
    calls.push({ url, headers: opts.headers, body: JSON.parse(opts.body) });
    const a = answers.shift();
    if (a) return new Response(JSON.stringify(a.body), { status: a.status });
    return new Response(JSON.stringify({ audioContent: N.wavFile(SECOND).toString('base64') }));
  };
  return { calls, fetch };
}
const busy = limit => ({ status: 429, body: { error: { code: 429, message: 'Quota exceeded', details: [{ metadata: { quota_limit_value: limit } }] } } });
const run = async (args, g = google(), out = fs.mkdtempSync(path.join(os.tmpdir(), 'mazzo-voices-'))) => {
  const logs = [], waits = [];
  let index, error;
  try { index = await N.audition(args, { key: 'test-key', out, fetch: g.fetch, log: s => logs.push(s), wait: async ms => { waits.push(ms); } }); } catch (e) { error = e; }
  return { index, error, out, waits, text: logs.join('\n'), calls: g.calls };
};

(async () => {
  // ---- What's said in one breath ----
  const parts = N.takes(['Vado.', '«Ciao.»', '«Ciao!»', 'Pago.', 'Penso: «Bene.»', '«Sì.»']);
  ok(JSON.stringify(parts) === JSON.stringify(['Vado.', '«Ciao.» [pause] «Ciao!»', 'Pago.', 'Penso: «Bene.»', '«Sì.»']),
     'a paragraph a request; lines of talk in a row go together, with a pause between');
  const opening = N.story(N.STORY).paragraphs.slice(0, N.PARAS), said = N.takes(opening);
  ok(opening.length === N.PARAS && said.some(p => p.includes('[pause]')) && said.join(' ').replace(/ \[pause\]/g, '') === opening.join(' '),
     'the opening has telling and talk, and every word of it is said, in order');

  // ---- The four voices ----
  let r = await run([]);
  ok(!r.error && r.calls.length === N.VOICES.length * said.length, 'every voice reads every part');
  const c = r.calls[0];
  ok(c.url === 'https://texttospeech.googleapis.com/v1/text:synthesize' && c.headers['X-Goog-Api-Key'] === 'test-key', 'Google is asked, with the key in a header');
  ok(c.body.input.markup === said[0] && !('text' in c.body.input) && c.body.voice.name === `it-IT-Chirp3-HD-${N.VOICES[0]}` && c.body.voice.languageCode === 'it-IT',
     'as markup, which reads [pause], in the Italian Chirp 3 HD voice');
  ok(c.body.audioConfig.speakingRate === N.RATE && c.body.audioConfig.audioEncoding === 'LINEAR16', 'slowed as it is spoken');
  const wav = fs.readFileSync(path.join(r.out, `${N.VOICES[0]}-${N.RATE}.wav`));
  ok(N.samples(wav).length === Math.round((said.length + (said.length - 1) * N.GAP) * N.HZ) * 2 && wav.readUInt32LE(4) === wav.length - 8,
     'one file a voice: the parts, with a silence between them and none at the end');
  const html = fs.readFileSync(r.index, 'utf8');
  ok(N.VOICES.every(v => html.includes(`src="${v}-${N.RATE}.wav"`)) && html.includes('Ho trentadue anni'), 'the page plays each voice, with the words to follow');
  ok(!r.text.includes('test-key') && !html.includes('test-key'), 'the key is written nowhere');

  // ---- Others join the page ----
  r = await run(['gacrux', '--rate', '0.8'], google(), r.out);
  const more = fs.readFileSync(r.index, 'utf8');
  ok(r.calls.length === said.length && r.calls[0].body.voice.name.endsWith('-Gacrux') && r.calls[0].body.audioConfig.speakingRate === 0.8, 'a named voice at another speed');
  ok(more.includes('Gacrux-0.8.wav') && more.includes(`${N.VOICES[0]}-${N.RATE}.wav`), 'joins the voices already there');
  ok(N.options(['Charon', '--rate', '0.4']).rate === 0.4, 'as slow as 0.4, for a slow version');
  for (const bad of [['--rate', '3'], ['--rate', '0.2'], ['--rate'], ['--speed'], ['../x']]) {
    r = await run(bad);
    ok(r.error && r.calls.length === 0, `“${bad.join(' ')}” is refused before Google is asked`);
  }

  // ---- Google says no ----
  r = await run(['Charon'], google([busy('20'), busy('20')]));
  ok(!r.error && r.waits.length === 2 && r.calls.length === said.length + 2, 'over the per-minute quota: waited out, and asked again');
  r = await run(['Charon'], google([busy('0')]));
  ok(r.error && /quota for the Chirp 3 HD voices is 0/.test(r.error.message) && r.waits.length === 0 && r.calls.length === 1, 'a quota of 0 is said at once, not waited for');
  r = await run(['Charon'], google(Array(20).fill(busy('20'))));
  ok(r.error && r.waits.length === N.WAITS, 'and the waiting ends');
  r = await run(['Charon', 'Nessuno'], google([...Array(said.length).fill(null), { status: 400, body: { error: { message: 'Voice does not exist' } } }]));
  ok(r.error && /400 for Nessuno: Voice does not exist/.test(r.error.message) && fs.readFileSync(path.join(r.out, 'index.html'), 'utf8').includes('Charon-'),
     'a voice Google refuses: its reason, and the voices before it still there to hear');
  let threw = false;
  try { N.samples(Buffer.from('ID3 an mp3, say')); } catch (e) { threw = true; }
  ok(threw, 'sound that isn’t a WAV is refused, not joined as noise');

  done();
})();
