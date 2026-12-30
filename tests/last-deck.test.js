// L'ultimo mazzo (Dec 2026, Nassim: the deck I'm playing saves itself, so I can always go back to it): every round
// keeps a snapshot of itself as you play, in its own slot — never the saved deck's — and the tile Last hand (in the bell till
// Dec 30 2026) offers it back while it's unfinished.
// A quick round of the missed leaves it alone; the saved deck and it stay apart.
const { boot, ok, done } = require('./harness');

const KEY = 'mazzo-last-deck-v1', SAVED = 'mazzo-saved-deck-v1';
let B = boot({ 'flipcards-subject': 'nouns' });
const snap = (k = KEY) => { const v = B.w.localStorage.getItem(k); return v ? JSON.parse(v).deck : null; };
const play = (right = true) => { B.d.getElementById('answer').value = right ? B.ev('deck[index].italian') : 'boh'; B.d.getElementById('submit').click(); if (!right) { B.d.getElementById('answer').value = B.ev('deck[index].italian'); B.d.getElementById('submit').click(); } else B.d.getElementById('submit').click(); };
const go = id => B.d.querySelector(`#map-tiles [data-do="${id}-go"]`), row = id => (go(id) ? go(id).textContent.replace(/\s+/g, ' ') : '');
const more = (id, what) => { B.d.querySelector(`[data-do="${id}-more"]`).click(); B.d.querySelector(`[data-do="${id}-${what}"]`).click(); };   // under its ⋯
const start = nouns => { B.ev(`showSetup(); selectedNouns = new Set(${JSON.stringify(nouns)}); updateReadout();`); B.d.getElementById('start-btn').click(); };

ok(!snap() && !go('last'), 'nothing played yet: no last hand');

// ---- Saved as you play, without saving anything ----
start(['giorno', 'casa', 'tempo', 'anno', 'parte', 'mondo']);
const order = B.ev('deck.map(c => c.key)');
play(); play(false);
let s = snap();
ok(s && s.subject === 'nouns' && JSON.stringify(s.deck) === JSON.stringify(order) && s.index === 2 && s.score === 1 && s.missed.length === 1 && s.id,
   'playing a deck saves it by itself: its cards in order, card 3, the score and the miss');
ok(!snap(SAVED) && B.ev('savedLive') === false, 'the saved deck is not touched');
B.d.getElementById('answer').value = B.ev('deck[index].italian');
B.d.getElementById('submit').click();   // answered, not yet moved on
B.d.getElementById('change-btn').click();
ok(snap().index === 3 && snap().score === 2, 'leaving the round: the card just answered counts as done');
ok(row('last') === 'Last handNouns, 4 of 6' && /Carry on$/.test(go('last').getAttribute('aria-label')) && go('last').querySelector('.tile-bar i').style.width === '67%' && !go('saved'), `the tile offers it: "${row('last')}"`);

// ---- Next visit, from another section ----
B = boot({ 'flipcards-subject': 'adjectives', [KEY]: B.w.localStorage.getItem(KEY) });
go('last').click();
ok(B.ev('subject') === 'nouns' && B.ev('container.dataset.view') === 'game' && JSON.stringify(B.ev('deck.map(c => c.key)')) === JSON.stringify(order)
   && B.ev('index') === 3 && B.ev('score') === 2 && B.ev('roundMissed.size') === 1 && B.ev('savedLive') === false,
   'a tap: back in Nouns, the same deck at card 4, score 2, the miss remembered — and not as the saved deck');
const id = snap().id;
play(); play(); play();
ok(snap().done && snap().index === 6 && snap().id === id, 'it keeps saving as you go, to the end');
B.ev('showSetup()');
ok(!go('last') && snap().done, 'finished: the tile goes (the round itself stays kept)');
B.ev('resumeLastDeck(false)');
ok(B.ev('index') === 0 && B.ev('score') === 0 && JSON.stringify(B.ev('deck.map(c => c.key)')) === JSON.stringify(order), 'a finished one played again: the same deck from the top');
play();
B.ev('showSetup()');
more('last', 'restart');
ok(B.ev('index') === 0 && B.ev('score') === 0, 'From the start, mid-way: back to card 1');

// ---- A new deck takes its place, your most missed too; the quick round doesn't ----
start(['cane', 'gatto']);
ok(snap().id !== id && snap().deck.length === 2, 'a new deck from the setup becomes the last deck');
const two = B.w.localStorage.getItem(KEY);
B.ev('showSetup()');
B = boot({ 'flipcards-subject': 'nouns', [KEY]: two, 'sostantivi-stats-v1': JSON.stringify({ pane: { seen: 6, wrong: 3 }, casa: { seen: 4, wrong: 2 } }) });
B.ev('startMissed()');
play();
B.ev('showSetup()');
ok(snap().id !== JSON.parse(two).deck.id && snap().review && snap().index === 1 && row('last') === 'Last handMost missed, 2 of 2', 'a round of your most missed, left part-way: the last hand now, by its name (Ripasso del giorno kept out of here until Dec 30 2026)');
start(['pane', 'casa', 'libro']);
const round = B.ev('deck.map(c => c.key)');
play(false); play(); play();
const atEnd = B.w.localStorage.getItem(KEY);
ok(snap().done, 'the round of 3, finished');
B.d.getElementById('missed-quick').click();
play(false);   // still missed: the deck button stays
ok(B.w.localStorage.getItem(KEY) === atEnd && B.ev('container.dataset.view') === 'complete', 'a quick round of the missed leaves it as the round it came from');
B.d.getElementById('practise-missed').click();
ok(snap().id !== JSON.parse(atEnd).deck.id && snap().deck.length === 1, 'making the missed your deck: a deck of its own, the last deck now');
B.ev('showSetup()');

// ---- Apart from the saved deck ----
start(['pane', 'casa', 'libro']);
play();
B.d.getElementById('save-deck-btn').click();
ok(!snap() && snap(SAVED) && snap(SAVED).index === 1, 'saving this round makes it the saved deck — not shown twice');
play();
const savedNow = snap(SAVED);
ok(savedNow.index === 2 && !snap(), 'the saved round keeps its own snapshot only');
start(['cane', 'gatto']);
play();
ok(snap() && snap().deck.length === 2 && JSON.stringify(snap(SAVED)) === JSON.stringify(savedNow), 'a new deck: the last deck; the saved deck as it was');
B.ev('showSetup()');
const lastNow = B.w.localStorage.getItem(KEY);
ok(go('saved') && go('last') && !B.d.querySelector('.tile.is-wide'), 'the tiles offer both, side by side');
go('saved').click();
play();
ok(B.ev('savedLive') && snap(SAVED).index === 3 && B.w.localStorage.getItem(KEY) === lastNow, 'playing the saved deck leaves the last deck as it was');
B.ev('showSetup()');
go('last').click();
ok(B.ev('deck.length') === 2 && B.ev('index') === 1 && !B.ev('savedLive'), 'and the last deck comes back as it was');
B.ev('showSetup()');

// ---- Forget; backup; sync ----
more('last', 'forget');
ok(!snap() && !go('last') && go('saved') && B.d.querySelector('.tile-hand.is-wide'), 'Forget it: gone, the saved deck still there');
ok(B.ev('storageKeys()').includes(KEY) && B.ev(`syncedKeys().get('${KEY}')`) === 'latest', 'in backups, and synced between devices (the newer one wins)');
ok(B.errors.length === 0, `no errors along the way ${B.errors.join('; ')}`);
done();
