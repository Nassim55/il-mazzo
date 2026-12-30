// L'ultimo mazzo (Dec 2026, Nassim: the deck I'm playing saves itself, so I can always go back to it): every round
// keeps a snapshot of itself as you play, in its own slot — never the saved deck's — and Da fare offers it back.
// A quick round of the missed leaves it alone; the saved deck and it stay apart.
const { boot, ok, done } = require('./harness');

const KEY = 'mazzo-last-deck-v1', SAVED = 'mazzo-saved-deck-v1';
let B = boot({ 'flipcards-subject': 'nouns' });
const snap = (k = KEY) => { const v = B.w.localStorage.getItem(k); return v ? JSON.parse(v).deck : null; };
const play = (right = true) => { B.d.getElementById('answer').value = right ? B.ev('deck[index].italian') : 'boh'; B.d.getElementById('submit').click(); if (!right) { B.d.getElementById('answer').value = B.ev('deck[index].italian'); B.d.getElementById('submit').click(); } else B.d.getElementById('submit').click(); };
const row = id => { const b = B.d.getElementById(id); return b ? b.closest('.todo-item').textContent.replace(/\s+/g, ' ') : ''; };
const badge = () => { const b = B.d.getElementById('bell-count'); return b.hidden ? 0 : Number(b.textContent); };
const start = nouns => { B.ev(`showSetup(); selectedNouns = new Set(${JSON.stringify(nouns)}); updateReadout();`); B.d.getElementById('start-btn').click(); };

ok(!snap() && !B.d.getElementById('last-resume'), 'nothing played yet: no last deck');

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
ok(/L’ultimo mazzo/.test(row('last-resume')) && /Nouns · card 4 of 6 · 2 right so far/.test(row('last-resume')) && /Riprendi/.test(row('last-resume'))
   && B.d.getElementById('last-restart') && !B.d.getElementById('saved-resume'), `Da fare offers it: "${row('last-resume')}"`);
ok(badge() === 1, 'left mid-round, it counts as waiting on the bell');

// ---- Next visit, from another section ----
B = boot({ 'flipcards-subject': 'adjectives', [KEY]: B.w.localStorage.getItem(KEY) });
B.d.getElementById('last-resume').click();
ok(B.ev('subject') === 'nouns' && B.ev('container.dataset.view') === 'game' && JSON.stringify(B.ev('deck.map(c => c.key)')) === JSON.stringify(order)
   && B.ev('index') === 3 && B.ev('score') === 2 && B.ev('roundMissed.size') === 1 && B.ev('savedLive') === false,
   'Riprendi: back in Sostantivi, the same deck at card 4, score 2, the miss remembered — and not as the saved deck');
const id = snap().id;
play(); play(); play();
ok(snap().done && snap().index === 6 && snap().id === id, 'it keeps saving as you go, to the end');
B.ev('showSetup()');
ok(/finished · 5 of 6 right/.test(row('last-resume')) && /Play it again/.test(row('last-resume')) && !B.d.getElementById('last-restart') && badge() === 0,
   'finished: Play it again, and nothing waiting on the bell');
B.d.getElementById('last-resume').click();
ok(B.ev('index') === 0 && B.ev('score') === 0 && JSON.stringify(B.ev('deck.map(c => c.key)')) === JSON.stringify(order), 'Play it again: the same deck from the top');
play();
B.ev('showSetup()');
B.d.getElementById('last-restart').click();
ok(B.ev('index') === 0 && B.ev('score') === 0, 'from the start, mid-way: back to card 1');

// ---- A new deck takes its place, your most missed too; the quick round doesn't ----
start(['cane', 'gatto']);
ok(snap().id !== id && snap().deck.length === 2, 'a new deck from the setup becomes the last deck');
const two = B.w.localStorage.getItem(KEY);
B.ev('showSetup()');
B = boot({ 'flipcards-subject': 'nouns', [KEY]: two, 'sostantivi-stats-v1': JSON.stringify({ pane: { seen: 6, wrong: 3 }, casa: { seen: 4, wrong: 2 } }) });
B.ev('startMissed()');
play();
B.ev('showSetup()');
ok(snap().id !== JSON.parse(two).deck.id && snap().review && snap().index === 1 && /Your most missed · card 2 of 2 · 1 right so far/.test(B.d.getElementById('last-resume').textContent), 'a round of your most missed, left part-way: the last deck now, by its name (Ripasso del giorno kept out of here until Dec 30 2026)');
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
ok(B.d.getElementById('saved-resume') && B.d.getElementById('last-resume') && badge() === 2, 'Da fare offers both');
B.d.getElementById('saved-resume').click();
play();
ok(B.ev('savedLive') && snap(SAVED).index === 3 && B.w.localStorage.getItem(KEY) === lastNow, 'playing the saved deck leaves the last deck as it was');
B.ev('showSetup()');
B.d.getElementById('last-resume').click();
ok(B.ev('deck.length') === 2 && B.ev('index') === 1 && !B.ev('savedLive'), 'and the last deck comes back as it was');
B.ev('showSetup()');

// ---- Forget; backup; sync ----
B.d.getElementById('last-forget').click();
ok(!snap() && !B.d.getElementById('last-resume') && B.d.getElementById('saved-resume'), 'forget it: gone, the saved deck still there');
ok(B.ev('storageKeys()').includes(KEY) && B.ev(`syncedKeys().get('${KEY}')`) === 'latest', 'in backups, and synced between devices (the newer one wins)');
ok(B.errors.length === 0, `no errors along the way ${B.errors.join('; ')}`);
done();
