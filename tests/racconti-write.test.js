// Racconti, written back (Nov 30, Nassim's pick C + 1 on the canvas "Il Mazzo — writing the story"): after reading a
// story in Italian, flip the reader to English and write it back a paragraph at a time, in a strip at the foot of the
// page. Each paragraph is checked sentence by sentence; each slip is put down to a pattern (fa caldo, c'è, joined
// prepositions…), and every pattern met is a try, kept across stories. One score (Dec 22 2026, Nassim): the story's
// paragraphs that are correct. Once correct, a paragraph stays correct, and can be written again as often as you like.
const { boot, ok, done } = require('./harness');
const B = boot({ 'flipcards-subject': 'racconti' });
const { d, ev, w } = B;
const store = k => JSON.parse(w.localStorage.getItem(k) || '{}');
const writeRec = () => store('mazzo-racconti-write-v1').fontanella || {};
const prova = () => { const r = writeRec(); return (r.prove || {})[r.cur] || null; };
const strip = () => d.getElementById('rcw-strip');
const status = () => { const x = d.querySelector('.rcw-head .rcw-status'); return x ? x.textContent : ''; };
const score = (D = d) => D.getElementById('rc-score').textContent;
const ticked = () => [...d.querySelectorAll('.rcw-ok')].map(x => +x.dataset.p).join();
const type = text => { const ta = d.getElementById('rcw-input'); ta.value = text; ta.dispatchEvent(new w.Event('input', { bubbles: true })); };
const go = () => d.getElementById('rcw-go').click();
const english = (D = d) => { D.querySelector('#map-panel .rc-actions [data-open="fontanella"]').click(); D.querySelector('.rc-mode [data-mode="en"]').click(); };
const pick = p => d.querySelector(`.rc-p[data-rcw-p="${p}"]`).click();
const para = p => ev(`RACCONTI[0].paragraphs[${p}]`);
const nowText = () => { const x = d.querySelector('.rc-para.is-now .rc-p'); return x ? x.textContent : ''; };
const firstSentence = p => para(p).split(/(?<=[.!?])\s+/)[0];
const tries = () => Object.values(store('mazzo-patterns-v1')).reduce((n, x) => n + (x.t || []).length, 0);

ok(B.errors.length === 0 && B.warns.length === 0, 'loads with no errors and no data warnings');

// ---- The data: English for every paragraph, and other right Italian that matches the story ----
ok(ev("RACCONTI[0].english.length === RACCONTI[0].paragraphs.length && RACCONTI[0].paragraphs.every((p, i) => (p === '---') === (RACCONTI[0].english[i] === '---'))")
   && ev("RACCONTI[0].english.every(e => e && e.trim().length > 0)"), 'every paragraph has its English, the section break in the same place');
ok(ev("RACCONTI[0].alts.every(([c]) => rcwText(RACCONTI[0]).some(p => rcwSentences(RACCONTI[0].paragraphs[p]).some(s => normPhraseIt(s) === normPhraseIt(c))))"),
   'every set of other right Italian belongs to a sentence of the story');
ok(ev("rcwText(RACCONTI[0]).length") === 57 && JSON.stringify(ev('rcwSentences(RACCONTI[0].paragraphs[43])')) === '["«Alle sei?","Ma… adesso sono le sei e cinque!»"]'
   && ev('rcwSentences(RACCONTI[0].paragraphs[16]).length') === 3,
   '57 paragraphs to write; sentences end at . ! ? … — unless the next word starts in lower case (Ma… adesso; «Nessuno lo conosce!» ride la signora)');

// ---- Every story (Dec 2026: La lista di Rosa, the second): its English, its other right Italian, and itself typed back ----
ok(ev("RACCONTI.every(s => s.english.length === s.paragraphs.length && s.paragraphs.every((p, i) => (p === '---') === (s.english[i] === '---')) && s.english.every(e => e && e.trim().length > 0))"),
   'every story: every paragraph has its English, the section break in the same place');
ok(ev("RACCONTI.every(s => s.alts.every(([c]) => rcwText(s).some(p => rcwSentences(s.paragraphs[p]).some(x => normPhraseIt(x) === normPhraseIt(c)))))"),
   'every story: each set of other right Italian belongs to one of its sentences');
ok(ev("RACCONTI.every(s => rcwText(s).every(p => { const r = rcwCheckPara(s, p, s.paragraphs[p]); return r.right === r.of; }))"), 'every story, typed back, is right in every paragraph');
const altMisses = ev(`(() => { const out = [];
  for (const s of RACCONTI) for (const [c, ...alts] of s.alts) {
    const p = rcwText(s).find(q => rcwSentences(s.paragraphs[q]).some(x => normPhraseIt(x) === normPhraseIt(c))), sents = rcwSentences(s.paragraphs[p]);
    for (const v of alts.flatMap(rcwExpand)) { const r = rcwCheckPara(s, p, sents.map(x => (normPhraseIt(x) === normPhraseIt(c) ? v : x)).join(' ')); if (r.right !== r.of) out.push(v); }
  } return out; })()`);
ok(altMisses.length === 0, `every story: every other right version, written in its sentence's place, is right${altMisses.length ? ` — not: ${altMisses.join(' | ')}` : ''}`);
// Dec 2026: your own full stops settle a tie — a reordered start no longer takes a word from the next sentence
const cut = (p, from, to) => ev(`(() => { const s = raccontoById('lista'), t = s.paragraphs[${p}].replace(${JSON.stringify(from)}, ${JSON.stringify(to)}); return rcwSplit(t, rcwSentences(s.paragraphs[${p}])); })()`);
ok(cut(7, 'Mi fa male il piede.', 'Il piede mi fa male.')[2].startsWith('Il medico') && cut(7, 'Mi fa male il piede. Il medico', 'il piede mi fa male. il medico')[2].startsWith('il medico')
   && cut(31, 'do la lista a Gianni.', 'do a Gianni la lista.')[1].startsWith('«Gianni'),
   'Il piede mi fa male. Il medico… — the second il stays with il medico (capitals or not); do a Gianni la lista. «Gianni… — so does Gianni');
const found2 = ev(`(() => { const s = raccontoById('lista'), c = {}; for (const p of rcwText(s)) for (const it of rcwSentences(s.paragraphs[p])) { const w = rcwTokens(rcwBare(it)); for (const f of rcwFind(w, it)) (c[f.id] = c[f.id] || []).push(f.idx.map(i => w[i]).join(' ')); } return c; })()`);
ok(['fare-prendere', 'ore', 'ce', 'a-in', 'lei', 'da-persona', 'stare', 'mi-piace', 'avere'].every(id => (found2[id] || []).length) && found2['da-persona'].every(x => /^dal fornaio/.test(x))
   && found2['mi-piace'].join() === 'gli piace' && found2['fare-prendere'].join() === 'prendo il treno,faccio la spesa',
   `La lista di Rosa meets nine of the patterns — dal fornaio is da + a person, as a shop named by its shopkeeper (${Object.keys(found2).join(', ')})`);
// Dec 22, 2026, with the three new A1 stories: mi chiamo is only the verb about itself
ok(ev("['Beppe mi chiama', 'Nessuno ti chiama', 'Mi chiamano tutti'].every(x => !rcwFind(rcwTokens(x), x).some(f => f.id === 'chiamarsi'))")
   && ev("['Mi chiamo Marta', 'Come ti chiami', 'Si chiama Stella', 'Si chiamano Elio e Tino'].every(x => rcwFind(rcwTokens(x), x).some(f => f.id === 'chiamarsi'))"),
   'Beppe mi chiama (he calls me) isn\'t put down to names; mi chiamo, ti chiami, si chiama and si chiamano are');
ok(ev("['in Liguria', 'a Genova'].every(x => rcwFind(rcwTokens(x), x).some(f => f.id === 'a-in'))"), 'in Liguria and a Genova are A or in');
ok(ev("RACCONTI.every(s => s.alts.every(([, ...alts]) => alts.every(a => rcwExpand(a).length < 64)))"), 'no set of choices is so long that some are cut off (64)');

// ---- Checking a paragraph ----
const check = (p, text) => ev(`(() => { const r = rcwCheckPara(RACCONTI[0], ${p}, ${JSON.stringify(text)}); return { right: r.right, of: r.of,
  missed: r.sents.flatMap(x => x.tries.filter(t => !t.v).map(t => t.id)), lines: r.sents.flatMap(x => x.right ? [] : x.lines.map(l => l.html.replace(/<[^>]+>/g, ''))) }; })()`);
ok(ev("rcwText(RACCONTI[0]).every(p => { const r = rcwCheckPara(RACCONTI[0], p, RACCONTI[0].paragraphs[p]); return r.right === r.of; })"), 'the story itself, typed back, is right in every paragraph');
const loose = check(2, 'ma oggi e sabato oggi non lavoro');
ok(loose.right === 2 && loose.of === 2, 'no full stops, no capitals, no accents: still right — the paragraph is cut into the story\'s sentences by its words');
const pro = check(0, 'Io mi chiamo Paolo. Io ho 32 anni e vivo a Milano, in un piccolo appartamento vicino alla stazione. Sono un ingegnere. Lavoro in un grande ufficio grigio, con molte persone e molti computer. Lavoro da lunedì a venerdì, dalle nove alle sei.');
ok(pro.right === 5, 'a subject pronoun the verb already shows (Io mi chiamo, Io ho), digits (32), and other right Italian (vivo, un piccolo appartamento, sono un ingegnere, da lunedì a venerdì) all count');
ok(check(17, para(17).replace('ma io ascolto', 'ma ascolto')).right === 5, 'a pronoun inside the sentence can go too (ma io ascolto → ma ascolto)');
ok(check(4, para(4).replace('Nello zaino metto', 'Nello zaino io metto')).right === check(4, para(4)).right,
   'and one can come in before a verb inside the sentence (Nello zaino io metto)');
ok(ev(`(() => { const c = rcwCard(RACCONTI[0], ${JSON.stringify(firstSentence(43))}), t = rcwCard(RACCONTI[0], 'Arrivo in piazza alle sei e cinque.'), r = rcwCard(RACCONTI[0], '«Andata e ritorno.»'), q = rcwCard(RACCONTI[0], 'Come torno a Milano?');
  return ![...c.accepted, ...t.accepted, ...r.accepted, ...q.accepted].some(a => /\\b(tu sei|io ritorno|io torno)\\b/i.test(a)); })()`),
   'but not where the word is something else (sei = six, andata e ritorno) or in a question (Come io torno?)');
ok(ev(`(() => { const s = rcwCheckPara(RACCONTI[0], 4, ${JSON.stringify(para(4).replace('Nello zaino metto', 'Nello zaino io metto').replace('con il formaggio', 'formaggio'))}).sents.find(x => /zaino/.test(x.it));
  return sentenceBest(s.you, s.card).r.inA.has(2); })()`),
   'a sentence wrong elsewhere keeps your io (it is lined up with the version that has it, not struck)');
const slip = check(3, 'Sono le sette di mattina e sono già sveglio. Apro la finestra. Il cielo è blu e ci è il sole. È caldo. Penso: «Oggi non resto a casa. Oggi vado in montagna.»');
ok(slip.right === 4 && slip.of === 6 && slip.missed.includes('ce') && slip.missed.includes('tempo-fare'),
   `ci è and È caldo: 4 of 6 right, put down to C’è / ci sono and Il tempo con fare (${slip.missed.join(', ')})`);
ok(slip.lines.some(l => /^c’è, not ci è: /.test(l)) && slip.lines.some(l => /^fa caldo, not è caldo: .*the day does it, with fare/.test(l)),
   `each slip explained in a line: ${slip.lines.join(' | ')}`);
const hours = check(0, para(0).replace('dalle nove alle sei', 'da nove a sei'));
ok(hours.missed.includes('dalle-alle') && hours.lines.length === 1 && /^dalle nove alle sei, not da nove a sei/.test(hours.lines[0]),
   'one slip, one line: dalle nove alle sei — Why\'s own lines about dalle and alle are left out, as the pattern says it already');
const rules = check(1, 'Ogni mattina prendo il treno delle otto. Il treno è sempre pieno. Persone leggono il giornale, guardano il telefono o dormono. Bevo un caffè e guardo fuori della finestra. Fuori ci sono case, strade, macchine. Tutto è grigio, come mio ufficio.');
ok(['articolo', 'prep-art', 'possessivi'].every(id => rules.missed.includes(id)), `Why's rules are patterns too: the article, joined prepositions, possessives (${rules.missed.join(', ')})`);
ok(check(12, '«Buongiorno, giovanotto. Lei vai a Varese?»').missed.includes('lei') && check(17, para(17).replace('Ha ottantadue', 'È ottantadue')).missed.includes('avere'),
   'Lei vai → the polite you; È ottantadue anni → avere');
// Dec 22, 2026: il treno a Varese — a train, a bus or a ticket takes per
const heading = ev(`(() => { const s = raccontoById('lista'), r = rcwCheckPara(s, 0, s.paragraphs[0].replace('per Varese', 'a Varese').replace('per Boarezzo', 'a Boarezzo'));
  return { right: r.right, of: r.of, sents: r.sents.filter(x => !x.right).map(x => ({ missed: x.tries.filter(t => !t.v).map(t => t.id).join(), lines: x.lines.map(l => l.html.replace(/<[^>]+>/g, '')) })) }; })()`);
ok(heading.of - heading.right === 2 && heading.sents.every(x => x.missed === 'per-meta' && x.lines.length === 1)
   && /^per varese, not a varese: .*vado a Varese/i.test(heading.sents[0].lines[0]) && /^per boarezzo, not a boarezzo: /i.test(heading.sents[1].lines[0]),
   `il treno a Varese, l'autobus a Boarezzo: each explained in one line, as per + where it's heading (${heading.sents.map(x => x.lines.join(' | ')).join(' / ')})`);
ok(ev("['vado a Varese', 'il cioccolato per Rosa'].every(x => !rcwFind(rcwTokens(x), x).some(f => f.id === 'per-meta'))"), 'but not vado a Varese, nor per + a person');

// ---- The patterns: found where they are, and nowhere else ----
const found = ev(`(() => { const s = RACCONTI[0], c = {}; for (const p of rcwText(s)) for (const it of rcwSentences(s.paragraphs[p])) { const w = rcwTokens(rcwBare(it)); for (const f of rcwFind(w, it)) (c[f.id] = c[f.id] || []).push(f.idx.map(i => w[i]).join(' ')); } return c; })()`);
ok(found['tempo-fare'].length === 3 && found.lei.length === 5 && found['dalle-alle'].length === 2 && found.ore.every(x => !/montagne/.test(x)),
   `the finders over the whole story: fa caldo / fa freddo ×3, Lei ×5, dalle … alle ×2, the time never on “sono le montagne” (${found.ore.join(' · ')})`);
ok(ev("RCW_PATTERNS.every(P => P.name && P.plain && P.gloss && P.why && P.remember && P.trap.length && (P.find || P.match))") && ev('RCW_PATTERNS.length') === 19,
   '19 patterns, each with its explanation: name, the trap, why, how to remember it');
ok(ev("RCW_PATTERNS.filter(P => P.kind !== 'nudge').every(P => rcwStoryLines(RACCONTI[0], P).length > 0 || ['stare', 'mi-piace'].includes(P.id))"),
   'every pattern but stare and mi piace (not in this story) shows lines from the story in its sheet');

// ---- In the reader: English (Dec 23 2026: one button into a story, in Italian; English is inside, with nothing chosen for you) ----
ok(d.querySelectorAll('#map-panel .rc-actions button').length === 1 && !d.querySelector('[data-write]'), 'the story\'s card has one button');
{
  let y = 900; const to = w.scrollTo; w.scrollTo = (a, b) => { y = typeof a === 'object' ? a.top : b; };
  english(); y === 0 || ok(false, `the top of the page (${y})`);
  w.scrollTo = to;
}
ok(d.querySelector('.container').dataset.view === 'racconto' && ev('rcw.p') === null && !d.querySelector('.is-now, [aria-current]') && !strip() && !d.getElementById('rcw-input')
   && d.querySelector('.container').dataset.writing === 'idle' && d.querySelector('.rc-mode [data-mode="en"]').getAttribute('aria-pressed') === 'true',
   'English: from the top of the page, no paragraph chosen, and nothing along the bottom');
ok(d.querySelectorAll('.rc-para [role="button"]').length === 57 && !d.querySelector('.rc-w')
   && d.querySelector('.rc-para[data-p="0"] .rc-p').classList.contains('rc-first') && d.querySelectorAll('.rcw-pen').length === 57,
   'the page laid out as the Italian is: every paragraph in English, the drop cap, a pencil by each');
ok(!prova() && score() === '0 of 57 paragraphs correct' && !!d.querySelector('.rc-eyebrow #rc-score') && ticked() === '', 'nothing saved before a paragraph is checked; one plain score, in the line over the title');
pick(0);
ok(d.querySelector('.container').dataset.writing === '1' && !!d.getElementById('rcw-input') && /^My name is Paolo/.test(nowText()) && d.querySelector('.rc-para.is-now .rc-p').getAttribute('aria-current') === 'true'
   && strip().textContent.trim() === 'Controlla' && !strip().querySelector('.rcw-bar, .rcw-count'), 'a tap on a paragraph: that one highlighted, and a box for the Italian with nothing else in it');
type(para(0)); go();
ok(/All 5 sentences right/.test(status()) && d.getElementById('rcw-go').textContent === 'Avanti →' && prova() && prova().paras[0].ok === 1
   && score() === '1 of 57 paragraphs correct' && ticked() === '0',
   'all right: saved at once, 1 of 57 correct, and the paragraph gets its tick');
ok(!/My name is Paolo/.test(strip().textContent) && /Mi chiamo Paolo/.test(d.querySelector('.rcw-marked').textContent) && /^(Correct\. )?My name is Paolo/.test(nowText()),
   'checked: your Italian in the strip; the English you wrote from stays on the page above it');
ok(d.querySelector('.rc-para[data-p="0"]').classList.contains('is-now') && /^Correct\. /.test(d.querySelector('.rc-para[data-p="0"] .rc-p').textContent)
   && d.querySelector('.rc-para[data-p="0"] .rc-p').lang === 'en' && !/Mi chiamo/.test(d.querySelector('.rc-text').textContent),
   'and the page stays in English — no Italian on it, neither the story\'s nor yours; the paragraph keeps its highlight');
go();
ok(ev('rcw.p') === 1 && /^Every morning/.test(nowText()) && prova().cur === 1, 'Avanti: the next paragraph');

// No Sbircia, First letters or Salta (Dec 2026, Nassim: clutter — any paragraph can be chosen, so there's nothing to skip)
ok(!d.getElementById('rcw-peek') && !d.getElementById('rcw-letters') && !d.getElementById('rcw-skip') && !d.querySelector('.rcw-hints')
   && !/Sbircia|First letters|Salta/.test(strip().textContent), 'the strip: just where you are, the box and Controlla — no Sbircia, First letters or Salta');
// Only the first sentence: the rest missed — and straight on (Dec 2026, Nassim: no typing the missed sentences again)
type(firstSentence(1)); go();
const of1 = prova().paras[1].of;
ok(of1 > 2 && status() === `1 of ${of1} sentences right` && prova().paras[1].ok === 0 && score() === '1 of 57 paragraphs correct' && !d.querySelector('[data-rcw-mine]')
   && !d.getElementById('rcw-retype') && d.getElementById('rcw-go').textContent === 'Avanti →',
   'only the first sentence written: the rest missed, nothing to type again, Avanti — and no “mine was right” for a sentence not written at all');
ok(d.querySelectorAll('.rcw-marked .rcw-s.is-none').length === 1 && d.querySelectorAll('.rcw-s.is-none .rcw-miss').length === of1 - 1
   && d.querySelectorAll('.rcw-marked .rcw-s.is-right').length === 1,
   'the sentences not written gathered in one card, after the one you wrote');
go();

// A slip: explained, with its pattern; the missed sentence typed again
type('Ma oggi è sabato. Oggi lavoro.'); go();
ok(status() === '1 of 2 sentences right' && /Oggi <s class="rcw-wrong">|<mark class="rcw-miss">non<\/mark>/.test(d.querySelector('.rcw-marked').innerHTML)
   && !d.getElementById('rcw-retype') && !d.querySelector('.rcw-target') && d.getElementById('rcw-go').textContent === 'Avanti →'
   && d.querySelectorAll('.rcw-marked [data-rcw-mine]').length === 1 && d.querySelector('[data-rcw-mine]').dataset.rcwMine === '1'
   && prova().paras[2].ok === 0 && JSON.stringify(prova().paras[2].m) === '[1]',
   'a slip: 1 of 2 right, the missing word marked in your sentence, a “mine was right” beside it — nothing to type again, saved as a slip in sentence 2');
d.querySelector('.rc-eyebrow-name').click();
ok(ev('rcw.idle') === true && !d.querySelector('.rc-para.is-now'), 'a click off puts the paragraph down, checked or not');
d.querySelector('[data-rcw-p="2"]').click();
ok(!ev('rcw.idle') && ev('rcw.p') === 2 && ev('rcw.phase') === 'checked' && status() === '1 of 2 sentences right', 'and a tap on it brings it back as it was, checked');
go();

// The patterns, with their tags, and Spiegami
type('Sono le sette di mattina e sono già sveglio. Apro la finestra. Il cielo è blu e ci è il sole. È caldo. Penso: «Oggi non resto a casa. Oggi vado in montagna.»'); go();
ok(/<s class="rcw-wrong">ci<\/s> <mark class="rcw-miss">c’<\/mark>è il sole/.test(d.querySelector('.rcw-marked').innerHTML)
   && /<s class="rcw-wrong">È<\/s> <mark class="rcw-miss">Fa<\/mark> caldo/.test(d.querySelector('.rcw-marked').innerHTML),
   'your Italian, marked: ~~ci~~ c’è il sole (the c’ joined to its è, no gap) · ~~È~~ Fa caldo');
const cards = [...d.querySelectorAll('.rcw-marked > .rcw-s')], wrong = cards.filter(c => c.classList.contains('is-wrong'));
ok(wrong.length === 2 && wrong.every(c => c.querySelector('[data-rcw-mine]') && c.querySelector('.rcw-why li'))
   && /ci c’è il sole/.test(wrong[0].querySelector('.rcw-s-it').textContent) && !/caldo/.test(wrong[0].textContent) && /Fa caldo/.test(wrong[1].querySelector('.rcw-s-it').textContent)
   && cards.some(c => c.classList.contains('is-right')) && cards.map(c => c.className).join() !== wrong.map(c => c.className).join(),
   'sentence by sentence: a card for each wrong one, its “mine was right” and its whys inside it; the right ones between them');
const tagText = [...d.querySelectorAll('.rcw-why .rcw-tag')].map(t => t.textContent);
ok(tagText.some(t => /C’è \/ ci sono · first time/.test(t)) && tagText.some(t => /Il tempo con fare · first time/.test(t)), `each slip's pattern tagged: ${tagText.join(' | ')}`);
const pats = store('mazzo-patterns-v1');
ok(pats.ce.t.slice(-1)[0][1] === 0 && pats['tempo-fare'].t.slice(-1)[0][1] === 0 && pats['tempo-fare'].ex[0].you === 'è caldo' && pats['tempo-fare'].ex[0].right === 'fa caldo',
   'each try kept, with what you wrote: è caldo for fa caldo');
[...d.querySelectorAll('[data-rcw-sheet="tempo-fare"]')][0].click();
const sheet = d.getElementById('rcw-sheet');
ok(sheet && /Il tempo con fare/.test(sheet.querySelector('.rcw-sheet-title').textContent) && /Three kinds of hot/.test(sheet.textContent) && /ho caldo/.test(sheet.textContent)
   && /Fuori fa freddo, ma la cucina è calda/.test(sheet.textContent) && /è caldo/.test(sheet.querySelector('.rcw-record + section, .rcw-sheet').textContent) && /Practise · 3 paragraphs/.test(sheet.textContent),
   'Spiegami: the sheet — the trap, three kinds of hot, the story\'s own lines, your record, and Practise · 3 paragraphs');
sheet.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
ok(!d.getElementById('rcw-sheet'), 'Esc closes it');
const hot = ev("rcw.res.sents.findIndex(x => /caldo/.test(x.it))");
ok(d.querySelectorAll('.rcw-marked [data-rcw-mine]').length === 2 && !!d.querySelector(`[data-rcw-mine="${hot}"]`), 'a “mine was right” beside each sentence you got wrong');
d.querySelector(`[data-rcw-mine="${hot}"]`).click();
ok(store('mazzo-patterns-v1')['tempo-fare'].t.slice(-1)[0][1] === 1 && prova().paras[3].r === 5 && !d.querySelector(`[data-rcw-mine="${hot}"]`)
   && d.querySelectorAll('.rcw-marked [data-rcw-mine]').length === 1 && /5 of 6 sentences right/.test(status()),
   '“Mine was right”: that sentence counts as right — and its pattern try with it; the other stays wrong');
go();

type(firstSentence(4)); go();
ok(prova().paras[4].ok === 0 && !prova().paras[4].skip && !('help' in prova().paras[4]), 'another slip: not correct, and nothing kept about help or skipping');
go();

// Back to Italian, and to English again: nothing chosen
d.querySelector('.rc-mode [data-mode="it"]').click();
ok(!strip() && d.querySelectorAll('.rc-w').length > 1000 && !d.querySelector('.container').dataset.writing, 'Italiano: the reader as it was, words to tap');
d.querySelector('.rc-mode [data-mode="en"]').click();
ok(!strip() && ev('rcw.p') === null && !d.querySelector('.is-now') && ev('rcw.provaId') === prova().id, 'English again: nothing chosen, however far you\'d got');
pick(5);

// The change of language (Dec 22 2026): your paragraph keeps its height, the old words fade over a page already in the new
// language, and nothing in that picture can be clicked, read out or found. (An English paragraph here is 140px, an Italian 100.)
{
  const P = w.HTMLElement.prototype, rect = P.getBoundingClientRect, was = Object.getOwnPropertyDescriptor(w, 'scrollY'), to = w.scrollTo;
  let y = 700; const moves = [];
  Object.defineProperty(w, 'scrollY', { configurable: true, get: () => y });
  w.scrollTo = (a, b) => { y = typeof a === 'object' ? a.top : b; };
  P.getBoundingClientRect = function () {
    if (this.matches('.container > header')) return { top: 20 - y, bottom: 90 - y, left: 0, right: 600, width: 600, height: 70 };
    if (!this.classList.contains('rc-para') || !this.dataset.p) return rect.call(this);
    const h = this.closest('.is-writing') ? 140 : 100, top = 300 + this.dataset.p * h - y; return { top, bottom: top + h, left: 0, right: 600, width: 600, height: h };
  };
  P.animate = function (k, o) { moves.push([this, k, o]); return { finished: { then: f => f() } }; };
  const mode = m => d.querySelector(`.rc-mode [data-mode="${m}"]`).click(), down = p => d.querySelector(`.rc-para[data-p="${p}"]`).getBoundingClientRect().top, ghost = () => d.querySelector('.rc-ghost');
  mode('it');
  ok(down(5) === 300 && y === 500, 'Italiano: the paragraph you were writing keeps its height on the screen');
  ok(!strip() && d.querySelectorAll('.rc-reader:not(.rc-ghost) .rc-w').length > 1000 && ghost().getAttribute('aria-hidden') === 'true' && /I walk to the station/.test(ghost().textContent)
    && !ghost().querySelector('[id], [role], [tabindex], [data-p], [data-rcw-p]') && ghost().querySelector('.rcw-strip') && ghost().previousElementSibling.matches('.rc-reader'),
    'the page is in Italian at once, under a picture of the English on its way out: no ids, buttons or paragraphs in it to find');
  ok(moves.some(([el, k]) => ghost().contains(el) && k[0].opacity === 0) && moves.some(([el, k]) => el.dataset.p === '5' && k[0].opacity === 0 && k[0].offset === 0), 'the old words fade out, the new fade in');
  y = 2500; moves.length = 0; mode('en');
  ok(y === 0 && ev('rcw.p') === null && !strip() && moves.some(([el, k]) => el.matches('.container > header') && k[0].opacity === 0 && k[0].offset === 0), 'English: the top of the page, its heading fading in with the words');
  mode('it');
  ok(y === 2500, `straight back: where you\'d read to (${y})`);
  mode('en'); y = 300 + 30 * 140 - 200; mode('it');
  ok(down(29) === 60, `after going down the English: the paragraph at the top of the screen keeps its height (${down(29)})`);
  mode('en'); y = 1000; moves.length = 0; pick(6);
  ok(down(6) === 140 && y === 1000 && moves.some(([el, k]) => el.id === 'rcw-strip' && /translateY/.test(k[0].transform)), 'a paragraph picked up stays where you tapped it, and the box slides up');
  moves.length = 0; d.querySelector('.rc-fine').click();
  ok(y === 1000 && !strip() && moves.some(([el, k]) => el.matches('.rc-ghost > .rcw-strip') && /translateY/.test(k[0].transform)) && !moves.some(([, k]) => 'opacity' in k[0]), 'put down: the page stays put, and the box slides back down');
  mode('it'); moves.length = 0; w.matchMedia = q => ({ matches: /reduce/.test(q), addEventListener() {}, removeEventListener() {} });
  mode('en');
  ok(!ghost() && !moves.length && ev('raccontoState.mode') === 'en', 'with reduced motion: the other language, and nothing moves');
  delete w.matchMedia; delete P.animate; P.getBoundingClientRect = rect; w.scrollTo = to; if (was) Object.defineProperty(w, 'scrollY', was); else delete w.scrollY;
  ev('rcwGoTo(5)');
}

// A tap on a paragraph to write it
d.querySelector('[data-rcw-p="10"]').click();
ok(ev('rcw.p') === 10 && /^I pay and go to platform four/.test(nowText()) && status() === '', 'a tap on any paragraph: that one now');
d.querySelector('[data-rcw-p="2"]').click();
type(para(2)); go();
ok(prova().paras[2].goes.map(g => g[1]).join() === '0,1' && score() === '2 of 57 paragraphs correct' && ticked() === '0,2', 'one missed before, right this time: correct — 2 of 57');
go();
ok(ev('rcw.p') === 3, 'Avanti: the next paragraph not yet correct');

// Correct stays correct (Dec 22 2026, Nassim) — and can be done again
d.querySelector('[data-rcw-p="2"]').click();
ok(ev('rcw.p') === 2 && status() === '' && d.getElementById('rcw-input').value === '' && ticked() === '0,2', 'a correct one can be written again: its tick says enough');
type('Ma oggi è sabato. Oggi lavoro.'); go();
ok(status() === '1 of 2 sentences right' && score() === '2 of 57 paragraphs correct' && ticked() === '0,2' && prova().paras[2].goes.map(g => g[1]).join() === '0,1,0',
   'a slip the next time is shown and saved, but the paragraph stays correct: still 2 of 57');
go();
ok(ev('rcw.p') === 3 && prova().cur === 3, 'and Avanti goes on to the next one not yet correct');
d.querySelector('[data-rcw-p="5"]').click();

// A click off the paragraph puts it down (Dec 2026): no highlight, no strip, no keys; picked up again as it was
type('Faccio colazione');
d.querySelector('.rc-head').click();
ok(ev('rcw.idle') === true && !d.querySelector('.rc-para.is-now') && !d.getElementById('rcw-input') && score() === '2 of 57 paragraphs correct'
   && !strip() && d.querySelector('.container').dataset.writing === 'idle',
   'a click anywhere off it: the paragraph put down, and nothing left along the bottom');
pick(5);
ok(!ev('rcw.idle') && ev('rcw.p') === 5 && d.getElementById('rcw-input').value === 'Faccio colazione' && !!d.querySelector('.rc-para.is-now[data-p="5"]')
   && d.querySelector('.container').dataset.writing === '1', 'a tap on it again: what you\'d typed still there');
d.querySelector('.rcw-strip .rcw-in').click(); d.querySelector('.rc-mode [data-mode="en"]').click();
ok(!ev('rcw.idle'), 'a click in the strip or on a control keeps it');
d.getElementById('rcw-input').dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
ok(ev('rcw.idle') === true, 'Esc puts it down too');
d.querySelector('[data-rcw-p="5"]').click();
ok(!ev('rcw.idle') && ev('rcw.p') === 5 && d.getElementById('rcw-input').value === 'Faccio colazione', 'and a tap on the paragraph picks it up');

// ---- Coming back: the stories' list, with the same score ----
ev('showSetup()');
ok(d.querySelector('.rc-row .rc-row-score').textContent === '2 of 57 paragraphs correct' && d.querySelector('#map-panel .rc-score').textContent.trim() === '2 of 57 paragraphs correct'
   && !/Prova|prove|clean|redo|slipping|¶/i.test(d.querySelector('.rc-home').textContent) && !d.querySelector('.rc-home .rcw-chip, .rc-home .rcw-sq'),
   'the list and the panel: 2 of 57 paragraphs correct, and nothing else to work out');

// a fresh page: everything saved, from storage
const C = boot({ 'flipcards-subject': 'racconti', 'mazzo-racconti-write-v1': w.localStorage.getItem('mazzo-racconti-write-v1'), 'mazzo-patterns-v1': w.localStorage.getItem('mazzo-patterns-v1') });
english(C.d);
ok(C.ev('rcw.p') === null && !C.d.querySelector('.is-now, #rcw-strip') && score(C.d) === '2 of 57 paragraphs correct'
   && [...C.d.querySelectorAll('.rcw-ok')].map(x => x.dataset.p).join() === '0,2' && [...C.d.querySelectorAll('.rc-reader .rc-p')].every(x => x.lang === 'en'),
   'next time: nothing chosen, the score and the ticks as they were, the page all English');

// what was written before the one score: any go that was right, in any prova, counts
const old = ev(`(() => { const s = raccontoById('lista'), all = JSON.parse(localStorage.getItem('mazzo-racconti-write-v1'));
  all.lista = { cur: null, at: 9, prove: { p1: { id: 'p1', n: 1, start: 1, at: 5, end: 5, paras: { 0: { ok: 1, at: 1 }, 1: { ok: 0, at: 2 }, 2: { ok: 0, at: 3, goes: [[3, 0], [4, 1]] }, 999: { ok: 1, at: 4 } } },
    p2: { id: 'p2', n: 0, only: [1], label: 'The 1 to redo', start: 6, at: 9, end: 9, paras: { 0: { ok: 0, at: 7 }, 1: { ok: 1, at: 8 } } } } };
  localStorage.setItem('mazzo-racconti-write-v1', JSON.stringify(all)); return [...rcwCorrect(s)].join(); })()`);
ok(old === '0,1,2', 'what you\'d written before counts: right in any go of any old prova is correct, whatever came after (and a paragraph the story no longer has isn\'t)');

// a pattern's Practise: just its paragraphs, then back to the story
english();
ev("rcwOpenSheet('tempo-fare')");
d.getElementById('rcw-sheet-go').click();
const hots = ev("rcwOccurs(RACCONTI[0]).get('tempo-fare')");
ok(hots.length === 3 && ev('rcw.p') === hots[0] && d.querySelectorAll('.rcw-ctx').length === 54 && [...d.querySelectorAll('.rcw-ctx .rc-p')].every(x => x.lang === 'en'),
   'Practise · 3 paragraphs: those three, the rest of the story faded around them');
for (const p of hots) { ok(ev('rcw.p') === p, `then ¶ ${p}`); type(para(p)); go(); go(); }
ok(/That was all 3/.test(strip().textContent) && score() === '5 of 57 paragraphs correct' && prova().cur === 3, 'the three done, counted in the one score; your place in the story kept');
d.getElementById('rcw-again').click();
ok(!ev('rcw.only') && !d.querySelector('.rcw-ctx') && ev('rcw.p') === ev('rcwTodo(RACCONTI[0], rcwCorrect(RACCONTI[0]), 3)'), 'Carry on with the story: the whole of it again, at the next one not yet correct');

// the last one correct: all 57, and the story can be written again
ev(`(() => { const all = JSON.parse(localStorage.getItem('mazzo-racconti-write-v1')), rec = all.fontanella, pr = rec.prove[rec.cur];
  for (const p of rcwText(RACCONTI[0]).slice(0, -1)) pr.paras[p] = { ok: 1, r: 1, of: 1, m: [], slips: [], at: 1 };
  delete pr.paras[57]; localStorage.setItem('mazzo-racconti-write-v1', JSON.stringify(all)); rcwGoTo(57); })()`);
type(firstSentence(57) + ' Ciao.'); go();
const lastOne = ev('rcwText(RACCONTI[0]).length - rcwCorrect(RACCONTI[0]).size');
if (lastOne) { go(); ok(ev('rcw.p') === 57 && ev('rcw.phase') === 'type', 'the only one left, missed: Avanti brings it back'); type(para(57)); go(); }
go();
ok(/All 57 paragraphs correct/.test(strip().textContent) && !!d.getElementById('rcw-again') && prova().cur === 0, 'the last one correct: All 57 paragraphs correct');
d.getElementById('rcw-again').click();
type('Ciao.'); go();
ok(ev('rcw.p') === 0 && score() === '57 of 57 paragraphs correct' && ticked().split(',').length === 57 && !/correct/.test(status()), 'Write it again from the start: the first paragraph, and a miss takes nothing away');
go();
ok(ev('rcw.p') === 1 && ev('rcw.phase') === 'type', 'with all of them correct, Avanti simply goes through the story');

// a pattern that keeps slipping: its sheet says so
ev(`(() => { const all = JSON.parse(localStorage.getItem('mazzo-patterns-v1')); all.ce = { t: [[1, 0, 'x'], [2, 0, 'x'], [3, 1, 'x'], [4, 0, 'x']], ex: [] }; localStorage.setItem('mazzo-patterns-v1', JSON.stringify(all)); })()`);
ok(ev("patternState('ce').slipping") && !ev("patternState('ce', { ce: { t: [[1, 0], [2, 1], [3, 1], [4, 1], [5, 1]] } }).slipping"), 'keeps slipping: 3 or more tries, half the last 6 missed — gone after 4 right in a row');
ev("rcwOpenSheet('ce')");
ok(/keeps slipping/.test(d.getElementById('rcw-sheet').textContent), 'its sheet says so');
d.getElementById('rcw-sheet-x').click();
ev('showSetup()');

// ---- A phone: Il Mazzo's own keyboard under the strip ----
ev('setOwnKeyboard(true)');
english(); pick(2);
const kb = d.getElementById('mz-kb'), key = k => kb.querySelector(`[data-k="${k}"]`).click();
ok(d.querySelector('.container').classList.contains('own-kb') && d.getElementById('rcw-input').hasAttribute('readonly'), 'on a phone the box takes Il Mazzo\'s own keys (the phone\'s keyboard never opens)');
['m', 'a', 'space', 'o', 'g', 'g', 'i', 'space', 'e', 'space', 's', 'a', 'b', 'a', 't', 'o', 'space', 'o', 'g', 'g', 'i', 'space', 'n', 'o', 'n', 'space', 'l', 'a', 'v', 'o', 'r', 'o'].forEach(key);
ok(d.getElementById('rcw-input').value === 'ma oggi e sabato oggi non lavoro', 'the keys type into it');
key('go');
ok(/All 2 sentences right/.test(status()), 'and the check key checks it');
ev('setOwnKeyboard(false)');

// ---- Kept, backed up, synced; and reading counted ----
ok(ev("storageKeys().includes('mazzo-racconti-write-v1') && storageKeys().includes('mazzo-patterns-v1')") && ev("syncedKeys().get('mazzo-racconti-write-v1')") === 'write' && ev("syncedKeys().get('mazzo-patterns-v1')") === 'patterns',
   'both new stores are in backups, and sync');
d.querySelector('.rc-mode [data-mode="it"]').click();
w.dispatchEvent(new w.Event('scroll'));
w.dispatchEvent(new w.Event('scroll'));
ok(store('mazzo-racconti-read-v1').fontanella.reads === 1, 'reading to the end counts once per opening');
ev('showSetup()');
const readButton = () => d.querySelector('#map-panel .rc-actions [data-open]');
ok(readButton().textContent === 'Read' && !readButton().dataset.at, 'the card of a story read to the end still just says Read, from the top');
w.localStorage.setItem('mazzo-racconti-read-v1', JSON.stringify({ fontanella: { p: 1, at: 1 } }));
ev('showSetup()');
ok(readButton().textContent === 'Read' && readButton().dataset.at === '1', 'and so does one left half-way, though it opens where you were');
ok(B.errors.length === 0 && C.errors.length === 0, `no errors ${B.errors.join(' ')}`);
done();
