// In città (Dec 8, 2026, Nassim: things he sees every day but can't name): a noun topic for around town, 55 nouns, 49
// of them new — the street, what stands on it, buildings and doors, landmarks, getting about, around town. Chosen by
// wordfreq among street and town words the deck lacked, with a few everyday ones that rank lower (il lampione,
// il citofono, il cassonetto) kept over commoner words that aren't seen in the street (il carcere, la cappella).
const { boot, ok, done } = require('./harness');
const B = boot({ 'flipcards-subject': 'nouns' });
const { d, ev } = B;
const t = ev("NOUN_THEMES.find(t => t.key === 'in-citta')");
ok(B.errors.length === 0 && B.warns.length === 0, 'loads with no errors or data warnings');
ok(t && t.label === 'In città' && t.en === 'Around town' && t.nouns.length === 52 && new Set(t.nouns).size === 52, `the topic: ${t.label} / ${t.en}, ${t.nouns.length} nouns`);
const items = ev("NOUN_THEMES.find(t => t.key === 'in-citta').nouns.map(k => NOUN_ITEMS.find(n => n.noun === k))");
ok(items.every(n => n && n.note && /^(il |lo |la |l')/.test(n.it)), 'every one a real noun with its article and a note');
const fresh = ev("NOUN_THEMES.find(t => t.key === 'in-citta').nouns.filter(k => !NOUN_THEMES.some(o => o.key !== 'in-citta' && o.nouns.includes(k)))");
// One topic a noun (Dec 31, 2026): the tram and its kind went to Trasporti, il semaforo to Strada e auto; via and il ponte came
ok(fresh.length === 52 && ['piazza', 'campanile', 'via', 'ponte'].every(k => fresh.includes(k)) && !t.nouns.includes('tram') && !t.nouns.includes('semaforo'), `none of them in another topic (${fresh.length})`);
ok(fresh.every(k => ev(`ORIGINS.n.has(${JSON.stringify(k)})`)), 'each one has its origin line');
const by = k => ev(`NOUN_ITEMS.find(n => n.noun === ${JSON.stringify(k)})`);
ok(by('arco').it === "l'arco" && by('asilo').it === "l'asilo" && by('officina').it === "l'officina" && by('insegna').it === "l'insegna" && by('torre').it === 'la torre',
   "articles right: l'arco, l'asilo, l'officina, l'insegna, and la torre (feminine in -e)");
const check = (k, q) => ev(`(() => { const c = cardsForItem(NOUN_ITEMS.find(n => n.noun === ${JSON.stringify(k)}))[0]; return checkAnswer(${JSON.stringify(q)}, c); })()`);
ok(check('duomo', 'il duomo').correct && check('duomo', 'la cattedrale').correct && check('metropolitana', 'la metro').correct && check('metropolitana', 'la metropolitana').correct,
   'the cathedral: il duomo or la cattedrale; the underground: la metropolitana or la metro');
ok(check('torre', 'il torre').reason === 'wrong-article' && !check('metropolitana', 'il metro').correct, 'il torre is the wrong article; il metro is the metre, not the underground');
ok(ev("checkEnglish('the facade', cardsForItem(NOUN_ITEMS.find(n => n.noun === 'facciata'))[0]).correct") === true
   && ev("checkEnglish('the front', cardsForItem(NOUN_ITEMS.find(n => n.noun === 'facciata'))[0]).correct") === true, 'la facciata: the façade, typed with or without its ç, or the front');
ok(by('insegna').en === 'the shop sign' && ev("NOUN_ITEMS.find(n => n.noun === 'cartello').en") === 'the sign'
   && by('campana').en === 'the bell' && ev("NOUN_ITEMS.find(n => n.noun === 'campanello').en") === 'the doorbell'
   && by('buca').en === 'the pothole' && ev("NOUN_ITEMS.find(n => n.noun === 'buco').en") === 'the hole',
   'prompts kept apart: the shop sign and the sign, the bell and the doorbell, the pothole and the hole');
const seg = s => ev(`sentenceSegments(${JSON.stringify(s)}).map(x => x.ref).join(' ')`);
ok(/nouns:insegna/.test(seg("Vedo l'insegna.")) && /verbs:insegnare/.test(seg('Lui insegna.')), "l'insegna reads as the noun, lui insegna still as the verb");
const order = ev('NOUN_FREQUENCY_ORDER');
ok(order.indexOf('villa') < order.indexOf('fontana') && order.indexOf('fontana') < order.indexOf('citofono') && t.nouns.every(k => order.includes(k)),
   'ranked by frequency among the others: la villa before la fontana before il citofono');
ok(fresh.every(k => ev(`IT_WEIGHTS[${JSON.stringify(k)}] > 0`)), 'each one weighs in My Italian');
const row = d.querySelector('.map-row[data-topic="in-citta"]');
ok(row && /Around town · 52/.test(row.querySelector('.map-en').textContent) && row.querySelectorAll('.map-cell').length === 52, 'its row on the map');
row.querySelector('[data-map-toggle="in-citta"]').click();
ok(ev('selectedNouns.size') === 52, '＋ Add puts all 52 in your deck');
ev("selectedNouns = new Set(['torre']); updateReadout();");
d.getElementById('start-btn').click();
d.getElementById('answer').value = 'la torre';
d.getElementById('submit').click();
ok(d.getElementById('feedback').className.includes('correct') && /rook/.test(d.getElementById('feedback').textContent), 'a round: the tower → la torre, and the note after');
ok(B.errors.length === 0, 'no errors along the way');
done();
