// Participi (Dec 2026): every verb in the deck once, as the passato prossimo's first person — the English with the
// infinitive beneath (I've taken · prendere), and you write the helper and the participle (ho preso). The map groups
// the verbs by how the participle is made; a wrong answer says why (the helper, a regular ending, the agreement).
const { boot, ok, done } = require('./harness');

const B = boot({ 'flipcards-subject': 'participi' });
const { d, ev } = B;
ok(B.errors.length === 0 && B.warns.length === 0, 'loads cleanly');
ok(ev("FAMILIES[0].groups.find(g => g.name === 'Verbi').sections.join()") === 'presente,participi' && d.getElementById('app-title').textContent === 'Participi',
   'a section of its own under Verbi, after Presente');

// ---- The cards ----
ok(ev('PP_ITEMS.length') === 250 && ev('[...verbData, ...irregularVerbData].every(v => PP_ITEMS.some(n => n.inf === v.it))'), 'every verb in the deck, once');
ok(ev('new Set(PP_ITEMS.map(n => n.noun)).size') === 250 && ev('new Set(PP_ITEMS.map(n => n.phrase.en)).size') === 250, 'no key and no English prompt twice');
ok(ev('PP_ITEMS.every(n => n.noun === `${n.inf}-pp`)'), 'keys are <infinitive>-pp, so Ripasso never twins them with the present tense');
const item = inf => ev(`(() => { const n = PP_ITEMS.find(x => x.inf === ${JSON.stringify(inf)}); return { it: n.it, en: n.phrase.en, alts: n.phrase.itAlts, enAlts: n.phrase.enAlts, note: n.note, pp: n.pp }; })()`);
const fare = item('fare'), andare = item('andare'), piacere = item('piacere'), sembrare = item('sembrare'), cambiare = item('cambiare'), nascere = item('nascere');
ok(fare.it === 'ho fatto' && fare.en === "I've done" && /the <em>-tto<\/em> family/.test(fare.note), "fare: I've done → ho fatto, irregular, the -tto family");
ok(andare.it === 'sono andato' && andare.alts.includes('sono andata') && /takes <em>essere<\/em>/.test(andare.note), "andare: sono andato — andata too; the note says essere");
ok(piacere.it === 'mi è piaciuto' && piacere.alts.includes('mi è piaciuta') && /works backwards/.test(piacere.note), 'piacere works backwards: mi è piaciuto');
ok(sembrare.it === 'è sembrato' && sembrare.en === 'it has seemed', 'a verb said of things comes as it: è sembrato');
ok(cambiare.it === 'ho cambiato' && cambiare.alts.includes('sono cambiato'), "where English allows both helpers, both count: I've changed");
ok(nascere.it === 'sono nato' && nascere.en === 'I was born', 'nascere: I was born → sono nato');
ok(ev("PP_ITEMS.filter(n => !n.pp.reg).length") === 78 && ev("PP_ITEMS.filter(n => n.pp.essere).length") === 38, '78 irregular participles; 38 cards take essere');

// ---- The page ----
const groups = [...d.querySelectorAll('#noun-map .map-group[data-group]')].map(g => `${g.dataset.label}: ${d.querySelectorAll(`#noun-map .map-row[data-group="${g.dataset.group}"]`).length}`);
ok(groups.join(' · ') === 'Regolari: 5 · Irregolari: 6 · Avere o essere: 1', `La mappa, by how the participle is made: ${groups.join(' · ')}`);
ok(ev("PP_THEMES.map(t => `${t.key}:${t.nouns.length}`).join()") === 'pp-ato1:50,pp-ato2:50,pp-ato3:27,pp-uto:24,pp-ito:21,pp-so:24,pp-sto:11,pp-tto:12,pp-rto:6,pp-nlto:11,pp-altri:14,pp-essere:38',
   'the topics: -ato in three bands, -uto, -ito, five families, the odd ones, and the essere verbs');
d.getElementById('rules-btn').click();
const chart = d.getElementById('chart-overlay').textContent;
ok(/Il participio/.test(chart) && /preso, messo, chiuso, deciso/.test(chart) && /Avere or essere/.test(chart), 'Le regole: the endings, the families and the helper');
d.getElementById('chart-close').click();

// ---- Playing ----
const play = (keys, answers) => {
  ev(`clearHand(); selectedNouns = new Set(${JSON.stringify(keys)}); capValue = ''; updateReadout();`);
  d.getElementById('start-btn').click();
  const out = {};
  for (let i = 0; i < keys.length * 4 && Object.keys(out).length < keys.length && ev('container.dataset.view') === 'game'; i++) {
    const key = ev('deck[index].noun');
    d.getElementById('answer').value = answers[key];
    const prompt = d.getElementById('prompt').textContent, hint = d.getElementById('pronoun-hint').textContent;
    d.getElementById('submit').click();
    const fb = d.getElementById('feedback').textContent.replace(/\s+/g, ' '), right = !/not quite/i.test(fb);
    if (!out[key]) out[key] = { prompt, hint, right, fb };
    if (!right) { d.getElementById('answer').value = ev('deck[index].italian'); d.getElementById('submit').click(); }
    else d.getElementById('submit').click();
  }
  ev('showSetup()');
  return out;
};
const r = play(['prendere-pp', 'andare-pp', 'scrivere-pp', 'parlare-pp', 'uscire-pp', 'piacere-pp'],
  { 'prendere-pp': 'ho prenduto', 'andare-pp': 'ho andato', 'scrivere-pp': 'scritto', 'parlare-pp': 'ho parlato', 'uscire-pp': 'sono uscita', 'piacere-pp': 'mi e piaciuto' });
ok(r['prendere-pp'].prompt === "I've taken" && r['prendere-pp'].hint === 'prendere', "the card: I've taken, with prendere beneath");
ok(!r['prendere-pp'].right && /Prendere’s participle is irregular: preso — the -so family/.test(r['prendere-pp'].fb), 'ho prenduto: wrong — the participle is irregular, the -so family');
ok(!r['andare-pp'].right && /Andare takes essere, not avere: sono andato/.test(r['andare-pp'].fb), 'ho andato: wrong — andare takes essere');
ok(!r['scrivere-pp'].right && /Don't forget the helper: ho scritto/.test(r['scrivere-pp'].fb), 'scritto alone: the helper is missing');
ok(r['parlare-pp'].right && /Regular: -are → -ato/.test(r['parlare-pp'].fb), 'ho parlato: right, and the note says why');
ok(r['uscire-pp'].right && r['piacere-pp'].right, 'sono uscita (the feminine) and mi e piaciuto (no accent) are right');
const why = (inf, guess) => ev(`(() => { const c = cardsForItem(PP_ITEMS.find(n => n.inf === ${JSON.stringify(inf)}))[0]; return checkCard(${JSON.stringify(guess)}, c, false).correct ? 'RIGHT' : participioWhy(${JSON.stringify(guess)}, c).replace(/<[^>]+>/g, ''); })()`);
ok(/Parlare takes avere: ho parlato/.test(why('parlare', 'sono parlato')), 'sono parlato: parlare takes avere');
ok(/the ending agrees with the subject: for io, andato or andata/.test(why('andare', 'sono andati')), 'sono andati: the ending agrees — for io, andato or andata');
ok(why('vivere', 'sono vissuto') === 'RIGHT' && why('vivere', 'ho vissuto') === 'RIGHT', 'vivere takes either helper');

// ---- English → the other way ----
ok(ev("(() => { direction = 'it-en'; const c = cardsForItem(PP_ITEMS.find(n => n.inf === 'prendere'))[0]; const r = ['I took', 'I have taken', \"I've taken\", 'took'].map(g => checkCard(g, c, true).correct); direction = 'en-it'; return r.every(Boolean); })()"),
   "Italian → English: I took, I have taken, I've taken, took");
ok(ev("normPhraseEn(\"I've seen\") === normPhraseEn('I have seen')"), "I've counts as I have in every English answer");

// ---- Kept, and in Ripasso ----
ok(ev("RIPASSO_SECTIONS.includes('participi')"), 'participles come back in Ripasso del giorno');
const kept = (store, key) => ev(`(() => { try { return Object.prototype.hasOwnProperty.call(JSON.parse(localStorage.getItem('${store}') || '{}'), '${key}'); } catch (e) { return false; } })()`);
ok(kept('participi-stats-v1', 'prendere-pp') && kept('participi-stats-v1:srs', 'prendere-pp') && !kept('verbi-regolari-stats', 'prendere-pp'), 'its progress has stores of its own');
ok(ev("syncedKeys().has('participi-stats-v1:hist') && storageKeys().includes('participi-assoc-v1')"), 'backed up and synced');
ok(B.errors.length === 0, 'no errors along the way');
done();
