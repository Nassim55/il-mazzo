// The Racconti recorded in full (tools/narrate/record.js, Dec 2026), and what the site publishes: each recording fits
// its story's Italian. Google and the encoder are stood in for here; nothing leaves the machine.
const fs = require('fs'), os = require('os'), path = require('path'), vm = require('vm');
const { ok, done } = require('./harness');
const N = require('../tools/narrate/audition.js'), R = require('../tools/narrate/record.js');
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

  // ---- The whole of it, in a copy of the site ----
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'mazzo-record-')), takesDir = path.join(root, 'takes');
  const site = `const BEFORE = 1;\nconst RACCONTI_AUDIO = {\n};\nconst RACCONTI = ${JSON.stringify([{ id: 'uno', title: 'Uno', paragraphs: ['Vado.', '«Ciao.»', '«Ciao!»'] }, { id: 'due', title: 'Due', paragraphs: ['Torno.'] }])};\n`;
  fs.writeFileSync(path.join(root, 'data.js'), site);
  let asked = 0, encoded = 0;
  const calls = [], opts = {
    key: async () => 'test-key', root, takesDir, log: () => {}, wait: async () => {},
    encode: (wav, out) => { encoded++; fs.writeFileSync(out, Buffer.concat([fs.readFileSync(wav), Buffer.from([encoded])])); },   // never the same file twice, as afconvert's isn't
    fetch: async (u, o) => { asked++; calls.push(JSON.parse(o.body)); return new Response(JSON.stringify({ audioContent: N.wavFile(Buffer.concat([tone(1), hush(1), tone(1)])).toString('base64') })); }
  };
  await R.record([], opts);
  let src = fs.readFileSync(path.join(root, 'data.js'), 'utf8'), audio = R.readBlock(src);
  ok(asked === 3 && calls.every(c => c.voice.name === `it-IT-Chirp3-HD-${R.VOICE}` && c.audioConfig.speakingRate === R.RATE), 'both stories, in the voice and at the speed he chose');
  ok(audio.uno.marks.length === 3 && audio.due.marks.length === 1 && fs.existsSync(path.join(root, 'audio', 'uno.m4a')), 'a file and its marks for each');
  ok(src.replace(/(RACCONTI_AUDIO = \{\n)[\s\S]*?(\};)/, '$1$2') === site && vm.runInNewContext(src + ';RACCONTI_AUDIO').uno.v === audio.uno.v, 'data.js still runs, and nothing else in it moved');
  await R.record([], { ...opts, key: async () => { throw new Error('asked for the key'); } });
  ok(asked === 3 && encoded === 2 && fs.readFileSync(path.join(root, 'data.js'), 'utf8') === src, 'again, with nothing new to say: no key, no request, and the files left as they are');
  fs.rmSync(path.join(root, 'audio', 'uno.m4a'));
  await R.record([], { ...opts, key: async () => { throw new Error('asked for the key'); } });
  ok(asked === 3 && encoded === 3 && fs.existsSync(path.join(root, 'audio', 'uno.m4a')), 'a file gone missing is made again from the takes, with no key');
  src = fs.readFileSync(path.join(root, 'data.js'), 'utf8');
  fs.writeFileSync(path.join(root, 'data.js'), src.replace('Torno.', 'Torno a casa.'));
  await R.record(['due'], opts);
  audio = R.readBlock(fs.readFileSync(path.join(root, 'data.js'), 'utf8'));
  ok(asked === 4 && audio.due.text === R.textMark(['Torno a casa.']) && audio.uno.marks.length === 3, 'a changed paragraph is said again, and only that');
  let error;
  try { await R.record(['tre'], opts); } catch (e) { error = e; }
  ok(error && /no story “tre”. There’s uno, due/.test(error.message), 'a story that isn’t there is refused, with the ones that are');

  // ---- What the site publishes ----
  const data = vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'data.js'), 'utf8') + '\n;({ RACCONTI, RACCONTI_AUDIO })');
  for (const [id, a] of Object.entries(data.RACCONTI_AUDIO)) {
    const story = data.RACCONTI.find(x => x.id === id), file = path.join(ROOT, 'audio', `${id}.m4a`);
    ok(story && a.text === R.textMark([...story.paragraphs]), `${id}: the recording says the story’s Italian (if not: node tools/narrate/record.js ${id})`);
    ok(story && a.marks.length === story.paragraphs.length && a.marks.every((m, i) => m >= (i ? a.marks[i - 1] : 0) && m <= a.secs), `${id}: every paragraph has its place, in order`);
    ok(fs.existsSync(file) && require('crypto').createHash('sha256').update(fs.readFileSync(file)).digest('hex').slice(0, 8) === a.v, `${id}: its file is there, and is the one the marks were made from`);
  }
  done();
})();
