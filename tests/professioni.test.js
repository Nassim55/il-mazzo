// Professioni (Dec 2, 2026): the 50 commonest jobs by wordfreq, 31 of them new — health, law and money, school and
// science, the office, the technical jobs, the arts, words, sport, uniforms, land and sea. The shops and trades stay
// in Chi ci lavora, so the two topics don't share a noun. 52 since each noun
// has one topic (Dec 31, 2026): l'infermiera came from Salute, il geometra from Lavoro, and the 19 it shared stay here.
const { boot, ok, done } = require('./harness');
const B = boot({ 'flipcards-subject': 'nouns' });
const { d, ev } = B;
const t = ev("NOUN_THEMES.find(t => t.key === 'professioni')");
ok(B.errors.length === 0 && B.warns.length === 0, 'loads with no errors or data warnings');
ok(t && t.label === 'Professioni' && t.en === 'Professions' && t.nouns.length === 52 && new Set(t.nouns).size === 52, `the topic: ${t.label} / ${t.en}, ${t.nouns.length} nouns`);
const items = ev("NOUN_THEMES.find(t => t.key === 'professioni').nouns.map(k => NOUN_ITEMS.find(n => n.noun === k))");
ok(items.every(n => n && n.note && /^(il |lo |la |l')/.test(n.it)), 'every one a real noun with its article and a note');
ok(ev("NOUN_THEMES.find(t => t.key === 'professioni').nouns.filter(k => !NOUN_THEMES.some(o => o.key !== 'professioni' && o.nouns.includes(k))).length") === 52 && ['medico', 'avvocato', 'insegnante', 'infermiera', 'geometra'].every(k => t.nouns.includes(k)),
   'none of them in another topic: il medico, l\'avvocato and l\'insegnante are here alone');
ok(!t.nouns.some(k => ev(`NOUN_THEMES.find(t => t.key === 'chi-ci-lavora').nouns.includes(${JSON.stringify(k)})`)), 'nothing shared with Chi ci lavora: the shops and trades stay there');
const by = k => items.find(n => n.noun === k);
ok(by('scienziato').it === 'lo scienziato' && by('psicologo').it === 'lo psicologo' && by('psichiatra').it === 'lo psichiatra' && by('ingegnere').it === "l'ingegnere" && by('interprete').it === "l'interprete",
   'articles right: lo scienziato, lo psicologo, lo psichiatra (lo before s + consonant and ps), l\'ingegnere, l\'interprete');
ok(ev("checkAnswer('il psicologo', { italian: 'lo psicologo', noun: 'psicologo' }).reason") === 'wrong-article', 'il psicologo is the wrong article');
ok(by('regista').en === 'the director (as in a film director)' && ev("NOUN_ITEMS.find(n => n.noun === 'direttore').en") === 'the director/manager' && by('pittore').en === 'the painter (as in an artist)',
   'prompts kept apart: il regista directs a film, il direttore a company; il pittore paints pictures, not walls');
ok(/redattore/.test(by('editore').note) && /traduttore, traditore/.test(by('traduttore').note) && /tax/.test(by('commercialista').note),
   'the notes flag the false friends and the sayings: l\'editore is the publisher, traduttore traditore, il commercialista does your taxes');
const order = ev('NOUN_FREQUENCY_ORDER');
ok(order.indexOf('giudice') < order.indexOf('ingegnere') && order.indexOf('ingegnere') < order.indexOf('farmacista') && t.nouns.every(k => order.includes(k)),
   'ranked by frequency among the others: il giudice before l\'ingegnere before il farmacista');
ok(ev("NOUN_THEMES.find(t => t.key === 'professioni').nouns.filter(k => !NOUN_THEMES.some(o => o.key !== 'professioni' && o.nouns.includes(k))).every(k => IT_WEIGHTS[k] > 0)"), 'each one weighs in My Italian');
ok(ev("sentenceSegments('Sono ingegnere.').find(s => s.text === 'ingegnere').ref") === 'nouns:ingegnere', 'Sono ingegnere now finds its card');
const row = d.querySelector('.map-row[data-topic="professioni"]');
ok(row && /Professions · 52/.test(row.querySelector('.map-en').textContent) && row.querySelectorAll('.map-cell').length === 52, 'its row on the map');
row.querySelector('[data-map-toggle="professioni"]').click();
ok(ev('selectedNouns.size') === 52, '＋ Add puts all 52 in your deck');
ev("selectedNouns = new Set(['ingegnere']); updateReadout();");
d.getElementById('start-btn').click();
d.getElementById('answer').value = "l'ingegnere";
d.getElementById('submit').click();
ok(d.getElementById('feedback').className.includes('correct') && /Ingenium meant talent/.test(d.getElementById('feedback').textContent), "a round: the engineer → l'ingegnere, and the note after");
ok(B.errors.length === 0, 'no errors along the way');
done();
