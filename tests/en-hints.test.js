// English hints (Dec 2026, Nassim: poi's "then (next)" read as a second answer). A bracket that says which sense is meant
// reads (as in …) — or (literally …), (not …), (after …) — and is drawn under its own meaning in small plain type (style C,
// under each meaning, on the canvas Il Mazzo — bracket hints), with a dot between meanings, never a slash (Dec 18). Other
// brackets stay as they were: words you may type, (to), (behind). The form to give, (f), (tu), (formal), goes under the word
// too (Dec 18), m and f spelt out. Checking ignores all of them.
const { boot, ok, done } = require('./harness');

// ---- The data: every hint ends its meaning ----
let B = boot({});
const all = B.ev(`(() => { const out = [];
  for (const [s, S] of Object.entries(SUBJECTS)) for (const it of S.items || []) for (const c of cardsForItem(it, s) || [])
    if (typeof c.english === 'string') out.push([s, c.english]);
  return out; })()`);
const HINT = /\((?:as in|literally|not|after) /, HINT_END = /\((?:as in|literally|not|after) [^)]*\)$/;
const hinted = all.filter(([, e]) => HINT.test(e));
const meanings = e => B.ev(`enMeanings(${JSON.stringify(e)})`).filter((x, i) => i % 2 === 0);
const misplaced = hinted.filter(([, e]) => !meanings(e).every(m => !HINT.test(m) || HINT_END.test(m)));
ok(hinted.length > 180 && misplaced.length === 0, `${hinted.length} cards carry a hint, each at the end of its own meaning${misplaced.length ? ' — not: ' + misplaced.slice(0, 5).map(x => x[1]).join(' | ') : ''}`);
const en = (list, k) => B.ev(`${list}.find(n => n.noun === ${JSON.stringify(k)}).en`);
ok(en('AVV_ITEMS', 'poi') === 'then (as in afterwards)' && en('NOUN_ITEMS', 'bivio') === 'the fork (as in a fork in the road)' && en('ADJ_ITEMS', 'corrente') === 'running (as in running water) · current (as in current account)',
   'reworded: then (as in afterwards); the fork (as in a fork in the road); running (as in running water) · current (as in current account)');
ok(en('AVV_ITEMS', 'mica') === 'not at all (after non) / by any chance' && en('NOUN_ITEMS', 'materia') === 'the subject (as in a school subject)/matter',
   'mica\'s (after non) is a hint too; a hint on the first of two slashed meanings stays with it');
ok(en('NOUN_ITEMS', 'sacchetto') === 'the (plastic) bag' && en('NOUN_ITEMS', 'amica') === 'the friend (f)' && en('AVV_ITEMS', 'difficilmente') === 'unlikely (to)',
   'left as they were: the (plastic) bag, the friend (f), unlikely (to)');

// ---- The markup: under its meaning, the English's text unchanged ----
const parts = html => { const box = B.d.createElement('div'); box.innerHTML = html; return box; };
const one = parts(B.ev("enCardHTML('then (as in afterwards)')"));
ok(one.textContent === 'then (as in afterwards)' && one.querySelectorAll('.en-m').length === 1 && one.querySelector('.en-hint').textContent.trim() === '(as in afterwards)',
   'one meaning: the word, its hint beneath; the text reads as the English did (brackets hidden, there for screen readers)');
const two = parts(B.ev("enCardHTML('running (as in running water) · current (as in current account)')"));
ok([...two.querySelectorAll('.en-m')].map(m => m.firstChild.textContent + '|' + (m.querySelector('.en-hint')?.textContent.trim() || '')).join() === 'running|(as in running water),current|(as in current account)' && two.querySelector('.en-sep').textContent === ' · ',
   'several meanings: each hint under its own word, the separator between');
const half = parts(B.ev("enCardHTML('to pass / to spend (as in spend time)')"));
ok([...half.querySelectorAll('.en-m')].map(m => !!m.querySelector('.en-hint')).join() === 'false,true', 'a hint on one meaning only sits under that one');
ok(B.ev("enCardHTML('to try (to)')") === null && B.ev("enCardHTML('you (pl) ask')") === null, 'nothing to draw, no change: (to) and you (pl) stay in the line');
const tag = parts(B.ev("enCardHTML('the friend (f)')")), formal = parts(B.ev("enCardHTML('Excuse me! / Sorry! (formal)')")), mid = parts(B.ev("enCardHTML('I talk about the friend (m.).')"));
ok(tag.querySelector('.en-m').firstChild.textContent === 'the friend' && tag.querySelector('.en-hint').textContent.trim() === '(feminine)'
   && mid.querySelector('.en-m').firstChild.textContent === 'I talk about the friend.' && mid.querySelector('.en-hint').textContent.trim() === '(masculine)',
   'the form to give goes under the word too (Dec 18): (f) as feminine, (m.) as masculine, the full stop kept with the sentence');
ok(formal.querySelectorAll('.en-m .en-hint').length === 0 && formal.querySelector('.en-split > .en-all').textContent.trim() === '(formal)',
   'a form tag after several meanings is for the whole card: under them all, not under the last');
const slashed = parts(B.ev("enCardHTML('the tongue/language')"));
ok([...slashed.querySelectorAll('.en-m')].map(m => m.textContent).join('|') === 'the tongue|language' && slashed.querySelector('.en-sep .en-sl').textContent === '/' && slashed.textContent === 'the tongue/language',
   'a slash between meanings becomes a dot (drawn by CSS; the slash stays in the text, hidden), spaced or not');
ok(B.ev("enMeanings('he/she passes / spends (as in spend time)').length") === 3 && B.ev("enMeanings('the card (yellow/red)').length") === 1,
   'he/she stays one meaning, and a slash inside brackets cuts nothing');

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
