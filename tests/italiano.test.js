// Il mio italiano (Nov 2026): progress across every section, counted in words, not cards — a strip at the foot
// of the shared heading, and the full view behind its tiles (each opens its own part; Dec 2026). A word counts once, whatever section teaches it;
// understood = known in any direction, can say = known English → Italian; sentences add no words, but the words in
// a sentence you've got right count as used; grammar is a list of patterns, solid at 80% known English → Italian.
const { boot, ok, done } = require('./harness');

const B = boot({ 'flipcards-subject': 'nouns' });
const { d, ev } = B;
const strip = () => d.getElementById('italiano-strip').textContent.replace(/\s+/g, ' ').trim();
ok(B.errors.length === 0 && /^Il mio italiano/.test(strip()) && /Your words will gather here/.test(strip()) && !d.querySelector('#italiano-strip [data-it-tile]'),
   'a fresh start: the strip says your words will gather here — no row of zeros');
ok(ev('italianoWords().length') > 1900 && ev("italianoWords().filter(w => w.id === 'rosso').length") === 1 && ev("italianoWords().find(w => w.id === 'rosso').refs.length") === 2,
   'every word once: rosso is one word, taught as a noun and an adjective');

// Known records: right 10 times out of 10, on 3 different days
const knowIt = (subj, dir, keys) => ev(`(() => {
  const k = SUBJECTS[${JSON.stringify(subj)}].statsKeys[${JSON.stringify(dir)}];
  const st = JSON.parse(localStorage.getItem(k) || '{}'), srs = JSON.parse(localStorage.getItem(k + ':srs') || '{}');
  for (const key of ${JSON.stringify(keys)}) { st[key] = { seen: 10, wrong: 0 }; srs[key] = { h: '1111111111', b: 3, rd: 3 }; }
  localStorage.setItem(k, JSON.stringify(st)); localStorage.setItem(k + ':srs', JSON.stringify(srs));
})()`);
knowIt('nouns', 'en-it', ['casa']);
knowIt('nouns', 'it-en', ['rosso']);
knowIt('adjectives', 'en-it', ['rosso']);
knowIt('adjectives', 'it-en', ['bello']);
knowIt('numeri', 'en-it', ['n20']);
knowIt('possessives', 'en-it', ev("SUBJECTS.possessives.themes[0].nouns"));
knowIt('mipiace', 'en-it', ['non-ti-piace-il-caffe']);
ev('renderItalianoStrip()');
const s = ev('italianoStats()');
ok(s.understood === 4 && s.say === 3, `understood ${s.understood} (casa, rosso once — a noun one way, an adjective the other — bello, venti) — can say ${s.say} (casa, rosso, venti: the ones known English → Italian)`);
ok(s.cover > 0 && s.cover < s.ceiling && Math.abs(s.ceiling - 0.568) < 0.01, `everyday Italian: ${(s.cover * 100).toFixed(2)}% so far, of a possible ${(s.ceiling * 100).toFixed(1)}% with every word in Il Mazzo`);
ok(s.solid === 1 && s.patterns.length === 50 && s.patterns.find(x => x.state === 'solid').label === ev('SUBJECTS.possessives.themes[0].label'),
   `grammar: ${s.solid} of ${s.patterns.length} patterns solid — the Possessivi topic known in full`);
ok(s.used >= 2 && s.kinds.find(k => k.k === 'number words').n === 1, `"Non ti piace il caffè?" got right: its words count as used (${s.used}) — and venti counts as a number word`);
// The strip as tiles (Dec 2026, B of the canvas "Il Mazzo — polishing the heading"): a caption over each number
const tileText = cls => d.querySelector(`#italiano-strip .${cls}`).textContent.replace(/\s+/g, ' ').trim();
ok(tileText('it-lead') === 'Il mio italiano' && d.querySelectorAll('#italiano-strip .it-tile').length === 6 && !d.querySelector('#italiano-strip a, #italiano-strip .ghost'),
   'the strip: Il mio italiano, then five tiles — no Details link');
ok(d.querySelectorAll('#italiano-strip button.it-door[data-it-tile][aria-haspopup="dialog"]').length === 5 && !d.querySelector('#italiano-strip .it-lead button'),
   'every tile is a button into the full view; the name is not');
ok(/^Understood4 words$/.test(ev("document.querySelectorAll('#italiano-strip .it-words')[0].textContent")) && /^You can say3 words$/.test(ev("document.querySelectorAll('#italiano-strip .it-words')[1].textContent"))
   && /^Everyday Italian\d+%$/.test(tileText('it-cover')) && /^This week[+-]?\d+$/.test(tileText('it-week')) && tileText('it-gram') === 'Grammar patterns1/50',
   `each tile: ${strip().slice(0, 140)}…`);
ok(d.querySelectorAll('#italiano-strip .it-dots i').length === 50 && d.querySelectorAll('#italiano-strip .it-dots i.solid').length === 1
   && d.querySelector('#italiano-strip .it-gram').title === `1 solid · ${s.patterns.filter(x => x.state === 'learning').length} learning · ${s.patterns.filter(x => x.state === 'new').length} not yet`,
   'grammar: a dot per pattern, the solid first — and the counts on hover');

// ---- The full view, opened from a tile at its own part (Dec 2026, A of the canvas "Il Mazzo — where Details goes") ----
const door = t => d.querySelector(`#italiano-strip [data-it-tile="${t}"]`);
const here = () => [...d.querySelectorAll('#italiano-panel .it-block.is-here h3')].map(h => h.textContent).join(' · ');
door('understood').click();
const panel = d.getElementById('italiano-panel');
ok(!!panel && [...panel.querySelectorAll('h3')].map(h => h.textContent).join(' · ') === 'Words · How much Italian · Over time · Grammar' && panel.querySelector('.it-sheet').getAttribute('aria-modal') === 'true',
   'a tile opens the full view: Words · How much Italian · Over time · Grammar');
ok(here() === 'Words', 'Understood opens it at Words');
ok(/of [\d,]+ in Il Mazzo/.test(panel.textContent) && /The 500 most common/.test(panel.textContent) && panel.querySelectorAll('.it-chip').length === 50 && panel.querySelectorAll('.it-chip.solid').length === 1,
   'every word in Il Mazzo, the milestones, and all 50 patterns — one solid');
ok(d.activeElement && d.activeElement.id === 'it-close', 'focus starts on its close button');
panel.dispatchEvent(new d.defaultView.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
ok(!d.getElementById('italiano-panel') && d.activeElement === door('understood'), 'Escape closes it, back to the tile that opened it');
const parts = [['say', 'Words'], ['cover', 'How much Italian'], ['week', 'Over time'], ['gram', 'Grammar']].map(([t, h]) => {
  door(t).click();
  const got = here();
  d.getElementById('it-close').click();
  return got === h && d.activeElement === door(t);
});
ok(parts.every(Boolean), 'You can say → Words, Everyday Italian → How much Italian, This week → Over time, Grammar patterns → Grammar — and × goes back to each tile');
door('gram').click();
ev('renderItalianoStrip()');   // the strip redrawn under the open view (progress from another device)
d.getElementById('it-close').click();
ok(d.activeElement === door('gram'), 'redrawn meanwhile: focus still finds the Grammar tile');
ok(!/\b(sync|synced|syncing|offline)\b/i.test(strip()), 'and nothing in it speaks of syncing');

// ---- The slimmer heading ----
ok(d.querySelector('#hand .hand-count .hand-title').textContent === 'La tua mano' && !d.querySelector('#hand .hand-sub'), 'La tua mano: a label on the count\'s row, no subtitle');
ev("clearHand(); topicsIn([SUBJECTS.nouns.themes[0].key]); updateReadout();");
ok(/^▶ Start · \d+ cards?$/.test(d.getElementById('start-btn').textContent), `Start, shorter: ${d.getElementById('start-btn').textContent}`);
ok(B.errors.length === 0, 'no errors');
done();
