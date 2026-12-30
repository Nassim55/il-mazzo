// The four tiles (Dec 30 2026, Nassim's final pick on the canvas "Il Mazzo — the phone, redesigned"): Last hand and Saved
// hand, which lived in the bell, with their ⋯; Learn, Il percorso at the goal you're on; Read, your story. In the column
// beside the computer's map here (phone-home has the phone's Today, last-deck and saved-deck what the hands keep). And the
// gear, in the bell's place: Settings.
const { boot, ok, done } = require('./harness');

let B = boot({ 'flipcards-subject': 'nouns' });
const $ = q => B.d.querySelector(q), $$ = q => [...B.d.querySelectorAll(q)];
const tile = to => $(`#map-tiles [data-do="${to}"]`), said = to => tile(to).textContent.replace(/\s+/g, ' ');
const view = () => $('#container').dataset.view;
const esc = el => (el || B.d.body).dispatchEvent(new B.w.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
const answer = () => { $('#answer').value = B.ev('deck[index].italian'); B.ev('handleSubmit()'); B.ev('handleSubmit()'); };
const quiet = l => ok(B.errors.length === 0 && B.warns.length === 0, `no errors or warnings (${l})${B.errors.concat(B.warns).join(' ').slice(0, 200)}`);

// ---- A first day ----
ok($$('#map-tiles .tile').length === 2 && said('percorso') === 'Learn0 of 50Il percorso50 nouns to go' && /^Read.+Not read yet$/.test(said('story')) && !$('.tile-page > i > i'), `nothing left to go back to: ${$$('#map-tiles .tile').map(e => e.textContent).join(' | ')}`);

// ---- Two hands, side by side ----
B.ev("selectedNouns = new Set(['casa', 'pane', 'acqua', 'libro']); updateReadout()");
$('#start-btn').click(); answer(); B.ev('saveDeckNow(); showSetup()');
ok(tile('saved-go') && $('.tile-hand.is-wide') && !tile('last-go'), 'one hand: its tile the full width');
B.ev("selectedNouns = new Set(['cane', 'gatto', 'topo']); updateReadout()");
$('#start-btn').click(); B.ev('showSetup()');
ok(!tile('last-go'), 'a round left at its first card has nothing to go on with');
$('#start-btn').click(); answer(); B.ev('showSetup()');
ok($$('#map-tiles .tile-h').map(e => e.textContent).join() === 'Last hand,Saved hand,Learn,Read' && said('last-go') === 'Last handNouns, 2 of 3' && said('saved-go') === 'Saved handNouns, 2 of 4' && !$('.tile.is-wide'), 'the one left part-way, and the one saved');

// ---- ⋯ ----
const menu = () => ($('.tile-menu') ? [...$('.tile-menu').children].map(b => b.textContent).join() : null);
tile('last-more').click();
ok(menu() === 'From the start,Forget it' && tile('last-more').getAttribute('aria-expanded') === 'true' && B.ev('setupMenuOpen()'), '⋯: from the start, or forget it (and a redraw from another device waits)');
tile('saved-more').click();
ok($$('.tile-menu').length === 1 && $('.tile-menu').parentNode.contains(tile('saved-go')), 'the other’s: one at a time');
tile('saved-more').click();
ok(menu() === null, 'pressed again, it closes');
tile('last-more').click(); $('.tile-menu').dispatchEvent(new B.w.MouseEvent('click', { bubbles: true }));
ok(menu() === null && view() === 'setup', 'a tap beside it (on its clear sheet) closes it');
tile('last-more').click(); $('#italiano-strip').dispatchEvent(new B.w.MouseEvent('click', { bubbles: true }));
ok(menu() === null, 'anywhere else on the page too');
tile('last-more').focus(); tile('last-more').click(); esc();
ok(menu() === null && B.d.activeElement === tile('last-more'), 'Escape, and the focus is back on it');
tile('last-more').click(); $('[data-do="last-restart"]').click();
ok(view() === 'game' && B.ev('index') === 0 && B.ev('deck.length') === 3, 'From the start');
B.ev('showSetup()');
ok(menu() === null, 'its menu is closed when you come back');

// ---- Learn: Il percorso, at the goal you're on ----
const T = B.ev('today()'), first = B.ev("pcStates()[0].goals[0].cards.map(c => c[1])"), st = {}, srs = {};
first.slice(0, 49).forEach(k => { st[k] = { seen: 10, wrong: 0 }; srs[k] = { b: 5, d: T + 9, l: T - 1, rl: T - 1, rd: 4, h: '1111111111' }; });
B = boot({ 'flipcards-subject': 'adjectives', 'sostantivi-stats-v1': JSON.stringify(st), 'sostantivi-stats-v1:srs': JSON.stringify(srs) }, w => { w.matchMedia = q => ({ matches: /1360px/.test(q), addEventListener() {}, removeEventListener() {} }); });
ok(said('percorso') === 'Learn49 of 50Il percorso1 noun to go' && $('.tile-learn .ph-ring circle + circle'), `one to go (${said('percorso')})`);
ok($('.pc-spine') && !$('#pc-deck'), 'its deck put away at the window’s edge');
tile('percorso').click();
ok($('#pc-deck') && B.d.activeElement && B.d.activeElement.closest('#pc-deck'), 'a click: the deck comes out, and stays out');
$('#map-tiles').dispatchEvent(new B.w.MouseEvent('click', { bubbles: true }));
ok(!$('#pc-deck'), 'and a click elsewhere puts it away');
B.w.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
tile('percorso').click();
ok($('#pc-sheet'), 'a window with no edge for it: the sheet');
B.ev('closePathSheet()');

// ---- Read: the story to go on with ----
const read = o => { B.ev(`raccontiSave(RACCONTI_READ_KEY, ${JSON.stringify(o)}); drawNounMap()`); return [B.ev('storyNow().s.id'), said('story').replace(/^Read/, '')]; };
const ids = B.ev('RACCONTI.map(s => s.id)');
let now = read({ [ids[2]]: { p: 6, done: false, at: 5 }, [ids[0]]: { p: 0, done: true, reads: 1, at: 9 } });
ok(now[0] === ids[2] && /Paragraph \d+ of \d+$/.test(now[1]) && $('.tile-page > i > i'), `one left part-way, though another was finished since (${now[1]})`);
now = read({ [ids[0]]: { p: 0, done: true, reads: 1, at: 9 } });
ok(now[0] === ids[1] && /Not read yet$/.test(now[1]), `none part-way: the next you haven’t read (${now[1]})`);
now = read(Object.fromEntries(ids.map((id, i) => [id, { p: 0, done: true, reads: 1, at: 50 - i }])));
ok(now[0] === ids[ids.length - 1] && /Read it again$/.test(now[1]), `all read: the one longest ago (${now[1]})`);
read({ [ids[1]]: { p: 4, done: false, at: 5 } });
tile('story').click();
ok(view() === 'racconto' && B.ev('subject') === 'racconti' && B.ev('raccontoState.s.id') === ids[1] && B.ev('raccontoState.p') === 4, 'a click opens it at your place, from any section');
quiet('the tiles');

// ---- The gear ----
B = boot({ 'flipcards-subject': 'nouns' }, w => { w.speechSynthesis = w.speechSynthesis || { getVoices: () => [], speak() {}, cancel() {}, addEventListener() {} }; });
const box = $('#settings'), gear = $('#gear');
ok(box.hidden && gear.getAttribute('aria-expanded') === 'false' && !$('#bell'), 'a gear where the bell was, its menu closed');
gear.click();
ok(!box.hidden && gear.getAttribute('aria-expanded') === 'true' && /Back up my progress/.test(box.textContent) && /Restore from a file/.test(box.textContent) && !/Sign/.test(box.textContent), 'Settings: back up, restore; nobody signed in, so nothing to sign out of');
const auto = B.ev('audioPrefs.auto'), aloud = $('#settings [data-do="read-aloud"]');
if (aloud) { aloud.click(); ok(B.ev('audioPrefs.auto') === !auto && $('#settings [data-do="read-aloud"]').getAttribute('aria-checked') === String(!auto) && !box.hidden, 'Read answers aloud, switched, the menu staying'); }
else ok(!B.ev('speechAvailable()'), 'no voice here, so no switch for it');
B.ev('window.__saved = 0; backupProgress = () => { window.__saved++; }');
$('#settings [data-do="backup"]').click();
ok(B.ev('window.__saved') === 1, 'Back up my progress');
esc();
ok(box.hidden && B.d.activeElement === gear, 'Escape closes it, the focus back on the gear');
gear.click(); gear.click();
ok(box.hidden, 'the gear again closes it');
gear.click(); $('#section-pill').click();
ok(box.hidden && !$('#section-bar').hidden, 'opening the sections closes it');
quiet('the gear');
done();
