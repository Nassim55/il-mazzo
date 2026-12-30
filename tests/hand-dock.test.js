// The heading stays, the hand docks at the foot (Dec 2026, D1 of the canvas "Il Mazzo — the hand, apart from the
// heading"): in the setup view the paper band (masthead and Il mio italiano) sticks to the top, and your hand is a
// dock fixed to the window's foot; the map's panel is fixed between them (from 900px), the side column keeps clear
// of both. On a narrow screen the
// direction folds into one chip that opens the three, and Start says just Start (the count in .start-n).
const { boot, ok, done } = require('./harness');

const B = boot({ 'flipcards-subject': 'nouns' });
const d = B.d, w = B.w, ev = B.ev, c = d.getElementById('container');
const pos = id => w.getComputedStyle(d.getElementById(id)).position;

// ---- Where things are ----
ok(pos('setup-top') === 'sticky' && pos('table') === 'fixed' && d.getElementById('setup-top').contains(d.getElementById('table')),
   'the setup view: the heading band sticks to the top; the hand (still inside it) is fixed to the foot');
const order = [...d.querySelectorAll('.setup-top-inner > *')].map(e => e.className.split(' ')[0]);
ok(order.join() === 'masthead,it-strip,table', `the band's order is unchanged (${order.join(' → ')})`);
ok(ev('bandCover()') === 0 && ev('dockCover()') === 0, 'no layout here: nothing is covered, so nothing else moves (jsdom has no sizes)');

// ---- Start: the count in its own span ----
ev("clearHand(); updateReadout();");
const start = d.getElementById('start-btn');
ok(start.disabled && start.textContent === 'Add some nouns to start' && !start.querySelector('.start-n'), 'an empty hand: Start asks for nouns');
ev("topicsIn(['tempo']); updateReadout();");
const n = ev("NOUN_THEMES.find(t => t.key === 'tempo').nouns.length");
ok(start.textContent === `▶ Start · ${n} cards` && start.querySelector('.start-n').textContent === ` · ${n} cards`,
   'a hand: ▶ Start · N cards, the count in .start-n (hidden on a narrow dock)');
ok(d.querySelector('#table .hand-cards #card-count') && d.querySelector('#table .hand-unit').textContent === `nouns · ${n} cards`,
   'the count line reads as before; the cards part has a span of its own');
ok(ev("(() => { clearHand(); updateReadout(); return document.querySelector('#hand-fan [data-hand-add]').title; })()") === 'Tap ＋ Add on a topic above',
   'an empty hand points up at the map: Tap ＋ Add on a topic above (the empty card\'s tooltip since Dec 2026)');
ev("topicsIn(['tempo']); updateReadout();");

// ---- The dock keeps its place as the hand grows (Dec 2026, Nassim: everything stepped right past 100) ----
// Unseen digits (#count-room, drawn by CSS from data-room) make the count up to three digits, and Start carries its
// label with three 0s (data-size, a zero-height ::after), so the direction, Start and A spasso stay put.
const room = d.getElementById('count-room'), roomOf = sel => room.querySelector(sel).dataset.room;
const hold = k => ev(`(() => { deckTopics = null; selectedNouns.clear(); SUBJECTS.nouns.items.slice(0, ${k}).forEach(x => selectedNouns.add(x.noun)); updateReadout(); })()`);
ok(room && room.getAttribute('aria-hidden') === 'true' && room.textContent === '' && room.parentElement.classList.contains('hand-count'),
   'the room sits in the count, hidden from screen readers, with no text of its own');
for (const k of [1, 2, 9, 10, 99, 100, 104, 999, 1000]) {
  hold(k);
  const words = d.getElementById('selected-count').textContent, cards = d.getElementById('card-count').textContent;
  const fill = (shown, pad) => shown.length + pad.length === Math.max(3, shown.length) && /^0*$/.test(pad);
  ok(words === String(k) && fill(words, roomOf('.hand-big')) && fill(cards, roomOf('.hand-cards').slice(cards === '1' ? 1 : 0))
     && roomOf('.hand-unit') === (k === 1 ? '0' : '') && roomOf('.hand-cards').length === Math.max(0, 3 - cards.length) + (cards === '1' ? 1 : 0)
     && start.dataset.size === `▶ Start · ${'0'.repeat(Math.max(3, cards.length))} cards`,
     `${k} in the hand: the count made up to three digits (and a plural's s), Start sized for ${'0'.repeat(Math.max(3, cards.length))}`);
}
ok(d.querySelector('#table .hand-unit').textContent === `nouns · ${d.getElementById('card-count').textContent} cards`, 'the count line still reads as before');
ev('clearHand(); updateReadout();');
ok(start.dataset.size === '', 'an empty hand: Start sized by its own words');
ev("topicsIn(['tempo']); updateReadout();");

// ---- The direction as one chip ----
const chip = d.getElementById('dir-chip'), group = d.getElementById('direction-toggle');
const opt = k => group.querySelector(`[data-direction="${k}"]`);
ok(chip && chip.textContent === 'EN → IT' && chip.getAttribute('aria-expanded') === 'false' && chip.getAttribute('aria-controls') === 'direction-toggle',
   'the chip names the active direction, closed');
chip.click();
ok(group.classList.contains('dir-open') && chip.getAttribute('aria-expanded') === 'true' && d.activeElement === opt('en-it') && group.querySelectorAll('[data-direction]').length === 2, 'a tap opens the two, the active one focused');
opt('it-en').click();
ok(!group.classList.contains('dir-open') && chip.getAttribute('aria-expanded') === 'false' && chip.textContent === 'IT → EN' && ev('direction') === 'it-en' && d.activeElement === chip,
   'choosing one: it applies, the two close, the chip says it and has the focus back');
chip.click();
d.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
ok(!group.classList.contains('dir-open') && d.activeElement === chip && ev('direction') === 'it-en', 'Escape closes them, nothing changed');
chip.click();
d.querySelector('.masthead').click();
ok(!group.classList.contains('dir-open'), 'a click elsewhere closes them');
opt('en-it').click();
ok(chip.textContent === 'EN → IT' && ev('direction') === 'en-it', 'and back, straight from the two (a wide screen shows them all)');
const sp = d.getElementById('spasso-btn');
ok(sp && start.nextElementSibling === sp && !sp.closest('#direction-toggle') && !opt('spasso') && start.textContent.startsWith('▶ Start'),
   'Hands-free is not in the chip\'s list: its own round button sits right after Start (Dec 2026)');
const sheetRules = [...d.styleSheets].flatMap(sh => [...sh.cssRules]);
const phone = sheetRules.filter(r => r.media && /max-width: 600px/.test(r.media.mediaText)).flatMap(r => [...r.cssRules]);
ok(phone.some(r => /#table \.hand-side > \.spasso-btn/.test(r.selectorText || '') && r.style.getPropertyValue('grid-column') === '3'),
   'on a phone it takes a third column, beside Start');

// ---- The map's panel stays put (from 900px; jsdom applies no media queries, so read the rules) ----
const wide = [...d.styleSheets].flatMap(sh => [...sh.cssRules]).filter(r => r.media && /min-width: 900px/.test(r.media.mediaText)).flatMap(r => [...r.cssRules]);
const rule = sel => wide.find(r => r.selectorText && r.selectorText.replace(/\s+/g, ' ') === sel);
const pr = rule('.container[data-view="setup"] :is(.map-side, .map-layout > #map-panel)'), topic = rule('.container[data-view="setup"] .map-side > .endings');   // since Dec 30 2026 a column of cards, on the maps
ok(pr && pr.style.position === 'fixed' && /--band-h/.test(pr.style.top) && pr.style.getPropertyValue('max-height') === 'var(--room)' && /--band-h.*--dock-h/.test(pr.style.getPropertyValue('--room')) && pr.style.getPropertyValue('overflow-y') === 'auto'
   && topic && topic.style.getPropertyValue('overflow-y') === 'auto',
   'a wide screen: the column is fixed between the heading and the dock, and a topic opened in it scrolls inside itself');
// The cards on the right (Dec 2026): the fan sits under the column, the count, direction and Start before it. Since Dec 30
// 2026 it lies in the dock, and rises while you point at it or are on one of its cards
const fans = wide.filter(r => r.selectorText === '.container[data-view="setup"] #table .hand-fan'), sideR = rule('.container[data-view="setup"] #table .hand-side'), up = rule('.container[data-view="setup"] #table .hand-fan:is(:hover, :focus-within)');
const fanP = p => fans.map(r => r.style.getPropertyValue(p)).filter(Boolean).pop() || '';
ok(/360px/.test(fanP('flex')) && fanP('margin-left') === 'auto' && sideR && sideR.style.order === '-1', 'a wide screen: the cards sit at the dock\'s right, under the column; the count, direction and Start at its left');
ok(/translateY\(41px\) scale\(0\.62\)/.test(fanP('transform')) && up && up.style.transform === 'none', 'they lie in the dock, and rise when you point at them');
ok(ev('dockReach()') === 0 && d.getElementById('table').style.getPropertyValue('--dock-reach') === '0px' && !d.documentElement.style.getPropertyValue('--dock-reach'),
   'jsdom: no layout, so the cards reach nothing (set on the dock, not the root: a new value there restyled the whole page)');
ok(rule('.container[data-view="setup"] .map-layout:has(#map-panel)') && wide.some(r => /:has\(#map-panel\) #game-area/.test(r.selectorText || '') && r.style.getPropertyValue('margin-right') === '382px'),
   'the page beside it is one column, clear of it');
// Its own scroll survives a redraw of the same topic; another topic starts at its top
Object.defineProperty(w.HTMLElement.prototype, 'scrollTop', { configurable: true, get() { return this._st || 0; }, set(v) { this._st = v; } });
const mp = () => d.getElementById('map-panel');
d.querySelector('.map-row[data-topic="cibo"] .map-head').click();
mp().scrollTop = 150;
const was = mp();
mp().querySelector('[data-map-noun]').click();
ok(mp() !== was && mp().scrollTop === 150 && ev('mapOpen') === 'cibo', 'a tap on a word in the open topic redraws the panel where it was');
mp().scrollTop = 150;
d.querySelector('.map-row[data-topic="casa"] .map-head').click();
ok(ev('mapOpen') === 'casa' && mp().scrollTop === 0, `opening another topic starts it at its top (${ev('mapOpen')}, ${mp().scrollTop})`);
delete w.HTMLElement.prototype.scrollTop;
ev("mapOpen = null; topicsIn(['tempo']); updateReadout();");

// ---- The page dissolves under your hand (Dec 2026, D of the canvas "Il Mazzo — the fade above your hand", then a dissolve) ----
// The fade is the page itself (its cream and its own grain): a flat patch (the old fade) showed as a paler box with hard
// sides, and D's deeper paper the window's full width showed as a band in the empty margins. It spans the column, its
// sides softened. The dock's paper is ::after, over it; #table paints nothing itself.
const all = [...d.styleSheets].flatMap(sh => [...sh.cssRules]);
const top = sel => all.filter(r => r.selectorText && r.selectorText.replace(/\s+/g, ' ') === sel);
const prop = (rules, p) => rules.map(r => r.style.getPropertyValue(p)).filter(Boolean).pop() || '';
const tray = top('.container[data-view="setup"] #table::before'), paper = top('.container[data-view="setup"] #table::after'), dockR = top('.container[data-view="setup"] #table');
ok(/var\(--grain\)/.test(prop(tray, 'background')) && /var\(--cream\)/.test(prop(tray, 'background')) && /fixed/.test(prop(tray, 'background-attachment')) && prop(tray, 'background-blend-mode') === 'multiply',
   'the fade is the page itself: its cream and its own grain, lined up with it');
ok(prop(tray, 'left') === '-24px' && prop(tray, 'right') === '-24px' && /^0(px)?$/.test(prop(tray, 'bottom')) && /--tray-h/.test(prop(tray, 'top')),
   'it spans the column (24px past each side), down to the window\'s foot behind the dock: no band across the margins');
const mask = prop(tray, 'mask-image');
ok(/^linear-gradient\(transparent/.test(mask) && /--tray-h/.test(mask) && /linear-gradient\(to right, transparent/.test(mask) && /intersect/.test(prop(tray, 'mask-composite')) && prop(tray, 'z-index') === '-2',
   'it fades in from nothing, its sides softened (two masks intersecting), under the dock\'s paper');
ok(/--dock-reach/.test(prop(dockR, '--tray-h')) && /--dock-h/.test(prop(dockR, '--tray-h')),
   'it reaches the top of your cards: its height is how far they rise above the dock');
ok(prop(paper, 'background') === 'var(--paper)' && prop(paper, 'z-index') === '-1' && /14px/.test(prop(paper, 'border-radius')),
   'the dock\'s paper, edge and rounded top are ::after, over the tray');
ok(/transparent/.test(prop(dockR, 'border')) && !dockR.some(r => r.style.getPropertyValue('background')),
   '#table paints nothing itself (its border stays, transparent, so nothing inside it moves)');
ok(/var\(--grain\)/.test(prop(top('body::before'), 'background-image')), 'the page\'s grain and the tray\'s are the same one');
// The gap above the floating band (from 601px) is masked the same way: flat cream showed as a paler strip over the page's grain (Dec 2026)
const nested = sel => [...d.styleSheets].flatMap(sh => [...sh.cssRules]).flatMap(r => r.cssRules ? [...r.cssRules] : [r]).filter(r => r.selectorText && r.selectorText.replace(/\s+/g, ' ') === sel);
const gap = nested('.container[data-view="setup"] .setup-top::before');
ok(gap.length && /var\(--grain\)/.test(prop(gap, 'background')) && /var\(--cream\)/.test(prop(gap, 'background')) && /fixed/.test(prop(gap, 'background-attachment')) && prop(gap, 'background-blend-mode') === 'multiply',
   'the gap above the band is the page itself too: its cream and its grain, lined up with it');

// ---- Only in the setup view ----
start.click();
ok(c.dataset.view === 'game' && w.getComputedStyle(d.getElementById('setup-top')).display === 'none', 'in a round the band and the dock are gone');
d.getElementById('change-btn').click();
ok(c.dataset.view === 'setup' && pos('table') === 'fixed' && d.getElementById('dir-chip').textContent === 'EN → IT', 'back at the setup, the dock again');
ok(B.errors.length === 0, 'no errors');
done();
