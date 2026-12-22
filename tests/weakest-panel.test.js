// The weakest of a section. The box of them beside the grid (Da ripassare) went when the phrases, the last section
// without a map, joined one (Dec 22 2026): a topic's panel does that job, everywhere. What it was built on still
// feeds the panels: the weakest first, the never-wrong left out, each direction by its own record.
const { boot, ok, done } = require('./harness');
// Frasi history. Smoothed error rates: ciao 15/20 → 0.68, buongiorno 8/10 → 0.67, buonasera 3/3 → 0.60,
// buonanotte 6/10 → 0.50, salve 1/2 and arrivederci 1/2 → tie at 0.25 (A–Z: arrivederci first), a-presto 0/30 (never wrong)
const hist = { ciao: [20, 15], buongiorno: [10, 8], buonasera: [3, 3], buonanotte: [10, 6], salve: [2, 1], arrivederci: [2, 1], 'a-presto': [30, 0] };
const store = { 'frasi-stats-v1': JSON.stringify(Object.fromEntries(Object.entries(hist).map(([k, [s, w]]) => [k, { seen: s, wrong: w }]))) };
let { w, d, ev, errors, warns } = boot(store);
for (const s of ['nouns', 'presente', 'participi', 'adjectives', 'determiners', 'pronouns', 'prepositions', 'expressions']) {
  d.querySelector(`#subject-toggle [data-subject="${s}"]`).click();
  ok(!d.getElementById('weak-panel') && !d.querySelector('.setup-side') && d.getElementById('map-panel'), `${s}: no box — La mappa's panel instead`);
}
const want = () => ev('weakestNouns(10)').slice(0, 6);   // the Weakest pick fills up to 10; the ones with mistakes come first
ok(want().slice().sort().join() === 'arrivederci,buonanotte,buonasera,buongiorno,ciao,salve', `Expressions reads the phrases' old record: the six with mistakes, the never-wrong left out (${want().join(', ')})`);
d.querySelector('.map-row[data-topic="saluti"] .map-head').click();
ok(/To work on/.test(d.getElementById('map-panel').textContent) && /Ciao/.test(d.getElementById('map-panel').textContent), 'the topic\'s panel lists them to work on');
ev("selectedNouns = new Set(['ci-vediamo']); deckTopics = []; updateReadout();");
d.getElementById('start-btn').click();
d.getElementById('answer').value = 'sbagliato'; d.getElementById('submit').click();
d.getElementById('change-btn').click();
ok(ev('weakestNouns(10)').includes('ci-vediamo'), 'after a game, ci-vediamo (1/1 wrong) joins them');
w.confirm = () => true;
d.getElementById('reset-stats').click();
ok(ev("Object.keys(readStats('phrases', 'en-it')).length") === 0 && ev("Object.keys(readStats('expressions', 'en-it')).length") === 0, 'reset progress: both parts\' records go');
ok(errors.length === 0 && warns.length === 0, `no runtime errors or warnings (${errors.join('; ')})`);
done();
