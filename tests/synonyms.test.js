// Synonyms on the card's back (Dec 2026, Nassim chose B of the canvas "Il Mazzo — exact synonyms on the card's back",
// DYefixMUGoaw16XRxqmtCz, without its speaker): under the word's journey, after a dashed rule like the English one,
// SAME AS and a chip for each word that means the same in the card's sense, in the deck or not. Near-synonyms stay out.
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
const word = (kind, k) => ev(`synonymWord(${JSON.stringify(kind)}, ${JSON.stringify(k)})`);
ok(Object.keys(S).sort().join() === 'a,d,n,v' && groups.length >= 25, `four kinds, ${groups.length} groups`);
ok(groups.every(([, g]) => g.length >= 2 && new Set(g).size === g.length), 'each group names two words or more, none twice');
const all = groups.flatMap(([kind, g]) => g.map(k => `${kind}|${k}`));
ok(new Set(all).size === all.length, 'no word is in two groups');
const missing = groups.flatMap(([kind, g]) => g.filter(k => !exists(kind, k)).map(k => `${kind}|${k}`));
ok(missing.length === 0, `every group's word is in the deck${missing.length ? ` — not: ${missing.join(', ')}` : ''}`);

// the one-way words: kind|card key|word|word
const lines = ev('SYNONYMS_ELSEWHERE').trim().split('\n').map(l => l.split('|'));
const bad = lines.filter(([kind, key, ...ws]) => !S[kind] || !exists(kind, key) || !ws.length || ws.some(w => !w.trim() || w !== w.trim())
  || new Set(ws).size !== ws.length || ws.includes(word(kind, key)));
ok(lines.length >= 200 && bad.length === 0, `${lines.length} one-way lines, each a deck card and its words, none blank, twice or itself${bad.length ? ` — not: ${bad.map(l => l.join('|')).join('; ')}` : ''}`);
const keys = lines.map(([kind, key]) => `${kind}|${key}`);
ok(new Set(keys).size === keys.length, 'a card has one line');
const article = lines.filter(([kind, , ...ws]) => kind === 'n' && ws.some(w => !/^(il|lo|la|i|gli|le) \S|^l'\S/.test(w)));
ok(article.length === 0, `a noun's words carry their article${article.length ? ` — not: ${article.map(l => l.join('|')).join('; ')}` : ''}`);
const chips = new Map();
for (const [kind, g] of groups) for (const k of g) chips.set(`${kind}|${k}`, (chips.get(`${kind}|${k}`) || 0) + g.length - 1);
for (const [kind, key, ...ws] of lines) chips.set(`${kind}|${key}`, (chips.get(`${kind}|${key}`) || 0) + ws.length);
const crowded = [...chips].filter(([, n]) => n > 3);
ok(crowded.length === 0, `three chips a card at most${crowded.length ? ` — not: ${crowded.map(c => c[0]).join(', ')}` : ''}`);
ok(chips.size >= 250, `${chips.size} cards have a row`);
// a deck card's word, one way: the card it names must not name this one back (then they're a group)
const shownAs = new Map();
for (const kind of Object.keys(S)) for (const k of ev(kind === 'n' ? 'NOUN_ITEMS.map(x => x.noun)' : kind === 'v' ? 'verbData.concat(irregularVerbData).map(x => x.it)'
  : kind === 'a' ? 'adjData.map(x => x.it)' : '[...AVV_BY_KEY.keys()]')) shownAs.set(`${kind}|${word(kind, k)}`, k);
const names = (kind, a, b) => (lines.find(l => l[0] === kind && l[1] === a) || []).slice(2).includes(word(kind, b))
  || groups.some(([k, g]) => k === kind && g.includes(a) && g.includes(b));
const mutual = lines.flatMap(([kind, key, ...ws]) => ws.filter(w => shownAs.has(`${kind}|${w}`) && names(kind, shownAs.get(`${kind}|${w}`), key)).map(w => `${kind}|${key}|${w}`));
ok(mutual.length === 0, `a pair that names each other is a group, not two lines${mutual.length ? ` — not: ${mutual.join(', ')}` : ''}`);
const noRoad = [...chips.keys()].filter(c => { const [kind, k] = c.split('|'); return ev(`!ORIGINS.${kind}.has(${JSON.stringify(k)})`); });
ok(noRoad.length === 0, `every card with synonyms has a journey for its row to sit under${noRoad.length ? ` — not: ${noRoad.join(', ')}` : ''}`);

const pair = (kind, a, b) => names(kind, a, b);
const lists = (kind, key, w) => (lines.find(l => l[0] === kind && l[1] === key) || []).slice(2).includes(w);   // a word outside the deck
ok(pair('v', 'sembrare', 'parere') && pair('v', 'iniziare', 'cominciare') && pair('d', 'di-solito', 'solitamente') && pair('n', 'fornaio', 'panettiere')
   && pair('n', 'faccia', 'viso') && pair('a', 'veloce', 'rapido'),
   'the pairs are there: sembrare and parere, iniziare and cominciare, di solito and solitamente, il fornaio and il panettiere, la faccia and il viso, veloce and rapido');
ok(pair('v', 'restare', 'rimanere') && pair('v', 'rimanere', 'restare') && pair('n', 'denaro', 'soldi') && pair('n', 'soldi', 'denaro')
   && pair('n', 'errore', 'sbaglio') && pair('n', 'sbaglio', 'errore') && pair('a', 'splendido', 'magnifico') && lists('n', 'mattina', 'il mattino'),
   'the close-tos Nassim took in, his own vetoes among them: restare and rimanere, il denaro and i soldi, l\'errore and lo sbaglio, splendido and magnifico, la mattina and il mattino');
ok(!pair('a', 'grande', 'grosso') && !pair('v', 'guardare', 'osservare') && !lists('n', 'gatto', 'il micio'),
   'near-synonyms stay out: grande and grosso, guardare and osservare; and a pet name is no synonym: il gatto, il micio');
ok(!warns.length && !errors.length, 'the page starts with no warning');

// ---- on the card's back ----
play('presente', 'sembrare', null);
let row = q('#feedback .origin.journey > .origin-same');
ok(row && row === q('#feedback .origin.journey').lastElementChild, 'sembrare (a Present tense card, one of its forms): a row of its own, last in the journey');
ok(row.querySelector('.origin-same-lbl')?.textContent === 'Also' && same().join() === 'parere', `ALSO (Dec 16 2026, was Same as), then parere (${same().join()})`);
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
ok(same().join() === 'solitamente,normalmente', `a small word: di solito, solitamente, normalmente (${same().join()})`);

play('nouns', 'futuro', null);
ok(same().join() === "l'avvenire", `a word outside the deck: il futuro, l'avvenire (${same().join()})`);
play('nouns', 'padre', null);
ok(same().join() === 'il papà,il babbo', `informal and regional count: ${same().join()}`);
play('nouns', 'medico', null);
ok(same().join() === 'il dottore', `il medico is il dottore (${same().join()})…`);
play('nouns', 'dottore', null);
ok(!q('#feedback .origin-same'), '…but il dottore, the title, is not il medico: no row');
play('nouns', 'medicina', null);
ok(same().join() === 'il farmaco,il medicinale', `the deck's own first, then the rest: ${same().join()}`);

play('nouns', 'finestra', 'la finestra');
ok(q('#feedback .origin.journey') && !q('#feedback .origin-same'), 'a word with no synonym has no row');

// ---- typed for its card (Dec 31 2026: the back said Also il dono, and il dono was a miss) ----
// One with no card of its own is right. One with its own card is right too, but the card asks again for its own word,
// counting nothing. So no word of the Also row is ever a miss, in any form a card can ask for.
const every = JSON.parse(ev(`(() => {
  const out = { right: 0, again: 0, lost: [] }, secs = { n: 'nouns', v: 'presente', a: 'adjectives', d: 'avverbi' };
  for (const [kind, m] of Object.entries(SYNONYM_OF)) {
    applySubject(secs[kind]);
    for (const key of m.keys()) for (const mode of kind === 'v' ? ['infinitives', 'conjugations'] : kind === 'a' ? ['dictionary', 'forms'] : ['']) {
      if (kind === 'v') verbMode = mode; else if (kind === 'a') adjMode = mode;
      for (const card of cardsForItem(SUBJECTS[secs[kind]].items.find(n => n.noun === key))) for (const s of synonymsOf(card)) {
        const typed = kind === 'v' && card.person ? synonymVerbForms(s)[card.person] : kind === 'a' ? synonymAdjForms(s, card) : [s.word];
        if (!typed.length) out.lost.push(card.key + ' ← ' + s.word);
        for (const t of typed) {
          const j = judge(t, card, false);
          if (j.correct && (!j.also || s.key == null)) out.right++; else if (!j.correct && j.also && j.also.own && s.key != null) out.again++; else out.lost.push(card.key + ' ← ' + t);
        }
      }
    }
  }
  verbMode = 'conjugations'; adjMode = 'dictionary';
  return JSON.stringify(out);
})()`));
ok(every.lost.length === 0 && every.right > 400 && every.again > 250, `every word of every Also row, in each form its card can ask: ${every.right} right, ${every.again} asked again, none a miss${every.lost.length ? ` — not: ${every.lost.slice(0, 8).join('; ')}` : ''}`);
const forms = ev('SYNONYM_FORMS').trim().split('\n').map(l => l.split('|'));
ok(forms.every(f => f.length === 7 && f.every(x => x.trim())) && new Set(forms.map(f => f[0])).size === forms.length && !forms.some(f => exists('v', f[0])), `${forms.length} verbs with no card have their present tense, io to loro; a verb with a card has it there`);
const bareAdj = lines.filter(l => l[0] === 'a').flatMap(l => l.slice(2)).filter(a => !exists('a', a) && !/[^cgi]o$|e$/.test(a));
ok(bareAdj.length === 0, `the adjectives with no card are regular, so their forms follow from them${bareAdj.length ? ` — not: ${bareAdj.join(', ')}` : ''}`);

const answer = v => { d.getElementById('answer').value = v; d.getElementById('submit').click(); };
const start = (subj, key, before = '') => { ev(`showSetup(); applySubject(${JSON.stringify(subj)}); clearHand(); ${before} selectedNouns = new Set([${JSON.stringify(key)}]); updateReadout();`); d.getElementById('start-btn').click(); };
const fb = () => q('#feedback'), hint = () => d.getElementById('also-hint').textContent, wrote = () => (q('#feedback .fb-wrote') || { textContent: '' }).textContent;
const tally = key => ev(`JSON.stringify([stats[${JSON.stringify(key)}] || null, loadSrs(subject, direction)[${JSON.stringify(key)}] || null, score, streak, roundMissed.size])`);

start('nouns', 'regalo');
answer('il dono');
ok(fb().classList.contains('correct') && q('.fb-answer').textContent === 'il regalo' && wrote() === 'il dono is right too' && ev('score') === 1 && ev("stats.regalo.seen") === 1 && ev("stats.regalo.wrong") === 0,
   `il dono for the gift: right, counted, with the card's own word as the answer (${wrote()})`);

start('nouns', 'faccia');
let before = tally('faccia');
answer('il viso');
ok(fb().classList.contains('hidden') && hint() === 'il viso is right too. Here it’s another word: f…' && tally('faccia') === before && !ev('answered') && d.getElementById('answer').value === '' && !d.getElementById('skip-btn').hidden,
   `il viso for the face has a card of its own: right too, asked again, nothing counted (${hint()})`);
ok(q('#also-hint em').lang === 'it' && d.getElementById('also-hint').getAttribute('aria-live') === 'polite' && d.getElementById('pronoun-hint').style.display === 'none', 'its Italian marked as Italian, read out by a screen reader, in the place of + article');
answer('viso');
ok(/^il viso is right too/.test(hint()) && tally('faccia') === before, 'without its article too: nothing is counted here, and the line shows it with one');
answer('la faccia');
ok(fb().classList.contains('correct') && ev('stats.faccia.seen') === 1 && ev('stats.faccia.wrong') === 0 && !wrote(), 'then la faccia: right, once');
start('nouns', 'faccia');
ok(hint() === '' && d.getElementById('pronoun-hint').style.display === '', 'the next card starts without the line');
answer('il viso'); answer('la mano');
ok(fb().classList.contains('incorrect') && ev('stats.faccia.wrong') === 1 && ev('roundMissed.size') === 1, 'asked again and wrong: a miss, as ever');

start('nouns', 'regalo');
answer('dono');
ok(fb().classList.contains('incorrect') && /Don't forget the article/.test(fb().textContent) && wrote() === 'you wrote dono · il dono is right too', `a noun still needs its article (${wrote()})`);
answer('il dono');
ok(ev('mustRetype') && /type it as shown/.test(d.getElementById('retype-hint').textContent), 'the retype is for the word as shown: il dono won\'t do');
start('nouns', 'modo');
answer('il maniera');
ok(fb().classList.contains('incorrect') && /Wrong article/.test(fb().textContent) && !/masculine|feminine/.test(fb().textContent.split('note')[0]) && wrote() === 'you wrote il maniera · la maniera is right too' && !q('.fb-answer .lt'),
   'the wrong article for it: said, with the right one, and nothing about il modo\'s gender');

start('presente', 'aspettare', "verbMode = 'conjugations';");
ev("index = deck.findIndex(c => c.person === 'noi'); render();");
answer('noi attendiamo');
ok(fb().classList.contains('correct') && q('.fb-answer').textContent === 'aspettiamo' && wrote() === 'attendiamo is right too', 'a verb in the card\'s person: attendiamo for aspettiamo, with its pronoun or without');
start('presente', 'aspettare');
ev("index = deck.findIndex(c => c.person === 'noi'); render();");
answer('attendo');
ok(fb().classList.contains('incorrect') && !wrote().includes('right too'), 'the wrong person is still wrong: attendo for we wait');
start('presente', 'cominciare');
ev("index = deck.findIndex(c => c.person === 'io'); render();");
answer('inizio');
ok(fb().classList.contains('hidden') && hint() === 'inizio is right too. Here it’s another word: c…' && d.getElementById('pronoun-hint').textContent === 'io' && d.getElementById('pronoun-hint').style.display !== 'none', `inizio for comincio: asked again, the person still there (${hint()})`);
start('presente', 'aspettare', 'window.MAZZO_INFINITIVE_FIRST = true; gatedVerb = null;');
answer('attendere');
ok(ev('!!verbGate') && !ev('answered') && /^attendere is right too/.test(hint()), 'the infinitive first: another verb for it is asked again, since the forms to come are this one\'s');
answer('aspettare'); d.getElementById('submit').click();
answer(ev('synonymVerbForms({ word: "attendere", key: null })[deck[index].person][0]'));
ok(!ev('answered') && /is right too/.test(hint()), '…and so are its forms, with aspettare written above them');
ev('window.MAZZO_INFINITIVE_FIRST = false; verbGate = null; gatedVerb = null;');
start('presente', 'sembrare', "verbMode = 'infinitives';");
answer('parere');
ok(ev("synonymEnglish('v', 'sembrare') === synonymEnglish('v', 'parere')") && hint() === 'parere is right too. Here it’s another word: s…', 'two cards that both ask to seem: the letter says which this one is');
ev("verbMode = 'conjugations';");

start('adjectives', 'malato', "adjMode = 'dictionary';");
answer('ammalata');
ok(fb().classList.contains('correct') && q('.fb-answer').textContent === 'malato' && wrote() === 'ammalata is right too', 'an adjective, masculine or feminine as its own card takes it');
start('adjectives', 'malato', "adjMode = 'forms';");
ev("index = deck.findIndex(c => c.key === 'malato|mpl'); render();");
answer('ammalata');
ok(fb().classList.contains('incorrect'), 'the wrong gender and number is still wrong: ammalata where the plural is asked');
start('adjectives', 'veloce', "adjMode = 'forms';");
ev("index = deck.findIndex(c => c.key === 'veloce|pl'); render();");
answer('rapide');
ok(hint() === 'rapide is right too. Here it’s another word: v…' && d.getElementById('pronoun-hint').textContent === 'plural' && d.getElementById('pronoun-hint').style.display !== 'none', 'rapide for veloci: asked again, still saying plural');
ev("adjMode = 'dictionary';");
start('avverbi', 'spesso');
answer('sovente');
ok(fb().classList.contains('correct') && q('.fb-answer').textContent === 'spesso' && wrote() === 'sovente is right too', 'a small word: sovente for spesso');

start('nouns', 'regalo'); ev("setDirection('listen')");
answer('il dono');
ok(fb().classList.contains('incorrect') && !/is right too/.test(wrote()), 'heard, only what was said is right: il dono isn\'t il regalo');
ev("setDirection('en-it')");
ok(ev("sceneCheck('la scodella', { noun: 'ciotola' }).kind") === 'alt' && ev("sceneCheck('scodella', { noun: 'ciotola' }).reason") === 'missing' && ev("sceneCheck('attendere', { verb: 'aspettare' }).reason") === 'other',
   'and in Scenes: la scodella names the bowl, and another verb that fits is never a miss');

// ---- each chip's English, in the gloss slip (Nassim: hover a synonym for its translation) ----
const en = () => [...d.querySelectorAll('#feedback .origin-same-chip')].map(c => c.dataset.gloss === 'own' ? c.dataset.glossEn : '?');
play('presente', 'sembrare', null);
ok(en().join() === ev("synonymEnglish('v', 'parere')") && en()[0], `a deck card's word: its card's English (parere: ${en()})`);
play('nouns', 'medico', null);
ok(en().join() === ev("synonymEnglish('n', 'dottore')"), `one way, still its own card's English (il dottore: ${en()})`);
play('nouns', 'futuro', null);
ok(en().join() === 'the future', `a word outside the deck means what this card means (l'avvenire: ${en()})`);
const bare = ev(`[...Object.entries(SYNONYM_OF)].flatMap(([kind, m]) => [...m.keys()].flatMap(key => synonymsOf({ subject: { n: 'nouns', v: 'presente', a: 'adjectives', d: 'avverbi' }[kind], noun: key })
  .filter(x => !x.en).map(x => kind + '|' + key + '|' + x.word)))`);
ok(bare.length === 0, `every chip has its English${bare.length ? ` — not: ${bare.join(', ')}` : ''}`);
const pointer = (el, type) => {   // jsdom has no PointerEvent: a plain event with its fields
  const e = new B.w.Event(type, { bubbles: true, cancelable: true });
  for (const [k, v] of Object.entries({ pointerType: 'mouse', pointerId: 1, clientX: 10, clientY: 10, relatedTarget: null })) Object.defineProperty(e, k, { value: v });
  el.dispatchEvent(e);
};
(async () => {
  await new Promise(r => setTimeout(r, 150));   // the plays above leave their route changes to settle
  play('nouns', 'futuro', null);
  const chip = q('#feedback .origin-same-chip');
  pointer(chip, 'pointerover');
  for (let i = 0; i < 60 && !(q('#gloss-slip') && !q('#gloss-slip').hidden); i++) await new Promise(r => setTimeout(r, 25));
  const slip = q('#gloss-slip');
  ok(slip && !slip.hidden && slip.querySelector('.gloss-label').textContent === 'l’avvenire' && slip.querySelector('.gloss-label').lang === 'it' && slip.querySelector('.gloss-other').textContent === 'the future' && !slip.querySelector('.gloss-other').lang && !slip.querySelector('.gloss-does'),
     `hovered: a slip with the word and its English (${slip && slip.textContent})`);
  pointer(q('#feedback'), 'pointerover');
  ok(slip.hidden, 'moving off: it goes');
  ok(errors.length === 0, `no errors${errors.length ? `: ${errors[0]}` : ''}`);
  done();
})();
