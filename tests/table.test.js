// The top of the page (Nov 2026): Il Mazzo's masthead with the families beside it (three since Dec 2026) — each opening its own
// menu of sections — and the bell, whose Da fare list holds Ripasso del giorno and Il mazzo salvato; then the
// section's heading; then the table: your hand, one for every section. Start and A spasso play one section as
// before, several as one mixed round.
const { boot, ok, done } = require('./harness');

let B = boot({ 'flipcards-subject': 'nouns' });
let d = B.d, ev = B.ev;
const order = [...d.querySelectorAll('.setup-top-inner > *')].map(e => e.className.split(' ')[0]);
ok(order.join() === 'masthead,it-strip,table' && /Il Mazzo/.test(d.querySelector('.masthead').textContent) && d.querySelector('.masthead .sections') && d.querySelector('.masthead #bell')
   && d.getElementById('setup-top').compareDocumentPosition(d.getElementById('app-title')) & 4, `Il Mazzo on top, the families and the bell beside it; Il mio italiano just under it (Dec 2026); then your hand (${order.join(' → ')})`);
const fams = [...d.querySelectorAll('.sections .family .family-name')].map(e => e.textContent);
const names = key => [...d.querySelectorAll(`#family-list-${key} .mode-option`)].map(b => b.querySelector('.section-name').textContent);
const open = () => [...d.querySelectorAll('.family-menu.open')].map(m => m.dataset.familyMenu);
const pill = () => d.getElementById('section-pill'), bar = () => d.getElementById('section-bar');
// ---- The section pill (Nov 2026): at rest your section; tapped, the full bar of families ----
ok(pill().textContent.trim() === 'Sostantivi' && pill().querySelector('.pill-dot') && bar().hidden && pill().getAttribute('aria-expanded') === 'false' && open().length === 0 && !d.querySelector('.family-name i'),
   'at rest, one pill: Sostantivi with its green dot — the families tucked away, and no coloured dots');
ok(fams.join('|') === 'Parole|Grammatica|Racconti' && names('parole').join('|') === 'Sostantivi|Aggettivi|Presente|Participi|Avverbi e congiunzioni|Numeri'
   && !d.querySelector('#subject-toggle .family-group-name') && d.querySelectorAll('#family-list-parole .family-fold').length === 1
   && names('grammatica').join('|') === 'Possessivi|Questo e quello|Pronomi|Preposizioni|Al contrario|Si dice così|Frasi' && !d.getElementById('family-list-frasi')
   && !d.querySelector('#subject-toggle [data-subject="verbs"], #subject-toggle [data-subject="irregular"], #subject-toggle [data-subject="sentences"], #subject-toggle [data-subject="dialoghi"]')
   && !!d.querySelector('.family-go[data-go="racconti"]') && !d.getElementById('family-list-racconti'),
   'three families: Parole (no group headings since Dec 2026; the verbs by tense, Presente and Participi, folded under one Verbi row), Grammatica (Frasi at its end) — and Racconti, a family of one with no menu; Scrittura and Dialoghi are gone');
pill().click();
ok(!bar().hidden && pill().getAttribute('aria-expanded') === 'true' && open().join() === 'parole' && !d.getElementById('family-list-parole').hidden
   && d.querySelectorAll('.family-list .pill-dot').length === 1 && !!d.querySelector('#family-list-parole [data-subject="nouns"] .pill-dot') && d.querySelector('#family-list-parole [data-subject="nouns"]').getAttribute('aria-current') === 'true',
   "tap it: the full bar opens, your family's menu with it — the green dot on Sostantivi, the only one");
d.querySelector('.family[data-family="grammatica"]').click();
ok(ev('subject') === 'nouns' && open().join() === 'grammatica' && d.getElementById('family-list-parole').hidden && d.querySelector('.family[data-family="grammatica"]').getAttribute('aria-expanded') === 'true',
   "Grammatica: its menu in place of Parole's — nothing switched yet");
d.querySelector('#subject-toggle [data-subject="mipiace"]').click();
ok(ev('subject') === 'mipiace' && bar().hidden && pill().textContent.trim() === 'Al contrario' && d.activeElement === pill() && open().length === 0,
   'choose Al contrario: switched, and the bar closes back to the pill — now Al contrario, with focus on it');
pill().click();
ok(open().join() === 'grammatica' && !!d.querySelector('#family-list-grammatica [data-subject="mipiace"] .pill-dot'), 'tap again: Grammatica open, the dot on Al contrario');
d.dispatchEvent(new B.w.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
ok(bar().hidden && open().length === 0 && d.activeElement === pill() && ev('subject') === 'mipiace', 'Esc closes it — nothing changed, back to the pill');
pill().click();
d.body.click();
ok(bar().hidden && open().length === 0, 'and so does a click anywhere else');
pill().click();
d.getElementById('section-bar-close').click();
ok(bar().hidden && d.activeElement === pill(), 'and its ×');
d.querySelector('#subject-toggle [data-subject="nouns"]').click();

// ---- Verbi folds its tenses (Dec 2026, H of the canvas "Il Mazzo — a clearer menu") ----
const fold = () => d.querySelector('#family-list-parole .family-fold'), foldList = () => d.getElementById('fold-verbi');
const rows = () => [...d.getElementById('family-list-parole').children].map(e => e.classList.contains('family-fold') ? 'Verbi>'
  : e.classList.contains('fold-list') ? `[${[...e.querySelectorAll('.section-name')].map(x => x.textContent).join(',')}]` : e.querySelector('.section-name').textContent);
pill().click();
ok(rows().join('|') === 'Sostantivi|Le scene|Aggettivi|Verbi>|[Presente,Participi]|Avverbi e congiunzioni|Numeri' && fold().getAttribute('aria-expanded') === 'false' && foldList().hidden
   && fold().textContent.trim() === 'Verbi' && !d.querySelector('#subject-toggle .section-desc, #subject-toggle .fold-desc') && !fold().classList.contains('mode-option') && !fold().querySelector('.section-name'),
   `Parole: names only, no headings — Le scene after Sostantivi (Dec 12 2026, a page, not a section); one Verbi row, folded while you're in Sostantivi, Presente and Participi tucked under it (${rows().join(' | ')})`);
fold().click();
ok(!bar().hidden && fold().getAttribute('aria-expanded') === 'true' && !foldList().hidden && ev('subject') === 'nouns', 'tap Verbi: its tenses open in place; the bar stays open and nothing switches');
fold().click();
ok(foldList().hidden && fold().getAttribute('aria-expanded') === 'false' && !bar().hidden, 'tap it again: folded away');
fold().click();
foldList().querySelector('[data-subject="participi"]').click();
ok(ev('subject') === 'participi' && bar().hidden && pill().textContent.trim() === 'Participi', 'choose Participi in the fold: switched, and the bar closes back to the pill');
pill().click();
ok(fold().getAttribute('aria-expanded') === 'true' && !foldList().hidden && !!foldList().querySelector('[data-subject="participi"].active .pill-dot')
   && d.activeElement === foldList().querySelector('[data-subject="participi"]'), 'from Participi the menu opens with Verbi unfolded, the dot and the focus on Participi');
// Dec 9 2026, B of the canvas "Il Mazzo — the Verbi fold, without the grey": branches, not a grey inset
const cssRule = (sel, list = [...d.styleSheets]) => { for (const s of list) for (const r of s.cssRules || []) { if (r.selectorText === sel) return r; const inner = r.cssRules && cssRule(sel, [r]); if (inner) return inner; } return null; };
const foldBg = d.defaultView.getComputedStyle(foldList()).backgroundColor;
ok(['', 'transparent', 'rgba(0, 0, 0, 0)'].includes(foldBg) && cssRule('.fold-list .mode-option::before')?.style.getPropertyValue('border-bottom-left-radius') === '8px'
   && !!cssRule('.fold-list .mode-option:not(:last-child)::after'), `the tenses hang off Verbi on curved branches, with no grey behind them (${foldBg})`);
d.querySelector('#subject-toggle [data-subject="nouns"]').click();

// ---- Nov 23: nothing moves under the mouse ----
pill().click();
d.querySelector('.family[data-family="grammatica"]').click();
d.querySelector('.family[data-family="grammatica"]').click();
ok(!bar().hidden && open().join() === 'grammatica', "clicking the open family again keeps its sections open");
d.getElementById('section-bar-close').dispatchEvent(new B.w.MouseEvent('click', { bubbles: true, cancelable: true, detail: 2 }));
pill().dispatchEvent(new B.w.MouseEvent('click', { bubbles: true, cancelable: true, detail: 2 }));
ok(!bar().hidden && open().join() === 'grammatica', "a double-click's second click — on ×, where the pill was — leaves the bar open");
const draws = ev('setupDraws');
ev('syncApply(syncLocalSnapshot())');
ok(!bar().hidden && ev('setupDraws') === draws && ev('setupRedrawWaiting'), 'progress arriving from another device waits while the bar is open — nothing redraws under you');
d.dispatchEvent(new B.w.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));


// ---- The bell: Da fare ----
const badge = () => d.getElementById('bell-count');
ok(!d.getElementById('table-tabs') && d.getElementById('table').contains(d.getElementById('hand')) && badge().hidden && d.getElementById('todo').hidden,
   'no tabs: the table is your hand; the bell shows no count with nothing waiting, its list closed');
d.getElementById('bell').click();
ok(!d.getElementById('todo').hidden && /come back here/.test(d.getElementById('todo-items').textContent) && d.getElementById('bell').getAttribute('aria-expanded') === 'true',
   'the bell opens Da fare: nothing waiting yet, and what will come');
d.getElementById('bell').click();
ok(d.getElementById('todo').hidden, '…and closes it');

// ---- One hand, every section ----
d.querySelector('.map-row[data-topic="tempo"] .map-add').click();
d.querySelector('#subject-toggle [data-subject="presente"]').click();
d.querySelector('.map-row[data-topic="freq1"] .map-add').click();
const cards = () => [...d.querySelectorAll('#hand-fan .hand-card[data-topic]')].map(c => `${c.dataset.section}:${c.dataset.topic}`);
const words = ev("NOUN_THEMES.find(t => t.key === 'tempo').nouns.length") + ev("SUBJECTS.presente.themes.find(t => t.key === 'freq1').nouns.length");
ok(cards().join() === 'nouns:tempo,presente:freq1' && /Sostantivi/.test(d.querySelector('#hand-fan [data-topic="tempo"] .hand-sect').textContent) && /Presente/.test(d.querySelector('#hand-fan [data-topic="freq1"] .hand-sect').textContent),
   'on the Presente page, the hand holds Tempo (Sostantivi) and the 50 most common regular verbs (Presente), each card tagged with its section');
ok(d.getElementById('selected-count').textContent === String(words) && d.getElementById('hand-words').textContent === 'words' && /2 sections/.test(d.getElementById('readout-scope').textContent)
, `the count is the whole hand: ${words} words, 2 sections`);
const total = +d.getElementById('card-count').textContent;
d.getElementById('start-btn').click();
ok(ev('reviewMode') && ev('[...new Set(deck.map(c => c.subject))].sort().join()') === 'nouns,presente' && ev('deck.length') === total && ev("deck.every(c => c.key.startsWith(c.subject + ':'))")
   && d.getElementById('app-title').textContent === 'La mia mano', `Start: one round of ${total} cards from both sections, each card in its own section`);
d.getElementById('change-btn').click();
ok(ev('subject') === 'presente' && !ev('reviewMode') && cards().join() === 'nouns:tempo,presente:freq1', 'afterwards, back on the Presente page, the hand as it was');
d.querySelector('#hand-fan [data-hand-remove="tempo"][data-section="nouns"]').click();
ok(cards().join() === 'presente:freq1' && ev('subjectState.nouns.selected.size') === 0, '✕ on the nouns card, from the Presente page: Tempo leaves the hand');
d.getElementById('start-btn').click();
ok(!ev('reviewMode') && ev('deck.every(c => !c.subject)') && !d.querySelector('.direction-toggle').hidden, 'just this section: a round as before (its own direction toggle and all)');
d.getElementById('change-btn').click();

// ---- A spasso: the whole hand ----
d.querySelector('#subject-toggle [data-subject="nouns"]').click();
d.querySelector('.map-row[data-topic="corpo"] .map-add').click();
ev("chosenVoice = () => ({ name: 'Alice', lang: 'it-IT' });");
d.getElementById('spasso-btn').click();
d.querySelector('#spasso-pop [data-sp="none"]').click();
const spRow = pre => [...d.querySelectorAll('#spasso-pop [data-sp-word]')].find(b => b.dataset.spWord.startsWith(pre)), spHeads = [...d.querySelectorAll('#spasso-pop .sp-sect')].map(h => h.textContent);
spRow('nouns:').click();
spRow('presente:').click();
d.querySelector('#spasso-pop [data-sp="play"]').click();
ok(spHeads.join() === 'Sostantivi,Presente' && d.getElementById('container').dataset.view === 'passive' && ev('[...new Set(passive.cards.map(c => c.subject))].sort().join()') === 'nouns,presente',
   'A spasso: the whole hand to choose from, a section at a time — a noun and a verb chosen, both played');
ev('stopPassive()');
ok(ev('subject') === 'nouns' && d.getElementById('container').dataset.view === 'setup' && cards().join() === 'presente:freq1,nouns:corpo', '…and back on the nouns page, the hand as it was');

// ---- One direction for the whole hand ----
d.querySelector('#direction-toggle [data-direction="it-en"]').click();
d.querySelector('#subject-toggle [data-subject="presente"]').click();
ok(ev('direction') === 'it-en' && d.querySelector('#direction-toggle [data-direction="it-en"]').classList.contains('active') && /English → Italian/.test(d.querySelector('#noun-map .map-dir').textContent),
   'the direction is the hand\'s: IT → EN on the nouns page, IT → EN on the Presente page (its map still reads English → Italian: the % is that way only)');
ev(`(() => { const s = loadSrs('nouns', 'en-it'); s.casa = { d: today() - 1, b: 1 }; localStorage.setItem(srsKey('nouns', 'en-it'), JSON.stringify(s)); renderRipasso(); })()`);
ok(!badge().hidden && badge().textContent === '1' && /\d+ due today/.test(d.getElementById('todo-items').textContent), 'cards due: a count on the bell, and Ripasso del giorno in its list — in the hand\'s direction');
const rs = d.getElementById('ripasso-start');
if (rs) { rs.click(); d.getElementById('change-btn').click(); }
ok(ev('direction') === 'it-en', 'a Ripasso round (always English → Italian) leaves the hand\'s IT → EN as it was');

// ---- Adjectives start empty; clear empties every section ----
B = boot({ 'flipcards-subject': 'adjectives' });
d = B.d; ev = B.ev;
ok(ev('selectedNouns.size') === 0 && d.getElementById('start-btn').disabled, 'adjectives start empty — the hand is shared by every section');
ev("nounData.forEach(n => selectedNouns.add(n.noun)); deckTopics = null; updateReadout();");
d.querySelector('#subject-toggle [data-subject="nouns"]').click();
d.querySelector('.map-row[data-topic="tempo"] .map-add').click();
d.querySelector('#hand [data-deck-clear]').click();
ok(ev('handSections().length') === 0 && ev('subjectState.adjectives.selected.size') === 0 && d.getElementById('start-btn').disabled, 'clear: the whole hand, every section');
ok(B.errors.length === 0, 'no errors along the way');

// ---- Ripasso del giorno and the saved deck, in the bell's list ----
B = boot({ 'flipcards-subject': 'nouns' });
d = B.d; ev = B.ev;
ev('renderRipasso();');
ok(!d.getElementById('ripasso-start') && d.getElementById('bell-count').hidden, 'nothing practised yet: no Start, no count on the bell');
ev(`(() => { const due = (sec, keys) => { const s = loadSrs(sec, 'en-it'); keys.forEach(k => s[k] = { d: today() - 1, b: 1 }); localStorage.setItem(srsKey(sec, 'en-it'), JSON.stringify(s)); };
  due('nouns', NOUN_THEMES.find(t => t.key === 'tempo').nouns.slice(0, 9)); due('verbs', ['parlare', 'capire']); renderRipasso(); })()`);
const list = () => d.getElementById('todo-items').textContent.replace(/\s+/g, ' ');
ok(/11 due today/.test(list()) && /9 nouns · 2 verbs/.test(list()) && d.getElementById('ripasso-start') && d.getElementById('bell-count').textContent === '1',
   'Ripasso del giorno: 11 due today, the breakdown (the regular verbs\' schedule counted under Presente\'s verbs) and Start — the bell counts 1');
d.querySelector('.map-row[data-topic="tempo"] .map-add').click();
d.querySelector('.map-row[data-topic="corpo"] .map-add').click();
d.getElementById('start-btn').click();
ev('saveDeckNow()');
d.getElementById('change-btn').click();
const row = d.getElementById('saved-resume') && d.getElementById('saved-resume').closest('.todo-item');
ok(row && /Il mazzo salvato/.test(row.textContent) && /cards, not started/.test(row.textContent) && d.getElementById('bell-count').textContent === '2',
   'a saved round: Il mazzo salvato joins the list, with Riprendi — the bell counts 2');
d.getElementById('saved-forget').click();
ok(!d.getElementById('saved-resume') && d.getElementById('bell-count').textContent === '1', 'forget it: the saved deck leaves the list');
ok(B.errors.length === 0, 'no errors here either');
// ---- Racconti (Nov 2026): a family of one opens straight from its name ----
pill().click();
d.querySelector('.family-go[data-go="racconti"]').click();
ok(ev('subject') === 'racconti' && bar().hidden && pill().textContent.trim() === 'Racconti' && d.activeElement === pill() && !!d.querySelector('.rc-home'),
   'its name in the bar opens Racconti at once: the bar closes on the pill, now Racconti, and the stories show');
d.querySelector('#subject-toggle [data-subject="nouns"]').click();

// ---- Last: once the bar closes, the progress that waited is drawn — your pill keeping its focus ----
(async () => {
  ev('showSetup()');
  pill().click();
  const at = ev('setupDraws');
  ev('syncApply(syncLocalSnapshot())');
  const held = !bar().hidden && ev('setupDraws') === at;
  d.dispatchEvent(new B.w.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  await new Promise(r => setTimeout(r, 20));
  ok(held && ev('setupDraws') === at + 1 && !ev('setupRedrawWaiting') && d.activeElement === pill() && bar().hidden,
     '…and the page is drawn once the bar has closed, the pill keeping its focus');
  done();
})();
