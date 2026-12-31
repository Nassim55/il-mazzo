// Materiali (Dec 16, 2026, Nassim: the commonest materials, for everyday things, houses, clothes and toys): a noun
// topic of 51, 39 of them new — in general; wood, paper and plants; metals; stone, clay and glass; cloth and hides;
// plastics and soft things. The other 12 (il legno, la carta, il ferro…) were tagged in from older topics;
// since each noun has one (Dec 31, 2026) they are here alone, but la pelle, which is in Corpo.
const { boot, ok, done } = require('./harness');
const B = boot({ 'flipcards-subject': 'nouns' });
const { d, ev } = B;
const t = ev("NOUN_THEMES.find(t => t.key === 'materiali')");
ok(B.errors.length === 0 && B.warns.length === 0, 'loads with no errors or data warnings');
ok(t && t.label === 'Materiali' && t.en === 'Materials' && t.nouns.length === 50 && new Set(t.nouns).size === 50, `the topic: ${t.label} / ${t.en}, ${t.nouns.length} nouns`);
const items = ev("NOUN_THEMES.find(t => t.key === 'materiali').nouns.map(k => NOUN_ITEMS.find(n => n.noun === k))");
ok(items.every(n => n && n.note && /^(il |lo |la |l'|i |gli |le )/.test(n.it)), 'every one a real noun with its article and a note');
const fresh = ev("NOUN_THEMES.find(t => t.key === 'materiali').nouns.filter(k => !NOUN_THEMES.some(o => o.key !== 'materiali' && o.nouns.includes(k)))");
ok(fresh.length === 50, `none of them in another topic (${fresh.length})`);
ok(!t.nouns.includes('pelle') && ['legno', 'carta', 'ferro', 'pietra', 'cotone', 'lana', 'seta', 'gomma', 'cemento', 'mattone', 'materiale'].every(k => t.nouns.includes(k)),
   'the older ones among them: il legno, la carta, il ferro, la pietra, il cotone, la lana, la seta, la gomma, il cemento, il mattone, il materiale');
ok(fresh.every(k => ev(`ORIGINS.n.has(${JSON.stringify(k)})`)), 'each one has its origin line');
ok(fresh.every(k => ev(`IT_WEIGHTS[${JSON.stringify(k)}] > 0`)), 'each one weighs in My Italian');
const by = k => items.find(n => n.noun === k);
ok(by('oro').it === "l'oro" && by('acciaio').it === "l'acciaio" && by('argilla').it === "l'argilla" && by('vimini').it === 'i vimini' && by('peluche').it === 'il peluche',
   "articles right: l'oro, l'acciaio, l'argilla (feminine), i vimini (usually plural), il peluche");
const check = (k, q) => ev(`(() => { const c = cardsForItem(NOUN_ITEMS.find(n => n.noun === ${JSON.stringify(k)}))[0]; return checkAnswer(${JSON.stringify(q)}, c); })()`);
ok(check('acciaio', "l'acciaio").correct && check('acciaio', 'il acciaio').reason === 'wrong-article' && check('vetro', 'vetro').reason === 'missing-article',
   "l'acciaio is right, il acciaio the wrong article, vetro alone a missing one");
const en = k => ev(`NOUN_ITEMS.find(n => n.noun === ${JSON.stringify(k)}).en`);
ok(en('vetro') === 'the glass (as in a glass window)' && en('bicchiere') !== en('vetro') && en('sughero') === 'the cork (as in a cork board)' && en('tappo') === 'the cork/stopper'
   && en('cuoio') === 'the leather (as in a leather belt)' && en('plastilina') === 'the modelling clay' && en('argilla') === 'the clay',
   'prompts kept apart: glass the material and the drinking glass, cork the material and the stopper, the two leathers, the two clays');
const checkEn = (k, q) => ev(`checkEnglish(${JSON.stringify(q)}, cardsForItem(NOUN_ITEMS.find(n => n.noun === ${JSON.stringify(k)}))[0]).correct`);
ok(en('pelle') === 'the skin/leather' && checkEn('pelle', 'the skin') && checkEn('pelle', 'leather'), 'la pelle: the skin or the leather (Italian to English takes either)');
ok(checkEn('alluminio', 'aluminium') && checkEn('vetro', 'the glass') && checkEn('peluche', 'soft toy'), 'aluminium, the glass, a soft toy');
const order = ev('NOUN_FREQUENCY_ORDER');
ok(t.nouns.every(k => order.includes(k)) && order.indexOf('oro') < order.indexOf('vetro') && order.indexOf('vetro') < order.indexOf('sughero') && order.indexOf('sughero') < order.indexOf('plastilina'),
   "ranked by frequency among the others: l'oro, il vetro, il sughero, la plastilina");
const row = d.querySelector('.map-row[data-topic="materiali"]');
ok(row && /Materials · 50/.test(row.querySelector('.map-en').textContent) && row.querySelectorAll('.map-cell').length === 50, 'its row on the map');
row.querySelector('[data-map-toggle="materiali"]').click();
ok(ev('selectedNouns.size') === 50, '＋ Add puts all 50 in your deck');
ev("selectedNouns = new Set(['acciaio']); updateReadout();");
d.getElementById('start-btn').click();
d.getElementById('answer').value = "l'acciaio";
d.getElementById('submit').click();
ok(d.getElementById('feedback').className.includes('correct') && /stainless/.test(d.getElementById('feedback').textContent), "a round: the steel → l'acciaio, and the note after");
ok(B.errors.length === 0, 'no errors along the way');
done();
