// Participi (Dec 2026): every verb in the deck once, as the passato prossimo's first person — the English with the
// infinitive beneath (I've taken · prendere), and you write the helper and the participle (ho preso). The map groups
// the verbs by how the participle is made; a wrong answer says why (the helper, a regular ending, the agreement).
const { boot, ok, done } = require('./harness');

const B = boot({ 'flipcards-subject': 'participi' });
const { d, ev } = B;
let saveP;
ok(B.errors.length === 0 && B.warns.length === 0, 'loads cleanly');
ok(ev("FAMILIES[0].folds.find(g => g.name === 'Verbs').sections.join()") === 'presente,participi' && d.getElementById('app-title').textContent === 'Past participles',
   'a section of its own, folded under Verbi after Present tense');

// ---- The cards ----
ok(ev('PP_ITEMS.length') === 250 && ev('[...verbData, ...irregularVerbData].every(v => PP_ITEMS.some(n => n.inf === v.it))'), 'every verb in the deck, once');
ok(ev('new Set(PP_ITEMS.map(n => n.noun)).size') === 250 && ev('new Set(PP_ITEMS.map(n => n.phrase.en)).size') === 250, 'no key and no English prompt twice');
ok(ev('PP_ITEMS.every(n => n.noun === `${n.inf}-pp`)'), 'keys are <infinitive>-pp, so they are never twins of the present tense');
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
ok(groups.join(' · ') === 'Regolari: 5 · Irregolari: 6 · Avere o essere: 1 · Gli schemi: 8', `The map, by how the participle is made: ${groups.join(' · ')}`);
ok(ev("PP_THEMES.map(t => `${t.key}:${t.nouns.length}`).join()") === 'pp-ato1:50,pp-ato2:50,pp-ato3:27,pp-uto:24,pp-ito:21,pp-so:24,pp-sto:11,pp-tto:12,pp-rto:6,pp-nlto:11,pp-altri:14,pp-essere:38,pp-pat-backwards:6,pp-pat-motion:17,pp-pat-state:8,pp-pat-things:7,pp-pat-reflexive:11,pp-pat-both:9,pp-pat-modals:3,pp-pat-meaning:2',
   'the topics: -ato in three bands, -uto, -ito, five families, the odd ones, the essere verbs, and a row per pattern');
// Gli schemi (Dec 2026): a row per pattern, to practise one at a time; its panel opens with the why and examples
const patRows = [...d.querySelectorAll('#noun-map .map-row[data-group="schemi"]')];
ok(patRows.map(r => r.dataset.topic).join() === ev('PP_PATTERNS.map(p => `pp-pat-${p.key}`).join()') && ev("PP_THEMES.filter(t => t.group === 'schemi').every(t => t.nouns.every(k => PP_PATTERN_OF[k.replace(/-pp$/, '')].key === t.key.slice(7)))"),
   'Gli schemi: a row per pattern, in teaching order, holding just its verbs');
d.querySelector('.map-row[data-topic="pp-pat-backwards"] .map-head').click();
const patPanel = d.getElementById('map-panel');
ok(patPanel.querySelector('.endings-title').textContent === 'Al contrario' && /Marco mi è mancato/.test(patPanel.querySelector('.map-intro').textContent)
   && patPanel.querySelectorAll('.map-intro .mpv-row').length === 6, 'its panel: Al contrario, the why and six examples before the verbs');
d.querySelector('.map-row[data-topic="pp-pat-backwards"] [data-map-toggle]').click();
ok(ev("['piacere-pp', 'mancare-pp', 'dispiacere-pp', 'servire-pp', 'parere-pp', 'convenire-pp'].every(k => selectedNouns.has(k))"), '＋ Add puts the pattern’s verbs in your hand');
ev('clearHand(); mapOpen = null; showSetup()');
d.getElementById('rules-btn').click();
const chart = d.getElementById('chart-overlay').textContent;
ok(/The participle/.test(chart) && /preso, messo, chiuso, deciso/.test(chart) && /Avere or essere/.test(chart), 'The rules: the endings, the families and the helper');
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
ok(!r['andare-pp'].right && /Andare takes essere, not avere — it’s a verb of moving somewhere: sono andato/.test(r['andare-pp'].fb), 'ho andato: wrong — andare takes essere, and why');
ok(!r['scrivere-pp'].right && /Don't forget the helper: ho scritto/.test(r['scrivere-pp'].fb), 'scritto alone: the helper is missing');
ok(r['parlare-pp'].right && /Regular: -are → -ato/.test(r['parlare-pp'].fb), 'ho parlato: right, and the note says why');
ok(r['uscire-pp'].right && r['piacere-pp'].right, 'sono uscita (the feminine) and mi e piaciuto (no accent) are right');
const why = (inf, guess) => ev(`(() => { const c = cardsForItem(PP_ITEMS.find(n => n.inf === ${JSON.stringify(inf)}))[0]; return checkCard(${JSON.stringify(guess)}, c, false).correct ? 'RIGHT' : participioWhy(${JSON.stringify(guess)}, c).replace(/<[^>]+>/g, ''); })()`);
ok(/Parlare takes avere: ho parlato/.test(why('parlare', 'sono parlato')), 'sono parlato: parlare takes avere');
ok(/the ending agrees with the subject: for io, andato or andata/.test(why('andare', 'sono andati')), 'sono andati: the ending agrees — for io, andato or andata');
ok(why('vivere', 'sono vissuto') === 'RIGHT' && why('vivere', 'ho vissuto') === 'RIGHT', 'vivere takes either helper');

// ---- The patterns (Dec 2026): the cards English gets wrong, each with why and examples across verbs ----
ok(ev("PP_ITEMS.filter(n => n.pp.essere).every(n => PP_PATTERN_OF[n.inf])"), 'every essere card belongs to a pattern');
ok(ev("PP_PATTERNS.map(p => p.key).join()") === 'backwards,motion,state,things,reflexive,both,modals,meaning', 'eight patterns: backwards, going and coming, being and becoming, things, -si, done or happening, modals, a new meaning');
ok(ev("PP_PATTERNS.every(p => p.eg.length >= 4 && p.eg.every(([v, it]) => /\\[(?:(?:mi|ti|si|ci|vi) )?(?:ho|hai|ha|abbiamo|avete|hanno|sono|sei|è|siamo|siete) \\S+\\]/.test(it)))"),
   'each has four examples or more, the helper + participle marked in each');
const mancare = item('mancare'), plain = s => s.replace(/<[^>]+>/g, '');
ok(/The pattern · it works backwards/.test(plain(mancare.note)) && /Marco mi è mancato, Marco was missing to me/.test(plain(mancare.note)), 'mancare: the pattern says why — the thing is the subject, you are mi');
ok(/Ho mancato is missing a target/.test(plain(mancare.note)) && /ho perso il treno/.test(plain(mancare.note)), 'and what ho mancato is: missing a target; a train is perso');
const egs = inf => ev(`[...new DOMParser().parseFromString(PP_ITEMS.find(n => n.inf === ${JSON.stringify(inf)}).note, 'text/html').querySelectorAll('.pp-eg li')].map(li => li.querySelector('.pp-eg-it').textContent)`);
ok(egs('mancare').join(' | ') === 'mi è mancato Marco | mi è mancata Roma | mi sono mancati i miei amici | mi è piaciuta la pizza', `four examples, its own first, then another verb: ${egs('mancare').join(' | ')}`);
ok(egs('finire').slice(0, 2).join() === 'ho finito il libro,la festa è finita',
   'done or happening: ho finito il libro beside la festa è finita');
ok(/The pattern · going and coming/.test(plain(item('correre').note)) && egs('correre').slice(0, 2).join() === 'sono corso a casa,ho corso per un’ora', 'an avere card can have a pattern too: ho corso, but sono corso a casa');
ok(!/The pattern/.test(item('prendere').note) && !/The pattern/.test(item('parlare').note), 'the plain avere verbs have none');
ok(/Mancare takes essere, not avere — it works backwards: mi è mancato/.test(why('mancare', 'ho mancato')), 'ho mancato: wrong — it works backwards');
ok(/Don't forget mi — it works backwards: mi è mancato/.test(why('mancare', 'è mancato')) && /Don't forget mi/.test(why('sedere', 'sono seduto')), 'è mancato: the mi is missing — sono seduto too');
ok(/Riuscire takes essere, not avere — it’s ri- \+ uscire/.test(why('riuscire', 'ho riuscito')), 'riuscire: ri- + uscire, so its helper');
d.getElementById('rules-btn').click();
const rules = [...d.querySelectorAll('#chart-overlay .pp-chart-pattern')];
ok(rules.length === 8 && /siamo andati al mare/.test(rules[1].textContent) && /la festa è finita/.test(rules[5].textContent) && rules.every(r => r.querySelectorAll('.mpv-row').length >= 4),
   'The rules: every pattern with its why and examples');
d.getElementById('chart-close').click();

// ---- English → the other way ----
ok(ev("(() => { direction = 'it-en'; const c = cardsForItem(PP_ITEMS.find(n => n.inf === 'prendere'))[0]; const r = ['I took', 'I have taken', \"I've taken\", 'took'].map(g => checkCard(g, c, true).correct); direction = 'en-it'; return r.every(Boolean); })()"),
   "Italian → English: I took, I have taken, I've taken, took");
ok(ev("normPhraseEn(\"I've seen\") === normPhraseEn('I have seen')"), "I've counts as I have in every English answer");

// ---- Coniugazioni: every person (Dec 2026) ----
B.ev('showSetup()');
ok([...d.querySelectorAll('#mode-toggle .mode-option')].map(b => b.dataset.mode).join() === 'participio,coniugazioni' && ev('ppMode') === 'participio'
   && d.getElementById('person-picker').hidden && !d.getElementById('inf-first'), 'the Practise switch: Participio (as before) or Conjugations; the persons show only for Conjugations');
d.querySelector('#mode-toggle [data-mode="coniugazioni"]').click();
ok(ev('ppMode') === 'coniugazioni' && !d.getElementById('person-picker').hidden, 'Conjugations: the persons, as in Present tense');
const conj = (inf, p) => ev(`(() => { const c = cardsForItem(PP_ITEMS.find(n => n.inf === ${JSON.stringify(inf)})).find(c => c.ppPerson === ${JSON.stringify(p)}); return c && { en: c.english, it: c.italian, ok: c.accepted, enAll: c.englishAll, person: 'person' in c }; })()`);
ok(ev("cardsForItem(PP_ITEMS.find(n => n.inf === 'prendere')).map(c => c.italian).join()") === 'ho preso,hai preso,ha preso,abbiamo preso,avete preso,hanno preso', 'avere: ho, hai, ha, abbiamo, avete, hanno preso — the participle as it is');
const noi = conj('andare', 'noi');
ok(noi.en === "we've gone" && noi.it === 'siamo andati' && noi.ok.includes('siamo andate') && noi.ok.includes('noi siamo andati') && !noi.person, "essere: we've gone → siamo andati (andate too; noi optional) — a phrase card, never a verb card's person");
ok(conj('andare', 'lui').en === 'he/she has gone' && conj('andare', 'lui').ok.includes('lei è andata') && conj('andare', 'voi').en === 'you (pl) have gone', 'he/she has gone → è andato or (lei) è andata; you (pl) have gone');
ok(conj('sedere', 'noi').it === 'ci siamo seduti' && conj('fermare', 'loro').ok.includes('si sono fermati') && conj('nascere', 'noi').en === 'we were born',
   'reflexives conjugate whole (ci siamo seduti, si sono fermati); nascere: we were born');
ok(ev("cardsForItem(PP_ITEMS.find(n => n.inf === 'sembrare')).length") === 1 && ev("cardsForItem(PP_ITEMS.find(n => n.inf === 'piacere')).length") === 1,
   'a verb said of things (è sembrato) or one that works backwards (mi è piaciuto) keeps its one card');
ok(ev("(() => { direction = 'it-en'; const c = cardsForItem(PP_ITEMS.find(n => n.inf === 'prendere')).find(c => c.ppPerson === 'noi'); const r = ['we took', 'we have taken', \"we've taken\"].every(g => checkCard(g, c, true).correct) && !checkCard('I took', c, true).correct; direction = 'en-it'; return r; })()"),
   'Italian → English: abbiamo preso is we took / we have taken — not I took');
const cwhy = (inf, p, g) => ev(`(() => { const c = cardsForItem(PP_ITEMS.find(n => n.inf === ${JSON.stringify(inf)})).find(c => c.ppPerson === ${JSON.stringify(p)}); return checkCard(${JSON.stringify(g)}, c, false).correct ? 'RIGHT' : participioWhy(${JSON.stringify(g)}, c).replace(/<[^>]+>/g, ''); })()`);
ok(/For noi, the helper is abbiamo: abbiamo preso/.test(cwhy('prendere', 'noi', 'ho preso')) && /For noi, the helper is siamo/.test(cwhy('andare', 'noi', 'sono andati')), "another person's helper: for noi, abbiamo — siamo");
ok(/for noi, andati or andate/.test(cwhy('andare', 'noi', 'siamo andato')) && /With avere the participle stays as it is: abbiamo preso/.test(cwhy('prendere', 'noi', 'abbiamo presi')),
   'the agreement: with essere, andati or andate for noi; with avere, no agreement (abbiamo preso)');
ok(/takes essere, not avere — it’s a verb of moving somewhere: siamo andati/.test(cwhy('andare', 'noi', 'abbiamo andati')) && /participle is irregular: preso/.test(cwhy('prendere', 'loro', 'hanno prenduti')), 'and, as before, the helper and the irregular participle');
saveP = ev("saveVerbPersons('participi', ['noi', 'loro']); selectedNouns = new Set(['andare-pp', 'prendere-pp', 'sembrare-pp']); capValue = ''; updateReadout(); startGame(); deck.map(c => c.key).join()");
ok(saveP.split(',').length === 5 && saveP.includes('andare-pp|noi,andare-pp|loro') && saveP.includes('prendere-pp|noi,prendere-pp|loro') && saveP.includes('sembrare-pp'),
   `just the persons chosen, each verb's together and in order; è sembrato its one card (${saveP})`);
ok(d.getElementById('prompt').textContent && d.getElementById('pronoun-hint').textContent === ev('deck[0].pp.inf'), 'the infinitive still beneath the English');
ev('showSetup()');
ok(JSON.parse(B.w.localStorage.getItem('mazzo-verb-persons-v1')).participi.join() === 'noi,loro', 'the persons are kept for Past participles, beside the present tense\'s');
ok(ev("(() => { ppMode = 'coniugazioni'; wordsRound({ participi: ['prendere-pp', 'andare-pp'] }, { title: 'R', subtitle: '', doc: '' }); const r = deck.length === 2 && deck.every(c => ['noi', 'loro'].includes(c.ppPerson)) && ppMode === 'coniugazioni'; showSetup(); return r; })()")
   && ev("(() => { ppMode = 'participio'; wordsRound({ participi: ['prendere-pp'] }, { title: 'R', subtitle: '', doc: '' }); const r = deck.length === 1 && !deck[0].ppPerson && ppMode === 'participio'; showSetup(); return r; })()"),
   'your palest words deal a participle one card, any one of the persons you practise — or the participle itself, as the switch has it');
ev("saveVerbPersons('participi', ['io', 'tu', 'lui', 'noi', 'voi', 'loro']); ppMode = 'participio';");

// ---- Kept, and among your palest words ----
ok(ev("WORD_SECTIONS.includes('participi')"), 'participles are among your palest and your most missed');
const kept = (store, key) => ev(`(() => { try { return Object.prototype.hasOwnProperty.call(JSON.parse(localStorage.getItem('${store}') || '{}'), '${key}'); } catch (e) { return false; } })()`);
ok(kept('participi-stats-v1', 'prendere-pp') && kept('participi-stats-v1:srs', 'prendere-pp') && !kept('verbi-regolari-stats', 'prendere-pp'), 'its progress has stores of its own');
ok(ev("syncedKeys().has('participi-stats-v1:hist') && storageKeys().includes('participi-assoc-v1')"), 'backed up and synced');
ok(B.errors.length === 0, 'no errors along the way');
done();
