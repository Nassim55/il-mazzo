// Il mio italiano (Nov 2026): progress across every section, counted in words, not cards — a strip at the foot
// of the shared heading, and the full view behind its tiles (each opens its own view; Dec 2026). A word counts once, whatever section teaches it;
// understood = known in any direction (Everyday Italian, This week); the two totals are the two directions (Dec 17 2026):
// English → Italian (can say) and Italian → English; sentences add no words, but the words in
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
ok(s.itEn === 2 && s.onlyItEn === 1 && s.onlyEnIt === 2, `Italian → English ${s.itEn} (rosso, bello); ${s.onlyItEn} known only that way (bello), ${s.onlyEnIt} only English → Italian (casa, venti)`);
ok(s.cover > 0 && s.cover < s.ceiling && Math.abs(s.ceiling - 0.567) < 0.01, `everyday Italian: ${(s.cover * 100).toFixed(2)}% so far, of a possible ${(s.ceiling * 100).toFixed(1)}% with every word in Il Mazzo`);
// Phrases weigh nothing (Dec 2026, as Bộ Bài): wordfreq can only guess a phrase from its words, far too high (anche se came out at 1,830 per million)
ok(ev(`Object.keys(IT_WEIGHTS).filter(k => /\\s/.test(k))`).length === 0 && ['anche-se', 'qualche-volta', 'di-solito', 'fare male', 'stare bene'].every(k => !ev(`IT_WEIGHTS[${JSON.stringify(k)}]`))
   && ev(`IT_WEIGHTS.weekend > 0 && IT_WEIGHTS.essere > IT_WEIGHTS.avere`),
   'phrases (anche se, qualche volta, fare male…) weigh nothing; single words keep their weight (weekend, essere over avere)');
ok(s.solid === 1 && s.patterns.length === 50 && s.patterns.find(x => x.state === 'solid').label === ev('SUBJECTS.possessives.themes[0].label'),
   `grammar: ${s.solid} of ${s.patterns.length} patterns solid — the Possessivi topic known in full`);
ok(s.used >= 2 && s.kinds.find(k => k.k === 'number words').n === 1, `"Non ti piace il caffè?" got right: its words count as used (${s.used}) — and venti counts as a number word`);
// The strip as tiles (Dec 2026, B of the canvas "Il Mazzo — polishing the heading"): a caption over each number
const door0 = t => d.querySelector(`#italiano-strip .it-words[data-it-tile="${t}"]`);
const tileText = cls => d.querySelector(`#italiano-strip .${cls}`).textContent.replace(/\s+/g, ' ').trim();
ok(tileText('it-lead') === 'Il mio italiano' && d.querySelectorAll('#italiano-strip .it-tile').length === 6 && !d.querySelector('#italiano-strip a, #italiano-strip .ghost'),
   'the strip: Il mio italiano, then five tiles — no Details link');
ok(d.querySelectorAll('#italiano-strip button.it-door[data-it-tile][aria-haspopup="dialog"]').length === 5 && !d.querySelector('#italiano-strip .it-lead button'),
   'every tile is a button into the full view; the name is not');
ok(/^English → Italian3 words$/.test(ev("document.querySelectorAll('#italiano-strip .it-words')[0].textContent")) && /^Italian → English2 words$/.test(ev("document.querySelectorAll('#italiano-strip .it-words')[1].textContent"))
   && door0('en-it') && door0('it-en')
   && /^Everyday Italian\d+%$/.test(tileText('it-cover')) && /^This week[+-]?\d+$/.test(tileText('it-week')) && tileText('it-gram') === 'Grammar patterns1/50',
   `each tile: ${strip().slice(0, 140)}…`);
// The two totals carry a line like This week's (Dec 2026, Nassim): twelve weeks each, in the panel chart's colours
const totalSpark = i => d.querySelectorAll('#italiano-strip .it-words')[i].querySelector('svg.it-spark path');
ok([0, 1].every(i => totalSpark(i) && (totalSpark(i).getAttribute('d').match(/[ML]/g) || []).length === 12)
   && [0, 1].every(i => totalSpark(i).getAttribute('stroke') === 'var(--olive)')
   && d.querySelectorAll('#italiano-strip .it-words svg[aria-hidden="true"]').length === 2 && d.querySelectorAll('#italiano-strip .it-words.it-long').length === 0
   && (d.querySelector('#italiano-strip .it-week svg.it-spark path').getAttribute('d').match(/[ML]/g) || []).length === 8,
   'the two directions: a line each over twelve weeks, olive like This week\'s; This week keeps its eight');
ok(ev("(() => { const s = italianoStats(); italianoKept = () => ({ ...s, say: 1234 }); renderItalianoStrip(); const long = document.querySelectorAll('#italiano-strip .it-words.it-long').length; italianoKept = null; renderItalianoStrip(); return long; })()") === 1
   && /^English → Italian3 words$/.test(ev("document.querySelectorAll('#italiano-strip .it-words')[0].textContent")),
   'a four-figure total is marked long (its line gives way sooner)');
// On a phone, two rows (Dec 2026, Nassim chose A of the canvas "the figures on a phone"): the totals side by side,
// then the other three under short captions; nothing to swipe, and the card keeps a foot under it.
// jsdom applies no media queries, so read the phone's rules
const phoneRules = [...d.styleSheets].flatMap(sh => [...sh.cssRules]).filter(r => r.media && /max-width: 600px/.test(r.media.mediaText)).flatMap(r => [...r.cssRules]);
const phoneRule = sel => phoneRules.filter(r => (r.selectorText || '').replace(/\s+/g, ' ').split(', ').includes(sel));
const phoneProp = (sel, prop) => phoneRule(sel).map(r => r.style.getPropertyValue(prop)).filter(Boolean).pop() || '';
ok(phoneProp('#setup-top .it-strip', 'grid-template-columns') === 'repeat(6, minmax(0, 1fr))' && !phoneProp('#setup-top .it-strip', 'display') && !phoneProp('#setup-top .it-strip', 'overflow-x')
   && phoneProp('#setup-top .it-words', 'grid-column') === 'span 3' && ['it-cover', 'it-week', 'it-gram'].every(c => phoneProp(`#setup-top .${c}`, 'grid-column') === 'span 2')
   && phoneProp('#setup-top .it-strip > .it-empty', 'grid-column') === '1 / -1' && phoneProp('.container[data-view="setup"] .setup-top', 'padding-bottom') === '14px',
   'a phone: the strip is two rows — the totals over the other three — with no swipe, and 14px of card under it');
ok(phoneProp('#setup-top .it-cap-more', 'display') === 'none' && phoneProp('#setup-top .it-week .it-spark', 'display') === 'none' && phoneProp('#setup-top .it-dots', 'display') === 'none'
   && phoneProp('#setup-top .it-cover .it-bar', 'display') === 'none' && !phoneProp('#setup-top .it-words .it-spark', 'display')
   && [...d.querySelectorAll('#italiano-strip .it-cap-more')].map(x => x.textContent).join('|') === 'glish|alian|alian|glish| Italian| patterns',
   'a phone: the totals read EN → IT and IT → EN; Everyday, This week and Grammar show numbers only under short captions; the totals keep their lines');
ok(d.querySelectorAll('#italiano-strip .it-dots i').length === 50 && d.querySelectorAll('#italiano-strip .it-dots i.solid').length === 1
   && d.querySelector('#italiano-strip .it-gram').title === `1 solid · ${s.patterns.filter(x => x.state === 'learning').length} learning · ${s.patterns.filter(x => x.state === 'new').length} not yet`,
   'grammar: a dot per pattern, the solid first — and the counts on hover');

// ---- Each tile opens its own view (Dec 2026, Nassim: every tile opened the same page) ----
const door = t => d.querySelector(`#italiano-strip [data-it-tile="${t}"]`);
const view = () => d.getElementById('it-view');
const shown = () => { const t = d.querySelector('#italiano-panel [role="tab"][aria-selected="true"]'); return t ? t.dataset.itView : null; };
const viewText = () => view().textContent.replace(/\s+/g, ' ').trim();
door('en-it').click();
const panel = d.getElementById('italiano-panel');
ok(!!panel && panel.querySelector('.it-sheet').getAttribute('aria-modal') === 'true'
   && [...panel.querySelectorAll('[role="tab"]')].map(t => t.textContent).join(' · ') === 'English → Italian · Italian → English · Everyday Italian · This week · Grammar patterns'
   && panel.querySelectorAll('[role="tabpanel"]').length === 1,
   'a tile opens the full view: a tab per tile, in the tiles\' own captions, and one view at a time');
ok(shown() === 'en-it' && view().getAttribute('aria-labelledby') === 'it-tab-en-it' && d.getElementById('it-tab-en-it').tabIndex === 0,
   'English → Italian opens on English → Italian');
ok(/^3\s*words you know English → Italian, of [\d,]+ in Il Mazzo/.test(viewText()) && view().querySelectorAll('.it-row').length === 5
   && /nouns\s*2 of [\d,]+/.test(viewText()) && /adjectives\s*0 of/.test(viewText()) && /number words\s*1 of \d+/.test(viewText())   // rosso is one word, of the kind it was first met as
   && /1 more you know Italian → English but not yet this way/.test(viewText()) && /used in a sentence you got right/.test(viewText()),
   `English → Italian in full: of every word, by kind, the one known only the other way, and the words used in sentences — ${viewText().slice(0, 120)}…`);
// By kind to one scale (Dec 2026, Nassim): each bar as long as its kind is big, filled by the words known
const kindBars = () => [...view().querySelectorAll('.it-row')].map(r => { const b = r.querySelector('.it-bar'); return { name: r.querySelector('.it-row-name').textContent, track: b.style.width, fill: b.firstElementChild.style.width }; });
const most = Math.max(...s.kinds.map(k => k.total)), pc = x => `${parseFloat((x * 100).toFixed(1))}%`;   // as the style reads it back (19.0% → 19%)
ok(kindBars().every((b, i) => { const k = s.kinds[i]; return b.name === k.k && b.track === (k.total === most ? '' : pc(k.total / most)) && b.fill === pc(k.say / k.total); })
   && kindBars().filter(b => b.track === '').length === 1 && kindBars().find(b => b.name === 'nouns').track === '',
   `English → Italian by kind: one scale — the biggest kind (nouns) spans the column, the others ${kindBars().slice(1).map(b => `${b.name} ${b.track}`).join(', ')}`);
ok(d.activeElement && d.activeElement.id === 'it-close', 'focus starts on its close button');
panel.dispatchEvent(new d.defaultView.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
ok(!d.getElementById('italiano-panel') && d.activeElement === door('en-it'), 'Escape closes it, back to the tile that opened it');

door('it-en').click();
ok(shown() === 'it-en' && /^2\s*words you know Italian → English/.test(viewText()) && /2 more you know English → Italian but not yet this way/.test(viewText()) && view().querySelectorAll('.it-row').length === 5
   && /nouns\s*1 of/.test(viewText()) && /adjectives\s*1 of/.test(viewText()),
   'Italian → English: its own number, by kind, and the two words known only English → Italian');
ok(kindBars().every((b, i) => { const k = s.kinds[i]; return b.track === (k.total === most ? '' : pc(k.total / most)) && b.fill === pc(k.itEn / k.total); }),
   'Italian → English by kind: the same scale, filled by the words known that way');
d.getElementById('it-close').click();

door('cover').click();
const next = [...view().querySelectorAll('.it-next li')];
ok(shown() === 'cover' && /of everyday Italian/.test(viewText()) && /The 500 most common/.test(viewText()) && /The 2,000 most common/.test(viewText())
   && next.length === 10 && next[0].querySelector('.it-next-it').textContent === 'essere' && /^to be/.test(next[0].querySelector('.it-next-en').textContent)
   && /^\+\d+\.\d+%$/.test(next[0].querySelector('.it-count').textContent) && !next.some(li => li.querySelector('.it-next-it').textContent === 'la casa'),
   `Everyday Italian: the milestones, and the ten commonest words not yet known — ${next.slice(0, 3).map(li => li.textContent).join(' | ')}`);
d.getElementById('it-close').click();

door('week').click();
ok(shown() === 'week' && /words understood this week/.test(viewText()) && /you can say/.test(viewText()) && view().querySelector('svg.it-chart')
   && [...view().querySelectorAll('.it-row .it-row-name')].map(x => x.textContent).join(',') === 'nouns,verbs,adjectives,adverbs',
   'This week: the gain, where it came from by kind, and the twelve weeks');
d.getElementById('it-close').click();

door('gram').click();
ok(shown() === 'gram' && /^1\/50\s*grammar patterns solid/.test(viewText()) && view().querySelectorAll('.it-prow').length === 50 && view().querySelectorAll('.it-prow.solid').length === 1
   && view().querySelector('.it-prow.solid .it-count').textContent === `${s.patterns.find(x => x.state === 'solid').total}/${s.patterns.find(x => x.state === 'solid').total}`,
   'Grammar patterns: every pattern a row, with how much of it is known — one solid');
d.getElementById('it-close').click();
ok(d.activeElement === door('gram'), '× goes back to the tile');

// The tabs move between the views, by click and by the arrows
door('en-it').click();
d.getElementById('it-tab-cover').click();
ok(shown() === 'cover' && /of everyday Italian/.test(viewText()) && view().getAttribute('aria-labelledby') === 'it-tab-cover', 'a tab shows its own view');
d.getElementById('it-tab-cover').dispatchEvent(new d.defaultView.KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
ok(shown() === 'week' && d.activeElement && d.activeElement.id === 'it-tab-week', '→ moves to the next tab, focus with it');
d.getElementById('it-tab-week').dispatchEvent(new d.defaultView.KeyboardEvent('keydown', { key: 'End', bubbles: true }));
d.activeElement.dispatchEvent(new d.defaultView.KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
ok(shown() === 'en-it', 'End, then → wraps round to the first');
d.getElementById('it-close').click();
ok(d.activeElement === door('en-it'), 'and closing still goes back to the tile that opened it');
door('gram').click();
ev('renderItalianoStrip()');   // the strip redrawn under the open view (progress from another device)
d.getElementById('it-close').click();
ok(d.activeElement === door('gram'), 'redrawn meanwhile: focus still finds the Grammar tile');
ok(!/\b(sync|synced|syncing|offline)\b/i.test(strip()), 'and nothing in it speaks of syncing');

// ---- The slimmer heading ----
ok(d.querySelector('#hand .hand-count .hand-title').textContent === 'La mia mano' && !d.querySelector('#hand .hand-sub'), 'La mia mano: a label on the count\'s row, no subtitle');
ev("clearHand(); topicsIn([SUBJECTS.nouns.themes[0].key]); updateReadout();");
ok(/^▶ Start · \d+ cards?$/.test(d.getElementById('start-btn').textContent), `Start, shorter: ${d.getElementById('start-btn').textContent}`);
ok(B.errors.length === 0, 'no errors');
done();
