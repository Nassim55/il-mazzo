// In a round, each section's chart on demand — the same chart as on its setup screen:
// a button beside Focus…, a drawer (a sheet on a phone) over the card, Escape / × / a click
// outside to close, back to the answer as you left it. In Ripasso it follows each card.
const { boot, ok, done } = require('./harness');

const startRound = (subj, keys) => {
  const B = boot({ 'flipcards-subject': subj });
  B.ev(`selectedNouns = new Set(${JSON.stringify(keys)}); updateReadout();`);
  B.d.getElementById('start-btn').click();
  return B;
};
const key = (d, k) => d.dispatchEvent(new d.defaultView.KeyboardEvent('keydown', { key: k, bubbles: true }));

// ---- Preposizioni: Le articolate ----
const P = startRound('prepositions', ['parlo-del-libro', 'vado-a-roma']);
const pd = P.d, btn = pd.getElementById('chart-btn');
const chartLabel = b => (b.textContent.trim() === 'Chart' ? b.getAttribute('aria-label') : `? ${b.textContent}`);   // the button only says Chart (Dec 24 2026); which one is in its name, and its tooltip
ok(btn && !btn.hidden && chartLabel(btn) === 'Chart: Joined with the article' && btn.title === 'This card’s chart: Joined with the article', 'in a Preposizioni round: Chart, named Joined with the article, beside the other tools');
pd.getElementById('answer').value = 'del';
btn.click();
const ov = () => pd.getElementById('chart-overlay');
ok(ov() && !ov().hidden && pd.querySelectorAll('#chart-body .eg-cell').length === 35 && /Stay apart/.test(pd.getElementById('chart-body').textContent),
   'it opens the chart: the 35 joined forms and the notes');
const headings = k => [...pd.defaultView.eval(`SECTION_CHARTS.${k}()`).matchAll(/class="en-label">([^<]+)</g)].map(m => m[1].trim());
ok(JSON.stringify(headings('prepositions')) === JSON.stringify(['What they mean', 'Which article?', 'To, at, in', 'Places: a, in or al?', "At someone's place: da or dal?", 'Getting about: in or a?', 'Where things are: a, da, di or nothing?', 'The uses of di', 'The uses of da', 'Stay apart']),
   `Le articolate: English headings, with di and da in notes of their own (${headings('prepositions').join(' · ')})`);
ok(headings('phrases').includes('Formal or informal you') && headings('phrases').includes('The many uses of prego') && headings('irregular').includes('The noi and voi forms')
   && !['Tu o Lei', 'Prego', 'Così così?', 'Noi &amp; voi', 'di · da'].some(h => [...headings('phrases'), ...headings('irregular'), ...headings('prepositions')].includes(h)),
   'and the same in every chart: no heading in Italian alone');
ok(pd.activeElement && pd.activeElement.id === 'chart-close' && ov().querySelector('[role="dialog"]').getAttribute('aria-label') === 'Joined with the article', 'focus moves to its close button; the dialog is named');
key(pd, 'Enter');
ok(!ov().hidden && pd.getElementById('feedback').classList.contains('hidden'), 'Enter does not submit the card behind it');
key(pd, 'Escape');
ok(ov().hidden && pd.getElementById('answer').value === 'del' && pd.activeElement && pd.activeElement.id === 'answer', 'Escape closes it, back in the answer with what you had typed');
btn.click();
pd.getElementById('chart-close').click();
ok(ov().hidden, 'the × closes it');
btn.click();
ov().dispatchEvent(new pd.defaultView.MouseEvent('click', { bubbles: true }));
ok(ov().hidden, 'and so does a click outside the chart');
pd.getElementById('submit').click();
ok(!pd.getElementById('feedback').classList.contains('hidden'), 'the card then plays on as normal');
btn.click();
pd.getElementById('change-btn').click();
ok(ov().hidden, 'leaving the round never leaves it open');

// ---- Each section its own chart; none where there isn't one ----
const label = (subj, keyName) => {
  const B = startRound(subj, [keyName]);
  const b = B.d.getElementById('chart-btn');
  if (!b || b.hidden) return null;
  b.click();
  const title = (B.d.querySelector('#chart-body .endings-title') || {}).textContent;
  return `${chartLabel(b)} → ${title}`;
};
ok(label('presente', 'parlare') === 'Chart: The endings → Le desinenze', 'Presente, a regular verb: Le desinenze');
ok(label('presente', 'essere') === 'Chart: The irregulars → Gli irregolari', 'Presente, an irregular verb: Gli irregolari');
ok(label('adjectives', 'grande') === 'Chart: Agreement → Le concordanze', 'Aggettivi: Le concordanze');
ok(label('phrases', 'grazie') === 'Chart: In practice → In pratica', 'Frasi: In pratica');
ok(label('nouns', 'casa') === 'Chart: The plural → Il plurale', 'Sostantivi: Il plurale');
{
  const C = boot({ 'flipcards-subject': 'racconti', 'mazzo-racconti-words-v1': JSON.stringify({ cestino: { ref: 'nouns:cestino', story: 'fontanella', p: 11, f: 'cestino', on: 1, at: 1 } }) });   // a word marked in a story
  C.ev("selectedNouns = new Set(['cestino']); updateReadout();");
  C.d.getElementById('start-btn').click();
  ok(C.d.querySelector('.container').dataset.view === 'game' && C.d.getElementById('chart-btn').hidden, 'Racconti has no chart, so no button');
}

// ---- Sostantivi: Il plurale (Dec 2026) ----
{
  const box = P.d.createElement('div');
  box.innerHTML = P.ev('SECTION_CHARTS.plurale()');
  ok(box.querySelectorAll('.eg-plur .eg-cell').length === 10 && [...box.querySelectorAll('.eg-plur .eg-cell')].map(c => c.textContent).join() === 'il libro,i libri,la casa,le case,il cane,i cani,la chiave,le chiavi,il problema,i problemi',
     'Il plurale: -o, -a (f.), -e (m. and f.), -a (m.), singular beside plural');
  const heads = [...box.querySelectorAll('.en-label')].map(h => h.textContent);
  ok(heads.join(' · ') === 'The rule of thumb · The article changes too · No change · Masculine in -a · Keeping c and g hard · Where the i goes: -cia, -gia, -io · Irregular',
     `…then the rule of thumb, the article, what never changes, the spelling traps, the irregulars (${heads.join(' · ')})`);
  const bare = new Set(P.ev("NOUN_ITEMS.map(n => n.it.replace(/^(il|lo|la|l')\\s?/, ''))"));
  const strip = w => w.normalize('NFD').replace(/[\u0300\u0301]/g, '').normalize('NFC');   // mèdico, farmacìa, zìo: stress marks for the reader
  const sing = [...[...box.querySelectorAll('em')].map(e => e.textContent).join(' · ').matchAll(/(?:^|[\s,·(])(?:il|lo|la|l')\s?([a-zàèéìòù]+) →/g)].map(m => m[1]);
  const notDeck = sing.filter(w => !bare.has(w) && !bare.has(strip(w)));
  ok(sing.length >= 40 && notDeck.length === 0, `every example is a deck noun (${sing.length} examples${notDeck.length ? `; not in the deck: ${notDeck.join(', ')}` : ''})`);
}

// ---- Ripasso: the button follows each card's own section ----
const R = boot({ 'flipcards-subject': 'nouns' });
R.ev(`(() => {
  for (const [subj, k] of [['adjectives', 'piccolo'], ['nouns', 'casa'], ['verbs', 'parlare'], ['irregular', 'essere']]) {   // the verbs' own stores: Presente's history
    const s = loadSrs(subj, 'en-it'); s[k] = { b: 1, d: today(), l: today() - 1 }; saveSrs(subj, 'en-it', s);
  }
  startRipasso();
})()`);
const seen = [];
for (let k = 0; k < R.ev('deck.length'); k++) {
  const b = R.d.getElementById('chart-btn'), subj = R.ev('subject');
  seen.push(`${subj}:${b.hidden ? '—' : chartLabel(b)}`);
  R.d.getElementById('answer').value = R.ev('deck[index].italian');
  R.d.getElementById('submit').click();
  R.d.getElementById('submit').click();
}
ok(seen.includes('adjectives:Chart: Agreement') && seen.includes('presente:Chart: The endings') && seen.includes('presente:Chart: The irregulars') && seen.includes('nouns:Chart: The plural'), `in Ripasso it follows the card, each verb its own: ${seen.join(' · ')}`);

// ---- Laid out for skimming (Dec 2026): a title, then each section a card that opens with its heading ----
{
  const box = R.d.createElement('div');
  const shape = R.ev('Object.keys(SECTION_CHARTS)').map(k => {
    box.innerHTML = R.ev(`SECTION_CHARTS.${k}()`);
    const notes = [...box.querySelectorAll('.endings-note')];
    const bad = notes.filter(n => !n.firstElementChild || !n.firstElementChild.classList.contains('en-label') || !n.firstElementChild.textContent.trim());
    return { k, title: !!box.querySelector('.endings-title'), notes: notes.length, bad: bad.length };
  });
  ok(shape.every(s => s.title && s.notes >= 1 && s.bad === 0), `every chart: a title, and every section opens with its heading (${shape.map(s => `${s.k} ${s.notes}${s.bad ? ` ✗${s.bad}` : ''}`).join(' · ')})`);
  box.innerHTML = R.ev('SECTION_CHARTS.numeri()');
  ok([...box.querySelectorAll('.endings-note')].some(n => n.querySelector('.en-label').textContent === 'The rules' && n.querySelectorAll('.mpv-row').length === 5),
     'Numeri: the builder, then its five rules as a section of rows');
  box.innerHTML = R.ev('SECTION_CHARTS.prepositions()');
  const rowsUnder = h => [...box.querySelectorAll('.endings-note')].find(n => n.querySelector('.en-label').textContent === h).querySelectorAll('.mpv-row').length;
  ok(rowsUnder('To, at, in') === 3 && rowsUnder('The uses of di') === 4 && rowsUnder('The uses of da') === 4, 'Preposizioni: to / at / in and the uses of di and da as rows, not a run-on sentence');
  const way = box.querySelector('.prep-transport');
  ok(way && [...way.querySelectorAll('.mpv-row')].map(x => x.dataset.way).join(' ') === 'in a con' && /by.{0,20}train is.{0,10}in/.test(way.textContent) && /on.{0,10}foot is.{0,10}a\b/.test(way.textContent) && /a piedi, a cavallo/.test(way.textContent),
     'Getting about, a section of its own: in for a vehicle (English by), a for your feet (on), con + the article for a particular one');
  const pos = box.querySelector('.prep-position');
  ok(pos && [...pos.querySelectorAll('.mpv-row')].map(x => x.dataset.pos).join(' ') === 'a da di none' && /lontano da, fuori da/.test(pos.textContent) && /a destra di/.test(pos.textContent),
     'Where things are, a section of its own: a (most), da (lontano, fuori), di (a destra, a sinistra), nothing (sotto, sopra, dietro, dentro)');
  box.innerHTML = R.ev('SECTION_CHARTS.participi()');
  ok(/The patterns English gets wrong/.test(box.querySelector('.chart-group').textContent) && box.querySelector('.pp-chart-pattern .en-label').textContent === 'It works backwards',
     'Participi: the patterns under a line of their own, each heading capitalised');
}
done();
