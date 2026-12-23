// The Racconti recorded in full (tools/narrate/record.js, Dec 2026), and what the site publishes: each recording fits
// its story's Italian. Google and the encoder are stood in for here; nothing leaves the machine.
const fs = require('fs'), os = require('os'), path = require('path'), vm = require('vm');
const { ok, done } = require('./harness');
const N = require('../tools/narrate/audition.js'), R = require('../tools/narrate/record.js'), W = require('../tools/narrate/words.js');
const ROOT = path.join(__dirname, '..');

const tone = secs => { const b = Buffer.alloc(Math.round(secs * N.HZ) * 2); for (let i = 0; i < b.length; i += 2) b.writeInt16LE(i % 96 < 48 ? 6000 : -6000, i); return b; };
const hush = secs => Buffer.alloc(Math.round(secs * N.HZ) * 2);
const near = (a, b, by = 0.06) => Math.abs(a - b) <= by;

(async () => {
  // ---- Finding the lines in a take of talk ----
  const line = n => `«${'a'.repeat(n - 2)}»`;
  let pcm = Buffer.concat([tone(1), hush(0.5), tone(2), hush(1), tone(2), hush(0.9), tone(1)]);   // the half second is inside the first line
  let at = R.lineStarts(pcm, [line(30), line(20), line(10)]);
  ok(at.length === 3 && at[0] === 0 && near(at[1], 4.4) && near(at[2], 7.3), 'each line starts just before it is heard; a breath inside a line isn’t a join');
  pcm = Buffer.concat([tone(8.5), hush(1), tone(3.4), hush(1.35), tone(0.7), hush(1.5), tone(2)]);   // Pronto, pizzeria?: «Ah, bene! … Avete anche il pane?»
  at = R.lineStarts(pcm, [line(86), line(37), line(30)]);
  ok(near(at[1], 9.4) && near(at[2], 14.15), 'nor is a breath longer than the pause between two people');
  ok(R.lineStarts(tone(3), [line(10), line(20)]).map(x => Math.round(x)).join() === '0,1', 'with no quiet to go by, a line starts where its length says');
  ok(R.lineStarts(tone(3), [line(10)]).join() === '0', 'a take of one paragraph starts at its start');

  // ---- One story, put together ----
  const paragraphs = ['Uno.', '«Due.»', '«Tre.»', '---', '«Quattro.»', '---'], said = N.parts(paragraphs);
  ok(said.length === 3 && said[1].paras.join() === '1,2' && said[2].rest && !said[1].rest, 'a scene break is never read out, and ends a run of talk');
  const s = R.assemble(paragraphs, said, [tone(1), Buffer.concat([tone(1), hush(1), tone(1)]), tone(2)]);
  const g = N.GAP;
  ok(near(s.marks[0], 0) && near(s.marks[1], 1 + g) && near(s.marks[2], 2.9 + g) && near(s.marks[4], 4 + 2 * g + R.REST), 'a silence between takes, a longer one at a scene break');
  ok(s.marks[3] === s.marks[4] && s.marks[5] === s.secs && near(s.secs, s.pcm.length / 2 / N.HZ, 0.01), 'a break is marked where what follows it starts');

  // ---- Where each word is said (Dec 23 2026) ---- each word a sound of its own, read once evenly and once slowly, with a pause
  const sound = (hz, secs) => { const b = Buffer.alloc(Math.round(secs * N.HZ) * 2); for (let i = 0; i < b.length / 2; i++) b.writeInt16LE(Math.round(4000 * Math.sin(2 * Math.PI * hz * i / N.HZ) + 3000 * Math.sin(2 * Math.PI * hz * 2.7 * i / N.HZ)), i * 2); return b; };
  const pitch = [220, 900, 400, 1700, 600], text = 'Vado a casa, poi mangio.';
  const evenly = { pcm: Buffer.concat(pitch.map(h => sound(h, 0.3))), hz: N.HZ, at: [0, 5, 7, 13, 17].map((letter, k) => [letter, Math.round(k * 0.3 * N.HZ)]) };
  const slowly = Buffer.concat([sound(220, 0.6), sound(900, 0.25), sound(400, 0.7), hush(0.8), sound(1700, 0.5), sound(600, 0.6), hush(0.9)]);
  const is = [0, 0.6, 0.85, 2.35, 2.85];
  const heard = W.wordStarts(text, slowly, N.HZ, evenly);
  ok(heard.length === 5 && heard.every((t, k) => near(t, is[k], 0.04)), `each word is found where it’s said, and one after a pause where it’s heard, not before (${heard.join(', ')})`);
  const uncounted = W.wordStarts(text, slowly, N.HZ, { ...evenly, at: evenly.at.filter((x, k) => k !== 2) });
  ok(uncounted[2] > uncounted[1] && uncounted[2] < uncounted[3], 'a word the Mac’s voice didn’t count goes between its neighbours');
  const late = { ...evenly, at: evenly.at.map(([l, x], k) => [l, k === 1 ? 0 : x]) };
  const found = await W.storyWords([text, '---', 'Vado.'], [0.5, 5.35, 5.35], Buffer.concat([hush(0.5), slowly, sound(220, 0.5)]), N.HZ, async texts => [evenly, late, evenly].map(v => texts.map(t => (t === text ? v : { ...evenly, pcm: sound(220, 0.3), at: [[0, 0]] }))));
  ok(found[1].length === 0 && found[2].length === 1 && found[0].length === 5 && near(found[0][0] + found[0][1], 60, 5) && near(found[0].reduce((a, b) => a + b), 285, 5), 'a story: each from the word before, the middle one of three voices’ answers, and none for a scene break');

  // ---- The whole of it, in a copy of the site ----
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'mazzo-record-')), takesDir = path.join(root, 'takes');
  const site = `const BEFORE = 1;\nconst RACCONTI_AUDIO = {\n};\nconst RACCONTI = ${JSON.stringify([{ id: 'uno', title: 'Uno', paragraphs: ['Vado.', '«Ciao.»', '«Ciao!»'] }, { id: 'due', title: 'Due', paragraphs: ['Torno.'] }])};\n`;
  fs.writeFileSync(path.join(root, 'data.js'), site);
  let asked = 0, encoded = 0, timed = 0, deaf = false;
  const calls = [], opts = {
    key: async () => 'test-key', root, takesDir, log: () => {}, wait: async () => {},
    encode: (wav, out) => { encoded++; fs.writeFileSync(out, Buffer.concat([fs.readFileSync(wav), Buffer.from([encoded])])); },   // never the same file twice, as afconvert's isn't
    decode: m4a => fs.readFileSync(m4a), words: async (paras, marks) => { if (deaf) throw new Error('no voice'); timed++; return paras.map((p, i) => (marks.length === paras.length ? p.split(' ').map(() => i) : null)); },
    fetch: async (u, o) => { asked++; calls.push(JSON.parse(o.body)); return new Response(JSON.stringify({ audioContent: N.wavFile(Buffer.concat([tone(1), hush(1), tone(1)])).toString('base64') })); }
  };
  await R.record([], opts);
  let src = fs.readFileSync(path.join(root, 'data.js'), 'utf8'), audio = R.readBlock(src);
  ok(asked === 6 && calls.every(c => c.voice.name === `it-IT-Chirp3-HD-${R.VOICE}`) && calls.map(c => c.audioConfig.speakingRate).join() === [R.RATE, R.RATE, R.SLOW, R.SLOW, R.RATE, R.SLOW].join(), 'both stories, in the voice he chose, at his two speeds');
  ok(audio.uno.marks.length === 3 && audio.due.marks.length === 1 && fs.existsSync(path.join(root, 'audio', 'uno.m4a')), 'a file and its marks for each');
  ok(audio.uno.slow.marks.length === 3 && audio.uno.slow.text === R.textMark(['Vado.', '«Ciao.»', '«Ciao!»'], R.SLOW) && audio.uno.slow.text !== audio.uno.text && fs.existsSync(path.join(root, 'audio', 'uno-slow.m4a')), '…and for the slow reading, under its story');
  ok(src.replace(/(RACCONTI_AUDIO = \{\n)[\s\S]*?(\};)/, '$1$2') === site && vm.runInNewContext(src + ';RACCONTI_AUDIO').uno.v === audio.uno.v, 'data.js still runs, and nothing else in it moved');
  ok(timed === 4 && audio.uno.words.length === 3 && audio.due.words.length === 1 && audio.uno.slow.words.length === 3, 'and where each word is said');
  await R.record([], { ...opts, key: async () => { throw new Error('asked for the key'); } });
  ok(timed === 4 && asked === 6 && encoded === 4 && fs.readFileSync(path.join(root, 'data.js'), 'utf8') === src, 'again, with nothing new to say: no key, no request, and the files left as they are');
  fs.rmSync(path.join(root, 'audio', 'uno.m4a'));
  await R.record([], { ...opts, key: async () => { throw new Error('asked for the key'); } });
  ok(asked === 6 && encoded === 5 && fs.existsSync(path.join(root, 'audio', 'uno.m4a')), 'a file gone missing is made again from the takes, with no key');
  ok(R.readBlock(fs.readFileSync(path.join(root, 'data.js'), 'utf8')).uno.slow.v === audio.uno.slow.v, '…and the slow one’s record is kept as it was');
  src = fs.readFileSync(path.join(root, 'data.js'), 'utf8');
  fs.writeFileSync(path.join(root, 'data.js'), src.replace('Torno.', 'Torno a casa.'));
  await R.record(['due'], opts);
  audio = R.readBlock(fs.readFileSync(path.join(root, 'data.js'), 'utf8'));
  ok(asked === 8 && audio.due.text === R.textMark(['Torno a casa.']) && audio.due.slow.text === R.textMark(['Torno a casa.'], R.SLOW) && audio.uno.marks.length === 3, 'a changed paragraph is said again both ways, and only that');
  ok(timed === 7 && audio.due.words[0].length === 3, 'its words timed again too');   // one of the seven: the file that had gone missing
  const { words: gone, ...without } = audio.due;
  src = fs.readFileSync(path.join(root, 'data.js'), 'utf8');
  fs.writeFileSync(path.join(root, 'data.js'), R.writeBlock(src, { ...audio, due: without }));
  deaf = true;
  await R.record(['due'], opts).catch(() => {});
  ok(R.readBlock(fs.readFileSync(path.join(root, 'data.js'), 'utf8')).due.v === audio.due.v, 'if the words can’t be timed, the recording is kept…');
  deaf = false;
  await R.record(['due'], { ...opts, key: async () => { throw new Error('asked for the key'); } });
  ok(asked === 8 && JSON.stringify(R.readBlock(fs.readFileSync(path.join(root, 'data.js'), 'utf8')).due.words) === JSON.stringify(gone), '…and the next run does only them, with no key');
  let error;
  try { await R.record(['tre'], opts); } catch (e) { error = e; }
  ok(error && /no story “tre”. There’s uno, due/.test(error.message), 'a story that isn’t there is refused, with the ones that are');

  // ---- What the site publishes ----
  const data = vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'data.js'), 'utf8') + '\n;({ RACCONTI, RACCONTI_AUDIO })');
  for (const [id, both] of Object.entries(data.RACCONTI_AUDIO)) for (const { rate, tail, name } of R.READINGS) {
    const story = data.RACCONTI.find(x => x.id === id), a = tail ? both.slow : both, file = path.join(ROOT, 'audio', `${id}${tail}.m4a`);
    ok(!!a, `${id}: read${name} (if not: node tools/narrate/record.js ${id})`);
    if (!a) continue;
    ok(story && a.text === R.textMark([...story.paragraphs], rate), `${id}${name}: the recording says the story’s Italian (if not: node tools/narrate/record.js ${id})`);
    ok(story && a.marks.length === story.paragraphs.length && a.marks.every((m, i) => m >= (i ? a.marks[i - 1] : 0) && m <= a.secs), `${id}${name}: every paragraph has its place, in order`);
    const late = story && a.words ? story.paragraphs.findIndex((p, i) => { const w = a.words[i], next = a.marks.slice(i + 1).find(m => m > a.marks[i]) || a.secs; return !w || w.length !== (p === '---' ? 0 : W.tokens(p).length) || w.some(x => !(x >= 0)) || a.marks[i] + w.reduce((x, y) => x + y, 0) / 100 > next; }) : 0;
    ok(late === -1, `${id}${name}: every word has its place, before the next paragraph starts${late > -1 ? ` (not paragraph ${late})` : ''}`);
    ok(fs.existsSync(file) && require('crypto').createHash('sha256').update(fs.readFileSync(file)).digest('hex').slice(0, 8) === a.v, `${id}${name}: its file is there, and is the one the marks were made from`);
  }
  done();
})();
