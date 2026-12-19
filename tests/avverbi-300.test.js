// Avverbi e congiunzioni to 300 (Nov 30, 2026): 188 more, chosen and ranked as the first 112 were (wordfreq × the
// treebanks' adverb/conjunction share), each placed where it earns its rank; the first 112 keep their order.
const { boot, ok, done } = require('./harness');
const B = boot({ 'flipcards-subject': 'avverbi' });
const { ev } = B;
ok(B.errors.length === 0 && B.warns.length === 0, 'loads cleanly — every word ranked and in a topic, no English prompt or Italian word twice');

const FIRST = ['sempre', 'mai', 'già', 'ancora', 'spesso', 'presto', 'tardi', 'subito', 'adesso', 'poi'];
const NEW = ['fino', 'sia', 'ecco', 'fa', 'pure', 'oltre', 'avanti', 'veramente', 'ovviamente', 'attualmente', 'eventualmente', 'appunto-avv', 'via-avv', 'd-altronde', 'stanotte', 'accuratamente'];
const order = ev('AVV_ORDER');
ok(ev('AVV_DATA.length') === 303 && order.length === 303 && new Set(order).size === 303 && NEW.every(k => order.includes(k)), '303 words (Dec 2026: chi, che cosa, quale), every one ranked once');
const old = order.filter(k => ev(`AVV_DATA.findIndex(p => p.key === ${JSON.stringify(k)})`) < 112);
ok(old.length === 112 && old.slice(0, 4).join() === 'e,non,che-cong,ma' && old[111] === 'forte-avv' && FIRST.every(k => old.includes(k)),
   'the first 112 keep their order among themselves (e, non, che, ma… forte last)');
ok(order.indexOf('fino') === 37 &&   // 35 until chi and che cosa (Dec 2026) took their places above it
   order.indexOf('fino') < order.indexOf('ovviamente') && order.indexOf('ovviamente') < order.indexOf('accuratamente'),
   `the new ones sit where their frequency puts them (fino ${order.indexOf('fino') + 1}, ovviamente ${order.indexOf('ovviamente') + 1}, accuratamente ${order.indexOf('accuratamente') + 1})`);
ok(ev("SUBJECTS.avverbi.themes.map(t => t.label).join()") === '1–50,51–100,101–150,151–200,201–250,251–303', 'six bands: five of 50, and the last 53 (a tail of three joins the band before)');

// Answers
const chk = (k, guess, itToEn = false) => B.w.eval(`checkPhraseAnswer(${JSON.stringify(guess)}, cardsForItem(AVV_ITEMS.find(n => n.noun === ${JSON.stringify(k)}))[0], ${itToEn}).correct`);
ok(chk('sebbene', 'benché') && chk('ovvero', 'ossia') && chk('fino', 'sino') && chk('altrimenti', 'sennò') && chk('gratis', 'gratuitamente'),
   'exact twins are other right Italian, not cards of their own: benché, ossia, sino, sennò, gratuitamente');
ok(chk('d-altronde', "d'altronde") && chk('d-altronde', 'daltronde') && chk('vabbè', 'vabbe') && chk('poiché', 'poiche'), "apostrophes and accents don't count: d'altronde, vabbè, poiché");
ok(chk('fa', 'ago', true) && chk('eventualmente', 'if need be', true) && !chk('eventualmente', 'eventually', true) && chk('attualmente', 'currently', true) && !chk('attualmente', 'actually', true),
   'Italian → English: fa is ago; the false friends aren\'t what they look like — eventualmente is not eventually, attualmente not actually');
ok(!chk('immediatamente', 'subito') && !chk('veramente', 'davvero'), 'near-twins are still different cards: subito for immediatamente is wrong');

// Keys: a word another section also has, with another meaning, keeps a schedule of its own
ok(ev("NOUN_ITEMS.some(n => n.noun === 'via') && NOUN_ITEMS.some(n => n.noun === 'appunto')") && ev("AVV_BY_KEY.get('via-avv').it") === 'via' && ev("AVV_BY_KEY.get('appunto-avv').it") === 'appunto',
   'via (away) and appunto (exactly) are via-avv and appunto-avv — not the street or the note');

// Near-twins side by side, the new ones too
ok(ev("AVV_TWIN_OF.get('immediatamente') === AVV_TWIN_OF.get('subito') && AVV_TWIN_OF.get('sebbene') === AVV_TWIN_OF.get('nonostante') && AVV_TWIN_OF.get('stanotte') === AVV_TWIN_OF.get('stasera') && AVV_TWIN_OF.get('veramente') === AVV_TWIN_OF.get('davvero')")
   && ev('AVV_TWINS.every(g => g.length >= 2 && g.length <= 5)'),
   'near-twins grouped: subito/immediatamente, nonostante/sebbene, stasera/stanotte, davvero/veramente (groups of 2–5)');

// Notes and examples
const note = k => ev(`AVV_BY_KEY.get(${JSON.stringify(k)}).note`);
ok(/false friend/i.test(note('attualmente')) && /false friend/i.test(note('eventualmente')) && /false friend/i.test(note('definitivamente')) && /false friend/i.test(note('possibilmente')),
   'the false friends say so: attualmente, eventualmente, definitivamente, possibilmente');
ok(ev("AVV_DATA.slice(112).every(p => p.note && p.note.length > 20 && !/\"/.test(p.note))"), 'every new word has a note');
ok(ev("AVV_ITEMS.find(n => n.noun === 'fa').example[0]") === 'È una foto di dieci anni fa.', 'and an example: È una foto di dieci anni fa');

// Il mio italiano: each counts by its frequency; sia and fa stay with essere and fare
// the question words added Dec 2026 (chi, che cosa, quale), like dove and quando, are function words: no weight
ok(ev("AVV_DATA.slice(112).filter(p => !['sia', 'fa', 'chi', 'che-cosa', 'quale'].includes(p.key)).every(p => IT_WEIGHTS[p.key] > 0)") && ev("IT_WEIGHTS.sia === undefined && IT_WEIGHTS.fa === undefined"),
   'each new word weighs in for everyday Italian, except sia and fa (mostly essere and fare)');
ok(ev("IT_WEIGHTS['via-avv']") === ev("IT_WEIGHTS.via") && ev("IT_WEIGHTS['appunto-avv']") === ev("IT_WEIGHTS.appunto"), 'a form two words share is split between them: via, appunto');
ok(B.errors.length === 0, 'no errors');
done();
