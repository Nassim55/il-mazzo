// Si dice così (Dec 2026): where Italian uses another verb than English — I'm hungry → Ho fame (I have hunger),
// it's hot → Fa caldo (it makes heat), I'm well → Sto bene. Natural English in, the Italian out; after each
// answer the rule and the word for word; Why names the verb Italian uses when you write English's (sono for ho).
const { boot, ok, done } = require('./harness');

const B = boot({ 'flipcards-subject': 'sidice' });
const { d, ev } = B;
ok(B.errors.length === 0 && B.warns.length === 0, 'loads cleanly');
ok(ev("FAMILIES.find(f => f.key === 'grammatica').sections.join()") === 'determiners,pronouns,prepositions,expressions' && d.getElementById('app-title').textContent === 'Expressions',
   'in Expressions, which closes Grammatica (with Frasi, Dec 22 2026)');

// ---- The cards ----
ok(ev('SIDICE_ITEMS.length') === 97 && ev('SIDICE_THEMES.map(t => t.nouns.length).join()') === '9,8,8,8,9,8,8,9,8,8,7,7', '97 sentences in twelve topics');
ok(ev('new Set(SIDICE_ITEMS.map(n => n.noun)).size') === 97 && ev('new Set(SIDICE_ITEMS.map(n => n.en)).size') === 97, 'no Italian and no English prompt twice');
ok(ev('SIDICE_ITEMS.every(n => n.literal && /Word for word/.test(n.note) && n.swapRule && n.note.length > 60)'), 'each has its rule and its word for word for after answering, and a Why line');
ok(ev("SIDICE_ITEMS.every(n => !n.phrase.itAlts.some(a => /^(Io|Tu|Lui|Lei|Noi|Voi|Loro) (mi|ti|ci|vi|gli|le) serve/i.test(a)))"), 'never "Io mi serve": a thing-as-subject alternative takes no subject pronoun');
ok(ev("cardsForItem(SIDICE_ITEMS[0])[0].sentPerson") === 'io' && !ev("'person' in cardsForItem(SIDICE_ITEMS[0])[0]"), 'the subject rides as sentPerson, never person (which would make it a verb card)');

// ---- The page ----
const groups = [...d.querySelectorAll('#noun-map .map-group[data-group]')].map(g => `${g.dataset.label}: ${d.querySelectorAll(`#noun-map .map-row[data-group="${g.dataset.group}"]`).length}`);
ok(groups.join(' · ') === 'Avere: 4 · Fare: 3 · Altri verbi: 5 · Frasi: 6', `La mappa, in teaching order: ${groups.join(' · ')}`);
d.getElementById('rules-btn').click();
const chart = d.getElementById('chart-overlay').textContent;
ok(d.querySelectorAll('#chart-overlay .phrases-panel:first-of-type .mpv-row').length === 12 && /Three kinds of hot/.test(chart) && /il caffè è caldo/.test(chart), 'Le regole: what English says and the verb Italian uses, and the three kinds of hot');
d.getElementById('chart-close').click();

// ---- Playing ----
const play = (keys, answers) => {
  ev(`clearHand(); selectedNouns = new Set(${JSON.stringify(keys)}); capValue = ''; updateReadout();`);
  d.getElementById('start-btn').click();
  const out = {};
  for (let i = 0; i < keys.length * 4 && Object.keys(out).length < keys.length && ev('container.dataset.view') === 'game'; i++) {
    const key = ev('deck[index].noun');
    d.getElementById('answer').value = answers[key];
    const prompt = d.getElementById('prompt').textContent;
    d.getElementById('submit').click();
    const fb = d.getElementById('feedback').textContent.replace(/\s+/g, ' '), right = !/not quite/i.test(fb);
    if (!out[key]) out[key] = { prompt, right, fb };
    if (!right) { d.getElementById('answer').value = ev('deck[index].italian'); d.getElementById('submit').click(); }
    else d.getElementById('submit').click();
  }
  ev('showSetup()');
  return out;
};
const r = play(['ho-fame', 'oggi-fa-caldo', 'sto-bene-grazie', 'ho-trent-anni'],
  { 'ho-fame': 'sono affamato', 'oggi-fa-caldo': 'oggi fa caldo', 'sto-bene-grazie': 'Sono bene, grazie.', 'ho-trent-anni': 'Io ho trenta anni' });
ok(r['ho-fame'].prompt === "I'm hungry." && !r['ho-fame'].right && /ho, not sono: what your body feels takes avere/.test(r['ho-fame'].fb) && /Word for word I have hunger/.test(r['ho-fame'].fb),
   "I'm hungry: sono affamato is marked wrong — Why says avere, and the word for word is I have hunger");
ok(r['oggi-fa-caldo'].right && /the day does it, with fare/i.test(r['oggi-fa-caldo'].fb), "It's hot today: oggi fa caldo, with the rule after");
ok(!r['sto-bene-grazie'].right && /sto, not sono: how you are is stare/.test(r['sto-bene-grazie'].fb), "I'm well: sono bene is wrong — stare");
ok(r['ho-trent-anni'].right, "I'm thirty: io ho trenta anni — the pronoun and trenta written out are both fine");

// ---- Why, slip by slip ----
const why = (it, guess) => ev(`(() => { const c = cardsForItem(SIDICE_ITEMS.find(n => n.it === ${JSON.stringify(it)}))[0];
  return checkCard(${JSON.stringify(guess)}, c, false).correct ? 'RIGHT' : sentenceDiffHTML(${JSON.stringify(guess)}, c).replace(/<[^>]+>/g, '').replace(/&#39;/g, "'").replace(/\\s+/g, ' '); })()`);
ok(/è, not fa: a hot thing is hot, with essere/.test(why('Il caffè è caldo.', 'Il caffè fa caldo.')), 'the contrast card has its own line: a hot thing is hot, with essere');
ok(/fa, not è: the weather does it/.test(why('Oggi fa caldo.', 'Oggi è caldo.')), 'è caldo for the weather: fare');
ok(/prendo, not faccio/.test(why('Prendo una decisione.', 'Faccio una decisione.')) && /faccio, not prendo/.test(why('Faccio la doccia ogni mattina.', 'Prendo una doccia ogni mattina.')),
   'fare and prendere, each way round');
ok(/Missing c'/.test(why("C'è un problema.", 'È un problema.')) && /Missing ci/.test(why('Ci sono molte persone.', 'Sono molte persone.')), "a missing c' or ci: there is");
ok(/mi, not io: names use chiamarsi/.test(why('Mi chiamo Paolo.', 'Io chiamo Paolo.')), 'io chiamo: chiamarsi — not the "person is to me" line meant for piacere');
const freddi = why('Abbiamo freddo.', 'Siamo freddi.');
ok(/abbiamo, not siamo/.test(freddi) && !/agrees|singular/.test(freddi), 'siamo freddi: avere — and no adjective agreement for freddo, a noun here');
ok(why('Ho bisogno di un caffè.', 'mi serve un caffè') === 'RIGHT' && why('Fa bel tempo.', "c'è bel tempo") === 'RIGHT', 'other right Italian counts: mi serve, c\'è bel tempo');
ok(ev("(() => { setCardContext('mipiace'); const c = cardsForItem(MIPIACE_ITEMS[0])[0]; setCardContext('sidice'); return c.swapRule === null; })()"),
   "other sections' cards carry no swap line, so their Why is unchanged");

ok(!ev("WORD_SECTIONS.includes('sidice')"), 'like Pronomi, its phrases stay in the section — your palest and most missed are single words');
const kept = (store, key) => ev(`(() => { try { return Object.prototype.hasOwnProperty.call(JSON.parse(localStorage.getItem('${store}') || '{}'), '${key}'); } catch (e) { return false; } })()`);
ok(kept('sidice-stats-v1', 'ho-fame') && ev("syncedKeys().has('sidice-stats-v1:hist') && storageKeys().includes('sidice-assoc-v1')"), 'its progress is kept, backed up and synced');
ok(B.errors.length === 0, 'no errors along the way');
done();
