// The section heading (Dec 2026, D2 of the canvas "Il Mazzo — a quieter section heading"):
// the section's name with Le regole as a small book beside it; under the name the Practise
// switch as quiet words (nothing there in a section without one: the short descriptions went, Dec 2026); on map sections
// the key's samples on a line of their own under that (the rest behind ⓘ), no "known" over the %; the verbs'
// persons in a slim row under the rule, infinito first, with singular · plural only.
const { boot, ok, done } = require('./harness');

const B = boot({ 'flipcards-subject': 'nouns' });
const { d, ev } = B;
const $ = id => d.getElementById(id);
const sub = () => $('head-sub');
const goTo = s => d.querySelector(`#subject-toggle [data-subject="${s}"]`).click();

// ---- Sostantivi: no switch, so just the name and the book; the key and "known" on the line under ----
ok($('app-title').textContent === 'Nouns' && sub().hidden && sub().innerHTML === '' && !/articolo determinativo/.test(d.querySelector('header .head-name').textContent.replace($('app-subtitle').textContent, '')),
   'Nouns: just the name — no description under it (no Practise switch)');
const rules = $('rules-btn');
ok(rules && !rules.hidden && rules.getAttribute('aria-label') === 'The rules' && rules.parentElement.classList.contains('head-name') && rules.previousElementSibling === $('app-title') && rules.querySelector('svg'),
   'The rules is a small book right after the name');
ok(!$('head-key').hidden && [...$('head-key').querySelectorAll('.hk-samples .hk')].length === 4 && /not tried/.test($('head-key').textContent) && /in deck/.test($('head-key').textContent),
   'the key\'s four samples');
ok(!$('head-known') && !/\bknown\b/i.test(d.querySelector('header .title-block').textContent.replace($('head-key').textContent, '')),
   'no "known" over the % (Dec 19 2026, Nassim: it\'s plain what the % is)');
const more = $('head-key').querySelector('details.head-more');
ok(more && !more.open && more.querySelector('summary').getAttribute('aria-label') === "The whole key, and how it's scored" && more.querySelector('.head-more-panel .shade-key') && more.querySelector('details.map-how'),
   'the rest of the key and How it\'s scored wait behind ⓘ');
more.open = true;
d.body.click();
ok(!more.open, 'a click elsewhere closes it');
more.open = true;
d.dispatchEvent(new B.w.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
ok(!more.open, '…and so does Escape');
ok(!d.querySelector('#noun-map .map-eyebrow') && !d.querySelector('#noun-map .shade-key') && d.querySelector('#noun-map .map-dir.vh'),
   'the map no longer repeats its own heading or key (the direction stays, for screen readers)');

// ---- Presente: the switch is the words under the name; Conjugations opens the persons ----
goTo('presente');
const words = () => [...sub().querySelectorAll('#mode-toggle .mode-option')];
ok(words().map(b => b.textContent).join() === 'Infinitives only,Conjugations' && !sub().hidden && !d.querySelector('.section-tools #mode-toggle'),
   'Present tense: the Practise switch sits under the name');
ok(words().filter(b => b.classList.contains('active')).length === 1 && words().every(b => b.getAttribute('aria-pressed') === String(b.classList.contains('active'))),
   'one word chosen, and it says so to screen readers');
words().find(b => b.dataset.mode === 'infinitives').click();
ok(ev('verbMode') === 'infinitives' && $('person-picker').hidden && words().find(b => b.dataset.mode === 'infinitives').getAttribute('aria-pressed') === 'true',
   'Infinitives only: the persons row is hidden');
words().find(b => b.dataset.mode === 'conjugations').click();
const row = $('person-picker');
ok(ev('verbMode') === 'conjugations' && !row.hidden && row.classList.contains('head-persons'), 'Conjugations: the persons row opens');
ok([...row.querySelectorAll('button')].map(b => b.textContent).join() === 'infinitive,io,tu,lui / lei,noi,voi,loro,singular,plural',
   'the row: infinitive first, the six persons, then singular · plural — no "all", no tick box');
ok(!row.querySelector('input[type="checkbox"]') && row.querySelector('.head-vr'), 'infinito is a word like the persons; a fine rule before the quick sets');
const was = ev('infinitiveFirst()');
$('inf-first').click();
ok(ev('infinitiveFirst()') === !was && $('inf-first').getAttribute('aria-pressed') === String(!was), 'a tap on infinito turns Prima l\'infinito over');
$('inf-first').click();
ok(ev('infinitiveFirst()') === was, '…and back');
ok(!$('head-key').hidden, 'Present tense has a map, so the key too');
// The key takes a line of its own under the name (and the switch, where there is one)
// (Dec 2026, Nassim chose A of the canvas "Il Mazzo — the key on a line of its own"; until then only a section with a
// switch had it); phones keep their own layout. jsdom doesn't lay out, so read the rules.
const cssRules = [...d.styleSheets].flatMap(sh => [...sh.cssRules]);
const desk = cssRules.filter(r => r.media && /min-width: 601px/.test(r.media.mediaText)).flatMap(r => [...r.cssRules]);
const ownLine = desk.filter(r => /\.title-block:has\(\.head-key:not\(\[hidden\]\)\)/.test(r.selectorText || ''));
const placed = (el, prop) => { const r = ownLine.find(x => x.selectorText.endsWith('> .' + el)); return r ? r.style.getPropertyValue(prop).replace(/\s/g, '') : ''; };
ok(placed('head-name', 'grid-column') === '1/3' && placed('head-key', 'grid-column') === '1/3' && placed('head-key', 'grid-row') === '2',
   'every section with a key: the key has a line of its own under the name');
ok(!desk.some(r => /\.title-block:has\(\.head-sub/.test(r.selectorText || '')), 'not only where there\'s a switch');
// The samples fold into ⓘ key only where they don't fit on that line (a container query), or on a phone — no set widths
const folds = cssRules.filter(r => r.cssRules && [...r.cssRules].some(x => /\.hk-samples/.test(x.selectorText || '') && x.style.display === 'none'))
  .map(r => r.conditionText || (r.media && r.media.mediaText) || '');
ok(folds.length === 2 && folds.some(t => /max-width: 380px/.test(t)) && folds.some(t => /^\(max-width: 600px\)$/.test(t)),
   'the samples fold where the line is under 380px, or on a phone');
// Le regole's book, smaller and softer (Dec 19 2026, Nassim: too loud): a 24px ring in the same 30px button
const rule = sel => cssRules.find(r => r.selectorText === sel);
ok(rule('.rules-btn').style.width === '30px' && rule('.rules-btn::before').style.getPropertyValue('inset') === '3px'
   && rule('.rules-btn svg').style.width === '12px' && /ink-soft/.test(rule('.rules-btn').style.color),
   'the book: a 24px ring and a 12px book in the soft ink, the button (its hit area) still 30px');

// ---- Possessivi and Pronomi: their switches take the description's place ----
goTo('determiners');
ok(sub().querySelector('#mode-toggle') && !sub().hidden, 'My, this, some: its singular/plural switch under the name');
goTo('pronouns');
ok(words().map(b => b.textContent).join() === 'From the English,In place of the noun' && /Backwards verbs are always asked from the English/.test(sub().querySelector('.head-note').textContent),
   'Pronouns: From the English · In place of the noun under the name, and what the switch leaves alone');

// ---- Expressions, a section without a switch: the name, the book and the key ----
goTo('expressions');
ok(!$('head-key').hidden && !$('rules-btn').hidden && sub().hidden && sub().innerHTML === '', 'Expressions (no switch): nothing under the name');

// ---- Racconti: neither key nor book (Dec 22 2026: no squares, so nothing to explain) ----
d.querySelector('#subject-toggle [data-go="racconti"]').click();
ok($('head-key').hidden && !$('head-key').innerHTML && $('rules-btn').hidden && d.querySelector('.rc-home .map-dir.vh') && !d.querySelector('.rc-home .map-key'),
   'Stories: just its name — no key, as it has no squares, and no The rules, as it has no chart');
ok(B.errors.length === 0, 'no errors along the way');
done();
