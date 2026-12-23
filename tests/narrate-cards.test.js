// The cards' lines recorded beforehand (tools/narrate/cards.js, Dec 2026): every line A spasso can say is on the list, each
// is asked for once and kept, and data.js tells the app when they're all there. Google is stood in for; nothing leaves the
// machine. Last, what the site publishes: the recordings there are fit the cards (a few not made yet are only mentioned:
// the app asks the sync server for those).
const fs = require('fs'), os = require('os'), path = require('path'), vm = require('vm');
const { boot, ok, done } = require('./harness');
const C = require('../tools/narrate/cards.js');
const ROOT = path.join(__dirname, '..');

const frame = fill => { const f = Buffer.alloc(96, fill); f.set([0xFF, 0xF3, 0x44, 0xC4], 0); return f; };   // MPEG-2 Layer III, 32 kbps, 24 kHz, mono
const mp3 = text => Buffer.concat([...Array(4)].map(() => frame(text.length % 200 + 1)));
const failed = p => p.then(() => null, e => e.message);

(async () => {
  // ---- What the cards say ----
  const app = C.openApp(), it = new Set(app.said.it), en = new Set(app.said.en);
  ok(it.size === app.said.it.length && en.size === app.said.en.length && it.size > 7000 && en.size > 6000, `every line once: ${it.size} in Italian, ${en.size} in English`);
  ok(app.rates.it === 0.9 && app.rates.en === 0.95, 'at the speeds A spasso asks for');
  ok(['la casa', 'parlare', 'io parlo', 'loro vanno', 'piccolo', 'piccole', 'ho preso', 'abbiamo preso', 'cinquemilasettecento'].every(x => it.has(x)),
     'nouns, infinitives, conjugations, adjectives in every form, participles in every person, numbers');
  ok(en.has('5,700') && !app.said.en.some(x => /\d\.\d/.test(x)) && ![...it, ...en].some(x => /[/…()]/.test(x)), 'numbers written for an English voice (5,700, not five point seven); no slash, dots or brackets to read out');
  const B = boot({ 'flipcards-subject': 'nouns' });
  const unsaid = JSON.parse(B.ev(`(() => {
    const out = [], had = { it: new Set(${JSON.stringify(app.said.it)}), en: new Set(${JSON.stringify(app.said.en)}) };
    const check = c => { if (c.subject) setCardContext(c.subject); const a = sayText(c), b = spokenEnglish(c.english); if ((a && !had.it.has(a)) || (b && !had.en.has(b))) out.push(a + ' = ' + b); };
    for (const [vm, am, pm] of [['infinitives', 'dictionary', 'participio'], ['conjugations', 'forms', 'coniugazioni']]) {
      verbMode = vm; adjMode = am; ppMode = pm;
      for (const s of FAMILIES.flatMap(f => f.sections)) { if (!subjectState[s]) continue; const all = new Set(SUBJECTS[s].items.map(n => n.noun)); if (s === subject) selectedNouns = all; else subjectState[s].selected = all; }
      handCards().forEach(check);
    }
    applySubject('nouns');
    for (const s of RACCONTI) for (const ref of new Set([...NOUN_ITEMS.map(n => 'nouns:' + n.noun), ...Object.keys(STORY_FN).map(k => 'fn:' + k), ...Object.keys(RACCONTI_WORDS).map(k => 'story:' + k)])) {
      const item = raccontoItem({ story: s.id, ref, p: 0, f: 'x' });
      if (item) check({ italian: item.it, english: item.en });
    }
    return JSON.stringify(out);
  })()`));
  ok(unsaid.length === 0, `a hand of everything, practised every way, and every word a story can add: all on the list${unsaid.length ? ` (not ${unsaid.slice(0, 5).join('; ')})` : ''}`);
  const names = [...it, ...en].map(app.fileOf);
  ok(names.every(n => /^[a-z0-9][a-z0-9-]{0,40}-[a-z0-9]{7}\.mp3$/.test(n)) && app.fileOf('la città').startsWith('la-citta-') && app.fileOf('e') !== app.fileOf('è') && app.fileOf('la casa') === app.fileOf('la casa'),
     'each has a file you can read the name of, and two that read alike have their own');

  // ---- The command ----
  ok(JSON.stringify(C.options(['--per-minute', '300', '--slow'])) === JSON.stringify({ list: false, slow: true, perMinute: 300 }) && C.options([]).perMinute === 20, 'twenty a minute, unless told');
  const bad = args => { try { C.options(args); return ''; } catch (e) { return e.message; } };
  ok(/don’t know “--fast”/.test(bad(['--fast'])) && /1 to 1000/.test(bad(['--per-minute', '0'])) && /1 to 1000/.test(bad(['--per-minute'])), 'a slip in it is refused before the key is asked for');

  // ---- The whole of it, in a copy of the site with five lines ----
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'mazzo-cards-')), site = 'const BEFORE = 1;\n  const CARD_AUDIO = {\n  };\nconst AFTER = 2;\n';
  fs.mkdirSync(path.join(root, 'worker'));
  fs.writeFileSync(path.join(root, 'data.js'), site);
  fs.copyFileSync(path.join(ROOT, 'worker', 'wrangler.toml'), path.join(root, 'worker', 'wrangler.toml'));
  const small = { ...app, said: { it: ['la casa', 'è', 'e'], en: ['the house', 'it is'] } };
  const dataNow = () => fs.readFileSync(path.join(root, 'data.js'), 'utf8'), audioNow = () => C.readBlock(dataNow());
  const folder = dir => { const d = path.join(root, 'audio', 'cards', dir); return fs.existsSync(d) ? fs.readdirSync(d).sort() : []; };
  const IT = 'it-IT-Neural2-A-0.9', EN = 'en-GB-Neural2-B-0.95', SLOW = `it-IT-Neural2-A-${C.SLOW}`;
  let asked = [], keys = 0, clock = 0, answer = null;
  const timers = [];   // a clock of its own: when everything's waiting, it moves on to the first to be done
  const tick = () => { timers.sort((a, b) => a.due - b.due); const t = timers.shift(); clock = Math.max(clock, t.due); t.go(); };
  const wait = ms => new Promise(go => { timers.push({ due: clock + ms, go }); setTimeout(tick, 0); });
  const say = b => new Response(JSON.stringify({ audioContent: mp3(b.input.text).toString('base64') }));
  const opts = { app: small, root, log: () => {}, now: () => clock, wait, key: async () => { keys++; return 'test-key'; },
    fetch: async (url, o) => { const b = JSON.parse(o.body); asked.push({ url, key: o.headers['X-Goog-Api-Key'], at: clock, ...b }); return (answer && answer(b)) || say(b); } };

  await C.record({ list: true }, opts);
  ok(keys === 0 && !asked.length && dataNow() === site, '--list: no key, no request, nothing written');

  // stopped half way
  answer = b => (b.input.text === 'the house' ? new Response(JSON.stringify({ error: { message: 'API key not valid' } }), { status: 400 }) : null);
  let error = await failed(C.record({}, opts));
  ok(/Google answered 400 for “the house”: API key not valid/.test(error) && /Run it again to carry on/.test(error) && dataNow() === site, 'an answer it can’t use stops it, saying why; the app isn’t told of a half-made set');
  const before = folder(IT).length + folder(EN).length;
  ok(before > 0 && before < 5, 'what was made is kept');
  answer = null; asked = [];
  await C.record({}, opts);
  ok(asked.length === 5 - before && folder(IT).join() === small.said.it.map(app.fileOf).sort().join() && folder(EN).join() === small.said.en.map(app.fileOf).sort().join(), 'the next run makes only the rest: a file a line');
  ok(asked.every(a => a.key === 'test-key' && a.audioConfig.audioEncoding === 'MP3' && a.audioConfig.sampleRateHertz === 24000), 'as the server asks: MP3, 24 kHz');
  ok(fs.readFileSync(path.join(root, 'audio', 'cards', IT, app.fileOf('la casa'))).equals(mp3('la casa')), 'the bytes kept are Google’s own, not made again');
  ok(JSON.stringify(audioNow()) === JSON.stringify({ it: { 0.9: IT }, en: { 0.95: EN } }) && dataNow().replace(/(CARD_AUDIO = \{\n)[\s\S]*?( *\};)/, '$1$2') === site && vm.runInNewContext(`${dataNow()};CARD_AUDIO`).it['0.9'] === IT,
     'both whole: data.js tells the app where they are, and nothing else in it moved');
  const src = dataNow(); keys = 0; asked = [];
  await C.record({}, opts);
  ok(keys === 0 && !asked.length && dataNow() === src, 'again, with nothing new to say: no key, no request');

  // the slow speed, asked for once and then kept up
  await C.record({ slow: true }, opts);
  ok(asked.length === 3 && asked.every(a => a.audioConfig.speakingRate === C.SLOW && a.voice.name === 'it-IT-Neural2-A' && a.voice.languageCode === 'it-IT') && audioNow().it[C.SLOW] === SLOW && audioNow().it['0.9'] === IT, '--slow: the Italian again at the slow speed, beside the other');
  small.said = { it: ['la casa', 'è', 'il pane'], en: ['the house', 'it is'] }; asked = [];
  await C.record({}, opts);
  ok(asked.map(a => `${a.input.text} ${a.audioConfig.speakingRate}`).sort().join() === `il pane ${C.SLOW},il pane 0.9` && !folder(IT).includes(app.fileOf('e')) && !folder(SLOW).includes(app.fileOf('e')) && folder(IT).length === 3,
     'a word changed: only the new line is made, at both speeds, and the old one’s recordings go');

  // Google's limits and stumbles
  small.said = { it: ['la casa', 'è', 'il pane', 'il sole', 'la luna', 'il mare'], en: ['the house', 'it is'] }; asked = [];
  await C.record({ perMinute: 60 }, opts);
  const at = asked.map(a => a.at).sort((a, b) => a - b);
  ok(at.length === 6 && at.every((t, i) => !i || t - at[i - 1] >= 1000), 'the requests leave evenly spaced, so the quota isn’t met');
  let busy = 3, down = 2;
  small.said.it.push('la neve');
  answer = b => (b.audioConfig.speakingRate === 0.9 && busy-- > 0 ? new Response('{}', { status: 429 }) : b.audioConfig.speakingRate === C.SLOW && down-- > 0 ? (() => { throw new TypeError('fetch failed'); })() : null);
  ok(await failed(C.record({}, opts)) === null && folder(IT).length === 7 && folder(SLOW).length === 7, 'over the quota, or the connection gone for a moment: it waits and asks again');
  small.said.it.push('la nebbia'); asked = [];
  answer = () => new Response(JSON.stringify({ error: { details: [{ metadata: { quota_limit_value: '0' } }] } }), { status: 429 });
  error = await failed(C.record({}, opts));
  ok(/quota for the Neural2 voices is 0/.test(error) && asked.length <= 2, 'a quota of 0 is never waited out');
  answer = () => { throw new TypeError('fetch failed'); };
  ok(/can’t be reached/.test(await failed(C.record({}, opts))), 'no connection for good: it stops and says so');
  answer = () => new Response(JSON.stringify({ audioContent: Buffer.from('not sound').toString('base64') }));
  ok(/isn’t a 24000 Hz MP3/.test(await failed(C.record({}, opts))) && !folder(IT).includes(app.fileOf('la nebbia')) && !folder(IT).some(f => /\.part$/.test(f)), 'what isn’t an MP3 is never kept');
  answer = null;
  fs.writeFileSync(path.join(root, 'worker', 'wrangler.toml'), 'TTS_VOICE_IT = "it-IT-Neural2-F"\nTTS_VOICE_EN = "en-GB-Neural2-B"\n');
  await C.record({}, opts);
  ok(audioNow().it['0.9'] === 'it-IT-Neural2-F-0.9' && folder('it-IT-Neural2-F-0.9').length === 8 && !folder(IT).length && folder(EN).length === 2, 'another voice on the server: the Italian is made again in it, and the old voice’s goes');
  fs.rmSync(root, { recursive: true, force: true });

  // ---- What the site publishes ----
  const audio = C.readBlock(fs.readFileSync(path.join(ROOT, 'data.js'), 'utf8')), cards = path.join(ROOT, 'audio', 'cards');
  const told = Object.entries(audio).flatMap(([lang, speeds]) => Object.entries(speeds).map(([rate, dir]) => ({ lang, rate, dir })));
  ok(!told.length || (audio.it && audio.it[app.rates.it] && audio.en && audio.en[app.rates.en]), told.length ? 'the cards are recorded in both languages' : 'the cards aren’t recorded yet (node tools/narrate/cards.js): the app asks the sync server');
  for (const { lang, dir } of told) {
    const have = new Set(fs.existsSync(path.join(cards, dir)) ? fs.readdirSync(path.join(cards, dir)) : []), lines = app.said[lang], missing = lines.filter(t => !have.has(app.fileOf(t)));
    ok(missing.length <= lines.length / 10, `${dir}: ${lines.length - missing.length} of ${lines.length} lines recorded${missing.length ? ` (not ${missing.slice(0, 3).join(', ')}${missing.length > 3 ? '…' : ''}: node tools/narrate/cards.js)` : ''}`);
    const some = [...have].filter((f, i) => i % 200 === 0);
    ok(some.every(f => app.sound(fs.readFileSync(path.join(cards, dir, f)))), `${dir}: they’re 24 kHz MP3s (${some.length} looked at)`);
  }
  done();
})().catch(e => { console.error(e); process.exit(1); });
