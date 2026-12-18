// English hints (Dec 2026, Nassim: poi's "then (next)" read as a second answer). A bracket that says which sense is meant
// reads (as in …) — or (literally …), (not …) — and is drawn under its own meaning in small plain type (style C, under each
// meaning, on the canvas Il Mazzo — bracket hints). Other brackets stay as they were: words you may type, (to), (behind);
// the form to give, (f), (tu). Checking ignores a hint.
const { boot, ok, done } = require('./harness');

// ---- The data: every hint ends its meaning ----
let B = boot({});
const all = B.ev(`(() => { const out = [];
  for (const [s, S] of Object.entries(SUBJECTS)) for (const it of S.items || []) for (const c of cardsForItem(it, s) || [])
    if (typeof c.english === 'string') out.push([s, c.english]);
  return out; })()`);
const hinted = all.filter(([, e]) => /\((?:as in|literally|not) /.test(e));
const misplaced = hinted.filter(([, e]) => !e.split(/ \/ | · /).every(m => !/\((?:as in|literally|not) /.test(m) || /\((?:as in|literally|not) [^)]*\)$/.test(m)));
ok(hinted.length > 180 && misplaced.length === 0, `${hinted.length} cards carry a hint, each at the end of its own meaning${misplaced.length ? ' — not: ' + misplaced.slice(0, 5).map(x => x[1]).join(' | ') : ''}`);
const en = (list, k) => B.ev(`${list}.find(n => n.noun === ${JSON.stringify(k)}).en`);
ok(en('AVV_ITEMS', 'poi') === 'then (as in afterwards)' && en('NOUN_ITEMS', 'bivio') === 'the fork (as in a fork in the road)' && en('ADJ_ITEMS', 'corrente') === 'running (as in running water) · current (as in current account)',
   'reworded: then (as in afterwards); the fork (as in a fork in the road); running (as in running water) · current (as in current account)');
ok(en('NOUN_ITEMS', 'sacchetto') === 'the (plastic) bag' && en('NOUN_ITEMS', 'amica') === 'the friend (f)' && en('AVV_ITEMS', 'difficilmente') === 'unlikely (to)',
   'left as they were: the (plastic) bag, the friend (f), unlikely (to)');

// ---- The markup: under its meaning, the English's text unchanged ----
const parts = html => { const box = B.d.createElement('div'); box.innerHTML = html; return box; };
const one = parts(B.ev("enHintHTML('then (as in afterwards)')"));
ok(one.textContent === 'then (as in afterwards)' && one.querySelectorAll('.en-m').length === 1 && one.querySelector('.en-hint').textContent.trim() === '(as in afterwards)',
   'one meaning: the word, its hint beneath; the text reads as the English did (brackets hidden, there for screen readers)');
const two = parts(B.ev("enHintHTML('running (as in running water) · current (as in current account)')"));
ok([...two.querySelectorAll('.en-m')].map(m => m.firstChild.textContent + '|' + (m.querySelector('.en-hint')?.textContent.trim() || '')).join() === 'running|(as in running water),current|(as in current account)' && two.querySelector('.en-sep').textContent === ' · ',
   'several meanings: each hint under its own word, the separator between');
const half = parts(B.ev("enHintHTML('to pass / to spend (as in spend time)')"));
ok([...half.querySelectorAll('.en-m')].map(m => !!m.querySelector('.en-hint')).join() === 'false,true', 'a hint on one meaning only sits under that one');
ok(B.ev("enHintHTML('to try (to)')") === null && B.ev("enHintHTML('the friend (f)')") === null, 'no hint, no change: (to) and (f) stay in the line');

// ---- On the card: the prompt, and the answer after a miss ----
B = boot({ 'flipcards-subject': 'avverbi' });
B.ev("selectedNouns = new Set(['poi', 'fino']); updateReadout();");
B.d.getElementById('start-btn').click();
B.ev("index = deck.findIndex(c => c.noun === 'poi'); render();");
let prompt = B.d.getElementById('prompt');
ok(prompt.querySelector('.en-split .en-m .en-hint') && prompt.textContent === 'then (as in afterwards)', 'English → Italian: then, with as in afterwards beneath it');
B.ev("index = deck.findIndex(c => c.noun === 'fino'); render();");
ok([...prompt.querySelectorAll('.en-m')].map(m => m.firstChild.textContent).join('|') === 'until|up to|as far as' && prompt.querySelectorAll('.en-hint').length === 1,
   'until / up to / as far as: three meanings side by side, the hint under until');
B.d.querySelector('.direction-toggle [data-dir="it-en"]').click();
const answer = g => { B.ev("index = deck.findIndex(c => c.noun === 'poi'); render();"); B.d.getElementById('answer').value = g; B.d.getElementById('submit').click(); return B.d.getElementById('feedback'); };
let fb = answer('next');
const ans = fb.querySelector('.fb-answer');
ok(/incorrect/.test(fb.className) && ans.querySelector('.en-hint') && ans.textContent === 'then (as in afterwards)' && !ans.classList.contains('fb-long'),
   'Italian → English, a miss: the answer is then, the hint beneath, and it keeps the big size (the hint doesn\'t count as length)');
const right = g => B.ev(`checkPhraseAnswer(${JSON.stringify(g)}, cardsForItem(AVV_ITEMS.find(n => n.noun === 'poi'))[0], true).correct`);
ok(right('then') && right('afterwards') && !right('next'), 'then is right, so is afterwards: the hint is never typed');
ok(B.errors.length === 0 && B.warns.length === 0, 'no errors or warnings');
done();
