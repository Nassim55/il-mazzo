// Avverbi e congiunzioni — the little words: when, where, how much, how; yes, no and maybe;
// question words; and, but, or; the words that link two clauses. A word section like the
// others: La mappa, the known score, your most missed — with a chart of where they go and the traps.
const { boot, ok, done } = require('./harness');

let B = boot({ 'flipcards-subject': 'avverbi' });
const { d, ev } = B;
ok(B.errors.length === 0 && B.warns.length === 0, 'loads cleanly — every word ranked and in a topic, no English prompt or Italian word twice');
const tabs = [...d.querySelectorAll('#subject-toggle .mode-option, #subject-toggle .family-go')].map(b => (b.querySelector('.section-name') || b.querySelector('.family-name') || b).textContent.trim());   // Racconti (Nov 2026): a family of one, opened from its name
ok(tabs.length === 11 && tabs[4] === 'Adverbs and conjunctions' && tabs[5] === 'Numbers' && tabs[3] === 'Past participles' && d.getElementById('app-title').textContent === 'Adverbs and conjunctions', 'a section of its own, in Parole after the verbs (Present tense, Past participles), before Numbers');
ok(ev('AVV_ITEMS.length') === 303 && ev('AVV_ORDER.length') === 303 && ev('AVV_ORDER.slice(0, 4).join()') === 'e,non,che-cong,ma', `303 words, most common first (${ev('AVV_ORDER.slice(0, 6).map(k => AVV_ITEMS.find(n => n.noun === k).it).join(", ")')}…)`);
const map = d.getElementById('noun-map');
ok(map.querySelectorAll('.map-row').length === 6 && ['freq1', 'freq2', 'freq3', 'freq4', 'freq5', 'freq6'].every(k => map.querySelector(`.map-row[data-topic="${k}"]`))
   && ev("SUBJECTS.avverbi.themes.map(t => t.label + ' ' + t.nouns.length).join()") === '1–50 50,51–100 50,101–150 50,151–200 50,201–250 50,251–303 53' && ev("SUBJECTS.avverbi.themes[0].nouns.slice(0, 4).join()") === 'e,non,che-cong,ma',
   'The map, a line per 50 by frequency: the 50 most common (e, non, che, ma…), then four more of 50 and the last 53');
d.getElementById('rules-btn').click();
ok(d.querySelector('#chart-overlay .endings-title').textContent === 'The little words' && /Non comes first/.test(d.getElementById('chart-overlay').textContent) && /An accent changes the word/.test(d.getElementById('chart-overlay').textContent),
   'its chart, from The rules by the title: where they go, and the traps');
d.getElementById('chart-close').click();

// ---- Answers ----
const chk = (k, guess, itToEn = false) => B.w.eval(`checkPhraseAnswer(${JSON.stringify(guess)}, cardsForItem(AVV_ITEMS.find(n => n.noun === ${JSON.stringify(k)}))[0], ${itToEn}).correct`);
ok(chk('adesso', 'ora') && chk('qui', 'qua') && chk('solo-avv', 'soltanto') && chk('neanche', 'nemmeno') && chk('e', 'ed') && chk('quindi', 'dunque') && chk('o', 'oppure'),
   'where two words mean the same, either is right: adesso/ora, qui/qua, solo/soltanto, neanche/nemmeno, e/ed, quindi/dunque, o/oppure');
ok(chk('perché', 'perche') && chk('più', 'piu') && chk('anche-se', 'anche se'), 'accents don\'t count; two-word ones work');
ok(!chk('dopo', 'poi') && !chk('ma', 'però') && !chk('lì', 'qui'), 'near misses don\'t pass: poi for dopo, però for ma');
ok(chk('ancora', 'still', true) && chk('ancora', 'again', true) && chk('più', 'no longer', true) && chk('affatto', 'at all', true) && !chk('ancora', 'already', true),
   'Italian → English: any of its senses — ancora is still, yet, again; not already');
ev("selectedNouns = new Set(['finché']); updateReadout();");
d.getElementById('start-btn').click();
d.getElementById('answer').value = 'finche'; d.getElementById('submit').click();
ok(/aspetto finché non arrivi/i.test(d.getElementById('feedback').textContent), 'after answering, its note: where it comes from, and an example');

// ---- Your most missed: small words too; the right twins ----
B = boot({ 'flipcards-subject': 'avverbi', 'avverbi-stats-v1': JSON.stringify({ sempre: { seen: 4, wrong: 2 } }) });
ok(B.d.querySelector('#pale .pale-more').textContent === 'Your most missed word' && B.ev("mostMissed().map(c => `${c.s}:${c.key}`).join()") === 'avverbi:sempre', 'a small word you keep missing is among your most missed');
B = boot({ 'flipcards-subject': 'avverbi', 'sostantivi-stats-v1': JSON.stringify({ piano: { seen: 3, wrong: 0 } }), 'racconto-stats-v1': JSON.stringify({ spesso: { seen: 2, wrong: 1 } }) });
const pianoBefore = JSON.stringify(B.ev("seedSrs('nouns', 'en-it').piano"));
B.ev("selectedNouns = new Set(['piano-avv', 'spesso']); updateReadout();");
B.d.getElementById('start-btn').click();
for (let i = 0; i < 2; i++) { B.d.getElementById('answer').value = B.ev('deck[index].italian'); B.d.getElementById('submit').click(); B.d.getElementById('submit').click(); }
ok(JSON.stringify(B.ev("loadSrs('nouns', 'en-it').piano")) === pianoBefore, 'piano, slowly, keeps its own schedule — not the floor\'s');

// ---- Known, on the map ----
B = boot({ 'flipcards-subject': 'avverbi' });
B.ev(`(() => { const t0 = today(); for (let i = 0; i < 3; i++) srsAnswer('avverbi', 'en-it', 'sempre', true); today = () => t0 + 1; srsAnswer('avverbi', 'en-it', 'sempre', true); today = () => t0 + 2; srsAnswer('avverbi', 'en-it', 'sempre', true); today = () => t0; document.getElementById('noun-map').innerHTML = nounMapInner(); })()`);
const band = B.ev("SUBJECTS.avverbi.themes.find(t => t.nouns.includes('sempre')).key");
ok(B.d.querySelector(`.map-row[data-topic="${band}"] .map-cell.known`) && /^sempre — always: /.test(B.d.querySelector(`.map-row[data-topic="${band}"] .map-cell.known`).title), `right 5 times, on 3 different days: sempre is known, dotted on the map (in ${band})`);
ok(['avverbi-stats-v1', 'avverbi-stats-iten-v1', 'avverbi-stats-listen-v1', 'avverbi-stats-v1:srs', 'avverbi-assoc-v1'].every(k => B.ev(`syncedKeys().has(${JSON.stringify(k)})`)), 'its progress syncs');
ok(B.errors.length === 0, 'no errors along the way');
// ---- Each card's English leads with the meaning the word has most often (Nov 2026) ----
const firsts = B.ev("Object.fromEntries(AVV_DATA.map(p => [p.key, p.en.split(' / ')[0]]))");
const lead = { 'perché': 'because', 'come': 'like', 'così': 'like this', 'piano-avv': 'slowly', 'però': 'but', 'abbastanza': 'quite', 'forte-avv': 'hard', 'stasera': 'tonight', 'sicuramente': 'definitely', 'soprattutto': 'above all', 'inoltre': 'moreover', 'anche-se': 'even though', 'ancora': 'still', 'molto-avv': 'very' };
const wrongLead = Object.entries(lead).filter(([k, w]) => firsts[k] !== w);
ok(wrongLead.length === 0, `each leads with its commonest meaning — perché because, come like, piano slowly, però but${wrongLead.length ? ' — not: ' + wrongLead.map(([k]) => k).join(', ') : ''}`);
const dup = B.ev("AVV_DATA.filter(p => { const en = p.en.split(' / ').map(x => x.toLowerCase()); return new Set(en).size !== en.length || (p.enAlts || []).some(a => en.includes(a.toLowerCase())); }).map(p => p.key)");
ok(dup.length === 0, `no meaning listed twice, on the card or among the other accepted answers${dup.length ? ' — ' + dup.join(', ') : ''}`);
ok(B.ev("AVV_ITEMS.find(n => n.noun === 'perché').example[0]") === 'Mangio perché ho fame.' && B.ev("AVV_ITEMS.find(n => n.noun === 'come').example[1]") === 'You talk like my mother!',
   'and the example shows that meaning: Mangio perché ho fame; Parli come mia madre');
// ---- One word per meaning on the front (Dec 16 2026): a meaning two cards show can't be told apart ----
const clashes = B.ev("(() => { const m = {}; for (const p of AVV_DATA) for (const e of p.en.split(' / ')) (m[e.toLowerCase()] = m[e.toLowerCase()] || []).push(p.key); return Object.entries(m).filter(([, ks]) => ks.length > 1).map(([e, ks]) => e + ': ' + ks.join(' ')); })()");
const leftAsTheyAre = ['more: ancora più', 'just: appena proprio', 'so: così quindi', 'exactly: proprio esattamente', 'whereas: invece mentre', 'however: comunque però', 'but: ma però'];
const newClash = clashes.filter(x => !leftAsTheyAre.includes(x));
ok(newClash.length === 0, `each meaning on a card's front belongs to one word, but for seven pairs left as they are${newClash.length ? ' — also: ' + newClash.join(', ') : ''}`);
const moved = [['subito', 'immediately'], ['soprattutto', 'especially'], ['realmente', 'really'], ['solitamente', 'usually'], ['lentamente', 'slowly'], ['nuovamente', 'again'], ['pure', 'also'], ['sopra', 'upstairs'], ['magari', 'maybe'], ['effettivamente', 'indeed'], ['ovvero', 'that is'], ['fino', 'until'], ['finché', 'until'], ['siccome', 'since'], ['mah', "well, I'm not sure"], ['semplicemente', 'just'], ['bensì', 'but']];
const lost = moved.filter(([k, w]) => !chk(k, w, true));
ok(lost.length === 0, `a meaning taken off the front is still right from Italian: subito immediately, fino until${lost.length ? ' — not: ' + lost.map(([k, w]) => k + ' ' + w).join(', ') : ''}`);
done();

