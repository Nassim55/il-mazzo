// The top of the page (Nov 2026): Il Mazzo's masthead with the families beside it (three since Dec 2026) — each opening its own
// menu of sections — and the gear, whose menu is Settings (a bell till Dec 30 2026; tests/tiles has it); then the
// section's heading; then the table: your hand, one for every section. Start and A spasso play one section as
// before, several as one mixed round.
const { boot, ok, done } = require('./harness');

let B = boot({ 'flipcards-subject': 'nouns' });
let d = B.d, ev = B.ev;
const order = [...d.querySelectorAll('.setup-top-inner > *')].map(e => e.className.split(' ')[0]);
ok(order.join() === 'masthead,it-strip,table' && /Memento Vocabula/.test(d.querySelector('.masthead').textContent) && d.querySelector('.masthead .sections') && d.querySelector('.masthead #gear')
   && d.getElementById('setup-top').compareDocumentPosition(d.getElementById('app-title')) & 4, `the app's name on top, the families and the gear beside it; My Italian just under it (Dec 2026); then your hand (${order.join(' → ')})`);
const fams = [...d.querySelectorAll('.sections .family .family-name')].map(e => e.textContent);
const names = key => [...d.querySelectorAll(`#family-list-${key} .mode-option`)].map(b => b.querySelector('.section-name').textContent);
const open = () => [...d.querySelectorAll('.family-menu.open')].map(m => m.dataset.familyMenu);
const pill = () => d.getElementById('section-pill'), bar = () => d.getElementById('section-bar');
// ---- The section pill (Nov 2026): at rest your section; tapped, the full bar of families ----
ok(pill().textContent.trim() === 'Nouns' && pill().querySelector('.pill-dot') && bar().hidden && pill().getAttribute('aria-expanded') === 'false' && open().length === 0 && !d.querySelector('.family-name i'),
   'at rest, one pill: Nouns with its green dot — the families tucked away, and no coloured dots');
ok(fams.join('|') === 'Words|Grammar|Stories' && names('parole').join('|') === 'Nouns|Adjectives|Present tense|Past participles|Adverbs and conjunctions|Numbers'
   && !d.querySelector('#subject-toggle .family-group-name') && d.querySelectorAll('#family-list-parole .family-fold').length === 1
   && names('grammatica').join('|') === 'My, this, some|Pronouns|Prepositions|Expressions' && !d.getElementById('family-list-frasi')
   && !d.querySelector('#subject-toggle [data-subject="verbs"], #subject-toggle [data-subject="irregular"], #subject-toggle [data-subject="sentences"], #subject-toggle [data-subject="dialoghi"]')
   && !!d.querySelector('.family-go[data-go="racconti"]') && !d.getElementById('family-list-racconti'),
   'three families: Parole (no group headings since Dec 2026; the verbs by tense, Present tense and Past participles, folded under one Verbi row), Grammar (four sections since Dec 22 2026) — and Stories, a family of one with no menu; Scrittura and Dialoghi are gone');
pill().click();
ok(!bar().hidden && pill().getAttribute('aria-expanded') === 'true' && open().join() === 'parole' && !d.getElementById('family-list-parole').hidden
   && d.querySelectorAll('.family-list .pill-dot').length === 1 && !!d.querySelector('#family-list-parole [data-subject="nouns"] .pill-dot') && d.querySelector('#family-list-parole [data-subject="nouns"]').getAttribute('aria-current') === 'true',
   "tap it: the full bar opens, your family's menu with it — the green dot on Nouns, the only one");
d.querySelector('.family[data-family="grammatica"]').click();
ok(ev('subject') === 'nouns' && open().join() === 'grammatica' && d.getElementById('family-list-parole').hidden && d.querySelector('.family[data-family="grammatica"]').getAttribute('aria-expanded') === 'true',
   "Grammar: its menu in place of Parole's — nothing switched yet");
d.querySelector('#subject-toggle [data-subject="pronouns"]').click();
ok(ev('subject') === 'pronouns' && bar().hidden && pill().textContent.trim() === 'Pronouns' && d.activeElement === pill() && open().length === 0,
   'choose Pronouns: switched, and the bar closes back to the pill — now Pronouns, with focus on it');
pill().click();
ok(open().join() === 'grammatica' && !!d.querySelector('#family-list-grammatica [data-subject="pronouns"] .pill-dot'), 'tap again: Grammar open, the dot on Pronouns');
d.dispatchEvent(new B.w.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
ok(bar().hidden && open().length === 0 && d.activeElement === pill() && ev('subject') === 'pronouns', 'Esc closes it — nothing changed, back to the pill');
pill().click();
d.body.click();
ok(bar().hidden && open().length === 0, 'and so does a click anywhere else');
pill().click();
d.getElementById('section-bar-close').click();
ok(bar().hidden && d.activeElement === pill(), 'and its ×');
d.querySelector('#subject-toggle [data-subject="nouns"]').click();

// ---- Verbi folds its tenses (Dec 2026, H of the canvas "Il Mazzo — a clearer menu") ----
const fold = () => d.querySelector('#family-list-parole .family-fold'), foldList = () => d.getElementById('fold-verbi');
const rows = () => [...d.getElementById('family-list-parole').children].map(e => e.classList.contains('family-fold') ? 'Verbs>'
  : e.classList.contains('fold-list') ? `[${[...e.querySelectorAll('.section-name')].map(x => x.textContent).join(',')}]` : e.querySelector('.section-name').textContent);
pill().click();
ok(rows().join('|') === 'Nouns|Adjectives|Verbs>|[Present tense,Past participles]|Adverbs and conjunctions|Numbers' && fold().getAttribute('aria-expanded') === 'false' && foldList().hidden
   && fold().textContent.trim() === 'Verbs' && !d.querySelector('#subject-toggle .section-desc, #subject-toggle .fold-desc') && !fold().classList.contains('mode-option') && !fold().querySelector('.section-name'),
   `Parole: names only, no headings, no Scenes (Dec 19 2026: the path opens it); one Verbi row, folded while you're in Nouns, Present tense and Past participles tucked under it (${rows().join(' | ')})`);
fold().click();
ok(!bar().hidden && fold().getAttribute('aria-expanded') === 'true' && !foldList().hidden && ev('subject') === 'nouns', 'tap Verbi: its tenses open in place; the bar stays open and nothing switches');
fold().click();
ok(foldList().hidden && fold().getAttribute('aria-expanded') === 'false' && !bar().hidden, 'tap it again: folded away');
fold().click();
foldList().querySelector('[data-subject="participi"]').click();
ok(ev('subject') === 'participi' && bar().hidden && pill().textContent.trim() === 'Past participles', 'choose Past participles in the fold: switched, and the bar closes back to the pill');
pill().click();
ok(fold().getAttribute('aria-expanded') === 'true' && !foldList().hidden && !!foldList().querySelector('[data-subject="participi"].active .pill-dot')
   && d.activeElement === foldList().querySelector('[data-subject="participi"]'), 'from Past participles the menu opens with Verbi unfolded, the dot and the focus on Past participles');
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


// ---- No tabs, no bell ----
ok(!d.querySelector('#table-tabs, #bell, #todo') && d.getElementById('table').contains(d.getElementById('hand')) && d.getElementById('settings').hidden, 'no tabs: the table is your hand; no bell either');

// ---- One hand, every section ----
d.querySelector('.map-row[data-topic="tempo"] .map-add').click();
d.querySelector('#subject-toggle [data-subject="presente"]').click();
d.querySelector('.map-row[data-topic="freq1"] .map-add').click();
const cards = () => [...d.querySelectorAll('#hand-fan .hand-card[data-topic]')].map(c => `${c.dataset.section}:${c.dataset.topic}`);
const words = ev("NOUN_THEMES.find(t => t.key === 'tempo').nouns.length") + ev("SUBJECTS.presente.themes.find(t => t.key === 'freq1').nouns.length");
ok(cards().join() === 'nouns:tempo,presente:freq1' && /Nouns/.test(d.querySelector('#hand-fan [data-topic="tempo"] .hand-sect').textContent) && /Present tense/.test(d.querySelector('#hand-fan [data-topic="freq1"] .hand-sect').textContent),
   'on the Present tense page, the hand holds Tempo (Nouns) and the 50 most common regular verbs (Present tense), each card tagged with its section');
ok(d.getElementById('selected-count').textContent === String(words) && d.getElementById('hand-words').textContent === 'words' && /2 sections/.test(d.getElementById('readout-scope').textContent)
, `the count is the whole hand: ${words} words, 2 sections`);
const total = +d.getElementById('card-count').textContent;
d.getElementById('start-btn').click();
ok(ev('reviewMode') && ev('[...new Set(deck.map(c => c.subject))].sort().join()') === 'nouns,presente' && ev('deck.length') === total && ev("deck.every(c => c.key.startsWith(c.subject + ':'))")
   && d.getElementById('app-title').textContent === 'My hand', `Start: one round of ${total} cards from both sections, each card in its own section`);
d.getElementById('change-btn').click();
ok(ev('subject') === 'presente' && !ev('reviewMode') && cards().join() === 'nouns:tempo,presente:freq1', 'afterwards, back on the Present tense page, the hand as it was');
d.querySelector('#hand-fan [data-hand-remove="tempo"][data-section="nouns"]').click();
ok(cards().join() === 'presente:freq1' && ev('subjectState.nouns.selected.size') === 0, '✕ on the nouns card, from the Present tense page: Tempo leaves the hand');
d.getElementById('start-btn').click();
ok(!ev('reviewMode') && ev('deck.every(c => !c.subject)') && !!d.getElementById('game-focus-btn'), 'just this section: a round as before (Choose and all)');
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
ok(spHeads.join() === 'Nouns,Present tense' && d.getElementById('container').dataset.view === 'passive' && ev('[...new Set(passive.cards.map(c => c.subject))].sort().join()') === 'nouns,presente',
   'Hands-free: the whole hand to choose from, a section at a time — a noun and a verb chosen, both played');
ev('stopPassive()');
ok(ev('subject') === 'nouns' && d.getElementById('container').dataset.view === 'setup' && cards().join() === 'presente:freq1,nouns:corpo', '…and back on the nouns page, the hand as it was');

// ---- One direction for the whole hand ----
d.querySelector('#direction-toggle [data-direction="it-en"]').click();
d.querySelector('#subject-toggle [data-subject="presente"]').click();
ok(ev('direction') === 'it-en' && d.querySelector('#direction-toggle [data-direction="it-en"]').classList.contains('active') && /English → Italian/.test(d.querySelector('#noun-map .map-dir').textContent),
   'the direction is the hand\'s: IT → EN on the nouns page, IT → EN on the Present tense page (its map still reads English → Italian: the % is that way only)');
ev(`(() => { const s = loadSrs('nouns', 'en-it'); s.casa = { d: today() - 1, b: 1, h: '00' }; saveSrs('nouns', 'en-it', s); writeStats('nouns', 'en-it', { casa: { seen: 2, wrong: 2 } }); drawNounMap(); })()`);
d.querySelector('#pale [data-do="missed"]').click();
ok(ev('direction') === 'en-it' && ev('deck.length') === 1, 'a round of your most missed is English → Italian');
d.getElementById('change-btn').click();
ok(ev('direction') === 'it-en', 'and leaves the hand\'s IT → EN as it was');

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

// ---- The saved deck, on its tile ----
B = boot({ 'flipcards-subject': 'nouns' });
d = B.d; ev = B.ev;
const tiles = () => [...d.querySelectorAll('#map-tiles .tile-h')].map(e => e.textContent).join();
ev(`(() => { const s = loadSrs('nouns', 'en-it'); NOUN_THEMES.find(t => t.key === 'tempo').nouns.slice(0, 9).forEach(k => s[k] = { d: today() - 1, b: 1 }); saveSrs('nouns', 'en-it', s); showSetup(); })()`);
ok(tiles() === 'Learn,Read' && !/due|Ripasso/.test(d.getElementById('map-tiles').textContent), 'nothing saved nor left: just where to go next, and nothing ever due (Ripasso del giorno went on Dec 30 2026)');
d.querySelector('.map-row[data-topic="tempo"] .map-add').click();
d.querySelector('.map-row[data-topic="corpo"] .map-add').click();
d.getElementById('start-btn').click();
ev('saveDeckNow()');
d.getElementById('change-btn').click();
ok(tiles() === 'Saved hand,Learn,Read' && /Nouns, \d+ cards$/.test(d.querySelector('[data-do="saved-go"]').textContent), 'a saved round, not begun: Saved hand');
d.querySelector('[data-do="saved-more"]').click();
d.querySelector('[data-do="saved-forget"]').click();
ok(tiles() === 'Learn,Read', 'Forget it: the tile goes');
ok(B.errors.length === 0, 'no errors here either');
// ---- Racconti (Nov 2026): a family of one opens straight from its name ----
pill().click();
d.querySelector('.family-go[data-go="racconti"]').click();
ok(ev('subject') === 'racconti' && bar().hidden && pill().textContent.trim() === 'Stories' && d.activeElement === pill() && !!d.querySelector('.rc-home'),
   'its name in the bar opens Stories at once: the bar closes on the pill, now Stories, and the stories show');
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
