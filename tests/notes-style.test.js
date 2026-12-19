// Card notes, plain and short (Dec 2026, Nassim: "simple sentences in non-verbose English, concise and to the point";
// then "less punctuation like '' and more formatting", fewer colons). Italian in <em>, English words in <b>, the
// sentences running on as one paragraph (Dec 16, 2026, Nassim: the tip no longer gets a line of its own, so no <br>);
// meanings in plain words, never in quote marks; and nothing the origin line above the note already shows (origins
// checks that). The adjectives' original tips (adjData) are the user's own game, kept as
// they were, so they aren't checked here.
const { boot, ok, done } = require('./harness');

const B = boot({ 'flipcards-subject': 'nouns' });
const notes = JSON.parse(B.ev(`JSON.stringify([
  ...NOUN_ITEMS.map(n => ['n:' + n.noun, n.note]),
  ...VERB_ITEMS.map(n => ['v:' + n.noun, n.note]), ...IRREG_ITEMS.map(n => ['i:' + n.noun, n.note]),
  ...Object.entries(ADJ_NEW_NOTES).map(([k, v]) => ['a:' + k, v]), ...Object.entries(ADJ_NOTE_ADDITIONS).map(([k, v]) => ['aa:' + k, v]),
  ...AVV_DATA.map(r => ['d:' + r.key, r.note]), ...Object.entries(PHRASE_NOTES).map(([k, v]) => ['p:' + k, v]),
  ...NUMERI_ITEMS.map(n => ['nu:' + n.noun, n.note]), ...Object.entries(PP_ODD_NOTES).map(([k, v]) => ['pp:' + k, v]),
  ...Object.entries(SIDICE_TOPICS).map(([k, v]) => ['sd:' + k, v.note]), ...SIDICE_DATA.filter(r => r[6] && r[6].note).map(r => ['sdi:' + r[3], r[6].note]),
  ...Object.entries(PRON_TOPIC_NOTES).map(([k, v]) => ['pr:' + k, v]), ...PRON_DATA.filter(r => r[5]).map(r => ['pri:' + r[2], r[5]]),
  ...Object.entries(DET_TOPIC_NOTES).map(([k, v]) => ['dt:' + k, v]), ...DET_DATA.filter(r => r[2][4]).map(r => ['dti:' + r[2][0], r[2][4]]),
].filter(([, v]) => v))`));
ok(notes.length > 2500, `the hand-written notes, and the numbers' made ones (${notes.length})`);

const text = s => s.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
const failing = test => notes.filter(([, v]) => test(v)).map(([k]) => k);
const say = list => list.length ? `: ${list.slice(0, 8).join(', ')}${list.length > 8 ? ` and ${list.length - 8} more` : ''}` : '';

const tags = failing(v => (v.match(/<[^>]*>/g) || []).some(t => !/^<\/?(em|b)>$/.test(t))
  || ['em', 'b'].some(t => (v.match(new RegExp(`<${t}>`, 'g')) || []).length !== (v.match(new RegExp(`</${t}>`, 'g')) || []).length));
ok(tags.length === 0, `only <em> and <b>, in pairs: no <br>, the sentences run on${say(tags)}`);
const quotes = failing(v => /(^|[\s(])['‘"“][^'’"”]{1,60}['’"”]/.test(' ' + v.replace(/<[^>]+>/g, '')));
ok(quotes.length === 0, `no words in quote marks: English words are bold, meanings plain${say(quotes)}`);
const colons = failing(v => /[A-Za-zà-ù)>!?]:\s/.test(v.replace(/<\/(em|b)>/g, '')));
ok(colons.length === 0, `no colons inside sentences${say(colons)}`);
const dashes = failing(v => (text(v).match(/—|–/g) || []).length > 1);
ok(dashes.length === 0, `no chains of dashes${say(dashes)}`);
const long = failing(v => text(v).length > 320);
ok(long.length === 0, `short: never past 320 characters${say(long)}`);
const spaces = failing(v => v !== v.trim() || /\s{2,}/.test(v));
ok(spaces.length === 0, `tidy spacing${say(spaces)}`);

// On the card: the note's bold words come through, as one paragraph
B.ev("selectedNouns = new Set(['giorno']); updateReadout();");
B.d.getElementById('start-btn').click();
B.d.getElementById('answer').value = 'il giorno';
B.d.getElementById('submit').click();
const note = B.d.querySelector('.card .fb-line .feedback-note');
ok(note && note.innerHTML === B.ev("NOUN_ITEMS.find(n => n.noun === 'giorno').note"), 'il giorno: its note on the back, as written');
ok(B.errors.length === 0, 'no errors along the way');
done();
