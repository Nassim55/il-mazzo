// Notes for every noun, written in batches, most common first. Since Dec 2026 (Nassim) they are plain and short — the
// picture behind the word, a trap, a phrase — and leave where it comes from to the origin line above them (notes-style).
const { boot, ok, done } = require('./harness');

const B = boot({ 'flipcards-subject': 'nouns' });
const notes = B.ev('NOUN_NOTES');
const keys = Object.keys(notes);
ok(B.warns.length === 0 && B.errors.length === 0, 'loads cleanly: every note is for a real noun, and none clashes with a note it already had');
ok(keys.every(k => B.ev(`NOUN_ITEMS.find(n => n.noun === ${JSON.stringify(k)}).note`) === notes[k]), `each of the ${keys.length} notes reaches its noun`);
const withNote = B.ev('NOUN_ITEMS.filter(n => n.note).length');
ok(withNote === B.ev('NOUN_ITEMS.length'), `every noun has a note: ${withNote} of ${B.ev('NOUN_ITEMS.length')} (Nov 20, 2026 — a new noun needs one too)`);
const firstWithout = B.ev('NOUN_FREQUENCY_ORDER.findIndex(k => !NOUN_ITEMS.find(n => n.noun === k).note)');
ok(firstWithout === -1, `the most common nouns are covered first: the first ${firstWithout === -1 ? 1697 : firstWithout} by frequency all have one`);
const bad = keys.filter(k => {
  const v = notes[k];
  return ['em', 'b'].some(t => (v.match(new RegExp(`<${t}>`, 'g')) || []).length !== (v.match(new RegExp(`</${t}>`, 'g')) || []).length)
    || /<(?!\/?(em|b)>|br>)/.test(v) || v.length < 30 || v.length > 300 || /\s{2,}/.test(v);
});
ok(bad.length === 0, `every note is tidy: tags in pairs (<em>, <b>, a <br>), between 30 and 300 characters (${bad.join(', ') || 'all fine'})`);

// After answering, the card shows it
B.ev("selectedNouns = new Set(['giorno']); updateReadout();");
B.d.getElementById('start-btn').click();
B.d.getElementById('answer').value = 'il giorno';
B.d.getElementById('submit').click();
ok(/a journey was once a day's travel/.test(B.d.getElementById('feedback').textContent), 'after answering, the card shows the note: il giorno — a journey was once a day\'s travel');
ok(/Curfew is <em>couvre-feu<\/em>/.test(B.ev("NOUN_ITEMS.find(n => n.noun === 'fuoco').note")) && /meant empty, so zero/.test(B.ev("NOUN_ITEMS.find(n => n.noun === 'cifra').note")), 'batch 2 too: il fuoco — curfew, couvre-feu; la cifra — empty, so zero');
ok(B.errors.length === 0, 'no errors along the way');
// The nouns of the new topics came with their notes
const newOnes = ['patente', 'allarme', 'influenza', 'aggiornamento', 'lavagna', 'etto', 'mutuo', 'orto'];
ok(newOnes.every(k => B.ev(`!!NOUN_ITEMS.find(n => n.noun === ${JSON.stringify(k)}).note`)) && /all'arme/.test(B.ev("NOUN_ITEMS.find(n => n.noun === 'allarme').note")),
   'the new topics\' nouns arrive with their notes: l\'allarme — from all\'arme!, to arms');
ok(B.ev("NOUN_THEMES.length") === 41 && ['strada-auto', 'misure', 'salute', 'emergenze', 'tecnologia', 'feste', 'burocrazia', 'soldi', 'istruzione', 'cucina-tavola', 'giardino-orto', 'panetteria', 'eria', 'chi-ci-lavora', 'composte', 'professioni', 'in-citta', 'materiali'].every(k => B.ev(`NOUN_THEMES.some(t => t.key === ${JSON.stringify(k)} && t.nouns.every(n => NOUN_ITEMS.some(x => x.noun === n)))`)),
   'the newer topics, every noun in them a real one: driving, measures, health, emergencies, technology, holidays, paperwork, money, school, the kitchen, the garden, the bakery (Nov 21), Pizzeria & co. — who works there, and the compounds (Nov 25) — the professions (Dec 2), and around town (Dec 8)');
done();
