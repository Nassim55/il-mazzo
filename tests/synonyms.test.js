// Exact synonyms on the card's back (Dec 2026, Nassim chose B of the canvas "Il Mazzo — exact synonyms on the card's
// back", DYefixMUGoaw16XRxqmtCz, without its speaker): under the word's journey, after a dashed rule like the English
// one, SAME AS and a chip for each word that means exactly the same. Exact ones only: near-synonyms stay out.
const { boot, ok, done } = require('./harness');

const B = boot({ 'flipcards-subject': 'nouns' });
const { d, ev, errors, warns } = B;
const q = s => d.querySelector(s);
const play = (subj, key, typed) => {
  ev(`showSetup(); applySubject(${JSON.stringify(subj)}); clearHand(); selectedNouns = new Set([${JSON.stringify(key)}]); updateReadout();`);
  d.getElementById('start-btn').click();
  if (typed === null) d.getElementById('skip-btn').click();
  else { d.getElementById('answer').value = typed; d.getElementById('submit').click(); }
};
const same = () => [...d.querySelectorAll('#feedback .origin.journey > .origin-same .origin-same-chip')].map(c => c.textContent);

// ---- the data ----
const S = JSON.parse(ev('JSON.stringify(SYNONYMS)'));
const groups = Object.entries(S).flatMap(([kind, gs]) => gs.map(g => [kind, g]));
const exists = (kind, k) => ev(kind === 'n' ? `NOUN_ITEMS.some(x => x.noun === ${JSON.stringify(k)})`
  : kind === 'v' ? `verbData.concat(irregularVerbData).some(x => x.it === ${JSON.stringify(k)})`
  : kind === 'a' ? `adjData.some(x => x.it === ${JSON.stringify(k)})` : `AVV_BY_KEY.has(${JSON.stringify(k)})`);
ok(Object.keys(S).sort().join() === 'a,d,n,v' && groups.length >= 10, `four kinds, ${groups.length} groups`);
ok(groups.every(([, g]) => g.length >= 2 && new Set(g).size === g.length), 'each group names two words or more, none twice');
const all = groups.flatMap(([kind, g]) => g.map(k => `${kind}|${k}`));
ok(new Set(all).size === all.length, 'no word is in two groups');
const missing = groups.flatMap(([kind, g]) => g.filter(k => !exists(kind, k)).map(k => `${kind}|${k}`));
ok(missing.length === 0, `every word is in the deck${missing.length ? ` — not: ${missing.join(', ')}` : ''}`);
const noRoad = groups.flatMap(([kind, g]) => g.filter(k => ev(`!ORIGINS.${kind}.has(${JSON.stringify(k)})`)).map(k => `${kind}|${k}`));
ok(noRoad.length === 0, `every word has a journey for its row to sit under${noRoad.length ? ` — not: ${noRoad.join(', ')}` : ''}`);
const pair = (kind, a, b) => groups.some(([k, g]) => k === kind && g.includes(a) && g.includes(b));
ok(pair('v', 'sembrare', 'parere') && pair('v', 'iniziare', 'cominciare') && pair('d', 'di-solito', 'solitamente') && pair('n', 'fornaio', 'panettiere'),
   'the exact ones are there: sembrare and parere, iniziare and cominciare, di solito and solitamente, il fornaio and il panettiere');
ok(!pair('v', 'restare', 'rimanere') && !pair('n', 'denaro', 'soldi') && !pair('n', 'errore', 'sbaglio') && !pair('n', 'faccia', 'viso') && !pair('a', 'veloce', 'rapido'),
   'near-synonyms stay out (Nassim: exact ones only): restare and rimanere, denaro and soldi, errore and sbaglio, faccia and viso, veloce and rapido');
ok(!warns.length && !errors.length, 'the page starts with no warning');

// ---- on the card's back ----
play('presente', 'sembrare', null);
let row = q('#feedback .origin.journey > .origin-same');
ok(row && row === q('#feedback .origin.journey').lastElementChild, 'sembrare (a Presente card, one of its forms): a row of its own, last in the journey');
ok(row.querySelector('.origin-same-lbl')?.textContent === 'Same as' && same().join() === 'parere', `SAME AS, then parere (${same().join()})`);
ok(row.querySelector('.origin-same-chip').getAttribute('lang') === 'it' && !row.querySelector('button, .speak-btn, .origin-chip-seal'),
   'the chip is Italian, with no speaker and no seal (Nassim: no volume button)');
ok(q('#feedback .origin.journey > .origin-en') && q('#feedback .origin.journey > .origin-en').nextElementSibling === row, 'under the English relatives');

play('presente', 'parere', null);
ok(same().join() === 'sembrare', `both ways: parere shows sembrare (${same().join()})`);

play('nouns', 'fornaio', 'il fornaio');
ok(same().join() === 'il panettiere', `a noun's synonym carries its article (${same().join()})`);
play('nouns', 'entrata', null);
ok(same().join() === "l'ingresso", `l'entrata: ${same().join()}`);

play('avverbi', 'di-solito', null);
ok(same().join() === 'solitamente', `a small word: di solito, solitamente (${same().join()})`);

play('nouns', 'finestra', 'la finestra');
ok(q('#feedback .origin.journey') && !q('#feedback .origin-same'), 'a word with no exact synonym has no row');

ok(errors.length === 0, `no errors${errors.length ? `: ${errors[0]}` : ''}`);
done();
