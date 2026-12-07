const { boot, ok, done } = require('./harness');
const { d, ev, setVal, errors, warns } = boot();
d.querySelector('#subject-toggle [data-subject="presente"]').click();
const chip = v => { ev('fillGrid()'); return d.querySelector(`.verb-chip[data-noun="${v}"] .verb-chip-english`).textContent; };   // the folded grid's tiles are made when it opens
ok(chip('iniziare') === 'to start (initiate)' && chip('cominciare') === 'to begin (commence)', `chips: "${chip('iniziare')}" / "${chip('cominciare')}"`);
ev("selectedNouns = new Set(['iniziare', 'cominciare']); updateReadout();");
d.getElementById('start-btn').click();
ev("index = deck.findIndex(c => c.noun === 'iniziare' && c.person === 'io'); render();");
ok(d.getElementById('prompt').textContent === 'I start' && d.getElementById('verb-meta').textContent === 'to start (initiate)', 'conjugation card: "I start" under the meaning line "to start (initiate)"');
ev("index = deck.findIndex(c => c.noun === 'cominciare' && c.person === 'noi'); render();");
ok(d.getElementById('prompt').textContent === 'we begin' && d.getElementById('verb-meta').textContent === 'to begin (commence)', 'conjugation card: "we begin" under "to begin (commence)"');
d.getElementById('answer').value = 'cominciamo'; d.getElementById('submit').click();
ok(d.getElementById('feedback').className.includes('correct') && /one m in cominciare, two in 'commence'/.test(d.querySelector('.feedback-note').textContent), 'answer accepted; note carries the spelling tip');
// Infinitive mode, both directions
d.getElementById('change-btn').click();
d.querySelector('#mode-toggle [data-mode="infinitives"]').click();
d.getElementById('start-btn').click();
ev("index = deck.findIndex(c => c.noun === 'iniziare'); render();");
ok(d.getElementById('prompt').textContent === 'to start (initiate)', 'infinitive card shows "to start (initiate)"');
d.getElementById('answer').value = 'iniziare'; d.getElementById('submit').click();
ok(d.getElementById('feedback').className.includes('correct'), 'EN→IT: "iniziare" accepted');
d.querySelector('.direction-toggle [data-dir="it-en"]').click();
const accepted = g => { ev("index = deck.findIndex(c => c.noun === 'cominciare'); render();"); d.getElementById('answer').value = g; d.getElementById('submit').click(); return d.getElementById('feedback').className.includes(' correct'); };
ok(accepted('to begin') && accepted('begin') && accepted('to begin (commence)'), 'IT→EN: "to begin", "begin" and the full label all accepted');
ok(!accepted('to start'), 'IT→EN: the other verb\'s meaning is not accepted (the override button covers genuine synonyms)');
ok(errors.length === 0 && warns.length === 0, 'no runtime errors or warnings');
done();
