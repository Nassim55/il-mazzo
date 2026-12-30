// Il mazzo salvato: save the deck you're playing — exactly: its cards, order, pool and
// focus, your place, score and misses, the section, direction and modes — and pick it up
// from the tile Saved hand next visit (in the bell till Dec 30 2026). Once saved, the round keeps its snapshot current.
const { boot, ok, done } = require('./harness');

const KEY = 'mazzo-saved-deck-v1';
let B = boot({ 'flipcards-subject': 'nouns' });
const snap = () => { const v = B.w.localStorage.getItem(KEY); return v ? JSON.parse(v).deck : null; };
const play = (right = true) => { B.d.getElementById('answer').value = right ? B.ev('deck[index].italian') : 'boh'; B.d.getElementById('submit').click(); if (!right) { B.d.getElementById('answer').value = B.ev('deck[index].italian'); B.d.getElementById('submit').click(); } else B.d.getElementById('submit').click(); };
const go = () => B.d.querySelector('#map-tiles [data-do="saved-go"]'), said = () => (go() ? go().textContent.replace(/\s+/g, ' ') : null);
const more = what => { B.d.querySelector('[data-do="saved-more"]').click(); B.d.querySelector(`[data-do="saved-${what}"]`).click(); };   // under its ⋯

ok(!go() && !snap(), 'nothing saved yet: no tile');
B.ev("selectedNouns = new Set(['giorno','casa','tempo','anno','parte','mondo']); updateReadout();");
B.d.getElementById('start-btn').click();
play(); play(false);
const order = B.ev('deck.map(c => c.key)');
B.d.getElementById('save-deck-btn').click();
let s = snap();
ok(s && s.subject === 'nouns' && s.direction === 'en-it' && JSON.stringify(s.deck) === JSON.stringify(order) && s.index === 2 && s.score === 1 && s.missed.length === 1
   && B.d.getElementById('save-deck-btn').textContent.trim() === 'Saved' && B.d.getElementById('save-deck-btn').getAttribute('aria-pressed') === 'true', 'Save deck: the exact deck in its order, your place (card 3), the score and the card you missed');
ok(s.cards.every(c => !('note' in c)) && s.cards.length === 6, 'each card stored once, the notes left out (they come back from the game itself)');

// ---- On the home page, and next visit ----
B.ev('showSetup()');
ok(said() === 'Saved handNouns, 3 of 6', `the tile shows it: ${said()}`);
const store = { 'flipcards-subject': 'adjectives', [KEY]: B.w.localStorage.getItem(KEY) };
B = boot(store);
ok(said() === 'Saved handNouns, 3 of 6', 'next visit, on another section: still there');
go().click();
ok(B.ev('subject') === 'nouns' && B.d.querySelector('.container').dataset.view === 'game' && JSON.stringify(B.ev('deck.map(c => c.key)')) === JSON.stringify(order)
   && B.ev('index') === 2 && B.ev('score') === 1 && B.ev('roundMissed.size') === 1 && B.d.getElementById('prompt').textContent.trim() === B.ev('deck[2].english'),
   'Pick up: back in Nouns, the same deck in the same order, at card 3, score 1, the miss remembered');
ok(/day's travel/.test(B.ev("deck.find(c => c.noun === 'giorno').note")), 'the notes are back on the cards');
const stale = JSON.parse(store[KEY]);
stale.deck.cards.forEach(c => { if (c.noun === 'giorno') c.english = 'day (old wording)'; });
B = boot({ ...store, [KEY]: JSON.stringify(stale) });
go().click();
ok(B.ev("deck.find(c => c.noun === 'giorno').english") === B.ev("SUBJECTS.nouns.items.find(n => n.noun === 'giorno').en")
   && JSON.stringify(B.ev('deck.map(c => c.key)')) === JSON.stringify(order) && B.ev('index') === 2,
   'a word reworded since it was saved comes back with its words as they are now, the deck and place unchanged');

// ---- The saved round keeps its place; finishing; again ----
play();
ok(snap().index === 3 && snap().score === 2, 'play on: the snapshot follows (card 4, score 2)');
play(); play(); play();
ok(snap().done && snap().index === 6, 'finished: saved as finished');
B.ev('showSetup()');
ok(said() === 'Saved handNouns, 5 of 6 right' && /Play it again$/.test(go().getAttribute('aria-label')), 'finished, it stays: how it went, to play again');
B.d.querySelector('[data-do="saved-more"]').click();
ok(!B.d.querySelector('[data-do="saved-restart"]') && B.d.querySelector('[data-do="saved-forget"]'), 'its ⋯ has only Forget it');
B.d.querySelector('[data-do="saved-more"]').click();
go().click();
ok(B.ev('index') === 0 && B.ev('score') === 0 && JSON.stringify(B.ev('deck.map(c => c.key)')) === JSON.stringify(order), 'Play it again: the same deck from the top');
play();
B.ev('showSetup()');
more('restart');
ok(B.ev('index') === 0 && B.ev('score') === 0, 'from the start, mid-way: back to card 1');

// ---- Other rounds leave it alone ----
const before = B.w.localStorage.getItem(KEY);
B.ev('showSetup()');
B.ev("selectedNouns = new Set(['cane','gatto']); updateReadout();");
B.d.getElementById('start-btn').click();
play(false);
ok(B.w.localStorage.getItem(KEY) === before, 'a new deck from the setup doesn\'t touch it');
play();
B.d.getElementById('practise-missed') && B.d.getElementById('practise-missed').click();
ok(B.w.localStorage.getItem(KEY) === before, 'nor does practising the missed cards');

// ---- The pool behind the deck, verbs, a round across sections ----
B = boot({ 'flipcards-subject': 'presente' });
B.ev("verbMode = 'conjugations'; selectedNouns = new Set(['essere','andare','fare']); updateReadout();");
B.d.getElementById('start-btn').click();
B.ev("deck = deck.slice(0, 7); sessionMaxDeck = deck.slice(); render();");
B.d.getElementById('save-deck-btn').click();
const v = snap();
B = boot({ 'flipcards-subject': 'nouns', [KEY]: JSON.stringify({ deck: v }) });
go().click();
ok(B.ev('subject') === 'presente' && B.ev('verbMode') === 'conjugations' && B.ev('deck.length') === 7 && B.ev('sessionPool.length') === v.pool.length && v.pool.length > 7
   && B.ev('deck.every(c => c.person)'), 'a trimmed deck of conjugations comes back trimmed — with its whole pool behind it, so Deck size still works');
B = boot({ 'flipcards-subject': 'nouns', [KEY]: JSON.stringify({ deck: { ...v, subject: 'irregular' } }) });   // saved before Presente (Dec 2026)
go().click();
const oldRound = B.ev('subject') === 'irregular' && B.ev('deck.length') === 7 && B.ev('deck.every(c => c.person)');
B.d.getElementById('change-btn').click();
ok(oldRound && B.ev('subject') === 'presente' && B.errors.length === 0, 'a deck saved in Verbi irregolari before Present tense still resumes in its own section — and its setup is Present tense');
B = boot({ 'flipcards-subject': 'nouns', 'sostantivi-stats-v1': JSON.stringify({ pane: { seen: 6, wrong: 3 }, casa: { seen: 4, wrong: 2 } }) });
B.ev('startMissed()');
B.d.getElementById('save-deck-btn').click();
const r = snap();
B = boot({ 'flipcards-subject': 'adjectives', [KEY]: JSON.stringify({ deck: r }) });
ok(/Most missed, /.test(said()), 'a round of your most missed can be saved too');
go().click();
ok(B.ev('reviewMode') && B.ev('deck.every(c => c.subject)') && B.d.getElementById('app-title').textContent === 'Your most missed', '…and comes back as one');
B.ev('showSetup()');
ok(B.ev('subject') === 'adjectives', 'and leaving it goes back where you were');
// One saved from Ripasso del giorno, which went on Dec 30 2026
B = boot({ 'flipcards-subject': 'adjectives', [KEY]: JSON.stringify({ deck: { ...r, noFlips: true, labels: { title: 'Ripasso del giorno', subtitle: 'Il Mazzo · Ripasso Quotidiano', doc: 'Il Mazzo · Ripasso del giorno' } } }) });
ok(said() === 'Saved handDaily review, 2 cards', 'a Ripasso round saved before it went is still there, its name read in English (Dec 30 2026)');
go().click();
while (B.ev('container.dataset.view') === 'game') play();
ok(B.d.getElementById('app-title').textContent === 'Daily review' && /END OF ROUND/.test(B.d.querySelector('.badge').textContent) && !B.d.querySelector('.complete .msg'), 'and plays to its end, which promises nothing for tomorrow');
B.ev('showSetup()');
B = boot({ 'flipcards-subject': 'adjectives', [KEY]: JSON.stringify({ deck: { ...r, labels: null } }) });
ok(said() === 'Saved handA mixed round, 2 cards', 'one whose name was lost: a mixed round');

// ---- Forget; sync ----
more('forget');
ok(!B.w.localStorage.getItem(KEY) && !go(), 'Forget it: gone');
ok(B.ev(`syncedKeys().get('${KEY}')`) === 'latest', 'it syncs between devices');
const merged = B.ev(`syncMergeLatest({ deck: { at: 1 } }, { deck: { at: 5, subject: 'nouns' } }, { deck: { at: 9, subject: 'verbs' } })`);
const merged2 = B.ev(`syncMergeLatest({ deck: { at: 1 } }, { deck: { at: 1 } }, {})`);
ok(merged.deck.subject === 'verbs' && !merged2.deck, 'saved on both: the newer one wins; forgotten on one: forgotten');
ok(B.errors.length === 0, 'no errors along the way');
done();
