// Your hand, kept on this device (Dec 2026, Nassim: it emptied on every reload). Each section's words and added
// topics, the fan's order and Al contrario's taps are saved under mazzo-hand-v1 whenever the readout redraws, and
// read at start-up: a reload (here, a second boot with the first one's storage) finds the hand as it was. A one-round
// pick from the map or a mixed round never replaces it; words no longer in the deck, unknown sections and a broken
// value are let go. Per device: in backups, not synced.
const { boot, ok, done } = require('./harness');

const KEY = 'mazzo-hand-v1';
const dump = B => Object.fromEntries(Object.keys(B.w.localStorage).map(k => [k, B.w.localStorage.getItem(k)]));
const fan = B => [...B.d.querySelectorAll('#hand-fan .hand-card:not(.hand-slot)')].map(c => c.textContent.replace(/\s+/g, ' ').trim());
const saved = B => JSON.parse(B.w.localStorage.getItem(KEY) || 'null');

// ---- A hand across three sections, reloaded ----
const A = boot({ 'flipcards-subject': 'nouns' });
ok(A.w.localStorage.getItem(KEY) === null, 'a fresh start: nothing saved, nothing written');
A.ev("topicsIn(['tempo']); selectedNouns.add('uomo'); updateReadout(); applySubject('mipiace'); showSetup();");
A.d.querySelector('#mp-choose [data-mpg="lemma"][data-mpk="mancare"]').click();
A.ev("applySubject('adjectives'); showSetup(); topicsIn([THEMES[0].key]); updateReadout(); applySubject('nouns'); showSetup();");
const before = fan(A);
ok(before.length === 4 && saved(A) && saved(A).sections.nouns.w.includes('uomo'), `saved as it changes (${before.length} cards in the fan)`);
const R = boot(dump(A));
ok(JSON.stringify(fan(R)) === JSON.stringify(before), `a reload: the same cards in the same order (${fan(R).join(' / ')})`);
ok(R.ev("topicInHand(themeByKey('tempo')) && selectedNouns.has('uomo')") && R.ev("[...mpFacet.lemma].join()") === 'mancare',
   'the topic still counts as added, the single word is there, Al contrario\'s tap with it');
ok(R.d.getElementById('start-btn').textContent === A.d.getElementById('start-btn').textContent, `Start counts the same (${R.d.getElementById('start-btn').textContent})`);
ok(R.errors.length === 0 && R.warns.length === 0, 'no errors or warnings');

// ---- A one-round pick from the map leaves the hand alone, even if the page reloads mid-round ----
const hand0 = JSON.stringify(saved(R).sections.nouns);
R.d.querySelector('.map-row[data-topic="casa"] .map-head').click();
R.d.querySelector('#map-panel [data-map-pick="unknown"]').click();
ok(R.d.getElementById('container').dataset.view === 'game' && JSON.stringify(saved(R).sections.nouns) === hand0, 'Practise the N not yet known: a round of those, the saved hand unchanged');
const R2 = boot(dump(R));
ok(JSON.stringify(fan(R2)) === JSON.stringify(before), 'reloaded mid-round: your hand, not the round\'s words');

// ---- A mixed round (two sections) never writes its state into a section ----
R.d.getElementById('change-btn').click();
R.ev('startHand()');
ok(R.ev('reviewMode') && JSON.stringify(saved(R).sections.nouns) === hand0, 'a mixed round: nothing written while its cards point the game at each section');
R.d.getElementById('change-btn').click();
ok(JSON.stringify(fan(R)) === JSON.stringify(before) && JSON.stringify(saved(R).sections.nouns) === hand0, 'back at the setup: the same hand, saved the same');

// ---- Clear: nothing saved; a reload finds an empty hand ----
R.ev('clearHand()');
ok(R.w.localStorage.getItem(KEY) === null, 'clear: the saved hand goes');
const E = boot(dump(R));
ok(fan(E).length === 0 && E.ev('handSections().length') === 0, 'a reload after clear: an empty hand');

// ---- What can't be read is let go ----
const odd = JSON.stringify({ sections: { nouns: { w: ['tempo', 'not-a-noun'], t: ['no-such-topic'] }, bogus: { w: ['x'] } }, seq: ['nouns:tempo', 5, 'bogus:x', 'nouns:no-such-topic'], mp: { lemma: ['piacere'] } });
const O = boot({ 'flipcards-subject': 'nouns', [KEY]: odd });
ok(O.ev("[...selectedNouns].join()") === 'tempo' && O.ev('JSON.stringify(deckTopics)') === '[]' && O.ev('JSON.stringify(handSeq)') === '["nouns:tempo"]',
   'a word or topic no longer in the deck and an unknown section are dropped (a real topic keeps its place in the fan\'s order)');
ok(O.ev('mpAnyChosen()') === false, 'Al contrario\'s taps that no longer match its words let go');
ok(O.errors.length === 0 && O.warns.length === 0, 'and nothing breaks');
const X = boot({ 'flipcards-subject': 'nouns', [KEY]: '{not json' });
ok(X.errors.length === 0 && fan(X).length === 0, 'a broken value: an empty hand, no error');

// ---- Backups: in them, and a restore brings the hand back; never synced ----
ok(A.ev(`storageKeys().includes('${KEY}') && !syncedKeys().has('${KEY}')`), 'in backups, kept per device (not synced)');
const backup = A.ev('JSON.stringify(buildBackup())');
A.w.confirm = () => true; A.w.alert = () => {};
A.ev('clearHand()');
ok(fan(A).length === 0, 'cleared');
A.ev(`restoreFromText(${JSON.stringify(backup)})`);
ok(JSON.stringify(fan(A)) === JSON.stringify(before) && A.w.localStorage.getItem(KEY), 'restoring a backup: its hand comes back, and stays saved');
ok(A.errors.length === 0, 'no errors');
done();
