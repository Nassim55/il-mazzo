// Everyday nouns the deck lacked (Dec 16, 2026, Nassim: "are there any nouns il-mazzo is really missing?"): 53 of
// them, each in the topic it belongs to — the twelve months (Tempo), la mamma and il papà, meals and the kitchen, the
// home, small animals, work and money, God, the internet, three parts of the body. Months, Dio and internet go
// without an article, as Italian uses them; the months take one too (il gennaio scorso).
const { boot, ok, done } = require('./harness');
const B = boot({ 'flipcards-subject': 'nouns' });
const { ev } = B;
ok(B.errors.length === 0 && B.warns.length === 0, 'loads with no errors or data warnings');
const MONTHS = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
const NEW = [...MONTHS, 'mamma', 'papà', 'parente', 'signorina', 'neonato', 'cognome', 'pasto', 'sapore', 'sugo', 'zuppa', 'minestra', 'antipasto',
  'contorno', 'menù', 'bevanda', 'cucchiaino', 'soggiorno', 'terrazzo', 'riscaldamento', 'televisore', 'forbici', 'pettine', 'martello', 'chiodo',
  'oggetto', 'zanzara', 'formica', 'piccione', 'gallo', 'capra', 'rana', 'ferie', 'sciopero', 'costo', 'fatica', 'torto', 'dio', 'internet',
  'pollice', 'nervo', 'ciglio'];
ok(NEW.length === 53 && new Set(NEW).size === 53, 'fifty-three of them');
const info = JSON.parse(ev(`JSON.stringify(${JSON.stringify(NEW)}.map(k => { const n = NOUN_ITEMS.find(x => x.noun === k); return n && { k, note: !!n.note, origin: ORIGINS.n.has(k), weight: IT_WEIGHTS[k] > 0, topics: NOUN_THEMES.filter(t => t.nouns.includes(k)).map(t => t.key), rank: NOUN_FREQUENCY_ORDER.indexOf(k) }; }))`));
ok(info.every(n => n && n.note && n.origin && n.weight), 'each in the deck, with a note, an origin line and a weight');
ok(info.every(n => n.topics.length === 1), 'each in one topic');
ok(info.every(n => n.rank >= 100), 'ranked by frequency, the first 100 left as they were');
const topicOf = k => info.find(n => n.k === k).topics[0];
ok(MONTHS.every(k => topicOf(k) === 'tempo') && ['mamma', 'papà', 'neonato'].every(k => topicOf(k) === 'persone') && topicOf('pasto') === 'cibo' && topicOf('zanzara') === 'animali'
   && topicOf('ciglio') === 'corpo' && topicOf('sciopero') === 'lavoro' && topicOf('internet') === 'tecnologia', 'topics: the months in Tempo, la mamma in Persone, il pasto in Cibo…');
const check = (k, q) => ev(`(() => { const c = cardsForItem(NOUN_ITEMS.find(n => n.noun === ${JSON.stringify(k)}))[0]; return checkAnswer(${JSON.stringify(q)}, c); })()`);
ok(check('gennaio', 'gennaio').correct && check('gennaio', 'il gennaio').correct && check('gennaio', 'la gennaio').reason === 'wrong-article' && ev("NOUN_ITEMS.find(n => n.noun === 'gennaio').en") === 'January',
   'January: gennaio, with or without il; la gennaio is the wrong article');
ok(check('dio', 'Dio').correct && check('dio', 'il dio').reason === 'wrong-article' && check('internet', 'internet').correct, 'God is Dio, no article; the internet is internet');
ok(check('forbici', 'le forbici').correct && check('forbici', 'la forbici').reason === 'wrong-article' && check('ferie', 'le ferie').correct, 'always plural: le forbici, le ferie');
ok(check('salotto', 'il soggiorno').correct && check('salotto', 'il salotto').correct && check('terrazzo', 'la terrazza').correct, 'the living room: il salotto or il soggiorno; the terrace: il terrazzo or la terrazza');
const checkEn = (k, q) => ev(`checkEnglish(${JSON.stringify(q)}, cardsForItem(NOUN_ITEMS.find(n => n.noun === ${JSON.stringify(k)}))[0]).correct`);
ok(checkEn('soggiorno', 'the living room') && checkEn('soggiorno', 'a stay') && checkEn('gallo', 'rooster') && checkEn('gallo', 'the cockerel') && checkEn('ferie', 'the holidays'),
   'il soggiorno: the living room or a stay; il gallo: the cockerel or the rooster; le ferie: the holidays');
const seg = s => ev(`sentenceSegments(${JSON.stringify(s)}).map(x => x.ref).join(' ')`);
ok(/nouns:costo/.test(seg('Il costo.')) && /verbs:costare/.test(seg('Io costo.')), 'il costo reads as the noun, io costo still as costare');
ok(/nouns:torto/.test(seg('Lui ha torto.')) && /nouns:gennaio/.test(seg('a gennaio')) && /nouns:cognome/.test(seg('Come ti chiami di cognome?')), 'sentences now find torto, gennaio and cognome in the deck');
const rank = k => info.find(n => n.k === k).rank;
ok(rank('mamma') < rank('papà') && rank('oggetto') < rank('forbici') && rank('settembre') < rank('gennaio'), 'ranked among the others: la mamma before il papà, settembre before gennaio');
ok(B.errors.length === 0, 'no errors along the way');
done();
