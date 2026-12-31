// Each noun in one topic (Dec 31, 2026, Nassim: "a noun only belongs to one topic … the topic that best suits that
// noun even if it might apply to other topics too"): 497 of them were in two to four. The meaning of the card's English
// decides; the jobs keep together in Professioni and Chi ci lavora; Arabo, the words from Arabic, went with it.
const { boot, ok, done } = require('./harness');
let B = boot({ 'flipcards-subject': 'nouns' });
let { d, ev } = B;
ok(B.errors.length === 0 && B.warns.length === 0, 'loads with no errors or data warnings');
const themes = JSON.parse(ev('JSON.stringify(NOUN_THEMES.map(t => ({ key: t.key, nouns: t.nouns })))'));
const homes = new Map();
themes.forEach(t => t.nouns.forEach(k => homes.set(k, [...(homes.get(k) || []), t.key])));
const twice = [...homes].filter(([, ts]) => ts.length > 1).map(([k, ts]) => `${k} (${ts.join(', ')})`);
ok(twice.length === 0, `no noun is in two topics${twice.length ? ': ' + twice.join('; ') : ''}`);
ok(homes.size === ev('NOUN_ITEMS.length') && themes.reduce((n, t) => n + t.nouns.length, 0) === ev('NOUN_ITEMS.length'), `every noun is in one: the topics add up to the deck (${homes.size})`);
ok(themes.length === 40 && !themes.some(t => t.key === 'arabo') && themes.every(t => t.nouns.length >= 13), 'forty topics, none left with a handful of words; Arabo is gone');

// ---- Where the shared ones went ----
const at = (topic, ...words) => words.every(k => homes.get(k).join() === topic);
ok(at('cibo', 'limone', 'latte', 'banana', 'aceto', 'zafferano') && at('negozio', 'prezzo', 'scontrino', 'carrello'), 'food is in Cibo, not Negozio, which keeps the shopping');
ok(at('professioni', 'medico', 'insegnante', 'pompiere', 'infermiere', 'infermiera') && at('chi-ci-lavora', 'cuoco', 'muratore', 'fornaio'), 'a job is with the jobs, wherever it is done');
ok(at('eria', 'panetteria', 'pasticceria', 'pizzeria') && at('strada-auto', 'galleria') && at('tecnologia', 'batteria'), 'the shops in -eria are together; the tunnel and the battery go by what they mean');
ok(at('trasporti', 'treno', 'macchina', 'tram', 'metropolitana') && at('tempo', 'primavera', 'inizio', 'fine') && at('materiali', 'legno', 'carta', 'lana') && at('cucina-tavola', 'forno', 'forchetta', 'microonde'),
   'the vehicles, the seasons, the materials and the kitchen things, each together');

// ---- A hand kept before: every word still in it, its topics those that remain ----
const old = ['prezzo', 'cassa', 'limone', 'latte', 'zero', 'algebra'];
B = boot({ 'flipcards-subject': 'nouns', 'mazzo-hand-v1': JSON.stringify({ sections: { nouns: { w: old, t: ['arabo', 'negozio'] } }, seq: ['nouns:arabo', 'nouns:negozio'] }) });
({ d, ev } = B);
ok(B.errors.length === 0 && ev('[...selectedNouns].sort().join()') === [...old].sort().join(), 'a hand kept with Arabo and the old Negozio in it keeps every word');
ok(ev('syncDeckTopics().join()') === 'negozio' && !/arabo/.test(ev('handSeq.join()')), 'Negozio is still one of its topics, Arabo no longer');

// ---- An old link to Arabo opens the section ----
B = boot({ 'flipcards-subject': 'nouns' });
ok(B.ev("JSON.stringify(parseRoute('#/sostantivi/arabo'))") === JSON.stringify({ s: 'nouns', item: null, page: null }), 'an old link to Arabo opens Nouns');

// ---- Taking a topic out takes all its words, none kept by another ----
B.ev("topicsIn(['cibo', 'negozio']); topicsOut(['negozio']);");
ok(B.ev('selectedNouns.size') === themes.find(t => t.key === 'cibo').nouns.length, 'add Cibo and Negozio, take Negozio out: Cibo is left, whole');
ok(B.errors.length === 0, 'no errors along the way');
done();
