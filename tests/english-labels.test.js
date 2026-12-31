// The app's frame is in English (Dec 30 2026, Nassim: "menus, navigation buttons etc"): menus, buttons, headings, hints
// and what a screen reader hears. The Italian that stays is what's being learnt (cards, examples, stories, grammar
// forms), the names of the topics, their groups and the two pictures, each with its English beside it (Nassim: "keep
// both, Italian first"), and the app's own name. A label's slip gives its Italian.
const { boot, ok, done } = require('./harness');

// The labels as they were, none of which may come back. Checked on the frame alone (FRAME), never on a card or a topic's name
const OLD = /(^|[^\p{L}])(la mia mano|da fare|a spasso|le regole|le scene|il percorso|tappa|la lezione|il mio italiano|la mappa|i progressi|questo giro|ripassa|ripasso|l[’']ultimo mazzo|il mazzo salvato|riprendi|esci|salta|controlla|avanti|riscrivi|mescola|scegli|salva|salvato|corretto|sostantivi|aggettivi|avverbi|numeri|possessivi|pronomi|preposizioni|frasi|racconti|presente|participi|verbi|parole|grammatica|in lettere|in cifre|a orecchio|coniugazioni|singolare|plurale|infinito|completo|per ora|indice|leggi|rileggi|continua|segna|togli|ascolta|nuova prova|le mie parole|che cos[’']è|ricomincia|ripetizioni?|carta \d|giro \d|perché|nota|associazione|parti|articolo|aggettivo|una carta alla volta|fatto|magnifico|in corso|racconto|altre tappe|parole scelte|che verbo è|definito|determinativo|tutto giusto|mai visto)(?![\p{L}])/iu;
const FRAME = 'button, h1, h2, h3, header, nav, label, option, summary, [aria-label], [title], [placeholder], [data-gloss], .en-label, .subtitle, .family-name, .section-name, .pill-name, .fb-lbl, .fb-verdict, .mz-go-word, .focus-stat, #pronoun-hint, .badge, .msg, .todo-item';
const CONTENT = '.map-row, .map-group, .map-later-note, .theme-group-btn, .ph-group, .ph-row, .ph-topic, .ph-row-name, .map-panel .endings-title, .map-close, .map-tile, .hand-card, .verb-chip, .theme-chip, .family-list .map-it, .rc-p, .rc-w, .rc-row, .rc-tile, .pc-words, .pc-row, .pc-card, .sc-pick, svg, .sp-it, .weak-it, #prompt, .origin, .feedback-note, .fb-answer, [lang="it"]';
const italian = d => {
  const found = new Set(), check = t => { const m = OLD.exec((t || '').replace(/\s+/g, ' ')); if (m) found.add(`${m[2]} (“${t.trim().replace(/\s+/g, ' ').slice(0, 60)}”)`); };
  for (const el of d.querySelectorAll(FRAME)) {
    if (el.closest(CONTENT)) continue;
    for (const a of ['title', 'aria-label', 'placeholder']) check(el.getAttribute(a));
    for (const n of el.childNodes) if (n.nodeType === 3) check(n.data);
  }
  check(d.title.replace('Memento Vocabula', ''));
  return [...found];
};
const none = (d, what) => { const f = italian(d); ok(f.length === 0, `${what}: no Italian label${f.length ? ` — ${f.join(', ')}` : ''}`); };

const B = boot({ 'flipcards-subject': 'nouns' });
const { d, ev } = B;

// ---- the check itself sees what it should ----
const probe = d.createElement('button'); probe.textContent = '↻ Ripassa · 3'; d.body.append(probe);
ok(italian(d).length === 1, 'the check finds a label in Italian');
probe.remove();

// ---- every section's page, its menu and its rules ----
for (const s of ev('FAMILIES.flatMap(f => f.sections)')) {
  ev(`applySubject('${s}'); showSetup();`);
  const title = d.getElementById('app-title').textContent;
  none(d, `${title}’s page`);
  if (d.getElementById('rules-btn') || ev(`!!SECTION_CHARTS[subject]`)) { ev('openChart()'); none(d, `${title}’s rules`); ev('closeChart()'); }
}
ok(ev("FAMILIES.map(f => f.name).join('|')") === 'Words|Grammar|Stories', 'the three families: Words, Grammar, Stories');

// ---- the path, the scenes, My Italian ----
ev("applySubject('nouns'); showSetup();");
none(d, 'the path, beside a page');
for (const stage of ev('PC_STAGES.map(s => s.key)')) {
  const goals = ev(`pcGoals('${stage}').map(pcGoalText).join(' · ') + ' · ' + PC_STAGES.find(s => s.key === '${stage}').name`);
  ok(!OLD.test(goals), `a stage's goals: ${goals.slice(0, 60)}`);
}
ev("openPathLesson('nomi')"); none(d, 'a lesson');
ev("percorsoLesson = null; sceneOn = true; showSetup();"); none(d, 'Scenes');
for (const id of ev('SCENES.map(s => s.id)')) {
  ev(`openScene('${id}')`); none(d, `the picture ${id}`);
  const thing = d.querySelector('[data-thing]'); thing.dispatchEvent(new B.w.MouseEvent('click', { bubbles: true }));
  none(d, `the picture ${id}, one thing asked`);
}
ev("leaveScenes(); applySubject('nouns'); showSetup(); openItaliano();"); none(d, 'My Italian');
ev('closeItaliano()');

// ---- a round: the card, its back, a miss, the results ----
ev("applySubject('nouns'); showSetup(); direction = 'en-it'; selectedNouns = new Set(['casa', 'pane']); updateReadout();");
d.getElementById('start-btn').click();
const box = () => d.getElementById('answer'), press = () => d.getElementById('submit').click();
none(d, 'a card');
ok(d.getElementById('pronoun-hint').textContent === '+ article' && d.getElementById('change-btn').getAttribute('aria-label') === 'Exit', 'its hint: + article; the way out: Exit');
box().value = 'la bottiglia'; press();
none(d, 'a miss, to be written again');
box().value = ev('deck[index].italian'); press();
while (ev('container.dataset.view') === 'game' && ev('index') < ev('deck.length')) { box().value = ev('deck[index].italian'); press(); none(d, 'a right answer'); press(); if (ev('index') >= ev('deck.length')) break; }
none(d, 'the results');

// ---- a round kept before the change: its Italian name reads in English ----
ok(ev("storedLabel('La mia mano')") === 'My hand' && ev("storedLabel('Il Mazzo · Sostantivi · Presente')") === 'Memento Vocabula · Nouns · Present tense' && ev("storedLabel('Il Mazzo · Ripasso del giorno')") === 'Memento Vocabula · Daily review', 'a title kept in Italian, under the app\'s old name, is read in English under its new one');
ok(ev("storedLabel('Your most missed')") === 'Your most missed' && ev('storedLabel(undefined)') === '' && ev("storedLabel('constructor')") === 'constructor', 'any other title is left as it is');

// ---- the phone's Home: its tabs, and every sheet ----
{
  const P = boot({ 'flipcards-subject': 'nouns' }, w => {
    w.matchMedia = q => ({ matches: /pointer: coarse/.test(q), addEventListener() {}, removeEventListener() {} });
    w.scrollTo = () => {};
  });
  ok(P.ev('phoneOn()'), 'a phone');
  P.ev("selectedNouns = new Set(['casa', 'pane', 'giorno']); updateReadout();");
  for (const t of ['today', 'cards', 'stories', 'me']) { P.d.querySelector(`#ph-tabs [data-ph-tab="${t}"]`).click(); none(P.d, `the phone's ${t}`); }
  P.d.querySelector('#ph-tabs [data-ph-tab="cards"]').click();
  for (const s of ['sezioni', 'mano', 'impostazioni', 'cerca']) { P.ev(`phShow('${s}')`); none(P.d, `the phone's sheet ${s}`); P.ev('phClose()'); }
  ok(P.errors.length === 0, 'no errors on the phone');
}

// ---- addresses are as they were, so every link and bookmark still opens ----
ok(ev("['nouns', 'adjectives', 'racconti'].map(s => routeHash({ s })).join(' ')") === '#/sostantivi #/aggettivi #/racconti', 'the addresses keep their Italian names');
ok(B.errors.length === 0, 'no errors');
done();
